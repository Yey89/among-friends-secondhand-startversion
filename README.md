# Secondhand among Friends · Startversion

Schlanke neue Version der Website und des Lagers. Das bisherige Projekt `frankly-lager` bleibt unverändert.
Beide nutzen dieselbe Supabase-Datenbank (Projekt `frankly-lager`).

| Teil | Dateien | Inhalt |
|---|---|---|
| Website (öffentlich, Englisch) | `index.html`, `site.css`, `site.js` | Home · Browse · Become an Owner · Visit |
| Lager (Team, Login) | `lager.html`, `lager.css`, `lager.js`, `finanzplan.js` | Teile · Owner · Anmeldungen · Finanzen · Finanzplan |

Kein Build-Schritt. Hosting: GitHub Pages (Branch `main`, Ordner `/`).

## Regeln (Dezember 2026)
- Eigene Teile (`OWN-001`): 100 % Among Friends.
- Owner-Teile: 80 % Owner, 20 % Among Friends.
- Upcycling (Art «Upcycling»): 20 % Owner, 80 % Among Friends.
- Designer-Collab (Feld «Designer:in»): 65 % Designer:in, 15 % Among Friends, 20 % Owner.
- Die Owner-Pauschale wird beim Start kassiert und im Owner-Tab nicht verrechnet.

## Owner-Anmeldung
Formular schreibt in `anmeldungen` (Name, E-Mail, Telefon, Instagram, Wunschmonat, Grösse oben/unten, Nachricht).
Im Lager: Annehmen → Owner wird angelegt, Status «Angenommen». Ablehnen → «Absage». E-Mail-Knopf öffnet Gmail.

## Sicherheit
`config.js` enthält nur die Projekt-URL und den publishable Key. Nie den secret/service_role Key eintragen.
