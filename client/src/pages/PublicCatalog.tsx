import { useCallback, useEffect, useMemo, useState, type FormEvent, type MouseEvent } from "react";
import {
  BookOpen,
  BookText,
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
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
const PREVIEW_PAGE_LENGTH = 1100;

// Chapter guide transcribed and summarized from the owner's supplied book PDF.
const CHAPTER_GUIDES: Record<string, { number: string; title: string; summary: string }[]> = {
  "4be93375-cb5a-45f8-b502-7035b0172a4f": [
    { number: "၁", title: "အတွေးအခေါ်၏ စွမ်းအား", summary: "မိမိတွေးခေါ်ပုံက ဆုံးဖြတ်ချက်နှင့် နေ့စဉ်လုပ်ဆောင်မှုများအပေါ် မည်သို့သက်ရောက်သည်၊ အခက်အခဲကို သင်ယူစရာအဖြစ် မြင်တတ်ရန်နှင့် အတွေးအခေါ်ကို လက်တွေ့ပြောင်းလဲရန်။" },
    { number: "၂", title: "ကိုယ့်ကိုယ်ကို နားလည်ခြင်း", summary: "မိမိ၏ အားသာချက်၊ အားနည်းချက်နှင့် စိတ်နေစိတ်ထားကို သိရှိလက်ခံပြီး အခြားသူများနှင့် မနှိုင်းယှဉ်ဘဲ ကိုယ်ပိုင်တိုးတက်မှုကို တည်ဆောက်ရန်။" },
    { number: "၃", title: "အချိန်၏ တန်ဖိုး", summary: "အချိန်ဖြုန်းတီးစေသော အလေ့အကျင့်များကို သတိပြုကာ အရေးကြီးသည့်အလုပ်များကို ဦးစားပေးပြီး တစ်နေ့တာကို အစီအစဉ်တကျ အသုံးချရန်။" },
    { number: "၄", title: "အောင်မြင်မှုအတွက် စည်းကမ်း", summary: "စိတ်အားထက်သန်မှုတစ်ခုတည်းကို မမှီခိုဘဲ နေ့စဉ်လုပ်ဆောင်နိုင်သော အလေ့အကျင့်နှင့် ကိုယ်ပိုင်စည်းကမ်းကို တည်ဆောက်ရန်။" },
    { number: "၅", title: "ကျရှုံးမှုမှ သင်ယူခြင်း", summary: "ကျရှုံးမှုကို ကိုယ့်တန်ဖိုးမရှိခြင်းဟု မယူဆဘဲ မိမိနည်းလမ်းနှင့် ပြင်ဆင်မှုများကို ပြန်လည်သုံးသပ်ကာ သင်ခန်းစာယူပြီး ရှေ့ဆက်ရန်။" },
    { number: "၆", title: "အပြုသဘောဆောင်သော စိတ်ထား", summary: "အခက်အခဲများကို မျက်ကွယ်မပြုဘဲ လက်ခံနားလည်ပြီး အခြေအနေကို ပိုကောင်းအောင် ပြောင်းလဲနိုင်မည့် လက်တွေ့ကျသော အမြင်ဖြင့် တုံ့ပြန်ရန်။" },
    { number: "၇", title: "လူမှုဆက်ဆံရေးနှင့် လူ့တန်ဖိုး", summary: "အခြားသူများကို နားလည်လေးစားခြင်း၊ ယုံကြည်မှုတည်ဆောက်ခြင်းနှင့် ကိုယ့်တန်ဖိုးကို ထိန်းသိမ်းရင်း ကောင်းမွန်စွာ ဆက်ဆံတတ်ရန်။" },
    { number: "၈", title: "ငွေကြေးနှင့် ဘဝအမြင်", summary: "ငွေကြေး၏ အရေးပါမှုကို နားလည်ပြီး ဝင်ငွေ၊ အသုံးစရိတ်နှင့် ငွေကို အကျိုးရှိစွာ စီမံအသုံးချတတ်ရန်။" },
    { number: "၉", title: "ရည်မှန်းချက်နှင့် အနာဂတ်", summary: "မိမိတည်ဆောက်လိုသော အနာဂတ်ကို သတ်မှတ်ကာ အိပ်မက်နှင့် ရည်မှန်းချက်ကို ခွဲခြားနားလည်ပြီး အချိန်နှင့် ကြိုးစားမှုကို ဦးတည်ချက်ရှိစွာ အသုံးချရန်။" },
    { number: "၁၀", title: "ကိုယ့်ဘဝကို ကိုယ်တိုင်ပြောင်းလဲခြင်း", summary: "ပြောင်းလဲမှုကို အခြားသူ သို့မဟုတ် အခြေအနေကို စောင့်မနေဘဲ မိမိ၏ အတွေးအခေါ်၊ အလေ့အကျင့်၊ ဆုံးဖြတ်ချက်နှင့် လုပ်ဆောင်ချက်များမှ စတင်ရန်။" },
  ],
};

function formatPrice(value: number, currency: string) {
  const amount = new Intl.NumberFormat("en-US").format(value);
  return currency.toUpperCase() === "MMK" ? amount + " ကျပ်" : amount + " " + currency;
}

function coverUrl(path: string | null) {
  if (!path) return null;
  if (/^https:\/\//i.test(path)) return path;
  // Only paths from the dedicated public cover bucket are rendered; PDF storage remains private.
  if (!path.startsWith("covers/") || path.includes("..")) return null;
  return SUPABASE_URL + "/storage/v1/object/public/thari-book-covers/" + path.split("/").map(encodeURIComponent).join("/");
}

function normalizeText(value: string | null | undefined) {
  return (value || "").replace(/\s+/g, " ").trim();
}

function splitPreviewPages(value: string) {
  const paragraphs = value.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const pages: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    let remaining = paragraph;
    while (remaining.length > PREVIEW_PAGE_LENGTH) {
      const splitAt = remaining.lastIndexOf(" ", PREVIEW_PAGE_LENGTH);
      const safeSplit = splitAt > PREVIEW_PAGE_LENGTH * 0.55 ? splitAt : PREVIEW_PAGE_LENGTH;
      const part = remaining.slice(0, safeSplit).trim();
      if (current) pages.push(current);
      pages.push(part);
      current = "";
      remaining = remaining.slice(safeSplit).trim();
    }

    if (!remaining) continue;
    if (!current) {
      current = remaining;
    } else if ((current + "\n\n" + remaining).length <= PREVIEW_PAGE_LENGTH) {
      current += "\n\n" + remaining;
    } else {
      pages.push(current);
      current = remaining;
    }
  }

  if (current) pages.push(current);
  return pages;
}

export default function PublicCatalog() {
  const [books, setBooks] = useState<PublicBook[]>([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedBook, setSelectedBook] = useState<PublicBook | null>(null);
  const [previewPage, setPreviewPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const loadBooks = useCallback(async (nextSearch: string, nextOffset: number, signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/thari_public_book_catalog", {
        method: "POST",
        signal,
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
      if (signal?.aborted) return;
      setBooks([]);
      setTotal(0);
      setError("စာအုပ်စာရင်းကို ယခုဖတ်မရသေးပါ။ အင်တာနက်ချိတ်ဆက်မှုကို စစ်ဆေးပြီး ထပ်ကြိုးစားပါ။");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadBooks(search, offset, controller.signal);
    return () => controller.abort();
  }, [loadBooks, search, offset, reloadKey]);

  useEffect(() => {
    if (!selectedBook) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedBook(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedBook]);

  const previewPages = useMemo(() => {
    if (!selectedBook) return [];
    const preview = selectedBook.preview_text?.trim() || "";
    const description = normalizeText(selectedBook.description);
    // The current database may contain a short description copied into preview_text.
    // Do not present that summary as a genuine sample excerpt.
    if (!preview || normalizeText(preview) === description) return [];
    return splitPreviewPages(preview);
  }, [selectedBook]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setOffset(0);
    setSearch(searchInput.trim().slice(0, 100));
  }

  function openBook(book: PublicBook) {
    setSelectedBook(book);
    setPreviewPage(0);
  }

  function closeBook() {
    setSelectedBook(null);
    setPreviewPage(0);
  }

  function stopBackdropClose(event: MouseEvent<HTMLDivElement>) {
    event.stopPropagation();
  }

  const hasPrevious = offset > 0;
  const hasNext = offset + PAGE_SIZE < total;
  const selectedCover = selectedBook ? coverUrl(selectedBook.cover_storage_path) : null;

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
          <p>THARI BOOKS တွင် ထုတ်ဝေထားသော ဒစ်ဂျစ်တယ်စာအုပ်များ၏ အဖုံး၊ အကြောင်းအရာနှင့် ရရှိနိုင်သော နမူနာစာမျက်နှာများကို လေ့လာနိုင်ပါသည်။</p>
          <form className="tc-search" onSubmit={submitSearch}>
            <Search size={19} aria-hidden="true" />
            <input
              aria-label="စာအုပ်အမည်ဖြင့် ရှာရန်"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="စာအုပ်အမည် သို့မဟုတ် အကြောင်းအရာ ရှာရန်…"
              maxLength={100}
            />
            {searchInput && (
              <button className="tc-search-clear" type="button" onClick={() => { setSearchInput(""); setSearch(""); setOffset(0); }} aria-label="ရှာဖွေမှုဖျက်ရန်">ဖျက်ရန်</button>
            )}
            <button type="submit">ရှာရန်</button>
          </form>
          <div className="tc-hero-highlights" aria-label="ဝယ်ယူမှုအချက်အလက်">
            <span><ShieldCheck size={14} /> Login မလိုပါ</span>
            <span><Eye size={14} /> နမူနာအခမဲ့ဖတ်နိုင်</span>
            <span><BookOpen size={14} /> ငွေအတည်ပြုပြီးမှ PDF ရရှိမည်</span>
          </div>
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
          <div className="tc-state tc-error"><p>{error}</p><button onClick={() => setReloadKey((key) => key + 1)}>ပြန်ကြိုးစားရန်</button></div>
        ) : books.length === 0 ? (
          <div className="tc-empty">
            <BookOpen size={34} />
            <strong>{search ? "ရှာဖွေမှုနှင့် ကိုက်ညီသော စာအုပ်မတွေ့ပါ။" : "စာအုပ်အသစ်များ ပြင်ဆင်နေပါတယ်။"}</strong>
            <p>{search ? "အခြားစကားလုံးဖြင့် ထပ်ရှာကြည့်ပါ။" : "Admin အတည်ပြုပြီး ထုတ်ဝေသည့်အခါ ဒီနေရာမှာ အလိုအလျောက် ပေါ်လာပါမယ်။"}</p>
          </div>
        ) : (
          <>
            <div className="tc-grid">
              {books.map((book) => {
                const image = coverUrl(book.cover_storage_path);
                return (
                  <article className="tc-book-card" key={book.id}>
                    <button className="tc-cover-button" type="button" onClick={() => openBook(book)} aria-label={book.title + " အသေးစိတ်ကြည့်ရန်"}>
                      <div className="tc-cover">
                        {image ? <img src={image} alt={book.title + " စာအုပ်အဖုံး"} loading="lazy" /> : <div className="tc-cover-placeholder"><BookOpen size={42} /><span>THARI BOOKS</span></div>}
                        <span className="tc-cover-hint"><Eye size={14} /> အသေးစိတ်ကြည့်ရန်</span>
                      </div>
                    </button>
                    <div className="tc-book-info">
                      <h3>{book.title}</h3>
                      <p>{book.description || "စာအုပ်အကြောင်းအရာ မဖော်ပြရသေးပါ။"}</p>
                      <div className="tc-book-bottom">
                        <strong>{formatPrice(book.price_mmk, book.currency || "MMK")}</strong>
                        <span>PDF / E-book</span>
                      </div>
                      <button className="tc-details-button" type="button" onClick={() => openBook(book)}>
                        <BookText size={15} /> အကြောင်းအရာနှင့် နမူနာကြည့်ရန်
                      </button>
                      <a className="tc-order-link" href="https://t.me/THARIBOOKS_StoreBot" target="_blank" rel="noopener noreferrer">
                        <Send size={15} /> Telegram မှာ မှာယူရန်
                      </a>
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

      <section className="tc-order-guide" aria-label="စာအုပ်မှာယူနည်း">
        <div><span>HOW TO ORDER</span><h2>စာအုပ်မှာယူရန် လမ်းညွှန်</h2></div>
        <ol>
          <li>စာအုပ်အဖုံး သို့မဟုတ် “အကြောင်းအရာနှင့် နမူနာကြည့်ရန်” ကိုနှိပ်ပြီး အသေးစိတ်ဖတ်ပါ။</li>
          <li>“Telegram မှာ မှာယူရန်” ကိုနှိပ်ပြီး THARI BOOKS Bot ကိုဖွင့်ပါ။</li>
          <li>Bot ထဲတွင် <strong>/books</strong> ပို့ပြီး ရရှိနိုင်သောစာအုပ်နှင့် ဈေးနှုန်းကို စစ်ပါ။</li>
          <li>စာအုပ်နံပါတ်ဖြင့် <strong>/buy 1</strong> ကဲ့သို့ ပို့ပြီး Order တင်ပါ။</li>
          <li>Bot ကပေးသော ငွေပေးချေမှုညွှန်ကြားချက်အတိုင်း လွှဲပြီး <strong>/pay</strong> ဖြင့် အချက်အလက်တင်ပါ။</li>
          <li>Admin က ငွေလွှဲမှုကို ကိုယ်တိုင်စစ်ဆေးအတည်ပြုပြီးမှ PDF ပို့ပေးပါမည်။</li>
        </ol>
        <p>သတိပြုရန် — ငွေလွှဲအမှတ်အသားတင်ခြင်းသည် ငွေပေးချေမှုအတည်ပြုခြင်း မဟုတ်ပါ။ Website မှ PDF အပြည့်အစုံကို တိုက်ရိုက်ဒေါင်းလုဒ်မလုပ်နိုင်ပါ။</p>
      </section>

      {selectedBook && (
        <div className="tc-modal-backdrop" role="presentation" onClick={closeBook}>
          <section
            className="tc-book-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tc-modal-title"
            onClick={stopBackdropClose}
          >
            <button className="tc-modal-close" type="button" onClick={closeBook} aria-label="ပိတ်ရန်"><X size={20} /></button>
            <div className="tc-modal-book-head">
              <div className="tc-modal-cover">
                {selectedCover ? <img src={selectedCover} alt={selectedBook.title + " စာအုပ်အဖုံး"} /> : <div className="tc-cover-placeholder"><BookOpen size={38} /><span>THARI BOOKS</span></div>}
              </div>
              <div className="tc-modal-book-meta">
                <span className="tc-modal-eyebrow">BOOK DETAILS</span>
                <h2 id="tc-modal-title">{selectedBook.title}</h2>
                <strong>{formatPrice(selectedBook.price_mmk, selectedBook.currency || "MMK")}</strong>
                <span className="tc-format-label">PDF / E-book</span>
                <a className="tc-order-link" href="https://t.me/THARIBOOKS_StoreBot" target="_blank" rel="noopener noreferrer">
                  <Send size={15} /> Telegram မှာ မှာယူရန်
                </a>
              </div>
            </div>

            <div className="tc-modal-section">
              <h3><BookOpen size={17} /> စာအုပ်အကြောင်းအရာ</h3>
              <p className="tc-full-description">{selectedBook.description || "စာအုပ်အကြောင်းအရာ မဖော်ပြရသေးပါ။"}</p>
            </div>

            {CHAPTER_GUIDES[selectedBook.id] && (
              <div className="tc-modal-section tc-chapter-section">
                <h3><BookText size={17} /> အခန်းစဉ်နှင့် အကြောင်းအရာအသေးစိတ်</h3>
                <p className="tc-chapter-intro">ဤစာအုပ်တွင် ပါဝင်သော အခန်း ၁၀ ခန်း၏ ခေါင်းစဉ်နှင့် အဓိကအကြောင်းအရာများကို အောက်တွင် လေ့လာနိုင်ပါသည်။</p>
                <ol className="tc-chapter-list">
                  {CHAPTER_GUIDES[selectedBook.id].map((chapter) => (
                    <li key={chapter.number}>
                      <span className="tc-chapter-number">အခန်း ({chapter.number})</span>
                      <strong>{chapter.title}</strong>
                      <p>{chapter.summary}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <div className="tc-modal-section tc-preview-section">
              <h3><BookText size={17} /> နမူနာစာမျက်နှာများ</h3>
              {previewPages.length > 0 ? (
                <>
                  <div className="tc-preview-paper" aria-live="polite">
                    <span className="tc-preview-book-name">{selectedBook.title}</span>
                    <p>{previewPages[previewPage]}</p>
                    <span className="tc-preview-page-number">နမူနာ {previewPage + 1}</span>
                  </div>
                  <div className="tc-preview-controls">
                    <button type="button" disabled={previewPage === 0} onClick={() => setPreviewPage((page) => Math.max(0, page - 1))}>
                      <ChevronLeft size={16} /> ယခင်
                    </button>
                    <span>{previewPage + 1} / {previewPages.length}</span>
                    <button type="button" disabled={previewPage >= previewPages.length - 1} onClick={() => setPreviewPage((page) => Math.min(previewPages.length - 1, page + 1))}>
                      နောက် <ChevronRight size={16} />
                    </button>
                  </div>
                </>
              ) : (
                <div className="tc-no-preview">
                  <BookText size={25} />
                  <strong>နမူနာစာမျက်နှာများ မထည့်ရသေးပါ။</strong>
                  <p>စာအုပ်၏ တကယ့်နမူနာစာသားကို Admin ထည့်သွင်းပြီးမှ ဒီနေရာမှာ ဖတ်ရှုနိုင်ပါမယ်။ အောက်မှာ စာအုပ်အကြောင်းအရာကို ဖတ်နိုင်ပါတယ်။</p>
                </div>
              )}
            </div>
            <p className="tc-private-note">နမူနာအပိုင်းသာ အခမဲ့ကြည့်ရှုနိုင်ပါသည်။ စာအုပ် PDF အပြည့်အစုံကို ဝယ်ယူပြီး ငွေပေးချေမှုအတည်ပြုပြီးမှ ရရှိပါမည်။</p>
          </section>
        </div>
      )}

      <footer className="tc-footer">
        <strong>THARI BOOKS</strong>
        <p>စာအုပ်အသစ်များကို Admin အတည်ပြုပြီး ထုတ်ဝေသည့်အခါ ဒီ Catalog တွင် အလိုအလျောက် ပြသပေးပါမည်။</p>
        <small>© {new Date().getFullYear()} THARI BOOKS · All rights reserved.</small>
        <p className="tc-support-link">အကူအညီလိုပါက <a href="https://t.me/Minkhant2026" target="_blank" rel="noopener noreferrer">@Minkhant2026</a> သို့ ဆက်သွယ်နိုင်ပါသည်။</p>
      </footer>
    </main>
  );
}
