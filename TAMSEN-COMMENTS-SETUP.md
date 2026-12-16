# Tamsen comments setup

The Tamsen letter remains unlinked from the spendog.co.uk homepage. Anyone who knows the direct Tamsen page URL can leave a comment or one-level nested reply without an account. Visitors cannot edit or delete posts.

## Enable comments and admin-only deletion

1. In Supabase Authentication → Users, copy the UUID for your existing admin account.
2. Open `supabase/tamsen-comments-setup.sql` in the Supabase SQL Editor. Replace `YOUR-ADMIN-USER-UUID` with that UUID, then run the SQL.
3. The comments appear at the bottom of the Tamsen letter after it is opened.
4. To moderate/delete, open `/admin/tamsen-comments.html` and sign in with that same admin account. Deleting a parent comment also deletes its replies.

The database enforces the deletion restriction with Row Level Security; hiding the delete controls on the public page is not the security boundary. Names are limited to 60 characters; messages to 2,000. Public anonymous posting can attract spam, so check the moderation page periodically.
