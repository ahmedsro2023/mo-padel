# Mo Padel (مو بدل) — CLAUDE.md (v2)

> منصة بطولات بادل بس. المنظم يعمل بطولة في دقيقة ويطلع له لينك جاهز للواتساب. اللاعب يفتح اللينك، يسجّل برقمه في أقل من 30 ثانية، ويعزم شريكه بلينك. المنظم يوافق، يكوّن الفرق، يسجّل النتايج من الموبايل وهو في الملعب، والكل يتابع لايف من نفس اللينك.

This file is the source of truth for behaviour. The clickable prototype is `prototype/index.html`.

**Scope: tournaments only.** No court booking, weekly sessions, payments or strikes.

---

## 0. Product strategy (why every screen exists)

**Where it lives:** WhatsApp groups. Every tournament today is a message + a Google Form + an Excel sheet + 200 "عايز اشترك" replies. We replace the form and the sheet, not WhatsApp. **The link is the product.**

**Jobs**
| Who | Job | Today's pain |
|---|---|---|
| Organizer | Fill a bracket of balanced teams by Thursday night | Chasing names/levels in DMs, manual Excel, partners arriving with no-shows |
| Player | Get into a tournament at my level, with my partner | Forms ask the same things every time, no idea if I'm accepted |
| Partner | Join the team my friend already registered | Has to fill everything again |
| Spectator / friend | Know who's playing who and the score now | Asks in the group every 10 minutes |

**North star:** confirmed teams per tournament (both players approved), reached before the deadline.
**Input metrics:** link open → application completed (target ≥ 60%), median time to apply (target < 30 s returning, < 60 s new), partner-invite acceptance rate, organizer time from "create" to "link shared" (target < 90 s), % results entered within 5 min of match end.

**Design principles**
1. **One link, many lives.** `/t/:slug` is the same URL from announcement to final result. It morphs: apply → my status → draw → live scores → champions. Nobody ever needs a second link (except the personal ones in §2.3).
2. **Never ask twice.** Phone once per device. Profile once per life. Partner never re-types what the captain typed.
3. **Thumb first.** Every primary action is a full-width button in the bottom 40% of the screen. Organizer actions work one-handed, standing courtside.
4. **Always show the next step.** Every state has one obvious next action and a plain sentence of what happens next ("المنظم بيراجع الطلبات، هيوصلك واتساب أول ما يقرر").
5. **Drafts, not dead ends.** Any form is saved locally as you type. Closing the tab mid-apply and reopening the link resumes where you stopped.

---

## 1. Users & accounts
- **Player** — identity = phone (`^01[0125]\d{8}$`, stored E.164 `+20…`). Login = phone + 4-digit code via WhatsApp (fallback SMS). No password.
  - Code input uses `autocomplete="one-time-code"` + WebOTP API on Android so it fills itself. Also a "افتح واتساب" button that deep-links to the chat with the code.
  - Session lasts 180 days per device. Returning players never see login: the apply button says "سجّل باسم أحمد ✓".
- Profile: `name`, `phone`, `rating` (0.0–7.0, 1 decimal), `side` (`right|left|both`), optional `photo`, `club`.
- **First-time signup is inside the apply sheet**, not a separate page: phone → code → name + level + side (3 fields, one screen) → back to the same sheet at the apply step. Signup and apply are one flow.
- **Shadow accounts** — a partner added by phone gets a shadow account; claimed on first login with that phone. Profile fields the captain entered are pre-filled and marked "عدّل لو مش مظبوط".
- **Organizer** — same phone login. Any player can become an organizer by creating a tournament; first tournament of a new organizer goes to admin review (status `pending_review` before `open`). Co-organizers join by invite link (§2.3).
- Pages: `/` (all tournaments), `/t/:slug`, `/me`, `/org` (my tournaments), `/org/new`, `/org/t/:slug/{apply,teams,draw,live,history,settings}`.

## 2. Links — the core feature

### 2.1 Tournament link (public)
- Format: `mopadel.app/t/{slug}` — always short, lowercase Latin, `a-z0-9-`, 3–32 chars.
- **Auto-generated** while the organizer types the name: Arabic is transliterated (`كأس الشيخ زايد` → `kas-el-sheikh-zayed`), then shortened to the most distinctive 2–3 words + month: `sheikh-zayed-dec`. Organizer can edit inline; availability is checked live (debounced 300 ms) with three suggestions if taken (`sheikh-zayed-dec-2`, `zayed-cup-dec`, `zayed-night`).
- Reserved words blocked: `new, org, me, admin, login, api, live, t`.
- Slug is **editable until the first application**, then frozen. Renaming after that creates a permanent redirect from the old slug (`slug_history` table) so old WhatsApp messages never break.
- Every tournament also gets a 5-char **short code** (`mopadel.app/k7q2m`) that redirects to the slug — for printing on posters and reading aloud.
- A **draft** has a working link that shows "البطولة لسه مش مفتوحة" + "ابعتلي لما تفتح" (notify-me). Organizer can share early to build hype.

### 2.2 Sharing kit (shown right after create, and on every tournament card)
- **Copy link** (one tap, toast "اتنسخ اللينك").
- **Share to WhatsApp** with a pre-written bilingual message, editable before sending:
  ```
  🎾 كأس الشيخ زايد — الخميس 12 ديسمبر 7:00 م
  📍 نادي الشيخ زايد · مستوى 3.0–3.9 · 16 فريق
  سجّل من هنا 👇
  mopadel.app/t/sheikh-zayed-dec
  ```
- **Native share sheet** (`navigator.share`) when available.
- **QR code** — downloadable PNG + a ready-made story image (1080×1920) with name, date, venue, QR. For the club's reception and Instagram stories.
- **Open Graph image** generated per tournament (`/t/:slug/og.png`, 1200×630): name, date, venue, level range, and a live "فاضل 5 أماكن" that updates (cache 10 min). This is what shows inside WhatsApp.
- **Channel links** — `?via=group-a`, `?via=insta`. Organizer can create named channels; the dashboard shows opens and applications per channel. No extra setup: they're just labels.

### 2.3 Personal links (generated by the system)
| Link | Who gets it | What it does |
|---|---|---|
| `/t/:slug/j/{code}` **Partner invite** | Captain after applying with "هعزم شريكي" | Partner opens it, sees "أحمد عازمك تلعبوا مع بعض", logs in, confirms side → team formed. No typing the captain's info. Expires when tournament runs. |
| `/t/:slug/s` **My status** | Every applicant (in the WhatsApp confirmation) | Opens straight to my status card. Same as `/t/:slug` when logged in. |
| `/t/:slug/live` **Live board** | Anyone | Full-screen live scores, auto-refresh, designed for a TV at the venue (landscape) and for phones. |
| `/org/join/{token}` **Co-organizer invite** | Organizer → helper | Adds a co-organizer with a role: `full` or `scorer` (scores only). Single use, 48 h. |
| `/t/:slug/m/{match}` **Score link** | Organizer → a court referee | Opens only that match's score pad. No account needed. Valid while the tournament runs. |

### 2.4 Link states (the same URL morphs)
| Status | What `/t/:slug` shows first |
|---|---|
| `draft` | Teaser + notify-me |
| `open` | Hero, places left, **Apply** sticky bottom bar; if applied → my status card replaces the bar |
| `full` (derived: confirmed = capacity) | "الأماكن كملت" + **Join waitlist** |
| `running` | Live: now-playing matches first, then my next match, then draw/standings |
| `closed` | Champions card, final standings, all results, share result image |

## 3. Levels (0.0–7.0, six groups)
| Range | Arabic | English | Looks like |
|---|---|---|---|
| 0.0–0.9 | مبتدئ تماماً | Total beginner | Learning rules, grip, walls |
| 1.0–1.9 | مبتدئ | Beginner | Rallies from the back; volleys reactive |
| 2.0–2.9 | متوسط | Intermediate | Consistent from the back, learning the net |
| 3.0–3.9 | لاعب نادي | Club player | Complete game; competitive in club leagues |
| 4.0–4.9 | متقدم | Advanced | Builds points, controls the net |
| 5.0–7.0 | نخبة | Elite | Tournament level up to pro |
- One stored number; group derived. Picker = six group tiles + slider (step 0.1). Big number, group name, one-line description.
- **New players who don't know their level** get "مش عارف مستواي" → 3 quick questions (how long playing, do you play the walls, club league?) → suggested rating shown as "≈ 2.5", editable.
- Tournament range `level_min–level_max` + optional team cap (sum).
- Out-of-range players can still apply; the sheet warns them **before** submit ("مستواك 2.6 والبطولة 3.0–3.9. ممكن تقدّم والمنظم يقرر"), and the organizer sees a flag.
- v2: ratings auto-adjust from results; "≈" until 5 rated matches.

## 4. Playing side (يمين / شمال)
- Player stores preferred side. Team stores `right_player_id`, `left_player_id`.
- Auto-assign; same-side clash → warn, organizer swaps with one tap.
- Pool pairing suggestions rank: complementary side → closest rating → within team cap.

## 5. Applying (the 30-second flow)
Bottom sheet over the tournament page — the page stays visible behind it, so the player never feels they "left".

1. **Tap "سجّل في البطولة"** (sticky bottom bar).
2. **Who are you?** — logged in: skipped. New: phone → code (auto-filled) → name/level/side (one screen).
3. **How are you playing?** Three big choices:
   - **مع شريكي — هعزمه بلينك** (default) → after submit, show the partner invite link with "ابعت لشريكك على واتساب".
   - **مع شريكي — هكتب رقمه** → phone field; if account exists show name/level/side chip, else 3 quick fields → shadow account.
   - **لوحدي — دوّرولي على شريك** → goes to the pool.
4. **Review** — level check, team sum vs cap, side clash, all as inline warnings, never blocking.
5. **Done** — confetti-free, calm confirmation: status card + "هيوصلك واتساب لما المنظم يوافق" + "Add to calendar" (.ics) + "حط مو بدل على الشاشة الرئيسية" (PWA install, shown once).

Rules (unchanged from v1, still enforced server-side):
- `entries(player_id, tournament_id, registration_id, status pending|approved|rejected, decided_by, decided_at, note)`. One active entry per player per tournament.
- Approval per player. Team confirmed only when both approved. If one rejected, the other returns to the pool.
- When confirmed teams = capacity, new teams go to waitlist; removing a confirmed team auto-promotes the first waitlisted team (and notifies them).
- A player can **withdraw** themselves from `/me` or the status card until the draw. Withdrawing frees the partner to the pool and notifies them.
- **Deadline**: optional `applications_close_at`; countdown shown on the page in the last 48 h.

**Status card** (what the player sees after applying) is a timeline:
`قدّمت ✓ → شريكك أكّد ✓ → المنظم وافق ⏳ → القرعة → أول ماتش`. Each step has a plain sentence and, if the player can act, a button.

## 6. Organizer flows

### 6.1 Create (target < 90 s)
One screen, progressive, mobile first. Smart defaults so most organizers only type the name and date:
1. **Name** (slug generates live under it, editable).
2. **When** — date chips (this Thu / Fri / pick) + time (default 7:00 م).
3. **Where** — venue with recents from previous tournaments.
4. **Level** — range slider (default from organizer's last tournament).
5. **Teams & format** — capacity chips 8 / 12 / 16 / 24 / 32; format auto-suggested by capacity (8 → Groups→KO, 16 → Groups→KO, 32 → Knockout); match format chip (one set default).
6. **More** (collapsed): team cap, prize, deadline, approval mode, cover image.
→ **"اعمل البطولة وطلّع اللينك"** → **Link ready screen** (§2.2) with the tournament already `open` (or `pending_review` for first-time organizers).

**Approval mode** (new): `manual` (default) or `auto` — auto-approves players inside the level range and holds the rest for review. Most small organizers want auto.

Also: **Duplicate tournament** — "اعمل زيها الأسبوع الجاي" copies everything, bumps the date by 7 days, generates a new slug.

### 6.2 Approvals inbox
- Cards, one per pending player: name, rating, side, partner, past tournaments count, flags (out of range, over cap, side clash).
- Swipe right = approve, left = reject (with undo toast 5 s). Buttons too, for accessibility.
- **Bulk**: "اقبل كل اللي في الرينج (12)".
- Filters: flagged only, solo pool, waitlist.

### 6.3 Teams
- Confirmed / waitlist / pool sections, drag between them.
- **Auto-pair pool** button uses §4 ranking and shows proposed pairs to accept one by one or all.
- Swap sides one tap; split team; move to waitlist.

### 6.4 Draw & matches
- Generate draw → preview → confirm (status → `running`, applications close, everyone notified with their first match time & court).
- **Score pad**: full-screen, one match, two big team halves, tap +/- per game, set auto-completes on valid scores, "خلص الماتش" confirms. Works offline (queued, synced when online, badge shows pending).
- Next match suggestion per court when a court frees up.

### 6.5 Mid-event recovery
No-show → walkover. Withdraw a team → forfeit remaining or replace with waitlist/pool team that inherits the slot. Regenerate draw only before any score.

## 7. Formats
v1: League (round robin) → top-4 semis → final; Knockout (seeded, byes to top seeds); Groups → Knockout (snake seeding, groups of 3–4, top 1–2 advance).
v1.5: 3rd-place match, consolation bracket. v2: Americano, King of the Court.

## 8. Match format & results
- `oneSet` (to 6, tie-break at 6-6) or `bo3` (third set super tie-break to 10, win by 2).
- Valid set: 6-0…6-4, 7-5, 7-6. Super TB ≥ 10, win by 2.
- Result types: `played`, `walkover`, `retired` (partial kept).
- Edits allowed until closed; log old → new.

## 9. Standings & tie-breaks
Win = 2 pts. Points → head-to-head (2-way) → set diff → game diff → draw. Super TB counts as a set.

## 10. Notifications (WhatsApp first, in-app always)
| Event | To | Message gist |
|---|---|---|
| Applied | player | "قدّمت في X. ده لينك حالتك" + status link |
| Partner invited you | partner | invite link |
| Partner confirmed / declined | captain | |
| Approved / rejected / waitlisted / promoted | player | |
| Draw out | all confirmed | first match, time, court, live link |
| Your match is next | both teams | "ماتشك الجاي على ملعب 2 بعد 10 دقايق" |
| Tournament closed | all | result image + standings link |
Batched for organizers: one digest message ("5 طلبات جديدة") max every 30 min, with the inbox link.
PWA web push as a free fallback channel when the player installed the app.

## 11. History
- Append-only `activity_log` per tournament (applications, decisions, team changes, waitlist promotions, draw, every score entered/edited, link events: slug change, channel created, closed).
- Closing freezes champion, runner-up, matches, standings. Auto-generates a **results image** to share.
- Player history across tournaments on `/me` and organizer search.

## 12. Web app (PWA)
- Installable: `manifest.webmanifest` (name "مو بدل", `display: standalone`, `dir: rtl`, theme `#1638E8`), maskable icons, splash.
- Service worker: cache shell + last viewed tournaments; offline banner; score pad queue.
- Install prompt shown **after** the first successful apply or create, never on first visit.
- Bottom tab bar (player): البطولات · بطولاتي · حسابي. Organizer adds: لوحة المنظم. Tabs hide on scroll down, show on scroll up.
- Safe areas respected (`env(safe-area-inset-*)`), 48 px minimum touch targets, haptics (`navigator.vibrate(10)`) on approve/score.
- Performance budget on a mid Android over 4G: LCP < 2.0 s on `/t/:slug`, JS < 150 KB gz for public pages. `/t/:slug` is server-rendered and cacheable.
- Reduced blur on low-end devices (`prefers-reduced-transparency`, or when `navigator.deviceMemory < 4`): glass falls back to solid tinted surfaces; background blobs drop from 4 to 2 and stop animating.

## 13. Language & design (Liquid Glass — follow the `liquid-glass-design` skill)
- Bilingual Arabic / English, Arabic default, toggle in header; switch `dir` + `lang` on `<html>`. Copy in `src/i18n/{ar,en}.ts`; activity log stores type + payload. Logical CSS only; numbers/scores/phones/Latin names in `<bdi dir="ltr">`; Latin digits (`ar-EG-u-nu-latn`).
- Fonts: display Alexandria 600–800; body Plus Jakarta Sans + IBM Plex Sans Arabic. `next/font/google`.
- Palette: base `#F4F7FF`, ink `#0B1430`, blue `#1638E8`, deep `#0A1A5C`, sky `#7FA4FF`, neon `#D6FF2E` (neon = the one key thing per screen — on `/t/:slug` that is the apply button; on the link-ready screen it is the share button).
- Glass surfaces (`.glass`, `.glass-strong`, `.glass-dark`, `.glass-blue`), mesh background, radii 24–36 px, round controls, specular sheen, fallbacks — as v1.
- Intro animation ("the glass wall") plays **only on `/`, once per device**. Never on `/t/:slug` — people arriving from WhatsApp must see the tournament instantly.
- Hero coverflow, tilt cards, level gauge, scoreboard — as v1, desktop-enhanced; on mobile the coverflow becomes a swipeable snap row and tilt is disabled.

## Tech stack
- Next.js 15 (App Router, Server Actions) + TypeScript strict
- Tailwind + shadcn/ui, RTL first, Framer Motion for slider/intro (ask first)
- Supabase (Postgres + Auth phone OTP + RLS) + Drizzle ORM
- Zod shared client/server; Vitest for the engine; Playwright for flows (mobile viewport by default)
- `@vercel/og` for OG/story/result images; `qrcode` for QR (ask first)
- WhatsApp Cloud API (phase 2; console stub first)
- Vercel

## Data model
`players(id, phone unique, name, rating numeric(2,1), side, photo_url, claimed_at)`,
`organizers(player_id, approved_at)`,
`tournaments(id, slug unique, short_code unique, name, starts_at, venue, level_min, level_max, team_cap null, capacity, format, match_format, approval_mode manual|auto, applications_close_at null, featured, prize, cover_url, status draft|pending_review|open|running|closed)`,
`slug_history(old_slug unique, tournament_id, changed_at)`,
`tournament_organizers(tournament_id, player_id, role full|scorer)`,
`invites(id, token unique, kind partner|coorg|scorer, tournament_id, created_by, registration_id null, match_id null, expires_at, used_at)`,
`share_channels(id, tournament_id, label, key)`, `link_events(id, tournament_id, channel_key null, kind open|apply, created_at)`,
`registrations(id, tournament_id, type single|team, created_by, created_at)`,
`entries(id, registration_id, tournament_id, player_id, status, decided_by, decided_at, note)`,
`teams(id, tournament_id, right_player_id, left_player_id, status in|waitlist, seed, created_from)`,
`groups`, `matches(id, tournament_id, stage, round, court, scheduled_at, team_a, team_b, result_type, sets jsonb, winner_team_id)`,
`activity_log(id, tournament_id, actor_type, actor_id, action, payload jsonb, created_at)`.

## Code layout
```
src/app/(public)/page.tsx                 – all tournaments
src/app/(public)/t/[slug]/page.tsx        – tournament page (morphs by status)
src/app/(public)/t/[slug]/j/[code]/       – partner invite
src/app/(public)/t/[slug]/live/           – live board
src/app/(public)/t/[slug]/og.png/route.ts – OG image
src/app/(public)/[code]/route.ts          – short code redirect
src/app/(public)/me/page.tsx
src/app/(org)/org/...                     – list, new, manage tabs
src/lib/engine/   – PURE: scoring, schedule, standings, pairing
src/lib/links/    – PURE: slugify (Arabic translit), suggest, reserved, shortCode, shareText
src/lib/db/  src/lib/validation/  src/i18n/{ar,en}.ts
public/manifest.webmanifest  src/app/sw.ts
```

## Working rules for Claude
- Build `lib/engine` and `lib/links` test-first before any UI that uses them.
- Every mutation writes an `activity_log` row in the same transaction.
- RLS: players read public tournament data and their own entries, insert their own applications; organizers touch only their tournaments; scorer role can only update matches.
- Plain Egyptian Arabic UI copy, active verbs ("اقبل", "سجّل النتيجة", "انسخ اللينك").
- Test every flow at 390×844 first.
- Run `pnpm lint && pnpm test` before declaring a task done. Ask before adding a dependency.
