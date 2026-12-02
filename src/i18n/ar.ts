/** Arabic copy (default). Plain Egyptian Arabic, active verbs. */
export const ar = {
  app: { name: "مو بدل", tagline: "بطولات بادل. سجّل برقم موبايلك في أقل من دقيقة." },
  home: {
    title: "بطولات بادل قريبة منك",
    sub: "افتح أي بطولة وسجّل في أقل من دقيقة. برقم موبايلك بس.",
    featured: "بطولات مميزة",
    empty: "مفيش بطولات هنا دلوقتي",
    emptyHint: "جرّب فلتر تاني",
  },
  filter: { all: "الكل", open: "مفتوحة", running: "شغالة", closed: "خلصت" },
  status: { draft: "مسودة", pending_review: "بتتراجع", open: "التسجيل مفتوح", running: "شغالة دلوقتي", closed: "خلصت", full: "الأماكن كملت" },
  t: {
    when: "إمتى", where: "فين", level: "المستوى", teams: "الفرق",
    format: "النظام", match: "الماتش", teamCap: "حد مجموع الفريق", prize: "الجوايز", none: "مفيش", tba: "هتتعلن",
    link: "اللينك", details: "التفاصيل", placesLeft: "أماكن فاضلة", champion: "الأبطال", running: "فيه ماتشات شغالة دلوقتي",
    applySoon: "التسجيل من هنا بيفتح في الخطوة الجاية من التطبيق",
  },
  format: { league: "دوري ثم نصف نهائي", knockout: "خروج المغلوب", groups_knockout: "مجموعات ثم خروج المغلوب" },
  matchFormat: { oneSet: "ست واحد لـ 6", bo3: "أحسن من 3 ستات" },
  share: {
    copy: "انسخ اللينك", copied: "اتنسخ اللينك", whatsapp: "ابعت على واتساب", share: "شارك البطولة",
    copyFallback: "علّم على اللينك وانسخه",
  },
  back: "رجوع",
  levels: [
    { name: "مبتدئ تماماً", desc: "بيتعلم القوانين والمسكة والحيطان" },
    { name: "مبتدئ", desc: "بيلعب من ورا، الفولي لسه رد فعل" },
    { name: "متوسط", desc: "ثابت من ورا وبيتعلم الشبكة" },
    { name: "لاعب نادي", desc: "لعبه كامل وبينافس في دوريات النوادي" },
    { name: "متقدم", desc: "بيبني النقطة ومسيطر على الشبكة" },
    { name: "نخبة", desc: "مستوى بطولات لحد المحترفين" },
  ],
  sides: { right: "يمين", left: "شمال", both: "الاتنين" },
};

/** Same keys, any string. */
type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? readonly Widen<U>[] : { [K in keyof T]: Widen<T[K]> };
export type Dict = Widen<typeof ar>;
