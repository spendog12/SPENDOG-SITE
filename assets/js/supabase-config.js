/*
 * SPENDOG CMS CONFIGURATION
 * Paste your Supabase Project URL and publishable key below.
 * Safe for browser use ONLY when Row Level Security is configured correctly.
 * NEVER put a Supabase secret/service_role key in this file.
 */
window.SPENDOG_SUPABASE_URL = "https://kecdsljcoevckinkaicy.supabase.co";
window.SPENDOG_SUPABASE_KEY = "sb_publishable_Hfvtz42xf4bWj3kYPbS9iQ_jVMObjfG";

// Keep the custom cursor visible above the project/journal detail overlay.
const cursorLayerFix = document.createElement("style");
cursorLayerFix.textContent = ".cursor,.cursor-ring{z-index:1000!important;mix-blend-mode:normal!important}";
document.head.appendChild(cursorLayerFix);

// GoatCounter analytics.
const goatCounter = document.createElement("script");
goatCounter.dataset.goatcounter = "https://spendog.goatcounter.com/count";
goatCounter.async = true;
goatCounter.src = "https://gc.zgo.at/count.js";
document.head.appendChild(goatCounter);
