/* ============================================================================
   Module « Compteurs et usages » (idee-21-compteurs, préfixe cpt) : toutes les séries suivies dans un seul tableau.
   Par série, sur les 12 derniers mois : consommation, écart à la référence (énergie et %), qualité du modèle (R² et erreur type),
   état des données (périodes renseignées), dérive en cours. Chaque colonne dit une seule chose ; un clic sur une ligne ouvre
   la page Site ou UES de la série. Aucun calcul nouveau : les sommes viennent du modèle chargé, les dérives de derives().
   ============================================================================ */
const CPT = { r2: 0.75, barre: 12 };                                       // seuil d'un modèle fiable (comme la Vue d'ensemble) ; écart relatif qui remplit la demi-barre, en %
const cpt = { niveau: "*" };
const cptT = (fr, en) => { if (!EN.has(fr)) ajouterTraductions([[fr, en]]); return fr; };
const cptBrut = t => document.createTextNode(String(t));                   // nom de série : donnée du classeur, jamais traduite
/* Une ligne par série. Fenêtre : les 12 derniers mois de données (toute la période si elle est plus courte).
   Consommation et référence sont sommées sur les périodes où les deux sont connues : l'écart compare ce qui est comparable. */
function cptLignes(m) {
  const de = Math.max(m.debut, m.fin - 365 * JOUR + 1), D = derives(), sens = new Map();
  for (const e of D.episodes) if (e.ouvert) sens.set(e.serie, e.ecart > 0 ? "plus" : "moins");
  return m.series.map(sr => {
    let conso = 0, ref = 0, n = 0, connus = 0, attendus = 0;
    m.dates.forEach((t, i) => {
      if (t < de || t > m.fin) return;
      attendus++;
      if (sr.conso[i] != null) connus++;
      if (sr.conso[i] != null && sr.ref[i] != null) { conso += sr.conso[i]; ref += sr.ref[i]; n++; }
    });
    const err = sr.err ? sr.err[RANG[sr.pas]] : null;
    return { sr, nom: sr.nom, energie: sr.energie, groupe: sr.groupe, conso: n ? conso : null, ecart: n ? conso - ref : null, pct: n && ref > 0 ? (conso - ref) / ref : null,
      r2: sr.r2, err, fiable: err != null && sr.r2 != null && sr.r2 >= CPT.r2, connus, attendus, derive: sens.get(sr.nom) || null };
  });
}
function cptOuvrir(l) { etat[l.groupe === "site" ? "nomSite" : "nomUES"] = l.nom; aller(l.groupe === "site" ? "site" : "ues"); }
/* Petite barre qui part du milieu : à droite une surconsommation, à gauche une économie. La couleur est sur la barre, pas sur les chiffres. */
function cptBarre(pct) {
  if (pct == null) return null;
  const w = Math.min(50, Math.abs(pct) * 100 / CPT.barre * 50);
  return h("span", { class: "cpt-barre", "aria-hidden": "true" }, h("span", { class: pct > 0 ? "cpt-plus" : "cpt-moins", style: "width:" + w.toFixed(1) + "%" }));
}
function cptPage() {
  const m = etat.modele, toutes = cptLignes(m), lignes = toutes.filter(l => cpt.niveau === "*" || l.groupe === cpt.niveau);
  const nSite = toutes.filter(l => l.groupe === "site").length, nUes = toutes.length - nSite, faibles = toutes.filter(l => !l.fiable), enDerive = toutes.filter(l => l.derive === "plus");
  const constat = h("div", { class: "constat" + (enDerive.length ? " alerte" : "") },
    h("p", { class: "titre" }, Lg(toutes.length + " séries suivies : " + nSite + " de niveau Site et " + nUes + " usage(s). " + (enDerive.length ? enDerive.length + " en surconsommation en ce moment." : "Aucune surconsommation en cours."),
      toutes.length + " series tracked: " + nSite + " at site level and " + nUes + " use(s). " + (enDerive.length ? enDerive.length + " overconsuming right now." : "No overconsumption under way."))),
    h("p", { class: "suite" }, faibles.length ? Lg(faibles.length + " modèle(s) de référence à revoir (R² sous " + nf(CPT.r2, 2) + " ou erreur inconnue) : leurs écarts sont à lire avec prudence.", faibles.length + " baseline model(s) to review (R² under " + nf(CPT.r2, 2) + " or unknown error): read their gaps with caution.")
      : cptT("Toutes ont un modèle de référence fiable.", "All have a reliable baseline model.")));
  const filtres = h("div", { class: "filtres" }, filtre(cptT("Niveau", "Level"), segments([{ v: "*", t: cptT("Tous", "All") }, { v: "site", t: "Site" }, { v: "ues", t: "UES" }], cpt.niveau, v => { cpt.niveau = v; rendre(); })),
    h("span", { class: "note cpt-compte" }, Lg(lignes.length + " série(s) sur " + toutes.length + ", groupées par énergie, triées par consommation", lignes.length + " series out of " + toutes.length + ", grouped by energy, sorted by consumption")));
  const entetes = [cptT("Série", "Series"), cptT("Consommation", "Consumption"), cptT("Écart", "Gap"), cptT("Écart relatif", "Relative gap"), cptT("Modèle", "Model"), cptT("Données", "Data"), cptT("Dérive", "Drift")];
  const corps = [];
  for (const energie of m.energies) {
    const g = lignes.filter(l => l.energie === energie).sort((a, b) => (a.groupe === "site" ? 0 : 1) - (b.groupe === "site" ? 0 : 1) || (b.conso || 0) - (a.conso || 0));
    if (!g.length) continue;
    corps.push(h("tr", { class: "cpt-groupe" }, h("th", { colspan: entetes.length, scope: "colgroup" }, cptBrut(tr(energie)))));
    for (const l of g) corps.push(h("tr", null,
      h("th", { scope: "row" }, h("button", { type: "button", class: "lien cpt-nom", onclick: () => cptOuvrir(l) }, cptBrut(l.nom)), h("span", { class: "cpt-niveau" }, l.groupe === "site" ? "Site" : "UES")),
      h("td", { class: "cpt-nb" }, l.conso == null ? "–" : fmtEnergie(l.conso)),
      h("td", { class: "cpt-nb" }, l.ecart == null ? "–" : fmtEnergie(l.ecart, true)),
      h("td", { class: "cpt-nb cpt-rel" }, cptBarre(l.pct), h("span", null, l.pct == null ? "–" : fmtPct(l.pct, true))),
      h("td", { class: "cpt-nb" }, l.err == null ? cptT("sans modèle", "no model") : (l.r2 == null ? "" : "R² " + nf(l.r2, 2) + " ") + "± " + fmtPct(l.err), l.fiable ? null : [" ", h("span", { class: "dsn-pastille rouge" }, cptT("à revoir", "to review"))]),
      h("td", null, Lg(l.connus + " sur " + l.attendus + " périodes", l.connus + " of " + l.attendus + " periods")),
      h("td", null, h("span", { class: "dsn-pastille" + (l.derive === "plus" ? " rouge" : l.derive === "moins" ? " vert" : "") }, l.derive === "plus" ? cptT("surconsommation en cours", "overconsumption under way") : l.derive === "moins" ? cptT("économie en cours", "saving under way") : cptT("aucune", "none")))));
  }
  const table = h("section", { class: "carte cpt-carte" }, h("div", { class: "table-defile cpt-defile" }, h("table", { class: "cpt-table" },
    h("thead", null, h("tr", null, entetes.map((e, i) => h("th", { scope: "col", class: i >= 1 && i <= 4 ? "cpt-nb" : null }, e)))), h("tbody", null, corps))),
    h("div", { class: "note" }, Lg("Sur les 12 derniers mois de données, du " + fmtDate(Math.max(m.debut, m.fin - 365 * JOUR + 1)) + " au " + fmtDate(m.fin) + ". Barre vers la droite : surconsommation ; vers la gauche : économie. Un usage est compris dans son compteur général : les lignes ne s'additionnent pas. Modèle : R² et erreur type au pas de la série.",
      "Over the last 12 months of data, from " + isoJour(Math.max(m.debut, m.fin - 365 * JOUR + 1)) + " to " + isoJour(m.fin) + ". Bar to the right: overconsumption; to the left: saving. A use is included in its main meter: the rows do not add up. Model: R² and typical error at the series' time step.")));
  return [constat, filtres, table];
}
ICONES.compteurs = "M3 4h10M3 8h10M3 12h6";
ajouterPage("Analyse", "compteurs", "Compteurs et usages", "Compteurs et usages", ICONES.compteurs, cptPage);
ajouterTraductions([["Compteurs et usages", "Meters and uses"]]);
AU_CHARGEMENT.push(() => { cpt.niveau = "*"; });
/* Section du mode d'emploi, avant « partager » ; idee-9 la numérote avec les autres. */
(function cptGuide() {
  if (typeof GUIDE === "undefined" || GUIDE.some(s => s.id === "compteurs")) return;
  const rang = GUIDE.findIndex(s => s.id === "partager");
  GUIDE.splice(rang < 0 ? GUIDE.length : rang, 0, { id: "compteurs", t: ["1. Compteurs et usages : toutes les séries d'un coup d'œil", "1. Meters and uses: every series at a glance"], b: [
    ["p", "La page Compteurs et usages liste toutes les séries suivies, groupées par énergie. Pour chacune, sur les 12 derniers mois de données : la consommation, l'écart à la référence en énergie et en pourcentage, la qualité du modèle (R² et erreur type), le nombre de périodes renseignées et la dérive en cours s'il y en a une. La petite barre part du milieu : à droite une surconsommation, à gauche une économie. Un usage est compris dans son compteur général : les lignes ne s'additionnent pas. Cliquez sur un nom pour ouvrir la page Site ou UES de la série.",
      "The Meters and uses page lists every tracked series, grouped by energy. For each one, over the last 12 months of data: consumption, the gap to the baseline in energy and in percent, model quality (R² and typical error), the number of periods filled in and the ongoing drift if there is one. The small bar starts from the middle: overconsumption to the right, saving to the left. A use is included in its main meter: the rows do not add up. Click a name to open the series' Site or SEU page."],
    ["vers", [["compteurs", "Ouvrir la page Compteurs et usages", "Open the Meters and uses page"]]]] });
})();
