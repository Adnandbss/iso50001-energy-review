# Module « Carbone » (idee-17-carbone, préfixe `cb`)

Comptabilité carbone au sens du GHG Protocol : Scope 1 pour les combustibles brûlés sur site, Scope 2 en double déclaration (approche localisation et approche marché), amont et pertes rendus à part (Scope 3, catégorie 3). Les calculs d'origine (`co2De`, `valoDe`) ne changent pas.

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

Garanties d'origine : facteur 0 par défaut pour une garantie d'origine renouvelable. La page web du GHG Protocol sur le Scope 2 (`https://ghgprotocol.org/scope-2-guidance`, lue le 28/11/2026) ne donne ni la double déclaration, ni la hiérarchie de l'approche marché, ni le classement de l'amont et des pertes : elle renvoie au document complet, un PDF que je n'ai pas ouvert (téléchargement). La citation « Scope 2 Guidance (2015), chapitres 6 et 7 » vient du plan de la piste et n'a pas été vérifiée sur une page lisible.

## Non inclus

- **Mix résiduels par pays (AIB, éditions 2024 et 2025)** : les pages web ne donnent que des moyennes européennes ; les valeurs par pays sont dans des images, un PDF ou un classeur xlsx, donc des téléchargements, interdits ici. Aucun mix résiduel par défaut : l'utilisateur peut le saisir par année ; sinon l'approche marché reprend le facteur moyen du réseau, et la page le dit.
- **Intensité carbone de l'électricité par pays (Agence européenne pour l'environnement)** : seulement un graphique en page web.
- **Électricité 2025 décomposée** : la Base Carbone V23.6 n'a pas de fiche 2025 (requête `Nom_attribut_français:*2025*` : aucun résultat). La valeur 0,0461 du facteur de valorisation d'origine (Base Empreinte, 2025) n'est confirmée que par une source secondaire et n'est pas décomposée par poste. Les années 2025 et 2026 prennent la dernière année publiée (2024), et la page l'affiche.
- **Norvège (identifiant 15600, 0,0167 kgCO2e/kWh, « Autre pays du monde »)** : fiche non décomposée (pas de poste combustion, donc pas de Scope 2 séparable de l'amont), source AIE « CO2 emissions from fuel combustion - highlights 2013 », année des données non indiquée (validité « déc-17 »). Non incluse ; pour Drammen, choisir « Autre pays » et saisir ses facteurs.
- **Gaz naturel 2015 (identifiants 26621 et 26627)** : fiche plus ancienne, remplacée par celle de 2022 ; je garde une seule fiche pour le gaz, la même que le facteur de valorisation (0,215 PCS).
