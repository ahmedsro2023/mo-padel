/**
 * Arabic → Latin for tournament slugs.
 * Common tournament words map to a readable English word ("" = drop it);
 * anything else is transliterated letter by letter (Egyptian ج = g).
 */
export const WORDS: Readonly<Record<string, string>> = {
  // filler
  بطولة: "", بطوله: "", في: "", و: "", على: "", من: "", الخامس: "",
  // tournament vocabulary
  كأس: "cup", كاس: "cup", دوري: "league", ليلة: "night", ليله: "night",
  ماسترز: "masters", بادل: "padel", ميكس: "mix", مكس: "mix", الكبرى: "grand",
  الكبري: "grand", مبتدئين: "beginners", المبتدئين: "beginners", سيدات: "ladies",
  الأبطال: "champions", الابطال: "champions", نادي: "club", كلوب: "club",
  ستارز: "stars", سيتي: "city", نيو: "new", أوبن: "open", اوبن: "open",
  // time
  الخميس: "thu", الجمعة: "fri", الشتاء: "winter", الشتا: "winter", الصيف: "summer", رمضان: "ramadan",
  // places
  الشيخ: "sheikh", شيخ: "sheikh", زايد: "zayed", التجمع: "tagamoa", مدينتي: "madinaty",
  الرحاب: "rehab", الساحل: "sahel", القاهرة: "cairo", الجيزة: "giza", أكتوبر: "october",
  اكتوبر: "october", الإسكندرية: "alex", اسكندرية: "alex", المعادي: "maadi", الزمالك: "zamalek",
  الشروق: "shorouk", العاصمة: "capital", كابيتال: "capital",
};

const LETTERS: Readonly<Record<string, string>> = {
  ا: "a", أ: "a", إ: "e", آ: "a", ب: "b", ت: "t", ث: "th", ج: "g", ح: "h", خ: "kh",
  د: "d", ذ: "z", ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z",
  ع: "a", غ: "gh", ف: "f", ق: "k", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", ة: "a",
  و: "o", ي: "y", ى: "a", ئ: "e", ؤ: "o", ء: "",
};

const DIACRITICS = /[ً-ْـ]/g;

export function translitWord(raw: string): string {
  let w = raw.replace(DIACRITICS, "");
  if (w in WORDS) return WORDS[w]!;
  if (w.startsWith("ال") && w.length > 3) {
    w = w.slice(2);
    if (w in WORDS) return WORDS[w]!;
  }
  let out = "";
  for (const ch of w) {
    if (ch in LETTERS) out += LETTERS[ch];
    else if (/[a-z0-9]/i.test(ch)) out += ch.toLowerCase();
  }
  return out;
}
