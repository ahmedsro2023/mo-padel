# Mo Padel — Roadmap

Status as of 2026-12-03. Each phase ends with something people can use.

## Phase 1 — Online and real (next)
Goal: a real link a real organizer can send, on real infrastructure.
- [x] Code on GitHub (`ahmedsro2023/mo-padel`, private)
- [ ] Supabase project created, `pnpm db:migrate` run (waiting on the project)
- [ ] Row Level Security policies
- [x] All data on Postgres via Drizzle (local PGlite when no `DATABASE_URL`), row-locked transactions
- [ ] Deploy on Vercel (Next.js hosting) with `DATABASE_URL`, `AUTH_SECRET`
- [ ] Domain `mopadel.app` (or a temporary Vercel URL)
- [ ] WhatsApp Cloud API for login codes (SMS fallback); dev code hidden in production
- [x] Organizer screens tested end to end in the browser

## Phase 2 — Tournament day
Goal: the organizer never goes back to paper on the night.
- [ ] Generate the draw (groups / league / knockout) — engine already written and tested
- [ ] Match schedule by court and time
- [ ] Score pad for the organizer and per-match referee links (works offline)
- [ ] Live standings and the `/t/:slug/live` TV board
- [ ] Close the tournament: champions, final standings, shareable results image
- [ ] Mid-event recovery: walkovers, withdrawals, waitlist replacement

## Phase 3 — Open matches (started)
Goal: players fill courts between tournaments, on the same accounts.
- [x] Open matches board, create a match, share link
- [x] Smart seat: the app seats you where the game is most balanced, on your side
- [x] Hold a seat for a friend (30 minutes, by link)
- [ ] Reminders before the match, auto-cancel if not full
- [ ] Record the result → feeds the rating (Phase 5)

## Phase 4 — Organizer tools
- [ ] QR code and story image for each tournament (needs the `qrcode` package)
- [ ] Generated Open Graph image with live places left
- [ ] Edit tournament, "Do it again next week"
- [ ] Pair players from the no-partner pool; swap sides; manage the waitlist
- [ ] Co-organizer invites; activity log view
- [ ] Admin approval for new organizers
- [ ] Upload a tournament cover photo (Supabase Storage)

## Phase 5 — Players and ratings
- [ ] Edit profile, photo
- [ ] "I don't know my level" helper (3 questions)
- [ ] Ratings that move with confirmed results ("≈" until 5 rated matches)
- [ ] Player history and head-to-head
- [ ] Add to calendar (.ics)

## Phase 6 — Notifications and web app
- [ ] WhatsApp templates: approved / declined / waitlist promoted / draw out / your match is next
- [ ] Web push for installed users
- [ ] Offline shell and install prompt after the first sign-up

## Later
- Americano and King of the Court formats
- Payments (out of scope for now)
