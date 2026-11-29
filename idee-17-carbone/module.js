/* ============================================================================
   Module « Carbone » (préfixe cb) : comptabilité carbone au sens du GHG Protocol.
   Scope 1 (combustibles brûlés sur site), Scope 2 en double déclaration (approche
   localisation : facteur moyen du réseau du pays et de l'année ; approche marché :
   garanties d'origine, facteur fournisseur, mix résiduel), amont et pertes rendus
   à part (Scope 3, catégorie 3). Les calculs d'origine (co2De, valoDe : un facteur
   par énergie, amont compris) ne changent pas : ce module calcule à côté.
   ============================================================================ */

/* ---- 1. Facteurs d'émission sourcés ----
   Base Carbone de l'ADEME, version V23.6, données ouvertes lues par son API le 28/11/2026 (requêtes dans NOTES.md).
   Une entrée par poste : combustion (Scope 2 pour l'électricité achetée, Scope 1 pour un combustible), amont et pertes
   (Scope 3, catégorie 3), total de la fiche. Aucun mix résiduel : aucune source lisible en page web (voir NOTES.md). */
const CB_LU = "2026-11-28";
const CB_API = "https://data.ademe.fr/data-fair/api/v1/datasets/base-carboner/lines?qs=Identifiant_de_l%27%C3%A9l%C3%A9ment:";
/* Libellé du poste (champ Type_poste de la Base Carbone) : « Combustion à la centrale » pour l'électricité, « Combustion » pour un combustible brûlé sur site. */
const CB_POSTES = { combustion: ["Combustion", "combustion"], combustionCentrale: ["Combustion à la centrale", "power-plant combustion"], amont: ["Amont", "upstream"], pertes: ["Transport et distribution", "transmission and distribution"], total: ["total de la fiche", "sheet total"] };
const cbPoste = (energie, poste) => CB_POSTES[poste === "combustion" && energie === "electricite" ? "combustionCentrale" : poste];
/* [énergie, année des données, identifiant ADEME, base (PCS, PCI ou null), combustion, amont, pertes, total, millésime affiché (fr, en)] */
const CB_FICHES = [
  ["electricite", 2019, 28332, null, 0.0418, 0.0135, 0.0054, 0.0607, ["Année 2019", "Year 2019"]],
  ["electricite", 2020, 28333, null, 0.0407, 0.0138, 0.0054, 0.0599, ["Année 2020", "Year 2020"]],
  ["electricite", 2021, 37091, null, 0.038, 0.0138, 0.00515, 0.0569, ["Année 2021", "Year 2021"]],
  ["electricite", 2022, 42513, null, 0.0338, 0.0135, 0.00474, 0.052, ["Année 2022", "Year 2022"]],
  ["electricite", 2023, 43273, null, 0.0394, 0.0133, 0.0053, 0.058, ["Année 2023", "Year 2023"]],
  ["electricite", 2024, 43642, null, 0.035, 0.0131, 0.0038, 0.0519, ["Données valides pour l'année 2024", "Data valid for the year 2024"]],
  ["gaz", 2022, 37133, "PCS", 0.181, 0.0344, null, 0.215, ["Gaz naturel - 2022, validité 28/02/2025", "Natural gas - 2022, valid 2025-02-28"]],
  ["gaz", 2022, 37132, "PCI", 0.201, 0.0382, null, 0.239, ["Gaz naturel - 2022, validité 28/02/2025", "Natural gas - 2022, valid 2025-02-28"]],
  ["fioul", 2017, 14085, "PCI", 0.272, 0.0527, null, 0.325, ["validité « déc-17 »", "valid “Dec-17”"]],
  ["propane", 2017, 13558, "PCI", 0.233, 0.0382, null, 0.271, ["validité « déc-17 »", "valid “Dec-17”"]]];
const CB_FACTEURS = CB_FICHES.flatMap(([energie, annee, id, base, combustion, amont, pertes, total, millesime]) =>
  [["combustion", combustion], ["amont", amont], ["pertes", pertes], ["total", total]].filter(p => p[1] != null).map(([poste, valeur]) => ({
    pays: "FR", energie, annee, id, base, poste, valeur, unite: "kgCO2e/kWh", millesime: millesime[0], millesimeEn: millesime[1],
    scope: poste === "combustion" ? (energie === "electricite" ? 2 : 1) : poste === "total" ? null : 3,
    source: "ADEME Base Carbone V23.6, identifiant " + id + ", poste « " + cbPoste(energie, poste)[0] + " »" + (base ? ", kWh " + base : ""),
    url: CB_API + id, lu: CB_LU, secondaire: false })));
/* Source d'un facteur, dans la langue de la page. */
const cbSourceTexte = d => Lg(d.source + ", " + d.millesime, "ADEME Base Carbone V23.6, identifier " + d.id + ", post “" + cbPoste(d.energie, d.poste)[1] + "”" + (d.base ? ", kWh " + (d.base === "PCS" ? "GCV" : "NCV") : "") + ", " + d.millesimeEn);
/* Garantie d'origine renouvelable : le facteur de la production qu'elle certifie (0 pour l'éolien, le solaire, l'hydraulique). */
const CB_GO_DEFAUT = { valeur: 0, unite: "kgCO2e/kWh", source: "GHG Protocol, Scope 2 Guidance (2015), approche marché : certificats d'origine renouvelable",
  sourceEn: "GHG Protocol, Scope 2 Guidance (2015), market-based method: renewable energy certificates", url: "https://ghgprotocol.org/scope-2-guidance", lu: CB_LU };
const CB_PAYS = [["FR", "France continentale (ADEME)", "Mainland France (ADEME)"], ["autre", "Autre pays : facteurs à saisir", "Other country: enter the factors"]];

/* ---- 2. Classement des énergies et facteur daté ---- */
const cbT = (fr, en) => { if (!EN.has(fr)) ajouterTraductions([[fr, en]]); return fr; };
const cbNombre = v => typeof v === "number" && isFinite(v) && v >= 0;
const cbAn = t => new Date(t).getUTCFullYear();
/* Énergie reconnue à son nom (français ou anglais) : clé de la table et scope. Chaleur et vapeur achetées : Scope 2, sans facteur par défaut. */
function cbClasser(energie) {
  const t = String(energie || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  if (/^elec|electric/.test(t)) return { cle: "electricite", scope: 2 };
  if (/chaleur|vapeur|heat|steam|district|froid urbain|reseau de froid/.test(t)) return { cle: "chaleur", scope: 2 };
  if (/propane|butane|\bgpl\b|\blpg\b|gaz de petrole/.test(t)) return { cle: "propane", scope: 1 };
  if (/fioul|fuel oil|heating oil|gazole|gasoil|diesel/.test(t)) return { cle: "fioul", scope: 1 };
  if (/\bgaz\b|\bgas\b/.test(t)) return { cle: "gaz", scope: 1 };
  return null;
}
/* Facteur d'un poste pour une année : l'année elle-même, sinon la plus proche publiée avant, sinon la première après (repli). */
function cbFacteur(cle, annee, o) {
  o = o || {};
  const poste = o.poste || "combustion", pays = o.pays || "FR";
  const base = cle === "gaz" ? (o.base || "PCS") : cle === "fioul" || cle === "propane" ? "PCI" : null;
  const l = CB_FACTEURS.filter(f => f.energie === cle && f.poste === poste && f.base === base && (cle !== "electricite" || f.pays === pays));
  if (!l.length) return null;
  const avant = l.filter(f => f.annee <= annee).sort((x, y) => y.annee - x.annee)[0], f = avant || l.slice().sort((x, y) => x.annee - y.annee)[0];
  return { energie: cle, valeur: f.valeur, anneeSource: f.annee, repli: f.annee !== annee, source: f.source, url: f.url, id: f.id, base, poste, millesime: f.millesime, millesimeEn: f.millesimeEn };
}

/* ---- 3. Hypothèses carbone de l'utilisateur ----
   { pays, gazBase, energies: { nom: { partGo (0 à 100), feGo, feFournisseur, fe1 (Scope 1), lb: { année: x }, residuel: { année: x } } } } */
const CB_CLE = "revue-energetique.cb.reglages";
const cbDefaut = () => ({ pays: "FR", gazBase: "PCS", energies: {} });
/* Une saisie lue (stockage, projet, copie figée) : rendue propre, ou null si elle est illisible. */
function cbValider(d) {
  if (!d || typeof d !== "object" || Array.isArray(d)) return null;
  const s = cbDefaut();
  if (d.pays != null) { if (!CB_PAYS.some(p => p[0] === d.pays)) return null; s.pays = d.pays; }
  if (d.gazBase != null) { if (d.gazBase !== "PCS" && d.gazBase !== "PCI") return null; s.gazBase = d.gazBase; }
  const E = d.energies == null ? {} : d.energies;
  if (typeof E !== "object" || Array.isArray(E)) return null;
  for (const [nom, x] of Object.entries(E)) {
    if (!x || typeof x !== "object" || nom.length > 200) return null;
    const y = { lb: {}, residuel: {} };
    for (const k of ["partGo", "feGo", "feFournisseur", "fe1"]) if (x[k] != null) { if (!cbNombre(x[k]) || (k === "partGo" && x[k] > 100)) return null; y[k] = x[k]; }
    for (const k of ["lb", "residuel"]) if (x[k] != null) {
      if (typeof x[k] !== "object" || Array.isArray(x[k])) return null;
      for (const [an, v] of Object.entries(x[k])) { if (!/^\d{4}$/.test(an) || !cbNombre(v)) return null; y[k][an] = v; }
    }
    s.energies[nom] = y;
  }
  return cbNettoyer(s);
}
function cbNettoyer(s) {
  for (const [nom, x] of Object.entries(s.energies)) if (!["partGo", "feGo", "feFournisseur", "fe1"].some(k => x[k] != null) && !Object.keys(x.lb || {}).length && !Object.keys(x.residuel || {}).length) delete s.energies[nom];
  return s;
}
function cbLire() { try { return cbValider(JSON.parse(localStorage.getItem(CB_CLE) || "null")) || cbDefaut(); } catch (e) { return cbDefaut(); } }
let cbSaisie = cbLire();
const cbEstDefaut = () => JSON.stringify(cbSaisie) === JSON.stringify(cbDefaut());
const cbMemo = new Map();
let cbMemoModele = null;
function cbEcrire() {
  cbMemo.clear();
  if (etat.figee) return;
  try { if (cbEstDefaut()) localStorage.removeItem(CB_CLE); else localStorage.setItem(CB_CLE, JSON.stringify(cbSaisie)); } catch (e) {}
}
const cbE = energie => cbSaisie.energies[energie] || { lb: {}, residuel: {} };
/* Saisie d'un champ. Vide : retour à la valeur par défaut. Texte non numérique ou facteur négatif : ignoré. Part bornée de 0 à 100. */
function cbPoser(energie, champ, brut, annee) {
  const t = brut == null ? "" : String(brut).trim().replace(/\s/g, "").replace(",", ".");
  let x = t === "" ? null : Number(t);
  if (x != null && !isFinite(x)) return false;
  if (champ === "partGo" && x != null) x = Math.min(100, Math.max(0, x));
  else if (x != null && x < 0) return false;
  const E = cbSaisie.energies[energie] = Object.assign({ lb: {}, residuel: {} }, cbSaisie.energies[energie]);
  if (champ === "lb" || champ === "residuel") { E[champ] = Object.assign({}, E[champ]); if (x == null) delete E[champ][annee]; else E[champ][annee] = x; }
  else if (x == null) delete E[champ]; else E[champ] = x;
  cbNettoyer(cbSaisie); cbEcrire();
  return true;
}

/* ---- 4. Calculs ---- */
/* Facteurs d'une énergie pour une année : localisation (lb), marché (mb, Scope 2 seulement), amont et pertes (Scope 3, catégorie 3). */
function cbFacteursAn(energie, annee) {
  const cl = cbClasser(energie);
  if (!cl) return { cl: null, lb: null, mb: null, amont: null };
  const E = cbE(energie), base = cbSaisie.gazBase, pays = cbSaisie.pays;
  const amontDe = y => { const a = cbFacteur(cl.cle, y, { pays, base, poste: "amont" }), p = cbFacteur(cl.cle, y, { pays, base, poste: "pertes" }); return a ? a.valeur + (p ? p.valeur : 0) : null; };
  if (cl.scope === 1) {
    const lb = cbNombre(E.fe1) ? { valeur: E.fe1, anneeSource: annee, repli: false, saisi: true } : cbFacteur(cl.cle, annee, { base });
    return { cl, lb, mb: lb, amont: lb ? amontDe(annee) : null };
  }
  const saisi = E.lb && E.lb[annee], defaut = cl.cle === "electricite" ? cbFacteur(cl.cle, annee, { pays }) : null;
  const lb = cbNombre(saisi) ? { valeur: saisi, anneeSource: annee, repli: false, saisi: true } : defaut;
  const g = (cbNombre(E.partGo) ? E.partGo : 0) / 100, feGo = cbNombre(E.feGo) ? E.feGo : CB_GO_DEFAUT.valeur;
  let reste = null, motif = null;
  if (cbNombre(E.feFournisseur)) { reste = E.feFournisseur; motif = "fournisseur"; }
  else if (E.residuel && cbNombre(E.residuel[annee])) { reste = E.residuel[annee]; motif = "residuel"; }
  else if (lb) { reste = lb.valeur; motif = "reseau"; }
  if (g >= 1) motif = "go";
  const mb = g >= 1 ? { valeur: feGo, motif } : reste == null ? null : { valeur: g * feGo + (1 - g) * reste, motif };
  return { cl, lb, mb, amont: defaut ? amontDe(annee) : null };
}
const CB_MOTIFS = {
  go: ["toute l'électricité couverte par des garanties d'origine", "all the electricity covered by guarantees of origin"],
  fournisseur: ["facteur du fournisseur pour la part non couverte", "supplier factor for the uncovered share"],
  residuel: ["mix résiduel saisi pour la part non couverte", "residual mix entered for the uncovered share"],
  reseau: ["mix résiduel non renseigné : facteur moyen du réseau, qui sous-estime", "residual mix not provided: grid average factor, which understates"] };
const cbMotif = k => CB_MOTIFS[k] ? Lg(CB_MOTIFS[k][0], CB_MOTIFS[k][1]) : "";
/* kWh par année civile d'une série entre deux dates, hors relevés aberrants (mêmes règles que la Vue d'ensemble). */
function cbKwhParAn(sr, de, a, parAn) {
  const m = etat.modele, ab = typeof periodesAberrantes === "function" ? periodesAberrantes(sr) : new Set();
  parAn = parAn || new Map();
  m.dates.forEach((t, j) => {
    if (t < de || t > a || sr.conso[j] == null || ab.has(j)) return;
    const y = cbAn(t); parAn.set(y, (parAn.get(y) || 0) + sr.conso[j] / 1000);
  });
  return parAn;
}
/* Émissions : somme, année par année, de kWh × facteur de l'année des dates. En kgCO2e. */
function cbEmissionsSerie(sr, de, a) { return cbEmissionsKwh(sr.energie, cbKwhParAn(sr, de, a)); }
function cbEmissionsKwh(energie, parAn) {
  const r = { energie, kWh: 0, lb: 0, mb: 0, amont: 0, lbOk: true, mbOk: true, amontOk: true, replis: [], manque: [], motifs: new Set(), parAn };
  for (const [y, k] of [...parAn].sort((x, z) => x[0] - z[0])) {
    const F = cbFacteursAn(energie, y);
    r.kWh += k;
    if (F.lb) { r.lb += k * F.lb.valeur; if (F.lb.repli) r.replis.push({ annee: y, anneeSource: F.lb.anneeSource }); } else { r.lbOk = false; r.manque.push(y); }
    if (F.mb) { r.mb += k * F.mb.valeur; if (F.mb.motif) r.motifs.add(F.mb.motif); } else r.mbOk = false;
    if (F.amont != null) r.amont += k * F.amont; else r.amontOk = false;
  }
  return r;
}
/* Bilan d'une période : compteurs de niveau Site de chaque énergie, sinon ses UES (total partiel). En kgCO2e. */
function cbBilan(m, de, a) {
  if (cbMemoModele !== m) { cbMemo.clear(); cbMemoModele = m; }
  const cle = de + "|" + a + "|" + LANGUE + "|" + JSON.stringify(cbSaisie);
  if (cbMemo.has(cle)) return cbMemo.get(cle);
  const parEnergie = [], avertissements = [], q = e => Lg("« " + e + " » : ", "“" + e + "”: ");
  for (const e of m.energies) {
    const site = m.series.filter(x => x.energie === e && x.groupe === "site" && x.nbPoints), series = site.length ? site : m.series.filter(x => x.energie === e && x.groupe === "ues" && x.nbPoints);
    const parAn = new Map();
    for (const sr of series) cbKwhParAn(sr, de, a, parAn);
    const cl = cbClasser(e), r = Object.assign(cbEmissionsKwh(e, parAn), { cl, scope: cl ? cl.scope : null, partiel: !site.length && series.length > 0 });
    r.motifMb = cl && cl.scope === 2 ? [...r.motifs].map(cbMotif).join(" ; ") : "";
    parEnergie.push(r);
    if (!r.kWh) continue;
    if (!cl) { avertissements.push(q(e) + Lg("énergie non classée (ni combustible, ni électricité, chaleur ou vapeur achetée), hors des totaux.", "unclassified energy (neither a fuel nor purchased electricity, heat or steam), left out of the totals.")); continue; }
    if (r.partiel) avertissements.push(q(e) + Lg("pas de compteur de niveau Site, somme des UES (total partiel).", "no site-level meter, sum of the SEUs (partial total)."));
    const parSource = new Map();
    for (const x of r.replis) { if (!parSource.has(x.anneeSource)) parSource.set(x.anneeSource, []); parSource.get(x.anneeSource).push(x.annee); }
    for (const [src, ans] of parSource) avertissements.push(q(e) + Lg("facteur " + src + " (" + (src < ans[0] ? "dernière valeur publiée" : "première valeur publiée") + ") appliqué à " + ans.join(", ") + ".",
      src + " factor (" + (src < ans[0] ? "latest published value" : "earliest published value") + ") applied to " + ans.join(", ") + "."));
    if (r.manque.length) avertissements.push(q(e) + Lg("aucun facteur pour " + r.manque.join(", ") + " : saisissez-le dans les hypothèses carbone. Total incomplet.", "no factor for " + r.manque.join(", ") + ": enter it in the carbon assumptions. Incomplete total."));
    if (cl.scope === 2 && r.motifs.has("reseau")) avertissements.push(q(e) + Lg("mix résiduel non renseigné : l'approche marché reprend le facteur moyen du réseau, qui sous-estime en général ses émissions.", "residual mix not provided: the market-based figure falls back on the grid average factor, which usually understates its emissions."));
    if (cl.scope === 1 && cbSaisie.pays !== "FR" && !cbNombre(cbE(e).fe1)) avertissements.push(q(e) + Lg("facteur de combustion de la Base Carbone (France) appliqué hors de France.", "Base Carbone (France) combustion factor applied outside France."));
  }
  const actives = scope => parEnergie.filter(r => r.scope === scope && r.kWh > 0);
  const total = (scope, k) => actives(scope).length ? somme(actives(scope).map(r => r[k])) : null;
  const B = { de, a, parEnergie, avertissements, scope1: total(1, "lb"), scope2lb: total(2, "lb"), scope2mb: total(2, "mb"),
    amont: actives(1).length + actives(2).length ? somme(actives(1).concat(actives(2)).map(r => r.amont)) : null,
    complet: { scope1: actives(1).every(r => r.lbOk), scope2lb: actives(2).every(r => r.lbOk), scope2mb: actives(2).every(r => r.mbOk), amont: actives(1).concat(actives(2)).every(r => r.amontOk) } };
  if (cbMemo.size > 40) cbMemo.clear();
  cbMemo.set(cle, B);
  return B;
}
/* Fenêtre de la Vue d'ensemble : 12 derniers mois de données, comme accBilan. */
const cbFenetre = m => ({ de: Math.max(m.debut, m.fin - 365 * JOUR + 1), a: m.fin });
AU_CHARGEMENT.push(() => cbMemo.clear());

/* ---- 5. Hypothèses carbone, dans la carte « Coût et carbone : hypothèses » (page Dérives) ---- */
const cbAnneesDonnees = m => { const s = new Set(); m.dates.forEach(t => { if (t >= m.debut && t <= m.fin) s.add(cbAn(t)); }); return [...s].sort((x, y) => x - y); };
const cbF4 = v => nf(v, 4);
/* Champ décimal (texte, pour accepter la virgule française) : une saisie refusée (texte, négatif) remet la valeur affichée. */
function cbChamp(lib, aria, valeur, poser, o) {
  o = o || {};
  const affiche = valeur == null ? "" : LANGUE === "en" ? String(valeur) : String(valeur).replace(".", ",");
  const champ = h("input", { type: "text", inputmode: "decimal", autocomplete: "off", spellcheck: "false", class: "cb-champ", value: affiche, placeholder: o.placeholder, "aria-label": aria,
    onchange: e => { if (poser(e.target.value)) rendre(); else e.target.value = affiche; } });
  return lib == null ? champ : h("label", { class: "filtre cb-filtre" }, h("span", { class: "cb-casse" }, lib), champ);
}
/* Tableau des facteurs d'une énergie de Scope 2, une ligne par année des données : localisation (pré-remplie) et mix résiduel. */
function cbTableAnnees(m, e, cl, annees) {
  const E = cbE(e), pays = cbSaisie.pays;
  const lignes = annees.map(y => {
    const d = cl.cle === "electricite" ? cbFacteur(cl.cle, y, { pays }) : null, saisi = E.lb[y];
    const source = cbNombre(saisi) ? cbT("valeur saisie", "value entered")
      : !d ? cbT("aucun facteur par défaut : à saisir", "no default factor: to be entered")
      : d.repli ? Lg((d.anneeSource < y ? "dernière valeur publiée" : "première valeur publiée") + " (" + d.anneeSource + "), ADEME " + d.id, (d.anneeSource < y ? "latest published value" : "earliest published value") + " (" + d.anneeSource + "), ADEME " + d.id)
      : Lg("ADEME " + y + ", identifiant " + d.id, "ADEME " + y + ", identifier " + d.id);
    return h("tr", null, h("td", null, String(y)),
      h("td", null, cbChamp(null, Lg("Facteur de localisation " + e + " " + y, "Location-based factor " + e + " " + y), cbNombre(saisi) ? saisi : d ? d.valeur : null, v => cbPoser(e, "lb", v, y), { placeholder: cbT("à saisir", "to enter") })),
      h("td", { class: "cb-source" }, source),
      h("td", null, cbChamp(null, Lg("Mix résiduel " + e + " " + y, "Residual mix " + e + " " + y), E.residuel[y], v => cbPoser(e, "residuel", v, y), { placeholder: cbT("non renseigné", "not provided") })));
  });
  return h("div", { class: "table-defile cb-table" }, h("table", null,
    h("thead", null, h("tr", null, [cbT("Année", "Year"), cbT("Localisation (kgCO₂e/kWh)", "Location-based (kgCO₂e/kWh)"), cbT("Source", "Source"), cbT("Mix résiduel (kgCO₂e/kWh)", "Residual mix (kgCO₂e/kWh)")].map(x => h("th", null, x)))),
    h("tbody", null, lignes)));
}
/* Ligne de rapprochement : Scope 1 ou 2 + amont (+ pertes) = facteur de la fiche, à comparer au facteur de valorisation des écarts (amont compris). */
function cbRapprochement(m, an) {
  return m.energies.map(e => {
    const cl = cbClasser(e), v = valoDe(e);
    if (!cl || cl.cle === "chaleur") return null;
    const base = cbSaisie.gazBase, c = cbFacteur(cl.cle, an, { base, pays: "FR" }), am = cbFacteur(cl.cle, an, { base, poste: "amont", pays: "FR" }), p = cbFacteur(cl.cle, an, { base, poste: "pertes", pays: "FR" });
    const t = cbFacteur(cl.cle, an, { base, poste: "total", pays: "FR" });
    if (!c || !am || !t) return null;
    const somme_ = t.valeur, quoi = Lg(cl.scope === 1 ? "Scope 1 " : "Scope 2 ", cl.scope === 1 ? "Scope 1 " : "Scope 2 ");
    const calc = quoi + cbF4(c.valeur) + Lg(" + amont ", " + upstream ") + cbF4(am.valeur) + (p ? Lg(" + pertes ", " + losses ") + cbF4(p.valeur) : "") + " = " + cbF4(somme_) + " kgCO₂e/kWh";
    const fiche = Lg(" (total de la fiche ADEME " + c.id + ", " + c.anneeSource + (c.base ? ", " + c.base : "") + ")", " (total of ADEME sheet " + c.id + ", " + c.anneeSource + (c.base ? ", " + (c.base === "PCS" ? "GCV" : "NCV") : "") + ")");
    const valo = v.fe == null ? "" : Lg(" ; facteur de valorisation des écarts, amont compris : " + cbF4(v.fe) + (v.modifie ? " (saisi)" : ""), "; drift valuation factor, upstream included: " + cbF4(v.fe) + (v.modifie ? " (entered)" : ""));
    return h("li", null, h("b", null, e), Lg(" : ", ": ") + calc + fiche + valo + ".");
  }).filter(Boolean);
}
function cbBlocHypotheses(m) {
  const s = cbSaisie, annees = cbAnneesDonnees(m), an = annees.length ? annees[annees.length - 1] : cbAn(m.fin);
  const avecGaz = m.energies.some(e => { const c = cbClasser(e); return c && c.cle === "gaz"; });
  const tete = h("div", { class: "filtres cb-filtres" },
    filtre(cbT("Pays du site", "Site country"), liste(CB_PAYS.map(p => ({ v: p[0], t: Lg(p[1], p[2]) })), s.pays, v => { s.pays = v; cbEcrire(); rendre(); })),
    avecGaz ? filtre(cbT("Gaz relevé en", "Gas metered in"), liste([{ v: "PCS", t: Lg("PCS (pouvoir calorifique supérieur, celui des factures)", "GCV (gross calorific value, as on bills)") },
      { v: "PCI", t: Lg("PCI (pouvoir calorifique inférieur)", "NCV (net calorific value)") }], s.gazBase, v => { s.gazBase = v; cbEcrire(); rendre(); })) : null);
  const energies = m.energies.map(e => {
    const cl = cbClasser(e), E = cbE(e);
    if (!cl) return h("p", { class: "note cb-energie" }, Lg("« " + e + " » : énergie non classée (ni combustible, ni électricité, chaleur ou vapeur achetée), hors des totaux carbone.", "“" + e + "”: unclassified energy (neither a fuel nor purchased electricity, heat or steam), left out of the carbon totals."));
    if (cl.scope === 1) {
      const d = cbFacteur(cl.cle, an, { base: s.gazBase }), b = d && d.base ? Lg(d.base, d.base === "PCS" ? "GCV" : "NCV") : "";
      return h("div", { class: "cb-energie" }, h("p", { class: "cb-nom" }, h("b", null, e), " · ", cbT("Scope 1 : combustion sur site", "Scope 1: on-site combustion")),
        h("div", { class: "filtres cb-filtres" }, cbChamp(Lg("Facteur de combustion (kgCO₂e/kWh " + b + ")", "Combustion factor (kgCO₂e/kWh " + b + ")"), Lg("Facteur de combustion " + e, "Combustion factor " + e), cbNombre(E.fe1) ? E.fe1 : d ? d.valeur : null, v => cbPoser(e, "fe1", v)),
          h("p", { class: "note cb-note" }, cbNombre(E.fe1) ? cbT("Valeur saisie par vous. Videz le champ pour revenir à la valeur par défaut.", "Value entered by you. Clear the field to go back to the default value.")
            : d ? Lg("Par défaut : ", "Default: ") + cbSourceTexte(d) + Lg(", lu le " + fmtDate(Date.parse(CB_LU)) + ".", ", read on " + CB_LU + ".") : "")));
    }
    return h("div", { class: "cb-energie" }, h("p", { class: "cb-nom" }, h("b", null, e), " · ", cl.cle === "chaleur" ? cbT("Scope 2 : chaleur ou vapeur achetée", "Scope 2: purchased heat or steam") : cbT("Scope 2 : électricité achetée", "Scope 2: purchased electricity")),
      h("div", { class: "filtres cb-filtres" },
        cbChamp(cbT("Part couverte par des garanties d'origine (%)", "Share covered by guarantees of origin (%)"), Lg("Part couverte par des garanties d'origine " + e, "Share covered by guarantees of origin " + e), E.partGo, v => cbPoser(e, "partGo", v), { max: "100", placeholder: "0" }),
        cbChamp(cbT("Facteur des garanties (kgCO₂e/kWh)", "Guarantee factor (kgCO₂e/kWh)"), Lg("Facteur des garanties d'origine " + e, "Guarantee of origin factor " + e), E.feGo, v => cbPoser(e, "feGo", v), { placeholder: "0" }),
        cbChamp(cbT("Facteur fournisseur (kgCO₂e/kWh, facultatif)", "Supplier factor (kgCO₂e/kWh, optional)"), Lg("Facteur fournisseur " + e, "Supplier factor " + e), E.feFournisseur, v => cbPoser(e, "feFournisseur", v), { placeholder: cbT("non renseigné", "not provided") })),
      repli("cb-annees-" + e, cbT("Facteurs par année", "Factors by year"), cbTableAnnees(m, e, cl, annees)));
  });
  return h("div", { class: "cb-hypotheses" },
    h("h3", null, cbT("Carbone au sens du GHG Protocol", "Carbon under the GHG Protocol")),
    h("p", { class: "note cb-note" }, cbT("Les montants en CO₂e des dérives (à côté des euros, tuiles, Veille, fiches) multiplient l'écart par le facteur de valorisation ci-dessus, amont compris, un seul par énergie : ils ne se comparent pas aux Scopes 1 et 2. Les totaux GHG Protocol de la Vue d'ensemble et de la Revue séparent le Scope 1 (combustibles), le Scope 2 (électricité, chaleur ou vapeur achetées, combustion à la centrale seule, facteur de chaque année) et l'amont et les pertes (Scope 3, catégorie 3).",
      "Drift CO₂e amounts (next to the euros, tiles, Watch, reports) multiply the gap by the valuation factor above, upstream included, one per energy: they do not compare with Scopes 1 and 2. The GHG Protocol totals of the Overview and the Review split Scope 1 (fuels), Scope 2 (purchased electricity, heat or steam, power-plant combustion only, each year's factor) and upstream and losses (Scope 3, category 3).")),
    tete, energies,
    h("ul", { class: "cb-rapprochement" }, cbRapprochement(m, an)),
    h("p", { class: "note cb-note" }, Lg("Facteur des garanties d'origine par défaut : " + nf(CB_GO_DEFAUT.valeur, 0) + " kgCO₂e/kWh (" + CB_GO_DEFAUT.source + ").", "Default guarantee of origin factor: " + nf(CB_GO_DEFAUT.valeur, 0) + " kgCO₂e/kWh (" + CB_GO_DEFAUT.sourceEn + ")."), " ",
      cbT("Approche marché : la part couverte par des garanties d'origine prend leur facteur (0 pour une production renouvelable) ; le reste prend le facteur du fournisseur s'il est donné, sinon le mix résiduel de l'année, sinon le facteur moyen du réseau, qui sous-estime, et la page le signale. Aucun mix résiduel par défaut : les valeurs par pays (AIB) ne sont publiées qu'en PDF ou en tableur, pas en page web lisible.",
      "Market-based method: the share covered by guarantees of origin takes their factor (0 for renewable generation); the rest takes the supplier factor if given, otherwise the year's residual mix, otherwise the grid average factor, which understates, and the page says so. No default residual mix: country values (AIB) are only published as PDF or spreadsheet, not as a readable web page.")),
    cbEstDefaut() ? null : h("button", { class: "lien", type: "button", onclick: () => { cbSaisie = cbDefaut(); cbEcrire(); rendre(); } }, cbT("Rétablir les valeurs carbone par défaut", "Restore the default carbon values")),
    h("p", { class: "note cb-note" }, etat.figee ? cbT("Dans une copie figée, vos modifications carbone ne sont pas conservées.", "In a frozen copy, your carbon changes are not kept.")
      : cbT("Vos hypothèses carbone sont gardées dans ce navigateur, avec le travail de ce classeur, dans le fichier projet et dans la copie figée.", "Your carbon assumptions are kept in this browser, with this workbook's work, in the project file and in the frozen copy.")));
}
const cbCarteValoOrigine = carteValorisation;
carteValorisation = function (m) {
  const n = cbCarteValoOrigine.apply(this, arguments);
  try {
    const corps = n.lastChild, note = corps && corps.lastChild, bloc = cbBlocHypotheses(m);
    if (note && note.classList && note.classList.contains("note")) corps.insertBefore(bloc, note); else n.append(bloc);
  } catch (e) { console.error(e); }
  return n;
};

/* ---- 6. Carte « Émissions de gaz à effet de serre » : Scope 1, Scope 2 localisation et Scope 2 marché côte à côte ---- */
function cbOuvrirHypotheses() { try { REPLIS_OUVERTS.add("drv-valo"); } catch (e) {} aller("derives"); }
/* o.periode : texte de la fenêtre ; o.cle : identifiant de la carte (ensemble ou revue). */
function cbCarteBilan(m, de, a, o) {
  o = o || {};
  const B = cbBilan(m, de, a), s2 = B.parEnergie.filter(r => r.scope === 2 && r.kWh > 0);
  const incomplet = ok => ok ? null : h("div", { class: "cb-incomplet" }, cbT("total incomplet", "incomplete total"));
  const chiffre = (cls, lib, val, ok, methode) => h("div", { class: "cb-chiffre " + cls }, h("div", { class: "cb-lib" }, lib), h("div", { class: "cb-val" }, fmtCO2(val)), incomplet(val == null || ok), h("div", { class: "cb-methode" }, methode));
  const motifs = [...new Set(s2.flatMap(r => [...r.motifs]))].map(cbMotif).join(" ; ");
  return h("section", { class: "acc-carte cb-bilan", "data-cb": o.cle || null },
    h("div", { class: "cb-tete" }, h("h2", null, cbT("Émissions de gaz à effet de serre (GHG Protocol)", "Greenhouse gas emissions (GHG Protocol)")),
      h("p", { class: "cb-periode" }, o.periode || Lg("du " + fmtDate(de) + " au " + fmtDate(a), "from " + isoJour(de) + " to " + isoJour(a)))),
    h("div", { class: "cb-trois" },
      chiffre("cb-s1", cbT("Scope 1 · combustibles", "Scope 1 · fuels"), B.scope1, B.complet.scope1,
        B.scope1 == null ? cbT("aucun combustible dans les données", "no fuel in the data") : cbT("combustion sur site × facteur de combustion (Base Carbone de l'ADEME)", "on-site combustion × combustion factor (ADEME Base Carbone)")),
      chiffre("cb-s2l", cbT("Scope 2 · approche localisation", "Scope 2 · location-based"), B.scope2lb, B.complet.scope2lb,
        B.scope2lb == null && !s2.length ? cbT("aucune électricité, chaleur ou vapeur achetée", "no purchased electricity, heat or steam") : cbT("énergie achetée × facteur moyen du réseau de chaque année, combustion à la centrale seule", "purchased energy × each year's grid average factor, power-plant combustion only")),
      chiffre("cb-s2m", cbT("Scope 2 · approche marché", "Scope 2 · market-based"), B.scope2mb, B.complet.scope2mb,
        !s2.length ? cbT("aucune électricité, chaleur ou vapeur achetée", "no purchased electricity, heat or steam") : Lg("garanties d'origine, puis facteur fournisseur, puis mix résiduel : ", "guarantees of origin, then supplier factor, then residual mix: ") + motifs)),
    B.amont == null ? null : h("p", { class: "cb-amont" }, Lg("Hors Scopes 1 et 2 : amont des combustibles et pertes en ligne (Scope 3, catégorie 3), " + fmtCO2(B.amont) + (B.complet.amont ? "" : " (total incomplet)") + ".",
      "Outside Scopes 1 and 2: fuel upstream and grid losses (Scope 3, category 3), " + fmtCO2(B.amont) + (B.complet.amont ? "" : " (incomplete total)") + ".")),
    h("p", { class: "cb-amont cb-convention" }, cbT("Les montants en CO₂e des dérives, à côté des euros (tableau des dérives en cours, page Dérives et sa tuile « Surconsommations à traiter », Veille), gardent le facteur de valorisation des écarts : un seul par énergie, amont compris. Ils ne s'additionnent pas aux Scopes 1 et 2 ci-dessus.",
      "Drift CO₂e amounts, next to the euros (ongoing drifts table, Drifts page and its “Overconsumption to handle” tile, Watch), keep the drift valuation factor: one per energy, upstream included. They do not add up to Scopes 1 and 2 above.")),
    B.avertissements.length ? h("ul", { class: "cb-avert" }, B.avertissements.map(t => h("li", null, t))) : null,
    h("p", { class: "cb-pied" }, h("button", { class: "lien", type: "button", onclick: cbOuvrirHypotheses }, cbT("Voir et modifier les hypothèses carbone", "See and change the carbon assumptions"))));
}
/* Vue d'ensemble : la carte suit les trois chiffres de tête, sur la même fenêtre que l'écart à la référence (12 derniers mois, compteurs de niveau Site). */
function cbDansEnsemble(r) {
  const m = etat.modele, trois = (r || []).map(n => n && n.querySelector ? n.querySelector(".acc-trois") : null).find(Boolean);
  if (!m || !trois) return;
  const W = cbFenetre(m);
  trois.after(cbCarteBilan(m, W.de, W.a, { cle: "ensemble", periode: Lg("12 derniers mois de données, du " + fmtDate(W.de) + " au " + fmtDate(W.a) + " · compteurs de niveau Site", "Last 12 months of data, from " + isoJour(W.de) + " to " + isoJour(W.a) + " · site-level meters") }));
}
if (typeof PAGES_MODULES !== "undefined" && typeof PAGES_MODULES.ensemble === "function") {
  const cbEnsembleOrigine = PAGES_MODULES.ensemble;
  PAGES_MODULES.ensemble = function () { const r = cbEnsembleOrigine.apply(this, arguments); try { cbDansEnsemble(r); } catch (e) { console.error(e); } return r; };
}
/* CO2e des dérives, à côté des euros : la convention des autres montants de dérive de la page (tuile « Surconsommations à traiter » de la page Dérives, Veille,
   fiches) : co2De, le facteur de valorisation des écarts, un seul par énergie, amont compris. Les Scopes 1 et 2, sans l'amont, sont dans la carte. */
const CB_TITRE_DERIVE = ["CO₂e : écart × facteur de valorisation des écarts (page Dérives), amont compris, comme les autres montants de dérive ; hors du découpage en Scopes 1 et 2",
  "CO₂e: gap × drift valuation factor (Drifts page), upstream included, like the other drift amounts; outside the Scope 1 and 2 split"];
/* Sous le coût mensuel d'une dérive en cours (tableau de la Vue d'ensemble) : son CO2e par mois (x.co2Mois, calculé par co2De). */
function cbSousLigneCo2(x) {
  const kg = x && x.ep ? x.co2Mois : null;
  if (kg == null || !isFinite(kg)) return null;
  return h("span", { class: "acc-sous-ligne cb-sous", title: cbT(CB_TITRE_DERIVE[0], CB_TITRE_DERIVE[1]) }, Lg(fmtCO2(kg) + " / mois", fmtCO2(kg) + " / month"));
}
/* Page Dérives : CO2e de l'écart d'un épisode, à côté des euros (le même co2De que la Veille et les fiches). */
function cbDetailCo2(ep) {
  const kg = ep ? co2De(ep.energie, ep.ecart) : null;
  return kg == null || !isFinite(kg) ? null : h("span", { class: "vei-detail cb-detail", title: cbT(CB_TITRE_DERIVE[0], CB_TITRE_DERIVE[1]) }, fmtCO2(kg, true));
}

/* ---- 7. Revue : faits d'émissions (G1, G2…) dans le dossier, et la même carte sous la réponse de tête ---- */
function cbFaitsRevue(D) {
  const m = etat.modele;
  if (!m || !D || !Array.isArray(D.faits)) return D;
  const B = cbBilan(m, etat.de, etat.a), actives = B.parEnergie.filter(r => r.scope && r.kWh > 0);
  if (!actives.length) return D;
  const faits = D.faits.slice(), s2 = actives.filter(r => r.scope === 2), et = Lg(" et ", " and ");
  let k = 0;
  const fait = (plus, ...texte) => { k++; faits.push(Object.assign({ id: "G" + k, type: "emissions" }, plus, { fait: revF(...texte) })); };
  const reste = ok => ok ? "" : Lg(", total incomplet", ", incomplete total");
  if (B.scope1 != null) fait(null, "Émissions de Scope 1 (combustibles brûlés sur site) sur la période : {0} (GHG Protocol, estimation{1}).", "Scope 1 emissions (fuels burnt on site) over the period: {0} (GHG Protocol, estimate{1}).", fmtCO2(B.scope1), reste(B.complet.scope1));
  if (s2.length) fait(null, "Scope 2 sur la période, approche localisation : {0}{1} ; approche marché : {2} ({3}).", "Scope 2 over the period, location-based: {0}{1}; market-based: {2} ({3}).",
    fmtCO2(B.scope2lb), reste(B.complet.scope2lb), fmtCO2(B.scope2mb), [...new Set(s2.flatMap(r => [...r.motifs]))].map(cbMotif).join(" ; ") + reste(B.complet.scope2mb));
  if (B.amont) fait(null, "Amont des combustibles et pertes en ligne (Scope 3, catégorie 3), hors Scopes 1 et 2 : {0}.", "Fuel upstream and grid losses (Scope 3, category 3), outside Scopes 1 and 2: {0}.", fmtCO2(B.amont));
  for (const r of actives) {
    const facteurs = [...r.parAn.keys()].sort((x, y) => x - y).map(y => { const F = cbFacteursAn(r.energie, y);
      return !F.lb ? Lg("aucun facteur en " + y, "no factor in " + y) : nf(F.lb.valeur, 4) + Lg(" kgCO₂e/kWh en " + y, " kgCO₂e/kWh in " + y) + (F.lb.saisi ? Lg(" (saisi)", " (entered)") : F.lb.repli ? Lg(" (valeur " + F.lb.anneeSource + ")", " (" + F.lb.anneeSource + " value)") : ""); });
    fait({ sujet: r.energie }, "{0} : {1} sur la période, Scope {2} ; facteur{3} : {4}.", "{0}: {1} over the period, Scope {2}; {3} factor: {4}.", revQ(r.energie), fmtEnergie(r.kWh * 1000), r.scope,
      r.scope === 2 ? Lg(" de localisation", "location-based") : Lg(" de combustion", "combustion"), facteurs.join(et));
  }
  return Object.assign({}, D, revIndexer(faits));
}
if (typeof revDossier === "function") {
  const cbRevDossierOrigine = revDossier;
  revDossier = function () { const D = cbRevDossierOrigine.apply(this, arguments); try { return cbFaitsRevue(D); } catch (e) { console.error(e); return D; } };
}
if (typeof revPeindre === "function" && typeof revNoeud !== "undefined") {
  const cbRevPeindreOrigine = revPeindre;
  revPeindre = function () {
    const r = cbRevPeindreOrigine.apply(this, arguments);
    try { const m = etat.modele, rep = m ? revNoeud.querySelector(".rev-reponse") : null; if (rep) rep.after(cbCarteBilan(m, etat.de, etat.a, { cle: "revue" })); } catch (e) { console.error(e); }
    return r;
  };
}
/* Rédacteur de démonstration : il recopie aussi les faits d'émissions, dans la section des consommations. */
if (typeof revTexteDemo === "function") {
  const cbTexteDemoOrigine = revTexteDemo;
  revTexteDemo = function (faits) {
    const t = cbTexteDemoOrigine.apply(this, arguments), g = (faits || []).filter(f => f.type === "emissions");
    if (g.length && t && typeof t.consommations === "string") t.consommations += "\n" + g.map(f => f.fait.replace(/[.\s]+$/, "") + " [" + f.id + "].").join(" ");
    return t;
  };
}

/* ---- 8. Travail gardé : par classeur (module Continuité), dans le fichier projet et dans la copie figée (coeur.py) ---- */
function cbAGarder() { return cbEstDefaut() ? null : JSON.parse(JSON.stringify(cbSaisie)); }
function cbReprendre(d) { const s = cbValider(d); if (!s) return false; cbSaisie = s; cbEcrire(); return true; }
function cbOublier() { cbSaisie = cbDefaut(); cbEcrire(); }
/* Au démarrage d'une copie figée : les hypothèses de l'auteur de la copie, ou les valeurs par défaut (jamais celles du navigateur qui l'ouvre). */
function cbFigee(d) { cbSaisie = cbValider(d) || cbDefaut(); cbMemo.clear(); }
if (typeof CNT_PARTIES !== "undefined" && Array.isArray(CNT_PARTIES) && !CNT_PARTIES.some(p => p.id === "cb")) {
  CNT_PARTIES.push({ id: "cb", fr: "Hypothèses carbone", en: "Carbon assumptions", garder: cbAGarder, reprendre: cbReprendre, oublier: cbOublier });
  /* Hypothèses par classeur : à l'ouverture d'un autre classeur (hors copie figée), une fois celles du classeur quitté écrites par Continuité,
     retour aux valeurs par défaut ; Continuité reprend ensuite celles du nouveau classeur s'il en a. Sans cela, le pays et la part de garanties
     du classeur A passeraient au classeur B et y seraient gardés. */
  if (typeof cntAvantChargement === "function") {
    const cbAvantChargementOrigine = cntAvantChargement;
    cntAvantChargement = function (figee) { const r = cbAvantChargementOrigine.apply(this, arguments); if (!figee) { cbSaisie = cbDefaut(); cbEcrire(); } return r; };
  }
}

/* ---- 9. Lexique et mode d'emploi ---- */
if (typeof CNT_LEXIQUE !== "undefined" && Array.isArray(CNT_LEXIQUE) && !CNT_LEXIQUE.some(x => x[0] === "scope1")) {
  CNT_LEXIQUE.push(
    ["scope1", "Scope 1", "Scope 1", "émissions directes du site : les combustibles brûlés sur place (gaz, fioul, propane).", "the site's direct emissions: fuels burnt on site (gas, oil, propane).", "Scope 1", "Scope 1"],
    ["scope2", "Scope 2", "Scope 2", "émissions de la production de l'électricité, de la chaleur ou de la vapeur achetées, comptées à la centrale (combustion seule).", "emissions from generating the electricity, heat or steam bought, counted at the power plant (combustion only).", "Scope 2", "Scope 2"],
    ["cblocal", "Approche localisation", "Location-based method", "Scope 2 calculé avec le facteur moyen du réseau du pays et de l'année, quels que soient les contrats d'achat.", "Scope 2 computed with the grid average factor of the country and year, whatever the purchase contracts.", "[Aa]pproches? localisation", "[Ll]ocation-based(?: method)?"],
    ["cbmarche", "Approche marché", "Market-based method", "Scope 2 calculé à partir des contrats : garanties d'origine, facteur du fournisseur, sinon mix résiduel.", "Scope 2 computed from the contracts: guarantees of origin, supplier factor, otherwise residual mix.", "[Aa]pproches? marché", "[Mm]arket-based(?: method)?"],
    ["cbgo", "Garantie d'origine", "Guarantee of origin", "certificat qui atteste qu'un MWh a été produit à partir d'une source donnée, souvent renouvelable ; l'approche marché lui donne le facteur de cette production.", "certificate stating that a MWh was generated from a given source, often renewable; the market-based method gives it that generation's factor.", "[Gg]aranties? d'origine", "[Gg]uarantees? of origin"],
    ["cbresiduel", "Mix résiduel", "Residual mix", "facteur du réseau une fois retirée l'électricité vendue avec des garanties d'origine ; en général plus élevé que le facteur moyen.", "grid factor once the electricity sold with guarantees of origin is taken out; usually higher than the average factor.", "[Mm]ix résiduels?", "[Rr]esidual mix(?:es)?"]);
  const s = GUIDE.find(x => x.id === "lexique");
  if (s) s.b = [["dl", CNT_LEXIQUE.map(x => [x[1], x[2], x[3], x[4]])]];
}
/* Section du mode d'emploi, après celle de la page Dérives (le module d'assemblage la range et la numérote). */
(function cbGuide() {
  if (GUIDE.some(s => s.id === "carbone")) return;
  const k = GUIDE.findIndex(s => s.id === "mod-derives" || s.id === "derives"), u = GUIDE.findIndex(s => s.id === "ues");
  GUIDE.splice(k >= 0 ? k + 1 : u >= 0 ? u + 1 : GUIDE.length, 0, { id: "carbone", t: ["5. Émissions de gaz à effet de serre (GHG Protocol)", "5. Greenhouse gas emissions (GHG Protocol)"], b: [
    ["p", "La Vue d'ensemble et la Revue montrent côte à côte trois chiffres : le Scope 1 (combustibles brûlés sur site), le Scope 2 selon l'approche localisation (facteur moyen du réseau du pays, année par année) et le Scope 2 selon l'approche marché (garanties d'origine, facteur du fournisseur, sinon mix résiduel). L'amont des combustibles et les pertes en ligne sont donnés à part (Scope 3, catégorie 3). Les facteurs viennent de la Base Carbone de l'ADEME, avec leur identifiant et leur année ; une année non publiée prend la dernière valeur publiée, et la page le dit.",
      "The Overview and the Review show three figures side by side: Scope 1 (fuels burnt on site), Scope 2 under the location-based method (the country's grid average factor, year by year) and Scope 2 under the market-based method (guarantees of origin, supplier factor, otherwise residual mix). Fuel upstream and grid losses are given separately (Scope 3, category 3). The factors come from ADEME's Base Carbone, with their identifier and year; a year not yet published takes the latest published value, and the page says so."],
    ["p", "Les hypothèses se règlent sur la page Dérives, dans « Coût et carbone : hypothèses » : pays du site, gaz relevé en PCS ou en PCI, part de l'électricité couverte par des garanties d'origine et leur facteur, facteur du fournisseur, et, année par année, facteur de localisation et mix résiduel. Aucun mix résiduel n'est fourni par défaut : sans lui, l'approche marché reprend le facteur moyen du réseau, qui sous-estime, et la page le signale. Les montants en CO₂e des dérives, à côté des euros (Vue d'ensemble, page Dérives, Veille), gardent le facteur de valorisation des écarts, un seul par énergie, amont compris : ils ne s'additionnent pas aux Scopes 1 et 2, et une ligne de rapprochement relie les deux facteurs.",
      "The assumptions are set on the Drifts page, under “Cost and carbon: assumptions”: site country, gas metered in GCV or NCV, share of electricity covered by guarantees of origin and their factor, supplier factor, and, year by year, location-based factor and residual mix. No residual mix is provided by default: without it, the market-based figure falls back on the grid average factor, which understates, and the page flags it. Drift CO₂e amounts, next to the euros (Overview, Drifts page, Watch), keep the drift valuation factor, one per energy, upstream included: they do not add up to Scopes 1 and 2, and a reconciliation line links the two factors."]] });
})();
