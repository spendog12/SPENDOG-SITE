# Comment moderation setup

Comment moderation applies to journal and project comments in the `public.comments` table.

## Install

1. In Supabase Authentication → Users, copy the UUID of your admin user.
2. Open `supabase/comment-moderation-setup.sql` in the SQL Editor. Replace **both** occurrences of `YOUR-ADMIN-USER-UUID` with that UUID, then run the script. It assumes comments are set up already via `supabase-comments-setup.sql`.
3. Sign in at `/admin/comments.html` with that same admin account.
4. Add one banned word or phrase per line (commas also work) and save. Matching is case-insensitive and checks both the name and comment text. New matching comments are rejected by a database trigger; changing the browser cannot bypass the filter.
5. Delete comments from the queue. Row Level Security permits deletion only for the configured admin UUID.

The filter list is editable only by the configured admin. The site does not use a service-role key in the browser. Existing comments are not automatically removed if added words later match them; use the moderation queue to delete them.
