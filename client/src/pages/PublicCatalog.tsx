import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Search, ShieldCheck, Send } from "lucide-react";
import "./PublicCatalog.css";

const SUPABASE_URL = "https://ufnwvjmzxaiaotdtrimn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xViIdCRumSUOIoUTdeXRQA_Sqzv-CnF";

type PublicBook = {
  id: string;
  title: string;
  description: string | null;
  price_mmk: number;
  currency: string;
  cover_storage_path: string | null;
  preview_text: string | null;
  created_at: string;
};

type CatalogResponse = {
  items?: PublicBook[];
  total?: number;
  limit?: number;
  offset?: number;
};

const PAGE_SIZE = 24;

function formatPrice(value: number, currency: string) {
  return new Intl.NumberFormat("en-US").format(value) + " " + currency;
}

function coverUrl(path: string | null) {
  if (!path) return null;
  if (/^https:\/\//i.test(path)) return path;
  // Only paths from the dedicated public cover bucket are rendered; PDF storage remains private.
  if (!path.startsWith("covers/") || path.includes("..")) return null;
  return SUPABASE_URL + "/storage/v1/object/public/thari-book-covers/" + path.split("/").map(encodeURIComponent).join("/");
}

export default function PublicCatalog() {
  const [books, setBooks] = useState<PublicBook[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBooks = useCallback(async (nextSearch: string, nextOffset: number) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/thari_public_book_catalog", {
        method: "POST",
        headers: {
          apikey: SUPABASE_PUBLISHABLE_KEY,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          p_search: nextSearch || null,
          p_limit: PAGE_SIZE,
          p_offset: nextOffset,
        }),
      });
      if (!response.ok) throw new Error("CATALOG_REQUEST_FAILED");
      const payload = await response.json() as CatalogResponse;
      setBooks(Array.isArray(payload.items) ? payload.items : []);
      setTotal(Number.isFinite(payload.total) ? Number(payload.total) : 0);
    } catch {
      setBooks([]);
      setTotal(0);
      setError("စာအုပ်စာရင်းကို ယခုဖတ်မရသေးပါ။ အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်ကြိုးစားပါ။");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBooks(search, offset);
  }, [loadBooks, search, offset]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOffset(0);
    setSearch(searchInput.trim().slice(0, 100));
  }

  const hasPrevious = offset > 0;
  const hasNext = offset + PAGE_SIZE < total;

  return (
    <main className="thari-catalog">
      <div className="tc-topline">THARI BOOKS · DIGITAL LIBRARY</div>
      <header className="tc-header">
        <a className="tc-brand" href="/" aria-label="THARI BOOKS ပင်မစာမျက်နှာ">
          <span className="tc-brand-icon"><BookOpen size={25} /></span>
          <span><strong>THARI BOOKS</strong><small>စာအုပ်များနှင့် အသိပညာကမ္ဘာ</small></span>
        </a>
        <span className="tc-public-label"><ShieldCheck size={15} /> အများပြည်သူ ကြည့်ရှုနိုင်သည်</span>
      </header>

      <section className="tc-hero">
        <div className="tc-hero-inner">
          <p className="tc-eyebrow">READ · DISCOVER · GROW</p>
          <h1>သင့်အတွက် စာအုပ်ကမ္ဘာ</h1>
          <p>THARI BOOKS တွင် အတည်ပြုထုတ်ဝေထားသော ဒစ်ဂျစ်တယ်စာအုပ်များကို ရှာဖွေကြည့်ရှုနိုင်ပါသည်။</p>
          <form className="tc-search" onSubmit={submitSearch}>
            <Search size={19} aria-hidden="true" />
            <input
              aria-label="စာအုပ်အမည်ဖြင့် ရှာရန်"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="စာအုပ်အမည် သို့မဟုတ် အကြောင်းအရာ ရှာရန်…"
              maxLength={100}
            />
            <button type="submit">ရှာရန်</button>
          </form>
        </div>
      </section>

      <section className="tc-content" aria-live="polite">
        <div className="tc-section-heading">
          <div><span>OUR LIBRARY</span><h2>ထုတ်ဝေပြီး စာအုပ်များ</h2></div>
          <p>{total.toLocaleString("en-US")} အုပ်</p>
        </div>

        {loading ? (
          <div className="tc-state"><span className="tc-spinner" /> စာအုပ်စာရင်း ရယူနေပါတယ်…</div>
        ) : error ? (
          <div className="tc-state tc-error"><p>{error}</p><button onClick={() => void loadBooks(search, offset)}>ပြန်ကြိုးစားရန်</button></div>
        ) : books.length === 0 ? (
          <div className="tc-empty"><BookOpen size={34} /><strong>{search ? "ရှာဖွေမှုနှင့် ကိုက်ညီသော စာအုပ်မတွေ့ပါ။" : "စာအုပ်အသစ်များ ပြင်ဆင်နေပါတယ်။"}</strong><p>{search ? "အခြားစကားလုံးဖြင့် ထပ်ရှာကြည့်ပါ။" : "Admin အတည်ပြုပြီး ထုတ်ဝေသည့်အခါ ဒီနေရာမှာ အလိုအလျောက် ပေါ်လာပါမယ်။"}</p></div>
        ) : (
          <>
            <div className="tc-grid">
              {books.map((book) => {
                const image = coverUrl(book.cover_storage_path);
                return (
                  <article className="tc-book-card" key={book.id}>
                    <div className="tc-cover">
                      {image ? <img src={image} alt={book.title + " စာအုပ်အဖုံး"} loading="lazy" /> : <div className="tc-cover-placeholder"><BookOpen size={42} /><span>THARI BOOKS</span></div>}
                    </div>
                    <div className="tc-book-info">
                      <h3>{book.title}</h3>
                      <p>{book.description || "စာအုပ်အကြောင်းအရာ မဖော်ပြရသေးပါ။"}</p>
                      <div className="tc-book-bottom"><strong>{formatPrice(book.price_mmk, book.currency || "MMK")}</strong><span>PDF / E-book</span></div>\n                      <a className="tc-order-link" href="https://t.me/THARIBOOKS_StoreBot" target="_blank" rel="noopener noreferrer"><Send size={15} /> Telegram မှာ မှာယူရန်</a>
                    </div>
                  </article>
                );
              })}
            </div>
            <nav className="tc-pagination" aria-label="စာအုပ်စာရင်း စာမျက်နှာများ">
              <button disabled={!hasPrevious} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}><ChevronLeft size={17} /> ယခင်</button>
              <span>{Math.floor(offset / PAGE_SIZE) + 1} / {Math.max(1, Math.ceil(total / PAGE_SIZE))}</span>
              <button disabled={!hasNext} onClick={() => setOffset(offset + PAGE_SIZE)}>နောက် <ChevronRight size={17} /></button>
            </nav>
          </>
        )}
      </section>

      <section className="tc-order-guide" aria-label="စာအုပ်မှာယူနည်း">\n        <div><span>HOW TO ORDER</span><h2>စာအုပ်မှာယူရန် လမ်းညွှန်</h2></div>\n        <ol>\n          <li>အပေါ်က “Telegram မှာ မှာယူရန်” ကိုနှိပ်ပြီး THARI BOOKS Bot ကိုဖွင့်ပါ။</li>\n          <li>Bot ထဲတွင် <strong>/books</strong> ပို့ပြီး ရရှိနိုင်သောစာအုပ်နှင့် ဈေးနှုန်းကို စစ်ပါ။</li>\n          <li>စာအုပ်နံပါတ်ဖြင့် <strong>/buy 1</strong> ကဲ့သို့ ပို့ပြီး Order တင်ပါ။</li>\n          <li>Bot ကပေးသော ငွေပေးချေမှုညွှန်ကြားချက်အတိုင်း လွှဲပြီး <strong>/pay</strong> ဖြင့် အချက်အလက်တင်ပါ။</li>\n          <li>Admin က ငွေလွှဲမှုကို ကိုယ်တိုင်စစ်ဆေးအတည်ပြုပြီးမှ PDF ပို့ပေးပါမည်။</li>\n        </ol>\n        <p>သတိပြုရန် — ငွေလွှဲအမှတ်အသားတင်ခြင်းသည် ငွေပေးချေမှုအတည်ပြုခြင်း မဟုတ်ပါ။ Website မှ PDF ကို တိုက်ရိုက်ဒေါင်းလုဒ်မလုပ်နိုင်ပါ။</p>\n      </section>\n\n      <footer className="tc-footer">
        <strong>THARI BOOKS</strong>
        <p>စာအုပ်အသစ်များကို Telegram မှတစ်ဆင့် ထည့်သွင်းပြီး Admin အတည်ပြုပြီးနောက် ဒီ Catalog တွင် အလိုအလျောက် ပြသပေးပါမည်။</p>
        <small>© {new Date().getFullYear()} THARI BOOKS · All rights reserved.</small>
      </footer>
    </main>
  );
}
