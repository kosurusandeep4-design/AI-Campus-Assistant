-- PostgreSQL's built-in global default grants EXECUTE on new functions
-- to PUBLIC. A schema-specific REVOKE cannot remove that global default.
-- Remove it for functions created by the postgres migration role.
alter default privileges for role postgres
  revoke execute on functions from public;
