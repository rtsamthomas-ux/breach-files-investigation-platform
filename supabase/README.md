# Database setup

Run these files in the Supabase SQL Editor, in this order, on a new project:

1. `migrations/20261018000000_breach_files_schema.sql` — tables, row level security, triggers and the leaderboard view.
2. `migrations/20261019000000_reconcile_progress_and_leaderboard.sql` — progress columns and the stage-aware leaderboard view.
3. `migrations/20261020000000_admin_submission_review.sql` — index used by the admin review page.

If you use the Supabase CLI instead, `supabase link --project-ref <ref>` followed by `supabase db push` applies the same files.

`schema.sql` is a copy of the first migration kept for reference. A test checks that the two stay identical, so edit both together or add a new migration instead.
