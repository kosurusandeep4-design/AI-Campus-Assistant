# Supabase migrations

The SQL files in this folder record the incremental hardening migrations
applied to the existing CampusAI Supabase project.

**Important:** the original bootstrap migrations
(`initial_chat_auth_schema`, `secure_shared_conversation_lookup`, and
`restrict_public_shared_conversation_reads`) were applied before migration
files were tracked in this repository. Their SQL is not yet included here.
These incremental files therefore do not, by themselves, provision a fresh
Supabase project. Do not treat this folder as a complete blank-project
bootstrap until those baseline migrations have been reconstructed and added.

New schema or permission changes must be added here, applied through the
Supabase migration workflow, and verified against the live project. Avoid
making undocumented dashboard-only changes.

The default-privilege hardening currently applies to objects created by the
`postgres` migration role. Supabase-managed objects created by other roles
retain their platform-managed defaults; review the creator role and grants
when adding tables or functions through a different workflow.
