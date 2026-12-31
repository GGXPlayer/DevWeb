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
