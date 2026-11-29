/* Essais du module « Degrés-jours automatiques » (idee-18-meteo). Aucun appel réseau réel : chaque bloc qui simule Open-Meteo
   remplace globalThis.fetch par un faux et le restaure dans un finally ; la dernière vérification est __reseau.length === 0. */
async function test() {
  verifier.bavard = false;
  const U = s => Date.parse(s + "T00:00:00Z"), proche = (a, b, e) => a != null && Math.abs(a - b) <= (e || 1e-9);
  const joursDe = (debut, T) => new Map(T.map((t, k) => [isoJour(U(debut) + k * JOUR), t]));

  /* ---- 1. Calculs purs ---- */
  verifier(metDjJour(10, 18, "chaud") === 8 && metDjJour(18, 18, "chaud") === 0 && metDjJour(21.5, 18, "chaud") === 0 && metDjJour(21.5, 18, "froid") === 3.5 && metDjJour(-5.25, 18, "chaud") === 23.25 && metDjJour(null, 18) === null, "metDjJour : chauffage, refroidissement, jour manquant");
  const mm = metTempJour(null, 12.4, 3.6);
  verifier(mm && proche(mm.t, 8) && mm.source === "minmax" && metTempJour(7.1, 12.4, 3.6).t === 7.1 && metTempJour(7.1, 12.4, 3.6).source === "moy" && metTempJour(null, null, 3) === null, "metTempJour : moyenne, repli (max + min) / 2, rien");
  const k14 = joursDe("2024-01-01", Array.from({ length: 14 }, (_, k) => k));
  const sem = d => metPeriodes(d.map(U), "week", "debut");
  verifier(JSON.stringify(metAgreger(k14, sem(["2024-01-01", "2024-01-08"]), 18, "chaud").valeurs) === "[105,56]", "semaine, date de début, base 18 : [105, 56]");
  verifier(JSON.stringify(metAgreger(k14, sem(["2024-01-01", "2024-01-08"]), 10, "chaud").valeurs) === "[49,6]", "semaine, base 10 : [49, 6]");
  verifier(JSON.stringify(metAgreger(k14, sem(["2024-01-01", "2024-01-08"]), 18, "froid").valeurs) === "[0,0]", "semaine, refroidissement base 18 : [0, 0]");
  verifier(JSON.stringify(metAgreger(k14, metPeriodes(["2024-01-07", "2024-01-14"].map(U), "week", "fin"), 18, "chaud").valeurs) === "[105,56]", "semaine, date de fin (dimanches) : [105, 56]");
  const dix = joursDe("2024-02-01", new Array(60).fill(10)), mois = d => metPeriodes(d.map(U), "month", "debut");
  verifier(JSON.stringify(metAgreger(dix, mois(["2024-02-01", "2024-03-01"]), 18, "chaud").valeurs) === "[232,248]", "mois, année bissextile : [29 × 8, 31 × 8]");
  verifier(JSON.stringify(metAgreger(dix, mois(["2024-02-15", "2024-03-31"]), 18, "chaud").valeurs) === "[232,248]" && JSON.stringify(metAgreger(dix, metPeriodes(["2024-02-15", "2024-03-31"].map(U), "month", "fin"), 18, "chaud").valeurs) === "[232,248]", "mois : le mois civil qui contient la date, quel que soit le mode");
  const j3 = joursDe("2024-05-01", [20, 15, null]), p3 = metPeriodes(["2024-05-01", "2024-05-02", "2024-05-03"].map(U), "day");
  verifier(JSON.stringify(metAgreger(j3, p3, 18, "chaud").valeurs) === "[0,3,null]" && JSON.stringify(metAgreger(j3, p3, 18, "froid").valeurs) === "[2,0,null]", "jour : chauffage [0, 3, null], refroidissement [2, 0, null]");
  const k21 = joursDe("2024-01-01", Array.from({ length: 21 }, (_, k) => k)), trou = metAgreger(k21, sem(["2024-01-01", "2024-01-15"]), 18, "chaud");
  verifier(trou.valeurs[1] === 10, "trou dans les dates : la seconde semaine couvre du 15 au 21 janvier (10), la première ne s'allonge pas");
  const k14b = new Map(k14); k14b.set("2024-01-03", null);
  const inc = metAgreger(k14b, sem(["2024-01-01", "2024-01-08"]), 18, "chaud");
  verifier(inc.valeurs[0] === null && inc.valeurs[1] === 56 && inc.incompletes === 1, "un jour manquant : la semaine est vide et comptée incomplète");
  const court = joursDe("2024-01-01", Array.from({ length: 10 }, (_, k) => k)), arr = metAgreger(court, sem(["2024-01-01", "2024-01-08"]), 18, "chaud");
  verifier(arr.valeurs[0] === 105 && arr.valeurs[1] === null && arr.incompletes === 1, "archive arrêtée au 10 janvier : la seconde semaine est vide");
  const hebdo = []; for (let t = U("2023-04-03"); t <= U("2024-09-30"); t += 7 * JOUR) hebdo.push(t);
  const b1 = metBornes(hebdo, "week", "debut", U("2026-11-28")), b2 = metBornes(hebdo, "week", "debut", U("2024-10-03") + 15 * 3600e3);
  verifier(b1.debut === "2023-04-03" && b1.fin === "2024-10-06" && b1.tronque === false, "metBornes : du 2023-04-03 au 2024-10-06, non tronqué");
  verifier(b2.fin === "2024-10-01" && b2.tronque === true, "metBornes : fin bornée à aujourd'hui − 2 jours, tronqué");
  verifier(metLireCoord("59,7439", "lat") === 59.7439 && metLireCoord("−10.2", "lon") === -10.2 && metLireCoord("91", "lat") === null && metLireCoord("181", "lon") === null && metLireCoord("91", "lon") === 91
    && metLireCoord("abc", "lat") === null && metLireCoord("", "lat") === null && metLireCoord("1e3", "lon") === null, "metLireCoord : virgule, signe moins, bornes, refus");

  verifier(__reseau.length === 0, "aucun appel réseau");
}
