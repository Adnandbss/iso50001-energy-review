/* Seconde validation : l'aciérie UCI passée par le vrai code de l'outil.
   Fabrique un fichier de test (__ACIER + acier-banc.js) dans un dossier temporaire, le lance avec outillage/banc.js sur assemble.js,
   dans la même portée que la page, puis rassemble les lignes « @@ ». Échoue si une vérification du banc échoue ou s'il manque la ligne « fin ».
   Usage : node labo/scripts/mesurer_acier.js        (après convertir_acier.py et l'assemblage ; voir lancer-acier.sh)
   Entrées : labo/resultats/acier_jour.csv, acier_jour_complet.csv ; le fichier brut dans ACIER_DONNEES (par défaut labo/donnees-brutes/acier).
   Sorties : labo/resultats/acier-mesures.jsonl, acier_detail.csv (ignorés par git). Aucun appel réseau. */
const fs = require("fs"), os = require("os"), path = require("path"), { spawnSync } = require("child_process");
const RACINE = path.resolve(__dirname, "..", ".."), RES = path.join(RACINE, "labo", "resultats");
const DONNEES = process.env.ACIER_DONNEES || path.join(RACINE, "labo", "donnees-brutes", "acier");

/* Variantes du protocole strict : un élément changé à la fois. « selection » : les facteurs passent par la sélection de l'intégration
   (itgModele) ; « impose » : ils entrent d'office. Le type de charge n'y est pas : l'audit l'exclut (acier_audit.md, section 1). */
const VARIANTES = [
  { nom: "V0_constante", facteurs: [], mode: "selection" },
  { nom: "V1_ouvree", facteurs: ["Semaine ouvrée"], mode: "selection" },
  { nom: "V2_ouvree_ferie", facteurs: ["Semaine ouvrée", "Férié"], mode: "selection" },
  { nom: "V3_ouvree_ferie_dimanche", facteurs: ["Semaine ouvrée", "Férié", "Dimanche"], mode: "selection" },
  { nom: "V1_ouvree_imposee", facteurs: ["Semaine ouvrée"], mode: "impose" },
  { nom: "V2_ouvree_ferie_imposee", facteurs: ["Semaine ouvrée", "Férié"], mode: "impose" },
  { nom: "V3_ouvree_ferie_dimanche_imposee", facteurs: ["Semaine ouvrée", "Férié", "Dimanche"], mode: "impose" },
  { nom: "CO2_prescience", facteurs: ["CO2(tCO2)"], mode: "selection", contreExemple: true }
];

function main() {
  if (!fs.existsSync(path.join(RACINE, "assemble.js"))) throw new Error("assemble.js absent : lancez labo/scripts/lancer-acier.sh (ou python3 outillage/assembler.py).");
  const lire = f => fs.readFileSync(path.join(RES, f), "utf8");
  const brut = path.join(DONNEES, "Steel_industry_data.csv");
  const entree = { csvJour: lire("acier_jour.csv"), csvComplet: lire("acier_jour_complet.csv"), csvBrut: fs.existsSync(brut) ? fs.readFileSync(brut, "utf8").replace(/^﻿/, "") : null, variantes: VARIANTES };
  if (!entree.csvBrut) throw new Error("Fichier brut introuvable : " + brut + " (réglez ACIER_DONNEES)");
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "acier-")), f = path.join(dossier, "banc_acier.js");
  fs.writeFileSync(f, "const __ACIER = " + JSON.stringify(entree) + ";\n" + fs.readFileSync(path.join(__dirname, "acier-banc.js"), "utf8"));
  const t0 = Date.now();
  const p = spawnSync(process.execPath, [path.join(RACINE, "outillage", "banc.js"), path.join(RACINE, "assemble.js"), f], { cwd: RACINE, encoding: "utf8", maxBuffer: 1 << 30 });
  fs.rmSync(dossier, { recursive: true, force: true });
  const out = p.stdout || "", lignes = out.split("\n").filter(l => l.startsWith("@@")).map(l => JSON.parse(l.slice(2)));
  for (const l of out.split("\n")) if (l.startsWith("ÉCHEC")) console.error(l);
  if (!lignes.some(l => l.type === "fin")) throw new Error("sortie incomplète (code " + p.status + ")\n" + ((p.stderr || "") + out).slice(-3000));
  const echecs = /(\d+) échec\(s\)/.exec(out), reussis = /(\d+) vérification\(s\) réussie\(s\)/.exec(out);
  if (!echecs || +echecs[1]) throw new Error((echecs ? echecs[1] : "?") + " vérification(s) en échec");
  lignes.push({ type: "banc", reussis: +reussis[1], echecs: +echecs[1], reseau: +(/appels réseau tentés : (\d+)/.exec(out) || [0, -1])[1] });
  fs.writeFileSync(path.join(RES, "acier-mesures.jsonl"), lignes.map(x => JSON.stringify(x)).join("\n") + "\n");
  // détail à plat : une ligne par variante, horizon et tranche
  const champs = ["n", "reel", "abs", "signe", "ape", "dansM", "largM", "isM", "dansC", "largC", "isC", "recal", "absN1", "absN2"], rangs = [];
  for (const x of lignes) if (x.type === "mesure") for (const [cle, g] of Object.entries(x.acc)) rangs.push([x.variante, x.H, x.origines, cle, ...champs.map(c => g[c])].join(";"));
  fs.writeFileSync(path.join(RES, "acier_detail.csv"), ["variante;H;origines;tranche;" + champs.join(";"), ...rangs].join("\n") + "\n");
  console.log(reussis[1] + " vérifications, 0 échec ; " + lignes.length + " lignes ; " + Math.round((Date.now() - t0) / 1000) + " s -> labo/resultats/acier-mesures.jsonl, acier_detail.csv");
}
try { main(); } catch (e) { console.error(e.message || e); process.exit(1); }
