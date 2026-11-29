/* Fiabilité de la détection des dérives sur les 45 bâtiments de Drammen, avec le vrai code de la page.
   Pour chaque bâtiment : un fichier de banc est fabriqué (derives-commun.js + données hebdomadaires + derives-banc.js), puis lancé par
   outillage/banc.js sur assemble.js, dans la même portée que la page. Les lignes « @@ » de sortie sont rassemblées puis agrégées.
   Usage : node labo/scripts/derives.js [--batiments 6412,6416] [--parallele 7] [--graine texte] [--verifier]
   Entrées : labo/resultats/hebdo_*.csv et batiments.csv (convertir.py), assemble.js (outillage/assembler.py).
   Sorties : labo/resultats/FIABILITE.json et FIABILITE.md (versionnés), derives-cas.csv (ignoré par git). */
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process");
const C = require("./derives-commun.js");
const RACINE = path.resolve(__dirname, "..", ".."), RES = path.join(RACINE, "labo", "resultats");
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };
const BAT_C2 = "6412";   // bâtiment du contrôle C2 (injection passée par le CSV)
const PLAN = { tailles: [0.03, 0.05, 0.1, 0.2], formes: ["marche", "rampe"], c5: 1, aPosteriori: [4, 8, 13, 26] };   // tailles des dérives injectées ; C5 : marche de +100 %

function lancer(b, code, dossier, plan) {
  return new Promise((ok, ko) => {
    const csv = fs.readFileSync(path.join(RES, "hebdo_" + b.id + ".csv"), "utf8");
    const f = path.join(dossier, "banc_" + b.id + ".js");
    fs.writeFileSync(f, code.commun + "\nconst __LABO_DRV = " + JSON.stringify({ id: b.id, categorie: b.categorie, csv, plan: Object.assign({ controleCsv: b.id === BAT_C2 }, plan) }) + ";\n" + code.banc);
    const p = spawn(process.execPath, [path.join(RACINE, "outillage", "banc.js"), path.join(RACINE, "assemble.js"), f], { cwd: RACINE });
    let out = "", err = "";
    p.stdout.on("data", d => { out += d; }); p.stderr.on("data", d => { err += d; });
    p.on("close", c => {
      const lignes = out.split("\n").filter(l => l.startsWith("@@")).map(l => JSON.parse(l.slice(2)));
      if (!lignes.some(l => l.type === "fin")) return ko(new Error(b.id + " : sortie incomplète (code " + c + ")\n" + (err || out).slice(-3000)));
      const echecs = /(\d+) échec\(s\)/.exec(out);
      if (echecs && +echecs[1]) return ko(new Error(b.id + " : " + echecs[1] + " vérification(s) en échec\n" + out.split("\n").filter(l => l.startsWith("ÉCHEC")).join("\n")));
      ok(lignes);
    });
  });
}

async function mesurer(graine, choix) {
  if (!fs.existsSync(path.join(RACINE, "assemble.js"))) throw new Error("assemble.js absent : lancez labo/scripts/lancer.sh (ou python3 outillage/assembler.py).");
  const lignesBat = fs.readFileSync(path.join(RES, "batiments.csv"), "utf8").trim().split("\n"), tete = lignesBat[0].split(";");
  let bats = lignesBat.slice(1).map(l => Object.fromEntries(l.split(";").map((v, i) => [tete[i], v])));
  if (choix) bats = bats.filter(b => choix.split(",").includes(b.id));
  const code = { commun: fs.readFileSync(path.join(__dirname, "derives-commun.js"), "utf8"), banc: fs.readFileSync(path.join(__dirname, "derives-banc.js"), "utf8") };
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "derives-"));
  const par = +arg("parallele", Math.max(1, Math.min(7, os.cpus().length - 1))), file = bats.slice(), tout = [];
  const t0 = Date.now();
  try {
    await Promise.all(Array.from({ length: par }, async () => {
      while (file.length) {
        const b = file.shift(), l = await lancer(b, code, dossier, Object.assign({ graine }, PLAN));
        tout.push(...l);
        const fin = l.find(x => x.type === "fin");
        console.log(b.id, b.categorie, Math.round(fin.ms / 1000) + " s");
      }
    }));
  } finally { fs.rmSync(dossier, { recursive: true, force: true }); }
  return { tout, duree: (Date.now() - t0) / 1000, par, nBat: bats.length };
}

async function main() {
  const graine = arg("graine", C.GRAINE), choix = arg("batiments");
  const { tout, duree } = await mesurer(graine, choix);
  for (const x of tout.filter(x => x.type === "controle" && !x.ok && !x.explique)) console.log(x.nom, x.id, x.serie || "", "ÉCART", JSON.stringify(x));
  fs.writeFileSync(path.join(RES, "derives-brut.jsonl"), tout.map(x => JSON.stringify(x)).join("\n") + "\n");
  console.log(Math.round(duree) + " s");
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
