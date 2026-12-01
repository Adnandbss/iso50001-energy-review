// Captures d'écran du dépôt (docs/captures/), refaites avec la page livrée : Chrome sans fenêtre, le même pilote que le parcours.
// Usage : node outillage/e2e/captures.mjs [page.html]        (par défaut docs/index.html)
// La page est ouverte sur le site fictif, en anglais comme le README (LANGUE_CAPTURES=fr pour le français). Aucune requête externe : le pilote les refuse.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { lancer } from "./cdp.mjs";

const ICI = path.dirname(fileURLToPath(import.meta.url)), RACINE = path.resolve(ICI, "..", "..");
const page = path.resolve(process.argv[2] || path.join(RACINE, "docs", "index.html")), SORTIES = path.join(RACINE, "docs", "captures");
if (!fs.existsSync(page)) { console.error("page introuvable : " + page); process.exit(2); }
fs.mkdirSync(SORTIES, { recursive: true });

const s = await lancer({ largeur: 1280, hauteur: 900 });
const theme = t => s.cmd("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: t === "sombre" ? "dark" : "light" }] });
const image = async (nom, l, h) => { await s.taille(l, h); await s.pause(900); await s.evaluer("scrollTo(0, 0)"); await s.pause(300); await s.capture(path.join(SORTIES, nom + ".png")); console.log("capture : " + nom + ".png (" + l + " × " + h + ")"); };
const page1 = async id => { await s.evaluer("aller(" + JSON.stringify(id) + ")"); await s.pause(900); };
const LANGUE = process.env.LANGUE_CAPTURES === "fr" ? "fr" : "en";
const fermerVisite = `(() => { if (typeof accVisiteFermer === "function") accVisiteFermer(); })()`;   // la visite guidée s'ouvre au premier chargement du site fictif
try {
  // 1. Page d'accueil : la courbe se trace en 2,4 s, les blocs apparaissent en entrant à l'écran
  await theme("sombre");
  await s.naviguer(pathToFileURL(page).href);
  await s.evaluer("changerLangue(" + JSON.stringify(LANGUE) + ")"); await s.pause(300);
  await s.taille(1280, 1500); await s.pause(3600);
  await image("accueil", 1280, 1500);
  // 2. Site fictif, puis les pages du tableau de bord
  await s.evaluer("accCharger()"); await s.pause(2500); await s.evaluer(fermerVisite); await s.pause(500);
  await theme("clair"); await page1("ensemble");
  await image("vue-ensemble-clair", 1280, 1500);
  await page1("prevision");
  await image("prevision-clair", 1280, 1100);
  await theme("sombre"); await page1("ensemble");
  await image("vue-ensemble-sombre", 1280, 1500);
  await page1("compteurs");
  await image("compteurs-sombre", 1440, 900);
  // Dérives : la dérive la plus lourde ouverte dans le panneau de droite (écran d'au moins 1 180 px)
  await page1("derives"); await s.taille(1440, 1000); await s.pause(400);
  await s.evaluer(`(() => { const b = document.querySelector(".drv-nom"); if (b) b.click(); })()`); await s.pause(900);
  await image("derives-sombre", 1440, 1000);
  await page1("ensemble");
  await image("vue-ensemble-telephone", 500, 2300);
} finally { await s.fermer(); }
