# Résumé des mesures (généré par `labo/scripts/resumer.js`)

Jeu COFACTOR Drammen (Zenodo 10.5281/zenodo.14752397, CC BY 4.0), 45 bâtiments publics, semaines ISO 2018 à début 2022. Détail : `labo/RAPPORT.md`.
Erreurs sur toutes les échéances de 1 semaine à l'horizon, sur les mêmes origines pour toutes les variantes. WAPE = Σ|prévu − réel| ÷ Σ réel (l'« erreur moyenne » de la page Prévision) ; MAPE = moyenne des |prévu − réel| ÷ réel ; biais = Σ(prévu − réel) ÷ Σ réel ; couverture = part des réels dans la fourchette à 80 % ; score d'intervalle (Winkler, α = 0,2) ÷ Σ réel : plus bas = mieux, il pénalise à la fois la largeur et les réels hors fourchette. Méthode naïve : même semaine un an plus tôt, sinon dernière valeur. « Mieux / pire » : WAPE plus bas / plus haut que la naïve de plus de 10 %, la règle de la page.

## Contrôles

- Le script redonne `prevRetro` quand il reçoit les équations de l'outil : écart relatif maximal 0.0e+0 sur 30583 prévisions.
- Avec l'équation recalée à chaque origine, la vraie fonction `prevPrevoir` redonne la prévision du script : écart maximal 0.0e+0 sur 50125 prévisions.
- 45 bâtiments intégrés par `itgOuvrir` → `itgCalculer` → `itgCharger` ; 51 séries avec au moins un test rétrospectif.

## 1. Méthode actuelle

### Outil tel quel (prevRetro, équations calées sur tout l'historique)

| Horizon | Séries | WAPE médiane | WAPE (cumul) | MAPE médiane | Biais | Couverture 80 % | WAPE naïve médiane | Gain médian sur la naïve | Mieux / pire que naïve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 mois | 51 | 18,0 % | 17,7 % | 21,6 % | 2,0 % | 81,0 % | 22,6 % | 17,2 % | 41 / 0 |
| 6 mois | 51 | 18,6 % | 17,8 % | 21,8 % | 1,7 % | 81,0 % | 22,9 % | 19,4 % | 43 / 0 |
| 12 mois | 51 | 18,8 % | 17,9 % | 21,5 % | 2,0 % | 81,4 % | 22,3 % | 18,6 % | 44 / 0 |

### Méthode actuelle, protocole strict (recalage à chaque origine)

| Horizon | Séries | WAPE médiane | WAPE (cumul) | MAPE médiane | Biais | Couverture 80 % | WAPE naïve médiane | Gain médian sur la naïve | Mieux / pire que naïve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 3 mois | 51 | 19,4 % | 18,4 % | 22,1 % | 0,6 % | 76,9 % | 22,6 % | 14,1 % | 36 / 1 |
| 6 mois | 51 | 20,0 % | 18,7 % | 22,8 % | 0,3 % | 76,5 % | 22,9 % | 13,7 % | 34 / 1 |
| 12 mois | 51 | 19,7 % | 18,9 % | 22,5 % | 0,6 % | 76,1 % | 22,3 % | 14,1 % | 34 / 2 |

### Méthode actuelle (strict) par type de bâtiment et par énergie, horizon 6 mois

| Groupe | Séries | WAPE médiane | MAPE médiane | Biais | Couverture | WAPE naïve médiane | Gain médian | Mieux / pire |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Crèche (électricité) | 20 | 19,8 % | 23,4 % | 2,4 % | 77,1 % | 22,1 % | 13,5 % | 15 / 0 |
| École (électricité) | 16 | 21,5 % | 23,4 % | -1,2 % | 78,5 % | 24,3 % | 10,1 % | 8 / 0 |
| Maison de retraite (électricité) | 7 | 10,9 % | 10,4 % | 0,3 % | 75,4 % | 13,6 % | 18,7 % | 5 / 0 |
| Bureaux (électricité) | 2 | 14,2 % | 15,3 % | 3,8 % | 75,1 % | 15,2 % | 1,0 % | 1 / 1 |
| Chaleur (tous types) | 6 | 28,3 % | 42,4 % | 4,3 % | 68,2 % | 31,8 % | 16,8 % | 5 / 0 |
| Total | 51 | 20,0 % | 22,8 % | 0,3 % | 76,5 % | 22,9 % | 13,7 % | 34 / 1 |

## 2. Variantes (protocole strict, mêmes origines)

### Horizon 3 mois

| Variante | WAPE médiane | Δ WAPE méd. / actuelle | Séries améliorées / dégradées | MAPE médiane | Couverture 80 % | Séries couvertes à 70–90 % / sous 70 % | Largeur ÷ réel | Score d'intervalle | Mieux / pire que naïve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Méthode actuelle, protocole strict (recalage à chaque origine) | 19,4 % | 0,0 pt | 0 / 0 | 22,1 % | 76,9 % | 38 / 12 | 58 % | 87 % | 36 / 1 |
| Base des degrés-jours choisie par série (10 à 22 °C) | 19,4 % | +0,0 pt | 11 / 6 | 22,0 % | 76,4 % | 37 / 13 | 57 % | 87 % | 38 / 1 |
| Point de rupture 3P/4P sur la température de la semaine | 19,3 % | −0,1 pt | 6 / 27 | 22,9 % | 76,2 % | 35 / 15 | 60 % | 88 % | 34 / 2 |
| Calendrier norvégien, via la sélection de l'intégration | 19,4 % | 0,0 pt | 12 / 5 | 22,4 % | 76,7 % | 36 / 14 | 57 % | 87 % | 37 / 0 |
| Semaines creuses apprises, via la sélection de l'intégration | 19,4 % | 0,0 pt | 6 / 6 | 22,2 % | 76,4 % | 37 / 13 | 57 % | 87 % | 36 / 0 |
| Fourchette recalibrée (quantiles empiriques du test passé) | 19,4 % | 0,0 pt | 0 / 0 | 22,1 % | 74,7 % | 38 / 13 | 64 % | 96 % | 36 / 1 |
| Fourchette recalibrée, erreurs de la même saison | 19,4 % | 0,0 pt | 0 / 0 | 22,1 % | 68,1 % | 20 / 31 | 50 % | 97 % | 36 / 1 |
| Fourchette recalibrée par prédiction conforme (facteur sur la largeur du modèle) | 19,4 % | 0,0 pt | 0 / 0 | 22,1 % | 81,9 % | 47 / 3 | 67 % | 91 % | 36 / 1 |
| Valeurs grossières retirées avant calage | 19,4 % | 0,0 pt | 0 / 0 | 22,1 % | 76,9 % | 38 / 12 | 58 % | 87 % | 36 / 1 |
| Calendrier norvégien, facteurs imposés | 19,2 % | −0,2 pt | 28 / 6 | 21,3 % | 76,1 % | 34 / 15 | 55 % | 86 % | 41 / 0 |
| Semaines creuses apprises, facteur imposé | 19,5 % | +0,1 pt | 20 / 11 | 21,8 % | 76,0 % | 37 / 13 | 57 % | 87 % | 39 / 0 |
| Combinaison : base DJ + semaines creuses + fourchette empirique | 19,4 % | +0,0 pt | 21 / 12 | 21,5 % | 75,1 % | 39 / 12 | 63 % | 95 % | 38 / 0 |
| Combinaison : base DJ + calendrier + fourchette empirique | 19,2 % | −0,2 pt | 34 / 7 | 21,2 % | 74,0 % | 39 / 12 | 61 % | 94 % | 43 / 0 |
| Calendrier imposé + fourchette conforme | 19,2 % | −0,2 pt | 28 / 6 | 21,3 % | 81,8 % | 46 / 3 | 66 % | 90 % | 41 / 0 |
| Combinaison : base DJ + calendrier imposé + fourchette conforme | 19,2 % | −0,2 pt | 34 / 7 | 21,2 % | 81,8 % | 47 / 2 | 66 % | 89 % | 43 / 0 |

### Horizon 6 mois

| Variante | WAPE médiane | Δ WAPE méd. / actuelle | Séries améliorées / dégradées | MAPE médiane | Couverture 80 % | Séries couvertes à 70–90 % / sous 70 % | Largeur ÷ réel | Score d'intervalle | Mieux / pire que naïve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Méthode actuelle, protocole strict (recalage à chaque origine) | 20,0 % | 0,0 pt | 0 / 0 | 22,8 % | 76,5 % | 40 / 10 | 58 % | 89 % | 34 / 1 |
| Base des degrés-jours choisie par série (10 à 22 °C) | 19,9 % | −0,1 pt | 12 / 6 | 22,4 % | 76,0 % | 40 / 10 | 57 % | 88 % | 36 / 1 |
| Point de rupture 3P/4P sur la température de la semaine | 20,1 % | +0,1 pt | 5 / 27 | 23,8 % | 75,6 % | 38 / 12 | 60 % | 90 % | 32 / 2 |
| Calendrier norvégien, via la sélection de l'intégration | 20,0 % | 0,0 pt | 12 / 4 | 23,0 % | 76,3 % | 37 / 13 | 57 % | 88 % | 37 / 0 |
| Semaines creuses apprises, via la sélection de l'intégration | 20,0 % | −0,0 pt | 5 / 3 | 22,8 % | 76,1 % | 39 / 11 | 57 % | 89 % | 35 / 0 |
| Fourchette recalibrée (quantiles empiriques du test passé) | 20,0 % | 0,0 pt | 0 / 0 | 22,8 % | 73,6 % | 38 / 13 | 69 % | 104 % | 34 / 1 |
| Fourchette recalibrée, erreurs de la même saison | 20,0 % | 0,0 pt | 0 / 0 | 22,8 % | 66,0 % | 14 / 37 | 49 % | 105 % | 34 / 1 |
| Fourchette recalibrée par prédiction conforme (facteur sur la largeur du modèle) | 20,0 % | 0,0 pt | 0 / 0 | 22,8 % | 81,7 % | 45 / 4 | 69 % | 95 % | 34 / 1 |
| Valeurs grossières retirées avant calage | 20,0 % | 0,0 pt | 0 / 0 | 22,8 % | 76,5 % | 40 / 10 | 58 % | 89 % | 34 / 1 |
| Calendrier norvégien, facteurs imposés | 19,6 % | −0,4 pt | 32 / 6 | 21,7 % | 75,6 % | 33 / 16 | 54 % | 87 % | 42 / 0 |
| Semaines creuses apprises, facteur imposé | 19,7 % | −0,3 pt | 17 / 11 | 22,6 % | 75,7 % | 38 / 11 | 57 % | 89 % | 38 / 0 |
| Combinaison : base DJ + semaines creuses + fourchette empirique | 19,8 % | −0,2 pt | 22 / 12 | 22,2 % | 74,1 % | 40 / 11 | 66 % | 100 % | 37 / 0 |
| Combinaison : base DJ + calendrier + fourchette empirique | 19,4 % | −0,5 pt | 34 / 7 | 21,8 % | 73,2 % | 39 / 12 | 65 % | 99 % | 42 / 0 |
| Calendrier imposé + fourchette conforme | 19,6 % | −0,4 pt | 32 / 6 | 21,7 % | 81,7 % | 45 / 3 | 68 % | 93 % | 42 / 0 |
| Combinaison : base DJ + calendrier imposé + fourchette conforme | 19,4 % | −0,5 pt | 34 / 7 | 21,8 % | 81,6 % | 44 / 4 | 68 % | 92 % | 42 / 0 |

### Horizon 12 mois

| Variante | WAPE médiane | Δ WAPE méd. / actuelle | Séries améliorées / dégradées | MAPE médiane | Couverture 80 % | Séries couvertes à 70–90 % / sous 70 % | Largeur ÷ réel | Score d'intervalle | Mieux / pire que naïve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Méthode actuelle, protocole strict (recalage à chaque origine) | 19,7 % | 0,0 pt | 0 / 0 | 22,5 % | 76,1 % | 37 / 11 | 57 % | 90 % | 34 / 2 |
| Base des degrés-jours choisie par série (10 à 22 °C) | 19,6 % | −0,1 pt | 8 / 3 | 22,3 % | 75,6 % | 35 / 15 | 56 % | 90 % | 35 / 2 |
| Point de rupture 3P/4P sur la température de la semaine | 19,6 % | −0,0 pt | 6 / 26 | 23,3 % | 75,1 % | 35 / 15 | 59 % | 91 % | 32 / 2 |
| Calendrier norvégien, via la sélection de l'intégration | 19,7 % | 0,0 pt | 15 / 4 | 22,6 % | 75,7 % | 36 / 13 | 56 % | 89 % | 38 / 1 |
| Semaines creuses apprises, via la sélection de l'intégration | 19,7 % | 0,0 pt | 5 / 3 | 22,5 % | 75,7 % | 37 / 11 | 57 % | 90 % | 35 / 2 |
| Fourchette recalibrée (quantiles empiriques du test passé) | 19,7 % | 0,0 pt | 0 / 0 | 22,5 % | 70,4 % | 28 / 23 | 65 % | 109 % | 34 / 2 |
| Fourchette recalibrée, erreurs de la même saison | 19,7 % | 0,0 pt | 0 / 0 | 22,5 % | 63,0 % | 8 / 43 | 48 % | 113 % | 34 / 2 |
| Fourchette recalibrée par prédiction conforme (facteur sur la largeur du modèle) | 19,7 % | 0,0 pt | 0 / 0 | 22,5 % | 79,9 % | 43 / 6 | 67 % | 96 % | 34 / 2 |
| Valeurs grossières retirées avant calage | 19,7 % | 0,0 pt | 0 / 0 | 22,5 % | 76,1 % | 37 / 11 | 57 % | 90 % | 34 / 2 |
| Calendrier norvégien, facteurs imposés | 19,5 % | −0,1 pt | 34 / 4 | 21,7 % | 74,9 % | 31 / 18 | 54 % | 88 % | 42 / 0 |
| Semaines creuses apprises, facteur imposé | 19,6 % | −0,0 pt | 18 / 10 | 22,6 % | 75,5 % | 36 / 13 | 56 % | 90 % | 36 / 3 |
| Combinaison : base DJ + semaines creuses + fourchette empirique | 19,6 % | −0,1 pt | 18 / 11 | 22,1 % | 70,7 % | 33 / 18 | 62 % | 105 % | 36 / 3 |
| Combinaison : base DJ + calendrier + fourchette empirique | 19,5 % | −0,1 pt | 37 / 3 | 21,7 % | 69,7 % | 29 / 22 | 61 % | 104 % | 42 / 0 |
| Calendrier imposé + fourchette conforme | 19,5 % | −0,1 pt | 34 / 4 | 21,7 % | 80,0 % | 40 / 9 | 66 % | 94 % | 42 / 0 |
| Combinaison : base DJ + calendrier imposé + fourchette conforme | 19,5 % | −0,1 pt | 37 / 3 | 21,7 % | 79,8 % | 40 / 9 | 66 % | 94 % | 42 / 0 |

Séries améliorées / dégradées : WAPE de la série plus basse / plus haute de plus de 1 % (relatif) que la méthode actuelle.

### WAPE médiane par type de bâtiment, horizon 6 mois

| Groupe | actuelle | cal_fixe_force | cal_profil_force | dj_base | rupture_3p4p | bande_conforme | cal_fixe_conforme | naïve |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Crèche (élec.) | 19,8 % | 19,5 % | 19,6 % | 19,8 % | 19,8 % | 19,8 % | 19,5 % | 22,1 % |
| École (élec.) | 21,5 % | 20,6 % | 21,3 % | 21,5 % | 21,7 % | 21,5 % | 20,6 % | 24,3 % |
| Maison de retraite (élec.) | 10,9 % | 11,0 % | 11,1 % | 11,1 % | 11,1 % | 10,9 % | 11,0 % | 13,6 % |
| Bureaux (élec.) | 14,2 % | 13,3 % | 13,6 % | 14,1 % | 14,5 % | 14,2 % | 13,3 % | 15,2 % |
| Chaleur | 28,3 % | 28,4 % | 28,4 % | 28,0 % | 27,8 % | 28,3 % | 28,4 % | 31,8 % |

### Couverture de la fourchette par type de bâtiment, horizon 6 mois

| Groupe | actuelle | cal_fixe_force | cal_profil_force | dj_base | rupture_3p4p | bande_conforme | cal_fixe_conforme |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Crèche (élec.) | 77,1 % | 75,4 % | 76,2 % | 76,7 % | 75,2 % | 81,2 % | 81,0 % |
| École (élec.) | 78,5 % | 77,5 % | 78,2 % | 77,8 % | 77,2 % | 81,2 % | 82,4 % |
| Maison de retraite (élec.) | 75,4 % | 75,4 % | 73,0 % | 75,2 % | 76,3 % | 85,1 % | 84,2 % |
| Bureaux (élec.) | 75,1 % | 75,6 % | 77,1 % | 72,2 % | 71,8 % | 80,5 % | 79,6 % |
| Chaleur | 68,2 % | 69,1 % | 67,6 % | 68,7 % | 72,5 % | 80,5 % | 79,1 % |

## 3. Effet de la pandémie (horizon 6 mois, erreur cumulée Σ|écart| ÷ Σ réel par groupe)

Fermeture des écoles et crèches norvégiennes au printemps 2020 : semaines du 9 mars au 4 mai 2020 (réouverture progressive du 20 avril au 11 mai).

| Groupe | Méthode | Cibles 2019 | Cibles 2020 | Cibles 2021 | Semaines de fermeture 2020 | Hors fermeture |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Crèche (élec.) | actuelle | 18,7 % | 21,2 % | 20,1 % | 28,8 % (biais 22 %) | 19,5 % |
| Crèche (élec.) | naïve | 20,5 % | 24,2 % | 24,6 % | 24,2 % | 23,2 % |
| École (élec.) | actuelle | 20,1 % | 20,6 % | 23,4 % | 35,5 % (biais 30 %) | 20,5 % |
| École (élec.) | naïve | 22,1 % | 23,2 % | 27,1 % | 31,3 % | 23,9 % |
| Maison de retraite (élec.) | actuelle | 11,4 % | 10,9 % | 11,5 % | 10,4 % (biais 4 %) | 11,3 % |
| Maison de retraite (élec.) | naïve | 13,6 % | 12,8 % | 14,1 % | 10,4 % | 13,8 % |
| Bureaux (élec.) | actuelle | 15,5 % | 11,8 % | 15,2 % | 18,9 % (biais 16 %) | 13,5 % |
| Bureaux (élec.) | naïve | 14,9 % | 14,0 % | 13,7 % | 19,6 % | 13,8 % |
| Chaleur | actuelle | 24,1 % | 28,1 % | 24,3 % | 25,1 % (biais 17 %) | 25,7 % |
| Chaleur | naïve | 36,5 % | 28,6 % | 34,5 % | 23,2 % | 33,7 % |

## 4. Valeurs grossières dans le test rétrospectif de l'outil

| Série | Horizon | WAPE avec la valeur | WAPE sans | MAPE avec | MAPE sans |
| --- | ---: | ---: | ---: | ---: | ---: |
| 6412 Chaleur | 3 mois | 39,3 % | 21,0 % | 46,8 % | 46,7 % |
| 6412 Chaleur | 6 mois | 40,4 % | 20,7 % | 48,0 % | 47,9 % |
| 6412 Chaleur | 12 mois | 32,7 % | 19,9 % | 41,4 % | 41,4 % |

## 5. Ce que les variantes ont choisi (toutes origines évaluées)

- Base des degrés-jours : 10 : 1 % · 11 : 1 % · 12 : 2 % · 13 : 5 % · 14 : 8 % · 15 : 8 % · 16 : 11 % · 17 : 10 % · 18 : 10 % · 19 : 6 % · 20 : 10 % · 21 : 6 % · 22 : 20 %
- Point de rupture (°C) : 8 : 20 % · 8.5 : 2 % · 9 : 2 % · 9.5 : 2 % · 10 : 4 % · 10.5 : 2 % · 11 : 3 % · 11.5 : 6 % · 12 : 5 % · 12.5 : 2 % · 13 : 4 % · 13.5 : 3 % · 14 : 6 % · 14.5 : 6 % · 15 : 5 % · 15.5 : 8 % · 16 : 4 % · 16.5 : 3 % · 17 : 5 % · 17.5 : 4 % · 18 : 2 % · 18.5 : 2 % · 19 : 0 % · 21 : 0 % · 21.5 : 2 % · 22 : 0 %

- Facteurs retenus, Méthode actuelle, protocole strict (recalage à chaque origine) : Tout 25 % · DJ17 75 %
- Facteurs retenus, Calendrier norvégien, via la sélection de l'intégration : Tout 25 % · ferie 30 % · DJ17 75 % · ete 8 % · fellesferie 11 % · vacances 1 %
- Facteurs retenus, Semaines creuses apprises, via la sélection de l'intégration : Tout 25 % · DJ17 75 % · profil 16 %
- Facteurs retenus, Calendrier norvégien, facteurs imposés : Tout 25 % · ferie 100 % · vacances 100 % · ete 99 % · fellesferie 99 % · DJ17 75 %
- Facteurs retenus, Point de rupture 3P/4P sur la température de la semaine : Chauffe 99 % · Douceur 52 %

