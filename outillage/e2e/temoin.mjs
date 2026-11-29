// Le test du test : charge temoin.html, page volontairement fautive, et vérifie que le banc détecte chaque défaut planté,
// avec son compte exact, et que la requête externe a été refusée sans réponse. Usage : node outillage/e2e/temoin.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lancer } from "./cdp.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const CONTROLES = fs.readFileSync(path.join(ICI, "inspection.js"), "utf8");
let ok = 0, ko = 0;
const verifier = (cond, message, vu) => { if (cond) ok++; else { ko++; console.log("ÉCHEC : " + message + (vu !== undefined ? " (vu : " + JSON.stringify(vu) + ")" : "")); } };

const s = await lancer({ largeur: 1280, hauteur: 900, delaiGlobal: 60000 });
try {
  await s.naviguer(pathToFileURL(path.join(ICI, "temoin.html")).href);
  await s.attendre("document.readyState === 'complete'");
  // L'exception part d'un setTimeout et la requête est asynchrone : on attend qu'elles soient arrivées (ou 5 s au plus).
  for (let k = 0; k < 50 && !(s.ev.exceptions.length && s.ev.bloquees.length); k++) await s.pause(100);
  await s.pause(300);
  const r = await s.evaluer(CONTROLES);
  verifier(r.boutonsSansNom.length === 1, "1 bouton sans nom", r.boutonsSansNom);
  verifier(r.champsSansNom.length === 1, "1 champ sans nom (le placeholder seul ne nomme pas)", r.champsSansNom);
  verifier(r.imagesSansTexte.length === 2, "2 images sans texte (img + svg)", r.imagesSansTexte);
  verifier(r.imagesSansTexte.some(x => x.startsWith("<img")) && r.imagesSansTexte.some(x => x.startsWith("<svg")), "l'img et le svg sont tous deux signalés", r.imagesSansTexte);
  verifier(r.h1 === 2, "2 h1", r.h1);
  verifier(r.largeur.debordement === true && r.largeur.scrollWidth >= 2000, "débordement horizontal (scrollWidth ≥ 2000)", r.largeur);
  verifier(r.largeur.fautifs.length >= 1 && r.largeur.fautifs[0].element.includes("large"), "l'élément qui déborde est désigné", r.largeur.fautifs);
  verifier(r.idsEnDouble.length === 1 && r.idsEnDouble[0] === "double", "1 id en double", r.idsEnDouble);
  verifier(r.lang === "", "lang absent signalé comme vide", r.lang);
  verifier(r.luminance > 0.7, "fond blanc par défaut : luminance > 0,7", r.luminance);
  verifier(s.ev.consoleErreurs.length === 1, "1 console.error", s.ev.consoleErreurs);
  verifier(s.ev.exceptions.length === 1, "1 exception non rattrapée", s.ev.exceptions);
  verifier(s.ev.bloquees.length === 1 && s.ev.bloquees[0] === "https://exemple.invalid/", "1 requête externe interceptée par Fetch", s.ev.bloquees);
  verifier(s.ev.requetesExternes.length === 1, "la requête externe est aussi vue par le domaine Network", s.ev.requetesExternes);
  verifier(s.ev.reponsesExternes.length === 0, "aucune réponse externe reçue", s.ev.reponsesExternes);
  verifier(s.ev.dialogues.length === 0 && s.ev.websockets.length === 0, "aucun dialogue ni WebSocket", [s.ev.dialogues, s.ev.websockets]);
} catch (e) {
  ko++; console.log("ÉCHEC : " + e.message);
} finally {
  await s.fermer();
}
console.log(ok + " vérification(s) réussie(s), " + ko + " échec(s)");
process.exit(ko ? 1 : 0);
