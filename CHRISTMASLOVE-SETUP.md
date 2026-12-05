# SPENDOG / Christmaslove add-on

This add-on creates `https://spendog.co.uk/christmaslove/` and its separate editor at `https://spendog.co.uk/christmaslove/edit/`. It reuses the Supabase URL and publishable key already configured in the root `assets/js/supabase-config.js`. It does not modify the homepage or the existing `/admin/` dashboard.

## What runs where

- The public letter is a static GitHub Pages page.
- The letter's text and settings are stored in a Supabase table.
- The editor signs in through your existing Supabase Auth account.
- The browser sends uploads to a Supabase Edge Function. The function checks the signed-in user's UUID and commits the media into this GitHub repository using a token stored only as a server-side secret.
- Uploaded photos and music remain in the GitHub repository under `christmaslove/uploads/`.
- The editor itself is client-side (a web page has to run in the visitor's browser), but the GitHub token and privileged GitHub API calls stay server-side.

## 1. Add the files to GitHub

Extract this ZIP. Upload the **contents** into the root of your existing `spendog-website` repository, preserving folders. Do not replace your existing root `assets/js/supabase-config.js`, homepage, or `/admin/` files.

The repository should gain:

```text
christmaslove/
  index.html
  edit/index.html
  assets/
    .gitkeep
supabase/
  christmaslove-setup.sql
  functions/github-assets/index.ts
```

Place your four background images in `christmaslove/assets/` and name them exactly:

- `background1.png`
- `background2.png`
- `background3.png`
- `background4.png`

They are selectable from the editor. Until you add them, the page uses its paper-colour fallback.

## 2. Create the content table

Open Supabase → SQL Editor → New query. Open `supabase/christmaslove-setup.sql` and replace **both** occurrences of `YOUR-SUPABASE-USER-UUID` with the UID of the same Supabase account you use for `/admin/`. Run the SQL once.

This grants public read access to the single letter record, while only that exact user can change it.

## 3. Create a GitHub fine-grained token

In GitHub, open Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.

- Resource owner: your GitHub account (`spendog12`, if that is still your username).
- Repository access: **Only select repositories** → `spendog-website`.
- Repository permissions: **Contents: Read and write**. No other repository permissions are needed.
- Set an expiry date.

Copy the token once. Do not put it in HTML, JavaScript, GitHub Pages, or a message to anyone.

## 4. Deploy the Edge Function

Install the Supabase CLI if you do not already have it. In PowerShell, from the extracted add-on folder (the folder containing `supabase/`), run:

```powershell
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase secrets set GITHUB_TOKEN=YOUR_FINE_GRAINED_TOKEN GITHUB_OWNER=spendog12 GITHUB_REPO=spendog-website GITHUB_BRANCH=main ADMIN_USER_ID=YOUR-SUPABASE-USER-UUID
npx supabase functions deploy github-assets
```

Replace the project ref, token, and user UUID. The project ref is the part before `.supabase.co` in your Supabase project URL. Use the same UUID you used in the SQL policy. The token is sent directly to Supabase as a secret; never add it to the repository.

If your GitHub username or repository name differs, change `GITHUB_OWNER` / `GITHUB_REPO` accordingly. The function expects the default branch to be `main` unless you set another branch.

## 5. Test

- Open `https://spendog.co.uk/christmaslove/` — public letter.
- Open `https://spendog.co.uk/christmaslove/edit/` — editor login.
- Sign in using the same Supabase admin account.
- Change a heading and click **Publish changes**.
- Upload one test photo. It should appear in the repository under `christmaslove/uploads/photos/` after the function succeeds. GitHub Pages may take a short time to publish it.
- Upload an MP3 and test the player. Browsers may block autoplay until the envelope is opened; opening the envelope starts playback.

## Notes

- This is an unlisted URL, not a secret/private page. Anyone who knows `/christmaslove/` can read the letter. The editor is protected by Supabase authentication and a matching admin UUID.
- The envelope closes on every fresh page load. Opening it starts the soundtrack; playback is not forced before the visitor interacts with the page.
- The editor's Publish button saves text/settings to Supabase. Media uploads are committed to GitHub immediately when selected; publishing then saves the photo/music references in the letter content.
- Upload limit: 18 MB per file. Supported photos: JPG, PNG, WebP, GIF. Supported audio: MP3, MP4/AAC, OGG, WAV.
- Keep the GitHub token only in Supabase Edge Function secrets. If it is ever exposed, revoke it immediately and create a new one.
