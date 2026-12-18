#!/bin/bash
# Prépare le dossier de déploiement Vercel : la page publiée (docs/) et le relais Gemini (relais/), rien d'autre.
# Le CLI Vercel envoie tout le dossier courant sans tenir compte de .gitignore : on ne déploie donc jamais depuis le dépôt,
# qui contient des données locales (laboratoire) qui ne doivent pas quitter le poste.
# Usage : outillage/deployer-vercel.sh [dossier de déploiement]     (par défaut : ../vercel-energy-review, à côté du dépôt)
# Le script ne met rien en ligne : il affiche la commande à lancer ensuite.
set -e
cd "$(dirname "$0")/.."
D="${1:-../vercel-energy-review}"
mkdir -p "$D"
rsync -a --delete --exclude .vercel --exclude .gitignore --exclude .vercelignore --exclude '.env*' docs/ "$D"/
rsync -a --delete relais/api "$D"/
cp relais/package.json relais/vercel.json "$D"/
printf '%s\n' '# seuls les fichiers de la page et du relais partent en ligne' '.env*' '.gitignore' '.nojekyll' > "$D/.vercelignore"
echo "Dossier de déploiement prêt : $(cd "$D" && pwd)"
(cd "$D" && find . -type f -not -path './.vercel/*' -not -name '.env*' | sort | sed 's/^/  /')
echo "Pour mettre en ligne : cd \"$(cd "$D" && pwd)\" && vercel deploy --prod"
