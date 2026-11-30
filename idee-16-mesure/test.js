/* Tests du module « Mesure et vérification » (idee-16-mesure).
   Lancer : bash outillage/tout-tester.sh .   ou   node outillage/banc.js assemble.js idee-16-mesure/test.js */
verifier.bavard = false;
verifier(MV.seuils.mois.cv === 0.15 && MV.seuils.mois.nmbe === 0.05 && MV.seuils.heure.cv === 0.30 && MV.seuils.heure.nmbe === 0.10, "seuils de calage d'ASHRAE G14 : mensuel 15 % / ±5 %, horaire 30 % / ±10 %");
const proche = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= tol;

/* ---- 1. Statistiques pures, sur des cas calculés à la main ---- */
// Cas 1 : résidus e = y − ŷ = [−1, 1, −1, 1, 1, −1] ; SSE = 6 ; Σe = 0 ; ȳ = 65/6 ; RMSE = √(6/4) ; ρ = (−1 −1 −1 +1 −1)/6 = −0,5
const c1 = mvStats([10, 12, 9, 11, 13, 10], [11, 11, 10, 10, 12, 11], 2);
verifier(c1 && c1.n === 6 && c1.ddl === 4 && proche(c1.moy, 65 / 6, 1e-12) && c1.sse === 6 && proche(c1.rmse, Math.sqrt(1.5), 1e-12) && proche(c1.cv, 0.113053, 1e-6), "cas 1 : n = 6, ddl = 4, ȳ = 10,8333, SSE = 6, RMSE = 1,224745, CV = 11,31 %");
verifier(c1.nmbe === 0 && c1.rho === -0.5 && mvNEffectif(6, c1.rho) === 6, "cas 1 : NMBE = 0 exactement, ρ = −0,5, pas de correction de n quand ρ ≤ 0");
// Cas 2 : e = 1 partout ; SSE = 4 ; ddl = 3 ; ȳ = 13 ; CV = √(4/3)/13 ; NMBE = 4/(3 × 13)
const c2 = mvStats([10, 12, 14, 16], [9, 11, 13, 15], 1), v2 = mvVerdict(c2, mvSeuils("month"));
verifier(c2 && c2.ddl === 3 && proche(c2.cv, Math.sqrt(4 / 3) / 13, 1e-12) && proche(c2.cv, 0.0888231, 1e-7) && proche(c2.nmbe, 4 / 39, 1e-12) && c2.nmbe > 0, "cas 2 : CV = 8,88 %, NMBE = +10,26 % (signe : mesuré − modélisé)");
verifier(v2.cvOk && !v2.nmbeOk && !v2.conforme, "cas 2 : CV conforme, NMBE non conforme, donc non conforme aux seuils mensuels");
verifier(mvStats([1, 2, 3], [1, 2, 3], 3) === null && mvStats([0, 0, 0, 0], [1, 1, 1, 1], 1) === null && mvStats([-1, -2, -3, -4], [1, 1, 1, 1], 1) === null && mvVerdict(null, mvSeuils("month")) === null, "n − p < 1, ou moyenne ≤ 0 : null, aucune division par zéro");
verifier(mvAutocorr([0, 0, 0]) === 0 && mvStats([5, 5, 5], [5, 5, 5], 1).rho === 0, "résidus tous nuls : ρ = 0, pas de NaN");
// Quantiles de Student (tables usuelles)
const tables95 = [[1, 6.3138], [2, 2.9200], [4, 2.1318], [5, 2.0150], [7, 1.8946], [10, 1.8125], [11, 1.7959], [16, 1.7459], [30, 1.6973], [1000, 1.6464]];
for (const [d, t] of tables95) verifier(proche(mvStudent(0.95, d), t, 1e-3), "t(0,95 ; " + d + ") = " + t + " (obtenu " + mvStudent(0.95, d).toFixed(4) + ")");
verifier(proche(mvStudent(0.84, 10), 1.0464, 1e-3) && proche(mvStudent(0.84, 1000), 0.9950, 1e-3), "t(0,84 ; 10) = 1,0464 et t(0,84 ; 1000) = 0,9950 (intervalle à 68 %)");
verifier(proche(mvStudent(0.05, 10), -1.8125, 1e-3) && proche(mvStudentF(0, 7), 0.5, 1e-12) && mvStudent(0.95, 0) === null, "symétrie, F(0) = 0,5, ddl nul refusé");
verifier(proche(mvBetaInc(1, 1, 0.3), 0.3, 1e-12) && proche(mvBetaInc(2, 3, 0.4), 0.5248, 1e-4), "bêta incomplète : I₀,₃(1, 1) = 0,3 ; I₀,₄(2, 3) = 0,5248");
// Bornes du verdict
const SM = mvSeuils("month"), SH = mvSeuils("hour"), V = (cv, nmbe, S) => mvVerdict({ cv, nmbe }, S).conforme;
verifier(V(0.15, 0.05, SM) && V(0.15, -0.05, SM) && !V(0.1501, 0, SM) && !V(0.1, -0.0501, SM), "mensuel : CV 15 % et NMBE ±5 % conformes (bornes incluses), CV 15,01 % et NMBE −5,01 % non conformes");
verifier(V(0.29, -0.099, SH) && !V(0.31, 0, SH) && SH.cv === 0.30 && SH.nmbe === 0.10, "horaire : CV 29 % et NMBE −9,9 % conformes, CV 31 % non conforme");
verifier(["week", "day", "month"].every(p => mvSeuils(p).cv === 0.15 && mvSeuils(p).nmbe === 0.05 && mvSeuils(p).pas === "month") && mvSeuils("week").agrege && !mvSeuils("month").agrege, "semaine, jour et mois : seuils mensuels (semaine et jour agrégés en mois)");
verifier(mvNEffectif(12, 0.5) === 4 && mvNEffectif(12, 0) === 12 && mvNEffectif(12, -0.3) === 12, "n' : 12 points, ρ = 0,5 → 4 ; ρ = 0 → 12 ; ρ = −0,3 → 12");

/* ---- 2. Agrégation mensuelle sur un modèle synthétique hebdomadaire ---- */
{
  const vrai = etat.modele, lundis = [];
  for (let t = Date.UTC(2024, 0, 1); t <= Date.UTC(2024, 5, 17); t += 7 * JOUR) lundis.push(t);
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const fabriquer = trous => {
    const conso = lundis.map((t, j) => trous.includes(iso(t)) ? null : iso(t) === "2024-05-06" ? 1e6 : 1000 + j);
    return { nom: "synthétique", pas: "week", conso, ref: conso.map(v => v == null ? null : 1000), nbPoints: conso.filter(v => v != null).length };
  };
  const sr = fabriquer(["2024-03-11"]);
  etat.modele = { dates: lundis, series: [sr], facteurs: [] };
  const M = mvMensuel(sr), lib = M.libs.join(", ");
  verifier(lib === "janv. 2024, févr. 2024, avr. 2024", "synthétique : janvier, février et avril gardés ; mars (une semaine manque), mai (relevé aberrant) et juin (dernier lundi absent de la grille) exclus — obtenu " + lib);
  verifier(M.y[0] === 1000 * 5 + (0 + 1 + 2 + 3 + 4) && M.yh[0] === 5000 && M.y[1] === 4000 + (5 + 6 + 7 + 8) && M.debuts[2] === Date.UTC(2024, 3, 1), "synthétique : sommes des semaines du mois, en Wh (janvier : 5 lundis)");
  const sr2 = fabriquer(["2024-01-01", "2024-01-08"]);
  etat.modele.series = [sr2];
  verifier(mvMensuel(sr2).libs[0] === "févr. 2024", "synthétique : une série qui commence le 15 janvier n'a pas de mois de janvier complet");
  const W = mvPeriodeRef({ cles: [100, 101, 103, 111, 112, 113] }, false);
  verifier(W.idx.join() === "0,1,2,3" && W.court && mvPeriodeRef({ cles: [100, 101, 103, 111, 112, 113] }, true).idx.length === 6, "période de référence : les mois complets des 12 mois calendaires qui suivent le premier (court si moins de 12) ; tout le fichier pour l'intégration");
  etat.modele = vrai; mvMemo = { modele: null, series: new Map() };
}

/* ---- 3. Classeur réel : paramètres, mois complets, verdicts ---- */
const m = etat.modele;
verifier(JSON.stringify(m.series.map(sr => mvParametres(sr).p)) === "[5,4,2,3,3,2,4,3,1]", "p par série (coefficients non nuls + constantes) : 5, 4, 2, 3, 3, 2, 4, 3, 1");
verifier(m.series.filter(sr => sr.type.toLowerCase() === "saisonnier").every(sr => mvParametres(sr).saisonnier && mvParametres(sr).constantes === 2), "modèles saisonniers : deux équations, deux constantes");
const FIGES = [[12, 0.048407762, -0.008668871, 0.07271845, true], [12, 0.115589594, 0.02228718, 0.243547077, true], [12, 0.060805438, 0, -0.136593122, true], [12, 0.534417193, 0.121645142, 0.067880274, false], [12, 0.061883133, 0.001315142, -0.079843851, true],
  [12, 0.562329018, 0.093450545, 0.149343511, false], [12, 0.135163345, -0.030868325, -0.240216476, true], [11, 0.212478294, 0.097896066, -0.047879633, false], [8, 0.141581789, -0.014529453, 0.041341915, true]];
m.series.forEach((sr, i) => {
  const R = mvSerie(sr), [n, cv, nmbe, rho, ok] = FIGES[i];
  verifier(R.ok && R.n === n && proche(R.ref.cv, cv, 1e-6) && proche(R.ref.nmbe, nmbe, 1e-6) && proche(R.ref.rho, rho, 1e-6) && R.verdict.conforme === ok && R.court === (n < 12),
    "série " + i + " : n = " + n + " mois, CV " + (cv * 100).toFixed(1) + " %, NMBE " + (nmbe * 100).toFixed(1) + " %, " + (ok ? "conforme" : "non conforme") + (n < 12 ? ", période courte" : ""));
});
verifier(mvSerie(m.series[0]) === mvSerie(m.series[0]), "calcul mémorisé par classeur chargé");
// recalcul indépendant : mois du coeur (seaux, agreger) sur avril 2023 – mars 2024, formules réécrites ici
{
  const S = seaux("month", m.debut, m.fin), d0 = S.etiquettes.indexOf("avr. 2023");
  for (const i of [0, 1, 4]) {
    const sr = m.series[i], y = agreger(sr.conso, S).slice(d0, d0 + 12), yh = agreger(sr.ref, S).slice(d0, d0 + 12), p = mvParametres(sr).p;
    const e = y.map((v, k) => v - yh[k]), ym = y.reduce((a, v) => a + v, 0) / 12, cv = Math.sqrt(e.reduce((a, v) => a + v * v, 0) / (12 - p)) / ym, nmbe = e.reduce((a, v) => a + v, 0) / ((12 - p) * ym);
    verifier(proche(mvSerie(sr).ref.cv, cv, 1e-12) && proche(mvSerie(sr).ref.nmbe, nmbe, 1e-12), "série " + i + " : CV et NMBE recalculés à partir des mois du coeur");
  }
}
const B = mvBilan();
verifier(B.total === derives().analyses.length && B.conformes === 6 && B.nonConformes === 3 && B.nonCalculables === 0, "bilan : 6 séries conformes sur 9, 3 non conformes");
verifier(mvSerie(m.series[0]).natif.n === 52 && mvSerie(m.series[0]).natif.cv > mvSerie(m.series[0]).ref.cv, "pas natif (information) : 52 semaines, CV plus élevé qu'au mois");
// nombre de mois trop petit pour p : non calculable, avec son motif
{
  const R = mvCalculSerie(Object.assign({}, m.series[0]));
  verifier(R.ok === false && R.motif.code === "absente" && mvTexteMotif(R).length > 5, "série inconnue du classeur : non calculable, avec un motif");
  const vrai = MV.moisRef; MV.moisRef = 4;
  const R4 = mvCalculSerie(m.series[0]); MV.moisRef = vrai;
  verifier(!R4.ok && R4.motif.code === "ddl" && R4.n === 4 && /n = 4 pour p = 5/.test(mvTexteMotif(R4)), "4 mois pour 5 paramètres : non calculable (n − p < 1), motif « n = 4 pour p = 5 »");
}
// intégration : moindres carrés avec constante → NMBE nul sur les points calés ; p lu dans le rapport
if (typeof itgMco === "function") {
  const x = [], y = [];
  for (let k = 0; k < 40; k++) { x.push(10 + 7 * Math.sin(k)); y.push(500 + 30 * x[k] + 25 * Math.cos(3.1 * k)); }
  const F = itgMco(y, [x]), st = mvStats(y, x.map(v => F.c + F.b[0] * v), 2);
  verifier(st && Math.abs(st.nmbe) < 1e-9 && st.cv > 0, "intégration : moindres carrés avec constante, NMBE = 0 à 1e-9 près sur tout le fichier");
  const garde = grillesChargees.INTEGRATION;
  grillesChargees.INTEGRATION = [null, [null, JSON.stringify({ modeles: [{ nom: m.series[0].nom, coefs: [{ nom: "a", b: 1 }, { nom: "b", b: 2 }] }] })]];
  const P = mvParametres(m.series[0]), R = mvCalculSerie(m.series[0]);
  verifier(P.p === 3 && P.integre && R.integre && R.n === 18, "intégration : p = coefficients retenus + 1, période de référence = tout le fichier (18 mois)");
  if (garde) grillesChargees.INTEGRATION = garde; else delete grillesChargees.INTEGRATION;
}

/* ---- 4. Incertitude des économies, cas calculés à la main ---- */
// Cas 3 : 1,26 × t(0,95 ; 10) × 0,10 × 1 000 000 × √((12/12)(1 + 2/12)/12) = 1,26 × 1,81246 × 100 000 × 0,311805 = 71 206,9
const d3 = mvDemi(0.10, 12, 2, 0, 12, 1e6);
verifier(proche(d3.demi, 71206.9, 0.5) && proche(d3.t, 1.81246, 1e-4) && d3.nEff === 12, "cas 3 : CV 10 %, n = 12, p = 2, ρ = 0, m = 12, E_réf = 1 000 000 → ± 71 206,9 (t = 1,81246)");
// ρ = 0,5 : n′ = 12 × 0,5 / 1,5 = 4 ; 1,26 × 1,81246 × 100 000 × √((12/4)(1 + 2/4)/12) = 228 370,0 × √0,375 = 139 847,5
verifier(proche(mvDemi(0.10, 12, 2, 0.5, 12, 1e6).demi, 139847.5, 0.5) && mvDemi(0.10, 12, 2, 0.5, 12, 1e6).nEff === 4, "cas 3, ρ = 0,5 : n' = 4, (1 + 2/n′) → ± 139 847,5");
verifier(proche(mvDemi(0.10, 12, 2, -0.3, 12, 1e6).demi, 71206.9, 0.5), "cas 3, ρ = −0,3 : pas de correction, ± 71 206,9");
verifier(proche(mvDemi(0.10, 12, 2, 0, 3, 250000).demi, 35603.4, 0.5), "cas 3, épisode de 3 mois (m = 3, E_réf = 250 000) : ± 35 603,4");
verifier(mvDemi(0.10, 3, 3, 0, 12, 1e6) === null && mvDemi(0.10, 12, 2, 0.95, 12, 1e6) === null, "ddl nul ou n' < 1 : pas de chiffre");
verifier(proche(mvMoisDe("week", 13), 2.9897, 1e-4) && proche(mvMoisDe("day", 91), 2.9897, 1e-4) && mvMoisDe("month", 3) === 3, "durées en mois : 13 semaines = 91 jours = 2,9897 mois ; 3 mois = 3");
{
  const sr = m.series[0], R = mvSerie(sr), a = mvIncertitude(sr, 1e6, 0.4), b = mvIncertitude(sr, 1e6, 1);
  verifier(a.ok && a.m === 1 && proche(a.demi, b.demi, 1e-9) && proche(b.demi, mvDemi(R.ref.cv, 12, 5, R.ref.rho, 1, 1e6).demi, 1e-9), "m plafonné par le bas à 1 mois ; demi-largeur = formule avec n, p, CV et ρ de la période de référence");
  verifier(!mvIncertitude(sr, 0, 12).ok && !mvIncertitude(sr, null, 12).ok && mvIncertitude(sr, null, 12).motif.length > 5, "référence de la période de suivi inconnue : non calculable, avec un motif");
  verifier(b.demi68 < b.demi && proche(b.demi68 / b.demi, mvStudent(0.84, 7) / mvStudent(0.95, 7), 1e-9), "demi-largeur à 68 % : t(0,84) au lieu de t(0,95)");
}
// arrondi et texte
const A1 = mvArrondi(85512, 12345);
verifier(A1.v === 85500 && A1.demi === 12000, "arrondi : 85 512 ± 12 345 → 85 500 ± 12 000");
verifier(mvTexte(85512, 12345, fmtEuros) === "85,5 k€ ± 12 k€ (90 %)", "texte en français : « 85,5 k€ ± 12 k€ (90 %) » (obtenu « " + mvTexte(85512, 12345, fmtEuros) + " »)");
verifier(mvTexte(85.512e6, 12.345e6, fmtEnergie) === "85,5 MWh ± 12 MWh (90 %)" && mvTexte(4412, 1234, fmtEuros).replace(/\s/g, " ") === "4 410 € ± 1 200 € (90 %)", "texte en énergie (« 85,5 MWh ± 12 MWh (90 %) ») et petits montants");
verifier(mvTexte(85512, 4812, fmtEuros) === "85,5 k€ ± 4,8 k€ (90 %)" && mvTexte(85.512e6, 951e3, fmtEnergie) === "85,5 MWh ± 0,95 MWh (90 %)" && mvPlusMoins(4812, fmtEuros, 85512) === "± 4,8 k€ (90 %)",
  "demi-largeur dans l'unité de la valeur centrale : « 85,5 k€ ± 4,8 k€ », « 85,5 MWh ± 0,95 MWh »");
// Une seule unité de part et d'autre du ± : « 9 907 € ± 10 000 € » et non « 9 907 € ± 10 k€ » ; « 1,25 M€ ± 0,12 M€ ».
const esp = t => t.replace(/\s/g, " ");
verifier(esp(mvPlusMoins(10049, fmtEuros, 9907)) === "± 10 000 € (90 %)" && esp(mvTexte(9907, 10049, fmtEuros)) === "9 900 € ± 10 000 € (90 %)",
  "montant central en euros : demi-largeur en euros aussi (obtenu « " + mvPlusMoins(10049, fmtEuros, 9907) + " »)");
verifier(mvTexte(1.2512e6, 123456, fmtEuros) === "1,25 M€ ± 0,12 M€ (90 %)", "montant central en M€ : demi-largeur en M€ (obtenu « " + mvTexte(1.2512e6, 123456, fmtEuros) + " »)");
// Pas de « −0 % » ni de « +0 % » ; vrai signe moins pour ρ.
verifier(mvPctSigne(-0.0004) === "0 %" && mvPctSigne(0.0004) === "0 %" && mvPctSigne(0) === "0 %" && mvPctSigne(-0.0123) === "−1,2 %" && mvPctSigne(0.0005) === "+0,1 %" && mvPctSigne(null) === "–",
  "NMBE arrondi à zéro : « 0 % » sans signe ; sinon signe conservé");
verifier(mvNb(-0.32, 2) === "−0,32" && mvNb(0.32, 2) === "0,32" && mvNb(-0.001, 2) === "0", "ρ : signe moins typographique (−0,32), et « 0 » plutôt que « −0 »");
LANGUE = "en"; CACHE_TR.clear();
verifier(mvPlusMoins(10049, fmtEuros, 9907) === "± €10,000 (90%)" && mvNb(-0.32, 2) === "−0.32", "en anglais : « ± €10,000 (90%) », « −0.32 »");
verifier(mvTexte(85512, 4812, fmtEuros) === "€85.5k ± €4.8k (90%)", "en anglais : « €85.5k ± €4.8k (90%) »");
verifier(mvTexte(85512, 12345, fmtEuros) === "€85.5k ± €12k (90%)", "texte en anglais : « €85.5k ± €12k (90%) » (obtenu « " + mvTexte(85512, 12345, fmtEuros) + " »)");
LANGUE = "fr"; CACHE_TR.clear();

/* ---- 5. Pages Site et UES : tuile ASHRAE G14 ---- */
const tuileG14 = () => trouver(app, n => n.classList.contains("tuile") && n.textContent.startsWith("ASHRAE G14"))[0];
function verifierTuiles(langue) {
  for (const groupe of ["site", "ues"]) {
    const dispo = m.series.filter(x => x.groupe === groupe);
    for (const sr of dispo) {
      etat[groupe === "site" ? "nomSite" : "nomUES"] = sr.nom; etat.onglet = groupe; rendre();
      const t = tuileG14(), R = mvSerie(sr), tt = t ? texteDe(t) : "";
      const attendu = R.verdict.conforme ? tr("conforme") : tr("non conforme");
      verifier(t && tt.includes(tr("CV " + fmtPct(R.ref.cv) + " · NMBE " + mvPctSigne(R.ref.nmbe))) && tt.includes("n = " + R.n) && tt.includes("p = " + R.p) && trouver(t, n => n.classList.contains("mv-pastille") && n.textContent === attendu).length === 1,
        langue + " · " + groupe + " · " + sr.nom + " : tuile ASHRAE G14 avec CV, NMBE, n, p et la pastille « " + attendu + " »");
    }
  }
}
verifierTuiles("fr");
{
  etat.nomUES = m.series[7].nom; etat.onglet = "ues"; rendre();
  const tt = texteDe(tuileG14()), tuiles = trouver(app, n => n.classList.contains("tuile")).map(n => n.textContent);
  verifier(tt.includes("période courte : 11 mois complets") && tt.includes("12 premiers mois (avr. 2023 – mars 2024)") && tt.includes("Au pas hebdomadaire d'origine") && tt.includes("critère d'adéquation"), "tuile : période de référence nommée, période courte signalée, CV au pas d'origine et nature du critère dans la méthode");
  const iR2 = tuiles.findIndex(x => x.startsWith("R² du modèle")), iG = tuiles.findIndex(x => x.startsWith("ASHRAE G14"));
  verifier(iR2 >= 0 && iG === iR2 + 1, "la tuile ASHRAE G14 suit la tuile « R² du modèle »");
}
LANGUE = "en"; CACHE_TR.clear();
verifierTuiles("en");
LANGUE = "fr"; CACHE_TR.clear();

/* ---- 6. Vue d'ensemble : carte « Modèles de référence fiables » et tableau par modèle ---- */
function verifierVue(jeu) {
  aller("ensemble");
  const B = mvBilan(), carte = trouver(app, n => n.classList.contains("acc-qual"))[0], tc = carte ? texteDe(carte) : "", Q = accCalcul().qualite;
  verifier(carte && tc.includes(tr(Lg("ASHRAE G14 : " + B.conformes + " / " + B.total + " conformes", "ASHRAE G14: " + B.conformes + " / " + B.total + " compliant"))) && tc.includes(Q.fiables + " / " + Q.total),
    jeu + " : carte « modèles fiables » avec « ASHRAE G14 : " + B.conformes + " / " + B.total + " conformes », le compte au R² inchangé (" + Q.fiables + " / " + Q.total + ")");
  const p = trouver(carte, n => n.classList.contains("mv-pastille"))[0];
  verifier(p && p.classList.contains(B.nonConformes ? "ko" : B.nonCalculables ? "nc" : "ok"), jeu + " : pastille rouge si au moins une série est non conforme");
  const tab = trouver(app, n => n.classList.contains("mv-table"))[0], lignes = tab ? trouver(tab, n => n.tagName === "TR").length - 1 : 0;
  verifier(tab && lignes === B.total && trouver(tab, n => n.classList.contains("mv-pastille")).length === B.total && texteDe(tab).includes("CV(RMSE)"), jeu + " : tableau par modèle dans le repli de méthode, une ligne et une pastille par série");
  return B;
}
{
  const B = verifierVue("classeur");
  verifier(B.conformes === 6 && B.total === 9, "classeur : 6 / 9 conformes sur la Vue d'ensemble");
}

/* ---- 7. Incertitude sur le gain « Si on corrige » et sur le coût par mois des dérives en cours ---- */
function verifierIncertitudes(jeu) {
  aller("ensemble");
  const K = accCalcul(), table = trouver(app, n => n.classList.contains("acc-table"))[0], carte = trouver(app, n => n.classList.contains("dsn-corrige"))[0];
  verifier(K.der.liste.length > 0 && table && carte, jeu + " : des dérives en cours, leur tableau et la carte « Si on corrige »");
  const conf = tr(Lg("(90 %)", "(90%)"));
  for (const x of K.der.liste) {
    const ep = x.ep, sr = ep.analyse.serie, I = mvIncertitudeEpisode(ep), R = mvSerie(sr), ligne = trouver(table, n => n.tagName === "TR" && trouver(n, b => b.tagName === "BUTTON" && b.textContent === ep.serie).length)[0];
    const cellules = ligne ? trouver(ligne, n => n.tagName === "TD") : [], cout = cellules[2] ? texteDe(cellules[2]) : "", gain = trouver(ligne, n => n.classList.contains("acc-gain"))[0];
    if (!I.ok) { verifier(cout.includes(tr("incertitude non calculable")) && !/±/.test(cout), jeu + " · " + ep.serie + " : coût par mois, « incertitude non calculable » (" + I.motif + ")"); continue; }
    // recalcul indépendant de la demi-largeur de l'épisode
    const mEp = Math.max(1, (sr.pas === "week" ? ep.n * 7 : sr.pas === "day" ? ep.n : ep.n * 30.4375) / 30.4375), st = R.ref, nE = st.rho > 0 ? st.n * (1 - st.rho) / (1 + st.rho) : st.n;
    const attendu = 1.26 * mvStudent(0.95, st.n - st.p) * st.cv * ep.ref * Math.sqrt((st.n / nE) * (1 + 2 / nE) / mEp);
    verifier(proche(I.demi, attendu, 1e-9 * attendu) && proche(I.demiMois / Math.abs(x.whMois), I.demi / Math.abs(ep.ecart), 1e-12) && proche(I.whMois, x.whMois, 1e-9 * Math.abs(x.whMois)),
      jeu + " · " + ep.serie + " : demi-largeur de l'épisode recalculée (" + fmtEnergie(I.demi) + "), appliquée en proportion au coût par mois affiché");
    const euro = x.euroMois != null, txt = tr(mvPlusMoins(euro ? coutDe(ep.energie, I.demiMois) : I.demiMois, euro ? fmtEuros : fmtEnergie, euro ? x.euroMois : x.whMois));
    verifier(cout.includes(tr(accMontant(x))) && cout.includes(txt) && cout.includes(conf), jeu + " · " + ep.serie + " : colonne « Coût / mois » avec « " + txt + " »");
    const G = dsnGain(ep), Ig = mvIncertitudeGain(G);
    if (Ig.ok) {
      const eg = G.euro != null, tg = tr(mvPlusMoins(eg ? coutDe(ep.energie, Ig.demi) : Ig.demi, eg ? fmtEuros : fmtEnergie, eg ? G.euro : G.wh));
      verifier(gain && texteDe(gain).includes(tg) && Ig.eRef > 0 && (G.methode !== "prevision" || proche(Ig.eRef, somme(G.cesse), 1e-6)), jeu + " · " + ep.serie + " : colonne « Gain si corrigée » avec « " + tg + " » (" + G.methode + ")");
    } else verifier(gain && texteDe(gain).includes(tr("incertitude non calculable")), jeu + " · " + ep.serie + " : gain, incertitude non calculable (" + Ig.motif + ")");
  }
  const sujet = K.der.liste[0].ep, Gs = dsnGain(sujet), Is = mvIncertitudeGain(Gs), tcarte = texteDe(carte);
  verifier(Is.ok ? tcarte.includes(tr(mvPlusMoins(Gs.euro != null ? Is.euro : Is.demi, Gs.euro != null ? fmtEuros : fmtEnergie, Gs.euro != null ? Gs.euro : Gs.wh))) && tcarte.includes("±") && tcarte.includes(conf) : tcarte.includes(tr("incertitude non calculable")),
    jeu + " : carte « Si on corrige » avec l'incertitude du gain (" + (Is.ok ? mvTexte(Gs.euro != null ? Gs.euro : Gs.wh, Gs.euro != null ? Is.euro : Is.demi, Gs.euro != null ? fmtEuros : fmtEnergie) : Is.motif) + ")");
  const n = trouver(carte, n => n.classList.contains("mv-incertitude"))[0];
  verifier(n && (n.getAttribute("title") || "").includes("Guideline 14"), jeu + " : l'infobulle nomme la méthode (ASHRAE Guideline 14) et les nombres utilisés");
}
verifierIncertitudes("classeur");
// sans prix : l'incertitude passe en énergie
{
  const garde = JSON.stringify(valoSaisie), ep = accCalcul().der.liste[0].ep;
  const x = { ep, whMois: projectionDe(ep).wh3mois / 3, euroMois: null }, t = texteDe(mvCoutNoeud(x));
  verifier(/Wh/.test(t) && !/€/.test(t), "prix manquant : l'incertitude du coût s'affiche en énergie (" + t + ")");
  valoSaisie = JSON.parse(garde);
}
// série dont l'incertitude n'est pas calculable : un texte, pas de chiffre
{
  const vrai = MV.moisRef; MV.moisRef = 4; mvMemo = { modele: null, series: new Map() };
  const ep = accCalcul().der.liste[0].ep, nd = mvCoutNoeud({ ep, whMois: 1, euroMois: null }), ng = mvGainNoeud(dsnGain(ep));
  verifier(texteDe(nd) === "incertitude non calculable" && /n − p/.test(nd.getAttribute("title")) && texteDe(ng) === "incertitude non calculable" && !/\d/.test(texteDe(ng)), "n − p < 1 : « incertitude non calculable », le motif dans l'infobulle, aucun chiffre");
  MV.moisRef = vrai; mvMemo = { modele: null, series: new Map() };
}

/* ---- 8. Lexique, mode d'emploi, rendu anglais sans texte français du module ---- */
if (typeof CNT_LEXIQUE !== "undefined") {
  verifier(["mv-cv", "mv-nmbe", "mv-incertitude"].every(k => CNT_LEXIQUE.filter(x => x[0] === k).length === 1) && cntDefinition("mv-nmbe").terme === "NMBE", "lexique : CV(RMSE), NMBE et « Incertitude des économies » ajoutés une fois");
  etat.onglet = "guide"; rendre();
  const tg = texteDe(app);
  verifier(tg.includes("CV(RMSE)") && tg.includes("NMBE") && tg.includes("Incertitude des économies"), "mode d'emploi : les trois termes dans le lexique");
  verifier("CV(RMSE) et NMBE".match(cntMotif("fr")).length === 2 && "Savings uncertainty".match(cntMotif("en")).length === 1, "motifs du lexique reconstruits avec les nouveaux termes");
}
{
  // textes du module, en anglais : rien de français ne doit rester (noeuds du module et leurs infobulles ; les noms de séries sont des données)
  const FR = /\b(conforme|calculable|mensuel|premiers mois|période|Méthode|incertitude|Critères|à revoir|pour information|Série|référence|écart|mois complets|oui|non)\b/i;
  LANGUE = "en"; CACHE_TR.clear();
  const restes = [];
  const noms = new Set(m.series.map(sr => sr.nom));
  const fouiller = racine => {
    const nds = trouver(racine, n => /\bmv-/.test(n.className) || (n.classList.contains("tuile") && n.textContent.startsWith("ASHRAE G14")));
    for (const n of nds) {
      let t = texteDe(n) + " " + (n.getAttribute("title") || "");
      for (const x of noms) t = t.split(x).join(" ");
      t = t.replace(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{4}/g, " ");
      const r = FR.exec(t); if (r) restes.push(r[0] + " ← " + t.slice(Math.max(0, r.index - 30), r.index + 30));
    }
    return nds.length;
  };
  let vus = 0;
  for (const o of ["site", "ues", "ensemble"]) { etat.onglet = o; rendre(); vus += fouiller(app); }
  etat.onglet = "ensemble"; rendre();
  for (const d of trouver(app, n => n.tagName === "DETAILS")) d.open = true;
  verifier(vus > 10 && !restes.length, "anglais : aucun texte français dans les " + vus + " noeuds du module" + (restes.length ? " — " + restes.slice(0, 3).join(" | ") : ""));
  LANGUE = "fr"; CACHE_TR.clear();
}

/* ---- 9. Site fictif (bouton « Essayer avec un site fictif ») ---- */
if (typeof accCharger === "function") {
  const erreurs = [], ce = console.error;
  console.error = (...a) => { erreurs.push(a.map(String).join(" ")); };
  try { localStorage.setItem("revue-energetique.acc.visite", "1"); } catch (e) {}
  accCharger(); try { accVisiteFermer(); } catch (e) {}
  const F = etat.modele;
  verifier(F !== m && mvMemo.modele !== m && F.series.every(sr => mvSerie(sr).ok && !mvSerie(sr).integre && mvSerie(sr).n === 12 && !mvSerie(sr).court), "site fictif : chaque série jugée sur 12 mois complets (référence = première année, non intégrée)");
  verifier(F.series.every(sr => mvParametres(sr).p >= 1 && mvParametres(sr).p <= F.facteurs.length + 1), "site fictif : p entre 1 et facteurs + 1");
  const Bf = verifierVue("site fictif");
  verifier(Bf.total === F.series.length && Bf.nonCalculables === 0, "site fictif : " + Bf.conformes + " / " + Bf.total + " conformes");
  verifierIncertitudes("site fictif");
  LANGUE = "en"; CACHE_TR.clear();
  verifierIncertitudes("site fictif (en)");
  LANGUE = "fr"; CACHE_TR.clear();
  console.error = ce;
  verifier(!erreurs.length, "site fictif : aucune erreur de console" + (erreurs.length ? " — " + erreurs[0] : ""));
}

// Mois partiels au pas journalier : un site sans relevé le week-end (environ 70 % des jours) garde ses mois ; au pas hebdomadaire, une semaine manquante exclut le mois.
{
  const m0 = etat.modele, dates = [], conso = [], ref = [];
  for (let k = 0; k < 120; k++) { const t = Date.UTC(2024, 0, 1) + k * JOUR, js = new Date(t).getUTCDay(); dates.push(t); const ouvert = js !== 0 && js !== 6; conso.push(ouvert ? 1000 + (k % 5) : null); ref.push(ouvert ? 1000 : null); }
  etat.modele = Object.assign({}, m0, { dates });
  const sr = { nom: "Sans week-end", pas: "day", conso, ref }, M = mvMensuel(sr);
  // recalcul à part : jours ouvrés de chaque mois, somme des écarts
  const ouvres = mo => dates.filter((t, k) => new Date(t).getUTCMonth() === mo && conso[k] != null).length, jours = mo => new Date(Date.UTC(2024, mo + 1, 0)).getUTCDate();
  verifier(M.libs.join() === "févr. 2024,mars 2024" && M.partiels.every(Boolean) && Math.abs(M.couvertures[0] - ouvres(1) / jours(1)) < 1e-12 && M.y[0] === dates.reduce((a, t, k) => a + (new Date(t).getUTCMonth() === 1 && conso[k] != null ? conso[k] : 0), 0),
    "pas journalier sans week-ends : février et mars gardés comme mois partiels (" + M.couvertures.map(c => (100 * c).toFixed(0) + " %").join(", ") + " des jours) ; janvier (premier mois) et avril (dernier) exclus ; sommes sur les jours présents");
  const W = Object.assign({}, sr, { pas: "week" }), datesS = [], cS = [], rS = [];
  for (let k = 0; k < 26; k++) { if (k === 9) continue; datesS.push(Date.UTC(2024, 0, 1) + 7 * k * JOUR); cS.push(7000); rS.push(7000); }
  etat.modele = Object.assign({}, m0, { dates: datesS });
  const MS = mvMensuel(Object.assign(W, { conso: cS, ref: rS }));
  verifier(!MS.libs.includes("mars 2024") && MS.partiels.every(p => !p), "pas hebdomadaire : une semaine manquante exclut son mois (mars), pas de mois partiel");
  etat.modele = m0; mvMemo = { modele: null, series: new Map() };
  verifier(/critères remplis, mais la référence ne prévoit pas mieux que la consommation moyenne/.test(mvDetail({ libDe: "févr. 2014", libA: "mai 2019", n: 61, p: 2, inutile: true, court: false })) && !/attention/.test(mvDetail({ libDe: "févr. 2014", libA: "mai 2019", n: 61, p: 2, court: false })), "G14 conforme mais référence inutilisable : la contradiction apparente est expliquée");
  verifier((d => /dont 2 mois partiel\(s\), 71 % des périodes en moyenne/.test(d) && /période courte : 2 mois$/.test(d))(mvDetail({ libDe: "févr. 2024", libA: "mars 2024", n: 2, p: 1, partiels: 2, couverture: 0.71, court: true })), "détail G14 : le nombre de mois partiels et leur couverture moyenne sont dits");
}
verifier(__reseau.length === 0, "aucun appel réseau");
