import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED = new Set([
  "admin_control_bot", "store_bot", "nova_intelligence_bot", "marketing_bot",
  "catalog_manager_bot", "pdf_ocr_bot", "image_quality_bot", "copyright_content_bot",
]);
const MESSAGE_TYPES = new Set(["task_update","finding","handoff","decision_request","status","warning","result"]);
const TASK_TYPES = new Set(["plan","write","edit","fact_check","format_pdf","audit","report","security_review"]);
const MAX_BODY = 12000;

function safeEqual(a: string, b: string): boolean {
  const aa = new TextEncoder().encode(a), bb = new TextEncoder().encode(b);
  if (aa.length !== bb.length) return false;
  let diff = 0;
  for (let i=0;i<aa.length;i++) diff |= aa[i] ^ bb[i];
  return diff === 0;
}
function json(data: unknown, status=200) {
  return new Response(JSON.stringify(data), {status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}});
}
function getDbCredential() {
  const legacy=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??"";
  if (legacy) return legacy;
  const raw=Deno.env.get("SUPABASE_SECRET_KEYS")??"";
  if(raw){try{const parsed=JSON.parse(raw);if(typeof parsed?.default==="string"&&parsed.default)return parsed.default;}catch{}}
  return "";
}
async function rpc(base:string,key:string,name:string,body:unknown) {
  return await fetch(`${base}/rest/v1/rpc/${name}`,{
    method:"POST",
    headers:{apikey:key,authorization:`Bearer ${key}`,"content-type":"application/json"},
    body:JSON.stringify(body),
    signal:AbortSignal.timeout(10000)
  });
}

Deno.serve(async (req:Request)=>{
  if(req.method!=="POST") return json({ok:false,error:"method_not_allowed"},405);
  const expected=Deno.env.get("THARI_WORKFORCE_BRIDGE_SECRET")??"";
  const supplied=req.headers.get("x-thari-workforce-secret")??"";
  if(!expected||!supplied||!safeEqual(expected,supplied)) return json({ok:false,error:"unauthorized"},401);
  const projectUrl=Deno.env.get("SUPABASE_URL")??"";
  const dbKey=getDbCredential();
  if(!projectUrl||!dbKey) return json({ok:false,error:"server_configuration_missing"},503);
  const raw=await req.text();
  if(new TextEncoder().encode(raw).byteLength>MAX_BODY) return json({ok:false,error:"payload_too_large"},413);
  let body:any; try{body=JSON.parse(raw);}catch{return json({ok:false,error:"invalid_json"},400);}
  const botCode=typeof body?.bot_code==="string"?body.bot_code:"";
  if(!ALLOWED.has(botCode)) return json({ok:false,error:"invalid_bot_code"},400);
  const registryUrl = new URL("/rest/v1/thari_bot_registry", projectUrl);
  registryUrl.searchParams.set("select", "status,access_scope");
  registryUrl.searchParams.set("bot_code", "eq." + botCode);
  registryUrl.searchParams.set("limit", "1");
  const registryResponse = await fetch(registryUrl, {
    headers: { apikey: dbKey, authorization: "Bearer " + dbKey, accept: "application/json" },
    signal: AbortSignal.timeout(4000)
  });
  if (!registryResponse.ok) return json({ok:false,error:"bot_registry_unavailable"},503);
  const registryRows = await registryResponse.json();
  const registry = Array.isArray(registryRows) ? registryRows[0] : null;
  if (!registry || registry.status !== "active" || registry.access_scope?.execution_enabled !== true) {
    return json({ok:false,error:"bot_execution_disabled"},403);
  }
  const headers={apikey:dbKey,authorization:`Bearer ${dbKey}`,"content-type":"application/json",prefer:"return=representation"};
  const base=projectUrl.replace(/\/$/,"");
  const operation=body?.operation;
  try {
    if(operation==="heartbeat"){
      const health=["healthy","degraded","offline","unknown","isolated"].includes(body.health_status)?body.health_status:"healthy";
      const payload={bot_code:botCode,health_status:health,last_seen_at:new Date().toISOString(),
        function_name:typeof body.function_name==="string"?body.function_name.slice(0,100):null,
        function_version:Number.isInteger(body.function_version)?body.function_version:null,
        capabilities:body.capabilities&&typeof body.capabilities==="object"&&!Array.isArray(body.capabilities)?body.capabilities:{},
        last_error_code:typeof body.last_error_code==="string"?body.last_error_code.slice(0,100):null,updated_at:new Date().toISOString()};
      const r=await fetch(`${base}/rest/v1/thari_ai_group_heartbeats?on_conflict=bot_code`,{method:"POST",headers:{...headers,prefer:"resolution=merge-duplicates,return=representation"},body:JSON.stringify(payload),signal:AbortSignal.timeout(8000)});
      if(!r.ok)return json({ok:false,error:"heartbeat_write_failed"},502);
      return json({ok:true,operation:"heartbeat",bot_code:botCode});
    }
    if(operation==="memory_write"){
      const key=typeof body.conversation_key==="string"?body.conversation_key.trim():"";
      const content=body.content;
      if(!key||key.length>160||!content||typeof content!=="object"||Array.isArray(content))return json({ok:false,error:"invalid_memory_payload"},400);
      const payload={conversation_key:key,sender_bot_code:botCode,message_type:MESSAGE_TYPES.has(body.message_type)?body.message_type:"status",
        content,trust_state:"unverified",sensitivity:body.sensitivity==="restricted"?"restricted":"internal",
        related_task_id:typeof body.related_task_id==="string"?body.related_task_id:null};
      const r=await fetch(`${base}/rest/v1/thari_ai_group_memory`,{method:"POST",headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(8000)});
      if(!r.ok)return json({ok:false,error:"memory_write_failed"},502);
      return json({ok:true,operation:"memory_write",trust_state:"unverified"});
    }
    if(operation==="memory_read"){
      const key=typeof body.conversation_key==="string"?body.conversation_key.trim():"";
      if(!key||key.length>160)return json({ok:false,error:"invalid_conversation_key"},400);
      const url=new URL(`${base}/rest/v1/thari_ai_group_memory`);
      url.searchParams.set("select","id,conversation_key,sender_bot_code,message_type,content,trust_state,sensitivity,related_task_id,created_at");
      url.searchParams.set("conversation_key",`eq.${key}`);url.searchParams.set("sensitivity","eq.internal");
      url.searchParams.set("order","created_at.desc");url.searchParams.set("limit","30");
      const r=await fetch(url,{headers:{apikey:dbKey,authorization:`Bearer ${dbKey}`},signal:AbortSignal.timeout(8000)});
      if(!r.ok)return json({ok:false,error:"memory_read_failed"},502);
      return json({ok:true,operation:"memory_read",messages:await r.json()});
    }
    if(operation==="task_create"){
      const assigned=typeof body.assigned_worker_code==="string"?body.assigned_worker_code:"";
      const type=typeof body.task_type==="string"?body.task_type:"";
      const title=typeof body.task_title==="string"?body.task_title.trim():"";
      if(!ALLOWED.has(assigned)||!TASK_TYPES.has(type)||title.length<3||title.length>180||
        !body.payload||typeof body.payload!=="object"||Array.isArray(body.payload)||JSON.stringify(body.payload).length>10000)
        return json({ok:false,error:"invalid_task_request"},400);
      const r=await rpc(base,dbKey,"thari_enqueue_worker_task",{
        p_origin_bot_code:botCode,p_assigned_worker_code:assigned,p_task_type:type,p_payload:body.payload,
        p_task_title:title,p_requested_by_telegram_user_id:Number.isSafeInteger(body.requested_by_telegram_user_id)?body.requested_by_telegram_user_id:null,
        p_approval_required:body.approval_required!==false,p_parent_task_id:typeof body.parent_task_id==="string"?body.parent_task_id:null,
        p_idempotency_key:typeof body.idempotency_key==="string"?body.idempotency_key.slice(0,180):null
      });
      if(!r.ok)return json({ok:false,error:"task_create_failed"},502);
      return json({ok:true,operation:"task_create",task:await r.json()});
    }
    if(operation==="task_claim"){
      const r=await rpc(base,dbKey,"thari_claim_worker_task",{p_worker_code:botCode});
      if(!r.ok)return json({ok:false,error:"task_claim_failed"},409);
      return json({ok:true,operation:"task_claim",tasks:await r.json()});
    }
    if(operation==="task_complete"||operation==="task_fail"){
      const taskId=typeof body.task_id==="string"?body.task_id:"";
      if(!/^[0-9a-f-]{36}$/i.test(taskId))return json({ok:false,error:"invalid_task_id"},400);
      const r=await rpc(base,dbKey,"thari_finish_worker_task",{
        p_task_id:taskId,p_worker_code:botCode,p_status:operation==="task_complete"?"completed":"failed",
        p_result:body.result&&typeof body.result==="object"&&!Array.isArray(body.result)?body.result:null,
        p_error_message:typeof body.error_message==="string"?body.error_message.slice(0,1000):null
      });
      if(!r.ok)return json({ok:false,error:"task_finish_failed"},502);
      return json({ok:true,operation,result:await r.json()});
    }
    return json({ok:false,error:"unsupported_operation"},400);
  } catch(e) {
    console.error("WORKFORCE_BRIDGE_ERROR",e instanceof Error?e.message:"unknown");
    return json({ok:false,error:"bridge_internal_error"},500);
  }
});