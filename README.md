# HabitFlow – Personal Growth & Analytics

React + Vite + Tailwind + Recharts + Supabase (auth and Postgres with Row Level Security).

## 1. Supabase setup
1. Create a project at supabase.com.
2. Open SQL Editor, paste `supabase/schema.sql`, and run it.
3. Under Authentication, keep Email provider enabled.
4. Copy the Project URL and anon public key from Project Settings → API.

## 2. Run locally
```bash
npm install
cp .env.example .env     # then fill in your Supabase values
npm run dev
```

## 3. Deploy to GitHub and Vercel
1. Push this folder to a new GitHub repository (`git init`, `git add .`, `git commit`, `git push`). `.env` is git-ignored.
2. In Vercel, click Add New → Project and import the repository.
3. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Environment Variables, then deploy.
5. In Supabase → Authentication → URL Configuration, add your Vercel URL as the Site URL.

Never commit real keys. Only the anon key is used in the browser; row-level security protects each user's data.

## Features in this build
- Email/password sign-up and sign-in; each user sees only their own rows.
- Habits: create, edit, delete (with confirmation), categories, daily / weekly / custom schedules, start dates, descriptions.
- Duplicate completions are blocked by a unique constraint and upsert.
- Dashboard: totals, completed and pending today, daily/weekly/monthly progress, current and best streaks, productivity score, achievements, pending-today reminder list.
- Calendar: monthly grid with daily completion %, year and month navigation, per-day history with complete/undo.
- Analytics: weekly, monthly and yearly charts, category performance, per-habit rates, most and least consistent habits, this month vs last month, generated insights.
- Data: CSV export (every scheduled day marked Completed, Missed or Pending), JSON export, additive JSON import.
- Dark and light themes, responsive layout.
