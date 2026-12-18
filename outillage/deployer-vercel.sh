#!/bin/bash
# Prépare le dossier de déploiement Vercel : la page publiée (docs/) et le relais Gemini (relais/), rien d'autre.
# Le CLI Vercel envoie tout le dossier courant sans tenir compte de .gitignore : on ne déploie donc jamais depuis le dépôt,
# qui contient des données locales (laboratoire) qui ne doivent pas quitter le poste.
# Usage : outillage/deployer-vercel.sh [dossier de déploiement]     (par défaut : ../vercel-energy-review, à côté du dépôt)
# Le script ne met rien en ligne : il affiche la commande à lancer ensuite.
# Il remplace le contenu du dossier visé : il refuse donc le dépôt, tout dossier du dépôt ou qui le contient,
# et tout dossier non vide qu'il n'a pas préparé lui-même (repère .dossier-de-deploiement) ou qui n'est pas relié à Vercel (.vercel/).
set -e
cd "$(dirname "$0")/.."
DEPOT="$(pwd -P)"
CIBLE="${1:-../vercel-energy-review}"
mkdir -p "$CIBLE"
D="$(cd "$CIBLE" && pwd -P)"
case "$D/" in "$DEPOT/"*) echo "Refus : $D est le dépôt ou un de ses dossiers. Le dossier de déploiement doit être hors du dépôt." >&2; exit 2;; esac
case "$DEPOT/" in "$D/"*) echo "Refus : $D contient le dépôt." >&2; exit 2;; esac
if [ -n "$(ls -A "$D")" ] && [ ! -f "$D/.dossier-de-deploiement" ] && [ ! -f "$D/.vercel/project.json" ]; then
  echo "Refus : $D n'est pas vide et n'a pas été préparé par ce script (ni repère .dossier-de-deploiement, ni .vercel/)." >&2; exit 2
fi
echo "Dossier de déploiement de la revue énergétique : son contenu est remplacé à chaque préparation." > "$D/.dossier-de-deploiement"
rsync -a --delete --exclude .vercel --exclude .gitignore --exclude .vercelignore --exclude '.env*' --exclude .dossier-de-deploiement docs/ "$D"/
rsync -a --delete relais/api "$D"/
cp relais/package.json relais/vercel.json "$D"/
printf '%s\n' '# seuls les fichiers de la page et du relais partent en ligne' '.env*' '.gitignore' '.nojekyll' '.dossier-de-deploiement' > "$D/.vercelignore"
echo "Dossier de déploiement prêt : $D"
(cd "$D" && find . -type f -not -path './.vercel/*' -not -name '.env*' | sort | sed 's/^/  /')
echo "Pour mettre en ligne : cd \"$D\" && vercel deploy --prod"
