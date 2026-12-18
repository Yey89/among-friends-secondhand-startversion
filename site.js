/* Secondhand among Friends · Startversion · öffentliche Seite
   Liest nur freigegebene Teile (anon) und schreibt Owner-Anmeldungen in «anmeldungen». */
const CFG = window.FRANKLY_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "saf-site" } });
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const chf = n => "CHF " + Number(n || 0).toLocaleString("de-CH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/* ---------- Navigation ---------- */
const VIEWS = ["home", "browse", "owner", "visit"];
// Februar 2027: öffentlich «coming soon» für browse + become an owner. Die volle Version läuft versteckt unter /friends/ (Testrunde mit Freundinnen).
// Zum öffentlichen Start: COMING_SOON auf false setzen.
const COMING_SOON = true;
const TRIAL = /\/friends\/?/.test(location.pathname);
const SOON = COMING_SOON && !TRIAL;
if (SOON) {
  $("v-browse").innerHTML = `<div class="wrap soon"><h1 class="page">coming soon.</h1><p class="lead">Our first pieces arrive in February. Come by at Josy from Saturday 6 February 2027 – the online overview follows soon.</p><div class="btns"><a class="btn dark" href="#visit">visit us</a><a class="btn rosa" href="https://www.instagram.com/sec.amongfriends/" target="_blank" rel="noopener">@sec.amongfriends</a></div></div>`;
  $("v-owner").innerHTML = `<div class="wrap soon"><h1 class="page">soon.</h1><p class="lead">Sign-ups for owners open in March 2027. Follow us on Instagram to be the first to know.</p><div class="btns"><a class="btn rosa" href="https://www.instagram.com/sec.amongfriends/" target="_blank" rel="noopener">@sec.amongfriends</a><a class="btn dark" href="#visit">visit us</a></div></div>`;
}
function show() {
  const v = (location.hash || "#home").slice(1);
  const name = VIEWS.includes(v) ? v : "home";
  VIEWS.forEach(x => { $("v-" + x).hidden = x !== name; });
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === name));
  document.getElementById("menu").classList.remove("open");
  if (name === "browse" && !SOON) loadPieces();
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", show);
document.querySelector(".menu-btn").addEventListener("click", e => {
  const m = $("menu"); m.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", m.classList.contains("open"));
});

/* ---------- Browse ---------- */
let PIECES = null, URLS = {}, FILTER = "all", SIZE_F = "all", COL_F = "all";
const KAT_EN = { Oberteile: "tops", Jacken: "jackets", Hosen: "trousers", Röcke: "skirts", Kleider: "dresses", Taschen: "bags", Schuhe: "shoes", Accessoires: "accessories" };
const katEn = k => KAT_EN[k] || (k ? String(k).toLowerCase() : "other");
async function signPaths(paths) {
  const ok = new Set();
  for (let i = 0; i < paths.length; i += 100) {
    const r = await sb.storage.from(CFG.bucket || "fotos").createSignedUrls(paths.slice(i, i + 100), 60 * 60 * 6);
    (r.data || []).forEach(x => { if (x.signedUrl && !x.error) { URLS[x.path] = x.signedUrl; ok.add(x.path); } });
  }
  return ok;
}
async function loadPieces() {
  if (PIECES) return renderPieces();
  const { data, error } = await sb.from("items").select("id,nr,nr_num,titel,kategorie,groesse,marke,preis,status,foto_pfad,zustand,material,farben,geschichte")
    .eq("status", "Verfügbar").order("nr_num", { ascending: false });
  if (error) { $("grid").innerHTML = `<p class="small">Pieces could not be loaded right now. Please try again later.</p>`; return; }
  PIECES = data || [];
  const paths = PIECES.map(p => p.foto_pfad).filter(Boolean);
  const ok = await signPaths(paths.map(p => "thumbs/" + p));
  const miss = paths.filter(p => !ok.has("thumbs/" + p)); if (miss.length) await signPaths(miss);
  renderFilters();
  renderPieces();
}
const img = p => p ? (URLS["thumbs/" + p] || URLS[p] || "") : "";
// Grössen: Buchstaben bleiben, EU-Grössen und Jeans-Weiten werden einer Buchstaben-Grösse zugeordnet
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "XXL"];
function sizeGroups(g) {
  if (!g) return [];
  return [...new Set(String(g).toUpperCase().split(/[\/,;\s-]+/).filter(Boolean).map(t => {
    if (SIZE_ORDER.includes(t)) return t;
    const n = parseInt(t, 10); if (isNaN(n)) return null;
    if (n < 30 || n % 2) return n <= 25 ? "XS" : n <= 27 ? "S" : n <= 29 ? "M" : n <= 31 ? "L" : "XL";   // Jeans-Weite
    return n <= 34 ? "XS" : n === 36 ? "S" : n === 38 ? "M" : n === 40 ? "L" : n === 42 ? "XL" : "XXL";   // EU
  }).filter(Boolean))];
}
const COL_EN = { schwarz: "black", weiss: "white", "weiß": "white", "crème": "white", creme: "white", grau: "grey", blau: "blue", dunkelblau: "blue", hellblau: "blue", navy: "blue",
  "grün": "green", gruen: "green", oliv: "green", rot: "red", bordeaux: "red", rosa: "pink", pink: "pink", gelb: "yellow", orange: "orange", violett: "purple", lila: "purple",
  braun: "brown", beige: "beige", "erdtöne": "earth tones", bunt: "multicolour", gold: "gold", silber: "silver" };
const colGroups = f => f ? [...new Set(String(f).split(/[;,\/]+/).map(x => x.trim().toLowerCase()).filter(Boolean).map(x => COL_EN[x] || x))] : [];
function renderFilters() {
  const kats = [...new Set(PIECES.map(p => katEn(p.kategorie)))].sort();
  const sizes = SIZE_ORDER.filter(z => PIECES.some(p => sizeGroups(p.groesse).includes(z)));
  const cols = [...new Set(PIECES.flatMap(p => colGroups(p.farben)))].sort();
  const row = (label, attr, vals, cur) => `<div class="frow"><span>${label}</span>${["all"].concat(vals).map(v => `<button type="button" ${attr}="${esc(v)}" aria-pressed="${v === cur}">${esc(v)}</button>`).join("")}</div>`;
  $("filters").innerHTML = row("type", "data-f", kats, FILTER) + (sizes.length ? row("size", "data-sz", sizes, SIZE_F) : "") + (cols.length ? row("colour", "data-col", cols, COL_F) : "");
}
function renderPieces() {
  const list = PIECES.filter(p => (FILTER === "all" || katEn(p.kategorie) === FILTER) && (SIZE_F === "all" || sizeGroups(p.groesse).includes(SIZE_F)) && (COL_F === "all" || colGroups(p.farben).includes(COL_F)));
  $("grid").innerHTML = list.length ? list.map(p => `
    <button class="piece" type="button" data-piece="${esc(p.id)}">
      <div class="ph">${img(p.foto_pfad) ? `<img src="${esc(img(p.foto_pfad))}" alt="${esc(p.titel || "")}" loading="lazy">` : ""}</div>
      <div class="meta"><b>${esc(p.titel || p.nr)}</b><span>${p.preis != null ? chf(p.preis) : ""}</span></div>
      <div class="sub">${esc([p.marke, p.groesse && "size " + p.groesse].filter(Boolean).join(" · "))}</div>
      ${p.status === "Reserviert" ? `<span class="badge">reserved</span>` : ""}
    </button>`).join("") : `<p class="small">No pieces here yet – come back soon.</p>`;
}
async function openPiece(id) {
  const p = PIECES.find(x => x.id === id); if (!p) return;
  if (p.foto_pfad && !URLS[p.foto_pfad]) await signPaths([p.foto_pfad]);
  const big = URLS[p.foto_pfad] || img(p.foto_pfad);
  $("modalBody").innerHTML = `<div class="detail">${big ? `<img src="${esc(big)}" alt="">` : `<div></div>`}
    <div class="d-b"><h3>${esc(p.titel || p.nr)}</h3>
    ${p.geschichte ? `<blockquote class="pstory">“${esc(p.geschichte)}”<small>– the story of its last owner</small></blockquote>` : ""}
    <table class="facts">
      ${p.preis != null ? `<tr><th>price</th><td>${chf(p.preis)}</td></tr>` : ""}
      ${p.groesse ? `<tr><th>size</th><td>${esc(p.groesse)}</td></tr>` : ""}
      ${p.marke ? `<tr><th>brand</th><td>${esc(p.marke)}</td></tr>` : ""}
      ${p.material ? `<tr><th>material</th><td>${esc(p.material)}</td></tr>` : ""}
      ${p.farben ? `<tr><th>colour</th><td>${esc(p.farben)}</td></tr>` : ""}
      <tr><th>no.</th><td>${esc(p.nr)}</td></tr>
    </table>
    <p class="small">Come by at Josy to try it on – Wed + Fri 1–7 pm, Sat 9.30–5.</p></div></div>`;
  $("modal").hidden = false;
}
document.addEventListener("click", e => {
  const f = e.target.closest("[data-f]"); if (f) { FILTER = f.dataset.f; renderFilters(); renderPieces(); }
  const sz = e.target.closest("[data-sz]"); if (sz) { SIZE_F = sz.dataset.sz; renderFilters(); renderPieces(); }
  const co = e.target.closest("[data-col]"); if (co) { COL_F = co.dataset.col; renderFilters(); renderPieces(); }
  const p = e.target.closest("[data-piece]"); if (p) openPiece(p.dataset.piece);
  if (e.target.closest(".x") || e.target === $("modal")) $("modal").hidden = true;
  const c = e.target.closest(".chips button"); if (c) c.setAttribute("aria-pressed", c.getAttribute("aria-pressed") !== "true");
});
document.addEventListener("keydown", e => { if (e.key === "Escape") $("modal").hidden = true; });

/* ---------- Become an owner ---------- */
const SIZES = ["XS", "S", "M", "L", "XL"];
document.querySelectorAll("[data-size]").forEach(box => {
  box.innerHTML = SIZES.map(s => `<button type="button" data-v="${s}" aria-pressed="false">${s}</button>`).join("");
});
(function rounds() {
  // Feste 4-Wochen-Runden: Abgabe jeden 4. Sonntag ab 31.01.2027 · Verkauf Mi–Sa (4 Wochen) · Abholung Sonntag danach
  const sel = $("f-monat"); if (!sel) return; const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const fmt = d => `${d.getDate()} ${M[d.getMonth()]}`;
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const first = TRIAL ? new Date(2027, 0, 31) : new Date(2027, 1, 28); // Testrunde (friends): ab 31.01. · öffentlich: ab 28.02.2027
  let r = first; const now = new Date();
  while (r < now) r = add(r, 28);
  const opts = ['<option value="">no preference</option>'];
  for (let i = 0; i < 8; i++, r = add(r, 28)) opts.push(`<option value="${iso(r)}">${fmt(add(r, 3))} – ${fmt(add(r, 27))} ${add(r, 27).getFullYear()}</option>`);
  sel.innerHTML = opts.join("");
})();
const picked = sel => [...document.querySelectorAll(sel)].filter(b => b.getAttribute("aria-pressed") === "true").map(b => b.dataset.v);
if ($("ownerForm")) $("ownerForm").addEventListener("submit", async e => {
  e.preventDefault();
  const err = $("formErr"), btn = $("formBtn"); err.textContent = "";
  if ($("f-website").value) return; // Spam-Schutz
  const v = id => { const x = $(id).value.trim(); return x || null; };
  const email = v("f-email"), miss = [];
  if (!v("f-vorname")) miss.push("first name");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) miss.push("a valid e-mail");
  const oben = picked('[data-size="oben"] button'), unten = picked('[data-size="unten"] button');
  if (!oben.length && !unten.length) miss.push("your size");
  if (!$("f-ok").checked) miss.push("agreement");
  if (miss.length) { err.textContent = "Please add: " + miss.join(", ") + "."; return; }
  btn.disabled = true; btn.textContent = "sending …";
  const row = {
    vorname: v("f-vorname"), nachname: v("f-nachname"), email, telefon: v("f-telefon"), instagram: v("f-instagram"),
    groesse_oben: oben.join("/") || null, groesse_unten: unten.join("/") || null,
    wunsch_monat: $("f-monat").value || null, nachricht: v("f-nachricht"), zustimmung: true
  };
  const { error } = await sb.from("anmeldungen").insert(row);
  if (error) {
    err.textContent = /fetch|network/i.test(error.message) ? "No connection – please try again." : "That didn't work: " + error.message;
    btn.disabled = false; btn.textContent = "send"; return;
  }
  // Benachrichtigung an uns: nur E-Mail und Grössen (bewusst minimal). Fehler hier stören die Anmeldung nicht.
  try {
    fetch("https://formsubmit.co/ajax/sec.amongfriends@gmail.com", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: "Neue Owner-Anmeldung erhalten", _template: "table", _captcha: "false", _replyto: email,
        "E-Mail": email, "Grösse oben": row.groesse_oben || "–", "Grösse unten": row.groesse_unten || "–"
      })
    }).catch(() => {});
  } catch (_) {}
  $("ownerForm").hidden = true; $("formDone").hidden = false;
});

show();
