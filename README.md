# Mo Padel

Padel tournaments and open matches for Egypt. Next.js 15 · TypeScript · Tailwind · Drizzle · Supabase (Postgres).

- Spec: [CLAUDE.md](CLAUDE.md) · Phases: [ROADMAP.md](ROADMAP.md) · Clickable prototype: `prototype/index.html`
- English by default, Arabic with the header toggle.

## Run locally

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm test         # engine, links, apply, matches
pnpm lint && pnpm build
```

Without `DATABASE_URL` the app uses a local Postgres (PGlite) saved in `.pglite/`, created and filled with
demo data on first start. Delete that folder to start fresh. Login codes show on screen until WhatsApp is set up.

Demo organizer: log in at `/org/login` with `01000000000`.

## Put it online (Phase 1)

1. **Supabase**: create a project (region: Frankfurt is closest to Egypt).
   Copy the *Transaction pooler* connection string into `DATABASE_URL` in `.env.local` (see `.env.example`).
2. **Create the tables**: `pnpm db:migrate` (runs `drizzle/*.sql` against `DATABASE_URL` from `.env.local`).
   Optional demo data on Supabase: start the app once with `SEED_DEMO=1`.
3. **Vercel**: import this GitHub repo, add `DATABASE_URL` and `AUTH_SECRET` as environment variables, deploy.
   Supabase hosts the database; Vercel hosts the website.
