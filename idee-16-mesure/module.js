/* ============================================================================
   Module « Mesure et vérification » (idee-16-mesure, préfixe mv)
   Indicateurs de calage des modèles de référence au sens de l'ASHRAE Guideline 14-2014 (CV(RMSE), NMBE, seuils mensuels 15 % / ±5 %,
   horaires 30 % / ±10 %) et incertitude des économies (formule approchée de Reddy et Claridge 2000, reprise par G14 : facteur 1,26,
   t de Student, autocorrélation de rang 1). Les données hebdomadaires et journalières sont agrégées en mois calendaires complets.
   Sources, choix et limites : idee-16-mesure/NOTES.md.
   ============================================================================ */
const MV = { seuils: { mois: { cv: 0.15, nmbe: 0.05 }, heure: { cv: 0.30, nmbe: 0.10 } }, confiance: 0.90, moisRef: 12, facteur: 1.26, ddlMin: 1 };
/* Texte fixe : sa traduction est déclarée là où il est écrit. */
const mvT = (fr, en) => { if (!EN.has(fr)) ajouterTraductions([[fr, en]]); return fr; };
let mvMemo = { modele: null, series: new Map() };
AU_CHARGEMENT.push(() => { mvMemo = { modele: null, series: new Map() }; });

/* ---- 1. Statistiques pures (sans page ni classeur) ---- */
/* CV(RMSE) et NMBE d'ASHRAE G14-2014 : RMSE = √(Σ(yᵢ − ŷᵢ)² / (n − p)), CV = RMSE / ȳ, NMBE = Σ(yᵢ − ŷᵢ) / ((n − p) · ȳ), signe = mesuré − modélisé.
   null si n − p < MV.ddlMin ou si la moyenne mesurée n'est pas positive (le rapport à ȳ n'a alors pas de sens). */
function mvStats(y, yh, p) {
  const n = y.length, ddl = n - p;
  if (!(ddl >= MV.ddlMin) || yh.length !== n) return null;
  const moy = y.reduce((a, v) => a + v, 0) / n;
  if (!(moy > 0)) return null;
  const e = y.map((v, i) => v - yh[i]);
  let sse = 0, se = 0;
  for (const v of e) { sse += v * v; se += v; }
  const rmse = Math.sqrt(sse / ddl);
  return { n, p, ddl, moy, sse, rmse, cv: rmse / moy, nmbe: se / (ddl * moy), rho: mvAutocorr(e) };
}
/* Autocorrélation de rang 1 des résidus : ρ = Σ eᵢ·eᵢ₋₁ / Σ eᵢ² (0 si les résidus sont tous nuls). */
function mvAutocorr(e) {
  let num = 0, den = 0;
  for (let i = 0; i < e.length; i++) { den += e[i] * e[i]; if (i) num += e[i] * e[i - 1]; }
  return den > 0 ? num / den : 0;
}
/* Nombre de points indépendants équivalent : n' = n(1 − ρ)/(1 + ρ) si ρ > 0, sinon n. */
const mvNEffectif = (n, rho) => rho > 0 ? n * (1 - rho) / (1 + rho) : n;
/* ln Γ(x) (Lanczos, g = 7, 9 coefficients), pour la bêta incomplète. */
function mvLnGamma(x) {
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - mvLnGamma(1 - x);
  x -= 1;
  let a = c[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
/* Bêta incomplète régularisée I_x(a, b) : fraction continue évaluée par la méthode de Lentz modifiée. */
function mvBetaInc(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x > (a + 1) / (a + b + 2)) return 1 - mvBetaInc(b, a, 1 - x);           // la fraction converge vite de ce côté
  const tete = Math.exp(mvLnGamma(a + b) - mvLnGamma(a) - mvLnGamma(b) + a * Math.log(x) + b * Math.log(1 - x)) / a;
  const petit = 1e-300;
  let f = 1, C = 1, D = 0;
  for (let i = 0; i <= 400; i++) {
    const m = i >> 1;
    const num = i === 0 ? 1 : i % 2 === 0 ? m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m)) : -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
    D = 1 + num * D; if (Math.abs(D) < petit) D = petit; D = 1 / D;
    C = 1 + num / C; if (Math.abs(C) < petit) C = petit;
    const cd = C * D; f *= cd;
    if (Math.abs(1 - cd) < 1e-14) break;
  }
  return tete * (f - 1);
}
/* Fonction de répartition de Student à ddl degrés de liberté. */
function mvStudentF(t, ddl) {
  const q = 0.5 * mvBetaInc(ddl / 2, 0.5, ddl / (ddl + t * t));
  return t >= 0 ? 1 - q : q;
}
/* Quantile de Student : t tel que F(t) = prob, par bissection (prob = 0,95 pour un intervalle bilatéral à 90 %). */
function mvStudent(prob, ddl) {
  if (!(ddl > 0) || !(prob > 0 && prob < 1)) return null;
  if (prob < 0.5) return -mvStudent(1 - prob, ddl);
  let bas = 0, haut = 1;
  while (mvStudentF(haut, ddl) < prob && haut < 1e7) haut *= 2;
  for (let i = 0; i < 200 && haut - bas > 1e-12 * Math.max(1, haut); i++) { const mi = (bas + haut) / 2; if (mvStudentF(mi, ddl) < prob) bas = mi; else haut = mi; }
  return (bas + haut) / 2;
}
/* Seuils de calage d'ASHRAE G14 selon le pas jugé : horaires pour un pas d'une heure ou moins, mensuels sinon (les pas jour et semaine sont agrégés en mois). */
function mvSeuils(pas) {
  return pas === "hour" ? Object.assign({ pas: "hour", nom: Lg("horaire", "hourly") }, MV.seuils.heure)
    : Object.assign({ pas: "month", nom: Lg("mensuel", "monthly"), agrege: pas === "day" || pas === "week" }, MV.seuils.mois);
}
/* Verdict : CV et |NMBE| sous les seuils, bornes incluses (une tolérance de 1e-12 absorbe l'arrondi des flottants). */
function mvVerdict(st, seuils) {
  if (!st) return null;
  const cvOk = st.cv <= seuils.cv + 1e-12, nmbeOk = Math.abs(st.nmbe) <= seuils.nmbe + 1e-12;
  return { conforme: cvOk && nmbeOk, cvOk, nmbeOk };
}
