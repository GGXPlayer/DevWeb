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
create policy "Members can read conversation membership" on public.devweb_conversation_members
  for select to authenticated using (
    exists (select 1 from public.devweb_conversation_members mine
      where mine.conversation_id = public.devweb_conversation_members.conversation_id and mine.user_id = auth.uid())
  );
drop policy if exists "Members can read messages" on public.devweb_messages;
create policy "Members can read messages" on public.devweb_messages
  for select to authenticated using (
    exists (select 1 from public.devweb_conversation_members m
      where m.conversation_id = public.devweb_messages.conversation_id and m.user_id = auth.uid())
  );
drop policy if exists "Members can send allowed messages" on public.devweb_messages;
create policy "Members can send allowed messages" on public.devweb_messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (select 1 from public.devweb_conversation_members mine
      where mine.conversation_id = conversation_id and mine.user_id = auth.uid())
    and not exists (
      select 1
      from public.devweb_conversation_members other_member
      join public.devweb_blocks b
        on (b.blocker_id = auth.uid() and b.blocked_id = other_member.user_id)
        or (b.blocker_id = other_member.user_id and b.blocked_id = auth.uid())
      where other_member.conversation_id = conversation_id
        and other_member.user_id <> auth.uid()
    )
  );

revoke all on public.devweb_friend_requests, public.devweb_friendships, public.devweb_blocks,
  public.devweb_conversations, public.devweb_conversation_members, public.devweb_messages
  from anon, authenticated;
grant select on public.devweb_friend_requests, public.devweb_friendships, public.devweb_blocks,
  public.devweb_conversations, public.devweb_conversation_members, public.devweb_messages
  to authenticated;
grant insert on public.devweb_messages to authenticated;

create or replace function public.devweb_search_users(search_text text)
returns table(user_id uuid, username text, friendship boolean, request_state text)
language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := auth.uid(); needle text := lower(btrim(search_text));
begin
  if me is null then raise exception 'Sign in to search for users.'; end if;
  if length(needle) < 2 then raise exception 'Enter at least 2 characters.'; end if;
  return query
  select p.user_id, p.username,
    exists(select 1 from public.devweb_friendships f
      where f.user_low = least(me,p.user_id) and f.user_high = greatest(me,p.user_id)),
    (select r.status from public.devweb_friend_requests r
      where ((r.sender_id=me and r.receiver_id=p.user_id) or (r.sender_id=p.user_id and r.receiver_id=me))
      and r.status='pending' order by r.created_at desc limit 1)
  from public.devweb_profiles p
  where p.user_id <> me and lower(p.username) like needle || '%'
    and not exists(select 1 from public.devweb_blocks b
      where (b.blocker_id=me and b.blocked_id=p.user_id)
         or (b.blocker_id=p.user_id and b.blocked_id=me))
  order by lower(p.username)
  limit 10;
end;
$$;

create or replace function public.devweb_send_friend_request(target_user uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); request_id uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if target_user is null or target_user=me then raise exception 'Choose another user.'; end if;
  if not exists(select 1 from public.devweb_profiles where user_id=target_user) then raise exception 'User not found.'; end if;
  if exists(select 1 from public.devweb_blocks b where
    (b.blocker_id=me and b.blocked_id=target_user) or (b.blocker_id=target_user and b.blocked_id=me))
    then raise exception 'This request cannot be sent.'; end if;
  if exists(select 1 from public.devweb_friendships f where
    f.user_low=least(me,target_user) and f.user_high=greatest(me,target_user))
    then raise exception 'You are already friends.'; end if;
  if exists(select 1 from public.devweb_friend_requests r where r.sender_id=target_user and r.receiver_id=me and r.status='pending')
    then raise exception 'This user has already sent you a request. Accept it from Requests.'; end if;
  if exists(select 1 from public.devweb_friend_requests r where r.sender_id=me and r.receiver_id=target_user and r.status='pending')
    then raise exception 'A request is already pending.'; end if;
  insert into public.devweb_friend_requests(sender_id,receiver_id) values(me,target_user) returning id into request_id;
  return request_id;
end;
$$;

create or replace function public.devweb_respond_friend_request(request_id uuid, accept_request boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); r public.devweb_friend_requests%rowtype;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  select * into r from public.devweb_friend_requests where id=request_id and receiver_id=me and status='pending' for update;
  if not found then raise exception 'Pending request not found.'; end if;
  update public.devweb_friend_requests set status=case when accept_request then 'accepted' else 'declined' end, updated_at=now() where id=request_id;
  if accept_request then
    insert into public.devweb_friendships(user_low,user_high)
    values(least(r.sender_id,r.receiver_id),greatest(r.sender_id,r.receiver_id)) on conflict do nothing;
  end if;
  return true;
end;
$$;

create or replace function public.devweb_block_user(target_user uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if target_user is null or target_user=me then raise exception 'Choose another user.'; end if;
  insert into public.devweb_blocks(blocker_id,blocked_id) values(me,target_user) on conflict do nothing;
  delete from public.devweb_friendships where user_low=least(me,target_user) and user_high=greatest(me,target_user);
  update public.devweb_friend_requests set status='declined',updated_at=now()
    where status='pending' and ((sender_id=me and receiver_id=target_user) or (sender_id=target_user and receiver_id=me));
  return true;
end;
$$;

create or replace function public.devweb_unblock_user(target_user uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from public.devweb_blocks where blocker_id=auth.uid() and blocked_id=target_user;
  return true;
end;
$$;

create or replace function public.devweb_create_direct_conversation(target_user uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); conversation_id uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if target_user is null or target_user=me then raise exception 'Choose another user.'; end if;
  if not exists(select 1 from public.devweb_friendships f where f.user_low=least(me,target_user) and f.user_high=greatest(me,target_user))
    then raise exception 'You can message accepted friends only.'; end if;
  if exists(select 1 from public.devweb_blocks b where
    (b.blocker_id=me and b.blocked_id=target_user) or (b.blocker_id=target_user and b.blocked_id=me))
    then raise exception 'Messaging is unavailable.'; end if;
  select c.id into conversation_id from public.devweb_conversations c
    where c.kind='direct'
      and exists(select 1 from public.devweb_conversation_members a where a.conversation_id=c.id and a.user_id=me)
      and exists(select 1 from public.devweb_conversation_members b where b.conversation_id=c.id and b.user_id=target_user)
    limit 1;
  if conversation_id is null then
    insert into public.devweb_conversations(kind,created_by) values('direct',me) returning id into conversation_id;
    insert into public.devweb_conversation_members(conversation_id,user_id) values(conversation_id,me),(conversation_id,target_user);
  end if;
  return conversation_id;
end;
$$;

create or replace function public.devweb_create_group_conversation(group_title text, member_ids uuid[])
returns uuid language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); conversation_id uuid; member_id uuid;
begin
  if me is null then raise exception 'Sign in first.'; end if;
  if length(btrim(coalesce(group_title,''))) not between 1 and 60 then raise exception 'Group name must be 1–60 characters.'; end if;
  if coalesce(cardinality(member_ids),0) < 2 or cardinality(member_ids) > 19 then raise exception 'Choose between 2 and 19 friends.'; end if;
  if exists(select 1 from unnest(member_ids) x where x=me) then raise exception 'Do not include yourself in the friend list.'; end if;
  if exists(select 1 from unnest(member_ids) x
    where not exists(select 1 from public.devweb_friendships f where f.user_low=least(me,x) and f.user_high=greatest(me,x))
       or exists(select 1 from public.devweb_blocks b where
          (b.blocker_id=me and b.blocked_id=x) or (b.blocker_id=x and b.blocked_id=me)))
    then raise exception 'Groups can include only friends who have not blocked each other.'; end if;
  insert into public.devweb_conversations(kind,title,created_by) values('group',btrim(group_title),me) returning id into conversation_id;
  insert into public.devweb_conversation_members(conversation_id,user_id) values(conversation_id,me);
  foreach member_id in array member_ids loop
    insert into public.devweb_conversation_members(conversation_id,user_id) values(conversation_id,member_id);
  end loop;
  return conversation_id;
end;
$$;

revoke all on function public.devweb_search_users(text),
  public.devweb_send_friend_request(uuid), public.devweb_respond_friend_request(uuid,boolean),
  public.devweb_block_user(uuid), public.devweb_unblock_user(uuid),
  public.devweb_create_direct_conversation(uuid), public.devweb_create_group_conversation(text,uuid[])
  from public, anon;
grant execute on function public.devweb_search_users(text),
  public.devweb_send_friend_request(uuid), public.devweb_respond_friend_request(uuid,boolean),
  public.devweb_block_user(uuid), public.devweb_unblock_user(uuid),
  public.devweb_create_direct_conversation(uuid), public.devweb_create_group_conversation(text,uuid[])
  to authenticated;

create or replace function public.devweb_list_friends()
returns table(user_id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  select p.user_id,p.username
  from public.devweb_friendships f
  join public.devweb_profiles p on p.user_id =
    case when f.user_low=auth.uid() then f.user_high else f.user_low end
  where auth.uid() in (f.user_low,f.user_high)
  order by lower(p.username);
$$;

create or replace function public.devweb_list_requests()
returns table(request_id uuid, sender_id uuid, username text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.id,r.sender_id,p.username,r.created_at
  from public.devweb_friend_requests r
  join public.devweb_profiles p on p.user_id=r.sender_id
  where r.receiver_id=auth.uid() and r.status='pending'
    and not exists(select 1 from public.devweb_blocks b where
      (b.blocker_id=auth.uid() and b.blocked_id=r.sender_id)
      or (b.blocker_id=r.sender_id and b.blocked_id=auth.uid()))
  order by r.created_at desc;
$$;

create or replace function public.devweb_list_conversations()
returns table(conversation_id uuid, kind text, title text, display_name text, last_message text, last_message_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id,c.kind,c.title,
    case when c.kind='group' then c.title else coalesce(other.username,'Direct message') end,
    latest.body,latest.created_at
  from public.devweb_conversations c
  join public.devweb_conversation_members mine on mine.conversation_id=c.id and mine.user_id=auth.uid()
  left join lateral (
    select p.username from public.devweb_conversation_members m
    join public.devweb_profiles p on p.user_id=m.user_id
    where m.conversation_id=c.id and m.user_id<>auth.uid()
    order by lower(p.username) limit 1
  ) other on true
  left join lateral (
    select msg.body,msg.created_at from public.devweb_messages msg
    where msg.conversation_id=c.id order by msg.created_at desc limit 1
  ) latest on true
  order by coalesce(latest.created_at,c.created_at) desc;
$$;

create or replace function public.devweb_list_blocks()
returns table(user_id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  select p.user_id,p.username from public.devweb_blocks b
  join public.devweb_profiles p on p.user_id=b.blocked_id
  where b.blocker_id=auth.uid() order by lower(p.username);
$$;

revoke all on function public.devweb_list_friends(), public.devweb_list_requests(),
  public.devweb_list_conversations(), public.devweb_list_blocks() from public, anon;
grant execute on function public.devweb_list_friends(), public.devweb_list_requests(),
  public.devweb_list_conversations(), public.devweb_list_blocks() to authenticated;
