/* Persönliche Owner-Seite: Zeitfenster, Auszahlung, Wahl für unverkaufte Teile. Nur mit persönlichem Link (?k=...). */
"use strict";
const CFG = window.FRANKLY_CONFIG;
const sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: false } });
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TOKEN = new URLSearchParams(location.search).get("k") || "";
let L = (new URLSearchParams(location.search).get("l") || (navigator.language || "de")).slice(0, 2) === "en" ? "en" : "de";
const SLOTS = ["11:30", "12:00", "12:30", "13:00", "13:30"];
const T = {
  de: { laden: "einen moment …", fehlt: "Dieser Link funktioniert nicht. Bitte nimm den Link aus unserer E-Mail oder schreib uns: sec.amongfriends@gmail.com",
    hallo: n => `hallo ${n}.`, intro: m => `Schön, dass du in der Runde ${m} dabei bist. Bitte wähle dein Zeitfenster für die Abgabe und wie du dein Geld erhalten möchtest.`,
    t1: "deine Abgabe", t1info: "Wähle ein Zeitfenster (30 Minuten). Durchgestrichene Zeiten sind schon vergeben.",
    t2: "deine Auszahlung", twint: "TWINT", bank: "Bankverbindung", twintNr: "Deine TWINT-Nummer", bankInfo: "Gut – bring deine Bankverbindung (IBAN) bei der Abgabe mit. So musst du sie nicht per E-Mail schicken.",
    twintSaved: x => `Gespeichert: ${x}. Leer lassen, um sie zu behalten.`, save: "übermitteln", saved: "übermittelt ✓",
    eSlot: "Bitte wähle ein Zeitfenster.", eArt: "Bitte wähle TWINT oder Bankverbindung.", eTwint: "Bitte gib eine gültige TWINT-Nummer ein.", eBelegt: "Dieses Zeitfenster wurde gerade vergeben. Bitte wähle ein anderes.", eAllg: "Das hat nicht geklappt. Bitte versuch es nochmals.",
    done: (d, s) => `Danke! Deine Angaben wurden übermittelt. Dein Termin: ${d}, ${s} im Josy, Neue Hard 10, 8005 Zürich.`, doneMore: "Bei Bedarf kannst du dir den Termin hier in deinen Kalender eintragen, damit du ihn nicht vergisst. Ansonsten kannst du diese Seite einfach schliessen.", gcal: "in Google Kalender", ics: "in Apple / Outlook Kalender",
    t3: "deine Teile", sold: "Verkauft", left: "Noch da", none: "–", wahlQ: "Was soll mit deinen unverkauften Teilen passieren?",
    wAb: d => `Ich hole sie ab (${d}, 9.30–11.30 Uhr)`, wUe: "Ich überlasse sie euch fürs Upcycling",
    wUeInfo: "Überlässt du sie uns, informieren wir dich, sobald aus deinem Teil etwas Neues entstanden ist und verkauft wird – dann bekommst du 20 %.",
    wOk: { Abholen: "Danke! Wir legen deine Teile für die Abholung bereit.", Ueberlassen: "Danke! Deine Teile bleiben bei uns – wir melden uns, wenn daraus etwas Neues verkauft wird." },
    noDate: "Dein Abgabe-Datum ist noch nicht festgelegt. Wir melden uns bei dir.",
    wt: ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], mo: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
    slot: (a, b) => `${a.replace(":", ".")}–${b.replace(":", ".")} Uhr`, cal: "Abgabe bei Secondhand among Friends" },
  en: { laden: "one moment …", fehlt: "This link doesn't work. Please use the link from our email or write to us: sec.amongfriends@gmail.com",
    hallo: n => `hi ${n}.`, intro: m => `So happy you're with us for the round ${m}. Please choose your drop-off time and how you'd like to get paid.`,
    t1: "your drop-off", t1info: "Choose a time slot (30 minutes). Crossed-out times are already taken.",
    t2: "your payout", twint: "TWINT", bank: "Bank transfer", twintNr: "Your TWINT number", bankInfo: "Great – bring your bank details (IBAN) to the drop-off, so you don't have to send them by email.",
    twintSaved: x => `Saved: ${x}. Leave empty to keep it.`, save: "submit", saved: "submitted ✓",
    eSlot: "Please choose a time slot.", eArt: "Please choose TWINT or bank transfer.", eTwint: "Please enter a valid TWINT number.", eBelegt: "This slot was just taken. Please choose another one.", eAllg: "That didn't work. Please try again.",
    done: (d, s) => `Thank you! Your details have been submitted. Your appointment: ${d}, ${s} at Josy, Neue Hard 10, 8005 Zurich.`, doneMore: "If you like, add the appointment to your calendar below so you don't forget it. Otherwise you can simply close this page.", gcal: "add to Google Calendar", ics: "add to Apple / Outlook",
    t3: "your pieces", sold: "Sold", left: "Still here", none: "–", wahlQ: "What should happen to your unsold pieces?",
    wAb: d => `I'll pick them up (${d}, 9.30–11.30 am)`, wUe: "I'll leave them to you for upcycling",
    wUeInfo: "If you leave them to us, we'll let you know as soon as something new made from your piece sells – you then get 20 %.",
    wOk: { Abholen: "Thank you! We'll have your pieces ready for pick-up.", Ueberlassen: "Thank you! Your pieces stay with us – we'll let you know when something new sells." },
    noDate: "Your drop-off date isn't set yet. We'll get in touch.",
    wt: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], mo: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    slot: (a, b) => `${a.replace(":", ".")}–${b.replace(":", ".")}`, cal: "Drop-off at Secondhand among Friends" }
};
const pd = s => { if (!s) return null; const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d || 1); };
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const lastSat = (y, m0) => { let d = new Date(y, m0 + 1, 0); while (d.getDay() !== 6) d = addD(d, -1); return d; };
const end = s => { const [h, m] = s.split(":").map(Number), t = h * 60 + m + 30; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
const longD = d => { const t = T[L]; return L === "de" ? `${t.wt[d.getDay()]}, ${d.getDate()}. ${t.mo[d.getMonth()]} ${d.getFullYear()}` : `${t.wt[d.getDay()]}, ${d.getDate()} ${t.mo[d.getMonth()]} ${d.getFullYear()}`; };
const shortD = d => L === "de" ? `${d.getDate()}. ${T[L].mo[d.getMonth()]}` : `${d.getDate()} ${T[L].mo[d.getMonth()]}`;
const monthL = d => `${T[L].mo[d.getMonth()]} ${d.getFullYear()}`;
let D = null, SLOT = null, ART = null, WAHL = null;

function txt() {
  const t = T[L];
  document.documentElement.lang = L;
  document.querySelectorAll("[data-t]").forEach(el => { const v = t[el.dataset.t]; if (typeof v === "string") el.textContent = v; });
  document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.l === L));
}
function render() {
  txt(); const t = T[L];
  if (!D) return;
  const ab = pd(D.abgabe_datum), monat = ab;
  $("hallo").textContent = t.hallo(D.vorname || "");
  $("intro").textContent = ab ? t.intro(`${shortD(addD(ab, 3))} – ${shortD(addD(ab, 27))}`) : "";
  $("abgabeTxt").textContent = ab ? longD(ab) + " · Josy, Neue Hard 10, 8005 Zürich" : t.noDate;
  $("slots").innerHTML = ab ? SLOTS.map(s => `<button type="button" data-s="${s}" aria-pressed="${s === SLOT}" ${D.belegt.includes(s) ? "disabled" : ""}>${t.slot(s, end(s))}</button>`).join("") : "";
  document.querySelectorAll("#art button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === ART));
  $("twintBox").hidden = ART !== "TWINT"; $("bankInfo").hidden = ART !== "Bank";
  $("twintHint").textContent = D.twint_hinweis && D.auszahlung_art === "TWINT" ? t.twintSaved(D.twint_hinweis) : "";
  $("save").hidden = !ab;
  const unchanged = D.abgabe_slot && SLOT === D.abgabe_slot && ART === D.auszahlung_art && !($("twintNr").value.trim());
  $("save").textContent = unchanged ? t.saved : t.save; $("save").disabled = !!unchanged; $("save").classList.toggle("sent", !!unchanged);
  if (D.abgabe_slot) {
    $("done").hidden = false; $("doneTxt").textContent = t.done(longD(ab), t.slot(D.abgabe_slot, end(D.abgabe_slot))); $("doneMore").textContent = t.doneMore;
    const ymd = D.abgabe_datum.replace(/-/g, ""), a = D.abgabe_slot.replace(":", "") + "00", b = end(D.abgabe_slot).replace(":", "") + "00";
    $("gcal").href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(t.cal)}&dates=${ymd}T${a}/${ymd}T${b}&ctz=Europe/Zurich&location=${encodeURIComponent("Josy, Neue Hard 10, 8005 Zürich")}`;
  } else $("done").hidden = true;
  // Teile + Wahl: ab Verkaufsstart sichtbar
  if (monat) {
    // sichtbar, sobald Teile erfasst sind (ab der Abgabe) bis kurz nach der Abholung
    const ende = addD(ab, 27), abhol = addD(ende, 1), now = new Date();
    const show = D.teile.length > 0 && now <= addD(abhol, 1);
    $("teileBox").hidden = !show;
    if (show) {
      const sold = D.teile.filter(x => x.status === "Verkauft"), left = D.teile.filter(x => x.status !== "Verkauft");
      $("teile").innerHTML = `<p><b>${t.sold} (${sold.length})</b></p><ul>${sold.map(x => `<li>${esc(x.titel)}</li>`).join("") || `<li>${t.none}</li>`}</ul>
        <p><b>${t.left} (${left.length})</b></p><ul>${left.map(x => `<li>${esc(x.titel)}</li>`).join("") || `<li>${t.none}</li>`}</ul>`;
      $("wahlBox").hidden = !left.length;
      $("wAb").textContent = t.wAb(longD(abhol));
      document.querySelectorAll("#wahl button").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === WAHL));
      $("wahlOk").textContent = WAHL ? t.wOk[WAHL] : "";
    }
  }
}
async function load() {
  txt();
  if (!/^[0-9a-f-]{36}$/i.test(TOKEN)) { $("msg").innerHTML = `<h1>oops.</h1><p>${esc(T[L].fehlt)}</p>`; return; }
  const { data, error } = await sb.rpc("saf_owner_info", { p_token: TOKEN });
  if (error || !data) { $("msg").innerHTML = `<h1>oops.</h1><p>${esc(T[L].fehlt)}</p>`; return; }
  D = data; SLOT = D.abgabe_slot; ART = D.auszahlung_art; WAHL = D.wahl_unverkauft;
  $("msg").hidden = true; $("main").hidden = false; render();
}
document.addEventListener("click", async e => {
  const l = e.target.closest(".lang button"); if (l) { L = l.dataset.l; D ? render() : txt(); return; }
  const s = e.target.closest("#slots button"); if (s && !s.disabled) { SLOT = s.dataset.s; render(); return; }
  const a = e.target.closest("#art button"); if (a) { ART = a.dataset.v; render(); return; }
  const w = e.target.closest("#wahl button");
  if (w) {
    const { data, error } = await sb.rpc("saf_owner_wahl", { p_token: TOKEN, p_wahl: w.dataset.v });
    if (error || !data || !data.ok) { $("wahlOk").textContent = T[L].eAllg; return; }
    WAHL = w.dataset.v; D.wahl_unverkauft = WAHL; render(); return;
  }
  if (e.target.id === "save") {
    const t = T[L]; $("err").textContent = "";
    if (!SLOT) return $("err").textContent = t.eSlot;
    if (!ART) return $("err").textContent = t.eArt;
    const nr = $("twintNr") ? $("twintNr").value.trim() : "";
    if (ART === "TWINT" && !nr && !(D.auszahlung_art === "TWINT" && D.twint_hinweis)) return $("err").textContent = t.eTwint;
    e.target.disabled = true;
    const { data, error } = await sb.rpc("saf_owner_angaben", { p_token: TOKEN, p_slot: SLOT, p_art: ART, p_twint: nr || null });
    e.target.disabled = false;
    if (error || !data) return $("err").textContent = t.eAllg;
    if (!data.ok) { if (data.fehler === "belegt") { await load(); SLOT = null; render(); } return $("err").textContent = ({ belegt: t.eBelegt, twint: t.eTwint, slot: t.eSlot, art: t.eArt })[data.fehler] || t.eAllg; }
    const r = await sb.rpc("saf_owner_info", { p_token: TOKEN }); if (r.data) { D = r.data; SLOT = D.abgabe_slot; ART = D.auszahlung_art; }
    if ($("twintNr")) $("twintNr").value = "";
    render(); $("done").scrollIntoView({ behavior: "smooth", block: "center" });
  }
  if (e.target.id === "ics" && D && D.abgabe_slot) {
    const ymd = D.abgabe_datum.replace(/-/g, ""), a = D.abgabe_slot.replace(":", "") + "00", b = end(D.abgabe_slot).replace(":", "") + "00";
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Secondhand among Friends//DE", "BEGIN:VEVENT", `UID:${TOKEN}-${ymd}@amongfriends`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
      `DTSTART;TZID=Europe/Zurich:${ymd}T${a}`, `DTEND;TZID=Europe/Zurich:${ymd}T${b}`, `SUMMARY:${T[L].cal}`, "LOCATION:Josy\\, Neue Hard 10\\, 8005 Zürich", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    const x = document.createElement("a"); x.href = url; x.download = "abgabe-among-friends.ics"; document.body.appendChild(x); x.click(); x.remove();
  }
});
document.addEventListener("input", e => { if (e.target.id === "twintNr" && D) render(); });
load();
