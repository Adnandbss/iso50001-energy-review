/* Essai local de bout en bout, sans Vercel ni vraie clé : `node relais/essai-local.mjs`, puis ouvrir http://localhost:4310/
   - port 4310 : la page publiée (docs/) et le relais, comme sur le site ;
   - port 4311 : un faux Gemini, qui répond en continu, en trois morceaux.
   Dans la console de la page, pour faire apparaître le mode hébergé hors du site de démonstration :
     iaRelais.disponible = true; iaChange();
   http://localhost:4310/__vu montre ce que le faux Gemini a reçu (jamais la clé elle-même). */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const CLE = "cle-locale-d-essai", SITE = 4310, AMONT = 4311;
process.env.GEMINI_API_KEY = CLE;
process.env.GEMINI_URL = "http://127.0.0.1:" + AMONT + "/v1beta/models/";
const { POST } = await import("./api/gemini.js");
const docs = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs"), vus = [];
const TYPES = { ".html": "text/html; charset=utf-8", ".png": "image/png", ".js": "text/javascript", ".css": "text/css" };
const lire = req => new Promise(ok => { const m = []; req.on("data", c => m.push(c)); req.on("end", () => ok(Buffer.concat(m))); });

http.createServer(async (req, res) => {                                    // faux Gemini
  const corps = JSON.parse((await lire(req)).toString() || "{}");
  vus.push({ chemin: req.url, cle_du_relais_recue: req.headers["x-goog-api-key"] === CLE, champs: Object.keys(corps), messages: (corps.contents || []).length, outils: ((corps.tools || [])[0] || {}).functionDeclarations ? corps.tools[0].functionDeclarations.length : 0 });
  const morceaux = ["Réponse de test du faux Gemini, ", "envoyée en trois morceaux ", "par le relais du site."];
  if (!/streamGenerateContent/.test(req.url)) { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: morceaux.join("") }] }, finishReason: "STOP" }] })); return; }
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (let i = 0; i < morceaux.length; i++) {
    await new Promise(r => setTimeout(r, 400));
    res.write("data: " + JSON.stringify({ responseId: "essai", modelVersion: "faux", candidates: [Object.assign({ content: { role: "model", parts: [{ text: morceaux[i] }] } }, i === 2 ? { finishReason: "STOP" } : {})], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 * (i + 1), totalTokenCount: 10 + 5 * (i + 1) } }) + "\n\n");
  }
  res.end();
}).listen(AMONT, "127.0.0.1");

http.createServer(async (req, res) => {                                    // le site : page et relais
  const url = new URL(req.url, "http://localhost:" + SITE);
  if (url.pathname === "/__vu") { res.writeHead(200, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(vus, null, 1)); return; }
  if (url.pathname === "/api/gemini") {
    if (req.method !== "POST") { res.writeHead(405); res.end(); return; }
    const arret = new AbortController(); res.on("close", () => arret.abort());
    const rep = await POST(new Request(url, { method: "POST", headers: req.headers, body: await lire(req), signal: arret.signal }));
    res.writeHead(rep.status, Object.fromEntries(rep.headers));
    if (rep.body) for await (const m of rep.body) res.write(m);
    res.end(); return;
  }
  const f = path.join(docs, path.normalize(decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname)));
  if (!f.startsWith(docs)) { res.writeHead(403); res.end(); return; }
  try { const d = await readFile(f); res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" }); res.end(d); }
  catch (e) { res.writeHead(404); res.end("introuvable"); }
}).listen(SITE, "127.0.0.1", () => console.log("Site d'essai : http://localhost:" + SITE + "/  ·  faux Gemini sur le port " + AMONT));
