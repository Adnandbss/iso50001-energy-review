#!/bin/bash
# Tests de bout en bout dans Chrome sans fenêtre. Usage : bash outillage/e2e/lancer.sh [dossier revue]
# Assemble la page avec les mêmes modules que tout-tester.sh, vérifie la syntaxe des scripts, lance le témoin puis le parcours.
# S'arrête au premier échec avec le code de l'étape qui échoue (2 : Chrome ou Node 22+ introuvable).
cd "${1:-$(dirname "$0")/../..}" || exit 2
MODULES=$(for m in $(cat outillage/ordre-modules.txt); do [ -f "$m/module.js" ] && echo "$m"; done)   # les modules absents de cette branche sont ignorés
python3 outillage/assembler.py assemble.html $MODULES > /dev/null || { echo "ÉCHEC DE L'ASSEMBLAGE"; exit 1; }
node --check assemble.js || { echo "ÉCHEC DE SYNTAXE"; exit 1; }
for f in outillage/e2e/cdp.mjs outillage/e2e/inspection.js outillage/e2e/temoin.mjs outillage/e2e/parcours.mjs; do
  node --check "$f" || { echo "ÉCHEC DE SYNTAXE : $f"; exit 1; }
done
echo "— témoin (le banc détecte-t-il les défauts plantés ?)"
node outillage/e2e/temoin.mjs || { c=$?; echo "ÉCHEC DU TÉMOIN"; exit $c; }
echo "— parcours de la page assemblée"
node outillage/e2e/parcours.mjs assemble.html || { c=$?; echo "ÉCHEC DU PARCOURS"; exit $c; }
