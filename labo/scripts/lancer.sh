#!/bin/bash
# Relance tout le laboratoire Drammen : conversion, assemblage de l'outil (sans le modifier), mesures, résumé, défauts.
# Usage : DRAMMEN_DONNEES=/chemin/vers/drammen labo/scripts/lancer.sh     (par défaut : labo/donnees-brutes/drammen)
# Durée : 5 à 10 minutes sur 8 cœurs. Aucun appel réseau, bibliothèque standard Python et Node seulement.
set -e
cd "$(dirname "$0")/../.."
python3 labo/scripts/convertir.py
MODULES=$(for m in $(cat outillage/ordre-modules.txt); do [ -f "$m/module.js" ] && echo "$m"; done)
python3 outillage/assembler.py assemble.html $MODULES > /dev/null
node labo/scripts/mesurer.js
node labo/scripts/resumer.js
node labo/scripts/defauts.js > /dev/null
echo "Résultats : labo/resultats/RESUME.md, labo/resultats/DEFAUTS.md (détail CSV dans labo/resultats/)"
