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

  /* ---- 2. Réseau : adresses, options, erreurs (faux fetch) ---- */
  const ug = new URL(metUrlGeo("Saint-Étienne", "fr")), ug2 = new URL(metUrlGeo("Saint-Étienne", "en"));
  verifier(ug.host === "geocoding-api.open-meteo.com" && ug.pathname === "/v1/search" && ug.searchParams.get("name") === "Saint-Étienne" && ug.searchParams.get("count") === "5" && ug.searchParams.get("language") === "fr" && ug.searchParams.get("format") === "json"
    && [...ug.searchParams.keys()].length === 4 && ug2.searchParams.get("language") === "en", "URL du géocodage : hôte, chemin, name, count, language, format");
  const ua = new URL(metUrlArchive(59.7439, 10.2045, "2023-04-03", "2024-10-06"));
  verifier(ua.host === "archive-api.open-meteo.com" && ua.pathname === "/v1/archive" && ua.searchParams.get("latitude") === "59.74" && ua.searchParams.get("longitude") === "10.20" && ua.searchParams.get("start_date") === "2023-04-03" && ua.searchParams.get("end_date") === "2024-10-06"
    && ua.searchParams.get("daily") === "temperature_2m_mean,temperature_2m_max,temperature_2m_min" && ua.searchParams.get("timezone") === "auto" && [...ua.searchParams.keys()].length === 6, "URL d'archive : coordonnées arrondies à 0,01°, dates, variables, fuseau, rien d'autre");
  const vraiFetch = globalThis.fetch, json = (corps, status) => new Response(typeof corps === "string" ? corps : JSON.stringify(corps), { status: status || 200, headers: { "content-type": "application/json" } });
  const essai = async (rep, lire) => { const appels = []; globalThis.fetch = async (url, o) => { appels.push({ url: String(url), o }); return typeof rep === "function" ? rep(o) : rep; };
    try { const j = await metAppeler(metUrlGeo("Lyon", "fr")); return { ok: lire ? lire(j) : j, appels }; } catch (e) { return { e, appels }; } finally { globalThis.fetch = vraiFetch; } };
  let r = await essai(json({ results: [{ name: "Lyon", admin1: "Auvergne-Rhône-Alpes", country: "France", latitude: 45.75, longitude: 4.85, elevation: 173, timezone: "Europe/Paris" }] }), metLireGeo);
  const o = r.appels[0] && r.appels[0].o;
  verifier(o && o.method === "GET" && o.credentials === "omit" && o.referrerPolicy === "no-referrer" && !("body" in o) && o.signal instanceof AbortSignal, "options du fetch : GET, sans cookie ni page d'origine, sans corps, avec un signal");
  verifier(r.ok && r.ok.length === 1 && r.ok[0].nom === "Lyon" && r.ok[0].pays === "France" && r.ok[0].admin1 === "Auvergne-Rhône-Alpes" && r.ok[0].lat === 45.75 && r.ok[0].altitude === 173, "géocodage lu : nom, région, pays, coordonnées, altitude");
  const msg = r => r.e && r.e.met ? r.e.met.fr + (r.e.met.brut ? " " + r.e.met.brut : "") : "";
  r = await essai(() => { throw new TypeError("Failed to fetch"); });
  verifier(/Open-Meteo injoignable/.test(msg(r)) && /unreachable/.test(r.e.met.en), "fetch qui lève TypeError : « Open-Meteo injoignable »");
  r = await essai(json({ error: true, reason: "Parameter 'end_date' is out of allowed range" }, 400));
  verifier(/a refusé/.test(msg(r)) && r.e.met.brut === "Parameter 'end_date' is out of allowed range", "400 : la raison d'Open-Meteo est citée telle quelle");
  r = await essai(json({ reason: "trop" }, 429)); verifier(/Quota/.test(msg(r)) && /quota/.test(r.e.met.en), "429 : message de quota");
  r = await essai(json("<html>Service Unavailable</html>", 503)); verifier(/indisponible \(erreur 503/.test(msg(r)), "503 : message serveur");
  r = await essai(json("<html>pas du JSON</html>", 200)); verifier(/Réponse inattendue/.test(msg(r)), "corps non JSON : « Réponse inattendue »");
  r = await essai(json({}), metLireGeo); verifier(/Aucun lieu trouvé/.test(msg(r)), "géocodage {} : « Aucun lieu trouvé »");
  r = await essai(json({ results: [] }), metLireGeo); verifier(/Aucun lieu trouvé/.test(msg(r)), "géocodage {results: []} : « Aucun lieu trouvé »");
  r = await essai(json({ daily: { time: ["2024-01-01", "2024-01-02", "2024-01-03"], temperature_2m_mean: [1, 2] } }), metLireArchive);
  verifier(/Réponse inattendue/.test(msg(r)), "archive aux tableaux de longueurs différentes : refusée");
  r = await essai(json({ daily: { time: ["2024-01-01"], temperature_2m_mean: [33] }, daily_units: { temperature_2m_mean: "°F" } }), metLireArchive);
  verifier(/Réponse inattendue/.test(msg(r)), "archive en °F : refusée");
  r = await essai(json({ latitude: 59.75, longitude: 10.25, elevation: 12, timezone: "Europe/Oslo", daily_units: { temperature_2m_mean: "°C" },
    daily: { time: ["2024-01-01", "2024-01-02", "2024-01-03"], temperature_2m_mean: [1.5, null, null], temperature_2m_max: [3, 4, null], temperature_2m_min: [0, 1, null] } }), metLireArchive);
  verifier(r.ok && r.ok.jours.get("2024-01-01") === 1.5 && r.ok.jours.get("2024-01-02") === 2.5 && r.ok.jours.get("2024-01-03") === null && r.ok.info.lat === 59.75 && r.ok.info.altitude === 12 && r.ok.info.fuseau === "Europe/Oslo" && proche(r.ok.info.partMinmax, 0.5), "archive lue : moyenne, repli min/max compté, jour vide, cellule de grille");
  met.delai = 50;
  r = await essai(o => new Promise((ok, ko) => o.signal.addEventListener("abort", () => ko(new DOMException("", "AbortError")))));
  verifier(/délai dépassé/.test(msg(r)) && /timed out/.test(r.e.met.en), "délai dépassé : message propre");
  met.delai = 20000;

  /* ---- 3 et 4. Carte, avis, accord, facteurs proposés : un fichier hebdomadaire fabriqué, un faux Open-Meteo ---- */
  const attendre = () => new Promise(r => setTimeout(r, 5));
  const utf8 = s => new TextEncoder().encode(s).buffer;
  const T0 = U("2023-01-01"), sinus = t => Math.round((8 + 10 * Math.sin(2 * Math.PI * ((t - T0) / JOUR - 110) / 365)) * 100) / 100;
  const semaines = Array.from({ length: 60 }, (_, i) => U("2023-01-02") + i * 7 * JOUR);
  const hdd = t => { let s = 0; for (let d = 0; d < 7; d++) s += Math.max(0, 18 - sinus(t + d * JOUR)); return s; };
  const consos = semaines.map((t, i) => Math.round((500 + 40 * hdd(t) + ((i * 37) % 3 - 1)) * 100) / 100);
  const CSV = "Date;Électricité site (kWh)\n" + semaines.map((t, i) => isoJour(t) + ";" + String(consos[i]).replace(".", ",")).join("\n");
  const archive = (url, temp) => { const q = new URL(url).searchParams, time = [], moy = [], max = [], min = [];
    for (let t = U(q.get("start_date")); t <= U(q.get("end_date")); t += JOUR) { const T = temp(t); time.push(isoJour(t)); moy.push(T); max.push(T == null ? null : T + 4); min.push(T == null ? null : T - 4); }
    return { latitude: 45.74, longitude: 4.86, elevation: 175, timezone: "Europe/Paris", daily_units: { time: "iso8601", temperature_2m_mean: "°C", temperature_2m_max: "°C", temperature_2m_min: "°C" }, daily: { time, temperature_2m_mean: moy, temperature_2m_max: max, temperature_2m_min: min } }; };
  const LIEUX = { results: [{ name: "Lyon", admin1: "Auvergne-Rhône-Alpes", country: "France", latitude: 45.74846, longitude: 4.84671, elevation: 173, timezone: "Europe/Paris" }, { name: "Lyon", admin1: "Mississippi", country: "United States", latitude: 34.21, longitude: -90.54, elevation: 52, timezone: "America/Chicago" }] };
  let temp = sinus, appels = [], reponse = null;
  globalThis.fetch = async (url, o) => { appels.push({ url: String(url), o }); if (reponse) return reponse(url, o); return json(/geocoding/.test(url) ? LIEUX : archive(url, temp)); };
  const carte = () => trouver(itgNoeud, n => n.tagName === "SECTION" && n.classList.contains("met"))[0];
  const bouton = (re, n) => trouver(n || itgNoeud, x => x.tagName === "BUTTON" && re.test(x.textContent))[0];
  const saisir = (input, v, type) => { input.value = v; input.dispatchEvent({ type: type || "input", target: input, currentTarget: input }); };
  const champs = () => trouver(carte(), n => n.tagName === "INPUT");
  const colsMet = () => itg.table.colonnes.filter(c => c.met);
  try {
    await itgOuvrir("essai-meteo-confidentiel.csv", utf8(CSV));
    verifier(itg.table && !itg.table.bloquants.length && itg.table.pas === "week" && itg.corr.some(x => x.role === "consommation"), "fichier hebdomadaire fabriqué : lu, une consommation proposée");
    const sections = itgNoeud.children.filter(n => n.tagName === "SECTION"), iCarte = sections.indexOf(carte()), iRole = sections.findIndex(n => /3\. Rôle de chaque colonne/.test(texteDe(n)) && !n.classList.contains("met"));
    verifier(iCarte >= 0 && iRole === iCarte + 1 && /Degrés-jours \(facultatif\)/.test(texteDe(carte())), "la carte « Degrés-jours » précède « 3. Rôle de chaque colonne »");
    verifier(/Weather data by Open-Meteo\.com/.test(texteDe(carte())) && trouver(carte(), n => n.tagName === "A" && n.attrs.href === "https://open-meteo.com/").length === 1 && /CC BY 4\.0/.test(texteDe(carte())) && /non commercial/.test(texteDe(carte())), "attribution : lien vers open-meteo.com, licence CC BY 4.0, usage non commercial");
    verifier(bouton(/^Chercher le lieu$/).disabled && bouton(/^J'autorise ces envois/).disabled && /Saisissez le nom d'une ville/.test(texteDe(carte())), "champ vide : rien à autoriser, boutons désactivés avec la raison");
    saisir(champs()[0], "Lyon");
    verifier(bouton(/^Chercher le lieu$/).disabled && /Autorisez d'abord les envois/.test(texteDe(carte())), "sans accord, « Chercher le lieu » est désactivé avec la raison");
    cliquer(bouton(/^Chercher le lieu$/)); await attendre();
    verifier(appels.length === 0, "sans accord : aucun appel, même en forçant le clic");
    const avis = texteDe(trouver(carte(), n => n.classList.contains("met-avis"))[0]);
    verifier(/geocoding-api\.open-meteo\.com : le nom saisi, « Lyon »/.test(avis) && /archive-api\.open-meteo\.com/.test(avis) && /arrondies à 0,01°/.test(avis) && /du 27\/12\/2022 au \d\d\/\d\d\/2024/.test(avis) && /adresse IP/.test(avis) && /rien du fichier, ni son nom, ni ses colonnes, ni ses valeurs/.test(avis), "l'avis dit exactement ce qui part : le nom, les coordonnées arrondies, les dates, l'adresse IP ; rien du fichier");
    verifier(/Voir les adresses exactes/.test(avis) && avis.includes(metUrlGeo("Lyon", "fr")), "l'avis montre les adresses exactes");
    cliquer(bouton(/^J'autorise ces envois/));
    verifier(metAccordOk() && appels.length === 0 && !bouton(/^Chercher le lieu$/).disabled, "après « J'autorise » : accord donné, toujours aucun appel, recherche possible");
    cliquer(bouton(/^Chercher le lieu$/)); await attendre();
    verifier(appels.length === 1 && /^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search\?/.test(appels[0].url) && met.lieux.length === 2 && met.lieu === null, "un appel de géocodage ; deux homonymes, aucun choisi d'office");
    verifier(/Auvergne-Rhône-Alpes, France/.test(texteDe(carte())) && /Mississippi, United States/.test(texteDe(carte())) && bouton(/^Obtenir les degrés-jours$/).disabled && /Choisissez d'abord le lieu/.test(texteDe(carte())), "la liste montre région et pays ; « Obtenir » attend le choix du lieu");
    cliquer(bouton(/Auvergne-Rhône-Alpes/));
    verifier(!bouton(/^Obtenir les degrés-jours$/).disabled && texteDe(carte()).includes("Adresse demandée : https://archive-api.open-meteo.com/v1/archive?latitude=45.75&longitude=4.85"), "lieu choisi : l'adresse d'archive exacte s'affiche avant le clic");
    cliquer(bouton(/^Obtenir les degrés-jours$/)); await attendre();
    const ua2 = new URL(appels[1].url);
    verifier(appels.length === 2 && ua2.host === "archive-api.open-meteo.com" && ua2.searchParams.get("start_date") === "2022-12-27" && ua2.searchParams.get("end_date") === isoJour(semaines[59] + 6 * JOUR), "un appel d'archive, dates des deux conventions (début ou fin de semaine)");
    const fuite = appels.some(a => { const u = decodeURIComponent(a.url); return u.includes("essai-meteo") || u.includes("Électricité") || consos.some(c => u.includes(String(c)) || u.includes(String(c).replace(".", ","))); });
    verifier(!fuite, "aucune URL ne contient le nom du fichier, un intitulé de colonne ou une valeur de consommation");
    const ch = itg.table.colonnes.find(c => c.met === "chaud"), fr = itg.table.colonnes.find(c => c.met === "froid");
    const xc = itg.corr.find(x => x.index === itg.table.colonnes.indexOf(ch)), xf = itg.corr.find(x => x.index === itg.table.colonnes.indexOf(fr));
    verifier(ch && ch.intitule === "DJU chauffage base 18 °C (Open-Meteo)" && ch.unite === "DJU" && ch.valeurs.length === 60 && proche(ch.valeurs[0], hdd(semaines[0]), 1e-6) && proche(ch.valeurs[30], hdd(semaines[30]), 1e-6), "colonne de chauffage : intitulé, unité, valeurs = degrés-jours de chaque semaine");
    verifier(xc && xc.role === "facteur" && xc.raison === "meteo" && xc.origine === "meteo" && xf && xf.role === "ignorer" && fr.valeurs.every(v => v === 0), "chauffage proposé en facteur ; refroidissement nul partout, ignoré");
    const role = texteDe(trouver(itgNoeud, n => n.tagName === "SECTION" && /3\. Rôle de chaque colonne/.test(texteDe(n)) && !n.classList.contains("met"))[0]);
    verifier(role.includes("DJU chauffage base 18 °C (Open-Meteo)") && role.includes("degrés-jours calculés par la page à partir des températures Open-Meteo"), "tableau des rôles : la colonne et sa raison");
    verifier(/Degrés-jours ajoutés au tableau des rôles/.test(texteDe(carte())) && /Lyon, Auvergne-Rhône-Alpes, France/.test(texteDe(carte())) && /\. Cellule de grille rendue par Open-Meteo : 45,74 ; 4,86, altitude 175 m/.test(texteDe(carte())), "constat : lieu, cellule de grille, altitude");
    verifier(!JSON.stringify(itgCharge()).includes("Lyon"), "ce que l'IA recevrait (itgCharge) ne contient pas le nom de la ville");
    itgCalculer();
    const mod = itg.modeles[0], cf = mod.coefs.find(c => c.nom === "DJU chauffage base 18 °C (Open-Meteo)");
    verifier(cf && Math.abs(cf.b - 40) < 0.5 && Math.abs(mod.c - 500) < 10 && mod.r2 > 0.999, "la régression retrouve 40 kWh/DJU (" + (cf && nf(cf.b, 3)) + "), une constante proche de 500 (" + nf(mod.c, 1) + "), R² > 0,999");
    const kch = itg.table.colonnes.indexOf(ch), n0 = appels.length, inBase = champs().find(n => n.attrs.class === "met-base");
    saisir(inBase, "16", "change");
    const ch16 = itg.table.colonnes.find(c => c.met === "chaud");
    verifier(appels.length === n0 && ch16.intitule === "DJU chauffage base 16 °C (Open-Meteo)" && itg.table.colonnes.indexOf(ch16) === kch && colsMet().length === 2 && itg.modeles === null && ch16.valeurs[0] < ch.valeurs[0], "changer la base recalcule en place, sans aucun appel");
    saisir(champs().find(n => n.attrs.class === "met-base"), "18", "change");
    verifier(metAccordOk() && appels.length === n0, "changer la base ne fait pas tomber l'accord");
    saisir(champs()[0], "Lyon, France");
    verifier(!metAccordOk() && bouton(/^Chercher le lieu$/).disabled && /J'autorise ces envois/.test(texteDe(carte())), "changer la ville fait tomber l'accord : l'avis revient, le bouton est désactivé");
    saisir(champs()[0], "Lyon");
    verifier(!metAccordOk(), "revenir au même nom ne rétablit pas l'accord d'office… ");
    cliquer(bouton(/^J'autorise ces envois/));
    verifier(metAccordOk(), "… il faut le redonner");

    // rendu en anglais
    LANGUE = "en"; CACHE_TR.clear(); itgPeindre();
    let en = texteDe(carte());
    verifier(/Degree days \(optional\)/.test(en) && /Withdraw consent/.test(en) && /Degree days added to the roles table/.test(en) && /Weather data by Open-Meteo\.com/.test(en) && !/Votre fichier|Autorisez/.test(en), "carte rendue en anglais");
    met.accord = null; metRemplirZone(); en = texteDe(carte());
    verifier(/Before sending: what will leave this computer/.test(en) && /the name you typed, “Lyon”/.test(en) && /your IP address/.test(en) && /Not sent: nothing from the file/.test(en), "avis rendu en anglais");
    LANGUE = "fr"; CACHE_TR.clear(); itgPeindre(); cliquer(bouton(/^J'autorise ces envois/));

    // erreurs : aucun ajout, état propre, bouton réactivé
    const avantErr = itg.table.colonnes.length, LYON = LIEUX.results.map(x => ({ nom: x.name, admin1: x.admin1, pays: x.country, lat: x.latitude, lon: x.longitude }))[0];
    met.lieu = LYON; metRemplirZone();
    const cas = [["réseau", () => { throw new TypeError("Failed to fetch"); }, /Open-Meteo injoignable/], ["400", () => json({ error: true, reason: "Parameter 'end_date' is out of allowed range" }, 400), /a refusé la demande : « Parameter 'end_date' is out of allowed range »/],
      ["429", () => json({}, 429), /Quota d'Open-Meteo/], ["503", () => json("oups", 503), /erreur 503/], ["non JSON", () => json("<html>", 200), /Réponse inattendue/],
      ["forme", () => json({ daily: { time: ["2024-01-01", "2024-01-02", "2024-01-03"], temperature_2m_mean: [1, 2] } }), /Réponse inattendue/]];
    for (const [nom, rep, re] of cas) {
      reponse = rep; met.jours = null; met.info = null;
      cliquer(bouton(/^Obtenir les degrés-jours$/)); await attendre();
      verifier(re.test(texteDe(carte())) && met.enCours === false && !bouton(/^Obtenir les degrés-jours$/).disabled && itg.table.colonnes.length === avantErr, "erreur " + nom + " : message clair, état propre, bouton réactivé, aucune colonne ajoutée");
    }
    reponse = () => json({ results: [] });
    cliquer(bouton(/^Chercher le lieu$/)); await attendre();
    verifier(/Aucun lieu trouvé/.test(texteDe(carte())) && met.enCours === false && !bouton(/^Chercher le lieu$/).disabled && met.lieux === null, "géocodage sans résultat : « Aucun lieu trouvé », bouton réactivé");
    reponse = (url, o) => new Promise((ok, ko) => o.signal.addEventListener("abort", () => ko(new DOMException("", "AbortError"))));
    met.lieu = LYON; metRemplirZone();
    cliquer(bouton(/^Obtenir les degrés-jours$/)); await attendre();
    verifier(met.enCours && trouver(carte(), n => n.classList.contains("voyant") && n.classList.contains("actif")).length === 1 && bouton(/^Arrêter$/), "demande en cours : voyant actif et « Arrêter »");
    cliquer(bouton(/^Arrêter$/)); await attendre();
    verifier(/Recherche arrêtée/.test(texteDe(carte())) && !met.enCours && itg.table.colonnes.length === avantErr, "arrêt : « Recherche arrêtée », aucune colonne");
    reponse = null;

    // mode coordonnées et règle du refroidissement
    cliquer(bouton(/^Coordonnées$/, carte()));
    verifier(met.mode === "coord" && !metAccordOk() && champs().filter(n => n.attrs.class === "met-coord").length === 2, "mode coordonnées : deux champs, l'accord tombe");
    const [cLat, cLon] = champs().filter(n => n.attrs.class === "met-coord");
    saisir(cLat, "91"); saisir(cLon, "4,84");
    verifier(bouton(/^J'autorise ces envois/).disabled && /Coordonnées invalides/.test(texteDe(carte())), "latitude 91 : refusée, rien à autoriser");
    saisir(cLat, "45,7578");
    const avisC = texteDe(trouver(carte(), n => n.classList.contains("met-avis"))[0]);
    verifier(/les coordonnées saisies, arrondies à 0,01° \(latitude 45,76, longitude 4,84\)/.test(avisC) && !/geocoding/.test(avisC), "avis en mode coordonnées : latitude et longitude arrondies, pas de géocodage");
    cliquer(bouton(/^J'autorise ces envois/));
    temp = () => 10; cliquer(bouton(/^Obtenir les degrés-jours$/)); await attendre();
    const roleFroid = () => itg.corr.find(x => x.index === itg.table.colonnes.findIndex(c => c.met === "froid")).role;
    verifier(new URL(appels[appels.length - 1].url).searchParams.get("latitude") === "45.76" && colsMet().length === 2 && roleFroid() === "ignorer" && itg.table.colonnes.find(c => c.met === "chaud").valeurs[5] === 56, "T constante à 10 °C : 56 DJU par semaine, refroidissement nul, ignoré ; colonnes mises à jour en place");
    temp = t => 15 + ((t / JOUR) % 14); cliquer(bouton(/^Obtenir les degrés-jours$/)); await attendre();
    verifier(roleFroid() === "facteur" && colsMet().length === 2, "T de 15 à 28 °C : refroidissement proposé en facteur");
    cliquer(bouton(/^Ne pas utiliser ces degrés-jours$/));
    verifier(colsMet().every(c => itg.corr.find(x => x.index === itg.table.colonnes.indexOf(c)).role === "ignorer") && colsMet().length === 2, "« Ne pas utiliser » : rôle « ignorer », colonnes gardées (index stables)");
    // remise à zéro : autre feuille, autre fichier
    const ancienne = itg.table;
    await itgChoisirFeuille(0);
    verifier(met.table !== ancienne && met.jours === null && met.accord === null && met.ville === "" && !itg.table.colonnes.some(c => c.met), "autre feuille : l'état est remis à zéro, aucune colonne Open-Meteo ne subsiste");

    /* ---- 5. Provenance : chargement, alerte, compte rendu, copie figée ---- */
    temp = sinus;
    await itgOuvrir("essai-meteo-confidentiel.csv", utf8(CSV));
    cliquer(bouton(/^Coordonnées$/, carte()));
    { const [a, b] = champs().filter(n => n.attrs.class === "met-coord"); saisir(a, "45,75"); saisir(b, "4,85"); }
    cliquer(bouton(/^J'autorise ces envois/)); cliquer(bouton(/^Obtenir les degrés-jours$/)); await attendre();
    const NOM = "DJU chauffage base 18 °C (Open-Meteo)";
    itgCalculer(); itgCharger();
    let m = etat.modele, prov = null;
    try { prov = JSON.parse(grillesChargees.METEO[1][1]); } catch (e) { prov = null; }
    verifier(m && m.facteurs.some(f => f.nom === NOM) && prov && prov.lieu.type === "coord" && prov.lieu.lat === 45.75 && prov.bases.chauffage === 18 && /max\(0, base − T\)/.test(prov.methode) && /ERA5/.test(prov.source) && prov.colonnes.length === 1 && prov.colonnes[0].nom === NOM && prov.cellule.altitude === 175 && prov.obtenu === isoJour(Date.now()), "chargé : le facteur est dans le modèle, la grille METEO garde lieu, cellule, base, méthode, source et date d'obtention");
    verifier(m.alertes.some(a => /Facteur degrés-jours calculé par la page à partir de températures Open-Meteo/.test(a)) && itg.table && met.table === itg.table && met.jours, "alerte de provenance ajoutée ; le parcours d'intégration est gardé");
    const pages = lang => { for (const o of ONGLETS) { etat.onglet = o[0]; let err = null; try { rendre(); } catch (e) { err = e; } verifier(!err && texteDe(document.getElementById("app")).length > 300, "chargé par idee-18 (" + lang + ") : la page « " + o[0] + " » se rend" + (err ? " : " + err.message : "")); } };
    pages("fr");
    etat.onglet = "itg"; rendre(); let txt = texteDe(document.getElementById("app"));
    verifier(/Degrés-jours : calculés par la page à partir des températures journalières Open-Meteo/.test(txt) && txt.includes("45,75 ; 4,85") && /cellule de grille 45,74 ; 4,86, altitude 175 m/.test(txt) && txt.includes(NOM) && trouver(document.getElementById("app"), n => n.tagName === "A" && n.attrs.href === "https://open-meteo.com/").length >= 1, "compte rendu de la page Intégration : ligne de provenance et lien d'attribution");
    LANGUE = "en"; CACHE_TR.clear(); pages("en");
    etat.onglet = "itg"; rendre(); txt = texteDe(document.getElementById("app"));
    verifier(/Degree days: computed by the page from Open-Meteo daily temperatures/.test(txt) && /Weather data by Open-Meteo\.com, licensed under CC BY 4\.0/.test(txt), "compte rendu en anglais");
    etat.onglet = "site"; rendre(); verifier(/Degree-day variable computed by the page from Open-Meteo temperatures/.test(texteDe(document.getElementById("app"))), "l'alerte de provenance est traduite");
    LANGUE = "fr"; CACHE_TR.clear();
    const copie = JSON.parse(JSON.stringify({ fichier: etat.fichier, d1904: d1904Charge, grilles: grillesChargees }));
    const m2 = calculer(copie.grilles, copie.d1904), memes = k => JSON.stringify(m2.series.map(x => x[k])) === JSON.stringify(m.series.map(x => x[k]));
    verifier(JSON.stringify(m2.dates) === JSON.stringify(m.dates) && ["nom", "conso", "ref", "err", "r2"].every(memes) && JSON.stringify(m2.facteurs) === JSON.stringify(m.facteurs), "copie figée : mêmes grilles, même modèle après sérialisation JSON");
    charger(copie.grilles, copie.d1904, copie.fichier, "28/11/2026");
    etat.onglet = "itg"; rendre(); txt = texteDe(document.getElementById("app"));
    verifier(etat.figee === "28/11/2026" && metProv && metProv.lieu.lat === 45.75 && etat.modele.alertes.some(a => /Open-Meteo/.test(a)) && /Degrés-jours : calculés par la page/.test(txt) && met.table === null && met.jours === null, "copie figée rouverte : provenance, alerte et compte rendu retrouvés ; le parcours en mémoire est remis à zéro");
    const { grilles: gRef, d1904: dRef } = await lireClasseur(__buf); charger(gRef, dRef, __nom, null);
    verifier(metProv === null && !etat.modele.alertes.some(a => /Open-Meteo/.test(a)), "autre classeur : plus de provenance Open-Meteo");
  } finally { globalThis.fetch = vraiFetch; LANGUE = "fr"; CACHE_TR.clear(); }
  /* ---- 6. Confidentialité de l'accueil et mode d'emploi ---- */
  for (const l of ["fr", "en"]) {
    const sauve = etat.modele; etat.modele = null; LANGUE = l; CACHE_TR.clear(); rendre();
    const acc = texteDe(document.getElementById("app")); etat.modele = sauve;
    verifier(l === "fr" ? /Hors IA, et après un accord donné sur la page Intégration : la recherche de degrés-jours envoie à Open-Meteo le nom de ville ou les coordonnées que vous saisissez et les dates de début et de fin, rien du fichier\./.test(acc) && /donné dans les réglages d'IA \(un accord, fonction par fonction\)/.test(acc)
      : /Outside AI, and after consent given on the Integration page: the degree-day search sends Open-Meteo the city name or coordinates/.test(acc) && /given in the AI settings \(one consent, feature by feature\)/.test(acc) && !/n'est envoyé nulle part/.test(acc), "accueil (" + l + ") : la phrase de confidentialité cite l'exception Open-Meteo");
    etat.onglet = "guide"; rendre();
    const g = texteDe(document.getElementById("app")), nums = GUIDE.filter(s => /^\d+\. /.test(s.t[0])).map(s => parseInt(s.t[0], 10));
    verifier(GUIDE.some(s => s.id === "meteo") && (l === "fr" ? /\d+\. Degrés-jours automatiques/.test(g) && /Rien ne part avant « J'autorise ces envois à Open-Meteo »/.test(g) : /\d+\. Automatic degree days/.test(g) && /Nothing is sent before “I authorise these requests to Open-Meteo”/.test(g))
      && nums.every((n, i) => n === i + 1), "mode d'emploi (" + l + ") : section « Degrés-jours automatiques », numérotation sans trou ni doublon");
  }
  LANGUE = "fr"; CACHE_TR.clear(); etat.onglet = "site"; rendre();
  verifier(!localStorage.getItem("revue-energetique.met.ville") && !localStorage.getItem("revue-energetique.met.lieu"), "rien d'écrit dans le stockage du navigateur");

  // Coordonnées : vrai signe moins (−), comme le reste de la page, en français et en anglais.
verifier(metGeo(-90.5432, 2) === "−90,54" && metGeo(45.7493, 2) === "45,75" && metGeo(-98.2) === "−98.2" && metGeo(4.8264985) === "4.8264985",
  "coordonnées : « −90,54 » arrondi, valeur brute d'Open-Meteo « −98.2 », sans signe pour une valeur positive");
verifier(__reseau.length === 0, "aucun appel réseau");
}
