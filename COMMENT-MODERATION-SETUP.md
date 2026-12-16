# Comment moderation setup

Comment moderation applies to journal and project comments in `public.comments`. It includes an admin-managed banned-word list, AI screening for context and innuendo, one-level replies, and an admin review queue.

## Install or upgrade

1. In Supabase Authentication → Users, copy the UUID of your admin user.
2. For a new installation, run `supabase-comments-setup.sql`, then run `supabase/comment-moderation-setup.sql` after replacing every occurrence of `YOUR-ADMIN-USER-UUID` with the admin UUID.
3. For an existing installation, if the comment moderation settings table and its admin policies are not already installed, run `supabase/comment-moderation-setup.sql` first after replacing `YOUR-ADMIN-USER-UUID` with the admin UUID. Then run `supabase/ai-comment-moderation-setup.sql`, replacing `YOUR-ADMIN-USER-UUID` there as well. This migration preserves existing comments as approved, moves public visibility to approved comments only, and disables direct guest inserts.
4. Deploy the Edge Function from the repository root and set your OpenAI API key as a Supabase secret:

   ```sh
   supabase functions deploy moderate-comment --no-verify-jwt
   supabase secrets set OPENAI_API_KEY=your-openai-api-key
   ```

   The Supabase Edge Function runtime supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Never put the service-role key or OpenAI key in browser code.
5. Sign in at `/admin/comments.html` with the configured admin account. Edit the moderation guidelines and banned words there. The default guidelines reject sexual innuendo, hate or slurs, targeted harassment, threats, spam, and banned-word evasion; ambiguous comments are held for review.

## How it works

- New guest comments and replies go through the `moderate-comment` Edge Function. It checks the current admin rules, normalizes common punctuation, number, and lookalike substitutions in banned-word matches, and asks the AI to classify meaning in context (including the parent comment for replies).
- The function limits each IP to 12 submissions per hour and stores only a keyed hash for that rate limit.
- Comment text, the display name, and (for replies) the parent comment are sent to OpenAI for screening. Update the site's privacy notice to disclose this before enabling AI moderation.
- Clear violations are saved as rejected and stay hidden. Safe comments are approved and shown. Ambiguous comments, or comments received while AI moderation is disabled or unavailable, are saved as pending and stay hidden until approved in the admin queue.
- Direct guest inserts into the comments table are disabled by the migration, so the public UI cannot bypass moderation. Admin comments and replies remain available to the signed-in admin.
- In the admin queue, approve a held comment to publish it, reject it to keep it hidden, or delete it permanently. Row Level Security restricts these actions to the configured admin.
- The AI key is required for autonomous screening. If it is missing or the model is unavailable, new comments are held for review rather than published unchecked.

The AI makes probabilistic judgments and may need rule tuning. Review the queue and adjust the guidelines to match your community's standards.

If the Edge Function log says `permission denied for table comment_moderation_settings`, run these grants in the Supabase SQL Editor:

```sql
grant select on public.comment_moderation_settings to service_role;
grant select, insert on public.comments to service_role;
```

If unapproved comments appear on the public site, run the following in the Supabase SQL Editor. Replace the UUID with your admin user's UUID. This restrictive read policy protects against older permissive read policies that might still exist:

```sql
alter table public.comments enable row level security;
drop policy if exists "Approved comments only" on public.comments;
create policy "Approved comments only" on public.comments
  as restrictive for select to anon, authenticated
  using (
    moderation_status = 'approved'
    or auth.uid() = 'YOUR-ADMIN-USER-UUID'::uuid
  );
```

The public website also explicitly requests approved comments only. Admins retain access to pending and rejected comments in the moderation queue.
