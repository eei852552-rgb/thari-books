import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const TELEGRAM_API = "https://api.telegram.org";
let storeBotAlertsEnabled = false;
let storeBotAlertRegistryExpiry = 0;
async function isStoreBotExecutionEnabled(base: string, serviceRoleKey: string): Promise<boolean> {
  if (storeBotAlertRegistryExpiry > Date.now()) return storeBotAlertsEnabled;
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
  storeBotAlertsEnabled = Array.isArray(rows) && rows[0]?.access_scope?.execution_enabled === true;
  storeBotAlertRegistryExpiry = Date.now() + 30000;
  return storeBotAlertsEnabled;
}
function secrets() {
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
  const webhookSecret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
  if (!url || !raw || !botToken || !webhookSecret) throw new Error("MONITOR_CONFIG_MISSING");
  const keys = JSON.parse(raw); const key = keys["default"];
  if (!key) throw new Error("MONITOR_SERVICE_KEY_MISSING");
  return { url, key, botToken, webhookSecret };
}
async function rest(url: string, key: string, path: string, init: RequestInit = {}) {
  const response = await fetch(new URL(path, url), { ...init,
    headers: { apikey: key, authorization: "Bearer " + key, accept: "application/json", ...(init.headers || {}) } });
  if (!response.ok) throw new Error("MONITOR_DB_HTTP_" + response.status);
  return response;
}
async function sendTelegram(botToken: string, chatId: number | string, text: string) {
  if (!storeBotAlertsEnabled) return;
  const response = await fetch(TELEGRAM_API + "/bot" + botToken + "/sendMessage", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: text.slice(0, 3900) }) });
  if (!response.ok) throw new Error("TELEGRAM_SEND_FAILED_" + response.status);
}
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("THARI BOOKS system monitor", { status: 200 });
  try {
    const { url, key, botToken, webhookSecret } = secrets();
    await isStoreBotExecutionEnabled(url, key);
    const auth = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    if (!auth) return new Response("Unauthorized", { status: 401 });
    const authCheck = await rest(url, key, "/rest/v1/rpc/thari_monitor_auth_ok", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ p_token: auth }) });
    if (await authCheck.json() !== true) return new Response("Unauthorized", { status: 401 });
    const snapResponse = await rest(url, key, "/rest/v1/rpc/thari_monitor_snapshot", {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    const snapshot = await snapResponse.json();
    let webhookOk = false;
    try {
      const ping = await fetch(new URL("/functions/v1/thari-telegram-webhook", url), {
        method: "POST",
        headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": webhookSecret },
        body: JSON.stringify({ update_id: 0 }),
      });
      webhookOk = ping.ok;
    } catch { webhookOk = false; }
    const issues: { type: string; summary: string; severity: string }[] = [];
    if (!webhookOk) issues.push({ type: "monitor_telegram_webhook_unreachable", summary: "The THARI BOOKS Telegram webhook failed its authenticated runtime health check.", severity: "critical" });
    if (!snapshot?.storage?.ok) issues.push({ type: "monitor_storage_unavailable", summary: "Private storage bucket thari-books-private is missing or inaccessible.", severity: "critical" });
    if (Number(snapshot?.autopost?.active_jobs ?? 0) < Number(snapshot?.autopost?.expected_jobs ?? 3)) issues.push({ type: "monitor_autopost_schedule_inactive", summary: "One or more scheduled channel Auto Post jobs are inactive or missing.", severity: "error" });
    if (Number(snapshot?.autopost?.recent_failures ?? 0) > 0) issues.push({ type: "monitor_autopost_job_failed", summary: "At least one recent channel Auto Post schedule run failed.", severity: "error" });
    if (Number(snapshot?.promotion_scheduler?.active_jobs ?? 0) < Number(snapshot?.promotion_scheduler?.expected_jobs ?? 1)) issues.push({ type: "monitor_promotion_scheduler_inactive", summary: "The marketplace promotion scheduler cron job is inactive or missing.", severity: "error" });
    if (Number(snapshot?.promotion_scheduler?.recent_failures ?? 0) > 0) issues.push({ type: "monitor_promotion_scheduler_failed", summary: "The marketplace promotion scheduler recorded a failed run during the last 30 minutes.", severity: "error" });
    if (Number(snapshot?.monitor_job?.active_jobs ?? 0) < Number(snapshot?.monitor_job?.expected_jobs ?? 1)) issues.push({ type: "monitor_self_schedule_inactive", summary: "The 15-minute THARI BOOKS system monitor cron job is inactive or missing.", severity: "critical" });
    const monitorLastRun = Date.parse(String(snapshot?.monitor_job?.last_run_at || ""));
    if (!Number.isFinite(monitorLastRun) || Date.now() - monitorLastRun > 30 * 60 * 1000) issues.push({ type: "monitor_self_schedule_stale", summary: "The THARI BOOKS system monitor has not completed a cron run within 30 minutes.", severity: "critical" });
    const myanmarClockForReport = new Date(Date.now() + 390 * 60 * 1000);
    const myanmarHourForReport = myanmarClockForReport.getUTCHours();
    const myanmarMinuteForReport = myanmarClockForReport.getUTCMinutes();
    if ((myanmarHourForReport > 20 || (myanmarHourForReport === 20 && myanmarMinuteForReport >= 15)) && snapshot?.daily_report?.status !== "sent") {
      issues.push({ type: "monitor_daily_report_not_sent", summary: "Today's 20:00 Myanmar-time Admin business report is missing or was not delivered successfully.", severity: "error" });
    }
    const aiProviderKeysConfigured = ["GROQ_API_KEY", "OPENROUTER_API_KEY", "GEMINI_API_KEY"].filter((name) => Boolean(Deno.env.get(name))).length;
    if (aiProviderKeysConfigured === 0) issues.push({ type: "monitor_ai_providers_unconfigured", summary: "No AI provider API keys are configured; AI assistance will be unavailable.", severity: "warning" });
    if (Number(snapshot?.operational_errors_30m ?? 0) > 0) issues.push({ type: "monitor_operational_errors", summary: "Operational error events were recorded during the last 30 minutes.", severity: "warning" });
    const notified: string[] = [];
    for (const issue of issues) {
      const prior = await rest(url, key, "/rest/v1/thari_operational_events?select=id&event_type=eq." + encodeURIComponent(issue.type) +
        "&occurred_at=gte." + encodeURIComponent(new Date(Date.now() - 60 * 60 * 1000).toISOString()) + "&limit=1");
      const priorRows = await prior.json(); if (Array.isArray(priorRows) && priorRows.length) continue;
      await rest(url, key, "/rest/v1/thari_operational_events", { method: "POST",
        headers: { "content-type": "application/json", prefer: "return=minimal" },
        body: JSON.stringify({ department_id: "marketplace", bot_code: "THARIBOOKS_StoreBot", severity: issue.severity,
          event_type: issue.type, summary: issue.summary, details: { source: "scheduled_system_monitor", safe: true },
          source_reference: "system-monitor-" + new Date().toISOString() }) });
      const adminsResponse = await rest(url, key, "/rest/v1/thari_admins?select=telegram_user_id&enabled=eq.true");
      const admins = await adminsResponse.json();
      for (const admin of Array.isArray(admins) ? admins : []) {
        try { await sendTelegram(botToken, Number(admin.telegram_user_id),
          "⚠️ THARI BOOKS System Monitor\nSeverity: " + issue.severity.toUpperCase() + "\n" + issue.summary +
          "\nအချိန်: " + new Date().toISOString() + "\n/system_health နှင့် /system_events ဖြင့် စစ်ဆေးပါ။"); }
        catch (e) { console.error("THARI_MONITOR_ADMIN_ALERT_FAILED", e instanceof Error ? e.name : "unknown"); }
      }
      notified.push(issue.type);
    }

    // One daily aggregate report to enabled Admins at 20:00 Myanmar time.
    const myanmarNow = new Date(Date.now() + 390 * 60 * 1000);
    if (myanmarNow.getUTCHours() === 20) {
      const yyyy = myanmarNow.getUTCFullYear();
      const mm = String(myanmarNow.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(myanmarNow.getUTCDate()).padStart(2, "0");
      const reportDate = yyyy + "-" + mm + "-" + dd;
      const analyticsResponse = await rest(url, key, "/rest/v1/rpc/thari_admin_business_analytics", {
        method: "POST", headers: { "content-type": "application/json" }, body: "{}"
      });
      const analytics = await analyticsResponse.json();
      const reportLookup = await rest(url, key, "/rest/v1/thari_daily_reports?select=id,status&report_date=eq." +
        reportDate + "&limit=1");
      const existingRows = await reportLookup.json();
      if (!Array.isArray(existingRows) || existingRows.length === 0) {
        await rest(url, key, "/rest/v1/thari_daily_reports?on_conflict=report_date", {
          method: "POST",
          headers: { "content-type": "application/json", prefer: "resolution=ignore-duplicates,return=minimal" },
          body: JSON.stringify({ report_date: reportDate, status: "ready", report_data: analytics, generated_at: new Date().toISOString() })
        });
      }
      const dailyLookup = await rest(url, key, "/rest/v1/thari_daily_reports?select=id,status&report_date=eq." +
        reportDate + "&limit=1");
      const dailyRows = await dailyLookup.json();
      const dailyRow = Array.isArray(dailyRows) ? dailyRows[0] : null;
      if (dailyRow && dailyRow.status !== "sent") {
        const adminsResponse = await rest(url, key, "/rest/v1/thari_admins?select=telegram_user_id&enabled=eq.true");
        const admins = await adminsResponse.json();
        const sellers = analytics.sellers || {};
        const products = analytics.products || {};
        const subscriptions = analytics.subscription_revenue || {};
        const ebooks = analytics.ebook_sales || {};
        const channel = analytics.channel_posts_30d || {};
        const operations = analytics.operations_30d || {};
        const summary = "📊 THARI BOOKS — နေ့စဉ်လုပ်ငန်းအစီရင်ခံစာ\\nရက်စွဲ: " + reportDate +
          "\\nSeller: " + (sellers.approved || 0) + " Approved / " + (sellers.total || 0) + " Total" +
          "\\nProduct: " + (products.approved || 0) + " Approved / " + (products.total || 0) + " Total" +
          "\\nSeller Package Verified ဝင်ငွေ (ဒီလ): " + Number(subscriptions.month_revenue_mmk || 0).toLocaleString("en-US") + " ကျပ်" +
          "\\nE-book Verified Payment: " + Number(ebooks.verified_payment_amount_mmk || 0).toLocaleString("en-US") + " ကျပ်" +
          "\\nE-book Order: " + (ebooks.orders_total || 0) + " | Paid: " + (ebooks.paid_orders || 0) +
          "\\nChannel Posts (30 ရက်): " + (channel.sent_30d || 0) + " Sent / " + (channel.failed_30d || 0) + " Failed" +
          "\\nOperational Errors (30 ရက်): " + (operations.errors_30d || 0) +
          "\\nSales Gate: " + (analytics.sales_enabled === true ? "OPEN" : "CLOSED") +
          "\\n\\nBuyer Marketplace ငွေသည် Seller ထံတိုက်ရိုက်ရောက်ရှိပြီး THARI BOOKS ဝင်ငွေမဟုတ်ပါ။ Package ကြေးကို Verified ဖြစ်မှသာ ဝင်ငွေအဖြစ်တွက်ထားပါသည်။";
        let sentCount = 0;
        let failedCount = 0;
        for (const admin of Array.isArray(admins) ? admins : []) {
          try { await sendTelegram(botToken, Number(admin.telegram_user_id), summary); sentCount++; }
          catch (e) { failedCount++; console.error("THARI_DAILY_REPORT_DELIVERY_FAILED", e instanceof Error ? e.name : "unknown"); }
        }
        if (sentCount > 0 && failedCount === 0) {
          await rest(url, key, "/rest/v1/thari_daily_reports?id=eq." + encodeURIComponent(String(dailyRow.id)), {
            method: "PATCH", headers: { "content-type": "application/json", prefer: "return=minimal" },
            body: JSON.stringify({ status: "sent", sent_at: new Date().toISOString(), delivery_reference: "telegram_admin_daily_report" })
          });
        } else {
          await rest(url, key, "/rest/v1/thari_daily_reports?id=eq." + encodeURIComponent(String(dailyRow.id)), {
            method: "PATCH", headers: { "content-type": "application/json", prefer: "return=minimal" },
            body: JSON.stringify({ status: "failed", error_message: failedCount > 0 ? "One or more Admin Telegram deliveries failed." : "No enabled Admin recipients were found." })
          });
        }
      }
    }
    return new Response(JSON.stringify({ ok: true, checked_at: snapshot.checked_at, telegram_webhook: webhookOk ? "ok" : "error",
      issues: issues.map(x => ({ type: x.type, severity: x.severity })), new_alerts: notified,
      sales_enabled: snapshot.sales_enabled === true }), { headers: { "content-type": "application/json" } });
  } catch (e) { console.error("THARI_SYSTEM_MONITOR_FAILED", e instanceof Error ? e.message : "unknown"); return new Response("Monitor failed", { status: 500 }); }
});
