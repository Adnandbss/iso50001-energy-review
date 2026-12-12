# Laboratoire : la prévision du tableau de bord mise à l'épreuve sur 45 bâtiments réels

*Novembre 2026. Données : COFACTOR Drammen (Norvège) ; seconde validation sur une aciérie (UCI, section 11) ; comparaison avec le modèle de fondation Chronos-3 d'Amazon (section 12, décembre 2026) ; voir les sources en fin de document. Le laboratoire n'a pas modifié la plateforme ; le 28 novembre, les deux corrections et la fourchette recalibrée y ont été reportées (section 9).*

## En bref

- **Question.** La page Prévision du tableau de bord prévoit la consommation à 3, 6 et 12 mois avec une fourchette à 80 %, et affiche son propre test rétrospectif contre une méthode naïve (« même semaine l'an dernier »). Ce test tient-il sur des données réelles qu'elle n'a jamais vues, et peut-on faire mieux ?
- **Méthode actuelle, mesurée honnêtement** (modèle recalé à chaque date d'origine, sans rien savoir de la suite) : erreur médiane **20,0 %** à 6 mois (WAPE), contre **22,9 %** pour la méthode naïve ; elle fait nettement mieux que la naïve sur **34 séries sur 51** et nettement moins bien sur une seule. Biais quasi nul (+0,3 %). Mais la fourchette « à 80 % » ne contient le réel que **76,5 %** du temps (68 % pour la chaleur).
- **Le test affiché par la page est trop flatteur.** Il réutilise des équations calées sur tout l'historique, donc sur les semaines qu'il prétend prévoir : il annonce 18,6 % d'erreur, 81 % de couverture et 43 séries meilleures que la naïve, au lieu de 20,0 %, 76,5 % et 34.
- **Amélioration retenue** : un calendrier norvégien (jours fériés, vacances scolaires, congés d'été) imposé dans le modèle, et une fourchette recalibrée par prédiction conforme sur les erreurs passées. À 6 mois : erreur médiane 19,6 % (−0,4 point ; 32 séries améliorées, 6 dégradées), MAPE 21,7 % (−1,1 point), couverture **81,7 %** (au lieu de 76,5 %), 42 séries nettement meilleures que la naïve au lieu de 34. Le prix : une fourchette plus large (68 % du réel au lieu de 58 %).
- **Ce qui n'a pas marché** : choisir la base des degrés-jours par série (effet nul), le modèle à point de rupture 3P/4P (27 séries dégradées sur 51), les quantiles empiriques des erreurs passées (couverture en baisse), le nettoyage des valeurs grossières avant calage (effet nul : l'intégration les écarte déjà).
- **Deux défauts de la Vue d'ensemble** reproduits avec le code de la page sur le bâtiment 6412 : « le site consomme 440 % de plus que sa référence » à cause d'une seule semaine de chaleur aberrante (5,57 GWh au lieu d'environ 12 MWh), et « une surconsommation en cours coûte 0 Wh par mois ». Le second ne vient pas de l'absence de prix pour la chaleur, contrairement à la première hypothèse : il apparaît aussi avec un prix. Causes et correctifs en section 6.
- **Reporté dans la plateforme le 28 novembre 2026** (section 9) : le test affiché par la page recale désormais le modèle à chaque origine et donne exactement les chiffres du protocole strict (20,0 % à 6 mois, 34 séries meilleures que la naïve) ; sa fourchette recalibrée couvre 81,1 % des réels ; les deux défauts de la Vue d'ensemble sont corrigés. Le calendrier imposé n'est pas reporté : il dépend du pays et du site.
- **Fiabilité de la détection des dérives** (section 10), mesurée en injectant des hausses dans les mêmes séries réelles et en laissant la page les détecter : une hausse durable de **20 %** est repérée en **3 semaines** en médiane (67 % des cas en 4 semaines), une hausse de 10 % en 5 semaines ; **3 à 5 % se distinguent à peine du bruit**. Sans aucune dérive, la page ouvre une surconsommation environ **1,5 fois par an** et par série, si bien qu'elle alerte dans la moitié des fenêtres de 26 semaines : les critères fixés d'avance ne sont pas remplis, la page Dérives n'affiche donc pas de phrase de fiabilité.
- **Un modèle de fondation fait mieux, à condition de lui donner la météo** (section 12, 11 décembre 2026). Chronos-3 d'Amazon, sans aucun réglage, sur les mêmes origines et les mêmes échéances : avec la météo des semaines connues, le modèle `base` se trompe de **18,4 %** à 6 mois contre 20,0 % pour la page, et fait mieux sur **44 séries sur 51** ; sa fourchette contient 82,7 % des réels en étant plus étroite que la fourchette recalibrée de la page. Sans météo, il ne bat plus la page au-delà de 3 mois. Le gain vient surtout des 4 premières semaines (14,9 % contre 20,1 %) ; de 14 à 26 semaines, les deux méthodes se valent (19,2 % et 19,3 %). Le modèle pèse 947 Mo et demande Python : il ne peut pas entrer dans la page, il sert de repère.

Relancer tout : `DRAMMEN_DONNEES=/chemin/vers/drammen labo/scripts/lancer.sh` (8 à 13 minutes sur 8 cœurs, dont 2 à 3 pour la détection des dérives ; Python et Node, bibliothèques standard, aucun appel réseau).

## 1. Les données

Le jeu COFACTOR Drammen décrit 45 bâtiments publics de la commune de Drammen : **20 crèches, 16 écoles, 7 maisons de retraite, 2 immeubles de bureaux** (la consigne annonçait 6 maisons de retraite ; les métadonnées du jeu en comptent 7). Relevés horaires de janvier 2018 à fin 2021 ou début 2022, avec la température extérieure.

- `labo/scripts/convertir.py` agrège à la semaine ISO (lundi) : énergies en kWh, température moyenne, degrés-jours de chauffage aux bases 10 à 22 °C calculés à partir des heures. Une semaine n'est gardée pour une énergie que si 90 % de ses heures sont renseignées ; la somme est alors ramenée à 168 heures. Aucune valeur n'est corrigée à cette étape.
- **Séries mesurées : 51.** L'électricité importée (`ElImp`) des 45 bâtiments, et la chaleur des 6 bâtiments qui en mesurent une totale (`HtTot` : 6409, 6412, 6429, 6436, 6442 ; à défaut le chauffage urbain `HtDH` : 6404). Deux séries de chaleur n'ont qu'environ 70 semaines renseignées (6404, 6429), l'électricité de l'école 6413 en a 111.
- **Valeurs aberrantes.** À la semaine, une seule est grossière : la chaleur du 6412 la semaine du 13 décembre 2021, 5,57 GWh, 480 fois la médiane de la série (erreur d'unité probable sur quelques heures). Les autres « creux » sont réels : l'électricité des crèches et écoles tombe à 10–20 % de la normale en juillet. Le fichier contient d'autres erreurs d'unité sur des sous-compteurs (`HtHP` du 6412 à des millions de Wh par heure), qui ne sont pas dans les séries mesurées.
- Les données brutes et les CSV hebdomadaires ne sont pas dans le dépôt (`labo/resultats/*.csv` est ignoré). L'emplacement des données brutes vient de la variable `DRAMMEN_DONNEES`.

## 2. Le protocole

### Passer par l'outil, comme une personne

Pour chaque bâtiment, `labo/scripts/mesurer.js` lance le banc de test de la plateforme (`outillage/banc.js`) sur la page assemblée (`assemble.js`, produite par `outillage/assembler.py`, non modifiée). Dans la portée de la page, `labo/scripts/labo-banc.js` :

1. ouvre le CSV hebdomadaire avec `itgOuvrir`, exactement comme un fichier déposé sur l'accueil ;
2. remplace la correspondance proposée par les règles de l'intégration par celle qu'une personne choisirait : `ElImp` → consommation, Électricité, niveau Site ; chaleur → consommation, « Chaleur », Site ; température moyenne et `DJ17` → facteurs ; le reste ignoré. (Les règles, seules, auraient laissé l'énergie « À préciser », classé les compteurs en UES et ignoré `DJ17`, faute de reconnaître ce nom : voir section 6.) ;
3. cale les modèles (`itgCalculer` : régression avec sélection pas à pas des facteurs, valeurs aberrantes écartées) et charge le tableau de bord (`itgCharger` → `charger`) ;
4. lance le test rétrospectif de la page Prévision (`prevRetro`) à 13, 26 et 52 semaines.

Sur les 51 séries, l'intégration retient `DJ17` pour 75 % des modèles et la température pour 25 % ; R² médian 0,92, 10 modèles sous 0,75.

### Deux lectures du test

- **« Outil tel quel ».** Les chiffres que la page affiche. Les équations sont calées une fois, sur tout l'historique, avant le test : à chaque origine, les coefficients ont déjà vu les semaines à prévoir. C'est une fuite d'information.
- **« Protocole strict ».** À chaque origine, le modèle est recalé avec la vraie fonction de l'intégration (`itgModele`) sur les seules semaines connues, puis la prévision suit la logique de `prevPrevoir` : scénarios de facteurs tirés des mêmes semaines des années passées, fourchette = écart des scénarios et erreur du modèle combinés. Rien de postérieur à l'origine n'est utilisé, sauf une exception négligeable : la température manque une semaine par bâtiment (32 semaines sur 9 670), et elle est interpolée sur toute la série.

Deux contrôles garantissent que le laboratoire mesure bien l'outil et non une réécriture : avec les équations de l'outil, le script redonne les paires de `prevRetro` à l'identique (écart 0 sur 30 583 prévisions) ; avec l'équation recalée, la vraie `prevPrevoir` redonne la prévision du script à l'identique (écart 0 sur 50 125 prévisions).

### Ce qui est mesuré

- **Origines** : celles que `prevRetro` retient pour chaque horizon (au moins un an de facteurs et 12 semaines comparables derrière elles), les mêmes pour toutes les variantes : 7 314 prévisions à 3 mois, 6 684 à 6 mois, 5 413 à 12 mois. Les erreurs portent sur toutes les échéances de 1 semaine à l'horizon : 94 000 à 276 000 paires prévision–réel selon l'horizon.
- **Indicateurs** par série : WAPE = Σ|prévu − réel| ÷ Σ réel (c'est l'« erreur moyenne » de la page, robuste aux semaines presque nulles) ; MAPE = moyenne des |prévu − réel| ÷ réel (l'erreur absolue moyenne en %, que les semaines d'été de chauffage, proches de zéro, font exploser) ; biais = Σ(prévu − réel) ÷ Σ réel ; couverture de la fourchette à 80 % ; largeur de la fourchette ; score d'intervalle de Winkler (α = 0,2), qui pénalise à la fois la largeur et les réels hors fourchette.
- **Méthode naïve** : celle de la page (même semaine un an plus tôt, sinon dernière valeur). « Mieux » ou « pire » : WAPE plus basse ou plus haute de plus de 10 %, la règle de la page.
- **Agrégats** : médiane des séries (chaque bâtiment pèse autant), et cumul quand il est utile.
- La semaine aberrante du 6412 est retirée du **score** de toutes les méthodes (une erreur d'unité n'est prévisible par aucune) ; son effet sur le test de la page est donné à part.

## 3. La méthode actuelle

| Lecture | Horizon | WAPE médiane | MAPE médiane | Biais | Couverture 80 % | WAPE naïve | Mieux / pire que la naïve |
|---|---|---:|---:|---:|---:|---:|---:|
| Outil tel quel | 3 mois | 18,0 % | 21,6 % | +2,0 % | 81,0 % | 22,6 % | 41 / 0 |
| Outil tel quel | 6 mois | 18,6 % | 21,8 % | +1,7 % | 81,0 % | 22,9 % | 43 / 0 |
| Outil tel quel | 12 mois | 18,8 % | 21,5 % | +2,0 % | 81,4 % | 22,3 % | 44 / 0 |
| **Strict** | 3 mois | 19,4 % | 22,1 % | +0,6 % | 76,9 % | 22,6 % | 36 / 1 |
| **Strict** | 6 mois | **20,0 %** | 22,8 % | +0,3 % | **76,5 %** | 22,9 % | **34 / 1** |
| **Strict** | 12 mois | 19,7 % | 22,5 % | +0,6 % | 76,1 % | 22,3 % | 34 / 2 |

Par type de bâtiment, protocole strict, 6 mois :

| Groupe | Séries | WAPE médiane | MAPE médiane | Couverture | WAPE naïve | Mieux / pire |
|---|---:|---:|---:|---:|---:|---:|
| Crèches (électricité) | 20 | 19,8 % | 23,4 % | 77,1 % | 22,1 % | 15 / 0 |
| Écoles (électricité) | 16 | 21,5 % | 23,4 % | 78,5 % | 24,3 % | 8 / 0 |
| Maisons de retraite (électricité) | 7 | 10,9 % | 10,4 % | 75,4 % | 13,6 % | 5 / 0 |
| Bureaux (électricité) | 2 | 14,2 % | 15,3 % | 75,1 % | 15,2 % | 1 / 1 |
| Chaleur (tous types) | 6 | 28,3 % | 42,4 % | 68,2 % | 31,8 % | 5 / 0 |

Lecture :

- **La méthode tient sa promesse principale** : elle bat la naïve, sans biais, et l'erreur ne grandit presque pas avec l'horizon, parce que la prévision ne prolonge pas la dernière valeur : elle rejoue la météo des années passées dans le modèle.
- **Le test affiché par la page surestime la méthode** : 1,4 point d'erreur en moins, 4,5 points de couverture en plus, 9 séries de plus « meilleures que la naïve ». La fuite vient du calage sur tout l'historique. Correctif proposé : dans `prevRetro`, recaler le modèle à chaque origine (le laboratoire montre que c'est faisable en quelques secondes par série avec `itgModele`), ou au minimum l'écrire dans la note du test.
- **La fourchette est trop étroite**, surtout pour la chaleur (68 %) : 12 séries sur 51 sont couvertes à moins de 70 % à 3 mois.
- **Les maisons de retraite** (occupation stable toute l'année) sont bien prévues ; **les écoles et crèches** le sont moins, à cause des vacances, que le modèle ignore.

## 4. Les améliorations essayées

Chaque variante change un seul élément de la méthode actuelle (protocole strict), sur les mêmes origines et les mêmes échéances. Tableau complet à 3, 6 et 12 mois : `labo/resultats/RESUME.md`. Ici, l'horizon 6 mois :

| Variante | WAPE médiane | Séries améliorées / dégradées | MAPE médiane | Couverture | Largeur ÷ réel | Score d'intervalle | Mieux / pire que naïve |
|---|---:|---:|---:|---:|---:|---:|---:|
| Méthode actuelle (strict) | 20,0 % | – | 22,8 % | 76,5 % | 58 % | 89 % | 34 / 1 |
| Base des degrés-jours par série | 19,9 % | 12 / 6 | 22,4 % | 76,0 % | 57 % | 88 % | 36 / 1 |
| Point de rupture 3P/4P | 20,1 % | 5 / 27 | 23,8 % | 75,6 % | 60 % | 90 % | 32 / 2 |
| Calendrier, via la sélection de l'intégration | 20,0 % | 12 / 4 | 23,0 % | 76,3 % | 57 % | 88 % | 37 / 0 |
| Semaines creuses apprises, via la sélection | 20,0 % | 5 / 3 | 22,8 % | 76,1 % | 57 % | 89 % | 35 / 0 |
| **Calendrier imposé** | **19,6 %** | **32 / 6** | **21,7 %** | 75,6 % | 54 % | **87 %** | **42 / 0** |
| Semaines creuses apprises, imposées | 19,7 % | 17 / 11 | 22,6 % | 75,7 % | 57 % | 89 % | 38 / 0 |
| Fourchette : quantiles empiriques | 20,0 % | – | 22,8 % | 73,6 % | 69 % | 104 % | 34 / 1 |
| Fourchette : quantiles de la même saison | 20,0 % | – | 22,8 % | 66,0 % | 49 % | 105 % | 34 / 1 |
| **Fourchette : prédiction conforme** | 20,0 % | – | 22,8 % | **81,7 %** | 69 % | 95 % | 34 / 1 |
| Valeurs grossières retirées avant calage | 20,0 % | 0 / 0 | 22,8 % | 76,5 % | 58 % | 89 % | 34 / 1 |
| **Calendrier imposé + fourchette conforme (retenue)** | **19,6 %** | **32 / 6** | **21,7 %** | **81,7 %** | 68 % | 93 % | **42 / 0** |
| Base DJ + calendrier imposé + fourchette conforme | 19,4 % | 34 / 7 | 21,8 % | 81,6 % | 68 % | 92 % | 42 / 0 |

« Améliorée / dégradée » : WAPE de la série plus basse / plus haute de plus de 1 % (relatif) que la méthode actuelle.

### 4.1 Base des degrés-jours choisie par série — sans effet

À chaque origine, la base (10 à 22 °C) qui explique le mieux la consommation connue remplace la base 17. Les bases retenues s'étalent de 13 à 22 °C (22 °C dans 20 % des cas, souvent l'électricité de bâtiments chauffés autrement, où la base ne veut rien dire). Effet : −0,1 point d'erreur médiane, 12 séries améliorées et 6 dégradées, couverture −0,5 point. **Non retenue seule** : le gain est dans le bruit. Explication probable : au pas hebdomadaire, les degrés-jours à différentes bases sont très corrélés, et l'erreur vient d'ailleurs (occupation).

### 4.2 Modèle à point de rupture 3P/4P (ASHRAE Guideline 14) — moins bon

Température de rupture cherchée de 8 à 22 °C par pas de 0,5 °C sur la température moyenne de la semaine ; pente de chauffe sous la rupture, pente au-dessus si elle passe les tests de l'intégration (le cas 4P, retenu à 52 %). **27 séries dégradées sur 51**, MAPE +1,0 point. **Non retenu.** Les degrés-jours calculés heure par heure captent mieux les semaines de mi-saison, où la moyenne hebdomadaire est au-dessus de la rupture alors que les nuits sont froides. 20 % des ruptures tombent au bord de la grille (8 °C), signe que le modèle n'a pas trouvé de rupture nette.

### 4.3 Variable calendrier — retenue, à condition de l'imposer

Deux façons de décrire le calendrier :
- **Calendrier norvégien approché** (`labCalendrier`) : part des jours ouvrés de la semaine qui sont fériés (dont Pâques calculée, Ascension, Pentecôte, 1er et 17 mai, Noël), en vacances scolaires courtes (semaines 8 et 40, Semaine sainte, Noël), en été scolaire (21 juin – 16 août), en congés collectifs (semaines 28 à 30). Ces dates sont des approximations : je n'ai pas pu vérifier le calendrier scolaire de Drammen sans accès au réseau.
- **Semaines creuses apprises** : pour chaque numéro de semaine, l'écart relatif médian au modèle météo observé les *autres* années de l'historique connu (sinon le facteur recopierait la semaine elle-même).

Le calendrier est connu d'avance : dans la prévision, il est pris à la date visée, pas dans les années analogues.

**Passés par la sélection pas à pas de l'intégration, ces facteurs ne servent presque pas** (« férié » retenu dans 30 % des modèles, « été » dans 8 %) et l'effet est nul. Les seuils de l'intégration (gain de 0,01 de R² ajusté, |t| ≥ 2, R² validé en hausse) sont faits pour choisir des facteurs explicatifs : les semaines de vacances sont des semaines à faible consommation, qui pèsent peu dans un R².

**Imposés** (les facteurs météo restent choisis par l'intégration), le calendrier fixe améliore 32 séries sur 51 et en dégrade 6 : −0,4 point d'erreur médiane, −1,1 point de MAPE, et 42 séries nettement meilleures que la naïve au lieu de 34. Le gain va aux écoles (21,5 % → 20,6 %) et aux bureaux (14,2 % → 13,3 %) ; il est nul pour les maisons de retraite et la chaleur, comme attendu. Les semaines creuses apprises font moins bien (17 améliorées, 11 dégradées) : avec deux ou trois ans d'historique, et 2020 dedans, le profil est bruité.

**Seul, le calendrier imposé resserre la fourchette** (couverture 75,6 % au lieu de 76,5 %) : il n'est donc retenu qu'avec la recalibration de la fourchette (4.4).

### 4.4 Recalibrage de la fourchette — la prédiction conforme marche, les quantiles bruts non

Trois façons de remplacer la fourchette du modèle par ce que le test rétrospectif a appris, avec les seules prévisions passées dont le réel était connu à l'origine (échéances voisines, au moins 20 paires de 5 origines, sinon la fourchette du modèle reste) :

- **Quantiles 10 % et 90 % des écarts relatifs passés** : couverture **en baisse** (73,6 % à 6 mois, 70,4 % à 12 mois) alors que la fourchette s'élargit. Les écarts relatifs d'été (petites consommations, grands pourcentages) et d'hiver sont mélangés : la fourchette devient trop large en hiver et trop étroite en été. **Non retenu.**
- **Les mêmes, limités à la même saison (± 6 semaines)** : pire (66 %) : trop peu de paires, et elles viennent d'une seule année. **Non retenu.**
- **Prédiction conforme** : la forme de la fourchette du modèle est gardée (elle suit déjà les saisons, par l'écart des scénarios météo), et ses deux demi-largeurs sont multipliées par un facteur λ, le quantile 80 % de |réel − prévu| ÷ demi-largeur sur les prévisions passées. Couverture **81,9 % / 81,7 % / 79,9 %** à 3, 6 et 12 mois au lieu de 76–77 %, et 45 séries sur 51 couvertes entre 70 et 90 % au lieu de 40. **Retenue.**

Honnêtement : la fourchette conforme est plus large (69 % du réel contre 58 %) et son score d'intervalle est un peu moins bon (95 % contre 89 %). Le score de Winkler juge qu'une fourchette étroite qui rate un peu plus souvent est « plus efficace ». Mais une fourchette annoncée à 80 % qui contient le réel 3 fois sur 4 trompe le lecteur ; la page dit « fourchette à 80 % », elle doit le tenir.

### 4.5 Valeurs aberrantes avant calage — sans effet ici

Retirer, à chaque origine, les semaines à plus de 10 fois la médiane connue avant le calage, l'erreur du modèle et les scénarios ne change aucun chiffre. Deux raisons : l'intégration écarte déjà du calage les résidus au-delà de 5 écarts-types robustes, et son erreur type est robuste (médiane) ; la seule valeur grossière du jeu est dans les dernières semaines du 6412, après toutes les origines testées. **Non retenu, faute d'effet mesurable.** Là où l'aberration fait vraiment du dégât, c'est dans les totaux (section 6) et dans le score du test de la page : sur la chaleur du 6412, la semaine aberrante fait passer l'erreur affichée par la page de 20,7 % à **40,4 %** à 6 mois (le test de la page la compte comme une erreur de prévision).

## 5. Ce qui est retenu, et ce que la pandémie change

**Retenu : calendrier norvégien imposé + fourchette recalibrée par prédiction conforme.** Sur l'ensemble, à 6 mois : erreur médiane 20,0 % → 19,6 %, MAPE 22,8 % → 21,7 %, 32 séries améliorées et 6 dégradées, couverture 76,5 % → 81,7 %, séries nettement meilleures que la naïve 34 → 42 (aucune nettement moins bonne). Mêmes conclusions à 3 et 12 mois. Ajouter la base des degrés-jours par série gagne encore 0,2 point d'erreur médiane mais dégrade une série de plus : pas assez pour justifier un réglage de plus.

Le gain sur l'erreur est **modeste** ; il faut le dire tel quel. Le vrai gain est sur la fourchette, qui devient honnête, et sur le verdict contre la naïve.

**La pandémie** (erreur cumulée à 6 mois, méthode actuelle stricte) :

| Groupe | Cibles 2019 | Cibles 2020 | Cibles 2021 | Semaines de fermeture (9 mars – 4 mai 2020) | Naïve, mêmes semaines |
|---|---:|---:|---:|---:|---:|
| Crèches (électricité) | 18,7 % | 21,2 % | 20,1 % | 28,8 % (biais +22 %) | 24,2 % |
| Écoles (électricité) | 20,1 % | 20,6 % | 23,4 % | 35,5 % (biais +30 %) | 31,3 % |
| Maisons de retraite (électricité) | 11,4 % | 10,9 % | 11,5 % | 10,4 % (biais +4 %) | 10,4 % |
| Bureaux (électricité) | 15,5 % | 11,8 % | 15,2 % | 18,9 % (biais +16 %) | 19,6 % |

- Pendant la fermeture des écoles et des crèches au printemps 2020, la méthode surestime de 22 à 30 % : aucun facteur ne dit que le bâtiment est vide. C'est la seule période où la naïve fait mieux pour ces deux groupes. Les maisons de retraite, restées occupées, ne voient rien.
- Pour les écoles, l'erreur reste plus haute en 2021 (23,4 % contre 20,1 % en 2019) : les modèles calés en partie sur 2020 apprennent une année anormale.
- Ces chiffres sont mesurés, pas corrigés : aucun facteur « pandémie » n'a été ajouté, ce serait de l'information que personne n'avait à l'origine.

## 6. Défauts de la plateforme trouvés

Reproduits par `labo/scripts/defauts.js` avec le code de la page. Le laboratoire n'a rien corrigé (la consigne était de ne pas toucher la plateforme) ; les textes ci-dessous sont ceux d'avant le report du 28 novembre, et `labo/resultats/DEFAUTS.md` montre désormais la page corrigée (section 9).

### 6.1 « Le site consomme 440 % de plus que sa référence »

- **Où.** `idee-10-accueil/module.js`, `accBilan` (ligne 159), qui alimente le titre de la Vue d'ensemble (`accTitre`), le sous-titre et la carte « Écart à la référence ».
- **Ce qu'on voit.** Bâtiment 6412, correspondance des règles : « Les usages suivis consomment **440,8 %** de plus que leur référence ». Électricité et chaleur déclarées compteurs généraux : « Le site consomme **440,3 %** de plus que sa référence », dont +983 % sur la chaleur. Sans la semaine aberrante : **−1,5 %**. Le « +441 % » du premier essai manuel est le même défaut : obtenu avec les sommes hebdomadaires du premier lecteur (non ramenées à 168 heures) ; je l'ai retrouvé à l'identique avec ce lecteur, compteurs généraux en Site et sous-compteurs en UES.
- **Pourquoi.** La semaine du 13 décembre 2021 vaut 5,57 GWh de chaleur pour une référence de 14,2 MWh. L'intégration l'a bien repérée et **écartée du calage** (« 1 valeur écartée »), mais elle reste dans la grille CONSO, et `accBilan` additionne le réel et la référence de toutes les semaines des 12 derniers mois, sans regarder l'écart. Une seule semaine fausse fait le titre de la page.
- **Effets associés.** La carte « Atterrissage 2021 prévu » affiche 6,75 GWh avec une fourchette de 6,75 à 6,76 GWh : le réel déjà relevé, aberration comprise, n'a pas d'incertitude, et la fourchette ne porte que sur les deux semaines restantes (`accAtterrissage`, ligne 186, et `prevAtterrissage`). Le test rétrospectif de la page Prévision compte la même semaine comme une erreur de prévision (40,4 % d'erreur au lieu de 20,7 %, section 4.5). Enfin, quand les règles laissent l'énergie « À préciser », `accBilan` additionne électricité et chaleur dans une même ligne.
- **Correctif proposé.** (1) Que l'intégration transmette les semaines qu'elle a écartées (par exemple une ligne « hors calage » dans la grille `INTEGRATION`, ou une colonne de drapeaux), et que `accBilan`, `prevRetro` et `prevAtterrissage` les excluent des totaux en le disant : « 1 semaine aberrante écartée (S50 2021, +5,6 GWh) ». (2) À défaut, dans `accBilan`, ignorer une période dont l'écart dépasse un seuil absurde (par exemple |réel − référence| > 10 × référence) et l'annoncer. (3) Donner le pourcentage par énergie quand il y en a plusieurs, ou refuser de les additionner quand l'énergie est « À préciser ».

### 6.2 « Une surconsommation en cours coûte 0 Wh par mois »

- **Où.** `idee-10-accueil/module.js`, `accDerives` (ligne 173) et `accSous` (ligne 253).
- **Ce qu'on voit.** 6412 avec tous ses compteurs (ElImp et HtTot généraux, les autres en UES) : « Sur 12 mois · +5,53 GWh · une surconsommation en cours **coûte 0 Wh par mois** si rien ne change ». La surconsommation en cours est celle du sous-compteur `ElBoil` (chaudière électrique), qui coûte en réalité 27,4 MWh, soit 4 077 €, par mois ; la carte « Que faire ensuite » affiche d'ailleurs bien ce montant.
- **Pourquoi.** `accDerives` compte dans `nb` **toutes** les surconsommations en cours, mais ne valorise que celles qui ne sont pas comptées deux fois (`comptes` : compteurs généraux, ou UES sans compteur général de leur énergie). Ici, la seule dérive est une UES dont le compteur général (ElImp) ne dérive pas : `comptes` est vide, donc `cout3` vaut `null` (liste vide) et `wh3` vaut 0. `accSous` écrit alors le nombre de `nb` (« une surconsommation ») avec le montant de `comptes` (0), et, faute de coût, bascule sur `fmtEnergie(0)` = « 0 Wh ».
- **Ce n'est pas le prix de la chaleur.** Avec un prix saisi pour la chaleur (60 €/MWh), la phrase reste « coûte 0 Wh par mois » (scénario E de `DEFAUTS.md`) ; la dérive en cause est d'ailleurs sur l'électricité, qui a un prix. L'absence de prix produit un défaut voisin, qui existe aussi : quand aucune dérive comptée n'a de prix, la phrase dit « une surconsommation en cours coûte 27,4 MWh par mois » (un verbe de coût avec une unité d'énergie, scénario F), et quand certaines seulement en ont un, `cout3` additionne les euros des énergies valorisées et ignore les autres sans le dire (`.filter(v => v != null)`).
- **Correctif proposé.** (1) Compter et valoriser le même ensemble : `nb` = `comptes.length` dans la phrase, avec en complément « dont 1 dans un usage suivi dont le compteur général ne dérive pas (4 077 € par mois) » ; ou bien valoriser les UES quand leur compteur général ne dérive pas (elles ne sont alors pas comptées deux fois). (2) N'afficher un coût que si toutes les dérives comptées ont un prix ; sinon « représente X MWh par mois (prix non renseigné pour : Chaleur) ». (3) Ne jamais écrire un montant nul pour une surconsommation : un 0 doit déclencher l'autre formulation.

### 6.3 Autres constats

- **Le test de la page Prévision est optimiste** (section 3) : équations calées sur tout l'historique. Correctif : recalage à chaque origine dans `prevRetro`, ou une phrase dans la note du test.
- **Les règles de l'intégration** ne reconnaissent pas une colonne nommée `DJ17` comme degrés-jours (le motif cherche « dju » ou « degre ») et laissent l'énergie « À préciser » et le niveau en UES pour un fichier qui n'en dit pas plus : la personne doit corriger le tableau, ce que la page lui demande déjà. Ajouter `\bdj\d*\b` et `\bhdd\b` aux motifs de facteurs serait simple.
- **Les seuils de sélection des facteurs** écartent les variables calendrier même quand elles améliorent la prévision (section 4.3). Pour la Prévision, imposer le calendrier (connu d'avance) serait plus utile qu'un test de R².

## 7. Limites

- **Des bâtiments publics, pas une usine.** L'outil est fait pour des sites industriels, avec des facteurs de production. Ici, le seul facteur est la météo, et l'occupation (vacances, pandémie) n'est connue que par le calendrier. La section 11 refait l'essai sur une aciérie : le calendrier seul n'y suffit pas, et le plan de production, qui jouerait ce rôle, n'est pas dans les données.
- **La pandémie** perturbe 2020 et une partie de 2021, soit près de la moitié des cibles testées. Elle est mesurée (section 5) mais aucune méthode ne la prévoit.
- **Historique court** : trois à quatre ans, dont la première année ne sert qu'à démarrer. Les premières origines ont un an de données pour caler le modèle, ce qui pénalise toutes les méthodes de la même façon.
- **Prévisions qui se chevauchent** : les paires d'une même série ne sont pas indépendantes ; les écarts de quelques dixièmes de point entre variantes sont à lire avec le nombre de séries améliorées et dégradées, plus parlant.
- **Calendrier approché**, dates des vacances de Drammen non vérifiées (pas d'accès au réseau). Un calendrier exact ferait sans doute un peu mieux.
- **Chaleur** : 6 séries seulement, dont 2 courtes ; les conclusions la concernant sont fragiles.
- **Ce qui n'a pas été essayé** : nettoyage des valeurs aberrantes au pas horaire, modèles à changement de régime, prévision météo réelle au lieu des années analogues, facteur d'occupation mesuré.
- **Granularité des commits** : les variantes ont été codées ensemble dans `labo-banc.js` puis mesurées en une passe ; elles n'ont donc pas un commit chacune. Le recalibrage conforme et saisonnier a été ajouté après la première passe, quand les quantiles bruts ont échoué.

## 8. Fichiers

| Fichier | Rôle |
|---|---|
| `labo/scripts/lancer.sh` | Tout relancer, d'une commande |
| `labo/scripts/drammen.py` | Lecture d'un fichier horaire du jeu (métadonnées, colonnes, unités) |
| `labo/scripts/convertir.py` | Semaines ISO, degrés-jours aux bases 10 à 22 °C, `batiments.csv` |
| `labo/scripts/mesurer.js` | Un banc par bâtiment, en parallèle ; liste des variantes ; `mesures.jsonl`, `detail.csv` |
| `labo/scripts/labo-banc.js` | Code exécuté dans la portée de la page : intégration, tests, variantes, contrôles |
| `labo/scripts/resumer.js` | `RESUME.md` (versionné) et `series.csv` |
| `labo/scripts/defauts.js` | Reproduction des défauts de la Vue d'ensemble, `DEFAUTS.md` (versionné) |
| `labo/resultats/` | Résultats ; CSV et JSONL ignorés par git |
| `labo/scripts/derives-commun.js` | Détection (section 10) : aides pures partagées par Node et la page (graine, tirage, marche et rampe, médiane, rééchantillonnage) |
| `labo/scripts/derives-banc.js` | Détection : code exécuté dans la portée de la page (chargement, injections, `prevRecaler`, `derives()`, contrôles C1, C2, C4, C5) |
| `labo/scripts/derives.js` | Détection : un banc par bâtiment, en parallèle ; agrégation, contrôle C3, `FIABILITE.json` et `FIABILITE.md` (versionnés), `derives-cas.csv` ; `--verifier` |
| `labo/scripts/derives-test.js` | Tests des aides de `derives-commun.js`, en Node pur |
| `labo/resultats/FIABILITE.json`, `FIABILITE.md` | Fiabilité de la détection : chiffres agrégés et tableaux générés |
| `labo/scripts/chronos3.py` | Chronos-3 (section 12) : prévisions du modèle sur les origines exportées par `mesurer.js --exporter`, contrôles, `CHRONOS.md`, `CHRONOS.json` et `CHRONOS-controle.json` (versionnés) |

Pour une partie des bâtiments : `node labo/scripts/mesurer.js --batiments 6412,6416` (écrit `mesures-partiel.jsonl` et `detail-partiel.csv`).

## 9. Report dans la plateforme (28 novembre 2026)

Branche `corrections-labo`, fusionnée dans `main`. Ce qui a été reporté, et ce que le laboratoire mesure ensuite avec la page elle-même (`lancer.sh` relancé) :

| Reporté | Où | Mesure sur Drammen après report |
|---|---|---|
| Relevés aberrants (écart à la référence > 10 fois la référence et la consommation médiane) hors des totaux, de l'erreur, du test, de l'atterrissage et de la détection des dérives, nommés sur les pages | `idee-1-prevision` (`periodesAberrantes`, `coeur.py`), `idee-10-accueil` | 6412, compteurs généraux : « Le site consomme **1,6 % de moins** que sa référence » au lieu de « 440,3 % de plus » (contre-épreuve sans la semaine : −1,5 %) ; la semaine n'est plus comptée comme une erreur de prévision |
| Phrase des dérives : même ensemble compté et chiffré, euros seulement si tout a un prix, jamais de montant nul, usage suivi isolé dit à part | `idee-10-accueil` (`accPhraseDerives`), `idee-13-derives` | 6412, scénario D : « aucune surconsommation en cours sur les compteurs généraux, mais une dans l'usage suivi « ElBoil » dont le compteur général ne dérive pas (4 077 € par mois) » au lieu de « coûte 0 Wh par mois » |
| Test rétrospectif recalé à chaque origine pour un classeur de l'intégration (`itgModele` sur les seules semaines connues) ; pour un autre classeur, la note dit que les équations ne sont pas recalées | `idee-1-prevision` (`prevRecaler`) | Le test de la page redonne le protocole strict à l'identique (écart 0 sur toutes les paires) : erreur médiane 19,4 / **20,0** / 19,7 % à 3 / 6 / 12 mois, au lieu de 18,0 / 18,6 / 18,8 % annoncés avant ; séries nettement meilleures que la naïve **34** au lieu de 43 |
| Fourchette recalibrée par prédiction conforme, avec les seules prévisions passées dont le réel était connu | `idee-1-prevision` (`prevLambdas`, `prevRecalibrer`) | Couverture 81,4 / **81,1** / 78,5 % à 3 / 6 / 12 mois (76,9 / 76,5 / 76,1 % pour la fourchette du modèle mesurée honnêtement) |
| Colonnes `DJ17`, `HDD` reconnues comme degrés-jours | `idee-6-integration` | Les 13 colonnes `DJ10` à `DJ22` du fichier hebdomadaire sont proposées comme facteurs |

Écarts avec la section 5 : la couverture est un peu plus basse que les 81,7 % du laboratoire parce que la page recalibre avec les seules prévisions de son propre test (au moins un an de facteurs derrière chaque origine), alors que le laboratoire prenait aussi des origines plus anciennes ; à 12 mois, il reste moins de prévisions passées pour recalibrer (78,5 %). Le calendrier imposé n'est pas reporté : pour un site français, il faut choisir quoi imposer (jours fériés, jours ouvrés, arrêts de production), ce qui reste à décider.

Limite introduite : comme toute période manquante, un relevé écarté au milieu d'une dérive en cours coupe l'épisode en deux pour la page Dérives ; la projection repose alors sur la partie la plus récente.

## 10. Fiabilité de la détection des dérives

*Ajoutée le 28 novembre 2026. Chiffres complets : `labo/resultats/FIABILITE.md` et `FIABILITE.json`, générés par `node labo/scripts/derives.js`. Cette section mesure la **détection** (page Dérives), pas la prévision.*

### Question

La page Dérives ouvre un épisode quand la consommation s'écarte de la référence plus que l'erreur du modèle ne l'explique (règle `DERIVE` : |z| ≥ 1 pendant au moins 3 périodes, ou une période à |z| ≥ 3). Sur des bâtiments réels, une hausse durable de 3, 5, 10 ou 20 % est-elle repérée, en combien de semaines, avec quelle estimation de l'écart, et combien de fois la page alerte-t-elle sans raison ?

### Protocole

- **Le code de la page, rien d'autre.** Chaque bâtiment est chargé par l'intégration comme en section 2 (`itgOuvrir`, même correspondance des colonnes, `itgCalculer`, `itgCharger`). La référence est recalée par `prevRecaler` (le calage de l'intégration, `itgModele`, sur les seules semaines connues, relevés aberrants écartés) et prolongée par `prevModele`. La détection est `derives()` de la page, appliquée à un modèle réduit à la seule série étudiée, tronquée à la semaine t (consommation et référence masquées après t). `labo/scripts/derives-banc.js` ne contient aucun seuil ni aucune règle d'épisode.
- **Dérives synthétiques** injectées dans les séries réelles hebdomadaires : consommation × (1 + a) dès le début (« marche »), ou a montant linéairement sur 13 semaines puis constant (« rampe »). Tailles a = 3, 5, 10 et 20 %.
- **Débuts.** Pour chaque série, 3 débuts tirés avec une graine fixe (« piste1-derives-2026 »), un par tiers des positions admissibles. Une position est admissible si elle a au moins 52 semaines comparées avant elle, 26 semaines après, une consommation relevée, et si aucun épisode n'est ouvert la semaine d'avant. 49 séries sur 51 ont des débuts (les deux séries de chaleur courtes, 6404 et 6429, n'ont pas 78 semaines) ; 147 débuts parmi 5 281 positions admissibles ; 1 212 positions écartées parce qu'un épisode était déjà ouvert. Plan apparié : les mêmes débuts servent à toutes les tailles, formes et aux deux modes, et au bras témoin.
- **Deux modes**, parce que la page ne cale pas la référence de la même façon selon l'origine des données :
  - *référence figée*, calée sur les semaines qui précèdent le début de la dérive puis gardée telle quelle : c'est l'usage ISO 50001 (période de référence fixe) et le cas d'un classeur dont les équations sont fixes ;
  - *référence recalée chaque semaine* sur tout ce qui est connu, dérive comprise : c'est ce que fait la page quand on recharge un fichier qui s'allonge (le modèle de l'intégration est calé sur tout le fichier, donc absorbe une partie de la dérive).
- **Définitions.**
  - *Détection* : la première semaine t (de 1 à 26 semaines après le début) où un épisode de surconsommation est ouvert (« en cours ») sur la série tronquée à t.
  - *Délai* : nombre de semaines de dérive déjà vues à la détection (1 = dès la première semaine).
  - *Témoin* : même série, mêmes fenêtres, sans dérive. Son taux est la part des fenêtres où la page aurait alerté de toute façon.
  - *Fausses alertes* : suivi continu des séries non modifiées, de la semaine où 52 semaines comparées sont connues jusqu'à la fin ; une alerte est une nouvelle ouverture d'un épisode de surconsommation (aucun ouvert la semaine d'avant, ou un épisode dont le début a changé). En mode figé, la référence est calée une fois sur les 52 premières semaines comparées. Rapportées à l'année de suivi (52,18 semaines), en entier, hors fermeture du printemps 2020 (9 mars – 4 mai) et hors 2020.
  - *Biais de l'écart estimé* : écart de l'épisode ouvert (`ep.ecart`, ce que la page chiffre en euros) divisé par l'énergie réellement injectée sur les semaines de cet épisode, moins 1 ; à la détection et en fin de fenêtre (26 semaines).
  - *Détection a posteriori* : marche de 4, 8, 13 ou 26 semaines, terminée ; la série est analysée en entier (figée : référence calée avant le début ; recalée : modèle calé sur tout le fichier injecté). Détectée si un épisode de surconsommation recouvre la dérive.
- **Incertitude.** L'intervalle à 95 % du délai médian est obtenu en rééchantillonnant les séries (1 000 tirages, graine fixe), parce que les cas d'une même série ne sont pas indépendants.

Contrôles, tous passés :

| Contrôle | Résultat |
|---|---|
| C1 : `prevRecaler` à la dernière semaine redonne la référence et l'erreur de la page ; la détection sur la série seule redonne ses épisodes | Avec la référence de la page, détection identique sur les 51 séries (mêmes épisodes, mêmes écarts). Le recalage est exact sur 17 séries ; sur 34, il diffère (jusqu'à 125 % sur une semaine d'été de chaleur, quelques dixièmes de pour cent ailleurs) pour une seule raison, vérifiée : la température manque la semaine du 10 janvier 2022 ; l'intégration la laisse hors calage (facteurs bruts), alors que `prevRecaler` lit la grille FACTEURS INF où `itgGrilles` l'a interpolée. Sans cette semaine, `prevRecaler` redonne exactement la référence et l'erreur de la page. Cette semaine n'intervient que dans les calages qui vont jusqu'à la fin du fichier. |
| C2 : une injection passée par le CSV (`itgOuvrir`, `itgCalculer`, `itgCharger`) redonne l'injection faite en mémoire | 6412, 206 semaines, écart maximal 2 × 10⁻¹⁶ |
| C3 : même graine, même résultat | Deux passes identiques ; avec une autre graine, les taux de détection bougent de 5,4 points au plus, et la décision ne change pas |
| C4 : une injection de 0 % redonne le témoin | 294 cas sur 294 (dans le mode recalé, le témoin et l'injection passent par deux chemins de calcul différents) |
| C5 : marche de +100 %, référence figée, électricité | Détectée dans 100 % des 135 cas, délai médian 1 semaine. Sur les 12 cas plus lents (2 à 6 semaines), 8 commencent en juillet, à Noël ou autour de la fermeture de 2020 : la consommation réelle y est très en dessous du modèle, et la doubler ne suffit pas toujours à dépasser la référence ; les 4 autres sont des séries à forte erreur (23 à 31 %) |

### Résultats

Marche (hausse durable dès le début), toutes séries (147 cas, 49 séries). Délai en semaines ; entre crochets, intervalle à 95 % du délai médian ; entre parenthèses, le témoin.

| Mode | Taille | Repérée en 26 semaines (témoin) | Délai médian des repérées | Repérée en 4 semaines (témoin) | En 8 semaines (témoin) | Écart estimé ÷ injecté − 1, à la détection | À 26 semaines |
|---|---:|---:|---:|---:|---:|---:|---:|
| Figée | 3 % | 63 % (50 %) | 6 [5 – 10] | 22 % (15 %) | 35 % (24 %) | +665 % | +865 % |
| Figée | 5 % | 71 % (50 %) | 7 [5 – 10] | 26 % (15 %) | 39 % (24 %) | +329 % | +362 % |
| Figée | 10 % | 85 % (50 %) | 5 [3 – 7] | 37 % (15 %) | 56 % (24 %) | +125 % | +124 % |
| Figée | 20 % | 95 % (50 %) | 3 [3 – 3] | 67 % (15 %) | 82 % (24 %) | +40 % | +34 % |
| Recalée | 3 % | 62 % (48 %) | 8 [6 – 11,5] | 18 % (10 %) | 33 % (22 %) | +659 % | +809 % |
| Recalée | 5 % | 68 % (48 %) | 7 [5 – 10] | 25 % (10 %) | 37 % (22 %) | +334 % | +454 % |
| Recalée | 10 % | 82 % (48 %) | 5 [3 – 7] | 36 % (10 %) | 52 % (22 %) | +98 % | +120 % |
| Recalée | 20 % | 93 % (48 %) | 3 [3 – 3] | 64 % (10 %) | 78 % (22 %) | +15 % | +4 % |

Rampe (13 semaines pour atteindre la taille) : repérée en 26 semaines dans 59 / 68 / 79 / 91 % des cas pour 3 / 5 / 10 / 20 % en mode figé (témoin 50 %), délai médian 8 à 10 semaines ; mêmes ordres de grandeur en mode recalé. Électricité seule et chaleur seule : `FIABILITE.md` (la chaleur ne compte que 12 cas).

Fausses alertes sur les séries non modifiées (49 séries, 150 années de suivi) :

| Mode | Par an | Hors fermeture de 2020 | Hors 2020 | Médiane par série |
|---|---:|---:|---:|---:|
| Figée | 1,5 | 1,6 | 1,5 | 1,3 |
| Recalée | 1,5 | 1,6 | 1,5 | 1,6 |

Détection a posteriori, marche terminée, toutes séries (témoin entre parenthèses) :

| Mode | Durée | 3 % | 5 % | 10 % | 20 % |
|---|---:|---:|---:|---:|---:|
| Figée | 4 semaines (18 %) | 26 % | 29 % | 41 % | 69 % |
| Figée | 13 semaines (31 %) | 44 % | 50 % | 65 % | 88 % |
| Recalée | 4 semaines (12 %) | 16 % | 22 % | 32 % | 59 % |
| Recalée | 13 semaines (28 %) | 37 % | 40 % | 61 % | 80 % |

### Lecture

- **La page alerte souvent sans raison : environ 1,5 fois par an et par série**, dans les deux modes, et ce n'est pas la pandémie (1,5 aussi hors 2020). Explication probable (non mesurée ici) : sur des séries hebdomadaires réelles, les écarts au modèle se suivent (une période chargée ou une météo mal captée dure plusieurs semaines), si bien que trois semaines de suite à |z| ≥ 1 du même côté arrivent bien plus souvent que si les semaines étaient indépendantes. Conséquence directe : dans une fenêtre de 26 semaines, la page ouvre un épisode de surconsommation sur la moitié des séries **sans aucune dérive** (témoin à 50 %).
- **Une hausse de 20 % est bien repérée** : en 3 semaines en médiane, dans 67 % des cas en 4 semaines contre 15 % pour le témoin (4,5 fois plus). **Une hausse de 10 %** l'est en 5 semaines en médiane, mais en 4 semaines seulement dans 37 % des cas (2,5 fois le témoin).
- **Une hausse de 3 à 5 % ne se distingue presque pas du bruit** : 22 à 26 % repérées en 4 semaines contre 15 % sans dérive, 63 à 71 % en 26 semaines contre 50 %. C'est ce qu'annonçait l'erreur du modèle (13,6 % en médiane à la semaine sur ces 51 séries, de 4,7 à 39,9 % : une hausse de 5 % fait z ≈ 0,4).
- **L'écart chiffré par l'épisode surestime la dérive**, beaucoup pour les petites : pour 3 à 5 %, l'épisode qui se déclenche est surtout fait de bruit (écart estimé 4 à 10 fois l'énergie injectée) ; pour 20 %, +40 % à la détection en mode figé. Deux raisons : la détection elle-même sélectionne les semaines où le bruit s'ajoute à la dérive, et un épisode ne garde que les semaines à |z| ≥ 1 (celles où le bruit masque la dérive le coupent). En mode recalé, le modèle absorbe une partie de la dérive, ce qui compense : +4 % à 26 semaines pour 20 %. Les euros d'un épisode jeune sont donc à lire comme un ordre de grandeur.
- **Recaler la référence chaque semaine ne coûte presque rien en détection sur 26 semaines** (93 % au lieu de 95 % pour 20 %) : avec au moins un an d'historique, quelques semaines de dérive pèsent peu dans le calage. L'effet se voit a posteriori, quand le modèle est calé sur tout le fichier : une marche de 13 semaines à 20 % est retrouvée dans 80 % des cas au lieu de 88 %.
- Alertes de cohérence (non bloquantes) : en mode figé, le délai médian passe de 6 à 7 semaines entre 3 et 5 % ; en rampe à 3 %, le mode recalé repère 61 % des cas contre 59 % en mode figé. Les deux écarts sont dans le bruit (intervalles qui se recouvrent).

### Pourquoi la page n'affiche pas de phrase

Les critères fixés avant la mesure, tous requis pour afficher une phrase de fiabilité sur la page Dérives, étaient : contrôles C1 à C5 passés (oui) ; au moins 40 séries d'électricité avec au moins 2 débuts (45 sur 45) ; et, pour la taille citée, une détection en 26 semaines dans au moins 50 % des cas, **au moins 3 fois le taux du témoin**, avec un intervalle à 95 % du délai médian large d'au plus 4 semaines. Le troisième critère échoue pour toutes les tailles et les deux modes : le témoin étant à 50 %, aucun taux ne peut le tripler (le meilleur rapport est 95 % ÷ 50 % = 1,9). Ni la règle de détection ni les critères n'ont été modifiés après coup pour faire apparaître une phrase.

Ce que les mesures permettent de dire honnêtement, et qui pourrait faire l'objet d'une décision : à 4 semaines, la comparaison au témoin redevient nette pour 20 % (67 % contre 15 %), pas pour 10 % (37 % contre 15 %). Afficher une phrase sur cette base demande de fixer d'abord le critère (horizon, rapport au témoin), puis de le vérifier, et non l'inverse. Réduire les fausses alertes (par exemple exiger plus de semaines ou un |z| plus fort) changerait la règle de la page et demande sa propre mesure, avec ce même protocole.

### Limites

- **Fausses alertes : une borne haute.** Ce sont des données réelles : une partie des épisodes ouverts sans dérive injectée sont de vrais changements (rentrée scolaire, travaux, changement d'usage), que rien ne permet de séparer des faux.
- **La pandémie** perturbe 2020 et 2021 ; les chiffres hors fermeture et hors 2020 montrent qu'elle n'explique pas le taux de fausses alertes.
- **Une seule règle de détection testée**, celle de la page (`DERIVE`), au pas hebdomadaire ; une règle de type CUSUM ou un pas mensuel donneraient d'autres compromis.
- **Formes de dérive simples** : marche et rampe de 13 semaines, multiplicatives. Une dérive réelle peut être saisonnière (chauffage seulement) ou intermittente.
- **Séries autocorrélées** : les écarts hebdomadaires au modèle ne sont pas indépendants, ce qui explique une part des fausses alertes ; le rééchantillonnage par série en tient compte pour l'intervalle, pas pour les taux eux-mêmes.
- **Chaleur** : 4 séries et 12 cas par taille ; ses chiffres sont fragiles.
- **Débuts sans épisode ouvert la semaine d'avant** : ce filtre écarte 18 % des positions ; il rend le témoin plus calme qu'une semaine prise au hasard.
- **Électricité des écoles et crèches en été** : quand la consommation s'effondre, une dérive multiplicative s'effondre avec elle ; les dérives qui commencent en juillet sont repérées plus tard (contrôle C5).

### Reproduire

`node labo/scripts/derives.js` (après `convertir.py` et l'assemblage, voir `lancer.sh`) : environ 45 secondes par passe sur 7 processus, 2 min 30 s en tout avec les deux passes de contrôle de C3 (objectif de 20 minutes largement tenu, aucune réduction du nombre de débuts n'a été nécessaire). Graine par défaut : FIABILITE.json est redonné au chiffre près (vérifié par deux exécutions complètes). Une autre graine : `--graine texte`. Une partie des bâtiments : `--batiments 6412,6416` (écrit `FIABILITE-partiel.*`, non versionné). Tests des aides : `node labo/scripts/derives-test.js`. Constante de la page contre les mesures : `node labo/scripts/derives.js --verifier` (aujourd'hui : aucune phrase attendue, aucune constante présente).

Ajustements au plan initial : la détection a posteriori est mesurée aux trois débuts de chaque série plutôt qu'au premier seulement (plus de cas, même coût négligeable) ; l'admissibilité d'un début ne dépend pas du mode, car la semaine d'avant le début les deux modes ont exactement la même référence (celle calée sur les semaines jusqu'à cette semaine) ; la décision cite la plus petite taille solide dans chaque mode séparément.

## 11. Seconde validation : une aciérie (UCI, 2018)

*28 novembre 2026. Chiffres : `labo/resultats/ACIER.md` (page et protocole strict) et `labo/resultats/acier_audit.md` (données et facteurs), régénérés par `labo/scripts/lancer-acier.sh`. Source et licence en fin de document.*

### En bref

- **Question.** Drammen ne contient que des bâtiments publics, avec la météo pour seul facteur. Que donne la même méthode sur un site industriel, où la consommation suit la marche de l'usine ?
- **Le site.** Une aciérie de Gwangyang (Corée du Sud), telle que la décrit l'UCI : l'électricité au quart d'heure, du 1er janvier au 31 décembre 2018, et rien d'autre (ni production, ni météo). Un an, une série.
- **Ce qui tient.** La chaîne de l'outil : le fichier converti au jour passe par l'intégration et la Prévision sans blocage, et le laboratoire redonne exactement le calage de l'intégration et celui de `prevRecaler` (écart 0). La fourchette conforme tient ses 80 % sur l'ensemble : 79,5 à 80,8 % selon l'horizon.
- **Ce qui ne tient pas.** Avec le calendrier pour seuls facteurs (semaine ouvrée, férié, dimanche), la prévision journalière se trompe de **33,5 %** à 7 jours et de **43,2 %** à 6 mois (WAPE). C'est à peine mieux que « même jour de la semaine précédente » (36,6 %, verdict « égal ») à 7 jours, et nettement moins bien à 6 mois (37,5 %, verdict « pire »). Le biais va de +20,5 à +33,1 % : la consommation a baissé dans l'année (126,2 MWh en janvier, 59,4 MWh en décembre), et aucun calendrier ne l'annonce. Sans plan de production, la méthode n'a rien pour suivre la marche de l'usine.
- **Le test affiché par la page.** Il n'est pas impossible, contrairement à ce que le plan prévoyait, mais il est réduit à 6 origines, du 18 au 23 décembre, sur 8 jours d'avance. Il annonce 101,3 % d'erreur contre 85,1 % pour la naïve, sur les 13 jours de fin d'année. Ce test n'est pas représentatif, et la page ne dit pas qu'il porte sur les fêtes.
- **Trois faiblesses de la plateforme apparaissent sur ce fichier.** Les règles proposent le CO2 comme facteur (R² 0,9976, une fuite). La logique de la page mélange semaine et week-end au pas journalier (44,3 % d'erreur contre 34,0 % sur les 5 premiers jours, +178,9 % de biais le week-end). La Vue d'ensemble affiche « 0 % » par construction. Un bogue a été corrigé : le fichier d'un an exactement était annoncé comme « 12 mois, moins d'un an ».

### 11.1 Les données

- Archive `steel+industry+energy+consumption.zip` (481 973 octets, SHA-256 `d82d28b3…aeaef`), téléchargée une fois depuis l'UCI. Elle contient `Steel_industry_data.csv` (2 731 389 octets, SHA-256 `9b1cee6f…acc`, détail dans `acier_audit.md`). Les deux restent dans `labo/donnees-brutes/acier/`, ignoré par git.
- Le fichier compte 35 040 lignes au quart d'heure, soit 365 dates de 96 lignes exactement, la ligne « 00:00 » comprise. La convention est donc tranchée sur les données : 00:00 vaut 24:00 du même jour, et les relevés sont regroupés par la date telle quelle. Sinon, la première date aurait eu 95 lignes et le 1er janvier 2019 une seule. Σ Usage_kWh est conservée au regroupement (959 636,71 kWh). Il y a 104 jours de week-end.
- `labo/scripts/convertir_acier.py` écrit le fichier journalier au format de l'outil : consommation, « Semaine ouvrée », « Férié », « Dimanche », heures par type de charge. Il écrit aussi le même fichier avec toutes les colonnes d'origine, et les semaines ISO. Un mode `--auto-test` vérifie les deux conventions sur un jeu synthétique. Aucune valeur n'est corrigée.

### 11.2 Granularité : le jour

| | Au jour | À la semaine ISO |
|---|---:|---:|
| Points | 365 | 52 |
| Variance de « Semaine ouvrée » | 0,2037 | 0,0000 (toujours 5 jours de semaine) |
| Périodes hors de la valeur la plus fréquente de « jour ouvré hors férié » | 120 jours | 13 semaines |
| R² de la consommation sur ce seul facteur | 0,479 | 0,163 |

À la semaine, le calendrier ne varie que les quelques semaines qui contiennent un férié, et il ne resterait que 52 points pour caler et tester. Au jour, le même facteur explique près de la moitié de la variance. Les prévisions journalières sont ensuite additionnées par semaine ISO pour les comparer à Drammen.

### 11.3 Facteurs retenus et exclus (audit)

- **Retenus, connus d'avance :** « Semaine ouvrée » (WeekStatus du fichier) ; « Dimanche » ; « Férié », les jours fériés coréens de 2018 lus sur deux sources citées par leur adresse dans `convertir_acier.py`. Ces sources divergent sur le 15 février (gardé) et le 18 février (dimanche, laissé). Les jours de semaine fériés consomment 872 kWh en médiane (16 jours), contre 3 198 kWh pour les autres jours de semaine (245 jours). Mais l'usine a tourné **8 des 16 fériés de semaine** : le calendrier officiel n'est qu'une approximation de son calendrier de marche.
- **Exclus, parce qu'ils dérivent de la consommation :** le CO2 (r = 0,9905 au jour, 0,421 tCO2 par MWh) ; l'énergie réactive (r = 0,9370 et −0,8168) ; les facteurs de puissance, mesurés sur le même courant ; NSM, constant au jour.
- **Exclu, parce qu'il révèle la marche réelle : le type de charge.** Il suit une grille horaire quand l'usine tourne, mais il passe tout entier en « charge légère » les jours d'arrêt. Il y a 62 jours de ce genre, avec une consommation médiane de 303 kWh contre 3 008 kWh pour les autres. Parmi eux, 5 jours de semaine non fériés (14 février, 1er–3 août, 31 décembre), qu'aucun calendrier n'annonce. À l'inverse, 17 dimanches sur 52 ont des heures de charge. Seules 56,2 % des clés (heure, WeekStatus, mois) n'ont qu'un type de charge. Ce n'est donc pas un calendrier tarifaire connu d'avance : comme facteur, il ferait fuir la consommation dans le modèle.
- **Contre-exemple chiffré** (`ACIER.md`, section 4) : avec le CO2 du jour visé comme facteur, l'erreur tombe à **2,1 %** à 7 jours (MAPE 3,7 %). C'est une fuite, pas une prévision : le CO2 du jour n'est connu qu'avec la consommation du jour.

### 11.4 Ce que la page fait du fichier

- **Au quart d'heure :** blocage, « Un relevé toutes les 15 minutes : la page ne regroupe pas. Fournissez un total par jour, par semaine ou par mois. » La conversion est donc obligatoire.
- **Le fichier journalier avec toutes les colonnes d'origine, tel que le proposent les règles :** `Usage_kWh` devient une consommation d'énergie « À préciser » et de niveau UES. Les colonnes d'énergie réactive et de facteur de puissance deviennent des consommations d'« Électricité », à cause du mot *power*, alors qu'elles ne sont pas des énergies. `CO2(tCO2)` devient un facteur, parce qu'une unité est détectée. Avec cette correspondance, l'intégration retient le CO2 pour expliquer l'usage : **R² 0,9976**, erreur type 2,8 %, aucune alerte.
- **Le fichier converti :** les règles proposent « Semaine ouvrée » et les deux colonnes d'heures de charge comme facteurs. Elles ignorent « Férié » et « Dimanche » (« rôle non reconnu »). Le calage retient « Heures charge maximale » et « Semaine ouvrée » (R² 0,598) : la fuite par le type de charge passerait inaperçue. Avec la correspondance d'une personne (Semaine ouvrée, Férié, Dimanche), le modèle chargé a une constante de 1 596,0 kWh par jour et les coefficients +1 740,0 (jour ouvré), −1 760,9 (férié) et −837,7 (dimanche) ; R² 0,503, erreur type 36,6 %, aucune valeur écartée.
- **Avertissement :** avant la correction (11.7), la page affichait « Historique de 12 mois, moins d'un an : la saison ne peut pas être apprise. » pour un fichier du 1er janvier au 31 décembre. Elle n'affiche plus rien.
- **Test rétrospectif.** Le plan prévoyait un test impossible. Le raisonnement tient dans la fenêtre de ± 10 jours : le poids des seuls jours connus qui précèdent la cible tombe à 1,91 à 5 jours, 1,36 à 6 jours et 0,91 à 7 jours, sous le seuil de 1,4 (`PREV.minPoids`). Mais `prevPoids` mesure la distance dans l'année de façon circulaire : pour une cible de fin décembre, les premiers jours de janvier 2018, déjà connus, comptent comme « la même époque ». Le test retient ainsi **6 origines (18–23 décembre), 8 jours d'avance, 48 paires**. Il affiche « Sur le passé, cette méthode s'est trompée de 101,3 % en moyenne ; elle fait moins bien que la méthode naïve (85,1 %). Test fait jusqu'à 8 jours d'avance seulement ». Le verdict porte sur 13 jours de fêtes et d'arrêt (biais +98,9 %, couverture 58,3 %). Le laboratoire vérifie que ces origines sont exactement celles que permet la règle des poids.
- **Prévision 2019 :** « Atterrissage 2019 de « Électricité » : 960 MWh, entre 59 MWh et 1,6 GWh ». Sur 3 mois : 239,8 MWh (15,2 à 400,1 MWh). La fourchette est très large (σ du modèle 47,8 %, bornes additionnées jour par jour). Aucun réel 2019 dans le fichier : cette prévision n'est pas vérifiable.
- **Vue d'ensemble :** « Le site consomme 0 % de plus que sa référence » ; « Sur 12 mois · +0 Wh · +0 € · aucune surconsommation en cours ». C'est vrai par construction : la référence est calée par moindres carrés sur la même année, et les écarts s'annulent.

### 11.5 Protocole strict

Le laboratoire n'utilise pas le test de la page, réduit à la fin décembre. Il prend une origine par jour à partir du 56e jour. Huit semaines de calage donnent 56 points : au moins 8 par facteur pour les 3 facteurs (la règle de l'intégration), et un week-end dans chaque semaine. À chaque origine, le modèle est recalé par `itgModele` sur les jours connus, avec exactement l'entrée de `prevRecaler` : le contrôle redonne la constante, les coefficients et l'erreur à l'identique sur 10 origines, et le calage sur 365 jours redonne le modèle chargé. Les facteurs calendaires sont pris **à la date visée**, puisqu'ils sont connus d'avance : **ce n'est pas ce que fait la page** (11.7). Fourchette du modèle : c ± z·σ·c, avec σ calculé comme dans `prevPrevoir`. Fourchette conforme : λ de la vraie `prevLambdas`, avec les seules comparaisons dont le réel était connu à l'origine (vérifié). Naïves : celle de la page (`prevNaive`, ici presque toujours la dernière valeur faute d'année précédente) et « même jour de la semaine précédente », la référence honnête au pas journalier. L'horizon de 365 jours est impossible avec un an de données.

| Horizon | Origines | Paires | WAPE | MAPE | Biais | Couverture modèle | Couverture conforme | Naïve page | Naïve hebdo | Verdict / page | Verdict / hebdo |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 jours | 303 | 2 121 | 33,5 % | 77,0 % | +20,5 % | 79,3 % | 80,5 % | 53,7 % | 36,6 % | mieux | égal |
| 28 jours | 282 | 7 896 | 33,8 % | 77,6 % | +20,8 % | 79,6 % | 80,8 % | 56,0 % | 36,9 % | mieux | égal |
| 91 jours | 219 | 19 929 | 37,4 % | 86,7 % | +25,2 % | 78,3 % | 79,8 % | 57,6 % | 38,5 % | mieux | égal |
| 182 jours | 128 | 23 296 | 43,2 % | 96,1 % | +33,1 % | 78,0 % | 79,5 % | 57,8 % | 37,5 % | mieux | pire |

- **Par type de jour (7 jours) :** pour les jours ouvrés, 27,3 % d'erreur (naïve hebdomadaire 27,6 %) et 98,0 % de couverture. Pour les samedis et dimanches, 66,0 % (78,8 %) et 47,6 % de couverture. Pour les fériés, 75,5 % (117,9 %) et 27,5 %. La fourchette, proportionnelle à la prévision, est trop large les jours de marche et trop étroite les jours de repos. Les 80 % de l'ensemble sont une moyenne de deux erreurs opposées.
- **Variantes** (un élément changé à la fois, 7 jours) : sans facteur, 41,6 % (MAPE 165,5 %) ; avec « Semaine ouvrée », 33,0 % (MAPE 93,9 %) ; avec « Férié » en plus, 34,1 % (87,4 %) ; avec « Dimanche » en plus, 33,5 % (77,0 %). Les fériés et le dimanche corrigent surtout les petits jours (MAPE), pas le total. La sélection de l'intégration retient tous les facteurs à 100 % des origines : les imposer ne change rien, contrairement à Drammen (section 4.3).
- **Par semaine ISO** (origines du dimanche) : erreur 24,4 / 24,5 / 27,6 / 34,1 % à 7 / 28 / 91 / 182 jours, contre 23,6 / 23,5 / 25,4 / 23,8 % pour « la semaine précédente ». À Drammen, la méthode faisait 20,0 % à 6 mois contre 22,9 % pour sa naïve (section 3). Ici, elle ne bat pas la naïve. La couverture hebdomadaire (96 à 98 %) est trop prudente, parce que les bornes sont additionnées jour par jour.

### 11.6 Ce qui tient, ce qui ne tient pas sur un site industriel

- **Tient :** le chemin de l'outil (conversion, intégration, recalage à chaque origine, fourchette conforme). Le calendrier explique les jours de marche et de repos : il fait passer l'erreur du modèle constant de 41,6 % à 33,5 % à 7 jours, et la méthode bat largement la naïve de la page (53,7 % à 7 jours).
- **Ne tient pas :** prévoir une usine avec son seul calendrier. L'usine s'arrête des jours que le calendrier ne dit pas (14 février, 1er–3 août, 31 décembre) et tourne des fériés. Sa consommation baisse au fil de l'année, ce qui produit un biais de +20 à +33 %. Une naïve d'une semaine suit cette tendance mieux que le modèle. Il faudrait le plan de production (tonnes, jours de marche prévus), que le jeu ne fournit pas.
- **Ne tient pas non plus, avec un an d'historique :** la preuve affichée par la page (fin décembre seulement), la saisonnalité (une seule année) et l'écart de la Vue d'ensemble (0 % par construction).

### 11.7 Défauts de la plateforme

| Défaut | Où | Ce qu'on voit | Statut |
|---|---|---|---|
| Historique d'un an exactement annoncé « 12 mois, moins d'un an » | `idee-6-integration/module.js`, `itgAnalyser` | Écart de 364 jours entre la première et la dernière date : la dernière période était oubliée | **Corrigé** : durée couverte = écart + un pas, courte sous 365 jours moins un demi-pas, mois arrondis par défaut. Tests : 365 jours, 52 lundis, 12 mois et 8 760 heures ne sont pas courts ; 364 jours, 51 lundis, 11 mois et 8 736 heures le sont |
| Les règles proposent comme facteur une colonne qui suit la consommation (CO2, r = 0,999 avec l'usage), et comme consommations l'énergie réactive et les facteurs de puissance (mot *power*) | `itgRegles`, `itgCaler` | R² 0,9976 sans alerte | Documenté. Correctif proposé : alerter quand un facteur retenu a une corrélation de plus de 0,98 en valeur absolue avec la consommation, ou porte une unité d'émissions ; ne pas classer en énergie une colonne en kVarh ou en % |
| Au pas journalier, la prévision prend les facteurs des jours voisins du calendrier (± 10 jours), pas ceux du jour visé | `prevPrevoir` | 5 premiers jours : erreur 44,3 % contre 34,0 % ; week-ends +178,9 %, fériés +90,1 % de biais | Documenté. Rejoint le « calendrier imposé » non reporté (section 9) : un facteur calendaire connu d'avance devrait être pris à la date visée |
| Test rétrospectif réduit à la fin décembre par la distance circulaire de `prevPoids` | `prevRetro`, `prevPoids` | 6 origines, 13 jours de fêtes, et la note dit « chaque prévision testée demande un an de facteurs déjà connus » | Documenté. Correctif proposé : dire dans la phrase de preuve sur quelles dates porte le test, ou exiger des origines réparties sur plusieurs mois |
| Vue d'ensemble : écart à une référence calée sur la même période | `accBilan` | « 0 % de plus que sa référence » | Documenté. Correctif proposé : signaler que la référence couvre la période affichée |

La correction du premier défaut touche `idee-6-integration`, que d'autres travaux modifient peut-être aussi. Elle tient en deux lignes.

### 11.8 Limites

- **Une série, un an.** Les origines journalières se chevauchent fortement. À 182 jours, toutes les origines tombent entre le 25 février et le 2 juillet, et les cibles au second semestre. Rien n'est généralisable : chaque chiffre est donné avec son nombre d'origines et de paires dans `ACIER.md`.
- **Ni météo ni plan de production :** aucun autre téléchargement n'était autorisé, et le jeu n'a pas de production. La conclusion sur un site industriel reste donc partielle. Elle dit ce que le calendrier seul permet, pas ce que permettrait un vrai facteur de production.
- **Jours fériés** tirés de deux sources citées, qui divergent sur deux dates. L'usine n'en chôme que la moitié.
- **Le protocole strict n'est pas la page :** il prend les facteurs à la date visée. Ses chiffres disent ce que la méthode ferait si la page le faisait aussi (11.7).
- Le laboratoire ne valide ni la détection des dérives ni les critères ASHRAE/IPMVP sur ce site.

### 11.9 Fichiers

| Fichier | Rôle |
|---|---|
| `labo/scripts/lancer-acier.sh` | Tout relancer, hors ligne (environ une minute) |
| `labo/scripts/convertir_acier.py` | Convention d'horodatage, jour, fichiers pour l'outil, jours fériés et leurs sources ; `--auto-test` |
| `labo/scripts/auditer_acier.py` | `acier_audit.md` (versionné) : fichiers, type de charge, colonnes dérivées, calendrier, granularité |
| `labo/scripts/acier-banc.js` | Code exécuté dans la portée de la page : partie A (outil), partie B (protocole strict), contrôles |
| `labo/scripts/mesurer_acier.js` | Lance le banc ; `acier-mesures.jsonl`, `acier_detail.csv` (ignorés) |
| `labo/scripts/resumer_acier.js` | `ACIER.md` (versionné) |

## 12. Un modèle de fondation comme repère : Chronos-3 (Amazon)

*11 décembre 2026. Chiffres complets : `labo/resultats/CHRONOS.md` et `CHRONOS.json`, générés par `labo/scripts/chronos3.py`. Rien n'est reporté dans la plateforme.*

### Question

La page prévoit avec une équation calée sur le site (la consommation en fonction de la météo), puis rejoue la météo des années passées. Un modèle de fondation pour séries temporelles, entraîné sur des millions d'autres séries et jamais réglé sur celles-ci, fait-il mieux sur les mêmes 51 compteurs ? Chronos-3 est sorti début décembre 2026 (cinq tailles, licence Apache 2.0) ; il rend des quantiles et accepte des facteurs externes.

### Protocole

- **Mêmes séries, mêmes origines, mêmes échéances que la page.** `node labo/scripts/mesurer.js --exporter` écrit pour chaque série ce que la page connaît, les origines que `prevRetro` retient et la prévision du protocole strict à chaque origine. `chronos3.py` relit ces fichiers. Contrôle : avec la prévision exportée, le script redonne les totaux de la page à l'identique (612 totaux, 539 517 paires, écart 0).
- **Ce que le modèle reçoit à l'origine : les semaines connues, rien d'autre.** Trois variantes : la consommation seule ; la consommation avec la température et les degrés-jours base 17 des semaines connues (« météo passée ») ; la même chose, plus les degrés-jours « normaux » des semaines à prévoir, c'est-à-dire la moyenne des mêmes semaines des années connues (« météo normale »). Aucune variante ne voit la météo réelle des semaines à prévoir, pas plus que la page.
- **Prévision et fourchette.** Le point prévu est la médiane du modèle, la fourchette à 80 % va de son quantile 10 % à son quantile 90 %, sans recalibrage. Les prévisions négatives sont ramenées à zéro.
- **Deux tailles** : `tiny` (24,7 millions de paramètres) et `base` (473,4 millions), version 3.0.0 du paquet `chronos-forecasting`. 7 319 prévisions par variante, une par origine, aucune manquante.
- **Indicateurs** : ceux de la section 2. La semaine aberrante du 6412 est hors du score pour toutes les méthodes.
- **Chiffres de la page** : remesurés le 11 décembre avec la page du jour, soit 19,6 / 20,0 / 19,8 % d'erreur à 3, 6 et 12 mois, et 82,2 / 81,9 / 80,1 % de couverture pour la fourchette recalibrée. Les sections 3 et 9 donnent 19,4 / 20,0 / 19,7 % et 81,4 / 81,1 / 78,5 %, mesurés le 28 novembre : le calage de l'intégration a changé depuis. Les sections 3 à 11 n'ont pas été remesurées.

**Un piège de l'outil, évité.** Par défaut, Chronos-3 fait circuler l'information entre les séries d'un même lot (`cross_learning=True`). Or un lot réunit ici la même série vue de plusieurs origines : l'historique d'une origine tardive contient les semaines qu'une origine précoce doit prévoir. Toutes les prévisions sont donc faites avec `cross_learning=False`. Contrôle (`--controle-lot`), pour les deux modèles et les trois variantes : 24 prévisions du bâtiment 6412 sont faites seules, puis dans un lot de 64 origines des mêmes séries. Avec le réglage par défaut, la prévision change de 18,4 à 46,9 % selon ce que le lot contient ; avec le réglage utilisé, l'écart reste de l'ordre de 10⁻⁶ (1,2 × 10⁻⁶ au plus), l'arrondi du calcul. Le contrôle porte sur un bâtiment, pas sur les 51 séries.

**Le modèle a-t-il déjà vu ces données ?** La liste des données d'entraînement publiée par Amazon (arrêtée au 15 janvier 2025) ne cite ni Drammen ni COFACTOR. Elle cite en revanche l'aciérie de l'UCI (section 11), qui n'est donc pas utilisée ici. Je ne peux pas vérifier cette liste au-delà de ce qu'elle déclare.

### Résultats

Médiane des 51 séries. « Améliorées / dégradées » : erreur de la série plus basse ou plus haute de plus de 1 % (relatif) que celle de la page.

| Méthode | Erreur à 3 mois | Erreur à 6 mois | Erreur à 12 mois | Améliorées / dégradées à 6 mois | Couverture à 6 mois | Largeur ÷ réel | Score d'intervalle |
|---|---:|---:|---:|---:|---:|---:|---:|
| Méthode naïve | 22,6 % | 22,9 % | 22,3 % | | | | |
| Page, protocole strict | 19,6 % | 20,0 % | 19,8 % | – | 77,5 % | 60 % | 0,896 |
| Page, fourchette recalibrée | 19,6 % | 20,0 % | 19,8 % | – | 81,9 % | 72 % | 0,962 |
| Laboratoire : calendrier imposé + fourchette recalibrée (section 5) | 19,2 % | 19,6 % | 19,5 % | 32 / 6 | 81,8 % | 66 % | 0,918 |
| Chronos-3 `tiny`, seul | 17,8 % | 21,2 % | 21,2 % | 11 / 35 | 86,4 % | 80 % | 1,003 |
| Chronos-3 `tiny`, météo passée | 17,0 % | 18,6 % | 19,8 % | 33 / 14 | 82,5 % | 61 % | 0,904 |
| Chronos-3 `tiny`, météo normale | 18,1 % | 19,6 % | 19,8 % | 28 / 13 | 58,8 % | 38 % | 0,996 |
| Chronos-3 `base`, seul | 18,0 % | 20,1 % | 20,2 % | 25 / 22 | 87,7 % | 85 % | 1,024 |
| **Chronos-3 `base`, météo passée** | **16,6 %** | **18,4 %** | **18,7 %** | **44 / 5** | **82,7 %** | **61 %** | **0,838** |
| Chronos-3 `base`, météo normale | 17,8 % | 19,4 % | 20,3 % | 27 / 18 | 59,9 % | 37 % | 1,021 |

Par échéance, à 6 mois (erreur médiane) :

| Méthode | Semaines 1 à 4 | 5 à 13 | 14 à 26 |
|---|---:|---:|---:|
| Page, protocole strict | 20,1 % | 20,8 % | 19,3 % |
| Chronos-3 `base`, seul | 15,4 % | 20,1 % | 20,7 % |
| Chronos-3 `base`, météo passée | 14,9 % | 18,5 % | 19,2 % |

### Lecture

- **Avec la météo passée, le modèle `base` bat la page à tous les horizons** : −3,0, −1,6 et −1,1 point d'erreur médiane à 3, 6 et 12 mois ; 47, 44 et 43 séries améliorées contre 4, 5 et 6 dégradées (test des rangs signés sur les 51 séries : p < 0,001 aux trois horizons). Il fait nettement mieux que la naïve sur 49 séries à 6 mois, contre 34 pour la page, et jamais nettement moins bien. À 6 mois, c'est quatre fois le gain du calendrier imposé (−0,4 point), la meilleure amélioration trouvée par le laboratoire.
- **Sa fourchette est honnête sans recalibrage, et plus étroite** : 82,7 % des réels dedans à 6 mois pour une largeur de 61 % du réel, quand la fourchette recalibrée de la page en demande 72 % pour couvrir 81,9 %. 49 séries sur 51 sont couvertes entre 70 et 90 %, contre 44. À 12 mois elle devient un peu trop large (84,3 %, 36 séries bien couvertes).
- **Sans la météo, le modèle ne bat pas la page au-delà de 3 mois.** `tiny` seul dégrade 35 séries à 6 mois ; `base` seul fait jeu égal (25 améliorées, 22 dégradées, p = 0,54) avec une fourchette bien plus large (85 % du réel, 105 % à 12 mois). L'historique seul ne remplace pas le facteur physique : c'est la météo qui porte la prévision lointaine, pour le modèle comme pour la page.
- **Le gain est dans les premières semaines.** De 1 à 4 semaines, les Chronos-3 sont entre 15 et 17 %, la page à 20 %. De 14 à 26 semaines, `base` avec météo et la page se valent (19,2 % et 19,3 %). La page prévoit la semaine prochaine comme elle prévoit dans six mois : son équation ignore que le site consommait, ces dernières semaines, plus ou moins que ce qu'elle annonçait. Le modèle, lui, part du niveau récent. **C'est la piste la plus utile pour la page** : ajouter à sa prévision l'écart récent au modèle, qui s'efface avec l'échéance. Elle n'a pas été essayée ici.
- **Donner la météo normale comme si elle était connue fausse la fourchette** : 55 à 62 % de couverture au lieu de 80 %, 9 ou 10 séries bien couvertes sur 51 à 6 mois, et une erreur plus haute qu'avec la seule météo passée. Le modèle lit une courbe lisse de normales comme une certitude sur la météo à venir. La page fait l'inverse, et c'est le bon choix : elle rejoue plusieurs années réelles et l'écart entre elles élargit la fourchette.
- **La taille compte peu jusqu'à 6 mois** : `tiny` avec météo (50 Mo) est à 17,0 % et 18,6 % à 3 et 6 mois, contre 16,6 % et 18,4 % pour `base`. À 12 mois il retombe au niveau de la page (19,8 %, 26 améliorées et 20 dégradées, p = 0,22).
- **Par famille, à 6 mois** (`base`, météo passée, contre la page) : chaleur 24,1 % contre 28,3 % (6 séries seulement), écoles 19,0 % contre 21,5 %, crèches 18,6 % contre 20,0 %, bureaux 12,6 % contre 14,2 %, maisons de retraite 10,6 % contre 10,9 %. Deux séries sont nettement moins bien prévues que par la page, aux horizons 6 et 12 mois : la crèche 6428 (39,4 % contre 35,2 % à 6 mois, 50,0 % contre 36,7 % à 12 mois) et l'école 6438 (16,1 % contre 14,6 % à 6 mois).
- **La fermeture du printemps 2020 reste imprévisible.** Sur les semaines du 9 mars au 4 mai 2020, `base` avec météo se trompe de 26,9 % pour les crèches et 31,9 % pour les écoles (page : 30,6 % et 38,2 % ; naïve : 24,0 % et 31,3 %), avec un biais de +21 à +27 %. `tiny` fait mieux sur ces semaines (18,0 % et 20,6 %) : le petit modèle suit de plus près les dernières valeurs. Sur 8 semaines et un seul événement, je n'en tire pas de règle.

### Ce que cela change pour la plateforme

- **Le modèle n'entre pas dans la page.** La page est un seul fichier HTML qui tourne dans le navigateur, sans serveur, et aucune donnée n'en sort. Chronos-3 `base` pèse 947 Mo et demande Python et PyTorch (922 Mo de bibliothèques) ; une prévision avec météo prend 0,4 seconde sur le processeur d'un Mac M2, soit 46 minutes pour les 7 319 prévisions du test. `tiny` est rapide (2 minutes pour le test) mais reste un modèle de 50 Mo hors du navigateur. Ces poids et ces durées sont relevés sur le poste (fichiers du modèle, journal du calcul) : ils ne sont pas dans les fichiers versionnés. L'utiliser voudrait dire un service à côté de la page, donc des données qui sortent du poste.
- **La page garde ce que le modèle n'a pas : une équation qu'on peut lire.** Dans une revue énergétique ISO 50001, la consommation de référence doit être expliquée par ses facteurs, avec des coefficients qu'un auditeur peut vérifier. Chronos-3 donne un chiffre sans équation. Il peut prévoir, il ne peut pas servir de référence.
- **Il sert de repère.** Il montre combien la page laisse de côté : environ 5 points sur le premier mois, 2 points de 5 à 13 semaines, un point au plus au-delà. Et il dit où chercher (l'écart récent au modèle), avec un objectif chiffré : 15 % à 4 semaines.

### Limites

- **Un modèle entraîné ailleurs n'est pas un modèle ignorant.** Chronos-3 a vu d'autres courbes de charge, et ses données d'entraînement s'arrêtent en janvier 2025, après la période testée ici (2018 à 2022). La page, elle, n'apprend que du site. C'est le principe d'un modèle de fondation, mais la comparaison ne dit pas ce qu'il vaudrait sur un type de site absent de son entraînement.
- **Des bâtiments publics, encore.** Le seul facteur est la météo. Sur un site industriel, le facteur utile est le plan de production, connu d'avance : la variante « facteur futur connu » n'a pas pu être essayée honnêtement, puisque l'aciérie figure dans les données d'entraînement.
- **51 séries d'une même ville** : même météo, même pandémie. Les séries ne sont pas indépendantes, les valeurs de p sont indicatives.
- **Non essayé** : le modèle `large` (1,5 milliard de paramètres, 3 Go), le partage d'information entre compteurs d'une même date (possible sans fuite si le lot ne contient que des séries arrêtées à la même origine), le réglage du modèle sur les données du site (pas encore proposé pour cette version), un recalibrage de la fourchette « météo normale ».
- **Prévisions gardées d'un essai.** Le script reprend un calcul interrompu. Pour `tiny`, les 286 prévisions du bâtiment 6412 de chaque variante (858 en tout) viennent de l'essai court qui a précédé le calcul complet. `--controle-lot` rejoue toutes les prévisions gardées de ce bâtiment, pour les deux modèles et les trois variantes : le modèle les redonne à moins de 10⁻⁶ près. Depuis, chaque prévision gardée porte une empreinte de ses entrées et de ses options, et une prévision dont l'empreinte ne correspond plus est refaite. Les prévisions de ce rapport sont antérieures à l'empreinte.
- **Une seule passe**, sur processeur. Le modèle rend des quantiles, sans tirage : relancer donne les mêmes chiffres, à l'arrondi du matériel près.
- **Les chiffres d'Amazon sur ses propres bancs d'essai** ne sont pas repris ici : ils ne sont pas vérifiés de façon indépendante.

### Reproduire

Le modèle et ses bibliothèques ne sont pas dans le dépôt (`labo/donnees-brutes/` est ignoré). Après `labo/scripts/lancer.sh` :

```bash
node labo/scripts/mesurer.js --exporter
python3 labo/scripts/chronos3.py --controle
uv venv --python 3.12 labo/donnees-brutes/chronos/venv
uv pip install --python labo/donnees-brutes/chronos/venv/bin/python chronos-forecasting==3.0.0
HF_HOME=labo/donnees-brutes/chronos/modeles labo/donnees-brutes/chronos/venv/bin/python labo/scripts/chronos3.py --modeles tiny,base
HF_HOME=labo/donnees-brutes/chronos/modeles labo/donnees-brutes/chronos/venv/bin/python labo/scripts/chronos3.py --controle-lot tiny,base
```

L'avant-dernière commande télécharge les deux modèles depuis Hugging Face au premier lancement (1 Go), garde les prévisions dans `labo/resultats/chronos3-<modèle>-<variante>.jsonl` (ignorés par git, repris si le calcul est interrompu) et écrit `CHRONOS.md` et `CHRONOS.json`. Environ 2 heures sur un Mac M2, dont 1 h 45 pour `base`. La dernière fait les contrôles avec le modèle (7 minutes) et écrit `CHRONOS-controle.json`. `--resumer` refait les tableaux sans relancer le modèle ; sur un clone neuf, sans les prévisions gardées, seuls les fichiers versionnés sont lisibles.

## Source des données

**Aciérie (section 11).** V E, S., Shin, C., & Cho, Y. (2021). *Steel Industry Energy Consumption* [Dataset]. UCI Machine Learning Repository. DOI [10.24432/C52G8C](https://doi.org/10.24432/C52G8C), sous licence **Creative Commons Attribution 4.0 International (CC BY 4.0)**. Relevés au quart d'heure de l'électricité d'une aciérie de Gwangyang (Corée du Sud), selon la description de l'UCI. Les données ont été regroupées au jour et transformées (calendrier, jours fériés) pour ce laboratoire. Elles ne sont pas redistribuées dans ce dépôt.

**Modèle (section 12).** Chronos-3, Amazon, modèles `amazon/chronos-3-tiny` et `amazon/chronos-3-base` sur Hugging Face, paquet `chronos-forecasting` 3.0.0, sous licence **Apache 2.0**. Ni le modèle ni ses bibliothèques ne sont redistribués dans ce dépôt.

**Bâtiments (sections 1 à 10 et 12).** COFACTOR Drammen Buildings Dataset (45 bâtiments publics de Drammen, Norvège, relevés horaires), Zenodo, DOI [10.5281/zenodo.14752397](https://doi.org/10.5281/zenodo.14752397), sous licence **Creative Commons Attribution 4.0 International (CC BY 4.0)**. Les données ont été agrégées à la semaine et transformées (degrés-jours, sommes hebdomadaires) pour ce laboratoire ; elles ne sont pas redistribuées dans ce dépôt.
