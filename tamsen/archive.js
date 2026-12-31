(() => {
  "use strict";

  const STORAGE_KEY = "tamsen-incomplete-history-v1";
  const TABLE_NAME = "tamsen_archive_content";
  const $ = (selector, root = document) => root.querySelector(selector);
  const experience = $("#experience");
  const chapters = [
    { id: "introduction", title: "The Introduction", period: "OCTOBER 2025", theme: "terminal", description: "We first met in October 2025.", musicTitle: "", musicUrl: "" },
    { id: "familiar-faces", title: "Familiar Faces", period: "NOVEMBER — DECEMBER 2025", theme: "windows", description: "We gradually became acquainted.", musicTitle: "", musicUrl: "" },
    { id: "becoming-friends", title: "Becoming Friends", period: "JANUARY — FEBRUARY 2026", theme: "warm-desktop", description: "Tamsen spontaneously messaged Spencer one day, and our friendship developed from there.", musicTitle: "", musicUrl: "" },
    { id: "intermission", title: "The Intermission", period: "MARCH — APRIL 2026", theme: "win31", description: "We fell out for a couple of weeks. Eventually, we both apologised extensively and reconciled.", musicTitle: "", musicUrl: "" },
    { id: "finding-our-way-back", title: "Finding Our Way Back", period: "APRIL — JUNE 2026", theme: "journal", description: "We grew considerably closer. Spencer had been romantically interested in Tamsen since he first knew her.", musicTitle: "", musicUrl: "" },
    { id: "golden-hour", title: "The Golden Hour", period: "12 JUNE 2026", theme: "golden", description: "Our first kiss.", musicTitle: "", musicUrl: "" },
    { id: "something-more", title: "Something More", period: "JULY — DECEMBER 2026", theme: "modern", description: "Our romantic relationship, memories, experiences and growing affection.", musicTitle: "", musicUrl: "" },
    { id: "incomplete-history", title: "An Incomplete History", period: "31 DECEMBER 2026", theme: "finale", description: "A present-day reflection and declaration of love.", musicTitle: "", musicUrl: "" }
  ];

  const initialData = {
    introduction: "[PLACEHOLDER: Write your introduction here.]",
    chapters,
    entries: [
      { id: "first-meeting", chapterId: "introduction", title: "The first meeting", date: "October 2025", content: "<p>[PLACEHOLDER: Write about how we first met.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "familiar-faces", chapterId: "familiar-faces", title: "Familiar faces", date: "November–December 2025", content: "<p>[PLACEHOLDER: Write about how we gradually became acquainted.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "first-message", chapterId: "becoming-friends", title: "The message", date: "January–February 2026", content: "<p>[PLACEHOLDER: Write about Tamsen spontaneously messaging Spencer and how the friendship developed.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "the-intermission", chapterId: "intermission", title: "The intermission", date: "March–April 2026", content: "<p>[PLACEHOLDER: Write about the couple of weeks apart, the apologies and reconciling.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "finding-our-way-back", chapterId: "finding-our-way-back", title: "Finding our way back", date: "April–June 2026", content: "<p>[PLACEHOLDER: Write about growing closer again.]</p><p>[PLACEHOLDER: Write about Spencer's romantic interest in Tamsen.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "first-kiss", chapterId: "golden-hour", title: "The Golden Hour", date: "12 June 2026", content: "<p>[PLACEHOLDER: Write about our first kiss.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "something-more", chapterId: "something-more", title: "Something more", date: "July–December 2026", content: "<p>[PLACEHOLDER: Write about our relationship, memories, experiences and growing affection.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true },
      { id: "final-letter", chapterId: "incomplete-history", title: "An Incomplete History", date: "31 December 2026", content: "<p>[PLACEHOLDER: Write your final reflection and declaration of love.]</p>", annotation: "", annotationEnabled: false, musicUrl: "", musicTitle: "", musicEnabled: true }
    ]
  };

  let data = clone(initialData);
  let db = null;
  let activeWindow = null;
  let player = null;
  let musicPlaying = false;
  let volume = 0.22;
  let activeTrack = "";

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function supabaseClient() {
    if (!window.supabase?.createClient || !window.SPENDOG_SUPABASE_URL || !window.SPENDOG_SUPABASE_KEY) return null;
    return window.supabase.createClient(window.SPENDOG_SUPABASE_URL, window.SPENDOG_SUPABASE_KEY);
  }

  function normalizeContent(value) {
    if (!value || !Array.isArray(value.chapters) || !Array.isArray(value.entries)) return null;
    const normalized = {
      ...clone(initialData),
      ...value,
      chapters: value.chapters.filter(chapter => chapter && typeof chapter.id === "string"),
      entries: value.entries.filter(entry => entry && typeof entry.id === "string" && typeof entry.chapterId === "string")
    };
    normalized.entries = normalized.entries.map(entry => ({
      annotation: "",
      annotationEnabled: false,
      musicUrl: "",
      musicTitle: "",
      musicEnabled: true,
      ...entry,
      content: typeof entry.content === "string" ? entry.content : ""
    }));
    return normalized;
  }

  function localContent() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? normalizeContent(JSON.parse(saved)) : null;
    } catch (error) {
      console.warn("Could not read the local archive copy.", error);
      return null;
    }
  }

  async function loadContent() {
    const local = localContent();
    db = supabaseClient();
    if (db) {
      try {
        const { data: row, error } = await db.from(TABLE_NAME).select("content").eq("id", 1).maybeSingle();
        if (error) throw error;
        const remote = normalizeContent(row?.content);
        if (remote) {
          data = remote;
          return;
        }
      } catch (error) {
        console.warn("Cloud archive is unavailable; using the browser's saved copy.", error);
      }
    }
    if (local) data = local;
  }

  function announce(message) {
    $("#live-status").textContent = message;
  }

  function currentRoute() {
    const raw = location.hash.replace(/^#\/?/, "");
    if (!raw || raw === "home") return { name: "home" };
    const [kind, ...idParts] = raw.split("/");
    let id = idParts.join("/");
    try { id = decodeURIComponent(id); } catch (_) { /* Keep malformed fragments inert. */ }
    if (kind === "entry") return { name: "entry", id };
    if (kind === "chapter") return { name: "chapter", id };
    if (kind === "archive") return { name: "archive" };
    return { name: "home" };
  }

  function navigate(route, id) {
    const hash = route === "home" ? "#home" : route === "archive" ? "#archive" : `#${route}/${encodeURIComponent(id)}`;
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function safeContent(source) {
    const parsed = new DOMParser().parseFromString(`<body>${source || ""}</body>`, "text/html");
    const allowed = new Set(["P", "BR", "H2", "H3", "STRONG", "B", "EM", "I", "U", "BLOCKQUOTE", "UL", "OL", "LI", "A", "IMG", "HR"]);
    const blocked = new Set(["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED", "SVG", "MATH", "FORM", "INPUT", "VIDEO", "AUDIO"]);

    function clean(sourceNode) {
      if (sourceNode.nodeType === Node.TEXT_NODE) return document.createTextNode(sourceNode.nodeValue || "");
      if (sourceNode.nodeType !== Node.ELEMENT_NODE || blocked.has(sourceNode.tagName)) return document.createDocumentFragment();
      if (!allowed.has(sourceNode.tagName)) {
        const fragment = document.createDocumentFragment();
        sourceNode.childNodes.forEach(child => fragment.append(clean(child)));
        return fragment;
      }
      const target = document.createElement(sourceNode.tagName.toLowerCase());
      if (sourceNode.tagName === "A") {
        const href = safeUrl(sourceNode.getAttribute("href"), false);
        if (href) {
          target.href = href;
          target.rel = "noopener noreferrer";
          if (/^https?:/i.test(href)) target.target = "_blank";
        }
      }
      if (sourceNode.tagName === "IMG") {
        const src = safeUrl(sourceNode.getAttribute("src"), true);
        if (!src) return document.createDocumentFragment();
        target.src = src;
        target.alt = sourceNode.getAttribute("alt") || "";
        target.loading = "lazy";
        const title = sourceNode.getAttribute("title");
        if (title) target.title = title;
      }
      if (!["IMG", "BR", "HR"].includes(sourceNode.tagName)) {
        sourceNode.childNodes.forEach(child => target.append(clean(child)));
      }
      return target;
    }

    const fragment = document.createDocumentFragment();
    parsed.body.childNodes.forEach(child => fragment.append(clean(child)));
    const wrapper = document.createElement("div");
    wrapper.append(fragment);
    return wrapper.innerHTML;
  }

  function safeUrl(value, image) {
    if (!value) return "";
    const trimmed = value.trim();
    if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(trimmed)) return trimmed;
    try {
      const url = new URL(trimmed, location.href);
      if (["http:", "https:"].includes(url.protocol)) return url.href;
    } catch (_) { return ""; }
    return "";
  }

  function getChapter(id) {
    return data.chapters.find(chapter => chapter.id === id);
  }

  function entriesFor(chapterId) {
    return data.entries.filter(entry => entry.chapterId === chapterId);
  }

  function orderedEntries() {
    return data.chapters.flatMap(chapter => entriesFor(chapter.id));
  }

  function applyTheme(chapter) {
    const className = chapter ? `era-${chapter.theme || "journal"}` : "era-terminal";
    document.body.className = className;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.content = getComputedStyle(document.body).getPropertyValue("--bg").trim() || "#090d0b";
  }

  function updateHeader(chapter, index = -1) {
    const number = chapter ? String(data.chapters.indexOf(chapter) + 1).padStart(2, "0") : "00";
    $("#context-era").textContent = chapter ? `${chapter.title} / ${chapter.period}` : "ARCHIVE / OCT 2025";
    $("#context-progress").textContent = `${number} / ${String(data.chapters.length).padStart(2, "0")}`;
    document.title = chapter ? `${chapter.title} — An Incomplete History` : "An Incomplete History — Spencer & Tamsen";
    if (index >= 0) {
      const progress = Math.round(((index + 1) / Math.max(orderedEntries().length, 1)) * 100);
      $("#live-status").dataset.progress = String(progress);
    }
  }

  function sectionHeader(chapter, eyebrow = "CHAPTER") {
    const header = node("div", "archive-heading entering");
    header.append(node("div", "eyebrow", `${eyebrow} / ${chapter.period}`));
    header.append(node("h1", "", chapter.title));
    header.append(node("p", "", chapter.description));
    return header;
  }

  function createEntryContent(entry, className = "entry-content") {
    const content = node("div", className);
    content.innerHTML = safeContent(entry.content);
    return content;
  }

  function makeAnnotation(entry) {
    if (!entry.annotationEnabled) return null;
    const wrapper = node("section", "annotation");
    const toggle = node("button", "hindsight-toggle", "VIEW WITH HINDSIGHT");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false");
    const content = node("div", "annotation-content");
    content.id = `hindsight-${entry.id}`;
    content.innerHTML = safeContent(entry.annotation);
    toggle.setAttribute("aria-controls", content.id);
    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      content.classList.toggle("is-open", open);
      toggle.lastChild.textContent = open ? "HIDE HINDSIGHT" : "VIEW WITH HINDSIGHT";
    });
    wrapper.append(toggle, content);
    return wrapper;
  }

  function previousNext(entry) {
    const ordered = orderedEntries();
    const index = ordered.findIndex(item => item.id === entry.id);
    const nav = node("nav", "entry-nav");
    nav.setAttribute("aria-label", "Entry navigation");
    const previous = node("button", "", index > 0 ? `← PREVIOUS / ${ordered[index - 1].title}` : "← PREVIOUS");
    previous.type = "button";
    previous.disabled = index <= 0;
    previous.addEventListener("click", () => navigate("entry", ordered[index - 1].id));
    const next = node("button", "", index < ordered.length - 1 ? `NEXT / ${ordered[index + 1].title} →` : "NEXT →");
    next.type = "button";
    next.disabled = index >= ordered.length - 1;
    next.addEventListener("click", () => navigate("entry", ordered[index + 1].id));
    nav.append(previous, next);
    const progress = node("div", "entry-progress");
    progress.setAttribute("role", "progressbar");
    progress.setAttribute("aria-label", "Archive progress");
    progress.setAttribute("aria-valuemin", "0");
    progress.setAttribute("aria-valuemax", String(ordered.length));
    progress.setAttribute("aria-valuenow", String(index + 1));
    const fill = node("span");
    fill.style.width = `${Math.round(((index + 1) / Math.max(ordered.length, 1)) * 100)}%`;
    progress.append(fill);
    nav.append(progress);
    return nav;
  }

  function entryPaper(entry, chapter, compact = false) {
    const paper = node("article", "entry-paper");
    paper.append(node("div", "entry-topline", `${chapter.period} · ${entry.date}`));
    paper.append(node("div", "eyebrow", chapter.title.toUpperCase()));
    paper.append(node("h1", "", entry.title));
    paper.append(node("div", "entry-date", entry.date));
    paper.append(createEntryContent(entry));
    const annotation = makeAnnotation(entry);
    if (annotation) paper.append(annotation);
    if (!compact) paper.append(previousNext(entry));
    return paper;
  }

  function windowControls() {
    const controls = node("div", "window-controls");
    [["—", "Minimize entry window"], ["□", "Maximize entry window"], ["×", "Close entry window"]].forEach(([label, aria]) => {
      const button = node("button", "window-control", label);
      button.type = "button";
      button.setAttribute("aria-label", aria);
      controls.append(button);
    });
    return controls;
  }

  function makeDesktopWindow(entry, chapter) {
    const windowEl = node("article", "desktop-window");
    windowEl.setAttribute("aria-label", entry.title);
    const titlebar = node("div", "window-titlebar");
    titlebar.append(node("span", "", entry.title), windowControls());
    windowEl.append(titlebar, entryPaper(entry, chapter, true));
    const [minimize, maximize, close] = $$("button", titlebar);
    minimize.addEventListener("click", () => {
      windowEl.classList.add("is-minimized");
      $("#desktop-restore")?.focus();
    });
    maximize.addEventListener("click", () => windowEl.classList.toggle("is-maximized"));
    close.addEventListener("click", () => navigate("chapter", chapter.id));
    addWindowDragging(windowEl, titlebar);
    const nav = previousNext(entry);
    windowEl.querySelector(".entry-paper").append(nav);
    return windowEl;
  }

  function $$(selector, root = document) {
    return Array.from(root.querySelectorAll(selector));
  }

  function addWindowDragging(windowEl, titlebar) {
    let startX = 0, startY = 0, left = 0, top = 0, dragging = false;
    titlebar.addEventListener("pointerdown", event => {
      if (event.target.closest("button") || windowEl.classList.contains("is-maximized")) return;
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      const rect = windowEl.getBoundingClientRect();
      const parentRect = windowEl.parentElement.getBoundingClientRect();
      left = rect.left - parentRect.left;
      top = rect.top - parentRect.top;
      windowEl.style.left = `${left}px`;
      windowEl.style.top = `${top}px`;
      windowEl.style.transform = "none";
      titlebar.setPointerCapture(event.pointerId);
      windowEl.classList.add("is-dragging");
    });
    titlebar.addEventListener("pointermove", event => {
      if (!dragging) return;
      windowEl.style.left = `${Math.max(0, left + event.clientX - startX)}px`;
      windowEl.style.top = `${Math.max(0, top + event.clientY - startY)}px`;
    });
    const endDrag = () => { dragging = false; windowEl.classList.remove("is-dragging"); };
    titlebar.addEventListener("pointerup", endDrag);
    titlebar.addEventListener("pointercancel", endDrag);
  }

  function makeDesktopWorld(chapter, entry) {
    const world = node("section", "desktop-world");
    world.setAttribute("aria-label", `${chapter.title} desktop`);
    const icons = node("div", "desktop-icons");
    entriesFor(chapter.id).forEach((item, index) => {
      const icon = node("button", "desktop-icon");
      icon.type = "button";
      icon.append(node("span", "pixel-icon", ["▤", "▧", "✉", "▥"][index % 4]), node("span", "", item.title));
      icon.addEventListener("click", () => navigate("entry", item.id));
      icons.append(icon);
    });
    world.append(icons);
    if (chapter.theme === "warm-desktop") {
      world.append(node("aside", "sticky-note", "[A NOTE TO SELF: Add a small detail here.]"));
    }
    if (entry) {
      activeWindow = makeDesktopWindow(entry, chapter);
      world.append(activeWindow);
    }
    const taskbar = node("div", "taskbar");
    const start = node("button", "", "▦ START");
    start.type = "button";
    start.addEventListener("click", () => navigate("archive"));
    taskbar.append(start);
    if (entry) {
      const restore = node("button", "", `▤ ${entry.title}`);
      restore.id = "desktop-restore";
      restore.type = "button";
      restore.addEventListener("click", () => activeWindow?.classList.remove("is-minimized"));
      taskbar.append(restore);
    }
    taskbar.append(node("span", "", "ARCHIVE"));
    world.append(taskbar);
    return world;
  }

  function makeWin31Window(chapter, entry = null) {
    const frame = node("section", "era-window entering");
    const titlebar = node("div", "window-titlebar");
    titlebar.append(node("span", "", entry ? `${entry.title} — NOTEPAD` : `${chapter.title} — PROGRAM MANAGER`));
    if (entry) titlebar.append(windowControls());
    frame.append(titlebar, node("div", "win-menu-row", "File     Edit     Search     Help"));
    if (entry) {
      frame.append(entryPaper(entry, chapter));
    } else {
      const list = node("div", "entry-paper");
      list.append(node("div", "entry-content", chapter.description));
      entriesFor(chapter.id).forEach(item => {
        const button = node("button", "index-row");
        button.type = "button";
        button.append(node("time", "", item.date), node("strong", "", item.title), node("span", "", "↗"));
        button.addEventListener("click", () => navigate("entry", item.id));
        list.append(button);
      });
      frame.append(list);
    }
    if (entry) {
      const [minimize, maximize, close] = $$("button", titlebar);
      minimize.addEventListener("click", () => frame.classList.toggle("is-minimized"));
      maximize.addEventListener("click", () => frame.classList.toggle("is-maximized"));
      close.addEventListener("click", () => navigate("chapter", chapter.id));
    }
    return frame;
  }

  function renderHome() {
    const section = node("section", "archive-heading entering");
    section.append(node("div", "eyebrow", "A DIGITAL ARCHIVE / 2025 — 2026"));
    section.append(node("h1", "", "An Incomplete History"));
    const intro = node("div", "terminal-copy");
    intro.innerHTML = safeContent(data.introduction);
    section.append(intro);
    const boot = node("div", "terminal-boot");
    ["INITIALISING ARCHIVE...", "LOADING OCTOBER 2025...", "ENTRY FOUND."].forEach(line => boot.append(node("span", "", line)));
    section.append(boot);
    const prompt = node("div", "prompt-line");
    const start = node("button", "start-button type-cursor", "OPEN ARCHIVE");
    start.type = "button";
    start.addEventListener("click", () => navigate("archive"));
    prompt.append(start);
    section.append(prompt);
    const recent = node("button", "archive-item");
    recent.type = "button";
    recent.append(node("div", "archive-item-top", "C:\\US\\HISTORY\\README.TXT"), node("h2", "", "A story told by its interfaces"), node("p", "", "Eight chapters. Eight different worlds. The writing is yours."));
    recent.addEventListener("click", () => navigate("archive"));
    experience.replaceChildren(section, recent);
    applyTheme(null);
    updateHeader(null);
    setMusic(null, null);
  }

  function renderArchive() {
    const heading = node("section", "archive-heading entering");
    heading.append(node("div", "eyebrow", "ARCHIVE INDEX / 08 CHAPTERS"));
    heading.append(node("h1", "", "The chronology."));
    const sub = node("p", "", "Choose a chapter to enter its world, or open any entry directly.");
    heading.append(sub);
    const grid = node("section", "archive-grid");
    grid.setAttribute("aria-label", "Chronological chapters");
    data.chapters.forEach((chapter, i) => {
      const card = node("article", "archive-item");
      card.append(node("div", "archive-item-top", `${String(i + 1).padStart(2, "0")} / ${chapter.period}`));
      card.append(node("h2", "", chapter.title));
      card.append(node("p", "", chapter.description));
      const entryList = node("div", "archive-entry-list");
      entriesFor(chapter.id).forEach(entry => {
        const openEntry = node("button", "archive-entry-link", `${entry.date} — ${entry.title} ↗`);
        openEntry.type = "button";
        openEntry.addEventListener("click", () => navigate("entry", entry.id));
        entryList.append(openEntry);
      });
      card.append(entryList);
      const openChapter = node("button", "archive-open", `ENTER CHAPTER ${String(i + 1).padStart(2, "0")} ↗`);
      openChapter.type = "button";
      openChapter.addEventListener("click", () => navigate("chapter", chapter.id));
      card.append(openChapter);
      grid.append(card);
    });
    experience.replaceChildren(heading, grid);
    applyTheme(null);
    updateHeader(null);
    setMusic(null, null);
  }

  function renderChapter(chapter) {
    const heading = sectionHeader(chapter);
    const theme = chapter.theme;
    let body;
    if (theme === "windows" || theme === "warm-desktop") {
      body = makeDesktopWorld(chapter);
    } else if (theme === "terminal") {
      body = renderTerminalChapter(chapter);
    } else if (theme === "win31") {
      body = makeWin31Window(chapter);
    } else if (theme === "journal") {
      body = renderJournal(chapter);
    } else if (theme === "golden") {
      const entry = entriesFor(chapter.id)[0];
      body = renderGolden(chapter, entry);
    } else if (theme === "modern") {
      body = renderModern(chapter);
    } else {
      const entry = entriesFor(chapter.id)[0];
      body = renderFinale(chapter, entry);
    }
    experience.replaceChildren(heading, body);
    applyTheme(chapter);
    updateHeader(chapter);
    setMusic(chapter);
  }

  function renderTerminalChapter(chapter) {
    const directory = node("section", "terminal-directory entering");
    directory.append(node("div", "terminal-command", `C:\\US\\HISTORY\\${chapter.id.toUpperCase()}> DIR`));
    const list = node("div", "terminal-file-list");
    entriesFor(chapter.id).forEach(entry => {
      const open = node("button", "terminal-file");
      open.type = "button";
      open.append(node("span", "", `${entry.id.toUpperCase()}.TXT`), node("span", "", entry.date), node("span", "", "OPEN ↵"));
      open.addEventListener("click", () => navigate("entry", entry.id));
      list.append(open);
    });
    directory.append(list);
    return directory;
  }

  function renderJournal(chapter) {
    const layout = node("section", "journal-layout");
    const aside = node("aside", "journal-aside");
    aside.append(node("div", "eyebrow", "RECONNECTION / APRIL — JUNE 2026"));
    aside.append(node("h1", "", chapter.title));
    aside.append(node("p", "", chapter.description));
    aside.append(node("button", "footer-index", "← ARCHIVE INDEX"));
    $("button", aside).addEventListener("click", () => navigate("archive"));
    const main = node("div");
    entriesFor(chapter.id).forEach(entry => {
      const article = node("article", "journal-entry");
      const paper = entryPaper(entry, chapter);
      paper.removeChild($(".entry-nav", paper));
      const open = node("button", "footer-index", "OPEN AS A SEPARATE ENTRY ↗");
      open.addEventListener("click", () => navigate("entry", entry.id));
      paper.append(open);
      article.append(paper);
      main.append(article);
    });
    layout.append(aside, main);
    return layout;
  }

  function renderGolden(chapter, entry) {
    const stage = node("section", "golden-stage entering");
    stage.append(node("div", "golden-kicker", "12 JUNE 2026 / THE GOLDEN HOUR"));
    stage.append(node("h1", "", entry?.title || chapter.title));
    stage.append(node("div", "entry-date", entry?.date || chapter.period));
    const content = node("div", "golden-copy");
    if (entry) content.append(createEntryContent(entry, ""));
    const annotation = entry && makeAnnotation(entry);
    if (annotation) content.append(annotation);
    stage.append(content);
    if (entry) stage.append(previousNext(entry));
    return stage;
  }

  function renderModern(chapter) {
    const layout = node("section", "modern-layout entering");
    const bar = node("div", "modern-index");
    bar.append(node("span", "", "07 / 08   —   RELATIONSHIP ARCHIVE"));
    bar.append(node("span", "", chapter.period));
    layout.append(bar);
    entriesFor(chapter.id).forEach(entry => {
      const paper = entryPaper(entry, chapter);
      layout.append(paper);
    });
    return layout;
  }

  function renderFinale(chapter, entry) {
    const layout = node("section", "finale-layout entering");
    layout.append(node("div", "finale-kicker", "A LETTER / 31 DECEMBER 2026"));
    layout.append(node("h1", "", entry?.title || chapter.title));
    layout.append(node("div", "finale-date", entry?.date || chapter.period));
    const content = node("div", "finale-content");
    if (entry) content.append(createEntryContent(entry, "entry-content"));
    const annotation = entry && makeAnnotation(entry);
    if (annotation) content.append(annotation);
    layout.append(content);
    if (entry) layout.append(previousNext(entry));
    return layout;
  }

  function renderEntry(entry) {
    const chapter = getChapter(entry.chapterId);
    if (!chapter) {
      navigate("archive");
      return;
    }
    applyTheme(chapter);
    updateHeader(chapter, orderedEntries().findIndex(item => item.id === entry.id));
    if (chapter.theme === "windows" || chapter.theme === "warm-desktop") {
      experience.replaceChildren(sectionHeader(chapter, "DESKTOP / OPEN DOCUMENT"), makeDesktopWorld(chapter, entry));
    } else if (chapter.theme === "win31") {
      experience.replaceChildren(makeWin31Window(chapter, entry));
    } else if (chapter.theme === "golden") {
      experience.replaceChildren(renderGolden(chapter, entry));
    } else if (chapter.theme === "modern") {
      const layout = node("section", "modern-layout entering");
      const bar = node("div", "modern-index");
      bar.append(node("span", "", "07 / 08   —   RELATIONSHIP ARCHIVE"), node("span", "", chapter.period));
      layout.append(bar, entryPaper(entry, chapter));
      experience.replaceChildren(layout);
    } else if (chapter.theme === "finale") {
      experience.replaceChildren(renderFinale(chapter, entry));
    } else {
      const frame = node("section", "era-window entering");
      const titlebar = node("div", "window-titlebar");
      titlebar.append(node("span", "", "C:\\US\\HISTORY\\" + entry.id.toUpperCase() + ".TXT"), windowControls());
      frame.append(titlebar, entryPaper(entry, chapter));
      const [minimize, maximize, close] = $$("button", titlebar);
      minimize.addEventListener("click", () => frame.classList.toggle("is-minimized"));
      maximize.addEventListener("click", () => frame.classList.toggle("is-maximized"));
      close.addEventListener("click", () => navigate("chapter", chapter.id));
      experience.replaceChildren(frame);
    }
    setMusic(chapter, entry);
  }

  function setMusic(chapter, entry) {
    const chosen = entry?.musicEnabled === false
      ? null
      : entry?.musicUrl
        ? { url: entry.musicUrl, title: entry.musicTitle || entry.title, period: entry.date }
        : chapter?.musicUrl
          ? { url: chapter.musicUrl, title: chapter.musicTitle || chapter.title, period: chapter.period }
          : null;
    const dock = $("#music-dock");
    if (!chosen?.url || !safeTrackUrl(chosen.url)) {
      dock.hidden = true;
      activeTrack = "";
      if (player && musicPlaying) fadeOut(player);
      return;
    }
    dock.hidden = false;
    $("#music-name").textContent = chosen.title || "UNTITLED TRACK";
    $("#music-era").textContent = `SOUNDTRACK / ${chosen.period || "ARCHIVE"}`;
    if (activeTrack && activeTrack !== chosen.url && musicPlaying) startTrack(chosen.url);
    activeTrack = chosen.url;
  }

  function safeTrackUrl(value) {
    if (/^data:audio\/[a-z0-9.+-]+;base64,/i.test(value || "")) return value;
    return safeUrl(value, false);
  }

  function fadeOut(audio) {
    const initial = audio.volume;
    const start = performance.now();
    const tick = () => {
      const progress = Math.min(1, (performance.now() - start) / 450);
      audio.volume = initial * (1 - progress);
      if (progress < 1) requestAnimationFrame(tick);
      else { audio.pause(); audio.removeAttribute("src"); }
    };
    requestAnimationFrame(tick);
  }

  function startTrack(url) {
    const next = new Audio(url);
    next.loop = true;
    next.volume = 0;
    next.addEventListener("error", () => {
      if (player === next) {
        musicPlaying = false;
        $("#music-toggle").textContent = "▶";
        $("#music-toggle").setAttribute("aria-label", "Play music");
        announce("This soundtrack could not be loaded. The archive is still available.");
      }
    }, { once: true });
    const old = player;
    player = next;
    next.play().then(() => {
      if (old) fadeOut(old);
      const start = performance.now();
      const from = old ? 0 : volume;
      const to = volume;
      const tick = () => {
        if (player !== next || next.paused) return;
        const progress = Math.min(1, (performance.now() - start) / 550);
        next.volume = from + (to - from) * progress;
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      musicPlaying = true;
      $("#music-toggle").textContent = "Ⅱ";
      $("#music-toggle").setAttribute("aria-label", "Pause music");
    }).catch(() => {
      musicPlaying = false;
      $("#music-toggle").textContent = "▶";
      $("#music-toggle").setAttribute("aria-label", "Play music");
      announce("This soundtrack could not be played. Try another track.");
    });
  }

  function render() {
    activeWindow = null;
    const route = currentRoute();
    if (route.name === "home") return renderHome();
    if (route.name === "archive") return renderArchive();
    if (route.name === "chapter") {
      const chapter = getChapter(route.id);
      if (!chapter) return navigate("archive");
      return renderChapter(chapter);
    }
    const entry = data.entries.find(item => item.id === route.id);
    if (!entry) return navigate("archive");
    renderEntry(entry);
  }

  $("#archive-button").addEventListener("click", () => navigate("archive"));
  $("#footer-index").addEventListener("click", () => navigate("archive"));
  window.addEventListener("hashchange", render);

  $("#music-toggle").addEventListener("click", () => {
    if (musicPlaying && player) {
      player.pause();
      musicPlaying = false;
      $("#music-toggle").textContent = "▶";
      $("#music-toggle").setAttribute("aria-label", "Play music");
      return;
    }
    if (!activeTrack) {
      announce("No music has been assigned to this chapter. Music is optional.");
      return;
    }
    startTrack(activeTrack);
  });
  $("#music-volume").addEventListener("input", event => {
    volume = Number(event.target.value);
    if (player && musicPlaying) player.volume = volume;
  });

  (async () => {
    await loadContent();
    render();
  })();
})();
