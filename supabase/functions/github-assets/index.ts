import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "https://spendog.co.uk",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const githubToken = Deno.env.get("GITHUB_TOKEN");
  const owner = Deno.env.get("GITHUB_OWNER");
  const repo = Deno.env.get("GITHUB_REPO");
  const branch = Deno.env.get("GITHUB_BRANCH") || "main";
  const adminId = Deno.env.get("ADMIN_USER_ID");
  if (!githubToken || !owner || !repo || !adminId) {
    return json({ error: "Server function is missing required secrets." }, 500);
  }

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Sign-in required." }, 401);
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user || user.id !== adminId) {
    return json({ error: "This account is not allowed to upload letter media." }, 403);
  }

  let form: FormData;
  try { form = await req.formData(); } catch { return json({ error: "Expected multipart form data." }, 400); }
  const file = form.get("file");
  const kind = form.get("kind");
  if (!(file instanceof File) || (kind !== "photo" && kind !== "audio")) {
    return json({ error: "Choose an image or audio file." }, 400);
  }
  const allowed = kind === "photo"
    ? ["image/jpeg", "image/png", "image/webp", "image/gif"]
    : ["audio/mpeg", "audio/mp3", "audio/mp4", "audio/aac", "audio/ogg", "audio/wav", "audio/x-wav"];
  if (!allowed.includes(file.type)) return json({ error: "Unsupported file type." }, 415);
  if (file.size > 18 * 1024 * 1024) return json({ error: "Files must be 18 MB or smaller." }, 413);

  const extFromName = file.name.split(".").pop()?.toLowerCase() || "";
  const safeExt = /^[a-z0-9]{2,5}$/.test(extFromName) ? extFromName : (kind === "photo" ? "jpg" : "mp3");
  const id = crypto.randomUUID();
  const path = `christmaslove/uploads/${kind === "photo" ? "photos" : "audio"}/${id}.${safeExt}`;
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
      "User-Agent": "SPENDOG-Christmaslove-Editor",
    },
    body: JSON.stringify({ message: `Add Christmaslove ${kind}`, content, branch }),
  });
  const result = await gh.json().catch(() => ({}));
  if (!gh.ok) {
    console.error("GitHub upload failed", gh.status, result);
    return json({ error: "GitHub could not save the file. Check the token's repository Contents permission." }, 502);
  }
  return json({
    path,
    url: `https://spendog.co.uk/${path}`,
    message: "Uploaded to the website repository. GitHub Pages may take a minute to publish it.",
  });
});
