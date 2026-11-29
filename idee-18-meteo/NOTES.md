# Module 18 — Degrés-jours automatiques (préfixe `met`)

## Ce que fait le module

Il comble un manque de l'intégration (idee-6) : beaucoup d'exports de compteurs n'ont pas de colonne de degrés-jours, alors que c'est le facteur influent le plus courant d'une consommation de chauffage. Le module calcule ces degrés-jours dans la page, à partir des températures journalières d'Open-Meteo, et les propose comme facteurs.

Parcours, sur la page Intégration et sur l'accueil, dans une carte « Degrés-jours (facultatif) » placée juste avant l'étape « 3. Rôle de chaque colonne » :

1. La personne choisit **Ville** ou **Coordonnées**, saisit le nom (avec le pays après une virgule si besoin) ou la latitude et la longitude (virgule décimale acceptée), et la base de chauffage (18 °C par défaut). Sous « Autres réglages » : la base de refroidissement (18 °C) et, pour un fichier hebdomadaire, la convention de date (la date de chaque ligne marque le début ou la fin de la semaine).
2. Un **avis** dit exactement ce qui partira : vers `geocoding-api.open-meteo.com`, le nom saisi et la langue de la page ; vers `archive-api.open-meteo.com`, les coordonnées (saisies, ou celles du lieu choisi) arrondies à 0,01°, les dates de début et de fin, et des paramètres fixes ; l'adresse IP et les en-têtes ordinaires du navigateur, comme pour toute requête web. Rien du fichier : ni son nom, ni ses colonnes, ni ses valeurs. « Voir les adresses exactes » montre les URL. **Rien ne part avant le clic sur « J'autorise ces envois à Open-Meteo »**, puis chaque demande part au clic sur son bouton.
3. En mode ville, « Chercher le lieu » interroge le géocodage et affiche jusqu'à 5 homonymes avec région, pays, coordonnées et altitude. Aucun n'est choisi d'office.
4. « Obtenir les degrés-jours » affiche l'URL d'archive exacte avant le clic, puis interroge l'API d'archives. Pendant la demande : voyant actif et « Arrêter ».
5. La page calcule les degrés-jours, les additionne au pas du fichier et ajoute deux colonnes au tableau des rôles : « DJU chauffage base 18 °C (Open-Meteo) » (facteur proposé) et « DJU refroidissement base 18 °C (Open-Meteo) » (facteur proposé seulement si au moins 10 % des périodes renseignées ont un total positif, sinon « ignorer »). La raison affichée est « degrés-jours calculés par la page à partir des températures Open-Meteo ». La sélection ascendante d'idee-6 décide ensuite si chaque facteur est retenu.
6. Un constat dit le lieu choisi, la cellule de grille et l'altitude rendues par l'API, le fuseau, les jours reçus, le nombre de périodes incomplètes ou au-delà des données disponibles, la part des jours reconstruits par (max + min) / 2. Les températures restent en mémoire : changer une base ou la convention recalcule **sans nouvel envoi**. « Ne pas utiliser ces degrés-jours » passe les deux colonnes en « ignorer » (elles ne sont jamais supprimées, pour ne pas décaler les index de `itg.corr`).
7. Au chargement, si un facteur Open-Meteo a le rôle de facteur, une grille `METEO` (ignorée par `calculer`, comme `INTEGRATION`) garde la provenance : source, lieu, cellule, fuseau, bases, méthode, convention, dates, date d'obtention, colonnes. Elle suit la copie figée. Une alerte s'ajoute aux points à vérifier de toutes les pages, et le compte rendu de la page Intégration affiche une ligne de provenance avec l'attribution.

Accroches, sans modifier les fichiers d'idee-6 : le module réaffecte `itgVueCorr` (la carte précède l'étape 3 ; `itgPeindre` aplatit déjà le tableau rendu), `itgVider` (tout autre fichier, feuille ou classeur remet le module à zéro, et arrête une demande en cours), `itgGrilles` (grille `METEO`) et `itgVueRapport` (ligne de provenance), chacune derrière un garde `typeof … === "function"`. Il ajoute `ITG_TEXTES.r_meteo`. Comme idee-11 avec `iaEnvelopperPeinture`, c'est fragile si une autre piste renomme ces fonctions : le test échoue alors (la carte n'apparaît plus).

## Méthode et limites

- **Température du jour** : `temperature_2m_mean` d'Open-Meteo, moyenne des 24 valeurs horaires du jour en heure locale (`timezone=auto`). Si elle manque pour un jour, (max + min) / 2, et la part de ces jours est affichée. Si l'API refusait la variable (HTTP 400 qui la cite), la page refait la même demande sans elle et reconstruit tous les jours par (max + min) / 2. La clé `temperature_2m_mean` figure dans la documentation de l'API de prévision, pas dans le tableau des paramètres de la page d'archives : à confirmer par un appel réel (voir plus bas).
- **Degrés-jours d'un jour** : chauffage = max(0, base − T), refroidissement = max(0, T − base). Base 18 °C par défaut pour les deux : convention des DJU français (COSTIC, Cegibat). Base modifiable de −20 à 35 °C.
- **Agrégation** au pas du fichier : jour, semaine de 7 jours ([t, t + 7 j[ si la date marque le début, ]t − 7 j, t] si elle marque la fin), mois civil qui contient la date (quel que soit le mode). Chaque période a une longueur fixe : un trou dans les dates n'allonge jamais la période précédente. Une période dont un seul jour manque reste vide ; si le facteur est retenu, idee-6 l'interpole dans la grille et le compte.
- **Dates demandées** : de la première période à la dernière, union des deux conventions (une semaine de plus de chaque côté pour un fichier hebdomadaire), pour changer de convention sans nouvel envoi. La fin est bornée à aujourd'hui − 2 jours (délai de mise à jour des réanalyses : 5 jours pour ERA5, 2 jours pour l'IFS) ; les jours manquants deviennent des périodes vides.
- **Ce n'est pas une station.** « Best match » d'Open-Meteo combine ERA5 (environ 25 km), ERA5-Land (environ 11 km) et ECMWF IFS (9 km) : relief, ville et littoral peuvent écarter la cellule de grille de la mesure du site. L'API rend la cellule réellement utilisée et son altitude : elles sont affichées.
- **Méthode simplifiée.** Additionner max(0, base − T̄) jour par jour sous-estime les degrés-jours en mi-saison par rapport à l'intégration heure par heure du laboratoire (un jour à 19 °C de moyenne compte 0, même s'il a fallu chauffer le matin). La base 18 diffère aussi de la base 17 du laboratoire (`labo/scripts/convertir.py`), qui n'a trouvé aucun gain net à régler la base.
- **Conventions.** Le fuseau automatique et la convention début ou fin de période peuvent décaler les périodes d'un jour. Ne jamais mélanger ces DJU avec ceux d'une autre source : un avertissement s'affiche si une colonne du fichier ressemble déjà à des degrés-jours ou à une température.
- **Confidentialité.** La ville n'est écrite nulle part dans le navigateur (pas de `localStorage`). Elle n'est pas dans l'intitulé des colonnes, que `itgCharge()` enverrait à l'IA si la personne demande ensuite une proposition. Elle figure dans la provenance (grille `METEO`), donc dans une copie figée ou un projet exporté : c'est voulu, la provenance d'un facteur doit être relisible.
- **Hors périmètre** : un classeur déjà préparé (EQUATION figées) ne reçoit pas de degrés-jours ; une recherche de la base qui ajuste le mieux la régression ; la méthode COSTIC pondérée ; des normales ou des scénarios de degrés-jours pour la prévision. Suites possibles.

### Contrôle sur les températures de Drammen (hors réseau)

`node labo/scripts/degres-jours-drammen.js` lit, en lecture seule, les températures horaires des fichiers COFACTOR de Drammen (`labo/donnees-brutes/drammen`, non suivi par git). Il calcule les moyennes journalières, applique `metPeriodes` et `metAgreger` lues dans `module.js` et exécutées telles quelles (semaine ISO, base 17), et compare au DJ17 horaire du laboratoire (`convertir.py` : Σ max(0, 17 − T) sur les heures ÷ nombre d'heures × 7). Résultat du 28/11/2026, sur 211 semaines complètes de 2018 à 2022 :

| Semaines | Nombre | Corrélation | Écart moyen (page − labo) |
|---|---|---|---|
| Toutes | 211 | 0,9994 | −1,61 DJ par semaine (−2,2 %) |
| Hiver (T moyenne < 5 °C) | 93 | 1,0000 | 0,00 |
| Mi-saison (8 à 15 °C) | 42 | 0,9912 | −1,90 (−5,2 %) |
| Été (> 15 °C) | 50 | 0,8990 | −5,16 (−58,7 % d'un total de 8,8) |

La méthode journalière ne surestime jamais : elle sous-estime dès que la température franchit la base dans la journée, peu en mi-saison et beaucoup, en relatif, l'été, où il reste peu de degrés-jours. Ce contrôle porte sur la méthode, à températures égales ; il ne dit rien de l'écart entre une station et la réanalyse d'Open-Meteo, qui reste à mesurer avec un appel réel.

## Exception à la règle 3 du contrat

La règle 3 interdit tout `fetch` en dehors des fonctions d'appel aux modèles. Ce module en fait un, dans `metAppeler`, pour la seule raison de la piste : obtenir des températures. Garde-fous :

- deux hôtes fixes (`geocoding-api.open-meteo.com`, `archive-api.open-meteo.com`), méthode GET, sans corps, `credentials: "omit"`, `referrerPolicy: "no-referrer"` ;
- paramètres construits par `URLSearchParams` à partir de ce que la personne saisit et des dates du fichier, jamais d'une valeur du fichier ;
- accord explicite donné sur l'avis du module, qui liste exactement ce qui part ; l'accord est une signature de [mode, ville ou coordonnées arrondies, début, fin] et tombe dès qu'un élément change (revenir en arrière ne le rétablit pas) ;
- délai de 20 s, arrêt par la personne, erreurs classées (réseau, arrêt, délai, 400 avec la raison d'Open-Meteo citée comme une donnée, 429, 5xx, réponse illisible, forme inattendue, aucun lieu).

La phrase de confidentialité de l'accueil (« le fichier … n'est envoyé nulle part. Exceptions … ») reçoit cette exception par `coeur.py`, avec sa traduction anglaise dans `module.js`. Le README le dit aussi. Les tests de bout en bout d'un navigateur réel (piste 5) ne doivent jamais cliquer « J'autorise ces envois à Open-Meteo ».

## Licence

Données d'Open-Meteo sous licence CC BY 4.0 : la mention « Weather data by Open-Meteo.com », avec un lien vers https://open-meteo.com/, est affichée dans la carte et dans le compte rendu, avec le lien de la licence. Les réanalyses viennent du service Copernicus C3S (ERA5), sous licence Copernicus. **L'API gratuite est réservée à un usage non commercial** (conditions d'Open-Meteo, lues le 28/11/2026 : moins de 10 000 appels par jour, 5 000 par heure, 600 par minute, par adresse IP). Une démonstration de portfolio passe ; un usage pour les clients d'un cabinet est commercial et demanderait un abonnement, avec une clé d'API qu'une page publique ne peut pas cacher (il faudrait alors un serveur). Une demande de plus de deux semaines compte pour plusieurs appels : quelques années de données journalières pour un utilisateur restent loin des limites.

## Ce qui est testé (banc, `idee-18-meteo/test.js`)

Aucun appel réseau réel : chaque bloc remplace `globalThis.fetch` par un faux et le restaure dans un `finally` ; la dernière vérification est `__reseau.length === 0`.

- Calculs : degrés-jours d'un jour, repli (max + min) / 2, agrégation hebdomadaire (date de début et de fin), mensuelle (année bissextile, mois civil qui contient la date), journalière, trou dans les dates, jour manquant, archive arrêtée trop tôt, bornes des dates et troncature à J − 2, lecture des coordonnées.
- Réseau : URL du géocodage et de l'archive (hôte, chemin, paramètres, coordonnées arrondies, rien d'autre), options du `fetch`, lecture du géocodage et de l'archive, réponses refusées (longueurs différentes, °F), et chaque erreur : TypeError, 400 avec sa raison, 429, 503, corps non JSON, géocodage vide, délai dépassé, arrêt.
- Carte : présente avant l'étape 3, attribution et licence, boutons désactivés avec leur raison, aucun appel sans accord (même en forçant le clic), contenu exact de l'avis, accord qui tombe quand la ville change, homonymes jamais choisis d'office, URL d'archive affichée avant le clic, rendu en anglais.
- Bout en bout : un CSV de 60 semaines fabriqué dans le test (consommation = 500 + 40 × DJU18 de la semaine, bruit déterministe de ±1 kWh) et un faux Open-Meteo sinusoïdal ; la régression d'idee-6 retrouve 40 kWh/DJU à 0,5 près, la constante à 10 kWh près, R² > 0,999. Les URL ne contiennent ni le nom du fichier, ni un intitulé, ni une valeur ; `itgCharge()` ne contient pas la ville. Changer la base recalcule en place sans appel.
- Règle du refroidissement (T constante à 10 °C : ignoré ; T de 15 à 28 °C : facteur), « Ne pas utiliser », remise à zéro sur une autre feuille, mode coordonnées (latitude 91 refusée, avis sans géocodage).
- Provenance : grille `METEO` relue après chargement, alerte, ligne du compte rendu, copie figée par aller-retour JSON, toutes les pages rendues en français et en anglais après un chargement par le module.
- Confidentialité et mode d'emploi : la phrase de l'accueil cite Open-Meteo en français et en anglais, sans perdre la phrase que vérifie idee-14 ; section « Degrés-jours automatiques » du mode d'emploi, numérotation sans trou. Rien d'écrit dans `localStorage`.

## Essai réel du 29 novembre 2026

Fait dans un vrai navigateur (Chrome, page servie en local), avec `idee-6-integration/essais/essai-large-sale.csv` (102 semaines, 2023-2024) et « Lyon » :

- **Géocodage** : cinq homonymes proposés (Lyon en France, Lyon dans le Mississippi, trois Lyons aux États-Unis), aucun choisi d'office. Une ville inexistante donne une seule requête et « Aucun lieu trouvé pour ce nom. ».
- **Archive** : l'API d'archives accepte `temperature_2m_mean` (734 jours reçus du 27/12/2022 au 29/12/2024, aucun jour en repli (max + min) / 2). Cellule rendue : 45,73 ; 4,83, altitude 170 m, fuseau Europe/Paris.
- **Valeurs** : 4 222 DJU de chauffage et 921 de refroidissement, base 18 °C. Recalculées indépendamment à partir de la réponse de l'API pour six semaines (hiver, été, autour du trou de février-mars 2024, dernière semaine) : identiques au dixième.
- **CORS** : les deux hôtes répondent `access-control-allow-origin: *`, y compris à une requête d'origine `null` (celle d'une page ouverte depuis le disque).
- **Accord** : il tombe dès que la ville change ; passer la base à 16 °C recalcule (3 288 DJU) sans aucune nouvelle requête.
- **Affichage** : 1280 px en clair et en français, 390 px en sombre et en anglais, sans débordement ; l'adresse d'archive passe à la ligne.

Corrigé à cette occasion : le lieu choisi est entouré de la couleur d'accent (l'orange restait celui des avertissements), la phrase de provenance commence par une majuscule après le point, et les coordonnées prennent le vrai signe moins (−90,54).

Toujours pas essayé : Safari, une coupure réseau, le bouton « Arrêter », et la copie figée rouverte.

## Ce qui n'est pas testé

Par les tests automatiques, aucun appel réel n'est fait (banc sans réseau). L'essai réel ci-dessus a levé les trois doutes d'origine : `temperature_2m_mean` sur l'API d'archives, le CORS d'origine `null` et l'apparence à 390 px en sombre. Restent :

- ce que l'API rend quand `end_date` dépasse les données disponibles (erreur 400 ou valeurs nulles : les deux cas sont traités et testés en simulation) ;
- un proxy d'entreprise qui bloquerait la requête (le message « Open-Meteo injoignable » le dit).

## Changements souhaités ailleurs

1. **idee-9-assemblage, ligne 252** : la traduction anglaise de l'ancienne phrase de confidentialité ne s'applique plus (la phrase française a changé). Elle peut être retirée ; celle du module couvre la nouvelle phrase. Si une autre piste réécrit `CONFID_APRES` dans `outillage/assembler.py`, l'assemblage échoue sur l'`assert` de `coeur.py` : reprendre l'ancre et la traduction.
2. **Mode d'emploi** : la section « Degrés-jours automatiques » est insérée avant « partager » au chargement du module ; idee-9, chargé après, place ses propres sections entre elles. Elle tombe donc avant la section de la page Intégration. Si idee-9 accepte une section venue d'un autre module dans sa liste, la placer juste après `mod-itg`.
3. **idee-6** : exposer un point d'accroche officiel (« cartes avant l'étape 3 », « grilles supplémentaires ») éviterait de réaffecter ses fonctions.

## Texte de mode d'emploi

**Français.** *Degrés-jours automatiques.* Si le fichier intégré n'a pas de degrés-jours, la page Intégration peut les calculer. Dans la carte « Degrés-jours (facultatif) », juste avant le tableau des rôles, saisissez une ville, puis choisissez-la parmi les homonymes, ou des coordonnées, et la base de chauffage (18 °C par défaut). Un encadré dit exactement ce qui partira vers Open-Meteo : le nom saisi ou les coordonnées arrondies à 0,01°, les dates de début et de fin, et votre adresse IP comme pour toute requête web ; rien du fichier. Rien ne part avant « J'autorise ces envois à Open-Meteo ». La page reçoit les températures moyennes journalières du point de grille, calcule les degrés-jours de chauffage et de refroidissement, les additionne au pas du fichier et les propose comme facteurs ; le calcul des modèles décide s'ils sont retenus. Changer la base recalcule sans nouvel envoi. Ce sont des réanalyses, pas les mesures d'une station ; la provenance reste dans le compte rendu de la page Intégration, même dans une copie figée. Données : Open-Meteo.com, licence CC BY 4.0, offre gratuite réservée à un usage non commercial.

**English.** *Automatic degree days.* If the integrated file has no degree days, the Integration page can compute them. In the “Degree days (optional)” card, just before the roles table, enter a city, then pick it among places with the same name, or coordinates, and the heating base (18 °C by default). A box states exactly what will be sent to Open-Meteo: the name you typed or the coordinates rounded to 0.01°, the start and end dates, and your IP address as for any web request; nothing from the file. Nothing is sent before “I authorise these requests to Open-Meteo”. The page receives the grid point's daily mean temperatures, computes heating and cooling degree days, sums them at the file's time step and proposes them as variables; fitting the models decides whether they are kept. Changing the base recalculates without a new request. These are reanalyses, not a weather station's measurements; their origin stays in the Integration page's report, even in a frozen copy. Data: Open-Meteo.com, CC BY 4.0 licence, free tier for non-commercial use only.

## À vérifier à l'écran

1. **Appel réel depuis `file://`**, dans Chrome puis dans Safari : ouvrir `assemble.html` (ou la copie livrée) depuis le disque, intégrer `idee-6-integration/essais/essai-large-sale.csv`, saisir « Lyon », autoriser, chercher, choisir « Lyon, Auvergne-Rhône-Alpes, France », obtenir. Vérifier dans l'onglet Réseau des outils de développement : deux requêtes GET, aucune autre ; les URL sont celles de l'avis ; la réponse d'archive contient `temperature_2m_mean` en °C ; aucun cookie, pas de `Referer`.
2. Les valeurs : comparer une semaine d'hiver aux DJU publiés pour une station proche (ordre de grandeur, pas égalité : réanalyse et méthode diffèrent).
3. Carte à 390 px de large et en thème sombre : champs, liste des homonymes, URL longues qui passent à la ligne, avis lisible.
4. Erreurs : couper le réseau puis « Obtenir » (message « Open-Meteo injoignable ») ; « Arrêter » pendant une demande ; une ville inexistante (« Aucun lieu trouvé »).
5. Changer la base à 16 °C : les colonnes changent d'intitulé, l'onglet Réseau ne montre aucune nouvelle requête.
6. Charger le tableau de bord, puis « Enregistrer une copie figée », rouvrir la copie : l'alerte de provenance et la ligne « Degrés-jours » du compte rendu de la page Intégration, avec le lien vers open-meteo.com.
7. Accueil, en français et en anglais : la phrase de confidentialité cite l'exception Open-Meteo.
