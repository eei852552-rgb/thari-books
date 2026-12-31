import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const API = "https://api.telegram.org";
const CHANNEL = "@THARIBOOKS_MM";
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

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("THARI BOOKS manual channel publisher", {status:200});
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    if (!url || !raw || !token) throw new Error("Required project secrets missing");
    const key = JSON.parse(raw).default;
    if (!key) throw new Error("Supabase key missing");
    if (!(await isStoreBotExecutionEnabled(url, key))) return new Response("Bot disabled", { status: 200 });
    const sr = await fetch(new URL("/rest/v1/rpc/thari_get_autopost_secret", url), {
      method:"POST", headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"}, body:"{}"
    });
    if (!sr.ok) throw new Error("Auth validation unavailable");
    const expected = await sr.json();
    if (req.headers.get("authorization") !== "Bearer " + expected) return new Response("Unauthorized",{status:401});
    const body = await req.json();
    const message = body?.text;
    if (typeof message !== "string" || !message.trim() || message.length > 4000) return Response.json({ok:false,error:"Invalid text"},{status:400});
    const tr = await fetch(API + "/bot" + token + "/sendMessage", {
      method:"POST", headers:{"content-type":"application/json"},
      body:JSON.stringify({chat_id:CHANNEL,text:message,disable_web_page_preview:true})
    });
    const result = await tr.json().catch(()=>({}));
    if (!tr.ok || result?.ok !== true) throw new Error("Telegram rejected post");
    return Response.json({ok:true,channel:CHANNEL,message_id:Number(result.result?.message_id || 0)});
  } catch (e) {
    console.error("THARI_MANUAL_POST_ERROR", e instanceof Error ? e.message : "unknown");
    return Response.json({ok:false,error:"Post failed"},{status:500});
  }
});