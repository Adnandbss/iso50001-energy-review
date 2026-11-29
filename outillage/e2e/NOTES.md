# Intégration continue et tests de bout en bout

Deux barrières tournent à chaque push et à chaque pull request (`.github/workflows/tests.yml`, runner `ubuntu-latest`, Node 24) :

1. **`banc`** : `bash outillage/tout-tester.sh .` assemble la page et lance toutes les séries du banc sans navigateur. Le script sort avec 1 si l'assemblage échoue ou si une série n'écrit pas « 0 échec(s) ; appels réseau tentés : 0 » : le job devient rouge.
2. **`e2e`** : `bash outillage/e2e/lancer.sh .` ouvre la page assemblée dans un vrai Chrome sans fenêtre (celui préinstallé sur le runner) et la parcourt écran par écran. En cas d'échec, les captures des écrans fautifs sont téléversées en artefact (`e2e-sorties`, gardé 7 jours) ; elles montrent le site fictif et, si un écran du classeur échoue, le classeur d'exemple générique du dépôt (`donnees/SER PBI générique - valeurs figées.xlsm`), déjà public.

Aucune dépendance : pas de `package.json`, pas de npm, pas de pip, pas de navigateur téléchargé. Le workflow n'utilise que les actions officielles `checkout`, `setup-node` et `upload-artifact`.

## Fichiers

| Fichier | Rôle |
|---|---|
| `cdp.mjs` | Lance Chrome et le pilote par le protocole DevTools avec le WebSocket natif de Node (22 ou plus). Collecte les événements, bloque le réseau, nettoie à la sortie. |
| `inspection.js` | Contrôles écrits à la main, exécutés dans la page ; renvoie un objet JSON. (Le nom `controles.js` prévu au départ est ignoré par `.gitignore`, qui écarte les `controle*.js` produits par l'assemblage.) |
| `temoin.html`, `temoin.mjs` | Le test du test : une page qui plante dix défauts, et le script qui vérifie que chacun est détecté avec son compte exact. |
| `parcours.mjs` | Le parcours de la page assemblée : le site fictif dans quatre combinaisons de largeur et de thème, puis le classeur d'exemple du dépôt à 1280 px en clair. |
| `lancer.sh` | Assemble la page (mêmes modules que `tout-tester.sh`), vérifie la syntaxe des scripts, lance le témoin puis le parcours ; s'arrête au premier échec. |
| `sorties/` | Captures des écrans en échec (ignoré par git, vidé à chaque parcours). `--captures` capture tous les écrans. |

## Ce qui est vérifié

**Parcours**, pour chacune des combinaisons 1280 px clair, 1280 px sombre, 375 px clair, 375 px sombre (hauteur 900 px ; « mobile » sous 600 px ; thème par `prefers-color-scheme` émulé, sans clé de thème) :

1. Page neuve : `localStorage` et `sessionStorage` vidés, langue `fr` forcée (`revue-energetique.langue`), rechargement.
2. **Accueil** : contrôles d'écran (ci-dessous).
3. Clic de souris réel (`Input.dispatchMouseEvent`) sur « Essayer avec un site fictif ». Le clic échoue si un autre élément recouvre le bouton.
4. **Visite guidée**, à la première combinaison seulement (clé `revue-energetique.acc.visite` absente) : la bulle `.acc-bulle[role=dialog]` apparaît, puis disparaît après un appui sur Échap (`Input.dispatchKeyEvent`). Aux trois autres combinaisons, la clé est posée avant le clic et l'on vérifie qu'aucune bulle ne s'affiche.
5. Au moins 13 entrées dans `nav.menu`, les mêmes dans les quatre combinaisons.
6. **Chaque entrée du menu** : clic de souris réel, attente de `aria-current="page"` sur l'entrée et d'un `main.feuille` de plus de 200 caractères (délai 15 s, attente conditionnelle, pas de pause fixe), deux images d'animation et 300 ms, puis contrôles d'écran.
7. **Classeur réel**, après les quatre combinaisons, à 1280 px en clair : page neuve, `donnees/SER PBI générique - valeurs figées.xlsm` déposé dans l'input fichier de l'accueil (`DOM.setFileInputFiles`, le même chemin qu'un fichier choisi à la main), vérification que `etat.fichier` porte ce nom, que le chargement ne produit ni erreur ni requête, puis les 13 entrées du menu avec les mêmes contrôles d'écran. `--sans-classeur` saute cette étape.
8. Bilan de la session : aucune exception, aucun `console.error` ni `console.assert`, aucune erreur du journal du navigateur, aucun dialogue (`alert`, `confirm`), aucune requête externe ni WebSocket.

**Contrôles d'écran** (`inspection.js`), chacun compté comme une vérification :

- exactement un `h1` visible (`getClientRects().length > 0`) ;
- pas de débordement horizontal : `scrollWidth ≤ clientWidth + 1` ; sinon, les 5 éléments à l'origine du débordement (hors conteneur qui défile ou coupe) sont listés ;
- aucun bouton sans nom : `button`, `[role=button]`, `a[href]` visibles sans `aria-labelledby` résolu, `aria-label`, `title`, texte, ni `img[alt]` ou `svg[aria-label]` à l'intérieur ;
- aucun champ sans nom : `input` visibles (hors `hidden`, `submit`, `button`, `reset`, `image`), `select`, `textarea` sans `aria-labelledby` résolu, `aria-label`, `title` ni `<label>` associé et non vide ; le `placeholder` seul ne suffit pas ;
- aucune image sans texte : `img` visible sans `alt` non vide (sauf `aria-hidden="true"` ou `role="presentation"`/`"none"`), `svg[role=img]` sans nom ni `<title>` ;
- aucun `id` en double dans le document ;
- `<html lang="fr">` ;
- fond de `body` cohérent avec le thème : luminance relative (formule WCAG) > 0,7 en clair, < 0,15 en sombre ;
- aucune exception, erreur de console, erreur du journal, dialogue ni requête externe apparus pendant l'écran.

Un écran en échec est capturé dans `sorties/<entrée>-<largeur>-<thème>.png`. Un tableau récapitule chaque écran ; la dernière ligne suit le format du banc : « N vérification(s) réussie(s), M échec(s) ; appels réseau tentés : K ». Sortie 0 seulement si M = 0 et K = 0.

**Témoin** (`temoin.mjs`, 1280 px) : 1 bouton sans nom, 1 champ sans nom (avec placeholder), 2 images sans texte (un `img`, un `svg role=img`), 2 `h1`, un `div` de 2000 px (débordement, élément fautif désigné), 1 `id` en double, 1 `console.error`, 1 exception non rattrapée, 1 `fetch("https://exemple.invalid/")` intercepté par Fetch et refusé sans réponse. Toute valeur différente est un échec.

## Ce qui n'est pas vérifié

- Le contraste des couleurs (mesuré à part, sur les jetons, par `idee-15-design/test.js`), l'ordre de tabulation, la visibilité du focus, le rendu avec un lecteur d'écran.
- Safari et Firefox : seul Chrome est piloté.
- Le classeur réel en sombre et à 375 px (seul 1280 px clair est parcouru), un classeur choisi par glisser-déposer, l'instruction d'une dérive, la visite guidée au-delà de son ouverture et de sa fermeture, les replis ouverts, les interactions dans les pages (filtres, simulateur, questions).
- Les noms accessibles sont calculés par une règle simplifiée, pas par l'algorithme complet de l'arbre d'accessibilité du navigateur.
- Le clic sur les entrées du menu est un vrai clic de souris, mais les contrôles ne regardent que le haut de chaque page tel que rendu ; un défaut visuel (chevauchement, texte coupé) sans effet sur ces règles passe.

## Lancer en local

```bash
bash outillage/e2e/lancer.sh .                       # assemble, témoin, parcours
node outillage/e2e/temoin.mjs                        # le témoin seul
node outillage/e2e/parcours.mjs assemble.html --captures   # le parcours, avec une capture de chaque écran dans sorties/
node outillage/e2e/parcours.mjs assemble.html --sans-classeur   # le site fictif seulement
CHROME_PATH=/chemin/vers/chrome bash outillage/e2e/lancer.sh .
```

Chrome est cherché dans `CHROME_PATH`, puis `/Applications/Google Chrome.app`, puis `google-chrome`, `google-chrome-stable`, `chromium`, `chromium-browser` dans `PATH`. Sans Chrome, ou avec Node < 22 (pas de WebSocket natif), le script sort avec 2 et le dit. Durée mesurée du parcours : environ 26 s sur le Mac et 28 s en CI (site fictif et classeur) ; le job CI complet prend environ 45 s.

## Choix techniques

- **Port 0 et profil temporaire.** Chrome choisit un port libre et l'écrit dans `<profil>/DevToolsActivePort` ; le profil est créé par `fs.mkdtempSync` dans le dossier temporaire du système. Aucun conflit possible avec un autre Chrome, un autre agent qui lance ses propres tests, ni avec le navigateur intégré partagé que le CONTRAT interdit d'utiliser.
- **Rien ne sort.** Le domaine Fetch intercepte toute requête `http://*` et `https://*` de la page ; chacune est notée puis refusée (`Fetch.failRequest`, `BlockedByClient`). Les schémas permis sont `file:`, `data:`, `blob:`, `about:`. La seule connexion http du banc est la boucle locale `127.0.0.1:<port>/json/list` entre Node et Chrome, avant l'ouverture de la page.
- **Nettoyage.** `fermer()` demande `Browser.close`, puis SIGTERM, puis SIGKILL sur le groupe de processus, et supprime le profil. Il est appelé dans `finally`, sur SIGINT ou SIGTERM, et après un délai global de 300 s (sortie 2). Un seul arrêt est partagé : sans cela, un `finally` qui suivait un signal rendait la main avant la fin de Chrome (défaut trouvé et corrigé pendant le développement). Vérifié après un parcours réussi, un parcours en échec et un parcours interrompu : `pgrep -f remote-debugging-port=0` ne trouve rien et aucun dossier `e2e-chrome-*` ne reste.
- **Langue.** Chrome sans fenêtre affiche la page en anglais par défaut : la langue est forcée par la clé de stockage et `--lang=fr-FR`.
- **Bac à sable.** `--no-sandbox` seulement si `CI` est défini et sous Linux (AppArmor du runner Ubuntu) ; la page testée est un fichier local.

## Valeurs observées

Mesurées le 28/11/2026 (29/11 en UTC pour les exécutions CI) sur la page assemblée de cette branche, en local (Chrome de `/Applications`, macOS) et en CI (Google Chrome 158 du runner, Linux), identiques :

- 13 entrées de menu : Vue d'ensemble, Site, UES, Dérives, Facteurs influents, Graphiques, Arborescence, Prévision, Simulateur, Revue, Évaluation, Intégration, Mode d'emploi ;
- site fictif : 56 écrans (4 accueils + 4 × 13 pages) ; classeur d'exemple : 13 écrans ; en tout 69 écrans, 640 vérifications, 0 échec, 0 appel réseau ;
- `scrollWidth` = 1280 ou 375 sur chaque écran ; un `h1` par écran ;
- fond `rgb(252, 252, 253)` en clair et `rgb(11, 11, 12)` en sombre.

## Défauts trouvés et corrigés

Le premier parcours a trouvé 10 champs sans nom par combinaison, 40 en tout :

1. **Second champ de date du filtre « Du / au »** (`filtresCommuns`), sur Site, UES, Facteurs influents, Graphiques, Arborescence, Simulateur et Revue : un `<label>` qui enveloppe deux champs ne nomme que le premier. Correction dans `idee-14-allegement/coeur.py` (remplacement du coeur) : `aria-label` « Début de la période » et « Fin de la période », traduits par `ajouterTraductions` dans `idee-14-allegement/module.js` (« Start of the period », « End of the period »).
2. **Listes d'unité du simulateur** (« % / unités », une par facteur, 3 visibles sur le site fictif) : même cause. Correction dans `idee-5-simulateur/module.js` : `aria-label` « Unité de la variation de <facteur> » (« Unit of the change of <facteur> »), le nom du facteur venant du modèle.

Tests de banc ajoutés dans les deux modules. Contrôle négatif : sans l'`aria-label` de la date de fin, le parcours sort avec 1, signale « champ sans nom » sur Site et les six autres pages, et écrit 28 captures.

## Pour les autres pistes

Une fois fusionné, le parcours devient une barrière. Toute nouvelle interface doit nommer ses boutons et ses champs (un `<label>` ne nomme que son premier champ), ne pas déborder à 375 px (tableaux larges dans un conteneur `overflow-x: auto`), garder un seul `h1`, ne produire aucun `console.error` et ne faire aucune requête réseau au chargement ni sur le site fictif : une requête n'est permise que sur une action explicite de l'utilisateur, que le parcours ne déclenche pas. Les tests de banc ne doivent pas dépendre de `labo/donnees-brutes/`, absent en CI.
