// Parcours de bout en bout dans Chrome sans fenêtre : accueil, visite guidée, site fictif, puis chaque page du menu,
// en clair et en sombre, à 1280 et 375 px ; puis le classeur d'exemple ouvert par l'input fichier, à 1280 px en clair.
// Usage : node outillage/e2e/parcours.mjs [page.html] [--captures] [--sans-classeur]
// Dernière ligne au format du banc ; sortie 0 seulement sans échec ni appel réseau.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lancer } from "./cdp.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const INSPECTION = fs.readFileSync(path.join(ICI, "inspection.js"), "utf8");
const SORTIES = path.join(ICI, "sorties");
const args = process.argv.slice(2);
const toutCapturer = args.includes("--captures");
const page = path.resolve(args.find(a => !a.startsWith("--")) || "assemble.html");
if (!fs.existsSync(page)) { console.error("e2e : page introuvable : " + page + " (assemblez-la d'abord : bash outillage/e2e/lancer.sh .)"); process.exit(2); }
const URL_PAGE = pathToFileURL(page).href;
// Classeur d'exemple du dépôt (suivi par git) : parcouru en plus du site fictif, sauf avec --sans-classeur.
const CLASSEUR = args.includes("--sans-classeur") ? null : path.resolve(ICI, "../../donnees/SER PBI générique - valeurs figées.xlsm".normalize("NFC"));
if (CLASSEUR && !fs.existsSync(CLASSEUR)) { console.error("e2e : classeur d'exemple introuvable : " + CLASSEUR + " (ou lancez avec --sans-classeur)"); process.exit(2); }
const COMBINAISONS = [[1280, "clair"], [1280, "sombre"], [375, "clair"], [375, "sombre"]];
const HAUTEUR = 900, MIN_ENTREES = 13;
const CLE = "revue-energetique.";

for (const f of fs.existsSync(SORTIES) ? fs.readdirSync(SORTIES) : []) if (f.endsWith(".png")) fs.rmSync(path.join(SORTIES, f));   // captures d'un parcours précédent

let ok = 0, ko = 0;
const lignes = [];
const echec = message => { ko++; console.log("ÉCHEC : " + message); };
const verifier = (cond, message) => { if (cond) ok++; else echec(message); return cond; };
const slug = t => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const ENTREES = `[...document.querySelectorAll("nav.menu button.entree")]`;
const BOUTON_FICTIF = `[...document.querySelectorAll("button")].find(b => /site fictif/i.test(b.textContent))`;
const BULLE_VISIBLE = `(() => { const b = document.querySelector(".acc-bulle[role=dialog]"); return !!b && b.getClientRects().length > 0; })()`;

const s = await lancer({ largeur: 1280, hauteur: HAUTEUR });
const compte = () => ({ exceptions: s.ev.exceptions.length, consoleErreurs: s.ev.consoleErreurs.length, journal: s.ev.journal.length, dialogues: s.ev.dialogues.length, requetesExternes: s.ev.requetesExternes.length, bloquees: s.ev.bloquees.length, websockets: s.ev.websockets.length });
const nouveaux = avant => { const apres = compte(); return Object.keys(apres).filter(k => apres[k] > avant[k]).map(k => k + " : " + s.ev[k].slice(avant[k]).join(" | ").slice(0, 300)); };

// Contrôles d'un écran : inspection dans la page, événements apparus depuis « avant », capture en cas d'échec.
async function controler(ecran, largeur, theme, avant) {
  await s.evaluer("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))");
  await s.pause(300);
  const r = await s.evaluer(INSPECTION);
  const nom = ecran + " " + largeur + " px " + theme + " : ";
  const koAvant = ko;
  verifier(r.h1 === 1, nom + "un seul h1 visible (vu " + r.h1 + ")");
  verifier(!r.largeur.debordement, nom + "débordement horizontal (scrollWidth " + r.largeur.scrollWidth + " > " + r.largeur.clientWidth + ") " + JSON.stringify(r.largeur.fautifs));
  verifier(!r.boutonsSansNom.length, nom + r.boutonsSansNom.length + " bouton(s) sans nom " + JSON.stringify(r.boutonsSansNom));
  verifier(!r.champsSansNom.length, nom + r.champsSansNom.length + " champ sans nom " + JSON.stringify(r.champsSansNom));
  verifier(!r.imagesSansTexte.length, nom + r.imagesSansTexte.length + " image(s) sans texte " + JSON.stringify(r.imagesSansTexte));
  verifier(!r.idsEnDouble.length, nom + "id en double " + JSON.stringify(r.idsEnDouble));
  verifier(r.lang === "fr", nom + "lang = « " + r.lang + " » au lieu de « fr »");
  verifier(theme === "clair" ? r.luminance > 0.7 : r.luminance < 0.15, nom + "fond " + r.fond + " (luminance " + r.luminance + ") inattendu en thème " + theme);
  const ev = nouveaux(avant);
  verifier(!ev.length, nom + "événements : " + ev.join(" ; "));
  const bon = ko === koAvant;
  if (!bon || toutCapturer) await s.capture(path.join(SORTIES, slug(ecran) + "-" + largeur + "-" + theme + ".png"));
  lignes.push([ecran, largeur, theme, r.h1, r.largeur.scrollWidth, r.boutonsSansNom.length + "/" + r.champsSansNom.length + "/" + r.imagesSansTexte.length, r.fond, bon ? "ok" : "ÉCHEC"]);
  return bon;
}

// Chaque entrée du menu : vrai clic, attente du rendu, contrôles ; une erreur (délai, élément recouvert) est un échec de l'écran, pas du parcours.
async function parcourirMenu(noms, largeur, theme, etiquette) {
  for (let i = 0; i < noms.length; i++) {
    const avant = compte(), ecran = etiquette + noms[i];
    try {
      await s.cliquer(`${ENTREES}[${i}]`);
      await s.attendre(`(() => { const b = ${ENTREES}[${i}], m = document.querySelector("main.feuille"); return !!b && b.getAttribute("aria-current") === "page" && !!m && m.textContent.length > 200; })()`, 15000);
      await controler(ecran, largeur, theme, avant);
    } catch (e) {
      echec(ecran + " " + largeur + " px " + theme + " : " + e.message);
      try { await s.capture(path.join(SORTIES, slug(ecran) + "-" + largeur + "-" + theme + ".png")); } catch (e2) {}
      lignes.push([ecran, largeur, theme, "-", "-", "-", "-", "ÉCHEC"]);
    }
  }
}

const debut = Date.now();
let entreesVues = [];
try {
  for (const [ci, [largeur, theme]] of COMBINAISONS.entries()) {
    const premier = ci === 0;
    await s.taille(largeur, HAUTEUR);
    await s.cmd("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme === "sombre" ? "dark" : "light" }] });
    // Page neuve : stockage vidé, langue française forcée (Chrome sans fenêtre affiche sinon la page en anglais).
    await s.naviguer(URL_PAGE);
    await s.evaluer(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem("${CLE}langue", "fr");` + (premier ? "" : ` localStorage.setItem("${CLE}acc.visite", "1");`) + " 1");
    await s.recharger();
    let avant = compte();
    await s.attendre(`!!(${BOUTON_FICTIF})`);
    await controler("Accueil", largeur, theme, avant);

    avant = compte();
    await s.cliquer(BOUTON_FICTIF);
    if (premier) {
      // Premier chargement du site fictif dans ce navigateur : la visite guidée se propose d'elle-même, Échap la ferme.
      let bulle = false;
      try { bulle = await s.attendre(BULLE_VISIBLE, 15000); } catch (e) {}
      verifier(bulle, "visite guidée : la bulle apparaît au premier chargement du site fictif");
      await s.touche("Escape", "Escape", 27);
      let partie = false;
      try { partie = await s.attendre(`!${BULLE_VISIBLE}`, 5000); } catch (e) {}
      verifier(partie, "visite guidée : la bulle disparaît après Échap");
    }
    const n = await s.attendre(`${ENTREES}.length >= ${MIN_ENTREES} && ${ENTREES}.length`, 20000).catch(() => 0);
    const noms = n ? await s.evaluer(`${ENTREES}.map(b => b.textContent.replace(/\\s+/g, " ").trim())`) : [];
    verifier(noms.length >= MIN_ENTREES, largeur + " px " + theme + " : au moins " + MIN_ENTREES + " entrées de menu (vu " + noms.length + ")");
    if (!premier) verifier(!(await s.evaluer(BULLE_VISIBLE)), largeur + " px " + theme + " : pas de visite guidée une fois la clé de visite posée");
    if (premier) entreesVues = noms;
    else verifier(JSON.stringify(noms) === JSON.stringify(entreesVues), largeur + " px " + theme + " : mêmes entrées de menu qu'à 1280 px clair");

    await parcourirMenu(noms, largeur, theme, "");
  }

  // Le vrai classeur d'exemple, ouvert par l'input fichier de l'accueil (1280 px clair seulement).
  if (CLASSEUR) {
    await s.taille(1280, HAUTEUR);
    await s.cmd("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    await s.naviguer(URL_PAGE);
    await s.evaluer(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem("${CLE}langue", "fr"); localStorage.setItem("${CLE}acc.visite", "1"); 1`);
    await s.recharger();
    await s.attendre(`!!(${BOUTON_FICTIF})`);
    const avant = compte();
    // Le champ du classeur est la constante globale « selecteur » du prototype : un input caché jamais inséré dans le document, que querySelector ne trouve donc pas.
    const champ = await s.cmd("Runtime.evaluate", { expression: `(typeof selecteur !== "undefined" && selecteur) || document.querySelector('input[type=file][accept=".xlsx,.xlsm"]') || null` });
    if (!champ.result || !champ.result.objectId) throw new Error("input fichier du classeur introuvable sur l'accueil");
    await s.cmd("DOM.enable");
    await s.cmd("DOM.setFileInputFiles", { files: [CLASSEUR], objectId: champ.result.objectId });
    const n = await s.attendre(`typeof etat !== "undefined" && !!etat.modele && ${ENTREES}.length >= ${MIN_ENTREES} && ${ENTREES}.length`, 30000).catch(() => 0);
    const noms = n ? await s.evaluer(`${ENTREES}.map(b => b.textContent.replace(/\\s+/g, " ").trim())`) : [];
    const fichier = await s.evaluer(`typeof etat !== "undefined" ? String(etat.fichier || "") : ""`);
    verifier(noms.length >= MIN_ENTREES && fichier === path.basename(CLASSEUR), "classeur réel : chargé par l'input fichier (« " + fichier + " »), " + noms.length + " entrées de menu");
    verifier(!nouveaux(avant).length, "classeur réel : chargement sans erreur ni requête (" + nouveaux(avant).join(" ; ") + ")");
    await parcourirMenu(noms, 1280, "clair", "Classeur · ");
  }
  // Bilan de toute la session.
  verifier(!s.ev.exceptions.length, "exceptions : " + s.ev.exceptions.join(" | "));
  verifier(!s.ev.consoleErreurs.length, "console.error : " + s.ev.consoleErreurs.join(" | "));
  verifier(!s.ev.journal.length, "journal d'erreurs du navigateur : " + s.ev.journal.join(" | "));
  verifier(!s.ev.dialogues.length, "dialogues ouverts : " + s.ev.dialogues.join(" | "));
  verifier(!s.ev.requetesExternes.length && !s.ev.bloquees.length && !s.ev.websockets.length, "requêtes externes : " + [...s.ev.requetesExternes, ...s.ev.bloquees, ...s.ev.websockets].join(" | "));
} catch (e) {
  echec("parcours interrompu : " + e.message);
  try { await s.capture(path.join(SORTIES, "interruption.png")); } catch (e2) {}
} finally {
  await s.fermer();
}

// Tableau récapitulatif.
const entetes = ["écran", "largeur", "thème", "h1", "scrollWidth", "sans nom b/c/i", "fond", "résultat"];
const larg = entetes.map((e, j) => Math.max(e.length, ...lignes.map(l => String(l[j]).length)));
const ligne = l => l.map((c, j) => String(c).padEnd(larg[j])).join("  ");
console.log("\n" + ligne(entetes) + "\n" + larg.map(w => "-".repeat(w)).join("  ") + "\n" + lignes.map(ligne).join("\n"));
if (s.ev.consoleAvertissements.length) console.log("\nAvertissements de console (non bloquants) : " + s.ev.consoleAvertissements.length + "\n  " + [...new Set(s.ev.consoleAvertissements)].slice(0, 10).join("\n  "));
const reseau = Math.max(s.ev.requetesExternes.length, s.ev.bloquees.length) + s.ev.websockets.length;
console.log("\n" + lignes.length + " écran(s) en " + Math.round((Date.now() - debut) / 1000) + " s ; entrées : " + entreesVues.join(", "));
if (ko) console.log("captures des écrans en échec : " + path.relative(process.cwd(), SORTIES));
console.log(ok + " vérification(s) réussie(s), " + ko + " échec(s) ; appels réseau tentés : " + reseau);
process.exit(ko || reseau ? 1 : 0);
