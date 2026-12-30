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

drop policy if exists "Participants can read their friend requests" on public.devweb_friend_requests;
create policy "Participants can read their friend requests" on public.devweb_friend_requests
  for select to authenticated using (auth.uid() = sender_id or auth.uid() = receiver_id);
drop policy if exists "Users can read their friendships" on public.devweb_friendships;
create policy "Users can read their friendships" on public.devweb_friendships
  for select to authenticated using (auth.uid() = user_low or auth.uid() = user_high);
drop policy if exists "Users can read their own blocks" on public.devweb_blocks;
create policy "Users can read their own blocks" on public.devweb_blocks
  for select to authenticated using (auth.uid() = blocker_id);
drop policy if exists "Conversation members can read conversations" on public.devweb_conversations;
create policy "Conversation members can read conversations" on public.devweb_conversations
  for select to authenticated using (
    exists (select 1 from public.devweb_conversation_members m
      where m.conversation_id = id and m.user_id = auth.uid())
  );
drop policy if exists "Members can read conversation membership" on public.devweb_conversation_members;
create policy "Users can read their own conversation membership" on public.devweb_conversation_members
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Members can read messages" on public.devweb_messages;
create policy "Members can read messages" on public.devweb_messages
  for select to authenticated using (
    exists (select 1 from public.devweb_conversation_members m
      where m.conversation_id = public.devweb_messages.conversation_id and m.user_id = auth.uid())
  );
create or replace function public.devweb_can_send_message(target_conversation uuid, target_sender uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select target_sender=auth.uid()
    and exists(select 1 from public.devweb_conversation_members m
      where m.conversation_id=target_conversation and m.user_id=auth.uid())
    and not exists(
      select 1 from public.devweb_conversation_members other_member
      join public.devweb_blocks b
        on (b.blocker_id=auth.uid() and b.blocked_id=other_member.user_id)
        or (b.blocker_id=other_member.user_id and b.blocked_id=auth.uid())
      where other_member.conversation_id=target_conversation and other_member.user_id<>auth.uid()
    );
$$;
revoke all on function public.devweb_can_send_message(uuid,uuid) from public, anon;
grant execute on function public.devweb_can_send_message(uuid,uuid) to authenticated;

drop policy if exists "Members can send allowed messages" on public.devweb_messages;
create policy "Members can send allowed messages" on public.devweb_messages
  for insert to authenticated with check (public.devweb_can_send_message(conversation_id,sender_id));
