-- Run with: supabase test db
-- These assertions intentionally inspect the live schema contract without
-- inserting or modifying application data. RLS behavior tests with synthetic
-- Auth users are tracked separately; never run those against production.

begin;
select plan(18);

-- Every exposed chat table must enforce row-level security.
select ok(
  (select relrowsecurity from pg_class where oid = 'public.conversations'::regclass),
  'conversations has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.messages'::regclass),
  'messages has RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.shared_conversations'::regclass),
  'shared_conversations has RLS enabled'
);

-- The unauthenticated API role has no direct access to private chat tables.
select ok(
  not has_table_privilege('anon', 'public.conversations', 'select,insert,update,delete,truncate,references,trigger'),
  'anon has no direct privileges on conversations'
);
select ok(
  not has_table_privilege('anon', 'public.messages', 'select,insert,update,delete,truncate,references,trigger'),
  'anon has no direct privileges on messages'
);
select ok(
  not has_table_privilege('anon', 'public.shared_conversations', 'select,insert,update,delete,truncate,references,trigger'),
  'anon has no direct privileges on shared_conversations'
);

-- Authenticated clients receive only the operations used by the app.
select ok(
  has_table_privilege('authenticated', 'public.conversations', 'select,insert,update,delete'),
  'authenticated can perform conversation CRUD'
);
select ok(
  has_table_privilege('authenticated', 'public.messages', 'select,insert,update,delete'),
  'authenticated can perform message CRUD'
);
select ok(
  has_table_privilege('authenticated', 'public.shared_conversations', 'select,insert'),
  'authenticated can create and read owned share links'
);
select ok(
  not has_table_privilege('authenticated', 'public.shared_conversations', 'update,delete,truncate,references,trigger'),
  'authenticated cannot update, delete, truncate, reference, or trigger shared links directly'
);
select ok(
  not has_table_privilege('authenticated', 'public.conversations', 'truncate,references,trigger'),
  'authenticated has no elevated conversation table privileges'
);
select ok(
  not has_table_privilege('authenticated', 'public.messages', 'truncate,references,trigger'),
  'authenticated has no elevated message table privileges'
);

-- RLS policies must be scoped to authenticated, not the public anon role.
select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename in ('conversations', 'messages', 'shared_conversations')
      and 'anon' = any (roles)
  ),
  'chat-table policies do not grant access to the anon role'
);

-- Public sharing is intentionally available only through the token RPC.
select ok(
  has_function_privilege('anon', 'public.get_shared_conversation(text)', 'execute'),
  'anon can resolve a public share token through the RPC'
);
select ok(
  has_function_privilege('authenticated', 'public.get_shared_conversation(text)', 'execute'),
  'authenticated can resolve a public share token through the RPC'
);
select ok(
  has_function_privilege('service_role', 'public.get_shared_conversation(text)', 'execute'),
  'service_role can execute the share lookup RPC'
);
select ok(
  (select prosecdef
   from pg_proc
   where oid = 'public.get_shared_conversation(text)'::regprocedure),
  'share lookup RPC is SECURITY DEFINER as intentionally required for public snapshots'
);
select ok(
  (select coalesce(proconfig, '{}'::text[]) @> array['search_path=""']
   from pg_proc
   where oid = 'public.get_shared_conversation(text)'::regprocedure),
  'share lookup RPC pins an empty search_path'
);

select * from finish();
rollback;
