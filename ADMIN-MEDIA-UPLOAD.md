# Uploading media from the admin panel

Open **`/admin/media.html`** on your website and sign in with your existing admin account. Choose an image, audio file, or video and click **Upload to website**. The page gives you a ready-to-copy Markdown embed for a journal post or project description.

The upload function commits files into this repository at `uploads/media/`. Images and audio can be up to 15 MB; video can be up to 25 MB. Supported formats are JPG, PNG, GIF, WebP, MP3, M4A, AAC, OGG, WAV, MP4, WebM, OGV, and MOV.

## One-time setup

The uploader keeps the GitHub token on Supabase's server, never in the browser. To enable it:

1. Create a GitHub fine-grained personal access token for **only** `spendog12/SPENDOG-SITE`, with **Contents: Read and write** permission.
2. Install the Supabase CLI and link it to the same Supabase project used by the site.
3. Set the secrets below, replacing `YOUR_TOKEN` and `YOUR_ADMIN_USER_UUID` with your own values:

```sh
npx supabase login
npx supabase link --project-ref kecdsljcoevckinkaicy
npx supabase secrets set GITHUB_TOKEN=YOUR_TOKEN GITHUB_OWNER=spendog12 GITHUB_REPO=SPENDOG-SITE GITHUB_BRANCH=main ADMIN_USER_ID=YOUR_ADMIN_USER_UUID
npx supabase functions deploy github-media
```

Find your admin UUID in Supabase Authentication → Users. The function only accepts uploads from that account. Never place the GitHub token in a web page or share it publicly. GitHub Pages can take a minute or two to publish an uploaded file.

This uploader is separate from the existing CMS form but uses the same admin sign-in. After uploading, copy the Markdown shown on the page and paste it into the post's content or project's description.
