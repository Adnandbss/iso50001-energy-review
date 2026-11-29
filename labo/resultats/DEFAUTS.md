# Défauts de la Vue d'ensemble reproduits sur le bâtiment 6412 (généré par `labo/scripts/defauts.js`)

Textes tels que la page les produit (`accTitre`, `accSous`, `accBilan`, `accAtterrissage`, `accDerives`), sur les données hebdomadaires de `convertir.py`. Depuis le report des correctifs dans la plateforme (28 novembre 2026), ce fichier montre la page corrigée ; les textes d'avant (« 440 % », « 0 Wh par mois ») et l'analyse sont dans `labo/RAPPORT.md`, section 6.

### A. Fichier électricité + chaleur, correspondance proposée par les règles de l'intégration (sans correction)
- Rôles proposés : Semaine → date ; ElImp → consommation (À préciser, UES) ; Chaleur → consommation (À préciser, UES) ; Tout moyenne → facteur ; DJ10 → facteur ; DJ11 → facteur ; DJ12 → facteur ; DJ13 → facteur ; DJ14 → facteur ; DJ15 → facteur ; DJ16 → facteur ; DJ17 → facteur ; DJ18 → facteur ; DJ19 → facteur ; DJ20 → facteur ; DJ21 → facteur ; DJ22 → facteur
- Modèles : ElImp : 2 valeur(s) écartée(s) du calage ; Chaleur : 1 valeur(s) écartée(s) du calage
- Titre : « Les usages suivis consomment 1,6 % de moins que leur référence »
- Sous-titre : « Sur 12 mois · −19,9 MWh · aucune surconsommation en cours »
  - À préciser : réel 1,22 GWh, référence 1,24 GWh (−1,6 %) sur 101 semaines
- Surconsommations en cours comptées dans la phrase (d.nb) : 0 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh
- Semaine en cause : 2021-12-13, chaleur 5,57 GWh pour une référence de 14,1 MWh (médiane de la série : 11,6 MWh)

### B. Même fichier, électricité et chaleur déclarées compteurs généraux (Site)
- Titre : « Le site consomme 1,6 % de moins que sa référence »
- Sous-titre : « Sur 12 mois · −19,7 MWh · aucune surconsommation en cours »
  - Électricité : réel 674 MWh, référence 692 MWh (−2,6 %) sur 52 semaines
  - Chaleur : réel 548 MWh, référence 550 MWh (−0,4 %) sur 49 semaines
- Carte « Atterrissage 2021 prévu » : 1,19 GWh, fourchette 1,18 GWh – 1,19 GWh (Électricité 657 MWh · Chaleur 530 MWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 0 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh

### C. Contre-épreuve : même chose sans la semaine aberrante
- Titre : « Le site consomme 1,5 % de moins que sa référence »
- Sous-titre : « Sur 12 mois · −18,8 MWh · aucune surconsommation en cours »
  - Électricité : réel 660 MWh, référence 677 MWh (−2,5 %) sur 51 semaines
  - Chaleur : réel 548 MWh, référence 550 MWh (−0,4 %) sur 49 semaines
- Carte « Atterrissage 2021 prévu » : 1,17 GWh, fourchette 1,16 GWh – 1,18 GWh (Électricité 643 MWh · Chaleur 530 MWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 0 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh

### D. Tous les compteurs du bâtiment : ElImp et HtTot généraux (Site), les autres en usages suivis (UES)
- Titre : « Le site consomme 1,6 % de moins que sa référence »
- Sous-titre : « Sur 12 mois · −19,7 MWh · aucune surconsommation en cours sur les compteurs généraux, mais une dans l'usage suivi « ElBoil » dont le compteur général ne dérive pas (4 077 € par mois) »
  - Électricité : réel 674 MWh, référence 692 MWh (−2,6 %) sur 52 semaines
  - Chaleur : réel 548 MWh, référence 550 MWh (−0,4 %) sur 49 semaines
- Carte « Atterrissage 2021 prévu » : 1,19 GWh, fourchette 1,18 GWh – 1,19 GWh (Électricité 657 MWh · Chaleur 530 MWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 1 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh
  - en cours : « ElBoil » (UES, Électricité) depuis S51 2021, 27,4 MWh par mois soit 4 077 €

### E. Comme D, avec un prix saisi pour la chaleur (60 €/MWh)
- Titre : « Le site consomme 1,6 % de moins que sa référence »
- Sous-titre : « Sur 12 mois · −19,7 MWh · −2 756 € · aucune surconsommation en cours sur les compteurs généraux, mais une dans l'usage suivi « ElBoil » dont le compteur général ne dérive pas (4 077 € par mois) »
  - Électricité : réel 674 MWh, référence 692 MWh (−2,6 %) sur 52 semaines
  - Chaleur : réel 548 MWh, référence 550 MWh (−0,4 %) sur 49 semaines
- Carte « Atterrissage 2021 prévu » : 1,19 GWh, fourchette 1,18 GWh – 1,19 GWh (Électricité 657 MWh · Chaleur 530 MWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 1 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh
  - en cours : « ElBoil » (UES, Électricité) depuis S51 2021, 27,4 MWh par mois soit 4 077 €

### F. Tous les compteurs, correspondance proposée par les règles (énergie « À préciser », tout en UES) : coût exprimé en énergie
- Titre : « Les usages suivis consomment 68,7 % de moins que leur référence »
- Sous-titre : « Sur 12 mois · −16,3 GWh · une surconsommation en cours représente 27,4 MWh par mois si rien ne change (prix non renseigné : À préciser) »
  - À préciser : réel 7,4 GWh, référence 23,7 GWh (−68,7 %) sur 317 semaines
- Surconsommations en cours comptées dans la phrase (d.nb) : 1 ; retenues pour le coût sans double compte : 1 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 82,2 MWh
  - en cours : « ElBoil » (UES, À préciser) depuis S51 2021, 27,4 MWh par mois (prix non renseigné)
