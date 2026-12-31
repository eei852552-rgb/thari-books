import "jsr:@supabase/functions-js/edge-runtime.d.ts";

let storeBotRegistryCache: { enabled: boolean; expiresAt: number } | null = null;
async function isStoreBotExecutionEnabled(base: string, serviceRoleKey: string): Promise<boolean> {
  if (storeBotRegistryCache && storeBotRegistryCache.expiresAt > Date.now()) return storeBotRegistryCache.enabled;
  const endpoint = new URL("/rest/v1/thari_bot_registry", base);
  endpoint.searchParams.set("select", "access_scope");
  endpoint.searchParams.set("bot_code", "eq.store_bot");
  endpoint.searchParams.set("limit", "1");
  const response = await fetch(endpoint, {
    headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey, accept: "application/json" },
    signal: AbortSignal.timeout(4000)
  });
  if (!response.ok) throw new Error("STORE_BOT_REGISTRY_LOOKUP_FAILED");
  const rows = await response.json();
  const enabled = Array.isArray(rows) && rows[0]?.access_scope?.execution_enabled === true;
  storeBotRegistryCache = { enabled, expiresAt: Date.now() + 30000 };
  return enabled;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("THARI BOOKS promotion scheduler", { status: 200 });
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  if (!url || !raw) return Response.json({ ok: false, error: "CONFIG" }, { status: 500 });
  const keys = JSON.parse(raw);
  const key = keys.default;
  if (!key) return Response.json({ ok: false, error: "KEY" }, { status: 500 });
  try { if (!(await isStoreBotExecutionEnabled(url, key))) return new Response("Bot disabled", { status: 200 }); } catch { return Response.json({ ok: false, error: "BOT_REGISTRY_UNAVAILABLE" }, { status: 503 }); }
  const secretResponse = await fetch(new URL("/rest/v1/rpc/thari_get_autopost_secret", url), {
    method: "POST", headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" }, body: "{}"
  });
  if (!secretResponse.ok) return Response.json({ ok: false, error: "AUTH_LOOKUP" }, { status: 500 });
  const expected = await secretResponse.json();
  if (typeof expected !== "string" || req.headers.get("authorization") !== "Bearer " + expected) return new Response("Unauthorized", { status: 401 });

  const headers = { apikey: key, authorization: "Bearer " + key, accept: "application/json" };
  const dueUrl = new URL("/rest/v1/marketplace_product_promo_logs", url);
  dueUrl.searchParams.set("select", "product_id,scheduled_at");
  dueUrl.searchParams.set("status", "eq.scheduled");
  dueUrl.searchParams.set("scheduled_at", "lte." + new Date().toISOString());
  dueUrl.searchParams.set("order", "scheduled_at.asc");
  dueUrl.searchParams.set("limit", "20");
  const dueResponse = await fetch(dueUrl, { headers });
  if (!dueResponse.ok) return Response.json({ ok: false, error: "DUE_LOOKUP" }, { status: 500 });
  const due = await dueResponse.json();
  if (!Array.isArray(due)) return Response.json({ ok: false, error: "DUE_DATA" }, { status: 500 });

  const results: any[] = [];
  for (const row of due) {
    const id = String(row.product_id || "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) continue;
    const claimUrl = new URL("/rest/v1/marketplace_product_promo_logs", url);
    claimUrl.searchParams.set("product_id", "eq." + id);
    claimUrl.searchParams.set("status", "eq.scheduled");
    claimUrl.searchParams.set("scheduled_at", "lte." + new Date().toISOString());
    const claim = await fetch(claimUrl, { method: "PATCH", headers: { ...headers, "content-type": "application/json", prefer: "return=representation" }, body: JSON.stringify({ status: "queued", updated_at: new Date().toISOString() }) });
    const claimed = claim.ok ? await claim.json() : [];
    if (!claim.ok || !Array.isArray(claimed) || !claimed.length) { results.push({ product_id: id, status: "not_claimed" }); continue; }
    const post = await fetch(new URL("/functions/v1/thari-marketplace-product-autopost", url), {
      method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + expected }, body: JSON.stringify({ product_id: id })
    });
    const result = await post.json().catch(() => ({}));
    results.push({ product_id: id, status: post.ok && result?.ok === true ? "sent" : "failed" });
  }
  return Response.json({ ok: true, processed: results.length, results });
});
