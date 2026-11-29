# Fiabilité de la détection des dérives

*Généré par `node labo/scripts/derives.js` (graine « piste1-derives-2026 »). Méthode, lecture et limites : `labo/RAPPORT.md`, section 10. Ne pas modifier à la main.*

Données : COFACTOR Drammen Buildings Dataset, Zenodo, DOI 10.5281/zenodo.14752397, CC BY 4.0. 45 bâtiments, 51 séries (45 électricité, 6 chaleur). 147 débuts de dérive tirés parmi 5281 positions admissibles (6585 candidates ; exclues : 1212 avec un épisode ouvert la semaine d'avant, 92 sans relevé, 0 sans calage possible). Séries trop courtes pour 52 semaines d'historique et 26 de suivi : 6404|Chaleur, 6429|Chaleur. Séries d'électricité avec au moins 2 débuts : 45 sur 45.

Exécution : 2026-11-29, 44 s pour une passe sur 7 processus (138 s avec les deux passes du contrôle C3).

## Contrôles

| Contrôle | Résultat | Détail |
|---|---|---|
| C1 : `prevRecaler` à la dernière semaine = référence et erreur de la page ; détection sur la série seule = épisodes de la page | passe | 17 séries exactes, 34 écarts expliqués (semaine sans température : 2022-01-10) ; détection avec la référence de la page identique sur 51 séries sur 51 |
| C2 : injection par le CSV = injection en mémoire | passe | 6412, 206 semaines, écart maximal 2.1e-16 |
| C3 : même graine, même résultat | passe | seconde passe identique : oui ; autre graine (« piste1-derives-2026-bis ») : écart maximal des taux de détection 5,4 points, même décision : oui |
| C4 : taille 0 = bras témoin | passe | 294 cas identiques sur 294 |
| C5 : marche de +100 %, référence figée, électricité | passe | détectée 100,0 % des 135 cas, délai médian 1 semaine ; plus lents : 6402 (3, erreur 23 %), 6404 (3, erreur 28 %), 6414 (3, erreur 22 %), 6414 (6, erreur 27 %), 6418 (5, erreur 12 %), 6421 (5, erreur 28 %), 6421 (3, erreur 26 %), 6421 (3, erreur 24 %), 6429 (3, erreur 31 %), 6438 (3, erreur 15 %), 6444 (3, erreur 43 %), 6445 (2, erreur 23 %) |

## Référence figée (calée avant le début de la dérive)

Toutes séries. « Détectées » : part des cas où un épisode de surconsommation est ouvert dans les 26 semaines ; témoin : même série, mêmes fenêtres, sans dérive. Délai en semaines de dérive vues (1 = dès la première). Biais : écart estimé par l'épisode ÷ énergie injectée sur ses semaines − 1, médiane (Q1 à Q3).

| Forme | Taille | Cas (séries) | Détectées | Témoin | Délai médian [IC 95 %] | Q1–Q3 | ≤ 4 sem. (témoin) | ≤ 8 sem. (témoin) | ≤ 13 sem. (témoin) | Délai médian, tous cas | Biais à la détection | Biais à 26 sem. |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| marche | 3 % | 147 (49) | 63 % | 50 % | 6 [5 – 10] | 3–15,25 | 22 % (15 %) | 35 % (24 %) | 42 % (30 %) | 17 | +665 % (+380 % à +904 %, n = 92) | +865 % (+714 % à +1015 %, n = 18) |
| marche | 5 % | 147 (49) | 71 % | 50 % | 7 [5 – 10] | 3–16,25 | 26 % (15 %) | 39 % (24 %) | 48 % (30 %) | 14 | +329 % (+189 % à +492 %, n = 104) | +362 % (+186 % à +461 %, n = 31) |
| marche | 10 % | 147 (49) | 85 % | 50 % | 5 [3 – 7] | 3–12 | 37 % (15 %) | 56 % (24 %) | 65 % (30 %) | 7 | +125 % (+64 % à +219 %, n = 125) | +124 % (+53 % à +182 %, n = 55) |
| marche | 20 % | 147 (49) | 95 % | 50 % | 3 [3 – 3] | 1–5 | 67 % (15 %) | 82 % (24 %) | 88 % (30 %) | 3 | +40 % (+12 % à +92 %, n = 139) | +34 % (+11 % à +68 %, n = 95) |
| rampe | 3 % | 147 (49) | 59 % | 50 % | 10 [6 – 12] | 4,5–17 | 15 % (15 %) | 28 % (24 %) | 37 % (30 %) | 21 | +1066 % (+553 % à +2259 %, n = 87) | +865 % (+794 % à +1015 %, n = 18) |
| rampe | 5 % | 147 (49) | 68 % | 50 % | 10 [6,5 – 13] | 5–17 | 16 % (15 %) | 31 % (24 %) | 42 % (30 %) | 17 | +586 % (+319 % à +1294 %, n = 100) | +362 % (+186 % à +486 %, n = 31) |
| rampe | 10 % | 147 (49) | 79 % | 50 % | 10 [7 – 12] | 5–15 | 16 % (15 %) | 36 % (24 %) | 52 % (30 %) | 12 | +207 % (+113 % à +500 %, n = 116) | +126 % (+59 % à +182 %, n = 55) |
| rampe | 20 % | 147 (49) | 91 % | 50 % | 8 [7 – 10] | 5–12 | 22 % (15 %) | 47 % (24 %) | 74 % (30 %) | 9 | +93 % (+36 % à +225 %, n = 134) | +35 % (+15 % à +69 %, n = 94) |

Par énergie : détectées / témoin / délai médian des détectées.

| Forme | Taille | Électricité | Chaleur |
|---|---:|---:|---:|
| marche | 3 % | 61 % / 50 % / 6 (135 cas) | 75 % / 42 % / 13 (12 cas) |
| marche | 5 % | 70 % / 50 % / 7 (135 cas) | 75 % / 42 % / 13 (12 cas) |
| marche | 10 % | 84 % / 50 % / 5 (135 cas) | 92 % / 42 % / 6 (12 cas) |
| marche | 20 % | 94 % / 50 % / 3 (135 cas) | 100 % / 42 % / 3 (12 cas) |
| rampe | 3 % | 59 % / 50 % / 9 (135 cas) | 67 % / 42 % / 15,5 (12 cas) |
| rampe | 5 % | 67 % / 50 % / 9 (135 cas) | 75 % / 42 % / 15 (12 cas) |
| rampe | 10 % | 79 % / 50 % / 9,5 (135 cas) | 83 % / 42 % / 13,5 (12 cas) |
| rampe | 20 % | 91 % / 50 % / 8 (135 cas) | 92 % / 42 % / 10 (12 cas) |

## Référence recalée chaque semaine sur tout ce qui est connu

Toutes séries. « Détectées » : part des cas où un épisode de surconsommation est ouvert dans les 26 semaines ; témoin : même série, mêmes fenêtres, sans dérive. Délai en semaines de dérive vues (1 = dès la première). Biais : écart estimé par l'épisode ÷ énergie injectée sur ses semaines − 1, médiane (Q1 à Q3).

| Forme | Taille | Cas (séries) | Détectées | Témoin | Délai médian [IC 95 %] | Q1–Q3 | ≤ 4 sem. (témoin) | ≤ 8 sem. (témoin) | ≤ 13 sem. (témoin) | Délai médian, tous cas | Biais à la détection | Biais à 26 sem. |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| marche | 3 % | 147 (49) | 62 % | 48 % | 8 [6 – 11,5] | 4–17 | 18 % (10 %) | 33 % (22 %) | 41 % (29 %) | 19 | +659 % (+358 % à +831 %, n = 91) | +809 % (+614 % à +1047 %, n = 15) |
| marche | 5 % | 147 (49) | 68 % | 48 % | 7 [5 – 10] | 3–17 | 25 % (10 %) | 37 % (22 %) | 44 % (29 %) | 17 | +334 % (+194 % à +454 %, n = 100) | +454 % (+280 % à +535 %, n = 17) |
| marche | 10 % | 147 (49) | 82 % | 48 % | 5 [3 – 7] | 3–12,5 | 36 % (10 %) | 52 % (22 %) | 61 % (29 %) | 8 | +98 % (+48 % à +190 %, n = 120) | +120 % (+35 % à +168 %, n = 32) |
| marche | 20 % | 147 (49) | 93 % | 48 % | 3 [3 – 3] | 1–5,25 | 64 % (10 %) | 78 % (22 %) | 84 % (29 %) | 3 | +15 % (−6 % à +53 %, n = 136) | +4 % (−17 % à +37 %, n = 65) |
| rampe | 3 % | 147 (49) | 61 % | 48 % | 11 [8 – 14] | 5–19 | 13 % (10 %) | 27 % (22 %) | 36 % (29 %) | 21 | +963 % (+582 % à +1999 %, n = 90) | +801 % (+622 % à +966 %, n = 16) |
| rampe | 5 % | 147 (49) | 65 % | 48 % | 10,5 [8 – 13,5] | 5–17,25 | 13 % (10 %) | 28 % (22 %) | 38 % (29 %) | 19 | +530 % (+260 % à +1173 %, n = 96) | +447 % (+309 % à +510 %, n = 19) |
| rampe | 10 % | 147 (49) | 77 % | 48 % | 10 [8 – 12] | 5–15 | 16 % (10 %) | 34 % (22 %) | 50 % (29 %) | 13 | +191 % (+92 % à +474 %, n = 113) | +123 % (+34 % à +163 %, n = 35) |
| rampe | 20 % | 147 (49) | 90 % | 48 % | 9 [7 – 11] | 5–12 | 20 % (10 %) | 43 % (22 %) | 71 % (29 %) | 10 | +55 % (+15 % à +187 %, n = 133) | +2 % (−16 % à +34 %, n = 71) |

Par énergie : détectées / témoin / délai médian des détectées.

| Forme | Taille | Électricité | Chaleur |
|---|---:|---:|---:|
| marche | 3 % | 60 % / 48 % / 7 (135 cas) | 83 % / 50 % / 16 (12 cas) |
| marche | 5 % | 67 % / 48 % / 6 (135 cas) | 83 % / 50 % / 15,5 (12 cas) |
| marche | 10 % | 81 % / 48 % / 5 (135 cas) | 92 % / 50 % / 9 (12 cas) |
| marche | 20 % | 93 % / 48 % / 3 (135 cas) | 92 % / 50 % / 3 (12 cas) |
| rampe | 3 % | 60 % / 48 % / 10 (135 cas) | 75 % / 50 % / 20 (12 cas) |
| rampe | 5 % | 64 % / 48 % / 10 (135 cas) | 83 % / 50 % / 14,5 (12 cas) |
| rampe | 10 % | 76 % / 48 % / 10 (135 cas) | 83 % / 50 % / 13,5 (12 cas) |
| rampe | 20 % | 90 % / 48 % / 9 (135 cas) | 92 % / 50 % / 10 (12 cas) |

## Détection a posteriori

Marche de D semaines, terminée ; la série est analysée en entier. Part des cas où un épisode de surconsommation recouvre la dérive (toutes séries). Témoin : mêmes semaines, sans dérive.

| Mode | D | Témoin | 3 % | 5 % | 10 % | 20 % |
|---|---:|---:|---:|---:|---:|---:|
| figee | 4 | 18 % | 26 % | 29 % | 41 % | 69 % |
| figee | 8 | 26 % | 37 % | 41 % | 57 % | 82 % |
| figee | 13 | 31 % | 44 % | 50 % | 65 % | 88 % |
| figee | 26 | 52 % | 64 % | 71 % | 85 % | 95 % |
| recalee | 4 | 12 % | 16 % | 22 % | 32 % | 59 % |
| recalee | 8 | 24 % | 31 % | 36 % | 50 % | 72 % |
| recalee | 13 | 28 % | 37 % | 40 % | 61 % | 80 % |
| recalee | 26 | 46 % | 59 % | 65 % | 77 % | 89 % |

## Fausses alertes sur les séries non modifiées

Nouvelles ouvertures d'un épisode de surconsommation, par an de suivi (après les 52 premières semaines comparées). Borne haute : sur des données réelles, une partie de ces alertes sont de vrais changements.

| Mode | Groupe | Séries | Années suivies | Alertes | Par an | Hors fermeture de 2020 | Hors 2020 | Médiane par série |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| figee | electricite | 45 | 137,8 | 216 | 1,6 | 1,7 | 1,5 | 1,3 |
| figee | chaleur | 4 | 11,8 | 15 | 1,3 | 1,3 | 1,4 | 1,2 |
| figee | tout | 49 | 149,7 | 231 | 1,5 | 1,6 | 1,5 | 1,3 |
| recalee | electricite | 45 | 137,8 | 207 | 1,5 | 1,6 | 1,5 | 1,6 |
| recalee | chaleur | 4 | 11,8 | 16 | 1,4 | 1,4 | 1,1 | 1,5 |
| recalee | tout | 49 | 149,7 | 223 | 1,5 | 1,6 | 1,5 | 1,6 |

## Point de décision

Critères, tous requis pour afficher une phrase sur la page Dérives : C1 à C5 passent ; au moins 40 séries d'électricité avec au moins 2 débuts ; pour la taille citée (marche, toutes séries) : détectée dans au moins 50 % des cas en 26 semaines, au moins 3 fois le taux du témoin, intervalle à 95 % du délai médian large d'au plus 4 semaines.

Contrôles : oui ; couverture : oui.

| Mode | Taille | Détectée ≥ 50 % | ≥ 3 × témoin | IC du délai ≤ 4 sem. | Solide |
|---|---:|---|---|---|---|
| figee | 3 % | oui | non | non | non |
| figee | 5 % | oui | non | non | non |
| figee | 10 % | oui | non | oui | non |
| figee | 20 % | oui | non | oui | non |
| recalee | 3 % | oui | non | non | non |
| recalee | 5 % | oui | non | non | non |
| recalee | 10 % | oui | non | oui | non |
| recalee | 20 % | oui | non | oui | non |

Référence figée : aucune taille ne remplit les critères. Référence recalée : aucune taille ne remplit les critères.

## Alertes de cohérence (non bloquantes)

- figee, marche : le délai médian monte de 0.03 à 0.05
- recalée au-dessus de figée : rampe 0.03
