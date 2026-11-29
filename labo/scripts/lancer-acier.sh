#!/bin/bash
# Relance toute la seconde validation (aciérie UCI) : conversion, audit, assemblage de l'outil (sans le modifier), mesures, résumé.
# Usage : ACIER_DONNEES=/chemin/vers/acier labo/scripts/lancer-acier.sh     (par défaut : labo/donnees-brutes/acier)
# Le dossier doit contenir Steel_industry_data.csv (UCI, jeu 851, CC BY 4.0). Durée : environ une minute.
# Aucun appel réseau, bibliothèque standard Python et Node seulement.
set -e
cd "$(dirname "$0")/../.."
export ACIER_DONNEES="${ACIER_DONNEES:-labo/donnees-brutes/acier}"
python3 -I labo/scripts/convertir_acier.py --auto-test > /dev/null
python3 -I labo/scripts/convertir_acier.py
python3 -I labo/scripts/auditer_acier.py
MODULES=$(for m in $(cat outillage/ordre-modules.txt); do [ -f "$m/module.js" ] && echo "$m"; done)
python3 outillage/assembler.py assemble.html $MODULES > /dev/null
node labo/scripts/mesurer_acier.js
node labo/scripts/resumer_acier.js
echo "Résultats : labo/resultats/ACIER.md, labo/resultats/acier_audit.md (détail CSV et JSONL dans labo/resultats/)"
