(() => {
  "use strict";

  const STORAGE_KEY = "tamsen-incomplete-history-v1";
  const TABLE_NAME = "tamsen_archive_content";
  const BUCKET_NAME = "tamsen-archive-media";
  const $ = (selector, root = document) => root.querySelector(selector);
  const chapterList = $("#chapter-list");
  const notice = $("#storage-notice");
  const saveStatus = $("#save-status");
  let data;
  let db = null;
  let mediaTarget = null;

  const defaultData = {
    introduction: "[PLACEHOLDER: Write your introduction here.]",
    chapters: [
      { id: "introduction", title: "The Introduction", period: "OCTOBER 2025", theme: "terminal", description: "We first met in October 2025.", musicTitle: "", musicUrl: "" },
      { id: "familiar-faces", title: "Familiar Faces", period: "NOVEMBER — DECEMBER 2025", theme: "windows", description: "We gradually became acquainted.", musicTitle: "", musicUrl: "" },
      { id: "becoming-friends", title: "Becoming Friends", period: "JANUARY — FEBRUARY 2026", theme: "warm-desktop", description: "Tamsen spontaneously messaged Spencer one day, and our friendship developed from there.", musicTitle: "", musicUrl: "" },
      { id: "intermission", title: "The Intermission", period: "MARCH — APRIL 2026", theme: "win31", description: "We fell out for a couple of weeks. Eventually, we both apologised extensively and reconciled.", musicTitle: "", musicUrl: "" },
      { id: "finding-our-way-back", title: "Finding Our Way Back", period: "APRIL — JUNE 2026", theme: "journal", description: "We grew considerably closer. Spencer had been romantically interested in Tamsen since he first knew her.", musicTitle: "", musicUrl: "" },
      { id: "golden-hour", title: "The Golden Hour", period: "12 JUNE 2026", theme: "golden", description: "Our first kiss.", musicTitle: "", musicUrl: "" },
      { id: "something-more", title: "Something More", period: "JULY — DECEMBER 2026", theme: "modern", description: "Our romantic relationship, memories, experiences and growing affection.", musicTitle: "", musicUrl: "" },
      { id: "incomplete-history", title: "An Incomplete History", period: "31 DECEMBER 2026", theme: "finale", description: "A present-day reflection and declaration of love.", musicTitle: "", musicUrl: "" }
    ],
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

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function setNotice(message, type = "") {
    notice.textContent = message;
    notice.className = `storage-notice${type ? ` is-${type}` : ""}`;
  }

  function setSaveStatus(message, type = "") {
    saveStatus.textContent = message;
    saveStatus.className = `save-status${type ? ` is-${type}` : ""}`;
  }

  function normalize(value) {
    if (!value || !Array.isArray(value.chapters) || !Array.isArray(value.entries)) return null;
    return {
      ...clone(defaultData),
      ...value,
      chapters: value.chapters.filter(chapter => chapter && typeof chapter.id === "string"),
      entries: value.entries.filter(entry => entry && typeof entry.id === "string" && typeof entry.chapterId === "string")
    };
  }

  function localCopy() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? normalize(JSON.parse(saved)) : null;
    } catch (error) {
      console.warn("Could not read the local archive copy.", error);
      return null;
    }
  }

  async function load() {
    data = clone(defaultData);
    db = window.supabase?.createClient && window.SPENDOG_SUPABASE_URL && window.SPENDOG_SUPABASE_KEY
      ? window.supabase.createClient(window.SPENDOG_SUPABASE_URL, window.SPENDOG_SUPABASE_KEY)
      : null;
    if (db) {
      try {
        const { data: row, error } = await db.from(TABLE_NAME).select("content").eq("id", 1).maybeSingle();
        if (error) throw error;
        const remote = normalize(row?.content);
        if (remote) {
          data = remote;
          setNotice("Cloud copy loaded from Supabase. SAVE CHANGES publishes to the shared archive.");
          return;
        }
      } catch (error) {
        console.warn("Could not load cloud archive.", error);
      }
    }
    const saved = localCopy();
    if (saved) {
      data = saved;
      setNotice("Editing the saved copy in this browser. Changes will not sync to another device unless Supabase is configured.", "local");
    } else {
      setNotice("No Supabase archive is set up yet. You can edit and save locally in this browser; run ../setup.sql for shared cloud editing.", "local");
    }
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
        const href = safeUrl(sourceNode.getAttribute("href"));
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
    const output = document.createElement("div");
    parsed.body.childNodes.forEach(child => output.append(clean(child)));
    return output.innerHTML;
  }

  function safeUrl(value, image = false) {
    if (!value) return "";
    const trimmed = value.trim();
    if (image && /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(trimmed)) return trimmed;
    try {
      const url = new URL(trimmed, location.href);
      if (["http:", "https:"].includes(url.protocol)) return url.href;
    } catch (_) { return ""; }
    return "";
  }

  function field(label, value, onInput, type = "text", className = "") {
    const wrap = node("label", `field${className ? ` ${className}` : ""}`);
    wrap.append(node("span", "", label));
    const input = node("input");
    input.type = type;
    input.value = value ?? "";
    input.addEventListener("input", () => onInput(type === "checkbox" ? input.checked : input.value));
    wrap.append(input);
    return { wrap, input };
  }

  function textareaField(label, value, onInput, className = "") {
    const wrap = node("label", `field${className ? ` ${className}` : ""}`);
    wrap.append(node("span", "", label));
    const textarea = node("textarea");
    textarea.value = value ?? "";
    textarea.addEventListener("input", () => onInput(textarea.value));
    wrap.append(textarea);
    return { wrap, input: textarea };
  }

  function selectField(label, value, choices, onChange, className = "") {
    const wrap = node("label", `field${className ? ` ${className}` : ""}`);
    wrap.append(node("span", "", label));
    const select = node("select");
    choices.forEach(([choiceValue, choiceLabel]) => {
      const option = node("option", "", choiceLabel);
      option.value = choiceValue;
      option.selected = choiceValue === value;
      select.append(option);
    });
    select.addEventListener("change", () => onChange(select.value));
    wrap.append(select);
    return { wrap, input: select };
  }

  function checkbox(label, checked, onChange) {
    const wrap = node("label", "check-field");
    const input = node("input");
    input.type = "checkbox";
    input.checked = !!checked;
    input.addEventListener("change", () => onChange(input.checked));
    wrap.append(input, node("span", "", label));
    return wrap;
  }

  function toolbar(editor, includeImage = false) {
    const bar = node("div", "rich-toolbar");
    const commands = [
      ["bold", null, "Bold", "B"],
      ["italic", null, "Italic", "I"],
      ["formatBlock", "h2", "Heading", "H2"],
      ["formatBlock", "blockquote", "Quote", "❞"],
      ["insertUnorderedList", null, "Bulleted list", "• List"],
      ["insertOrderedList", null, "Numbered list", "1. List"],
      ["createLink", null, "Insert link", "Link"]
    ];
    commands.forEach(([command, value, aria, label]) => {
      const button = node("button", "", label);
      button.type = "button";
      button.setAttribute("aria-label", aria);
      button.addEventListener("mousedown", event => event.preventDefault());
      button.addEventListener("click", () => {
        editor.focus();
        if (command === "createLink") {
          const href = window.prompt("Paste a link URL");
          if (href) document.execCommand(command, false, href);
        } else {
          document.execCommand(command, false, value);
        }
        editor.dispatchEvent(new Event("input", { bubbles: true }));
      });
      bar.append(button);
    });
    if (includeImage) {
      const image = node("button", "", "Add image");
      image.type = "button";
      image.addEventListener("mousedown", event => event.preventDefault());
      image.addEventListener("click", () => {
        editor.focus();
        mediaTarget = { type: "image", editor };
        $("#media-input").accept = "image/*";
        $("#media-input").click();
      });
      bar.append(image);
    }
    return bar;
  }

  function richEditor(label, content, update, includeImage = false) {
    const wrap = node("div", "field full");
    wrap.append(node("span", "field-label", label));
    const editor = node("div", "rich-editor");
    editor.contentEditable = "true";
    editor.setAttribute("role", "textbox");
    editor.setAttribute("aria-label", label);
    editor.setAttribute("aria-multiline", "true");
    editor.innerHTML = safeContent(content);
    editor.addEventListener("input", () => update(safeContent(editor.innerHTML)));
    wrap.append(toolbar(editor, includeImage), editor);
    return { wrap, editor };
  }

  function trackPanel(title, target, allowUpload = true) {
    const panel = node("section", "track-panel");
    panel.append(node("h4", "", title));
    const grid = node("div", "chapter-fields");
    const name = field("Track name", target.musicTitle || "", value => { target.musicTitle = value; }, "text");
    const url = field("Track URL / file path", target.musicUrl || "", value => { target.musicUrl = value; }, "url");
    grid.append(name.wrap, url.wrap);
    if (allowUpload) {
      const upload = node("button", "button secondary", "UPLOAD AUDIO");
      upload.type = "button";
      upload.addEventListener("click", () => {
        mediaTarget = { type: "audio", target, urlInput: url.input, nameInput: name.input };
        $("#media-input").accept = "audio/*";
        $("#media-input").click();
      });
      const helper = node("p", "helper", "Tracks are optional. No audio plays until the visitor chooses Play.");
      grid.append(upload, helper);
    }
    panel.append(grid);
    return panel;
  }

  function chapterEntries(chapter) {
    return data.entries.filter(entry => entry.chapterId === chapter.id);
  }

  function renderChapters(focusChapterId = null, focusEntryId = null) {
    chapterList.replaceChildren();
    data.chapters.forEach((chapter, chapterIndex) => {
      const card = node("details", "chapter-card");
      card.open = chapter.id === focusChapterId;
      const summary = node("summary");
      const title = node("span", "chapter-summary-title", chapter.title || "Untitled chapter");
      const period = node("span", "chapter-summary-period", chapter.period || "NO DATE");
      const actions = node("span", "chapter-actions");
      [["↑", "Move chapter earlier", -1], ["↓", "Move chapter later", 1]].forEach(([label, aria, direction]) => {
        const button = node("button", "icon-button", label);
        button.type = "button";
        button.setAttribute("aria-label", aria);
        button.disabled = chapterIndex + direction < 0 || chapterIndex + direction >= data.chapters.length;
        button.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          const targetIndex = chapterIndex + direction;
          [data.chapters[chapterIndex], data.chapters[targetIndex]] = [data.chapters[targetIndex], data.chapters[chapterIndex]];
          renderChapters(chapter.id);
        });
        actions.append(button);
      });
      const remove = node("button", "icon-button", "×");
      remove.type = "button";
      remove.setAttribute("aria-label", "Delete chapter");
      remove.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        if (!window.confirm(`Delete “${chapter.title}” and its entries?`)) return;
        data.entries = data.entries.filter(entry => entry.chapterId !== chapter.id);
        data.chapters.splice(chapterIndex, 1);
        renderChapters();
      });
      actions.append(remove);
      summary.append(title, period, actions);
      card.append(summary);

      const fields = node("div", "chapter-fields");
      const chapterTitle = field("Chapter title", chapter.title, value => { chapter.title = value; title.textContent = value || "Untitled chapter"; }, "text");
      const chapterPeriod = field("Period / date", chapter.period, value => { chapter.period = value; period.textContent = value || "NO DATE"; }, "text");
      const themeChoices = [
        ["terminal", "Terminal / phosphor green"],
        ["windows", "Windows 98 desktop"],
        ["warm-desktop", "Warm Windows desktop"],
        ["win31", "Windows 3.1 / quiet"],
        ["journal", "Warm journal"],
        ["golden", "Golden hour"],
        ["modern", "Modern / cherry"],
        ["finale", "Midnight finale"]
      ];
      const theme = selectField("Interface / era", chapter.theme, themeChoices, value => { chapter.theme = value; });
      const description = textareaField("Chapter description", chapter.description, value => { chapter.description = value; }, "full");
      description.input.classList.add("chapter-description");
      fields.append(chapterTitle.wrap, chapterPeriod.wrap, theme.wrap, description.wrap, trackPanel("CHAPTER SOUNDTRACK", chapter));
      card.append(fields);

      const entriesHeading = node("div", "entries-heading");
      entriesHeading.append(node("h3", "", "Entries"));
      const addEntry = node("button", "button secondary", "+ ADD ENTRY");
      addEntry.type = "button";
      addEntry.addEventListener("click", () => {
        const entry = {
          id: `${slugify(chapter.title || "entry")}-${Math.random().toString(36).slice(2, 7)}`,
          chapterId: chapter.id,
          title: "[PLACEHOLDER: Entry title]",
          date: chapter.period,
          content: "<p>[PLACEHOLDER: Write this entry.]</p>",
          annotation: "",
          annotationEnabled: false,
          musicUrl: "",
          musicTitle: "",
          musicEnabled: true
        };
        data.entries.push(entry);
        renderChapters(chapter.id, entry.id);
      });
      entriesHeading.append(addEntry);
      card.append(entriesHeading);

      chapterEntries(chapter).forEach(entry => card.append(renderEntryEditor(entry, chapter, entry.id === focusEntryId)));
      chapterList.append(card);
    });
  }

  function renderEntryEditor(entry, chapter, open = false) {
    const card = node("details", "entry-card");
    card.open = open;
    const summary = node("summary");
    const summaryTitle = node("span", "entry-title-summary", entry.title || "Untitled entry");
    summary.append(summaryTitle, node("span", "chapter-summary-period", entry.date || "NO DATE"));
    card.append(summary);
    const fields = node("div", "entry-fields");
    const title = field("Entry title", entry.title, value => { entry.title = value; summaryTitle.textContent = value || "Untitled entry"; });
    const date = field("Entry date", entry.date, value => { entry.date = value; });
    const chapters = data.chapters.map(item => [item.id, `${item.period} — ${item.title}`]);
    const chapterSelect = selectField("Era / chapter", entry.chapterId, chapters, value => {
      entry.chapterId = value;
      renderChapters(value, entry.id);
    }, "full");
    const top = node("div", "chapter-fields");
    top.append(title.wrap, date.wrap, chapterSelect.wrap);
    fields.append(top);

    const body = richEditor("Entry writing", entry.content || "", value => { entry.content = value; }, true);
    body.wrap.classList.add("entry-toolbar");
    fields.append(body.wrap);
    fields.append(trackPanel("ENTRY SOUNDTRACK (OPTIONAL OVERRIDE)", entry));
    fields.append(checkbox("Allow music on this entry (off disables all music)", entry.musicEnabled !== false, value => {
      entry.musicEnabled = value;
    }));

    const hindsight = node("section", "hindsight-editor");
    hindsight.append(checkbox("Enable a 'view with hindsight' annotation", entry.annotationEnabled, value => {
      entry.annotationEnabled = value;
    }));
    const annotation = richEditor("Retrospective annotation", entry.annotation || "", value => { entry.annotation = value; }, true);
    hindsight.append(annotation.wrap);
    fields.append(hindsight);

    const actions = node("div", "entry-tools");
    const siblings = chapterEntries(chapter);
    const index = siblings.indexOf(entry);
    [["↑", "Move entry earlier", -1], ["↓", "Move entry later", 1]].forEach(([label, aria, direction]) => {
      const button = node("button", "button secondary", label);
      button.type = "button";
      button.setAttribute("aria-label", aria);
      button.disabled = index + direction < 0 || index + direction >= siblings.length;
      button.addEventListener("click", () => {
        const target = index + direction;
        if (target < 0 || target >= siblings.length) return;
        const fromIndex = data.entries.indexOf(siblings[index]);
        const toIndex = data.entries.indexOf(siblings[target]);
        [data.entries[fromIndex], data.entries[toIndex]] = [data.entries[toIndex], data.entries[fromIndex]];
        renderChapters(entry.chapterId, entry.id);
      });
      actions.append(button);
    });
    const remove = node("button", "button danger", "DELETE ENTRY");
    remove.type = "button";
    remove.addEventListener("click", () => {
      if (!window.confirm(`Delete “${entry.title}”?`)) return;
      data.entries = data.entries.filter(item => item !== entry);
      renderChapters(chapter.id);
    });
    actions.append(remove);
    fields.append(actions);
    card.append(fields);
    return card;
  }

  function slugify(value) {
    return String(value || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "chapter";
  }

  async function uploadMedia(file) {
    if (!file) return;
    const target = mediaTarget;
    mediaTarget = null;
    if (!target) return;
    const button = $("#save-button");
    button.disabled = true;
    setSaveStatus(`Preparing ${file.name}…`);
    try {
      let url = "";
      if (db) {
        const extension = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
        const objectPath = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}.${extension}`;
        const { error } = await db.storage.from(BUCKET_NAME).upload(objectPath, file, {
          cacheControl: "31536000",
          contentType: file.type || undefined,
          upsert: false
        });
        if (error) throw error;
        const { data: publicUrl } = db.storage.from(BUCKET_NAME).getPublicUrl(objectPath);
        url = publicUrl.publicUrl;
      } else {
        url = await localDataUrl(file);
      }
      if (target.type === "image") insertImage(target.editor, url, file.name);
      if (target.type === "audio") {
        target.target.musicUrl = url;
        if (!target.target.musicTitle) target.target.musicTitle = file.name.replace(/\.[^.]+$/, "");
        target.urlInput.value = url;
        target.nameInput.value = target.target.musicTitle;
        target.urlInput.dispatchEvent(new Event("input", { bubbles: true }));
        target.nameInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      setSaveStatus(db ? "Upload complete. Save changes to publish this media." : "Media added as a browser-local file. Save locally; this will not sync to another device.", db ? "success" : "");
    } catch (error) {
      console.error("Could not upload archive media.", error);
      try {
        urlFallback(file, target);
      } catch (fallbackError) {
        setSaveStatus(`Upload failed: ${error.message || "storage unavailable"}. ${fallbackError.message}`, "error");
      }
    } finally {
      button.disabled = false;
      $("#media-input").value = "";
    }
  }

  function localDataUrl(file) {
    if (file.size > 1200000) return Promise.reject(new Error("Without cloud storage, choose a file smaller than 1.2 MB or configure the media bucket."));
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("The browser could not read this file."));
      reader.readAsDataURL(file);
    });
  }

  function urlFallback(file, target) {
    if (file.size > 1200000) throw new Error("Run the setup SQL to enable cloud uploads, or choose a file smaller than 1.2 MB.");
    localDataUrl(file).then(url => {
      if (target.type === "image") insertImage(target.editor, url, file.name);
      if (target.type === "audio") {
        target.target.musicUrl = url;
        if (!target.target.musicTitle) target.target.musicTitle = file.name.replace(/\.[^.]+$/, "");
        target.urlInput.value = url;
        target.nameInput.value = target.target.musicTitle;
        target.urlInput.dispatchEvent(new Event("input", { bubbles: true }));
        target.nameInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      setSaveStatus("Cloud upload unavailable. Added this file to the browser-local draft; large media needs Supabase storage.");
    }).catch(error => setSaveStatus(error.message, "error"));
  }

  function insertImage(editor, url, name) {
    editor.focus();
    const image = document.createElement("img");
    image.src = url;
    image.alt = name || "";
    const selection = window.getSelection();
    if (selection?.rangeCount && editor.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(image);
      range.setStartAfter(image);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
    } else {
      editor.append(image);
    }
    editor.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function addChapter() {
    const chapter = {
      id: `${slugify("new chapter")}-${Math.random().toString(36).slice(2, 7)}`,
      title: "[PLACEHOLDER: Chapter title]",
      period: "[PLACEHOLDER: Dates]",
      theme: "journal",
      description: "[PLACEHOLDER: Write a chapter description.]",
      musicTitle: "",
      musicUrl: ""
    };
    data.chapters.push(chapter);
    renderChapters(chapter.id);
    window.scrollTo({ top: document.querySelectorAll(".chapter-card").length * 20, behavior: "smooth" });
  }

  async function save() {
    const buttons = [$("#save-button"), $("#save-bottom")];
    buttons.forEach(button => { button.disabled = true; });
    setSaveStatus("Saving…");
    const content = {
      introduction: safeContent($("#landing-intro").innerHTML),
      chapters: data.chapters,
      entries: data.entries.map(entry => ({ ...entry, content: safeContent(entry.content), annotation: safeContent(entry.annotation) }))
    };
    let localSaved = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(content));
      localSaved = true;
    } catch (error) {
      setSaveStatus(`Could not save this browser copy: ${error.message}. Remove large local media or configure cloud storage.`, "error");
    }
    if (db) {
      try {
        const { error } = await db.from(TABLE_NAME).upsert({ id: 1, content, updated_at: new Date().toISOString() }, { onConflict: "id" });
        if (error) throw error;
        setNotice("Cloud copy saved to Supabase. Anyone who can reach this unlisted editor can change it.", "");
        setSaveStatus("Saved and published to the shared archive.", "success");
        data = content;
      } catch (error) {
        console.error("Could not save cloud archive.", error);
        const localMessage = localSaved ? " A browser-local copy was saved." : " No browser-local copy could be saved.";
        setNotice(`Supabase save failed: ${error.message || "unknown error"}.${localMessage} The shared archive was not updated.`, "error");
        setSaveStatus(`Cloud save failed: ${error.message || "unknown error"}.${localMessage}`, "error");
      }
    } else if (localSaved) {
      data = content;
      setNotice("Saved only in this browser. This copy does not sync to other devices. Run ../setup.sql for cloud storage.", "local");
      setSaveStatus("Saved in this browser only.", "success");
    }
    buttons.forEach(button => { button.disabled = false; });
  }

  $("#media-input").addEventListener("change", event => uploadMedia(event.target.files?.[0]));
  $("#add-chapter").addEventListener("click", addChapter);
  $("#save-button").addEventListener("click", save);
  $("#save-bottom").addEventListener("click", save);

  (async () => {
    await load();
    const intro = $("#landing-intro");
    intro.innerHTML = safeContent(data.introduction || "");
    intro.addEventListener("input", () => { data.introduction = safeContent(intro.innerHTML); });
    renderChapters(data.chapters[0]?.id);
  })();
})();
