import type { Locale } from "@/i18n";

/** Plain-language privacy policy and terms, kept in step with what the app actually stores. */
export interface LegalDoc { title: string; intro: string; sections: { h: string; p: string[] }[] }

const UPDATED = new Date("2026-12-03T12:00:00+04:00");
export const LEGAL_UPDATED = UPDATED;

export const PRIVACY: Record<Locale, LegalDoc> = {
  en: {
    title: "Privacy policy",
    intro: "Mo Padel is a platform for padel tournaments and open matches in Dubai, UAE. This page explains what we keep about you, why, and who can see it.",
    sections: [
      { h: "What we keep", p: [
        "Your mobile number, your name, your level (0–7) and the side you play.",
        "Your applications, teams, open matches and, later, results.",
        "Login codes are stored only in scrambled form and stop working after 5 minutes.",
        "Two cookies: one keeps you logged in (up to 180 days), one remembers your language. No advertising or tracking cookies.",
      ] },
      { h: "Why we keep it", p: [
        "To log you in with a code instead of a password.",
        "To run tournaments and matches: place you in teams, show organizers your application, and keep the history.",
        "To message you about your applications and matches (on WhatsApp, once that is switched on).",
      ] },
      { h: "Who can see what", p: [
        "Anyone: your name, level and side when you are in a confirmed team or an open match.",
        "The organizer of a tournament you apply to: your name, level, side, partner and how many tournaments you played before.",
        "Someone who types your number to add you as a partner sees your name, level and side, so they know they found the right person.",
        "Your phone number is never shown on public pages.",
      ] },
      { h: "Services we use", p: [
        "Supabase stores the database, Vercel runs the website, and WhatsApp (Meta) will deliver messages. They process data only to provide those services.",
        "We do not sell or rent your data.",
      ] },
      { h: "How long we keep it", p: [
        "As long as your account is in use. Ask us and we delete your account and the data linked to it, except records an organizer needs for a tournament that already took place, which we keep without your phone number.",
      ] },
      { h: "Your choices", p: [
        "You can ask to see, correct or delete your data at any time.",
      ] },
      { h: "Changes", p: [
        "If this policy changes in a way that matters, we will say so on the site before it applies.",
      ] },
    ],
  },
  ar: {
    title: "سياسة الخصوصية",
    intro: "مو بدل منصة لبطولات البادل والماتشات المفتوحة في دبي، الإمارات. الصفحة دي بتوضح إحنا بنحتفظ بإيه عنك، وليه، ومين يقدر يشوفه.",
    sections: [
      { h: "بنحتفظ بإيه", p: [
        "رقم موبايلك، واسمك، ومستواك (من 0 لـ 7)، والجنب اللي بتلعب عليه.",
        "طلباتك في البطولات، وفرقك، والماتشات المفتوحة، وبعدين النتايج.",
        "أكواد الدخول بتتخزن بشكل مشفّر بس، وبتبطّل تشتغل بعد 5 دقايق.",
        "كوكيز اتنين بس: واحدة بتخليك داخل لحد 180 يوم، وواحدة بتفتكر لغتك. مفيش كوكيز إعلانات أو تتبع.",
      ] },
      { h: "ليه بنحتفظ بيه", p: [
        "عشان تدخل بكود من غير باسورد.",
        "عشان نشغّل البطولات والماتشات: نحطك في فريق، ونوري المنظم طلبك، ونحفظ التاريخ.",
        "عشان نبعتلك رسايل عن طلباتك وماتشاتك (على واتساب، لما يتفعّل).",
      ] },
      { h: "مين يشوف إيه", p: [
        "أي حد: اسمك ومستواك وجنبك لما تبقى في فريق مأكّد أو في ماتش مفتوح.",
        "منظم البطولة اللي قدّمت فيها: اسمك، ومستواك، وجنبك، وشريكك، وعدد البطولات اللي لعبتها قبل كده.",
        "اللي يكتب رقمك عشان يضيفك شريك بيشوف اسمك ومستواك وجنبك بس، عشان يتأكد إنه لقى الشخص الصح.",
        "رقم موبايلك مش بيظهر في أي صفحة عامة.",
      ] },
      { h: "الخدمات اللي بنستخدمها", p: [
        "Supabase بيشيل قاعدة البيانات، وVercel بيشغّل الموقع، وواتساب (Meta) هيوصّل الرسايل. بيتعاملوا مع البيانات عشان يقدموا الخدمة دي بس.",
        "إحنا مش بنبيع ولا بنأجّر بياناتك.",
      ] },
      { h: "بنحتفظ بيها لحد إمتى", p: [
        "طول ما حسابك شغال. لو طلبت، بنمسح حسابك والبيانات المرتبطة بيه، ما عدا سجلات بطولة اتلعبت خلاص ومحتاجها المنظم، ودي بتفضل من غير رقم موبايلك.",
      ] },
      { h: "حقوقك", p: [
        "تقدر تطلب تشوف بياناتك أو تصلحها أو تمسحها في أي وقت.",
      ] },
      { h: "التعديلات", p: [
        "لو السياسة اتغيرت تغيير مهم، هنقول على الموقع قبل ما يتطبق.",
      ] },
    ],
  },
};

export const TERMS: Record<Locale, LegalDoc> = {
  en: {
    title: "Terms of use",
    intro: "By using Mo Padel you agree to these terms. They are short on purpose.",
    sections: [
      { h: "Your account", p: [
        "One account per person, on your own UAE mobile number.",
        "Choose your level honestly. Organizers and other players rely on it to make fair games.",
      ] },
      { h: "Tournaments", p: [
        "Each tournament is run by its organizer, who decides the rules, approvals, schedule, venue and prizes. Mo Padel provides the tools and is not the organizer.",
        "Applying does not guarantee a place. The organizer approves each player.",
        "Mo Padel does not take payments. Any fees or prizes are between you and the organizer.",
      ] },
      { h: "Open matches", p: [
        "Open matches are arranged by players. If you join, show up; if you can't, leave the match early so someone else can take your seat.",
        "A held seat is released after 30 minutes if your friend doesn't confirm.",
      ] },
      { h: "Fair use", p: [
        "No fake accounts, no signing other people up without asking them, no abuse of other players or organizers.",
        "We may remove content or accounts that break these rules.",
      ] },
      { h: "Responsibility", p: [
        "Padel is a sport and carries a risk of injury. You play at your own risk.",
        "We are not responsible for cancelled or changed events, or for what happens at venues.",
      ] },
      { h: "Changes", p: [
        "We may update these terms. Important changes will be announced on the site.",
      ] },
    ],
  },
  ar: {
    title: "شروط الاستخدام",
    intro: "باستخدامك لمو بدل إنت موافق على الشروط دي. قصيرة عن قصد.",
    sections: [
      { h: "حسابك", p: [
        "حساب واحد لكل شخص، على رقم موبايلك الإماراتي.",
        "اختار مستواك بأمانة. المنظمين واللاعيبة بيعتمدوا عليه عشان الماتشات تبقى عادلة.",
      ] },
      { h: "البطولات", p: [
        "كل بطولة بيديرها المنظم بتاعها، وهو اللي بيحدد القوانين والموافقات والمواعيد والمكان والجوايز. مو بدل بيوفر الأدوات بس، ومش هو المنظم.",
        "التقديم مش معناه إن مكانك مضمون. المنظم بيوافق على كل لاعب.",
        "مو بدل مش بياخد فلوس. أي رسوم أو جوايز بتبقى بينك وبين المنظم.",
      ] },
      { h: "الماتشات المفتوحة", p: [
        "الماتشات المفتوحة اللاعيبة هما اللي بيعملوها. لو انضميت، احضر. ولو مش هتقدر، اطلع من الماتش بدري عشان حد تاني ياخد مكانك.",
        "الكرسي المحجوز لصاحبك بيفضى بعد 30 دقيقة لو ما أكدش.",
      ] },
      { h: "الاستخدام العادل", p: [
        "ممنوع الحسابات المزيفة، وممنوع تسجّل حد من غير ما تسأله، وممنوع الإساءة للاعيبة أو المنظمين.",
        "ممكن نشيل أي محتوى أو حساب بيكسر القواعد دي.",
      ] },
      { h: "المسؤولية", p: [
        "البادل رياضة وفيها احتمال إصابة. إنت بتلعب على مسؤوليتك.",
        "إحنا مش مسؤولين عن إلغاء أو تغيير البطولات، ولا عن اللي بيحصل في الملاعب.",
      ] },
      { h: "التعديلات", p: [
        "ممكن نعدّل الشروط دي. التعديلات المهمة هتتعلن على الموقع.",
      ] },
    ],
  },
};
