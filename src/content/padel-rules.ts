/**
 * Standard padel competition rules, pre-filled in the "Rules" box when an organizer creates a
 * competition. The organizer edits them freely; players agree to the final text when they sign up.
 */
export const DEFAULT_RULES: Record<string, string> & { en: string; ar: string } = {
  en: `1. Check in at the desk 20 minutes before your first match. A team more than 10 minutes late loses the match.
2. Matches follow the format on this page. At deuce we play golden point: the receiving team chooses the side.
3. Serve underhand, after one bounce, with the ball at or below waist height, diagonally into the opposite service box. Two faults lose the point.
4. The ball may hit the glass after bouncing on your side; it may not hit the glass or fence before bouncing.
5. Players call their own lines and lets honestly. If you can't agree, replay the point; the referee or organizer has the final word.
6. Stay with your registered partner. Changing partner needs the organizer's approval before the draw.
7. Proper padel shoes and sportswear only. Respect your opponents, the referee and the courts.
8. Report your score to the organizer straight after each match.`,
  ar: `١. سجّل حضورك عند المكتب قبل أول ماتش بـ٢٠ دقيقة. الفريق اللي يتأخر أكثر من ١٠ دقائق يخسر الماتش.
٢. الماتشات حسب النظام المكتوب في هذه الصفحة. عند التعادل ٤٠-٤٠ نلعب «النقطة الذهبية» والفريق المستقبِل يختار الجهة.
٣. الإرسال من تحت، بعد نطّة واحدة، والكرة عند مستوى الخصر أو أقل، قطريًا في مربع الإرسال المقابل. خطآن متتاليان = خسارة النقطة.
٤. الكرة تقدر تلمس الزجاج بعد ما تنط في ملعبك، لكن ما تلمس الزجاج أو السياج قبل ما تنط.
٥. اللاعبون يحكمون الخطوط بأمانة. لو ما اتفقتوا تُعاد النقطة، والقرار الأخير للحكم أو المنظم.
٦. العب مع شريكك المسجّل. تغيير الشريك يحتاج موافقة المنظم قبل القرعة.
٧. حذاء بادل وملابس رياضية مناسبة فقط. احترم المنافسين والحكم والملاعب.
٨. بلّغ المنظم بالنتيجة مباشرة بعد كل ماتش.`,
};

export const RULES_MAX = 4000;

/** The standard rules in the page language (English for anything else). */
export const defaultRules = (locale: string) => DEFAULT_RULES[locale] ?? DEFAULT_RULES.en;

/** Stored rules that are just a default (in any language) follow the reader's language; custom rules stay as written. */
export const rulesFor = (stored: string | null | undefined, locale: string) => {
  const r = stored?.trim();
  if (!r) return null;
  return Object.values(DEFAULT_RULES).some(d => d.trim() === r) ? defaultRules(locale) : r;
};
