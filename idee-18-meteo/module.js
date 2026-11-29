/* ============================================================================
   Module « Degrés-jours automatiques » (préfixe met) : pour un fichier intégré sans degrés-jours,
   la page demande à Open-Meteo les températures moyennes journalières du lieu (après un accord donné
   sur un avis qui dit exactement ce qui part), calcule les degrés-jours de chauffage et de
   refroidissement au pas du fichier et les propose comme facteurs dans l'intégration (idee-6).
   Exception documentée à la règle 3 du contrat : un fetch hors des fonctions d'IA (NOTES.md).
   ============================================================================ */
const MET = { base: 18, baseFroid: 18, seuilFroid: 0.1, recul: 2, decimales: 2, maxLieux: 5,
  geo: "https://geocoding-api.open-meteo.com/v1/search", archive: "https://archive-api.open-meteo.com/v1/archive",
  variables: "temperature_2m_mean,temperature_2m_max,temperature_2m_min" };
const met = { table: null, mode: "ville", ville: "", lat: "", lon: "", base: MET.base, baseFroid: MET.baseFroid, convention: "debut",
  accord: null, lieux: null, lieu: null, jours: null, info: null, enCours: false, arret: null, erreur: null, delai: 20000 };
const metVus = new Set();
/* Texte fixe : écrit dans les deux langues, déclaré à la table de traduction au premier emploi (comme itgF). */
const metT = (fr, en) => { if (!metVus.has(fr)) { metVus.add(fr); ajouterTraductions([[fr, en]]); } return fr; };
const metJour = t => Math.floor(t / JOUR) * JOUR;                          // une date du fichier ramenée à minuit UTC

/* ---- 1. Calculs purs ---- */
/* Degrés-jours d'un jour : chauffage max(0, base − T), refroidissement max(0, T − base). */
function metDjJour(T, base, sens) {
  if (T == null || !isFinite(T)) return null;
  return sens === "froid" ? Math.max(0, T - base) : Math.max(0, base - T);
}
/* Température du jour : la moyenne des 24 heures si l'API la donne, sinon (max + min) / 2, signalée. */
function metTempJour(moy, max, min) {
  if (moy != null && isFinite(moy)) return { t: moy, source: "moy" };
  if (max != null && min != null && isFinite(max) && isFinite(min)) return { t: (max + min) / 2, source: "minmax" };
  return null;
}
/* Période couverte par chaque ligne du fichier, [d0, d1[ en millisecondes. Jour : le jour même. Semaine : [t, t + 7 j[ si la date
   marque le début, ]t − 7 j, t] si elle marque la fin. Mois : le mois civil qui contient la date. Longueur fixe : un trou ne l'allonge pas. */
function metPeriodes(dates, pas, mode) {
  return dates.map(t0 => {
    const t = metJour(t0);
    if (pas === "month") { const d = new Date(t); return { d0: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1), d1: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) }; }
    if (pas === "week") return mode === "fin" ? { d0: t - 6 * JOUR, d1: t + JOUR } : { d0: t, d1: t + 7 * JOUR };
    return { d0: t, d1: t + JOUR };
  });
}
/* Somme des degrés-jours par période. Une période dont un jour manque reste vide (null) et compte comme incomplète. */
function metAgreger(jours, periodes, base, sens) {
  let incompletes = 0;
  const valeurs = periodes.map(p => {
    let s = 0;
    for (let d = p.d0; d < p.d1; d += JOUR) {
      const v = metDjJour(jours.get(isoJour(d)), base, sens);
      if (v == null) { incompletes++; return null; }
      s += v;
    }
    return Math.round(s * 1e6) / 1e6;
  });
  return { valeurs, incompletes };
}
/* Dates à demander : du premier jour de la première période au dernier jour de la dernière, sans dépasser aujourd'hui − 2 jours
   (délai de mise à jour des réanalyses ; les jours plus récents manqueraient). */
function metBornes(dates, pas, mode, maintenant) {
  const p = metPeriodes(dates, pas, mode), d0 = Math.min(...p.map(x => x.d0)), d1 = Math.max(...p.map(x => x.d1)) - JOUR, max = metJour(maintenant) - MET.recul * JOUR;
  return { debut: isoJour(d0), fin: isoJour(Math.min(d1, max)), tronque: d1 > max, vide: d0 > max };
}
/* Latitude ou longitude saisie : virgule décimale et signe moins typographique acceptés ; null si illisible ou hors bornes. */
function metLireCoord(texte, genre) {
  const s = String(texte == null ? "" : texte).trim().replace(/[−–]/g, "-").replace(",", ".");
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s)) return null;
  const v = parseFloat(s), max = genre === "lon" ? 180 : 90;
  return isFinite(v) && Math.abs(v) <= max ? v : null;
}
