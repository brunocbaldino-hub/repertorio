// Repertório — violão de nylon, música brasileira. Offline; dados só no aparelho.
(function () {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const icon = id => `<svg><use href="#i-${id}"/></svg>`;
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

  /* ---------- afinações ---------- */
  // offset em cents (ex.: Caymmi em "O Mar", ¾ de tom abaixo)
  const BUILTIN = [
    { id: "padrao", g: "Básicas", name: "Padrão", notes: ["E2", "A2", "D3", "G3", "B3", "E4"] },
    { id: "meio-tom", g: "Básicas", name: "Meio tom abaixo", notes: ["Eb2", "Ab2", "Db3", "Gb3", "Bb3", "Eb4"] },
    { id: "um-tom", g: "Básicas", name: "Um tom abaixo", notes: ["D2", "G2", "C3", "F3", "A3", "D4"] },
    { id: "drop-d", g: "Básicas", name: "Drop D (6ª em Ré)", notes: ["D2", "A2", "D3", "G3", "B3", "E4"] },
    { id: "double-drop-d", g: "Básicas", name: "Double Drop D", notes: ["D2", "A2", "D3", "G3", "B3", "D4"] },
    { id: "dadgad", g: "Básicas", name: "DADGAD", notes: ["D2", "A2", "D3", "G3", "A3", "D4"] },
    { id: "drop-c", g: "Básicas", name: "Drop C", notes: ["C2", "G2", "C3", "F3", "A3", "D4"] },
    { id: "jb-tabua", g: "Do jeito deles", name: "Jorge Ben · fase Tábua de Esmeralda", notes: ["Eb2", "Ab2", "Db3", "Gb3", "Bb3", "Eb4"],
      src: "Meio tom abaixo em todas as cordas, segundo análises de “Zumbi” (1974) e cifras de “Fio Maravilha”. Tirado de ouvido por terceiros, não é declaração dele." },
    { id: "jb-gravata", g: "Do jeito deles", name: "Jorge Ben · O Homem da Gravata Florida", notes: ["Db2", "Ab2", "Db3", "Gb3", "Bb3", "Eb4"],
      src: "Meio tom abaixo e a 6ª corda mais um tom abaixo, segundo uma vídeo-aula que tirou de ouvido. É estimativa." },
    { id: "caymmi-mar", g: "Do jeito deles", name: "Caymmi · O Mar", notes: ["E2", "A2", "D3", "G3", "B3", "E4"], offset: -150,
      src: "Padrão, mas tudo ¾ de tom abaixo, segundo o artigo acadêmico “O Sublime Mar de Caymmi”. Fonte única, vale para essa gravação." },
    { id: "open-g", g: "Abertas (raiz caipira)", name: "Rio Abaixo · Sol aberto", notes: ["D2", "G2", "D3", "G3", "B3", "D4"] },
    { id: "open-d", g: "Abertas (raiz caipira)", name: "Cebolão em Ré · Ré aberto", notes: ["D2", "A2", "D3", "F#3", "A3", "D4"] },
    { id: "open-e", g: "Abertas (raiz caipira)", name: "Cebolão em Mi · Mi aberto", notes: ["E2", "B2", "E3", "G#3", "B3", "E4"] },
    { id: "open-c", g: "Abertas (raiz caipira)", name: "Dó aberto", notes: ["C2", "G2", "C3", "G3", "C4", "E4"] },
    { id: "open-dm", g: "Abertas (raiz caipira)", name: "Ré menor aberto", notes: ["D2", "A2", "D3", "F3", "A3", "D4"] }
  ];
  const STD = [40, 45, 50, 55, 59, 64];
  const noteLabel = n => n.replace(/-?\d$/, "");
  const offLabel = t => t.offset ? (t.offset === -150 ? " −¾ tom" : ` ${t.offset > 0 ? "+" : "−"}${Math.abs(t.offset)}¢`) : "";
  const tuningNotes = t => t.notes.map(noteLabel).join(" ") + offLabel(t);
  const shortName = t => t.name.replace(/ \(.+\)/, "");
  function tdots(t, lg) {
    const off = (t.offset || 0) / 100;
    return `<span class="tdots${lg ? " lg" : ""}" aria-hidden="true">${t.notes.map((n, i) => `<i class="${Math.abs(Tuner.parseNote(n) + off - STD[i]) > 0.01 ? "alt" : ""}"></i>`).join("")}</span>`;
  }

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
  const allTunings = () => BUILTIN.concat(db.tunings.map(t => ({ ...t, g: "Suas afinações" })));
  const tuningById = id => allTunings().find(t => t.id === id) || BUILTIN[0];
  const songById = id => db.songs.find(s => s.id === id);

  if (!db.seeded) {
    db.seeded = true;
    db.songs.push({
      id: uid(), title: "Exemplo: como a cifra aparece", artist: "Pode apagar esta", tuning: "drop-d", capo: 0, key: "D",
      status: "quero", notes: "Toque na afinação acima para abrir o afinador já nela.",
      body: "[Intro] D  G/D  A7sus4  D\n\n[Primeira parte]\nD                 G/D\n  aqui vai a letra da música\nA7sus4            D\n  com os acordes em cima\n\n[Refrão]\nBm        G        D      A\n  cole a cifra do jeito que você toca",
      mine: "", createdAt: Date.now(), updatedAt: Date.now(), opened: 0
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
    if (FLAT_KEYS.has(trNote(m[1], semi, true) + (minor ? "m" : ""))) root = trNote(m[1], semi, true);
    return root + m[2];
  }
  function prefersFlats(song, semi) {
    if (!song.key) return null;
    const m = /^([A-G](?:#|b)?)(m(?!aj))?/.exec(trKey(song.key, semi));
    return m ? FLAT_KEYS.has(m[1] + (m[2] || "")) || m[1].includes("b") : null;
  }
  function chordLineHTML(line, semi, flats) {
    let out = "", cursor = 0;
    const re = /\S+/g; let m;
    while ((m = re.exec(line))) {
      const tok = m[0], chord = isChordTok(tok);
      const t = chord ? trChord(tok, semi, flats) : tok;
      const col = Math.max(m.index, cursor ? cursor + 1 : m.index);
      out += " ".repeat(Math.max(0, col - cursor));
      out += chord ? `<span class="ch">${esc(t)}</span>` : esc(t);
      cursor = col + t.length;
    }
    return out;
  }
  // acorde em cima da sílaba (estilo songbook), em fonte normal; tablatura continua alinhada
  function chordsOf(line, semi, flats) {
    const out = []; const re = /\S+/g; let m;
    while ((m = re.exec(line))) out.push({ col: m.index, tok: isChordTok(m[0]) ? trChord(m[0], semi, flats) : m[0], chord: isChordTok(m[0]) });
    return out;
  }
  function chordRow(line, semi, flats) {
    return `<div class="crow">${chordsOf(line, semi, flats).map(c => c.chord ? `<span class="c">${esc(c.tok)}</span>` : `<span class="cx">${esc(c.tok)}</span>`).join("")}</div>`;
  }
  function pairHTML(cline, lyric, semi, flats) {
    const cs = chordsOf(cline, semi, flats).filter(c => c.chord);
    const segs = [];
    if (!cs.length || cs[0].col > 0) segs.push({ c: "", w: lyric.slice(0, cs.length ? cs[0].col : undefined) });
    cs.forEach((c, i) => segs.push({ c: c.tok, w: lyric.slice(c.col, i + 1 < cs.length ? cs[i + 1].col : undefined) }));
    return `<div class="pair">${segs.map(g => {
      const w = g.w.replace(/^ +/, m => "\u00a0".repeat(m.length));
      const midWord = /\S$/.test(g.w) ? " mid" : "";
      return `<span class="sg${midWord}"><span class="c">${esc(g.c) || "\u00a0"}</span><span class="w">${esc(w) || "\u00a0"}</span></span>`;
    }).join("")}</div>`;
  }
  function renderSheet(body, semi, flats) {
    const lines = String(body || "").replace(/\r/g, "").split("\n");
    const isPlainLyric = l => l && l.trim() && !isChordLine(l) && !isTabLine(l) && !/^\s*\[/.test(l);
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) { out.push(`<div class="gap"></div>`); continue; }
      const sec = /^(\s*\[[^\]]+\])(.*)$/.exec(line);
      if (sec) {
        const label = esc(sec[1].trim().replace(/^\[|\]$/g, ""));
        if (!sec[2].trim()) { out.push(`<div class="sec">${label}</div>`); continue; }
        if (isChordLine(sec[2])) { out.push(`<div class="sec">${label}</div>${chordRow(sec[2], semi, flats)}`); continue; }
      }
      if (isTabLine(line)) {
        const tab = [line];
        while (i + 1 < lines.length && isTabLine(lines[i + 1])) tab.push(lines[++i]);
        out.push(`<pre class="tab">${esc(tab.join("\n"))}</pre>`); continue;
      }
      if (isChordLine(line)) {
        if (isPlainLyric(lines[i + 1])) { out.push(pairHTML(line, lines[++i], semi, flats)); continue; }
        out.push(chordRow(line, semi, flats)); continue;
      }
      out.push(`<div class="lyr">${esc(line.trim())}</div>`);
    }
    return out.join("");
  }
  const looksLikeCifra = text => String(text || "").split("\n").filter(isChordLine).length >= 2;

  // limpa o texto copiado do site e extrai tom, capo, afinação, título e artista
  const JUNK = /^\s*(composi[cç][aã]o de|colabora[cç][aã]o e revis[aã]o|cifra:|vers[aã]o:|exibir|ver mais|tablatura|imprimir|mais acessadas|v[ií]deo aula)/i;
  function parsePasted(text, known) {
    const out = { body: "", key: "", capo: 0, tuning: null, title: "", artist: "" };
    const kt = norm(known && known.title), ka = norm(known && known.artist);
    const keep = [];
    for (const raw of String(text || "").replace(/\r/g, "").replace(/\u00a0/g, " ").split("\n")) {
      const l = raw.replace(/\s+$/, "");
      let m;
      if (!out.key && (m = /^\s*tom:\s*([A-G](?:#|b)?m?\S*)/i.exec(l))) { out.key = m[1]; continue; }
      if ((m = /capotraste\s*(?:na|no)?\s*(\d{1,2})/i.exec(l)) && l.length < 60) { out.capo = +m[1]; continue; }
      if ((m = /^\s*afina[cç][aã]o:\s*(.+)$/i.exec(l))) {
        const pcs = m[1].trim().split(/\s+/).join(" ").toLowerCase();
        const match = allTunings().find(t => t.notes.map(noteLabel).join(" ").toLowerCase() === pcs);
        if (match) out.tuning = match.id;
        continue;
      }
      if (JUNK.test(l)) continue;
      if (keep.length < 4 && (kt && norm(l) === kt || ka && norm(l) === ka)) continue;
      keep.push(l);
    }
    while (keep.length && !keep[0].trim()) keep.shift();
    while (keep.length && !keep[keep.length - 1].trim()) keep.pop();
    const head = l => l && l.trim() && l.trim().length < 50 && !isChordLine(l) && !/^\s*\[/.test(l) && !isTabLine(l);
    if (!known && head(keep[0]) && head(keep[1]) && keep.length > 2 && !keep[2].trim()) {
      out.title = keep[0].trim(); out.artist = keep[1].trim(); keep.splice(0, 3);
      while (keep.length && !keep[0].trim()) keep.shift();
    }
    out.body = keep.join("\n").replace(/\n{3,}/g, "\n\n");
    return out;
  }

  /* ---------- busca online (Cifra Club, busca pública por JSONP) ---------- */
  let jsonpN = 0;
  function ccSearch(q) {
    return new Promise((resolve, reject) => {
      const cb = "__cc" + (++jsonpN);
      const s = document.createElement("script");
      const done = () => { delete window[cb]; s.remove(); clearTimeout(t); };
      const t = setTimeout(() => { done(); reject(new Error("timeout")); }, 7000);
      window[cb] = data => { done(); resolve(((data && data.response && data.response.docs) || [])); };
      s.onerror = () => { done(); reject(new Error("rede")); };
      s.src = "https://solr.sscdn.co/cc/h2/?q=" + encodeURIComponent(q) + "&callback=" + cb;
      document.head.appendChild(s);
    });
  }
  const ccUrl = d => `https://www.cifraclub.com.br/${d.d}/${d.u}/`;
  const PKEY = "repertorio.pending";
  const getPending = () => { try { const p = JSON.parse(localStorage.getItem(PKEY) || "null"); return p && Date.now() - p.at < 3 * 3600e3 ? p : null; } catch { return null; } };
  const setPending = p => p ? localStorage.setItem(PKEY, JSON.stringify(p)) : localStorage.removeItem(PKEY);

  /* ---------- discos ---------- */
  const ALBUMS = window.ALBUMS || [];
  const albumById = id => ALBUMS.find(a => a.id === id);
  const spotifyUrl = q => "https://open.spotify.com/search/" + encodeURIComponent(q);
  const hasCifra = s => looksLikeCifra(s.body) || looksLikeCifra(s.mine);
  function coverHTML(a, big) {
    const [c1, c2, c3, ink] = a.colors;
    return `<div class="disc${big ? " big" : ""}" style="--c1:${c1};--c2:${c2};--c3:${c3};--ink:${ink}"><span class="disc-t">${esc(a.title)}</span><span class="disc-a">${esc(a.artist)} · ${a.year}</span></div>`;
  }
  function trackSong(a, t) {
    return db.songs.find(s => s.album === a.id && s.track === t.n) || db.songs.find(s => norm(s.title) === norm(t.title) && norm(s.artist).startsWith(norm(a.artist)));
  }
  function openTrack(a, t) {
    let s = trackSong(a, t);
    if (!s) {
      const now = Date.now();
      s = { id: uid(), title: t.title, artist: a.artist, album: a.id, track: t.n, tuning: t.tuning || a.tuning || "padrao", capo: 0, key: "", status: "quero",
        body: "", mine: "", notes: "", createdAt: now, updatedAt: now, opened: now, transpose: 0 };
      db.songs.push(s); save();
    } else if (!s.album) { s.album = a.id; s.track = t.n; save(); }
    location.hash = "#/musica/" + s.id;
  }
  function setTheme(albumId) {
    const a = albumId && albumById(albumId);
    const st = document.documentElement.style;
    if (a) { st.setProperty("--red", a.accent); st.setProperty("--red-2", a.chord); st.setProperty("--chord", a.chord); st.setProperty("--bg", a.bg); }
    else ["--red", "--red-2", "--chord", "--bg"].forEach(v => st.removeProperty(v));
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = a ? a.bg : "#150d17";
  }

  /* ---------- UI helpers ---------- */
  const view = $("#view");
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2600);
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
    const list = allTunings();
    const groups = [...new Set(list.map(t => t.g))];
    const s = openSheet(`<h3>Afinação</h3>${groups.map(g => `<div class="grp">${esc(g)}</div><div class="opts" role="listbox">${list.filter(t => t.g === g).map(t =>
      `<button class="opt" role="option" data-id="${t.id}" aria-selected="${t.id === current}">${tdots(t)}<span class="grow"><span class="nm">${esc(t.name)}</span><br><span class="nt">${esc(tuningNotes(t))}</span></span></button>`).join("")}</div>`).join("")}
      <a class="btn block" href="#/afinacao/nova" style="margin-top:16px">${icon("plus")} Criar afinação</a>`);
    $$(".opt", s.el).forEach(b => b.onclick = () => { s.close(); onPick(b.dataset.id); });
    $("a", s.el).onclick = () => s.close();
  }
  let wakeLock = null, wantAwake = false;
  async function keepAwake(on) {
    try {
      if (on && "wakeLock" in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => { wakeLock = null; }); }
      if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch { /* sem suporte */ }
  }
  async function readClipboard() {
    try { if (navigator.clipboard && navigator.clipboard.readText) return await navigator.clipboard.readText(); } catch { }
    return null;
  }
  const STATUS = { tocando: "Tocando", aprendendo: "Aprendendo", quero: "Quero tocar" };
  let cleanup = null, draft = null;

  /* ---------- importar do site em 1 toque ---------- */
  function openOnline(doc, songId) {
    const saved = songId ? null : db.songs.find(s => norm(s.title) === norm(doc.m) && norm(s.artist) === norm(doc.a));
    const s = openSheet(`<h3>${esc(doc.m)}</h3><p>${esc(doc.a)}${saved ? " · já está no seu repertório" : ""}</p>
      <ol class="steps"><li>Abra a cifra no Cifra Club ou em outro site.</li><li>No site, toque e segure no começo da cifra, arraste até o fim e toque em <b>Copiar</b>.</li><li>Volte para o app: ele traz a cifra com um toque.</li></ol>
      <div class="row">${saved ? `<a class="btn grow" href="#/musica/${saved.id}">Ver a minha</a>` : ""}<button class="btn primary grow" data-open>Abrir no Cifra Club</button></div>
      <button class="btn block" data-other style="margin-top:10px">${icon("search")} Procurar em outros sites</button>`);
    const go = url => {
      setPending({ title: doc.m, artist: doc.a, url, at: Date.now(), songId: songId || null });
      s.close();
      window.open(url, "_blank");
      const h = location.hash; if (!h || h === "#/" || h.startsWith("#/buscar")) viewLibrary();
    };
    $("[data-open]", s.el).onclick = () => go(ccUrl(doc));
    $("[data-other]", s.el).onclick = () => go("https://www.google.com/search?q=" + encodeURIComponent(`cifra ${doc.m} ${doc.a} -cifraclub`));
    const a = $("a", s.el); if (a) a.onclick = () => s.close();
  }
  async function importPending(p) {
    const text = await readClipboard();
    if (text == null) {
      draft = { title: p.title, artist: p.artist, source: p.url };
      location.hash = "#/nova";
      return toast("Toque e segure na caixa da cifra e escolha Colar");
    }
    if (!looksLikeCifra(text)) return toast("O que está copiado não parece uma cifra. Copie o texto da cifra e tente de novo.");
    const x = parsePasted(text, p);
    const now = Date.now();
    const existing = p.songId && songById(p.songId);
    if (existing) {
      Object.assign(existing, { body: x.body, key: x.key || existing.key, capo: x.capo || existing.capo, source: p.url, updatedAt: now, view: "body" });
      if (x.tuning) existing.tuning = x.tuning;
      save(); setPending(null); $("#sheet-root").innerHTML = "";
      toast("Cifra trazida");
      if (location.hash === "#/musica/" + existing.id) route(); else location.hash = "#/musica/" + existing.id;
      return;
    }
    const song = { id: uid(), title: p.title, artist: p.artist, tuning: x.tuning || "padrao", capo: x.capo, key: x.key, status: "aprendendo",
      body: x.body, mine: "", notes: "", source: p.url, createdAt: now, updatedAt: now, opened: now, transpose: 0 };
    db.songs.push(song); save(); setPending(null);
    $("#sheet-root").innerHTML = "";
    toast("Cifra salva no seu repertório");
    location.hash = "#/musica/" + song.id;
  }
  function offerImport() {
    const p = getPending();
    if (!p || $("#sheet-root").innerHTML) return;
    const s = openSheet(`<h3>Trazer a cifra de ${esc(p.title)}?</h3><p>Se você já copiou a cifra no site, um toque e ela fica salva, inclusive offline.</p>
      <div class="row"><button class="btn grow" data-x>Ainda não</button><button class="btn primary grow" data-go>Trazer cifra</button></div>`);
    $("[data-x]", s.el).onclick = s.close;
    $("[data-go]", s.el).onclick = () => importPending(p);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (wantAwake) keepAwake(true);
    if (getPending()) setTimeout(offerImport, 250);
  });

  /* ---------- Repertório ---------- */
  const libState = { q: "", filter: "all" };
  let searchTimer = 0, searchSeq = 0;
  function viewLibrary() {
    const used = [...new Set(db.songs.map(s => s.tuning || "padrao"))].map(tuningById);
    const backupOld = db.songs.length > 3 && (!db.settings.lastBackup || Date.now() - db.settings.lastBackup > 14 * 864e5);
    const p = getPending();
    view.innerHTML = `
      <header class="top"><h1>repertório</h1><span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span></header>
      ${p ? `<div class="import-card"><span class="grow"><div class="t">Trazer a cifra de ${esc(p.title)}</div><div class="s">Copiou no site? Um toque e salva.</div></span><button class="btn primary small" id="impGo">Trazer</button><button class="x" id="impX" aria-label="Descartar"><svg style="transform:rotate(45deg)"><use href="#i-plus"/></svg></button></div>` : ""}
      ${ALBUMS.length ? `<div class="discs">${ALBUMS.map(a => `<a href="#/disco/${a.id}" class="disc-link" aria-label="${esc(a.title)}">${coverHTML(a)}</a>`).join("")}</div>` : ""}
      <label class="search">${icon("search")}<input id="q" type="search" enterkeyhint="search" placeholder="Música ou artista" value="${esc(libState.q)}" autocomplete="off"></label>
      <div class="chips" id="chips">
        <button class="chip" data-f="all">Todas · ${db.songs.length}</button>
        ${Object.entries(STATUS).map(([k, v]) => `<button class="chip" data-f="st:${k}">${v}</button>`).join("")}
        ${used.length > 1 ? used.map(t => `<button class="chip" data-f="tu:${t.id}">${esc(shortName(t))}</button>`).join("") : ""}
      </div>
      <div class="sort" id="sort"><button data-s="az">A–Z</button><button data-s="artist">Artista</button><button data-s="tuning">Afinação</button><button data-s="recent">Recentes</button></div>
      <div id="list"></div>
      <div id="online"></div>
      ${backupOld ? `<a class="notice" href="#/ajustes">${icon("down")}<span>Faz tempo que você não salva um <b>backup</b>. Toque para salvar.</span></a>` : ""}
      <button class="fab" id="add" aria-label="Adicionar música">${icon("plus")}</button>`;
    if (p) {
      $("#impGo").onclick = () => importPending(p);
      $("#impX").onclick = () => { setPending(null); viewLibrary(); };
    }
    const byTitle = (a, b) => a.title.localeCompare(b.title, "pt-BR");
    const row = s => {
      const t = tuningById(s.tuning);
      return `<li><a href="#/musica/${s.id}"><span class="st ${s.status || "quero"}" title="${STATUS[s.status] || ""}"></span><span class="meta"><div class="t">${esc(s.title)}${s.mine && looksLikeCifra(s.mine) ? `<span class="mine-mark">minha versão</span>` : !hasCifra(s) ? `<span class="mine-mark" style="color:var(--text-3)">sem cifra</span>` : ""}</div><div class="a">${esc(s.artist || "Sem artista")}${s.capo ? ` · capo ${s.capo}` : ""}${t.id !== "padrao" ? ` · ${esc(shortName(t))}` : ""}</div></span>${tdots(t)}</a></li>`;
    };
    const draw = () => {
      $$("#chips .chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.f === libState.filter));
      $$("#sort button").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === db.settings.sort));
      const q = norm(libState.q), sort = db.settings.sort;
      let list = db.songs.filter(s => {
        if (q && !norm(s.title + " " + s.artist + " " + (s.notes || "")).includes(q)) return false;
        const f = libState.filter;
        if (f.startsWith("st:") && s.status !== f.slice(3)) return false;
        if (f.startsWith("tu:") && (s.tuning || "padrao") !== f.slice(3)) return false;
        return true;
      });
      let html = "";
      if (!db.songs.length) {
        html = `<div class="empty"><span class="dots3"><i></i><i></i><i></i></span><h3>Seu repertório começa aqui</h3><p>Escreva o nome de uma música na busca: o app procura a cifra para você.</p></div>`;
      } else if (!list.length) {
        html = q ? "" : `<p class="muted" style="margin-top:24px">Nenhuma música neste filtro.</p>`;
      } else if (sort === "tuning" || sort === "artist") {
        const keyOf = s => sort === "tuning" ? (s.tuning || "padrao") : (s.artist || "Sem artista");
        const groups = {};
        list.forEach(s => (groups[keyOf(s)] ||= []).push(s));
        const order = sort === "tuning" ? allTunings().map(t => t.id).filter(id => groups[id]) : Object.keys(groups).sort((a, b) => a.localeCompare(b, "pt-BR"));
        html = order.map(k => {
          const t = sort === "tuning" ? tuningById(k) : null;
          return `<div class="group-h">${t ? tdots(t) : ""}<span>${esc(t ? t.name : k)}</span>${t ? `<span class="nt">${esc(tuningNotes(t))}</span>` : `<span class="nt">${groups[k].length}</span>`}</div><ul class="songs">${groups[k].sort(byTitle).map(row).join("")}</ul>`;
        }).join("");
      } else {
        list.sort(sort === "recent" ? (a, b) => (b.opened || b.updatedAt) - (a.opened || a.updatedAt) : byTitle);
        html = `<ul class="songs">${list.map(row).join("")}</ul>`;
      }
      $("#list").innerHTML = html;
      drawOnline();
    };
    const drawOnline = () => {
      const box = $("#online"), q = libState.q.trim();
      clearTimeout(searchTimer);
      if (q.length < 3) { box.innerHTML = ""; return; }
      if (!navigator.onLine) { box.innerHTML = `<div class="online-h">Sem internet: buscando só nas suas músicas.</div>`; return; }
      box.innerHTML = `<div class="online-h loading"><span class="live"></span>Procurando cifras de “${esc(q)}”…</div>`;
      const seq = ++searchSeq;
      searchTimer = setTimeout(async () => {
        try {
          const docs = (await ccSearch(q)).filter(d => d.t === "2" && d.d && d.u).slice(0, 12);
          if (seq !== searchSeq) return;
          if (!docs.length) { box.innerHTML = `<div class="online-h"><span class="live"></span>Nenhuma cifra encontrada online.</div>`; return; }
          box.innerHTML = `<div class="online-h"><span class="live"></span>Cifras online</div><ul class="songs">${docs.map((d, i) =>
            `<li><button data-i="${i}"><span class="meta"><div class="t">${esc(d.m)}</div><div class="a">${esc(d.a)}</div></span><span class="go">${icon("down")}</span></button></li>`).join("")}</ul>`;
          $$("#online [data-i]").forEach(b => b.onclick = () => openOnline(docs[+b.dataset.i]));
        } catch {
          if (seq === searchSeq) box.innerHTML = `<div class="online-h"><span class="live"></span>A busca online não respondeu. Tente de novo.</div>`;
        }
      }, 380);
    };
    $("#q").oninput = e => { libState.q = e.target.value; draw(); };
    $$("#chips .chip").forEach(c => c.onclick = () => { libState.filter = libState.filter === c.dataset.f ? "all" : c.dataset.f; draw(); });
    $$("#sort button").forEach(b => b.onclick = () => { db.settings.sort = b.dataset.s; save(); draw(); });
    $("#add").onclick = addMenu;
    draw();
  }
  function addMenu() {
    const s = openSheet(`<h3>Adicionar música</h3><div class="opts">
      <button class="opt" data-a="search">${icon("search")}<span class="grow"><span class="nm">Buscar a cifra</span><br><span class="src">Escreva o nome e o app procura</span></span></button>
      <button class="opt" data-a="paste">${icon("down")}<span class="grow"><span class="nm">Colar cifra copiada</span><br><span class="src">Tom e capotraste vêm sozinhos</span></span></button>
      <button class="opt" data-a="blank">${icon("edit")}<span class="grow"><span class="nm">Escrever do zero</span><br><span class="src">Uma música sua ou tirada de ouvido</span></span></button></div>`);
    $$(".opt", s.el).forEach(b => b.onclick = () => {
      s.close();
      if (b.dataset.a === "search") { const q = $("#q"); if (q) { q.focus(); q.scrollIntoView({ block: "center" }); } }
      else { draft = b.dataset.a === "paste" ? { paste: true } : null; location.hash = "#/nova"; }
    });
  }

  /* ---------- Editar / nova ---------- */
  function viewEdit(id, params) {
    const s = id ? songById(id) : null;
    if (id && !s) return (location.hash = "#/");
    const ver = s && params.get("v") === "mine" ? "mine" : "body";
    const d = s ? { ...s } : { title: "", artist: "", tuning: "padrao", capo: 0, key: "", status: "aprendendo", body: "", mine: "", notes: "" };
    if (!s && draft) { d.title = draft.title || ""; d.artist = draft.artist || ""; d.source = draft.source || ""; }
    const text = ver === "mine" ? (d.mine || d.body) : d.body;
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="${s ? "#/musica/" + s.id : "#/"}" aria-label="Cancelar">${icon("back")}</a><h2>${s ? (ver === "mine" ? "Minha versão" : "Editar música") : "Nova música"}</h2><button class="icon-btn fill" id="save" aria-label="Salvar">${icon("check")}</button></header>
      <form class="form" id="f" autocomplete="off">
        <label class="field"><span>Música</span><input class="inp" name="title" required value="${esc(d.title)}" placeholder="Nome da música"></label>
        <label class="field"><span>Artista</span><input class="inp" name="artist" value="${esc(d.artist)}" placeholder="Quem compôs ou gravou"></label>
        <div class="field"><span>Afinação</span><button type="button" class="tuner-pick" id="tp" style="margin:0"></button></div>
        <div class="two">
          <label class="field"><span>Capotraste</span><select class="inp" name="capo"><option value="0">Sem capo</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${+d.capo === i + 1 ? "selected" : ""}>${i + 1}ª casa</option>`).join("")}</select></label>
          <label class="field"><span>Tom</span><input class="inp" name="key" value="${esc(d.key)}" placeholder="Ex.: G, Am"></label>
        </div>
        <div class="field"><span>Situação</span><div class="seg" id="st">${Object.entries(STATUS).map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join("")}</div></div>
        <label class="field"><span class="row"><span class="grow">${ver === "mine" ? "Minha versão da cifra" : "Cifra"}</span><button type="button" class="btn small" id="pasteBtn">${icon("down")} Colar</button></span>
          <textarea class="inp" name="body" spellcheck="false" autocapitalize="off" placeholder="Acordes em cima, letra embaixo.&#10;[Refrão] marca as partes.">${esc(text)}</textarea>
          <small>${ver === "mine" ? "Mude acordes, corte partes, anote a batida. A original continua guardada." : "Acordes em cima da letra, como nas revistinhas de cifra."}</small></label>
        <label class="field"><span>Observações</span><textarea class="inp" name="notes" style="font-family:var(--ui);min-height:90px;white-space:pre-wrap" placeholder="Batida, dedilhado, onde entra a levada…">${esc(d.notes)}</textarea></label>
        ${s && ver === "mine" && s.mine ? `<button type="button" class="btn danger block" id="delMine">${icon("trash")} Apagar minha versão</button>` : ""}
        ${s && ver !== "mine" ? `<button type="button" class="btn danger block" id="del">${icon("trash")} Excluir música</button>` : ""}
      </form>`;
    const f = $("#f");
    let tuning = d.tuning || "padrao", status = d.status || "aprendendo";
    const drawTp = () => { const t = tuningById(tuning); $("#tp").innerHTML = `${tdots(t)}<span class="grow"><span class="nm">${esc(t.name)}</span><br><span class="nt">${esc(tuningNotes(t))}</span></span>${icon("chev")}`; };
    const drawSt = () => $$("#st button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === status));
    drawTp(); drawSt();
    $("#tp").onclick = () => pickTuning(tuning, id => { tuning = id; drawTp(); });
    $$("#st button").forEach(b => b.onclick = () => { status = b.dataset.v; drawSt(); });
    const applyPaste = text => {
      if (!text || !text.trim()) return toast("Nada copiado ainda");
      if (!looksLikeCifra(text)) return toast("O que está copiado não parece uma cifra. Copie a cifra no site e tente de novo.");
      const p = parsePasted(text, f.title.value.trim() ? { title: f.title.value, artist: f.artist.value } : null);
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
      if (t && looksLikeCifra(t)) { e.preventDefault(); applyPaste(t); }
    });
    if (draft && draft.paste) setTimeout(() => $("#pasteBtn").click(), 50);
    draft = null;
    $("#save").onclick = () => {
      const title = f.title.value.trim();
      if (!title) { f.title.focus(); return toast("Dê um nome para a música"); }
      const now = Date.now();
      const data = { title, artist: f.artist.value.trim(), tuning, capo: +f.capo.value, key: f.key.value.trim(), status, notes: f.notes.value.trim(), updatedAt: now };
      const txt = f.body.value.replace(/\s+$/, "");
      let target = s;
      if (s) { Object.assign(s, data); if (ver === "mine") { s.mine = txt; s.view = "mine"; } else s.body = txt; }
      else { target = { id: uid(), createdAt: now, opened: now, transpose: 0, mine: "", body: txt, source: d.source || "", ...data }; db.songs.push(target); }
      save(); toast(ver === "mine" ? "Sua versão foi salva" : "Música salva");
      location.hash = "#/musica/" + target.id;
    };
    f.onsubmit = e => { e.preventDefault(); $("#save").click(); };
    if ($("#del")) $("#del").onclick = async () => {
      if (await confirmSheet("Excluir música?", `“${s.title}” sai do seu repertório neste aparelho, com a original e a sua versão.`, "Excluir", true)) {
        db.songs = db.songs.filter(x => x !== s); save(); toast("Música excluída"); location.hash = "#/";
      }
    };
    if ($("#delMine")) $("#delMine").onclick = async () => {
      if (await confirmSheet("Apagar sua versão?", "A cifra original continua guardada.", "Apagar", true)) {
        s.mine = ""; s.view = "body"; save(); location.hash = "#/musica/" + s.id;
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
    let ver = s.mine && s.view !== "body" ? "mine" : "body";
    const t = tuningById(s.tuning);
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="#/" aria-label="Voltar">${icon("back")}</a><span class="grow"></span><a class="icon-btn" id="editBtn" href="#" aria-label="Editar">${icon("edit")}</a></header>
      <div class="cover">
        ${s.album && albumById(s.album) ? `<a class="from-album" href="#/disco/${s.album}">Faixa ${s.track} · ${esc(albumById(s.album).title)} (${albumById(s.album).year})</a>` : ""}
        <h1>${esc(s.title)}</h1><p class="by">${esc(s.artist || "Sem artista")}</p>
        <div class="facts">
          <a class="fact ${t.id !== "padrao" ? "tuning" : ""}" href="#/afinador?t=${t.id}&s=${s.id}">${tdots(t)}<span><b>${esc(shortName(t))}</b></span>${icon("tuner")}</a>
          ${s.capo ? `<span class="fact">Capo <b>${s.capo}ª</b></span>` : ""}
          <a class="fact" href="${spotifyUrl(s.title + " " + (s.artist || ""))}" target="_blank" rel="noopener">${icon("sound")}<b>Ouvir</b></a>
          <span class="fact" id="keyFact" hidden>Tom <b id="keyLbl"></b></span>
        </div>
        ${s.notes ? `<p class="song-notes">${esc(s.notes)}</p>` : ""}
      </div>
      <div class="versions" role="tablist"><button data-v="mine" role="tab">Minha versão</button><button data-v="body" role="tab">Original</button></div>
      <div id="content"></div>
      <div class="playbar">
        <div class="ctl" aria-label="Transpor"><button class="icon-btn" id="tDn" aria-label="Meio tom abaixo">${icon("minus")}</button><span class="lbl" id="tLbl"></span><button class="icon-btn" id="tUp" aria-label="Meio tom acima">${icon("plus")}</button></div>
        <div class="ctl" aria-label="Tamanho da letra"><button class="icon-btn" id="fDn" aria-label="Diminuir letra">${icon("minus")}</button><span class="lbl">Aa<small>letra</small></span><button class="icon-btn" id="fUp" aria-label="Aumentar letra">${icon("plus")}</button></div>
        <div class="ctl" aria-label="Rolagem automática"><button class="icon-btn" id="sDn" aria-label="Mais devagar">${icon("minus")}</button><button class="icon-btn fill" id="play" aria-label="Rolar">${icon("play")}</button><button class="icon-btn" id="sUp" aria-label="Mais rápido">${icon("plus")}</button></div>
      </div>`;
    const draw = () => {
      $$(".versions button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === ver));
      $("#editBtn").href = ver === "mine" ? `#/versao/${s.id}` : `#/editar/${s.id}`;
      if (ver === "mine" && !s.mine) {
        $("#content").innerHTML = `<div class="no-version"><p>Você ainda não tem a sua versão. Ela começa igual à original e aí é só tocar no acorde para trocar, tocar na palavra para pôr acorde e apagar as partes que você não faz.</p><button class="btn primary" id="mk">${icon("edit")} Criar minha versão</button></div>`;
        $("#mk").onclick = () => { s.mine = s.body; s.view = "mine"; save(); location.hash = `#/versao/${s.id}`; };
      } else if (ver === "body" && !looksLikeCifra(s.body)) {
        $("#content").innerHTML = `<div class="no-version"><p>${s.body.trim() ? "O que foi salvo aqui não parece uma cifra (sem acordes)." : "Ainda sem cifra. Você bota uma vez e ela fica aqui para sempre, offline."}</p><div class="row" style="flex-wrap:wrap"><button class="btn primary" id="refetch">${icon("search")} Trazer a cifra</button><a class="btn" href="#/editar/${s.id}">${icon("edit")} Escrever de ouvido</a></div>${s.body.trim() ? `<p class="muted" style="margin-top:22px">Texto salvo:</p><p class="muted" style="white-space:pre-wrap;word-break:break-word">${esc(s.body.slice(0, 400))}</p>` : ""}</div>`;
        $("#refetch").onclick = async () => {
          if (!navigator.onLine) return toast("Sem internet agora");
          $("#refetch").disabled = true;
          try {
            const docs = (await ccSearch(s.title + " " + (s.artist || ""))).filter(d => d.t === "2" && d.d && d.u);
            const best = docs.find(d => norm(d.m) === norm(s.title)) || docs[0];
            if (best) openOnline(best, s.id); else toast("Não achei essa música online");
          } catch { toast("A busca online não respondeu. Tente de novo."); }
          $("#refetch").disabled = false;
        };
      } else {
        $("#content").innerHTML = (ver === "mine" ? `<a class="btn small" href="#/versao/${s.id}" style="margin-top:16px">${icon("edit")} Mudar minha versão</a>` : "") + `<div class="sheet-text" id="sheet" style="--fs:${db.settings.fs}px">${renderSheet(ver === "mine" ? s.mine : s.body, semi, prefersFlats(s, semi))}</div>
          ${ver === "body" && s.source ? `<p class="muted" style="margin:-36vh 0 36vh">Fonte: <a href="${esc(s.source)}" target="_blank" rel="noopener">${/cifraclub/.test(s.source) ? "Cifra Club" : "site de origem"}</a></p>` : ""}`;
      }
      $("#tLbl").innerHTML = `${semi > 0 ? "+" : ""}${semi}<small>tom</small>`;
      $("#keyFact").hidden = !s.key;
      if (s.key) $("#keyLbl").textContent = trKey(s.key, semi) + (semi ? ` (orig. ${s.key})` : "");
    };
    $$(".versions button").forEach(b => b.onclick = () => { ver = b.dataset.v; s.view = ver; save(); draw(); });
    const setSemi = v => { semi = ((v + 17) % 12 + 12) % 12 - 5; s.transpose = semi; save(); draw(); };
    $("#tDn").onclick = () => setSemi(semi - 1);
    $("#tUp").onclick = () => setSemi(semi + 1);
    const setFs = v => { db.settings.fs = Math.max(11, Math.min(30, v)); save(); const sh = $("#sheet"); if (sh) sh.style.setProperty("--fs", db.settings.fs + "px"); };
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

  /* ---------- Minha versão: editar tocando nos acordes ---------- */
  const QUALS = [["", "maior"], ["m", "m"], ["7", "7"], ["m7", "m7"], ["7M", "7M"], ["6", "6"], ["9", "9"], ["7(9)", "7(9)"], ["m7(9)", "m7(9)"], ["sus4", "sus4"], ["º", "dim"], ["m7(b5)", "m7(b5)"], ["7(b9)", "7(b9)"], ["add9", "add9"]];
  const ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  function chordPicker(title, initial, onOk, onDelete) {
    const s = openSheet(`<h3>${esc(title)}</h3>
      <input class="inp" id="cp" value="${esc(initial || "")}" placeholder="Ex.: Am7" autocapitalize="off" autocomplete="off" spellcheck="false" style="font-size:24px;font-weight:800;color:var(--red-2);margin:8px 0 14px">
      <div class="grp" style="margin:0 0 6px">Nota</div><div class="pick" id="pr">${ROOTS.map(r => `<button data-r="${r}">${r}</button>`).join("")}</div>
      <div class="grp" style="margin:14px 0 6px">Tipo</div><div class="pick" id="pq">${QUALS.map(([v, l]) => `<button data-q="${esc(v)}">${esc(l)}</button>`).join("")}</div>
      <div class="grp" style="margin:14px 0 6px">Baixo</div><div class="pick" id="pb"><button data-b="">sem</button>${ROOTS.map(r => `<button data-b="${r}">/${r}</button>`).join("")}</div>
      <div class="row" style="margin-top:20px">${onDelete ? `<button class="btn danger grow" data-del>Apagar</button>` : ""}<button class="btn primary grow" data-ok>${onDelete ? "Trocar" : "Pôr acorde"}</button></div>`);
    const inp = $("#cp", s.el);
    const parts = () => { const m = /^([A-G](?:#|b)?)([^/]*)(?:\/(.+))?$/.exec(inp.value.trim()) || []; return { r: m[1] || "", q: m[2] || "", b: m[3] || "" }; };
    const set = o => { const p = { ...parts(), ...o }; inp.value = (p.r || "C") + p.q + (p.b ? "/" + p.b : ""); mark(); };
    const mark = () => { const p = parts(); $$("#pr button", s.el).forEach(b => b.setAttribute("aria-pressed", b.dataset.r === p.r)); $$("#pq button", s.el).forEach(b => b.setAttribute("aria-pressed", b.dataset.q === p.q)); $$("#pb button", s.el).forEach(b => b.setAttribute("aria-pressed", b.dataset.b === p.b)); };
    $$("#pr button", s.el).forEach(b => b.onclick = () => set({ r: b.dataset.r }));
    $$("#pq button", s.el).forEach(b => b.onclick = () => set({ q: b.dataset.q }));
    $$("#pb button", s.el).forEach(b => b.onclick = () => set({ b: b.dataset.b }));
    inp.oninput = mark; mark();
    $("[data-ok]", s.el).onclick = () => { const v = inp.value.trim().replace(/\s+/g, ""); if (!isChordTok(v)) return toast("Esse acorde não ficou certo. Ex.: Am7, G/B"); s.close(); onOk(v); };
    if (onDelete) $("[data-del]", s.el).onclick = () => { s.close(); onDelete(); };
  }
  function tokensOf(line) { const out = []; const re = /\S+/g; let m; while ((m = re.exec(line))) out.push({ col: m.index, tok: m[0] }); return out; }
  function buildLine(toks) {
    let out = "";
    toks.sort((a, b) => a.col - b.col).forEach(t => { const col = Math.max(t.col, out.length ? out.length + 1 : 0); out += " ".repeat(col - out.length) + t.tok; });
    return out;
  }
  function viewVersion(id) {
    const s = songById(id);
    if (!s) return (location.hash = "#/");
    if (!s.mine) { s.mine = s.body; save(); }
    document.body.classList.add("no-tabs");
    let lines = s.mine.replace(/\r/g, "").split("\n");
    const hist = [];
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="#/musica/${s.id}" aria-label="Voltar">${icon("back")}</a><h2>Minha versão</h2><a class="icon-btn fill" href="#/musica/${s.id}" aria-label="Pronto">${icon("check")}</a></header>
      <p class="muted" style="margin:4px 0 0">Toque num <b style="color:var(--red-2)">acorde</b> para trocar ou apagar. Toque numa <b style="color:var(--text)">palavra</b> para pôr um acorde em cima. Toque no nome de uma parte para apagá-la.</p>
      <div class="ed-tools">
        <button class="btn small" id="undo" disabled>Desfazer</button>
        <div class="ctl"><button class="icon-btn" id="trDn" aria-label="Meio tom abaixo">${icon("minus")}</button><span class="lbl">tom<small>tudo</small></span><button class="icon-btn" id="trUp" aria-label="Meio tom acima">${icon("plus")}</button></div>
        <button class="btn small" id="raw">Texto</button>
      </div>
      <div class="sheet-text edit" id="ed" style="--fs:${db.settings.fs}px"></div>`;
    const commit = (next, msg) => { hist.push(lines.slice()); lines = next; s.mine = lines.join("\n"); s.updatedAt = Date.now(); save(); draw(); $("#undo").disabled = false; if (msg) toast(msg); };
    const isPair = i => isChordLine(lines[i] || "") && lines[i + 1] && lines[i + 1].trim() && !isChordLine(lines[i + 1]) && !isTabLine(lines[i + 1]) && !/^\s*\[/.test(lines[i + 1]);
    const wordsHTML = (text, base, li) => {
      let out = "", last = 0; const re = /\S+/g; let m;
      while ((m = re.exec(text))) { out += esc(text.slice(last, m.index)).replace(/ /g, " "); out += `<span class="wd" data-l="${li}" data-c="${base + m.index}">${esc(m[0])}</span>`; last = m.index + m[0].length; }
      return out + esc(text.slice(last));
    };
    const chordBtn = (li, col, tok) => `<button class="c cb" data-l="${li}" data-c="${col}">${esc(tok)}</button>`;
    function draw() {
      const out = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line.trim()) { out.push(`<div class="gap"></div>`); continue; }
        const sec = /^(\s*\[[^\]]+\])(.*)$/.exec(line);
        if (sec) {
          out.push(`<button class="sec secb" data-s="${i}">${esc(sec[1].trim().replace(/^\[|\]$/g, ""))}</button>`);
          if (sec[2].trim() && isChordLine(sec[2])) { const off = sec[1].length; out.push(`<div class="crow">${tokensOf(sec[2]).map(t => isChordTok(t.tok) ? chordBtn(i, off + t.col, t.tok) : "").join("")}</div>`); }
          continue;
        }
        if (isTabLine(line)) { out.push(`<pre class="tab">${esc(line)}</pre>`); continue; }
        if (isPair(i)) {
          const cs = tokensOf(line).filter(t => isChordTok(t.tok)), lyr = lines[i + 1];
          const segs = [];
          if (!cs.length || cs[0].col > 0) segs.push({ c: null, from: 0, to: cs.length ? cs[0].col : lyr.length });
          cs.forEach((c, k) => segs.push({ c, from: c.col, to: k + 1 < cs.length ? cs[k + 1].col : lyr.length }));
          out.push(`<div class="pair">${segs.map(g => `<span class="sg"><span class="c">${g.c ? chordBtn(i, g.c.col, g.c.tok) : " "}</span><span class="w">${wordsHTML(lyr.slice(g.from, g.to), g.from, i + 1) || " "}</span></span>`).join("")}</div>`);
          i++; continue;
        }
        if (isChordLine(line)) { out.push(`<div class="crow">${tokensOf(line).map(t => isChordTok(t.tok) ? chordBtn(i, t.col, t.tok) : "").join("")}</div>`); continue; }
        out.push(`<div class="lyr">${wordsHTML(line, 0, i)}</div>`);
      }
      $("#ed").innerHTML = out.join("") || `<p class="muted">Vazia. Use “Texto” para escrever.</p>`;
      $$("#ed .cb").forEach(b => b.onclick = () => {
        const li = +b.dataset.l, col = +b.dataset.c;
        chordPicker("Trocar acorde", b.textContent, v => {
          const next = lines.slice(); const sec = /^(\s*\[[^\]]+\])(.*)$/.exec(next[li]);
          if (sec) { const off = sec[1].length; next[li] = sec[1] + buildLine(tokensOf(sec[2]).map(t => t.col + off === col ? { col: t.col, tok: v } : t)); }
          else next[li] = buildLine(tokensOf(next[li]).map(t => t.col === col ? { col, tok: v } : t));
          commit(next);
        }, () => {
          const next = lines.slice(); const sec = /^(\s*\[[^\]]+\])(.*)$/.exec(next[li]);
          if (sec) { const off = sec[1].length; next[li] = sec[1] + buildLine(tokensOf(sec[2]).filter(t => t.col + off !== col)); }
          else { const rest = tokensOf(next[li]).filter(t => t.col !== col); if (rest.some(t => isChordTok(t.tok))) next[li] = buildLine(rest); else next.splice(li, 1); }
          commit(next, "Acorde apagado");
        });
      });
      $$("#ed .wd").forEach(w => w.onclick = () => {
        const li = +w.dataset.l, col = +w.dataset.c;
        chordPicker(`Acorde em “${w.textContent}”`, "", v => {
          const next = lines.slice();
          if (li > 0 && isChordLine(next[li - 1]) && !/^\s*\[/.test(next[li - 1])) next[li - 1] = buildLine(tokensOf(next[li - 1]).concat({ col, tok: v }));
          else next.splice(li, 0, " ".repeat(col) + v);
          commit(next);
        });
      });
      $$("#ed .secb").forEach(b => b.onclick = async () => {
        const i0 = +b.dataset.s;
        let i1 = i0 + 1; while (i1 < lines.length && !/^\s*\[/.test(lines[i1])) i1++;
        if (await confirmSheet(`Apagar “${b.textContent}”?`, "Essa parte sai da sua versão. A original continua guardada.", "Apagar parte", true)) {
          const next = lines.slice(); next.splice(i0, i1 - i0); commit(next, "Parte apagada");
        }
      });
    }
    $("#undo").onclick = () => { if (!hist.length) return; lines = hist.pop(); s.mine = lines.join("\n"); save(); draw(); $("#undo").disabled = !hist.length; };
    const trAll = d => commit(lines.map(l => {
      const sec = /^(\s*\[[^\]]+\])(.*)$/.exec(l);
      if (sec && isChordLine(sec[2])) return sec[1] + buildLine(tokensOf(sec[2]).map(t => ({ col: t.col, tok: isChordTok(t.tok) ? trChord(t.tok, d, null) : t.tok })));
      return isChordLine(l) ? buildLine(tokensOf(l).map(t => ({ col: t.col, tok: isChordTok(t.tok) ? trChord(t.tok, d, null) : t.tok }))) : l;
    }), d > 0 ? "Subiu meio tom" : "Desceu meio tom");
    $("#trDn").onclick = () => { trAll(-1); if (s.key) { s.key = trKey(s.key, -1); save(); } };
    $("#trUp").onclick = () => { trAll(1); if (s.key) { s.key = trKey(s.key, 1); save(); } };
    $("#raw").onclick = () => { location.hash = `#/editar/${s.id}?v=mine`; };
    draw();
    cleanup = () => document.body.classList.remove("no-tabs");
  }

  /* ---------- Disco ---------- */
  function viewAlbum(id) {
    const a = albumById(id);
    if (!a) return (location.hash = "#/");
    view.innerHTML = `
      <header class="top"><a class="icon-btn" href="#/" aria-label="Voltar">${icon("back")}</a><span class="grow"></span></header>
      ${coverHTML(a, true)}
      <div class="album-head">
        <h1>${esc(a.title)}</h1>
        <p class="by">${esc(a.artist)} · ${a.year}${a.label ? " · " + esc(a.label) : ""}</p>
        <a class="btn small" href="${spotifyUrl(a.title + " " + a.artist)}" target="_blank" rel="noopener">${icon("sound")} Ouvir o disco no Spotify</a>
        ${a.note ? `<p class="muted" style="margin-top:14px">${esc(a.note)}</p>` : ""}
      </div>
      <ol class="tracks">${a.tracks.map(t => {
        const s = trackSong(a, t), tu = tuningById((s && s.tuning) || t.tuning || a.tuning || "padrao");
        const st = s && hasCifra(s) ? (s.mine && looksLikeCifra(s.mine) ? "minha versão" : "com cifra") : "sem cifra";
        return `<li><button data-n="${t.n}"><span class="tn">${t.n}</span><span class="meta"><div class="t">${esc(t.title)}</div><div class="a">${esc(t.by || "")}</div></span>${st === "sem cifra" ? "" : `<span class="tst">${st}</span>`}${tdots(tu)}</button></li>`;
      }).join("")}</ol>`;
    $$(".tracks [data-n]").forEach(b => b.onclick = () => openTrack(a, a.tracks.find(t => t.n === +b.dataset.n)));
  }

  /* ---------- Afinador ---------- */
  const GAUGE = [3.2, 2.8, 2.4, 2.6, 2.2, 1.8];
  function viewTuner(params) {
    let tuning = tuningById(params.get("t") || db.settings.lastTuning);
    db.settings.lastTuning = tuning.id; save();
    const song = params.get("s") && songById(params.get("s"));
    let locked = null, done = new Set(), okSince = 0, silentSince = 0, lastActive = -1;
    view.innerHTML = `
      <header class="top"><h1>afinador</h1><span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span></header>
      ${song ? `<a class="back-song" href="#/musica/${song.id}">${icon("back")} Voltar para ${esc(song.title)}</a>` : ""}
      <button class="tuner-pick" id="tp"></button>
      <div class="tuner" id="tu">
        <div class="readout"><div class="note" id="note">&nbsp;</div><div class="hint" id="hint">Toque uma corda</div><div class="hz" id="hz"></div></div>
        <div class="scale"><div class="line"></div><div class="ticks">${Array.from({ length: 21 }, (_, i) => `<i class="${i % 5 === 0 && i !== 10 ? "q" : ""}" ${i === 10 ? 'style="opacity:0"' : ""}></i>`).join("")}</div><div class="ring"></div><div class="dot" id="dot"></div></div>
        <div class="scale-lbl"><span>−50</span><span>afinada</span><span>+50</span></div>
        <div id="micArea"></div>
        <div class="strings" id="strings"></div>
        <p class="tuner-note" id="src"></p>
        <div class="tuner-foot"><span id="mode"></span><span>Lá = ${db.settings.a4} Hz</span></div>
      </div>`;
    const tu = $("#tu");
    const off = () => (tuning.offset || 0) / 100;
    const midis = () => tuning.notes.map(n => Tuner.parseNote(n) + off());
    const flats = () => tuning.notes.some(n => /b/.test(n));
    const drawPick = () => {
      $("#tp").innerHTML = `${tdots(tuning)}<span class="grow"><span class="nm">${esc(tuning.name)}</span><br><span class="nt">${esc(tuningNotes(tuning))}</span></span>${icon("chev")}`;
      $("#src").textContent = tuning.src || "";
    };
    const drawStrings = () => {
      const ms = midis();
      $("#strings").innerHTML = tuning.notes.map((n, i) => {
        const nm = Tuner.midiName(ms[i] - off(), flats());
        const wound = i < 3;
        return `<div class="string ${locked === i ? "locked" : ""} ${Math.abs(ms[i] - STD[i]) > 0.01 ? "alt" : ""}" data-i="${i}" style="--g:${GAUGE[i]}px;${wound ? "--w:repeating-linear-gradient(90deg,#c9cbcf 0 2px,#7f838a 2px 3px)" : ""}">
          <span class="num">${6 - i}ª</span><button class="name" data-lock="${i}" aria-label="Fixar na ${6 - i}ª corda">${esc(nm.name)}<sub>${nm.octave}</sub></button>
          <span class="wire"></span><span class="state">${done.has(i) ? "<i></i>" : ""}</span>
          <button class="play" data-play="${i}" aria-label="Ouvir ${esc(nm.name)}">${icon("sound")}</button></div>`;
      }).join("");
      $("#mode").textContent = locked === null ? "Acha a corda sozinho · vermelho = fora da padrão" : `Fixo na ${6 - locked}ª corda · toque de novo para soltar`;
      $$("[data-lock]").forEach(b => b.onclick = () => { const i = +b.dataset.lock; locked = locked === i ? null : i; drawStrings(); });
      $$("[data-play]").forEach(b => b.onclick = () => Tuner.pluck(Tuner.freqOf(midis()[+b.dataset.play], db.settings.a4)));
    };
    drawPick(); drawStrings();
    $("#tp").onclick = () => pickTuning(tuning.id, id => {
      tuning = tuningById(id); db.settings.lastTuning = id; save(); locked = null; done.clear(); lastActive = -1; drawPick(); drawStrings();
    });
    const micArea = $("#micArea");
    const showStart = msg => {
      micArea.innerHTML = `<div class="mic-start"><button class="btn primary block" id="mic">${icon("mic")} Ligar microfone</button>${msg ? `<p class="muted" style="color:var(--red-2);margin-top:10px">${msg}</p>` : `<p class="muted" style="text-align:center;margin-top:10px">Ou toque no alto-falante de uma corda para ouvir a nota.</p>`}</div>`;
      $("#mic").onclick = startMic;
    };
    const onPitch = p => {
      const now = performance.now();
      const rows = $$("#strings .string");
      if (!p) {
        if (!silentSince) silentSince = now;
        if (now - silentSince > 700 && tu.classList.contains("live")) { $("#hint").textContent = "Toque uma corda"; tu.classList.remove("live", "ok"); rows.forEach(r => r.classList.remove("active")); okSince = 0; }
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
      const cents = (midi - ms[ti]) * 100, ac = Math.abs(cents), ok = ac <= 4;
      const nm = Tuner.midiName(midi - off(), flats());
      tu.classList.add("live"); tu.classList.toggle("ok", ok);
      $("#note").innerHTML = `${esc(nm.name.replace(/[#b]/, ""))}${/[#b]/.test(nm.name) ? `<sup>${nm.name.includes("#") ? "♯" : "♭"}</sup>` : ""}<sub>${nm.octave}</sub>`;
      const target = Tuner.midiName(ms[ti] - off(), flats());
      $("#hint").textContent = ok ? "Afinada" : cents < 0 ? (ac > 40 ? "Aperte a corda" : "Aperte um pouco") : (ac > 40 ? "Afrouxe a corda" : "Afrouxe um pouco");
      $("#hz").textContent = `${p.freq.toFixed(1).replace(".", ",")} Hz · ${cents > 0 ? "+" : "−"}${Math.round(ac)} ¢ de ${target.name}${target.octave} (${6 - ti}ª)`;
      $("#dot").style.left = (50 + Math.max(-50, Math.min(50, cents))) + "%";
      rows.forEach(r => r.classList.toggle("active", +r.dataset.i === ti));
      const row = rows.find(r => +r.dataset.i === ti);
      if (row) row.style.setProperty("--amp", Math.min(2.5, p.rms * 40).toFixed(2));
      if (ok) {
        if (!okSince) okSince = now;
        if (now - okSince > 700 && !done.has(ti)) { done.add(ti); if (navigator.vibrate) navigator.vibrate(30); drawStrings(); }
      } else okSince = 0;
    };
    async function startMic() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return showStart("Este navegador não libera o microfone aqui. Abra pelo app instalado.");
      try { await Tuner.start(onPitch); micArea.innerHTML = ""; wantAwake = true; keepAwake(true); }
      catch (e) { showStart(e && e.name === "NotAllowedError" ? "O microfone foi bloqueado. No iPhone: Ajustes › Safari › Microfone, e permita para este site." : "Não consegui ligar o microfone. Tente de novo."); }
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
        <label class="field"><span>Nome</span><input class="inp" id="nm" value="${esc(existing ? existing.name : "")}" placeholder="Ex.: Afinação de Mistério do Planeta"></label>
        <div class="field"><span>Notas, da 6ª (grave) para a 1ª</span><div class="stepper" id="st"></div><small>Use + e − para subir ou descer meio tom em cada corda. Toque na nota para ouvir.</small></div>
        ${existing ? `<button class="btn danger block" id="del">${icon("trash")} Excluir afinação</button>` : ""}
      </div>`;
    const draw = () => {
      $("#st").innerHTML = notes.map((m, i) => { const n = Tuner.midiName(m, false); return `<div><button data-u="${i}" aria-label="Subir">${icon("plus")}</button><b data-p="${i}" style="color:${m !== STD[i] ? "var(--red-2)" : "inherit"}">${n.name}</b><small>${6 - i}ª · ${n.octave}</small><button data-d="${i}" aria-label="Descer">${icon("minus")}</button></div>`; }).join("");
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
    const deles = BUILTIN.filter(t => t.g === "Do jeito deles");
    view.innerHTML = `
      <header class="top"><h1>ajustes</h1><span class="dots3" aria-hidden="true"><i></i><i></i><i></i></span></header>
      <h3 class="sec-h">Backup das músicas</h3>
      <div class="list">
        <button id="exp">${icon("down")}<span class="grow">Salvar backup<br><span class="sub">${lb ? "Último: " + new Date(lb).toLocaleDateString("pt-BR") : "Nunca salvo"} · ${db.songs.length} música(s)</span></span></button>
        <label style="cursor:pointer">${icon("up")}<span class="grow">Restaurar de um backup<br><span class="sub">Arquivo .json salvo antes</span></span><input type="file" id="imp" accept="application/json,.json" hidden></label>
      </div>
      <h3 class="sec-h">Afinações do jeito deles</h3>
      <div class="list">${deles.map(t => `<a href="#/afinador?t=${t.id}">${tdots(t)}<span class="grow">${esc(t.name)}<br><span class="nt">${esc(tuningNotes(t))}</span></span></a>`).join("")}</div>
      <p class="muted" style="margin:8px 2px 0">Cada uma mostra no afinador de onde veio a informação. Achou a afinação de outra música? Crie abaixo com o nome dela.</p>
      <h3 class="sec-h">Suas afinações</h3>
      <div class="list">
        ${db.tunings.map(t => `<a href="#/afinacao/${t.id}">${tdots(t)}<span class="grow">${esc(t.name)}<br><span class="nt">${esc(tuningNotes(t))}</span></span>${icon("edit")}</a>`).join("")}
        <a href="#/afinacao/nova">${icon("plus")}<span class="grow">Criar afinação</span></a>
      </div>
      <h3 class="sec-h">Afinador</h3>
      <div class="list"><div><span class="grow">Lá central<br><span class="sub">Padrão 440 Hz</span></span>
        <div class="ctl"><button class="icon-btn" id="aDn" aria-label="Diminuir">${icon("minus")}</button><span class="lbl" id="a4">${db.settings.a4}</span><button class="icon-btn" id="aUp" aria-label="Aumentar">${icon("plus")}</button></div></div></div>
      ${standalone ? "" : `<h3 class="sec-h">Instalar no iPhone</h3>
      <div class="panel"><p>No Safari, toque em <b>Compartilhar</b> e depois <b>Adicionar à Tela de Início</b>. Instalado, ele abre sem internet e o iPhone não apaga suas músicas.</p></div>`}
      <p class="muted" style="margin:24px 2px">Suas músicas ficam só neste aparelho, sem conta e sem anúncio. Salve um backup de vez em quando e guarde no iCloud Drive.</p>`;
    $("#exp").onclick = async () => {
      const data = JSON.stringify({ app: "repertorio", v: 2, exportedAt: new Date().toISOString(), songs: db.songs, tunings: db.tunings, settings: db.settings }, null, 1);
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
    document.body.classList.toggle("no-tabs", ["editar", "nova", "afinacao", "versao", "disco"].includes(parts[0]));
    const songNow = parts[0] === "musica" || parts[0] === "versao" ? songById(parts[1]) : null;
    setTheme(parts[0] === "disco" ? parts[1] : songNow && songNow.album);
    if (parts[0] === "disco") viewAlbum(parts[1]);
    else if (parts[0] === "musica") viewSong(parts[1]);
    else if (parts[0] === "versao") viewVersion(parts[1]);
    else if (parts[0] === "editar") viewEdit(parts[1], params);
    else if (parts[0] === "nova") viewEdit(null, params);
    else if (parts[0] === "afinador") { tab = "tuner"; viewTuner(params); }
    else if (parts[0] === "afinacao") { tab = "settings"; viewTuningEdit(parts[1]); }
    else if (parts[0] === "ajustes") { tab = "settings"; viewSettings(); }
    else { if (parts[0] === "buscar" && params.get("q")) libState.q = params.get("q"); viewLibrary(); }
    $$("#tabbar a").forEach(a => a.removeAttribute("aria-current"));
    const cur = $(`#tabbar a[data-tab="${tab}"]`); if (cur) cur.setAttribute("aria-current", "page");
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", route);
  const relib = () => { const h = location.hash; if (!h || h === "#/" || h.startsWith("#/buscar")) viewLibrary(); };
  window.addEventListener("online", relib);
  window.addEventListener("offline", relib);
  route();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (had && !window.__reloaded) { window.__reloaded = true; location.reload(); } });
    navigator.serviceWorker.register("sw.js").then(r => r.update()).catch(() => {});
  }

  window.__rep = { parsePasted, renderSheet, trChord, trKey, isChordLine, ccSearch, looksLikeCifra };
})();
