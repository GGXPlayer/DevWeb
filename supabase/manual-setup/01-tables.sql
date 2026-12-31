-- DevWeb Messages: secure friendships, blocks, conversations and messages.
-- Apply in Supabase SQL Editor before enabling the Messages client.

create table if not exists public.devweb_friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> receiver_id)
);
create index if not exists devweb_friend_requests_receiver_status_idx
  on public.devweb_friend_requests(receiver_id, status, created_at desc);
create index if not exists devweb_friend_requests_sender_status_idx
  on public.devweb_friend_requests(sender_id, status, created_at desc);

create table if not exists public.devweb_friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);

create table if not exists public.devweb_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table if not exists public.devweb_conversations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct','group')),
  title text,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.devweb_conversation_members (
  conversation_id uuid not null references public.devweb_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists devweb_conversation_members_user_idx
  on public.devweb_conversation_members(user_id, joined_at desc);

create table if not exists public.devweb_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.devweb_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists devweb_messages_conversation_created_idx
  on public.devweb_messages(conversation_id, created_at desc);

alter table public.devweb_friend_requests enable row level security;
alter table public.devweb_friendships enable row level security;
alter table public.devweb_blocks enable row level security;
alter table public.devweb_conversations enable row level security;
alter table public.devweb_conversation_members enable row level security;
alter table public.devweb_messages enable row level security;
