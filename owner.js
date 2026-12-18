/* Persönliche Owner-Seite (gleicher Link für die ganze Runde)
   Phase 1 (vor der Abgabe): Zeitfenster + Auszahlung wählen
   Phase 2 (nach der Abgabe): Stand der Teile + abholen oder überlassen */
"use strict";
const CFG = window.FRANKLY_CONFIG;
// schlank: direkter Aufruf der Datenbank-Funktionen, ohne grosse Bibliothek (lädt schneller)
const rpc = async (fn, args) => {
  try {
    const r = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: CFG.key, "Content-Type": "application/json" }, body: JSON.stringify(args) });
    if (!r.ok) return { data: null, error: r.status };
    return { data: await r.json(), error: null };
  } catch (e) { return { data: null, error: e }; }
};
const sb = { rpc };
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TOKEN = new URLSearchParams(location.search).get("k") || "";
let L = (new URLSearchParams(location.search).get("l") || (navigator.language || "de")).slice(0, 2) === "en" ? "en" : "de";
const SLOTS = ["11:30", "12:00", "12:30", "13:00", "13:30"];
const ADR = "Josy, Neue Hard 10, 8005 Zürich";
const T = {
  de: { laden: "einen moment …", fehlt: "Dieser Link funktioniert nicht. Bitte nimm den Link aus unserer E-Mail oder schreib uns: sec.amongfriends@gmail.com",
    hallo: n => `hallo ${n}.`, intro1: r => `Schön, dass du in der Runde ${r} dabei bist. Bitte wähle dein Zeitfenster für die Abgabe und wie du dein Geld erhalten möchtest.`,
    intro2: r => `Deine Runde ${r} bei Secondhand among Friends.`,
    t1: "deine Abgabe", t1info: "Wähle ein Zeitfenster (30 Minuten). Durchgestrichene Zeiten sind schon vergeben.",
    t2: "deine Auszahlung", twint: "TWINT", bank: "Bankverbindung", twintNr: "Deine TWINT-Nummer", bankInfo: "Gut – bring deine Bankverbindung (IBAN) bei der Abgabe mit. So musst du sie nicht per E-Mail schicken.",
    twintSaved: x => `Gespeichert: ${x}. Leer lassen, um sie zu behalten.`, save: "übermitteln", saved: "übermittelt ✓", edit: "Angaben ändern",
    eSlot: "Bitte wähle ein Zeitfenster.", eArt: "Bitte wähle TWINT oder Bankverbindung.", eTwint: "Bitte gib eine gültige TWINT-Nummer ein.", eBelegt: "Dieses Zeitfenster wurde gerade vergeben. Bitte wähle ein anderes.", eAllg: "Das hat nicht geklappt. Bitte versuch es nochmals.", eWahl: "Bitte wähle eine Option.", eSpaet: "Die Abholung ist schon vorbei. Bitte schreib uns: sec.amongfriends@gmail.com",
    done: (d, s) => `Danke! Deine Angaben wurden übermittelt. Dein Termin: ${d}, ${s} im ${ADR}.`,
    doneMore: "Bei Bedarf kannst du dir den Termin hier in deinen Kalender eintragen, damit du ihn nicht vergisst. Ansonsten kannst du diese Seite einfach schliessen.",
    gcal: "in Google Kalender", ics: "in Apple / Outlook Kalender",
    t3: "deine Teile", ende: (e, a) => `Deine Runde endet am ${e}. Abholung: ${a}, 9.30–11.30 Uhr.`,
    sold: "Verkauft", left: "Noch da", none: "–", anteil: x => `Dein Anteil bis jetzt: CHF ${x}`, allSold: "Alles verkauft – herzlichen Glückwunsch! Die Auszahlung kommt innerhalb einer Woche nach Ende der Runde.",
    wahlQ: "abholen oder überlassen?", wAb: d => `Ich komme meine Teile abholen – ${d}, 9.30–11.30 Uhr`, wUe: "Ich überlasse meine Teile Among Friends fürs Upcycling",
    wUeInfo: "Überlässt du sie uns, informieren wir dich, sobald aus deinem Teil etwas Neues entstanden ist und verkauft wird – dann bekommst du 20 %.",
    wOk: { Abholen: d => `Danke! Wir legen deine Teile für die Abholung bereit: ${d}, 9.30–11.30 Uhr im ${ADR}.`, Ueberlassen: () => "Danke! Deine Teile bleiben bei uns. Wir melden uns, sobald daraus etwas Neues verkauft wird." },
    wMore: { Abholen: "Trag dir die Abholung bei Bedarf in deinen Kalender ein. Ansonsten kannst du diese Seite einfach schliessen.", Ueberlassen: "Du kannst diese Seite jetzt schliessen." },
    noDate: "Dein Abgabe-Datum ist noch nicht festgelegt. Wir melden uns bei dir.",
    termin: (d, s) => `Dein Termin: ${d}, ${s} im ${ADR}.`,
    tS: "die Geschichten deiner Stücke",
    sIntro: "Secondhand among Friends ist ein kuratierter Laden: Zu jedem Stück gehört bei uns eine Geschichte, die wir an die nächste Person weitergeben. Magst du zu jedem deiner Teile ein, zwei Sätze schreiben? Wo hast du es getragen, was hast du damit erlebt, warum darf es jetzt weiterziehen? Vielleicht ist das auch ein schöner Moment, dich bewusst von deinen Stücken zu verabschieden.",
    sNum: "Nummeriere deine Stücke von 1 bis 20, zum Beispiel mit einem kleinen Zettel. So können wir die Geschichten vor Ort schnell zuordnen. Wir probieren selbst noch aus, was am besten funktioniert – im Termin schauen wir es gemeinsam an.",
    sPh: "z. B. Meine Lieblingsjacke für Konzerte – sie war bei jedem Festival dabei. Jetzt darf sie neue Abenteuer erleben.",
    sAdd: "+ weiteres Stück", sOk: n => `Danke! ${n} Geschichten sind bei uns. Wir freuen uns auf Sonntag.`, eS: "Bitte schreib mindestens eine Geschichte.",
    wt: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], mo: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
    slot: (a, b) => `${a.replace(":", ".")}–${b.replace(":", ".")} Uhr`, cal: "Abgabe bei Secondhand among Friends", cal2: "Abholung bei Secondhand among Friends" },
  en: { laden: "one moment …", fehlt: "This link doesn't work. Please use the link from our email or write to us: sec.amongfriends@gmail.com",
    hallo: n => `hi ${n}.`, intro1: r => `So happy you're with us for the round ${r}. Please choose your drop-off time and how you'd like to get paid.`,
    intro2: r => `Your round ${r} at Secondhand among Friends.`,
    t1: "your drop-off", t1info: "Choose a time slot (30 minutes). Crossed-out times are already taken.",
    t2: "your payout", twint: "TWINT", bank: "Bank transfer", twintNr: "Your TWINT number", bankInfo: "Great – bring your bank details (IBAN) to the drop-off, so you don't have to send them by email.",
    twintSaved: x => `Saved: ${x}. Leave empty to keep it.`, save: "submit", saved: "submitted ✓", edit: "change my details",
    eSlot: "Please choose a time slot.", eArt: "Please choose TWINT or bank transfer.", eTwint: "Please enter a valid TWINT number.", eBelegt: "This slot was just taken. Please choose another one.", eAllg: "That didn't work. Please try again.", eWahl: "Please choose an option.", eSpaet: "Pick-up day is over. Please write to us: sec.amongfriends@gmail.com",
    done: (d, s) => `Thank you! Your details have been submitted. Your appointment: ${d}, ${s} at ${ADR}.`,
    doneMore: "If you like, add the appointment to your calendar below so you don't forget it. Otherwise you can simply close this page.",
    gcal: "add to Google Calendar", ics: "add to Apple / Outlook",
    t3: "your pieces", ende: (e, a) => `Your round ends on ${e}. Pick-up: ${a}, 9.30–11.30 am.`,
    sold: "Sold", left: "Still here", none: "–", anteil: x => `Your share so far: CHF ${x}`, allSold: "Everything sold – congratulations! Your payout comes within one week after the round ends.",
    wahlQ: "pick up or leave to us?", wAb: d => `I'll pick up my pieces – ${d}, 9.30–11.30 am`, wUe: "I'll leave my pieces to Among Friends for upcycling",
    wUeInfo: "If you leave them to us, we'll let you know as soon as something new made from your piece sells – you then get 20 %.",
    wOk: { Abholen: d => `Thank you! We'll have your pieces ready for pick-up: ${d}, 9.30–11.30 am at ${ADR}.`, Ueberlassen: () => "Thank you! Your pieces stay with us. We'll let you know when something new made from them sells." },
    wMore: { Abholen: "If you like, add the pick-up to your calendar. Otherwise you can simply close this page.", Ueberlassen: "You can close this page now." },
    noDate: "Your drop-off date isn't set yet. We'll get in touch.",
    termin: (d, s) => `Your appointment: ${d}, ${s} at ${ADR}.`,
    tS: "the stories of your pieces",
    sIntro: "Secondhand among Friends is a curated shop: every piece comes with a story that we pass on to its next owner. Would you write one or two sentences about each of your pieces? Where did you wear it, what did you experience in it, why is it time to let it go? Maybe it's also a nice moment to consciously say goodbye to your pieces.",
    sNum: "Number your pieces from 1 to 20, for example with a small note. That way we can match the stories quickly at drop-off. We're still trying out what works best – we'll look at it together during your appointment.",
    sPh: "e.g. My favourite jacket for concerts – it came to every festival. Now it's ready for new adventures.",
    sAdd: "+ another piece", sOk: n => `Thank you! We have ${n} stories. See you on Sunday.`, eS: "Please write at least one story.",
    wt: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], mo: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    slot: (a, b) => `${a.replace(":", ".")}–${b.replace(":", ".")}`, cal: "Drop-off at Secondhand among Friends", cal2: "Pick-up at Secondhand among Friends" }
};
const pd = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d || 1); };
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ymd = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
const end = s => { const [h, m] = s.split(":").map(Number), t = h * 60 + m + 30; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
const longD = d => { const t = T[L]; return L === "de" ? `${t.wt[d.getDay()]}, ${d.getDate()}. ${t.mo[d.getMonth()]} ${d.getFullYear()}` : `${t.wt[d.getDay()]}, ${d.getDate()} ${t.mo[d.getMonth()]} ${d.getFullYear()}`; };
const shortD = d => L === "de" ? `${d.getDate()}. ${T[L].mo[d.getMonth()]}` : `${d.getDate()} ${T[L].mo[d.getMonth()]}`;
const money = n => (Math.round(n * 100) / 100).toFixed(2);
let D = null, SLOT = null, ART = null, WAHL = null, EDIT1 = false, EDIT2 = false, JUST = false, NSTORY = 5;

function gcalUrl(title, day, from, to) {
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${ymd(day)}T${from}/${ymd(day)}T${to}&ctz=Europe/Zurich&location=${encodeURIComponent(ADR)}`;
}
function icsDownload(title, day, from, to, name) {
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Secondhand among Friends//DE", "BEGIN:VEVENT", `UID:${TOKEN}-${ymd(day)}-${from}@amongfriends`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`, `DTSTART;TZID=Europe/Zurich:${ymd(day)}T${from}`, `DTEND;TZID=Europe/Zurich:${ymd(day)}T${to}`,
    `SUMMARY:${title}`, "LOCATION:Josy\\, Neue Hard 10\\, 8005 Zürich", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const x = document.createElement("a"); x.href = url; x.download = name; document.body.appendChild(x); x.click(); x.remove();
}
function renderStories() {
  const box = $("stories"), keep = {};
  box.querySelectorAll("textarea").forEach(x => keep[x.dataset.nr] = x.value);
  const have = {}; (D.geschichten || []).forEach(g => have[g.nr] = g.text);
  const maxNr = Math.max(NSTORY, ...Object.keys(have).map(Number), ...Object.keys(keep).map(Number), 0);
  NSTORY = Math.min(20, maxNr);
  box.innerHTML = Array.from({ length: NSTORY }, (_, i) => i + 1).map(n => `<label class="story"><b>${n}</b><textarea data-nr="${n}" maxlength="600" placeholder="${n === 1 ? esc(T[L].sPh) : ""}">${esc(keep[n] != null ? keep[n] : (have[n] || ""))}</textarea></label>`).join("");
  $("addStory").hidden = NSTORY >= 20;
}
function txt() {
  const t = T[L]; document.documentElement.lang = L;
  document.querySelectorAll("[data-t]").forEach(el => { const v = t[el.dataset.t]; if (typeof v === "string") el.textContent = v; });
  document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.l === L));
}
function render() {
  txt(); const t = T[L]; if (!D) return;
  const ab = pd(D.abgabe_datum);
  $("hallo").textContent = t.hallo(D.vorname || "");
  if (!ab) { $("intro").textContent = t.noDate; $("p1").hidden = $("p2").hidden = true; return; }
  const start = addD(ab, D.abgabe_datum.slice(0, 10) === "2027-01-31" ? 6 : 3), ende = addD(ab, 27), abhol = addD(ab, 28), runde = `${shortD(start)} – ${shortD(ende)}`;
  // Phase 2, sobald die Teile erfasst sind oder der Abgabe-Sonntag vorbei ist
  const phase2 = D.teile.length > 0 || new Date() > addD(ab, 1);
  $("intro").textContent = phase2 || (D.abgabe_slot && !EDIT1) ? t.intro2(runde) : t.intro1(runde);
  $("p1").hidden = phase2; $("p2").hidden = !phase2;

  if (!phase2) {
    const sent = !!D.abgabe_slot && !EDIT1;
    $("p1form").hidden = sent; $("done").hidden = !(sent && JUST);
    $("termin").hidden = $("storyBox").hidden = !(sent && !JUST);
    if (sent && !JUST) {
      $("terminTxt").textContent = t.termin(longD(ab), t.slot(D.abgabe_slot, end(D.abgabe_slot)));
      $("gcal3").href = gcalUrl(t.cal, ab, D.abgabe_slot.replace(":", "") + "00", end(D.abgabe_slot).replace(":", "") + "00");
      renderStories();
    }
    $("abgabeTxt").textContent = longD(ab) + " · " + ADR;
    $("slots").innerHTML = SLOTS.map(s => `<button type="button" data-s="${s}" aria-pressed="${s === SLOT}" ${D.belegt.includes(s) ? "disabled" : ""}>${t.slot(s, end(s))}</button>`).join("");
    document.querySelectorAll("#art button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === ART));
    $("twintBox").hidden = ART !== "TWINT"; $("bankInfo").hidden = ART !== "Bank";
    $("twintHint").textContent = D.twint_hinweis && D.auszahlung_art === "TWINT" ? t.twintSaved(D.twint_hinweis) : "";
    $("save").textContent = t.save;
    if (D.abgabe_slot) {
      $("doneTxt").textContent = t.done(longD(ab), t.slot(D.abgabe_slot, end(D.abgabe_slot))); $("doneMore").textContent = t.doneMore;
      $("gcal").href = gcalUrl(t.cal, ab, D.abgabe_slot.replace(":", "") + "00", end(D.abgabe_slot).replace(":", "") + "00");
    }
    return;
  }
  // Phase 2
  $("endeTxt").textContent = t.ende(longD(ende), longD(abhol));
  const sold = D.teile.filter(x => x.status === "Verkauft"), left = D.teile.filter(x => x.status !== "Verkauft");
  const sum = sold.reduce((s, x) => s + (Number(x.anteil) || 0), 0);
  $("teile").innerHTML = `<p><b>${t.sold} (${sold.length})</b></p><ul>${sold.map(x => `<li>${esc(x.titel)}</li>`).join("") || `<li>${t.none}</li>`}</ul>
    <p><b>${t.left} (${left.length})</b></p><ul>${left.map(x => `<li>${esc(x.titel)}</li>`).join("") || `<li>${t.none}</li>`}</ul>
    ${sold.length ? `<p class="ok">${t.anteil(money(sum))}</p>` : ""}${!left.length && sold.length ? `<p>${t.allSold}</p>` : ""}`;
  $("wahlBox").hidden = !left.length;
  if (left.length) {
    const sent = !!D.wahl_unverkauft && !EDIT2;
    $("wahlForm").hidden = sent; $("wahlDone").hidden = !sent;
    $("wAb").textContent = t.wAb(longD(abhol));
    document.querySelectorAll("#wahl button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === WAHL));
    $("saveWahl").textContent = t.save;
    if (D.wahl_unverkauft) {
      $("wahlOk").textContent = t.wOk[D.wahl_unverkauft](longD(abhol)); $("wahlMore").textContent = t.wMore[D.wahl_unverkauft];
      const pick = D.wahl_unverkauft === "Abholen";
      $("gcal2").hidden = $("ics2").hidden = !pick;
      if (pick) $("gcal2").href = gcalUrl(t.cal2, abhol, "093000", "113000");
    }
  }
}
async function fetchInfo() { const { data, error } = await sb.rpc("saf_owner_info", { p_token: TOKEN }); return error ? null : data; }
async function load() {
  txt();
  const bad = () => { $("msg").innerHTML = `<h1>oops.</h1><p>${esc(T[L].fehlt)}</p>`; };
  if (!/^[0-9a-f-]{36}$/i.test(TOKEN)) return bad();
  const data = await fetchInfo(); if (!data) return bad();
  D = data; SLOT = D.abgabe_slot; ART = D.auszahlung_art; WAHL = D.wahl_unverkauft;
  $("msg").hidden = true; $("main").hidden = false; render();
}
document.addEventListener("click", async e => {
  const t = T[L];
  const l = e.target.closest(".lang button"); if (l) { L = l.dataset.l; D ? render() : txt(); return; }
  const s = e.target.closest("#slots button"); if (s && !s.disabled) { SLOT = s.dataset.s; render(); return; }
  const a = e.target.closest("#art button"); if (a) { ART = a.dataset.v; render(); return; }
  const w = e.target.closest("#wahl button"); if (w) { WAHL = w.dataset.v; render(); return; }
  if (e.target.id === "edit" || e.target.id === "edit3") { EDIT1 = true; JUST = false; render(); return; }
  if (e.target.id === "addStory") { NSTORY = Math.min(20, NSTORY + 1); renderStories(); $("stories").lastElementChild.querySelector("textarea").focus(); return; }
  if (e.target.id === "saveStories") {
    $("errS").textContent = ""; $("okS").textContent = "";
    const items = [...$("stories").querySelectorAll("textarea")].map(x => ({ nr: Number(x.dataset.nr), text: x.value.trim() })).filter(x => x.text);
    if (!items.length) return $("errS").textContent = t.eS;
    e.target.disabled = true;
    const { data, error } = await sb.rpc("saf_owner_geschichten", { p_token: TOKEN, p_items: items });
    e.target.disabled = false;
    if (error || !data || !data.ok) return $("errS").textContent = t.eAllg;
    D.geschichten = items; $("okS").textContent = t.sOk(data.anzahl);
    e.target.textContent = t.saved; e.target.classList.add("sent");
    return;
  }
  if (e.target.id === "edit2") { EDIT2 = true; render(); return; }
  if (e.target.id === "save") {
    $("err").textContent = "";
    if (!SLOT) return $("err").textContent = t.eSlot;
    if (!ART) return $("err").textContent = t.eArt;
    const nr = $("twintNr").value.trim();
    if (ART === "TWINT" && !nr && !(D.auszahlung_art === "TWINT" && D.twint_hinweis)) return $("err").textContent = t.eTwint;
    e.target.disabled = true;
    const { data, error } = await sb.rpc("saf_owner_angaben", { p_token: TOKEN, p_slot: SLOT, p_art: ART, p_twint: nr || null });
    e.target.disabled = false;
    if (error || !data) return $("err").textContent = t.eAllg;
    if (!data.ok) {
      if (data.fehler === "belegt") { const f = await fetchInfo(); if (f) D = f; SLOT = null; render(); }
      return $("err").textContent = ({ belegt: t.eBelegt, twint: t.eTwint, slot: t.eSlot, art: t.eArt })[data.fehler] || t.eAllg;
    }
    const f = await fetchInfo(); if (f) { D = f; SLOT = D.abgabe_slot; ART = D.auszahlung_art; }
    $("twintNr").value = ""; EDIT1 = false; JUST = true; render(); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  if (e.target.id === "saveWahl") {
    $("errWahl").textContent = "";
    if (!WAHL) return $("errWahl").textContent = t.eWahl;
    e.target.disabled = true;
    const { data, error } = await sb.rpc("saf_owner_wahl", { p_token: TOKEN, p_wahl: WAHL });
    e.target.disabled = false;
    if (error || !data || !data.ok) return $("errWahl").textContent = data && data.fehler === "zu_spaet" ? t.eSpaet : t.eAllg;
    D.wahl_unverkauft = WAHL; EDIT2 = false; render();
  }
  if (e.target.id === "ics" && D && D.abgabe_slot) icsDownload(t.cal, pd(D.abgabe_datum), D.abgabe_slot.replace(":", "") + "00", end(D.abgabe_slot).replace(":", "") + "00", "abgabe-among-friends.ics");
  if (e.target.id === "ics2" && D) icsDownload(t.cal2, addD(pd(D.abgabe_datum), 28), "093000", "113000", "abholung-among-friends.ics");
});
document.addEventListener("input", e => {
  if (e.target.id === "twintNr" && D) render();
  if (e.target.closest && e.target.closest("#stories")) { const b = $("saveStories"); b.textContent = T[L].save; b.classList.remove("sent"); $("okS").textContent = ""; }
});
load();
