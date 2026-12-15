-- Blockit online scoreboard. Paste into Supabase: SQL Editor > New query > Run.
-- Anyone with the app can read scores and add new ones; nobody can change or
-- delete them (no update/delete policies).

create table public.scores (
  id bigint generated always as identity primary key,
  player text not null check (char_length(player) between 1 and 12),
  mode text not null constraint scores_mode_check check (mode ~ '^[a-z][a-z-]{0,31}$'),
  score integer not null check (score > 0 and score < 10000000),
  day date,
  created_at timestamptz not null default now()
);

alter table public.scores enable row level security;
create policy "anyone can read scores" on public.scores for select using (true);
create policy "anyone can add scores" on public.scores for insert with check (true);
grant select, insert on public.scores to anon;

-- Best score per player and mode, for the scoreboard.
create view public.best_scores with (security_invoker = true) as
  select player, mode, max(score) as best from public.scores group by player, mode;
grant select on public.best_scores to anon;

-- Upgrade (Nov 2026, a Daily Duel for every mode): if your table was made with
-- the old list of modes, run this once so new modes are accepted:
--   alter table public.scores drop constraint if exists scores_mode_check;
--   alter table public.scores add constraint scores_mode_check check (mode ~ '^[a-z][a-z-]{0,31}$');

-- Popular styles and modes (Dec 2026). One row per game started. Run this
-- part once (it's safe to run on a table made before this was added).
create table if not exists public.plays (
  id bigint generated always as identity primary key,
  player text not null check (char_length(player) between 1 and 12),
  style text not null check (style ~ '^[a-z0-9][a-z0-9-]{0,31}$'),
  mode text not null check (mode ~ '^[a-z][a-z-]{0,31}$'),
  created_at timestamptz not null default now()
);

alter table public.plays enable row level security;
drop policy if exists "anyone can read plays" on public.plays;
drop policy if exists "anyone can add plays" on public.plays;
create policy "anyone can read plays" on public.plays for select using (true);
create policy "anyone can add plays" on public.plays for insert with check (true);
grant select, insert on public.plays to anon;

-- Games per style and per mode, all-time and in the last 7 days.
create or replace view public.play_counts with (security_invoker = true) as
  select 'style' as kind, style as name, count(*) as plays,
         count(*) filter (where created_at > now() - interval '7 days') as week
    from public.plays group by style
  union all
  select 'mode', mode, count(*),
         count(*) filter (where created_at > now() - interval '7 days')
    from public.plays group by mode;
grant select on public.play_counts to anon;
