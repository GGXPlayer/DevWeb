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
