# Module « Questions de l'agent » (préfixe `qst`)

Une carte de plus sur la page Évaluation : « Questions écrites par un agent ». Fichiers : `module.js`, `module.css` (mise en page du tableau des propositions), `test.js`. Dépend du banc d'évaluation (`idee-3-evaluation`), qu'il suit dans l'ordre d'assemblage.

## Ce que fait le module

Jusqu'ici, le banc posait des questions tirées du classeur par la page. Un agent peut maintenant en écrire d'autres. La règle 7 tient toujours : **l'agent ne calcule rien et ne donne jamais la réponse**.

1. **L'agent explore, puis propose.** Il a les cinq outils de lecture de l'agent d'instruction, plus un outil `proposer_questions`. Pour chaque question il rend l'énoncé, le type (nombre, nom, abstention), une phrase sur ce que la question met à l'épreuve, et la **recette** : un ou deux appels d'outils, puis la lecture à faire dans le résultat du dernier appel. Huit tours au plus.
2. **La page calcule la réponse attendue.** `qstValider` exécute la recette avec les vraies fonctions d'outils (`evlDerouler`, celle du banc) et lit la réponse. La réponse attendue ne passe jamais par le modèle, ni à l'aller ni au retour.
3. **Dix lectures permises** (`QST_LECTURES`) : écart en kWh, écart en %, consommation réelle, consommation de référence, nombre d'épisodes, écart du plus gros épisode, UES en tête, part d'une UES, moyenne d'un facteur, position d'un facteur. Une lecture hors liste est refusée : la page ne lit que ce dont elle connaît le sens.
4. **Deux étapes.** Avec deux appels, le premier est `episodes` et le second prend `@debut` et `@fin`, ensemble : la page y met les dates de l'épisode le plus important du premier. L'énoncé doit dire que la lecture se fait sur les dates de cet épisode, et citer les deux séries dans l'ordre.
5. **Contrôle, question par question.** Une proposition est refusée, avec sa raison, dans chacun de ces cas :
   - *la recette est mal formée* : outil hors liste (`lister_series` n'y entre pas), argument que l'outil ne prend pas (des dates pour `episodes`), argument requis absent, une seule des deux dates, date mal écrite, inexistante ou à l'envers ;
   - *l'énoncé ne cite pas la recette* : les noms entre guillemets de l'énoncé doivent être exactement ceux de la recette (série, énergie, cible), ni plus ni moins ; ses dates AAAA-MM-JJ doivent être exactement celles de la recette ; il ne doit dire aucune période autrement (mois, année, « depuis », « entre », « derniers ») ;
   - *l'énoncé ne demande pas la grandeur lue* : chaque lecture a ses mots attendus et ses mots interdits ; un énoncé qui parle d'un épisode alors que la recette n'en lit aucun est refusé ; un écart écrit « référence − réel » aussi ;
   - *la recette échoue ou ne donne pas de réponse nette* : valeur absente ou nulle, égalité en tête ;
   - *l'énoncé contient la réponse* : un nombre de l'énoncé, hors noms cités et dates, égal à la réponse à la tolérance du banc, ou le nom attendu ;
   - *la question est déjà au banc*.
6. **Pièges.** Un piège (type abstention) n'est accepté que si la page peut vérifier qu'il n'y a pas de réponse, sur une recette par ailleurs bien formée : un nom de série ou d'énergie absent du classeur, ou une plage de dates entièrement hors des données. Une date mal écrite, des dates à l'envers ou une plage vide située dans l'historique ne font pas un piège : dans ce dernier cas, le classeur peut contenir des relevés que l'outil écarte. « Information absente du classeur » n'est pas vérifiable par la page : ces pièges-là restent ceux du jeu de base.
7. **Une correction.** Après un refus, l'agent reçoit les raisons et peut corriger une fois. La page ne négocie pas.
8. **Dans le banc.** Les questions acceptées rejoignent le jeu, famille « Questions de l'agent » (A1, A2…), 24 au plus. Elles sont posées à la passe suivante, notées comme les autres, et ont leur ligne dans le bilan. Le jeu tiré du classeur ne change pas : il reste la base comparable d'une passe à l'autre.
9. **Rejouable.** Les recettes sont des données : le banc les garde avec ses passes (module Continuité) et la page les rejoue au retour, avec les mêmes numéros. Une recette qui ne passe plus le contrôle est écartée ; les passes gardées reviennent alors sans les lignes de cette question, et un retour refusé laisse l'état d'avant intact.
10. **Mode démonstration.** Un script joue l'agent : il lit la liste des séries et les épisodes d'une série, puis propose cinq questions (quatre si aucun épisode n'est nettement le plus important). L'une est fausse exprès, marquée « erreur voulue » : son énoncé demande la consommation, sa recette lit l'écart, et la page la refuse. La carte dit que c'est un script.
11. **Ce qui quitte le poste.** Même réglage et même accord que le banc. L'avis du banc (`evlAvis`) annonce la conversation de plus : consigne fixe, liste des questions déjà au banc, résultats des outils consultés. Les réponses attendues ne partent jamais.

## Changements dans les autres modules

- `idee-3-evaluation` : famille « agent » ; `evl.ajoutees` ; `evlJeu()` rend le jeu tiré (`evlJeuTire`) suivi des questions de l'agent ; la carte est appelée par `evlPeindre` ; une phrase de plus dans `evlAvis` ; `evlAGarder` et `evlReprendre` portent les recettes ; `evlZero` appelle `qstOublier`.
- `idee-11-ia` : activité « Questions du banc » dans l'indicateur du menu, et sa notification de fin.
- `outillage/ordre-modules.txt` : le module vient juste après le banc.

## Limites

- **La page ne peut pas garantir qu'un énoncé accepté n'est pas ambigu.** Elle vérifie des mots et des citations, pas le sens. Une relecture du 18/12/2026 a trouvé onze énoncés acceptés à tort ; ils sont maintenant refusés et servent de tests, mais d'autres tournures passeront. La carte le dit et demande de relire les questions avant de se fier au score de cette famille.
- **Le contrôle est strict, donc il refuse aussi de bonnes questions** : un énoncé qui dit « en 2024 » ou « ces derniers mois », ou qui cite un nom sans guillemets, est refusé même si sa recette est juste.
- **Les énoncés sont dans la langue de l'interface au moment de l'écriture**, et ne se traduisent pas ensuite.
- **Les lectures sont peu nombreuses** : pas de coût, pas d'émissions, pas de z, pas de classement entre séries. Chaque lecture de plus demande ses mots attendus et ses mots interdits.
- **Deux passes ne se comparent que sur le même jeu.** Un score qui inclut des questions de l'agent ne se compare pas à un score qui n'en a pas.
- **Aucun appel à un vrai modèle** n'a été fait pour ce module : la qualité et la variété des questions qu'une IA écrit, le nombre de refus, et la conversion du schéma de `proposer_questions` par l'adaptateur Gemini restent à voir avec une clé.

## Tests (`test.js`, 120 vérifications, aucun appel réseau)

Lectures (valeur attendue égale à celle de l'outil appelé directement), deux étapes, une soixantaine de refus avec leur raison dont les cas de la relecture, pièges vérifiables et non vérifiables, lot et doublons, plafond, boucle avec un faux modèle (exploration, proposition, correction, agent muet, outil appelé à tort, arrêt, activité), démonstration de bout en bout puis passe du banc sur les questions de l'agent, export, sauvegarde et retour, blocage sans réglage ni accord, rendu en français et en anglais.

## Mode d'emploi (texte proposé ; il n'est pas encore dans le mode d'emploi de la page)

Français : « Faire écrire des questions par un agent. Dans la carte “Questions écrites par un agent”, choisissez le nombre de questions et lancez. L'agent explore le classeur et propose des questions avec leur recette ; la page exécute chaque recette, calcule la réponse attendue et refuse les questions incohérentes, en disant pourquoi. Les questions acceptées sont posées à la passe suivante, dans la famille “Questions de l'agent”. Relisez-les : la page vérifie la recette, pas le sens de l'énoncé. »

English: “Have an agent write questions. In the ‘Questions written by an agent’ card, choose the number of questions and start. The agent explores the workbook and proposes questions with their recipe; the page runs each recipe, computes the expected answer and refuses inconsistent questions, saying why. Accepted questions are asked in the next run, in the ‘Agent's questions’ family. Read them: the page checks the recipe, not the meaning of the wording.”

## À vérifier à l'écran

Largeur de 390 px et thème sombre (le tableau des propositions défile-t-il sans déborder ?), lisibilité de la colonne « Recette », infobulle « erreur voulue ».
