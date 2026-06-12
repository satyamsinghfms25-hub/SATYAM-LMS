# Leads Management (Supabase-ready SPA)

This leads management app stores data per user when Supabase is configured, and falls back to browser `localStorage` for guest mode.

Features

- Add, edit, delete leads
- Instagram link support
- Filter and search leads by name, Instagram, or source
- Export leads as JSON or CSV
- Add comments to each lead
- Email/password signup and sign-in via Supabase
- Guest mode with local persistence when Supabase is not configured

Quick start

1. Open `index.html` in a browser (double-click or serve via static server).
2. If you want multi-user auth and storage, configure Supabase as described below.
3. Add leads and comments using the form.

Supabase setup

1. Go to https://app.supabase.com and create a new project.
2. In the project dashboard, open Authentication → Settings and ensure "Email" sign-in is enabled.
3. Go to Settings → API and copy the `URL` and `anon public` key.
4. In `LMS/index.html`, replace the placeholder values for `window.SUPABASE_URL` and `window.SUPABASE_ANON_KEY` with your Supabase values.
5. In Supabase SQL editor, create the `leads` table with the schema below:

```sql
create table leads (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null,
  name text,
  instagram text,
  source text,
  comments jsonb,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);
```

6. Set row-level security for user data:

```sql
alter table leads enable row level security;
create policy "User can manage own leads" on leads
  for all
  using (auth.uid() = user_id);
```

Deploy to GitHub + Vercel

1. Create a GitHub repository and push the `LMS` folder.
2. Import the repo in Vercel and point the project root to `LMS` if needed.
3. Vercel will deploy the static app automatically.

Notes

- When Supabase is configured, authenticated users save leads and comments in the backend.
- In guest mode, leads are stored in `localStorage` under `leads_guest`.
- The app currently uses client-side Supabase config; for full production security, use secure environment variables and a backend API.
