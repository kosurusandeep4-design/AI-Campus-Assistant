-- Future tables, sequences and functions created by the postgres migration
-- role in public should not become callable by client roles automatically.
-- Grant only the specific operations required by each new API object.

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
