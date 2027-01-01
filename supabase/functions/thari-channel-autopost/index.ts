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

async function rpcSecret(url: string, key: string): Promise<string> {
  const r = await fetch(new URL("/rest/v1/rpc/thari_get_autopost_secret", url), {
    method: "POST",
    headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
    body: "{}",
  });
  if (!r.ok) throw new Error("Could not validate scheduled request");
  const value = await r.json();
  if (typeof value !== "string" || value.length < 32) throw new Error("Auto-post auth secret unavailable");
  return value;
}

async function sendText(token: string, text: string, replyMarkup?: Record<string, unknown>) {
  const payload: Record<string, unknown> = { chat_id: CHANNEL, text, disable_web_page_preview: true };
  if (replyMarkup) payload.reply_markup = replyMarkup;
  const r = await fetch(API + "/bot" + token + "/sendMessage", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.ok !== true) throw new Error("Telegram text post failed");
  return Number(j.result?.message_id || 0);
}

async function sendCover(token: string, bytes: ArrayBuffer, caption: string) {
  const form = new FormData();
  form.append("chat_id", CHANNEL);
  form.append("caption", caption.slice(0, 900));
  form.append("photo", new Blob([bytes], { type: "image/jpeg" }), "thari-books-cover.jpg");
  const r = await fetch(API + "/bot" + token + "/sendPhoto", { method: "POST", body: form });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j?.ok !== true) throw new Error("Telegram photo post failed");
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
  if (req.method !== "POST") return new Response("THARI BOOKS auto-post service", { status: 200 });
  try {
    const { url, key, token } = config();
    if (!(await isStoreBotExecutionEnabled(url, key))) return new Response("Bot disabled", { status: 200 });
    const expected = await rpcSecret(url, key);
    if (req.headers.get("authorization") !== "Bearer " + expected) {
      return new Response("Unauthorized", { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const manualRequest = body?.manual === true;
    const launchUrl = new URL("/rest/v1/thari_launch_control", url);
    launchUrl.searchParams.set("select", "sales_enabled,public_launch_approved");
    launchUrl.searchParams.set("id", "eq.singleton");
    launchUrl.searchParams.set("limit", "1");
    const launchResponse = await fetch(launchUrl, { headers: { apikey: key, authorization: "Bearer " + key, accept: "application/json" } });
    const launchRows = launchResponse.ok ? await launchResponse.json() : [];
    const launchAllowed = Array.isArray(launchRows) && launchRows.length === 1 && launchRows[0].public_launch_approved === true;
    if (!launchAllowed && !manualRequest) return Response.json({ ok: false, error: "Pre-launch mode: scheduled channel promotion is disabled." }, { status: 423 });
    const slot = body?.slot;
    if (!["morning", "noon", "evening"].includes(slot)) return Response.json({ error: "Invalid slot" }, { status: 400 });

    if (body?.test === true) {
      const testBookUrl = new URL("/rest/v1/books", url);
      testBookUrl.searchParams.set("select", "title,description,price_mmk,authors(display_name)");
      testBookUrl.searchParams.set("status", "eq.published");
      testBookUrl.searchParams.set("order", "created_at.asc");
      testBookUrl.searchParams.set("limit", "1");
      const testBookResponse = await fetch(testBookUrl, { headers: { apikey: key, authorization: "Bearer " + key, accept: "application/json" } });
      if (!testBookResponse.ok) throw new Error("Test book lookup failed");
      const testBooks = await testBookResponse.json();
      const testBook = Array.isArray(testBooks) ? testBooks[0] : null;
      if (!testBook) throw new Error("No published book found");
      const testTitle = String(testBook.title || "THARI BOOKS");
      const testAuthor = String(testBook.authors?.display_name || "စာရေးသူ မဖော်ပြထားပါ");
      const testDescription = String(testBook.description || "ဖတ်ရှုလေ့လာနိုင်သော E-book").slice(0, 1600);
      const testAmount = Number(testBook.price_mmk || 0);
      const testPrice = testAmount > 0 ? testAmount.toLocaleString("en-US") + " ကျပ်" : "အခမဲ့";
      const testText = "🧪 စမ်းသပ်ပို့စ် — THARI BOOKS နေ့စဉ်စာအုပ်အကြံပြုချက်\\n\\n📖 စာအုပ်အမည် — 「" + testTitle + "」\\n✍️ စာရေးသူ — " + testAuthor + "\\n💰 ဈေးနှုန်း — " + testPrice + "\\n\\n📝 စာအုပ်အကြောင်း\\n" + testDescription + "\\n\\n📌 စာအုပ်စာရင်းကြည့်ရန် / ဝယ်ယူရန် အောက်ကခလုတ်ကိုနှိပ်ပါ။";
      const testKeyboard = { inline_keyboard: [[{ text: "📚 စာအုပ်စာရင်းကြည့်ရန် / ဝယ်ယူရန်", url: "https://t.me/THARIBOOKS_StoreBot" }], [{ text: "📢 THARI BOOKS Channel", url: "https://t.me/THARIBOOKS_MM" }]] };
      const testMessageId = await sendText(token, testText, testKeyboard);
      return Response.json({ ok: true, test: true, slot, message_id: testMessageId });
    }

    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yangon", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const claim = await fetch(new URL("/rest/v1/thari_channel_post_logs", url), {
      method: "POST",
      headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json", prefer: "return=representation" },
      body: JSON.stringify({ post_date: date, slot, status: "sending" }),
    });
    if (claim.status === 409) return Response.json({ ok: true, skipped: "already claimed" });
    if (!claim.ok) throw new Error("Could not claim daily post slot");
    const claimRows = await claim.json();
    if (!Array.isArray(claimRows) || claimRows.length === 0) return Response.json({ ok: true, skipped: "already claimed" });

    try {
      const bookUrl = new URL("/rest/v1/books", url);
      bookUrl.searchParams.set("select", "title,description,price_mmk,cover_storage_path,authors(display_name)");
      bookUrl.searchParams.set("status", "eq.published");
      bookUrl.searchParams.set("order", "created_at.asc");
      bookUrl.searchParams.set("limit", "500");
      const bookResponse = await fetch(bookUrl, { headers: { apikey: key, authorization: "Bearer " + key, accept: "application/json" } });
      if (!bookResponse.ok) throw new Error("Published book lookup failed");
      const books = await bookResponse.json();
      if (!Array.isArray(books) || books.length === 0) throw new Error("No published book found");
      const dayKey = Number(date.replaceAll("-", ""));
      const book = books[dayKey % books.length];
      const title = String(book.title || "THARI BOOKS");
      const author = String(book.authors?.display_name || "စာရေးသူ မဖော်ပြထားပါ");
      const description = String(book.description || "ဖတ်ရှုလေ့လာနိုင်သော E-book").slice(0, 1600);
      const amount = Number(book.price_mmk || 0);
      const price = amount > 0 ? amount.toLocaleString("en-US") + " ကျပ်" : "အခမဲ့";
      let messageId = 0;

      if (slot === "morning") {
        const morningText = "📚 ဒီနေ့ဖတ်ရှုဖို့ စာအုပ်အကြံပြုချက်\\n\\n📖 စာအုပ်အမည် — 「" + title + "」\\n✍️ စာရေးသူ — " + author + "\\n💰 ဈေးနှုန်း — " + price + "\\n\\n📝 စာအုပ်အကြောင်း\\n" + description + "\\n\\n📌 စာအုပ်ဖတ်ရှု/ဝယ်ယူရန် အောက်ကခလုတ်ကိုနှိပ်ပါ။ Bot ထဲရောက်လျှင် /start ကိုနှိပ်ပြီး 📚 စာအုပ်များ မီနူးမှ ရွေးချယ်နိုင်ပါတယ်။";
        const morningKeyboard = { inline_keyboard: [[{ text: "📚 စာအုပ်စာရင်းကြည့်ရန် / ဝယ်ယူရန်", url: "https://t.me/THARIBOOKS_StoreBot" }], [{ text: "📢 THARI BOOKS Channel", url: "https://t.me/THARIBOOKS_MM" }]] };
        messageId = await sendText(token, morningText, morningKeyboard);
      } else if (slot === "noon") {
        messageId = await sendText(token, "📢 THARI BOOKS E-BOOK မိတ်ဆက်\n\n「" + title + "」\nဈေးနှုန်း — " + price + "\n\nဝယ်ယူရန် အောက်ပါ Link ကိုနှိပ်ပြီး Bot Chat ထဲဝင်ပါ။ https://t.me/THARIBOOKS_StoreBot ပြီးလျှင် /buy 1 ဟု ပို့ပါ။");
      } else {
        const caption = "🌙 ဒီနေ့ညအတွက် စာအုပ်မိတ်ဆက်\n\n「" + title + "」\n" + description + "\nဈေးနှုန်း — " + price + "\n\nမှာယူရန် — https://t.me/THARIBOOKS_StoreBot";
        const path = book.cover_storage_path;
        if (typeof path === "string" && path.startsWith("books/")) {
          const fileUrl = new URL("/storage/v1/object/thari-books-private/" + path.split("/").map(encodeURIComponent).join("/"), url);
          const fileResponse = await fetch(fileUrl, { headers: { apikey: key, authorization: "Bearer " + key } });
          if (!fileResponse.ok) throw new Error("Book cover download failed");
          const bytes = await fileResponse.arrayBuffer();
          if (!bytes.byteLength || bytes.byteLength > 10 * 1024 * 1024) throw new Error("Book cover size invalid");
          messageId = await sendCover(token, bytes, caption);
        } else {
          messageId = await sendText(token, caption + "\n\n(အဖုံးပုံကို Storage ထဲ မချိတ်ရသေးပါ။)");
        }
      }

      await fetch(new URL("/rest/v1/thari_channel_post_logs?post_date=eq." + date + "&slot=eq." + slot, url), {
        method: "PATCH",
        headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
        body: JSON.stringify({ status: "sent", telegram_message_id: messageId }),
      });
      return Response.json({ ok: true, slot, date, message_id: messageId });
    } catch (e) {
      await fetch(new URL("/rest/v1/thari_channel_post_logs?post_date=eq." + date + "&slot=eq." + slot, url), {
        method: "PATCH",
        headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
        body: JSON.stringify({ status: "failed", error_message: String(e).slice(0, 500) }),
      });
      throw e;
    }
  } catch (e) {
    console.error("THARI_AUTOPOST_ERROR", e instanceof Error ? e.message : "unknown");
    return Response.json({ error: "Auto-post failed" }, { status: 500 });
  }
});