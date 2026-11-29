# Correctifs du coeur portés par le module « Accueil » (préfixe acc). Deux remplacements, sur l'écran d'accueil seulement (le second ajoute aussi le bouton « Ouvrir un projet »).

def patch(js, remplacer):
    # 1. Le bouton « Essayer avec un site fictif » se place au-dessus du choix de fichier (ACCUEIL_MODULES ne pose ses noeuds qu'en dessous).
    js = remplacer(js, '    h("p", null, "Déposez ici le classeur Excel de la revue (SER PBI), ou choisissez-le."),',
                       '    accAccueil(),\n    h("p", null, typeof itgDepuisFichier === "function" ? "Déposez ici le classeur de la revue (SER PBI) ou un export de compteurs (Excel, CSV ou TXT), ou choisissez-le." : "Déposez ici le classeur Excel de la revue (SER PBI), ou choisissez-le."),')
    #    Avec le module Intégration (idee-6), la phrase et le bouton annoncent aussi les CSV et TXT, qu'il reçoit.
    # 2. Un seul bouton principal sur l'accueil : le choix du classeur devient secondaire.
    #    À côté, « Ouvrir un projet » (fichier .json du module Continuité), si ce module est là.
    js = remplacer(js, 'h("button", { class: "btn principal", onclick: () => selecteur.click() }, "Choisir le classeur Excel")',
                       'h("button", { class: "btn", onclick: () => selecteur.click() }, typeof itgDepuisFichier === "function" ? "Choisir un fichier" : "Choisir le classeur Excel"), typeof cntChoisirProjet === "function" ? h("button", { class: "btn", onclick: () => cntChoisirProjet() }, "Ouvrir un projet") : null')
    return js
