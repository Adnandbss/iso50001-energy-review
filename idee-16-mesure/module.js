/* ============================================================================
   Module « Mesure et vérification » (idee-16-mesure, préfixe mv)
   Indicateurs de calage des modèles de référence au sens de l'ASHRAE Guideline 14-2014 (CV(RMSE), NMBE, seuils mensuels 15 % / ±5 %,
   horaires 30 % / ±10 %) et incertitude des économies (formule approchée de Reddy et Claridge 2000, reprise par G14 : facteur 1,26,
   t de Student, autocorrélation de rang 1). Les données hebdomadaires et journalières sont agrégées en mois calendaires complets.
   Sources, choix et limites : idee-16-mesure/NOTES.md.
   ============================================================================ */
const MV = { seuils: { mois: { cv: 0.15, nmbe: 0.05 }, heure: { cv: 0.30, nmbe: 0.10 } }, confiance: 0.90, moisRef: 12, facteur: 1.26, ddlMin: 1 };
/* Texte fixe : sa traduction est déclarée là où il est écrit. */
const mvT = (fr, en) => { if (!EN.has(fr)) ajouterTraductions([[fr, en]]); return fr; };
let mvMemo = { modele: null, series: new Map() };
AU_CHARGEMENT.push(() => { mvMemo = { modele: null, series: new Map() }; });
