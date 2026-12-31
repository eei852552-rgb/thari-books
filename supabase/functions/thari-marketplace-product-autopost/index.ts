import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const API = "https://api.telegram.org";
const CHANNEL = "@THARIBOOKS_MM";
const ADMIN_CHAT_ID = "8487107173";

function config() {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  const token = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
  if (!url || !raw || !token) throw new Error("Required project secrets are missing");
  const keys = JSON.parse(raw);
  const key = keys.default;
  if (!key) throw new Error("Supabase secret key missing");
  return { url, key, token };
}

async function notifyAdmin(token: string, text: string) {
  try {
    await fetch(API + "/bot" + token + "/sendMessage", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: ADMIN_CHAT_ID, text: text.slice(0, 3500) }),
    });
  } catch (error) {
    console.error("THARI_MARKETPLACE_ADMIN_NOTICE_FAILED", error instanceof Error ? error.name : "unknown");
  }
}

async function sendText(token: string, text: string): Promise<number> {
  const response = await fetch(API + "/bot" + token + "/sendMessage", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: CHANNEL, text, disable_web_page_preview: true }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.ok !== true) throw new Error("Telegram channel text post failed");
  return Number(result.result?.message_id || 0);
}

async function sendPhoto(token: string, bytes: ArrayBuffer, caption: string): Promise<number> {
  const form = new FormData();
  form.append("chat_id", CHANNEL);
  form.append("caption", caption.slice(0, 1000));
  form.append("photo", new Blob([bytes], { type: "image/jpeg" }), "marketplace-product.jpg");
  const response = await fetch(API + "/bot" + token + "/sendPhoto", { method: "POST", body: form });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.ok !== true) throw new Error("Telegram channel photo post failed");
  return Number(result.result?.message_id || 0);
}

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
  if (req.method !== "POST") return new Response("THARI BOOKS marketplace product auto-post", { status: 200 });
  const { url, key, token } = config();
  try { if (!(await isStoreBotExecutionEnabled(url, key))) return new Response("Bot disabled", { status: 200 }); } catch { return new Response("Bot registry unavailable", { status: 503 }); }
  let productId = "";
  let claimed = false;
  let messageId = 0;
  try {
    const secretResponse = await fetch(new URL("/rest/v1/rpc/thari_get_autopost_secret", url), {
      method: "POST",
      headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
      body: "{}",
    });
    if (!secretResponse.ok) throw new Error("Auto-post authorization lookup failed");
    const expected = await secretResponse.json();
    if (typeof expected !== "string" || req.headers.get("authorization") !== "Bearer " + expected) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    productId = String(body?.product_id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
      return Response.json({ ok: false, error: "Invalid product id" }, { status: 400 });
    }

    const headers = { apikey: key, authorization: "Bearer " + key, accept: "application/json" };
    const logUrl = new URL("/rest/v1/marketplace_product_promo_logs", url);
    logUrl.searchParams.set("product_id", "eq." + productId);
    logUrl.searchParams.set("status", "eq.queued");
    const claim = await fetch(logUrl, {
      method: "PATCH",
      headers: { ...headers, "content-type": "application/json", prefer: "return=representation" },
      body: JSON.stringify({ status: "sending", updated_at: new Date().toISOString() }),
    });
    if (!claim.ok) throw new Error("Could not claim marketplace promotion");
    const claimedRows = await claim.json();
    if (!Array.isArray(claimedRows) || claimedRows.length === 0) {
      return Response.json({ ok: true, skipped: "already processed or not queued" });
    }
    claimed = true;

    const productUrl = new URL("/rest/v1/marketplace_products", url);
    productUrl.searchParams.set("select", "id,seller_id,category,title,description,price_mmk,status,channel_message_id");
    productUrl.searchParams.set("id", "eq." + productId);
    productUrl.searchParams.set("status", "eq.approved");
    productUrl.searchParams.set("limit", "1");
    const productResponse = await fetch(productUrl, { headers });
    if (!productResponse.ok) throw new Error("Marketplace product lookup failed");
    const productRows = await productResponse.json();
    const product = Array.isArray(productRows) ? productRows[0] : null;
    if (!product) throw new Error("Product is not approved; no public post sent");
    if (product.channel_message_id) throw new Error("Product already has a channel message id");

    const sellerUrl = new URL("/rest/v1/marketplace_sellers", url);
    sellerUrl.searchParams.set("select", "display_name,status,public_telegram_url,public_facebook_url,public_messenger_url,public_viber_url,public_whatsapp_url,public_website_url");
    sellerUrl.searchParams.set("id", "eq." + product.seller_id);
    sellerUrl.searchParams.set("status", "eq.approved");
    sellerUrl.searchParams.set("limit", "1");
    const sellerResponse = await fetch(sellerUrl, { headers });
    if (!sellerResponse.ok) throw new Error("Approved seller lookup failed");
    const sellerRows = await sellerResponse.json();
    const seller = Array.isArray(sellerRows) ? sellerRows[0] : null;
    if (!seller) throw new Error("Seller is not approved; no public post sent");

    const assetUrl = new URL("/rest/v1/marketplace_product_assets", url);
    assetUrl.searchParams.set("select", "storage_path,mime_type");
    assetUrl.searchParams.set("product_id", "eq." + productId);
    assetUrl.searchParams.set("asset_kind", "eq.cover");
    assetUrl.searchParams.set("limit", "1");
    const assetResponse = await fetch(assetUrl, { headers });
    if (!assetResponse.ok) throw new Error("Product cover lookup failed");
    const assetRows = await assetResponse.json();
    const asset = Array.isArray(assetRows) ? assetRows[0] : null;

    const title = String(product.title || "Marketplace Product").slice(0, 180);
    const description = String(product.description || "အသေးစိတ်ကို Seller ထံ ဆက်သွယ်မေးမြန်းနိုင်ပါတယ်။").slice(0, 500);
    const price = Number(product.price_mmk || 0).toLocaleString("en-US") + " ကျပ်";
    const contactLinks = [
      ["Telegram", seller.public_telegram_url],
      ["Facebook", seller.public_facebook_url],
      ["Messenger", seller.public_messenger_url],
      ["Viber", seller.public_viber_url],
      ["WhatsApp", seller.public_whatsapp_url],
      ["Website", seller.public_website_url],
    ].filter((entry) => typeof entry[1] === "string" && /^https:\/\//i.test(String(entry[1])));
    const contacts = contactLinks.length
      ? "\n\n📞 ဆက်သွယ်ရန်:\n" + contactLinks.map((entry) => entry[0] + ": " + entry[1]).join("\n")
      : "\n\nအသေးစိတ်နှင့် ဆက်သွယ်ရန် — THARI BOOKS Bot ထဲရှိ /marketplace ကို ကြည့်ပါ။";
    const caption = "📦 THARI BOOKS Marketplace — ပစ္စည်းမိတ်ဆက်\n\n" +
      "「" + title + "」\n" +
      "အမျိုးအစား — " + String(product.category || "အထွေထွေ") + "\n" +
      "ဈေးနှုန်း — " + price + "\n\n" + description +
      "\n\nဆိုင် — " + String(seller.display_name || "THARI BOOKS Seller") +
      contacts +
      "\n\n🛍 Marketplace ကြည့်ရန် — https://t.me/THARIBOOKS_StoreBot";
    if (asset && typeof asset.storage_path === "string" && asset.storage_path.startsWith("marketplace/")) {
      const fileUrl = new URL("/storage/v1/object/thari-books-private/" +
        asset.storage_path.split("/").map(encodeURIComponent).join("/"), url);
      const fileResponse = await fetch(fileUrl, { headers: { apikey: key, authorization: "Bearer " + key } });
      if (!fileResponse.ok) throw new Error("Private product cover download failed");
      const bytes = await fileResponse.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > 10 * 1024 * 1024) throw new Error("Product cover size invalid");
      messageId = await sendPhoto(token, bytes, caption);
    } else {
      messageId = await sendText(token, caption);
    }

    const logUpdate = await fetch(new URL("/rest/v1/marketplace_product_promo_logs?product_id=eq." + productId, url), {
      method: "PATCH",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ status: "sent", telegram_message_id: messageId, error_message: null, updated_at: new Date().toISOString() }),
    });
    if (!logUpdate.ok) throw new Error("Promotion log completion update failed");

    const productUpdate = await fetch(new URL("/rest/v1/marketplace_products?id=eq." + productId + "&status=eq.approved&channel_message_id=is.null", url), {
      method: "PATCH",
      headers: { ...headers, "content-type": "application/json" },
      body: JSON.stringify({ channel_message_id: messageId, advertised_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
    });
    if (!productUpdate.ok) throw new Error("Product channel metadata update failed");
    return Response.json({ ok: true, product_id: productId, channel_message_id: messageId });
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.error("THARI_MARKETPLACE_PRODUCT_AUTOPOST_FAILED", reason);
    if (claimed) {
      const posted = messageId > 0;
      await fetch(new URL("/rest/v1/marketplace_product_promo_logs?product_id=eq." + productId, url), {
        method: "PATCH",
        headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
        body: JSON.stringify({
          status: posted ? "sent" : "failed",
          telegram_message_id: posted ? messageId : null,
          error_message: posted ? ("Post sent; metadata follow-up needs review: " + reason).slice(0, 500) : reason.slice(0, 500),
          updated_at: new Date().toISOString()
        }),
      }).catch(() => undefined);
    }
    await notifyAdmin(token, "⚠️ THARI BOOKS Marketplace Auto Post မအောင်မြင်ပါ။\nProduct ID: " + productId + "\nအမှား: " + reason.slice(0, 300) + "\nAdmin က စစ်ဆေးပြီး ပြန်တင်ရန် လိုအပ်ပါတယ်။");
    return Response.json({ ok: false, error: "Marketplace product promotion failed" }, { status: 500 });
  }
});