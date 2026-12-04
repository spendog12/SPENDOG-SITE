# SPENDOG website + CMS

This package keeps the original visual design and adds a Supabase-powered journal and project manager.

## Files
- `index.html` — public website
- `admin/index.html` — private CMS interface
- `assets/js/supabase-config.js` — Supabase URL and publishable key placeholders
- `assets/js/site-data.js` — public content loading

## Before uploading
1. Create a Supabase project.
2. In Supabase SQL Editor, run the database setup SQL supplied in the setup guide/conversation.
3. Create your one admin user in Authentication > Users.
4. Add the admin-only RLS policies using your admin user's UUID.
5. Edit `assets/js/supabase-config.js` and replace both placeholders with your Supabase Project URL and publishable key.
6. Upload the contents of this folder to the root of your GitHub Pages repository.

Do not put a Supabase secret/service_role key in browser files.

## Important database note
The project and post tables need Row Level Security enabled. Public read policies should expose only published posts and visible projects. Admin write policies must check `auth.uid()` against your own admin UUID. Do not enable public sign-ups.

## Publishing behaviour
- Blog posts are saved as drafts until you choose Publish.
- Projects can be visible or hidden.
- Published posts and visible projects are loaded by the public homepage from Supabase.
- The original four project cards remain as a fallback until the Supabase connection is configured successfully.

## Notes
- The original site's animation, styling, layout and copy are retained.
- Blog post Markdown is rendered with Marked and sanitized with DOMPurify.
- This is a first CMS version; there is no image-upload workflow yet. For now, project images are not managed from the dashboard.
