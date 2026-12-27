-- Remove automatic execute grants to client roles for functions created
-- by the postgres migration role in the public schema.
alter default privileges for role postgres in schema public
  revoke execute on functions from public, anon, authenticated;
