# Relais Gemini du site de démonstration

La page du tableau de bord est publique et ne contient aucune clé. Sur le site de démonstration
(`iso50001-energy-review.vercel.app`), le mode **« Gemini hébergé (sans clé) »** des réglages d'IA envoie
ses demandes à ce relais, une fonction Vercel. Le relais ajoute la clé du site, transmet à l'API Gemini
de Google et renvoie la réponse telle quelle, au fil de l'eau.

```
page (navigateur)  →  /api/gemini  (relais, clé du site)  →  generativelanguage.googleapis.com
```

Partout ailleurs (fichier ouvert en local, GitHub Pages, copie figée), ce mode n'est pas proposé :
la page appelle Google directement, avec la clé que la personne saisit, comme avant.

## Ce que fait le relais

- **N'accepte que la page du même site** (`sec-fetch-site: same-origin`) : un autre site ne peut pas se servir de la clé à travers ses visiteurs. Un script hors navigateur peut imiter cet en-tête : le frein et le quota de Google sont la vraie limite.
- **Ne transmet que ce que la page envoie**, champ par champ : une consigne en texte, des messages faits de texte, d'appels et de résultats de fonctions, des déclarations de fonctions, et la longueur de réponse. Tout le reste est retiré : outils intégrés de Google (recherche, exécution de code), fichiers et images, réglages de réflexion. La longueur de réponse est plafonnée à 16 000 jetons, la demande à 800 Ko.
- **Modèles permis** : ceux de la page, ou la liste de `GEMINI_MODELES`.
- **Frein** : 120 demandes par visiteur et 400 en tout par fenêtre de 10 minutes. La limite par visiteur laisse passer une passe complète du banc d'évaluation, qui a demandé 88 appels pour 30 questions lors d'un essai réel (18/12/2026) ; à 40, la passe s'arrêtait deux fois. Le compteur vit dans la mémoire de chaque instance de la fonction : c'est un frein, pas une garantie.
- **Ne garde ni demande ni réponse**, et n'écrit rien dans les journaux. L'adresse IP du visiteur reste en mémoire le temps du frein (une dizaine de minutes : elle s'efface au premier appel qui suit la fin de la fenêtre), sans être écrite nulle part ; Vercel tient par ailleurs ses journaux d'accès habituels.
- **Ne rend jamais la clé** : elle voyage en en-tête vers Google, et elle est masquée dans tout message d'erreur.
- **Arrêt** : quand le visiteur arrête l'agent, l'appel à Google est interrompu (`supportsCancellation`).

## Réglages (variables d'environnement du projet Vercel)

| Variable | Rôle | Défaut |
|---|---|---|
| `GEMINI_API_KEY` | Clé Google AI Studio du site. **Obligatoire.** Sans elle, le relais répond 401 et la page le dit. | – |
| `GEMINI_MODELES` | Modèles permis, séparés par des virgules | les quatre modèles de la page |
| `RELAIS_PAR_VISITEUR` | Demandes par visiteur et par 10 minutes | 120 |
| `RELAIS_TOTAL` | Demandes en tout par 10 minutes | 400 |
| `GEMINI_URL` | Adresse de l'API, pour les essais contre un faux serveur. Ignorée si elle n'est pas locale (`http://127.0.0.1:port/` ou `http://localhost:port/`) : la clé ne peut pas partir ailleurs que chez Google | API de Google |

La clé se dépose une fois, à la main, et n'entre jamais dans le dépôt :

```bash
vercel env add GEMINI_API_KEY production
```

## Ce que la personne qui héberge doit savoir

- **Tous les visiteurs partagent la clé et son quota.** Avec une clé gratuite, le quota par minute et par jour est bas : la démonstration peut être saturée, la page le dit et propose d'utiliser sa propre clé.
- **Avec une clé gratuite, Google peut utiliser les demandes** pour améliorer ses produits. La page prévient le visiteur de ne rien envoyer de confidentiel dans ce mode.
- **Avec une clé payante, c'est l'hébergeur qui paie** les essais des visiteurs : fixer un plafond de dépense dans la console Google.
- Une règle de limitation de débit du pare-feu Vercel sur `/api/gemini` compléterait le frein du relais.

## Essais et mise en ligne

```bash
node relais/test.mjs                 # sans réseau
node relais/essai-local.mjs          # la page, le relais et un faux Gemini sur http://localhost:4310/
outillage/deployer-vercel.sh         # prépare le dossier de déploiement, hors du dépôt
```

Le CLI Vercel envoie tout le dossier courant sans tenir compte de `.gitignore` : on ne déploie jamais
depuis le dépôt. `outillage/deployer-vercel.sh` copie la page publiée (`docs/`) et le relais dans un
dossier à part, et affiche la commande de mise en ligne. Il remplace le contenu de ce dossier : il refuse
tout dossier placé dans un dépôt git ou qui contient celui-ci, et tout dossier non vide qu'il n'a pas préparé lui-même.

**Non vérifié** : aucun appel réel à Gemini n'a été fait à travers le relais tant que la clé n'est pas déposée ; le comportement de la fonction sur Vercel (annulation, durée de 300 s, adresse du visiteur) n'a été essayé qu'en local.
