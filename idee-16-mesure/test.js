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

verifier(__reseau.length === 0, "aucun appel réseau");
