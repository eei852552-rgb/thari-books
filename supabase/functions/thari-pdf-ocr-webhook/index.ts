import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const TELEGRAM = "https://api.telegram.org";
const ADMIN_IDS = new Set<number>([8487107173]);
async function tg(token: string, method: string, body: unknown) {
 const r=await fetch(TELEGRAM+"/bot"+token+"/"+method,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const d=await r.json().catch(()=>({})); if(!r.ok||d?.ok!==true) throw new Error("TELEGRAM_API_FAILED"); return d.result;
}
async function send(token:string,chatId:number,message:string){
 const chunks=message.match(/[\s\S]{1,3500}/g)??[message]; for(const c of chunks) await tg(token,"sendMessage",{chat_id:chatId,text:c});
}
async function claim(base:string,key:string,updateId:number,userId:number){
 const r=await fetch(base+"/rest/v1/rpc/bot06_claim_update_and_rate_limit",{method:"POST",headers:{"content-type":"application/json",apikey:key,authorization:"Bearer "+key},body:JSON.stringify({p_update_id:updateId,p_user_id:userId}),signal:AbortSignal.timeout(8000)});
 if(!r.ok) throw new Error("SECURITY_GUARD_FAILED"); return await r.json();
}
async function heartbeat(base:string,key:string){
 const r=await fetch(base+"/rest/v1/thari_ai_group_heartbeats?on_conflict=bot_code",{method:"POST",headers:{"content-type":"application/json",apikey:key,authorization:"Bearer "+key,prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({bot_code:"pdf_ocr_bot",health_status:"healthy",last_seen_at:new Date().toISOString(),function_name:"thari-pdf-ocr-webhook",function_version:9,capabilities:{system_backup_manager:true,read_only_monitoring:true,pdf_ocr_backup_endpoint:"thari-pdf-ocr-backup",automatic_failover:false}}),signal:AbortSignal.timeout(8000)});
 if(!r.ok) console.error("BOT06_HEARTBEAT_WRITE_FAILED",r.status);
}
async function statusText(base:string,key:string){
 const headers={apikey:key,authorization:"Bearer "+key};
 const pair=await Promise.all([
  fetch(base+"/rest/v1/thari_bot_registry?select=bot_code,name_en,status&order=bot_code",{headers,signal:AbortSignal.timeout(8000)}),
  fetch(base+"/rest/v1/thari_ai_group_heartbeats?select=bot_code,health_status,last_seen_at,function_name,function_version&order=bot_code",{headers,signal:AbortSignal.timeout(8000)})
 ]);
 if(!pair[0].ok||!pair[1].ok) throw new Error("STATUS_READ_FAILED");
 const bots=await pair[0].json(); const hbs=await pair[1].json(); const map=new Map(hbs.map((x:any)=>[x.bot_code,x]));
 const lines=bots.map((b:any)=>{const h:any=map.get(b.bot_code);return "• "+b.name_en+" — "+b.status+" / "+(h?.health_status??"မစစ်ဆေးရသေး");});
 const own:any=map.get("pdf_ocr_bot"); lines.unshift("Bot06 Manager — "+(own?.health_status??"healthy")+" (Version 9)");
 lines.push("","မှတ်ချက် — အလိုအလျောက် failover မဖွင့်ရသေးပါ။ အရေးကြီးပြောင်းလဲမှုများအတွက် Admin အတည်ပြုချက် လိုအပ်ပါတယ်။");
 return "THARI BOOKS — SYSTEM STATUS\n\n"+lines.join("\n");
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
 if(req.method!=="POST") return new Response("Method not allowed",{status:405});
 const token=Deno.env.get("THARI_BOT_06_TOKEN")??"",secret=Deno.env.get("THARI_BOT_06_WEBHOOK_SECRET")??"",base=Deno.env.get("SUPABASE_URL")??"",key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
 if(!token||!secret||!base||!key) return new Response("Configuration missing",{status:503});
 if(req.headers.get("x-telegram-bot-api-secret-token")!==secret) return new Response("Unauthorized",{status:401});
  try {
    if (!(await isBotExecutionEnabled(base, key, "pdf_ocr_bot"))) {
      console.info("BOT06_EXECUTION_DISABLED");
      return new Response("Bot disabled", { status: 200 });
    }
  } catch (error) {
    console.error("BOT06_REGISTRY_GUARD_FAILED", error instanceof Error ? error.message : "unknown");
    return new Response("Bot registry unavailable", { status: 503 });
  }


 let u:any; try{u=await req.json();}catch{return new Response("Bad JSON",{status:400});}
 const m=u?.message,chatId=Number(m?.chat?.id),userId=Number(m?.from?.id),updateId=Number(u?.update_id);
 if(!Number.isSafeInteger(chatId)||!Number.isSafeInteger(userId)||!Number.isSafeInteger(updateId)||m?.chat?.type!=="private") return new Response("OK");
 if(!ADMIN_IDS.has(userId)) return new Response("OK");
 try{
  const g=await claim(base,key,updateId,userId); if(g?.duplicate||!g?.allowed) return new Response("OK");
  await heartbeat(base,key);
  const cmd=String(m?.text??"").trim();
  if(/^\/start(?:@\w+)?/i.test(cmd)){
   try{await tg(token,"setMyName",{name:"THARI BOOKS | System Backup Manager"});}catch{}
   await send(token,chatId,"မင်္ဂလာပါ။ THARI BOOKS | System Backup Manager မှ ကြိုဆိုပါတယ်။\n\n/status — Bot အခြေအနေ\n/ping — ချိတ်ဆက်မှုစမ်းရန်\n/help — အသုံးပြုပုံ");
  }else if(/^\/help(?:@\w+)?/i.test(cmd)){
   await send(token,chatId,"SYSTEM BACKUP MANAGER — Bot06\n\n• Bot heartbeat နှင့် အခြေအနေ စောင့်ကြည့်ခြင်း\n• PDF/OCR မူလလုပ်ဆောင်ချက်ကို အရန် Edge Function တွင် ထိန်းသိမ်းထားခြင်း\n• /status ဖြင့် Bot စာရင်းစစ်ဆေးခြင်း\n• /ping ဖြင့် ချိတ်ဆက်မှုစစ်ဆေးခြင်း\n\nအလိုအလျောက် failover မဖွင့်ရသေးပါ။ Admin အတည်ပြုချက်မရှိဘဲ အခြား Bot များကို မပြောင်းပါ။");
  }else if(/^\/ping(?:@\w+)?/i.test(cmd)){
   await send(token,chatId,"PONG — System Backup Manager အလုပ်လုပ်နေပါတယ်။");
  }else if(/^\/status(?:@\w+)?/i.test(cmd)){
   await send(token,chatId,await statusText(base,key));
  }else{await send(token,chatId,"အသုံးပြုရန် /help ကို ပို့ပါ။");}
 }catch(e){console.error("BOT06_MANAGER_ERROR",e instanceof Error?e.message:"unknown");try{await send(token,chatId,"ယာယီအခက်အခဲရှိပါတယ်။ /ping ကို ခဏနေရင် ပြန်စမ်းပါ။");}catch{}}
 return new Response("OK");
});