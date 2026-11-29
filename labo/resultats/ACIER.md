# Seconde validation : une aciérie (UCI, 2018)

*Produit par `labo/scripts/resumer_acier.js` à partir de `acier-mesures.jsonl` (`labo/scripts/lancer-acier.sh`). Ne pas modifier à la main. Données : UCI Machine Learning Repository, jeu 851 « Steel Industry Energy Consumption », CC BY 4.0.*

Banc : 79 vérifications réussies, 0 échec, 0 appel réseau.

## 1. Ce que fait la page du fichier

### Le fichier d'origine, au quart d'heure

- 35 040 dates lues. Blocage : « Un relevé toutes les 15 minutes : la page ne regroupe pas. Fournissez un total par jour, par semaine ou par mois. »

### Le fichier journalier avec toutes les colonnes d'origine, proposé aux règles de l'intégration

| Colonne | Rôle proposé | Énergie | Niveau | Raison |
|---|---|---|---|---|
| `date` | date |  |  | date |
| `Usage_kWh` | consommation | À préciser | UES | unite |
| `Lagging_Current_Reactive.Power_kVarh` | consommation | Électricité | UES | supposee |
| `Leading_Current_Reactive_Power_kVarh` | consommation | Électricité | UES | supposee |
| `CO2(tCO2)` | facteur |  |  | facteur |
| `Lagging_Current_Power_Factor` | consommation | Électricité | UES | supposee |
| `Leading_Current_Power_Factor` | consommation | Électricité | UES | supposee |
| `NSM` | ignorer |  |  | constante |
| `WeekStatus` | ignorer |  |  | texte |
| `Day_of_week` | ignorer |  |  | texte |

Aucun avertissement.

Calage avec cette correspondance :

| Consommation | Points | Facteurs retenus | R² | Erreur type (jour) |
|---|---:|---:|---:|---:|
| Usage | 364 | CO2 (r = 0,999) | 0,9976 | 2,8 % |
| Lagging Current Reactive.Power kVarh | 364 | CO2 (r = 0,938) | 0,8798 | 20,2 % |
| Leading Current Reactive Power kVarh | 365 | CO2 (r = -0,821) | 0,6745 | 41,8 % |
| Lagging Current Power Factor | 365 | aucun | 0,0000 | 8,4 % |
| Leading Current Power Factor | 365 | CO2 (r = 0,857) | 0,7341 | 9,6 % |

### Le fichier converti (`acier_jour.csv`)

Proposition des règles :

| Colonne | Rôle proposé | Énergie | Niveau | Raison |
|---|---|---|---|---|
| `Date` | date |  |  | date |
| `Consommation (kWh)` | consommation | À préciser | UES | unite |
| `Semaine ouvrée` | facteur |  |  | facteur |
| `Férié` | ignorer |  |  | inconnu |
| `Dimanche` | ignorer |  |  | inconnu |
| `Heures charge maximale (h)` | facteur |  |  | facteur |
| `Heures charge moyenne (h)` | facteur |  |  | facteur |

Calage avec la proposition des règles : facteurs retenus Heures charge maximale, Semaine ouvrée, R² 0,598, erreur type 37,9 %.

Correspondance d'une personne : Date → date ; Consommation → Électricité, kWh, Site ; Semaine ouvrée, Férié, Dimanche → facteurs ; le reste ignoré. Pas « day », 365 dates, aucun blocage.

| Modèle chargé | Points | Constante (kWh/jour) | Coefficients (kWh/jour) | R² | Erreur type (jour) | Valeurs écartées |
|---|---:|---:|---:|---:|---:|---:|
| Électricité | 365 | 1 596,0 | Semaine ouvrée +1 740,0 ; Férié −1 760,9 ; Dimanche −837,7 | 0,503 | 36,6 % | 0 |

Aucun avertissement affiché. Avant la correction de l'intégration du 28 novembre 2026, la page aurait affiché : « Historique de 12 mois, moins d'un an : la saison ne peut pas être apprise. » (écart de 364 jours entre la première et la dernière date, dernière période oubliée).

### La page Prévision

- Relecture des équations fidèle : oui (écart 0).
- Horizons proposés : 3 mois (91 jours), 6 mois (182 jours), 12 mois (365 jours).
- Test rétrospectif demandé à 91 jours : possible, **6 origines** (2018-12-18 → 2018-12-23), échéance 8 jours, 48 paires, jours testés du 2018-12-19 au 2018-12-31 ; erreur 101,3 %, naïve de la page 85,1 %, biais +98,9 %, couverture 58,3 %, fourchette recalibrée sur 87,5 % des périodes, « un an plus tôt » utilisé 6 fois.
- Test rétrospectif demandé à 182 jours : possible, **6 origines** (2018-12-18 → 2018-12-23), échéance 8 jours, 48 paires, jours testés du 2018-12-19 au 2018-12-31 ; erreur 101,3 %, naïve de la page 85,1 %, biais +98,9 %, couverture 58,3 %, fourchette recalibrée sur 87,5 % des périodes, « un an plus tôt » utilisé 6 fois.
- Test rétrospectif demandé à 365 jours : possible, **6 origines** (2018-12-18 → 2018-12-23), échéance 8 jours, 48 paires, jours testés du 2018-12-19 au 2018-12-31 ; erreur 101,3 %, naïve de la page 85,1 %, biais +98,9 %, couverture 58,3 %, fourchette recalibrée sur 87,5 % des périodes, « un an plus tôt » utilisé 6 fois.
- Poids d'historique des seuls jours qui précèdent une cible de k jours dans la fenêtre de ± 10 jours (seuil `PREV.minPoids` = 1,4) : k = 5 : 1,91 ; k = 6 : 1,36 ; k = 7 : 0,91.
- Prévision du 2019-01-01 au 2019-12-31 (horizon 91 jours affiché) : 3 mois 239,8 MWh (15,2 MWh à 400,1 MWh) ; atterrissage 2019 959,6 MWh (59,1 MWh à 1 603,5 MWh), 0 jour de réel ; σ du modèle 47,8 % ; λ de la fourchette entre 0,93 et 1,08. Aucun réel 2019 dans le fichier : non vérifiable.
- Réponse de la page : « Atterrissage 2019 de « Électricité » : 960 MWh, entre 59 MWh et 1,6 GWh. Sur le passé, cette méthode s'est trompée de 101,3 % en moyenne ; elle fait moins bien que la méthode naïve (85,1 %). Test fait jusqu'à 8 jours d'avance seulement : au-delà, la prévision n'est pas vérifiée. »
- Vue d'ensemble : « Le site consomme 0 % de plus que sa référence » ; « Sur 12 mois · +0 Wh · +0 € · aucune surconsommation en cours » (écart calculé 2,5e-16, réel 959,6 MWh, référence 959,6 MWh).

## 2. Contrôles du laboratoire

| Contrôle | Résultat |
|---|---|
| Calage du laboratoire sur les 365 jours = modèle chargé par l'intégration | écart relatif maximal 0, mêmes facteurs (Semaine ouvrée, Férié, Dimanche), erreur type identique (36,6 %) |
| Recalage du laboratoire = `prevRecaler` à 10 origines réparties | écart relatif maximal 0, erreur identique |
| Naïve de la page : « un an plus tôt » | 924 fois sur 47 895 (cibles des 3 derniers jours de l'année, comparées aux premiers jours de janvier), sinon dernière valeur ; hors de ces jours : 0 |
| Relevés aberrants écartés par la page | 0 |

## 3. Protocole strict, variante de référence (Semaine ouvrée, Férié, Dimanche ; sélection de l'intégration)

Une origine par jour depuis le 56e ; pour l'horizon H, les origines qui laissent H jours de réel derrière elles ; toutes les échéances de 1 à H jours. Fourchette « modèle » : c ± z·σ·c ; « conforme » : demi-largeurs × λ de `prevLambdas` (les autres périodes gardent celle du modèle). Naïve de la page : `prevNaive` ; naïve hebdomadaire : même jour de la semaine, dernière semaine connue. Verdict : règle de 10 % de la page.

| Horizon | Origines | Paires | WAPE | MAPE | Biais | Couverture modèle | Couverture conforme | Recalibrée | Largeur ÷ réel (modèle / conforme) | Winkler ÷ réel (modèle / conforme) | WAPE naïve page | WAPE naïve hebdo | Verdict / page | Verdict / hebdo |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 j | 303 | 2 121 | 33,5 % | 77,0 % | +20,5 % | 79,3 % | 80,5 % | 97,4 % | 140 % / 140 % | 174 % / 175 % | 53,7 % | 36,6 % | mieux | égal |
| 28 j | 282 | 7 896 | 33,8 % | 77,6 % | +20,8 % | 79,6 % | 80,8 % | 94,4 % | 140 % / 140 % | 175 % / 176 % | 56,0 % | 36,9 % | mieux | égal |
| 91 j | 219 | 19 929 | 37,4 % | 86,7 % | +25,2 % | 78,3 % | 79,8 % | 82,0 % | 144 % / 146 % | 184 % / 186 % | 57,6 % | 38,5 % | mieux | égal |
| 182 j | 128 | 23 296 | 43,2 % | 96,1 % | +33,1 % | 78,0 % | 79,5 % | 43,1 % | 150 % / 153 % | 196 % / 198 % | 57,8 % | 37,5 % | mieux | pire |

Origines : 7 j du 2018-02-25 au 2018-12-24 ; 28 j du 2018-02-25 au 2018-12-03 ; 91 j du 2018-02-25 au 2018-10-01 ; 182 j du 2018-02-25 au 2018-07-02.

### Par type de jour visé

| Horizon | Jour ouvré : paires | WAPE | biais | couverture conforme | WAPE naïve hebdo | Samedi ou dimanche : paires | WAPE | biais | couverture conforme | WAPE naïve hebdo | Férié : paires | WAPE | biais | couverture conforme | WAPE naïve hebdo |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 j | 1 427 | 27,3 % | +21,5 % | 98,0 % | 27,6 % | 592 | 66,0 % | +21,3 % | 47,6 % | 78,8 % | 102 | 75,5 % | −11,7 % | 27,5 % | 117,9 % |
| 28 j | 5 321 | 27,9 % | +22,2 % | 97,7 % | 28,3 % | 2 200 | 64,7 % | +20,3 % | 49,5 % | 76,7 % | 375 | 72,0 % | −15,9 % | 25,1 % | 114,5 % |
| 91 j | 13 282 | 31,6 % | +27,3 % | 97,0 % | 30,0 % | 5 534 | 66,2 % | +23,9 % | 49,3 % | 76,8 % | 1 113 | 73,2 % | −19,1 % | 26,6 % | 103,7 % |
| 182 j | 15 602 | 38,0 % | +36,1 % | 96,0 % | 29,2 % | 6 487 | 69,4 % | +30,2 % | 51,2 % | 73,8 % | 1 207 | 72,1 % | −30,9 % | 19,0 % | 105,9 % |

### Par échéance (horizon 182 jours)

| Échéance | Paires | WAPE | Biais | Couverture conforme | WAPE naïve hebdo |
|---|---:|---:|---:|---:|---:|
| 1–7 j | 896 | 36,8 % | +27,7 % | 80,6 % | 33,9 % |
| 8–28 j | 2 688 | 38,3 % | +27,7 % | 81,1 % | 33,7 % |
| 29–91 j | 8 064 | 44,2 % | +33,3 % | 79,5 % | 37,2 % |
| 92–182 j | 11 648 | 44,2 % | +34,6 % | 79,0 % | 38,9 % |

### Par mois visé (horizon 7 jours)

| Mois | Paires | WAPE | Biais | Couverture conforme | WAPE naïve hebdo |
|---|---:|---:|---:|---:|---:|
| 02 | 6 | 32,9 % | +32,9 % | 100,0 % | 44,7 % |
| 03 | 211 | 46,5 % | +40,2 % | 80,1 % | 39,0 % |
| 04 | 210 | 32,1 % | +26,4 % | 86,7 % | 33,6 % |
| 05 | 217 | 32,7 % | +15,6 % | 77,4 % | 34,8 % |
| 06 | 210 | 39,4 % | +33,8 % | 77,6 % | 26,2 % |
| 07 | 217 | 28,5 % | +11,8 % | 87,1 % | 32,1 % |
| 08 | 217 | 45,1 % | +30,8 % | 68,2 % | 53,9 % |
| 09 | 210 | 39,2 % | +30,8 % | 70,0 % | 45,1 % |
| 10 | 217 | 20,3 % | −0,4 % | 93,1 % | 33,4 % |
| 11 | 210 | 21,1 % | −1,9 % | 81,0 % | 33,7 % |
| 12 | 196 | 37,8 % | +30,5 % | 83,7 % | 37,4 % |

### Agrégé par semaine ISO (origines tombant un dimanche ; bornes de la semaine = somme des bornes des jours)

| Horizon | Origines | Semaines | WAPE | Biais | Couverture modèle | Couverture conforme | WAPE naïve hebdo (semaine précédente) | WAPE naïve page |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 j | 44 | 44 | 24,4 % | +21,0 % | 97,7 % | 97,7 % | 23,6 % | 72,4 % |
| 28 j | 41 | 164 | 24,5 % | +21,2 % | 97,6 % | 97,6 % | 23,5 % | 74,2 % |
| 91 j | 32 | 416 | 27,6 % | +25,4 % | 96,9 % | 97,1 % | 25,4 % | 74,0 % |
| 182 j | 19 | 494 | 34,1 % | +33,5 % | 96,2 % | 96,4 % | 23,8 % | 74,4 % |

## 4. Variantes (un élément changé à la fois)

### Horizon 7 jours

| Variante | Facteurs retenus (part des origines) | WAPE | MAPE | Biais | Couverture modèle | Couverture conforme | Winkler ÷ réel (conforme) | Verdict / naïve hebdo |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Constante (sans facteur) | aucun | 41,6 % | 165,5 % | +19,8 % | 85,2 % | 78,7 % | 207 % | pire |
| Semaine ouvrée | Semaine ouvrée 100 % | 33,0 % | 93,9 % | +19,3 % | 83,3 % | 75,7 % | 169 % | égal |
| + Férié | Semaine ouvrée 100 %, Férié 100 % | 34,1 % | 87,4 % | +20,4 % | 81,6 % | 76,6 % | 171 % | égal |
| + Dimanche (référence) | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 33,5 % | 77,0 % | +20,5 % | 79,3 % | 80,5 % | 175 % | égal |
| Semaine ouvrée, imposée | Semaine ouvrée 100 % | 33,0 % | 93,9 % | +19,3 % | 83,3 % | 75,7 % | 169 % | égal |
| + Férié, imposés | Semaine ouvrée 100 %, Férié 100 % | 34,1 % | 87,4 % | +20,4 % | 81,6 % | 76,6 % | 171 % | égal |
| + Dimanche, imposés | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 33,5 % | 77,0 % | +20,5 % | 79,3 % | 80,5 % | 175 % | égal |
| Contre-exemple : CO2 du jour visé | CO2(tCO2) 100 % | 2,1 % | 3,7 % | +0,3 % | 77,3 % | 80,3 % | 14 % | (fuite) |

### Horizon 28 jours

| Variante | Facteurs retenus (part des origines) | WAPE | MAPE | Biais | Couverture modèle | Couverture conforme | Winkler ÷ réel (conforme) | Verdict / naïve hebdo |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Constante (sans facteur) | aucun | 41,6 % | 166,5 % | +20,0 % | 85,8 % | 79,2 % | 208 % | pire |
| Semaine ouvrée | Semaine ouvrée 100 % | 33,2 % | 94,5 % | +19,5 % | 83,0 % | 76,3 % | 172 % | mieux |
| + Férié | Semaine ouvrée 100 %, Férié 100 % | 34,5 % | 88,5 % | +20,7 % | 81,6 % | 77,5 % | 176 % | égal |
| + Dimanche (référence) | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 33,8 % | 77,6 % | +20,8 % | 79,6 % | 80,8 % | 176 % | égal |
| Semaine ouvrée, imposée | Semaine ouvrée 100 % | 33,2 % | 94,5 % | +19,5 % | 83,0 % | 76,3 % | 172 % | mieux |
| + Férié, imposés | Semaine ouvrée 100 %, Férié 100 % | 34,5 % | 88,5 % | +20,7 % | 81,6 % | 77,5 % | 176 % | égal |
| + Dimanche, imposés | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 33,8 % | 77,6 % | +20,8 % | 79,6 % | 80,8 % | 176 % | égal |
| Contre-exemple : CO2 du jour visé | CO2(tCO2) 100 % | 2,0 % | 3,7 % | +0,5 % | 78,0 % | 80,2 % | 14 % | (fuite) |

### Horizon 91 jours

| Variante | Facteurs retenus (part des origines) | WAPE | MAPE | Biais | Couverture modèle | Couverture conforme | Winkler ÷ réel (conforme) | Verdict / naïve hebdo |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Constante (sans facteur) | aucun | 43,4 % | 180,6 % | +25,2 % | 85,3 % | 81,0 % | 221 % | pire |
| Semaine ouvrée | Semaine ouvrée 100 % | 36,8 % | 106,7 % | +24,7 % | 81,0 % | 76,7 % | 189 % | égal |
| + Férié | Semaine ouvrée 100 %, Férié 100 % | 38,1 % | 99,0 % | +25,1 % | 79,2 % | 78,8 % | 194 % | égal |
| + Dimanche (référence) | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 37,4 % | 86,7 % | +25,2 % | 78,3 % | 79,8 % | 186 % | égal |
| Semaine ouvrée, imposée | Semaine ouvrée 100 % | 36,8 % | 106,7 % | +24,7 % | 81,0 % | 76,7 % | 189 % | égal |
| + Férié, imposés | Semaine ouvrée 100 %, Férié 100 % | 38,1 % | 99,0 % | +25,1 % | 79,2 % | 78,8 % | 194 % | égal |
| + Dimanche, imposés | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 37,4 % | 86,7 % | +25,2 % | 78,3 % | 79,8 % | 186 % | égal |
| Contre-exemple : CO2 du jour visé | CO2(tCO2) 100 % | 2,1 % | 4,1 % | +0,9 % | 78,4 % | 80,7 % | 15 % | (fuite) |

### Horizon 182 jours

| Variante | Facteurs retenus (part des origines) | WAPE | MAPE | Biais | Couverture modèle | Couverture conforme | Winkler ÷ réel (conforme) | Verdict / naïve hebdo |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Constante (sans facteur) | aucun | 45,8 % | 192,2 % | +32,4 % | 86,1 % | 83,6 % | 236 % | pire |
| Semaine ouvrée | Semaine ouvrée 100 % | 41,3 % | 116,7 % | +31,7 % | 80,1 % | 77,2 % | 202 % | pire |
| + Férié | Semaine ouvrée 100 %, Férié 100 % | 43,5 % | 109,4 % | +32,9 % | 78,4 % | 77,5 % | 203 % | pire |
| + Dimanche (référence) | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 43,2 % | 96,1 % | +33,1 % | 78,0 % | 79,5 % | 198 % | pire |
| Semaine ouvrée, imposée | Semaine ouvrée 100 % | 41,3 % | 116,7 % | +31,7 % | 80,1 % | 77,2 % | 202 % | pire |
| + Férié, imposés | Semaine ouvrée 100 %, Férié 100 % | 43,5 % | 109,4 % | +32,9 % | 78,4 % | 77,5 % | 203 % | pire |
| + Dimanche, imposés | Semaine ouvrée 100 %, Férié 100 %, Dimanche 100 % | 43,2 % | 96,1 % | +33,1 % | 78,0 % | 79,5 % | 198 % | pire |
| Contre-exemple : CO2 du jour visé | CO2(tCO2) 100 % | 2,3 % | 4,9 % | +1,3 % | 77,7 % | 79,5 % | 16 % | (fuite) |

## 5. La logique de la page au pas journalier (échéances 1 à 5 jours, 309 origines)

`prevPrevoir` avec le modèle recalé par `prevRecaler` : les facteurs du jour visé sont la moyenne pondérée de ceux des jours voisins du calendrier (± 10 jours) déjà connus, et non ceux du jour visé. Comparée au protocole strict (mêmes origines, mêmes jours).

| Jours visés | Paires | WAPE page | Biais page | Couverture page | WAPE strict | Biais strict | Couverture strict (modèle) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Tout | 1 535 | 44,3 % | +20,8 % | 87,4 % | 34,0 % | +21,0 % | 79,1 % |
| Jour ouvré | 1 031 | 21,7 % | −4,7 % | 96,7 % | 27,8 % | +21,9 % | 97,6 % |
| Samedi ou dimanche | 430 | 182,8 % | +178,9 % | 68,1 % | 66,8 % | +22,4 % | 44,2 % |
| Férié | 74 | 112,8 % | +90,1 % | 68,9 % | 75,0 % | −12,3 % | 24,3 % |
