/* ============================================================================
   Relais Gemini du site de démonstration (fonction Vercel, Node.js).
   La page publique ne contient aucune clé : en mode « Gemini hébergé », elle envoie sa demande ici.
   Le relais ajoute la clé du site (variable d'environnement GEMINI_API_KEY, jamais dans le dépôt),
   transmet à l'API Gemini de Google et renvoie la réponse telle quelle, en continu.
   Il ne garde rien : ni le contenu des demandes, ni les réponses, ni les adresses des visiteurs.
   Réglages (variables d'environnement, toutes facultatives sauf la clé) :
     GEMINI_API_KEY        clé Google AI Studio du site
     GEMINI_MODELES        modèles permis, séparés par des virgules
     RELAIS_PAR_VISITEUR   demandes permises par visiteur et par fenêtre de 10 minutes (40)
     RELAIS_TOTAL          demandes permises au total par fenêtre de 10 minutes (400)
     GEMINI_URL            adresse de l'API, pour les essais locaux contre un faux serveur
   ============================================================================ */

export const maxDuration = 300;                                           // un tour de modèle lent a pris jusqu'à 94 s lors d'essais réels

const MODELES_DEFAUT = "gemini-3.5-flash-lite,gemini-3.6-flash,gemini-3.8-flash,gemini-4-hydrogen";
const FENETRE = 10 * 60 * 1000, TAILLE_MAX = 800 * 1024, JETONS_MAX = 16000;
const compteurs = { debut: 0, total: 0, visiteurs: new Map() };            // par instance de fonction : un frein, pas une garantie (voir README)

const reglages = () => ({
  cle: (process.env.GEMINI_API_KEY || "").trim(),
  amont: process.env.GEMINI_URL || "https://generativelanguage.googleapis.com/v1beta/models/",
  modeles: (process.env.GEMINI_MODELES || MODELES_DEFAUT).split(",").map(s => s.trim()).filter(Boolean),
  parVisiteur: Number(process.env.RELAIS_PAR_VISITEUR) || 40,
  total: Number(process.env.RELAIS_TOTAL) || 400
});

const refus = (statut, code, message, entetes) => new Response(JSON.stringify({ error: { code: statut, status: code, message } }), {
  status: statut, headers: Object.assign({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }, entetes || {}) });

/* Frein : au plus `parVisiteur` demandes par adresse et `total` demandes en tout, par fenêtre de 10 minutes. Rend le nombre de secondes à attendre, ou 0. */
function freiner(adresse, r, maintenant) {
  if (maintenant - compteurs.debut >= FENETRE) { compteurs.debut = maintenant; compteurs.total = 0; compteurs.visiteurs.clear(); }
  const reste = Math.max(1, Math.ceil((compteurs.debut + FENETRE - maintenant) / 1000)), n = compteurs.visiteurs.get(adresse) || 0;
  if (compteurs.total >= r.total || n >= r.parVisiteur) return reste;
  compteurs.total++; compteurs.visiteurs.set(adresse, n + 1);
  return 0;
}

/* Ne passe que ce que la page envoie : consigne, messages, outils, et trois réglages de génération. La longueur de réponse est plafonnée. */
function nettoyer(corps) {
  if (!corps || typeof corps !== "object" || Array.isArray(corps) || !Array.isArray(corps.contents) || !corps.contents.length) return null;
  const propre = { contents: corps.contents };
  if (corps.systemInstruction && typeof corps.systemInstruction === "object") propre.systemInstruction = corps.systemInstruction;
  if (Array.isArray(corps.tools)) propre.tools = corps.tools;
  const g = corps.generationConfig && typeof corps.generationConfig === "object" ? corps.generationConfig : {}, gen = {};
  const demande = Number(g.maxOutputTokens);
  gen.maxOutputTokens = Number.isFinite(demande) && demande > 0 ? Math.min(Math.floor(demande), JETONS_MAX) : JETONS_MAX;
  if (typeof g.temperature === "number") gen.temperature = g.temperature;
  if (g.thinkingConfig && typeof g.thinkingConfig === "object") gen.thinkingConfig = g.thinkingConfig;
  propre.generationConfig = gen;
  return propre;
}

export async function POST(request) {
  const r = reglages(), url = new URL(request.url);
  // Seule la page du même site peut appeler le relais depuis un navigateur : un autre site ne peut pas se servir de la clé à travers ses visiteurs.
  if (request.headers.get("sec-fetch-site") !== "same-origin") return refus(403, "RELAIS_ORIGINE", "Ce relais ne répond qu'à la page du site.");
  if (!r.cle) return refus(401, "RELAIS_NON_CONFIGURE", "L'IA hébergée n'est pas configurée sur ce site.");   // 401 et non 503 : la page réessaie les 5xx, ce qui ferait attendre pour rien
  const modele = url.searchParams.get("modele") || "", flux = url.searchParams.get("flux") === "1";
  if (!r.modeles.includes(modele)) return refus(400, "RELAIS_MODELE", "Modèle non proposé par ce relais.");
  if (!/^application\/json\b/i.test(request.headers.get("content-type") || "")) return refus(415, "RELAIS_FORMAT", "Le relais attend du JSON.");
  if (Number(request.headers.get("content-length")) > TAILLE_MAX) return refus(413, "RELAIS_TAILLE", "Demande trop volumineuse pour la démonstration hébergée.");
  let texte;
  try { texte = await request.text(); } catch (e) { return refus(400, "RELAIS_LECTURE", "Demande illisible."); }
  if (texte.length > TAILLE_MAX) return refus(413, "RELAIS_TAILLE", "Demande trop volumineuse pour la démonstration hébergée.");
  let corps;
  try { corps = nettoyer(JSON.parse(texte)); } catch (e) { corps = null; }
  if (!corps) return refus(400, "RELAIS_REQUETE", "Demande mal formée.");
  const adresse = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "inconnue";
  const attente = freiner(adresse, r, Date.now());
  if (attente) return refus(429, "RELAIS_LIMITE", "La démonstration hébergée a atteint sa limite de demandes. Réessayez dans quelques minutes.", { "retry-after": String(attente) });

  let rep;
  try {
    rep = await fetch(r.amont + encodeURIComponent(modele) + (flux ? ":streamGenerateContent?alt=sse" : ":generateContent"), {
      method: "POST", signal: request.signal, body: JSON.stringify(corps), headers: { "content-type": "application/json", "x-goog-api-key": r.cle } });   // la clé voyage en en-tête, jamais dans l'adresse
  } catch (e) {
    if (e && e.name === "AbortError") return refus(499, "RELAIS_ARRET", "Demande arrêtée par le visiteur.");
    return refus(502, "RELAIS_AMONT", "L'API Gemini est injoignable depuis le relais.");
  }
  const entetes = { "content-type": rep.headers.get("content-type") || "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" };
  const apres = rep.headers.get("retry-after");
  if (apres) entetes["retry-after"] = apres;
  if (!rep.ok) {                                                           // message d'erreur de Google rendu tel quel, sans jamais laisser passer la clé
    let detail = "";
    try { detail = await rep.text(); } catch (e) {}
    return new Response(detail.split(r.cle).join("[clé]"), { status: rep.status, headers: entetes });
  }
  return new Response(rep.body, { status: rep.status, headers: entetes });  // réponse rendue au fil de l'eau
}

const interdit = () => refus(405, "RELAIS_METHODE", "Le relais n'accepte que POST.", { allow: "POST" });
export { interdit as GET, interdit as PUT, interdit as DELETE, interdit as PATCH };
export const _essais = { compteurs, nettoyer, freiner, FENETRE, TAILLE_MAX, JETONS_MAX };   // pour relais/test.mjs
