# Polices de la page d'accueil (module « Vitrine », préfixe vit) : Schibsted Grotesk et Spline Sans Mono, embarquées en base64
# dans la feuille de style, comme Geist dans idee-15. La page reste un seul fichier, sans appel réseau. Aucun calcul, aucun changement du script.
# Fichiers : sous-ensemble latin de Google Fonts (français compris ; € et − inclus, ₂ et → absents, pris à la police du système).
# Licence : SIL Open Font License 1.1, textes dans polices/OFL-schibsted-grotesk.txt et polices/OFL-spline-sans-mono.txt.
import base64 as _b64, inspect as _insp, pathlib as _pl
_POLICES = _pl.Path(_insp.currentframe().f_code.co_filename).resolve().parent / "polices"

def _face(famille, fichier, graisses):
    donnees = _b64.b64encode((_POLICES / fichier).read_bytes()).decode("ascii")
    return ("@font-face { font-family: \"" + famille + "\"; font-style: normal; font-weight: " + graisses + "; font-display: swap; "
            "src: url(data:font/woff2;base64," + donnees + ") format(\"woff2\"); }\n")

def patch_css(css, remplacer):
    return ("/* Schibsted Grotesk : copyright 2023 The Schibsted-Grotesk Project Authors ; Spline Sans Mono : copyright 2022 The Spline Sans Mono Project Authors ; SIL Open Font License 1.1 */\n"
            + _face("Schibsted Grotesk", "schibsted-grotesk-latin.woff2", "400 900") + _face("Spline Sans Mono", "spline-sans-mono-latin.woff2", "300 700") + css)
