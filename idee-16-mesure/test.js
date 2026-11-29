/* Tests du module « Mesure et vérification » (idee-16-mesure).
   Lancer : bash outillage/tout-tester.sh .   ou   node outillage/banc.js assemble.js idee-16-mesure/test.js */
verifier.bavard = false;
verifier(MV.seuils.mois.cv === 0.15 && MV.seuils.mois.nmbe === 0.05 && MV.seuils.heure.cv === 0.30 && MV.seuils.heure.nmbe === 0.10, "seuils de calage d'ASHRAE G14 : mensuel 15 % / ±5 %, horaire 30 % / ±10 %");
verifier(__reseau.length === 0, "aucun appel réseau");
