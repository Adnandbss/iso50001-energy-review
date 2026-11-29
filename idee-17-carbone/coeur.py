# Correctifs du coeur portés par le module Carbone (préfixe cb) : les hypothèses carbone suivent la copie figée.

def patch(js, remplacer):
    # 1. La copie figée emporte les hypothèses carbone de son auteur (null aux valeurs par défaut).
    js = remplacer(js, "grilles: grillesChargees, valo: valoSaisie, langue: LANGUE };",
                   "grilles: grillesChargees, valo: valoSaisie, cb: typeof cbAGarder === \"function\" ? cbAGarder() : null, langue: LANGUE };")
    # 2. À l'ouverture d'une copie figée : ces hypothèses, ou les valeurs par défaut, jamais celles du navigateur qui l'ouvre.
    js = remplacer(js, "if (d.valo && typeof d.valo === \"object\") valoSaisie = d.valo;",
                   "if (d.valo && typeof d.valo === \"object\") valoSaisie = d.valo; if (typeof cbFigee === \"function\") cbFigee(d.cb);")
    return js
