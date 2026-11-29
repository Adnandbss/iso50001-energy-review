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
verifier(CB_GO_DEFAUT.valeur === 0 && /GHG Protocol/.test(CB_GO_DEFAUT.source) && /^https:/.test(CB_GO_DEFAUT.url), "garanties d'origine : 0 par défaut, source GHG Protocol");

/* ---- Compatibilité : les calculs d'origine ne bougent pas ---- */
verifier(co2De("Gaz", 1e6) === 215 && Math.abs(co2De("Electricité", 1e6) - 46.1) < 1e-9 && valoDe("Gaz").fe === 0.215, "co2De et valoDe inchangés (0,215 et 0,0461)");
verifier(__reseau.length === 0, "aucun appel réseau");
