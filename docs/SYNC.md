# Setting up sync (Supabase)

Sync is optional. Without it the app keeps notes on each device. One-time setup, about 10 minutes.

## 1. Create the project
1. https://supabase.com → **New project** (free plan is fine). Pick any name and region; save the database password somewhere safe (the app never needs it).
2. **SQL Editor → New query**, paste all of `supabase/schema.sql`, **Run**. You should see "Success".

## 2. Auth settings (Authentication → ...)
- **Sign In / Providers → Email**: keep enabled. Turn **Confirm email** off if you don't want to click an email link.
- **URL Configuration → Site URL**: `https://gabebracy.github.io/Claude-gb/`
- After you have created your own account (step 4), go to **Sign In / Providers** and turn **Allow new users to sign up** **off**. This is the important one: it makes the project single-user.

## 3. Give the app the project's public keys
Supabase → **Project Settings → API Keys**: copy the **Publishable key** (`sb_publishable_…`; older projects call it the "anon" key). The **Project URL** is `https://<project-ref>.supabase.co` — the ref is in your dashboard address bar, and the URL is also shown under **Data API** or the **Connect** button.
The publishable key is designed to be public; row-level security in the schema is what protects your data (it is useless without your login).
Never put the **secret** (or legacy `service_role`) key in the app or the repo.

GitHub → repo **Settings → Secrets and variables → Actions → Variables** → add:
- `SUPABASE_URL` = the Project URL
- `SUPABASE_ANON_KEY` = the publishable key (the variable keeps this name)

Then re-run **Actions → Deploy to GitHub Pages**.

For local development put the same two values in `.env.local` as `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (see `.env.example`; `.env.local` is git-ignored).

## 4. Use it
Open the app → sidebar **Sync** → enter email + password (8+ chars) → **Create account** the first time, **Sign in** on every other device. The first sign-in uploads what is on that device; later ones merge.

## How it behaves
- Edits push ~1.5s after you make them; devices pull on open, on focus, every minute, and instantly via realtime.
- Conflicts: the most recent edit wins, per note. Deletes sync too.
- Offline: everything still works; changes upload when you're back online.
- Not synced on purpose: theme, board column order, and "reminder already shown" flags.
- Reminders still only alert while the app is open (closed-app push is a later step).
