"""Convertit le jeu COFACTOR Drammen (relevés horaires) en un CSV hebdomadaire par bâtiment.

Source : Zenodo 10.5281/zenodo.14752397, CC BY 4.0. Les données brutes ne sont jamais copiées dans le dépôt :
leur emplacement vient de la variable DRAMMEN_DONNEES (par défaut labo/donnees-brutes/drammen, ignoré par git).
Sortie : labo/resultats/hebdo_<id>.csv et labo/resultats/batiments.csv (ignorés par git).

Usage : python3 labo/scripts/convertir.py
Bibliothèque standard seulement.
"""
import csv, datetime, os, pathlib, sys

ICI = pathlib.Path(__file__).resolve().parent
LABO = ICI.parent
sys.path.insert(0, str(ICI))
from drammen import lire  # noqa: E402

SOURCE = pathlib.Path(os.environ.get("DRAMMEN_DONNEES", LABO / "donnees-brutes" / "drammen"))
SORTIE = LABO / "resultats"
BASES = list(range(10, 23))            # degrés-jours de chauffage, bases 10 à 22 °C (17 = base du lecteur d'origine)
HEURES = 168
CATEGORIES = {"Kdg": "Crèche", "Sch": "École", "Nsh": "Maison de retraite", "Off": "Bureaux"}


def chaleur(colonnes):
    """La série de chaleur retenue : chaleur totale (HtTot), à défaut chauffage urbain (HtDH)."""
    for c in ("HtTot", "HtDH"):
        if c in colonnes:
            return c
    return None


def hebdo(b, col_chaleur):
    """Semaines ISO (lundi) complètes dans le fichier. Énergies en kWh, ramenées à 168 h quand 90 % au moins des heures
    sont renseignées (moyenne horaire × 168), vides sinon. Température : moyenne ; degrés-jours : Σ max(0, base − T) / 24,
    ramenés eux aussi à 168 h. Aucune valeur n'est corrigée ici : les aberrations restent, c'est l'objet de la mesure."""
    acc = {}
    temps, val = b["temps"], b["valeurs"]
    energies = [("ElImp", val["ElImp"])] + ([("Chaleur", val[col_chaleur])] if col_chaleur else [])
    tout = val.get("Tout", [None] * len(temps))
    for k, t in enumerate(temps):
        lundi = (t - datetime.timedelta(days=t.weekday())).date()
        s = acc.get(lundi)
        if s is None:
            s = acc[lundi] = {"n": 0, "T": [], **{nom: [] for nom, _ in energies}}
        s["n"] += 1
        for nom, v in energies:
            if v[k] is not None:
                s[nom].append(v[k])
        if tout[k] is not None:
            s["T"].append(tout[k])
    lignes = []
    for lundi in sorted(acc):
        s = acc[lundi]
        if s["n"] < HEURES:                      # semaine incomplète au bord de la période
            continue
        l = {"semaine": lundi.isoformat()}
        for nom, _ in energies:
            x = s[nom]
            l[nom] = round(sum(x) / len(x) * HEURES / 1000, 3) if len(x) >= 0.9 * HEURES else None
            l[nom + "_heures"] = len(x)
        T = s["T"]
        if len(T) >= 0.9 * HEURES:
            l["Tmoy"] = round(sum(T) / len(T), 3)
            for b0 in BASES:
                l["DJ%d" % b0] = round(sum(max(0.0, b0 - x) for x in T) / len(T) * 7, 3)
        lignes.append(l)
    return lignes


def main():
    if not SOURCE.is_dir():
        sys.exit("Données introuvables : %s (réglez DRAMMEN_DONNEES)" % SOURCE)
    SORTIE.mkdir(exist_ok=True)
    fichiers = sorted(SOURCE.glob("building_*.txt"))
    index = []
    for f in fichiers:
        b = lire(f)
        bid = b["meta"].get("building_id") or f.stem.split("_")[1]
        cc = chaleur(b["colonnes"])
        L = hebdo(b, cc)
        tetes = ["Semaine", "ElImp (kWh)"] + (["Chaleur (kWh)"] if cc else []) + ["Tout moyenne (°C)"] + ["DJ%d" % x for x in BASES]
        with open(SORTIE / ("hebdo_%s.csv" % bid), "w", newline="", encoding="utf-8") as o:
            w = csv.writer(o, delimiter=";")
            w.writerow(tetes)
            for l in L:
                r = [l["semaine"], l["ElImp"]] + ([l["Chaleur"]] if cc else []) + [l.get("Tmoy")] + [l.get("DJ%d" % x) for x in BASES]
                w.writerow(["" if v is None else v for v in r])
        cat = b["meta"].get("building_category", "?")
        index.append({"id": bid, "categorie": CATEGORIES.get(cat, cat), "code": cat, "surface_m2": b["meta"].get("floor_area", ""),
                      "chaleur": cc or "", "semaines": len(L), "debut": L[0]["semaine"], "fin": L[-1]["semaine"],
                      "semaines_elec": sum(1 for l in L if l["ElImp"] is not None),
                      "semaines_chaleur": sum(1 for l in L if cc and l["Chaleur"] is not None)})
        print(bid, cat, cc or "-", len(L), "semaines", flush=True)
    # 6412 avec tous ses compteurs (général et sous-compteurs) : sert à reproduire les défauts de la Vue d'ensemble (defauts.js)
    b = lire(SOURCE / "building_6412.txt")
    cols = [c for c in b["colonnes"] if c[:2] in ("El", "Ht")]
    sem = {}
    for k, t in enumerate(b["temps"]):
        lundi = (t - datetime.timedelta(days=t.weekday())).date()
        s = sem.setdefault(lundi, {"n": 0, "T": [], **{c: [] for c in cols}})
        s["n"] += 1
        for c in cols:
            if b["valeurs"][c][k] is not None: s[c].append(b["valeurs"][c][k])
        if b["valeurs"]["Tout"][k] is not None: s["T"].append(b["valeurs"]["Tout"][k])
    with open(SORTIE / "hebdo_complet_6412.csv", "w", newline="", encoding="utf-8") as o:
        w = csv.writer(o, delimiter=";")
        w.writerow(["Semaine"] + [c + " (kWh)" for c in cols] + ["Tout moyenne (°C)", "DJ17"])
        for lundi in sorted(sem):
            s = sem[lundi]
            if s["n"] < HEURES: continue
            moy = lambda x: sum(x) / len(x) if len(x) >= 0.9 * HEURES else None
            r = [lundi.isoformat()] + [None if moy(s[c]) is None else round(moy(s[c]) * HEURES / 1000, 3) for c in cols]
            T = s["T"]
            r += [round(sum(T) / len(T), 3), round(sum(max(0.0, 17 - x) for x in T) / len(T) * 7, 3)] if len(T) >= 0.9 * HEURES else [None, None]
            w.writerow(["" if v is None else v for v in r])
    with open(SORTIE / "batiments.csv", "w", newline="", encoding="utf-8") as o:
        w = csv.DictWriter(o, fieldnames=list(index[0]), delimiter=";")
        w.writeheader()
        w.writerows(index)
    print(len(index), "bâtiments ->", SORTIE)


if __name__ == "__main__":
    main()
