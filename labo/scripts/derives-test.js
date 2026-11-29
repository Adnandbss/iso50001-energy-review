/* Tests des aides du laboratoire de détection (derives-commun.js), en Node pur : ni banc, ni page, ni réseau.
   Usage : node labo/scripts/derives-test.js */
const C = require("./derives-commun.js");
let ok = 0, ko = 0;
const verifier = (cond, msg) => { if (cond) ok++; else { ko++; console.log("ÉCHEC :", msg); } };
const proche = (a, b, tol = 1e-10) => a != null && b != null && Math.abs(a - b) <= tol;

// mulberry32 : trois premières valeurs pour une graine connue
const r = C.mulberry32(20261128), v = [r(), r(), r()];
[0.9627261769, 0.1883719841, 0.3504589442].forEach((x, i) => verifier(proche(v[i], x), "mulberry32(20261128) valeur " + (i + 1) + " : " + v[i] + " au lieu de " + x));
verifier(v.every(x => x >= 0 && x < 1), "mulberry32 dans [0, 1)");

// FNV-1a 32 bits sur les unités de code UTF-16
verifier(C.fnv1a("piste1") === 854183267, "fnv1a('piste1') = " + C.fnv1a("piste1"));
verifier(C.fnv1a("6412|Électricité importée") === 1685446804, "fnv1a('6412|Électricité importée') = " + C.fnv1a("6412|Électricité importée"));
verifier(C.graineDe("6412", "Chaleur") === C.fnv1a(C.GRAINE + "|6412|Chaleur"), "graineDe = fnv1a(GRAINE|id|serie)");
verifier(C.graineDe("6412", "Chaleur", "autre") !== C.graineDe("6412", "Chaleur"), "une autre graine change le tirage");

// multiplicateur
const mul = [["marche", 0.05, -1, 0], ["marche", 0.05, 0, 0.05], ["marche", 0.05, 30, 0.05], ["rampe", 0.13, -1, 0], ["rampe", 0.13, 0, 0.01], ["rampe", 0.13, 5, 0.06], ["rampe", 0.13, 12, 0.13], ["rampe", 0.13, 40, 0.13]];
for (const [f, a, k, att] of mul) verifier(proche(C.multiplicateur(f, a, k), att, 1e-12), "multiplicateur(" + f + ", " + a + ", " + k + ") = " + C.multiplicateur(f, a, k) + " au lieu de " + att);
let leve = false; try { C.multiplicateur("vague", 0.1, 2); } catch (e) { leve = true; }
verifier(leve, "forme inconnue refusée");

// débuts admissibles et tirage d'un début par tiers
const indices = Array.from({ length: 400 }, (x, i) => i + 10), adm = C.debutsAdmissibles(indices, i => i < 310);
verifier(adm.length === 300 && adm[0] === 10 && adm[299] === 309, "debutsAdmissibles filtre et trie");
const d1 = C.choisirDebuts(adm, C.mulberry32(42)), d2 = C.choisirDebuts(adm, C.mulberry32(42)), d3 = C.choisirDebuts(adm, C.mulberry32(7));
verifier(d1.length === 3 && new Set(d1).size === 3, "trois débuts distincts : " + d1);
verifier(d1[0] < d1[1] && d1[1] < d1[2], "débuts triés");
verifier(d1[0] < 110 && d1[1] >= 110 && d1[1] < 210 && d1[2] >= 210, "un début par tiers : " + d1);
verifier(JSON.stringify(d1) === JSON.stringify(d2), "même graine, mêmes débuts");
verifier(JSON.stringify(d1) !== JSON.stringify(d3), "autre graine, autres débuts");
verifier(JSON.stringify(C.choisirDebuts([5, 9], C.mulberry32(1))) === "[5,9]", "moins de 3 admissibles : ceux qui existent");
verifier(JSON.stringify(C.choisirDebuts([12], C.mulberry32(1))) === "[12]", "un seul admissible");
verifier(C.choisirDebuts([], C.mulberry32(1)).length === 0, "aucun admissible : liste vide");

// statistiques
verifier(C.mediane([3, 1, 2]) === 2, "mediane([3,1,2]) = 2");
verifier(C.mediane([1, 2, 3, 4]) === 2.5, "mediane([1,2,3,4]) = 2,5");
verifier(C.mediane([]) === null && C.mediane([null, 4]) === 4, "mediane : vide et valeurs absentes");
verifier(C.quantile([1, 2, 3, 4, 5], 0.25) === 2 && C.quantile([1, 2, 3, 4], 0.25) === 1.75, "quantile interpolé");
verifier(C.medianeCensuree([1, 2, Infinity]) === 2 && C.medianeCensuree([1, Infinity, Infinity]) === null && C.medianeCensuree([1, 3, Infinity, Infinity]) === null, "médiane censurée");
const bc = C.bootstrapMediane([[4, 4], [4], [4, 4, 4]], C.mulberry32(3));
verifier(bc && bc[0] === 4 && bc[1] === 4, "bootstrap d'un échantillon constant : [c, c]");
const ech = [[1, 2], [3], [5, 8, 9], [2, 2], [13]];
const b1 = C.bootstrapMediane(ech, C.mulberry32(99)), b2 = C.bootstrapMediane(ech, C.mulberry32(99));
verifier(JSON.stringify(b1) === JSON.stringify(b2), "bootstrap : même graine, même intervalle");
verifier(b1[0] <= C.mediane(ech.flat()) && b1[1] >= C.mediane(ech.flat()), "bootstrap : l'intervalle contient la médiane observée");
verifier(C.bootstrapMediane([[], []], C.mulberry32(1)) === null, "bootstrap sans valeur : null");

console.log(ok + " vérification(s), " + ko + " échec(s)");
process.exit(ko ? 1 : 0);
