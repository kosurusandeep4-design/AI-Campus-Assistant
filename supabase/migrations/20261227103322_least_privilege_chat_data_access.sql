-- Restrict client table privileges to the operations CampusAI actually uses.
-- RLS remains the row-level authorization boundary for every operation.

revoke all privileges on table
  public.conversations,
  public.messages,
  public.shared_conversations
from anon, authenticated;

grant select, insert, update, delete on table
  public.conversations,
  public.messages
to authenticated;

-- The browser creates a share record and reads its generated share token.
-- Public visitors resolve links only through the narrowly scoped RPC.
grant select, insert on table
  public.shared_conversations
to authenticated;

-- A share link must reference a conversation owned by the same user.
drop policy if exists "Owners create share links" on public.shared_conversations;
create policy "Owners create share links"
on public.shared_conversations
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.conversations as c
    where c.id = shared_conversations.conversation_id
      and c.user_id = (select auth.uid())
  )
);

drop policy if exists "Owners update share links" on public.shared_conversations;
create policy "Owners update share links"
on public.shared_conversations
for update
to authenticated
using (owner_id = (select auth.uid()))
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.conversations as c
    where c.id = shared_conversations.conversation_id
      and c.user_id = (select auth.uid())
  )
);
