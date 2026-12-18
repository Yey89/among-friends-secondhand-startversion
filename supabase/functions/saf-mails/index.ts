// Secondhand among Friends · automatische Mails (Resend)
// Aufrufe kommen nur aus der Datenbank (Trigger + täglicher Cron) mit geheimem Token.
//  type "anmeldung": Info an uns bei neuer Owner-Anmeldung
//  type "zusage":    Mail 1 an die Owner nach «Annehmen»
//  type "daily":     Mail 2 (3 Tage vor Abgabe) und Mail 3 (3 Tage vor Rundenende)
import { createClient } from "jsr:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const RESEND = Deno.env.get("RESEND_API_KEY") || "";
const FROM = "Secondhand among Friends <hallo@amongfriends.ch>";
const REPLY = "sec.amongfriends@gmail.com";
const SITE = "https://amongfriends.ch";
const JOSY = "im Josy, der Abteilung für Kreislaufwirtschaft der Stadt Zürich (Neue Hard 10, 8005 Zürich)";

const WT = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const MO = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const pd = (s: string) => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = (d: Date) => d.toISOString().slice(0, 10);
const add = (d: Date, n: number) => new Date(d.getTime() + n * 864e5);
const langD = (d: Date) => `${WT[d.getUTCDay()]}, ${d.getUTCDate()}. ${MO[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const kurzD = (d: Date) => `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.`;
const slotEnd = (s: string) => { const [h, m] = s.split(":").map(Number), t = h * 60 + m + 30; return `${String(Math.floor(t / 60)).padStart(2, "0")}.${String(t % 60).padStart(2, "0")}`; };
const slotTxt = (s: string) => `${s.replace(":", ".")}–${slotEnd(s)} Uhr`;
const chf = (n: number) => "CHF " + (Math.round(n * 100) / 100).toFixed(2);
const heute = () => pd(new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date()));
const ablauf = (abgabe: string) => { const a = pd(abgabe); return { abgabe: a, start: add(a, iso(a) === "2027-01-31" ? 6 : 3), ende: add(a, 27), abholung: add(a, 28), status: add(a, 24) }; };
const link = (o: any) => `${SITE}/owner.html?k=${o.zugang_token}&l=de`;
const first = (o: any) => String(o.voller_name || o.profilname || "").split(" ")[0];
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const SIGN = "Herzliche Grüsse\nYesim & Anastasia\nSecondhand among Friends\nsec.amongfriends@gmail.com · @sec.amongfriends";

// Text → einfache HTML-Mail; [[Beschriftung|URL]] wird zum Button
function html(text: string) {
  const body = esc(text).replace(/\[\[(.+?)\|(.+?)\]\]/g, (_m, l, u) =>
    `<a href="${u}" style="display:inline-block;background:#111111;color:#F7F5EF;text-decoration:none;padding:12px 22px;border-radius:30px;font-weight:600">${l}</a>`).replace(/\n/g, "<br>");
  return `<div style="font-family:Menlo,Consolas,monospace;font-size:14px;line-height:1.55;color:#111111;background:#F7F5EF;padding:28px;max-width:600px">${body}</div>`;
}
const plain = (text: string) => text.replace(/\[\[(.+?)\|(.+?)\]\]/g, "$1: $2");

async function send(to: string, subject: string, text: string) {
  if (!RESEND) throw new Error("RESEND_API_KEY fehlt");
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${RESEND}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], reply_to: REPLY, subject, text: plain(text), html: html(text) }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
}

async function mailAnmeldung(id: string) {
  const { data: a } = await sb.from("anmeldungen").select("*").eq("id", id).single();
  if (!a || a.notified_at) return "skip";
  await send(REPLY, `Neue Owner-Anmeldung: ${a.vorname} ${a.nachname || ""}`.trim(),
`Neue Owner-Anmeldung

Name: ${a.vorname} ${a.nachname || ""}
E-Mail: ${a.email}
Telefon: ${a.telefon || "–"}
Instagram: ${a.instagram || "–"}
Grösse oben: ${a.groesse_oben || "–"}
Grösse unten: ${a.groesse_unten || "–"}
Wunschrunde: ${a.wunsch_monat ? "ab " + kurzD(pd(a.wunsch_monat)) : "egal"}
Nachricht: ${a.nachricht || "–"}

[[Im Lager ansehen|${SITE}/lager.html]]`);
  await sb.from("anmeldungen").update({ notified_at: new Date().toISOString() }).eq("id", id);
  return "sent";
}

async function mailZusage(ownerId: string) {
  const { data: o } = await sb.from("owners").select("*").eq("id", ownerId).single();
  if (!o || !o.email || !o.abgabe_datum || o.zusage_mail_am) return "skip";
  const ab = ablauf(o.abgabe_datum);
  await send(o.email, "Du bist dabei – Secondhand among Friends",
`Hallo ${first(o)}

Vielen Dank für deine Anmeldung! Wir freuen uns sehr: Du bist in der Runde vom ${langD(ab.start)} bis ${langD(ab.ende)} als Owner bei Secondhand among Friends dabei.

Deine Abgabe: ${langD(ab.abgabe)}, zwischen 11.30 und 14 Uhr
${JOSY}.

Bitte wähle dein Zeitfenster (30 Minuten) und wie du dein Geld erhalten möchtest:

[[Zeitfenster & Auszahlung wählen|${link(o)}]]

Kurz zur Erinnerung:
– Bis zu 20 Teile, nur Kleidung, gewaschen und ohne Flecken oder Löcher
– Die Pauschale von CHF 50 bezahlst du bei der Abgabe (bar, Karte oder TWINT)
– Verkauf: ${kurzD(ab.start)} bis ${kurzD(ab.ende)} · Abholung: ${kurzD(ab.abholung)}, 9.30–11.30 Uhr

Wir freuen uns auf dich und deine Teile!

${SIGN}`);
  await sb.from("owners").update({ zusage_mail_am: new Date().toISOString() }).eq("id", o.id);
  return "sent";
}

async function mailErinnerung(o: any, test = false) {
  const ab = ablauf(o.abgabe_datum);
  await send(test ? REPLY : o.email, (test ? "[Test] " : "") + "Bald ist es so weit – wir freuen uns auf dich!",
`Hallo ${first(o)}

Am Sonntag ist es so weit: Wir können es kaum erwarten, dich und deine Stücke kennenzulernen!

Dein Termin: ${langD(ab.abgabe)}${o.abgabe_slot ? ", " + slotTxt(o.abgabe_slot) : ", zwischen 11.30 und 14 Uhr"}
${JOSY}

Secondhand among Friends ist ein kuratierter Laden: Zu jedem Stück gehört bei uns eine Geschichte, die wir an die nächste Person weitergeben. Magst du zu jedem deiner Teile ein, zwei Sätze schreiben? Wo hast du es getragen, was hast du damit erlebt, warum darf es jetzt weiterziehen?
Vielleicht ist das auch ein schöner Moment für dich, dich bewusst von deinen Stücken zu verabschieden.

[[Geschichten aufschreiben|${link(o)}]]

Nummeriere deine Stücke von 1 bis 20, zum Beispiel mit einem kleinen Zettel. So können wir die Geschichten vor Ort schnell zuordnen. Wir probieren selbst noch aus, was am besten funktioniert – im Termin schauen wir es gemeinsam an.

Bitte mitbringen:
– deine Teile (bis zu 20, gewaschen)
– CHF 50 Pauschale (bar, Karte oder TWINT)${o.auszahlung_art === "Bank" ? "\n– deine IBAN für die Auszahlung" : ""}${!o.abgabe_slot ? "\n\nDu hast noch kein Zeitfenster gewählt – bitte wähle es über den Link oben." : ""}

Bis Sonntag!
${SIGN}`);
  if (test) return;
  await sb.from("owners").update({ erinnerung_mail_am: new Date().toISOString() }).eq("id", o.id);
}

async function mailStatus(o: any) {
  const ab = ablauf(o.abgabe_datum);
  const { data: its } = await sb.from("items").select("titel,nr,status,preis,verkauf_preis,verkauf_datum,ausbezahlt_am,stufe,collab_designer").eq("owner_id", o.id);
  const items = its || [];
  const share = (i: any) => (Number(i.verkauf_preis ?? i.preis) || 0) * (i.stufe === "Upcycling" || i.collab_designer ? 0.2 : 0.8);
  const sold = items.filter((i: any) => i.status === "Verkauft" && (!i.ausbezahlt_am || (i.verkauf_datum && i.verkauf_datum >= iso(ab.abgabe))));
  const left = items.filter((i: any) => ["Entwurf", "Verfügbar", "Reserviert"].includes(i.status));
  if (!sold.length && !left.length) return false;
  const sum = sold.reduce((s: number, i: any) => s + share(i), 0);
  await send(o.email, "Deine Runde endet bald – bitte abholen oder überlassen wählen",
`Hallo ${first(o)}

Deine Runde bei Secondhand among Friends endet am ${langD(ab.ende)}. Hier ist dein aktueller Stand:

Verkauft (${sold.length}):
${sold.map((i: any) => `– ${i.titel || i.nr} · ${chf(Number(i.verkauf_preis ?? i.preis) || 0)} → für dich ${chf(share(i))}`).join("\n") || "– noch nichts"}

Noch da (${left.length}):
${left.map((i: any) => `– ${i.titel || i.nr}`).join("\n") || "– nichts mehr, alles verkauft!"}
${sold.length ? `\nDein Anteil bis jetzt: ${chf(sum)}. Die Auszahlung kommt innerhalb einer Woche nach dem ${kurzD(ab.ende)}.\n` : ""}
${left.length ? `Abholung: ${langD(ab.abholung)}, zwischen 9.30 und 11.30 Uhr ${JOSY}.

Bitte gib uns bis ${langD(ab.ende)} an, ob du deine unverkauften Teile abholen kommst oder ob du sie uns fürs Upcycling überlässt:

[[Abholen oder überlassen wählen|${link(o)}]]

Überlässt du sie uns, informieren wir dich, sobald aus deinem Teil etwas Neues entstanden ist und verkauft wird – dann bekommst du 20 %.` : `[[Meine Teile ansehen|${link(o)}]]`}

${SIGN}`);
  await sb.from("owners").update({ status_mail_am: new Date().toISOString() }).eq("id", o.id);
  return true;
}

async function daily() {
  const h = heute(), out: string[] = [];
  const { data: owners } = await sb.from("owners").select("*").not("abgabe_datum", "is", null).not("email", "is", null);
  for (const o of owners || []) {
    const ab = ablauf(o.abgabe_datum);
    try {
      // Mail 2: vom 3. Tag vor der Abgabe bis zum Abgabetag, einmal pro Runde
      const von2 = add(ab.abgabe, -3);
      if (h >= von2 && h <= ab.abgabe && !(o.erinnerung_mail_am && o.erinnerung_mail_am.slice(0, 10) >= iso(von2))) { await mailErinnerung(o); out.push(`erinnerung ${o.id}`); }
      // Mail 3: vom Mittwoch vor Rundenende bis Samstag, einmal pro Runde
      if (h >= ab.status && h <= ab.ende && !(o.status_mail_am && o.status_mail_am.slice(0, 10) >= iso(ab.status))) { if (await mailStatus(o)) out.push(`status ${o.id}`); }
    } catch (e) { out.push(`fehler ${o.id}: ${(e as Error).message}`); }
  }
  return out;
}

Deno.serve(async (req) => {
  try {
    const { data: t } = await sb.from("saf_settings").select("value").eq("key", "mail_token").single();
    if (!t || req.headers.get("x-saf-token") !== t.value) return new Response("forbidden", { status: 403 });
    const p = await req.json();
    let r: unknown;
    if (p.type === "anmeldung") r = await mailAnmeldung(p.id);
    else if (p.type === "zusage") r = await mailZusage(p.id);
    else if (p.type === "daily") r = await daily();
    else if (p.type === "test_erinnerung") { const { data: o } = await sb.from("owners").select("*").eq("id", p.id).single(); await mailErinnerung(o, true); r = "test sent"; }
    else return new Response("unknown", { status: 400 });
    return new Response(JSON.stringify({ ok: true, r }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ ok: false, error: (e as Error).message }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
