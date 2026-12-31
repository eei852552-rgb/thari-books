import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MODEL = "openai/gpt-oss-20b";
const BASE = Deno.env.get("SUPABASE_URL") || "";
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default || "";
const GROQ = Deno.env.get("THARI_SHARED_GROQ_API_KEY") || Deno.env.get("GROQ_API_KEY") || "";
const OPENROUTER = Deno.env.get("OPENROUTER_API_KEY") || "";
const GEMINI = Deno.env.get("GEMINI_API_KEY") || "";
const SYSTEM = "သင်သည် THARI BOOKS အတွက် မြန်မာဘာသာ မူရင်းစာအုပ်မူကြမ်းရေးသားသူဖြစ်သည်။ အခြားစာရေးဆရာ၏ စတိုင်မတုပပါနှင့်၊ အခြားစာအုပ်မှ မကူးပါနှင့်။ မူပိုင်ခွင့်ရှင်းလင်းပြီးသားဟု မဆိုပါနှင့်။ အများပြည်သူထံ မတင်ပါနှင့်။";

function out(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
function h() {
  return { apikey: KEY, authorization: "Bearer " + KEY, "content-type": "application/json" };
}
async function rpc(name: string, data: unknown) {
  const r = await fetch(BASE + "/rest/v1/rpc/" + name, { method: "POST", headers: h(), body: JSON.stringify(data), signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("rpc_" + name + "_" + r.status);
  return await r.json();
}
async function readProject(id: string) {
  const u = new URL(BASE + "/rest/v1/thari_ebook_projects");
  u.searchParams.set("id", "eq." + id);
  u.searchParams.set("select", "id,title,category_id,synopsis,target_words,status,draft_content,manuscript_text,generation_attempts,admin_approved_at");
  u.searchParams.set("limit", "1");
  const r = await fetch(u, { headers: h(), signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("project_read_" + r.status);
  const rows = await r.json();
  if (!rows.length) throw new Error("project_not_found");
  return rows[0];
}
async function update(table: string, id: string, data: unknown) {
  const u = new URL(BASE + "/rest/v1/" + table);
  u.searchParams.set("id", "eq." + id);
  const r = await fetch(u, { method: "PATCH", headers: { ...h(), prefer: "return=representation" }, body: JSON.stringify(data), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("update_" + table + "_" + r.status);
  return await r.json();
}
async function ask(prompt: string, tokens: number, temperature: number) {
  const providers = [
    { name: "Groq", key: GROQ, url: "https://api.groq.com/openai/v1/chat/completions", model: MODEL, kind: "openai" },
    { name: "OpenRouter", key: OPENROUTER, url: "https://openrouter.ai/api/v1/chat/completions", model: "openrouter/free", kind: "openai" },
    { name: "Gemini", key: GEMINI, url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", model: "gemini-3.5-flash-lite", kind: "gemini" }
  ];
  const failures: string[] = [];
  for (const p of providers) {
    if (!p.key) continue;
    try {
      const isGemini = p.kind === "gemini";
      const requestBody: any = isGemini
        ? { contents: [{ role: "user", parts: [{ text: SYSTEM + "\\n\\n" + prompt }] }], generationConfig: { maxOutputTokens: tokens, temperature: temperature } }
        : { model: p.model, messages: [{ role: "system", content: SYSTEM }, { role: "user", content: prompt }], temperature: temperature };
      if (!isGemini && p.name === "Groq") requestBody.max_completion_tokens = tokens;
      if (!isGemini && p.name !== "Groq") requestBody.max_tokens = tokens;
      const r = await fetch(p.url, {
        method: "POST",
        headers: isGemini ? { "x-goog-api-key": p.key, "content-type": "application/json" } : { authorization: "Bearer " + p.key, "content-type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(70000)
      });
      if (!r.ok) {
        failures.push(p.name + ":" + r.status);
        console.warn("EBOOK_AI_PROVIDER_FAILED", p.name, r.status);
        continue;
      }
      const data = await r.json();
      const content = isGemini
        ? (((data.candidates || [])[0] || {}).content || {}).parts
        : ((((data.choices || [])[0] || {}).message || {}).content);
      let text = "";
      if (isGemini && Array.isArray(content)) text = content.map((x: any) => x.text || "").join("");
      else if (typeof content === "string") text = content;
      else if (Array.isArray(content)) text = content.map((x: any) => typeof x.text === "string" ? x.text : "").join("");
      if (text.trim()) return text.trim();
      failures.push(p.name + ":empty");
      console.warn("EBOOK_AI_PROVIDER_EMPTY", p.name);
    } catch (e) {
      failures.push(p.name + ":error");
      console.warn("EBOOK_AI_PROVIDER_ERROR", p.name, e instanceof Error ? e.name : "unknown");
    }
  }
  throw new Error("all_ai_providers_failed:" + failures.join(","));
}
function parseJson(raw: string) {
  const cleaned = raw.replace(/^\u0060\u0060\u0060(?:json)?\s*/i, "").replace(/\s*\u0060\u0060\u0060$/, "").trim();
  const a = cleaned.indexOf("{");
  const b = cleaned.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("ai_json_missing");
  return JSON.parse(cleaned.slice(a, b + 1));
}
function manuscript(title: string, synopsis: string, chapters: any[]) {
  return [title, "အကျဉ်းချုပ်\n" + synopsis].concat(chapters.map((c, i) => "အခန်း " + (i + 1) + " — " + c.title + "\n\n" + c.content)).join("\n\n");
}
async function finish(job: any, result: unknown) {
  await update("thari_ebook_jobs", job.id, { status: "completed", result: result, error_message: null, completed_at: new Date().toISOString(), updated_at: new Date().toISOString() });
}
async function fail(job: any, err: unknown) {
  const msg = err instanceof Error ? err.message : "worker_failed";
  const retry = Number(job.attempts) < Number(job.max_attempts);
  await update("thari_ebook_jobs", job.id, { status: retry ? "queued" : "failed", run_after: new Date(Date.now() + 300000).toISOString(), locked_at: null, error_message: msg.slice(0, 500), updated_at: new Date().toISOString() });
  return { retry: retry, error: msg };
}

const AI_EBOOK_GENERATION_ENABLED = false; // Owner policy: E-books are written and uploaded manually.

Deno.serve(async (req: Request) => {
  if (!AI_EBOOK_GENERATION_ENABLED) {
    return out({
      ok: false,
      error: "AI_EBOOK_GENERATION_DISABLED",
      message: "THARI BOOKS E-books must be created and uploaded manually by the owner."
    }, 403);
  }
  if (req.method !== "POST") return out({ ok: true, service: "THARI E-book Draft Worker" });
  if (!BASE || !KEY || !GROQ) return out({ ok: false, error: "worker_configuration_missing" }, 503);
  let body: any;
  try { body = await req.json(); } catch { return out({ ok: false, error: "invalid_json" }, 400); }
  if ((body.operation !== "process_one" && body.operation !== "provider_status") || (body.operation === "process_one" && typeof body.ebook_id !== "string")) return out({ ok: false, error: "invalid_request" }, 400);
  const supplied = req.headers.get("x-thari-ebook-worker-secret") || "";
  if (supplied.length < 32) return out({ ok: false, error: "unauthorized" }, 401);
  try {
    const valid = await rpc("thari_verify_ebook_worker_secret", { p_secret: supplied });
    if (valid !== true) return out({ ok: false, error: "unauthorized" }, 401);
  } catch {
    return out({ ok: false, error: "worker_auth_unavailable" }, 503);
  }

  if (body.operation === "provider_status") return out({ ok: true, providers: { groq: Boolean(GROQ), openrouter: Boolean(OPENROUTER), gemini: Boolean(GEMINI) } });

  let job: any = null;
  try {
    const claimed = await rpc("thari_claim_ebook_job", { p_ebook_id: body.ebook_id });
    if (!Array.isArray(claimed) || !claimed.length) return out({ ok: true, processed: false, reason: "no_eligible_job" });
    job = claimed[0];
    const p = await readProject(body.ebook_id);
    if (p.admin_approved_at) throw new Error("project_is_not_a_draft");
    const draft = p.draft_content && typeof p.draft_content === "object" ? p.draft_content : {};
    const now = new Date().toISOString();

    if (job.job_type === "plan") {
      const prompt = "မြန်မာဘာသာဖြင့် မူရင်းဝတ္ထုတစ်အုပ်အတွက် အစီအစဉ်ရေးပါ။ အမျိုးအစား: " + p.category_id + "။ ရည်မှန်းစာလုံးရေ: " + p.target_words + "။ အခန်း ၄ ခန်းတိတိ ပါရမည်။ အောက်ပါ JSON ပုံစံတစ်ခုတည်းဖြင့် ပြန်ပါ: {\"title\":\"စာအုပ်အမည်\",\"synopsis\":\"အကျဉ်းချုပ်\",\"chapters\":[{\"title\":\"အခန်းအမည်\",\"summary\":\"အခန်းအကျဉ်း\"},{\"title\":\"...\",\"summary\":\"...\"},{\"title\":\"...\",\"summary\":\"...\"},{\"title\":\"...\",\"summary\":\"...\"}]}";
      const plan = parseJson(await ask(prompt, 1400, 0.65));
      if (typeof plan.title !== "string" || typeof plan.synopsis !== "string" || !Array.isArray(plan.chapters) || plan.chapters.length !== 4) throw new Error("invalid_plan");
      const next = { pilot: true, stage: "planned", outline: plan.chapters, chapters: [], created_at: now };
      await update("thari_ebook_projects", p.id, { title: plan.title.slice(0, 180), synopsis: plan.synopsis.slice(0, 3000), draft_content: next, status: "generating", generation_model: MODEL, generation_attempts: Number(p.generation_attempts || 0) + 1, last_error: null, updated_at: now });
      await finish(job, { stage: "plan", title: plan.title, chapter_count: 4 });
      return out({ ok: true, processed: true, stage: "plan", title: plan.title, job_id: job.id });
    }

    if (job.job_type === "write") {
      if (!Array.isArray(draft.outline) || draft.outline.length !== 4) throw new Error("outline_missing");
      const chapters: any[] = [];
      for (let i = 0; i < draft.outline.length; i++) {
        const ch = draft.outline[i];
        const prior = chapters.map(c => c.title + "\n" + c.content.slice(-500)).join("\n");
        const prompt = "စာအုပ်အမည်: " + p.title + "\nအကျဉ်းချုပ်: " + p.synopsis + "\nအခန်း " + (i + 1) + "/4: " + ch.title + "\nအခန်းအကျဉ်း: " + ch.summary + "\nယခင်အခန်းအဆက်: " + (prior || "ပထမအခန်း") + "\nဤအခန်းကို မြန်မာဘာသာဖြင့် ၇၀၀-၈၀၀ ဝန်းကျင် စကားလုံးဖြင့် အသေးစိတ်ရေးပါ။ ဇာတ်ကောင်၊ အချိန်စဉ်၊ နေရာနှင့် အကြောင်းအရာ တစ်သမတ်တည်းရှိပါစေ။ အခန်းခေါင်းစဉ်နှင့် စာသားသာ ပြန်ပါ။";
        let content = "";
        for (let attempt = 0; attempt < 2; attempt++) {
          const detailedPrompt = prompt + "\\nအရေးကြီးသည် — အကျဉ်းချုပ်မဟုတ်ဘဲ အခန်းအပြည့်အစုံရေးပါ။ အနည်းဆုံး မြန်မာအက္ခရာ ၁၈၀၀ ကျော်ပါစေ။";
          content = await ask(detailedPrompt, 2600, 0.65);
          if (content.length >= 1500) break;
        }
        if (content.length < 1200) throw new Error("chapter_too_short_" + (i + 1));
        chapters.push({ title: String(ch.title), content: content });
      }
      const text = manuscript(p.title, p.synopsis, chapters);
      const next = { ...draft, stage: "written", chapters: chapters, raw_chapters: chapters, written_at: now };
      await update("thari_ebook_projects", p.id, { draft_content: next, manuscript_text: text, status: "generating", updated_at: now });
      await finish(job, { stage: "write", chapter_count: chapters.length, character_count: text.length });
      return out({ ok: true, processed: true, stage: "write", chapter_count: chapters.length, character_count: text.length, job_id: job.id });
    }

    if (job.job_type === "edit") {
      if (!Array.isArray(draft.chapters) || draft.chapters.length !== 4) throw new Error("chapters_missing");
      const edited: any[] = [];
      for (const ch of draft.chapters) {
        const feedback = draft.ai_review && Array.isArray(draft.ai_review.issues) ? draft.ai_review.issues.join("။ ") : "";
        const prompt = "အောက်ပါ မြန်မာဝတ္ထုအခန်းကို အရည်အသွေးပြန်လည်ပြုပြင်ပါ။ ထပ်ခါတလဲလဲ စာကြောင်းများကို ဖယ်ရှားပါ။ အချိန်စဉ်ကို ရှင်းလင်းတိကျစေပါ။ ဇာတ်ကောင်၏ ရည်ရွယ်ချက်နှင့် တုံ့ပြန်မှုကို တစ်သမတ်တည်းဖြစ်စေပါ။ ပဋိပက္ခ၊ အကြောင်းရင်းနှင့် အကျိုးဆက်ကို ပိုမိုပြည့်စုံစေပါ။ အဆုံးသတ်ကို ရှင်းလင်းစေပါ။ စာသားအရှည်ကို မလိုအပ်ဘဲ မလျှော့ပါနှင့်။ စစ်ဆေးချက်များ: " + feedback + "\\nခေါင်းစဉ်: " + ch.title + "\\n\\n" + ch.content + "\\n\\nပြင်ဆင်ထားသော အခန်းစာသားသာ ပြန်ပါ။";
        const revised = await ask(prompt, 2600, 0.2);
        const finalContent = revised.length >= ch.content.length * 0.8 ? revised : ch.content;
        edited.push({ title: ch.title, content: finalContent });
      }
      const text = manuscript(p.title, p.synopsis, edited);
      const next = { ...draft, stage: "edited", chapters: edited, edited_at: now };
      await update("thari_ebook_projects", p.id, { draft_content: next, manuscript_text: text, status: "reviewing", updated_at: now });
      await finish(job, { stage: "edit", chapter_count: edited.length, character_count: text.length });
      return out({ ok: true, processed: true, stage: "edit", chapter_count: edited.length, character_count: text.length, job_id: job.id });
    }

    if (job.job_type === "fact_check") {
      if (typeof p.manuscript_text !== "string" || p.manuscript_text.length < 3000) throw new Error("manuscript_too_short");
      const prompt = "ဤမူရင်းဝတ္ထုမူကြမ်းကို ဇာတ်လမ်းအတွင်း ဆက်စပ်ညီညွတ်မှု၊ ဇာတ်ကောင်အမည်၊ အချိန်စဉ်နှင့် အဆုံးသတ်အတွက်သာ စစ်ဆေးပါ။ အပြင်လောကအချက်အလက်အတည်ပြုချက် သို့မဟုတ် မူပိုင်ခွင့်ရှင်းလင်းချက် မပေးပါနှင့်။ JSON တစ်ခုတည်းဖြင့် ပြန်ပါ: {\"continuity\":\"pass သို့မဟုတ် needs_review\",\"character_consistency\":\"pass သို့မဟုတ် needs_review\",\"timeline\":\"pass သို့မဟုတ် needs_review\",\"issues\":[\"...\"]}\n\n" + p.manuscript_text.slice(0, 16000);
      const review = parseJson(await ask(prompt, 1000, 0.1));
      const next = { ...draft, stage: "ai_reviewed", ai_review: review, reviewed_at: now };
      await update("thari_ebook_projects", p.id, { draft_content: next, review_notes: JSON.stringify(review).slice(0, 5000), status: "reviewing", updated_at: now, quality_checks: { originality: false, fact_check: false, cover_review: false, pdf_validated: false, burmese_proofread: false } });
      await finish(job, { stage: "fact_check", review: review, note: "AI internal consistency review only; human proofread and rights verification remain required." });
      return out({ ok: true, processed: true, stage: "fact_check", review: review, job_id: job.id });
    }
    throw new Error("unsupported_stage_" + job.job_type);
  } catch (err) {
    if (job && job.id) {
      const result = await fail(job, err).catch(() => ({ retry: false, error: "job_update_failed" }));
      return out({ ok: false, processed: true, stage: job.job_type, retry: result.retry, error: result.error }, 502);
    }
    return out({ ok: false, error: err instanceof Error ? err.message : "worker_failed" }, 500);
  }
});