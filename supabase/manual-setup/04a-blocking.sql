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
