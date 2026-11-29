# Remplacement du coeur porté par le module idee-18-meteo (degrés-jours automatiques).
# La phrase de confidentialité (posée par l'assembleur, CONFID_APRES) apparaît deux fois dans le coeur : dans PAIRES et sur l'écran d'accueil.
# On y ajoute l'exception Open-Meteo. La traduction anglaise de la phrase complète est dans module.js (ajouterTraductions).

FIN = "l'intégration d'un fichier envoie les intitulés des colonnes et quelques valeurs."
AJOUT = (" Hors IA, et après un accord donné sur la page Intégration : la recherche de degrés-jours envoie à Open-Meteo"
         " le nom de ville ou les coordonnées que vous saisissez et les dates de début et de fin, rien du fichier.")

def patch(js, remplacer):
    n = js.count(FIN)
    assert n == 2, "phrase de confidentialité : %d occurrence(s) au lieu de 2 (CONFID_APRES a changé ?)" % n
    return js.replace(FIN, FIN + AJOUT)
