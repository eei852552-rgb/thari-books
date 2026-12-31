import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const TELEGRAM_API = "https://api.telegram.org";
const ADMIN_IDS = new Set<number>([8487107173]);
const GROQ_API = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "qwen/qwen3.8-27b";
const MAX_FILE_BYTES = 8 * 1024 * 1024;

async function sendMessage(token: string, chatId: number, text: string) {
  const chunks = text.match(/[\s\S]{1,3500}/g) ?? [text];
  for (const chunk of chunks) {
    const r = await fetch(`${TELEGRAM_API}/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: chunk }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) {
      console.error("BOT07_TELEGRAM_SEND_FAILED", r.status);
      throw new Error("Telegram send failed");
    }
  }
}

async function getTelegramFile(token: string, fileId: string) {
  const metaRes = await fetch(`${TELEGRAM_API}/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!metaRes.ok) throw new Error("TELEGRAM_FILE_METADATA_FAILED");
  const meta = await metaRes.json();
  const path = meta?.result?.file_path;
  const size = Number(meta?.result?.file_size ?? 0);
  if (!meta?.ok || typeof path !== "string") throw new Error("TELEGRAM_FILE_METADATA_FAILED");
  if (size > MAX_FILE_BYTES) throw new Error("FILE_TOO_LARGE");
  const fileRes = await fetch(`${TELEGRAM_API}/file/bot${token}/${path}`, {
    signal: AbortSignal.timeout(30000),
  });
  if (!fileRes.ok) throw new Error("TELEGRAM_FILE_DOWNLOAD_FAILED");
  const bytes = new Uint8Array(await fileRes.arrayBuffer());
  if (bytes.byteLength > MAX_FILE_BYTES) throw new Error("FILE_TOO_LARGE");
  return bytes;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function inspectImage(apiKey: string, bytes: Uint8Array, mime: string): Promise<string> {
  const imageUrl = `data:${mime};base64,${toBase64(bytes)}`;
  const prompt = [
    "သင်သည် စာအုပ်အဖုံးနှင့် စာအုပ်အတွင်းပုံများ၏ အရည်အသွေးစစ်ဆေးသူဖြစ်သည်။",
    "ပုံကိုသာ အခြေခံပြီး အောက်ပါအချက်များကို စစ်ဆေးပါ — ကြည်လင်ပြတ်သားမှု၊ မှုန်ဝါးမှု၊ pixelation/compression၊ အလင်းအမှောင်၊ crop ဖြတ်တောက်မှု၊ လှည့်စောင်းမှု၊ စာသားဖတ်ရှုနိုင်မှု၊ အဖုံးဒီဇိုင်း/ပုံစံအရည်အသွေး။",
    "မမြင်ရသောအချက်ကို မခန့်မှန်းပါနှင့်။ မသေချာလျှင် မသေချာကြောင်းရေးပါ။",
    "အောက်ပါပုံစံဖြင့် မြန်မာဘာသာဖြင့် တိုတိုရှင်းရှင်း အစီရင်ခံပါ။",
    "၁။ အမျိုးအစား — စာအုပ်အဖုံး / အတွင်းစာမျက်နှာ / အခြားပုံ (သေချာမှသာ)",
    "၂။ အရည်အသွေးအဆင့် — ကောင်း / အသင့်အတင့် / ပြင်ဆင်ရန်လို",
    "၃။ ကြည်လင်မှု — ကောင်း / အသင့်အတင့် / နိမ့်",
    "၄။ တွေ့ရှိချက် — မြင်နိုင်သောပြဿနာများသာ",
    "၅။ အကြံပြုချက် — လုပ်ဆောင်နိုင်သော အကြံပြုချက်များ",
    "၆။ နောက်ဆုံးဆုံးဖြတ်ချက် — လက်ခံနိုင် / ပြန်စစ်ရန် / ပြင်ဆင်ရန်",
    "ပုံတစ်ပုံတည်းဖြင့် မဆုံးဖြတ်နိုင်သည့် print resolution သို့မဟုတ် မူပိုင်ခွင့်အခြေအနေကို အတည်ပြုမပြောပါနှင့်။ ပုံကို ကိုယ်တိုင်မပြင်ပါနှင့်။",
  ].join("\n");
  const r = await fetch(GROQ_API, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0,
      max_completion_tokens: 850,
      messages: [{ role: "user", content: [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: imageUrl } },
      ] }],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) {
    console.error("BOT07_GROQ_FAILED", r.status, (await r.text()).slice(0, 400));
    throw new Error("GROQ_IMAGE_CHECK_FAILED");
  }
  const data = await r.json();
  const result = data?.choices?.[0]?.message?.content;
  if (typeof result !== "string" || !result.trim()) throw new Error("EMPTY_AI_RESULT");
  return result.trim();
}

async function claimUpdateAndCheckRateLimit(supabaseUrl: string, serviceRoleKey: string, updateId: number, userId: number) {
  const r = await fetch(`${supabaseUrl}/rest/v1/rpc/thari_bot_claim_update_and_rate_limit`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: serviceRoleKey, authorization: `Bearer ${serviceRoleKey}` },
    body: JSON.stringify({ p_bot_code: "image_quality_bot", p_update_id: updateId, p_user_id: userId, p_limit: 8, p_window_seconds: 60 }),
    signal: AbortSignal.timeout(5000)
  });
  if (!r.ok) throw new Error("BOT07_SECURITY_RPC_FAILED");
  const data = await r.json();
  if (typeof data?.duplicate !== "boolean" || typeof data?.allowed !== "boolean") throw new Error("BOT07_SECURITY_RPC_INVALID");
  return data as { duplicate: boolean; allowed: boolean; remaining: number };
}


async function sendWorkforceHeartbeat() {
  const bridgeSecret = Deno.env.get("THARI_WORKFORCE_BRIDGE_SECRET") ?? "";
  if (!bridgeSecret) return;
  try {
    const response = await fetch("https://ufnwvjmzxaiaotdtrimn.supabase.co/functions/v1/thari-ai-workforce-bridge", {
      method: "POST",
      headers: { "content-type": "application/json", "x-thari-workforce-secret": bridgeSecret },
      body: JSON.stringify({
        operation: "heartbeat", bot_code: "image_quality_bot", health_status: "healthy",
        function_name: "thari-image-quality-webhook", function_version: 6,
        capabilities: { telegram: true, persistent_rate_limit: true, workforce_heartbeat: true }
      }),
      signal: AbortSignal.timeout(2500)
    });
    if (!response.ok) console.error("IMAGE_QUALITY_BOT_HEARTBEAT_FAILED", response.status);
  } catch (error) {
    console.error("IMAGE_QUALITY_BOT_HEARTBEAT_ERROR", error instanceof Error ? error.name : "unknown");
  }
}

let botRegistryCache: { botCode: string; enabled: boolean; expiresAt: number } | null = null;
async function isBotExecutionEnabled(base: string, serviceRoleKey: string, botCode: string): Promise<boolean> {
  if (botRegistryCache && botRegistryCache.botCode === botCode && botRegistryCache.expiresAt > Date.now()) {
    return botRegistryCache.enabled;
  }
  const endpoint = new URL("/rest/v1/thari_bot_registry", base);
  endpoint.searchParams.set("select", "access_scope");
  endpoint.searchParams.set("bot_code", "eq." + botCode);
  endpoint.searchParams.set("limit", "1");
  const response = await fetch(endpoint, {
    headers: { apikey: serviceRoleKey, authorization: "Bearer " + serviceRoleKey, accept: "application/json" },
    signal: AbortSignal.timeout(4000)
  });
  if (!response.ok) throw new Error("BOT_REGISTRY_LOOKUP_FAILED");
  const rows = await response.json();
  const enabled = Array.isArray(rows) && rows[0]?.access_scope?.execution_enabled === true;
  botRegistryCache = { botCode, enabled, expiresAt: Date.now() + 30000 };
  return enabled;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const token = Deno.env.get("THARI_BOT_07_TOKEN") ?? "";
  const webhookSecret = Deno.env.get("THARI_BOT_07_WEBHOOK_SECRET") ?? "";
  const groqKey = Deno.env.get("THARI_SHARED_GROQ_API_KEY") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!token || !webhookSecret || !supabaseUrl || !serviceRoleKey) {
    console.error("BOT07_CONFIG_MISSING", { token: Boolean(token), webhookSecret: Boolean(webhookSecret) });
    return new Response("Bot configuration missing", { status: 503 });
  }
  if (req.headers.get("x-telegram-bot-api-secret-token") !== webhookSecret) {
    return new Response("Unauthorized", { status: 401 });
  }
  try {
    if (!(await isBotExecutionEnabled(supabaseUrl, serviceRoleKey, "image_quality_bot"))) {
      console.info("BOT07_EXECUTION_DISABLED");
      return new Response("Bot disabled", { status: 200 });
    }
  } catch (error) {
    console.error("BOT07_REGISTRY_GUARD_FAILED", error instanceof Error ? error.message : "unknown");
    return new Response("Bot registry unavailable", { status: 503 });
  }

  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > 16384) return new Response("Payload too large", { status: 413 });
  let update: any;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 16384) return new Response("Payload too large", { status: 413 });
    update = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const message = update?.message;
  const chatId = Number(message?.chat?.id);
  const userId = Number(message?.from?.id);
  const updateId = Number(update?.update_id);
  if (!Number.isSafeInteger(chatId) || !Number.isSafeInteger(userId) ||
      !Number.isSafeInteger(updateId) || message?.chat?.type !== "private") {
    return new Response("OK", { status: 200 });
  }
  if (!ADMIN_IDS.has(userId)) {
    console.warn("BOT07_UNAUTHORIZED_USER_BLOCKED");
    return new Response("OK", { status: 200 });
  }
  try {
    const security = await claimUpdateAndCheckRateLimit(supabaseUrl, serviceRoleKey, updateId, userId);
    if (security.duplicate || !security.allowed) return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("BOT07_SECURITY_CHECK_FAILED", error instanceof Error ? error.message : "unknown");
    return new Response("Security check unavailable", { status: 503 });
  }

  try {
    const text = typeof message.text === "string" ? message.text.trim() : "";
    if (/^\/start(?:@\w+)?(?:\s|$)/i.test(text)) {
      await sendMessage(token, chatId, "မင်္ဂလာပါ။ THARI BOOKS | Image Quality Checker မှ ကြိုဆိုပါတယ်။\n\nစာအုပ်အဖုံးနှင့် အတွင်းပိုင်းပုံများ၏ အရည်အသွေးကို စစ်ဆေးပေးပါတယ်။\n/start — စတင်ရန်\n/help — အသုံးပြုပုံ\n/ping — ချိတ်ဆက်မှုစမ်းရန်");
    } else if (/^\/help(?:@\w+)?(?:\s|$)/i.test(text)) {
      await sendMessage(token, chatId, "Bot 07 — Book Cover & Image Quality Checker\n\n• ပုံမှုန်ဝါးမှုနှင့် ကြည်လင်မှု စစ်ဆေးခြင်း\n• Pixelation၊ အလင်းအမှောင်၊ crop နှင့် လှည့်စောင်းမှု စစ်ဆေးခြင်း\n• စာအုပ်အဖုံး/အတွင်းပုံ အရည်အသွေးအစီရင်ခံခြင်း\n\nJPG / PNG / WEBP ပုံကို Telegram photo သို့မဟုတ် document အဖြစ် ပို့ပါ။ ဖိုင်အရွယ်အစား 8 MB အထိ။\n\nမူရင်းဖိုင်ကို မပြင်၊ မဖျက်ပါ။ Database/Storage ထဲ မသိမ်းပါ။");
    } else if (/^\/ping(?:@\w+)?(?:\s|$)/i.test(text)) {
      await sendWorkforceHeartbeat();
      await sendMessage(token, chatId, "PONG — Bot 07 webhook ချိတ်ဆက်မှု အလုပ်လုပ်နေပါတယ်။");
    } else {
      const doc = message.document;
      const photo = Array.isArray(message.photo) && message.photo.length ? message.photo[message.photo.length - 1] : null;
      if (!doc && !photo) {
        await sendMessage(token, chatId, "စစ်ဆေးလိုသော စာအုပ်အဖုံး သို့မဟုတ် အတွင်းပိုင်းပုံကို JPG / PNG / WEBP အဖြစ် ပို့ပေးပါ။ /help ကိုကြည့်ပါ။");
      } else if (!groqKey) {
        await sendMessage(token, chatId, "THARI_SHARED_GROQ_API_KEY ကို Supabase Secrets ထဲတွင် မတွေ့ပါ။ ရှိပြီးသား shared key ကို Admin က စစ်ဆေးပေးပါ။");
      } else {
        const mime = String(doc?.mime_type ?? "image/jpeg").toLowerCase();
        const name = String(doc?.file_name ?? "").toLowerCase();
        if (!photo && !["image/jpeg", "image/png", "image/webp"].includes(mime) &&
            !name.endsWith(".jpg") && !name.endsWith(".jpeg") && !name.endsWith(".png") && !name.endsWith(".webp")) {
          await sendMessage(token, chatId, "JPG, PNG သို့မဟုတ် WEBP ပုံဖိုင်သာ လက်ခံပါတယ်။ PDF ကို လက်ရှိ version မှာ မစစ်ဆေးနိုင်သေးပါ။");
        } else {
          const fileId = String(photo?.file_id ?? doc?.file_id ?? "");
          if (!fileId) throw new Error("FILE_ID_MISSING");

          const bytes = await getTelegramFile(token, fileId);
          const actualMime = photo ? "image/jpeg" : (mime.startsWith("image/") ? mime : (name.endsWith(".png") ? "image/png" : name.endsWith(".webp") ? "image/webp" : "image/jpeg"));
          const report = await inspectImage(groqKey, bytes, actualMime);
          await sendMessage(token, chatId, "THARI BOOKS — ပုံအရည်အသွေး စစ်ဆေးချက်\n\n" + report + "\n\nမှတ်ချက် — AI အမြင်ဖြင့် စစ်ဆေးထားခြင်းဖြစ်ပြီး print resolution ကို အာမမခံပါ။ မူရင်းပုံကို မပြင်ဆင်ထားပါ။");
        }
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.error("BOT07_HANDLER_FAILED", reason);
    let reply = "ယာယီအခက်အခဲရှိနေပါတယ်။ ခဏနေရင် ထပ်စမ်းပေးပါ။";
    if (reason === "FILE_TOO_LARGE") reply = "ဖိုင်အရွယ်အစား 8 MB ထက်ကျော်နေပါတယ်။ သေးငယ်တဲ့ပုံကို ပြန်ပို့ပေးပါ။";
    if (reason === "GROQ_IMAGE_CHECK_FAILED") reply = "AI ပုံစစ်ဆေးမှု ဝန်ဆောင်မှုက အမှားပြန်ပေးပါတယ်။ ခဏနေရင် ထပ်စမ်းပါ။";
    try { await sendMessage(token, chatId, reply); } catch { /* delivery failure logged */ }
  }
  return new Response("OK", { status: 200 });
});