# Module « Questions de l'agent » (préfixe `qst`)

Une carte de plus sur la page Évaluation : « Questions choisies par un agent ». Fichiers : `module.js`, `module.css` (mise en page du tableau des propositions), `test.js`. Dépend du banc d'évaluation (`idee-3-evaluation`), qu'il suit dans l'ordre d'assemblage.

## Ce que fait le module

Jusqu'ici, le banc posait des questions tirées du classeur par la page, au hasard d'une graine. Un agent peut maintenant en choisir d'autres, après avoir exploré le classeur. La règle 7 tient toujours : **l'agent ne calcule rien et ne donne jamais la réponse**. Et il n'écrit pas non plus l'énoncé.

1. **L'agent explore, puis propose des recettes.** Il a les cinq outils de lecture de l'agent d'instruction, plus un outil `proposer_questions`. Pour chaque question il rend le type (nombre, nom, abstention), une phrase sur ce que la question met à l'épreuve, et la **recette** : un ou deux appels d'outils, puis la lecture à faire dans le résultat du dernier appel. Huit tours au plus.
2. **La page calcule la réponse attendue.** `qstValider` exécute la recette avec les vraies fonctions d'outils (`evlDerouler`, celle du banc) et lit la réponse. La réponse attendue ne passe jamais par le modèle, ni à l'aller ni au retour.
3. **La page écrit l'énoncé** (`qstEnonce`), en français et en anglais, à partir de la recette et dans la tournure du jeu de base. La question posée demande donc exactement ce que la réponse attendue mesure, par construction. Un énoncé que l'agent glisserait dans sa proposition est ignoré.
4. **Dix lectures permises** (`QST_LECTURES`) : écart en kWh, écart en %, consommation réelle, consommation de référence, nombre d'épisodes, écart du plus gros épisode, UES en tête, part d'une UES, moyenne d'un facteur, position d'un facteur. Une lecture hors liste est refusée : la page ne lit que ce dont elle connaît le sens.
5. **Deux étapes.** Avec deux appels, le premier est `episodes` et le second prend `@debut` et `@fin`, ensemble : la page y met les dates de l'épisode le plus important du premier.
6. **Contrôle, recette par recette.** Une proposition est refusée, avec sa raison, si : l'outil est hors liste (`lister_series` n'entre pas dans une recette) ; un argument n'est pas de cet outil (des dates pour `episodes`) ou manque ; un nom de série ou d'énergie n'est ni un nom du classeur écrit exactement, ni un nom inventé admis pour un piège (point 7) ; la cible n'est pas un nom du classeur ; les dates sont mal écrites, inexistantes, à l'envers, ou une seule des deux est donnée ; la lecture ne va pas avec l'outil ; la cible manque ou est en trop ; la recette échoue ; elle ne donne pas de réponse nette (valeur absente ou nulle, égalité en tête) ; elle répète une question du banc (même recette, ou même calcul et même réponse qu'une question tirée du classeur).
7. **Pièges.** Un piège (type abstention) n'est accepté que si la page peut vérifier qu'il n'y a pas de réponse, sur une recette par ailleurs bien formée : un nom de série ou d'énergie absent du classeur, ou une plage de dates entièrement hors des données. Le nom inventé entre tel quel dans l'énoncé : il doit être court (40 caractères, trois mots), fait de lettres latines, de chiffres et de quelques signes (`qstNomAdmis`), et loin de tous les noms du classeur une fois la casse, les accents, la ponctuation et les espaces retirés (ni inclus l'un dans l'autre, ni à une lettre près, deux à partir de huit lettres). Sont donc refusés : les caractères invisibles ou d'un autre alphabet qui imitent un nom existant, « GFCVC » pour « GF CVC », « Gas » pour « Gaz », les guillemets de toute sorte, et les phrases. Une plage vide située dans l'historique est refusée aussi : le classeur peut y avoir des relevés que l'outil écarte. « Information absente du classeur » n'est pas vérifiable par la page : ces pièges-là restent ceux du jeu de base.
8. **Une correction.** Après un refus, l'agent reçoit les raisons et peut corriger une fois. La page ne négocie pas.
9. **Dans le banc.** Les questions acceptées rejoignent le jeu, famille « Questions de l'agent » (A1, A2…), 24 au plus à la fois. Elles sont posées à la passe suivante, notées comme les autres, et ont leur ligne dans le bilan. Le jeu tiré du classeur ne change pas : il reste la base comparable d'une passe à l'autre.
10. **Rejouable.** Les recettes sont des données : le banc les garde avec ses passes (module Continuité) et la page les rejoue au retour, avec les mêmes numéros. Un numéro n'est jamais réutilisé, même après « Retirer » (`evl.rangAgent`, gardé lui aussi) : une note gardée ne peut donc pas se rattacher à une autre question. Une recette qui ne passe plus le contrôle est écartée ; les passes reviennent alors sans les lignes de cette question, et un retour refusé laisse l'état d'avant intact.
11. **Mode démonstration.** Un script joue l'agent : il lit la liste des séries et les épisodes d'une série, puis propose cinq recettes (quatre si aucun épisode n'est nettement le plus important). L'une est fausse exprès, marquée « erreur voulue » : elle se présente comme un piège alors que la série existe et que la recette donne une réponse, et la page la refuse. La carte dit que c'est un script.
12. **Ce qui quitte le poste.** Même réglage et même accord que le banc. L'avis du banc (`evlAvis`) annonce la conversation de plus : consigne fixe, liste des questions déjà au banc, résultats des outils consultés. Les réponses attendues ne partent jamais.

## Pourquoi l'agent n'écrit pas l'énoncé

Un premier essai (17/12/2026) laissait l'agent écrire l'énoncé, que la page contrôlait par des listes de mots attendus et interdits, des citations et des dates. Deux relectures y ont trouvé des énoncés acceptés avec une réponse attendue fausse : une trentaine à la première, puis 24 sur 77 essais après correction (« épisodes d'économie », « deuxième plus grande part », « cet hiver »…). Les listes de mots ne convergent pas : la page ne peut pas vérifier le sens d'une phrase libre. Or un banc dont le corrigé peut être faux est pire que pas de banc. La page écrit donc l'énoncé elle-même.

## Changements dans les autres modules

- `idee-3-evaluation` : la question de lecture de la consommation réelle du jeu de base dit maintenant « sur les périodes où la référence est positive », comme l'outil la calcule : il écarte les périodes sans référence, ou dont la référence est nulle ou négative (trois périodes dans le classeur d'essai ; une série s'écartait de 0,75 % du total listé, au-delà de la tolérance) ; famille « agent » ; `evl.ajoutees` et `evl.rangAgent` ; `evlJeu()` rend le jeu tiré (`evlJeuTire`) suivi des questions de l'agent ; la carte est appelée par `evlPeindre` ; une phrase de plus dans `evlAvis` ; `evlAGarder` et `evlReprendre` portent les recettes et le dernier numéro ; `evlReprendre` rejoue les recettes face au jeu de la graine gardée et laisse de côté les lignes d'une question de l'agent absente ; `evlZero` appelle `qstOublier`.
- `idee-11-ia` : activité « Questions du banc » dans l'indicateur du menu, et sa notification de fin.
- `outillage/ordre-modules.txt` : le module vient juste après le banc.

## Limites

- **L'agent choisit, il ne formule pas.** Toutes ses questions ont la tournure du jeu de base. Ce que l'agent apporte, c'est le choix : des séries, des plages et des pièges calés sur ce qu'il a vu dans le classeur, là où le jeu de base tire au hasard.
- **La raison donnée par l'agent** (`pourquoi`) est un texte libre : la page le nettoie, le montre sous la question avec son étiquette, et ne l'envoie jamais au répondeur. Elle reste dans la langue où l'agent l'a écrite.
- **Une sauvegarde modifiée à la main** (numéros échangés, recette changée sous un numéro) n'est pas détectée : la note suit le numéro. Le banc ne signe pas ses sauvegardes.
- **Doublons** : la comparaison avec le jeu de base ne dépend pas de l'ordre des arguments, mais deux recettes différentes qui mènent à la même valeur ne sont pas vues comme des doublons.
- **Un piège par nom reste un jugement.** La page refuse ce qui imite un nom du classeur, pas ce qui l'évoque : « Gaz PDL » ou « Point gaz » passent comme des noms absents, comme le font certains pièges du jeu de base. Un nom inventé de trois mots peut aussi porter une courte consigne ; la bonne réponse reste l'abstention.
- **Dix lectures seulement** : pas de coût, pas d'émissions, pas de z, pas de classement entre séries, pas de question ouverte. Chaque lecture de plus demande sa fonction de lecture et son énoncé.
- **Deux passes ne se comparent que sur le même jeu.** Un score qui inclut des questions de l'agent ne se compare pas à un score qui n'en a pas.
- **Aucun appel à un vrai modèle** n'a été fait pour ce module : l'intérêt des questions qu'une IA choisit, le nombre de refus, et la conversion du schéma de `proposer_questions` par l'adaptateur Gemini restent à voir avec une clé.

## Tests (`test.js`, 137 vérifications, aucun appel réseau)

Les dix lectures (valeur attendue égale à celle de l'outil appelé directement, énoncé écrit par la page dans les deux langues), un énoncé fourni par l'agent ignoré, deux étapes, une trentaine de refus de forme, une quinzaine de noms refusés (invisibles, autre alphabet, sans espaces, à une lettre près, phrases, guillemets), pièges vérifiables et non vérifiables, lot, doublons, plafond et numéros jamais réutilisés, boucle avec un faux modèle (exploration, proposition, correction, agent muet, outil appelé à tort, arrêt, activité), démonstration de bout en bout puis passe du banc sur les questions de l'agent, export, sauvegarde et retour (questions retirées, état abîmé, retour refusé), blocage sans réglage ni accord, rendu en français et en anglais.

## Mode d'emploi (texte proposé ; il n'est pas encore dans le mode d'emploi de la page)

Français : « Faire choisir des questions par un agent. Dans la carte “Questions choisies par un agent”, choisissez le nombre de questions et lancez. L'agent explore le classeur et propose des recettes ; pour chacune, la page écrit la question, exécute la recette et calcule la réponse attendue, ou la refuse en disant pourquoi. Les questions acceptées sont posées à la passe suivante, dans la famille “Questions de l'agent”. »

English: “Have an agent choose questions. In the ‘Questions chosen by an agent’ card, choose the number of questions and start. The agent explores the workbook and proposes recipes; for each one, the page writes the question, runs the recipe and computes the expected answer, or refuses it and says why. Accepted questions are asked in the next run, in the ‘Agent's questions’ family.”

## À vérifier à l'écran

Largeur de 390 px et thème sombre (le tableau des propositions défile-t-il sans déborder ?), lisibilité de la colonne « Recette », infobulle « erreur voulue ».
