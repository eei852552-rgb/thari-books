import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, LogOut, RefreshCw, ShieldAlert } from "lucide-react";
import { Link } from "wouter";
import "./Admin.css";

const statusLabels: Record<string, string> = {
  pending_payment: "ငွေလွှဲရန် စောင့်ဆိုင်း",
  payment_review: "ငွေလွှဲစစ်ဆေးရန်",
  paid: "ငွေလက်ခံပြီး",
  rejected: "ငွေလွှဲမမှန်",
  fulfilled: "စာအုပ်ပေးပို့ပြီး",
};

export default function Admin() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const utils = trpc.useUtils();
  const session = trpc.adminAuth.me.useQuery();
  const orders = trpc.orders.adminList.useQuery(undefined, { enabled: session.data === true, retry: false });
  const login = trpc.adminAuth.login.useMutation({
    onSuccess: async () => {
      setPassword("");
      await utils.adminAuth.me.invalidate();
      await utils.orders.adminList.invalidate();
    },
  });
  const logout = trpc.adminAuth.logout.useMutation({
    onSuccess: async () => {
      await utils.adminAuth.me.invalidate();
      await utils.orders.adminList.reset();
    },
  });
  const update = trpc.orders.adminUpdate.useMutation({
    onSuccess: () => utils.orders.adminList.invalidate(),
  });

  if (session.isLoading) {
    return <main className="thari-admin min-h-screen bg-slate-950 p-6 text-slate-100">Admin စာမျက်နှာ ဖွင့်နေသည်…</main>;
  }

  if (session.error) {
    return (
      <main className="thari-admin min-h-screen bg-slate-950 p-6 text-slate-100">
        <div className="mx-auto max-w-xl rounded-2xl border border-amber-500/30 bg-slate-900 p-6">
          <ShieldAlert className="mb-3 text-amber-400" size={28} />
          <h1 className="text-xl font-semibold">Server မချိတ်ဆက်နိုင်သေးပါ</h1>
          <p className="mt-2 text-sm text-slate-300">ကိုယ်ပိုင် Backend Server တင်ပြီးမှ Admin စနစ်ကို အသုံးပြုနိုင်ပါမယ်။</p>
          <p className="mt-3 break-words text-xs text-slate-500">{session.error.message}</p>
          <Link href="/" className="mt-5 inline-flex items-center gap-2 text-sm text-cyan-300"><ArrowLeft size={16} /> Website သို့ပြန်ရန်</Link>
        </div>
      </main>
    );
  }

  if (session.data !== true) {
    return (
      <main className="thari-admin min-h-screen bg-slate-950 px-4 py-10 text-slate-100">
        <form
          onSubmit={event => {
            event.preventDefault();
            login.mutate({ username, password });
          }}
          className="mx-auto max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl"
        >
          <p className="text-xs tracking-[0.24em] text-cyan-300">NEXORA E-BOOK</p>
          <h1 className="mt-2 text-2xl font-bold">Admin Login</h1>
          <p className="mt-2 text-sm text-slate-400">စီမံခန့်ခွဲသူအကောင့်ဖြင့် ဝင်ရောက်ပါ။</p>
          <label className="mt-6 block text-sm text-slate-300" htmlFor="admin-username">အကောင့်အမည်</label>
          <input id="admin-username" autoComplete="username" value={username} onChange={event => setUsername(event.target.value)} required maxLength={100} className="mt-2 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-cyan-400" />
          <label className="mt-4 block text-sm text-slate-300" htmlFor="admin-password">စကားဝှက်</label>
          <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} required maxLength={256} className="mt-2 min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 text-white outline-none focus:border-cyan-400" />
          {login.error && <p role="alert" className="mt-3 text-sm text-red-300">{login.error.message}</p>}
          <button type="submit" disabled={login.isPending} className="mt-6 min-h-11 w-full rounded-xl bg-cyan-400 px-4 font-semibold text-slate-950 disabled:opacity-50">
            {login.isPending ? "ဝင်ရောက်နေသည်…" : "ဝင်ရောက်မည်"}
          </button>
          <Link href="/" className="mt-5 inline-flex items-center gap-2 text-sm text-cyan-300"><ArrowLeft size={16} /> Website သို့ပြန်ရန်</Link>
        </form>
      </main>
    );
  }

  if (orders.isLoading) {
    return <main className="thari-admin min-h-screen bg-slate-950 p-6 text-slate-100">အော်ဒါစာရင်း ဖွင့်နေသည်…</main>;
  }

  if (orders.error) {
    return (
      <main className="thari-admin min-h-screen bg-slate-950 p-6 text-slate-100">
        <div className="mx-auto max-w-xl rounded-2xl border border-amber-500/30 bg-slate-900 p-6">
          <ShieldAlert className="mb-3 text-amber-400" size={28} />
          <h1 className="text-xl font-semibold">Database ချိတ်ဆက်မှု မအောင်မြင်ပါ</h1>
          <p className="mt-2 break-words text-xs text-slate-500">{orders.error.message}</p>
        </div>
      </main>
    );
  }

  return (
    <main className="thari-admin min-h-screen bg-slate-950 px-4 py-8 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.24em] text-cyan-300">NEXORA E-BOOK</p>
            <h1 className="mt-1 text-2xl font-bold">အော်ဒါ စီမံခန့်ခွဲမှု</h1>
            <p className="mt-1 text-sm text-slate-400">နောက်ဆုံးအော်ဒါ ၁၀၀ ခုအထိ ပြသထားသည်။</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => orders.refetch()} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"><RefreshCw size={15} /> ပြန်စစ်ရန်</button>
            <button onClick={() => logout.mutate()} disabled={logout.isPending} className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800"><LogOut size={15} /> ထွက်ရန်</button>
            <Link href="/" className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950">Website <ArrowLeft size={15} /></Link>
          </div>
        </header>

        {update.error && <p role="alert" className="mb-4 rounded-xl border border-red-500/30 bg-red-950/40 p-3 text-sm text-red-200">{update.error.message}</p>}
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
          <div className="border-b border-slate-800 px-4 py-3 text-sm text-slate-400">အော်ဒါစုစုပေါင်း — {orders.data?.length ?? 0}</div>
          {!orders.data?.length ? (
            <div className="p-8 text-center text-sm text-slate-400">အော်ဒါမရှိသေးပါ။</div>
          ) : (
            <div className="divide-y divide-slate-800">
              {orders.data.map(order => (
                <article key={order.id} className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-cyan-200">{order.orderNumber}</strong>
                      <span className="rounded-full bg-slate-800 px-2 py-1 text-xs text-slate-300">{statusLabels[order.status] ?? order.status}</span>
                    </div>
                    <h2 className="mt-2 font-semibold">{order.bookTitle}</h2>
                    <p className="mt-1 text-sm text-slate-300">{order.buyerName} · {order.contactPhone}</p>
                    <p className="mt-1 text-sm text-slate-400">{order.priceKyat.toLocaleString("en-US")} ကျပ် · WavePay</p>
                    {order.paymentTransactionId && <p className="mt-1 break-all text-xs text-slate-500">Transaction ID: {order.paymentTransactionId}</p>}
                    {order.transferNote && <p className="mt-1 text-xs text-slate-500">{order.transferNote}</p>}
                    <p className="mt-1 text-xs text-slate-500">{new Date(order.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`status-${order.id}`}>အော်ဒါအခြေအနေ</label>
                    <select
                      id={`status-${order.id}`}
                      value={order.status}
                      disabled={update.isPending}
                      onChange={event => update.mutate({ id: order.id, status: event.target.value as typeof order.status })}
                      className="min-h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-sm text-slate-100"
                    >
                      {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
        <p className="mt-4 text-xs leading-6 text-slate-500">သတိပြုရန် — ငွေလွှဲပြေစာကို ကိုယ်တိုင်စစ်ဆေးပြီးမှသာ “ငွေလက်ခံပြီး” သို့မဟုတ် “စာအုပ်ပေးပို့ပြီး” အဖြစ် ပြောင်းပါ။</p>
      </div>
    </main>
  );
}
