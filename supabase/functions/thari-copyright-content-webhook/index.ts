import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const API = "https://api.telegram.org";
const MODEL = "qwen/qwen3.8-27b";
const ADMIN = new Set([8487107173]);

async function send(token: string, chat: number, text: string) {
  const chunks = text.match(/[\s\S]{1,3500}/g) || [text];
  for (const part of chunks) {
    const r = await fetch(API + "/bot" + token + "/sendMessage", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({chat_id:chat,text:part}), signal:AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error("TELEGRAM_SEND_FAILED");
  }
}
function allowed(uid:number, update:number) {
  const now=Date.now(); for (const [k,t] of seen) if(now-t>120000) seen.delete(k);
  if(seen.has(update)) return false; seen.set(update,now);
  const a=(events.get(uid)||[]).filter(t=>now-t<60000); if(a.length>=8){events.set(uid,a);return false;} a.push(now);events.set(uid,a);return true;
}
async function claimUpdateAndCheckRateLimit(supabaseUrl: string, serviceRoleKey: string, updateId: number, userId: number) {
  const r = await fetch(`${supabaseUrl}/rest/v1/rpc/thari_bot_claim_update_and_rate_limit`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: serviceRoleKey, authorization: `Bearer ${serviceRoleKey}` },
    body: JSON.stringify({ p_bot_code: "copyright_content_bot", p_update_id: updateId, p_user_id: userId, p_limit: 8, p_window_seconds: 60 }),
    signal: AbortSignal.timeout(5000)
  });
  if (!r.ok) throw new Error("BOT08_SECURITY_RPC_FAILED");
  const data = await r.json();
  if (typeof data?.duplicate !== "boolean" || typeof data?.allowed !== "boolean") throw new Error("BOT08_SECURITY_RPC_INVALID");
  return data as { duplicate: boolean; allowed: boolean; remaining: number };
}
async function review(key:string, source:string) {
  const prompt = "သင်သည် THARI BOOKS ၏ မူပိုင်ခွင့်အန္တရာယ်နှင့် အကြောင်းအရာ အကြိုစစ်ဆေးရေး AI ဖြစ်သည်။ မြန်မာဘာသာဖြင့် အစီရင်ခံပါ။ စာသားတစ်ခုတည်းဖြင့် မူပိုင်ခွင့်ပိုင်ရှင်၊ ခွင့်ပြုချက်၊ မူရင်းဖြစ်မှုကို အတည်မပြုနိုင်ပါ။ ပြင်ပဒေတာဘေ့စ်နှင့် တိုက်စစ်ထားသည်ဟု မပြောပါနှင့်။ ဥပဒေအကြံပေးချက်မပေးပါနှင့်။ မူရင်းကို မပြင်/မဖျက်ပါ။\n၁။ စစ်ဆေးနိုင်ခဲ့သည့်အပိုင်း\n၂။ မူပိုင်ခွင့်အန္တရာယ် — နိမ့်/အလယ်/မြင့်/အတည်မပြုနိုင်\n၃။ ပေးထားသောစာသားအတွင်း ထပ်တူဖြစ်နိုင်သည့်အပိုင်းများ\n၄။ မသင့်လျော်သော/အန္တရာယ်ရှိသောအကြောင်းအရာ\n၅။ ပြန်စစ်ရန်အကြံပြုချက်\n၆။ အခြေအနေ — အကြိုလက်ခံနိုင်/Admin ပြန်စစ်ရန်/ပြင်ဆင်ရန်။ အထောက်အထားမရှိဘဲ စွပ်စွဲချက်မလုပ်ပါနှင့်။\nစာသား:\n---\n" + source + "\n---";
  const r=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify({model:MODEL,temperature:0,max_completion_tokens:900,messages:[{role:"user",content:prompt}]}),signal:AbortSignal.timeout(35000)});
  if(!r.ok){console.error("BOT08_GROQ_FAILED",r.status);throw new Error("AI_REVIEW_FAILED");}
  const d=await r.json(); const s=d?.choices?.[0]?.message?.content; if(typeof s!=="string"||!s.trim())throw new Error("EMPTY_RESULT"); return s.trim();
}

async function sendWorkforceHeartbeat() {
  const bridgeSecret = Deno.env.get("THARI_WORKFORCE_BRIDGE_SECRET") ?? "";
  if (!bridgeSecret) return;
  try {
    const response = await fetch("https://ufnwvjmzxaiaotdtrimn.supabase.co/functions/v1/thari-ai-workforce-bridge", {
      method: "POST",
      headers: { "content-type": "application/json", "x-thari-workforce-secret": bridgeSecret },
      body: JSON.stringify({
        operation: "heartbeat", bot_code: "copyright_content_bot", health_status: "healthy",
        function_name: "thari-copyright-content-webhook", function_version: 4,
        capabilities: { telegram: true, persistent_rate_limit: true, workforce_heartbeat: true }
      }),
      signal: AbortSignal.timeout(2500)
    });
    if (!response.ok) console.error("COPYRIGHT_CONTENT_BOT_HEARTBEAT_FAILED", response.status);
  } catch (error) {
    console.error("COPYRIGHT_CONTENT_BOT_HEARTBEAT_ERROR", error instanceof Error ? error.name : "unknown");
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

Deno.serve(async(req:Request)=>{
  if(req.method!=="POST")return new Response("Method not allowed",{status:405});
  const token=Deno.env.get("THARI_BOT_08_TOKEN")||""; const secret=Deno.env.get("THARI_BOT_08_WEBHOOK_SECRET")||""; const key=Deno.env.get("THARI_SHARED_GROQ_API_KEY")||"";
  const supabaseUrl=Deno.env.get("SUPABASE_URL")||""; const serviceRoleKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
  if(!token||!secret||!supabaseUrl||!serviceRoleKey)return new Response("Configuration missing",{status:503});
  if(req.headers.get("x-telegram-bot-api-secret-token")!==secret)return new Response("Unauthorized",{status:401});
  try {
    if (!(await isBotExecutionEnabled(supabaseUrl, serviceRoleKey, "copyright_content_bot"))) {
      console.info("BOT08_EXECUTION_DISABLED");
      return new Response("Bot disabled", { status: 200 });
    }
  } catch (error) {
    console.error("BOT08_REGISTRY_GUARD_FAILED", error instanceof Error ? error.message : "unknown");
    return new Response("Bot registry unavailable", { status: 503 });
  }


  const declaredLength=Number(req.headers.get("content-length")||"0"); if(declaredLength>16384)return new Response("Too large",{status:413});
  const raw=await req.text(); if(new TextEncoder().encode(raw).length>16384)return new Response("Too large",{status:413});
  let u:any;try{u=JSON.parse(raw);}catch{return new Response("Bad JSON",{status:400});}
  const m=u?.message, chat=Number(m?.chat?.id), uid=Number(m?.from?.id), update=Number(u?.update_id);
  if(!Number.isSafeInteger(chat)||!Number.isSafeInteger(uid)||!Number.isSafeInteger(update)||m?.chat?.type!=="private")return new Response("OK");
  if(!ADMIN.has(uid))return new Response("OK");
  try { const security=await claimUpdateAndCheckRateLimit(supabaseUrl,serviceRoleKey,update,uid); if(security.duplicate||!security.allowed)return new Response("OK"); }
  catch(e) { console.error("BOT08_SECURITY_CHECK_FAILED",e instanceof Error?e.message:"unknown"); return new Response("Security check unavailable",{status:503}); }
  const t=typeof m.text==="string"?m.text.trim():"";
  try {
    if(/^\/start(?:@\w+)?(?:\s|$)/i.test(t)) await send(token,chat,"မင်္ဂလာပါ။ THARI BOOKS | Copyright & Content Checker မှ ကြိုဆိုပါတယ်။\nစာသားကို မူပိုင်ခွင့်အန္တရာယ်နှင့် အကြောင်းအရာအတွက် အကြိုစစ်ဆေးပေးပါတယ်။\n/help — အသုံးပြုပုံ\n/ping — ချိတ်ဆက်မှုစမ်းရန်");
    else if(/^\/help(?:@\w+)?(?:\s|$)/i.test(t)) await send(token,chat,"Bot 08 — Copyright & Content Checker\nစာသားကို တိုက်ရိုက်ပို့ပါ (12,000 characters အထိ)။\nဤသည် AI အကြိုစစ်ဆေးမှုသာဖြစ်ပြီး အင်တာနက်ရှိ မူပိုင်ခွင့်ဒေတာဘေ့စ်နှင့် မတိုက်စစ်နိုင်ပါ။ Admin အတည်ပြုချက်ကို အစားမထိုးပါ။");
    else if(/^\/ping(?:@\w+)?(?:\s|$)/i.test(t)) { await sendWorkforceHeartbeat(); await send(token,chat,"PONG — Bot 08 webhook ချိတ်ဆက်မှု အလုပ်လုပ်နေပါတယ်。"); }
    else if(!t) await send(token,chat,"စစ်ဆေးလိုသော စာသားကို တိုက်ရိုက်ပို့ပေးပါ။ PDF/DOCX ဖိုင်စစ်ဆေးမှု မပါသေးပါ။ /help ကိုကြည့်ပါ။");
    else if(t.length>12000) await send(token,chat,"စာသားသည် 12,000 characters ထက်ကျော်နေပါတယ်။ အပိုင်းခွဲပြီး ပို့ပါ။");
    else if(!key) await send(token,chat,"THARI_SHARED_GROQ_API_KEY ကို Supabase Secrets ထဲတွင် မတွေ့ပါ။ ရှိပြီးသား shared key ကို Admin က စစ်ဆေးပေးပါ။");
    else { const report=await review(key,t); await send(token,chat,"THARI BOOKS — Copyright & Content အကြိုစစ်ဆေးချက်\n\n"+report+"\n\nမှတ်ချက် — AI အကြိုစစ်ဆေးမှုသာဖြစ်ပြီး မူပိုင်ခွင့်အခြေအနေကို ဥပဒေအရ အတည်မပြုနိုင်ပါ။"); }
  } catch(e) { console.error("BOT08_HANDLER_FAILED",e instanceof Error?e.message:"unknown"); try{await send(token,chat,"ယာယီအခက်အခဲရှိနေပါတယ်။ ခဏနေရင် ထပ်စမ်းပါ။");}catch{} }
  return new Response("OK");
});