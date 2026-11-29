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

async function mesurer(graine, choix, bavard) {
  if (!fs.existsSync(path.join(RACINE, "assemble.js"))) throw new Error("assemble.js absent : lancez labo/scripts/lancer.sh (ou python3 outillage/assembler.py).");
  const lignesBat = fs.readFileSync(path.join(RES, "batiments.csv"), "utf8").trim().split("\n"), tete = lignesBat[0].split(";");
  let bats = lignesBat.slice(1).map(l => Object.fromEntries(l.split(";").map((v, i) => [tete[i], v])));
  if (choix) bats = bats.filter(b => choix.split(",").includes(b.id));
  const code = { commun: fs.readFileSync(path.join(__dirname, "derives-commun.js"), "utf8"), banc: fs.readFileSync(path.join(__dirname, "derives-banc.js"), "utf8") };
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), "derives-"));
  const par = +arg("parallele", Math.max(1, Math.min(7, os.cpus().length - 1))), file = bats.slice(), parBat = new Map();
  const t0 = Date.now();
  try {
    await Promise.all(Array.from({ length: par }, async () => {
      while (file.length) {
        const b = file.shift(), l = await lancer(b, code, dossier, Object.assign({ graine }, PLAN));
        parBat.set(b.id, l);
        if (bavard) console.log(b.id, b.categorie, Math.round(l.find(x => x.type === "fin").ms / 1000) + " s");
      }
    }));
  } finally { fs.rmSync(dossier, { recursive: true, force: true }); }
  // ordre fixe (par bâtiment) : l'agrégation et le rééchantillonnage ne dépendent pas de l'ordre d'arrivée des processus
  const tout = [...parBat.keys()].sort().flatMap(id => parBat.get(id));
  return { tout, duree: (Date.now() - t0) / 1000, par, nBat: bats.length };
}

/* ---- Agrégation ---- */
const GROUPES = [["electricite", x => x.energie === "Électricité"], ["chaleur", x => x.energie === "Chaleur"], ["tout", () => true]];
const MODES = ["figee", "recalee"];
const SEMAINES_AN = 52.18;
const CRITERES = { tauxMin: 0.5, foisTemoin: 3, largeurIcMax: 4, seriesElecMin: 40, debutsMin: 2 };   // critères « solides » de la phrase de la page
const LIEN = "https://github.com/Adnandbss/iso50001-energy-review/blob/main/labo/RAPPORT.md";
const cleSerie = x => x.id + "|" + x.serie;
const r4 = v => v == null || !isFinite(v) ? null : Math.round(v * 1e4) / 1e4;
const rngDe = (graine, ...cle) => C.mulberry32(C.fnv1a(graine + "|bootstrap|" + cle.join("|")));
const resume = v => v.length ? { mediane: r4(C.mediane(v)), q1: r4(C.quantile(v, 0.25)), q3: r4(C.quantile(v, 0.75)), n: v.length } : { mediane: null, q1: null, q3: null, n: 0 };

function cellule(cas, graine, cle) {
  const n = cas.length, series = [...new Set(cas.map(cleSerie))];
  const det = cas.filter(c => c.detecte), nTem = cas.filter(c => c.temoinDetecte).length;
  const parSerie = series.map(s => det.filter(c => cleSerie(c) === s).map(c => c.delai));
  const part = (k, temoin) => n ? r4(cas.filter(c => temoin ? c.temoinDetecte && c.temoinDelai <= k : c.detecte && c.delai <= k).length / n) : null;
  const biais = sel => resume(cas.map(sel).filter(x => x && x.injecte > 0).map(x => x.estime / x.injecte - 1));
  const ic = C.bootstrapMediane(parSerie, rngDe(graine, ...cle));
  return {
    n, series: series.length,
    taux: n ? r4(det.length / n) : null, temoin: n ? r4(nTem / n) : null, difference: n ? r4((det.length - nTem) / n) : null,
    delai: Object.assign(resume(det.map(c => c.delai)), { ic95: ic ? ic.map(r4) : null }),
    detectes: { s4: part(4), s8: part(8), s13: part(13) }, temoinDetectes: { s4: part(4, true), s8: part(8, true), s13: part(13, true) },
    delaiTous: C.medianeCensuree(cas.map(c => c.detecte ? c.delai : Infinity)),
    biaisDetection: biais(c => c.aDet), biaisFin: biais(c => c.aFin)
  };
}

function controles(tout) {
  const de = nom => tout.filter(x => x.type === "controle" && x.nom === nom), c1 = de("C1"), c2 = de("C2"), c4 = de("C4");
  const c5 = tout.filter(x => x.type === "c5" && x.energie === "Électricité"), d5 = c5.map(x => x.detecte ? x.delai : Infinity);
  const exacts = c1.filter(x => x.ok), expliques = c1.filter(x => !x.ok && x.explique), nonExpl = c1.filter(x => !x.ok && !x.explique);
  return {
    C1: { ok: c1.length > 0 && !nonExpl.length, series: c1.length, exactes: exacts.length, expliquees: expliques.length, nonExpliquees: nonExpl.map(cleSerie),
      pireExpliquees: r4(Math.max(0, ...expliques.map(x => x.pireRef))), mecaniqueIdentique: c1.filter(x => x.mecanique.egal).length,
      episodesDatesDifferentes: expliques.filter(x => x.recalage.motif).map(cleSerie), semainesSansFacteur: [...new Set(expliques.flatMap(x => x.semainesSansFacteur))].sort(),
      explication: "L'intégration cale sur les facteurs bruts (une semaine sans température est hors calage) ; prevRecaler lit la grille FACTEURS INF, où itgGrilles a interpolé le facteur manquant. Sans ces semaines, prevRecaler redonne exactement la référence et l'erreur de la page." },
    C2: { ok: c2.length > 0 && c2.every(x => x.ok), detail: c2.map(x => ({ id: x.id, serie: x.serie, o: x.o, forme: x.forme, a: x.a, ecartMax: x.pire, semaines: x.nb })) },
    C3: null,
    C4: { ok: c4.length > 0 && c4.every(x => x.ok), cas: c4.length, identiques: c4.filter(x => x.ok).length },
    C5: { ok: c5.length > 0 && C.medianeCensuree(d5) === 1 && c5.filter(x => x.detecte).length / c5.length >= 0.95, cas: c5.length,
      taux: r4(c5.filter(x => x.detecte).length / c5.length), delaiMedian: C.medianeCensuree(d5),
      lents: c5.filter(x => !x.detecte || x.delai > 1).map(x => ({ id: x.id, o: x.o, delai: x.delai, erreur: r4(x.err) })) }
  };
}

function agreger(tout, graine) {
  const cas = tout.filter(x => x.type === "cas"), plans = tout.filter(x => x.type === "plan"), seq = {}, apo = {}, fa = {};
  for (const mode of MODES) {
    seq[mode] = {}; apo[mode] = {}; fa[mode] = {};
    for (const [g, f] of GROUPES) {
      seq[mode][g] = {};
      for (const forme of PLAN.formes) {
        seq[mode][g][forme] = {};
        for (const a of PLAN.tailles) seq[mode][g][forme][String(a)] = cellule(cas.filter(c => c.mode === mode && f(c) && c.forme === forme && c.a === a), graine, [mode, g, forme, a]);
      }
      apo[mode][g] = {};
      for (const D of PLAN.aPosteriori) {
        apo[mode][g][String(D)] = {};
        for (const a of [0].concat(PLAN.tailles)) {
          const l = tout.filter(x => x.type === "aposteriori" && f(x) && x.D === D && x.a === a && x[mode] != null);
          apo[mode][g][String(D)][a ? String(a) : "temoin"] = l.length ? r4(l.filter(x => x[mode]).length / l.length) : null;
        }
      }
      const l = tout.filter(x => x.type === "alertes" && x.mode === mode && f(x)), S = k => l.reduce((s, x) => s + x[k], 0), taux = (a, s) => s ? r4(a / (s / SEMAINES_AN)) : null;
      fa[mode][g] = { series: l.length, semaines: S("semainesSuivies"), alertes: S("alertes"), parAn: taux(S("alertes"), S("semainesSuivies")),
        horsFermeture: taux(S("alertesHorsFermeture"), S("semainesHorsFermeture")), hors2020: taux(S("alertesHors2020"), S("semainesHors2020")),
        parAnMedianParSerie: r4(C.mediane(l.map(x => x.alertes / (x.semainesSuivies / SEMAINES_AN)))) };
    }
  }
  const elec = plans.filter(x => x.energie === "Électricité"), ex = k => plans.reduce((s, x) => s + ((x.exclues || {})[k] || 0), 0);
  const couverture = { series: plans.length, seriesElectricite: elec.length, seriesChaleur: plans.length - elec.length,
    seriesElecAuMoins2Debuts: elec.filter(x => x.debuts.length >= CRITERES.debutsMin).length, seriesSansDebut: plans.filter(x => !x.debuts.length).map(cleSerie),
    positionsCandidates: plans.reduce((s, x) => s + x.candidats, 0), positionsAdmissibles: plans.reduce((s, x) => s + x.admissibles, 0),
    exclues: { episodeOuvert: ex("ouvert"), semaineNonRelevee: ex("nonReleve"), calageImpossible: ex("calage"), historiqueTropCourt: ex("historique") },
    debuts: plans.reduce((s, x) => s + x.debuts.length, 0), cas: cas.length };
  const F = {
    titre: "Fiabilité de la détection des dérives, mesurée avec le code de la page sur les bâtiments de Drammen",
    source: "labo/RAPPORT.md, section 10", donnees: "COFACTOR Drammen Buildings Dataset, Zenodo, DOI 10.5281/zenodo.14752397, CC BY 4.0",
    commande: "node labo/scripts/derives.js" + (graine === C.GRAINE ? "" : " --graine " + graine), graine,
    batiments: new Set(tout.filter(x => x.type === "batiment").map(x => x.id)).size,
    plan: { historique: 52, fenetre: 26, debutsParSerie: 3, rampeSemaines: 13, tailles: PLAN.tailles, formes: PLAN.formes, aPosteriori: PLAN.aPosteriori, controleC5: PLAN.c5, semainesParAn: SEMAINES_AN },
    couverture, controles: controles(tout), sequentiel: seq, aPosteriori: apo, faussesAlertes: fa
  };
  F.monotonie = monotonie(F);
  F.decision = decider(F);
  return F;
}

/* Alertes de cohérence (pas des échecs) : le taux croît avec la taille, le délai décroît, le mode recalé ne détecte pas plus que le figé. */
function monotonie(F) {
  const out = [];
  for (const forme of PLAN.formes) {
    for (const mode of MODES) {
      const c = PLAN.tailles.map(a => F.sequentiel[mode].tout[forme][String(a)]);
      for (let k = 1; k < c.length; k++) {
        if (c[k].taux < c[k - 1].taux) out.push(mode + ", " + forme + " : le taux baisse de " + PLAN.tailles[k - 1] + " à " + PLAN.tailles[k]);
        if (c[k].delai.mediane != null && c[k - 1].delai.mediane != null && c[k].delai.mediane > c[k - 1].delai.mediane) out.push(mode + ", " + forme + " : le délai médian monte de " + PLAN.tailles[k - 1] + " à " + PLAN.tailles[k]);
      }
    }
    for (const a of PLAN.tailles) if (F.sequentiel.recalee.tout[forme][String(a)].taux > F.sequentiel.figee.tout[forme][String(a)].taux) out.push("recalée au-dessus de figée : " + forme + " " + a);
  }
  return out;
}

/* Point de décision : la phrase ne s'affiche que si tous les critères « solides » sont remplis ; elle cite la plus petite taille qui les remplit
   (marche, toutes séries), dans chaque mode. */
function decider(F) {
  const K = F.controles, globaux = { controles: !!(K.C1.ok && K.C2.ok && K.C3 && K.C3.ok && K.C4.ok && K.C5.ok), couverture: F.couverture.seriesElecAuMoins2Debuts >= CRITERES.seriesElecMin };
  const out = { criteres: CRITERES, globaux, forme: "marche", groupe: "tout" };
  for (const mode of MODES) {
    const essais = PLAN.tailles.map(a => {
      const c = F.sequentiel[mode].tout.marche[String(a)], ic = c.delai.ic95;
      const t = { taille: a, taux: c.taux >= CRITERES.tauxMin, foisTemoin: c.taux >= CRITERES.foisTemoin * c.temoin, ic: !!ic && ic[1] - ic[0] <= CRITERES.largeurIcMax };
      t.solide = t.taux && t.foisTemoin && t.ic;
      return t;
    });
    const pris = globaux.controles && globaux.couverture ? essais.find(t => t.solide) : null;
    out[mode] = { essais, taille: pris ? pris.taille : null };
  }
  return out;
}

/* Ce que la page affiche (DRV_FIABILITE de idee-13-derives/module.js), aux arrondis de l'affichage ; null si aucune taille n'est solide. */
function pourLaPage(F) {
  const r = (v, n) => v == null ? null : Math.round(v * 10 ** n) / 10 ** n;
  const mode = m => {
    const t = F.decision[m].taille;
    if (t == null) return null;
    const c = F.sequentiel[m].tout.marche[String(t)];
    return { taille: t, taux: r(c.taux, 2), delai: c.delai.mediane, n: c.n, temoin: r(c.temoin, 2), faussesAlertesAn: r(F.faussesAlertes[m].tout.parAn, 1) };
  };
  const figee = mode("figee"), recalee = mode("recalee");
  return figee || recalee ? { source: F.source, lien: LIEN, batiments: F.batiments, series: F.couverture.series, figee, recalee } : null;
}

/* ---- FIABILITE.md, généré ---- */
const pc = (v, d = 0) => v == null ? "–" : (v * 100).toFixed(d).replace(".", ",") + " %";
const pcs = v => v == null ? "–" : (v >= 0 ? "+" : "−") + pc(Math.abs(v));
const nb = v => v == null ? "–" : String(v).replace(".", ",");
const bi = b => b.n ? pcs(b.mediane) + " (" + pcs(b.q1) + " à " + pcs(b.q3) + ", n = " + b.n + ")" : "–";
const oui = b => b ? "oui" : "non";
const tailleTxt = a => nb(a * 100) + " %";
function markdown(F, execution) {
  const L = [], K = F.controles, Cv = F.couverture;
  L.push("# Fiabilité de la détection des dérives", "", "*Généré par `" + F.commande + "` (graine « " + F.graine + " »). Méthode, lecture et limites : `labo/RAPPORT.md`, section 10. Ne pas modifier à la main.*", "");
  L.push("Données : " + F.donnees + ". " + F.batiments + " bâtiments, " + Cv.series + " séries (" + Cv.seriesElectricite + " électricité, " + Cv.seriesChaleur + " chaleur). " +
    Cv.debuts + " débuts de dérive tirés parmi " + Cv.positionsAdmissibles + " positions admissibles (" + Cv.positionsCandidates + " candidates ; exclues : " + Cv.exclues.episodeOuvert + " avec un épisode ouvert la semaine d'avant, " +
    Cv.exclues.semaineNonRelevee + " sans relevé, " + Cv.exclues.calageImpossible + " sans calage possible). Séries trop courtes pour 52 semaines d'historique et 26 de suivi : " +
    (Cv.seriesSansDebut.join(", ") || "aucune") + ". Séries d'électricité avec au moins 2 débuts : " + Cv.seriesElecAuMoins2Debuts + " sur " + Cv.seriesElectricite + ".", "");
  if (execution) L.push("Exécution : " + execution.date + ", " + Math.round(execution.secondes) + " s pour une passe sur " + execution.processus + " processus (" + Math.round(execution.secondesTotal) + " s avec les deux passes du contrôle C3).", "");
  L.push("## Contrôles", "", "| Contrôle | Résultat | Détail |", "|---|---|---|");
  L.push("| C1 : `prevRecaler` à la dernière semaine = référence et erreur de la page ; détection sur la série seule = épisodes de la page | " + (K.C1.ok ? "passe" : "échoue") + " | " + K.C1.exactes + " séries exactes, " + K.C1.expliquees + " écarts expliqués (semaine sans température : " + K.C1.semainesSansFacteur.join(", ") + ") ; détection avec la référence de la page identique sur " + K.C1.mecaniqueIdentique + " séries sur " + K.C1.series + " |");
  L.push("| C2 : injection par le CSV = injection en mémoire | " + (K.C2.ok ? "passe" : "échoue") + " | " + K.C2.detail.map(d => d.id + ", " + d.semaines + " semaines, écart maximal " + d.ecartMax.toExponential(1)).join(" ; ") + " |");
  L.push("| C3 : même graine, même résultat | " + (K.C3 ? (K.C3.ok ? "passe" : "échoue") : "non vérifié") + " | " + (K.C3 ? "seconde passe identique : " + oui(K.C3.ok) + " ; autre graine (« " + K.C3.autreGraine + " ») : écart maximal des taux de détection " + nb(K.C3.ecartMaxPoints) + " points, même décision : " + oui(K.C3.memeDecision) : "–") + " |");
  L.push("| C4 : taille 0 = bras témoin | " + (K.C4.ok ? "passe" : "échoue") + " | " + K.C4.identiques + " cas identiques sur " + K.C4.cas + " |");
  L.push("| C5 : marche de +100 %, référence figée, électricité | " + (K.C5.ok ? "passe" : "échoue") + " | détectée " + pc(K.C5.taux, 1) + " des " + K.C5.cas + " cas, délai médian " + nb(K.C5.delaiMedian) + " semaine ; plus lents : " + (K.C5.lents.map(x => x.id + " (" + (x.delai || "non détecté") + ", erreur " + pc(x.erreur) + ")").join(", ") || "aucun") + " |", "");
  for (const mode of MODES) {
    const titre = mode === "figee" ? "Référence figée (calée avant le début de la dérive)" : "Référence recalée chaque semaine sur tout ce qui est connu";
    L.push("## " + titre, "", "Toutes séries. « Détectées » : part des cas où un épisode de surconsommation est ouvert dans les 26 semaines ; témoin : même série, mêmes fenêtres, sans dérive. Délai en semaines de dérive vues (1 = dès la première). Biais : écart estimé par l'épisode ÷ énergie injectée sur ses semaines − 1, médiane (Q1 à Q3).", "");
    L.push("| Forme | Taille | Cas (séries) | Détectées | Témoin | Délai médian [IC 95 %] | Q1–Q3 | ≤ 4 sem. (témoin) | ≤ 8 sem. (témoin) | ≤ 13 sem. (témoin) | Délai médian, tous cas | Biais à la détection | Biais à 26 sem. |",
      "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|");
    for (const forme of PLAN.formes) for (const a of PLAN.tailles) {
      const c = F.sequentiel[mode].tout[forme][String(a)], d = c.delai;
      L.push("| " + forme + " | " + tailleTxt(a) + " | " + c.n + " (" + c.series + ") | " + pc(c.taux) + " | " + pc(c.temoin) + " | " + nb(d.mediane) + (d.ic95 ? " [" + nb(d.ic95[0]) + " – " + nb(d.ic95[1]) + "]" : "") + " | " + nb(d.q1) + "–" + nb(d.q3) +
        " | " + ["s4", "s8", "s13"].map(k => pc(c.detectes[k]) + " (" + pc(c.temoinDetectes[k]) + ")").join(" | ") + " | " + nb(c.delaiTous) + " | " + bi(c.biaisDetection) + " | " + bi(c.biaisFin) + " |");
    }
    L.push("", "Par énergie : détectées / témoin / délai médian des détectées.", "", "| Forme | Taille | Électricité | Chaleur |", "|---|---:|---:|---:|");
    for (const forme of PLAN.formes) for (const a of PLAN.tailles) {
      const t = g => { const c = F.sequentiel[mode][g][forme][String(a)]; return pc(c.taux) + " / " + pc(c.temoin) + " / " + nb(c.delai.mediane) + " (" + c.n + " cas)"; };
      L.push("| " + forme + " | " + tailleTxt(a) + " | " + t("electricite") + " | " + t("chaleur") + " |");
    }
    L.push("");
  }
  L.push("## Détection a posteriori", "", "Marche de D semaines, terminée ; la série est analysée en entier. Part des cas où un épisode de surconsommation recouvre la dérive (toutes séries). Témoin : mêmes semaines, sans dérive.", "",
    "| Mode | D | Témoin | " + PLAN.tailles.map(tailleTxt).join(" | ") + " |", "|---|---:|---:|" + PLAN.tailles.map(() => "---:").join("|") + "|");
  for (const mode of MODES) for (const D of PLAN.aPosteriori) { const x = F.aPosteriori[mode].tout[String(D)]; L.push("| " + mode + " | " + D + " | " + pc(x.temoin) + " | " + PLAN.tailles.map(a => pc(x[String(a)])).join(" | ") + " |"); }
  L.push("", "## Fausses alertes sur les séries non modifiées", "", "Nouvelles ouvertures d'un épisode de surconsommation, par an de suivi (après les 52 premières semaines comparées). Borne haute : sur des données réelles, une partie de ces alertes sont de vrais changements.", "",
    "| Mode | Groupe | Séries | Années suivies | Alertes | Par an | Hors fermeture de 2020 | Hors 2020 | Médiane par série |", "|---|---|---:|---:|---:|---:|---:|---:|---:|");
  for (const mode of MODES) for (const [g] of GROUPES) { const x = F.faussesAlertes[mode][g]; L.push("| " + mode + " | " + g + " | " + x.series + " | " + nb(Math.round(x.semaines / SEMAINES_AN * 10) / 10) + " | " + x.alertes + " | " + nb(r1(x.parAn)) + " | " + nb(r1(x.horsFermeture)) + " | " + nb(r1(x.hors2020)) + " | " + nb(r1(x.parAnMedianParSerie)) + " |"); }
  L.push("", "## Point de décision", "", "Critères, tous requis pour afficher une phrase sur la page Dérives : C1 à C5 passent ; au moins " + CRITERES.seriesElecMin + " séries d'électricité avec au moins " + CRITERES.debutsMin + " débuts ; pour la taille citée (marche, toutes séries) : détectée dans au moins " + pc(CRITERES.tauxMin) + " des cas en 26 semaines, au moins " + CRITERES.foisTemoin + " fois le taux du témoin, intervalle à 95 % du délai médian large d'au plus " + CRITERES.largeurIcMax + " semaines.", "",
    "Contrôles : " + oui(F.decision.globaux.controles) + " ; couverture : " + oui(F.decision.globaux.couverture) + ".", "", "| Mode | Taille | Détectée ≥ 50 % | ≥ 3 × témoin | IC du délai ≤ 4 sem. | Solide |", "|---|---:|---|---|---|---|");
  for (const mode of MODES) for (const t of F.decision[mode].essais) L.push("| " + mode + " | " + tailleTxt(t.taille) + " | " + oui(t.taux) + " | " + oui(t.foisTemoin) + " | " + oui(t.ic) + " | " + oui(t.solide) + " |");
  L.push("", MODES.map(m => (m === "figee" ? "Référence figée" : "Référence recalée") + " : " + (F.decision[m].taille == null ? "aucune taille ne remplit les critères." : "taille citée " + tailleTxt(F.decision[m].taille) + ".")).join(" "), "");
  if (F.monotonie.length) L.push("## Alertes de cohérence (non bloquantes)", "", ...F.monotonie.map(x => "- " + x), "");
  return L.join("\n");
}
const r1 = v => v == null ? null : Math.round(v * 10) / 10;

/* ---- Vérification de la constante de la page ---- */
function verifierPage() {
  const F = JSON.parse(fs.readFileSync(path.join(RES, "FIABILITE.json"), "utf8")), attendu = pourLaPage(F);
  const src = fs.readFileSync(path.join(RACINE, "idee-13-derives", "module.js"), "utf8"), b = /\/\* FIABILITE-DEBUT \*\/([\s\S]*?)\/\* FIABILITE-FIN \*\//.exec(src);
  const lu = b ? JSON.parse(b[1]) : null;
  if (JSON.stringify(lu) === JSON.stringify(attendu)) { console.log("DRV_FIABILITE conforme à FIABILITE.json" + (attendu ? "" : " (aucune phrase : aucune taille ne remplit les critères)")); return 0; }
  console.log("ÉCART entre DRV_FIABILITE (idee-13-derives/module.js) et FIABILITE.json.\nLu      : " + JSON.stringify(lu) + "\nAttendu : " + JSON.stringify(attendu));
  return 1;
}

async function main() {
  if (process.argv.includes("--verifier")) process.exit(verifierPage());
  const graine = arg("graine", C.GRAINE), choix = arg("batiments"), suffixe = choix ? "-partiel" : "";
  const p1 = await mesurer(graine, choix, true), F = agreger(p1.tout, graine);
  // C3 : une seconde passe avec la même graine redonne le même résultat ; une autre graine change les débuts, pas les conclusions
  const p2 = await mesurer(graine, choix), F2 = agreger(p2.tout, graine), p3 = await mesurer(graine + "-bis", choix), F3 = agreger(p3.tout, graine + "-bis");
  let ecart = 0;
  for (const mode of MODES) for (const forme of PLAN.formes) for (const a of PLAN.tailles) ecart = Math.max(ecart, Math.abs(F.sequentiel[mode].tout[forme][String(a)].taux - F3.sequentiel[mode].tout[forme][String(a)].taux));
  F.controles.C3 = { ok: JSON.stringify(F) === JSON.stringify(F2), autreGraine: graine + "-bis", ecartMaxPoints: r1(ecart * 100),
    memeDecision: MODES.every(m => F.decision[m].taille === F3.decision[m].taille), decisionAutreGraine: { figee: F3.decision.figee.taille, recalee: F3.decision.recalee.taille } };
  F.decision = decider(F);
  const execution = { date: new Date().toISOString().slice(0, 10), secondes: p1.duree, secondesTotal: p1.duree + p2.duree + p3.duree, processus: p1.par };
  fs.writeFileSync(path.join(RES, "FIABILITE" + suffixe + ".json"), JSON.stringify(F, null, 1) + "\n");
  fs.writeFileSync(path.join(RES, "FIABILITE" + suffixe + ".md"), markdown(F, execution));
  const champs = ["id", "categorie", "serie", "energie", "mode", "o", "forme", "a", "detecte", "delai", "temoinDetecte", "temoinDelai"];
  const cas = p1.tout.filter(x => x.type === "cas").map(x => champs.map(k => x[k]).concat([x.aDet && x.aDet.estime, x.aDet && x.aDet.injecte, x.aFin && x.aFin.estime, x.aFin && x.aFin.injecte]).map(v => v == null ? "" : v).join(";"));
  fs.writeFileSync(path.join(RES, "derives-brut" + suffixe + ".jsonl"), p1.tout.map(x => JSON.stringify(x)).join("\n") + "\n");
  fs.writeFileSync(path.join(RES, "derives-cas" + suffixe + ".csv"), [champs.concat(["estimeDetection", "injecteDetection", "estimeFin", "injecteFin"]).join(";"), ...cas].join("\n") + "\n");
  for (const [k, v] of Object.entries(F.controles)) console.log(k, v && v.ok ? "passe" : "ÉCHOUE");
  console.log("Décision :", JSON.stringify({ figee: F.decision.figee.taille, recalee: F.decision.recalee.taille }), "; une passe :", Math.round(p1.duree), "s ; total :", Math.round(execution.secondesTotal), "s");
  console.log("Écrit : labo/resultats/FIABILITE" + suffixe + ".json, FIABILITE" + suffixe + ".md, derives-cas" + suffixe + ".csv");
}
main().catch(e => { console.error(e.stack || e); process.exit(1); });

