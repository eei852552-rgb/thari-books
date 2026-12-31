import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const API = "https://api.telegram.org";
const CHANNEL = "@THARIBOOKS_MM";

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

async function getExpectedSecret(url: string, key: string): Promise<string> {
  const r = await fetch(new URL("/rest/v1/rpc/thari_get_autopost_secret", url), {
    method: "POST",
    headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
    body: "{}",
  });
  if (!r.ok) throw new Error("Could not validate auto-post request");
  const value = await r.json();
  if (typeof value !== "string" || value.length < 32) throw new Error("Auto-post auth secret unavailable");
  return value;
}

async function telegram(token: string, method: "sendMessage" | "sendPhoto", payload: Record<string, unknown>) {
  const r = await fetch(API + "/bot" + token + "/" + method, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.ok !== true) throw new Error("Telegram promotion post failed");
  return Number(j.result?.message_id || 0);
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
  if (req.method !== "POST") return new Response("THARI BOOKS new-book promotion", { status: 200 });
  let bookId = "";
  let url = "";
  let key = "";
  try {
    const cfg = config();
    url = cfg.url;
    key = cfg.key;
    if (!(await isStoreBotExecutionEnabled(url, key))) return new Response("Bot disabled", { status: 200 });
    const expected = await getExpectedSecret(url, key);
    if (req.headers.get("authorization") !== "Bearer " + expected) {
      return new Response("Unauthorized", { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    bookId = String(body?.book_id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bookId)) {
      return Response.json({ ok: false, error: "Invalid book id" }, { status: 400 });
    }

    const headers = { apikey: key, authorization: "Bearer " + key, accept: "application/json" };
    const logUrl = new URL("/rest/v1/thari_book_promo_logs", url);
    logUrl.searchParams.set("book_id", "eq." + bookId);
    logUrl.searchParams.set("status", "eq.queued");
    const claim = await fetch(logUrl, {
      method: "PATCH",
      headers: { ...headers, "content-type": "application/json", prefer: "return=representation" },
      body: JSON.stringify({ status: "sending", updated_at: new Date().toISOString() }),
    });
    if (!claim.ok) throw new Error("Could not claim book promotion");
    const claimedRows = await claim.json();
    if (!Array.isArray(claimedRows) || claimedRows.length === 0) {
      return Response.json({ ok: true, skipped: "already processed or not queued" });
    }

    try {
      const bookUrl = new URL("/rest/v1/books", url);
      bookUrl.searchParams.set("select", "id,title,description,price_mmk,cover_storage_path,status");
      bookUrl.searchParams.set("id", "eq." + bookId);
      bookUrl.searchParams.set("status", "eq.published");
      bookUrl.searchParams.set("limit", "1");
      const bookResponse = await fetch(bookUrl, { headers });
      if (!bookResponse.ok) throw new Error("Published book lookup failed");
      const books = await bookResponse.json();
      const book = Array.isArray(books) ? books[0] : null;
      if (!book) throw new Error("Book is not published; no public post sent");

      const title = String(book.title || "THARI BOOKS E-BOOK");
      const description = String(book.description || "ဖတ်ရှုလေ့လာနိုင်သော E-book");
      const price = Number(book.price_mmk || 0).toLocaleString("en-US") + " ကျပ်";
      const caption = "📚 THARI BOOKS | စာအုပ်အသစ် မိတ်ဆက်\n\n📖 「" + title + "」\n\n" +
        description + "\n\n💰 ဈေးနှုန်း — " + price +
        "\n\n🛒 ဝယ်ယူရန် — https://t.me/THARIBOOKS_StoreBot\n" +
        "Bot ထဲဝင်ပြီး /books ဖြင့် စာအုပ်စာရင်းကြည့်နိုင်ပါတယ်။";

      let messageId = 0;
      const path = book.cover_storage_path;
      if (typeof path === "string" && path.startsWith("books/")) {
        const fileUrl = new URL("/storage/v1/object/thari-books-private/" +
          path.split("/").map(encodeURIComponent).join("/"), url);
        const fileResponse = await fetch(fileUrl, { headers });
        if (!fileResponse.ok) throw new Error("Book cover download failed");
        const bytes = await fileResponse.arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength > 10 * 1024 * 1024) throw new Error("Book cover size invalid");
        const form = new FormData();
        form.append("chat_id", CHANNEL);
        form.append("caption", caption.slice(0, 1000));
        form.append("photo", new Blob([bytes], { type: "image/jpeg" }), "thari-book-cover.jpg");
        const r = await fetch(API + "/bot" + cfg.token + "/sendPhoto", { method: "POST", body: form });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j?.ok !== true) throw new Error("Telegram photo post failed");
        messageId = Number(j.result?.message_id || 0);
      } else {
        messageId = await telegram(cfg.token, "sendMessage", {
          chat_id: CHANNEL, text: caption + "\n\n(စာအုပ်အဖုံးပုံ မချိတ်ရသေးပါ။)",
          disable_web_page_preview: true,
        });
      }

      const updateUrl = new URL("/rest/v1/thari_book_promo_logs", url);
      updateUrl.searchParams.set("book_id", "eq." + bookId);
      const update = await fetch(updateUrl, {
        method: "PATCH",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ status: "sent", telegram_message_id: messageId, error_message: null, updated_at: new Date().toISOString() }),
      });
      if (!update.ok) throw new Error("Post sent but promotion log update failed");
      return Response.json({ ok: true, book_id: bookId, message_id: messageId });
    } catch (e) {
      const updateUrl = new URL("/rest/v1/thari_book_promo_logs", url);
      updateUrl.searchParams.set("book_id", "eq." + bookId);
      await fetch(updateUrl, {
        method: "PATCH",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ status: "failed", error_message: String(e).slice(0, 500), updated_at: new Date().toISOString() }),
      });
      throw e;
    }
  } catch (e) {
    console.error("THARI_BOOK_PROMO_ERROR", e instanceof Error ? e.message : "unknown");
    return Response.json({ ok: false, error: "Book promotion failed" }, { status: 500 });
  }
});