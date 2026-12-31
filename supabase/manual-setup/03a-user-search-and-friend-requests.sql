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
