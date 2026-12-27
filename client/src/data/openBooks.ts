/**
 * NEXORA E-BOOK — curated catalogue for original, partner and public-domain titles.
 * Partner titles require written distribution permission before listing.
 * Project Gutenberg's public-domain determination is US-based; status can vary by country.
 */

export type OpenBook = {
  id: string;
  title: string;
  titleMy: string;
  author: string;
  categoryId: string;
  categoryMy: string;
  coverImage: string;
  descriptionMy: string;
  descriptionEn: string;
  synopsisMy: string;
  keyIdeasMy: string[];
  readingNoteMy: string;
  source: "Project Gutenberg" | "AUREN" | "NEXORA E-BOOK";
  language: "English" | "Burmese" | "Burmese and English";
  sourceUrl: string | null;
  access: "free_external_read" | "public_domain_text" | "original_thari" | "partner_licensed";
  publisherType: "nexora_original" | "partner_author" | "public_domain";
  rightsNote: string;
  /** Retail price in Myanmar kyat for paid digital titles. */
  priceKyat?: number;
  /** NEXORA editorial introduction; not attributed to the original author. */
  editorialForewordMy?: string;
  editorialForewordEn?: string;
  authorForewordMy?: string;
  authorForewordEn?: string;
};

export const openBooks: readonly OpenBook[] = [
  {
      id: "wonderful-wizard-of-oz",
      title: "The Wonderful Wizard of Oz",
      titleMy: "အံ့ဖွယ် အော့ဇ်မှော်ဆရာ",
      author: "L. Frank Baum",
      categoryId: "stories-fiction",
      categoryMy: "ဝတ္ထုနှင့် စိတ်ကူးယဉ်",
      coverImage: "images/covers/wonderful-wizard-of-oz.jpg",
      descriptionMy: "ဒေါ်ရသီနှင့် ခွေးလေးတိုတိုတို့၏ အံ့ဖွယ်ကမ္ဘာသို့ ခရီးစတင်ပုံကို ဖော်ပြထားသော ကလေးနှင့် လူငယ်ဖတ် ဂန္ထဝင်စိတ်ကူးယဉ်ဝတ္ထု။",
      descriptionEn: "Dorothy and Toto begin an extraordinary journey through a world of courage, friendship and wonder.",
      synopsisMy: "ကန်ဆတ်ပြည်နယ်တွင် နေထိုင်သော ဒေါ်ရသီသည် လေဝဲမုန်တိုင်းကြောင့် မိမိ၏အိမ်နှင့်အတူ အော့ဇ်ဟုခေါ်သော အံ့ဖွယ်ကမ္ဘာသို့ ရောက်ရှိသွားသည်။ အိမ်ပြန်လမ်းကို ရှာဖွေရင်း မိတ်ဆွေအသစ်များနှင့် တွေ့ဆုံကာ သတ္တိ၊ မိတ်ဆွေမှုနှင့် မိမိကိုယ်ကို ယုံကြည်မှုတို့အကြောင်း သင်ယူရသည်။",
      editorialForewordMy: "ဒေါ်ရသီ၏ ခရီးကို ကလေးများအတွက် စွန့်စားခန်းတစ်ခုအဖြစ်သာမက မိမိလိုချင်သည့်အရာကို ရှာဖွေရင်း မိတ်ဆွေများနှင့်အတူ ကြီးထွားလာသည့် ခရီးတစ်ခုအဖြစ် ဖတ်ရှုနိုင်သည်။ ဦးနှောက်၊ နှလုံးသားနှင့် သတ္တိကို လိုချင်ကြသော ဇာတ်ကောင်များသည် မိမိတို့တွင် ရှိပြီးသား အရည်အချင်းများကို တဖြည်းဖြည်း သိရှိလာကြသည်။ အော့ဇ်ကမ္ဘာ၏ ထူးခြားသော နေရာများနှင့် ဇာတ်ကောင်များကို စိတ်ကူးဖြင့် ခံစားရင်း အိမ်၊ မိတ်ဆွေမှု၊ ကိုယ့်ကိုယ်ကို ယုံကြည်မှုတို့၏ အဓိပ္ပာယ်ကို စဉ်းစားပါ။ ဤစာမျက်နှာသည် NEXORA အယ်ဒီတာ၏ မိတ်ဆက်ဖြစ်ပြီး မူရင်းစာအုပ်အပြည့်အစုံကို အစားမထိုးပါ။",
      editorialForewordEn: "Dorothy’s journey can be read as more than an adventure. It is also a story of growing through friendship while searching for what one believes is missing. The companions who seek a brain, a heart, and courage gradually discover qualities they already possess. Enjoy Baum’s imaginative world while reflecting on home, friendship, and confidence. This is a THARi editorial introduction and does not replace the complete original novel.",
      keyIdeasMy: ["အခက်အခဲကြုံလာသော်လည်း မျှော်လင့်ချက်ကို မလွှတ်သင့်ပါ။","မိတ်ဆွေများနှင့် အပြန်အလှန်ကူညီခြင်းသည် ခရီးရှည်ကို ပိုမိုလွယ်ကူစေသည်။","သတ္တိနှင့် ယုံကြည်မှုသည် မိမိအတွင်း၌လည်း ရှိနိုင်သည်။"],
      readingNoteMy: "NEXORA Reader တွင် အခန်း (၁) မှ (၂၄) အထိ မြန်မာဘာသာပြန်နှင့် အင်္ဂလိပ်မူရင်းစာသားအပြည့်အစုံကို အခန်းလိုက် ဖတ်ရှုနိုင်သည်။ စာမျက်နှာများကို စာသားအရှည်အလိုက် အလိုအလျောက် ခွဲပြသထားသည်။",
      source: "Project Gutenberg",
      language: "Burmese and English",
      sourceUrl: "https://www.gutenberg.org/ebooks/55",
      access: "public_domain_text",
      publisherType: "public_domain",
      rightsNote: "L. Frank Baum သည် 1919 ခုနှစ်တွင် ကွယ်လွန်ခဲ့သည်။ မြန်မာနိုင်ငံ Copyright Law 2019 ပုဒ်မ 17 အရ စီးပွားရေးဆိုင်ရာ မူပိုင်ခွင့်သက်တမ်းမှာ စာရေးသူ၏ သက်တမ်းနှင့် ကွယ်လွန်ပြီးနောက် နှစ် 50 ဖြစ်သည်။ မူရင်းစာသားကို မြန်မာနိုင်ငံတွင် အများပိုင်ဖြစ်နေကြောင်း အခြေခံ၍ ထည့်သွင်းထားသည်။ အခြားနိုင်ငံများတွင် အခြေအနေကွဲပြားနိုင်ပြီး NEXORA ၏ မြန်မာဘာသာပြန်သည် သီးခြားဖန်တီးထားသော စာမူဖြစ်သည်။",
    },
  {
      id: "aka-thazin-spring-winter",
      title: "Spring for You, Winter for Me",
      titleMy: "မင်းအတွက် နွေဦးဖြစ်ခဲ့ပြီး ကိုယ့်အတွက် ဆောင်းရာသီဖြစ်ခဲ့တယ်",
      author: "Min Khant",
      categoryId: "love-life",
      categoryMy: "အချစ်နှင့် ဘဝခံစားမှု",
      coverImage: "images/covers/spring-for-you-winter-for-me.svg",
      descriptionMy: "ဂိမ်းကိုသာ စိတ်ဝင်စားခဲ့သော ကောင်လေးတစ်ယောက်၏ ဘဝထဲသို့ အချစ်ရောက်လာပြီးနောက် ပြောင်းလဲသွားသည့် ခံစားချက်များကို ကိုယ်တွေ့အခြေခံ၍ ရေးသားထားသော ဝတ္ထု။",
      descriptionEn: "A complete thirteen-chapter autobiographical coming-of-age story, presented in Burmese and English, about first love, misunderstandings, loss, and slowly rebuilding a life.",
      synopsisMy: "ဂိမ်းကစားခြင်းကိုသာ စိတ်ဝင်စားပြီး အကောင်းဆုံးဂိမ်းကစားသမားတစ်ယောက် ဖြစ်ချင်ခဲ့သော အာကာသည် နယ်မှ ကျောင်းပြောင်းလာသည့် သဇင်နှင့် ရင်းနှီးလာသည်။ မပြောဖြစ်ခဲ့သော ခံစားချက်များမှ စတင်ကာ ချစ်ခြင်း၊ နားလည်မှုလွဲခြင်း၊ မိသားစုနှင့် သူငယ်ချင်းများ၏ ဖိအားများ၊ ဆုံးရှုံးမှုနှင့် ကိုယ့်ဘဝကို ပြန်လည်တည်ဆောက်ခြင်းတို့ကို ဖြတ်သန်းရသည့် ကိုယ်တွေ့အခြေခံ ဝတ္ထုဖြစ်သည်။",
      authorForewordMy: "တစ်ချိန်တုန်းက အာကာ့ဘဝမှာ ဂိမ်းကစားခြင်းနဲ့ ကိုယ့်ရဲ့အိပ်မက်တွေကသာ အဓိကဖြစ်ခဲ့တယ်။ အချစ်ဆိုတာကို စိတ်ဝင်စားဖို့ မလိုသေးဘူးလို့ ထင်ခဲ့သလို ချစ်သူတစ်ယောက်ရှိလာရင် ဘယ်လိုနေထိုင်ရမယ်ဆိုတာကိုလည်း ကြိုတင်စဉ်းစားထားခဲ့သူ မဟုတ်ဘူး။\n\nဒါပေမဲ့ သူ့ဘဝထဲကို မိန်းကလေးတစ်ယောက် ရောက်လာပြီးနောက်မှာတော့ သူမသိခဲ့တဲ့ ခံစားချက်တွေကို တစ်ခုချင်းစီ ရင်ဆိုင်လာခဲ့ရတယ်။ ပျော်ရွှင်မှု၊ စိုးရိမ်မှု၊ မနာလိုမှု၊ နားလည်မှုလွဲခြင်းနဲ့ ဆုံးရှုံးရမှာကို ကြောက်ရွံ့ခြင်းတို့ဟာ သူ့အတွက် စာအုပ်ထဲက စကားလုံးတွေ မဟုတ်တော့ဘူး။\n\nဤဝတ္ထုသည် စာရေးသူမျှဝေထားသော ကိုယ်တွေ့အဖြစ်အပျက်များကို အခြေခံထားသည်။ ဇာတ်ကောင်အမည်များကို စာပေအတွက် ပြောင်းလဲထားပြီး မမျှဝေထားသော အဖြစ်အပျက်များကို အမှန်တကယ်ဖြစ်ခဲ့သကဲ့သို့ မဖန်တီးထားပါ။",
      authorForewordEn: "This original autobiographical coming-of-age story follows Aaka, a boy whose strongest interest was gaming and whose childhood dream was to become an excellent game player. His life begins to change after Thazin transfers to his school from a rural area. Across thirteen chapters, the story explores affection, misunderstandings, family and peer pressure, loss, and the gradual work of rebuilding one's life. The book is available in Burmese and English.",
      keyIdeasMy: ["လူတစ်ယောက်၏ စိတ်ဝင်စားမှုနှင့် အိပ်မက်များသည် ဘဝအတွေ့အကြုံများနှင့်အတူ ပြောင်းလဲနိုင်သည်။","ချစ်ခြင်းတစ်ခုတွင် အပြန်အလှန်နားလည်မှုနှင့် ပွင့်လင်းစွာပြောဆိုမှု လိုအပ်သည်။","အဆုံးသတ်တစ်ခုနောက်တွင် ကိုယ့်ဘဝကို ပြန်လည်တည်ဆောက်ရန် အချိန်ယူနိုင်သည်။"],
      readingNoteMy: "အခန်း (၁) မှ (၁၃) အထိ မြန်မာဘာသာတစ်မျိုးတည်းဖြင့် ဖတ်ရှုနိုင်သည်။",
      source: "NEXORA E-BOOK",
      language: "Burmese",
      sourceUrl: null,
      access: "original_thari",
      publisherType: "nexora_original",
      rightsNote: "Min Khant ၏ မူရင်းကိုယ်တွေ့အခြေခံစာမူဖြစ်သည်။ စာရေးသူ၏ ခွင့်ပြုချက်မရှိဘဲ ပြန်လည်ကူးယူဖြန့်ဝေခြင်း မပြုရ။",
    },
  {
    id: "wisdom-life-thoughts",
    title: "Ideas That Can Change Your Life",
    titleMy: "ဘဝကို ပြောင်းလဲစေမည့် အတွေးအခေါ်များ",
    author: "Min Khant",
    categoryId: "self-development",
    categoryMy: "ကိုယ်တိုင်တိုးတက်ရေး",
    coverImage: "images/covers/wisdom-life-thoughts.svg",
    descriptionMy: "အောင်မြင်မှု၊ မှန်ကန်သော အတွေးအခေါ်၊ စည်းကမ်းရှိသော အလေ့အကျင့်နှင့် နေ့စဉ်ကြိုးစားမှုတို့ဖြင့် ဘဝကို တိုးတက်ပြောင်းလဲစေနိုင်ပုံကို ဖော်ပြထားသော မြန်မာဘာသာ E-book။",
    descriptionEn: "A Burmese ebook about success, constructive thinking, disciplined habits and practical ways to improve your life.",
    synopsisMy: "အတွေးအခေါ်၏ စွမ်းအား၊ ကိုယ့်ကိုယ်ကို နားလည်ခြင်း၊ အချိန်၏ တန်ဖိုး၊ စည်းကမ်း၊ ကျရှုံးမှုမှ သင်ယူခြင်း၊ အပြုသဘောဆောင်သော စိတ်ထား၊ လူမှုဆက်ဆံရေး၊ ငွေကြေးအမြင်၊ ရည်မှန်းချက်နှင့် ကိုယ့်ဘဝကို ကိုယ်တိုင်ပြောင်းလဲခြင်းတို့ကို အခန်း ၁၀ ခန်းဖြင့် စုစည်းတင်ပြထားသည်။",
    keyIdeasMy: ["မှန်ကန်သော အတွေးအခေါ်သည် ဘဝတိုးတက်ရေးအတွက် အခြေခံဖြစ်သည်။","စည်းကမ်းရှိသော အလေ့အကျင့်နှင့် နေ့စဉ်ကြိုးစားမှုက ရည်မှန်းချက်များဆီသို့ ပို့ဆောင်ပေးသည်။","ကျရှုံးမှုမှ သင်ယူပြီး မိမိဘဝကို ကိုယ်တိုင်ပြောင်းလဲနိုင်သည်။"],
    readingNoteMy: "မူရင်းစာအုပ်မှ စာမျက်နှာအချို့ကိုသာ နမူနာအဖြစ် ဖတ်ရှုနိုင်သည်။ စာအုပ်အပြည့်အစုံ ၇၄ မျက်နှာကို ဝယ်ယူပြီးမှ ရရှိမည်။",
    source: "NEXORA E-BOOK",
    language: "Burmese",
    sourceUrl: null,
    access: "original_thari",
      publisherType: "nexora_original",
    priceKyat: 5000,
    rightsNote: "Min Khant · THE WISDOM HOUSE ၏ စာအုပ်ဖြစ်သည်။ နမူနာစာသားသာ အခမဲ့ပြသထားပြီး စာအုပ်အပြည့်အစုံကို ဝယ်ယူသူထံသာ ပေးပို့မည်。",
  },

  {
    id: "human-mind-secrets",
    title: "Understanding the Human Mind",
    titleMy: "လူ့စိတ်၏ လျှို့ဝှက်ချက်များ",
    author: "Min Khant",
    categoryId: "self-development",
    categoryMy: "ကိုယ်တိုင်တိုးတက်ရေး",
    coverImage: "images/covers/human-mind-secrets.jpg",
    descriptionMy: "လူ့စိတ်၊ အတွေးအခေါ်၊ ခံစားချက်၊ မှတ်ဉာဏ်နှင့် အပြုအမူများ၏ နောက်ကွယ်က အကြောင်းရင်းများကို နေ့စဉ်ဘဝဥပမာများဖြင့် လေ့လာနိုင်သော မြန်မာဘာသာ E-book။",
    descriptionEn: "A Burmese ebook exploring thought, emotions, memory, behavior and the hidden processes behind everyday human decisions.",
    synopsisMy: "လူ့စိတ်၏ အခြေခံသဘောတရားများမှ စတင်ကာ လိမ်ညာခြင်း၊ မသိစိတ်၊ အပြုအမူ၊ အချစ်၊ ကြောက်ရွံ့မှု၊ လူ့ဆက်ဆံရေး၊ စိတ်ပိုင်းဆိုင်ရာ လွှမ်းမိုးမှု၊ အထီးကျန်မှုနှင့် ကိုယ့်စိတ်ကို ထိန်းချုပ်ခြင်းတို့ကို အခန်း ၁၀ ခန်းဖြင့် တင်ပြထားသည်။ ဥပမာများ၊ အခန်းအနှစ်ချုပ်များနှင့် ကိုယ်တိုင်လေ့ကျင့်နိုင်သည့် မေးခွန်းများ ပါဝင်သည်။",
    keyIdeasMy: [
      "လူ့အပြုအမူများ၏ နောက်ကွယ်တွင် အတွေး၊ ခံစားချက်၊ အတွေ့အကြုံနှင့် ပတ်ဝန်းကျင်တို့ ပါဝင်နိုင်သည်။",
      "မိမိ၏ စိတ်ခံစားချက်များကို သတိပြုနားလည်ခြင်းက ပိုမိုသေချာသော ဆုံးဖြတ်ချက်များ ချနိုင်ရန် အထောက်အကူပြုသည်။",
      "အခြားသူတစ်ဦး၏ စိတ်ကို အပြုအမူတစ်ခုတည်းဖြင့် အတိအကျ မခန့်မှန်းသင့်ပါ။"
    ],
    readingNoteMy: "မူရင်းစာအုပ် ၉၀ မျက်နှာမှ မာတိကာအခန်းခေါင်းစဉ် ၁၀ ခုလုံးကို ကြည့်ရှုနိုင်ပြီး အခန်း (၁) မှ စာမျက်နှာအချို့ကိုသာ နမူနာဖတ်ရှုနိုင်သည်။ စာအုပ်အပြည့်အစုံကို ဝယ်ယူပြီးမှ ရရှိမည်။",
    source: "NEXORA E-BOOK",
    language: "Burmese",
    sourceUrl: null,
    access: "original_thari",
      publisherType: "nexora_original",
    priceKyat: 5000,
    rightsNote: "Min Khant · THE WISDOM HOUSE။ နမူနာစာသားသာ အခမဲ့ပြသထားပြီး မူရင်းစာအုပ်အပြည့်အစုံကို ဝယ်ယူသူထံသာ ပေးပို့မည်။"
  },
  {
    id: "metta-sota",
    title: "Metta Sota",
    titleMy: "မေတ္တာဆိုတာ…",
    author: "Min Khant",
    categoryId: "love-life",
    categoryMy: "အချစ်နှင့် ဘဝခံစားမှု",
    coverImage: "images/covers/spring-for-you-winter-for-me.svg",
    descriptionMy: "အချစ်၊ နာကျင်မှု၊ အထီးကျန်မှုနှင့် ကိုယ့်ကိုယ်ကို ပြန်လည်တန်ဖိုးထားတတ်လာခြင်းအကြောင်း ရေးသားထားသော မူရင်း E-book။",
    descriptionEn: "A six-chapter Burmese ebook about love, loss, self-worth and beginning again.",
    synopsisMy: "နိဒါန်းနှင့် အခန်း (၁) မှ (၆) အထိ အချစ်၏အဓိပ္ပာယ်၊ မချစ်တော့သူကို လွှတ်ချခြင်း၊ အထီးကျန်မှုကို ဖြတ်သန်းခြင်း၊ ကိုယ့်ကိုယ်ကို ချစ်တတ်လာခြင်း၊ ဘဝကို ပြန်လည်စတင်ခြင်းနှင့် ပျော်ရွှင်မှုကို ရှာဖွေခြင်းတို့ကို ဖော်ပြထားသည်။",
    keyIdeasMy: ["အချစ်တွင် အပြန်အလှန်လေးစားမှုနှင့် ယုံကြည်မှု လိုအပ်သည်။","ဆုံးရှုံးမှုနောက်တွင် ကိုယ့်ဘဝကို ပြန်လည်တည်ဆောက်နိုင်သည်။","ကိုယ့်ကိုယ်ကို တန်ဖိုးထားခြင်းသည် အရေးကြီးသည်။"],
    readingNoteMy: "နိဒါန်းနှင့် အခန်း (၁) မှ (၆) အထိ မြန်မာဘာသာဖြင့် NEXORA Reader တွင် အပြည့်အစုံ ဖတ်ရှုနိုင်သည်။",
    source: "NEXORA E-BOOK",
    language: "Burmese",
    sourceUrl: null,
    access: "original_thari",
      publisherType: "nexora_original",
    priceKyat: 5000,
    rightsNote: "Min Khant ၏ မူရင်းစာမူဖြစ်သည်။ စာရေးသူ၏ ခွင့်ပြုချက်မရှိဘဲ ပြန်လည်ကူးယူဖြန့်ဝေခြင်း မပြုရ။",
  },
];

export const openBookCategories = [
  { id: "stories-fiction", titleEn: "Stories & Fiction", titleMy: "ဝတ္ထုနှင့် စိတ်ကူးယဉ်" },
  { id: "love-life", titleEn: "Love & Life", titleMy: "အချစ်နှင့် ဘဝခံစားမှု" },
  { id: "self-development", titleEn: "Personal Growth", titleMy: "ကိုယ်တိုင်တိုးတက်ရေး" },
] as const;
