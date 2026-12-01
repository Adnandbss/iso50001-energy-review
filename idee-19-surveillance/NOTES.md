# idee-19-surveillance — problèmes de données et consommation hors horaires (préfixe `sv`)

## Ce que fait le module

1. **Problèmes de données.** À l'intégration d'un fichier (étape 2), la page liste, avec leurs dates, six types de problèmes : compteur figé, compteur remis à zéro, saut, valeur négative, relevés absents, valeurs manquantes. Quand le fichier donne des relevés plus fins que la journée, les contrôles portent sur ces relevés fins, avant leur regroupement par jour. Après chargement, la liste est en tête de la page Intégration, sous le nom de chaque série, avec la consommation de référence concernée et un suivi par ligne : à traiter, expliqué, corrigé à la source. Pour un classeur préparé (non intégré par la page), les mêmes contrôles portent sur les séries et les facteurs du modèle.
2. **Consommation hors horaires** (page « Hors horaires », groupe Analyse). Avec des relevés plus fins que la journée : part de la consommation qui a lieu la nuit et les jours non travaillés, talon (puissance moyenne hors horaires), journée type, talon mois par mois, nuits et week-ends anormaux classés par excès d'énergie et coût. Les horaires sont déduits des relevés du compteur général ; la personne les corrige (jours, heure de début, heure de fin) tant que les relevés fins sont en mémoire.

Rien n'est corrigé : les valeurs du tableau de bord restent celles du fichier. Seule l'analyse hors horaires écarte, sur une copie, les relevés signalés comme figés, sauts ou négatifs.

## Méthode

### Problèmes de données (`svSerie`, `svTrous`)

- **Compteur figé.** Suite de relevés consécutifs à la même valeur non nulle. On mesure d'abord `q`, la part habituelle de relevés égaux au précédent dans la série, hors de la plus longue suite. La longueur exigée est la plus petite `L` telle que le nombre attendu de suites dues au hasard, `n × q^(L−1)`, reste sous 0,05 ; jamais moins de 3 relevés, ni moins d'une journée pour des relevés fins. Si `q` dépasse 20 % (compteur à faible résolution, colonne presque constante), la page ne conclut pas.
- **Compteur remis à zéro.** Pour un index cumulé (nommé ainsi, ou qui ne fait que croître) : chaque baisse.
- **Saut.** Chaque relevé est comparé à la médiane des relevés comparables : même jour de la semaine et même heure, 1, 2 et 3 semaines avant et après (les 3 périodes voisines de chaque côté pour un pas hebdomadaire ou mensuel) ; il en faut au moins 3. Signalé s'il vaut au moins 5 fois plus ou 5 fois moins, et s'il s'écarte de plus de 8 écarts-types robustes (1,4826 × médiane des écarts de la série). Si plus de 1 % des relevés seraient signalés, aucun ne l'est : c'est le comportement de la série, pas une erreur.
- **Valeur négative.** Dans une série positive par ailleurs (1 % de négatifs au plus), sauf grandeur d'état (température).
- **Relevés absents.** Écart de plus d'un pas et demi entre deux dates. Huit interruptions ou plus de même longueur sont une habitude du fichier (pas de relevé le week-end) : une seule ligne.
- **Valeurs manquantes.** Suites de cases vides entre le premier et le dernier relevé de la colonne ; un début tardif ou une fin précoce n'en est pas.

Par série et par type, les 5 plus longs sont listés, le reste tient en une ligne ; 60 lignes au plus en tout. **Consommation concernée** : somme de la référence du modèle sur la durée du problème ; pour un problème trouvé sur des relevés fins, chaque jour compte pour la part du jour couverte.

### Hors horaires (`svHhDeduire`, `svHhSerie`)

- **Énergie d'un relevé** : sa valeur pour une consommation, puissance × durée pour une puissance, écart au relevé précédent pour un index.
- **Horaires déduits.** Jours travaillés : ceux dont la consommation médiane dépasse le milieu entre le jour le plus bas et le plus haut. Heures : la plus longue suite d'heures où la puissance moyenne des jours travaillés dépasse le milieu entre son creux et sa pointe. Moins de 15 % d'écart : site dit en continu. Moins de 3 jours de la semaine connus : lundi–vendredi, 7 h–19 h, dit « par défaut ».
- **Période hors horaires** : une nuit, ou un week-end d'un seul tenant (coupée par un trou de plus de 6 heures) ; gardée si 90 % de ses relevés sont présents et si elle dure 2 heures au moins.
- **Période anormale** : sa puissance moyenne dépasse la médiane des périodes du même mois civil de plus de 3 écarts-types robustes et de plus de 10 %. Un mois de moins de 8 périodes est comparé avec le mois voisin. **Excès** : énergie au-dessus de cette médiane.
- **« 1 kW de talon en moins »** : 1 kW × le nombre d'heures hors horaires d'une année, d'après les seuls horaires. Aucun modèle.

## Limites

- Les jours fériés et les arrêts ne sont pas connus : un jour férié peut sortir comme un saut (à marquer « expliqué ») et compte comme un jour travaillé peu chargé dans l'analyse hors horaires.
- Un compteur figé à zéro n'est pas distingué d'un arrêt : les zéros restent signalés par la remarque existante de l'étape 2.
- Les problèmes sont signalés, pas corrigés : un compteur figé reste dans le calage des modèles (seul un point que le modèle n'explique pas en est écarté, par l'intégration).
- L'heure du relevé est prise comme le début de son intervalle, sans fuseau ni changement d'heure.
- Un usage qui suit la météo (chauffage) varie d'une nuit à l'autre : son excès n'a rien d'anormal en soi. Un excès est un écart à l'habitude, pas une économie garantie.
- Un poste de nuit (heure de fin avant l'heure de début) est rattaché au jour où il finit.
- Les relevés fins ne sont pas gardés dans le projet : après réouverture, l'analyse s'affiche mais les horaires ne se changent plus sans réintégrer le fichier. Des horaires choisis, et l'analyse refaite, sont gardés avec le travail.

## Accroches

Aucune modification du coeur ni d'idee-6. Le module enveloppe `itgParJour` (garde les relevés fins dans `T.fin`), `itgAnalyser` (`T.problemes`), `itgVueQualite` (liste à l'étape 2), `itgGrilles` (grille `SURVEILLANCE` : problèmes et analyse, qui suivent le projet), `itgPeindre` (carte de suivi dans le tableau de bord). Il ajoute la partie `sv` au travail gardé (module Continuité), la page `horaires` et une section du mode d'emploi. Sa fonction de chargement est placée en tête de `AU_CHARGEMENT`, pour que la reprise du travail gardé vienne après la remise à zéro.

## Ce qui est testé

58 vérifications (`test.js`) : chaque type de problème sur une série fabriquée, avec ses contre-exemples (week-end bas, faible résolution, trop de pointes, grandeur d'état) ; horaires déduits, part hors horaires, puissances et journée type égales à un calcul fait à part ; nuit anormale retrouvée avec son excès ; relevés en puissance et en index ; profil plat ; parcours d'intégration complet d'un export au quart d'heure avec quatre défauts ; page en français et en anglais ; correction des horaires par les boutons ; suivi, travail gardé, reprise, oubli ; projet rouvert sans relevés fins ; classeur préparé ; aucun appel réseau.

Vérifié à l'écran : étape 2, page Hors horaires, carte de suivi, en 1024 px et 375 px, thème sombre, sur un export fictif au quart d'heure (6 mois) et sur le classeur fictif journalier.

Non testé : des données réelles au quart d'heure d'un site ; les fichiers de plus de quelques centaines de milliers de relevés ; les fuseaux et le changement d'heure.

## À vérifier à l'écran

- Étape 2 de l'intégration : la liste « Problèmes de données » sous le tableau de qualité.
- Page Hors horaires : la phrase de tête, les quatre tuiles, la bande « Horaires de travail » sur la journée type, le tableau des nuits à regarder.
- Page Intégration après chargement : la carte « Problèmes de données » et ses listes de suivi.
