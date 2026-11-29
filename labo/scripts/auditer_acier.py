"""Audit des facteurs candidats de l'aciérie UCI : type de charge, calendrier, colonnes dérivées de la consommation, granularité.

Lit les données brutes (ACIER_DONNEES, comme convertir_acier.py) et écrit labo/resultats/acier_audit.md (versionné). Chaque chiffre
du fichier est calculé ici ; rien n'est recopié à la main.
Usage : python3 -I labo/scripts/auditer_acier.py
Bibliothèque standard seulement.
"""
import collections, datetime, hashlib, math, pathlib, statistics, sys

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
from convertir_acier import FERIES_2018, FICHIER, QUARTS, SORTIE, SOURCE, convention, lire, regrouper  # noqa: E402

MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]


def pearson(a, b):
    n = len(a); ma = sum(a) / n; mb = sum(b) / n
    sab = sum((x - ma) * (y - mb) for x, y in zip(a, b)); saa = sum((x - ma) ** 2 for x in a); sbb = sum((y - mb) ** 2 for y in b)
    return sab / math.sqrt(saa * sbb) if saa > 0 and sbb > 0 else float("nan")


def variance(v):
    return statistics.pvariance(v) if len(v) > 1 else 0.0


def r2_simple(y, x):
    r = pearson(y, x)
    return r * r if r == r else 0.0


def fr(v, d=1):
    """Nombre à la française : espace fine pour les milliers, virgule décimale."""
    s = ("{:,.%df}" % d).format(v).replace(",", " ").replace(".", ",")
    return s


def pct(v, d=1):
    return fr(100 * v, d) + " %"


def main():
    chemin = SOURCE / FICHIER
    if not chemin.is_file():
        sys.exit("Données introuvables : %s (réglez ACIER_DONNEES)" % chemin)
    L = lire(chemin)
    conv, pourquoi, comptes = convention(L)
    J = regrouper(L, conv)
    jours = list(J)
    iso = lambda d: d.isoformat()
    u = {d: J[d]["somme"]["Usage_kWh"] for d in jours}
    out = ["# Aciérie UCI : audit des facteurs candidats", "",
           "*Produit par `labo/scripts/auditer_acier.py` à partir des relevés bruts (UCI, jeu 851, CC BY 4.0). Ne pas modifier à la main.*", "",
           "Relevés : %d lignes au quart d'heure, %d jours. Convention d'horodatage : %s." % (len(L), len(J), pourquoi), ""]
    # provenance : taille et empreinte des fichiers lus (archive téléchargée une fois, CSV extrait)
    out += ["## 0. Fichiers et totaux", "", "| Fichier | Octets | SHA-256 |", "|---|---:|---|"]
    for nom in ("steel+industry+energy+consumption.zip", FICHIER):
        f = SOURCE / nom
        if f.is_file():
            out.append("| `%s` | %s | `%s` |" % (nom, fr(f.stat().st_size, 0), hashlib.sha256(f.read_bytes()).hexdigest()))
    brut = sum(float(l["Usage_kWh"]) for l in L)
    out += ["", "- Σ Usage_kWh : %s kWh au quart d'heure, %s kWh après regroupement par jour. Jours WeekStatus=Weekend : %d. Premier jour : %s ; dernier : %s."
            % (fr(brut, 2), fr(sum(u.values()), 2), sum(1 for d in jours if J[d]["semaine"] == "Weekend"), iso(jours[0]), iso(jours[-1])), ""]

    # ---- (a) Le type de charge est-il un calendrier tarifaire connu d'avance ? ----
    out += ["## 1. Type de charge (Load_Type) : calendrier tarifaire ou reflet de la marche réelle ?", ""]
    tableau = []
    for nom, cle in (("(heure, WeekStatus, mois)", lambda l: (l["NSM"], l["WeekStatus"], l["date"][3:5])),
                     ("(heure, jour de la semaine, mois)", lambda l: (l["NSM"], l["Day_of_week"], l["date"][3:5])),
                     ("(heure, WeekStatus)", lambda l: (l["NSM"], l["WeekStatus"]))):
        g = collections.defaultdict(collections.Counter)
        for l in L:
            g[cle(l)][l["Load_Type"]] += 1
        uniques = sum(1 for c in g.values() if len(c) == 1)
        majo = sum(max(c.values()) for c in g.values())
        tableau.append("| %s | %d | %d | %s | %s |" % (nom, len(g), uniques, pct(uniques / len(g)), pct(majo / len(L))))
    out += ["| Clé | Clés | Clés à un seul type | Part des clés | Lignes expliquées par le type majoritaire de leur clé |", "|---|---:|---:|---:|---:|"] + tableau + [""]
    legers = [d for d in jours if J[d]["types"]["leger"] == QUARTS]
    ouvres_legers = [d for d in legers if J[d]["semaine"] == "Weekday" and iso(d) not in FERIES_2018]
    feries_ouvres = [d for d in jours if iso(d) in FERIES_2018 and J[d]["semaine"] == "Weekday"]
    feries_marche = [d for d in feries_ouvres if J[d]["types"]["leger"] < QUARTS]
    dim_marche = [d for d in jours if d.weekday() == 6 and J[d]["types"]["leger"] < QUARTS]
    med_legers = statistics.median(u[d] for d in legers)
    med_autres = statistics.median(u[d] for d in jours if d not in legers)
    out += ["- Jours entièrement en « charge légère » : **%d**, consommation médiane **%s kWh**, contre **%s kWh** pour les autres jours." % (len(legers), fr(med_legers, 0), fr(med_autres, 0)),
            "- Parmi eux, **%d jours de semaine qui ne sont pas fériés** : %s. Ce sont des arrêts de l'usine, que rien dans le calendrier n'annonce." % (len(ouvres_legers), ", ".join(iso(d) for d in ouvres_legers)),
            "- À l'inverse, **%d jours fériés de semaine sur %d** ont des heures de charge moyenne ou maximale (l'usine a tourné) : %s." % (len(feries_marche), len(feries_ouvres), ", ".join(iso(d) for d in feries_marche)),
            "- **%d dimanches sur 52** ont des heures de charge moyenne ou maximale." % len(dim_marche),
            "",
            "**Conclusion : exclu.** Le type de charge suit une grille horaire quand l'usine tourne, mais il passe tout entier en « charge légère » les jours où elle s'arrête, fériés ou non. Il révèle donc la marche réelle du jour, connue seulement après coup : comme facteur, il ferait fuir la consommation dans le modèle (même raison que le CO2).", ""]

    # ---- (b) Colonnes dérivées de la consommation ----
    out += ["## 2. Colonnes dérivées de la consommation", ""]
    derivees = [("CO2(tCO2)", "somme"), ("Lagging_Current_Reactive.Power_kVarh", "somme"), ("Leading_Current_Reactive_Power_kVarh", "somme"),
                ("Lagging_Current_Power_Factor", "moy"), ("Leading_Current_Power_Factor", "moy")]
    ys = [u[d] for d in jours]
    lignes = []
    for c, quoi in derivees:
        x = [J[d][quoi][c] for d in jours]
        xq = [float(l[c]) for l in L]
        lignes.append("| %s | %s | %s | %s |" % (c, "somme" if quoi == "somme" else "moyenne", fr(pearson(ys, x), 4), fr(pearson([float(l["Usage_kWh"]) for l in L], xq), 4)))
    out += ["| Colonne | Agrégat du jour | r avec Usage_kWh (jour) | r (quart d'heure) |", "|---|---|---:|---:|"] + lignes + [""]
    co2 = sum(J[d]["somme"]["CO2(tCO2)"] for d in jours); ut = sum(ys)
    rapports = [J[d]["somme"]["CO2(tCO2)"] / u[d] for d in jours if u[d] > 0]
    nul_co2 = sum(1 for l in L if float(l["CO2(tCO2)"]) == 0)
    out += ["- CO2 : Σ CO2 ÷ Σ Usage = **%s tCO2 par MWh** sur l'année ; rapport journalier entre %s et %s (médiane %s). Au quart d'heure, le CO2 est arrondi au centième de tonne : %s des lignes valent 0."
            % (fr(1000 * co2 / ut, 3), fr(1000 * min(rapports), 3), fr(1000 * max(rapports), 3), fr(1000 * statistics.median(rapports), 3), pct(nul_co2 / len(L))),
            "- NSM (secondes depuis minuit) : moyenne journalière constante (%s s) ; c'est l'heure du relevé, pas un facteur du jour." % fr(J[jours[0]]["moy"]["NSM"], 0),
            "",
            "**Conclusion : exclus.** Le CO2 est la consommation multipliée par un facteur d'émission ; l'énergie réactive et les facteurs de puissance sont mesurés sur le même courant. Connus seulement avec la consommation du jour, ils ne peuvent pas l'expliquer ni la prévoir.", ""]

    # ---- (c) Calendrier ----
    out += ["## 3. Calendrier et consommation", ""]
    par_jour = collections.defaultdict(list)
    for d in jours:
        par_jour[d.weekday()].append(u[d])
    out += ["| Jour | Jours | Consommation médiane (kWh) |", "|---|---:|---:|"]
    out += ["| %s | %d | %s |" % (JOURS[k], len(par_jour[k]), fr(statistics.median(par_jour[k]), 0)) for k in range(7)] + [""]
    ouvres = [d for d in jours if J[d]["semaine"] == "Weekday"]
    fo = [d for d in ouvres if iso(d) in FERIES_2018]; no = [d for d in ouvres if iso(d) not in FERIES_2018]
    out += ["- Jours de semaine fériés : **%d**, médiane **%s kWh** ; jours de semaine non fériés : **%d**, médiane **%s kWh** ; samedis et dimanches : **%d**, médiane **%s kWh**."
            % (len(fo), fr(statistics.median(u[d] for d in fo), 0), len(no), fr(statistics.median(u[d] for d in no), 0),
               len(jours) - len(ouvres), fr(statistics.median(u[d] for d in jours if d not in ouvres), 0)), ""]
    out += ["Jours fériés 2018 (liste de `convertir_acier.py` ; sources lues : https://www.officeholidays.com/countries/south-korea/2018 et https://www.timeanddate.com/holidays/south-korea/2018) :", ""]
    out += ["| Férié | Jour | Consommation (kWh) | Heures de charge légère |", "|---|---|---:|---:|"]
    for k, nom in sorted(FERIES_2018.items()):
        d = datetime.date.fromisoformat(k)
        out.append("| %s (%s) | %s | %s | %s |" % (k, nom, JOURS[d.weekday()], fr(u[d], 0), fr(J[d]["heures"]["leger"], 2)))
    out += [""]
    par_mois = collections.defaultdict(list)
    for d in jours:
        par_mois[d.month].append(u[d])
    out += ["| Mois | Consommation médiane par jour (kWh) | Total (MWh) |", "|---|---:|---:|"]
    out += ["| %s | %s | %s |" % (MOIS[k - 1], fr(statistics.median(par_mois[k]), 0), fr(sum(par_mois[k]) / 1000, 1)) for k in range(1, 13)] + [""]
    zeros_q = sum(1 for l in L if float(l["Usage_kWh"]) == 0)
    out += ["- Jours à consommation nulle : **%d** (l'intégration et `calculer` liraient un 0 comme une donnée manquante). Quarts d'heure à 0 : %d. Jour le plus bas : %s kWh."
            % (sum(1 for d in jours if u[d] == 0), zeros_q, fr(min(ys), 1)), ""]

    # ---- (d) Granularité ----
    sem = collections.OrderedDict()
    for d in jours:
        sem.setdefault(d - datetime.timedelta(days=d.weekday()), []).append(d)
    completes = [l for l in sem.values() if len(l) == 7]
    y_sem = [sum(u[d] for d in l) for l in completes]
    ouv_sem = [sum(1 for d in l if J[d]["semaine"] == "Weekday") for l in completes]
    ouvhf_sem = [sum(1 for d in l if J[d]["semaine"] == "Weekday" and iso(d) not in FERIES_2018) for l in completes]
    x_jour = [1 if J[d]["semaine"] == "Weekday" else 0 for d in jours]
    x_jour_hf = [1 if J[d]["semaine"] == "Weekday" and iso(d) not in FERIES_2018 else 0 for d in jours]
    out += ["## 4. Granularité : jour ou semaine ?", "",
            "| | Au jour | À la semaine ISO complète |", "|---|---:|---:|",
            "| Points | %d | %d |" % (len(jours), len(completes)),
            "| Variance de « Semaine ouvrée » (jour : 0/1 ; semaine : nombre de jours de semaine) | %s | %s |" % (fr(variance(x_jour), 4), fr(variance(ouv_sem), 4)),
            "| Variance de « jour ouvré hors férié » | %s | %s |" % (fr(variance(x_jour_hf), 4), fr(variance(ouvhf_sem), 4)),
            "| Périodes hors de la valeur la plus fréquente de ce facteur | %d jours sur %d (jours non ouvrés) | %d semaines sur %d (moins de %d jours ouvrés) |" % (len(jours) - sum(x_jour_hf), len(jours), sum(1 for v in ouvhf_sem if v != statistics.mode(ouvhf_sem)), len(completes), statistics.mode(ouvhf_sem)),
            "| R² de la consommation sur « jour ouvré hors férié » | %s | %s |" % (fr(r2_simple(ys, x_jour_hf), 3), fr(r2_simple(y_sem, ouvhf_sem), 3)),
            "",
            "**Conclusion : pas journalier.** Une semaine compte toujours 5 jours de semaine (variance nulle) : à la semaine, le calendrier ne varie que les quelques semaines qui contiennent un férié, et il ne reste que %d points pour caler et tester. Au jour, il y a %d points et le facteur sépare les jours de marche des jours de repos : il explique à lui seul %s de la variance de la consommation journalière, contre %s à la semaine."
            % (len(completes), len(jours), pct(r2_simple(ys, x_jour_hf)), pct(r2_simple(y_sem, ouvhf_sem))), ""]
    SORTIE.mkdir(exist_ok=True)
    (SORTIE / "acier_audit.md").write_text("\n".join(out), encoding="utf-8")
    print("Écrit : %s" % (SORTIE / "acier_audit.md"))


if __name__ == "__main__":
    main()
