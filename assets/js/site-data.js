(function () {
  const url = window.SPENDOG_SUPABASE_URL;
  const key = window.SPENDOG_SUPABASE_KEY;
  const projectGrid = document.getElementById("project-grid");
  const blogGrid = document.getElementById("blog-grid");
  const modal = document.getElementById("article-modal");
  const articleTitle = document.getElementById("article-title");
  const articleDate = document.getElementById("article-date");
  const articleContent = document.getElementById("article-content");

  const configured = url && key &&
    !url.includes("PASTE_YOUR") && !key.includes("PASTE_YOUR") &&
    window.supabase && window.supabase.createClient;

  if (!configured) {
    if (blogGrid) blogGrid.innerHTML = '<div class="empty-content">JOURNAL COMING SOON — CMS CONNECTION NOT CONFIGURED.</div>';
    return; // The original project cards remain visible as a fallback.
  }

  const client = window.supabase.createClient(url, key);

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function formatDate(value) {
    if (!value) return "RECENT ENTRY";
    return new Date(value).toLocaleDateString("en-GB", {
      year: "numeric", month: "short", day: "numeric"
    }).toUpperCase();
  }

  async function loadProjects() {
    if (!projectGrid) return;
    const { data, error } = await client.from("projects")
      .select("id,title,description,category,status,url,visible,created_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load projects:", error.message);
      return; // Keep original cards visible if the database is not ready.
    }

    projectGrid.replaceChildren();
    if (!data || data.length === 0) {
      projectGrid.append(node("div", "empty-content", "NO PUBLIC PROJECTS JUST YET."));
      return;
    }

    const symbols = ["✳", "♫", "⌘", "⌁", "✦", "↗"];
    data.forEach((project, index) => {
      const card = node("article", "project reveal");
      const top = node("div", "project-top");
      top.append(node("span", "", "PROJECT_" + String(index + 1).padStart(3, "0")));
      top.append(node("span", "", (project.category || "INDEPENDENT PROJECT").toUpperCase()));
      const middle = document.createElement("div");
      middle.append(node("div", "project-symbol", symbols[index % symbols.length]));
      middle.append(node("h3", "", project.title));
      middle.append(node("p", "", project.description || ""));
      const foot = node("div", "project-foot");
      foot.append(node("span", "tag", (project.status || "ONGOING").toUpperCase()));
      if (project.url) {
        const link = node("a", "arrow", "↗");
        link.href = project.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", "Open " + project.title);
        foot.append(link);
      } else {
        foot.append(node("span", "arrow", "✳"));
      }
      card.append(top, middle, foot);
      projectGrid.append(card);
      if (window.IntersectionObserver) {
        requestAnimationFrame(() => card.classList.add("visible"));
      } else card.classList.add("visible");
    });
  }

  async function loadPosts() {
    if (!blogGrid) return;
    const { data, error } = await client.from("posts")
      .select("id,title,slug,excerpt,content,published,created_at")
      .eq("published", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load posts:", error.message);
      blogGrid.innerHTML = '<div class="empty-content">JOURNAL TEMPORARILY UNAVAILABLE.</div>';
      return;
    }
    blogGrid.replaceChildren();
    if (!data || data.length === 0) {
      blogGrid.append(node("div", "empty-content", "NO ENTRIES YET. CHECK BACK LATER."));
      return;
    }
    data.forEach(post => {
      const card = node("article", "blog-card reveal");
      const body = document.createElement("div");
      body.append(node("div", "meta", formatDate(post.created_at)));
      body.append(node("h3", "", post.title));
      body.append(node("p", "", post.excerpt || ""));
      const button = node("button", "", "READ ENTRY ↗");
      button.type = "button";
      button.addEventListener("click", () => openPost(post));
      card.append(body, button);
      blogGrid.append(card);
      requestAnimationFrame(() => card.classList.add("visible"));
    });
  }

  function openPost(post) {
    if (!modal) return;
    articleTitle.textContent = post.title || "";
    articleDate.textContent = "JOURNAL / " + formatDate(post.created_at);
    const markdown = window.marked && window.marked.parse
      ? window.marked.parse(post.content || "")
      : "<p>" + (post.content || "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])) + "</p>";
    if (window.DOMPurify) articleContent.innerHTML = window.DOMPurify.sanitize(markdown);
    else articleContent.textContent = post.content || "";
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closePost() {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.getElementById("article-close")?.addEventListener("click", closePost);
  modal?.addEventListener("click", event => { if (event.target === modal) closePost(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closePost(); });

  // Markdown rendering is sanitized before being inserted into the page.
  const markedScript = document.createElement("script");
  markedScript.src = "https://cdn.jsdelivr.net/npm/marked/marked.min.js";
  markedScript.onload = () => { loadPosts(); };
  const purifierScript = document.createElement("script");
  purifierScript.src = "https://cdn.jsdelivr.net/npm/dompurify@3.2.6/dist/purify.min.js";
  document.head.appendChild(purifierScript);
  document.head.appendChild(markedScript);

  loadProjects();
})();
