(() => {
  "use strict";
  const configReady = () => window.supabase?.createClient && window.SPENDOG_SUPABASE_URL && window.SPENDOG_SUPABASE_KEY;
  const style = document.createElement("style");
  style.textContent = `
    #tamsen-comments{position:relative;z-index:1;margin:55px 0 10px;padding-top:36px;border-top:1px solid var(--line);font-family:var(--sans)}
    #tamsen-comments h2{font:clamp(34px,6vw,54px)/1 var(--serif);color:var(--ink);margin:0 0 10px}
    #tamsen-comments .tc-intro,#tamsen-comments .tc-muted{color:var(--muted);font-size:13px;line-height:1.6}
    #tamsen-comments form{display:grid;gap:12px;margin:20px 0}
    #tamsen-comments label{display:grid;gap:7px;color:var(--muted);font:10px var(--mono);letter-spacing:.12em;text-transform:uppercase}
    #tamsen-comments input,#tamsen-comments textarea{width:100%;padding:12px;background:#171516;color:var(--ink);border:1px solid var(--line);font:14px var(--sans)}
    #tamsen-comments textarea{min-height:90px;resize:vertical}
    #tamsen-comments button{width:max-content;padding:10px 14px;border:1px solid #c06a76;background:transparent;color:#e4a0a7;font:10px var(--mono);text-transform:uppercase;cursor:pointer}
    #tamsen-comments button:hover{background:#b34b5b;color:#fff}
    #tamsen-comments button:disabled{opacity:.55;cursor:wait}
    #tamsen-comments .tc-list{display:grid;gap:14px;margin-top:24px}
    #tamsen-comments .tc-comment{border:1px solid var(--line);background:#211d1e;padding:16px}
    #tamsen-comments .tc-replies{display:grid;gap:10px;margin:14px 0 0 18px;padding-left:14px;border-left:1px solid #b34b5b80}
    #tamsen-comments .tc-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px}
    #tamsen-comments .tc-meta strong{color:#e4a0a7;font:12px var(--mono)}
    #tamsen-comments time{color:var(--muted);font:10px var(--mono)}
    #tamsen-comments .tc-message{margin:10px 0 12px;color:#d0c3bb;font:16px/1.65 var(--serif);white-space:pre-wrap;overflow-wrap:anywhere}
    #tamsen-comments .tc-status{min-height:1.2em;color:var(--muted);font:11px var(--mono)}
    #tamsen-comments .tc-trap{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;overflow:hidden!important}
    @media(max-width:650px){#tamsen-comments .tc-replies{margin-left:8px;padding-left:9px}}
  `;
  document.head.append(style);

  function buildUI() {
    const paper = document.querySelector("#letter .letter-paper");
    if (!paper || document.getElementById("tamsen-comments")) return !!paper;
    const section = document.createElement("section");
    section.id = "tamsen-comments";
    section.setAttribute("aria-labelledby", "tamsen-comments-title");
    const heading = document.createElement("h2");
    heading.id = "tamsen-comments-title";
    heading.textContent = "Leave a note.";
    const intro = document.createElement("p");
    intro.className = "tc-intro";
    intro.textContent = "Anyone can leave a comment or reply. No account needed.";
    const status = document.createElement("p");
    status.className = "tc-status";
    status.id = "tc-status";
    status.setAttribute("role", "status");
    const form = makeForm(null);
    const list = document.createElement("div");
    list.className = "tc-list";
    list.id = "tc-list";
    section.append(heading, intro, form, status, list);
    paper.append(section);
    return true;
  }

  function makeForm(parentId) {
    const form = document.createElement("form");
    const nameLabel = document.createElement("label");
    nameLabel.textContent = "Your name";
    const name = document.createElement("input");
    name.name = "name"; name.maxLength = 60; name.required = true; name.autocomplete = "name"; name.placeholder = "Name";
    nameLabel.append(name);
    const messageLabel = document.createElement("label");
    messageLabel.textContent = parentId ? "Your reply" : "Your comment";
    const message = document.createElement("textarea");
    message.name = "message"; message.maxLength = 2000; message.required = true; message.placeholder = parentId ? "Write a reply…" : "Write a comment…";
    messageLabel.append(message);
    const trapLabel = document.createElement("label");
    trapLabel.className = "tc-trap"; trapLabel.textContent = "Leave this empty";
    const trap = document.createElement("input"); trap.name = "website"; trap.tabIndex = -1; trap.autocomplete = "off";
    trapLabel.append(trap);
    const submit = document.createElement("button"); submit.type = "submit"; submit.textContent = parentId ? "POST REPLY ↗" : "POST COMMENT ↗";
    const status = document.createElement("span"); status.className = "tc-status";
    form.append(nameLabel, messageLabel, trapLabel, submit, status);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (trap.value) return;
      if (!configReady()) { status.textContent = "Comments connection is unavailable."; return; }
      submit.disabled = true; status.textContent = "Sending…";
      const client = window.supabase.createClient(window.SPENDOG_SUPABASE_URL, window.SPENDOG_SUPABASE_KEY);
      const { error } = await client.from("tamsen_comments").insert({
        parent_id: parentId,
        name: name.value.trim(),
        message: message.value.trim()
      });
      submit.disabled = false;
      if (error) { status.textContent = "Could not post. The site owner may need to run the comments setup SQL."; return; }
      form.reset(); status.textContent = "Posted.";
      await loadComments();
    });
    return form;
  }

  function makeComment(comment, children) {
    const card = document.createElement("article"); card.className = "tc-comment";
    const meta = document.createElement("div"); meta.className = "tc-meta";
    const name = document.createElement("strong"); name.textContent = comment.name;
    const date = document.createElement("time");
    date.dateTime = comment.created_at;
    date.textContent = new Date(comment.created_at).toLocaleDateString(undefined, { year:"numeric", month:"short", day:"numeric" });
    const body = document.createElement("p"); body.className = "tc-message"; body.textContent = comment.message;
    const reply = document.createElement("button"); reply.type = "button"; reply.textContent = "REPLY";
    const replyWrap = document.createElement("div"); replyWrap.hidden = true;
    reply.addEventListener("click", () => { replyWrap.hidden = !replyWrap.hidden; });
    replyWrap.append(makeForm(comment.id));
    meta.append(name, date);
    card.append(meta, body, reply, replyWrap);
    if (children.length) {
      const replies = document.createElement("div"); replies.className = "tc-replies";
      children.forEach(child => replies.append(makeComment(child, [])));
      card.append(replies);
    }
    return card;
  }

  async function loadComments() {
    const list = document.getElementById("tc-list");
    const status = document.getElementById("tc-status");
    if (!list || !configReady()) return;
    const client = window.supabase.createClient(window.SPENDOG_SUPABASE_URL, window.SPENDOG_SUPABASE_KEY);
    const { data, error } = await client.from("tamsen_comments").select("id,parent_id,name,message,created_at").order("created_at", { ascending: true }).limit(500);
    list.replaceChildren();
    if (error) { status.textContent = "Comments are not set up yet. Please check back soon."; return; }
    const comments = data || [];
    const roots = comments.filter(c => !c.parent_id);
    if (!roots.length) { const empty = document.createElement("p"); empty.className = "tc-muted"; empty.textContent = "No comments yet. Leave the first note."; list.append(empty); }
    roots.forEach(root => list.append(makeComment(root, comments.filter(c => c.parent_id === root.id))));
    status.textContent = comments.length + (comments.length === 1 ? " note" : " notes");
  }

  const observer = new MutationObserver(() => {
    if (buildUI()) { observer.disconnect(); loadComments(); }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  buildUI();
  if (document.getElementById("tamsen-comments")) loadComments();
})();
