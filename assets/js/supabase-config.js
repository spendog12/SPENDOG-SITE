/*
 * SPENDOG CMS CONFIGURATION
 * Paste your Supabase Project URL and publishable key below.
 * Safe for browser use ONLY when Row Level Security is configured correctly.
 * NEVER put a Supabase secret/service_role key in this file.
 */
window.SPENDOG_SUPABASE_URL = "https://kecdsljcoevckinkaicy.supabase.co";
window.SPENDOG_SUPABASE_KEY = "sb_publishable_Hfvtz42xf4bWj3kYPbS9iQ_jVMObjfG";

// All site pages load this shared config, so GoatCounter is enabled everywhere.
const goatCounter = document.createElement("script");
goatCounter.dataset.goatcounter = "https://spendog.goatcounter.com/count";
goatCounter.async = true;
goatCounter.src = "//gc.zgo.at/count.js";
document.head.appendChild(goatCounter);
