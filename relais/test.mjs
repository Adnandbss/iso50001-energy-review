/* Essais du relais, sans réseau : `node relais/test.mjs`. Le faux `fetch` joue l'API Gemini. */
import { POST, GET, _essais } from "./api/gemini.js";

const CLE = "cle-de-test-0123456789";
let passes = 0, echecs = 0;
const verifier = (c, m) => { if (c) passes++; else { echecs++; console.log("ÉCHEC : " + m); } };
const vus = [];                                                            // tout ce que le relais a renvoyé, pour chercher la clé à la fin
let appels = [], amont = () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = async (url, options) => { appels.push({ url: String(url), options }); return amont(url, options); };

function remettre(env) {
  for (const k of ["GEMINI_API_KEY", "GEMINI_MODELES", "RELAIS_PAR_VISITEUR", "RELAIS_TOTAL", "GEMINI_URL"]) delete process.env[k];
  Object.assign(process.env, { GEMINI_API_KEY: CLE }, env || {});
  if (env && env.GEMINI_API_KEY === null) delete process.env.GEMINI_API_KEY;
  _essais.compteurs.debut = 0; _essais.compteurs.total = 0; _essais.compteurs.visiteurs.clear(); appels = [];
}
const CORPS = { systemInstruction: { parts: [{ text: "consigne" }] }, contents: [{ role: "user", parts: [{ text: "bonjour" }] }], tools: [{ functionDeclarations: [] }], generationConfig: { maxOutputTokens: 16000 } };
async function demander({ modele = "gemini-3.5-flash-lite", flux = false, corps = CORPS, entetes = {}, ip = "203.0.113.7", brut } = {}) {
  const h = Object.assign({ "content-type": "application/json", "sec-fetch-site": "same-origin", "x-forwarded-for": ip + ", 10.0.0.1" }, entetes);
  for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
  const rep = await POST(new Request("https://site.example/api/gemini?modele=" + encodeURIComponent(modele) + (flux ? "&flux=1" : ""), { method: "POST", headers: h, body: brut !== undefined ? brut : JSON.stringify(corps) }));
  const texte = await rep.text();
  vus.push(texte + JSON.stringify([...rep.headers]));
  let json = null; try { json = JSON.parse(texte); } catch (e) {}
  return { statut: rep.status, texte, json, entetes: rep.headers };
}

// 1. Qui peut appeler
remettre();
let r = await demander({ entetes: { "sec-fetch-site": null } });
verifier(r.statut === 403 && r.json.error.status === "RELAIS_ORIGINE" && !appels.length, "sans en-tête sec-fetch-site : refus 403, rien n'est transmis");
r = await demander({ entetes: { "sec-fetch-site": "cross-site" } });
verifier(r.statut === 403 && !appels.length, "depuis un autre site : refus 403");
r = await demander({ entetes: { "sec-fetch-site": "same-site" } });
verifier(r.statut === 403 && !appels.length, "depuis un sous-domaine voisin : refus 403");
const g = await GET(new Request("https://site.example/api/gemini"));
verifier(g.status === 405 && g.headers.get("allow") === "POST", "GET : 405");

// 2. Relais non configuré
remettre({ GEMINI_API_KEY: null });
r = await demander();
verifier(r.statut === 401 && r.json.error.status === "RELAIS_NON_CONFIGURE" && !appels.length, "sans clé côté serveur : 401, rien n'est transmis");

// 3. Demandes refusées avant tout envoi
remettre();
r = await demander({ modele: "gemini-inconnu" });
verifier(r.statut === 400 && r.json.error.status === "RELAIS_MODELE" && !appels.length, "modèle hors liste : 400");
r = await demander({ modele: "../../v1/secrets" });
verifier(r.statut === 400 && !appels.length, "modèle qui tente de sortir du chemin : 400");
r = await demander({ entetes: { "content-type": "text/plain" } });
verifier(r.statut === 415 && !appels.length, "pas du JSON : 415");
r = await demander({ brut: "{pas du json" });
verifier(r.statut === 400 && r.json.error.status === "RELAIS_REQUETE" && !appels.length, "JSON illisible : 400");
r = await demander({ corps: { contents: [] } });
verifier(r.statut === 400 && !appels.length, "sans message : 400");
r = await demander({ corps: [1, 2] });
verifier(r.statut === 400 && !appels.length, "un tableau au lieu d'un objet : 400");
r = await demander({ brut: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "x".repeat(_essais.TAILLE_MAX) }] }] }) });
verifier(r.statut === 413 && !appels.length, "demande trop volumineuse : 413");

// 4. Demande ordinaire : adresse, clé en en-tête, corps nettoyé, réponse rendue telle quelle
remettre();
amont = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "réponse" }] }, finishReason: "STOP" }] }), { status: 200, headers: { "content-type": "application/json; charset=UTF-8" } });
r = await demander({ corps: Object.assign({}, CORPS, { generationConfig: { maxOutputTokens: 999999, temperature: 0.2, thinkingConfig: { thinkingLevel: "low" }, responseMimeType: "text/x" }, safetySettings: [], cachedContent: "x", model: "autre" }) });
const a = appels[0], envoye = JSON.parse(a.options.body);
verifier(r.statut === 200 && r.json.candidates[0].content.parts[0].text === "réponse", "réponse de l'API rendue telle quelle");
verifier(a.url === "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", "adresse de l'API sans flux : " + a.url);
verifier(a.options.headers["x-goog-api-key"] === CLE && !a.url.includes(CLE), "clé en en-tête, jamais dans l'adresse");
verifier(a.options.method === "POST" && a.options.signal instanceof AbortSignal, "POST, avec le signal d'arrêt du visiteur");
verifier(Object.keys(envoye).sort().join() === "contents,generationConfig,systemInstruction,tools", "seuls les quatre champs de la page sont transmis : " + Object.keys(envoye));
verifier(envoye.generationConfig.maxOutputTokens === _essais.JETONS_MAX && envoye.generationConfig.temperature === 0.2 && envoye.generationConfig.thinkingConfig.thinkingLevel === "low" && !("responseMimeType" in envoye.generationConfig), "longueur plafonnée, réglages connus gardés, les autres retirés");
verifier(r.entetes.get("cache-control") === "no-store" && /application\/json/.test(r.entetes.get("content-type")), "réponse non mise en cache, type gardé");
remettre();
await demander({ corps: { contents: CORPS.contents } });
verifier(JSON.parse(appels[0].options.body).generationConfig.maxOutputTokens === _essais.JETONS_MAX, "sans réglage : longueur plafonnée par défaut");

// 5. Réponse en continu
remettre();
const enc = new TextEncoder(), morceaux = ['data: {"candidates":[{"content":{"parts":[{"text":"Bon"}]}}]}\n\n', 'data: {"candidates":[{"content":{"parts":[{"text":"jour"}]},"finishReason":"STOP"}]}\n\n'];
amont = () => new Response(new ReadableStream({ start(c) { for (const m of morceaux) c.enqueue(enc.encode(m)); c.close(); } }), { status: 200, headers: { "content-type": "text/event-stream" } });
r = await demander({ flux: true, modele: "gemini-4-hydrogen" });
verifier(appels[0].url.endsWith("/gemini-4-hydrogen:streamGenerateContent?alt=sse"), "adresse du flux : " + appels[0].url);
verifier(r.statut === 200 && r.texte === morceaux.join("") && r.entetes.get("content-type") === "text/event-stream", "flux rendu à l'identique, type text/event-stream");

// 6. Erreurs de l'API : statut gardé, clé jamais rendue
remettre();
amont = () => new Response(JSON.stringify({ error: { code: 400, message: "API key not valid: " + CLE, status: "INVALID_ARGUMENT" } }), { status: 400, headers: { "content-type": "application/json" } });
r = await demander();
verifier(r.statut === 400 && r.json.error.message === "API key not valid: [clé]", "erreur 400 de l'API rendue, clé masquée : " + r.texte);
amont = () => new Response(JSON.stringify({ error: { code: 429, message: "quota", status: "RESOURCE_EXHAUSTED" } }), { status: 429, headers: { "content-type": "application/json", "retry-after": "17" } });
r = await demander();
verifier(r.statut === 429 && r.entetes.get("retry-after") === "17" && r.json.error.status === "RESOURCE_EXHAUSTED", "quota de l'API : 429 et délai transmis");
amont = () => { throw new TypeError("fetch failed"); };
r = await demander();
verifier(r.statut === 502 && r.json.error.status === "RELAIS_AMONT", "API injoignable : 502");
amont = () => { throw new DOMException("arrêt", "AbortError"); };
r = await demander();
verifier(r.statut === 499 && r.json.error.status === "RELAIS_ARRET", "arrêt du visiteur : 499");

// 7. Frein
remettre({ RELAIS_PAR_VISITEUR: "3", RELAIS_TOTAL: "5" });
amont = () => new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
const maintenant = Date.now();
for (let i = 0; i < 3; i++) r = await demander({ ip: "198.51.100.1" });
verifier(r.statut === 200 && appels.length === 3, "trois demandes du même visiteur passent");
r = await demander({ ip: "198.51.100.1" });
verifier(r.statut === 429 && r.json.error.status === "RELAIS_LIMITE" && Number(r.entetes.get("retry-after")) > 0 && appels.length === 3, "la quatrième est freinée (429, délai annoncé), rien n'est transmis");
r = await demander({ ip: "198.51.100.2" });
verifier(r.statut === 200, "un autre visiteur passe encore");
r = await demander({ ip: "198.51.100.3" });
r = await demander({ ip: "198.51.100.4" });
verifier(r.statut === 429 && appels.length === 5, "au-delà du total, tout le monde est freiné");
r = await demander({ modele: "gemini-inconnu", ip: "198.51.100.9" });
verifier(r.statut === 400, "une demande refusée pour une autre raison n'est pas comptée comme un envoi");
_essais.compteurs.debut = maintenant - _essais.FENETRE - 1;
r = await demander({ ip: "198.51.100.1" });
verifier(r.statut === 200, "après dix minutes, le compteur repart");
_essais.compteurs.debut = 0;
verifier(_essais.freiner("a", { total: 1, parVisiteur: 1 }, 0 + _essais.FENETRE * 5) === 0 && _essais.freiner("a", { total: 9, parVisiteur: 1 }, _essais.FENETRE * 5 + 1000) === 599, "délai annoncé : le reste de la fenêtre");

// 8. Liste de modèles réglable, adresse d'essai
remettre({ GEMINI_MODELES: " gemini-3.5-flash-lite , modele-maison ", GEMINI_URL: "http://127.0.0.1:9/v1beta/models/" });
r = await demander({ modele: "modele-maison" });
verifier(r.statut === 200 && appels[0].url === "http://127.0.0.1:9/v1beta/models/modele-maison:generateContent", "liste de modèles et adresse réglables");
r = await demander({ modele: "gemini-4-hydrogen" });
verifier(r.statut === 400, "un modèle retiré de la liste est refusé");

// 9. La clé n'apparaît dans aucune réponse du relais
verifier(vus.length > 25 && !vus.some(x => x.includes(CLE)), "la clé n'apparaît dans aucune réponse ni aucun en-tête (" + vus.length + " réponses)");

console.log(passes + " vérifications réussies, " + echecs + " échec(s)");
process.exit(echecs ? 1 : 0);
