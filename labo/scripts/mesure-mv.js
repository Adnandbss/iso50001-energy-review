/* Critères ASHRAE G14 (module idee-16-mesure) sur les compteurs réels de Drammen, avec le vrai code de l'outil.
   Pour chaque bâtiment : le CSV hebdomadaire (convertir.py) passe par l'intégration de la page (itgOuvrir, itgCalculer, itgCharger),
   puis mvSerie juge chaque compteur. Le code tourne dans la portée de l'outil assemblé (outillage/banc.js), un bâtiment par exécution.
   Usage : node labo/scripts/mesure-mv.js [--parallele 6]
   Entrées (lecture seule) : <MV_RESULTATS ou labo/resultats>/hebdo_*.csv et batiments.csv. Sortie : labo/resultats/mesure-mv.csv (ignoré par git).
   Aucun appel réseau, bibliothèque standard de Node seulement. Ne modifie ni l'outil, ni RAPPORT.md, ni lancer.sh. */
const fs = require("fs"), os = require("os"), path = require("path"), { spawn } = require("child_process");
const RACINE = path.resolve(__dirname, "..", ".."), SORTIE = path.join(RACINE, "labo", "resultats");
const ENTREES = process.env.MV_RESULTATS ? path.resolve(process.env.MV_RESULTATS) : SORTIE;
const arg = (n, d) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : d; };

/* Code exécuté dans la page : même correspondance des colonnes que labo-banc.js (électricité importée et chaleur au niveau Site,
   température extérieure et DJ17 comme facteurs candidats), puis une ligne « @@ » par compteur. */
const DANS_LA_PAGE = String.raw`
async function test() {
  const B = __MV;
  await itgOuvrir("hebdo_" + B.id + ".csv", new TextEncoder().encode(B.csv).buffer);
  const T = itg.table;
  itg.corr = T.colonnes.map((c, i) => {
    const R = (role, plus) => Object.assign({ index: i, role, nom: c.intitule, raison: "laboratoire", origine: "personne" }, plus);
    if (i === T.iDate) return R("date");
    if (/^ElImp/.test(c.intitule)) return R("consommation", { nom: "Électricité importée", unite: "kWh", energie: "Électricité", niveau: "Site" });
    if (/^Chaleur/.test(c.intitule)) return R("consommation", { nom: "Chaleur", unite: "kWh", energie: "Chaleur", niveau: "Site" });
    if (/^Tout/.test(c.intitule)) return R("facteur", { nom: "Tout" });
    if (c.intitule === "DJ17") return R("facteur", { nom: "DJ17" });
    return R("ignorer");
  });
  itgCalculer(); itgCharger();
  const m = etat.modele;
  verifier(!!mvRapport(), "classeur produit par l'intégration");
  for (const sr of m.series) {
    const R = mvSerie(sr), y = [], yh = [];
    sr.conso.forEach((v, j) => { if (v != null && sr.ref[j] != null) { y.push(v); yh.push(sr.ref[j]); } });
    const nat = mvStats(y, yh, R.p);                                   // tout le fichier au pas natif (points calés et valeurs aberrantes)
    const mo = (itg.modeles || []).find(x => x.nom === sr.nom);
    // mêmes points que le calage de l'intégration : facteurs retenus mesurés (pas interpolés), relevé non nul ; sans valeur écartée, Σ(y − ŷ) = 0
    const fs0 = mo ? itg.jeu.facteurs.filter(f => mo.coefs.some(k => k.nom === f.nom)) : [], yc = [], yhc = [];
    sr.conso.forEach((v, j) => { if (v != null && sr.ref[j] != null && fs0.every(f => f.v[j] != null)) { yc.push(v); yhc.push(sr.ref[j]); } });
    const cale = mvStats(yc, yhc, R.p);
    console.log("@@" + JSON.stringify({ id: B.id, categorie: B.categorie, serie: sr.nom, ok: R.ok, motif: R.motif && R.motif.code, integre: R.integre, p: R.p, n: R.n, court: R.court,
      cv: R.ref && R.ref.cv, nmbe: R.ref && R.ref.nmbe, rho: R.ref && R.ref.rho, conforme: R.ok ? R.verdict.conforme : null, cvOk: R.ok ? R.verdict.cvOk : null, nmbeOk: R.ok ? R.verdict.nmbeOk : null,
      cvNatif: nat && nat.cv, nmbeNatif: nat && nat.nmbe, nNatif: nat && nat.n, nmbeCale: cale && cale.nmbe, nCale: cale && cale.n, aberrants: mo ? mo.aberrants : null, r2: sr.r2 }));
  }
  console.log("@@" + JSON.stringify({ type: "fin", id: B.id }));
}`;

function lancer(b, dossier) {
  return new Promise((ok, ko) => {
    const csv = fs.readFileSync(path.join(ENTREES, "hebdo_" + b.id + ".csv"), "utf8"), f = path.join(dossier, "mv_" + b.id + ".js");
    fs.writeFileSync(f, "const __MV = " + JSON.stringify({ id: b.id, categorie: b.categorie, csv }) + ";\n" + DANS_LA_PAGE);
    const p = spawn(process.execPath, [path.join(RACINE, "outillage", "banc.js"), path.join(RACINE, "assemble.js"), f], { cwd: RACINE });
    let out = "", err = "";
    p.stdout.on("data", d => { out += d; }); p.stderr.on("data", d => { err += d; });
    p.on("close", c => {
      const l = out.split("\n").filter(x => x.startsWith("@@")).map(x => JSON.parse(x.slice(2)));
      if (!l.some(x => x.type === "fin")) return ko(new Error(b.id + " : sortie incomplète (code " + c + ")\n" + (err || out).slice(-1500)));
      ok(l.filter(x => x.type !== "fin"));
    });
  });
}
const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); if (!b.length) return null; const i = (b.length - 1) * p, k = Math.floor(i); return b[k] + (b[Math.min(k + 1, b.length - 1)] - b[k]) * (i - k); };
const pc = v => v == null ? "–" : (100 * v).toFixed(1) + " %";

async function main() {
  if (!fs.existsSync(path.join(RACINE, "assemble.js"))) throw new Error("assemble.js absent : lancez d'abord python3 outillage/assembler.py assemble.html $(cat outillage/ordre-modules.txt)");
  const lignes = fs.readFileSync(path.join(ENTREES, "batiments.csv"), "utf8").trim().split("\n"), tete = lignes[0].split(";");
  const bats = lignes.slice(1).map(l => Object.fromEntries(l.split(";").map((v, i) => [tete[i], v]))).filter(b => fs.existsSync(path.join(ENTREES, "hebdo_" + b.id + ".csv")));
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "mv-")), file = bats.slice(), tout = [], par = +arg("parallele", Math.max(1, os.cpus().length - 1));
  await Promise.all(Array.from({ length: par }, async () => { while (file.length) { const b = file.shift(); tout.push(...await lancer(b, dossier)); } }));
  fs.rmSync(dossier, { recursive: true, force: true });
  fs.mkdirSync(SORTIE, { recursive: true });
  const champs = ["id", "categorie", "serie", "ok", "motif", "integre", "p", "n", "court", "cv", "nmbe", "rho", "conforme", "cvOk", "nmbeOk", "cvNatif", "nmbeNatif", "nNatif", "nmbeCale", "nCale", "aberrants", "r2"];
  fs.writeFileSync(path.join(SORTIE, "mesure-mv.csv"), [champs.join(";"), ...tout.map(x => champs.map(c => x[c] == null ? "" : x[c]).join(";"))].join("\n") + "\n");
  const ok = tout.filter(x => x.ok), conf = ok.filter(x => x.conforme), cv = ok.map(x => x.cv), nm = ok.map(x => x.nmbe), nat = tout.filter(x => x.nmbeNatif != null);
  console.log(bats.length + " bâtiments, " + tout.length + " compteurs, " + ok.length + " jugés, " + conf.length + " conformes (" + pc(conf.length / Math.max(1, ok.length)) + ")");
  console.log("échecs : CV seul " + ok.filter(x => !x.cvOk && x.nmbeOk).length + ", NMBE seul " + ok.filter(x => x.cvOk && !x.nmbeOk).length + ", les deux " + ok.filter(x => !x.cvOk && !x.nmbeOk).length + " ; non calculables " + (tout.length - ok.length));
  for (const e of ["Électricité importée", "Chaleur"]) { const s = ok.filter(x => x.serie === e); console.log("  " + e + " : " + s.filter(x => x.conforme).length + " / " + s.length + " conformes, CV médian " + pc(q(s.map(x => x.cv), 0.5))); }
  console.log("CV mensuel : P10 " + pc(q(cv, 0.1)) + ", médiane " + pc(q(cv, 0.5)) + ", P90 " + pc(q(cv, 0.9)) + " ; |NMBE| mensuel : médiane " + pc(q(nm.map(Math.abs), 0.5)) + ", max " + pc(Math.max(...nm.map(Math.abs))));
  const sansAb = nat.filter(x => !x.aberrants), maxNat = sansAb.length ? Math.max(...sansAb.map(x => Math.abs(x.nmbeNatif))) : null;
  console.log("contrôle : |NMBE| au pas natif sur tout le fichier, compteurs sans valeur aberrante écartée du calage (" + sansAb.length + ") : max " + (maxNat == null ? "–" : maxNat.toExponential(2)) + " ; avec valeurs écartées (" + (nat.length - sansAb.length) + ") : max " + pc(Math.max(0, ...nat.filter(x => x.aberrants).map(x => Math.abs(x.nmbeNatif)))));
  const cales = sansAb.filter(x => x.nmbeCale != null);
  console.log("contrôle : mêmes compteurs, sur les seuls points du calage (facteurs mesurés, non interpolés) : max |NMBE| " + (cales.length ? Math.max(...cales.map(x => Math.abs(x.nmbeCale))).toExponential(2) : "–") + " (" + cales.length + " compteurs)");
  console.log("Détail : labo/resultats/mesure-mv.csv");
}
main().catch(e => { console.error(e.message || e); process.exit(1); });
