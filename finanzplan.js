/* Finanzplan zum Herumprobieren · nachgebaut aus «Among_Friends_Finanzplan_v16.xlsx»
   Die Annahmen sind Eingabefelder, alles andere rechnet sich selbst.
   Änderungen bleiben nur in diesem Browser gespeichert («Zurücksetzen» holt die Werte aus v16 zurück). */
window.FINANZPLAN = (function () {
  const SC = ["Vorsichtig", "Realistisch", "Gut"];
  const A = [ // key, Text, [vorsichtig, realistisch, gut], Einheit/Herkunft, Prozent?
    ["owner", "Owner pro Monat", [5, 5, 5], "Personen"],
    ["teile", "Teile pro Owner", [8, 8, 8], "Stück (max. 20)"],
    ["quote", "Verkaufsquote Owner-Teile", [35, 50, 60], "% verkauft im Monat", 1],
    ["preisO", "Ø Verkaufspreis Owner-Teil", [40, 45, 50], "CHF"],
    ["antO", "Anteil Among Friends am Owner-Verkauf", [20, 20, 20], "% (80 % Owner / 20 % uns)", 1],
    ["pausch", "Owner-Pauschale", [40, 40, 40], "CHF pro Owner"],
    ["afStk", "Among-Friends-Teile verkauft", [10, 20, 30], "Stück · 100 % für uns"],
    ["afPreis", "Ø Preis Among-Friends-Teil", [30, 32.5, 35], "CHF"],
    ["nichtM", "Anteil Käufe von Nichtmitgliedern", [70, 60, 50], "%", 1],
    ["zuschl", "Zuschlag Nichtmitglieder", [10, 10, 10], "CHF, nur eigene Teile und Upcycling"],
    ["upStk", "Upcycling eigen (von uns genäht)", [2, 4, 6], "Stück verkauft"],
    ["upPreis", "Ø Preis Upcycling-Teil", [70, 75, 80], "CHF"],
    ["upAnt", "Anteil Among Friends bei eigenem Upcycling", [80, 80, 80], "% (80 % uns / 20 % Owner)", 1],
    ["upMat", "Material pro Upcycling-Teil", [8, 8, 8], "CHF"],
    ["coStk", "Designer-Collab verkauft", [0, 3, 5], "Stück · Pilot ab März"],
    ["coPreis", "Ø Preis Collab-Teil", [115, 115, 115], "CHF"],
    ["coAnt", "Anteil Among Friends bei Collab", [15, 15, 15], "% (65 % Designerin / 15 % uns / 20 % Owner)", 1],
    ["vmStk", "Vermietungen", [2, 4, 8], "pro Monat"],
    ["vmPreis", "Ø Mietpreis", [50, 50, 50], "CHF"],
    ["vmAnt", "Anteil Among Friends Vermietung", [40, 40, 40], "% (60 % Owner / 40 % uns)", 1],
    ["club", "Club-Mitglieder", [10, 25, 40], "Personen"],
    ["clubB", "Ø Club-Beitrag pro Monat", [12.5, 12.5, 12.5], "CHF"],
    ["flick", "Flick-it-Aufträge", [8, 15, 25], "pro Monat"],
    ["flickE", "Ertrag pro Flick-it-Auftrag", [25, 25, 25], "CHF"],
    ["fix", "Fixkosten", [659, 659, 659], "CHF pro Monat"],
    ["std", "Stunden pro Monat", [84.5, 84.5, 84.5], "Mi, Fr, Sa (19,5 h × 4,33)"],
    ["lohn", "Stundenlohn", [25, 25, 25], "CHF · kalkulatorischer Unternehmerlohn"]
  ];
  const MONTHS12 = ["Feb 2027", "Mär 2027", "Apr 2027", "Mai 2027", "Jun 2027", "Jul 2027", "Aug 2027", "Sep 2027", "Okt 2027", "Nov 2027", "Dez 2027", "Jan 2028"];
  const DEF12 = [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 2, 2];
  const KEY = "saf-finanzplan-v16";
  let V, S12;
  function reset() { V = {}; A.forEach(a => { V[a[0]] = a[2].slice(); }); S12 = DEF12.slice(); }
  function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.V && s.S12) { reset(); Object.assign(V, s.V); S12 = s.S12; return; } } catch (e) {} reset(); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify({ V, S12 })); } catch (e) {} }
  const p = (k, i) => { const a = A.find(x => x[0] === k); const v = Number(V[k][i]) || 0; return a[4] ? v / 100 : v; };
  function month(i) {
    const stk = p("owner", i) * p("teile", i) * p("quote", i);
    const r = {
      stk,
      pausch: p("owner", i) * p("pausch", i),
      prov: stk * p("preisO", i) * p("antO", i),
      af: p("afStk", i) * p("afPreis", i),
      zuschl: (p("afStk", i) + p("upStk", i) + p("coStk", i)) * p("nichtM", i) * p("zuschl", i),
      up: p("upStk", i) * (p("upPreis", i) * p("upAnt", i) - p("upMat", i)),
      co: p("coStk", i) * p("coPreis", i) * p("coAnt", i),
      vm: p("vmStk", i) * p("vmPreis", i) * p("vmAnt", i),
      club: p("club", i) * p("clubB", i),
      flick: p("flick", i) * p("flickE", i)
    };
    r.total = r.pausch + r.prov + r.af + r.zuschl + r.up + r.co + r.vm + r.club + r.flick;
    r.vor = r.total - p("fix", i);
    r.lohn = p("std", i) * p("lohn", i);
    r.nach = r.vor - r.lohn;
    r.stunde = Math.max(0, r.vor) / (p("std", i) || 1);
    return r;
  }
  const f = n => (n < 0 ? "−" : "") + "CHF " + Math.abs(Math.round(n)).toLocaleString("de-CH");
  const cls = n => n < 0 ? "neg" : "pos";
  function render(el) {
    if (!V) load();
    const M = SC.map((_, i) => month(i));
    const row = (t, k, money = true) => `<tr><td>${t}</td>${M.map(m => `<td class="n ${k === "nach" || k === "vor" ? cls(m[k]) : ""}">${money ? f(m[k]) : (Math.round(m[k] * 10) / 10)}</td>`).join("")}</tr>`;
    let cum = 0;
    const rows12 = MONTHS12.map((mn, j) => { const m = M[S12[j]]; cum += m.nach;
      return `<tr><td>${mn}</td><td><select data-s12="${j}">${SC.map((s, i) => `<option value="${i}" ${i === S12[j] ? "selected" : ""}>${s}</option>`).join("")}</select></td><td class="n">${f(m.total)}</td><td class="n ${cls(m.vor)}">${f(m.vor)}</td><td class="n ${cls(m.nach)}">${f(m.nach)}</td><td class="n ${cls(cum)}">${f(cum)}</td></tr>`; }).join("");
    const tot = k => MONTHS12.reduce((s, _, j) => s + M[S12[j]][k], 0);
    el.innerHTML = `
      <h2>Finanzplan</h2>
      <p>Zum Herumprobieren: Ändere die <span style="color:var(--bl);font-weight:500">blauen Annahmen</span>, alles andere rechnet sich sofort neu. Grundlage: Finanzplan v16.</p>
      <div class="bar"><button class="ghost" data-plan="reset">Zurücksetzen auf v16</button><a class="ghost" href="Among_Friends_Finanzplan_v16.xlsx" download style="text-decoration:none;color:inherit">Excel v16 herunterladen</a></div>
      <div class="cards">${SC.map((s, i) => `<div class="kpi ${i === 1 ? "li" : ""}"><small>${s} · Gewinn nach Lohn pro Monat</small><b class="${cls(M[i].nach)}">${f(M[i].nach)}</b><small>vor Lohn ${f(M[i].vor)} · ${f(M[i].stunde)}/h</small></div>`).join("")}</div>
      <h3>Ein durchschnittlicher Monat</h3>
      <table class="t"><tr><th>Einnahmen für Among Friends</th>${SC.map(s => `<th class="n">${s}</th>`).join("")}</tr>
        ${row("Verkaufte Owner-Teile (Stück)", "stk", false)}${row("Owner-Pauschalen", "pausch")}${row("20 % aus Owner-Verkäufen", "prov")}
        ${row("Among-Friends-Teile", "af")}${row("Zuschlag Nichtmitglieder", "zuschl")}${row("Upcycling eigen (nach Material)", "up")}
        ${row("Designer-Collab", "co")}${row("Vermietung", "vm")}${row("Among Friends Club", "club")}${row("Flick-it", "flick")}
        <tr class="sum"><td>Total Einnahmen</td>${M.map(m => `<td class="n">${f(m.total)}</td>`).join("")}</tr>
        ${row("Ergebnis vor Unternehmerlohn", "vor")}${row("Unternehmerlohn", "lohn")}
        <tr class="sum"><td>Gewinn nach Unternehmerlohn</td>${M.map(m => `<td class="n ${cls(m.nach)}">${f(m.nach)}</td>`).join("")}</tr>
      </table>
      <h3 style="margin-top:30px">Annahmen pro Monat</h3>
      <table class="t plan"><tr><th>Annahme</th>${SC.map(s => `<th class="n">${s}</th>`).join("")}<th>Einheit</th></tr>
        ${A.map(a => `<tr><td>${a[1]}</td>${SC.map((_, i) => `<td class="n"><input type="number" step="any" data-a="${a[0]}" data-i="${i}" value="${V[a[0]][i]}"></td>`).join("")}<td class="e">${a[3]}</td></tr>`).join("")}
      </table>
      <h3 style="margin-top:30px">Erstes Jahr: Februar 2027 bis Januar 2028</h3>
      <table class="t"><tr><th>Monat</th><th>Szenario</th><th class="n">Einnahmen</th><th class="n">Vor Lohn</th><th class="n">Nach Lohn</th><th class="n">Kumuliert</th></tr>
        ${rows12}<tr class="sum"><td>Total Jahr</td><td></td><td class="n">${f(tot("total"))}</td><td class="n">${f(tot("vor"))}</td><td class="n">${f(tot("nach"))}</td><td></td></tr></table>`;
  }
  function bind(el) {
    el.addEventListener("change", e => {
      const a = e.target.closest("[data-a]"); if (a) { V[a.dataset.a][Number(a.dataset.i)] = Number(a.value); save(); render(el); }
      const s = e.target.closest("[data-s12]"); if (s) { S12[Number(s.dataset.s12)] = Number(s.value); save(); render(el); }
    });
    el.addEventListener("click", e => { if (e.target.closest('[data-plan="reset"]')) { reset(); save(); render(el); } });
  }
  return { render, bind };
})();
