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

// GoatCounter analytics and public site-wide page-view counter.
const goatCounter = document.createElement("script");
goatCounter.dataset.goatcounter = "https://spendog.goatcounter.com/count";
goatCounter.async = true;
goatCounter.src = "https://gc.zgo.at/count.js";
goatCounter.onload = () => {
  const isHomePage = window.location.pathname === "/" || window.location.pathname === "/index.html";
  const footer = document.querySelector("body > footer");
  if (!isHomePage || !footer || !window.goatcounter?.visit_count) return;
  const counter = document.createElement("div");
  counter.id = "visitor-count";
  counter.setAttribute("aria-live", "polite");
  counter.style.cssText = "font:10px 'DM Mono',monospace;color:#98948c;text-transform:uppercase;letter-spacing:.08em";
  counter.textContent = "SITE VIEWS: …";
  footer.append(counter);
  try {
    window.goatcounter.visit_count({append:"#visitor-count",path:"TOTAL",hit_must_be_recorded:false,no_branding:true,style:"color:#98948c;font:10px 'DM Mono',monospace"});
  } catch (error) {
    console.warn("Could not load GoatCounter visitor count:", error);
    counter.textContent = "SITE VIEWS UNAVAILABLE";
  }
};
document.head.appendChild(goatCounter);

// The Tamsen letter is intentionally not linked from the public homepage.
if (/\/tamsen\/?$/.test(window.location.pathname)) {
  window.addEventListener("load", () => {
    const commentsScript = document.createElement("script");
    commentsScript.src = "/assets/js/tamsen-comments.js";
    commentsScript.defer = true;
    document.body.append(commentsScript);
  }, { once: true });
}
