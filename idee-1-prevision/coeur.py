# Correctif du coeur porté par le module « Prévision » (préfixe prev).
# Un relevé aberrant (periodesAberrantes : écart à la référence de plus de 10 fois la référence et la consommation habituelle) est une
# erreur de relevé, pas une dérive : la détection le traite comme une période sans donnée, comme la Vue d'ensemble et la Prévision.
# Sans cela, une erreur d'unité dans les dernières semaines devient « une surconsommation en cours » de plusieurs millions d'euros.

def patch(js, remplacer):
    js = remplacer(js, "  const reel = agreger(sr.conso, S), ref = agreger(sr.ref, S);",
                       "  const ab = typeof periodesAberrantes === \"function\" ? periodesAberrantes(sr) : null, sans = v => ab && ab.size ? v.map((x, j) => ab.has(j) ? null : x) : v;   // erreurs de relevé : sans donnée\n"
                       "  const reel = agreger(sans(sr.conso), S), ref = agreger(sans(sr.ref), S);")
    return js
