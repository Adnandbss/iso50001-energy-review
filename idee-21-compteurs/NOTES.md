# idee-21-compteurs — tableau des compteurs et usages (préfixe `cpt`)

## Ce que fait le module

Une page « Compteurs et usages » (groupe Comprendre) : toutes les séries suivies dans un seul tableau, groupées par énergie, le compteur général en tête puis les usages par consommation décroissante. Par série, sur les 12 derniers mois de données :

- la consommation, l'écart à la référence en énergie, l'écart relatif avec une petite barre qui part du milieu (à droite une surconsommation, à gauche une économie) ;
- le modèle : R² et erreur type au pas de la série, avec une pastille « à revoir » si le R² est sous 0,75 ou l'erreur inconnue ;
- les données : périodes renseignées sur périodes attendues ;
- la dérive : surconsommation ou économie en cours, d'après `derives()`.

Un clic sur un nom ouvre la page Site ou UES de la série. Un filtre choisit le niveau (tous, Site, UES).

## Choix, d'après les guides « Table » et « Details » de SaaSFrame

- Une information par colonne : la qualité du modèle, l'état des données et la dérive ne sont pas fondus dans une seule pastille.
- Les chiffres sont en couleur de texte et alignés à droite ; la couleur n'est que sur la barre.
- Le filtre et le tri sont dits au-dessus du tableau (« 8 séries sur 8, groupées par énergie, triées par consommation »).
- La note rappelle la période, et qu'un usage est compris dans son compteur général.

## Méthode et limites

- Fenêtre : du plus tard entre le début des données et la fin moins 365 jours, jusqu'à la fin des données. Consommation et référence sont sommées sur les périodes où les deux sont connues ; l'écart relatif est l'écart divisé par cette référence.
- Aucun calcul nouveau : les séries viennent du modèle chargé, les épisodes en cours de `derives()`. Les périodes aberrantes que la Vue d'ensemble écarte de ses totaux ne sont pas écartées ici : une ligne peut donc différer un peu de la Vue d'ensemble.
- Pas d'export du tableau.
- Sur un écran étroit, le tableau défile horizontalement.

## Ce qui est testé

24 vérifications (`test.js`), sur le classeur de test et sur le site fictif : une ligne par série ; consommation, écart, écart relatif et périodes renseignées égaux à un calcul fait à part ; colonne Dérive conforme aux épisodes en cours ; règle du modèle fiable ; rendu de la page, groupes par énergie, barres ; filtre de niveau ; ouverture des pages Site et UES par un clic ; page en anglais ; aucun appel réseau.

Vérifié à l'écran : thème sombre, 1024 px, sur le site fictif.
