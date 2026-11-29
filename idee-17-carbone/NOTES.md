# Module « Carbone » (idee-17-carbone, préfixe `cb`)

Comptabilité carbone au sens du GHG Protocol : Scope 1 pour les combustibles brûlés sur site, Scope 2 en double déclaration (approche localisation et approche marché), amont et pertes rendus à part (Scope 3, catégorie 3). Les calculs d'origine (`co2De`, `valoDe`) ne changent pas.

Fichiers : `module.js` (43 Ko), `module.css`, `coeur.py` (deux remplacements du cœur, copie figée), `test.js`. Placé avant `idee-15-design` dans `outillage/ordre-modules.txt`.

## Ce que fait le module

- **Vue d'ensemble** : juste après les trois chiffres de tête, une carte « Émissions de gaz à effet de serre (GHG Protocol) » montre côte à côte le **Scope 1** (combustibles), le **Scope 2, approche localisation** et le **Scope 2, approche marché**, sur la même fenêtre que l'écart à la référence (12 derniers mois de données, compteurs de niveau Site). Chaque chiffre porte sa méthode en une ligne ; dessous, l'amont et les pertes (Scope 3, catégorie 3), les avertissements (année de facteur en repli, mix résiduel absent, énergie non classée, total partiel ou incomplet) et un lien « Voir et modifier les hypothèses carbone » (page Dérives, repli des hypothèses ouvert). Dans le tableau « Dérives en cours », la cellule « Coût / mois » montre aussi « x tCO₂e / mois » (`x.co2Mois`, calculé par `co2De`).
- **Revue** : le dossier de faits gagne des faits de type `emissions` (G1, G2…) sur la période de la revue : Scope 1 ; Scope 2 localisation et marché avec le motif de l'approche marché ; amont et pertes ; une phrase par énergie avec ses facteurs et leurs années. La même carte s'affiche juste après la réponse de tête. Le rédacteur de démonstration recopie ces faits dans la section « Consommations » ; le contrôle des nombres les retrouve tous (0 absent de bout en bout).
- **Page Dérives** : sous le coût de chaque ligne, le CO₂e de l'écart de l'épisode (`co2De(ep.energie, ep.ecart)`, le même chiffre que la Veille et la tuile « Surconsommations à traiter »). Dans le repli « Coût et carbone : hypothèses », un bloc « Carbone au sens du GHG Protocol » : pays du site, gaz relevé en PCS ou PCI, par énergie de Scope 2 la part couverte par des garanties d'origine, leur facteur (0 par défaut) et un facteur fournisseur facultatif, puis un repli « Facteurs par année » (localisation pré-remplie avec sa source, ou « dernière valeur publiée (2024) » en repli ; mix résiduel vide par défaut) ; par énergie de Scope 1 le facteur de combustion ; des lignes de rapprochement ; « Rétablir les valeurs carbone par défaut ».
- **Travail gardé** : les hypothèses carbone sont une partie « Hypothèses carbone » du module Continuité (par classeur, dans le fichier projet) et voyagent dans la copie figée. À l'ouverture d'un autre classeur (hors copie figée), celles du classeur quitté sont écrites pour lui par Continuité, puis le module repart des valeurs par défaut (enveloppe de `cntAvantChargement`) ; Continuité reprend ensuite celles du nouveau classeur s'il en a. Le pays et la part de garanties d'un classeur ne passent donc plus à un autre. Elles sont aussi recopiées dans `revue-energetique.cb.reglages` (jamais dans une copie figée), qui ne sert de point de départ que dans un assemblage sans Continuité.
- **Lexique et mode d'emploi** : Scope 1, Scope 2, approche localisation, approche marché, garantie d'origine, mix résiduel ; une section du mode d'emploi après celle de la page Dérives.

## Méthode

- **Frontière du GHG Protocol.** Le Scope 2 ne compte que la combustion à la centrale de l'électricité (ou de la chaleur, de la vapeur) achetée : poste « Combustion à la centrale » de l'ADEME. L'amont des combustibles et les pertes en ligne relèvent du Scope 3, catégorie 3 (activités liées aux combustibles et à l'énergie) : ils sont affichés à part, jamais ajoutés aux Scopes 1 et 2. Le Scope 1 d'un combustible est son poste « Combustion » ; son amont va en Scope 3, catégorie 3.
- **Rapprochement avec le facteur de valorisation.** Les montants en CO₂e d'origine (tuiles, tableaux, projections, Prévision, Veille) gardent `co2De` : un facteur par énergie, amont compris (0,215 kgCO₂e/kWh PCS pour le gaz, 0,0461 pour l'électricité). La page affiche la ligne « Scope 1 0,181 + amont 0,0344 = 0,215 kgCO₂e/kWh (total de la fiche ADEME 37133, 2022, PCS) ; facteur de valorisation des écarts, amont compris : 0,215 ». Pour l'électricité, la même ligne donne la fiche de la dernière année des données (2024 : 0,035 + 0,0131 + 0,0038 = 0,0519) à côté du 0,0461 de valorisation, qui vient d'une autre source (Base Empreinte 2025, citée par le cœur).
- **CO₂e des dérives : une seule convention.** Les tCO₂e affichées à côté des euros d'une dérive (tableau « Dérives en cours », lignes de la page Dérives) sont calculées par `co2De`, comme la tuile « Surconsommations à traiter », la Veille et les fiches : écart × facteur de valorisation, amont compris. Une version précédente y mettait le Scope 1 ou 2 sans l'amont (24 % de moins pour l'électricité, 16 % pour le gaz), ce qui contredisait les autres chiffres de la même dérive et les notes de la page. La carte, la note des hypothèses et le mode d'emploi disent que ces montants ne s'additionnent pas aux Scopes 1 et 2.
- **Facteur daté.** Chaque relevé prend le facteur de l'année civile de sa date ; une année absente de la table prend l'année publiée la plus proche avant elle, sinon la première après, et la page l'écrit (« facteur 2024 (dernière valeur publiée) appliqué à 2025, 2026 »).
- **Approche marché** (hiérarchie du Scope 2 Guidance) : kWh × [g × facteur des garanties + (1 − g) × (facteur fournisseur, sinon mix résiduel saisi pour l'année, sinon facteur moyen du réseau)], g = part couverte. La dernière branche est signalée : « mix résiduel non renseigné : facteur moyen du réseau, qui sous-estime ». Le Scope 1 n'a pas de double déclaration.
- **PCS/PCI.** Le gaz est relevé en PCS par défaut (comme les factures et le facteur de valorisation) ; en PCI, le facteur 0,201 (fiche 37132) s'applique. Le fioul et le propane sont en PCI.
- **Périmètre.** Compteurs de niveau Site de chaque énergie ; à défaut, la somme de ses UES, dite « total partiel ». Mêmes relevés aberrants écartés que la Vue d'ensemble (`periodesAberrantes`). Une énergie ni combustible ni achetée (eau…) est hors des totaux, avec un avertissement.
- **Classement des énergies** par leur nom (français ou anglais) : électricité → Scope 2 ; chaleur, vapeur, réseau de chaleur, heat, steam → Scope 2 sans facteur par défaut ; gaz, gas, natural gas → gaz ; fioul, fuel oil, heating oil, gazole → fioul ; propane, butane, GPL, LPG → propane.
- **Pays.** « France continentale (ADEME) » ou « Autre pays : facteurs à saisir ». Hors de France, aucun facteur de localisation par défaut (total incomplet tant qu'il n'est pas saisi) ; les facteurs de combustion français restent appliqués aux combustibles, avec un avertissement.

## Limites

- **Pas de mix résiduel par défaut** : l'approche marché, sans saisie, reprend le facteur moyen du réseau et sous-estime en général ; la carte et la Revue le disent. C'est la limite principale.
- **Facteurs annuels lissés** : chaque fiche électricité de l'ADEME lisse quatre années (par exemple 2019 à 2022 pour 2023) : ce n'est pas l'intensité réelle de l'année.
- **Pas de fiche 2025** : 2025 et 2026 reprennent 2024. Le 0,0461 de la valorisation (2025) n'est confirmé que par une source secondaire et n'est pas décomposé.
- **Pays limités** à la France continentale ; ailleurs, l'utilisateur saisit ses facteurs.
- **Gaz** : une seule fiche (mix 2022), appliquée à toutes les années, en repli signalé.
- **Garanties d'origine** : une part annuelle unique par énergie, sans appariement temporel ni géographique.
- **Signature du dossier de revue** : les faits G changent la signature (`revSignature`). Un brouillon de revue gardé avant cette version est signalé « dossier modifié » à sa reprise.
- Le Scope 2 de la chaleur ou de la vapeur achetées n'a aucun facteur par défaut.

## Ce qui est testé (`test.js`, 130 vérifications)

- Intégrité de la table (champs, unité, adresse https, date de lecture ; combustion + amont + pertes = total à 1e-3 près pour chaque fiche ; aucun mix résiduel). Sources : poste « Combustion » pour chaque combustible (37133 comprise, jamais « centrale »), « Combustion à la centrale » pour l'électricité, « Transport et distribution » pour les pertes, en français et en anglais.
- Autre pays : « (total incomplet) » après l'amont et les pertes ; garanties d'origine : facteur 0 cité sur la page, sans numéro de chapitre ; repli « Facteurs par année » propre à chaque énergie.
- Par classeur : ouvrir un autre classeur garde les hypothèses du classeur quitté pour lui et repart des valeurs par défaut ; rouvrir le même classeur les rend ; l'ouverture d'une copie figée ne remet rien à zéro.
- Classement (électricité, gaz, fioul, propane, GPL, chaleur, vapeur, eau) ; facteur daté (2023 = 0,0394, repli 2026 → 2024 et 2010 → 2019).
- Calculs sur des séries fabriquées : 1 000 kWh en 2023 + 2 000 kWh en 2024 ; approche marché (100 % de garanties → 0 ; 40 % + résiduel 0,5 → 300 000 kg ; fournisseur 0,03 prioritaire → 18 000 kg ; sans rien → 600 000 × f2023 avec motif) ; bornes de la part, texte et négatif ignorés ; gaz PCS 181 000 kg, PCI 201 000 kg, amont 34 400 kg ; énergie non classée.
- Classeur réel, période entière, recalcul indépendant par année : Scope 1 = 1 761 703,8 kgCO₂e (à 1e-6 près), Scope 2 localisation = kWh 2023 × 0,0394 + kWh 2024 × 0,035.
- CO₂e d'une dérive : écart × facteur de valorisation (électricité et gaz), égal au CO₂e de la Veille (`veiEnjeu`) ; 1 MWh d'électricité par mois → 46 kgCO₂e / mois ; titres « amont compris » ; texte de la carte et de la note des hypothèses sur cette convention.
- Hypothèses : champs avec aria-label, part 40 % → saisie, marché recalculé, clé écrite ; rien d'écrit dans une copie figée ; rétablir ; rendu anglais sans texte français.
- Vue d'ensemble (fr et en) : carte juste après `.acc-trois`, chiffres égaux à `cbBilan` sur la fenêtre de `accBilan`, avertissements, CO₂e par mois sous les euros (= kWh par mois × facteur de valorisation), lien vers les hypothèses. Page Dérives : CO₂e sous les euros de chaque ligne, égal à celui de la Veille.
- Revue (fr et en) : faits G indexés, nombres retrouvés, carte après `.rev-reponse` et sans doublon après `revPeindre()` ; rédaction de démonstration de bout en bout avec 0 nombre absent.
- Continuité : `cbAGarder` nul aux valeurs par défaut, fichier projet, reprise, saisie illisible refusée ; copie figée (texte de `#donnees-figees` produit par `copieFigee`) et ouverture d'une copie avec ou sans hypothèses.
- Lexique, mode d'emploi, toutes les pages en français et en anglais sans « undefined », « NaN » ni « [object » ; site fictif : repli 2024 affiché pour 2025 et 2026.
- Compatibilité : `co2De("Gaz", 1e6) === 215`, `co2De("Electricité", 1e6) === 46,1`, `valoDe("Gaz").fe === 0,215` ; les suites idee-4, idee-5, idee-13 et idee-15 passent sans modification ; aucun appel réseau.

**Non testé** : l'apparence (le faux DOM ne fait pas de mise en page : 390 px et thème sombre non vérifiés à l'écran), le démarrage réel d'une copie figée (le remplacement du cœur est garanti par l'assertion de `coeur.py`, l'ouverture est testée par `cbFigee`), les lecteurs d'écran.

## Changements hors du dossier

- `outillage/ordre-modules.txt` : `idee-17-carbone` avant `idee-15-design`.
- `idee-10-accueil/module.js`, `accTableau`, cellule « Coût / mois » : une ligne, protégée par `typeof cbSousLigneCo2 === "function"`.
- `idee-13-derives/module.js`, ligne d'une dérive, montant : une ligne, protégée par `typeof cbDetailCo2 === "function"`.
- Fonctions réassignées (chaînées, l'original est appelé) : `carteValorisation`, `PAGES_MODULES.ensemble`, `revDossier`, `revPeindre`, `revTexteDemo`, `cntAvantChargement`. Ajouts : `CNT_PARTIES`, `CNT_LEXIQUE` (et le lexique du mode d'emploi recopié), `GUIDE`.
- Cœur (`coeur.py`) : `copieFigee` ajoute `cb` aux données incluses ; le démarrage d'une copie figée appelle `cbFigee(d.cb)`.
- `README.md` : un paragraphe « Carbon accounting (GHG Protocol) » et le nombre de vérifications.

## Points où j'ai tranché

- Branche `piste-3-carbone` (nom donné par l'orchestrateur, au lieu de `piste-3-carbone-ghg` du plan).
- Le poste « Pertes » existe : 0,0394 + 0,0133 + 0,0053 = 0,058 ; il va en Scope 3 avec l'amont.
- Champs carbone en texte avec `inputmode="decimal"` (et non `type="number"`) : la virgule française est acceptée, et les seuls champs « number » de la page restent ceux du cœur (le test de idee-13 les compte).
- Norvège et gaz 2015 non inclus (voir « Non inclus ») ; un repli « Facteurs par année » par énergie de Scope 2.
- Rapprochement avec le total de la fiche (0,215) plutôt que la somme arrondie des postes (0,2154).
- CO₂e des dérives : la convention `co2De` (amont compris) plutôt que le Scope 1 ou 2, pour qu'une même dérive ait un seul chiffre de CO₂e sur toute la page (voir « Méthode »).
- Mémo de `cbBilan` : sa clé ne contient pas les relevés aberrants. Ils ne dépendent d'aucun réglage de l'utilisateur : `periodesAberrantes` ne lit que `sr.conso` et `sr.ref`, fixés au chargement du classeur, et le mémo est vidé à chaque chargement (et quand le modèle change).
- Une fois, sur une machine chargée par d'autres agents, la série idee-12 a compté un échec qui a disparu à la relance (aucun changement entre les deux) : probablement une attente minutée de son test.

## Mode d'emploi

**Français.** La Vue d'ensemble et la Revue montrent côte à côte trois chiffres : le Scope 1 (combustibles brûlés sur site), le Scope 2 selon l'approche localisation (facteur moyen du réseau du pays, année par année) et le Scope 2 selon l'approche marché (garanties d'origine, facteur du fournisseur, sinon mix résiduel). L'amont des combustibles et les pertes en ligne sont donnés à part (Scope 3, catégorie 3). Les facteurs viennent de la Base Carbone de l'ADEME, avec leur identifiant et leur année ; une année non publiée prend la dernière valeur publiée, et la page le dit. Les hypothèses se règlent sur la page Dérives, dans « Coût et carbone : hypothèses ». Sans mix résiduel saisi, l'approche marché reprend le facteur moyen du réseau, qui sous-estime, et la page le signale.

**English.** The Overview and the Review show three figures side by side: Scope 1 (fuels burnt on site), Scope 2 under the location-based method (the country's grid average factor, year by year) and Scope 2 under the market-based method (guarantees of origin, supplier factor, otherwise residual mix). Fuel upstream and grid losses are given separately (Scope 3, category 3). The factors come from ADEME's Base Carbone, with their identifier and year; a year not yet published takes the latest published value, and the page says so. The assumptions are set on the Drifts page, under “Cost and carbon: assumptions”. Without a residual mix, the market-based figure falls back on the grid average factor, which understates, and the page flags it.

## À vérifier à l'écran

- Vue d'ensemble à 390 px : les trois chiffres passent l'un sous l'autre, rien ne déborde ; thème sombre lisible (fond `--creux`, bandeau d'avertissements).
- Page Dérives, repli « Coût et carbone : hypothèses » : la table « Facteurs par année » défile dans son cadre sur téléphone ; saisir « 40 » dans la part des garanties change aussitôt le Scope 2 marché de la Vue d'ensemble.
- Revue : la carte sous la réponse de tête, et les faits G dans « Voir les faits du dossier ».
- Site fictif : avertissement « facteur 2024 (dernière valeur publiée) appliqué à 2025, 2026 ».

## Sources

Toutes les valeurs viennent de la Base Carbone de l'ADEME, version V23.6 (données ouvertes, Licence Ouverte), lues le 28/11/2026 par son API publique, sans clé : `https://data.ademe.fr/data-fair/api/v1/datasets/base-carboner/lines`. La version est celle qu'annonce la fiche du jeu de données (`https://data.ademe.fr/data-fair/api/v1/datasets/base-carboner`, champ `description`). Unité : kgCO2e par kWh (PCS ou PCI pour les combustibles, comme indiqué).

Requête de la table électricité (tous les postes de toutes les années) :
`?qs=Code_de_la_catégorie:"Electricité > Mix réseau électrique > France continentale > Moyen"&size=100`

Requête d'une fiche : `?qs=Identifiant_de_l'élément:<identifiant>` (l'adresse exacte est dans le champ `url` de chaque entrée de `CB_FACTEURS`).

| Énergie | Année des données | Identifiant | Base | Combustion | Amont | Pertes | Total | Remarque de la fiche |
|---|---|---|---|---|---|---|---|---|
| Électricité, mix moyen, consommation, France continentale | 2019 | 28332 | – | 0,0418 | 0,0135 | 0,0054 | 0,0607 | lissage 2015 à 2018 |
| idem | 2020 | 28333 | – | 0,0407 | 0,0138 | 0,0054 | 0,0599 | lissage 2016 à 2019 |
| idem | 2021 | 37091 | – | 0,038 | 0,0138 | 0,00515 | 0,0569 | lissage 2017 à 2020 |
| idem | 2022 | 42513 | – | 0,0338 | 0,0135 | 0,00474 | 0,052 | lissage 2018 à 2021 |
| idem | 2023 | 43273 | – | 0,0394 | 0,0133 | 0,0053 | 0,058 | lissage 2019 à 2022 |
| idem | 2024 | 43642 | – | 0,035 | 0,0131 | 0,0038 | 0,0519 | lissage 2021 à 2024 |
| Gaz naturel - 2022, mix moyen | 2022 | 37133 | PCS | 0,181 | 0,0344 | – | 0,215 | validité 28/02/2025 |
| idem | 2022 | 37132 | PCI | 0,201 | 0,0382 | – | 0,239 | validité 28/02/2025 |
| Fioul domestique | 2017 (validité « déc-17 ») | 14085 | PCI | 0,272 | 0,0527 | – | 0,325 | – |
| Propane | 2017 (validité « déc-17 ») | 13558 | PCI | 0,233 | 0,0382 | – | 0,271 | – |

Les postes électricité sont « Combustion à la centrale », « Amont » (amont des combustibles, amortissement de la centrale, émissions annexes) et « Transport et distribution » (nom du poste : « Pertes »). Pour 2023, 0,0394 + 0,0133 + 0,0053 = 0,058 : l'écart que signalait le plan (0,0527 contre 0,058) venait du poste « Pertes », qu'il n'avait pas lu. Pour 2021, la somme des postes fait 0,05695 contre 0,0569 affiché (arrondi de la fiche).

Pour le fioul et le propane, la fiche ne donne pas d'année de données, seulement une validité « déc-17 » : l'année 2017 de la table est ce millésime, affiché tel quel.

Garanties d'origine : facteur 0 par défaut pour une garantie d'origine renouvelable. La page web du GHG Protocol sur le Scope 2 (`https://ghgprotocol.org/scope-2-guidance`, lue le 28/11/2026) ne donne ni la double déclaration, ni la hiérarchie de l'approche marché, ni le classement de l'amont et des pertes : elle renvoie au document complet, un PDF que je n'ai pas ouvert (téléchargement). Les numéros de chapitre que donnait le plan de la piste n'ont pas pu être vérifiés sur une page lisible : la citation n'en donne plus (« GHG Protocol, Scope 2 Guidance (2015), approche marché : certificats d'origine renouvelable »). Elle est affichée sur la page, à côté du facteur 0 par défaut, dans les hypothèses carbone.

## Non inclus

- **Mix résiduels par pays (AIB, éditions 2024 et 2025)** : les pages web ne donnent que des moyennes européennes ; les valeurs par pays sont dans des images, un PDF ou un classeur xlsx, donc des téléchargements, interdits ici. Aucun mix résiduel par défaut : l'utilisateur peut le saisir par année ; sinon l'approche marché reprend le facteur moyen du réseau, et la page le dit.
- **Intensité carbone de l'électricité par pays (Agence européenne pour l'environnement)** : seulement un graphique en page web.
- **Électricité 2025 décomposée** : la Base Carbone V23.6 n'a pas de fiche 2025 (requête `Nom_attribut_français:*2025*` : aucun résultat). La valeur 0,0461 du facteur de valorisation d'origine (Base Empreinte, 2025) n'est confirmée que par une source secondaire et n'est pas décomposée par poste. Les années 2025 et 2026 prennent la dernière année publiée (2024), et la page l'affiche.
- **Norvège (identifiant 15600, 0,0167 kgCO2e/kWh, « Autre pays du monde »)** : fiche non décomposée (pas de poste combustion, donc pas de Scope 2 séparable de l'amont), source AIE « CO2 emissions from fuel combustion - highlights 2013 », année des données non indiquée (validité « déc-17 »). Non incluse ; pour Drammen, choisir « Autre pays » et saisir ses facteurs.
- **Gaz naturel 2015 (identifiants 26621 et 26627)** : fiche plus ancienne, remplacée par celle de 2022 ; je garde une seule fiche pour le gaz, la même que le facteur de valorisation (0,215 PCS).
