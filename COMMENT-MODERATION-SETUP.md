# Comment moderation setup

Comment moderation applies to journal and project comments in the `public.comments` table. It also enables one-level replies, including highlighted admin replies to existing comments.

## Install

1. In Supabase Authentication → Users, copy the UUID of your admin user.
2. For an existing comments/moderation installation, open `supabase/comment-replies-setup.sql` in the SQL Editor, replace `YOUR-ADMIN-USER-UUID` with that UUID, and run it. This adds reply support without replacing your existing moderation settings.
3. For a new installation, run `supabase-comments-setup.sql`, then run `supabase/comment-moderation-setup.sql` after replacing every occurrence of `YOUR-ADMIN-USER-UUID` with the admin UUID.
4. Sign in at `/admin/comments.html` with that same admin account and choose **REPLY** on a comment in the queue. Admin replies are highlighted on the public site.
5. Add one banned word or phrase per line (commas also work) and save. Matching is case-insensitive and checks both the name and comment text. New matching comments are rejected by a database trigger; changing the browser cannot bypass the filter.
6. Delete comments from the queue. Row Level Security permits deletion only for the configured admin UUID; deleting a parent also deletes its replies.

The filter list is editable only by the configured admin. The site does not use a service-role key in the browser. Existing comments are not automatically removed if added words later match them; use the moderation queue to delete them.
