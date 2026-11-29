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
const CB_POSTES = { combustion: "Combustion à la centrale", amont: "Amont", pertes: "Transport et distribution (pertes)", total: "total de la fiche" };
/* [énergie, année des données, identifiant ADEME, base (PCS, PCI ou null), combustion, amont, pertes, total, millésime affiché] */
const CB_FICHES = [
  ["electricite", 2019, 28332, null, 0.0418, 0.0135, 0.0054, 0.0607, "Année 2019"],
  ["electricite", 2020, 28333, null, 0.0407, 0.0138, 0.0054, 0.0599, "Année 2020"],
  ["electricite", 2021, 37091, null, 0.038, 0.0138, 0.00515, 0.0569, "Année 2021"],
  ["electricite", 2022, 42513, null, 0.0338, 0.0135, 0.00474, 0.052, "Année 2022"],
  ["electricite", 2023, 43273, null, 0.0394, 0.0133, 0.0053, 0.058, "Année 2023"],
  ["electricite", 2024, 43642, null, 0.035, 0.0131, 0.0038, 0.0519, "Données valides pour l'année 2024"],
  ["gaz", 2022, 37133, "PCS", 0.181, 0.0344, null, 0.215, "Gaz naturel - 2022, validité 28/02/2025"],
  ["gaz", 2022, 37132, "PCI", 0.201, 0.0382, null, 0.239, "Gaz naturel - 2022, validité 28/02/2025"],
  ["fioul", 2017, 14085, "PCI", 0.272, 0.0527, null, 0.325, "validité « déc-17 »"],
  ["propane", 2017, 13558, "PCI", 0.233, 0.0382, null, 0.271, "validité « déc-17 »"]];
const CB_FACTEURS = CB_FICHES.flatMap(([energie, annee, id, base, combustion, amont, pertes, total, millesime]) =>
  [["combustion", combustion], ["amont", amont], ["pertes", pertes], ["total", total]].filter(p => p[1] != null).map(([poste, valeur]) => ({
    pays: "FR", energie, annee, id, base, poste, valeur, unite: "kgCO2e/kWh", millesime,
    scope: poste === "combustion" ? (energie === "electricite" ? 2 : 1) : poste === "total" ? null : 3,
    source: "ADEME Base Carbone V23.6, identifiant " + id + ", poste « " + CB_POSTES[poste] + " »" + (base ? ", kWh " + base : ""),
    url: CB_API + id, lu: CB_LU, secondaire: false })));
/* Garantie d'origine renouvelable : le facteur de la production qu'elle certifie (0 pour l'éolien, le solaire, l'hydraulique). */
const CB_GO_DEFAUT = { valeur: 0, unite: "kgCO2e/kWh", source: "GHG Protocol, Scope 2 Guidance (2015), chapitres 6 et 7 : approche marché, certificats d'origine renouvelable",
  url: "https://ghgprotocol.org/scope-2-guidance", lu: CB_LU };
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
  return { valeur: f.valeur, anneeSource: f.annee, repli: f.annee !== annee, source: f.source, url: f.url, id: f.id, base, millesime: f.millesime };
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
/* CO2e d'un épisode de dérive : chaque écart daté × facteur de son année (localisation par défaut). En kgCO2e. */
function cbEcartCo2(ep, methode) {
  const A = ep.analyse;
  let kg = 0;
  for (let k = ep.iFin - ep.n + 1; k <= ep.iFin; k++) {
    if (A.ecart[k] == null) continue;
    const F = cbFacteursAn(ep.energie, cbAn(A.S.debuts[k])), f = methode === "mb" ? F.mb : F.lb;
    if (!f) return null;
    kg += A.ecart[k] / 1000 * f.valeur;
  }
  return kg;
}
/* CO2e d'une consommation projetée (Wh) : facteur de l'année de la fin des données (ou de t). */
function cbCo2Wh(energie, wh, t) {
  if (wh == null || !isFinite(wh) || !etat.modele) return null;
  const F = cbFacteursAn(energie, cbAn(t == null ? etat.modele.fin : t));
  return F.lb ? wh / 1000 * F.lb.valeur : null;
}
AU_CHARGEMENT.push(() => cbMemo.clear());
