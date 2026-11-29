/* Tests du module Carbone (idee-17-carbone). Banc : node outillage/banc.js assemble.js idee-17-carbone/test.js */
const proche = (x, y, tol) => x != null && y != null && Math.abs(x - y) <= (tol == null ? 1e-9 : tol) * Math.max(1, Math.abs(y));

/* ---- 1. Intégrité de la table des facteurs ---- */
verifier(Array.isArray(CB_FACTEURS) && CB_FACTEURS.length >= 30, "table : " + CB_FACTEURS.length + " facteurs");
verifier(CB_FACTEURS.every(f => f.pays && f.energie && Number.isInteger(f.annee) && typeof f.valeur === "number" && isFinite(f.valeur) && f.valeur >= 0 && f.unite === "kgCO2e/kWh"
  && typeof f.source === "string" && f.source.length > 10 && /^https:\/\//.test(f.url) && /^\d{4}-\d{2}-\d{2}$/.test(f.lu)), "table : pays, énergie, année entière, valeur ≥ 0, unité, source, adresse https, date de lecture");
verifier(!CB_FACTEURS.some(f => /residuel|résiduel/i.test(f.poste + f.source) && !f.source), "table : aucun mix résiduel sans source");
verifier(!CB_FACTEURS.some(f => /residuel/i.test(f.poste)), "table : aucun mix résiduel par défaut (aucune source lisible en page web)");
{ const groupes = new Map();
  for (const f of CB_FACTEURS) { const k = f.energie + "|" + f.annee + "|" + f.base; if (!groupes.has(k)) groupes.set(k, {}); groupes.get(k)[f.poste] = f.valeur; }
  const ko = [...groupes].filter(([k, g]) => g.total == null || g.combustion == null || Math.abs(g.combustion + (g.amont || 0) + (g.pertes || 0) - g.total) > 1e-3).map(x => x[0]);
  verifier(!ko.length, "table : combustion + amont + pertes = total à 1e-3 près pour chaque fiche" + (ko.length ? " (écarts : " + ko.join(", ") + ")" : "")); }
verifier(CB_FACTEURS.filter(f => f.energie === "electricite" && f.poste === "combustion").map(f => f.annee).join() === "2019,2020,2021,2022,2023,2024", "table : électricité France 2019 à 2024, poste combustion");
verifier(CB_FACTEURS.find(f => f.id === 43273 && f.poste === "combustion").valeur === 0.0394 && CB_FACTEURS.find(f => f.id === 43273 && f.poste === "pertes").valeur === 0.0053, "table : 43273, combustion 0,0394 et pertes 0,0053 (0,0394 + 0,0133 + 0,0053 = 0,058)");
verifier(CB_FACTEURS.every(f => f.scope === (f.poste === "combustion" ? (f.energie === "electricite" ? 2 : 1) : f.poste === "total" ? null : 3)), "table : combustion en Scope 1 ou 2, amont et pertes en Scope 3");
{ const s37133 = CB_FACTEURS.find(f => f.id === 37133 && f.poste === "combustion").source, s43642 = CB_FACTEURS.find(f => f.id === 43642 && f.poste === "combustion").source;
  verifier(/poste « Combustion »/.test(s37133) && !/centrale/.test(s37133) && /poste « Combustion à la centrale »/.test(s43642), "source : poste « Combustion » pour le gaz (37133), « Combustion à la centrale » pour l'électricité (43642)");
  verifier(CB_FACTEURS.filter(f => f.poste === "combustion" && f.energie !== "electricite").every(f => /poste « Combustion »/.test(f.source)) && CB_FACTEURS.filter(f => f.poste === "pertes").every(f => /poste « Transport et distribution »/.test(f.source)), "source : poste « Combustion » pour chaque combustible, « Transport et distribution » pour les pertes (champ Type_poste)");
  const LG = LANGUE; LANGUE = "en";
  const en = cbSourceTexte(cbFacteur("gaz", 2022, { base: "PCS" })), enEl = cbSourceTexte(cbFacteur("electricite", 2024, { pays: "FR" }));
  LANGUE = LG;
  verifier(/post “combustion”/.test(en) && !/power-plant/.test(en) && /GCV/.test(en) && /post “power-plant combustion”/.test(enEl), "source (en) : “combustion” pour le gaz, “power-plant combustion” pour l'électricité"); }
verifier(CB_GO_DEFAUT.valeur === 0 && /GHG Protocol/.test(CB_GO_DEFAUT.source) && /^https:/.test(CB_GO_DEFAUT.url), "garanties d'origine : 0 par défaut, source GHG Protocol");

/* ---- 2. Classement ---- */
verifier(cbClasser("Electricité").scope === 2 && cbClasser("Électricité").scope === 2 && cbClasser("Electricity").scope === 2, "classement : électricité en Scope 2");
verifier(["Gaz", "Gas", "Natural gas", "Gaz naturel", "Fioul domestique", "Propane", "GPL"].every(e => cbClasser(e) && cbClasser(e).scope === 1), "classement : gaz, fioul, propane en Scope 1");
verifier(cbClasser("Gaz").cle === "gaz" && cbClasser("Fioul domestique").cle === "fioul" && cbClasser("Propane").cle === "propane" && cbClasser("GPL").cle === "propane", "classement : clés de la table");
verifier(["Vapeur", "Chaleur", "Heat", "Steam"].every(e => cbClasser(e).scope === 2 && cbClasser(e).cle === "chaleur" && cbFacteur("chaleur", 2023) === null), "classement : chaleur et vapeur en Scope 2, sans facteur par défaut");
verifier(cbClasser("Eau") === null && cbClasser("") === null, "classement : eau non classée");

/* ---- 3. Facteur daté ---- */
const f23 = CB_FACTEURS.find(f => f.id === 43273 && f.poste === "combustion").valeur, f24 = CB_FACTEURS.find(f => f.id === 43642 && f.poste === "combustion").valeur;
{ const a = cbFacteur("electricite", 2023, { pays: "FR" }), b = cbFacteur("electricite", 2026, { pays: "FR" }), c = cbFacteur("electricite", 2010, { pays: "FR" });
  verifier(a.valeur === 0.0394 && a.anneeSource === 2023 && a.repli === false && /43273/.test(a.source), "facteur 2023 : 0,0394 (43273, combustion), sans repli");
  verifier(b.anneeSource === 2024 && b.repli === true && b.valeur === f24, "facteur 2026 : dernière année de la table (2024), repli");
  verifier(c.anneeSource === 2019 && c.repli === true, "facteur 2010 : première année de la table (2019), repli");
  verifier(cbFacteur("electricite", 2023, { pays: "autre" }) === null, "facteur : aucun facteur par défaut pour un autre pays");
  verifier(cbFacteur("gaz", 2023, { base: "PCS" }).valeur === 0.181 && cbFacteur("gaz", 2023, { base: "PCI" }).valeur === 0.201 && cbFacteur("gaz", 2023, { base: "PCS", poste: "amont" }).valeur === 0.0344, "facteur gaz : 0,181 PCS, 0,201 PCI, amont 0,0344"); }

/* ---- 4. Calculs sur des séries fabriquées ---- */
const m0 = etat.modele, garde = JSON.stringify(cbSaisie);
const jour = (a, mo, j) => Date.UTC(a, mo - 1, j);
/* Modèle fabriqué : deux dates en 2023, une en 2024 ; énergie et consommations en Wh au choix. */
function fabrique(energie, wh) {
  const dates = [jour(2023, 3, 1), jour(2023, 9, 1), jour(2024, 5, 1)];
  const sr = { nom: "Compteur test", energie, niveau: "Site", groupe: "site", conso: wh, ref: wh.map(() => null), nbPoints: 3, pas: "week" };
  return { dates, series: [sr], energies: [energie], facteurs: [], debut: dates[0], fin: dates[2], sr };
}
function avec(m, f) { const ancien = etat.modele; etat.modele = m; try { return f(); } finally { etat.modele = ancien; } }
cbSaisie = cbDefaut();
{ const M = fabrique("Electricité", [400e3, 600e3, 2000e3]);
  const r = avec(M, () => cbEmissionsSerie(M.sr, M.debut, M.fin));
  verifier(proche(r.lb, 1000 * f23 + 2000 * f24, 1e-12) && r.kWh === 3000, "émissions : 1 000 kWh en 2023 et 2 000 kWh en 2024 → 1 000 × f2023 + 2 000 × f2024 (" + nf(r.lb, 3) + " kg)");
  verifier(r.motifs.has("reseau") && proche(r.mb, r.lb, 1e-12), "émissions : marché = localisation sans garantie ni mix résiduel, motif « réseau »");
  const B = avec(M, () => cbBilan(M, M.debut, M.fin));
  verifier(proche(B.scope2lb, r.lb, 1e-12) && B.scope1 === null && B.avertissements.some(t => /mix résiduel non renseigné/.test(t)), "bilan : Scope 2 localisation, pas de Scope 1, avertissement du mix résiduel"); }
{ const M = fabrique("Electricité", [1e9, 0, 0]), mb = () => avec(M, () => cbBilan(M, M.debut, M.fin)), E = "Electricité";
  cbPoser(E, "partGo", "100"); verifier(mb().scope2mb === 0, "marché : 100 % de garanties d'origine à 0 → 0 kg");
  cbPoser(E, "partGo", "40"); cbPoser(E, "residuel", "0,5", 2023); verifier(proche(mb().scope2mb, 300000), "marché : 40 % de garanties, mix résiduel 0,5 → 300 000 kg");
  cbPoser(E, "feFournisseur", "0.03"); verifier(proche(mb().scope2mb, 18000), "marché : 40 %, fournisseur 0,03 et résiduel 0,5 → 18 000 kg (le fournisseur prime)");
  cbPoser(E, "feFournisseur", ""); cbPoser(E, "residuel", "", 2023);
  const B = mb(); verifier(proche(B.scope2mb, 600000 * f23) && /facteur moyen du réseau/.test(B.parEnergie[0].motifMb), "marché : 40 %, ni fournisseur ni résiduel → 600 000 × f2023, motif « facteur moyen du réseau »");
  cbPoser(E, "partGo", "-5"); verifier(cbSaisie.energies[E].partGo === 0, "part −5 → 0");
  cbPoser(E, "partGo", "120"); verifier(cbSaisie.energies[E].partGo === 100, "part 120 → 100");
  verifier(cbPoser(E, "partGo", "beaucoup") === false && cbSaisie.energies[E].partGo === 100, "texte non numérique ignoré");
  verifier(cbPoser(E, "feGo", "-1") === false && cbSaisie.energies[E].feGo === undefined, "facteur négatif ignoré"); }
cbSaisie = cbDefaut();
{ const M = fabrique("Gaz", [1e9, 0, 0]), B = () => avec(M, () => cbBilan(M, M.debut, M.fin));
  verifier(proche(B().scope1, 181000) && proche(B().amont, 34400) && B().scope2lb === null, "Scope 1 gaz : 1 000 000 kWh PCS → 181 000 kg ; amont à part : 34 400 kg");
  cbSaisie.gazBase = "PCI"; cbEcrire(); verifier(proche(B().scope1, 201000), "Scope 1 gaz : déclaré en PCI → 201 000 kg");
  verifier(B().avertissements.some(t => /facteur 2022 \(dernière valeur publiée\) appliqué à 2023/.test(t)), "Scope 1 gaz : repli sur la fiche 2022 signalé");
  cbSaisie = cbDefaut(); cbPoser("Gaz", "fe1", "0.2"); verifier(proche(B().scope1, 200000) && !B().avertissements.some(t => /dernière valeur/.test(t)), "Scope 1 gaz : facteur saisi 0,2 → 200 000 kg, sans repli"); }
cbSaisie = cbDefaut();
{ const M = fabrique("Eau", [1e6, 1e6, 1e6]), B = avec(M, () => cbBilan(M, M.debut, M.fin));
  verifier(B.scope1 === null && B.scope2lb === null && B.avertissements.some(t => /non classée/.test(t)), "énergie non classée : hors des totaux, avertissement"); }

/* ---- 5. Classeur réel : période entière, recalcul indépendant par année ---- */
cbSaisie = cbDefaut(); cbEcrire();
{ const m = etat.modele, parAn = (energie) => { const o = {}; for (const sr of m.series.filter(x => x.groupe === "site" && x.energie === energie)) { const ab = typeof periodesAberrantes === "function" ? periodesAberrantes(sr) : new Set();
      m.dates.forEach((t, j) => { if (t >= m.debut && t <= m.fin && sr.conso[j] != null && !ab.has(j)) { const y = new Date(t).getUTCFullYear(); o[y] = (o[y] || 0) + sr.conso[j]; } }); } return o; };
  const G = parAn("Gaz"), El = parAn("Electricité"), B = cbBilan(m, m.debut, m.fin);
  verifier(proche(G[2023], 4577685000, 1e-9) && proche(G[2024], 5155485237.085, 1e-9) && proche(El[2023], 5629683850.833, 1e-9) && proche(El[2024], 5626547360.5, 1e-9), "classeur : consommations Site par année conformes au relevé du plan");
  verifier(proche(B.scope1, (G[2023] + G[2024]) / 1000 * 0.181, 1e-9) && proche(B.scope1, 1761703.8, 1e-6), "classeur : Scope 1 = (gaz 2023 + 2024) × 0,181 = " + fmtCO2(B.scope1));
  verifier(proche(B.scope2lb, El[2023] / 1000 * f23 + El[2024] / 1000 * f24, 1e-9), "classeur : Scope 2 localisation = kWh 2023 × f2023 + kWh 2024 × f2024 = " + fmtCO2(B.scope2lb));
  verifier(proche(B.scope2mb, B.scope2lb, 1e-12) && B.complet.scope2lb && B.complet.scope1, "classeur : marché = localisation par défaut ; totaux complets"); }

/* ---- 6. Dérives en CO2e : une seule convention, celle des autres montants de dérive (co2De, facteur de valorisation, amont compris) ---- */
{ const D = derives(), eps = ["Electricité", "Gaz"].map(en => D.episodes.find(e => e.energie === en)).filter(Boolean);
  verifier(eps.length === 2 && eps.every(ep => { const sp = cbDetailCo2(ep), fe = valoDe(ep.energie).fe;
    return sp && sp.textContent === fmtCO2(ep.ecart / 1000 * fe, true) && sp.textContent === fmtCO2(veiEnjeu(ep, { critere: "cout" }).co2, true) && /amont compris/.test(sp.getAttribute("title")); }),
    "dérive : CO₂e de l'écart = écart × facteur de valorisation (0,0461 électricité, 0,215 gaz), le même que la Veille ; titre « amont compris »");
  const x = { ep: eps[0], whMois: 1e6, co2Mois: co2De(eps[0].energie, 1e6) }, sp = cbSousLigneCo2(x);
  verifier(sp && sp.textContent === fmtCO2(46.1) + " / mois" && /facteur de valorisation/.test(sp.getAttribute("title")), "dérive en cours : 1 MWh d'électricité par mois → " + fmtCO2(46.1) + " / mois (facteur de valorisation 0,0461)");
  verifier(cbSousLigneCo2({ ep: eps[0], whMois: 1e6, co2Mois: null }) === null, "dérive en cours sans facteur de valorisation : pas de CO₂e"); }
cbSaisie = JSON.parse(garde); cbEcrire();

/* ---- 7. Hypothèses carbone dans « Coût et carbone : hypothèses » (page Dérives) ---- */
const rendu = (id, l) => { LANGUE = l || "fr"; CACHE_TR.clear(); cacheDerives = null; etat.onglet = id; rendre(); return document.getElementById("app"); };
const parAria = (n, re) => trouver(n, x => (x.tagName === "INPUT" || x.tagName === "SELECT") && re.test(x.getAttribute("aria-label") || ""));
const changer = (champ, v) => { champ.value = String(v); champ.dispatchEvent({ type: "change", target: champ, currentTarget: champ }); };
cbSaisie = cbDefaut(); cbEcrire();
{ const m = etat.modele, W = cbFenetre(m);
  let app_ = rendu("derives"), bloc = trouver(app_, n => n.classList.contains("cb-hypotheses"))[0];
  verifier(bloc && bloc.parentNode && trouver(bloc.parentNode.parentNode, n => n.tagName === "H2" && /Coût et carbone : hypothèses/.test(n.textContent)).length === 1, "hypothèses : bloc carbone dans la carte « Coût et carbone : hypothèses »");
  const t = texteDe(bloc);
  verifier(/Pays du site/.test(t) && /Gaz relevé en/.test(t) && /Facteurs par année/.test(t) && /Scope 1/.test(t) && /Scope 2/.test(t), "hypothèses : pays, PCS/PCI, facteurs par année, Scope 1 et 2");
  verifier(/Scope 1 0,181 \+ amont 0,0344 = 0,215 kgCO₂e\/kWh/.test(t) && /facteur de valorisation des écarts, amont compris : 0,215/.test(t), "hypothèses : rapprochement 0,181 + 0,0344 = 0,215, facteur de valorisation amont compris");
  verifier(/Scope 2 0,035 \+ amont 0,0131 \+ pertes 0,0038 = 0,0519/.test(t), "hypothèses : rapprochement électricité 2024 (combustion + amont + pertes)");
  verifier(/Les montants en CO₂e des dérives \(à côté des euros, tuiles, Veille, fiches\) multiplient l'écart par le facteur de valorisation ci-dessus, amont compris/.test(t), "hypothèses : la note dit la convention des CO₂e de dérive (facteur de valorisation, amont compris)");
  const loc = parAria(bloc, /^Facteur de localisation Electricité 2023$/)[0];
  verifier(loc && loc.value === "0,0394" && loc.getAttribute("inputmode") === "decimal", "hypothèses : facteur de localisation 2023 pré-rempli (0,0394), virgule acceptée");
  verifier(trouver(app_, n => n.tagName === "INPUT" && n.attrs.type === "number").length === 2 * etat.modele.energies.length, "hypothèses : les champs de prix et de facteur d'origine restent les seuls champs « number » de la page");
  verifier(trouver(bloc, n => n.tagName === "INPUT").every(n => (n.getAttribute("aria-label") || "").length > 5), "hypothèses : chaque champ a un aria-label");
  const part = parAria(bloc, /^Part couverte par des garanties d'origine Electricité$/)[0], avant = cbBilan(m, W.de, W.a).scope2mb;
  changer(part, 40);
  const apres = cbBilan(m, W.de, W.a);
  verifier(cbSaisie.energies["Electricité"].partGo === 40 && proche(apres.scope2mb, 0.6 * apres.scope2lb, 1e-9) && proche(avant, apres.scope2lb, 1e-9), "hypothèses : part 40 % → saisie mise à jour, marché = 60 % de la localisation");
  verifier(/"partGo":40/.test(localStorage.getItem(CB_CLE) || ""), "hypothèses : réglages écrits dans " + CB_CLE);
  etat.figee = "01/01/2026"; const stock_ = localStorage.getItem(CB_CLE);
  app_ = rendu("derives"); changer(parAria(app_, /^Facteur fournisseur Electricité$/)[0], "0,05");
  verifier(cbSaisie.energies["Electricité"].feFournisseur === 0.05 && localStorage.getItem(CB_CLE) === stock_, "copie figée : la saisie compte, rien n'est écrit");
  etat.figee = null;
  app_ = rendu("derives"); changer(parAria(app_, /^Mix résiduel Electricité 2024$/)[0], "abc");
  verifier(cbSaisie.energies["Electricité"].residuel["2024"] === undefined, "hypothèses : texte non numérique ignoré");
  app_ = rendu("derives"); changer(parAria(app_, /^Facteur de combustion Gaz$/)[0], "-2");
  verifier(cbSaisie.energies["Gaz"] === undefined, "hypothèses : facteur négatif ignoré");
  app_ = rendu("derives");
  const raz = trouver(app_, n => n.tagName === "BUTTON" && n.textContent === "Rétablir les valeurs carbone par défaut")[0];
  verifier(raz, "hypothèses : bouton « Rétablir les valeurs carbone par défaut »");
  if (raz) cliquer(raz);
  verifier(cbEstDefaut() && localStorage.getItem(CB_CLE) === null && !trouver(document.getElementById("app"), n => n.tagName === "BUTTON" && /Rétablir les valeurs carbone/.test(n.textContent)).length, "hypothèses : valeurs par défaut rétablies, clé effacée");
  app_ = rendu("derives", "en"); const te = texteDe(trouver(app_, n => n.classList.contains("cb-hypotheses"))[0]);
  verifier(/Carbon under the GHG Protocol/.test(te) && /Site country/.test(te) && /Factors by year/.test(te) && !/(Facteur|Pays du site|garanties d'origine|non renseigné|Rétablir|identifiant|poste|validité|Année|Par défaut| lu le )/.test(te), "hypothèses (en) : traduites, sans texte français résiduel");
  rendu("derives", "fr"); }

/* ---- 8. Vue d'ensemble : carte côte à côte et CO2e des dérives en cours ---- */
cbSaisie = cbDefaut(); cbEcrire();
for (const l of ["fr", "en"]) {
  const m = etat.modele, W = cbFenetre(m), B = cbBilan(m, W.de, W.a), app_ = rendu("ensemble", l);
  const trois = trouver(app_, n => n.classList.contains("acc-trois"))[0], carte_ = trouver(app_, n => n.classList.contains("cb-bilan"))[0];
  verifier(trois && carte_ && trois.parentNode.children[trois.parentNode.children.indexOf(trois) + 1] === carte_, "vue d'ensemble (" + l + ") : la carte carbone suit les trois chiffres de tête");
  const t = texteDe(carte_);
  verifier(/Scope 1/.test(t) && /Scope 2/.test(t) && (l === "fr" ? /localisation/.test(t) && /marché/.test(t) : /location-based/.test(t) && /market-based/.test(t)), "vue d'ensemble (" + l + ") : Scope 1, Scope 2 localisation et marché");
  verifier(t.includes(fmtCO2(B.scope1)) && t.includes(fmtCO2(B.scope2lb)) && t.includes(fmtCO2(B.scope2mb)) && t.includes(fmtCO2(B.amont)), "vue d'ensemble (" + l + ") : chiffres de cbBilan sur la fenêtre de accBilan (" + fmtCO2(B.scope1) + ", " + fmtCO2(B.scope2lb) + ", " + fmtCO2(B.scope2mb) + ")");
  verifier(W.de === accBilan(m).de && W.a === m.fin, "vue d'ensemble (" + l + ") : même fenêtre que l'écart à la référence");
  verifier(l === "fr" ? /mix résiduel non renseigné/.test(t) && /dernière valeur publiée/.test(t) : /residual mix not provided/.test(t) && /latest published value/.test(t), "vue d'ensemble (" + l + ") : avertissements visibles (mix résiduel, repli d'année du gaz)");
  verifier(l === "en" ? !/(Émissions|combustibles|approche|réseau|Voir et modifier|dernière valeur|Hors Scopes)/.test(t) : true, "vue d'ensemble (" + l + ") : carte sans texte français résiduel");
  const td = trouver(app_, n => n.tagName === "TD" && /^(Coût \/ mois|Cost \/ month)$/.test(n.getAttribute("data-lib") || "")), d = accDerives();
  verifier(td.length === d.liste.length && td.length > 0 && d.liste.every((x, k) => proche(x.co2Mois, x.whMois / 1000 * valoDe(x.ep.energie).fe, 1e-12) && td[k].textContent.includes(fmtCO2(x.co2Mois) + (l === "fr" ? " / mois" : " / month"))), "vue d'ensemble (" + l + ") : CO₂e par mois sous les euros des " + td.length + " dérives en cours = kWh par mois × facteur de valorisation");
  verifier(l === "fr" ? /gardent le facteur de valorisation des écarts : un seul par énergie, amont compris\. Ils ne s'additionnent pas aux Scopes 1 et 2/.test(t) : /keep the drift valuation factor: one per energy, upstream included\. They do not add up to Scopes 1 and 2/.test(t), "vue d'ensemble (" + l + ") : la carte dit la convention des CO₂e de dérive (facteur de valorisation, amont compris)");
  const lien = trouver(carte_, n => n.tagName === "BUTTON" && /hypothèses carbone|carbon assumptions/.test(n.textContent))[0];
  cliquer(lien);
  verifier(etat.onglet === "derives" && REPLIS_OUVERTS.has("drv-valo"), "vue d'ensemble (" + l + ") : le lien ouvre les hypothèses (page Dérives, repli ouvert)");
}
rendu("ensemble", "fr");
/* ---- 8a. Autre pays : amont électricité inconnu, total amont marqué incomplet ---- */
cbSaisie = cbDefaut(); cbSaisie.pays = "autre"; cbEcrire();
{ const m = etat.modele, W = cbFenetre(m), B = cbBilan(m, W.de, W.a), am = trouver(rendu("ensemble", "fr"), n => n.classList.contains("cb-amont"))[0];
  verifier(B.amont != null && B.complet.amont === false && am && /\(total incomplet\)\.$/.test(am.textContent), "autre pays : amont de l'électricité inconnu, « (total incomplet) » après l'amont et les pertes");
  const ame = trouver(rendu("ensemble", "en"), n => n.classList.contains("cb-amont"))[0];
  verifier(ame && /\(incomplete total\)\.$/.test(ame.textContent), "autre pays (en) : « (incomplete total) » après l'amont et les pertes"); }
cbSaisie = cbDefaut(); cbEcrire();
{ const am = trouver(rendu("ensemble", "fr"), n => n.classList.contains("cb-amont"))[0];
  verifier(am && !/incomplet/.test(am.textContent), "France : amont complet, sans marque « incomplet »"); }
/* Garanties d'origine : le 0 par défaut est cité sur la page ; un repli « Facteurs par année » par énergie. */
{ const b = trouver(rendu("derives", "fr"), n => n.classList.contains("cb-hypotheses"))[0], t = texteDe(b);
  verifier(/Facteur des garanties d'origine par défaut : 0 kgCO₂e\/kWh \(GHG Protocol, Scope 2 Guidance \(2015\), approche marché/.test(t) && !/chapitre/.test(t + CB_GO_DEFAUT.source), "garanties d'origine : facteur 0 par défaut cité sur la page, sans numéro de chapitre non vérifié");
  const te = texteDe(trouver(rendu("derives", "en"), n => n.classList.contains("cb-hypotheses"))[0]);
  verifier(/Default guarantee of origin factor: 0 kgCO₂e\/kWh \(GHG Protocol, Scope 2 Guidance \(2015\), market-based method/.test(te), "garanties d'origine (en) : facteur par défaut cité");
  const ds = trouver(b, n => n.tagName === "DETAILS" && /Facteurs par année/.test(n.textContent));
  verifier(ds.length >= 1 && ds.length === etat.modele.energies.filter(e => cbClasser(e) && cbClasser(e).scope === 2).length, "un repli « Facteurs par année » par énergie de Scope 2");
  const ouvert = d => d.open === true || (d.attrs.open != null && d.attrs.open !== false && d.attrs.open !== "false");
  const repliEl = () => trouver(rendu("derives", "fr"), n => n.tagName === "DETAILS" && n.children[0] && n.children[0].textContent === "Facteurs par année")[0];
  REPLIS_OUVERTS.add("cb-annees-Chaleur"); const fermeEl = repliEl(); REPLIS_OUVERTS.delete("cb-annees-Chaleur");
  REPLIS_OUVERTS.add("cb-annees-Electricité"); const ouvertEl = repliEl(); REPLIS_OUVERTS.delete("cb-annees-Electricité");
  verifier(fermeEl && !ouvert(fermeEl) && ouvertEl && ouvert(ouvertEl), "repli « Facteurs par année » propre à chaque énergie : celui de la chaleur n'ouvre pas celui de l'électricité"); }
rendu("ensemble", "fr");
/* ---- 8b. Page Dérives : CO2e de chaque écart à côté des euros ---- */
if (typeof drvLignes === "function") for (const l of ["fr", "en"]) {
  const app_ = rendu("derives", l), items = trouver(app_, n => n.tagName === "LI" && n.classList.contains("drv-item")), lignes = drvLignes();
  const ok = items.length > 0 && items.every(li => { const x = lignes.find(y => y.cle === li.getAttribute("data-cle")), sp = trouver(li, n => n.classList.contains("cb-detail"))[0];
    return x && sp && sp.textContent === fmtCO2(co2De(x.ep.energie, x.ep.ecart), true) && sp.textContent === fmtCO2(x.enjeu.co2, true) && sp.classList.contains("vei-detail"); });
  verifier(ok, "page Dérives (" + l + ") : CO₂e de l'écart (facteur de valorisation, le même que la Veille) sous les euros des " + items.length + " lignes");
}
rendu("ensemble", "fr");

/* ---- Compatibilité : les calculs d'origine ne bougent pas ---- */
verifier(co2De("Gaz", 1e6) === 215 && Math.abs(co2De("Electricité", 1e6) - 46.1) < 1e-9 && valoDe("Gaz").fe === 0.215, "co2De et valoDe inchangés (0,215 et 0,0461)");
verifier(__reseau.length === 0, "aucun appel réseau");

/* ---- 9. Revue : faits d'émissions, carte sous la réponse, rédaction de démonstration contrôlée ---- */
async function test() {
  cbSaisie = cbDefaut(); cbEcrire();
  const m = etat.modele;
  for (const l of ["fr", "en"]) {
    rendu("revue", l);
    const D = revDossier(), G = D.faits.filter(f => f.type === "emissions"), B = cbBilan(m, etat.de, etat.a);
    verifier(G.length >= 2 && G.every(f => /^G\d+$/.test(f.id) && D.parId.get(f.id) === f), "revue (" + l + ") : " + G.length + " faits d'émissions G1… indexés dans le dossier");
    const tg = G.map(f => f.fait).join(" ");
    verifier(tg.includes(fmtCO2(B.scope1)) && tg.includes(fmtCO2(B.scope2lb)) && tg.includes(fmtCO2(B.scope2mb)) && (l === "fr" ? /approche localisation/.test(tg) && /approche marché/.test(tg) : /location-based/.test(tg) && /market-based/.test(tg)), "revue (" + l + ") : Scope 1, Scope 2 localisation et marché dans les faits");
    verifier(G.some(f => f.sujet === "Electricité" && f.fait.includes(nf(0.0394, 4))) && G.some(f => f.sujet === "Gaz" && f.fait.includes(nf(0.181, 4))), "revue (" + l + ") : une phrase par énergie avec ses facteurs et leurs années");
    verifier(G.every(f => revControler(f.fait + " [" + f.id + "].", D).nombres.every(x => x.etat !== "absent")), "revue (" + l + ") : chaque nombre des faits d'émissions est retrouvé par le contrôle");
    const carte_ = trouver(revNoeud, n => n.classList.contains("cb-bilan"))[0], rep = trouver(revNoeud, n => n.classList.contains("rev-reponse"))[0];
    verifier(carte_ && rep && rep.parentNode.children[rep.parentNode.children.indexOf(rep) + 1] === carte_ && texteDe(carte_).includes(fmtCO2(B.scope2mb)), "revue (" + l + ") : carte carbone juste après la réponse de tête");
    revPeindre();
    verifier(trouver(revNoeud, n => n.classList.contains("cb-bilan")).length === 1, "revue (" + l + ") : la carte survit à revPeindre(), sans doublon");
  }
  rendu("revue", "fr");
  agent.demo = true;
  await revLancer();
  const v = rev.revue, E = v ? revEtat(v) : null;
  verifier(v && E.absents === 0 && E.total > 0, "revue : rédaction de démonstration de bout en bout, " + (E ? E.total : 0) + " nombres contrôlés, 0 absent");
  verifier(v && /\[G1\]/.test(v.sections.find(s => s.id === "consommations").texte), "revue : le rédacteur de démonstration recopie les faits d'émissions");
  verifier(trouver(revNoeud, n => n.classList.contains("cb-bilan")).length === 1, "revue : carte présente après la rédaction");
  if (typeof suite === "function") await suite();
}

/* ---- 10. Continuité : partie « cb » du travail gardé, fichier projet, copie figée ---- */
async function suite() {
  cbSaisie = cbDefaut(); cbEcrire();
  const P = CNT_PARTIES.find(p => p.id === "cb");
  verifier(P && P.garder === cbAGarder && /Hypothèses carbone/.test(P.fr) && /Carbon assumptions/.test(P.en), "continuité : partie « Hypothèses carbone » déclarée");
  verifier(cbAGarder(null) === null, "continuité : rien à garder aux valeurs par défaut");
  cbPoser("Electricité", "partGo", "35"); cbPoser("Electricité", "residuel", "0.42", 2024); cbSaisie.gazBase = "PCI"; cbEcrire();
  const g = cbAGarder(null);
  verifier(g && g.energies["Electricité"].partGo === 35 && g.gazBase === "PCI", "continuité : saisie gardée");
  verifier(JSON.stringify(cntProjet().travail.cb.d) === JSON.stringify(g), "continuité : la saisie est dans le fichier projet");
  cbOublier();
  verifier(cbEstDefaut(), "continuité : oublier remet les valeurs par défaut");
  verifier(cbReprendre(JSON.parse(JSON.stringify(g))) && cbSaisie.energies["Electricité"].residuel["2024"] === 0.42 && cbSaisie.gazBase === "PCI", "continuité : reprendre rétablit la saisie");
  verifier(!cbReprendre({ pays: "XX" }) && !cbReprendre({ energies: { E: { partGo: 150 } } }) && !cbReprendre("x") && cbSaisie.gazBase === "PCI", "continuité : une saisie illisible est refusée sans rien changer");
  // copie figée : le texte de #donnees-figees produit par copieFigee
  let figee = null;
  const vraiClone = document.documentElement.cloneNode, vraiUrl = URL.createObjectURL;
  document.documentElement.cloneNode = function () { return { querySelector: s => ({ replaceChildren() {}, set textContent(v) { if (s === "#donnees-figees") figee = v; } }), querySelectorAll: () => [], outerHTML: "" }; };
  URL.createObjectURL = () => "blob:banc";
  try { copieFigee(); } catch (e) { console.error(e); }
  document.documentElement.cloneNode = vraiClone; URL.createObjectURL = vraiUrl;
  const d = figee ? JSON.parse(figee) : null;
  verifier(d && JSON.stringify(d.cb) === JSON.stringify(g), "copie figée : les hypothèses carbone sont dans les données incluses");
  localStorage.setItem(CB_CLE, JSON.stringify({ pays: "autre" }));
  cbFigee(d.cb); verifier(cbSaisie.gazBase === "PCI" && cbSaisie.energies["Electricité"].partGo === 35, "copie figée : à l'ouverture, les hypothèses de la copie");
  cbFigee(null); verifier(cbEstDefaut(), "copie figée sans hypothèses carbone : valeurs par défaut, pas celles du navigateur");
  // par classeur : ouvrir un autre classeur écrit les hypothèses du classeur quitté, puis repart des valeurs par défaut
  cbSaisie = cbDefaut(); cbPoser("Electricité", "partGo", "35"); cbSaisie.pays = "autre"; cbEcrire();
  cntAvantChargement(false);
  const E = cntEntree(cnt.empreinte);
  verifier(cbEstDefaut() && E && E.parties.cb && E.parties.cb.d.energies["Electricité"].partGo === 35 && E.parties.cb.d.pays === "autre", "par classeur : à l'ouverture d'un autre classeur, celles du classeur quitté sont gardées pour lui, puis valeurs par défaut");
  cntAuChargement(etat.modele);
  verifier(cbSaisie.pays === "autre" && cbSaisie.energies["Electricité"].partGo === 35, "par classeur : en rouvrant le même classeur, ses hypothèses reviennent");
  cntAvantChargement("01/01/2026");
  verifier(cbSaisie.pays === "autre", "par classeur : l'ouverture d'une copie figée ne remet rien à zéro (cbFigee s'en charge)");
  cbOublier(); cntEnregistrer();
  verifier(!(cntEntree(cnt.empreinte) && cntEntree(cnt.empreinte).parties.cb), "par classeur : hypothèses par défaut, plus rien de gardé pour ce classeur");
  cbOublier();
  verifier(localStorage.getItem(CB_CLE) === null, "continuité : clé effacée aux valeurs par défaut");

  if (typeof suite2 === "function") await suite2();
}

/* ---- suite : lexique, mode d'emploi, pages, site fictif ---- */
async function suite2() {
  /* ---- 11. Lexique, mode d'emploi, toutes les pages en français et en anglais ---- */
  verifier(["scope1", "scope2", "cblocal", "cbmarche", "cbgo", "cbresiduel"].every(k => CNT_LEXIQUE.some(x => x[0] === k)), "lexique : Scope 1, Scope 2, approches, garantie d'origine, mix résiduel");
  const lex = GUIDE.find(s => s.id === "lexique"), gd = GUIDE.find(s => s.id === "carbone"), k = GUIDE.indexOf(gd);
  verifier(lex && JSON.stringify(lex.b).includes("Mix résiduel") && gd && GUIDE[k - 1].id === "mod-derives" && /^\d+\. /.test(gd.t[0]), "mode d'emploi : section carbone après la page Dérives, numérotée ; lexique repris");
  for (const l of ["fr", "en"]) {
    let ok = true, mauvais = [];
    for (const o of ONGLETS) { try { const n = rendu(o[0], l), t = texteDe(n); if (/undefined|NaN|\[object /.test(t)) { ok = false; mauvais.push(o[0]); } } catch (e) { ok = false; mauvais.push(o[0] + " (" + e.message + ")"); } }
    verifier(ok, "toutes les pages se rendent (" + l + ") sans « undefined », « NaN » ni « [object »" + (mauvais.length ? " : " + mauvais.join(", ") : ""));
  }
  const ga = texteDe(rendu("guide", "fr"));
  verifier(/Émissions de gaz à effet de serre \(GHG Protocol\)/.test(ga) && /Mix résiduel/.test(ga), "mode d'emploi rendu : section carbone et lexique");

  /* ---- 12. Site fictif : années 2025 et 2026 sans facteur publié ---- */
  rendu("ensemble", "fr");
  accCharger();
  const mf = etat.modele, W = cbFenetre(mf), app_ = rendu("ensemble", "fr"), carte_ = trouver(app_, n => n.classList.contains("cb-bilan"))[0], t = texteDe(carte_);
  verifier(accFictif() && carte_ && /facteur 2024 \(dernière valeur publiée\) appliqué à (2025, 2026|2026)/.test(t), "site fictif : repli 2024 (dernière valeur publiée) affiché pour les années récentes");
  verifier(!/undefined|NaN|\[object /.test(texteDe(app_)), "site fictif : aucun « undefined », « NaN » ni « [object »");
  const B = cbBilan(mf, mf.debut, mf.fin);
  verifier(B.parEnergie.find(r => r.cl && r.cl.cle === "electricite").replis.map(x => x.annee).join() === "2025,2026" && B.scope1 > 0 && B.scope2lb > 0, "site fictif : 2025 et 2026 en repli sur 2024 ; Scope 1 et 2 calculés");
  const te = texteDe(rendu("ensemble", "en"));
  verifier(/latest published value/.test(te) && /location-based/.test(te), "site fictif (en) : carte traduite");
  rendu("ensemble", "fr");
  verifier(__reseau.length === 0, "aucun appel réseau dans tout le test");
}
