# Media and guest comments

## Embed media in journal posts and project descriptions

The existing CMS stores journal post content and project descriptions as Markdown. Paste a URL (or a path to a file hosted by this site) to the media file using these forms:

```md
![photo description](https://example.com/photo.jpg)
![audio](assets/media/demo.mp3)
![video](https://example.com/clip.mp4)
```

Use a normal Markdown image for images. Use the exact alt text `audio` or `video` to create a native browser audio or video player. Relative paths such as `assets/media/demo.mp3` work for files committed into this site; externally hosted media must use an HTTPS URL. Markdown media embeds work in both journal content and project descriptions. The existing Project image URL field is also displayed on the project card and its detail view.

For externally hosted files, make sure the host allows direct media playback (not just a webpage sharing link). Browser support depends on the media format and the hosting server's CORS/content-type settings.

## Enable guest comments

Comments are stored in Supabase; no visitor account is created or required. Run `supabase-comments-setup.sql` in the Supabase SQL Editor, then follow `COMMENT-MODERATION-SETUP.md` to enable one-level replies. Opening a project or journal entry shows comments and an “Add comment as (name)” form. Names and comments are length-limited and displayed as text, not executable HTML. Admin replies are highlighted so they stand apart from visitor comments.

Guest commenting is public, so anyone can post. The form has a basic honeypot and the database enforces length limits, but these are not a substitute for server-side rate limiting or moderation. If spam becomes an issue, add a moderation/anti-spam service before allowing comments to appear publicly.
