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

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("THARI BOOKS holiday greeting publisher", {status:200});
  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "";
    const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
    const token = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
    if (!url || !raw || !token) throw new Error("Required project secrets missing");
    const key = JSON.parse(raw).default;
    if (!key) throw new Error("Supabase key missing");
    if (!(await isStoreBotExecutionEnabled(url, key))) return new Response("Bot disabled", { status: 200 });
    const authResponse = await fetch(new URL("/rest/v1/rpc/thari_get_autopost_secret", url), {
      method:"POST",
      headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},
      body:"{}"
    });
    if (!authResponse.ok) throw new Error("Auth validation unavailable");
    const expected = await authResponse.json();
    if (req.headers.get("authorization") !== "Bearer " + expected) return new Response("Unauthorized",{status:401});
    const body = await req.json().catch(()=>({}));
    const slot = body?.slot;
    if (slot !== "year_end" && slot !== "new_year") return Response.json({ok:false,error:"Invalid slot"},{status:400});
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Yangon",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
    const p = Object.fromEntries(parts.map(x=>[x.type,x.value]));
    const localDate = p.year + "-" + p.month + "-" + p.day;
    if ((slot === "year_end" && (p.month !== "12" || p.day !== "31")) ||
        (slot === "new_year" && (p.month !== "01" || p.day !== "01"))) {
      return Response.json({ok:false,skipped:"Outside the scheduled holiday date",local_date:localDate},{status:409});
    }
    const claim = await fetch(new URL("/rest/v1/thari_greeting_post_logs",url),{
      method:"POST",
      headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json",prefer:"return=representation"},
      body:JSON.stringify({post_date:localDate,slot,status:"sending"})
    });
    if (claim.status === 409) return Response.json({ok:true,skipped:"Already posted or claimed",local_date:localDate});
    if (!claim.ok) throw new Error("Could not claim greeting post");
    const year = Number(p.year);
    const message = slot === "year_end"
      ? "🎉 နှစ်ဟောင်းကို နှုတ်ဆက်၊ နှစ်သစ်ကို ကြိုဆိုကြပါစို့။\n\nနှစ်ဟောင်းတစ်လျှောက် THARI BOOKS နဲ့အတူ စာပေကို ချစ်မြတ်နိုးဖတ်ရှုခဲ့ကြတဲ့ စာဖတ်သူအားလုံးကို ကျေးဇူးအထူးတင်ပါတယ်။\n\nလာမယ့် " + (year + 1) + " ခုနှစ်မှာ စိတ်ချမ်းသာခြင်း၊ ကိုယ်ကျန်းမာခြင်းနဲ့ အောင်မြင်မှုများ ပြည့်စုံကြပါစေ။ ❤️\n\n📚 THARI BOOKS — စာပေမှတစ်ဆင့် အတွေးအမြင်သစ်များဆီသို့။"
      : "🎊 Happy New Year " + year + " ပါ။ 🎊\n\nနှစ်သစ်မှာ THARI BOOKS ရဲ့ စာဖတ်သူမိတ်ဆွေများအားလုံး စိတ်သစ်၊ အားသစ်နဲ့ ရည်မှန်းချက်ကောင်းများ ပြည့်ဝပြီး လိုအင်ဆန္ဒများ ပြည့်စုံကြပါစေ။\n\n📖 စာပေကောင်းများနဲ့အတူ အသိပညာ၊ အတွေးအမြင်သစ်များ တိုးပွားတဲ့ နှစ်သစ်ဖြစ်ပါစေ။\n\n❤️ မင်္ဂလာရှိသော နှစ်သစ်ဖြစ်ပါစေ။\n\n📚 THARI BOOKS";
    const sent = await fetch(API + "/bot" + token + "/sendMessage",{
      method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({chat_id:CHANNEL,text:message,disable_web_page_preview:true})
    });
    const result = await sent.json().catch(()=>({}));
    if (!sent.ok || result?.ok !== true) throw new Error("Telegram rejected greeting post");
    await fetch(new URL("/rest/v1/thari_greeting_post_logs?post_date=eq."+localDate+"&slot=eq."+slot,url),{
      method:"PATCH",headers:{apikey:key,authorization:"Bearer "+key,"content-type":"application/json"},
      body:JSON.stringify({status:"sent",telegram_message_id:Number(result.result?.message_id||0)})
    });
    return Response.json({ok:true,slot,local_date:localDate,message_id:Number(result.result?.message_id||0)});
  } catch (e) {
    console.error("THARI_GREETING_POST_ERROR",e instanceof Error?e.message:"unknown");
    return Response.json({ok:false,error:"Greeting post failed"},{status:500});
  }
});