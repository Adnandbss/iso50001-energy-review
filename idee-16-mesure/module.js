/* ============================================================================
   Module « Mesure et vérification » (idee-16-mesure, préfixe mv)
   Indicateurs de calage des modèles de référence au sens de l'ASHRAE Guideline 14-2014 (CV(RMSE), NMBE, seuils mensuels 15 % / ±5 %,
   horaires 30 % / ±10 %) et incertitude des économies (formule approchée de Reddy et Claridge 2000, reprise par G14 : facteur 1,26,
   t de Student, autocorrélation de rang 1). Les données hebdomadaires et journalières sont agrégées en mois calendaires complets.
   Sources, choix et limites : idee-16-mesure/NOTES.md.
   ============================================================================ */
const MV = { seuils: { mois: { cv: 0.15, nmbe: 0.05 }, heure: { cv: 0.30, nmbe: 0.10 } }, confiance: 0.90, moisRef: 12, facteur: 1.26, ddlMin: 1,
  couverture: 0.6 };   // mois partiel admis au pas journalier : 60 % des jours attendus au moins (un site sans relevé le week-end en a environ 70 %)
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

/* ---- 2. Données d'une série ---- */
/* Lecture des grilles brutes, comme calculer() du coeur (indices à partir de 1, vide = 0 pour un nombre). */
const mvVal = (g, l, c) => { const r = g && g[l]; const x = r ? r[c] : null; return x == null || x === "" ? null : x; };
const mvNum = v => typeof v === "number" ? v : (typeof v === "string" && v.trim() !== "" && isFinite(+v.replace(",", ".")) ? +v.replace(",", ".") : 0);
function mvDate(v) {
  if (typeof v === "number") return v >= 1 ? Date.UTC(1899, 11, 30) + (Math.floor(v) + (d1904Charge ? 1462 : 0)) * JOUR : null;
  if (typeof v === "string") {
    let r = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
    if (r) return Date.UTC(+r[1], +r[2] - 1, +r[3]);
    r = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(v.trim());
    if (r) return Date.UTC(+r[3], +r[2] - 1, +r[1]);
  }
  return null;
}
/* Rapport de la page Intégration (feuille INTEGRATION), ou null pour un classeur ordinaire. */
function mvRapport() {
  try { const g = grillesChargees && grillesChargees.INTEGRATION; return g && g[1] ? JSON.parse(g[1][1]) : null; } catch (e) { return null; }
}
/* p, nombre de paramètres du modèle : coefficients non nuls de EQUATION, plus la constante ; modèle saisonnier : les deux équations et deux constantes ;
   classeur produit par l'intégration : coefficients retenus + 1 (lus dans son rapport). */
function mvParametres(sr) {
  const m = etat.modele, i = m ? m.series.indexOf(sr) : -1;
  if (i < 0) return null;
  const R = mvRapport(), mo = R && Array.isArray(R.modeles) ? R.modeles.find(x => x && x.nom === sr.nom) : null;
  // période de référence choisie à l'intégration : celle du calage du modèle ; sinon tout le fichier
  if (mo) { const k = (mo.coefs || []).length, periode = R.periode && mo.debut != null && mo.fin != null ? { debut: mo.debut, fin: mo.fin } : null, v = typeof itgVerdict === "function" ? itgVerdict(mo) : null;
    return { p: k + 1, coefs: k, constantes: 1, integre: true, saisonnier: false, periode, inutile: !!(v && v.cle === "nul") }; }
  const G = grillesChargees || {}, E1 = G.EQUATION || [], E2 = G["EQUATION 2"] || [], W = G.WIKI || [], c = i + 2, nbF = m.facteurs.length;
  const nonNuls = g => { let k = 0; for (let f = 1; f <= nbF; f++) if (mvNum(mvVal(g, f + 2, c)) !== 0) k++; return k; };
  // l'équation d'été ne sert que si le WIKI dit « saisonnier » et donne au moins une saison (lignes 11 à 14), comme dans calculer()
  const saisons = [[11, 12], [13, 14]].filter(([a, b]) => mvDate(mvVal(W, a, c)) != null && mvDate(mvVal(W, b, c)) != null).length;
  const saisonnier = String(mvVal(W, 10, c) == null ? "" : mvVal(W, 10, c)).trim().toLowerCase() === "saisonnier" && saisons > 0;
  const coefs = nonNuls(E1) + (saisonnier ? nonNuls(E2) : 0), constantes = saisonnier ? 2 : 1;
  return { p: coefs + constantes, coefs, constantes, integre: false, saisonnier };
}
const MV_PAS_JOURS = { day: 1, week: 7 };
const mvCleMois = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
const mvDebutMois = k => Date.UTC(Math.floor(k / 12), k % 12, 1);
/* Mois calendaires complets d'une série, en Wh. Une période (jour, semaine) appartient au mois de sa date, comme dans l'agrégation du coeur.
   Un mois est gardé si chacune de ses périodes attendues (dates t₀ + k × pas, t₀ = premier relevé de la série) porte un réel et une référence,
   et si aucun de ses relevés n'est aberrant (periodesAberrantes de la page Prévision, si elle est là). Pas mensuel : chaque mois renseigné.
   Mois partiel, au pas journalier seulement (au pas hebdomadaire, une semaine manquante est un vrai trou) : entre le premier et le dernier mois de la série
   (pas un mois entamé au début ou à la fin du fichier), au moins MV.couverture des jours attendus ; le réel et la référence sont sommés sur les mêmes périodes, la comparaison reste juste. Il est marqué (partiels, couvertures). */
function mvMensuel(sr) {
  const m = etat.modele, d = m.dates, ab = typeof periodesAberrantes === "function" ? periodesAberrantes(sr) : new Set();
  const valide = j => sr.conso[j] != null && sr.ref[j] != null && !ab.has(j);
  const mois = new Map();                                                 // clé du mois -> { y, yh, valides, aberrant }
  let t0 = null;
  d.forEach((t, j) => {
    if (sr.conso[j] != null && (t0 == null || t < t0)) t0 = t;
    const k = mvCleMois(t);
    if (!mois.has(k)) mois.set(k, { y: 0, yh: 0, valides: 0, aberrant: false, jours: new Set() });
    const M = mois.get(k);
    if (ab.has(j)) M.aberrant = true;
    if (valide(j)) { M.y += sr.conso[j]; M.yh += sr.ref[j]; M.valides++; M.jours.add(Math.round(t / JOUR)); }
  });
  const pas = MV_PAS_JOURS[sr.pas], out = { libs: [], debuts: [], cles: [], y: [], yh: [], partiels: [], couvertures: [] };
  if (t0 == null) return out;
  const j0 = Math.round(t0 / JOUR), cles = [...mois.keys()].filter(k => mois.get(k).valides).sort((a, b) => a - b), kPremier = cles[0], kDernier = cles[cles.length - 1];
  for (const k of [...mois.keys()].sort((a, b) => a - b)) {
    const M = mois.get(k);
    if (M.aberrant || !M.valides) continue;
    let couverture = 1;
    if (pas) {                                                            // périodes attendues du mois : toutes là, ou assez pour un mois partiel
      const a = Math.round(mvDebutMois(k) / JOUR), b = Math.round(mvDebutMois(k + 1) / JOUR);
      let attendues = 0, presentes = 0;
      for (let x = j0 + Math.ceil((a - j0) / pas) * pas; x < b; x += pas) { attendues++; if (M.jours.has(x)) presentes++; }
      couverture = attendues ? presentes / attendues : 0;
      if (couverture < 1 && (sr.pas !== "day" || k === kPremier || k === kDernier || couverture < MV.couverture)) continue;
    }
    out.partiels.push(couverture < 1); out.couvertures.push(couverture);
    out.cles.push(k); out.debuts.push(mvDebutMois(k)); out.libs.push(MOIS[k % 12] + " " + Math.floor(k / 12)); out.y.push(M.y); out.yh.push(M.yh);
  }
  return out;
}
/* Période de référence : les 12 mois calendaires qui suivent le premier mois complet (un cycle annuel, IPMVP et ISO 50006), dont on garde
   les mois complets ; pour un classeur de l'intégration, la période de calage de ses modèles (tout le fichier, ou la période choisie). court : moins de 12 mois. */
function mvPeriodeRef(M, integre, periode) {
  if (!M.cles.length) return { idx: [], court: true };
  // période choisie : seuls les mois entièrement compris (un mois entamé par la période de suivi n'en fait pas partie)
  const k0 = M.cles[0], d1 = new Date(periode ? periode.debut : 0), kDe = periode ? mvCleMois(periode.debut) + (d1.getUTCDate() > 1 ? 1 : 0) : 0, kA = periode ? mvCleMois(periode.fin + JOUR) - 1 : 0;
  const dans = periode ? i => M.cles[i] >= kDe && M.cles[i] <= kA : null;
  const idx = M.cles.map((k, i) => i).filter(i => dans ? dans(i) : integre || M.cles[i] < k0 + MV.moisRef);
  return { idx, court: idx.length < MV.moisRef, de: M.cles[idx[0]], a: M.cles[idx[idx.length - 1]] };
}
/* Tout ce que le module sait d'une série, mémorisé par classeur chargé. */
function mvSerie(sr) {
  if (mvMemo.modele !== etat.modele) mvMemo = { modele: etat.modele, series: new Map() };
  if (!mvMemo.series.has(sr)) mvMemo.series.set(sr, mvCalculSerie(sr));
  return mvMemo.series.get(sr);
}
function mvCalculSerie(sr) {
  const P = mvParametres(sr), seuils = mvSeuils(sr.pas);
  const R = { sr, ok: false, motif: null, p: P ? P.p : null, integre: !!(P && P.integre), saisonnier: !!(P && P.saisonnier), court: true, seuils, ref: null, verdict: null, natif: null, tout: null, n: 0, libDe: null, libA: null };
  if (!P) return Object.assign(R, { motif: { code: "absente" } });
  if (!sr.ref.some(v => v != null)) return Object.assign(R, { motif: { code: "sans-ref" } });
  const M = mvMensuel(sr), W = mvPeriodeRef(M, R.integre, P && P.periode);
  R.periode = !!(P && P.periode); R.inutile = !!(P && P.inutile);
  if (!W.idx.length) return Object.assign(R, { motif: { code: "sans-mois" } });
  const pick = t => W.idx.map(i => t[i]);
  const partiels = W.idx.filter(i => M.partiels[i]);
  Object.assign(R, { court: W.court, n: W.idx.length, libDe: M.libs[W.idx[0]], libA: M.libs[W.idx[W.idx.length - 1]], mensuel: M,
    partiels: partiels.length, couverture: partiels.length ? somme(partiels.map(i => M.couvertures[i])) / partiels.length : null });
  R.ref = mvStats(pick(M.y), pick(M.yh), P.p);
  R.tout = mvStats(M.y, M.yh, P.p);                                      // tout l'historique, dérives comprises : information seulement
  // pas natif sur la même période : information seulement (aucun seuil de G14 pour la semaine ou le jour)
  if (MV_PAS_JOURS[sr.pas]) {
    const de = mvDebutMois(W.de), a = mvDebutMois(W.a + 1), ab = typeof periodesAberrantes === "function" ? periodesAberrantes(sr) : new Set(), y = [], yh = [];
    etat.modele.dates.forEach((t, j) => { if (t >= de && t < a && sr.conso[j] != null && sr.ref[j] != null && !ab.has(j)) { y.push(sr.conso[j]); yh.push(sr.ref[j]); } });
    R.natif = mvStats(y, yh, P.p);
  }
  if (!R.ref) return Object.assign(R, { motif: R.n - P.p < MV.ddlMin ? { code: "ddl", n: R.n, p: P.p } : { code: "moyenne" } });
  return Object.assign(R, { ok: true, verdict: mvVerdict(R.ref, seuils) });
}
/* Pourquoi une série n'est pas jugée, en une phrase. */
function mvTexteMotif(R) {
  const x = R && R.motif;
  if (!x) return "";
  if (x.code === "ddl") return Lg("trop peu de mois complets : n = " + x.n + " pour p = " + x.p + " paramètres (il faut n − p ≥ " + MV.ddlMin + ")", "too few complete months: n = " + x.n + " for p = " + x.p + " parameters (n − p ≥ " + MV.ddlMin + " needed)");
  if (x.code === "moyenne") return mvT("consommation moyenne nulle sur la période de référence", "zero average consumption over the baseline period");
  if (x.code === "sans-ref") return mvT("pas de modèle de référence pour cette série", "no baseline model for this series");
  if (x.code === "sans-mois") return mvT("aucun mois exploitable (réel et référence sur chaque période du mois ; au pas journalier, sur 60 % des jours d'un mois pris entre le début et la fin de la série)", "no usable month (actual and baseline for every period of the month; at daily step, for 60% of the days of a month between the start and the end of the series)");
  return mvT("série introuvable dans le classeur", "series not found in the workbook");
}
/* Séries jugées : celles de la page Dérives (les mêmes que la carte « modèles fiables »). */
function mvSeriesSuivies() {
  try { if (typeof derives === "function") return derives().analyses.map(A => A.serie); } catch (e) { console.error(e); }
  return etat.modele.series.filter(sr => sr.nbPoints);
}
function mvBilan() {
  const L = mvSeriesSuivies().map(mvSerie), conformes = L.filter(R => R.ok && R.verdict.conforme), non = L.filter(R => R.ok && !R.verdict.conforme), nc = L.filter(R => !R.ok);
  return { total: L.length, conformes: conformes.length, nonConformes: non.length, nonCalculables: nc.length, series: L, aRevoir: non.concat(nc) };
}

/* ---- 3. Incertitude des économies (ASHRAE G14, formule approchée de Reddy et Claridge 2000) ----
   Demi-largeur absolue : ΔE = 1,26 · t · CV · E_réf · √((n/n′) · (1 + 2/n′) / m), où E_réf est la référence (consommation attendue sans action)
   de la période de suivi, m sa durée en mois, n, CV et ρ ceux du modèle mensuel sur sa période de référence, t le quantile de Student à n − p ddl.
   C'est la forme « ΔE/E = 1,26 · t · CV · √(…) / F » multipliée par l'économie E = F · E_réf. */
function mvDemi(cv, n, p, rho, m, eRef, confiance) {
  const t = mvStudent(0.5 + (confiance || MV.confiance) / 2, n - p), nEff = mvNEffectif(n, rho);
  if (t == null || !(cv >= 0) || !(nEff >= 1) || !(m > 0) || !isFinite(eRef)) return null;
  return { demi: MV.facteur * t * cv * Math.abs(eRef) * Math.sqrt((n / nEff) * (1 + 2 / nEff) / m), t, nEff };
}
/* Durée en mois de n périodes (mois moyen de 30,4375 jours). */
const mvMoisDe = (pas, n) => pas === "day" ? n / 30.4375 : pas === "week" ? n * 7 / 30.4375 : pas === "year" ? n * 12 : n;
function mvIncertitude(sr, eRef, mMois) {
  const R = mvSerie(sr);
  if (!R.ok) return { ok: false, motif: mvTexteMotif(R) };
  if (!(eRef > 0)) return { ok: false, motif: mvT("référence de la période de suivi inconnue", "baseline of the reporting period unknown") };
  const st = R.ref, m = Math.max(1, mMois), D = mvDemi(st.cv, st.n, st.p, st.rho, m, eRef), D68 = mvDemi(st.cv, st.n, st.p, st.rho, m, eRef, 0.68);
  if (!D) return { ok: false, motif: mvT("résidus trop autocorrélés (moins d'un point indépendant)", "residuals too autocorrelated (less than one independent point)") };
  return { ok: true, demi: D.demi, demi68: D68.demi, t: D.t, nEff: D.nEff, n: st.n, p: st.p, rho: st.rho, cv: st.cv, m, eRef, R };
}
/* Arrondi : la demi-largeur à deux chiffres significatifs, la valeur centrale un chiffre plus loin (85 512 ± 12 345 → 85 500 ± 12 000). */
function mvArrondi(v, demi) {
  if (!(demi > 0) || !isFinite(v)) return { v, demi };
  const q = Math.pow(10, Math.floor(Math.log10(demi)) - 1), r = (x, pas) => Math.round(x / pas) * pas;
  return { v: r(v, q / 10), demi: r(demi, q) };
}
const mvConf = () => " (" + nf(MV.confiance * 100, 0) + Lg(" %)", "%)");
/* Pourcentage signé sans « −0 % » ni « +0 % » : une valeur qui s'arrondit à zéro s'écrit « 0 % ». */
const mvPctSigne = v => v != null && isFinite(v) && Math.abs(v) * 100 < 0.05 ? fmtPct(0) : fmtPct(v, true);
/* Nombre avec le vrai signe moins (−), comme le reste de la page ; « −0,00 » s'écrit « 0 ». */
const mvNb = (x, d) => { const t = nf(Math.abs(x), d); return (x < 0 && /[1-9]/.test(t) ? "−" : "") + t; };
/* La demi-largeur (déjà arrondie) dans l'unité de la valeur centrale : « 85,5 k€ ± 4,8 k€ » plutôt que « 85,5 k€ ± 4 800 € ». */
function mvFmtDemi(demi, v, fmt) {
  const dec = x => Math.max(0, Math.min(3, 1 - Math.floor(Math.log10(x))));
  if (v == null || !isFinite(v) || !(demi > 0)) return fmt(demi);
  if (fmt === fmtEuros && Math.abs(v) < 1e4) return LANGUE === "en" ? "€" + nf(demi, 0) : nf(demi, 0) + " €";
  if (fmt === fmtEuros && Math.abs(v) >= 1e6 && demi < 1e6) { const x = demi / 1e6; return LANGUE === "en" ? "€" + nf(x, dec(x)) + "M" : nf(x, dec(x)) + " M€"; }
  if (fmt === fmtEuros && Math.abs(v) >= 1e4 && Math.abs(v) < 1e6 && demi < 1e4) { const x = demi / 1e3; return LANGUE === "en" ? "€" + nf(x, dec(x)) + "k" : nf(x, dec(x)) + " k€"; }
  if (fmt === fmtEnergie) { const u = uniteEnergie(Math.abs(v)); if (demi < u.div) { const x = demi / u.div; return nf(x, dec(x)) + " " + u.nom; } }
  return fmt(demi);
}
/* « 85,5 k€ ± 12 k€ (90 %) » ; fmt = fmtEuros ou fmtEnergie. */
function mvTexte(v, demi, fmt) { const A = mvArrondi(v, demi); return fmt(A.v) + " ± " + mvFmtDemi(A.demi, A.v, fmt) + mvConf(); }
/* « ± 12 k€ (90 %) », sous un montant v déjà affiché. */
const mvPlusMoins = (demi, fmt, v) => "± " + mvFmtDemi(mvArrondi(1, demi).demi, v, fmt) + mvConf();
/* Gain « si on corrige » (module Design) : E_réf = consommation « si la dérive cesse » prévue sur 12 mois (méthode Prévision), sinon
   référence mensuelle moyenne des 12 derniers mois complets × 12 (méthode projection : approximation, faute de référence future) ; m = 12. */
function mvIncertitudeGain(G) {
  const ep = G.ep, sr = ep && etat.modele.series.find(x => x.nom === ep.serie);
  if (!sr) return { ok: false, motif: mvT("série introuvable dans le classeur", "series not found in the workbook") };
  let eRef = null, base = G.methode === "prevision" ? "prevision" : "moyenne";
  if (base === "prevision") eRef = somme(G.cesse);
  else { const M = mvSerie(sr).mensuel, der = M ? M.yh.slice(-MV.moisRef) : []; if (der.length) eRef = somme(der) / der.length * 12; }
  const I = mvIncertitude(sr, eRef, 12);
  if (!I.ok) return I;
  return Object.assign(I, { base, valeur: G.wh, euro: coutDe(ep.energie, I.demi), valeurEuro: G.euro, frac: I.demi / Math.abs(G.wh), mesurable: I.demi68 < 0.5 * Math.abs(G.wh) });
}
/* Dérive en cours : E_réf = référence de l'épisode, m = sa durée en mois. Le coût par mois affiché (projection sur 3 mois ÷ 3) compte
   13/3 semaines par mois et non 30,4375/7 : la demi-largeur lui est donc appliquée en proportion (ΔE / |écart de l'épisode|). */
function mvIncertitudeEpisode(ep) {
  const sr = ep.analyse ? ep.analyse.serie : etat.modele.series.find(x => x.nom === ep.serie);
  if (!sr) return { ok: false, motif: mvT("série introuvable dans le classeur", "series not found in the workbook") };
  const I = mvIncertitude(sr, ep.ref, mvMoisDe(sr.pas, ep.n));
  if (!I.ok) return I;
  if (!ep.ecart) return { ok: false, motif: mvT("écart nul", "zero gap") };
  const whMois = projectionDe(ep).wh3mois / 3, frac = I.demi / Math.abs(ep.ecart), demiMois = frac * Math.abs(whMois);
  return Object.assign(I, { mEp: mvMoisDe(sr.pas, ep.n), frac, whMois, demiMois, euroMois: coutDe(ep.energie, whMois), euroDemiMois: coutDe(ep.energie, demiMois), mesurable: I.demi68 < 0.5 * Math.abs(ep.ecart) });
}

/* ---- 4. Affichage ---- */
const MV_PAS_NOM = { fr: { day: "journalier", week: "hebdomadaire", month: "mensuel", year: "annuel" }, en: { day: "daily", week: "weekly", month: "monthly", year: "yearly" } };
const mvNoteCritere = () => mvT("Critères de calage de l'ASHRAE Guideline 14-2014 : CV(RMSE) ≤ 15 % et |NMBE| ≤ 5 % au pas mensuel (30 % et 10 % au pas horaire). Ils ont été écrits pour caler des modèles de simulation ; la page les applique aux modèles de référence comme critère d'adéquation. Les semaines (ou les jours) sont regroupées en mois calendaires complets, jugés aux seuils mensuels ; le CV au pas d'origine n'est donné qu'à titre d'information. Période de référence : le classeur ne l'enregistre pas ; la page prend les 12 mois qui suivent le premier mois complet (un cycle annuel), ou tout le fichier pour un fichier intégré par la page. CV = √(Σ(réel − référence)² / (n − p)) / moyenne ; NMBE = Σ(réel − référence) / ((n − p) × moyenne) ; p = nombre de paramètres du modèle. Un bon R² et un CV élevé peuvent aller ensemble : le CV se rapporte à la consommation moyenne, faible quand la référence d'été est presque nulle.",
  "ASHRAE Guideline 14-2014 calibration criteria: CV(RMSE) ≤ 15% and |NMBE| ≤ 5% at monthly resolution (30% and 10% hourly). They were written to calibrate simulation models; the page applies them to the baseline models as a goodness-of-fit test. Weeks (or days) are grouped into complete calendar months, judged against the monthly thresholds; the CV at the original step is shown for information only. Baseline period: the workbook does not record it; the page takes the 12 months following the first complete month (one annual cycle), or the whole file for a file integrated by the page. CV = √(Σ(actual − baseline)² / (n − p)) / mean; NMBE = Σ(actual − baseline) / ((n − p) × mean); p = number of model parameters. A good R² and a high CV can go together: the CV is relative to mean consumption, which is low when the summer baseline is close to zero.");
const mvNoteIncertitude = () => mvT("Incertitude des économies à 90 % (ASHRAE Guideline 14, formule approchée de Reddy et Claridge, 2000) : 1,26 × t × CV × référence de la période × √((n/n′)(1 + 2/n′)/m), où n, p, CV et ρ viennent du modèle mensuel sur sa période de référence, t est le quantile de Student à n − p degrés de liberté, n′ = n(1 − ρ)/(1 + ρ) quand les écarts mensuels sont autocorrélés (ρ > 0), et m est la durée en mois. Le facteur 1,26 a été établi pour des modèles mensuels. Elle ne compte que l'erreur du modèle de référence : ni celle des compteurs, ni celle d'une projection dans l'avenir.",
  "Savings uncertainty at 90% (ASHRAE Guideline 14, approximate formula of Reddy and Claridge, 2000): 1.26 × t × CV × baseline of the period × √((n/n′)(1 + 2/n′)/m), where n, p, CV and ρ come from the monthly model over its baseline period, t is the Student quantile at n − p degrees of freedom, n′ = n(1 − ρ)/(1 + ρ) when monthly gaps are autocorrelated (ρ > 0), and m is the length in months. The 1.26 factor was derived for monthly models. It only counts the baseline model's error: not the meters', nor that of a projection into the future.");
function mvPastille(R) {
  if (!R || !R.ok) return h("span", { class: "mv-pastille nc" }, mvT("non calculable", "not computable"));
  return R.verdict.conforme ? h("span", { class: "mv-pastille ok" }, mvT("conforme", "compliant")) : h("span", { class: "mv-pastille ko" }, mvT("non conforme", "not compliant"));
}
/* « mensuel, 12 premiers mois (avr. 2023 – mars 2024), n = 12, p = 3 » */
function mvDetail(R) {
  const quoi = R.periode ? Lg("mensuel, période de référence choisie", "monthly, chosen baseline period") : R.integre ? Lg("mensuel, tout le fichier", "monthly, whole file") : Lg("mensuel, 12 premiers mois", "monthly, first 12 months");
  return quoi + " (" + R.libDe + " – " + R.libA + "), n = " + R.n + ", p = " + R.p + (R.partiels ? Lg(" · dont " + R.partiels + " mois partiel(s), " + fmtPct(R.couverture) + " des périodes en moyenne", " · including " + R.partiels + " partial month(s), " + fmtPct(R.couverture) + " of the periods on average") : "") + (R.inutile ? Lg(" · attention : critères remplis, mais la référence ne prévoit pas mieux que la consommation moyenne (verdict de l'intégration) ; au pas mensuel, même la moyenne seule peut passer ces critères", " · caution: criteria met, but the baseline forecasts no better than mean consumption (integration verdict); at monthly step, even the mean alone can meet these criteria") : "") + (R.court ? Lg(" · période courte : " + R.n + (R.partiels ? " mois" : " mois complets"), " · short period: " + R.n + (R.partiels ? "" : " complete") + " months") : "");
}
/* Tuile des pages Site et UES (posée par coeur.py, après « R² du modèle »). */
function mvTuile(sr) {
  let R;
  try { R = mvSerie(sr); } catch (e) { console.error(e); return null; }
  const methode = h("details", { class: "mv-details" }, h("summary", null, mvT("Méthode", "Method")),
    R.ok && R.natif ? h("p", null, Lg("Au pas " + MV_PAS_NOM.fr[sr.pas] + " d'origine, pour information : CV " + fmtPct(R.natif.cv) + ", NMBE " + mvPctSigne(R.natif.nmbe) + " (n = " + R.natif.n + ").",
      "At the original " + MV_PAS_NOM.en[sr.pas] + " step, for information: CV " + fmtPct(R.natif.cv) + ", NMBE " + mvPctSigne(R.natif.nmbe) + " (n = " + R.natif.n + ").")) : null,
    R.ok && R.tout && (!R.integre || R.periode) ? h("p", null, Lg("Sur tout l'historique (" + R.tout.n + " mois, dérives comprises), pour information : CV " + fmtPct(R.tout.cv) + ", NMBE " + mvPctSigne(R.tout.nmbe) + ".",
      "Over the whole history (" + R.tout.n + " months, drifts included), for information: CV " + fmtPct(R.tout.cv) + ", NMBE " + mvPctSigne(R.tout.nmbe) + ".")) : null,
    h("p", null, mvNoteCritere()));
  if (!R.ok) return tuile("ASHRAE G14", "–", h("span", { class: "mv-tuile-det" }, mvPastille(R), " ", mvTexteMotif(R), methode));
  return tuile("ASHRAE G14", "CV " + fmtPct(R.ref.cv) + " · NMBE " + mvPctSigne(R.ref.nmbe), h("span", { class: "mv-tuile-det" }, mvPastille(R), " ", mvDetail(R), methode));
}
/* Vue d'ensemble, carte « Modèles de référence fiables » (module 10) : « ASHRAE G14 : 6 / 9 conformes ». Le compte au R² ne change pas. */
function mvVueEnsemble() {
  let B;
  try { B = mvBilan(); } catch (e) { console.error(e); return null; }
  if (!B.total) return null;
  const etatG = B.nonConformes ? "ko" : B.nonCalculables ? "nc" : "ok", noms = B.aRevoir.slice(0, 3).map(R => R.sr.nom).join(", ") + (B.aRevoir.length > 3 ? "…" : "");
  return h("div", { class: "mv-vue" },
    h("span", { class: "mv-pastille " + etatG, title: mvT("Critères de calage de l'ASHRAE Guideline 14 appliqués aux modèles de référence, en mensuel : CV(RMSE) ≤ 15 % et |NMBE| ≤ 5 %. Le R² dit quelle part des variations le modèle explique ; le CV dit l'erreur rapportée à la consommation moyenne : un modèle peut passer l'un et pas l'autre.",
      "ASHRAE Guideline 14 calibration criteria applied to the baseline models, monthly: CV(RMSE) ≤ 15% and |NMBE| ≤ 5%. R² tells how much of the variation the model explains; CV tells the error relative to mean consumption: a model can pass one and fail the other.") },
      Lg("ASHRAE G14 : " + B.conformes + " / " + B.total + " conformes", "ASHRAE G14: " + B.conformes + " / " + B.total + " compliant")),
    B.aRevoir.length ? h("span", null, Lg("à revoir : ", "to review: "), noms) : null);
}
/* Ligne « ± 12 k€ (90 %) » sous un montant ; title : le montant et son incertitude, la méthode et les nombres utilisés. Jamais de chiffre sans calcul. */
function mvNoeudIncertitude(I, v, demi, f, dans, compact) {
  const balise = compact ? "span" : "div";
  if (!I.ok) return h(balise, { class: "mv-incertitude mv-nc", title: Lg("Incertitude non calculable : ", "Uncertainty not computable: ") + I.motif }, mvT("incertitude non calculable", "uncertainty not computable"));
  const detail = Lg("Incertitude à " + nf(MV.confiance * 100, 0) + " % due au modèle de référence (ASHRAE Guideline 14, Reddy et Claridge 2000) : n = " + I.n + " mois, p = " + I.p + ", CV " + fmtPct(I.cv) + ", ρ = " + mvNb(I.rho, 2) + (I.nEff < I.n ? " (n′ = " + nf(I.nEff, 1) + ")" : "") + ", t = " + nf(I.t, 2) + ", " + dans + ". Économie mesurable au sens de G14 (incertitude à 68 % sous la moitié de l'économie) : " + (I.mesurable ? "oui" : "non") + ".",
    "Uncertainty at " + nf(MV.confiance * 100, 0) + "% due to the baseline model (ASHRAE Guideline 14, Reddy and Claridge 2000): n = " + I.n + " months, p = " + I.p + ", CV " + fmtPct(I.cv) + ", ρ = " + mvNb(I.rho, 2) + (I.nEff < I.n ? " (n′ = " + nf(I.nEff, 1) + ")" : "") + ", t = " + nf(I.t, 2) + ", " + dans + ". Savings measurable in the G14 sense (68% uncertainty below half the savings): " + (I.mesurable ? "yes" : "no") + ".");
  return h(balise, { class: "mv-incertitude", title: mvTexte(v, demi, f) + " — " + detail }, mvPlusMoins(demi, f, v));
}
/* Carte « Si on corrige » et colonne « Gain si corrigée » (module Design). */
function mvGainNoeud(G, compact) {
  let I;
  try { I = mvIncertitudeGain(G); } catch (e) { console.error(e); return null; }
  const euro = G.euro != null && I.ok && I.euro != null;
  const dans = I.ok ? (I.base === "prevision" ? Lg("sur 12 mois ; référence de la période : la Prévision « si la dérive cesse » (" + fmtEnergie(I.eRef) + ")", "over 12 months; baseline of the period: the Forecast “if the drift stops” (" + fmtEnergie(I.eRef) + ")")
    : Lg("sur 12 mois ; référence de la période approchée par la référence moyenne des 12 derniers mois complets × 12 (" + fmtEnergie(I.eRef) + ")", "over 12 months; baseline of the period approximated by the average baseline of the last 12 complete months × 12 (" + fmtEnergie(I.eRef) + ")")) : "";
  return mvNoeudIncertitude(I, euro ? G.euro : G.wh, euro ? I.euro : I.demi, euro ? fmtEuros : fmtEnergie, dans, compact);
}
/* Colonne « Coût / mois » des dérives en cours (module Accueil) : x = { ep, whMois, euroMois }. */
function mvCoutNoeud(x) {
  let I;
  try { I = mvIncertitudeEpisode(x.ep); } catch (e) { console.error(e); return null; }
  const euro = x.euroMois != null && I.ok && I.euroDemiMois != null;
  const dans = I.ok ? Lg("mesurée sur l'épisode (" + nf(I.mEp, 1) + " mois, référence " + fmtEnergie(I.eRef) + ") et ramenée au mois", "measured over the episode (" + nf(I.mEp, 1) + " months, baseline " + fmtEnergie(I.eRef) + ") and scaled to one month") : "";
  return mvNoeudIncertitude(I, euro ? x.euroMois : x.whMois, euro ? I.euroDemiMois : I.demiMois, euro ? fmtEuros : fmtEnergie, dans, true);
}
/* Tableau par modèle, dans le repli de méthode de la Vue d'ensemble. */
function mvTableau() {
  let B;
  try { B = mvBilan(); } catch (e) { console.error(e); return null; }
  if (!B.total) return null;
  const lignes = B.series.map(R => {
    const st = R.ref;
    return [R.sr.nom, Lg(MV_PAS_NOM.fr[R.sr.pas] || R.sr.pas, MV_PAS_NOM.en[R.sr.pas] || R.sr.pas) + (R.seuils.agrege ? Lg(" → mois", " → months") : ""), R.libDe ? R.libDe + " – " + R.libA : "–", R.n ? String(R.n) : "–", R.p != null ? String(R.p) : "–",
      st ? fmtPct(st.cv) : "–", st ? mvPctSigne(st.nmbe) : "–", st ? mvNb(st.rho, 2) : "–", h("span", { title: R.ok ? null : mvTexteMotif(R) }, mvPastille(R), R.court && R.ok ? Lg(" période courte", " short period") : "")];
  });
  return h("div", { class: "mv-table" }, h("h3", null, mvT("Critères ASHRAE G14 par modèle de référence : CV(RMSE) et NMBE", "ASHRAE G14 criteria per baseline model: CV(RMSE) and NMBE")),
    tableau([mvT("Série", "Series"), mvT("Pas", "Step"), mvT("Période de référence", "Baseline period"), "n", "p", "CV(RMSE)", "NMBE", h("span", { class: "mv-sans-capitales" }, "ρ"), mvT("Verdict", "Verdict")], lignes),
    h("p", { class: "mv-note" }, mvNoteCritere()), h("p", { class: "mv-note" }, mvNoteIncertitude()));
}

/* ---- 5. Lexique (module 12, s'il est là) : trois termes de plus, aussi dans la liste du mode d'emploi, recopiée au chargement du module 12 ---- */
const MV_LEXIQUE = [
  ["mv-cv", "CV(RMSE)", "CV(RMSE)", "erreur type du modèle (écarts entre le réel et la référence) rapportée à la consommation moyenne. L'ASHRAE Guideline 14 demande au plus 15 % au pas mensuel pour un modèle calé.",
    "standard error of the model (gaps between actual use and the baseline) relative to mean consumption. ASHRAE Guideline 14 asks for at most 15% at monthly resolution for a calibrated model.", "CV\\(RMSE\\)", "CV\\(RMSE\\)"],
  ["mv-nmbe", "NMBE", "NMBE", "biais moyen normalisé : la somme des écarts entre le réel et la référence, rapportée à la consommation moyenne. Près de 0, le modèle ne surestime ni ne sous-estime ; l'ASHRAE Guideline 14 demande au plus ±5 % au pas mensuel.",
    "normalised mean bias error: the sum of the gaps between actual use and the baseline, relative to mean consumption. Close to 0, the model neither over- nor underestimates; ASHRAE Guideline 14 asks for at most ±5% at monthly resolution.", "NMBE", "NMBE"],
  ["mv-incertitude", "Incertitude des économies", "Savings uncertainty", "fourchette due à l'erreur du modèle de référence autour d'une économie ou d'un surcoût mesuré : « 85,5 k€ ± 12 k€ (90 %) » est un intervalle de confiance à 90 %, calculé selon l'ASHRAE Guideline 14.",
    "range caused by the baseline model's error around a measured saving or extra cost: “€85.5k ± €12k (90%)” is a 90% confidence interval, computed per ASHRAE Guideline 14.", "[Ii]ncertitudes? des économies", "[Ss]avings uncertainty"]];
(function mvLexique() {
  if (typeof CNT_LEXIQUE === "undefined") return;
  for (const x of MV_LEXIQUE) if (!CNT_LEXIQUE.some(y => y[0] === x[0])) CNT_LEXIQUE.push(x);
  if (typeof cntMotifs !== "undefined") for (const k of Object.keys(cntMotifs)) delete cntMotifs[k];     // motifs reconstruits avec les nouveaux termes
  const s = typeof GUIDE !== "undefined" ? GUIDE.find(g => g.id === "lexique") : null, dl = s && Array.isArray(s.b) ? s.b.find(b => b[0] === "dl") : null;
  if (dl) for (const x of MV_LEXIQUE) if (!dl[1].some(l => l[0] === x[1])) dl[1].push([x[1], x[2], x[3], x[4]]);
})();
