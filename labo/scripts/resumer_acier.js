/* Résumé de la seconde validation (aciérie UCI) : labo/resultats/ACIER.md, versionné. Chaque chiffre vient de acier-mesures.jsonl.
   Usage : node labo/scripts/resumer_acier.js */
const fs = require("fs"), path = require("path");
const RES = path.join(__dirname, "..", "resultats");
const L = fs.readFileSync(path.join(RES, "acier-mesures.jsonl"), "utf8").trim().split("\n").map(x => JSON.parse(x));
const un = t => L.find(x => x.type === t), tous = t => L.filter(x => x.type === t);
const fr = (v, d = 1) => v == null || !isFinite(v) ? "–" : v.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ | /g, " ");
const pct = (v, d = 1) => v == null || !isFinite(v) ? "–" : fr(100 * v, d) + " %";
const signe = v => v == null || !isFinite(v) ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "") + fr(100 * Math.abs(v), 1) + " %";
const mwh = wh => fr(wh / 1e6, 1) + " MWh";
const verdict = (e, en) => { const g = en > 0 ? 1 - e / en : 0; return g > 0.1 ? "mieux" : g < -0.1 ? "pire" : "égal"; };
const NOMS = { V0_constante: "Constante (sans facteur)", V1_ouvree: "Semaine ouvrée", V2_ouvree_ferie: "+ Férié", V3_ouvree_ferie_dimanche: "+ Dimanche (référence)",
  V1_ouvree_imposee: "Semaine ouvrée, imposée", V2_ouvree_ferie_imposee: "+ Férié, imposés", V3_ouvree_ferie_dimanche_imposee: "+ Dimanche, imposés", CO2_prescience: "Contre-exemple : CO2 du jour visé" };
const REF = "V3_ouvree_ferie_dimanche";
const out = [];
const t = (tetes, lignes, align) => { out.push("| " + tetes.join(" | ") + " |", "|" + tetes.map((x, i) => (align && align[i] === "l") || i === 0 ? "---" : "---:").join("|") + "|"); for (const l of lignes) out.push("| " + l.join(" | ") + " |"); out.push(""); };
const mes = (v, H) => L.find(x => x.type === "mesure" && x.variante === v && x.H === H);
const HS = [...new Set(tous("mesure").map(x => x.H))].sort((a, b) => a - b);

out.push("# Seconde validation : une aciérie (UCI, 2018)", "", "*Produit par `labo/scripts/resumer_acier.js` à partir de `acier-mesures.jsonl` (`labo/scripts/lancer-acier.sh`). Ne pas modifier à la main. Données : UCI Machine Learning Repository, jeu 851 « Steel Industry Energy Consumption », CC BY 4.0.*", "");
const banc = un("banc");
out.push("Banc : " + banc.reussis + " vérifications réussies, " + banc.echecs + " échec, " + banc.reseau + " appel réseau.", "");

// ---- Partie A ----
out.push("## 1. Ce que fait la page du fichier", "");
const Ab = un("A_brut"), Ac = un("A_complet"), Aj = un("A_jour"), Ap = un("A_page");
out.push("### Le fichier d'origine, au quart d'heure", "", "- " + fr(Ab.lignes, 0) + " dates lues. Blocage : « " + Ab.messages.join(" ; ") + " »", "");
out.push("### Le fichier journalier avec toutes les colonnes d'origine, proposé aux règles de l'intégration", "");
t(["Colonne", "Rôle proposé", "Énergie", "Niveau", "Raison"], Ac.regles.map(r => ["`" + r.col + "`", r.role, r.energie || "", r.niveau || "", r.raison || ""]), ["l", "l", "l", "l", "l"]);
out.push(Ac.messages.length ? "Avertissement : « " + Ac.messages.join(" ; ") + " »" : "Aucun avertissement.", "", "Calage avec cette correspondance :", "");
t(["Consommation", "Points", "Facteurs retenus", "R²", "Erreur type (jour)"], Ac.modeles.map(x => [x.nom, x.n, x.coefs.map(c => c.nom + " (r = " + fr(c.r, 3) + ")").join(", ") || "aucun", fr(x.r2, 4), pct(x.err)]));
out.push("### Le fichier converti (`acier_jour.csv`)", "", "Proposition des règles :", "");
t(["Colonne", "Rôle proposé", "Énergie", "Niveau", "Raison"], Aj.regles.map(r => ["`" + r.col + "`", r.role, r.energie || "", r.niveau || "", r.raison || ""]), ["l", "l", "l", "l", "l"]);
const mr = Aj.modelesRegles[0];
out.push("Calage avec la proposition des règles : facteurs retenus " + mr.coefs.map(c => c.nom).join(", ") + ", R² " + fr(mr.r2, 3) + ", erreur type " + pct(mr.err) + ".", "");
const mp = Aj.modeles[0];
out.push("Correspondance d'une personne : Date → date ; Consommation → Électricité, kWh, Site ; " + Aj.facteurs.join(", ") + " → facteurs ; le reste ignoré. Pas « " + Aj.pas + " », " + Aj.dates + " dates, " + (Aj.bloquants.length ? "blocages : " + Aj.bloquants.join(", ") : "aucun blocage") + ".", "");
t(["Modèle chargé", "Points", "Constante (kWh/jour)", "Coefficients (kWh/jour)", "R²", "Erreur type (jour)", "Valeurs écartées"],
  [[mp.nom, mp.n, fr(mp.c, 1), mp.coefs.map(c => c.nom + " " + (c.b < 0 ? "−" : "+") + fr(Math.abs(c.b), 1)).join(" ; "), fr(mp.r2, 3), pct(mp.err), mp.aberrants]]);
out.push((Aj.messages.length ? "Avertissement affiché : « " + Aj.messages.join(" ; ") + " »" : "Aucun avertissement affiché.")
  + (Aj.avantCorrection ? " Avant la correction de l'intégration du 28 novembre 2026, la page aurait affiché : « " + Aj.avantCorrection.message + " » (écart de " + fr(Aj.ecartJours, 0) + " jours entre la première et la dernière date, dernière période oubliée)." : ""), "");

out.push("### La page Prévision", "", "- Relecture des équations fidèle : " + (Ap.fidele.ok ? "oui" : "non") + " (écart " + fr(Ap.fidele.pire, 0) + ").",
  "- Horizons proposés : " + Ap.horizons.map(x => x.mois + " mois (" + x.n + " jours)" + (x.motif ? " refusé : " + x.motif : "")).join(", ") + ".");
for (const r of Ap.retros) {
  out.push("- Test rétrospectif demandé à " + r.nVoulu + " jours : " + (r.possible ? "possible, **" + r.origines + " origines** (" + r.dates[0] + " → " + r.dates[r.dates.length - 1] + "), échéance " + r.n + " jours, " + r.nPaires + " paires, jours testés du " + r.de + " au " + r.a
    + " ; erreur " + pct(r.global.erreur) + ", naïve de la page " + pct(r.global.erreurNaive) + ", biais " + signe(r.global.biais) + ", couverture " + pct(r.global.couverture) + ", fourchette recalibrée sur " + pct(r.partRecal) + " des périodes, « un an plus tôt » utilisé " + r.nAn1 + " fois" : "impossible (" + r.origines + " origines)") + ".");
}
out.push("- Poids d'historique des seuls jours qui précèdent une cible de k jours dans la fenêtre de ± 10 jours (seuil `PREV.minPoids` = 1,4) : " + Ap.poidsFenetre.map(x => "k = " + x.k + " : " + fr(x.poids, 2)).join(" ; ") + ".");
const pv = Ap.prevision;
out.push("- Prévision du " + pv.premier + " au " + pv.dernier + " (horizon " + pv.horizon + " jours affiché) : 3 mois " + mwh(pv.tot3.central) + " (" + mwh(pv.tot3.bas) + " à " + mwh(pv.tot3.haut) + ")"
  + (pv.att ? " ; atterrissage " + pv.att.lib + " " + mwh(pv.att.central) + " (" + mwh(pv.att.bas) + " à " + mwh(pv.att.haut) + "), " + pv.att.nReel + " jour de réel" : "") + " ; σ du modèle " + pct(pv.sigma) + " ; λ de la fourchette entre " + fr(Math.min(...pv.lambdas.filter(x => x != null)), 2) + " et " + fr(Math.max(...pv.lambdas.filter(x => x != null)), 2) + ". Aucun réel 2019 dans le fichier : non vérifiable.");
out.push("- Réponse de la page : « " + Ap.constat.replace(/\.(?=\S)/g, ". ") + " »");
out.push("- Vue d'ensemble : « " + Ap.accueil.titre + " » ; « " + Ap.accueil.sous + " » (écart calculé " + Ap.accueil.pct.toExponential(1).replace(".", ",") + ", réel " + mwh(Ap.accueil.reel) + ", référence " + mwh(Ap.accueil.ref) + ").", "");

// ---- Contrôles ----
out.push("## 2. Contrôles du laboratoire", "");
const ca = L.find(x => x.type === "controle" && x.nom === "calage"), re = L.find(x => x.type === "controle" && x.nom === "recalage"), nv = un("B_naive"), abr = un("B_aberrants");
t(["Contrôle", "Résultat"], [
  ["Calage du laboratoire sur les 365 jours = modèle chargé par l'intégration", "écart relatif maximal " + fr(ca.pire, 0) + ", mêmes facteurs (" + ca.facteurs.join(", ") + "), erreur type identique (" + pct(ca.errLabo) + ")"],
  ["Recalage du laboratoire = `prevRecaler` à " + re.n + " origines réparties", "écart relatif maximal " + fr(re.pire, 0) + ", erreur " + (re.errEgal ? "identique" : "différente")],
  ["Naïve de la page : « un an plus tôt »", nv.an1 + " fois sur " + fr(nv.n, 0) + " (cibles des 3 derniers jours de l'année, comparées aux premiers jours de janvier), sinon dernière valeur ; hors de ces jours : " + nv.an1Hors],
  ["Relevés aberrants écartés par la page", String(abr.n)]], ["l", "l"]);

// ---- Partie B ----
out.push("## 3. Protocole strict, variante de référence (Semaine ouvrée, Férié, Dimanche ; sélection de l'intégration)", "",
  "Une origine par jour depuis le 56e ; pour l'horizon H, les origines qui laissent H jours de réel derrière elles ; toutes les échéances de 1 à H jours. Fourchette « modèle » : c ± z·σ·c ; « conforme » : demi-largeurs × λ de `prevLambdas` (les autres périodes gardent celle du modèle). Naïve de la page : `prevNaive` ; naïve hebdomadaire : même jour de la semaine, dernière semaine connue. Verdict : règle de 10 % de la page.", "");
t(["Horizon", "Origines", "Paires", "WAPE", "MAPE", "Biais", "Couverture modèle", "Couverture conforme", "Recalibrée", "Largeur ÷ réel (modèle / conforme)", "Winkler ÷ réel (modèle / conforme)", "WAPE naïve page", "WAPE naïve hebdo", "Verdict / page", "Verdict / hebdo"],
  HS.map(H => { const x = mes(REF, H), g = x.acc.tout; return [H + " j", x.origines, fr(x.nPaires, 0), pct(g.abs / g.reel), pct(g.ape / g.n), signe(g.signe / g.reel), pct(g.dansM / g.n), pct(g.dansC / g.n), pct(g.recal / g.n),
    pct(g.largM / g.reel, 0) + " / " + pct(g.largC / g.reel, 0), pct(g.isM / g.reel, 0) + " / " + pct(g.isC / g.reel, 0), pct(g.absN1 / g.reel), pct(g.absN2 / g.reel), verdict(g.abs, g.absN1), verdict(g.abs, g.absN2)]; }));
out.push("Origines : " + HS.map(H => { const x = mes(REF, H); return H + " j du " + x.de + " au " + x.a; }).join(" ; ") + ".", "");

out.push("### Par type de jour visé", "");
const types = [["ouvre", "Jour ouvré"], ["weekend", "Samedi ou dimanche"], ["ferie", "Férié"]];
t(["Horizon", ...types.flatMap(([, n]) => [n + " : paires", "WAPE", "biais", "couverture conforme", "WAPE naïve hebdo"])],
  HS.map(H => { const x = mes(REF, H); return [H + " j", ...types.flatMap(([k]) => { const g = x.acc[k]; return g ? [fr(g.n, 0), pct(g.abs / g.reel), signe(g.signe / g.reel), pct(g.dansC / g.n), pct(g.absN2 / g.reel)] : ["0", "–", "–", "–", "–"]; })]; }));
const Hmax = HS[HS.length - 1], xm = mes(REF, Hmax);
out.push("### Par échéance (horizon " + Hmax + " jours)", "");
t(["Échéance", "Paires", "WAPE", "Biais", "Couverture conforme", "WAPE naïve hebdo"], Object.keys(xm.acc).filter(k => /^k\d/.test(k)).sort().map(k => { const g = xm.acc[k], [a, b] = k.slice(1).split("_").map(Number); return [a + "–" + b + " j", fr(g.n, 0), pct(g.abs / g.reel), signe(g.signe / g.reel), pct(g.dansC / g.n), pct(g.absN2 / g.reel)]; }));
const x7 = mes(REF, HS[0]);
out.push("### Par mois visé (horizon " + HS[0] + " jours)", "");
t(["Mois", "Paires", "WAPE", "Biais", "Couverture conforme", "WAPE naïve hebdo"], Object.keys(x7.acc).filter(k => /^m\d/.test(k)).sort().map(k => { const g = x7.acc[k]; return [k.slice(1), fr(g.n, 0), pct(g.abs / g.reel), signe(g.signe / g.reel), pct(g.dansC / g.n), pct(g.absN2 / g.reel)]; }));

out.push("### Agrégé par semaine ISO (origines tombant un dimanche ; bornes de la semaine = somme des bornes des jours)", "");
t(["Horizon", "Origines", "Semaines", "WAPE", "Biais", "Couverture modèle", "Couverture conforme", "WAPE naïve hebdo (semaine précédente)", "WAPE naïve page"],
  HS.map(H => { const s = mes(REF, H).sem; return [H + " j", s.origines, s.n, pct(s.abs / s.reel), signe(s.signe / s.reel), pct(s.dansM / s.n), pct(s.dansC / s.n), pct(s.absN2 / s.reel), pct(s.absN1 / s.reel)]; }));

out.push("## 4. Variantes (un élément changé à la fois)", "");
for (const H of HS) {
  out.push("### Horizon " + H + " jours", "");
  t(["Variante", "Facteurs retenus (part des origines)", "WAPE", "MAPE", "Biais", "Couverture modèle", "Couverture conforme", "Winkler ÷ réel (conforme)", "Verdict / naïve hebdo"],
    tous("mesure").filter(x => x.H === H).map(x => { const g = x.acc.tout; return [NOMS[x.variante] || x.variante, Object.entries(x.choix).map(([k, v]) => k + " " + pct(v, 0)).join(", ") || "aucun",
      pct(g.abs / g.reel), pct(g.ape / g.n), signe(g.signe / g.reel), pct(g.dansM / g.n), pct(g.dansC / g.n), pct(g.isC / g.reel, 0), x.contreExemple ? "(fuite)" : verdict(g.abs, g.absN2)]; }), ["l", "l"]);
}

const lp = un("logique_page");
if (lp) {
  out.push("## 5. La logique de la page au pas journalier (échéances 1 à " + lp.k + " jours, " + lp.origines + " origines)", "",
    "`prevPrevoir` avec le modèle recalé par `prevRecaler` : les facteurs du jour visé sont la moyenne pondérée de ceux des jours voisins du calendrier (± 10 jours) déjà connus, et non ceux du jour visé. Comparée au protocole strict (mêmes origines, mêmes jours).", "");
  t(["Jours visés", "Paires", "WAPE page", "Biais page", "Couverture page", "WAPE strict", "Biais strict", "Couverture strict (modèle)"],
    [["tout", "Tout"], ["ouvre", "Jour ouvré"], ["weekend", "Samedi ou dimanche"], ["ferie", "Férié"]].filter(([k]) => lp.acc[k]).map(([k, n]) => { const g = lp.acc[k]; return [n, fr(g.n, 0), pct(g.absP / g.reel), signe(g.signeP / g.reel), pct(g.dansP / g.n), pct(g.absS / g.reel), signe(g.signeS / g.reel), pct(g.dansS / g.n)]; }));
}
fs.writeFileSync(path.join(RES, "ACIER.md"), out.join("\n"));
console.log("labo/resultats/ACIER.md écrit");
