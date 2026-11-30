# Module « Mesure et vérification » (idee-16-mesure, préfixe `mv`)

## Ce que fait le module

1. **Critères de calage d'ASHRAE Guideline 14 par modèle de référence.** Pour chaque série, CV(RMSE) et NMBE au pas mensuel, sur la période de référence, et un verdict « conforme / non conforme / non calculable » contre les seuils mensuels (CV ≤ 15 %, |NMBE| ≤ 5 %). Les seuils horaires (30 %, ±10 %) sont prêts (`mvSeuils("hour")`) mais l'outil n'a pas encore de pas horaire.
2. **Pages Site et UES** : une tuile « ASHRAE G14 » après « R² du modèle » : « CV 4,8 % · NMBE −0,9 % », la pastille, « mensuel, 12 premiers mois (avr. 2023 – mars 2024), n = 12, p = 5 », et un petit repli « Méthode » (CV au pas d'origine et sur tout l'historique, pour information ; nature du critère).
3. **Vue d'ensemble** : sous la carte « Modèles de référence fiables », la pastille « ASHRAE G14 : 6 / 9 conformes » (rouge dès qu'une série est non conforme) et les séries à revoir ; le compte au R² ≥ 0,75 ne change pas. Dans le repli de méthode, un tableau par modèle : série, pas, période de référence, n, p, CV(RMSE), NMBE, ρ, verdict, puis les deux notes de méthode.
4. **Incertitude des économies** (formule approchée de Reddy et Claridge, reprise par G14) : une ligne « ± 4,8 k€ (90 %) » sous le gain de la carte « Si on corrige », sous chaque gain de la colonne « Gain si corrigée (12 mois) » et sous chaque « Coût / mois » du tableau des dérives en cours. L'infobulle donne « 85,5 k€ ± 4,8 k€ (90 %) », n, p, CV, ρ (et n′), t, la référence utilisée et le critère « mesurable » de G14 (incertitude à 68 % sous la moitié de l'économie). Quand le calcul n'est pas possible : « incertitude non calculable », le motif dans l'infobulle, jamais un chiffre.
5. **Lexique** (module 12) : CV(RMSE), NMBE et « Incertitude des économies », aussi dans la liste du mode d'emploi.

## Formules et sources

Lues pour ce module (pages web de documentation ; le texte de G14 est payant et n'a pas été lu directement) :

- **ASHRAE Guideline 14-2014**, *Measurement of Energy, Demand, and Water Savings*. Incertitude des économies : section 4.2.11 et annexe B. Le numéro « équation 4-7 » pour la formule approchée est celui que cite la note ECAM reproduite par [simularis, *uncertainty excerpts*](https://simularis.github.io/understand_nmec/uncertainty_excerpts.html) ; ASHRAE a publié des errata de G14-2014 (2019, 2024) qui touchent cette section (coefficient de corrélation ρ, mise en forme des équations 4-7 et 4-8) : leur intitulé a été vu dans une recherche, leur contenu n'a pas été lu. Je ne donne pas d'autre numéro de section ou d'équation.
- **Seuils de calage** (CV(RMSE) 15 % mensuel / 30 % horaire ; NMBE ±5 % / ±10 %) et critère « incertitude < 50 % des économies à 68 % de confiance » : repris tels qu'ils sont présentés comme critères de calage d'un modèle de simulation (option D) dans [CIM, *Measurement and Verification of Energy Savings: IPMVP, Guideline 14…*](https://www.cim.io/blog/measurement-and-verification-energy-savings-ipmvp).
- **Reddy, T. A. et Claridge, D. E. (2000)**, « Uncertainty of "measured" energy savings from statistical baseline models », *HVAC&R Research* 6(1) : origine de la formule approchée et du facteur 1,26, établi par essais numériques sur des modèles **mensuels** (« à 10 % près » selon la note ECAM citée plus haut). Référence vérifiée par deux sources secondaires ; l'article n'a pas été lu.
- **Gondian, L. et Thiery, T. (2026)**, *Validation of methods to estimate the uncertainty of buildings energy savings…*, [arXiv:2607.25382](https://arxiv.org/html/2607.25382v1), section 2.1.3 : la formule à 1,26 avec n′ = n(1 − ρ)/(1 + ρ), ρ autocorrélation de rang 1 des résidus, attribuée à Reddy et Claridge (2000) et « recommandée par ASHRAE Guideline 14 ».
- **Sun, Y. et Baltazar, J.-C. (2013)**, *ASHRAE Transactions* : correction de la formule pour des modèles journaliers et horaires. Citée comme limite seulement (non lue, non appliquée).
- **Touzani, S., Granderson, J., Jump, D. A. et Rebello, D. (2019)**, « Evaluation of methods to assess the uncertainty in estimated energy savings », *Energy and Buildings* 193, [doi:10.1016/j.enbuild.2019.03.041](https://doi.org/10.1016/j.enbuild.2019.03.041) (LBNL, [page publique](https://eta-publications.lbl.gov/publications/evaluation-methods-assess-uncertainty)) : sur 69 bâtiments tertiaires, la méthode de G14 **sous-estime** l'incertitude des économies totales, d'autant plus que les résidus sont autocorrélés. Seul le résumé a été lu ; il appuie le choix de la forme la plus large ci-dessous.
- FEMP M&V Guidelines 4.0, BPA *Regression for M&V* et EVO (IPMVP) : non lus (documents PDF que l'outil de lecture n'a pas pu décoder). Ils ne sont pas cités comme vérifiés.

Formules du module (`module.js`, partie 1 et 3) :

- RMSE = √(Σ(yᵢ − ŷᵢ)² / (n − p)) ; **CV(RMSE)** = RMSE / ȳ ; **NMBE** = Σ(yᵢ − ŷᵢ) / ((n − p) · ȳ), signe = mesuré − modélisé (positif : le réel dépasse la référence).
- ρ = Σ eᵢ·eᵢ₋₁ / Σ eᵢ² ; **n′** = n(1 − ρ)/(1 + ρ) si ρ > 0, sinon n.
- **Demi-largeur à 90 %** : ΔE = 1,26 · t(0,95 ; n − p) · CV · E_réf · √((n/n′) · (1 + 2/n′) / m). C'est « ΔE/E = 1,26 · t · CV · √(…) / F » multiplié par l'économie E = F · E_réf, où E_réf est la référence (consommation attendue sans action) de la période de suivi et m sa durée en mois (au moins 1). t de Student par bêta incomplète (fraction continue de Lentz) et bissection.
- **(1 + 2/n′), et non (1 + 2/n)** : choix tranché après relecture. Les deux sources lues qui écrivent la forme corrigée de l'autocorrélation mettent n′ dans les deux facteurs : Gondian et Thiery (2026), section 2.1.3, équation 17, « (n_train/n′_train)(1 + 2/n′_train) », et la note ECAM reproduite par simularis, qui renvoie à l'équation 4-7 de G14 et écrit « (m/m′)(1 + 2/m′)(1/n) » (m points de référence, m′ effectifs, n points de suivi). Touzani et al. (2019) montrent en outre que la méthode sous-estime déjà l'incertitude quand les résidus sont autocorrélés : la forme retenue est la plus large des deux. Elle ne change rien quand ρ ≤ 0 (n′ = n). Avec n = 12, p = 2, CV 10 %, ρ = 0,5, m = 12, E_réf = 1 000 000 : 1,26 × 1,81246 × 100 000 × √(3 × 1,5 / 12) = **139 847,5**. La valeur 123 334,0 du plan de la piste (et de la première version du module) supposait la forme sans prime, (1 + 2/n) : elle était 12 % trop étroite.

## Les choix tranchés

1. **Hebdomadaire et journalier → mois calendaires complets, seuils mensuels.** G14 ne donne de seuils que pour le mois et l'heure. Une période appartient au mois de sa date (comme l'agrégation mensuelle du coeur : une semaine datée du lundi 30 septembre compte en septembre). Un mois est gardé si chaque période attendue (t₀ + k × pas, t₀ = premier relevé de la série) porte un réel et une référence, et si aucun relevé n'y est aberrant (`periodesAberrantes` de la page Prévision). Le CV au pas d'origine est montré pour information, sans verdict : sur le classeur de test, il est 1,3 à 2 fois le CV mensuel (7,3 % contre 4,8 % pour la série 0).
2. **Période de référence.** Le classeur ne l'enregistre pas. La page prend les 12 mois calendaires qui suivent le premier mois complet (un cycle annuel, IPMVP et ISO 50006) et y garde les mois complets ; moins de 12 → « période courte », dit dans la tuile et le tableau, verdict quand même. Ajustement par rapport au plan (« les 12 premiers mois complets ») : un mois manquant ne fait pas glisser la fenêtre au-delà d'un an. Pour un classeur produit par l'intégration, la période est tout le fichier (ses modèles y sont calés). Contrôle : sur le site fictif, calé sur sa première année, le NMBE de la période choisie est nul (|NMBE| < 0,005 %) pour les 8 séries.
3. **p** : coefficients non nuls de EQUATION + 1 constante ; modèle saisonnier (WIKI ligne 10 et au moins une saison lignes 11 à 14, comme `calculer`) : coefficients non nuls des deux équations + 2 constantes ; classeur de l'intégration : `coefs.length + 1`, lus dans la feuille INTEGRATION. Classeur de test : 5, 4, 2, 3, 3, 2, 4, 3, 1.
4. **n − p au dénominateur du NMBE** (comme celui du CV, G14-2014) et convention mesuré − modélisé. Certaines sources divisent le NMBE par n ou n − 1 : avec n = 12 et p = 5, l'écart est d'un facteur 12/7 ; le module reste du côté prudent.
5. **Autocorrélation** : n′ = n(1 − ρ)/(1 + ρ) si ρ > 0, sinon n ; si n′ < 1, l'incertitude n'est pas calculée (motif dit).

Et, pour l'incertitude :

- **Gain « Si on corrige »** (`dsnGain` du module Design) : E_réf = somme de la Prévision « si la dérive cesse » sur 12 mois (méthode Prévision) ; pour la méthode projection, référence mensuelle moyenne des 12 derniers mois complets × 12 (approximation nommée dans l'infobulle, faute de référence future) ; m = 12.
- **Coût par mois d'une dérive en cours** : E_réf = référence de l'épisode (`ep.ref`), m = sa durée en mois (`mvMoisDe` : jour = n/30,4375, semaine = 7n/30,4375). Le coût affiché par la Vue d'ensemble vaut `ep.ecart / ep.n × 13 / 3` par mois en hebdomadaire, soit 4,333 semaines par mois, alors que `ΔE / m` en compte 4,348 : les deux bases mensuelles **ne sont pas égales** (écart de 0,35 %). Le module applique donc le rapport ΔE / |écart de l'épisode| au montant affiché, ce qui garde la ligne « ± » cohérente avec le chiffre au-dessus d'elle (vérifié par `test.js`).
- **Arrondi** : demi-largeur à deux chiffres significatifs, valeur centrale un chiffre plus loin (85 512 ± 12 345 → 85 500 ± 12 000, affichés « 85,5 k€ ± 12 k€ (90 %) »), et demi-largeur exprimée dans l'unité de la valeur centrale (« 85,5 k€ ± 4,8 k€ » plutôt que « ± 4 800 € »). Ajustement par rapport au plan, qui demandait la valeur centrale « à la même décimale » : cela aurait affiché 86 k€ au lieu des 85,5 k€ attendus.

## Ce que donnent les données

- **Classeur de test** : 6 séries conformes sur 9. Les séries 3 et 5 échouent (CV 53 % et 56 %) malgré un R² de 0,93 et 0,95 : leur référence est presque nulle une partie de l'année, et le CV se rapporte à une moyenne faible. La série 7 échoue sur les deux critères (CV 21 %, NMBE +9,8 %, 11 mois complets). La série 8 n'a que 8 mois complets (période courte) et pas de R² ; elle est conforme.
- **Site fictif** : 8 / 8 conformes (CV 0,9 à 3,3 %). Gain si l'on corrige la dérive la plus coûteuse : 85,5 k€ ± 4,8 k€ (90 %) ; coûts mensuels ± 8 à 13 %.
- **Dérives courtes** : sur le classeur de test, les deux dérives en cours durent 5 semaines (1,15 mois) : l'incertitude de leur coût mensuel est de l'ordre du coût lui-même (« 9 900 € ± 10 k€ » pour l'électricité, ρ = 0,07 ; « 2 200 € ± 2 600 € » pour la CVC). C'est honnête : cinq semaines d'écart ne se distinguent pas encore de l'erreur du modèle au sens de G14.
- **Laboratoire Drammen** (`labo/scripts/mesure-mv.js`, 51 compteurs de 45 bâtiments, modèles calés par l'intégration sur tout le fichier) : 34 compteurs conformes sur 51 (66,7 %) ; 16 échouent sur le CV seul, 1 sur les deux, aucun sur le NMBE seul. Électricité importée 29 / 45 (CV médian 10,6 %), chaleur 5 / 6 (8,6 %). CV mensuel : P10 5,9 %, médiane 10,6 %, P90 27,6 % ; |NMBE| mensuel médian 0,2 %, au plus 6,3 %. **Contrôle** : sur les points du calage (facteurs mesurés, non interpolés), pour les 34 compteurs sans valeur écartée, |NMBE| ≤ 1,2·10⁻¹⁵ : les moindres carrés avec constante annulent la somme des résidus, ce qui valide la formule et le signe. Sur tout le fichier au pas natif, |NMBE| ≤ 0,24 % (semaines aux facteurs interpolés, hors calage). Relancer : `python3 outillage/assembler.py assemble.html $(cat outillage/ordre-modules.txt)` puis `MV_RESULTATS=<dossier des hebdo_*.csv> node labo/scripts/mesure-mv.js` ; détail dans `labo/resultats/mesure-mv.csv` (ignoré par git).

## Limites

- Période de référence **supposée** (12 premiers mois) : elle peut ne pas être celle du calage réel. Le CV sur tout l'historique est montré pour information : il mêle qualité du modèle et changements de performance (dérives).
- Les seuils 15 / 5 et 30 / 10 sont des **critères de calage** de modèles de simulation (G14, option D), appliqués ici à des modèles de régression comme critère d'adéquation ; ce n'est pas une exigence réglementaire pour ces modèles. La page le dit.
- Le facteur **1,26 est empirique et mensuel** ; pour des modèles journaliers ou horaires, Sun et Baltazar (2013) proposent une correction non appliquée ici (sans objet tant que les séries sont jugées au mois).
- 12 mois et jusqu'à 5 paramètres : peu de degrés de liberté (t = 1,89 à 7 ddl) et un ρ estimé sur 12 points, instable : les incertitudes sont larges.
- Gain de la méthode projection : E_réf approché par la référence des 12 derniers mois.
- **m plancher à 1 mois** : pour un épisode plus court qu'un mois (E_réf couvrant moins d'un mois), ΔE est sous-estimé d'un facteur √(1/m) par rapport à la formule appliquée telle quelle (× 1,47 pour deux semaines, m = 0,46). Choix assumé, car le facteur 1,26 et le CV sont mensuels et la formule n'est pas faite pour des sous-périodes du pas du modèle.
- L'incertitude ne compte que l'erreur du modèle de référence : ni celle des compteurs, ni celle de la projection dans l'avenir (une dérive qui s'aggrave coûtera davantage).

## Ce qui est testé (`test.js`, 129 vérifications, aucun appel réseau)

- Cas calculés à la main : mvStats (cas 1 et 2), NMBE nul, ρ = −0,5, n − p < 1 et moyenne ≤ 0 → null, résidus nuls ; quantiles de Student (dix valeurs à 0,95, deux à 0,84) ; bêta incomplète ; bornes du verdict (incluses) en mensuel et horaire ; n′.
- Incertitude : 71 206,9 ; 139 847,5 (ρ = 0,5, forme (1 + 2/n′)) ; 71 206,9 (ρ = −0,3) ; 35 603,4 (épisode de 3 mois) ; m plancher à 1 ; t(0,84) pour le critère à 68 % ; arrondi et textes en français et en anglais, en euros et en énergie.
- Agrégation mensuelle sur un modèle hebdomadaire synthétique : semaine manquante, mois incomplet en tête et en queue, relevé aberrant.
- Classeur réel : p par série, CV / NMBE / ρ / verdict figés à 1e-6 et recalculés indépendamment à partir des mois du coeur (`seaux`, `agreger`) ; 6 / 9 conformes ; motif « n = 4 pour p = 5 ».
- Intégration : `itgMco` avec constante → |NMBE| < 1e-9 ; p lu dans le rapport, période = tout le fichier.
- Rendu : tuile sur chaque série des pages Site et UES (français et anglais), place après « R² du modèle » ; carte et tableau de la Vue d'ensemble ; « ± … (90 %) » dans la carte « Si on corrige » et dans les colonnes gain et coût, égaux à `mvIncertitudeGain` / `mvIncertitudeEpisode` convertis par `coutDe` ; demi-largeur de chaque épisode recalculée dans le test ; prix manquant → énergie ; n − p < 1 → « incertitude non calculable » sans chiffre ; lexique et mode d'emploi ; aucun texte français du module dans le rendu anglais.
- Site fictif (`accCharger`) : 12 mois complets par série, Vue d'ensemble, incertitudes en français et en anglais, aucune erreur de console.
- Assemblé sans le module 15, sans les modules 10 et 15, et seul : la tuile et le bilan marchent (vérifié à la main avec un script de sonde, pas dans `test.js`).

## Ce qui ne l'est pas

- Aucun rendu dans un vrai navigateur (consigne : banc sans navigateur) : la pastille en thème sombre, à 390 px, et la lisibilité de la ligne « ± » sous le grand chiffre n'ont pas été vues.
- La formule n'a pas été comparée au texte de G14-2014 ni à ses errata (payants ou non lus) ; la forme (1 + 2/n′) repose sur deux sources secondaires concordantes. L'estimateur ρ = Σ eᵢ·eᵢ₋₁ / Σ eᵢ² est l'estimateur usuel de rang 1, cohérent avec le résumé des errata de 2019 (numérateur et dénominateur inversés dans l'original), dont le texte n'a pas été lu.

## Changements hors du module

- `outillage/ordre-modules.txt` : `idee-16-mesure` inséré juste avant `idee-15-design`.
- `idee-10-accueil/module.js` : quatre lignes protégées par `typeof` — `mvVueEnsemble()` ajoutée à `cQual` (accPage) ; `mvTableau()` ajouté au corps du repli `acc-methode` ; `mvCoutNoeud(x)` dans la cellule « Coût / mois » et `mvGainNoeud(G, true)` dans la cellule « Gain si corrigée » (accTableau).
- `idee-15-design/module.js` : une ligne protégée, `mvGainNoeud(G)` sous le chiffre du gain dans `dsnCarteCorrige` (ligne à part, pour limiter les conflits avec la piste carbone sur « Carbone évité »).
- `coeur.py` (ce module) : un remplacement dans `pageNiveau`, `mvTuile(sr)` avant la tuile « Hors tunnel » (repère unique après les correctifs du module 14).
- `README.md` : une ligne. `labo/scripts/mesure-mv.js` : nouveau script ; `labo/RAPPORT.md` et `lancer.sh` ne sont pas touchés.
- Noms : `mvGainNoeud` / `mvCoutNoeud` rendent les noeuds ; `mvIncertitudeGain` / `mvIncertitudeEpisode` rendent les nombres (le plan appelait directement `mvIncertitudeGain` depuis le module 15 ; je l'ai séparé pour que le test compare des nombres).

## Mode d'emploi

**Français.** Un modèle de référence peut avoir un bon R² et rester trop imprécis pour mesurer une économie. Sur les pages Site et UES, la tuile « ASHRAE G14 » donne, pour le compteur choisi, le CV(RMSE) (l'erreur du modèle rapportée à la consommation moyenne) et le NMBE (son biais), calculés au mois sur les 12 premiers mois complets, et dit si le modèle passe les critères de calage de l'ASHRAE Guideline 14 (CV ≤ 15 %, NMBE entre −5 % et +5 %). La Vue d'ensemble compte les modèles conformes sous « Modèles de référence fiables » et détaille chaque modèle dans « Comment c'est calculé ». Les gains « Si on corrige » et les coûts mensuels des dérives portent une fourchette à 90 % (« ± 4,8 k€ (90 %) ») : c'est l'incertitude due au modèle de référence ; survolez-la pour voir le calcul. Une dérive de quelques semaines a souvent une fourchette aussi large que son coût : elle n'est pas encore mesurable.

**English.** A baseline model can have a good R² and still be too imprecise to measure a saving. On the Site and SEU pages, the “ASHRAE G14” tile gives, for the selected meter, the CV(RMSE) (the model's error relative to mean consumption) and the NMBE (its bias), computed monthly over the first 12 complete months, and says whether the model meets the ASHRAE Guideline 14 calibration criteria (CV ≤ 15%, NMBE between −5% and +5%). The Overview counts compliant models under “Reliable baseline models” and details each model under “How it is computed”. “If it is fixed” gains and the monthly cost of drifts carry a 90% range (“± €4.8k (90%)”): it is the uncertainty due to the baseline model; hover over it to see the calculation. A drift a few weeks old often has a range as wide as its cost: it is not measurable yet.

## À vérifier à l'écran

- Tuile « ASHRAE G14 » : la pastille est lisible en clair et en sombre, le repli « Méthode » ne déborde pas de la tuile à 390 px.
- Carte « Modèles de référence fiables » : la pastille G14 sous la pastille R² ne donne pas l'impression d'une contradiction sans explication (l'infobulle l'explique).
- « Si on corrige » : la ligne « ± … (90 %) » reste discrète sous le grand chiffre vert ; dans le tableau des dérives, sous 640 px (lignes en cartes), les lignes « ± » restent sous leur montant.

## Mois partiels au pas journalier (30 novembre 2026)

Déclencheur : la station d'épuration de Melbourne Est (relevés journaliers sans les week-ends, environ 70 % des jours) était « non calculable » : aucun de ses mois n'avait tous ses jours. Désormais, au pas journalier seulement, un mois pris entre le premier et le dernier mois de la série est gardé s'il porte au moins 60 % de ses jours (`MV.couverture`) ; le réel et la référence sont sommés sur les mêmes jours, la comparaison reste juste. Un mois entamé au début ou à la fin du fichier, et tout mois incomplet au pas hebdomadaire (une semaine manquante sur quatre ou cinq est un vrai trou), restent exclus : les résultats des classeurs hebdomadaires ne changent pas. Le détail le dit : « dont 61 mois partiel(s), 70 % des périodes en moyenne ».

Mise en garde : au pas mensuel, les écarts journaliers se compensent, et même la consommation moyenne seule peut passer les critères de G14 (Melbourne : CV mensuel 8,9 %, conforme, alors que le modèle ne prévoit pas mieux que la moyenne). Quand le verdict de l'intégration est « inutilisable », le détail G14 l'écrit : critères remplis, mais référence pas meilleure que la moyenne.

