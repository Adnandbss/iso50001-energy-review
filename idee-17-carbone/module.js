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

