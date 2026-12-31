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
