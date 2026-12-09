// Repertório — app pessoal de violão (offline, dados só no aparelho)
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = (id, extra = "") => `<svg ${extra}><use href="#i-${id}"/></svg>`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- afinações ---------- */
  const BUILTIN = [
    { id: "padrao", name: "Padrão", notes: ["E2", "A2", "D3", "G3", "B3", "E4"] },
    { id: "meio-tom", name: "Meio tom abaixo", notes: ["Eb2", "Ab2", "Db3", "Gb3", "Bb3", "Eb4"] },
    { id: "um-tom", name: "Um tom abaixo", notes: ["D2", "G2", "C3", "F3", "A3", "D4"] },
    { id: "drop-d", name: "Drop D", notes: ["D2", "A2", "D3", "G3", "B3", "E4"] },
    { id: "double-drop-d", name: "Double Drop D", notes: ["D2", "A2", "D3", "G3", "B3", "D4"] },
    { id: "dadgad", name: "DADGAD", notes: ["D2", "A2", "D3", "G3", "A3", "D4"] },
    { id: "open-g", name: "Open G (Sol aberto)", notes: ["D2", "G2", "D3", "G3", "B3", "D4"] },
    { id: "open-d", name: "Open D (Ré aberto)", notes: ["D2", "A2", "D3", "F#3", "A3", "D4"] },
    { id: "open-e", name: "Open E (Mi aberto)", notes: ["E2", "B2", "E3", "G#3", "B3", "E4"] },
    { id: "open-c", name: "Open C (Dó aberto)", notes: ["C2", "G2", "C3", "G3", "C4", "E4"] },
    { id: "open-dm", name: "Ré menor aberto", notes: ["D2", "A2", "D3", "F3", "A3", "D4"] },
    { id: "drop-c", name: "Drop C", notes: ["C2", "G2", "C3", "F3", "A3", "D4"] }
  ];
  const noteLabel = n => n.replace(/-?\d$/, "");
  const tuningNotes = t => t.notes.map(noteLabel).join(" ");

  /* ---------- armazenamento ---------- */
  const KEY = "repertorio.v1";
  const DEFAULT = { songs: [], tunings: [], settings: { a4: 440, fs: 16, lastTuning: "padrao", lastBackup: null, sort: "az" }, seeded: false };
  let db;
  try { db = Object.assign(structuredClone(DEFAULT), JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch { db = structuredClone(DEFAULT); }
  db.settings = Object.assign({}, DEFAULT.settings, db.settings);
  function save() {
    localStorage.setItem(KEY, JSON.stringify(db));
    if (navigator.storage && navigator.storage.persist && !save.asked) { save.asked = true; navigator.storage.persist().catch(() => {}); }
  }
  const allTunings = () => BUILTIN.concat(db.tunings);
  const tuningById = id => allTunings().find(t => t.id === id) || BUILTIN[0];
  const songById = id => db.songs.find(s => s.id === id);

  if (!db.seeded) {
    db.seeded = true;
    db.songs.push({
      id: uid(), title: "Exemplo: como a cifra aparece", artist: "Pode apagar esta", tuning: "drop-d", capo: 0, key: "D",
      status: "quero", notes: "Toque no botão de afinação acima para abrir o afinador já em Drop D.",
      body: "[Intro] D  G/D  A7sus4  D\n\n[Primeira parte]\nD                 G/D\n  aqui vai a letra da música\nA7sus4            D\n  com os acordes em cima\n\n[Refrão]\nBm        G        D      A\n  cole a cifra do jeito que você toca\n\n[Riff]\nE|-----------------|\nB|-----3-----------|\nG|---2---2---------|\nD|-0-------0-------|\nA|-----------------|\nD|-----------------|",
      createdAt: Date.now(), updatedAt: Date.now(), opened: 0
    });
    save();
  }

  /* ---------- cifra: detecção, transposição, render ---------- */
  const SHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const CHORD = /^\(?[A-G](?:#|b)?(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\+|-|\d|\(|\)|#|b|\/(?:[A-G](?:#|b)?|\d+)|\.)*\)?$/;
  const FILLER = /^(\||x\d+|\d+x|\(\d+x\)|\(x\d+\)|-+|–|\.{2,}|%|\/|[A-Za-zÀ-ú]+:)$/;
  const isChordTok = t => CHORD.test(t);
  function isChordLine(line) {
    const toks = line.trim().split(/\s+/).filter(Boolean);
    if (!toks.length) return false;
    let chords = 0;
    for (const t of toks) { if (isChordTok(t)) chords++; else if (!FILLER.test(t)) return false; }
    return chords > 0;
  }
  const isTabLine = l => /\|.*-{2,}|-{3,}.*\|/.test(l) || /^[eBGDAEbgda]\s?\|/.test(l.trim());
  const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"]);

  function trNote(n, semi, flats) {
    const pc = (PC[n[0]] + (n[1] === "#" ? 1 : n[1] === "b" ? -1 : 0) + semi + 120) % 12;
    return (flats ? FLAT : SHARP)[pc];
  }
  function trChord(c, semi, flats) {
    if (!semi) return c;
    return c.replace(/^(\(?)([A-G](?:#|b)?)/, (m, p, n) => p + trNote(n, semi, flats ?? n[1] === "b"))
            .replace(/\/([A-G](?:#|b)?)/, (m, n) => "/" + trNote(n, semi, flats ?? n[1] === "b"));
  }
  function trKey(k, semi) {
    if (!k) return "";
    const m = /^([A-G](?:#|b)?)(.*)$/.exec(k.trim());
    if (!m) return k;
    const minor = /^m(?!aj)/.test(m[2]);
    let root = trNote(m[1], semi, false);
    const cand = trNote(m[1], semi, true) + (minor ? "m" : "");
    if (FLAT_KEYS.has(cand)) root = trNote(m[1], semi, true);
    return root + m[2];
  }
  function prefersFlats(song, semi) {
    if (!song.key) return null;
    const k = trKey(song.key, semi);
    const m = /^([A-G](?:#|b)?)(m(?!aj))?/.exec(k);
    return m ? FLAT_KEYS.has(m[1] + (m[2] || "")) || m[1].includes("b") : null;
  }
  function chordLineHTML(line, semi, flats) {
    let out = "", cursor = 0;
    const re = /\S+/g; let m;
    while ((m = re.exec(line))) {
      const tok = m[0];
      const t = isChordTok(tok) ? trChord(tok, semi, flats) : tok;
      const col = Math.max(m.index, cursor ? cursor + 1 : m.index);
      out += " ".repeat(Math.max(0, col - cursor));
      out += isChordTok(tok) ? `<span class="ch">${esc(t)}</span>` : esc(t);
      cursor = col + t.length;
    }
    return out;
  }
  function renderSheet(body, semi, flats) {
    return String(body || "").replace(/\r/g, "").split("\n").map(line => {
      if (!line.trim()) return `<div class="ln"></div>`;
      const sec = /^(\s*\[[^\]]+\])(.*)$/.exec(line);
      if (sec) {
        const label = esc(sec[1].trim().replace(/^\[|\]$/g, ""));
        if (!sec[2].trim()) return `<span class="sec">${label}</span>`;
        if (isChordLine(sec[2])) return `<div class="ln"><span class="sec" style="display:inline;margin:0">${label}</span>${chordLineHTML(sec[2], semi, flats)}</div>`;
      }
      if (isTabLine(line)) return `<div class="ln tab">${esc(line)}</div>`;
      if (isChordLine(line)) return `<div class="ln">${chordLineHTML(line, semi, flats)}</div>`;
      return `<div class="ln lyr">${esc(line)}</div>`;
    }).join("");
  }

  // importa texto colado (ex.: copiado do Cifra Club) e extrai tom, capo e afinação
  function parsePasted(text) {
    const out = { body: "", key: "", capo: 0, tuning: null };
    const keep = [];
    for (const raw of String(text || "").replace(/\r/g, "").replace(/\u00a0/g, " ").split("\n")) {
      const l = raw.replace(/\s+$/, "");
      let m;
      if (!out.key && (m = /^\s*tom:\s*([A-G](?:#|b)?m?\S*)/i.exec(l))) { out.key = m[1]; continue; }
      if ((m = /capotraste\s*(?:na|no)?\s*(\d{1,2})/i.exec(l)) && l.length < 60) { out.capo = +m[1]; continue; }
      if ((m = /^\s*afina[cç][aã]o:\s*(.+)$/i.exec(l))) {
        const pcs = m[1].trim().split(/\s+/);
        const match = allTunings().find(t => t.notes.map(noteLabel).join(" ").toLowerCase() === pcs.join(" ").toLowerCase());
        if (match) out.tuning = match.id;
        continue;
      }
      keep.push(l);
    }
    while (keep.length && !keep[0].trim()) keep.shift();
    while (keep.length && !keep[keep.length - 1].trim()) keep.pop();
    // cabeçalho "Música / Artista" no topo do texto copiado
    const head = l => l && l.trim() && l.trim().length < 50 && !isChordLine(l) && !/^\s*\[/.test(l) && !isTabLine(l);
    if (head(keep[0]) && head(keep[1]) && keep.length > 2 && !keep[2].trim()) {
      out.title = keep[0].trim(); out.artist = keep[1].trim(); keep.splice(0, 3);
      while (keep.length && !keep[0].trim()) keep.shift();
    }
    out.body = keep.join("\n").replace(/\n{3,}/g, "\n\n");
    return out;
  }

  /* ---------- UI helpers ---------- */
  const view = $("#view");
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2200);
  }
  function openSheet(html) {
    const root = $("#sheet-root");
    root.innerHTML = `<div class="sheet-bg"></div><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    const close = () => { root.innerHTML = ""; };
    $(".sheet-bg", root).onclick = close;
    return { el: $(".sheet", root), close };
  }
  function confirmSheet(title, text, ok, danger) {
    return new Promise(res => {
      const s = openSheet(`<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button class="btn grow" data-x>Cancelar</button><button class="btn grow ${danger ? "danger" : "primary"}" data-ok>${esc(ok)}</button></div>`);
      $("[data-x]", s.el).onclick = () => { s.close(); res(false); };
      $("[data-ok]", s.el).onclick = () => { s.close(); res(true); };
      $(".sheet-bg").onclick = () => { s.close(); res(false); };
    });
  }
  function pickTuning(current, onPick) {
    const s = openSheet(`<h3>Afinação</h3><div class="opts" role="listbox">${allTunings().map(t =>
      `<button class="opt" role="option" data-id="${t.id}" aria-selected="${t.id === current}"><span class="grow"><span class="nm">${esc(t.name)}</span><br><span class="nt">${esc(tuningNotes(t))}</span></span>${t.id === current ? icon("check") : ""}</button>`).join("")}</div>
      <a class="btn ghost block" href="#/afinacao/nova" style="margin-top:10px">${icon("plus")} Criar afinação</a>`);
    $$(".opt", s.el).forEach(b => b.onclick = () => { s.close(); onPick(b.dataset.id); });
    $("a", s.el).onclick = () => s.close();
  }
  let wakeLock = null;
  async function keepAwake(on) {
    try {
      if (on && "wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch { /* sem suporte */ }
  }
  let wantAwake = false;
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && wantAwake) keepAwake(true); });
  async function readClipboard() {
    try { if (navigator.clipboard && navigator.clipboard.readText) return await navigator.clipboard.readText(); } catch { }
    return null;
  }
  const STATUS = { tocando: "Tocando", aprendendo: "Aprendendo", quero: "Quero tocar" };
  let cleanup = null;

  /* ---------- Repertório ---------- */
  const libState = { q: "", filter: "all" };
  function viewLibrary() {
    const used = [...new Set(db.songs.map(s => s.tuning || "padrao"))].map(tuningById);
    const sort = db.settings.sort;
    const offline = !navigator.onLine;
    const backupOld = db.songs.length > 3 && (!db.settings.lastBackup || Date.now() - db.settings.lastBackup > 14 * 864e5);
    view.innerHTML = `
      <header class="top"><h1>Repertório</h1>${offline ? `<span class="tag">offline</span>` : `<a class="btn" href="#/buscar" style="min-height:38px;padding:0 12px;font-size:14px">${icon("search")} Online</a>`}</header>
      <label class="search">${icon("search")}<input id="q" type="search" placeholder="Buscar nas suas músicas" value="${esc(libState.q)}" autocomplete="off"></label>
      <div class="chips" id="chips">
        <button class="chip" data-f="all">Todas · ${db.songs.length}</button>
        ${Object.entries(STATUS).map(([k, v]) => `<button class="chip" data-f="st:${k}">${v}</button>`).join("")}
        ${used.length > 1 ? used.map(t => `<button class="chip" data-f="tu:${t.id}">${esc(t.name)}</button>`).join("") : ""}
      </div>
      <div class="seg" style="margin-top:10px" id="sort">
        <button data-s="az">A–Z</button><button data-s="tuning">Por afinação</button><button data-s="recent">Recentes</button>
      </div>
      <div id="list"></div>
      ${backupOld ? `<a class="notice" href="#/ajustes">${icon("down")}<span>Faz tempo que você não salva um <b>backup</b> das músicas. Toque para salvar.</span></a>` : ""}
      <button class="fab" id="add" aria-label="Adicionar música">${icon("plus")}</button>`;
    const draw = () => {
      $$("#chips .chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.f === libState.filter));
      $$("#sort button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === db.settings.sort));
      const q = libState.q.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      let list = db.songs.filter(s => {
        const hay = (s.title + " " + s.artist + " " + (s.notes || "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (q && !hay.includes(q)) return false;
        const f = libState.filter;
        if (f.startsWith("st:") && s.status !== f.slice(3)) return false;
        if (f.startsWith("tu:") && (s.tuning || "padrao") !== f.slice(3)) return false;
        return true;
      });
      const byTitle = (a, b) => a.title.localeCompare(b.title, "pt-BR");
      const row = s => {
        const t = tuningById(s.tuning);
        return `<li><a href="#/musica/${s.id}"><span class="dot ${s.status || "quero"}" title="${STATUS[s.status] || ""}"></span><span class="meta"><div class="t">${esc(s.title)}</div><div class="a">${esc(s.artist || "Sem artista")}${s.capo ? ` · capo ${s.capo}` : ""}</div></span><span class="tag ${t.id !== "padrao" ? "alt" : ""}">${esc(t.id === "padrao" ? "Padrão" : t.name.replace(/ \(.+\)/, ""))}</span></a></li>`;
      };
      let html = "";
      if (!db.songs.length) {
        html = `<div class="empty"><h3>Seu repertório começa aqui</h3><p>Busque uma cifra online ou cole a sua do jeito que você toca.</p><button class="btn primary" data-add>${icon("plus")} Adicionar música</button></div>`;
      } else if (!list.length) {
        html = `<div class="empty"><p>Nada encontrado para “${esc(libState.q)}”.</p>${navigator.onLine ? `<a class="btn" href="#/buscar?q=${encodeURIComponent(libState.q)}">${icon("search")} Buscar cifra online</a>` : ""}</div>`;
      } else if (sort === "tuning") {
        const groups = {};
        list.forEach(s => (groups[s.tuning || "padrao"] ||= []).push(s));
        html = allTunings().filter(t => groups[t.id]).map(t => `<div class="group-h"><span>${esc(t.name)}</span><span>${esc(tuningNotes(t))}</span></div><ul class="songs">${groups[t.id].sort(byTitle).map(row).join("")}</ul>`).join("");
      } else {
        list.sort(sort === "recent" ? (a, b) => (b.opened || b.updatedAt) - (a.opened || a.updatedAt) : byTitle);
        html = `<ul class="songs" style="margin-top:8px">${list.map(row).join("")}</ul>`;
      }
      $("#list").innerHTML = html;
      const a = $("[data-add]"); if (a) a.onclick = addMenu;
    };
    $("#q").oninput = e => { libState.q = e.target.value; draw(); };
    $$("#chips .chip").forEach(c => c.onclick = () => { libState.filter = libState.filter === c.dataset.f ? "all" : c.dataset.f; draw(); });
    $$("#sort button").forEach(b => b.onclick = () => { db.settings.sort = b.dataset.s; save(); draw(); });
    $("#add").onclick = addMenu;
    draw();
  }
  function addMenu() {
    const on = navigator.onLine;
    const s = openSheet(`<h3>Adicionar música</h3><div class="opts">
      <button class="opt" data-a="online" ${on ? "" : "disabled"}>${icon("search")}<span class="grow"><span class="nm">Buscar cifra online</span><br><span class="nt" style="font-family:var(--ui)">${on ? "Ache a música, copie e traga pra cá" : "Sem internet agora"}</span></span></button>
      <button class="opt" data-a="paste">${icon("down")}<span class="grow"><span class="nm">Colar cifra copiada</span><br><span class="nt" style="font-family:var(--ui)">Tom e capotraste são preenchidos sozinhos</span></span></button>
      <button class="opt" data-a="blank">${icon("edit")}<span class="grow"><span class="nm">Escrever do zero</span></span></button></div>`);
    $$(".opt", s.el).forEach(b => b.onclick = async () => {
      s.close();
      if (b.dataset.a === "online") location.hash = "#/buscar";
      else if (b.dataset.a === "paste") { draft = { paste: true }; location.hash = "#/nova"; }
      else { draft = null; location.hash = "#/nova"; }
    });
  }

  /* ---------- Buscar online ---------- */
  let draft = null;
  function viewSearch(params) {
    const q0 = params.get("q") || "";
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="#/" aria-label="Voltar">${icon("back")}</a><h2>Buscar cifra online</h2><span style="width:44px"></span></header>
      <div class="panel">
        <label class="search">${icon("search")}<input id="oq" type="search" enterkeyhint="search" placeholder="Música e artista, ex.: Taj Mahal Jorge Ben" value="${esc(q0)}"></label>
        <div class="row" style="margin-top:12px"><button class="btn primary grow" id="cc">Cifra Club</button><button class="btn grow" id="gg">Google</button></div>
        <div class="offline-msg" id="offm" ${navigator.onLine ? "hidden" : ""}>Você está sem internet. A busca online volta quando conectar; suas músicas salvas continuam aqui.</div>
        <ol class="steps">
          <li>Abra a cifra da música no site.</li>
          <li>Toque e segure no texto, <b>Selecionar tudo</b> da cifra e <b>Copiar</b>.</li>
          <li>Volte aqui e toque em <b>Colar cifra copiada</b>.</li>
        </ol>
      </div>
      <button class="btn block" id="paste" style="margin-top:14px">${icon("down")} Colar cifra copiada</button>`;
    const q = () => $("#oq").value.trim();
    const go = url => { if (!q()) { $("#oq").focus(); return toast("Escreva o nome da música"); } sessionStorage.setItem("rep.lastq", q()); window.open(url, "_blank"); };
    $("#cc").onclick = () => go("https://www.cifraclub.com.br/?q=" + encodeURIComponent(q()));
    $("#gg").onclick = () => go("https://www.google.com/search?q=" + encodeURIComponent("cifra " + q()));
    $("#oq").onkeydown = e => { if (e.key === "Enter") $("#cc").click(); };
    $("#paste").onclick = () => { draft = { paste: true, q: q() || sessionStorage.getItem("rep.lastq") || "" }; location.hash = "#/nova"; };
  }

  /* ---------- Editar / nova ---------- */
  function viewEdit(id) {
    const s = id ? songById(id) : null;
    if (id && !s) return (location.hash = "#/");
    const d = s ? { ...s } : { title: "", artist: "", tuning: "padrao", capo: 0, key: "", status: "aprendendo", body: "", notes: "" };
    if (!s && draft && draft.q) { const [a, b] = draft.q.split(/\s+-\s+/); d.title = a || ""; d.artist = b || ""; }
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="${s ? "#/musica/" + s.id : "#/"}" aria-label="Cancelar">${icon("back")}</a><h2>${s ? "Editar música" : "Nova música"}</h2><button class="icon-btn fill" id="save" aria-label="Salvar">${icon("check")}</button></header>
      <form class="form" id="f" autocomplete="off">
        <label class="field"><span>Música</span><input class="inp" name="title" required value="${esc(d.title)}" placeholder="Nome da música"></label>
        <label class="field"><span>Artista</span><input class="inp" name="artist" value="${esc(d.artist)}" placeholder="Quem canta"></label>
        <div class="field"><span>Afinação</span><button type="button" class="tuner-pick" id="tp"></button></div>
        <div class="two">
          <label class="field"><span>Capotraste</span><select class="inp" name="capo"><option value="0">Sem capo</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${+d.capo === i + 1 ? "selected" : ""}>${i + 1}ª casa</option>`).join("")}</select></label>
          <label class="field"><span>Tom</span><input class="inp" name="key" value="${esc(d.key)}" placeholder="Ex.: G, Am"></label>
        </div>
        <div class="field"><span>Situação</span><div class="seg" id="st">${Object.entries(STATUS).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join("")}</div></div>
        <label class="field"><span class="row"><span class="grow">Cifra</span><button type="button" class="btn ghost" id="pasteBtn" style="min-height:34px;padding:0 10px;font-size:14px">${icon("down")} Colar</button></span>
          <textarea class="inp" name="body" spellcheck="false" autocapitalize="off" placeholder="Acordes em cima, letra embaixo.&#10;[Refrão] marca as partes.">${esc(d.body)}</textarea>
          <small>Do jeito que você toca: pode mudar acordes, cortar partes, anotar batida.</small></label>
        <label class="field"><span>Observações</span><textarea class="inp" name="notes" style="font-family:var(--ui);min-height:90px;white-space:pre-wrap" placeholder="Batida, dedilhado, onde entra o solo…">${esc(d.notes)}</textarea></label>
        ${s ? `<button type="button" class="btn danger block" id="del">${icon("trash")} Excluir música</button>` : ""}
      </form>`;
    const f = $("#f");
    let tuning = d.tuning || "padrao", status = d.status || "aprendendo";
    const drawTp = () => { const t = tuningById(tuning); $("#tp").innerHTML = `<span class="grow"><span class="nm">${esc(t.name)}</span><br><span class="nt">${esc(tuningNotes(t))}</span></span>${icon("chev")}`; };
    const drawSt = () => $$("#st button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === status));
    drawTp(); drawSt();
    $("#tp").onclick = () => pickTuning(tuning, id => { tuning = id; drawTp(); });
    $$("#st button").forEach(b => b.onclick = () => { status = b.dataset.v; drawSt(); });
    const applyPaste = text => {
      if (!text || !text.trim()) return toast("Nada copiado ainda");
      const p = parsePasted(text);
      f.body.value = p.body;
      if (p.title && !f.title.value.trim()) f.title.value = p.title;
      if (p.artist && !f.artist.value.trim()) f.artist.value = p.artist;
      if (p.key) f.key.value = p.key;
      if (p.capo) f.capo.value = String(p.capo);
      if (p.tuning) { tuning = p.tuning; drawTp(); }
      toast("Cifra colada" + (p.key ? ` · tom ${p.key}` : "") + (p.capo ? ` · capo ${p.capo}` : ""));
    };
    $("#pasteBtn").onclick = async () => {
      const t = await readClipboard();
      if (t == null) { f.body.focus(); return toast("Toque e segure na caixa da cifra e escolha Colar"); }
      applyPaste(t);
    };
    f.body.addEventListener("paste", e => {
      if (f.body.value.trim()) return;
      const t = e.clipboardData && e.clipboardData.getData("text");
      if (t) { e.preventDefault(); applyPaste(t); }
    });
    if (draft && draft.paste) { draft.paste = false; setTimeout(() => $("#pasteBtn").click(), 50); }
    draft = null;
    $("#save").onclick = () => {
      const title = f.title.value.trim();
      if (!title) { f.title.focus(); return toast("Dê um nome para a música"); }
      const now = Date.now();
      const data = { title, artist: f.artist.value.trim(), tuning, capo: +f.capo.value, key: f.key.value.trim(), status, body: f.body.value.replace(/\s+$/, ""), notes: f.notes.value.trim(), updatedAt: now };
      let target = s;
      if (s) Object.assign(s, data);
      else { target = { id: uid(), createdAt: now, opened: now, transpose: 0, ...data }; db.songs.push(target); }
      save(); toast("Música salva");
      location.hash = "#/musica/" + target.id;
    };
    f.onsubmit = e => { e.preventDefault(); $("#save").click(); };
    if (s) $("#del").onclick = async () => {
      if (await confirmSheet("Excluir música?", `“${s.title}” sai do seu repertório neste aparelho.`, "Excluir", true)) {
        db.songs = db.songs.filter(x => x !== s); save(); toast("Música excluída"); location.hash = "#/";
      }
    };
  }

  /* ---------- Tocar música ---------- */
  const SPEEDS = [6, 9, 13, 17, 22, 28, 35, 44, 55];
  function viewSong(id) {
    const s = songById(id);
    if (!s) return (location.hash = "#/");
    s.opened = Date.now(); save();
    document.body.classList.add("no-tabs");
    let semi = s.transpose || 0, speed = s.speed ?? 3, playing = false, raf = 0, acc = 0, last = 0;
    const t = tuningById(s.tuning);
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="#/" aria-label="Voltar">${icon("back")}</a><span class="grow"></span><a class="icon-btn" href="#/editar/${s.id}" aria-label="Editar">${icon("edit")}</a></header>
      <div class="song-head">
        <h1>${esc(s.title)}</h1><p class="by">${esc(s.artist || "Sem artista")}</p>
        <div class="facts">
          <a class="fact ${t.id !== "padrao" ? "tuning" : ""}" href="#/afinador?t=${t.id}&s=${s.id}">${icon("tuner")}<span><b>${esc(t.name)}</b> · ${esc(tuningNotes(t))}</span></a>
          ${s.capo ? `<span class="fact">Capo <b>${s.capo}ª casa</b></span>` : ""}
          <span class="fact" id="keyFact" ${s.key || semi ? "" : "hidden"}>Tom <b id="keyLbl"></b></span>
        </div>
        ${s.notes ? `<p class="song-notes">${esc(s.notes)}</p>` : ""}
      </div>
      <div class="sheet-text" id="sheet" style="--fs:${db.settings.fs}px"></div>
      <div class="playbar">
        <div class="ctl" aria-label="Transpor"><button class="icon-btn" id="tDn" aria-label="Meio tom abaixo">${icon("minus")}</button><span class="lbl" id="tLbl"></span><button class="icon-btn" id="tUp" aria-label="Meio tom acima">${icon("plus")}</button></div>
        <div class="ctl" aria-label="Tamanho da letra"><button class="icon-btn" id="fDn" aria-label="Diminuir letra">${icon("minus")}</button><span class="lbl">Aa<small>letra</small></span><button class="icon-btn" id="fUp" aria-label="Aumentar letra">${icon("plus")}</button></div>
        <div class="ctl" aria-label="Rolagem automática"><button class="icon-btn" id="sDn" aria-label="Mais devagar">${icon("minus")}</button><button class="icon-btn fill" id="play" aria-label="Rolar">${icon("play")}</button><button class="icon-btn" id="sUp" aria-label="Mais rápido">${icon("plus")}</button></div>
      </div>`;
    const draw = () => {
      $("#sheet").innerHTML = renderSheet(s.body, semi, prefersFlats(s, semi));
      $("#tLbl").innerHTML = `${semi > 0 ? "+" : ""}${semi}<small>tom</small>`;
      $("#keyFact").hidden = !s.key;
      if (s.key) $("#keyLbl").textContent = trKey(s.key, semi) + (semi ? ` (orig. ${s.key})` : "");
    };
    const setSemi = v => { semi = ((v + 17) % 12 + 12) % 12 - 5; s.transpose = semi; save(); draw(); };
    $("#tDn").onclick = () => setSemi(semi - 1);
    $("#tUp").onclick = () => setSemi(semi + 1);
    const setFs = v => { db.settings.fs = Math.max(11, Math.min(30, v)); save(); $("#sheet").style.setProperty("--fs", db.settings.fs + "px"); };
    $("#fDn").onclick = () => setFs(db.settings.fs - 1);
    $("#fUp").onclick = () => setFs(db.settings.fs + 1);
    const step = ts => {
      if (!playing) return;
      if (last) { acc += SPEEDS[speed] * (ts - last) / 1000; const px = Math.floor(acc); if (px) { window.scrollBy(0, px); acc -= px; } }
      last = ts;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) return setPlay(false);
      raf = requestAnimationFrame(step);
    };
    const setPlay = on => {
      playing = on; last = 0; acc = 0; cancelAnimationFrame(raf);
      $("#play").innerHTML = icon(on ? "pause" : "play");
      $("#play").setAttribute("aria-label", on ? "Pausar" : "Rolar");
      if (on) raf = requestAnimationFrame(step);
    };
    $("#play").onclick = () => setPlay(!playing);
    const setSpeed = v => { speed = Math.max(0, Math.min(SPEEDS.length - 1, v)); s.speed = speed; save(); toast(`Velocidade ${speed + 1} de ${SPEEDS.length}`); };
    $("#sDn").onclick = () => setSpeed(speed - 1);
    $("#sUp").onclick = () => setSpeed(speed + 1);
    draw();
    wantAwake = true; keepAwake(true);
    cleanup = () => { setPlay(false); wantAwake = false; keepAwake(false); document.body.classList.remove("no-tabs"); };
  }

  /* ---------- Afinador ---------- */
  function viewTuner(params) {
    const tid = params.get("t") || db.settings.lastTuning;
    const songId = params.get("s");
    let tuning = tuningById(tid);
    db.settings.lastTuning = tuning.id; save();
    const song = songId && songById(songId);
    let locked = null, done = new Set(), okSince = 0, silentSince = 0;
    view.innerHTML = `
      <header class="top"><h1>Afinador</h1></header>
      ${song ? `<a class="back-song" href="#/musica/${song.id}">${icon("back")} Voltar para ${esc(song.title)}</a>` : ""}
      <button class="tuner-pick" id="tp"></button>
      <div class="tuner" id="tu">
        <div class="readout"><div class="note" id="note">&nbsp;</div><div class="hint" id="hint">Toque uma corda</div><div class="hz" id="hz"></div></div>
        <div class="scale"><div class="zone"></div><div class="ticks">${Array.from({ length: 21 }, (_, i) => `<i class="${i === 10 ? "mid" : i % 5 === 0 ? "q" : ""}"></i>`).join("")}</div><div class="needle" id="needle"></div></div>
        <div class="scale-lbl"><span>−50</span><span>afinada</span><span>+50</span></div>
        <div id="micArea"></div>
        <div class="strings" id="strings"></div>
        <div class="tuner-foot"><span id="mode"></span><span>Lá = ${db.settings.a4} Hz</span></div>
      </div>`;
    const tu = $("#tu");
    const drawPick = () => { $("#tp").innerHTML = `<span class="grow"><span class="nm">${esc(tuning.name)}</span><br><span class="nt">${esc(tuningNotes(tuning))}</span></span>${icon("chev")}`; };
    const midis = () => tuning.notes.map(Tuner.parseNote);
    const flats = () => tuning.notes.some(n => /b/.test(n));
    const drawStrings = () => {
      const ms = midis();
      $("#strings").innerHTML = tuning.notes.map((n, i) => {
        const nm = Tuner.midiName(ms[i], flats());
        return `<div class="string ${locked === i ? "locked" : ""} ${done.has(i) ? "done" : ""}" data-i="${i}" style="--g:${(3.4 - i * 0.42).toFixed(2)}px">
          <span class="num">${6 - i}ª</span><button class="name" data-lock="${i}" style="border:0;background:transparent;text-align:left;padding:0;color:inherit" aria-label="Fixar na ${6 - i}ª corda">${esc(nm.name)}<sub>${nm.octave}</sub></button>
          <span class="wire"></span><span class="state">${done.has(i) ? icon("check") : ""}</span>
          <button class="play" data-play="${i}" aria-label="Ouvir ${esc(nm.name)}">${icon("sound")}</button></div>`;
      }).join("");
      $("#mode").textContent = locked === null ? "Detecta a corda sozinho" : `Fixado na ${6 - locked}ª corda · toque de novo para soltar`;
      $$("[data-lock]").forEach(b => b.onclick = () => { const i = +b.dataset.lock; locked = locked === i ? null : i; drawStrings(); });
      $$("[data-play]").forEach(b => b.onclick = () => Tuner.pluck(Tuner.freqOf(midis()[+b.dataset.play], db.settings.a4)));
    };
    drawPick(); drawStrings();
    $("#tp").onclick = () => pickTuning(tuning.id, id => {
      tuning = tuningById(id); db.settings.lastTuning = id; save(); locked = null; done.clear(); drawPick(); drawStrings();
    });
    const micArea = $("#micArea");
    const showStart = msg => {
      micArea.innerHTML = `<div class="mic-start"><button class="btn primary block" id="mic">${icon("mic")} Ligar microfone</button>${msg ? `<p class="offline-msg">${msg}</p>` : `<p class="muted" style="text-align:center;margin-top:10px">Ou toque no alto-falante de uma corda para ouvir a nota.</p>`}</div>`;
      $("#mic").onclick = startMic;
    };
    let lastActive = -1;
    const onPitch = p => {
      const now = performance.now();
      const rows = $$("#strings .string");
      if (!p) {
        if (!silentSince) silentSince = now;
        if (now - silentSince > 700) { if (tu.classList.contains("live")) $("#hint").textContent = "Toque uma corda"; tu.classList.remove("live", "close", "ok"); rows.forEach(r => r.classList.remove("active", "ok")); okSince = 0; }
        return;
      }
      silentSince = 0;
      const midi = Tuner.midiOf(p.freq, db.settings.a4);
      const ms = midis();
      let ti = locked;
      if (ti === null) {
        ti = 0;
        ms.forEach((m, i) => { if (Math.abs(midi - m) < Math.abs(midi - ms[ti])) ti = i; });
        if (lastActive >= 0 && ti !== lastActive && Math.abs(midi - ms[lastActive]) < Math.abs(midi - ms[ti]) + 0.35) ti = lastActive;
      }
      lastActive = ti;
      const cents = (midi - ms[ti]) * 100;
      const nm = Tuner.midiName(midi, flats());
      const ac = Math.abs(cents);
      const ok = ac <= 4, close = ac <= 15;
      tu.classList.add("live"); tu.classList.toggle("close", close && !ok); tu.classList.toggle("ok", ok);
      $("#note").innerHTML = `${esc(nm.name.replace(/[#b]/, ""))}${/[#b]/.test(nm.name) ? `<sup>${nm.name.includes("#") ? "♯" : "♭"}</sup>` : ""}<sub>${nm.octave}</sub>`;
      const target = Tuner.midiName(ms[ti], flats());
      $("#hint").textContent = ok ? "Afinada" : cents < 0 ? (ac > 40 ? "Aperte a corda" : "Aperte um pouco") : (ac > 40 ? "Afrouxe a corda" : "Afrouxe um pouco");
      $("#hz").textContent = `${p.freq.toFixed(1).replace(".", ",")} Hz · ${cents > 0 ? "+" : "−"}${Math.round(ac)} ¢ de ${target.name}${target.octave} (${6 - ti}ª)`;
      $("#needle").style.left = (50 + Math.max(-50, Math.min(50, cents))) + "%";
      rows.forEach(r => { const i = +r.dataset.i; r.classList.toggle("active", i === ti); r.classList.toggle("ok", i === ti && ok); });
      const row = rows.find(r => +r.dataset.i === ti);
      if (row) row.style.setProperty("--amp", Math.min(2.5, p.rms * 40).toFixed(2));
      if (ok) {
        if (!okSince) okSince = now;
        if (now - okSince > 700 && !done.has(ti)) { done.add(ti); if (navigator.vibrate) navigator.vibrate(30); drawStrings(); }
      } else okSince = 0;
    };
    async function startMic() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return showStart("Este navegador não libera o microfone aqui. Abra pelo app instalado (endereço https).");
      try {
        await Tuner.start(onPitch);
        micArea.innerHTML = "";
        wantAwake = true; keepAwake(true);
      } catch (e) {
        showStart(e && e.name === "NotAllowedError" ? "O microfone foi bloqueado. No iPhone: Ajustes › Safari › Microfone, e permita para este site." : "Não consegui ligar o microfone. Tente de novo.");
      }
    }
    if (Tuner.running) Tuner.stop();
    showStart();
    cleanup = () => { Tuner.stop(); wantAwake = false; keepAwake(false); };
  }

  /* ---------- Editor de afinação ---------- */
  function viewTuningEdit(id) {
    const existing = id && id !== "nova" ? db.tunings.find(t => t.id === id) : null;
    let notes = (existing ? existing.notes : BUILTIN[0].notes).map(Tuner.parseNote);
    const nameOf = m => { const n = Tuner.midiName(m, false); return n.name + n.octave; };
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="#/ajustes" aria-label="Voltar">${icon("back")}</a><h2>${existing ? "Editar afinação" : "Nova afinação"}</h2><button class="icon-btn fill" id="save" aria-label="Salvar">${icon("check")}</button></header>
      <div class="form">
        <label class="field"><span>Nome</span><input class="inp" id="nm" value="${esc(existing ? existing.name : "")}" placeholder="Ex.: Open G modal"></label>
        <div class="field"><span>Notas, da 6ª (grave) para a 1ª</span><div class="stepper" id="st"></div><small>Use + e − para subir ou descer meio tom em cada corda. Toque na nota para ouvir.</small></div>
        ${existing ? `<button class="btn danger block" id="del">${icon("trash")} Excluir afinação</button>` : ""}
      </div>`;
    const draw = () => {
      $("#st").innerHTML = notes.map((m, i) => { const n = Tuner.midiName(m, false); return `<div><button data-u="${i}" aria-label="Subir">${icon("plus")}</button><b data-p="${i}">${n.name}</b><small>${6 - i}ª · ${n.octave}</small><button data-d="${i}" aria-label="Descer">${icon("minus")}</button></div>`; }).join("");
      $$("[data-u]").forEach(b => b.onclick = () => { notes[+b.dataset.u]++; draw(); });
      $$("[data-d]").forEach(b => b.onclick = () => { notes[+b.dataset.d]--; draw(); });
      $$("[data-p]").forEach(b => b.onclick = () => Tuner.pluck(Tuner.freqOf(notes[+b.dataset.p], db.settings.a4)));
    };
    draw();
    $("#save").onclick = () => {
      const name = $("#nm").value.trim() || notes.map(m => Tuner.midiName(m, false).name).join(" ");
      if (existing) { existing.name = name; existing.notes = notes.map(nameOf); }
      else db.tunings.push({ id: "c-" + uid(), name, notes: notes.map(nameOf) });
      save(); toast("Afinação salva"); location.hash = "#/ajustes";
    };
    if (existing) $("#del").onclick = async () => {
      const n = db.songs.filter(s => s.tuning === existing.id).length;
      if (await confirmSheet("Excluir afinação?", n ? `${n} música(s) usam esta afinação e voltam para a Padrão.` : "Ela sai da sua lista.", "Excluir", true)) {
        db.songs.forEach(s => { if (s.tuning === existing.id) s.tuning = "padrao"; });
        db.tunings = db.tunings.filter(t => t !== existing); save(); location.hash = "#/ajustes";
      }
    };
  }

  /* ---------- Ajustes ---------- */
  function viewSettings() {
    const lb = db.settings.lastBackup;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    view.innerHTML = `
      <header class="top"><h1>Ajustes</h1></header>
      <h3 class="sec-h">Backup das músicas</h3>
      <div class="list">
        <button id="exp">${icon("down")}<span class="grow">Salvar backup<br><span class="sub">${lb ? "Último: " + new Date(lb).toLocaleDateString("pt-BR") : "Nunca salvo"} · ${db.songs.length} música(s)</span></span></button>
        <label style="cursor:pointer">${icon("up")}<span class="grow">Restaurar de um backup<br><span class="sub">Arquivo .json salvo antes</span></span><input type="file" id="imp" accept="application/json,.json" hidden></label>
      </div>
      <h3 class="sec-h">Afinações</h3>
      <div class="list">
        ${db.tunings.map(t => `<a href="#/afinacao/${t.id}"><span class="grow">${esc(t.name)}<br><span class="nt">${esc(tuningNotes(t))}</span></span>${icon("edit")}</a>`).join("")}
        <a href="#/afinacao/nova">${icon("plus")}<span class="grow">Criar afinação</span></a>
        <a href="#/afinador"><span class="grow">${BUILTIN.length} afinações prontas<br><span class="sub">${BUILTIN.slice(1, 6).map(t => t.name.replace(/ \(.+\)/, "")).join(", ")}…</span></span></a>
      </div>
      <h3 class="sec-h">Afinador</h3>
      <div class="list"><div><span class="grow">Lá central<br><span class="sub">Padrão 440 Hz</span></span>
        <div class="ctl"><button class="icon-btn" id="aDn" aria-label="Diminuir">${icon("minus")}</button><span class="lbl" id="a4">${db.settings.a4}</span><button class="icon-btn" id="aUp" aria-label="Aumentar">${icon("plus")}</button></div></div></div>
      ${standalone ? "" : `<h3 class="sec-h">Instalar no iPhone</h3>
      <div class="panel" style="margin-top:8px"><p style="margin:0">No Safari, toque em <b>Compartilhar</b> e depois <b>Adicionar à Tela de Início</b>. Instalado, ele abre sem internet e o iPhone não apaga suas músicas.</p></div>`}
      <p class="muted" style="margin:22px 4px">Suas músicas ficam só neste aparelho, sem conta e sem anúncio. Salve um backup de vez em quando e guarde no iCloud Drive.</p>`;
    $("#exp").onclick = async () => {
      const data = JSON.stringify({ app: "repertorio", v: 1, exportedAt: new Date().toISOString(), songs: db.songs, tunings: db.tunings, settings: db.settings }, null, 1);
      const name = `repertorio-${new Date().toISOString().slice(0, 10)}.json`;
      const file = new File([data], name, { type: "application/json" });
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: "Backup do repertório" });
        else { const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
        db.settings.lastBackup = Date.now(); save(); toast("Backup salvo"); viewSettings();
      } catch (e) { if (e && e.name !== "AbortError") toast("Não consegui salvar o backup"); }
    };
    $("#imp").onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      let data;
      try { data = JSON.parse(await file.text()); if (!Array.isArray(data.songs)) throw 0; }
      catch { return toast("Esse arquivo não é um backup do Repertório"); }
      const s = openSheet(`<h3>Restaurar backup</h3><p>${data.songs.length} música(s) no arquivo. Juntar mantém as suas e atualiza as repetidas.</p><div class="row"><button class="btn grow" data-r>Substituir tudo</button><button class="btn primary grow" data-m>Juntar</button></div>`);
      const finish = msg => { save(); s.close(); toast(msg); viewSettings(); };
      $("[data-m]", s.el).onclick = () => {
        let n = 0;
        data.songs.forEach(x => { const cur = songById(x.id); if (!cur) { db.songs.push(x); n++; } else if ((x.updatedAt || 0) > (cur.updatedAt || 0)) { Object.assign(cur, x); n++; } });
        (data.tunings || []).forEach(t => { if (!db.tunings.find(y => y.id === t.id)) db.tunings.push(t); });
        finish(`${n} música(s) trazidas`);
      };
      $("[data-r]", s.el).onclick = () => { db.songs = data.songs; db.tunings = data.tunings || []; finish("Backup restaurado"); };
    };
    const setA4 = v => { db.settings.a4 = Math.max(430, Math.min(450, v)); save(); $("#a4").textContent = db.settings.a4; };
    $("#aDn").onclick = () => setA4(db.settings.a4 - 1);
    $("#aUp").onclick = () => setA4(db.settings.a4 + 1);
  }

  /* ---------- rotas ---------- */
  function route() {
    if (cleanup) { try { cleanup(); } catch { } cleanup = null; }
    $("#sheet-root").innerHTML = "";
    const [path, qs] = (location.hash.slice(1) || "/").split("?");
    const params = new URLSearchParams(qs || "");
    const parts = path.split("/").filter(Boolean);
    let tab = "lib";
    document.body.classList.toggle("no-tabs", ["editar", "nova", "buscar", "afinacao"].includes(parts[0]));
    if (parts[0] === "musica") viewSong(parts[1]);
    else if (parts[0] === "editar") viewEdit(parts[1]);
    else if (parts[0] === "nova") viewEdit(null);
    else if (parts[0] === "buscar") viewSearch(params);
    else if (parts[0] === "afinador") { tab = "tuner"; viewTuner(params); }
    else if (parts[0] === "afinacao") { tab = "settings"; viewTuningEdit(parts[1]); }
    else if (parts[0] === "ajustes") { tab = "settings"; viewSettings(); }
    else viewLibrary();
    $$("#tabbar a").forEach(a => a.toggleAttribute("aria-current", false));
    const cur = $(`#tabbar a[data-tab="${tab}"]`); if (cur) cur.setAttribute("aria-current", "page");
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  window.addEventListener("online", () => { if (!location.hash || location.hash === "#/") route(); });
  window.addEventListener("offline", () => { if (!location.hash || location.hash === "#/") route(); });
  route();

  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});

  // exposto para testes
  window.__rep = { parsePasted, renderSheet, trChord, trKey, isChordLine };
})();
