# Défauts de la Vue d'ensemble reproduits sur le bâtiment 6412 (généré par `labo/scripts/defauts.js`)

Textes tels que la page les produit (`accTitre`, `accSous`, `accBilan`, `accAtterrissage`, `accDerives`), sur les données hebdomadaires de `convertir.py`. Analyse et correctifs : `labo/RAPPORT.md`, section 6.

### A. Fichier électricité + chaleur, correspondance proposée par les règles de l'intégration (sans correction)
- Rôles proposés : Semaine → date ; ElImp → consommation (À préciser, UES) ; Chaleur → consommation (À préciser, UES) ; Tout moyenne → facteur
- Modèles : ElImp : 1 valeur(s) écartée(s) du calage ; Chaleur : 1 valeur(s) écartée(s) du calage
- Titre : « Les usages suivis consomment 440,8 % de plus que leur référence »
- Sous-titre : « Sur 12 mois · +5,53 GWh · aucune surconsommation en cours »
  - À préciser : réel 6,79 GWh, référence 1,26 GWh (+440,8 %) sur 102 semaines
- Surconsommations en cours comptées dans la phrase (d.nb) : 0 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh
- Semaine en cause : 2021-12-13, chaleur 5,57 GWh pour une référence de 14,2 MWh (médiane de la série : 11,6 MWh)

### B. Même fichier, électricité et chaleur déclarées compteurs généraux (Site)
- Titre : « Le site consomme 440,3 % de plus que sa référence »
- Sous-titre : « Sur 12 mois · +5,53 GWh · aucune surconsommation en cours »
  - Électricité : réel 674 MWh, référence 692 MWh (−2,6 %) sur 52 semaines
  - Chaleur : réel 6,11 GWh, référence 564 MWh (+983,2 %) sur 50 semaines
- Carte « Atterrissage 2021 prévu » : 6,75 GWh, fourchette 6,75 GWh – 6,76 GWh (Électricité 657 MWh · Chaleur 6,1 GWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 0 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh

### C. Contre-épreuve : même chose sans la semaine aberrante
- Titre : « Le site consomme 1,5 % de moins que sa référence »
- Sous-titre : « Sur 12 mois · −18,8 MWh · aucune surconsommation en cours »
  - Électricité : réel 660 MWh, référence 677 MWh (−2,5 %) sur 51 semaines
  - Chaleur : réel 548 MWh, référence 550 MWh (−0,4 %) sur 49 semaines
- Carte « Atterrissage 2021 prévu » : 1,17 GWh, fourchette 1,17 GWh – 1,18 GWh (Électricité 643 MWh · Chaleur 530 MWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 0 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh

### D. Tous les compteurs du bâtiment : ElImp et HtTot généraux (Site), les autres en usages suivis (UES)
- Titre : « Le site consomme 440,3 % de plus que sa référence »
- Sous-titre : « Sur 12 mois · +5,53 GWh · une surconsommation en cours coûte 0 Wh par mois si rien ne change »
  - Électricité : réel 674 MWh, référence 692 MWh (−2,6 %) sur 52 semaines
  - Chaleur : réel 6,11 GWh, référence 564 MWh (+983,2 %) sur 50 semaines
- Carte « Atterrissage 2021 prévu » : 6,75 GWh, fourchette 6,75 GWh – 6,76 GWh (Électricité 657 MWh · Chaleur 6,1 GWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 1 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh
  - en cours : « ElBoil » (UES, Électricité) depuis S51 2021, 27,4 MWh par mois soit 4 077 €

### E. Comme D, avec un prix saisi pour la chaleur (60 €/MWh) : la phrase ne change pas
- Titre : « Le site consomme 440,3 % de plus que sa référence »
- Sous-titre : « Sur 12 mois · +5,53 GWh · +330,3 k€ · une surconsommation en cours coûte 0 Wh par mois si rien ne change »
  - Électricité : réel 674 MWh, référence 692 MWh (−2,6 %) sur 52 semaines
  - Chaleur : réel 6,11 GWh, référence 564 MWh (+983,2 %) sur 50 semaines
- Carte « Atterrissage 2021 prévu » : 6,75 GWh, fourchette 6,75 GWh – 6,76 GWh (Électricité 657 MWh · Chaleur 6,1 GWh)
- Surconsommations en cours comptées dans la phrase (d.nb) : 1 ; retenues pour le coût sans double compte : 0 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 0 Wh
  - en cours : « ElBoil » (UES, Électricité) depuis S51 2021, 27,4 MWh par mois soit 4 077 €

### F. Tous les compteurs, correspondance proposée par les règles (énergie « À préciser », tout en UES) : coût exprimé en énergie
- Titre : « Les usages suivis consomment 44,9 % de moins que leur référence »
- Sous-titre : « Sur 12 mois · −10,5 GWh · une surconsommation en cours coûte 27,4 MWh par mois si rien ne change »
  - À préciser : réel 13 GWh, référence 23,5 GWh (−44,9 %) sur 318 semaines
- Surconsommations en cours comptées dans la phrase (d.nb) : 1 ; retenues pour le coût sans double compte : 1 ; coût sur 3 mois (cout3) : null ; énergie sur 3 mois (wh3) : 82,2 MWh
  - en cours : « ElBoil » (UES, À préciser) depuis S51 2021, 27,4 MWh par mois (prix non renseigné)
