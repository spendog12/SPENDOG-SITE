# An Incomplete History

The archive lives at `/tamsen/`; its no-login editor is `/tamsen/edit/`. It is a standalone static-page experience inside the existing website. The other site routes and shared configuration are unchanged.

## Editing

Choose **EDIT** in the archive header. The editor lets you update the landing introduction, chapter descriptions, chapter order and visual era, plus each entry's title, date, place in the chronology, formatted writing, photographs, optional hindsight note and soundtrack. Add or remove chapters and entries, then choose **SAVE CHANGES**. **CANCEL** returns to the archive without saving the current form edits.

Entries start with clearly marked `[PLACEHOLDER: …]` writing. Replace it with your own words. The 12 June 2026 entry and 31 December 2026 final letter have their own presentation. Supported formatting includes headings, bold, italics, quotes, lists, links and images.

### Shared cloud editing (recommended)

The existing site already has a Supabase project configured in `assets/js/supabase-config.js`. To enable shared editing and media uploads, run [`setup.sql`](setup.sql) in that project's Supabase SQL Editor. Reopen `/tamsen/edit/`; it will load the shared archive and upload photographs/audio to the public `tamsen-archive-media` bucket.

**No login is required by design.** The SQL grants public read/write access to the archive row and uploads in that bucket. Anyone who discovers the unlisted editor can edit the history or upload/delete media; the page path is not a security boundary. Do not store sensitive or private information here.

### Browser-only fallback

If Supabase is unreachable or its table is not set up, **SAVE CHANGES** stores the archive in this browser's local storage. This copy persists across reloads on that browser only; it does **not** sync to another device or visitor. The editor displays whether it saved to Supabase or locally. Small media files (up to 1.2 MB) can be kept as browser-local data; use the Supabase setup for larger media and shared files.

If you edit locally before enabling Supabase, the editor keeps that local copy. Once the SQL is run, open the editor on that browser and save to publish the copy to Supabase.

## Photographs and music

Use **Add image** in an entry's rich-text toolbar to insert a photograph in its writing or hindsight annotation. Upload tracks in either the chapter soundtrack or entry soundtrack fields; each entry can override the chapter track or disable music. Audio never autoplays: visitors must press Play. Missing/unavailable files do not prevent the archive from working.

The upload controls store media in Supabase when its bucket is enabled. You can also enter a public media URL or a path to a file you add to `tamsen/assets/audio/`, for example `assets/audio/introduction.mp3`. Use tracks you have permission to publish.

## Project files

- `index.html`, `archive.css`, `archive.js` — public archive, era-specific interfaces and navigation.
- `edit/index.html`, `edit/editor.css`, `edit/editor.js` — no-login content editor.
- `setup.sql` — optional shared Supabase content and media setup.
- `favicon.svg` — archive icon.
