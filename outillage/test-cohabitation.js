/* Cohabitation des modules ajoutés en parallèle (16 mesure et vérification, 17 carbone, 18 degrés-jours) sur la page assemblée.
   Chaque module a ses propres tests ; ceux-ci vérifient seulement qu'ils ne s'effacent pas l'un l'autre là où ils posent du contenu au même endroit.
   Un module absent de la branche est sauté (tout-tester.sh ignore les modules absents).
   Lancer : node outillage/banc.js assemble.js outillage/test-cohabitation.js */
verifier.bavard = false;
const coCellules = (lib) => trouver(app, n => n.tagName === "TD" && /^(Coût|Cost)/.test(n.getAttribute("data-lib") || "") === (lib === "cout") && n.classList.contains("acc-gain") === (lib === "gain"));
const avecMv = typeof mvCoutNoeud === "function", avecCb = typeof cbSousLigneCo2 === "function";

for (const L of ["fr", "en"]) {
  LANGUE = L; CACHE_TR.clear(); aller("ensemble");
  const cout = coCellules("cout").map(texteDe), gain = coCellules("gain").map(texteDe), tout = texteDe(app);
  verifier(cout.length > 0, L + " : le tableau des dérives en cours a des cellules de coût (" + cout.length + ")");
  if (avecMv) verifier(cout.every(t => /±|non calculable|not computable/.test(t)), L + " : chaque coût mensuel garde son incertitude (module 16) : " + cout[0]);
  if (avecCb) verifier(cout.every(t => /CO₂e/.test(t)), L + " : chaque coût mensuel garde son CO₂e (module 17) : " + cout[0]);
  if (avecMv && avecCb) verifier(cout.every(t => t.search(/±|non calculable|not computable/) < t.search(/CO₂e/)), L + " : dans la cellule, l'incertitude précède le CO₂e");
  if (avecMv) verifier(gain.length > 0 && gain.every(t => /±|non calculable|not computable/.test(t)), L + " : la colonne « Gain si corrigée » garde son incertitude");
  if (avecMv) verifier(/ASHRAE G14 ?: \d+ \/ \d+/.test(tout), L + " : la pastille ASHRAE G14 est sur la Vue d'ensemble");
  if (avecCb) verifier(/Scope 1/.test(tout) && /Scope 2/.test(tout), L + " : la carte Scope 1 / Scope 2 est sur la même Vue d'ensemble");
}
LANGUE = "fr"; CACHE_TR.clear();

aller("derives");
if (avecCb) verifier(/tCO₂e|kgCO₂e/.test(texteDe(app)), "page Dérives : le CO₂e des écarts est affiché");
aller("site");
if (avecMv) verifier(/ASHRAE G14/.test(texteDe(app)), "page Site : la tuile ASHRAE G14 est présente");

if (typeof metVue === "function") {
  verifier(typeof itgAnalyser === "function" && typeof itgVueCorr === "function" && typeof itgGrilles === "function" && typeof itgVueRapport === "function", "module 18 : les fonctions d'intégration qu'il enveloppe existent toujours");
}
