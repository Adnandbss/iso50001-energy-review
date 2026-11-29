# Correctif du coeur porté par le module « Mesure et vérification » (préfixe mv) : une tuile de plus sur les pages Site et UES.
# Aucun calcul ne change. La tuile « ASHRAE G14 » (CV(RMSE), NMBE, pastille conforme / non conforme) se place après « R² du modèle »,
# avant « Hors tunnel ». Le repère est unique après les correctifs du module 14 ; remplacer() lève une erreur sinon.

def patch(js, remplacer):
    return remplacer(js, '    bande ? tuile("Hors tunnel"', '    typeof mvTuile === "function" ? mvTuile(sr) : null,\n    bande ? tuile("Hors tunnel"')
