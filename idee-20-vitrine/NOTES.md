# idee-20-vitrine — page d'accueil de présentation (préfixe `vit`)

## Ce que fait le module

Sans classeur chargé, l'écran d'accueil n'est plus une carte centrée : c'est une page de présentation, direction « Courbe de charge » (fond encre, un accent vif, la courbe qui sort de son tunnel comme motif).

1. **En-tête** sur fond encre : la marque, quatre liens qui font défiler la page, la langue et le thème ; la promesse en une phrase, deux boutons (« Déposer un fichier », « Voir la démonstration ») et un aperçu animé : le réel suit sa référence, puis sort du tunnel.
2. **Commencer** : l'accueil d'origine, repris tel quel (site fictif, choix du fichier, projet, erreur de lecture, ce que lit la page, confidentialité), la carte d'intégration d'un fichier brut et le mode d'emploi. C'est là que tout se déclenche et que les étapes de l'intégration s'affichent.
3. **Comment ça marche**, **Modules** (chaque page présentée par la question à laquelle elle répond), **Essayé sur de vrais compteurs**, **Méthode**, **Confidentialité**, un dernier appel à déposer un fichier, un pied de page.

Aucun calcul n'est touché. Le module enveloppe `accueil()` : si sa page échoue, l'accueil d'origine s'affiche.

## Choix

- **Jetons redéfinis dans `.vit`.** `module.css` redéfinit les jetons de l'application (`--plan`, `--surface`, `--encre`, `--dsn-accent`…) dans `.vit` : la carte d'origine et la carte d'intégration prennent les nouvelles couleurs sans être réécrites, quelle que soit la direction du tableau de bord (qui a pris les mêmes depuis). Le thème sombre suit la même règle que le reste (`prefers-color-scheme`, ou `data-theme` sur `<html>`). L'en-tête reste sur fond encre dans les deux thèmes.
- **Polices.** Schibsted Grotesk et Spline Sans Mono, les polices de tout l'outil depuis la refonte du tableau de bord : elles sont embarquées par le module Design (`idee-15-design/coeur.py`, fichiers et licences dans `idee-15-design/polices/`).
- **Traductions.** Une phrase fixe est déclarée à la table de traduction (`vitT`). Un mot seul (« Modules », « Méthode », « Carbone ») ou un nom de série du site fictif passe par `Lg()` : mis dans la table, il aurait fait traduire, dans tout l'outil, une série ou une colonne du même nom (défaut trouvé par les tests d'idee-16).
- **Liens de la page.** Ce sont des boutons qui font défiler, pas des ancres : l'adresse de la page sert déjà à retenir l'onglet.
- **Mouvement.** Tracé de la courbe, apparition des blocs quand ils entrent à l'écran (`IntersectionObserver`), léger soulèvement des cartes au survol. Sans observateur, ou si l'utilisateur réduit les animations, tout est visible d'emblée et rien ne bouge.
- **Chiffres affichés.** L'aperçu de tête reprend les chiffres du site fictif de la démonstration et le dit. Les trois verdicts viennent des essais faits avec l'outil sur des fichiers publics (un bâtiment de Drammen, l'aciérie UCI, le fichier de Melbourne). « Plus de 2 500 contrôles » : le total des séries de tests, à mettre à jour s'il baissait.

## Limites

- La carte d'origine est rhabillée, pas redessinée : son texte (feuilles CONSO, long paragraphe de confidentialité) reste celui d'avant.
- L'aperçu de tête est un dessin fixe, pas le graphique du site fictif.

## Ce qui est testé

19 vérifications (`test.js`) : structure et ancres, titre, image décrite, noms des boutons ; reprise de l'accueil d'origine (boutons uniques, erreur de lecture, mode d'emploi) ; ordre des blocs ; actions des boutons (sélecteur de fichier, site fictif) ; page en anglais sans reste de français ; absence des noms de séries dans la table de traduction ; retour au tableau de bord ; aucun appel réseau.

Vérifié à l'écran : les deux polices chargées (`document.fonts`), thème clair et sombre, français et anglais, 1024 px et 375 px, sans débordement horizontal ni erreur de console ; « Voir la démonstration » charge le site fictif.

Non testé : l'apparence dans d'autres navigateurs que Chrome ; l'impression.

## À vérifier à l'écran

- Le tracé de la courbe au chargement, puis la zone orange de la dérive.
- Le bloc « Commencer » : dépôt d'un fichier par glisser-déposer (la bordure passe en trait plein), puis les étapes de l'intégration.
- Les deux thèmes : l'en-tête reste sombre, le reste suit le thème.
