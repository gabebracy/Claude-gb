# Notable — product & engineering plan

Notable is a private, local-first notes feed: capture anything and it lands in a searchable, tagged feed.
It began as a study of an existing notes app (mindchuk.com); the code and design here are independent.

## Shipped in v0.1 (this repo) — local-first web MVP
| Area | What works |
|---|---|
| Capture | Composer; Enter saves. Links get a host chip. |
| Auto-filing | Leading tag keyword (`ideas build x`) or `#keyword` files the note and strips the keyword. |
| Reminders | Natural language via chrono-node ("remind me … tomorrow at 3pm"), repeats (every day / Monday / month on the 11th), past-time fallback to a plain note, browser notifications while open. |
| Organise | Pin, archive, edit, delete (with confirm), per-note tag toggles, nested tags in the data model. |
| Find | Search by text, tag name, or date. |
| Boards | Pick 2+ tags → kanban columns, drag cards between tags. |
| Looks | Black (default) and Ink (paper) with light/dark shade. |
| Data | localStorage, cross-tab sync, JSON export/import. |
| Tests | `npm test` — parser, repeats, tag filing. |

## Roadmap (personal use only)
Scope: one user, no public launch. Dropped: Stripe billing, shared tags/groups, marketing landing, multi-user auth hardening, analytics.
1. ~~**Sync across my devices**~~ — built (see docs/SYNC.md); needs the Supabase project to be created.
   (original note:) — Supabase (or any single-user backend) behind the `store.ts` seam, with an offline outbox. One login is enough.
2. ~~Capture from my phone~~ — PWA shipped (installable, offline, share target). Twilio texting still optional.
3. **Photos** — attach images to a note.
4. **Link previews** — fetch page title/image for saved links.
5. **Swipe actions + undo** — mobile polish.
6. **Claude connect (MCP)** — let Claude search my notes.

## Decisions
- Local-first so the core loop is usable without any backend; the store API is the seam for Supabase.
- No tracking scripts (the original ships several; deliberately omitted).
- Original branding/assets are not copied; this is an independent implementation of the idea.
