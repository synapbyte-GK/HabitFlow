# HabitFlow – Personal Growth & Analytics

React + Vite + Tailwind + Recharts + Supabase (auth and Postgres with Row Level Security).

## 1. Supabase setup
1. Create a project at supabase.com.
2. Open SQL Editor, paste `supabase/schema.sql`, and run it.
3. Under Authentication, keep Email provider enabled.
4. Copy the Project URL and anon public key from Project Settings → API.
5. In Authentication → URL Configuration, set `https://habitflow-20261216.netlify.app` as the Site URL and add `https://habitflow-20261216.netlify.app/**` to the Redirect URLs.

Supabase's default email sender only delivers to project team members and has a low sending limit. For sign-up confirmations and password resets to reach other users, configure a custom SMTP provider in Authentication → SMTP Settings. For local-only testing, you can turn off email confirmation in the Email provider settings; do not use that as a production email-delivery solution.

### Allow public signup with immediate login
To let anyone create their own account and sign in without a confirmation email, open Supabase Dashboard → Authentication → Providers (or Sign In / Providers) → Email and turn off **Confirm email**. New users will still have separate accounts, and row-level security continues to isolate their data. This does not remove Supabase plan quotas or authentication rate limits. Existing unconfirmed accounts may need to be confirmed or recreated in the Supabase Auth users page.

## 2. Run locally
```bash
npm install
cp .env.example .env     # then fill in your Supabase values
npm run dev
```

## 3. Deploy to Netlify
1. Connect the repository to Netlify, or install the Netlify CLI and run `netlify deploy --prod`.
2. Netlify uses `npm run build` and publishes `dist` (configured in `netlify.toml`).
3. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `VITE_AUTH_REDIRECT_URL` in Netlify's environment variables before building. These are the browser-safe Supabase project URL and publishable/anon key, not a service-role key.
4. In Supabase → Authentication → URL Configuration, set the deployed Netlify URL as the Site URL and add `https://habitflow-20261216.netlify.app/**` to the Redirect URLs. For local testing, also allow `http://localhost:5173/**`.

Never commit a service-role key. Only the publishable/anon key is used in the browser; row-level security protects each user's data.

## Features in this build
- Email/password sign-up and sign-in; each user sees only their own rows.
- Habits: create, edit, delete (with confirmation), categories, daily / weekly / custom schedules, start dates, descriptions.
- Duplicate completions are blocked by a unique constraint and upsert.
- Dashboard: totals, completed and pending today, daily/weekly/monthly progress, current and best streaks, productivity score, achievements, pending-today reminder list.
- Calendar: monthly grid with daily completion %, year and month navigation, per-day history with complete/undo.
- Analytics: weekly, monthly and yearly charts, category performance, per-habit rates, most and least consistent habits, this month vs last month, generated insights.
- Data: CSV export (every scheduled day marked Completed, Missed or Pending), JSON export, additive JSON import.
- Dark and light themes, responsive layout.
