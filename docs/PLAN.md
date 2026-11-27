# MindChuk clone — product & engineering plan

Reverse-engineered from the public site (mindchuk.com): "the private feed for your brain".
Text anything and it lands in a searchable, tagged feed.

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

## Roadmap (maps to the original's stack)
1. **Accounts + sync** — Supabase (auth, Postgres, Realtime, Storage). Move `store.ts` behind an adapter; add an outbox for offline edits and conflict handling.
2. **SMS / WhatsApp capture** — Twilio inbound webhook → Edge Function → insert note, run `parseCapture` server-side. Phone verification flow.
3. **Photos** — Storage upload, gallery on the note.
4. **Link previews / share sheet** — Edge Function that fetches OG data (SSRF-safe); `/share` route.
5. **Shared tags / groups** — invites, roles (view / add / manage), RLS policies.
6. **Billing** — Stripe Checkout + webhook, entitlement flag.
7. **Native** — Capacitor iOS wrapper, push reminders, share extension.
8. **Claude connect (MCP)** — expose notes to Claude via a token-scoped MCP server.
9. **Polish** — swipe actions, undo, service worker/PWA, a11y audit.

## Decisions
- Local-first so the core loop is usable without any backend; the store API is the seam for Supabase.
- No tracking scripts (the original ships several; deliberately omitted).
- Original branding/assets are not copied; this is an independent implementation of the idea.
