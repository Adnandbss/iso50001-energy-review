#!/bin/bash
# Prépare le dossier de déploiement Vercel : la page publiée (docs/) et le relais Gemini (relais/), rien d'autre.
# Le CLI Vercel envoie tout le dossier courant sans tenir compte de .gitignore : on ne déploie donc jamais depuis le dépôt,
# qui contient des données locales (laboratoire) qui ne doivent pas quitter le poste.
# Usage : outillage/deployer-vercel.sh [dossier de déploiement]     (par défaut : ../vercel-energy-review, à côté du dépôt)
# Le script ne met rien en ligne : il affiche la commande à lancer ensuite.
#
# Il remplace le contenu du dossier visé. Il refuse donc, avant de créer ou d'effacer quoi que ce soit :
#   - un dossier qui est dans un dépôt git, quel qu'il soit, ou qui contient ce dépôt ;
#   - un dossier non vide qui ne porte pas son repère .dossier-de-deploiement (posé à la première préparation).
# Les dossiers sont comparés par leur identité sur le disque (-ef), pas par leur nom : casse, liens et « .. » ne trompent pas la garde.
set -e
cd "$(dirname "$0")/.."
DEPOT="$(pwd -P)"
CIBLE="${1:-../vercel-energy-review}"
refus() { echo "Refus : $1" >&2; exit 2; }
case "$CIBLE" in -*) refus "le dossier de déploiement ne peut pas commencer par un tiret.";; esac

# Premier dossier existant sur le chemin visé : c'est lui qu'on examine tant que rien n'est créé.
EXISTANT="$CIBLE"
while [ ! -d "$EXISTANT" ]; do
  [ -e "$EXISTANT" ] && refus "$EXISTANT existe et n'est pas un dossier."
  EXISTANT="$(dirname -- "$EXISTANT")"
done
git -C "$EXISTANT" rev-parse --is-inside-work-tree >/dev/null 2>&1 && refus "$CIBLE est dans un dépôt git. Le dossier de déploiement doit être hors de tout dépôt."
if [ -d "$CIBLE" ]; then
  A="$DEPOT"                                                                # la cible ne doit être ni le dépôt, ni un de ses dossiers parents
  while :; do
    [ "$A" -ef "$CIBLE" ] && refus "$CIBLE est le dépôt ou le contient."
    [ "$A" = "/" ] && break
    A="$(dirname -- "$A")"
  done
  if [ -n "$(ls -A -- "$CIBLE")" ] && [ ! -f "$CIBLE/.dossier-de-deploiement" ]; then
    refus "$CIBLE n'est pas vide et ne porte pas le repère .dossier-de-deploiement : ce script ne l'a pas préparé."
  fi
fi

mkdir -p -- "$CIBLE"
D="$(cd -- "$CIBLE" && pwd -P)"
echo "Dossier de déploiement de la revue énergétique : son contenu est remplacé à chaque préparation." > "$D/.dossier-de-deploiement"
rsync -a --delete --exclude .vercel --exclude .gitignore --exclude .vercelignore --exclude '.env*' --exclude .dossier-de-deploiement docs/ "$D"/
rsync -a --delete relais/api "$D"/
cp relais/package.json relais/vercel.json "$D"/
printf '%s\n' '# seuls les fichiers de la page et du relais partent en ligne' '.env*' '.gitignore' '.nojekyll' '.dossier-de-deploiement' > "$D/.vercelignore"
echo "Dossier de déploiement prêt : $D"
(cd "$D" && find . -type f -not -path './.vercel/*' -not -name '.env*' | sort | sed 's/^/  /')
echo "Pour mettre en ligne : cd \"$D\" && vercel deploy --prod"
