(function () {
  const url = window.SPENDOG_SUPABASE_URL;
  const key = window.SPENDOG_SUPABASE_KEY;
  const projectGrid = document.getElementById("project-grid");
  const blogGrid = document.getElementById("blog-grid");
  const modal = document.getElementById("article-modal");
  const articleTitle = document.getElementById("article-title");
  const articleDate = document.getElementById("article-date");
  const articleContent = document.getElementById("article-content");

  const configured = url && key && !url.includes("PASTE_YOUR") &&
    !key.includes("PASTE_YOUR") && window.supabase && window.supabase.createClient;

  if (!configured) {
    if (blogGrid) blogGrid.innerHTML = '<div class="empty-content">JOURNAL COMING SOON — CMS CONNECTION NOT CONFIGURED.</div>';
    return;
  }

  const client = window.supabase.createClient(url, key);
  let activeTarget = null;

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

  function validMediaUrl(value) {
    try {
      const parsed = new URL(value, window.location.href);
      return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null;
    } catch (_) { return null; }
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  function markdownHtml(source) {
    const text = source || "";
    if (!window.marked || !window.marked.parse) return "<p>" + escapeHtml(text).replace(/\n/g, "<br>") + "</p>";

    const renderer = new window.marked.Renderer();
    renderer.image = function () {
      const args = Array.from(arguments);
      const token = args[0] && typeof args[0] === "object"
        ? args[0]
        : { href: args[0], title: args[1], text: args[2] };
      const src = validMediaUrl(token.href || token.hrefAndTitle || "");
      if (!src) return "";
      const kind = String(token.text || "").trim().toLowerCase();
      const title = token.title ? ' title="' + escapeHtml(token.title) + '"' : "";
      if (kind === "audio") return '<audio controls preload="metadata" src="' + escapeHtml(src) + '"' + title + '>Your browser does not support audio.</audio>';
      if (kind === "video") return '<video controls preload="metadata" playsinline src="' + escapeHtml(src) + '"' + title + '>Your browser does not support video.</video>';
      return '<img loading="lazy" src="' + escapeHtml(src) + '" alt="' + escapeHtml(token.text || "") + '"' + title + '>';
    };

    const html = window.marked.parse(text, { renderer, breaks: true });
    return window.DOMPurify
      ? window.DOMPurify.sanitize(html, { ADD_TAGS: ["audio", "video"], ADD_ATTR: ["controls", "preload", "playsinline", "src", "title", "loading"] })
      : escapeHtml(text).replace(/\n/g, "<br>");
  }

  function renderMedia(container, description, imageUrl) {
    if (imageUrl && validMediaUrl(imageUrl)) {
      const image = node("img", "project-media-image");
      image.src = validMediaUrl(imageUrl);
      image.alt = "";
      image.loading = "lazy";
      container.append(image);
    }
    const body = node("div", "project-description");
    body.innerHTML = markdownHtml(description || "");
    container.append(body);
  }

  async function loadProjects() {
    if (!projectGrid) return;
    const { data, error } = await client.from("projects")
      .select("id,title,description,category,status,url,image_url,visible,created_at")
      .eq("visible", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Could not load projects:", error.message);
      return;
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
      renderMedia(middle, project.description, project.image_url);
      const foot = node("div", "project-foot");
      foot.append(node("span", "tag", (project.status || "ONGOING").toUpperCase()));
      const view = node("button", "arrow project-open", "VIEW PROJECT ↗");
      view.type = "button";
      view.addEventListener("click", () => openProject(project));
      foot.append(view);
      card.append(top, middle, foot);
      projectGrid.append(card);
      requestAnimationFrame(() => card.classList.add("visible"));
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

  function ensureCommentStyles() {
    if (document.getElementById("guest-comment-styles")) return;
    const style = document.createElement("style");
    style.id = "guest-comment-styles";
    style.textContent = `
      .article-content img,.article-content video,.article-content audio,.project-description img,.project-description video,.project-description audio{display:block;max-width:100%;height:auto;margin:1.5rem 0;border-radius:4px}
      .article-content audio,.project-description audio{width:100%}.project-description{color:var(--muted);font-size:14px;line-height:1.65;overflow-wrap:anywhere}.project-description p{margin:0 0 1em}.project-description img{max-height:360px;object-fit:cover}.project-media-image{display:block;width:100%;max-height:320px;object-fit:cover;margin:14px 0;border:1px solid var(--line)}
      .project-open{background:none;border:0;color:var(--yellow);font:10px var(--mono);cursor:pointer}.comments{border-top:1px solid var(--line);margin-top:42px;padding-top:26px}.comments h3{font-size:24px;margin:0 0 18px}      .comment-list{display:grid;gap:12px;margin:20px 0}.comment{border:1px solid var(--line);padding:14px}.comment strong{font:11px var(--mono);color:var(--yellow)}.comment time{font:10px var(--mono);color:var(--muted);margin-left:10px}.comment p{white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0 0;color:#d6d1c8;line-height:1.6}.comment-form{display:grid;gap:12px}.comment-form label{font:10px var(--mono);color:var(--muted);text-transform:uppercase;letter-spacing:.1em}.comment-form input,.comment-form textarea{display:block;width:100%;margin-top:7px;background:#090909;border:1px solid var(--line);color:var(--white);padding:12px}.comment-form textarea{min-height:110px;resize:vertical}.comment-form button,.comment-reply-button{justify-self:start;background:var(--yellow);border:0;color:#090909;padding:12px 16px;font:10px var(--mono);cursor:pointer}.comment-reply-button{padding:8px 10px;background:transparent;color:var(--yellow);border:1px solid var(--line)}.comment-replies{display:grid;gap:10px;margin:14px 0 0 18px;padding-left:14px;border-left:1px solid var(--yellow)}.comment-admin{border-color:rgba(255,212,59,.75);background:rgba(255,212,59,.07)}.comment-admin strong{color:var(--yellow)}.comment-badge{display:inline-block;margin-left:9px;padding:3px 6px;border:1px solid var(--yellow);color:var(--yellow);font:9px var(--mono);letter-spacing:.08em}.comment-status{font:11px var(--mono);color:var(--muted);min-height:1em}.comment-honeypot{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}@media(max-width:600px){.comment-replies{margin-left:8px;padding-left:9px}}`;
    document.head.append(style);
  }

  function openContent(title, dateLabel, content, targetType, targetId) {
    if (!modal) return;
    ensureCommentStyles();
    activeTarget = { type: targetType, id: targetId };
    articleTitle.textContent = title || "";
    articleDate.textContent = dateLabel;
    articleContent.innerHTML = markdownHtml(content || "");
    renderComments();
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function openPost(post) {
    openContent(post.title, "JOURNAL / " + formatDate(post.created_at), post.content, "post", post.id);
  }

  function openProject(project) {
    openContent(project.title, "PROJECT / " + (project.category || "INDEPENDENT PROJECT").toUpperCase(), project.description, "project", project.id);
    if (project.image_url && validMediaUrl(project.image_url)) {
      const image = node("img", "project-media-image");
      image.src = validMediaUrl(project.image_url);
      image.alt = project.title + " image";
      articleContent.prepend(image);
    }
    if (project.url) {
      const link = node("a", "", "OPEN PROJECT LINK ↗");
      link.href = project.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.cssText = "display:inline-block;margin-top:18px;color:var(--yellow);text-decoration:underline";
      articleContent.append(link);
    }
  }

  async function renderComments(submissionNotice = "") {
    const target = activeTarget;
    if (!target) return;
    let panel = document.getElementById("guest-comments");
    if (!panel) {
      panel = node("section", "comments");
      panel.id = "guest-comments";
      articleContent.parentNode.append(panel);
    }
    panel.replaceChildren();
    panel.append(node("h3", "", "Comments"));
    const list = node("div", "comment-list");
    list.append(node("p", "comment-status", "Loading comments…"));
    panel.append(list);

    const { data, error } = await client.from("comments").select("id,parent_id,name,content,is_admin,created_at")
      .eq("target_type", target.type).eq("target_id", target.id)
      .eq("moderation_status", "approved")
      .order("created_at", { ascending: true }).limit(100);
    if (!panel.isConnected || activeTarget !== target) return;
    list.replaceChildren();
    if (error) {
      list.append(node("p", "comment-status", "Comments are not set up yet. The site owner needs to run the comments SQL setup."));
    } else if (!data || !data.length) {
      list.append(node("p", "comment-status", "No comments yet — be the first."));
    } else {
      const roots = data.filter(comment => !comment.parent_id);
      roots.forEach(comment => {
        const item = renderComment(comment, data.filter(reply => reply.parent_id === comment.id), target);
        list.append(item);
      });
    }

    const form = makeCommentForm(null, target);
    if (submissionNotice) {
      const notice = node("p", "comment-status", submissionNotice);
      notice.setAttribute("role", "status");
      panel.append(notice);
    }
    panel.append(node("p", "comment-status", "Comments may be screened by an AI moderation service before appearing."));
    panel.append(form);
  }

  function makeCommentForm(parentId, target) {
    const form = document.createElement("form");
    form.className = "comment-form";
    const nameLabel = node("label", "", "Add comment as (name)");
    const name = document.createElement("input");
    name.name = "name"; name.maxLength = 60; name.required = true; name.autocomplete = "name";
    name.placeholder = "Your name";
    nameLabel.append(name);
    const messageLabel = node("label", "", parentId ? "Reply" : "Comment");
    const message = document.createElement("textarea");
    message.name = "content"; message.maxLength = 2000; message.required = true;
    message.placeholder = parentId ? "Write a reply…" : "Write a comment…";
    messageLabel.append(message);
    const trapLabel = node("label", "comment-honeypot", "Leave this field empty");
    const trap = document.createElement("input"); trap.name = "website"; trap.tabIndex = -1; trap.autocomplete = "off";
    trapLabel.append(trap);
    const status = node("p", "comment-status", "");
    const submit = node("button", "", parentId ? "POST REPLY ↗" : "POST COMMENT ↗"); submit.type = "submit";
    form.append(nameLabel, messageLabel, trapLabel, submit, status);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (trap.value) return;
      submit.disabled = true;
      status.textContent = "Checking comment…";
      const { data: result, error: moderationError } = await client.functions.invoke("moderate-comment", {
        body: {
        target_type: target.type,
        target_id: target.id,
        parent_id: parentId,
        name: name.value.trim(),
        content: message.value.trim(),
        website: trap.value
        }
      });
      if (moderationError || !result) {
        console.error("Could not moderate comment:", moderationError?.message || "No response");
        status.textContent = "Could not check the comment. Please try again later.";
        submit.disabled = false;
        return;
      }
      form.reset();
      const submissionNotice = result.message || (result.status === "approved"
        ? (parentId ? "Reply posted." : "Comment posted.")
        : result.status === "rejected"
          ? "Your comment did not meet this site's moderation guidelines."
          : "Your comment was sent for admin review.");
      submit.disabled = false;
      await renderComments(submissionNotice);
    });
    return form;
  }

  function renderComment(comment, replies, target) {
    const item = node("article", "comment" + (comment.is_admin ? " comment-admin" : ""));
    const author = node("strong", "", comment.name);
    if (comment.is_admin) author.append(node("span", "comment-badge", "SITE ADMIN"));
    const time = node("time", "", formatDate(comment.created_at));
    item.append(author, time, node("p", "", comment.content));

    const reply = node("button", "comment-reply-button", "REPLY");
    reply.type = "button";
    const replyWrap = document.createElement("div");
    replyWrap.hidden = true;
    reply.addEventListener("click", () => { replyWrap.hidden = !replyWrap.hidden; });
    replyWrap.append(makeCommentForm(comment.id, target));
    item.append(reply, replyWrap);

    if (replies.length) {
      const replyList = node("div", "comment-replies");
      replies.forEach(child => {
        const replyCard = node("article", "comment" + (child.is_admin ? " comment-admin" : ""));
        const replyAuthor = node("strong", "", child.name);
        if (child.is_admin) replyAuthor.append(node("span", "comment-badge", "SITE ADMIN"));
        replyCard.append(replyAuthor, node("time", "", formatDate(child.created_at)), node("p", "", child.content));
        replyList.append(replyCard);
      });
      item.append(replyList);
    }
    return item;
  }

  function closePost() {
    if (!modal) return;
    activeTarget = null;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  document.getElementById("article-close")?.addEventListener("click", closePost);
  modal?.addEventListener("click", event => { if (event.target === modal) closePost(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closePost(); });

  const markedScript = document.createElement("script");
  markedScript.src = "https://cdn.jsdelivr.net/npm/marked/marked.min.js";
  const purifierScript = document.createElement("script");
  purifierScript.src = "https://cdn.jsdelivr.net/npm/dompurify@3.2.6/dist/purify.min.js";
  Promise.all([
    new Promise(resolve => { markedScript.onload = resolve; markedScript.onerror = resolve; document.head.append(markedScript); }),
    new Promise(resolve => { purifierScript.onload = resolve; purifierScript.onerror = resolve; document.head.append(purifierScript); })
  ]).then(() => { loadProjects(); loadPosts(); });
})();
