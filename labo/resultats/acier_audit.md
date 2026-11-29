# Aciérie UCI : audit des facteurs candidats

*Produit par `labo/scripts/auditer_acier.py` à partir des relevés bruts (UCI, jeu 851, CC BY 4.0). Ne pas modifier à la main.*

Relevés : 35040 lignes au quart d'heure, 365 jours. Convention d'horodatage : 365 dates de 96 lignes exactement, « 00:00 » compris : 00:00 = 24:00 du même jour, regroupement par la date telle quelle.

## 0. Fichiers et totaux

| Fichier | Octets | SHA-256 |
|---|---:|---|
| `steel+industry+energy+consumption.zip` | 481 973 | `d82d28b33780ff1582507fcf08ae764ff648af459d58234370c551e62aadeaef` |
| `Steel_industry_data.csv` | 2 731 389 | `9b1cee6f9cb9cd9df2b95814ca90a9a2ff15b7f5f1fba0fae3c643e82072eacc` |

- Σ Usage_kWh : 959 636,71 kWh au quart d'heure, 959 636,71 kWh après regroupement par jour. Jours WeekStatus=Weekend : 104. Premier jour : 2018-01-01 ; dernier : 2018-12-31.

## 1. Type de charge (Load_Type) : calendrier tarifaire ou reflet de la marche réelle ?

| Clé | Clés | Clés à un seul type | Part des clés | Lignes expliquées par le type majoritaire de leur clé |
|---|---:|---:|---:|---:|
| (heure, WeekStatus, mois) | 2304 | 1296 | 56,2 % | 91,8 % |
| (heure, jour de la semaine, mois) | 8064 | 6272 | 77,8 % | 93,3 % |
| (heure, WeekStatus) | 192 | 80 | 41,7 % | 82,2 % |

- Jours entièrement en « charge légère » : **62**, consommation médiane **303 kWh**, contre **3 008 kWh** pour les autres jours.
- Parmi eux, **5 jours de semaine qui ne sont pas fériés** : 2018-02-14, 2018-08-01, 2018-08-02, 2018-08-03, 2018-12-31. Ce sont des arrêts de l'usine, que rien dans le calendrier n'annonce.
- À l'inverse, **8 jours fériés de semaine sur 16** ont des heures de charge moyenne ou maximale (l'usine a tourné) : 2018-03-01, 2018-05-07, 2018-05-22, 2018-06-06, 2018-06-13, 2018-08-15, 2018-10-03, 2018-10-09.
- **17 dimanches sur 52** ont des heures de charge moyenne ou maximale.

**Conclusion : exclu.** Le type de charge suit une grille horaire quand l'usine tourne, mais il passe tout entier en « charge légère » les jours où elle s'arrête, fériés ou non. Il révèle donc la marche réelle du jour, connue seulement après coup : comme facteur, il ferait fuir la consommation dans le modèle (même raison que le CO2).

## 2. Colonnes dérivées de la consommation

| Colonne | Agrégat du jour | r avec Usage_kWh (jour) | r (quart d'heure) |
|---|---|---:|---:|
| CO2(tCO2) | somme | 0,9905 | 0,9882 |
| Lagging_Current_Reactive.Power_kVarh | somme | 0,9370 | 0,8961 |
| Leading_Current_Reactive_Power_kVarh | somme | -0,8168 | -0,3249 |
| Lagging_Current_Power_Factor | moyenne | 0,0242 | 0,3860 |
| Leading_Current_Power_Factor | moyenne | 0,8574 | 0,3536 |

- CO2 : Σ CO2 ÷ Σ Usage = **0,421 tCO2 par MWh** sur l'année ; rapport journalier entre 0,000 et 0,479 (médiane 0,427). Au quart d'heure, le CO2 est arrondi au centième de tonne : 59,9 % des lignes valent 0.
- NSM (secondes depuis minuit) : moyenne journalière constante (42 750 s) ; c'est l'heure du relevé, pas un facteur du jour.

**Conclusion : exclus.** Le CO2 est la consommation multipliée par un facteur d'émission ; l'énergie réactive et les facteurs de puissance sont mesurés sur le même courant. Connus seulement avec la consommation du jour, ils ne peuvent pas l'expliquer ni la prévoir.

## 3. Calendrier et consommation

| Jour | Jours | Consommation médiane (kWh) |
|---|---:|---:|
| lundi | 53 | 3 147 |
| mardi | 52 | 3 368 |
| mercredi | 52 | 3 112 |
| jeudi | 52 | 3 054 |
| vendredi | 52 | 2 866 |
| samedi | 52 | 1 451 |
| dimanche | 52 | 340 |

- Jours de semaine fériés : **16**, médiane **872 kWh** ; jours de semaine non fériés : **245**, médiane **3 198 kWh** ; samedis et dimanches : **104**, médiane **769 kWh**.

Jours fériés 2018 (liste de `convertir_acier.py` ; sources lues : https://www.officeholidays.com/countries/south-korea/2018 et https://www.timeanddate.com/holidays/south-korea/2018) :

| Férié | Jour | Consommation (kWh) | Heures de charge légère |
|---|---|---:|---:|
| 2018-01-01 (Nouvel an) | lundi | 352 | 24,00 |
| 2018-02-15 (Seollal (veille)) | jeudi | 335 | 24,00 |
| 2018-02-16 (Seollal) | vendredi | 332 | 24,00 |
| 2018-02-17 (Seollal (lendemain)) | samedi | 339 | 24,00 |
| 2018-03-01 (Mouvement du 1er mars) | jeudi | 1 674 | 10,00 |
| 2018-05-01 (Fête du travail) | mardi | 299 | 24,00 |
| 2018-05-05 (Fête des enfants) | samedi | 307 | 24,00 |
| 2018-05-07 (Fête des enfants (remplacement)) | lundi | 4 869 | 10,00 |
| 2018-05-22 (Anniversaire de Bouddha) | mardi | 2 157 | 10,00 |
| 2018-06-06 (Jour du souvenir) | mercredi | 3 042 | 10,00 |
| 2018-06-13 (Élections locales) | mercredi | 1 393 | 10,00 |
| 2018-08-15 (Libération) | mercredi | 2 754 | 10,00 |
| 2018-09-23 (Chuseok (veille)) | dimanche | 267 | 24,00 |
| 2018-09-24 (Chuseok) | lundi | 272 | 24,00 |
| 2018-09-25 (Chuseok (lendemain)) | mardi | 265 | 24,00 |
| 2018-09-26 (Chuseok (remplacement)) | mercredi | 259 | 24,00 |
| 2018-10-03 (Fondation nationale) | mercredi | 2 029 | 10,00 |
| 2018-10-09 (Jour du hangeul) | mardi | 2 571 | 10,00 |
| 2018-12-25 (Noël) | mardi | 350 | 24,00 |

| Mois | Consommation médiane par jour (kWh) | Total (MWh) |
|---|---:|---:|
| janvier | 4 683 | 126,2 |
| février | 4 009 | 91,5 |
| mars | 2 779 | 80,2 |
| avril | 2 815 | 78,8 |
| mai | 2 747 | 79,1 |
| juin | 2 384 | 65,4 |
| juillet | 2 666 | 81,7 |
| août | 2 590 | 68,6 |
| septembre | 2 022 | 57,9 |
| octobre | 3 006 | 84,7 |
| novembre | 3 114 | 86,2 |
| décembre | 2 209 | 59,4 |

- Jours à consommation nulle : **0** (l'intégration et `calculer` liraient un 0 comme une donnée manquante). Quarts d'heure à 0 : 1. Jour le plus bas : 259,5 kWh.

## 4. Granularité : jour ou semaine ?

| | Au jour | À la semaine ISO complète |
|---|---:|---:|
| Points | 365 | 52 |
| Variance de « Semaine ouvrée » (jour : 0/1 ; semaine : nombre de jours de semaine) | 0,2037 | 0,0000 |
| Variance de « jour ouvré hors férié » | 0,2207 | 0,3669 |
| Périodes hors de la valeur la plus fréquente de ce facteur | 120 jours sur 365 (jours non ouvrés) | 13 semaines sur 52 (moins de 5 jours ouvrés) |
| R² de la consommation sur « jour ouvré hors férié » | 0,479 | 0,163 |

**Conclusion : pas journalier.** Une semaine compte toujours 5 jours de semaine (variance nulle) : à la semaine, le calendrier ne varie que les quelques semaines qui contiennent un férié, et il ne reste que 52 points pour caler et tester. Au jour, il y a 365 points et le facteur sépare les jours de marche des jours de repos : il explique à lui seul 47,9 % de la variance de la consommation journalière, contre 16,3 % à la semaine.
