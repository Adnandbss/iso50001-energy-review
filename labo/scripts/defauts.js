/* Reproduit, avec le vrai code de l'outil, deux défauts de la Vue d'ensemble vus sur le bâtiment 6412 de Drammen.
   Usage : node labo/scripts/defauts.js   (après convertir.py ; assemble.js doit exister)
   Sortie : labo/resultats/DEFAUTS.md (versionné) et le même texte à l'écran. */
const fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const RACINE = path.resolve(__dirname, "..", ".."), RES = path.join(RACINE, "labo", "resultats");
const lire = f => fs.readFileSync(path.join(RES, f), "utf8");

// code exécuté dans la portée de la page
const corps = `
const sortie = [];
const dire = (...t) => sortie.push(t.join(""));
async function integrer(nom, csv, corr) {
  await itgOuvrir(nom, new TextEncoder().encode(csv).buffer);
  const T = itg.table;
  if (corr) itg.corr = T.colonnes.map((c, i) => Object.assign({ index: i, nom: c.intitule.replace(/ \\(.*\\)$/, ""), raison: "laboratoire", origine: "personne" }, corr(c.intitule, i === T.iDate)));
  itgCalculer(); itgCharger(); accMemo = null;
  return accCalcul();
}
function decrire(K) {
  const B = K.bilan, d = K.der, A = K.att;
  dire("- Titre : « ", accTitre(K), " »");
  dire("- Sous-titre : « ", accSous(K), " »");
  for (const l of B.lignes) dire("  - ", l.energie, " : réel ", fmtEnergie(l.reel), ", référence ", fmtEnergie(l.ref), " (", fmtPct(l.ecart / l.ref, true), ") sur ", l.n, " semaines");
  if (A.ok) dire("- Carte « Atterrissage ", A.lib, " prévu » : ", fmtEnergie(A.wh), ", fourchette ", fmtEnergie(A.whBas), " – ", fmtEnergie(A.whHaut), " (", A.lignes.map(l => l.sr.energie + " " + l.txt).join(" · "), ")");
  const comptes = d.liste.filter(x => x.ep.groupe === "site" || !new Set(d.D.analyses.filter(a => a.serie.groupe === "site").map(a => a.serie.energie)).has(x.ep.energie));
  dire("- Surconsommations en cours comptées dans la phrase (d.nb) : ", d.nb, " ; retenues pour le coût sans double compte : ", comptes.length, " ; coût sur 3 mois (cout3) : ", d.cout3 == null ? "null" : fmtEuros(d.cout3), " ; énergie sur 3 mois (wh3) : ", fmtEnergie(d.wh3));
  for (const x of d.liste) dire("  - en cours : « ", x.ep.serie, " » (", x.ep.groupe === "site" ? "Site" : "UES", ", ", x.ep.energie, ") depuis ", x.ep.libDebut, ", ", fmtEnergie(x.whMois), " par mois", x.euroMois != null ? " soit " + fmtEuros(x.euroMois) : " (prix non renseigné)");
}
const regleSite = (n, date) => date ? { role: "date" } : /^ElImp/.test(n) ? { role: "consommation", unite: "kWh", energie: "Électricité", niveau: "Site" }
  : /^Chaleur|^HtTot/.test(n) ? { role: "consommation", unite: "kWh", energie: "Chaleur", niveau: "Site" }
  : /^El/.test(n) ? { role: "consommation", unite: "kWh", energie: "Électricité", niveau: "UES" } : /^Ht/.test(n) ? { role: "consommation", unite: "kWh", energie: "Chaleur", niveau: "UES" }
  : /^Tout|^DJ17$/.test(n) ? { role: "facteur" } : { role: "ignorer" };
async function test() {
  dire("### A. Fichier électricité + chaleur, correspondance proposée par les règles de l'intégration (sans correction)");
  let K = await integrer("hebdo_6412.csv", __CSV1, null);
  dire("- Rôles proposés : ", itg.corr.filter(x => x.role !== "ignorer").map(x => x.nom + " → " + x.role + (x.energie ? " (" + x.energie + ", " + x.niveau + ")" : "")).join(" ; "));
  dire("- Modèles : ", itg.modeles.map(x => x.nom + " : " + x.aberrants + " valeur(s) écartée(s) du calage").join(" ; "));
  decrire(K);
  const s = etat.modele.series.find(x => /Chaleur/.test(x.nom)), j = s.conso.indexOf(Math.max(...s.conso.filter(v => v != null)));
  dire("- Semaine en cause : ", isoJour(etat.modele.dates[j]), ", chaleur ", fmtEnergie(s.conso[j]), " pour une référence de ", fmtEnergie(s.ref[j]), " (médiane de la série : ", fmtEnergie(s.conso.filter(v => v != null).sort((a, b) => a - b)[s.nbPoints >> 1]), ")");
  dire("### B. Même fichier, électricité et chaleur déclarées compteurs généraux (Site)");
  decrire(await integrer("hebdo_6412.csv", __CSV1, regleSite));
  dire("### C. Contre-épreuve : même chose sans la semaine aberrante");
  decrire(await integrer("hebdo_6412.csv", __CSV1.split("\\n").filter(l => !l.startsWith(isoJour(etat.modele.dates[j]))).join("\\n"), regleSite));
  dire("### D. Tous les compteurs du bâtiment : ElImp et HtTot généraux (Site), les autres en usages suivis (UES)");
  decrire(await integrer("hebdo_complet_6412.csv", __CSV2, regleSite));
  dire("### E. Comme D, avec un prix saisi pour la chaleur (60 €/MWh)");
  valoSaisie = { Chaleur: { prix: 60, fe: 0.05 } }; accMemo = null;
  decrire(accCalcul());
  valoSaisie = {};
  dire("### F. Tous les compteurs, correspondance proposée par les règles (énergie « À préciser », tout en UES) : coût exprimé en énergie");
  decrire(await integrer("hebdo_complet_6412.csv", __CSV2, null));
  console.log("@@" + JSON.stringify(sortie));
}`;

const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "labo-defauts-")), f = path.join(dossier, "defauts.js");
fs.writeFileSync(f, "const __CSV1 = " + JSON.stringify(lire("hebdo_6412.csv")) + ", __CSV2 = " + JSON.stringify(lire("hebdo_complet_6412.csv")) + ";\n" + corps);
const out = execFileSync(process.execPath, [path.join(RACINE, "outillage", "banc.js"), path.join(RACINE, "assemble.js"), f], { cwd: RACINE, maxBuffer: 1e8 }).toString();
fs.rmSync(dossier, { recursive: true, force: true });
const lignes = JSON.parse(out.split("\n").find(l => l.startsWith("@@")).slice(2));
const texte = ["# Défauts de la Vue d'ensemble reproduits sur le bâtiment 6412 (généré par `labo/scripts/defauts.js`)", "",
  "Textes tels que la page les produit (`accTitre`, `accSous`, `accBilan`, `accAtterrissage`, `accDerives`), sur les données hebdomadaires de `convertir.py`. Depuis le report des correctifs dans la plateforme (28 novembre 2026), ce fichier montre la page corrigée ; les textes d'avant (« 440 % », « 0 Wh par mois ») et l'analyse sont dans `labo/RAPPORT.md`, section 6.", ...lignes.flatMap(l => l.startsWith("###") ? ["", l] : [l])].join("\n") + "\n";
fs.writeFileSync(path.join(RES, "DEFAUTS.md"), texte);
console.log(texte);
