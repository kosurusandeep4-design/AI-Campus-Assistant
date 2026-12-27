# Supabase migrations and database tests

The SQL files in this folder record the incremental hardening migrations
applied to the existing CampusAI Supabase project.

**Bootstrap history:** the original migrations
(`initial_chat_auth_schema`, `secure_shared_conversation_lookup`, and
`restrict_public_shared_conversation_reads`) were applied before migration
files were tracked in this repository. The live schema has been inspected,
but the original migration SQL has not been recovered byte-for-byte.
Do not fabricate historical migration files or mark a reconstructed snapshot
as if it were the original applied history. A fresh-project bootstrap remains
a separate task and must be validated against a disposable Supabase project
before it is used for provisioning.

New schema or permission changes must be added here, applied through the
Supabase migration workflow, and verified against the live project. Avoid
making undocumented dashboard-only changes.

## Database tests

Run the pgTAP contract checks with:

```sh
supabase test db
```

The tests in `supabase/tests/` assert the chat tables' RLS settings, least-
privilege grants, and the intentionally public share-token RPC contract.
They inspect schema metadata only and do not modify application records.

The default-privilege hardening currently applies to objects created by the
`postgres` migration role. Supabase-managed objects created by other roles
retain their platform-managed defaults; review the creator role and grants
when adding tables or functions through a different workflow.

The SECURITY DEFINER warning for `public.get_shared_conversation(text)` is
intentional: public share links must be retrievable by token without a user
session. The function returns only a stored snapshot, checks revocation and
expiry, and pins an empty search_path. Its EXECUTE grant is part of that
public-share feature and is covered by the tests.
