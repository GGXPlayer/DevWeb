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
