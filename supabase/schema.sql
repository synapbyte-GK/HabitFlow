-- Run this in Supabase: SQL Editor -> New query -> Run.
create table if not exists habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  description text not null default '',
  category text not null default 'General',
  schedule text not null default 'daily' check (schedule in ('daily','weekly','custom')),
  days int[] not null default '{}',
  start_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists completions (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, date)   -- prevents duplicate completions per habit and day
);

alter table habits enable row level security;
alter table completions enable row level security;

create policy "own habits" on habits for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own completions" on completions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
