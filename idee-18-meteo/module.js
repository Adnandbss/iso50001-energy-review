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

/* ---- 2. Réseau : adresses, appel avec délai et arrêt, lecture contrôlée des réponses ---- */
/* Erreur affichable dans les deux langues ; brut : texte venu d'Open-Meteo, montré tel quel, jamais traduit. */
const metErreur = (fr, en, brut, statut) => Object.assign(new Error(fr), { met: { fr, en, brut: brut == null ? null : String(brut).slice(0, 300), statut } });
const MET_ERR = {
  reseau: ["Open-Meteo injoignable (réseau coupé, proxy d'entreprise ou requête bloquée par le navigateur).", "Open-Meteo unreachable (network down, corporate proxy, or request blocked by the browser)."],
  arret: ["Recherche arrêtée.", "Search stopped."],
  refus: ["Open-Meteo a refusé la demande :", "Open-Meteo rejected the request:"],
  quota: ["Quota d'Open-Meteo atteint pour votre adresse (trop de demandes) : réessayez dans une minute, ou demain si la limite du jour est atteinte.", "Open-Meteo quota reached for your address (too many requests): try again in a minute, or tomorrow if the daily limit is reached."],
  forme: ["Réponse inattendue d'Open-Meteo : les données n'ont pas la forme prévue.", "Unexpected answer from Open-Meteo: the data does not have the expected shape."],
  illisible: ["Réponse inattendue d'Open-Meteo : contenu illisible.", "Unexpected answer from Open-Meteo: unreadable content."],
  aucun: ["Aucun lieu trouvé pour ce nom. Vérifiez l'orthographe, ajoutez le pays après une virgule, ou saisissez les coordonnées.", "No place found for this name. Check the spelling, add the country after a comma, or enter the coordinates."]
};
const metE = (code, brut, statut) => metErreur(MET_ERR[code][0], MET_ERR[code][1], brut, statut);
function metUrlGeo(nom, langue) {
  const p = new URLSearchParams({ name: String(nom).trim().slice(0, 100), count: String(MET.maxLieux), language: langue === "en" ? "en" : "fr", format: "json" });
  return MET.geo + "?" + p;
}
/* Coordonnées arrondies à 0,01° (environ 1 km) : la grille de la réanalyse est bien plus large, rien n'est perdu. */
function metUrlArchive(lat, lon, debut, fin, sansMoyenne) {
  const p = new URLSearchParams({ latitude: (+lat).toFixed(MET.decimales), longitude: (+lon).toFixed(MET.decimales), start_date: debut, end_date: fin,
    daily: sansMoyenne ? MET.variables.replace("temperature_2m_mean,", "") : MET.variables, timezone: "auto" });
  return MET.archive + "?" + p;
}
/* GET sans corps, sans cookie ni page d'origine ; arrêt par la personne ou au bout de met.delai. Rend le JSON lu, ou lève une erreur classée. */
async function metAppeler(url, signalPersonne) {
  const ctl = new AbortController(); let depasse = false;
  const minuteur = setTimeout(() => { depasse = true; ctl.abort(); }, met.delai), relayer = () => ctl.abort();
  if (signalPersonne) { if (signalPersonne.aborted) ctl.abort(); else signalPersonne.addEventListener("abort", relayer); }
  const s = Math.round(met.delai / 1000), classer = e => depasse ? metErreur("Open-Meteo n'a pas répondu en " + s + " s : délai dépassé. Réessayez plus tard.", "Open-Meteo did not answer within " + s + " s: timed out. Try again later.")
    : (signalPersonne && signalPersonne.aborted) || (e && e.name === "AbortError") ? metE("arret") : metE("reseau");
  try {
    let rep, texte;
    try { rep = await fetch(url, { method: "GET", credentials: "omit", referrerPolicy: "no-referrer", signal: ctl.signal }); texte = await rep.text(); }
    catch (e) { throw classer(e); }
    let json = null; try { json = JSON.parse(texte); } catch (e) { json = null; }
    if (rep.status === 429) throw metE("quota", null, 429);
    if (rep.status >= 500) throw metErreur("Open-Meteo est indisponible (erreur " + rep.status + " du serveur) : réessayez plus tard.", "Open-Meteo is unavailable (server error " + rep.status + "): try again later.", null, rep.status);
    if (json && json.error === true) throw metE("refus", typeof json.reason === "string" ? json.reason : "?", rep.status);
    if (!rep.ok) throw metErreur("Réponse inattendue d'Open-Meteo (HTTP " + rep.status + ").", "Unexpected answer from Open-Meteo (HTTP " + rep.status + ").", null, rep.status);
    if (!json || typeof json !== "object") throw metE("illisible");
    return json;
  } finally { clearTimeout(minuteur); if (signalPersonne) signalPersonne.removeEventListener("abort", relayer); }
}
const metNum = v => typeof v === "number" && isFinite(v);
/* Géocodage : au plus 5 lieux complets ; aucun n'est choisi d'office (villes homonymes). */
function metLireGeo(json) {
  const r = json && Array.isArray(json.results) ? json.results.filter(x => x && metNum(x.latitude) && metNum(x.longitude) && Math.abs(x.latitude) <= 90 && Math.abs(x.longitude) <= 180) : [];
  if (!r.length) throw metE("aucun");
  const txt = v => typeof v === "string" ? v.slice(0, 80) : null;
  return r.slice(0, MET.maxLieux).map(x => ({ nom: txt(x.name) || "?", admin1: txt(x.admin1), pays: txt(x.country), lat: x.latitude, lon: x.longitude, altitude: metNum(x.elevation) ? x.elevation : null, fuseau: txt(x.timezone) }));
}
/* Archive : daily.time et des tableaux de même longueur, nombres ou null, en °C. Rend Map(jour ISO → T) et la cellule de grille. */
function metLireArchive(json) {
  const d = json && json.daily, u = (json && json.daily_units) || {}, t = d && d.time;
  if (!d || !Array.isArray(t) || !t.length || !t.every(x => typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x))) throw metE("forme");
  const col = {};
  for (const k of MET.variables.split(",")) {
    if (d[k] == null) continue;
    if (!Array.isArray(d[k]) || d[k].length !== t.length || !d[k].every(v => v === null || metNum(v))) throw metE("forme");
    if (u[k] != null && u[k] !== "°C") throw metE("forme");
    col[k] = d[k];
  }
  if (!col.temperature_2m_mean && !(col.temperature_2m_max && col.temperature_2m_min)) throw metE("forme");
  const jours = new Map(), v = (k, i) => col[k] ? col[k][i] : null; let minmax = 0, pleins = 0;
  t.forEach((j, i) => {
    const r = metTempJour(v("temperature_2m_mean", i), v("temperature_2m_max", i), v("temperature_2m_min", i));
    jours.set(j, r ? Math.round(r.t * 100) / 100 : null);
    if (r) { pleins++; if (r.source === "minmax") minmax++; }
  });
  const n = x => metNum(x) ? x : null;
  return { jours, info: { lat: n(json.latitude), lon: n(json.longitude), altitude: n(json.elevation), fuseau: typeof json.timezone === "string" ? json.timezone.slice(0, 60) : null,
    nJours: t.length, pleins, partMinmax: pleins ? minmax / pleins : 0, premier: t[0], dernier: t[t.length - 1] } };
}
