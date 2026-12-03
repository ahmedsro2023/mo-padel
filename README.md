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

Without a database the app runs on an in-memory store with example data (resets on restart).
Login codes show on screen in this mode.

Demo organizer: log in at `/org/login` with `01000000000`.

## Put it online (Phase 1)

1. **Supabase**: create a project (region: Frankfurt is closest to Egypt).
   Copy the *Transaction pooler* connection string into `DATABASE_URL` in `.env.local` (see `.env.example`).
2. **Create the tables**: `pnpm drizzle-kit migrate` (runs `drizzle/*.sql`).
3. **Vercel**: import this GitHub repo, add `DATABASE_URL` and `AUTH_SECRET` as environment variables, deploy.
   Supabase hosts the database; Vercel hosts the website.
4. Switch the data layer from the in-memory store to Postgres (ROADMAP Phase 1).
