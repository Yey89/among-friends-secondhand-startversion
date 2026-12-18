/* =========================================================
   SECONDHAND AMONG FRIENDS · LAGER · Startversion
   Teile · Owner · Anmeldungen · Finanzen · Finanzplan
   Gleiche Supabase-Datenbank wie das bisherige Lager (frankly-lager).
   ========================================================= */
"use strict";
const CFG = window.FRANKLY_CONFIG, BUCKET = CFG.bucket || "fotos";
const SELF = "OWN-001";                 // eigene Teile: 100 % Among Friends
const OWNER_AF = 20;                    // Owner-Teile: 80 % Owner / 20 % Among Friends
const UPC_OWNER = 20;                   // Upcycling: 20 % Owner, Rest Among Friends
const COLLAB = { designer: 65, af: 15, owner: 20 };
const TEAM_MAIL = "sec.amongfriends@gmail.com";
const CATS = ["Oberteile", "Hosen", "Röcke", "Kleider", "Jacken", "Strick", "Schuhe", "Taschen", "Accessoires"];
const STATUSES = ["Entwurf", "Verfügbar", "Verkauft", "Holt ab", "Abgeholt", "Überlassen"];
const IM_LADEN = ["Entwurf", "Verfügbar", "Reserviert"];
const EIN_ARTEN = ["Owner-Pauschale", "Flick-it", "Mitgliedschaft", "Zuschlag Nichtmitglieder", "Workshop", "Anderes"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { storageKey: "saf-lager-start" } });
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const chf = n => "CHF " + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);
const fmtD = d => d ? new Date(d).toLocaleDateString("de-CH") : "–";
const monthLabel = d => { if (!d) return "–"; const x = new Date(d); return MONTHS[x.getMonth()] + " " + x.getFullYear(); };
function toast(t, ms = 2600) { const el = $("toast"); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => el.hidden = true, ms); }
function nice(e) { const m = (e && e.message) || String(e); return /fetch|network/i.test(m) ? "Keine Verbindung." : m; }

let ITEMS = [], OWNERS = [], ANM = [], EIN = [], GESCH = [], URLS = {}, TAB = "teile", FILTER = "alle", OWNER_F = null;

/* ---------- Anteile ---------- */
function shares(it) {
  const p = Number(it.verkauf_preis != null ? it.verkauf_preis : it.preis) || 0;
  if (it.owner_id === SELF) return { owner: 0, designer: 0, af: p, rule: "eigenes Teil · 100 % uns" };
  if (it.collab_designer) return { owner: p * COLLAB.owner / 100, designer: p * COLLAB.designer / 100, af: p * COLLAB.af / 100, rule: "Collab · 65 / 15 / 20" };
  if (it.stufe === "Upcycling") return { owner: p * UPC_OWNER / 100, designer: 0, af: p * (100 - UPC_OWNER) / 100, rule: "Upcycling · Owner 20 %" };
  return { owner: p * (100 - OWNER_AF) / 100, designer: 0, af: p * OWNER_AF / 100, rule: "Owner 80 % / uns 20 %" };
}
const afPercent = it => { const s = shares(it), p = Number(it.verkauf_preis || it.preis) || 0; return p ? Math.round(s.af / p * 100) : 0; };
const ownerName = id => { const o = OWNERS.find(x => x.id === id); return o ? (o.id === SELF ? "Among Friends" : (o.voller_name || o.profilname || o.id)) : (id || "–"); };

/* ---------- Login ---------- */
async function boot() {
  const { data } = await sb.auth.getSession();
  if (data.session) start(); else $("login").hidden = false;
}
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault(); $("l-err").textContent = "";
  const { error } = await sb.auth.signInWithPassword({ email: $("l-mail").value.trim(), password: $("l-pw").value });
  if (error) { $("l-err").textContent = "Anmelden hat nicht geklappt. Prüfe E-Mail und Passwort."; return; }
  $("login").hidden = true; start();
});
$("logout").addEventListener("click", async () => { await sb.auth.signOut(); location.reload(); });

async function start() {
  $("app").hidden = false;
  await loadAll();
  renderAll();
}
async function loadAll() {
  await sb.rpc("saf_runden_abschliessen");   // Rundenende: unverkaufte Teile umstellen (läuft auch stündlich in der Datenbank)
  const [it, ow, an, ei, ge] = await Promise.all([
    sb.from("items").select("*").order("nr_num", { ascending: false }),
    sb.from("owners").select("*").order("id"),
    sb.from("anmeldungen").select("*").order("created_at", { ascending: false }),
    sb.from("einnahmen").select("*").order("datum", { ascending: false }),
    sb.from("owner_geschichten").select("*").order("nr")
  ]);
  if (it.error) toast(nice(it.error), 5000);
  ITEMS = it.data || []; OWNERS = ow.data || []; ANM = an.data || []; EIN = ei.data || []; GESCH = ge.data || [];
  const paths = ITEMS.map(i => i.foto_pfad).filter(Boolean);
  for (let i = 0; i < paths.length; i += 100) {
    const r = await sb.storage.from(BUCKET).createSignedUrls(paths.slice(i, i + 100).map(p => "thumbs/" + p), 60 * 60 * 8);
    (r.data || []).forEach(x => { if (x.signedUrl && !x.error) URLS[x.path] = x.signedUrl; });
  }
}
const thumb = p => p ? URLS["thumbs/" + p] || URLS[p] || "" : "";
function renderAll() {
  $("anmCount").textContent = ANM.filter(a => a.status === "Neu").length || "";
  $("ownCount").textContent = (statusFaellig().length + erinnerungFaellig().length) || "";
  renderTeile(); renderOwner(); renderAnm(); renderFin(); window.FINANZPLAN.render($("t-plan"));
}
document.getElementById("tabs").addEventListener("click", e => {
  const b = e.target.closest("[data-tab]"); if (!b) return; TAB = b.dataset.tab;
  document.querySelectorAll("#tabs button").forEach(x => x.classList.toggle("on", x === b));
  ["teile", "owner", "anm", "fin", "des", "plan"].forEach(t => $("t-" + t).hidden = t !== TAB);
});
window.FINANZPLAN.bind($("t-plan"));

/* ---------- Panel ---------- */
function openPanel(html) { $("panelBody").innerHTML = html; $("panel").hidden = false; }
function closePanel() { $("panel").hidden = true; }
$("panel").addEventListener("click", e => { if (e.target === $("panel") || e.target.closest("[data-close]")) closePanel(); });

/* ---------- TEILE ---------- */
function renderTeile() {
  const FIL = { alle: () => true, aktiv: i => IM_LADEN.includes(i.status), verkauft: i => i.status === "Verkauft", holtab: i => i.status === "Holt ab", abgeholt: i => i.status === "Abgeholt", ueberlassen: i => i.status === "Überlassen" };
  const f = FIL[FILTER] || FIL.alle;
  const base = OWNER_F ? ITEMS.filter(i => i.owner_id === OWNER_F) : ITEMS;
  const list = base.filter(f);
  $("t-teile").innerHTML = `
    <div class="bar"><h2 class="grow" style="margin:0">Teile${OWNER_F ? ` von ${esc(ownerName(OWNER_F))} <button class="ghost" data-ownerf-x style="font-size:.8rem;vertical-align:middle">alle Owner ×</button>` : ""}</h2>
      <div class="chips">${[["alle", "Alle"], ["aktiv", "Verfügbar"], ["verkauft", "Verkauft"], ["ueberlassen", "Überlassen"], ["holtab", "Holt ab"], ["abgeholt", "Abgeholt"]].map(([k, t]) => `<button data-filter="${k}" class="${k === FILTER ? "on" : ""}">${t} <small>${base.filter(FIL[k]).length}</small></button>`).join("")}</div>
      <button class="btn" data-new-item>+ Neues Teil</button></div>
    <div class="grid">${list.map(i => `<button class="it" data-item="${i.id}"><div class="ph">${thumb(i.foto_pfad) ? `<img src="${esc(thumb(i.foto_pfad))}" alt="" loading="lazy">` : ""}</div>
      <div class="b"><b>${esc(i.titel || i.nr)}</b>${esc(i.nr)} · ${esc(i.groesse || "–")} · ${i.preis != null ? chf(i.preis) : "–"}<br>${esc(ownerName(i.owner_id))}<br><span class="st ${esc(i.status)}">${esc(i.status)}</span></div></button>`).join("") || "<p>Keine Teile.</p>"}</div>`;
}
function itemForm(i) {
  const isNew = !i.id;
  const opt = (arr, v) => arr.map(x => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`).join("");
  const s = shares(i);
  openPanel(`
    <h2>${isNew ? "Neues Teil" : esc(i.nr)}</h2>
    ${!isNew && thumb(i.foto_pfad) ? `<img class="photo" src="${esc(thumb(i.foto_pfad))}" alt="">` : ""}
    <form id="itemForm" class="form">
      <label class="full">Foto${isNew ? "" : " ersetzen"}<input type="file" id="i-foto" accept="image/*"></label>
      <label class="full">Titel<input id="i-titel" value="${esc(i.titel || "")}"></label>
      <label>Kategorie<select id="i-kat">${opt(CATS, i.kategorie || "Oberteile")}</select></label>
      <label>Grösse<input id="i-groesse" value="${esc(i.groesse || "")}"></label>
      <label>Marke<input id="i-marke" value="${esc(i.marke || "")}"></label>
      <label>Material<input id="i-material" value="${esc(i.material || "")}"></label>
      <label>Farben<input id="i-farben" value="${esc(i.farben || "")}"></label>
      <label>Preis CHF<input id="i-preis" type="number" step="0.05" min="0" value="${i.preis != null ? i.preis : ""}"></label>
      <label>Owner<select id="i-owner">${OWNERS.map(o => `<option value="${o.id}" ${o.id === (i.owner_id || SELF) ? "selected" : ""}>${esc(o.id)} · ${esc(ownerName(o.id))}</option>`).join("")}</select></label>
      <label>Art<select id="i-stufe"><option value="Stange" ${i.stufe !== "Upcycling" ? "selected" : ""}>Normal</option><option value="Upcycling" ${i.stufe === "Upcycling" ? "selected" : ""}>Upcycling</option></select></label>
      <label>Designer:in (Collab)<input id="i-collab" value="${esc(i.collab_designer || "")}" placeholder="leer = keine Collab"></label>
      <label>Status<select id="i-status">${opt(STATUSES.includes(i.status) || !i.status ? STATUSES : STATUSES.concat(i.status), i.status || "Verfügbar")}</select></label>
      <label class="full">Geschichte <small>(erscheint im Shop)</small><textarea id="i-geschichte" rows="3" maxlength="600">${esc(i.geschichte || "")}</textarea></label>
      <div class="full" id="g-pick"></div>
      <input type="hidden" id="i-gnr" value="${i.geschichte_nr || ""}">
      <label class="full">Notiz<textarea id="i-notiz" rows="2">${esc(i.notiz || "")}</textarea></label>
      <div class="full note">Aufteilung: <b>${esc(s.rule)}</b>${i.preis ? ` · bei ${chf(i.verkauf_preis || i.preis)}: Owner ${chf(s.owner)}${s.designer ? `, Designer:in ${chf(s.designer)}` : ""}, wir ${chf(s.af)}` : ""}</div>
      <div class="full acts"><button class="btn" type="submit">Speichern</button>
        ${!isNew && i.status !== "Verkauft" ? `<button class="btn li" type="button" data-sell="${i.id}">Als verkauft markieren</button>` : ""}
        ${!isNew && i.status === "Verkauft" ? `<span>Verkauft am ${fmtD(i.verkauf_datum)} für ${chf(i.verkauf_preis)}${i.owner_id !== SELF ? ` · ${i.ausbezahlt_am ? "ausbezahlt " + fmtD(i.ausbezahlt_am) : "noch nicht ausbezahlt"}` : ""}</span>` : ""}
      </div>
    </form>`);
  $("itemForm").addEventListener("submit", e => { e.preventDefault(); saveItem(i); });
  const pick = () => {
    const oid = $("i-owner").value, o = OWNERS.find(x => x.id === oid);
    const gs = o ? GESCH.filter(g => g.owner_id === oid && g.runde === o.abgabe_datum) : [];
    const used = new Set(ITEMS.filter(x => x.owner_id === oid && x.id !== i.id && x.geschichte_nr).map(x => x.geschichte_nr));
    $("g-pick").innerHTML = gs.length ? `<small>Geschichten von ${esc(firstName(o))} – antippen zum Übernehmen:</small><div class="gpick">${gs.map(g => `<button type="button" class="gp ${used.has(g.nr) ? "used" : ""}" data-gnr="${g.nr}" data-gtxt="${esc(g.text)}"><b>${g.nr}</b> ${esc(g.text)}${used.has(g.nr) ? " <small>(schon vergeben)</small>" : ""}</button>`).join("")}</div>` : "";
  };
  pick(); $("i-owner").addEventListener("change", pick);
  $("g-pick").addEventListener("click", e => { const b = e.target.closest("[data-gnr]"); if (!b) return; $("i-geschichte").value = b.dataset.gtxt; $("i-gnr").value = b.dataset.gnr; });
}
function resizeImage(file, max, q) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error("Foto konnte nicht verarbeitet werden.")), "image/jpeg", q); };
    img.onerror = () => rej(new Error("Bild konnte nicht gelesen werden.")); img.src = url;
  });
}
async function saveItem(i) {
  const v = id => { const x = $(id).value.trim(); return x === "" ? null : x; };
  const row = { titel: v("i-titel"), kategorie: v("i-kat"), groesse: v("i-groesse"), marke: v("i-marke"), material: v("i-material"), farben: v("i-farben"),
    preis: v("i-preis") == null ? null : Number(v("i-preis")), owner_id: $("i-owner").value, stufe: $("i-stufe").value, collab_designer: v("i-collab"),
    status: $("i-status").value, notiz: v("i-notiz"), geschichte: v("i-geschichte"), geschichte_nr: v("i-geschichte") ? (Number($("i-gnr").value) || null) : null };
  try {
    const file = $("i-foto").files[0];
    if (file) {
      const path = `items/${crypto.randomUUID()}.jpg`, big = await resizeImage(file, 1600, 0.84), small = await resizeImage(file, 600, 0.78);
      let r = await sb.storage.from(BUCKET).upload(path, big, { contentType: "image/jpeg" }); if (r.error) throw r.error;
      await sb.storage.from(BUCKET).upload("thumbs/" + path, small, { contentType: "image/jpeg", upsert: true });
      URLS["thumbs/" + path] = URL.createObjectURL(small); row.foto_pfad = path;
    }
    if (row.status === "Verkauft" && i.status !== "Verkauft") {   // gleiche Logik wie «Als verkauft markieren»
      const tmp = Object.assign({}, i, row, { verkauf_preis: row.preis });
      Object.assign(row, { verkauf_preis: row.preis, verkauf_datum: today(), verkauf_provision: afPercent(tmp) });
    }
    const q = i.id ? sb.from("items").update(row).eq("id", i.id).select().single() : sb.from("items").insert(row).select().single();
    const { data, error } = await q; if (error) throw error;
    ITEMS = i.id ? ITEMS.map(x => x.id === i.id ? data : x) : [data].concat(ITEMS);
    closePanel(); renderAll(); toast("Gespeichert");
  } catch (e) { toast(nice(e), 5000); }
}
async function sellItem(id) {
  const i = ITEMS.find(x => x.id === id); if (!i) return;
  const preis = prompt("Verkaufspreis CHF", i.preis != null ? i.preis : ""); if (preis == null) return;
  const datum = prompt("Verkaufsdatum (JJJJ-MM-TT)", today()); if (!datum) return;
  const tmp = Object.assign({}, i, { verkauf_preis: Number(preis) });
  const { data, error } = await sb.from("items").update({ status: "Verkauft", verkauf_preis: Number(preis), verkauf_datum: datum, verkauf_provision: afPercent(tmp) }).eq("id", id).select().single();
  if (error) return toast(nice(error), 5000);
  ITEMS = ITEMS.map(x => x.id === id ? data : x); closePanel(); renderAll(); toast("Als verkauft gebucht · steht jetzt in den Finanzen");
}

/* ---------- Daten-Helfer (Monatsablauf) ---------- */
// Ablauf: Abgabe = Sonntag nach dem letzten Samstag des Vormonats · Verkauf ab Mittwoch danach · Ende letzter Samstag des Monats · Abholung Sonntag danach
const pd = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d || 1); };
const iso = d => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null;
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const lastSat = (y, m0) => { let d = new Date(y, m0 + 1, 0); while (d.getDay() !== 6) d = addD(d, -1); return d; };
// Feste 4-Wochen-Runden. Schlüssel einer Runde = ihr Abgabe-Sonntag (ab 31.01.2027 alle 28 Tage).
const ANKER = new Date(2027, 0, 31);
function rundeVon(x) {            // akzeptiert Abgabe-Sonntag oder (alt) einen Monatsersten
  const d = pd(x); if (!d) return null;
  const diff = Math.round((d - ANKER) / 864e5);
  if (diff % 28 === 0) return d;
  let r = ANKER; while (addD(r, 3) < d) r = addD(r, 28); return r;
}
function ablauf(key) {
  const abgabe = rundeVon(key); if (!abgabe) return null;
  const ende = addD(abgabe, 27);
  return { abgabe, start: addD(abgabe, iso(abgabe) === "2027-01-31" ? 6 : 3), ende, abholung: addD(ende, 1), status: addD(ende, -3) };
}
const rundeLabel = key => { const a = ablauf(key); return a ? `Runde ${kurzD2(a.start)} – ${kurzD2(a.ende)}` : "–"; };
const kurzD2 = d => `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getFullYear()).slice(2)}`;
const naechsteRunden = (n = 8) => { let r = ANKER; const h = addD(new Date(), -27); while (r < h) r = addD(r, 28); return Array.from({ length: n }, (_, i) => addD(r, 28 * i)); };
const WT = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const langD = d => d ? `${WT[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "–";
const kurzD = d => d ? `${WT[d.getDay()].slice(0, 2)} ${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.` : "–";
const SLOTS = ["11:30", "12:00", "12:30", "13:00", "13:30"];
const slotEnd = s => { const [h, m] = s.split(":").map(Number), t = h * 60 + m + 30; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
const slotTxt = s => s ? `${s.replace(":", ".")}–${slotEnd(s).replace(":", ".")} Uhr` : "–";
const ownerLink = o => new URL("owner.html?k=" + o.zugang_token + "&l=de", location.href).href;
const firstName = o => (o.voller_name || o.profilname || "").split(" ")[0];
const ADRESSE = "Josy, Neue Hard 10, 8005 Zürich";
const SIGN = "Herzliche Grüsse\nYesim & Anastasia\nSecondhand among Friends\nsec.amongfriends@gmail.com · @sec.amongfriends";
function gmail(to, su, body) {
  window.open(`https://mail.google.com/mail/?authuser=${encodeURIComponent(TEAM_MAIL)}&view=cm&fs=1&to=${encodeURIComponent(to || "")}&su=${encodeURIComponent(su)}&body=${encodeURIComponent(body)}`, "_blank", "noopener");
}
function calLink(o) {
  const d = pd(o.abgabe_datum); if (!d || !o.abgabe_slot) return null;
  const ymd = iso(d).replace(/-/g, ""), t1 = o.abgabe_slot.replace(":", "") + "00", t2 = slotEnd(o.abgabe_slot).replace(":", "") + "00";
  const txt = `Abgabe Owner: ${o.voller_name || o.profilname} (${o.id})`;
  const det = `${o.email || ""}\nAuszahlung: ${o.auszahlung_art === "TWINT" ? "TWINT " + (o.twint_nummer || "") : o.auszahlung_art === "Bank" ? "Bankverbindung bei Abgabe" : "–"}\nPauschale CHF 50 kassieren`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&authuser=${encodeURIComponent(TEAM_MAIL)}&text=${encodeURIComponent(txt)}&dates=${ymd}T${t1}/${ymd}T${t2}&ctz=Europe/Zurich&location=${encodeURIComponent(ADRESSE)}&details=${encodeURIComponent(det)}`;
}

/* ---------- E-Mails ---------- */
function mailZusage(o) {
  const ab = ablauf(o.abgabe_datum || o.verkaufs_monat); if (!ab) return toast("Bitte zuerst die Runde setzen.", 4000);
  gmail(o.email, `Du bist dabei – Secondhand among Friends`,
`Hallo ${firstName(o)}

Vielen Dank für deine Anmeldung! Wir freuen uns sehr: Du bist in der Runde vom ${langD(ab.start)} bis ${langD(ab.ende)} als Owner bei Secondhand among Friends dabei.

Deine Abgabe: ${langD(ab.abgabe)}, zwischen 11.30 und 14 Uhr
im Josy, der Abteilung für Kreislaufwirtschaft der Stadt Zürich (Neue Hard 10, 8005 Zürich).

Bitte wähle dein Zeitfenster (30 Minuten) und wie du dein Geld erhalten möchtest:
👉 Zeitfenster & Auszahlung wählen:
${ownerLink(o)}

Kurz zur Erinnerung:
– Bis zu 20 Teile, nur Kleidung, gewaschen und ohne Flecken oder Löcher
– Die Pauschale von CHF 50 bezahlst du bei der Abgabe (bar, Karte oder TWINT)
– Verkauf: ${kurzD(ab.start)} bis ${kurzD(ab.ende)} · Abholung: ${kurzD(ab.abholung)}, 9.30–11.30 Uhr

Wir freuen uns auf dich und deine Teile!

${SIGN}`);
}
function mailAbsage(a) {
  gmail(a.email, "Deine Anmeldung bei Secondhand among Friends",
`Hallo ${a.vorname}

Vielen Dank für deine Anmeldung und dein Interesse an Secondhand among Friends – das freut uns sehr.

Leider können wir dich diesmal nicht als Owner aufnehmen. Wir haben pro Monat nur wenige Plätze und achten darauf, dass Grössen und Stile im Laden gut zusammenpassen.

Wir behalten deine Anmeldung gerne und melden uns, falls es zu einem späteren Zeitpunkt passt. Und natürlich bist du jederzeit herzlich willkommen, bei uns im Josy, der Abteilung für Kreislaufwirtschaft der Stadt Zürich (Neue Hard 10, 8005 Zürich), vorbeizuschauen.

${SIGN}`);
}
function mailStatus(o) {
  const ab = ablauf(o.abgabe_datum || o.verkaufs_monat); if (!ab) return toast("Bitte zuerst die Runde setzen.", 4000);
  const its = ITEMS.filter(i => i.owner_id === o.id);
  const sold = its.filter(i => i.status === "Verkauft" && (!i.ausbezahlt_am || (i.verkauf_datum && i.verkauf_datum >= iso(ab.abgabe))));
  const left = its.filter(i => IM_LADEN.includes(i.status));
  const sum = sold.reduce((s, i) => s + shares(i).owner, 0);
  sb.from("owners").update({ status_mail_am: new Date().toISOString() }).eq("id", o.id).select().single().then(r => { if (r.data) { OWNERS = OWNERS.map(x => x.id === o.id ? r.data : x); renderAll(); } });
  gmail(o.email, `Deine Runde endet bald – bitte abholen oder überlassen wählen`,
`Hallo ${firstName(o)}

Deine Runde bei Secondhand among Friends endet am ${langD(ab.ende)}. Hier ist dein aktueller Stand:

Verkauft (${sold.length}):
${sold.map(i => `– ${i.titel || i.nr} · ${chf(i.verkauf_preis || i.preis)} → für dich ${chf(shares(i).owner)}`).join("\n") || "– noch nichts"}

Noch da (${left.length}):
${left.map(i => `– ${i.titel || i.nr}`).join("\n") || "– nichts mehr, alles verkauft!"}
${sold.length ? `\nDein Anteil bis jetzt: ${chf(sum)}. Die Auszahlung kommt innerhalb einer Woche nach dem ${kurzD(ab.ende)}.\n` : ""}
${left.length ? `Abholung: ${langD(ab.abholung)}, zwischen 9.30 und 11.30 Uhr im Josy, der Abteilung für Kreislaufwirtschaft der Stadt Zürich (Neue Hard 10, 8005 Zürich).

Bitte gib uns bis ${langD(ab.ende)} an, ob du deine unverkauften Teile abholen kommst oder ob du sie uns fürs Upcycling überlässt:
👉 Abholen oder überlassen wählen:
${ownerLink(o)}

Überlässt du sie uns, informieren wir dich, sobald aus deinem Teil etwas Neues entstanden ist und verkauft wird – dann bekommst du 20 %.` : `Deinen Stand siehst du auch hier:
👉 Meine Teile:
${ownerLink(o)}`}

${SIGN}`);
}

function mailErinnerung(o) {
  const ab = ablauf(o.abgabe_datum || o.verkaufs_monat); if (!ab) return toast("Bitte zuerst die Runde setzen.", 4000);
  sb.from("owners").update({ erinnerung_mail_am: new Date().toISOString() }).eq("id", o.id).select().single().then(r => { if (r.data) { OWNERS = OWNERS.map(x => x.id === o.id ? r.data : x); renderAll(); } });
  gmail(o.email, `Bald ist es so weit – wir freuen uns auf dich!`,
`Hallo ${firstName(o)}

Am Sonntag ist es so weit: Wir können es kaum erwarten, dich und deine Stücke kennenzulernen!

Dein Termin: ${langD(ab.abgabe)}${o.abgabe_slot ? ", " + slotTxt(o.abgabe_slot) : ", zwischen 11.30 und 14 Uhr"}
im Josy, der Abteilung für Kreislaufwirtschaft der Stadt Zürich (Neue Hard 10, 8005 Zürich)

Secondhand among Friends ist ein kuratierter Laden: Zu jedem Stück gehört bei uns eine Geschichte, die wir an die nächste Person weitergeben. Magst du zu jedem deiner Teile ein, zwei Sätze schreiben? Wo hast du es getragen, was hast du damit erlebt, warum darf es jetzt weiterziehen?
Vielleicht ist das auch ein schöner Moment für dich, dich bewusst von deinen Stücken zu verabschieden.

👉 Geschichten aufschreiben:
${ownerLink(o)}

Nummeriere deine Stücke von 1 bis 20, zum Beispiel mit einem kleinen Zettel. So können wir die Geschichten vor Ort schnell zuordnen. Wir probieren selbst noch aus, was am besten funktioniert – im Termin schauen wir es gemeinsam an.

Bitte mitbringen:
– deine Teile (bis zu 20, gewaschen)
– CHF 50 Pauschale (bar, Karte oder TWINT)${o.auszahlung_art === "Bank" ? "\n– deine IBAN für die Auszahlung" : ""}

Bis Sonntag!
${SIGN}`);
}

/* ---------- OWNER ---------- */
function ownerStats(o) {
  const its = ITEMS.filter(i => i.owner_id === o.id), sold = its.filter(i => i.status === "Verkauft");
  const earned = sold.reduce((s, i) => s + shares(i).owner, 0), open = sold.filter(i => !i.ausbezahlt_am).reduce((s, i) => s + shares(i).owner, 0);
  return { total: its.length, inShop: its.filter(i => IM_LADEN.includes(i.status)).length, holtAb: its.filter(i => i.status === "Holt ab").length, ueberlassen: its.filter(i => i.status === "Überlassen").length, sold: sold.length, earned, open };
}
// Status-Mails fällig: vom Mittwoch vor Rundenende bis Samstag
function erinnerungFaellig() {
  const h = iso(new Date());
  return OWNERS.filter(o => { if (!o.abgabe_datum || !o.email) return false; const ab = pd(o.abgabe_datum), von = iso(addD(ab, -3));
    return h >= von && h <= o.abgabe_datum && !(o.erinnerung_mail_am && o.erinnerung_mail_am.slice(0, 10) >= von); });
}
function statusFaellig() {
  const h = iso(new Date());
  return OWNERS.filter(o => { const ab = ablauf(o.abgabe_datum); if (!ab || !o.email) return false;
    const offen = ITEMS.some(i => i.owner_id === o.id);
    return offen && h >= iso(ab.status) && h <= iso(ab.ende) && !(o.status_mail_am && o.status_mail_am.slice(0, 10) >= iso(ab.status)); });
}
function erinnerungLink() {
  // wiederkehrende Erinnerung: jeden 4. Mittwoch (3 Tage vor Rundenende), ab 24.03.2027, 10 Uhr
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&authuser=${encodeURIComponent(TEAM_MAIL)}&text=${encodeURIComponent("Owner-Mail 3 «Abholen oder überlassen» schicken (Lager → Owner)")}&dates=20270324T100000/20270324T103000&ctz=Europe/Zurich&recur=${encodeURIComponent("RRULE:FREQ=WEEKLY;INTERVAL=4")}&details=${encodeURIComponent("Im Lager unter Owner bei jeder Owner auf «Status-Mail» klicken. Runde endet am Samstag, Abholung Sonntag 9.30–11.30.")}`;
}
function termine() {
  const heute = iso(new Date());
  const tage = [...new Set(OWNERS.filter(o => o.abgabe_datum && o.abgabe_datum >= heute).map(o => o.abgabe_datum))].sort();
  if (!tage.length) return "";
  return `<h3 style="margin-top:1.4rem">Abgabe-Termine</h3><div class="cards">${tage.map(t => `<div class="kpi" style="min-width:240px"><small>${langD(pd(t))}</small>
    ${SLOTS.map(s => { const o = OWNERS.find(x => x.abgabe_datum === t && x.abgabe_slot === s); return `<div class="slot">${slotTxt(s)} · ${o ? `<strong class="sn">${esc(o.voller_name || o.profilname)}</strong>` : "<i>frei</i>"}</div>`; }).join("")}
    ${(() => { const off = OWNERS.filter(x => x.abgabe_datum === t && !x.abgabe_slot); return off.length ? `<div class="slot"><small>noch ohne Zeit: ${off.map(x => esc(firstName(x))).join(", ")}</small></div>` : ""; })()}</div>`).join("")}</div>`;
}
function renderOwner() {
  const os = OWNERS.filter(o => o.id !== SELF), self = OWNERS.find(o => o.id === SELF);
  const selfSold = ITEMS.filter(i => i.owner_id === SELF && i.status === "Verkauft");
  const openTotal = os.reduce((s, o) => s + ownerStats(o).open, 0);
  $("t-owner").innerHTML = `
    <h2>Owner</h2><p>Runde, Abgabe-Termin, Auszahlung und was mit unverkauften Teilen passiert. Die Pauschale ist schon beim Start bezahlt und zählt hier nicht.</p>
    <div class="cards"><div class="kpi ro"><small>Noch auszuzahlen, alle Owner</small><b>${chf(openTotal)}</b></div>
      <div class="kpi"><small>Owner</small><b>${os.length}</b></div>
      ${self ? `<div class="kpi li"><small>Eigene Teile verkauft (100 % uns)</small><b>${selfSold.length} · ${chf(selfSold.reduce((s, i) => s + (Number(i.verkauf_preis) || 0), 0))}</b></div>` : ""}</div>
    ${(() => { const f = erinnerungFaellig(); return f.length ? `<div class="alert"><b>2 · Erinnerung &amp; Geschichten fällig (${f.length})</b> – Abgabe am Sonntag. ${f.map(o => `<button class="btn" data-erinnerung="${o.id}">${esc(firstName(o))}</button>`).join(" ")}</div>` : ""; })()}
    ${(() => { const f = statusFaellig(); return f.length ? `<div class="alert"><b>3 · Abholen oder überlassen fällig (${f.length})</b> – die Runde endet am Samstag. ${f.map(o => `<button class="btn" data-status="${o.id}">${esc(firstName(o))}</button>`).join(" ")}</div>` : ""; })()}
    <p><small><a href="${esc(erinnerungLink())}" target="_blank" rel="noopener">⏰ Erinnerung für Mail 3 «Abholen oder überlassen» in Google Kalender eintragen (jeden 4. Mittwoch)</a></small></p>
    ${termine()}
    <table class="t"><tr><th>Owner</th><th>Runde · Abgabe</th><th>Auszahlung</th><th>Unverkauft</th><th class="n">Teile</th><th class="n">Verkauft</th><th class="n">Offen</th><th></th></tr>
    ${os.map(o => { const s = ownerStats(o), cl = calLink(o); return `<tr><td><b>${esc(o.voller_name || o.profilname || o.id)}</b><br><small>${esc(o.id)} · ${esc(o.email || "")}</small></td>
      <td>${o.abgabe_datum || o.verkaufs_monat ? `<button class="lnk" data-monat="${o.id}" title="Runde ändern"><b>${rundeLabel(o.abgabe_datum || o.verkaufs_monat)}</b></button><br><small>Abgabe ${kurzD(ablauf(o.abgabe_datum || o.verkaufs_monat).abgabe)} · ${o.abgabe_slot ? slotTxt(o.abgabe_slot) : "Zeit noch offen"}</small>` : `<button class="lnk" data-monat="${o.id}"><small>Runde setzen</small></button>`}</td>
      <td>${o.auszahlung_art === "TWINT" ? `TWINT<br><small>${esc(o.twint_nummer || "")}</small>` : o.auszahlung_art === "Bank" ? "Bank<br><small>bei Abgabe verlangen</small>" : "<small>offen</small>"}</td>
      <td>${o.wahl_unverkauft === "Abholen" ? "holt ab" : o.wahl_unverkauft === "Ueberlassen" ? "überlässt uns" : "<small>–</small>"}${s.holtAb ? `<br><small>${s.holtAb} Teile bereitlegen</small>` : ""}${s.ueberlassen ? `<br><small>${s.ueberlassen} Teile überlassen</small>` : ""}</td>
      <td class="n"><button class="lnk" data-show="${o.id}|alle">${s.total}</button><br><small><button class="lnk" data-show="${o.id}|aktiv">${s.inShop} im Laden</button></small></td><td class="n"><button class="lnk" data-show="${o.id}|verkauft">${s.sold}</button></td><td class="n"><b>${chf(s.open)}</b></td>
      <td class="acts-s">
        ${o.email && (o.abgabe_datum || o.verkaufs_monat) ? `<button class="ghost" data-erinnerung="${o.id}">2 · Erinnerung &amp; Geschichten${o.erinnerung_mail_am ? ` <small>✓ ${fmtD(o.erinnerung_mail_am)}</small>` : ""}</button><button class="ghost" data-status="${o.id}">3 · Abholen oder überlassen${o.status_mail_am ? ` <small>✓ ${fmtD(o.status_mail_am)}</small>` : ""}</button>` : ""}
        ${cl ? `<a class="ghost" href="${esc(cl)}" target="_blank" rel="noopener">Kalender (Abgabe)</a>` : ""}
        ${s.holtAb ? `<button class="btn li" data-abgeholt="${o.id}">abgeholt ✓</button>` : ""}
        ${s.inShop && o.wahl_unverkauft ? `<button class="ghost" data-abschluss="${o.id}" title="Normalerweise automatisch am Sonntag nach Verkaufsende">Runde jetzt abschliessen</button>` : ""}
        <button class="ghost" data-pay="${o.id}" ${s.open > 0 ? `title="Erst klicken, wenn ihr das Geld überwiesen habt"` : `disabled title="Noch nichts offen"`}>als ausbezahlt markieren</button>
        ${o.email && (o.abgabe_datum || o.verkaufs_monat) ? `<br><small>${o.zusage_mail_am ? `1 · Zusage ✓ ${fmtD(o.zusage_mail_am)} · ` : ""}automatische Mails von hallo@amongfriends.ch</small> <button class="lnk small" data-zusage="${o.id}">Zusage per Gmail</button>` : ""}</td></tr>`; }).join("") || `<tr><td colspan="8">Noch keine Owner.</td></tr>`}
    </table>`;
}
async function payOwner(id) {
  const ids = ITEMS.filter(i => i.owner_id === id && i.status === "Verkauft" && !i.ausbezahlt_am).map(i => i.id);
  if (!ids.length || !confirm(`Alle ${ids.length} verkauften Teile von ${ownerName(id)} als ausbezahlt markieren?`)) return;
  const { data, error } = await sb.from("items").update({ ausbezahlt_am: today() }).in("id", ids).select();
  if (error) return toast(nice(error), 5000);
  ITEMS = ITEMS.map(x => (data.find(d => d.id === x.id)) || x); renderAll(); toast("Als ausbezahlt markiert");
}
const askRunde = (def) => {
  const rs = naechsteRunden(8), cur = def ? iso(rundeVon(def)) : null;
  const v = prompt("Welche Runde? Nummer eingeben:\n" + rs.map((r, i) => `${i + 1})  ${rundeLabel(iso(r))}  · Abgabe ${kurzD(r)}${iso(r) === cur ? "  ← aktuell" : ""}`).join("\n"), "");
  if (v == null || !v.trim()) return undefined;
  const r = rs[Number(v) - 1]; if (!r) { toast("Bitte eine Nummer aus der Liste eingeben.", 4000); return undefined; }
  return iso(r);
};
async function setMonth(id) {
  const o = OWNERS.find(x => x.id === id); if (!o) return;
  const m = askRunde(o.abgabe_datum || o.verkaufs_monat); if (!m) return;
  const neu = m !== o.abgabe_datum;
  const patch = { verkaufs_monat: m, abgabe_datum: m };
  if (neu) Object.assign(patch, { abgabe_slot: null, wahl_unverkauft: null, wahl_am: null, zusage_mail_am: null });
  const r = await sb.from("owners").update(patch).eq("id", id).select().single();
  if (r.error) return toast(nice(r.error), 5000);
  OWNERS = OWNERS.map(x => x.id === id ? r.data : x); renderAll(); toast(`${rundeLabel(m)} · Abgabe ${kurzD(pd(m))}`);
}

async function markAbgeholt(id) {
  const ids = ITEMS.filter(i => i.owner_id === id && i.status === "Holt ab").map(i => i.id);
  if (!ids.length || !confirm(`${ids.length} Teile von ${ownerName(id)} als abgeholt markieren?`)) return;
  const { data, error } = await sb.from("items").update({ status: "Abgeholt" }).in("id", ids).select();
  if (error) return toast(nice(error), 5000);
  ITEMS = ITEMS.map(x => (data.find(d => d.id === x.id)) || x); renderAll(); toast("Als abgeholt markiert");
}

async function rundeAbschliessen(id) {
  const o = OWNERS.find(x => x.id === id); if (!o || !o.wahl_unverkauft) return;
  const ziel = o.wahl_unverkauft === "Ueberlassen" ? "Überlassen" : "Holt ab";
  const ids = ITEMS.filter(i => i.owner_id === id && IM_LADEN.includes(i.status)).map(i => i.id);
  if (!ids.length || !confirm(`Runde von ${ownerName(id)} jetzt abschliessen?\n${ids.length} unverkaufte Teile → «${ziel}». Sie verschwinden damit aus dem Online-Shop.\n\n(Passiert sonst automatisch am Sonntag nach Verkaufsende.)`)) return;
  const { data, error } = await sb.from("items").update({ status: ziel }).in("id", ids).select();
  if (error) return toast(nice(error), 5000);
  ITEMS = ITEMS.map(x => (data.find(d => d.id === x.id)) || x); renderAll(); toast(`${ids.length} Teile → ${ziel}`);
}

/* ---------- ANMELDUNGEN ---------- */
function anmRow(a) {
  return `<tr class="click" data-anm="${a.id}"><td>${fmtD(a.created_at)}</td><td><b>${esc(a.vorname)} ${esc(a.nachname || "")}</b></td><td>${esc(a.groesse_oben || "–")}</td><td>${esc(a.groesse_unten || "–")}</td><td>${a.wunsch_monat ? rundeLabel(a.wunsch_monat) : "egal"}</td><td><span class="st ${a.status === "Angenommen" ? "Verkauft" : a.status === "Neu" ? "Neu" : ""}">${esc(a.status === "Absage" ? "Abgelehnt" : a.status)}</span></td></tr>`;
}
function renderAnm() {
  const order = { Neu: 0, Warteliste: 1, Angenommen: 2 };
  const sorted = ANM.slice().sort((a, b) => ((order[a.status] ?? 9) - (order[b.status] ?? 9)) || (b.created_at > a.created_at ? 1 : -1));
  const aktiv = sorted.filter(a => a.status !== "Absage"), ab = sorted.filter(a => a.status === "Absage");
  const head = `<tr><th>Eingang</th><th>Name</th><th>Grösse oben</th><th>Grösse unten</th><th>Wunschrunde</th><th>Status</th></tr>`;
  $("t-anm").innerHTML = `<h2>Owner-Anmeldungen</h2><p>Antippen, um anzunehmen oder abzulehnen. Wichtig ist vor allem die Grösse.</p>
    <table class="t">${head}${aktiv.map(anmRow).join("") || `<tr><td colspan="6">Keine offenen Anmeldungen.</td></tr>`}</table>
    ${ab.length ? `<h3 style="margin-top:2rem">Abgelehnt (${ab.length})</h3><p><small>Bleiben gespeichert, falls ihr später darauf zurückkommen wollt.</small></p><table class="t muted">${head}${ab.map(anmRow).join("")}</table>` : ""}`;
}
function anmPanel(a) {
  const o = a.owner_id ? OWNERS.find(x => x.id === a.owner_id) : null;
  openPanel(`<h2>${esc(a.vorname)} ${esc(a.nachname || "")}</h2>
    <dl class="kv"><dt>Status</dt><dd>${esc(a.status === "Absage" ? "Abgelehnt" : a.status)}${a.owner_id ? " · " + esc(a.owner_id) : ""}</dd><dt>E-Mail</dt><dd>${esc(a.email)}</dd><dt>Telefon</dt><dd>${esc(a.telefon || "–")}</dd>
    <dt>Instagram</dt><dd>${esc(a.instagram || "–")}</dd><dt>Grösse oben</dt><dd><b>${esc(a.groesse_oben || "–")}</b></dd><dt>Grösse unten</dt><dd><b>${esc(a.groesse_unten || "–")}</b></dd>
    <dt>Wunschrunde</dt><dd>${a.wunsch_monat ? rundeLabel(a.wunsch_monat) : "egal"}</dd><dt>Nachricht</dt><dd>${esc(a.nachricht || "–")}</dd><dt>Eingang</dt><dd>${fmtD(a.created_at)}</dd></dl>
    <div class="acts">
      ${a.status === "Neu" || a.status === "Warteliste" ? `<button class="btn li" data-accept="${a.id}">Annehmen</button><button class="btn ro" data-reject="${a.id}">Ablehnen</button>` : ""}
      ${a.status === "Angenommen" && o ? `<button class="ghost" data-zusage="${o.id}">Zusage nochmals per Gmail</button>` : ""}
      ${a.status === "Absage" ? `<button class="btn" data-absage="${a.id}">E-Mail schreiben</button><button class="ghost" data-accept="${a.id}">Doch annehmen</button>` : ""}
    </div>
    <p class="note">${a.status === "Angenommen" ? "Die Zusage-Mail (Abgabe-Datum und persönlicher Link) wurde automatisch von hallo@amongfriends.ch verschickt. Antworten landen in eurem Gmail." : a.status === "Absage" ? "«E-Mail schreiben» öffnet Gmail mit einer höflichen Absage." : "«Annehmen» legt sie als Owner an (80 % / 20 %), berechnet das Abgabe-Datum aus ihrer Wunschrunde und verschickt die Zusage-Mail automatisch."}</p>`);
}
async function acceptAnm(id) {
  const a = ANM.find(x => x.id === id); if (!a) return;
  let monat = a.wunsch_monat ? iso(rundeVon(a.wunsch_monat)) : null;
  if (!monat) { monat = askRunde(); if (!monat) return; }
  const plan = { verkaufs_monat: monat, abgabe_datum: monat, zusage_mail_am: null };
  let ownerId = a.owner_id;
  if (!ownerId) {
    const o = await sb.from("owners").insert({ voller_name: [a.vorname, a.nachname].filter(Boolean).join(" "), profilname: a.vorname, email: a.email, telefon: a.telefon, instagram: a.instagram, provision_prozent: OWNER_AF, notiz: [a.groesse_oben && "oben " + a.groesse_oben, a.groesse_unten && "unten " + a.groesse_unten].filter(Boolean).join(" · ") || null, ...plan }).select().single();
    if (o.error) return toast(nice(o.error), 5000);
    OWNERS.push(o.data); ownerId = o.data.id;
  } else {
    const o = await sb.from("owners").update(plan).eq("id", ownerId).select().single();
    if (!o.error) OWNERS = OWNERS.map(x => x.id === ownerId ? o.data : x);
  }
  const r = await sb.from("anmeldungen").update({ status: "Angenommen", owner_id: ownerId, status_monat: monat, bearbeitet_am: new Date().toISOString() }).eq("id", id).select().single();
  if (r.error) return toast(nice(r.error), 5000);
  ANM = ANM.map(x => x.id === id ? r.data : x); renderAll(); anmPanel(r.data); toast(`Angenommen · Zusage-Mail geht automatisch raus · Abgabe ${kurzD(pd(plan.abgabe_datum))}`, 5000);
}
async function rejectAnm(id) {
  if (!confirm("Diese Anmeldung ablehnen?")) return;
  const r = await sb.from("anmeldungen").update({ status: "Absage", bearbeitet_am: new Date().toISOString() }).eq("id", id).select().single();
  if (r.error) return toast(nice(r.error), 5000);
  ANM = ANM.map(x => x.id === id ? r.data : x); renderAll(); anmPanel(r.data); toast("Abgelehnt");
}
function mailTo(to, name) { gmail(to, "Secondhand among Friends", `Hallo ${name || ""}\n\n\n\n${SIGN}`); }

/* ---------- FINANZEN (Buchhaltung) ---------- */
let FIN_M = "";
function renderFin() {
  const sold = ITEMS.filter(i => i.status === "Verkauft" && i.verkauf_datum);
  const months = [...new Set(sold.map(i => i.verkauf_datum.slice(0, 7)).concat(EIN.map(e => (e.datum || "").slice(0, 7))))].filter(Boolean).sort().reverse();
  if (!FIN_M) FIN_M = months[0] || today().slice(0, 7);
  const inM = sold.filter(i => i.verkauf_datum.slice(0, 7) === FIN_M), einM = EIN.filter(e => (e.datum || "").slice(0, 7) === FIN_M);
  const sum = k => inM.reduce((s, i) => s + shares(i)[k], 0), umsatz = inM.reduce((s, i) => s + (Number(i.verkauf_preis) || 0), 0);
  const einSum = einM.reduce((s, e) => s + (Number(e.betrag) || 0), 0);
  $("t-fin").innerHTML = `
    <div class="bar"><h2 class="grow" style="margin:0">Buchhaltung</h2>
      <label>Monat<select id="finM">${(months.includes(FIN_M) ? months : [FIN_M].concat(months)).map(m => `<option value="${m}" ${m === FIN_M ? "selected" : ""}>${monthLabel(m + "-01")}</option>`).join("")}</select></label></div>
    <div class="cards">
      <div class="kpi"><small>Umsatz Verkäufe</small><b>${chf(umsatz)}</b></div>
      <div class="kpi ro"><small>Davon an Owners</small><b>${chf(sum("owner"))}</b></div>
      ${sum("designer") ? `<div class="kpi"><small>Davon an Designer:innen</small><b>${chf(sum("designer"))}</b></div>` : ""}
      <div class="kpi li"><small>Für uns aus Verkäufen</small><b>${chf(sum("af"))}</b></div>
      <div class="kpi"><small>Weitere Einnahmen</small><b>${chf(einSum)}</b></div>
      <div class="kpi bk"><small>Total für Among Friends</small><b>${chf(sum("af") + einSum)}</b></div>
    </div>
    <h3>Verkäufe</h3>
    <table class="t"><tr><th>Datum</th><th>Teil</th><th>Owner</th><th>Regel</th><th class="n">Preis</th><th class="n">Owner</th><th class="n">Designer:in</th><th class="n">Uns</th></tr>
    ${inM.map(i => { const s = shares(i); return `<tr class="click" data-item="${i.id}"><td>${fmtD(i.verkauf_datum)}</td><td>${esc(i.nr)} · ${esc(i.titel || "")}</td><td>${esc(ownerName(i.owner_id))}</td><td><small>${esc(s.rule)}</small></td><td class="n">${chf(i.verkauf_preis)}</td><td class="n">${chf(s.owner)}</td><td class="n">${s.designer ? chf(s.designer) : "–"}</td><td class="n">${chf(s.af)}</td></tr>`; }).join("") || `<tr><td colspan="8">Noch keine Verkäufe in diesem Monat. Ein Teil als «verkauft» markieren – es erscheint dann automatisch hier.</td></tr>`}
    ${inM.length ? `<tr class="sum"><td colspan="4">Total</td><td class="n">${chf(umsatz)}</td><td class="n">${chf(sum("owner"))}</td><td class="n">${chf(sum("designer"))}</td><td class="n">${chf(sum("af"))}</td></tr>` : ""}</table>
    <h3 style="margin-top:28px">Weitere Einnahmen</h3>
    <form id="einForm" class="bar"><input id="e-datum" type="date" value="${FIN_M === today().slice(0, 7) ? today() : FIN_M + "-01"}"><select id="e-art">${EIN_ARTEN.map(a => `<option>${a}</option>`).join("")}</select>
      <input id="e-betrag" type="number" step="0.05" min="0" placeholder="CHF" style="width:110px"><input id="e-notiz" placeholder="Notiz" class="grow"><button class="btn">+ Eintragen</button></form>
    <table class="t"><tr><th>Datum</th><th>Art</th><th>Notiz</th><th class="n">Betrag</th></tr>
    ${einM.map(e => `<tr><td>${fmtD(e.datum)}</td><td>${esc(e.art)}</td><td>${esc(e.notiz || "")}</td><td class="n">${chf(e.betrag)}</td></tr>`).join("") || `<tr><td colspan="4">Keine weiteren Einnahmen in diesem Monat.</td></tr>`}</table>`;
  $("finM").addEventListener("change", e => { FIN_M = e.target.value; renderFin(); });
  $("einForm").addEventListener("submit", async e => {
    e.preventDefault(); const betrag = Number($("e-betrag").value); if (!betrag) return toast("Bitte einen Betrag eingeben");
    const { data, error } = await sb.from("einnahmen").insert({ datum: $("e-datum").value, art: $("e-art").value, betrag, anzahl: 1, notiz: $("e-notiz").value.trim() || null }).select().single();
    if (error) return toast(nice(error), 5000); EIN.unshift(data); renderFin(); toast("Eingetragen");
  });
}

/* ---------- Klicks ---------- */
document.addEventListener("click", e => {
  const t = e.target;
  const f = t.closest("[data-filter]"); if (f) { FILTER = f.dataset.filter; renderTeile(); }
  if (t.closest("[data-new-item]")) itemForm({});
  const it = t.closest("[data-item]"); if (it) { const i = ITEMS.find(x => x.id === it.dataset.item); if (i) itemForm(i); }
  const s = t.closest("[data-sell]"); if (s) sellItem(s.dataset.sell);
  const p = t.closest("[data-pay]"); if (p) payOwner(p.dataset.pay);
  const a = t.closest("[data-anm]"); if (a) { const x = ANM.find(y => y.id === a.dataset.anm); if (x) anmPanel(x); }
  const ac = t.closest("[data-accept]"); if (ac) acceptAnm(ac.dataset.accept);
  const rj = t.closest("[data-reject]"); if (rj) rejectAnm(rj.dataset.reject);
  const m = t.closest("[data-mail]"); if (m) mailTo(m.dataset.mail, m.dataset.name);
  const er = t.closest("[data-erinnerung]"); if (er) { const o = OWNERS.find(x => x.id === er.dataset.erinnerung); if (o) mailErinnerung(o); }
  const zu = t.closest("[data-zusage]"); if (zu) { const o = OWNERS.find(x => x.id === zu.dataset.zusage); if (o) mailZusage(o); }
  const stt = t.closest("[data-status]"); if (stt) { const o = OWNERS.find(x => x.id === stt.dataset.status); if (o) mailStatus(o); }
  const ab = t.closest("[data-absage]"); if (ab) { const x = ANM.find(y => y.id === ab.dataset.absage); if (x) mailAbsage(x); }
  const mo = t.closest("[data-monat]"); if (mo) setMonth(mo.dataset.monat);
  const ag = t.closest("[data-abgeholt]"); if (ag) markAbgeholt(ag.dataset.abgeholt);
  const abs = t.closest("[data-abschluss]"); if (abs) rundeAbschliessen(abs.dataset.abschluss);
  const sh = t.closest("[data-show]"); if (sh) { const [oid, fl] = sh.dataset.show.split("|"); OWNER_F = oid; FILTER = fl; document.querySelector('#tabs [data-tab="teile"]').click(); renderTeile(); }
  if (t.closest("[data-ownerf-x]")) { OWNER_F = null; renderTeile(); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
boot();
