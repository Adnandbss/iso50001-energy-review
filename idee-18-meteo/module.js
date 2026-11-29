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
/* Coordonnée affichée avec le vrai signe moins (−), comme le reste de la page ; d décimales, ou la valeur brute d'Open-Meteo sans d. */
const metGeo = (x, d) => (d == null ? String(x) : nf(x, d)).replace(/^-/, "−");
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

/* ---- 3. Carte de l'intégration : lieu, avis d'envoi, accord, recherche ---- */
const metZone = h("div", { class: "met-zone" });                           // redessinée à la frappe : avis, boutons, état (les champs gardent le focus)
const metBrut = t => document.createTextNode(String(t));                  // donnée (lieu, réponse d'Open-Meteo) : jamais traduite
const MET_DEJA = /dju|degre|\bdj\d*\b|\bhdd\b|\bcdd\b|temp|meteo|weather/;
const MET_DEFAUT = () => ({ table: null, mode: "ville", ville: "", lat: "", lon: "", base: MET.base, baseFroid: MET.baseFroid, convention: "debut", accord: null, lieux: null, lieu: null, jours: null, info: null, enCours: false, arret: null, erreur: null });
/* Autre fichier, autre feuille, autre classeur : tout repart de zéro (une ville saisie est une donnée personnelle, rien n'est gardé ni enregistré). */
function metVider() { if (met.arret) met.arret.abort(); Object.assign(met, MET_DEFAUT()); }
/* Dates demandées : l'union des deux conventions (début ou fin de période), pour changer de convention sans nouvel envoi. */
function metPlage() {
  const T = itg.table, now = Date.now(), a = metBornes(T.dates, T.pas, "debut", now), b = T.pas === "week" ? metBornes(T.dates, T.pas, "fin", now) : a;
  return { debut: a.debut < b.debut ? a.debut : b.debut, fin: a.fin > b.fin ? a.fin : b.fin, tronque: a.tronque || b.tronque };
}
const metR = (v, g) => { const x = metLireCoord(v, g); return x == null ? null : x.toFixed(MET.decimales); };
function metCoord() {
  if (met.mode === "ville") return met.lieu ? { lat: met.lieu.lat, lon: met.lieu.lon } : null;
  const lat = metLireCoord(met.lat, "lat"), lon = metLireCoord(met.lon, "lon");
  return lat == null || lon == null ? null : { lat, lon };
}
/* Signature de l'accord : ce qui part. Elle change, l'accord tombe. */
const metSig = () => { const p = metPlage(); return JSON.stringify([met.mode, met.mode === "ville" ? met.ville.trim() : [metR(met.lat, "lat"), metR(met.lon, "lon")], p.debut, p.fin]); };
const metAccordOk = () => met.accord != null && met.accord === metSig();
const metMessage = e => e && e.met ? e.met : { fr: "Erreur : " + itgErr(e), en: "Error: " + itgErr(e) };
const metFmtJour = iso => Lg(fmtDate(Date.parse(iso)), iso);
const metNomLieu = l => l.nom + (l.admin1 && l.admin1 !== l.nom ? ", " + l.admin1 : "") + (l.pays ? ", " + l.pays : "");
/* Raison pour laquelle rien ne peut encore être autorisé (null : l'avis peut être accepté). */
function metManque() {
  const p = metPlage();
  if (p.debut > p.fin) return metT("Les dates du fichier sont trop récentes : Open-Meteo n'a pas encore ces jours.", "The file's dates are too recent: Open-Meteo does not have these days yet.");
  if (met.mode === "ville" && !met.ville.trim()) return metT("Saisissez le nom d'une ville.", "Enter the name of a city.");
  if (met.mode === "coord" && !metCoord()) return metT("Coordonnées invalides : latitude entre −90 et 90, longitude entre −180 et 180.", "Invalid coordinates: latitude between −90 and 90, longitude between −180 and 180.");
  return null;
}
/* L'avis : exactement ce qui part, vers qui, et ce qui ne part pas. Rien ne part avant le clic sur « J'autorise ». */
function metAvis() {
  const p = metPlage(), c = metCoord(), ville = met.mode === "ville", manque = metManque(), dates = Lg(" et les dates du " + metFmtJour(p.debut) + " au " + metFmtJour(p.fin), " and the dates from " + p.debut + " to " + p.fin);
  const xy = c ? Lg("latitude " + metGeo(c.lat, 2) + ", longitude " + metGeo(c.lon, 2), "latitude " + metGeo(c.lat.toFixed(2)) + ", longitude " + metGeo(c.lon.toFixed(2))) : null;
  return h("div", { class: "avis met-avis" },
    h("p", null, h("b", null, metT("Avant l'envoi : ce qui quittera ce poste. ", "Before sending: what will leave this computer. ")), metT("Rien ne part avant votre accord ; ensuite, chaque demande part au clic sur son bouton.", "Nothing is sent before your consent; after it, each request is sent when you click its button.")),
    h("ul", null,
      ville ? h("li", null, metT("vers geocoding-api.open-meteo.com : le nom saisi, « ", "to geocoding-api.open-meteo.com: the name you typed, “"), metBrut(met.ville.trim() || "…"), Lg(" », et la langue de la page (" + LANGUE + ") ;", "”, and the page language (" + LANGUE + ");")) : null,
      h("li", null, metT("vers archive-api.open-meteo.com : ", "to archive-api.open-meteo.com: "),
        ville ? (c ? Lg("les coordonnées du lieu choisi dans la liste, arrondies à 0,01° (" + xy + ")", "the coordinates of the place chosen in the list, rounded to 0.01° (" + xy + ")") : metT("les coordonnées du lieu que vous choisirez dans la liste, arrondies à 0,01°", "the coordinates of the place you will choose in the list, rounded to 0.01°"))
          : c ? Lg("les coordonnées saisies, arrondies à 0,01° (" + xy + ")", "the coordinates you entered, rounded to 0.01° (" + xy + ")") : metT("les coordonnées saisies, arrondies à 0,01°", "the coordinates you entered, rounded to 0.01°"),
        dates, metT(", avec des paramètres fixes (températures moyenne, maximale et minimale du jour, fuseau horaire automatique) ;", ", with fixed parameters (daily mean, maximum and minimum temperatures, automatic time zone);")),
      h("li", null, metT("votre adresse IP et les en-têtes ordinaires du navigateur, comme pour toute requête web ; ni cookie, ni adresse de cette page.", "your IP address and the browser's ordinary headers, as for any web request; no cookie, no address of this page."))),
    h("p", null, metT("Ne part pas : rien du fichier, ni son nom, ni ses colonnes, ni ses valeurs.", "Not sent: nothing from the file, neither its name, nor its columns, nor its values.")),
    h("details", null, h("summary", null, metT("Voir les adresses exactes", "See the exact addresses")),
      h("ul", { class: "met-url" }, ville && met.ville.trim() ? h("li", null, h("code", null, metBrut(metUrlGeo(met.ville, LANGUE)))) : null,
        h("li", null, c ? h("code", null, metBrut(metUrlArchive(c.lat, c.lon, p.debut, p.fin))) : metT("Adresse d'archive : connue quand le lieu sera choisi ou les coordonnées valides.", "Archive address: known once the place is chosen or the coordinates are valid.")))),
    h("p", null, h("button", { class: "btn principal", disabled: !!manque || met.enCours, onclick: () => { if (!metManque()) { met.accord = metSig(); met.erreur = null; metRemplirZone(); } } }, metT("J'autorise ces envois à Open-Meteo", "I authorise these requests to Open-Meteo")),
      manque ? h("span", { class: "note" }, " ", manque) : null));
}
const metBouton = (texte, raison, action) => [h("button", { class: "btn", disabled: !!raison, onclick: action }, texte), raison ? h("span", { class: "note" }, raison) : null];
/* Partie vivante de la carte : avis ou accord, boutons avec la raison d'un blocage, liste des lieux, recherche en cours, erreur, constat. */
function metRemplirZone() {
  if (!itg.table) return metZone.replaceChildren();
  if (met.accord && met.accord !== metSig()) met.accord = null;              // ce qui part a changé : l'accord tombe, et revenir en arrière ne le rétablit pas
  const ok = metAccordOk(), c = metCoord(), p = metPlage(), ville = met.mode === "ville", manque = metManque(), pasAccord = metT("Autorisez d'abord les envois (encadré ci-dessus).", "First authorise the requests (box above).");
  const parts = [ok ? h("p", { class: "note" }, metT("Envois à Open-Meteo autorisés pour ce lieu et ces dates. ", "Requests to Open-Meteo authorised for this place and these dates. "),
    h("button", { class: "lien", disabled: met.enCours, onclick: () => { met.accord = null; metRemplirZone(); } }, metT("Retirer l'accord", "Withdraw consent"))) : metAvis()];
  if (met.enCours) parts.push(itgActions(h("span", { class: "voyant actif" }), metT("Demande à Open-Meteo en cours…", "Request to Open-Meteo in progress…"), h("button", { class: "btn", onclick: () => met.arret && met.arret.abort() }, metT("Arrêter", "Stop"))));
  else {
    if (ville) {
      parts.push(itgActions(...metBouton(metT("Chercher le lieu", "Find the place"), !met.ville.trim() ? metManque() : !ok ? pasAccord : null, metChercher)));
      if (met.lieux) parts.push(h("p", null, metT("Choisissez le lieu (le premier n'est jamais pris d'office) :", "Choose the place (the first one is never taken by default):")),
        h("div", { class: "met-lieux", role: "group" }, met.lieux.map(l => h("button", { type: "button", class: "btn", "aria-pressed": String(met.lieu === l), onclick: () => { met.lieu = l; met.erreur = null; metRemplirZone(); } },
          h("b", null, metBrut(metNomLieu(l))), h("span", { class: "met-pli" }, metBrut(metGeo(l.lat, 2) + " ; " + metGeo(l.lon, 2) + (l.altitude != null ? " ; " + nf(l.altitude, 0) + " m" : "")))))));
    }
    const raison = manque || (ville && !c ? (met.lieux ? metT("Choisissez d'abord le lieu dans la liste.", "First choose the place in the list.") : metT("Cherchez d'abord le lieu, puis choisissez-le dans la liste.", "First find the place, then choose it in the list.")) : !ok ? pasAccord : null);
    parts.push(itgActions(...metBouton(metT("Obtenir les degrés-jours", "Get the degree days"), raison, metObtenir)));
    if (c && !manque) parts.push(h("div", { class: "note met-url" }, metT("Adresse demandée : ", "Address requested: "), h("code", null, metBrut(metUrlArchive(c.lat, c.lon, p.debut, p.fin)))));
  }
  if (met.erreur) parts.push(h("p", { class: "erreur" }, Lg(met.erreur.fr, met.erreur.en), met.erreur.brut ? [" « ", metBrut(met.erreur.brut), " »"] : null));
  if (met.info) parts.push(metConstat());
  metZone.replaceChildren(...parts.flat().filter(Boolean));
}
async function metChercher() {
  if (met.enCours || met.mode !== "ville" || !met.ville.trim() || !metAccordOk()) return;
  const table = met.table, sig = metSig();
  Object.assign(met, { enCours: true, erreur: null, lieux: null, lieu: null, arret: new AbortController() }); metRemplirZone();
  try { const l = metLireGeo(await metAppeler(metUrlGeo(met.ville, LANGUE), met.arret.signal)); if (met.table === table && metSig() === sig) met.lieux = l; }
  catch (e) { if (met.table === table) met.erreur = metMessage(e); }
  if (met.table === table) { met.enCours = false; met.arret = null; metRemplirZone(); }
}
/* Températures journalières du lieu, gardées en mémoire : changer une base ou la convention recalcule sans nouvel envoi. */
async function metObtenir() {
  const c = metCoord(), p = metPlage();
  if (met.enCours || !c || metManque() || !metAccordOk()) return;
  const table = met.table, sig = metSig(), lieu = met.mode === "ville" ? Object.assign({ type: "ville" }, met.lieu) : { type: "coord", lat: +c.lat.toFixed(2), lon: +c.lon.toFixed(2) };
  Object.assign(met, { enCours: true, erreur: null, arret: new AbortController() }); metRemplirZone();
  let nouveau = false;
  try {
    let json;
    try { json = await metAppeler(metUrlArchive(c.lat, c.lon, p.debut, p.fin), met.arret.signal); }
    catch (e) { // moyenne journalière refusée par l'API : même demande sans elle, la page prend (max + min) / 2 et le dit
      if (!(e.met && e.met.statut === 400 && /temperature_2m_mean/.test(e.met.brut || ""))) throw e;
      json = await metAppeler(metUrlArchive(c.lat, c.lon, p.debut, p.fin, true), met.arret.signal);
    }
    const r = metLireArchive(json);
    if (met.table === table && metSig() === sig) { met.jours = r.jours; met.info = Object.assign(r.info, { lieu, debut: p.debut, fin: p.fin, tronque: p.tronque, quand: isoJour(Date.now()) }); nouveau = true; }
  } catch (e) { if (met.table === table) met.erreur = metMessage(e); }
  if (met.table !== table) return;
  met.enCours = false; met.arret = null;
  if (nouveau) metAjouter(); else metRemplirZone();
}

/* ---- 4. Facteurs proposés : deux colonnes ajoutées au fichier lu, jamais retirées (les index de itg.corr ne bougent pas) ---- */
ITG_TEXTES.r_meteo = ["degrés-jours calculés par la page à partir des températures Open-Meteo", "degree days computed by the page from Open-Meteo temperatures"];
/* Intitulé sans nom de lieu : itgCharge() l'enverrait à l'IA si la personne demande ensuite une proposition. */
const metIntitule = (sens, base) => (sens === "froid" ? "DJU refroidissement base " : "DJU chauffage base ") + String(base).replace(".", ",") + " °C (Open-Meteo)";
function metAjouter() {
  const T = itg.table;
  if (!T || !met.jours || !itg.corr) return;
  const per = metPeriodes(T.dates, T.pas, met.convention), res = {};
  for (const [sens, base] of [["chaud", met.base], ["froid", met.baseFroid]]) {
    const a = metAgreger(met.jours, per, base, sens), intitule = metIntitule(sens, base), v = a.valeurs;
    let k = T.colonnes.findIndex(c => c.met === sens);
    const col = { intitule, nom: intitule, unite: "DJU", type: "nombre", valeurs: v, manquants: v.filter(x => x == null).length / v.length, stats: itgStats(v), met: sens }, avant = k < 0 ? null : T.colonnes[k].intitule;
    if (k < 0) { k = T.colonnes.length; T.colonnes.push(col); } else T.colonnes[k] = col;                  // mise à jour en place
    // refroidissement proposé en facteur seulement si au moins 10 % des périodes renseignées dépassent 0 ; la personne peut changer ce rôle
    const pleins = v.filter(x => x != null), role = sens === "chaud" || (pleins.length && pleins.filter(x => x > 0).length >= MET.seuilFroid * pleins.length) ? "facteur" : "ignorer";
    let x = itg.corr.find(e => e.index === k);
    if (!x) itg.corr.push(x = { index: k, role, nom: intitule, origine: "meteo", raison: "meteo" });
    else { if (x.origine === "meteo") x.role = role; if (x.nom === avant || !x.nom) x.nom = intitule; }
    res[sens] = { incompletes: a.incompletes, total: somme(pleins), n: v.length, role: x.role };
  }
  met.info.resultat = res;
  itg.modeles = null;
  itgPeindre();
}
/* Retirer : les deux colonnes passent en « ignorer », par la personne. */
function metRetirer() { for (const x of itg.corr || []) if (itg.table.colonnes[x.index] && itg.table.colonnes[x.index].met) Object.assign(x, { role: "ignorer", origine: "personne" }); itg.modeles = null; itgPeindre(); }
const metRoleDe = sens => { const k = itg.table.colonnes.findIndex(c => c.met === sens), x = itg.corr && itg.corr.find(e => e.index === k); return x ? x.role : null; };
function metConstat() {
  const I = met.info, r = I.resultat, l = I.lieu, n = r ? r.chaud.n : 0, inc = r ? r.chaud.incompletes : 0;
  const ou = l.type === "ville" ? [metBrut(metNomLieu(l)), Lg(" (lieu choisi)", " (chosen place)")] : Lg("point saisi " + metGeo(l.lat, 2) + " ; " + metGeo(l.lon, 2), "entered point " + metGeo(l.lat) + ", " + metGeo(l.lon));
  const cel = I.lat != null ? Lg("Cellule de grille rendue par Open-Meteo : " + metGeo(I.lat, 2) + " ; " + metGeo(I.lon, 2) + (I.altitude != null ? ", altitude " + nf(I.altitude, 0) + " m" : "") + (I.fuseau ? ", fuseau " : ""), "Grid cell returned by Open-Meteo: " + metGeo(I.lat) + ", " + metGeo(I.lon) + (I.altitude != null ? ", elevation " + nf(I.altitude, 0) + " m" : "") + (I.fuseau ? ", time zone " : "")) : "";
  const froid = metRoleDe("froid");
  return h("div", { class: "met-constat" },
    h("p", null, h("b", null, metT("Degrés-jours ajoutés au tableau des rôles. ", "Degree days added to the roles table. ")), Lg("Températures de ", "Temperatures for "), ou, ". ", cel, I.fuseau ? metBrut(I.fuseau) : null, I.lat != null ? ". " : "",
      Lg("Jours reçus : du " + metFmtJour(I.premier) + " au " + metFmtJour(I.dernier) + " (" + nf(I.nJours, 0) + " jours, obtenus le " + metFmtJour(I.quand) + ").", "Days received: from " + I.premier + " to " + I.dernier + " (" + nf(I.nJours, 0) + " days, obtained on " + I.quand + ").")),
    r ? h("ul", { class: "itg-points" },
      h("li", null, Lg("Chauffage, base " + nf(met.base, 1) + " °C : " + nf(r.chaud.total, 0) + " DJU sur " + nf(n - inc, 0) + " période(s) ; proposé comme facteur.", "Heating, base " + nf(met.base, 1) + " °C: " + nf(r.chaud.total, 0) + " DJU over " + nf(n - inc, 0) + " period(s); proposed as a variable.")),
      h("li", null, Lg("Refroidissement, base " + nf(met.baseFroid, 1) + " °C : " + nf(r.froid.total, 0) + " DJU ; " + (froid === "facteur" ? "proposé comme facteur." : "ignoré (moins de 10 % des périodes au-dessus de zéro, ou votre choix)."),
        "Cooling, base " + nf(met.baseFroid, 1) + " °C: " + nf(r.froid.total, 0) + " DJU; " + (froid === "facteur" ? "proposed as a variable." : "ignored (fewer than 10% of periods above zero, or your choice)."))),
      inc ? h("li", null, Lg(inc + " période(s) incomplète(s) ou au-delà des données disponibles" + (I.tronque ? " (Open-Meteo a quelques jours de retard)" : "") + " : laissée(s) vide(s). Si le facteur est retenu, la page les interpole et les compte.", inc + " incomplete period(s) or beyond the available data" + (I.tronque ? " (Open-Meteo lags a few days)" : "") + ": left empty. If the variable is kept, the page interpolates and counts them.")) : null,
      I.partMinmax > 0 ? h("li", null, Lg(fmtPct(I.partMinmax) + " des jours sans moyenne des 24 heures : reconstruits par (max + min) / 2.", fmtPct(I.partMinmax) + " of days without a 24-hour mean: rebuilt as (max + min) / 2.")) : null) : null,
    itgActions(h("button", { class: "lien", onclick: metRetirer }, metT("Ne pas utiliser ces degrés-jours", "Do not use these degree days")),
      h("span", { class: "note" }, metT("Changer une base ou la convention recalcule sans nouvel envoi. La décision de garder chaque facteur revient au calcul des modèles (étape 4).", "Changing a base or the convention recalculates without a new request. Whether each variable is kept is decided when the models are computed (step 4)."))));
}
/* La carte, juste avant « 3. Rôle de chaque colonne ». */
function metVue() {
  const T = itg.table;
  if (!T || T.bloquants.length || T.dates.length < ITG.minDates || !itg.corr) return null;
  if (met.table !== T) { metVider(); met.table = T; }
  const champ = (cle, attrs) => h("input", Object.assign({ type: "text", value: met[cle], oninput: e => { met[cle] = e.target.value; if (cle === "ville") { met.lieux = null; met.lieu = null; } met.erreur = null; metRemplirZone(); } }, attrs));
  const recalculer = () => { if (met.jours) metAjouter(); else itgPeindre(); };
  const base = (cle, lib) => filtre(lib, h("input", { type: "number", step: "0.5", min: "-20", max: "35", value: String(met[cle]), class: "met-base",
    onchange: e => { const v = parseFloat(String(e.target.value).replace(",", ".")); if (isFinite(v) && v >= -20 && v <= 35) met[cle] = v; recalculer(); } }));
  const deja = T.colonnes.filter(c => !c.met && MET_DEJA.test(itgNorme(c.intitule)));
  metRemplirZone();
  return h("section", { class: "carte met" }, h("div", { class: "carte-tete" }, h("h2", null, metT("Degrés-jours (facultatif)", "Degree days (optional)"))),
    h("p", null, metT("Votre fichier n'a pas de degrés-jours ? La page peut les calculer à partir des températures journalières d'Open-Meteo, un service météo en ligne, et les proposer comme facteur influent. C'est le seul envoi de cette page hors IA, et il attend votre accord.",
      "Your file has no degree days? The page can compute them from Open-Meteo daily temperatures, an online weather service, and propose them as a relevant variable. This is the only request this page makes outside AI, and it waits for your consent.")),
    deja.length ? h("p", { class: "note attention" }, metT("Une colonne du fichier ressemble déjà à des degrés-jours ou à une température : ", "A column of the file already looks like degree days or a temperature: "), metBrut(deja.map(c => c.intitule).join(", ")),
      metT(". Ne mélangez pas deux conventions dans un même modèle : gardez l'une ou l'autre comme facteur.", ". Do not mix two conventions in one model: keep one or the other as a variable.")) : null,
    h("div", { class: "filtres met-champs" },
      filtre(metT("Lieu", "Place"), segments([{ v: "ville", t: metT("Ville", "City") }, { v: "coord", t: metT("Coordonnées", "Coordinates") }], met.mode, v => { if (!met.enCours && v !== met.mode) { Object.assign(met, { mode: v, erreur: null, lieux: null, lieu: null }); itgPeindre(); } })),
      met.mode === "ville" ? filtre(metT("Ville (et pays)", "City (and country)"), champ("ville", { placeholder: "Lyon, France", autocomplete: "off", maxlength: "100" }))
        : [filtre(metT("Latitude (°)", "Latitude (°)"), champ("lat", { inputmode: "decimal", placeholder: "45,76", class: "met-coord" })), filtre(metT("Longitude (°)", "Longitude (°)"), champ("lon", { inputmode: "decimal", placeholder: "4,84", class: "met-coord" }))],
      base("base", metT("Base de chauffage (°C)", "Heating base (°C)"))),
    repli("met-reglages", metT("Autres réglages", "Other settings"),
      h("div", { class: "filtres" }, base("baseFroid", metT("Base de refroidissement (°C)", "Cooling base (°C)")),
        T.pas === "week" ? filtre(metT("La date de chaque ligne marque", "Each row's date marks"), segments([{ v: "debut", t: metT("le début de la semaine", "the start of the week") }, { v: "fin", t: metT("la fin de la semaine", "the end of the week") }], met.convention, v => { met.convention = v; recalculer(); })) : null),
      h("div", { class: "note" }, metT("Méthode : pour chaque jour, température moyenne des 24 heures au point de grille (heure locale) ; chauffage = max(0, base − T), refroidissement = max(0, T − base) ; somme sur la période de chaque ligne (jour, semaine de 7 jours, mois civil). Base 18 °C : convention des DJU français (COSTIC), pour le chauffage comme pour le refroidissement. Une période dont un jour manque reste vide.",
        "Method: for each day, 24-hour mean temperature at the grid point (local time); heating = max(0, base − T), cooling = max(0, T − base); summed over each row's period (day, 7-day week, calendar month). Base 18 °C: the French DJU convention (COSTIC), for heating and cooling alike. A period missing a day is left empty.")),
      h("div", { class: "note attention" }, metT("Limites : une réanalyse (maille de 9 à 25 km) n'est pas une station : relief, ville et littoral peuvent l'écarter de la mesure du site. La méthode par moyenne journalière compte moins de degrés-jours en mi-saison que l'intégration heure par heure. Ne mélangez pas ces degrés-jours avec ceux d'une autre source.",
        "Limits: a reanalysis (9 to 25 km grid) is not a weather station: terrain, city and coast can set it apart from the site's measurement. The daily-mean method counts fewer degree days in mid-season than hour-by-hour integration. Do not mix these degree days with those from another source."))),
    metZone, metSource());
}
const metSource = () => h("div", { class: "note met-source" }, h("a", { href: "https://open-meteo.com/", target: "_blank", rel: "noopener noreferrer" }, "Weather data by Open-Meteo.com"), metT(", sous licence ", ", licensed under "),
  h("a", { href: "https://creativecommons.org/licenses/by/4.0/", target: "_blank", rel: "noopener noreferrer" }, "CC BY 4.0"),
  metT(" ; réanalyses du service Copernicus (C3S, ERA5) et prévisions ECMWF. L'offre gratuite d'Open-Meteo est réservée à un usage non commercial.", "; reanalyses from the Copernicus service (C3S, ERA5) and ECMWF forecasts. Open-Meteo's free tier is for non-commercial use only."));
/* Accroches dans l'intégration (idee-6), sans modifier ses fichiers : la carte précède l'étape 3 ; un autre fichier remet tout à zéro. */
if (typeof itgVueCorr === "function") itgVueCorr = (f => function () { return [metVue(), f.apply(this, arguments)]; })(itgVueCorr);
if (typeof itgVider === "function") itgVider = (f => function () { metVider(); return f.apply(this, arguments); })(itgVider);

/* ---- 5. Provenance : grille METEO (suit la copie figée), alerte au chargement, ligne du compte rendu ---- */
let metProv = null;                                                       // provenance lue dans le classeur chargé, ou null
/* Seulement pour le jeu de l'intégration en cours, et si une colonne Open-Meteo a le rôle de facteur. */
function metProvenance(J) {
  const T = itg.table;
  if (!J || J !== itg.jeu || !T || met.table !== T || !met.info || !itg.corr) return null;
  const cols = itg.corr.filter(x => x.role === "facteur" && T.colonnes[x.index] && T.colonnes[x.index].met);
  if (!cols.length) return null;
  const I = met.info;
  return { source: "Open-Meteo Historical Weather API (best match : ERA5, ERA5-Land, ECMWF IFS)", attribution: "Weather data by Open-Meteo.com, CC BY 4.0", lieu: I.lieu,
    cellule: { lat: I.lat, lon: I.lon, altitude: I.altitude }, fuseau: I.fuseau, bases: { chauffage: met.base, refroidissement: met.baseFroid },
    methode: "T = moyenne des 24 h (repli (max + min) / 2) ; chauffage max(0, base − T), refroidissement max(0, T − base) ; somme par période", mode: met.convention, pas: T.pas,
    debut: I.premier, fin: I.dernier, obtenu: I.quand, partMinmax: I.partMinmax, colonnes: cols.map(x => ({ nom: x.nom, sens: T.colonnes[x.index].met })) };
}
if (typeof itgGrilles === "function") itgGrilles = (f => function (J) { const g = f.apply(this, arguments), p = metProvenance(J); if (p && g) g.METEO = [null, [null, JSON.stringify(p)]]; return g; })(itgGrilles);
function metVueProv(P) {
  const l = P.lieu || {}, c = P.cellule || {}, b = P.bases || {}, ou = l.type === "ville" ? metNomLieu(l) : metGeo(l.lat, 2) + " ; " + metGeo(l.lon, 2), jour = iso => typeof iso === "string" ? metFmtJour(iso) : "?";
  return h("div", { class: "met-prov" },
    h("p", null, h("b", null, metT("Degrés-jours : ", "Degree days: ")), metT("calculés par la page à partir des températures journalières Open-Meteo (réanalyse, pas une station) pour ", "computed by the page from Open-Meteo daily temperatures (reanalysis, not a weather station) for "), metBrut(ou),
      Lg(" ; cellule de grille " + (c.lat != null ? metGeo(c.lat, 2) + " ; " + metGeo(c.lon, 2) : "?") + (c.altitude != null ? ", altitude " + nf(c.altitude, 0) + " m" : "") + ", du " + jour(P.debut) + " au " + jour(P.fin) + ", obtenues le " + jour(P.obtenu)
        + ". Bases : chauffage " + nf(b.chauffage, 1) + " °C, refroidissement " + nf(b.refroidissement, 1) + " °C ; date de chaque ligne : " + (P.mode === "fin" ? "fin" : "début") + " de période. Colonnes : ",
        "; grid cell " + (c.lat != null ? metGeo(c.lat) + ", " + metGeo(c.lon) : "?") + (c.altitude != null ? ", elevation " + nf(c.altitude, 0) + " m" : "") + ", from " + P.debut + " to " + P.fin + ", obtained on " + P.obtenu
        + ". Bases: heating " + nf(b.chauffage, 1) + " °C, cooling " + nf(b.refroidissement, 1) + " °C; each row's date: " + (P.mode === "fin" ? "end" : "start") + " of period. Columns: "),
      metBrut((P.colonnes || []).map(x => x.nom).join(", ")), "."),
    metSource());
}
if (typeof itgVueRapport === "function") itgVueRapport = (f => function () { const s = f.apply(this, arguments); if (metProv && s && s.append) s.append(metVueProv(metProv)); return s; })(itgVueRapport);
AU_CHARGEMENT.push(m => {
  metProv = null;
  try { const g = grillesChargees && grillesChargees.METEO; if (g) metProv = JSON.parse(g[1][1]); } catch (e) { metProv = null; }
  if (metProv) m.alertes.push(metT("Facteur degrés-jours calculé par la page à partir de températures Open-Meteo (réanalyse, pas une station) : lieu, base et méthode sur la page Intégration.",
    "Degree-day variable computed by the page from Open-Meteo temperatures (reanalysis, not a weather station): place, base and method on the Integration page."));
  if (met.table !== itg.table) metVider();                               // autre classeur : rien ne reste ; données intégrées par la page : le parcours est gardé
});

/* ---- 6. Confidentialité et mode d'emploi ---- */
/* La phrase de l'accueil reçoit l'exception Open-Meteo par coeur.py ; voici sa traduction (celle d'idee-9 vise l'ancienne phrase). */
ajouterTraductions([["le fichier est lu par votre navigateur et n'est envoyé nulle part. Exceptions, uniquement après votre accord explicite, donné dans les réglages d'IA (un accord, fonction par fonction) ou sur la page concernée, et vers l'API d'IA que vous choisissez (Google Gemini ou Anthropic) : l'instruction d'une dérive, la veille, la revue et l'évaluation envoient des valeurs du classeur ; le simulateur envoie la phrase que vous écrivez, avec les noms et les plages des facteurs ; l'intégration d'un fichier envoie les intitulés des colonnes et quelques valeurs. Hors IA, et après un accord donné sur la page Intégration : la recherche de degrés-jours envoie à Open-Meteo le nom de ville ou les coordonnées que vous saisissez et les dates de début et de fin, rien du fichier.",
  "the file is read by your browser and is sent nowhere. Exceptions, only after your explicit consent, given in the AI settings (one consent, feature by feature) or on the page concerned, and to the AI API you choose (Google Gemini or Anthropic): investigating a drift, the watch, the review and the evaluation send values from the workbook; the simulator sends the sentence you write, with the names and ranges of the relevant variables; integrating a file sends the column headers and a few values. Outside AI, and after consent given on the Integration page: the degree-day search sends Open-Meteo the city name or coordinates you enter and the start and end dates, nothing from the file."]]);
/* Section du mode d'emploi, avant « partager » ; idee-9 la numérote avec les autres. */
(function metGuide() {
  if (typeof GUIDE === "undefined" || GUIDE.some(s => s.id === "meteo")) return;
  const rang = GUIDE.findIndex(s => s.id === "partager");
  GUIDE.splice(rang < 0 ? GUIDE.length : rang, 0, { id: "meteo", t: ["1. Degrés-jours automatiques", "1. Automatic degree days"], b: [
    ["p", "Si le fichier intégré n'a pas de degrés-jours, la page Intégration peut les calculer. Dans la carte « Degrés-jours (facultatif) », juste avant le tableau des rôles, saisissez une ville, puis choisissez-la parmi les homonymes, ou des coordonnées, et la base de chauffage (18 °C par défaut). Un encadré dit exactement ce qui partira vers Open-Meteo : le nom saisi ou les coordonnées arrondies à 0,01°, les dates de début et de fin, et votre adresse IP comme pour toute requête web ; rien du fichier. Rien ne part avant « J'autorise ces envois à Open-Meteo ».",
      "If the integrated file has no degree days, the Integration page can compute them. In the “Degree days (optional)” card, just before the roles table, enter a city, then pick it among places with the same name, or coordinates, and the heating base (18 °C by default). A box states exactly what will be sent to Open-Meteo: the name you typed or the coordinates rounded to 0.01°, the start and end dates, and your IP address as for any web request; nothing from the file. Nothing is sent before “I authorise these requests to Open-Meteo”."],
    ["p", "La page reçoit les températures moyennes journalières du point de grille, calcule les degrés-jours de chauffage max(0, base − T) et de refroidissement max(0, T − base), les additionne au pas du fichier et les propose comme facteurs ; le calcul des modèles décide s'ils sont retenus. Changer la base recalcule sans nouvel envoi. Ce sont des réanalyses, pas les mesures d'une station ; la provenance reste dans le compte rendu de la page Intégration, même dans une copie figée. Données : Open-Meteo.com, licence CC BY 4.0, offre gratuite réservée à un usage non commercial.",
      "The page receives the grid point's daily mean temperatures, computes heating degree days max(0, base − T) and cooling degree days max(0, T − base), sums them at the file's time step and proposes them as variables; fitting the models decides whether they are kept. Changing the base recalculates without a new request. These are reanalyses, not a weather station's measurements; their origin stays in the Integration page's report, even in a frozen copy. Data: Open-Meteo.com, CC BY 4.0 licence, free tier for non-commercial use only."]] });
})();

