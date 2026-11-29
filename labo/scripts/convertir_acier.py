"""Convertit le jeu UCI « Steel Industry Energy Consumption » (relevés au quart d'heure, 2018) en fichiers au format de l'outil.

Source : UCI Machine Learning Repository, jeu 851, DOI 10.24432/C52G8C, licence CC BY 4.0. Les données brutes ne sont jamais
copiées dans le dépôt : leur emplacement vient de la variable ACIER_DONNEES (par défaut labo/donnees-brutes/acier, ignoré par git).

Sorties (labo/resultats/, ignorées par git) :
- acier_jour.csv : un jour par ligne, au format de l'outil (en-têtes en français, séparateur « ; ») ;
- acier_jour_complet.csv : les mêmes jours avec toutes les colonnes d'origine agrégées sous leur nom (pour voir ce que les règles
  de l'intégration proposent à une personne qui convertirait sans réfléchir) ;
- acier_semaine.csv : semaines ISO complètes, seulement pour justifier le choix de la granularité.
Aucune valeur n'est corrigée à la conversion.

Usage : python3 -I labo/scripts/convertir_acier.py            (conversion)
        python3 -I labo/scripts/convertir_acier.py --auto-test  (jeu synthétique en mémoire, sans fichier)
Bibliothèque standard seulement.
"""
import collections, csv, datetime, os, pathlib, sys

ICI = pathlib.Path(__file__).resolve().parent
LABO = ICI.parent
SOURCE = pathlib.Path(os.environ.get("ACIER_DONNEES", LABO / "donnees-brutes" / "acier"))
SORTIE = LABO / "resultats"
FICHIER = "Steel_industry_data.csv"
QUARTS = 96

# Jours fériés de Corée du Sud en 2018. Sources lues le 28 novembre 2026 :
#   https://www.officeholidays.com/countries/south-korea/2018
#   https://www.timeanddate.com/holidays/south-korea/2018
# Les deux sources s'accordent sur toutes les dates ci-dessous, sauf le 15 février (veille de Seollal, donné par officeholidays,
# absent de la table de timeanddate). Le 18 février (dimanche), donné par officeholidays seulement, est laissé de côté : un dimanche
# est déjà repéré par le facteur « Dimanche ». Le 5 mai (Children's Day) tombe un samedi ; le 7 mai est le jour de remplacement.
# Le 1er mai (fête du travail) est un jour chômé pour les salariés du privé : les deux sources le listent.
FERIES_2018 = {
    "2018-01-01": "Nouvel an",
    "2018-02-15": "Seollal (veille)", "2018-02-16": "Seollal", "2018-02-17": "Seollal (lendemain)",
    "2018-03-01": "Mouvement du 1er mars",
    "2018-05-01": "Fête du travail",
    "2018-05-05": "Fête des enfants", "2018-05-07": "Fête des enfants (remplacement)",
    "2018-05-22": "Anniversaire de Bouddha",
    "2018-06-06": "Jour du souvenir",
    "2018-06-13": "Élections locales",
    "2018-08-15": "Libération",
    "2018-09-23": "Chuseok (veille)", "2018-09-24": "Chuseok", "2018-09-25": "Chuseok (lendemain)", "2018-09-26": "Chuseok (remplacement)",
    "2018-10-03": "Fondation nationale",
    "2018-10-09": "Jour du hangeul",
    "2018-12-25": "Noël",
}

COLS_SOMME = ["Usage_kWh", "Lagging_Current_Reactive.Power_kVarh", "Leading_Current_Reactive_Power_kVarh", "CO2(tCO2)"]
COLS_MOYENNE = ["Lagging_Current_Power_Factor", "Leading_Current_Power_Factor", "NSM"]
TYPES = {"Maximum_Load": "max", "Medium_Load": "moy", "Light_Load": "leger"}


def lire(chemin):
    """Lignes du CSV d'origine (BOM éventuel retiré), en dictionnaires de chaînes."""
    with open(chemin, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


def horodatage(s):
    return datetime.datetime.strptime(s.strip(), "%d/%m/%Y %H:%M")


def convention(lignes):
    """Tranche la convention d'horodatage sur les données. Renvoie (code, explication, comptes par date).
    « jour » : chaque date porte exactement 96 lignes, y compris « jj/mm/aaaa 00:00 » : 00:00 vaut 24:00 du même jour.
    « fin » : la première date a 95 lignes et la dernière une seule : les horodatages sont des fins de période, décalées de −15 min."""
    comptes = collections.Counter(l["date"].strip()[:10] for l in lignes)
    dates = sorted(comptes, key=lambda d: datetime.datetime.strptime(d, "%d/%m/%Y"))
    valeurs = [comptes[d] for d in dates]
    if all(v == QUARTS for v in valeurs):
        return "jour", "%d dates de %d lignes exactement, « 00:00 » compris : 00:00 = 24:00 du même jour, regroupement par la date telle quelle" % (len(dates), QUARTS), comptes
    if len(valeurs) >= 2 and valeurs[0] == QUARTS - 1 and valeurs[-1] == 1 and all(v == QUARTS for v in valeurs[1:-1]):
        return "fin", "première date de 95 lignes, dernière d'une seule : horodatages de fin de période, décalés de −15 min avant regroupement", comptes
    raise SystemExit("Convention d'horodatage indécidable : comptes par date %s" % dict(collections.Counter(valeurs)))


def cle_jour(l, conv):
    t = horodatage(l["date"])
    if conv == "fin":
        t -= datetime.timedelta(minutes=15)
        return t.date()
    return datetime.datetime.strptime(l["date"].strip()[:10], "%d/%m/%Y").date()


def regrouper(lignes, conv):
    """Jours -> sommes, moyennes, quarts d'heure par type de charge, statut de semaine. Chaque jour doit avoir 96 quarts d'heure."""
    jours = collections.OrderedDict()
    for l in lignes:
        d = cle_jour(l, conv)
        j = jours.get(d)
        if j is None:
            j = jours[d] = {"n": 0, "somme": {c: 0.0 for c in COLS_SOMME}, "moy": {c: 0.0 for c in COLS_MOYENNE}, "types": collections.Counter(), "statut": collections.Counter(), "jour": collections.Counter()}
        j["n"] += 1
        for c in COLS_SOMME:
            j["somme"][c] += float(l[c])
        for c in COLS_MOYENNE:
            j["moy"][c] += float(l[c])
        j["types"][TYPES[l["Load_Type"]]] += 1
        j["statut"][l["WeekStatus"]] += 1
        j["jour"][l["Day_of_week"]] += 1
    jours = collections.OrderedDict(sorted(jours.items()))
    for d, j in jours.items():
        if j["n"] != QUARTS:
            raise SystemExit("Le jour %s a %d quarts d'heure au lieu de %d : conversion arrêtée" % (d, j["n"], QUARTS))
        for c in COLS_MOYENNE:
            j["moy"][c] /= j["n"]
        j["heures"] = {k: j["types"][k] / 4 for k in TYPES.values()}
        j["semaine"] = j["statut"].most_common(1)[0][0]
        j["nom_jour"] = j["jour"].most_common(1)[0][0]
    return jours


def ecrire(chemin, tetes, lignes):
    with open(chemin, "w", newline="", encoding="utf-8") as o:
        w = csv.writer(o, delimiter=";")
        w.writerow(tetes)
        for r in lignes:
            w.writerow(["" if v is None else v for v in r])


def nombre(v, dec=6):
    r = round(v, dec)
    return int(r) if r == int(r) else r


def convertir():
    chemin = SOURCE / FICHIER
    if not chemin.is_file():
        sys.exit("Données introuvables : %s (réglez ACIER_DONNEES)" % chemin)
    lignes = lire(chemin)
    conv, pourquoi, comptes = convention(lignes)
    jours = regrouper(lignes, conv)
    brut = sum(float(l["Usage_kWh"]) for l in lignes)
    total = sum(j["somme"]["Usage_kWh"] for j in jours.values())
    if abs(brut - total) > 1e-6:
        sys.exit("Conservation non respectée : %.6f kWh au quart d'heure, %.6f kWh au jour" % (brut, total))
    weekend = sum(1 for j in jours.values() if j["semaine"] == "Weekend")
    melange = sum(1 for j in jours.values() if len(j["statut"]) > 1)
    print("Lignes lues : %d ; dates : %d ; convention : %s" % (len(lignes), len(comptes), pourquoi))
    print("Jours : %d de %d quarts d'heure ; Σ Usage_kWh = %.2f kWh (quart d'heure) = %.2f kWh (jour) ; jours WeekStatus=Weekend : %d ; jours au statut mélangé : %d"
          % (len(jours), QUARTS, brut, total, weekend, melange))
    SORTIE.mkdir(exist_ok=True)
    iso = lambda d: d.isoformat()
    ecrire(SORTIE / "acier_jour.csv",
           ["Date", "Consommation (kWh)", "Semaine ouvrée", "Férié", "Dimanche", "Heures charge maximale (h)", "Heures charge moyenne (h)"],
           [[iso(d), nombre(j["somme"]["Usage_kWh"]), 1 if j["semaine"] == "Weekday" else 0, 1 if iso(d) in FERIES_2018 else 0,
             1 if d.weekday() == 6 else 0, nombre(j["heures"]["max"]), nombre(j["heures"]["moy"])] for d, j in jours.items()])
    ecrire(SORTIE / "acier_jour_complet.csv", ["date"] + COLS_SOMME + COLS_MOYENNE + ["WeekStatus", "Day_of_week"],
           [[iso(d)] + [nombre(j["somme"][c]) for c in COLS_SOMME] + [nombre(j["moy"][c]) for c in COLS_MOYENNE] + [j["semaine"], j["nom_jour"]] for d, j in jours.items()])
    # semaines ISO complètes (7 jours), pour la justification de la granularité seulement
    sem = collections.OrderedDict()
    for d, j in jours.items():
        lundi = d - datetime.timedelta(days=d.weekday())
        sem.setdefault(lundi, []).append((d, j))
    lignes_sem = []
    for lundi, l in sem.items():
        if len(l) < 7:
            continue
        lignes_sem.append([iso(lundi), nombre(sum(j["somme"]["Usage_kWh"] for d, j in l)), sum(1 for d, j in l if j["semaine"] == "Weekday"),
                           sum(1 for d, j in l if iso(d) in FERIES_2018), sum(1 for d, j in l if j["semaine"] == "Weekday" and iso(d) not in FERIES_2018)])
    ecrire(SORTIE / "acier_semaine.csv", ["Semaine", "Consommation (kWh)", "Jours de semaine", "Fériés", "Jours ouvrés hors fériés"], lignes_sem)
    print("Écrit : acier_jour.csv (%d jours), acier_jour_complet.csv, acier_semaine.csv (%d semaines ISO complètes) -> %s" % (len(jours), len(lignes_sem), SORTIE))


def auto_test():
    """Jeu synthétique : 2 jours × 96 quarts d'heure, valeurs connues, dans les deux conventions."""
    echecs = []
    def verifier(ok, msg):
        print(("ok    " if ok else "ÉCHEC ") + msg)
        if not ok:
            echecs.append(msg)
    def ligne(t, k, horo):
        u = 1 + k * 0.25  # quart d'heure k du jour (0..95) : 1, 1,25, 1,5…
        typ = "Maximum_Load" if 40 <= k < 64 else "Medium_Load" if 36 <= k < 72 else "Light_Load"
        return {"date": horo.strftime("%d/%m/%Y %H:%M"), "Usage_kWh": repr(u), "Lagging_Current_Reactive.Power_kVarh": "1", "Leading_Current_Reactive_Power_kVarh": "0",
                "CO2(tCO2)": "0", "Lagging_Current_Power_Factor": "80", "Leading_Current_Power_Factor": "100", "NSM": str((k + 1) * 900 % 86400),
                "WeekStatus": "Weekday", "Day_of_week": t.strftime("%A"), "Load_Type": typ}
    j0 = datetime.datetime(2018, 1, 1)
    attendu = sum(1 + k * 0.25 for k in range(QUARTS))
    # convention « 00:00 = fin du jour » : fins de période 00:15 … 24:00, cette dernière écrite « même date 00:00 »
    A = []
    for jour in range(2):
        t = j0 + datetime.timedelta(days=jour)
        for k in range(QUARTS):
            fin = t + datetime.timedelta(minutes=15 * (k + 1))
            horo = t if k == QUARTS - 1 else fin
            A.append(ligne(t, k, horo))
    # convention « fin de période » : la 96e fin de période est datée du lendemain 00:00
    B = []
    for jour in range(2):
        t = j0 + datetime.timedelta(days=jour)
        for k in range(QUARTS):
            B.append(ligne(t, k, t + datetime.timedelta(minutes=15 * (k + 1))))
    for nom, L, code in (("00:00 = fin du jour", A, "jour"), ("fin de période", B, "fin")):
        conv, pourquoi, comptes = convention(L)
        verifier(conv == code, "%s : convention reconnue (%s)" % (nom, conv))
        J = regrouper(L, conv)
        verifier(list(J) == [datetime.date(2018, 1, 1), datetime.date(2018, 1, 2)], "%s : 2 jours complets" % nom)
        verifier(all(j["n"] == QUARTS for j in J.values()), "%s : 96 quarts d'heure par jour" % nom)
        verifier(all(abs(j["somme"]["Usage_kWh"] - attendu) <= 1e-9 for j in J.values()), "%s : somme exacte par jour (%.2f kWh)" % (nom, attendu))
        verifier(abs(sum(j["somme"]["Usage_kWh"] for j in J.values()) - sum(float(l["Usage_kWh"]) for l in L)) <= 1e-9, "%s : Σ jours = Σ quarts d'heure" % nom)
        verifier(all(j["heures"] == {"max": 6.0, "moy": 3.0, "leger": 15.0} for j in J.values()), "%s : heures par type de charge = nombre ÷ 4 (6 + 3 + 15 = 24 h)" % nom)
    # une convention mal choisie décalerait un quart d'heure : le regroupement « par date » de B donne 95 + 96 + 1 lignes, refusé
    try:
        regrouper(B, "jour")
        verifier(False, "mauvaise convention refusée")
    except SystemExit:
        verifier(True, "mauvaise convention refusée (jour incomplet)")
    print("%d échec(s)" % len(echecs))
    sys.exit(1 if echecs else 0)


if __name__ == "__main__":
    auto_test() if "--auto-test" in sys.argv else convertir()
