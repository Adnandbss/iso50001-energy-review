/* Tests du module « Compteurs et usages » (idee-21-compteurs).
   Lancer : bash outillage/tout-tester.sh .   ou   node outillage/banc.js assemble.js idee-21-compteurs/test.js */
async function test() {
  verifier.bavard = false;
  const app_ = document.getElementById("app"), proche = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= tol;
  const page = () => { etat.onglet = "compteurs"; rendre(); return texteDe(app_); };

  for (const jeu of ["classeur", "site fictif"]) {
    if (jeu === "site fictif") { accCharger(); await new Promise(r => setTimeout(r, 30)); }
    const m = etat.modele, L = cptLignes(m), de = Math.max(m.debut, m.fin - 365 * JOUR + 1);
    verifier(L.length === m.series.length && L.every((l, i) => l.nom === m.series[i].nom && l.energie === m.series[i].energie), jeu + " : une ligne par série du modèle (" + L.length + ")");
    // recalcul indépendant de chaque ligne
    let ok = true;
    for (const l of L) {
      let c = 0, r = 0, n = 0, connus = 0, att = 0;
      for (let i = 0; i < m.dates.length; i++) { const t = m.dates[i]; if (t < de || t > m.fin) continue; att++; if (l.sr.conso[i] != null) connus++; if (l.sr.conso[i] != null && l.sr.ref[i] != null) { c += l.sr.conso[i]; r += l.sr.ref[i]; n++; } }
      if (!n) { ok = ok && l.conso === null && l.ecart === null && l.pct === null; continue; }
      ok = ok && proche(l.conso, c, 1e-6 * Math.abs(c) + 1e-9) && proche(l.ecart, c - r, 1e-6 * Math.abs(c) + 1e-9) && (r > 0 ? proche(l.pct, (c - r) / r, 1e-9) : l.pct === null) && l.connus === connus && l.attendus === att;
    }
    verifier(ok, jeu + " : consommation, écart, écart relatif et périodes renseignées égaux au calcul fait à part, sur les 12 derniers mois");
    const D = derives(), plus = new Set(D.episodes.filter(e => e.ouvert && e.ecart > 0).map(e => e.serie)), moins = new Set(D.episodes.filter(e => e.ouvert && e.ecart <= 0).map(e => e.serie));
    verifier(L.every(l => (l.derive === "plus") === plus.has(l.nom) && (l.derive === "moins") === (moins.has(l.nom) && !plus.has(l.nom)) || (plus.has(l.nom) && moins.has(l.nom))), jeu + " : la colonne Dérive suit les épisodes en cours de la page Dérives");
    verifier(L.every(l => l.fiable === (l.err != null && l.r2 != null && l.r2 >= CPT.r2)), jeu + " : modèle fiable = erreur connue et R² d'au moins " + CPT.r2);
    // la page
    cpt.niveau = "*";
    let txt = page();
    const lignes = trouver(app_, n => n.tagName === "TR" && trouver(n, b => b.classList.contains("cpt-nom")).length > 0), groupes = trouver(app_, n => n.classList.contains("cpt-groupe"));
    verifier(lignes.length === L.length && groupes.length === new Set(L.map(l => l.energie)).size && txt.includes(L.length + " séries suivies"), jeu + " : la page liste toutes les séries, groupées par énergie");
    const l0 = L.find(l => l.conso != null && l.r2 != null && l.err != null) || L.find(l => l.conso != null);
    verifier(txt.includes(fmtEnergie(l0.conso)) && txt.includes(fmtEnergie(l0.ecart, true)) && (l0.r2 == null || txt.includes("R² " + nf(l0.r2, 2))) && txt.includes(l0.connus + " sur " + l0.attendus + " périodes"), jeu + " : consommation, écart, modèle et données affichés pour « " + l0.nom + " »");
    verifier(trouver(app_, n => n.classList.contains("cpt-barre")).length === L.filter(l => l.pct != null).length && trouver(app_, n => n.classList.contains("cpt-plus")).length === L.filter(l => l.pct > 0).length, jeu + " : une barre par écart, à droite pour une surconsommation");
    // filtre de niveau
    cpt.niveau = "site"; txt = page();
    verifier(trouver(app_, n => n.classList.contains("cpt-nom")).length === L.filter(l => l.groupe === "site").length && txt.includes(L.filter(l => l.groupe === "site").length + " série(s) sur " + L.length), jeu + " : filtre « Site »");
    cpt.niveau = "*"; page();
    // un clic ouvre la page de la série
    const u = L.find(l => l.groupe === "ues");
    if (u) {
      cliquer(trouver(app_, n => n.classList.contains("cpt-nom") && n.textContent === u.nom)[0]);
      verifier(etat.onglet === "ues" && etat.nomUES === u.nom && texteDe(app_).includes(u.nom), jeu + " : un clic sur un usage ouvre la page UES sur cette série");
    }
    const s = L.find(l => l.groupe === "site");
    if (s) { page(); cliquer(trouver(app_, n => n.classList.contains("cpt-nom") && n.textContent === s.nom)[0]); verifier(etat.onglet === "site" && etat.nomSite === s.nom, jeu + " : un clic sur un compteur général ouvre la page Site"); }
    LANGUE = "en"; CACHE_TR.clear();
    txt = page();
    verifier(txt.includes("series tracked") && txt.includes("Relative gap") && txt.includes("of " + l0.attendus + " periods") && !/séries suivies|Écart relatif|périodes/.test(txt), jeu + " : page en anglais");
    LANGUE = "fr"; CACHE_TR.clear();
  }
  verifier(PAGES.some(g => g.pages.some(p => p[0] === "compteurs")) && typeof ICONES.compteurs === "string", "la page est au menu, avec son icône");
  verifier(__reseau.length === 0, "aucun appel réseau");
}
