# Chronos-3 face à la méthode de la page, sur les 51 compteurs de Drammen

*Généré par `labo/scripts/chronos3.py --resumer`. Protocole, lecture et limites : `labo/RAPPORT.md`, section 12.*

Médiane des séries (chaque compteur pèse autant). Mêmes origines et mêmes échéances pour toutes les méthodes. « Mieux / pire que la page » et « que la naïve » : erreur (WAPE) plus basse ou plus haute de plus de 10 %, la règle de la page. « Améliorées / dégradées » : erreur de la série plus basse ou plus haute de plus de 1 % (relatif) que celle de la page, la règle de la section 4 du rapport ; p : test des rangs signés de Wilcoxon sur les écarts par série (approximation normale). « Séries bien couvertes » : celles dont la fourchette contient entre 70 et 90 % des réels.

## Horizon 13 semaines

| Méthode | Erreur médiane (WAPE) | Erreur absolue moyenne (MAPE) | Biais | Réels dans la fourchette à 80 % | Largeur de la fourchette | Score d'intervalle | Séries bien couvertes | Mieux / pire que la naïve | Mieux / pire que la page | Améliorées / dégradées | p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Page, protocole strict | 19,6 % | 22,2 % | +1,0 % | 77,9 % | 59,8 % | 0,879 | 38 / 51 | 35 / 1 | — | — | — |
| Page, fourchette recalibrée | 19,6 % | 22,2 % | +1,0 % | 82,2 % | 67,5 % | 0,931 | 47 / 51 | 35 / 1 | — | — | — |
| Laboratoire, calendrier imposé + fourchette recalibrée | 19,2 % | 21,3 % | +1,2 % | 82,3 % | 62,2 % | 0,887 | 47 / 51 | 41 / 0 | 3 / 0 | 28 / 6 | < 0,001 |
| Chronos-3 tiny, seul | 17,8 % | 22,2 % | -0,2 % | 84,3 % | 65,8 % | 0,858 | 49 / 51 | 42 / 0 | 14 / 5 | 29 / 16 | 0,028 |
| Chronos-3 tiny, meteo passee | 17,0 % | 20,8 % | -2,2 % | 81,9 % | 57,1 % | 0,821 | 50 / 51 | 48 / 0 | 20 / 0 | 41 / 8 | < 0,001 |
| Chronos-3 tiny, meteo normales | 18,1 % | 21,3 % | +1,2 % | 56,0 % | 34,0 % | 0,954 | 8 / 51 | 46 / 0 | 16 / 1 | 34 / 7 | < 0,001 |
| Chronos-3 base, seul | 18,0 % | 21,5 % | -0,3 % | 85,1 % | 69,2 % | 0,879 | 47 / 51 | 44 / 0 | 17 / 2 | 36 / 13 | 0,001 |
| Chronos-3 base, meteo passee | 16,6 % | 20,3 % | +0,1 % | 80,3 % | 55,1 % | 0,784 | 50 / 51 | 50 / 0 | 30 / 0 | 47 / 4 | < 0,001 |
| Chronos-3 base, meteo normales | 17,8 % | 21,8 % | +2,7 % | 55,2 % | 32,2 % | 0,950 | 6 / 51 | 42 / 0 | 17 / 3 | 28 / 13 | 0,001 |

Méthode naïve (même semaine un an plus tôt) : erreur médiane 22,6 %.

## Horizon 26 semaines

| Méthode | Erreur médiane (WAPE) | Erreur absolue moyenne (MAPE) | Biais | Réels dans la fourchette à 80 % | Largeur de la fourchette | Score d'intervalle | Séries bien couvertes | Mieux / pire que la naïve | Mieux / pire que la page | Améliorées / dégradées | p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Page, protocole strict | 20,0 % | 23,1 % | +0,6 % | 77,5 % | 60,3 % | 0,896 | 40 / 51 | 34 / 1 | — | — | — |
| Page, fourchette recalibrée | 20,0 % | 23,1 % | +0,6 % | 81,9 % | 71,7 % | 0,962 | 44 / 51 | 34 / 1 | — | — | — |
| Laboratoire, calendrier imposé + fourchette recalibrée | 19,6 % | 21,7 % | +0,7 % | 81,8 % | 65,6 % | 0,918 | 45 / 51 | 42 / 0 | 4 / 0 | 32 / 6 | < 0,001 |
| Chronos-3 tiny, seul | 21,2 % | 27,0 % | +1,3 % | 86,4 % | 79,9 % | 1,003 | 43 / 51 | 27 / 4 | 5 / 19 | 11 / 35 | 0,001 |
| Chronos-3 tiny, meteo passee | 18,6 % | 22,3 % | -2,3 % | 82,5 % | 61,3 % | 0,904 | 49 / 51 | 41 / 0 | 14 / 4 | 33 / 14 | < 0,001 |
| Chronos-3 tiny, meteo normales | 19,6 % | 22,2 % | +0,8 % | 58,8 % | 37,7 % | 0,996 | 9 / 51 | 44 / 0 | 12 / 2 | 28 / 13 | 0,001 |
| Chronos-3 base, seul | 20,1 % | 24,7 % | +1,2 % | 87,7 % | 84,7 % | 1,024 | 34 / 51 | 33 / 3 | 7 / 15 | 25 / 22 | 0,542 |
| Chronos-3 base, meteo passee | 18,4 % | 22,1 % | +0,5 % | 82,7 % | 61,2 % | 0,838 | 49 / 51 | 49 / 0 | 18 / 2 | 44 / 5 | < 0,001 |
| Chronos-3 base, meteo normales | 19,4 % | 22,2 % | +1,8 % | 59,9 % | 37,4 % | 1,021 | 10 / 51 | 43 / 0 | 13 / 3 | 27 / 18 | 0,015 |

Méthode naïve (même semaine un an plus tôt) : erreur médiane 22,9 %.

## Horizon 52 semaines

| Méthode | Erreur médiane (WAPE) | Erreur absolue moyenne (MAPE) | Biais | Réels dans la fourchette à 80 % | Largeur de la fourchette | Score d'intervalle | Séries bien couvertes | Mieux / pire que la naïve | Mieux / pire que la page | Améliorées / dégradées | p |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Page, protocole strict | 19,8 % | 22,5 % | +0,9 % | 76,0 % | 58,1 % | 0,905 | 37 / 51 | 34 / 3 | — | — | — |
| Page, fourchette recalibrée | 19,8 % | 22,5 % | +0,9 % | 80,1 % | 71,0 % | 1,006 | 43 / 51 | 34 / 3 | — | — | — |
| Laboratoire, calendrier imposé + fourchette recalibrée | 19,5 % | 21,7 % | +1,1 % | 81,8 % | 65,6 % | 0,958 | 41 / 51 | 41 / 0 | 4 / 0 | 34 / 4 | < 0,001 |
| Chronos-3 tiny, seul | 21,2 % | 28,1 % | +1,5 % | 89,3 % | 97,0 % | 1,158 | 27 / 51 | 18 / 6 | 2 / 24 | 8 / 41 | < 0,001 |
| Chronos-3 tiny, meteo passee | 19,8 % | 23,9 % | -1,5 % | 83,0 % | 64,5 % | 0,935 | 46 / 51 | 35 / 0 | 10 / 8 | 26 / 20 | 0,219 |
| Chronos-3 tiny, meteo normales | 19,8 % | 21,7 % | +0,8 % | 59,6 % | 38,0 % | 1,057 | 10 / 51 | 39 / 0 | 10 / 2 | 24 / 22 | 0,115 |
| Chronos-3 base, seul | 20,2 % | 26,2 % | +0,8 % | 91,6 % | 104,7 % | 1,188 | 19 / 51 | 27 / 5 | 4 / 13 | 21 / 27 | 0,072 |
| Chronos-3 base, meteo passee | 18,7 % | 22,3 % | +1,1 % | 84,3 % | 65,9 % | 0,865 | 36 / 51 | 47 / 0 | 17 / 2 | 43 / 6 | < 0,001 |
| Chronos-3 base, meteo normales | 20,3 % | 22,4 % | +1,1 % | 62,1 % | 41,7 % | 1,011 | 11 / 51 | 37 / 0 | 10 / 6 | 23 / 24 | 0,383 |

Méthode naïve (même semaine un an plus tôt) : erreur médiane 22,3 %.

## À 26 semaines, par échéance (erreur médiane)

| Méthode | Semaines 1 à 4 | 5 à 13 | 14 à 26 |
|---|---:|---:|---:|
| Page, protocole strict | 20,1 % | 20,8 % | 19,3 % |
| Laboratoire, calendrier imposé + fourchette recalibrée | 19,1 % | 20,4 % | 19,1 % |
| Chronos-3 tiny, seul | 15,3 % | 20,2 % | 22,7 % |
| Chronos-3 tiny, meteo passee | 15,2 % | 18,7 % | 19,5 % |
| Chronos-3 tiny, meteo normales | 17,0 % | 19,6 % | 19,2 % |
| Chronos-3 base, seul | 15,4 % | 20,1 % | 20,7 % |
| Chronos-3 base, meteo passee | 14,9 % | 18,5 % | 19,2 % |
| Chronos-3 base, meteo normales | 16,6 % | 19,9 % | 19,2 % |

## À 52 semaines, par échéance (erreur médiane)

| Méthode | Semaines 1 à 4 | 5 à 13 | 14 à 26 | 27 à 52 |
|---|---:|---:|---:|---:|
| Page, protocole strict | 19,9 % | 21,3 % | 20,8 % | 19,0 % |
| Laboratoire, calendrier imposé + fourchette recalibrée | 19,1 % | 20,7 % | 19,8 % | 18,4 % |
| Chronos-3 tiny, seul | 15,6 % | 20,3 % | 24,8 % | 21,8 % |
| Chronos-3 tiny, meteo passee | 15,3 % | 19,1 % | 20,4 % | 19,9 % |
| Chronos-3 tiny, meteo normales | 17,2 % | 20,2 % | 19,8 % | 19,3 % |
| Chronos-3 base, seul | 15,4 % | 20,3 % | 22,2 % | 19,4 % |
| Chronos-3 base, meteo passee | 14,9 % | 18,6 % | 20,3 % | 18,1 % |
| Chronos-3 base, meteo normales | 17,1 % | 19,6 % | 20,2 % | 20,1 % |

## À 26 semaines, par famille de compteurs (erreur médiane)

| Méthode | Électricité (45) | Chaleur (6) | Bureaux (2) | Crèche (20) | Maison de retraite (7) | École (16) |
|---|---:|---:|---:|---:|---:|---:|
| Page, protocole strict | 18,4 % | 28,3 % | 14,2 % | 20,0 % | 10,9 % | 21,5 % |
| Laboratoire, calendrier imposé + fourchette recalibrée | 17,3 % | 28,4 % | 13,3 % | 19,5 % | 11,0 % | 20,6 % |
| Chronos-3 tiny, seul | 19,3 % | 25,8 % | 14,9 % | 20,7 % | 11,7 % | 22,9 % |
| Chronos-3 tiny, meteo passee | 17,7 % | 24,5 % | 12,8 % | 18,6 % | 11,6 % | 19,5 % |
| Chronos-3 tiny, meteo normales | 18,2 % | 25,3 % | 13,1 % | 19,7 % | 10,6 % | 20,4 % |
| Chronos-3 base, seul | 18,8 % | 25,3 % | 15,2 % | 19,6 % | 11,0 % | 20,8 % |
| Chronos-3 base, meteo passee | 17,2 % | 24,1 % | 12,6 % | 18,6 % | 10,6 % | 19,0 % |
| Chronos-3 base, meteo normales | 18,1 % | 25,9 % | 13,5 % | 19,4 % | 11,6 % | 20,8 % |

## Fermeture du printemps 2020 (semaines du 9 mars au 4 mai), électricité, horizon 26 semaines

Erreur cumulée (Σ|prévu − réel| ÷ Σ réel) et biais sur les seules semaines visées dans cette période.

| Méthode | Bureaux | Crèche | Maison de retraite | École |
|---|---:|---:|---:|---:|
| Page, protocole strict | 19,5 % (biais +16,3 %) | 30,6 % (biais +25,3 %) | 10,8 % (biais +5,6 %) | 38,2 % (biais +33,8 %) |
| Méthode naïve | 18,7 % (biais +2,6 %) | 24,0 % (biais +12,0 %) | 10,4 % (biais -2,3 %) | 31,3 % (biais +21,0 %) |
| Chronos-3 tiny, seul | 15,9 % (biais +3,3 %) | 19,0 % (biais +6,8 %) | 8,7 % (biais -5,5 %) | 23,2 % (biais +13,6 %) |
| Chronos-3 tiny, meteo passee | 14,5 % (biais +2,0 %) | 18,0 % (biais +3,6 %) | 9,6 % (biais -7,5 %) | 20,6 % (biais +9,9 %) |
| Chronos-3 tiny, meteo normales | 17,6 % (biais +10,6 %) | 28,0 % (biais +21,6 %) | 8,3 % (biais +2,0 %) | 33,3 % (biais +26,8 %) |
| Chronos-3 base, seul | 18,2 % (biais +4,6 %) | 22,4 % (biais +13,2 %) | 7,3 % (biais -2,3 %) | 27,1 % (biais +19,2 %) |
| Chronos-3 base, meteo passee | 18,7 % (biais +12,3 %) | 26,9 % (biais +21,2 %) | 7,8 % (biais +1,8 %) | 31,9 % (biais +26,9 %) |
| Chronos-3 base, meteo normales | 20,9 % (biais +13,6 %) | 29,3 % (biais +23,0 %) | 8,5 % (biais +1,5 %) | 34,9 % (biais +28,8 %) |

## Séries nettement moins bien prévues que par la page (erreur plus haute de plus de 10 %), avec la météo passée

| Méthode | Horizon | Bâtiment | Série | Erreur | Erreur de la page |
|---|---:|---|---|---:|---:|
| Chronos-3 tiny, meteo passee | 26 semaines | 6396 | Électricité importée (Crèche Électricité) | 15,9 % | 14,1 % |
| Chronos-3 tiny, meteo passee | 26 semaines | 6409 | Électricité importée (Crèche Électricité) | 17,7 % | 16,0 % |
| Chronos-3 tiny, meteo passee | 26 semaines | 6428 | Électricité importée (Crèche Électricité) | 40,3 % | 35,2 % |
| Chronos-3 tiny, meteo passee | 26 semaines | 6438 | Électricité importée (École Électricité) | 16,6 % | 14,6 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6404 | Chaleur (École Chaleur) | 32,9 % | 28,9 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6396 | Électricité importée (Crèche Électricité) | 15,5 % | 13,4 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6409 | Électricité importée (Crèche Électricité) | 18,4 % | 16,1 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6418 | Électricité importée (École Électricité) | 17,0 % | 14,6 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6412 | Électricité importée (Maison de retraite Électricité) | 13,7 % | 12,0 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6428 | Électricité importée (Crèche Électricité) | 48,3 % | 36,7 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6438 | Électricité importée (École Électricité) | 17,3 % | 14,4 % |
| Chronos-3 tiny, meteo passee | 52 semaines | 6439 | Électricité importée (Crèche Électricité) | 22,4 % | 19,8 % |
| Chronos-3 base, meteo passee | 26 semaines | 6428 | Électricité importée (Crèche Électricité) | 39,4 % | 35,2 % |
| Chronos-3 base, meteo passee | 26 semaines | 6438 | Électricité importée (École Électricité) | 16,1 % | 14,6 % |
| Chronos-3 base, meteo passee | 52 semaines | 6428 | Électricité importée (Crèche Électricité) | 50,0 % | 36,7 % |
| Chronos-3 base, meteo passee | 52 semaines | 6438 | Électricité importée (École Électricité) | 16,2 % | 14,4 % |

## Calcul

7319 origines sur 51 séries. Prévisions gardées et manquantes par méthode :

- tiny, seul : 7319 gardées, 0 paires sans prévision
- tiny, meteo_passee : 7319 gardées, 0 paires sans prévision
- tiny, meteo_normales : 7319 gardées, 0 paires sans prévision
- base, seul : 7319 gardées, 0 paires sans prévision
- base, meteo_passee : 7319 gardées, 0 paires sans prévision
- base, meteo_normales : 7319 gardées, 0 paires sans prévision

## Contrôles avec le modèle (`--controle-lot`)

Sur un bâtiment, pour chaque variante. Lot : la même prévision faite seule, puis dans un lot d'autres origines des mêmes séries. Prévisions gardées : toutes celles du bâtiment sont rejouées et comparées à celles qui ont servi aux tableaux. Écart : plus grand écart entre les deux médianes sur les 52 semaines, rapporté à la moyenne de la prévision.

| Modèle | Paramètres | Variante | Bâtiment | Prévisions seules | Taille du lot | Écart maximal sans partage entre séries (réglage utilisé) | Écart maximal avec partage (réglage par défaut du modèle) | Prévisions gardées rejouées | Écart maximal avec les gardées |
|---|---:|---|---|---:|---:|---:|---:|---:|---:|
| tiny | 24,7 millions | seul | 6412 | 24 | 64 | 1,2e-06 | 46,9 % | 286 | 0,0e+00 |
| tiny | 24,7 millions | meteo passee | 6412 | 24 | 64 | 1,2e-06 | 27,5 % | 286 | 0,0e+00 |
| tiny | 24,7 millions | meteo normales | 6412 | 24 | 64 | 7,3e-07 | 19,6 % | 286 | 0,0e+00 |
| base | 473,4 millions | seul | 6412 | 24 | 64 | 1,0e-06 | 35,8 % | 286 | 8,0e-07 |
| base | 473,4 millions | meteo passee | 6412 | 24 | 64 | 4,2e-07 | 28,6 % | 286 | 7,4e-07 |
| base | 473,4 millions | meteo normales | 6412 | 24 | 64 | 3,8e-07 | 18,4 % | 286 | 6,0e-07 |
