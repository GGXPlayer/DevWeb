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


-- RPCs keep profile discovery and relationship changes behind authenticated checks.
create or replace function public.devweb_search_users(search_prefix text)
returns table(user_id uuid, username text)
language plpgsql stable security definer set search_path = ''
as $$
declare q text := lower(btrim(coalesce(search_prefix,'')));
begin
  if auth.uid() is null then raise exception 'Sign in required.'; end if;
  if length(q) < 2 then return; end if;
  return query
    select p.user_id, p.username
    from public.devweb_profiles p
    where lower(p.username) like q || '%'
      and p.user_id <> auth.uid()
      and not exists (select 1 from public.devweb_blocks b
        where (b.blocker_id=auth.uid() and b.blocked_id=p.user_id)
           or (b.blocker_id=p.user_id and b.blocked_id=auth.uid()))
      and not exists (select 1 from public.devweb_friendships f
        where f.user_low=least(auth.uid(),p.user_id)
          and f.user_high=greatest(auth.uid(),p.user_id))
    order by lower(p.username) limit 10;
end;
$$;

create or replace function public.devweb_send_friend_request(target_user uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); reverse_id uuid;
begin
  if me is null then raise exception 'Sign in required.'; end if;
  if target_user is null or target_user=me then raise exception 'Choose another user.'; end if;
  if not exists(select 1 from public.devweb_profiles where user_id=target_user) then
    raise exception 'User not found.';
  end if;
  if exists(select 1 from public.devweb_blocks where
    (blocker_id=me and blocked_id=target_user) or
    (blocker_id=target_user and blocked_id=me)) then raise exception 'This request is unavailable.'; end if;
  if exists(select 1 from public.devweb_friendships where
    user_low=least(me,target_user) and user_high=greatest(me,target_user)) then
    return 'already_friends';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(least(me::text,target_user::text)||greatest(me::text,target_user::text),0));
  select id into reverse_id from public.devweb_friend_requests
    where sender_id=target_user and receiver_id=me and status='pending'
    order by created_at desc limit 1;
  if reverse_id is not null then
    update public.devweb_friend_requests set status='accepted',updated_at=now() where id=reverse_id;
    insert into public.devweb_friendships(user_low,user_high)
      values(least(me,target_user),greatest(me,target_user)) on conflict do nothing;
    return 'accepted_existing_request';
  end if;
  if exists(select 1 from public.devweb_friend_requests where sender_id=me and receiver_id=target_user and status='pending') then
    return 'request_pending';
  end if;
  insert into public.devweb_friend_requests(sender_id,receiver_id) values(me,target_user);
  return 'sent';
end;
$$;

create or replace function public.devweb_respond_friend_request(request_id uuid, accept_request boolean)
returns text language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); req public.devweb_friend_requests%rowtype;
begin
  if me is null then raise exception 'Sign in required.'; end if;
  select * into req from public.devweb_friend_requests where id=request_id and receiver_id=me for update;
  if not found or req.status <> 'pending' then raise exception 'Request not found or already handled.'; end if;
  update public.devweb_friend_requests set status=case when accept_request then 'accepted' else 'declined' end,
    updated_at=now() where id=request_id;
  if accept_request then
    if exists(select 1 from public.devweb_blocks where
      (blocker_id=me and blocked_id=req.sender_id) or
      (blocker_id=req.sender_id and blocked_id=me)) then
      raise exception 'This request is unavailable.';
    end if;
    insert into public.devweb_friendships(user_low,user_high)
      values(least(me,req.sender_id),greatest(me,req.sender_id)) on conflict do nothing;
    return 'accepted';
  end if;
  return 'declined';
end;
$$;

create or replace function public.devweb_list_friends()
returns table(user_id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  select p.user_id,p.username from public.devweb_friendships f
  join public.devweb_profiles p on p.user_id=case when f.user_low=auth.uid() then f.user_high else f.user_low end
  where auth.uid() in (f.user_low,f.user_high)
  order by lower(p.username);
$$;

create or replace function public.devweb_list_friend_requests()
returns table(request_id uuid, other_user_id uuid, username text, direction text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select r.id, p.user_id, p.username,
    case when r.receiver_id=auth.uid() then 'received' else 'sent' end, r.created_at
  from public.devweb_friend_requests r
  join public.devweb_profiles p on p.user_id=case when r.receiver_id=auth.uid() then r.sender_id else r.receiver_id end
  where (r.sender_id=auth.uid() or r.receiver_id=auth.uid()) and r.status='pending'
  order by r.created_at desc;
$$;

create or replace function public.devweb_block_user(target_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in required.'; end if;
  if target_user is null or target_user=me then raise exception 'Choose another user.'; end if;
  insert into public.devweb_blocks(blocker_id,blocked_id) values(me,target_user) on conflict do nothing;
  delete from public.devweb_friendships where user_low=least(me,target_user) and user_high=greatest(me,target_user);
  update public.devweb_friend_requests set status='declined',updated_at=now()
    where status='pending' and ((sender_id=me and receiver_id=target_user) or (sender_id=target_user and receiver_id=me));
end;
$$;

create or replace function public.devweb_unblock_user(target_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in required.'; end if;
  delete from public.devweb_blocks where blocker_id=auth.uid() and blocked_id=target_user;
end;
$$;

create or replace function public.devweb_list_blocks()
returns table(user_id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  select p.user_id,p.username from public.devweb_blocks b
  join public.devweb_profiles p on p.user_id=b.blocked_id
  where b.blocker_id=auth.uid() order by lower(p.username);
$$;

create or replace function public.devweb_create_direct_conversation(target_user uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); cid uuid;
begin
  if me is null then raise exception 'Sign in required.'; end if;
  if target_user is null or target_user=me then raise exception 'Choose another user.'; end if;
  if not exists(select 1 from public.devweb_friendships where
    user_low=least(me,target_user) and user_high=greatest(me,target_user)) then
    raise exception 'You must be friends first.';
  end if;
  if exists(select 1 from public.devweb_blocks where
    (blocker_id=me and blocked_id=target_user) or (blocker_id=target_user and blocked_id=me)) then
    raise exception 'This conversation is unavailable.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(least(me::text,target_user::text)||greatest(me::text,target_user::text),1));
  select c.id into cid from public.devweb_conversations c
  where c.kind='direct'
    and exists(select 1 from public.devweb_conversation_members m where m.conversation_id=c.id and m.user_id=me)
    and exists(select 1 from public.devweb_conversation_members m where m.conversation_id=c.id and m.user_id=target_user)
    and (select count(*) from public.devweb_conversation_members m where m.conversation_id=c.id)=2
  order by c.created_at limit 1;
  if cid is not null then return cid; end if;
  insert into public.devweb_conversations(kind,created_by) values('direct',me) returning id into cid;
  insert into public.devweb_conversation_members(conversation_id,user_id) values(cid,me),(cid,target_user);
  return cid;
end;
$$;

create or replace function public.devweb_create_group_conversation(group_title text, member_ids uuid[])
returns uuid language plpgsql security definer set search_path = ''
as $$
declare me uuid := auth.uid(); cid uuid; ids uuid[];
begin
  if me is null then raise exception 'Sign in required.'; end if;
  if length(btrim(coalesce(group_title,''))) not between 1 and 60 then raise exception 'Group name must be 1–60 characters.'; end if;
  select array_agg(distinct x order by x) into ids from unnest(coalesce(member_ids,'{}'::uuid[]) || array[me]) x;
  if coalesce(array_length(ids,1),0) < 3 or array_length(ids,1)>20 then raise exception 'A group needs 3–20 members, including you.'; end if;
  if exists(select 1 from unnest(ids) x where x<>me and not exists(
    select 1 from public.devweb_friendships f where f.user_low=least(me,x) and f.user_high=greatest(me,x))) then
    raise exception 'You can only add friends to a group.';
  end if;
  if exists(select 1 from unnest(ids) x join public.devweb_blocks b
    on (b.blocker_id=me and b.blocked_id=x) or (b.blocker_id=x and b.blocked_id=me) where x<>me) then
    raise exception 'A selected member is unavailable.';
  end if;
  insert into public.devweb_conversations(kind,title,created_by) values('group',btrim(group_title),me) returning id into cid;
  insert into public.devweb_conversation_members(conversation_id,user_id) select cid,x from unnest(ids) x;
  return cid;
end;
$$;

create or replace function public.devweb_list_conversations()
returns table(conversation_id uuid, kind text, title text, created_at timestamptz, last_message text, last_message_at timestamptz, members jsonb)
language sql stable security definer set search_path = ''
as $$
  select c.id,c.kind,c.title,c.created_at,l.body,l.created_at,
    coalesce((select jsonb_agg(jsonb_build_object('user_id',p.user_id,'username',p.username) order by lower(p.username))
      from public.devweb_conversation_members cm join public.devweb_profiles p on p.user_id=cm.user_id
      where cm.conversation_id=c.id),'[]'::jsonb)
  from public.devweb_conversations c
  join public.devweb_conversation_members mine on mine.conversation_id=c.id and mine.user_id=auth.uid()
  left join lateral (select m.body,m.created_at from public.devweb_messages m
    where m.conversation_id=c.id order by m.created_at desc limit 1) l on true
  order by coalesce(l.created_at,c.created_at) desc;
$$;

-- All callable RPCs are authenticated-only; table reads remain constrained by RLS.
revoke all on function public.devweb_search_users(text) from public,anon;
revoke all on function public.devweb_send_friend_request(uuid) from public,anon;
revoke all on function public.devweb_respond_friend_request(uuid,boolean) from public,anon;
revoke all on function public.devweb_list_friends() from public,anon;
revoke all on function public.devweb_list_friend_requests() from public,anon;
revoke all on function public.devweb_block_user(uuid) from public,anon;
revoke all on function public.devweb_unblock_user(uuid) from public,anon;
revoke all on function public.devweb_list_blocks() from public,anon;
revoke all on function public.devweb_create_direct_conversation(uuid) from public,anon;
revoke all on function public.devweb_create_group_conversation(text,uuid[]) from public,anon;
revoke all on function public.devweb_list_conversations() from public,anon;
grant execute on function public.devweb_search_users(text) to authenticated;
grant execute on function public.devweb_send_friend_request(uuid) to authenticated;
grant execute on function public.devweb_respond_friend_request(uuid,boolean) to authenticated;
grant execute on function public.devweb_list_friends() to authenticated;
grant execute on function public.devweb_list_friend_requests() to authenticated;
grant execute on function public.devweb_block_user(uuid) to authenticated;
grant execute on function public.devweb_unblock_user(uuid) to authenticated;
grant execute on function public.devweb_list_blocks() to authenticated;
grant execute on function public.devweb_create_direct_conversation(uuid) to authenticated;
grant execute on function public.devweb_create_group_conversation(text,uuid[]) to authenticated;
grant execute on function public.devweb_list_conversations() to authenticated;

-- Prevent direct writes to relationship/conversation tables; their RPCs own those changes.
revoke insert, update, delete on public.devweb_friend_requests, public.devweb_friendships,
  public.devweb_blocks, public.devweb_conversations, public.devweb_conversation_members
  from anon, authenticated;
grant select on public.devweb_friend_requests, public.devweb_friendships,
  public.devweb_blocks, public.devweb_conversations, public.devweb_conversation_members,
  public.devweb_messages to authenticated;
grant insert on public.devweb_messages to authenticated;
