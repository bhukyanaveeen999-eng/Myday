-- Store per-user reminder preferences and Web Push subscriptions for closed-app PWA notifications

create table if not exists public.user_reminder_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  minutes_before integer not null default 5 check (minutes_before in (0, 5, 15, 30)),
  sound_enabled boolean not null default true,
  ringtone text not null default 'chime',
  updated_at timestamptz not null default now()
);

alter table public.user_reminder_preferences enable row level security;

create policy "Users can view own reminder preferences"
  on public.user_reminder_preferences for select
  using (auth.uid() = user_id);

create policy "Users can upsert own reminder preferences"
  on public.user_reminder_preferences for insert
  with check (auth.uid() = user_id);

create policy "Users can update own reminder preferences"
  on public.user_reminder_preferences for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists idx_push_subscriptions_user_id on public.push_subscriptions(user_id);

alter table public.push_subscriptions enable row level security;

create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  using (auth.uid() = user_id);

create policy "Users can insert own push subscriptions"
  on public.push_subscriptions for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  using (auth.uid() = user_id);
