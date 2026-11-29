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

  verifier(__reseau.length === 0, "aucun appel réseau");
}
