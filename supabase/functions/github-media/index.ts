import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set([
  "https://spendog.co.uk",
  "https://www.spendog.co.uk",
]);
const corsHeaders = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : "https://spendog.co.uk",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const json = (body: unknown, status = 200, origin: string | null = null) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders(origin), "Content-Type": "application/json" },
});

const allowedTypes: Record<string, { ext: string; folder: string }> = {
  "image/jpeg": { ext: "jpg", folder: "images" },
  "image/png": { ext: "png", folder: "images" },
  "image/gif": { ext: "gif", folder: "images" },
  "image/webp": { ext: "webp", folder: "images" },
  "audio/mpeg": { ext: "mp3", folder: "audio" },
  "audio/mp4": { ext: "m4a", folder: "audio" },
  "audio/aac": { ext: "aac", folder: "audio" },
  "audio/ogg": { ext: "ogg", folder: "audio" },
  "audio/wav": { ext: "wav", folder: "audio" },
  "audio/x-wav": { ext: "wav", folder: "audio" },
  "video/mp4": { ext: "mp4", folder: "video" },
  "video/webm": { ext: "webm", folder: "video" },
  "video/ogg": { ext: "ogv", folder: "video" },
  "video/quicktime": { ext: "mov", folder: "video" },
};

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return json({ error: "This site is not allowed to upload." }, 403, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const githubToken = Deno.env.get("GITHUB_TOKEN");
  const owner = Deno.env.get("GITHUB_OWNER");
  const repo = Deno.env.get("GITHUB_REPO");
  const branch = Deno.env.get("GITHUB_BRANCH") || "main";
  const adminId = Deno.env.get("ADMIN_USER_ID");
  if (!supabaseUrl || !anonKey || !githubToken || !owner || !repo || !adminId) {
    return json({ error: "The media upload function is not configured yet." }, 500, origin);
  }

  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign in to the admin panel first." }, 401, origin);
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user || user.id !== adminId) {
    return json({ error: "This account is not allowed to upload files." }, 403, origin);
  }

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: "Choose a file to upload." }, 400, origin); }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "Choose a file to upload." }, 400, origin);

  const spec = allowedTypes[file.type];
  if (!spec) return json({ error: "Choose a JPG, PNG, GIF, WebP, MP3, M4A, AAC, OGG, WAV, MP4, WebM, OGV or MOV file." }, 415, origin);
  const limit = spec.folder === "video" ? 25 : 15;
  if (file.size === 0 || file.size > limit * 1024 * 1024) {
    return json({ error: `This file must be smaller than ${limit} MB.` }, 413, origin);
  }

  const path = `uploads/media/${spec.folder}/${crypto.randomUUID()}.${spec.ext}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const content = btoa(binary);
  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const gh = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      "Authorization": `Bearer ${githubToken}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "SPENDOG-Site-Media-Upload",
    },
    body: JSON.stringify({ message: `Upload media: ${path.split("/").pop()}`, content, branch }),
  });
  const result = await gh.json().catch(() => ({}));
  if (!gh.ok) {
    console.error("GitHub media upload failed", gh.status, result);
    return json({ error: "GitHub could not save the file. Check the upload setup and repository Contents permission." }, 502, origin);
  }

  return json({ path, url: `/${path}`, fileName: file.name }, 200, origin);
});
