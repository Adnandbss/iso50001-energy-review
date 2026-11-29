/* Résume labo/resultats/mesures.jsonl (mesurer.js) : tableaux par variante, horizon, type de bâtiment, énergie, année.
   Usage : node labo/scripts/resumer.js   Sorties : labo/resultats/RESUME.md (versionné) et labo/resultats/series.csv (ignoré). */
const fs = require("fs"), path = require("path");
const RES = path.resolve(__dirname, "..", "resultats");
const L = fs.readFileSync(path.join(RES, "mesures.jsonl"), "utf8").trim().split("\n").map(l => JSON.parse(l));
const M = L.filter(x => x.type === "mesure" && x.possible), C = L.filter(x => x.type === "controle"), BAT = L.filter(x => x.type === "batiment");
const pct = (v, d = 1) => v == null || !isFinite(v) ? "–" : (v * 100).toFixed(d).replace(".", ",") + " %";
const pp = v => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v * 100).toFixed(1).replace(".", ",") + " pt";
const med = a => { const b = a.filter(v => v != null && isFinite(v)).sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; };
const somme = (l, k) => l.reduce((s, g) => s + (g ? g[k] : 0), 0);
const cleS = x => x.id + "|" + x.serie;
const CATS = ["Crèche", "École", "Maison de retraite", "Bureaux"];
const VARS = [...new Set(M.map(x => x.variante))], HS = [13, 26, 52], NOMH = { 13: "3 mois", 26: "6 mois", 52: "12 mois" };
const LIB = {
  outil: "Outil (prevRetro : modèle recalé à chaque origine, fourchette recalibrée)", actuelle: "Méthode actuelle, protocole strict (recalage à chaque origine)",
  dj_base: "Base des degrés-jours choisie par série (10 à 22 °C)", rupture_3p4p: "Point de rupture 3P/4P sur la température de la semaine",
  cal_fixe: "Calendrier norvégien, via la sélection de l'intégration", cal_profil: "Semaines creuses apprises, via la sélection de l'intégration",
  cal_fixe_force: "Calendrier norvégien, facteurs imposés", cal_profil_force: "Semaines creuses apprises, facteur imposé",
  bande_emp: "Fourchette recalibrée (quantiles empiriques du test passé)", nettoyage: "Valeurs grossières retirées avant calage",
  combi_profil: "Combinaison : base DJ + semaines creuses + fourchette empirique", combi_fixe: "Combinaison : base DJ + calendrier + fourchette empirique",
  bande_saison: "Fourchette recalibrée, erreurs de la même saison", bande_conforme: "Fourchette recalibrée par prédiction conforme (facteur sur la largeur du modèle)",
  cal_fixe_conforme: "Calendrier imposé + fourchette conforme", combi_conforme: "Combinaison : base DJ + calendrier imposé + fourchette conforme"
};

/* Mesures d'une liste de résultats (une par série), pour une tranche. */
function bilan(liste, tranche = "tout") {
  const g = liste.map(x => x.acc[tranche]).filter(a => a && a.n);
  if (!g.length) return null;
  const wape = g.map(a => a.abs / a.reel), naive = g.map(a => a.absN / a.reel), gain = g.map(a => 1 - (a.abs / a.reel) / (a.absN / a.reel));
  return { series: g.length, paires: somme(g, "n"), wapeMed: med(wape), wapePool: somme(g, "abs") / somme(g, "reel"), mapeMed: med(g.map(a => a.ape / a.n)),
    biais: somme(g, "signe") / somme(g, "reel"), biaisMed: med(g.map(a => a.signe / a.reel)), couv: somme(g, "dans") / somme(g, "n"), couvMed: med(g.map(a => a.dans / a.n)),
    larg: somme(g, "larg") / somme(g, "reel"), is: somme(g, "is") / somme(g, "reel"), naiveMed: med(naive), naivePool: somme(g, "absN") / somme(g, "reel"),
    mapeNaiveMed: med(g.map(a => a.apeN / a.n)), gainMed: med(gain), mieux: gain.filter(v => v > 0.1).length, pire: gain.filter(v => v < -0.1).length,
    couvOk: g.filter(a => a.dans / a.n >= 0.7 && a.dans / a.n <= 0.9).length, couvBas: g.filter(a => a.dans / a.n < 0.7).length };
}
const sel = (v, H, f = () => true) => M.filter(x => x.variante === v && x.H === H && f(x));

let md = [];
const ligne = (...c) => md.push("| " + c.join(" | ") + " |");
const tete = (...c) => { ligne(...c); ligne(...c.map((x, i) => i ? "---:" : "---")); };
md.push("# Résumé des mesures (généré par `labo/scripts/resumer.js`)", "",
  "Jeu COFACTOR Drammen (Zenodo 10.5281/zenodo.14752397, CC BY 4.0), 45 bâtiments publics, semaines ISO 2018 à début 2022. Détail : `labo/RAPPORT.md`.",
  "Erreurs sur toutes les échéances de 1 semaine à l'horizon, sur les mêmes origines pour toutes les variantes. WAPE = Σ|prévu − réel| ÷ Σ réel (l'« erreur moyenne » de la page Prévision) ; MAPE = moyenne des |prévu − réel| ÷ réel ; biais = Σ(prévu − réel) ÷ Σ réel ; couverture = part des réels dans la fourchette à 80 % ; score d'intervalle (Winkler, α = 0,2) ÷ Σ réel : plus bas = mieux, il pénalise à la fois la largeur et les réels hors fourchette. Méthode naïve : même semaine un an plus tôt, sinon dernière valeur. « Mieux / pire » : WAPE plus bas / plus haut que la naïve de plus de 10 %, la règle de la page.", "");

// contrôles
const pireC = n => Math.max(...C.filter(c => c.nom === n).map(c => c.pire)), nbC = n => somme(C.filter(c => c.nom === n), "nb");
md.push("## Contrôles", "",
  "- Le test de l'outil (`prevRetro`, modèle recalé à chaque origine) redonne la prévision centrale et la fourchette du modèle du protocole strict du script : écart relatif maximal " + pireC("tel_quel").toExponential(1) + " sur " + nbC("tel_quel") + " prévisions.",
  "- Avec l'équation recalée à chaque origine, la vraie fonction `prevPrevoir` redonne la prévision du script : écart maximal " + pireC("strict").toExponential(1) + " sur " + nbC("strict") + " prévisions.",
  "- " + BAT.length + " bâtiments intégrés par `itgOuvrir` → `itgCalculer` → `itgCharger` ; " + new Set(M.map(cleS)).size + " séries avec au moins un test rétrospectif.", "");

// 1. méthode actuelle
md.push("## 1. Méthode actuelle", "");
for (const v of ["outil", "actuelle"]) {
  md.push("### " + LIB[v], "");
  tete("Horizon", "Séries", "WAPE médiane", "WAPE (cumul)", "MAPE médiane", "Biais", "Couverture 80 %", "WAPE naïve médiane", "Gain médian sur la naïve", "Mieux / pire que naïve");
  for (const H of HS) { const b = bilan(sel(v, H)); if (b) ligne(NOMH[H], b.series, pct(b.wapeMed), pct(b.wapePool), pct(b.mapeMed), pct(b.biais), pct(b.couv), pct(b.naiveMed), pct(b.gainMed), b.mieux + " / " + b.pire); }
  md.push("");
}
md.push("### Méthode actuelle (strict) par type de bâtiment et par énergie, horizon 6 mois", "");
tete("Groupe", "Séries", "WAPE médiane", "MAPE médiane", "Biais", "Couverture", "WAPE naïve médiane", "Gain médian", "Mieux / pire");
for (const [nom, f] of [...CATS.map(c => [c + " (électricité)", x => x.categorie === c && x.energie === "Électricité"]), ["Chaleur (tous types)", x => x.energie === "Chaleur"], ["Total", () => true]]) {
  const b = bilan(sel("actuelle", 26, f)); if (b) ligne(nom, b.series, pct(b.wapeMed), pct(b.mapeMed), pct(b.biais), pct(b.couv), pct(b.naiveMed), pct(b.gainMed), b.mieux + " / " + b.pire);
}
md.push("");

// 2. variantes
md.push("## 2. Variantes (protocole strict, mêmes origines)", "");
for (const H of HS) {
  md.push("### Horizon " + NOMH[H], "");
  tete("Variante", "WAPE médiane", "Δ WAPE méd. / actuelle", "Séries améliorées / dégradées", "MAPE médiane", "Couverture 80 %", "Séries couvertes à 70–90 % / sous 70 %", "Largeur ÷ réel", "Score d'intervalle", "Mieux / pire que naïve");
  const ref = new Map(sel("actuelle", H).map(x => [cleS(x), x.acc.tout.abs / x.acc.tout.reel]));
  for (const v of VARS.filter(v => v !== "outil")) {
    const l = sel(v, H), b = bilan(l); if (!b) continue;
    const r = l.map(x => (x.acc.tout.abs / x.acc.tout.reel) / ref.get(cleS(x)));
    ligne(LIB[v] || v, pct(b.wapeMed), pp(b.wapeMed - bilan(sel("actuelle", H)).wapeMed), r.filter(x => x < 0.99).length + " / " + r.filter(x => x > 1.01).length,
      pct(b.mapeMed), pct(b.couv), b.couvOk + " / " + b.couvBas, pct(b.larg, 0), pct(b.is, 0), b.mieux + " / " + b.pire);
  }
  md.push("");
}
md.push("Séries améliorées / dégradées : WAPE de la série plus basse / plus haute de plus de 1 % (relatif) que la méthode actuelle.", "");

// par type de bâtiment pour quelques variantes
const cles = ["actuelle", "cal_fixe_force", "cal_profil_force", "dj_base", "rupture_3p4p", "bande_conforme", "cal_fixe_conforme"].filter(v => VARS.includes(v));
md.push("### WAPE médiane par type de bâtiment, horizon 6 mois", "");
tete("Groupe", ...cles, "naïve");
for (const [nom, f] of [...CATS.map(c => [c + " (élec.)", x => x.categorie === c && x.energie === "Électricité"]), ["Chaleur", x => x.energie === "Chaleur"]]) {
  ligne(nom, ...cles.map(v => { const b = bilan(sel(v, 26, f)); return b ? pct(b.wapeMed) : "–"; }), (b => b ? pct(b.naiveMed) : "–")(bilan(sel("actuelle", 26, f))));
}
md.push("", "### Couverture de la fourchette par type de bâtiment, horizon 6 mois", "");
tete("Groupe", ...cles);
for (const [nom, f] of [...CATS.map(c => [c + " (élec.)", x => x.categorie === c && x.energie === "Électricité"]), ["Chaleur", x => x.energie === "Chaleur"]]) {
  ligne(nom, ...cles.map(v => { const b = bilan(sel(v, 26, f)); return b ? pct(b.couv) : "–"; }));
}
md.push("");

// 3. pandémie et années
md.push("## 3. Effet de la pandémie (horizon 6 mois, erreur cumulée Σ|écart| ÷ Σ réel par groupe)", "",
  "Fermeture des écoles et crèches norvégiennes au printemps 2020 : semaines du 9 mars au 4 mai 2020 (réouverture progressive du 20 avril au 11 mai).", "");
tete("Groupe", "Méthode", "Cibles 2019", "Cibles 2020", "Cibles 2021", "Semaines de fermeture 2020", "Hors fermeture");
for (const [nom, f] of [...CATS.map(c => [c + " (élec.)", x => x.categorie === c && x.energie === "Électricité"]), ["Chaleur", x => x.energie === "Chaleur"]]) {
  for (const v of ["actuelle", "naive"]) {
    const l = sel("actuelle", 26, f), w = t => { const g = l.map(x => x.acc[t]).filter(Boolean); const r = somme(g, "reel"); return r ? (v === "naive" ? somme(g, "absN") : somme(g, "abs")) / r : null; };
    const bi = t => { const g = l.map(x => x.acc[t]).filter(Boolean); const r = somme(g, "reel"); return r && v !== "naive" ? " (biais " + pct(somme(g, "signe") / r, 0) + ")" : ""; };
    ligne(nom, v === "naive" ? "naïve" : "actuelle", pct(w("an2019")), pct(w("an2020")), pct(w("an2021")), pct(w("confinement")) + bi("confinement"), pct(w("hors_confinement")));
  }
}
md.push("");

// 4. valeur aberrante dans le test de l'outil
const ab = M.filter(x => x.variante === "outil" && x.brut && x.acc.tout && x.brut.n !== x.acc.tout.n);
if (ab.length) {
  md.push("## 4. Valeurs grossières dans le test rétrospectif de l'outil", "");
  tete("Série", "Horizon", "WAPE avec la valeur", "WAPE sans", "MAPE avec", "MAPE sans");
  for (const x of ab) ligne(x.id + " " + x.serie, NOMH[x.H], pct(x.brut.abs / x.brut.reel), pct(x.acc.tout.abs / x.acc.tout.reel), pct(x.brut.ape / x.brut.n), pct(x.acc.tout.ape / x.acc.tout.n));
  md.push("");
}

// choix des variantes : bases et points de rupture retenus
const infos = (v, k) => M.filter(x => x.variante === v && x.H === 13 && x.infos).flatMap(x => x.infos.map(i => i[k])).filter(v => v != null);
const hist = a => { const c = {}; a.forEach(v => { c[v] = (c[v] || 0) + 1; }); return Object.entries(c).sort((x, y) => +x[0] - +y[0]).map(([k, n]) => k + " : " + pct(n / a.length, 0)).join(" · "); };
md.push("## 5. Ce que les variantes ont choisi (toutes origines évaluées)", "",
  "- Base des degrés-jours : " + hist(infos("dj_base", "base")), "- Point de rupture (°C) : " + hist(infos("rupture_3p4p", "tc")), "");
const facteursPris = v => { const a = M.filter(x => x.variante === v && x.H === 13 && x.infos).flatMap(x => x.infos); const c = {}; a.forEach(i => i.coefs.forEach(n => { c[n] = (c[n] || 0) + 1; })); return Object.entries(c).map(([k, n]) => k + " " + pct(n / a.length, 0)).join(" · "); };
for (const v of ["actuelle", "cal_fixe", "cal_profil", "cal_fixe_force", "rupture_3p4p"].filter(v => VARS.includes(v))) md.push("- Facteurs retenus, " + (LIB[v] || v) + " : " + facteursPris(v));
md.push("");
fs.writeFileSync(path.join(RES, "RESUME.md"), md.join("\n") + "\n");

// détail par série (ignoré par git)
const rangs = ["id;categorie;serie;energie;variante;H;origines;paires;wape;mape;biais;couverture;largeur;score_intervalle;wape_naive;mape_naive"];
for (const x of M) { const a = x.acc.tout; if (a) rangs.push([x.id, x.categorie, x.serie, x.energie, x.variante, x.H, x.origines, a.n, a.abs / a.reel, a.ape / a.n, a.signe / a.reel, a.dans / a.n, a.larg / a.reel, a.is / a.reel, a.absN / a.reel, a.apeN / a.n].join(";")); }
fs.writeFileSync(path.join(RES, "series.csv"), rangs.join("\n") + "\n");
console.log("RESUME.md et series.csv écrits (" + M.length + " mesures)");
