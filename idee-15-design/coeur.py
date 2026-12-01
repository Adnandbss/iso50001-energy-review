# Correctifs du coeur portés par le module « Design » (préfixe dsn) : remplacements d'affichage et polices embarquées, aucun calcul.

def patch(js, remplacer):
    # 1. Marque de l'outil (une jauge stylisée, dsnLogo) devant le nom, dans le menu latéral.
    js = remplacer(js, 'h("div", { class: "marque" }, h("div", { class: "nom" }, "Revue énergétique")',
                       'h("div", { class: "marque" }, dsnLogo(), h("div", { class: "nom" }, "Revue énergétique")')
    # 2. La même marque sur l'écran d'accueil, sous un surtitre « ● ISO 50001 · AGENTS ET PRÉVISION ».
    js = remplacer(js, '    h("h1", null, "Revue énergétique"),',
                       '    h("p", { class: "dsn-surtitre" }, "ISO 50001 · ", dsnT("agents et prévision", "agents and forecasting")), h("h1", null, dsnLogo(), h("span", null, "Revue énergétique")),')
    # 3. Grand chiffre des tuiles : l'unité en petit (le texte reste le même, espace compris).
    js = remplacer(js, 'h("div", { class: "val" }, val)', 'h("div", { class: "val" }, dsnUnite(val))')
    # 4. Choix du thème (système, clair, sombre) à côté du choix de langue, dans le menu et sur l'accueil.
    js = remplacer(js, 'h("div", { class: "pied" }, choixLangue(),', 'h("div", { class: "pied" }, h("div", { class: "dsn-reglages" }, choixLangue(), dsnChoixTheme()),')
    js = remplacer(js, '"Ouvrir un projet") : null, choixLangue()),', '"Ouvrir un projet") : null, choixLangue(), dsnChoixTheme()),')
    # 6. Barre du haut au-dessus du titre de chaque page : fichier / page, et date des dernières données (direction « Courbe de charge »).
    js = remplacer(js, 'h("header", { class: "entete" }, h("h1", null, courante[2]))', 'dsnHaut(courante), h("header", { class: "entete" }, h("h1", null, courante[2]))')
    return js

# 5. Polices Schibsted Grotesk et Spline Sans Mono (SIL Open Font License 1.1, textes dans polices/), embarquées en base64 : la page reste un seul fichier,
#    sans appel réseau. Sous-ensemble latin de Google Fonts (français compris ; € et − inclus) ; les rares caractères absents (₂, →) viennent de la police du système.
import base64 as _b64, inspect as _insp, pathlib as _pl
_POLICES = _pl.Path(_insp.currentframe().f_code.co_filename).resolve().parent / "polices"

def _face(famille, fichier, graisses):
    donnees = _b64.b64encode((_POLICES / fichier).read_bytes()).decode("ascii")
    return ("@font-face { font-family: \"" + famille + "\"; font-style: normal; font-weight: " + graisses + "; font-display: swap; "
            "src: url(data:font/woff2;base64," + donnees + ") format(\"woff2\"); }\n")

def patch_css(css, remplacer):
    return ("/* Schibsted Grotesk : copyright 2023 The Schibsted-Grotesk Project Authors ; Spline Sans Mono : copyright 2022 The Spline Sans Mono Project Authors ; SIL Open Font License 1.1 */\n"
            + _face("Schibsted Grotesk", "schibsted-grotesk-latin.woff2", "400 900") + _face("Spline Sans Mono", "spline-sans-mono-latin.woff2", "300 700") + css)
