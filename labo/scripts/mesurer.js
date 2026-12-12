/* Mesure de la méthode de prévision sur les 45 bâtiments de Drammen, avec le vrai code de l'outil.
   Pour chaque bâtiment : un fichier de test est fabriqué (données hebdomadaires + labo-banc.js), puis lancé par
   outillage/banc.js sur assemble.js, dans la même portée que la page. Les lignes « @@ » de sortie sont rassemblées.
   Usage : node labo/scripts/mesurer.js [--batiments 6412,6409] [--parallele 6] [--exporter]
   --exporter écrit en plus labo/resultats/export.jsonl : séries, origines et prévisions du protocole strict, pour chronos3.py.
   Entrées : labo/resultats/hebdo_*.csv et batiments.csv (convertir.py). Sorties : labo/resultats/mesures.jsonl, detail.csv. */
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process");
const RACINE = path.resolve(__dirname, "..", ".."), RES = path.join(RACINE, "labo", "resultats");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };

/* Variantes : un élément changé à la fois par rapport à « actuelle », puis les combinaisons. */
const VARIANTES = [
  { nom: "actuelle", meteo: "dj17", cal: null, bande: "modele" },
  { nom: "dj_base", meteo: "djopt", cal: null, bande: "modele" },
  { nom: "rupture_3p4p", meteo: "3p4p", cal: null, bande: "modele" },
  { nom: "cal_fixe", meteo: "dj17", cal: "fixe", bande: "modele" },
  { nom: "cal_profil", meteo: "dj17", cal: "profil", bande: "modele" },
  { nom: "bande_emp", meteo: "dj17", cal: null, bande: "empirique" },
  { nom: "bande_saison", meteo: "dj17", cal: null, bande: "saison" },
  { nom: "bande_conforme", meteo: "dj17", cal: null, bande: "conforme" },
  { nom: "nettoyage", meteo: "dj17", cal: null, bande: "modele", nettoyage: true },
  { nom: "cal_fixe_force", meteo: "dj17", cal: "fixe", bande: "modele", force: true },
  { nom: "cal_profil_force", meteo: "dj17", cal: "profil", bande: "modele", force: true },
  { nom: "combi_profil", meteo: "djopt", cal: "profil", bande: "empirique", force: true },
  { nom: "combi_fixe", meteo: "djopt", cal: "fixe", bande: "empirique", force: true },
  { nom: "cal_fixe_conforme", meteo: "dj17", cal: "fixe", bande: "conforme", force: true },
  { nom: "combi_conforme", meteo: "djopt", cal: "fixe", bande: "conforme", force: true }
];

function lancer(b, code, dossier) {
  return new Promise((ok, ko) => {
    const csv = fs.readFileSync(path.join(RES, "hebdo_" + b.id + ".csv"), "utf8");
    const f = path.join(dossier, "banc_" + b.id + ".js");
    fs.writeFileSync(f, "const __LABO = " + JSON.stringify({ id: b.id, categorie: b.categorie, csv, variantes: VARIANTES, exporter: process.argv.includes("--exporter") }) + ";\n" + code);
    // la sortie va dans un fichier, pas dans un tube : le banc s'arrête par process.exit, et un tube plein perdrait la fin d'une sortie volumineuse
    const sortie = path.join(dossier, "sortie_" + b.id + ".txt"), fd = fs.openSync(sortie, "w");
    const p = spawn(process.execPath, [path.join(RACINE, "outillage", "banc.js"), path.join(RACINE, "assemble.js"), f], { cwd: RACINE, stdio: ["ignore", fd, "pipe"] });
    let err = "";
    p.stderr.on("data", d => { err += d; });
    p.on("close", c => {
      fs.closeSync(fd);
      const out = fs.readFileSync(sortie, "utf8");
      const lignes = out.split("\n").filter(l => l.startsWith("@@")).map(l => JSON.parse(l.slice(2)));
      if (!lignes.some(l => l.type === "fin")) return ko(new Error(b.id + " : sortie incomplète (code " + c + ")\n" + (err || out).slice(-2000)));
      const echecs = /(\d+) échec\(s\)/.exec(out);
      if (echecs && +echecs[1]) return ko(new Error(b.id + " : " + echecs[1] + " vérification(s) en échec"));
      ok(lignes);
    });
  });
}

async function main() {
  if (!fs.existsSync(path.join(RACINE, "assemble.js"))) throw new Error("assemble.js absent : lancez labo/scripts/lancer.sh (ou python3 outillage/assembler.py).");
  const lignesBat = fs.readFileSync(path.join(RES, "batiments.csv"), "utf8").trim().split("\n"), tete = lignesBat[0].split(";");
  let bats = lignesBat.slice(1).map(l => Object.fromEntries(l.split(";").map((v, i) => [tete[i], v])));
  const choix = arg("batiments"); if (choix) bats = bats.filter(b => choix.split(",").includes(b.id));
  const code = fs.readFileSync(path.join(__dirname, "labo-banc.js"), "utf8"), dossier = fs.mkdtempSync(path.join(os.tmpdir(), "labo-"));
  const par = +arg("parallele", Math.max(1, os.cpus().length - 1)), file = bats.slice(), tout = [];
  const t0 = Date.now();
  await Promise.all(Array.from({ length: par }, async () => {
    while (file.length) {
      const b = file.shift(), l = await lancer(b, code, dossier);
      tout.push(...l);
      const fin = l.find(x => x.type === "fin");
      console.log(b.id, b.categorie, Math.round(fin.ms / 1000) + " s");
    }
  }));
  fs.rmSync(dossier, { recursive: true, force: true });
  const estExport = x => x.type === "export" || x.type === "export_origine", exports_ = tout.filter(estExport), reste = tout.filter(x => !estExport(x));
  if (exports_.length) fs.writeFileSync(path.join(RES, choix ? "export-partiel.jsonl" : "export.jsonl"), exports_.map(x => JSON.stringify(x)).join("\n") + "\n");
  fs.writeFileSync(path.join(RES, choix ? "mesures-partiel.jsonl" : "mesures.jsonl"), reste.map(x => JSON.stringify(x)).join("\n") + "\n");
  // détail à plat : une ligne par série, variante, horizon et tranche
  const champs = ["n", "reel", "abs", "signe", "ape", "dans", "larg", "is", "absN", "signeN", "apeN"], rangs = [];
  for (const x of tout) if (x.type === "mesure" && x.possible) for (const [cle, g] of Object.entries(x.acc)) {
    rangs.push([x.id, x.categorie, x.serie, x.energie, x.variante, x.H, x.Heff, x.origines, cle, ...champs.map(c => g[c]),
      g.abs / g.reel, g.ape / g.n, g.signe / g.reel, g.dans / g.n, g.absN / g.reel, g.apeN / g.n].join(";"));
  }
  fs.writeFileSync(path.join(RES, choix ? "detail-partiel.csv" : "detail.csv"), ["id;categorie;serie;energie;variante;H;Heff;origines;tranche;" + champs.join(";") + ";wape;mape;biais;couverture;wape_naive;mape_naive", ...rangs].join("\n") + "\n");
  console.log(tout.filter(x => x.type === "fin").length + " bâtiments, " + Math.round((Date.now() - t0) / 1000) + " s");
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
