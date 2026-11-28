"""Lecture du jeu COFACTOR Drammen (Zenodo 10.5281/zenodo.14752397, CC BY 4.0).

Chaque fichier : des lignes de métadonnées « clé;valeur », trois lignes de description des colonnes,
puis l'en-tête « TimeStamp;... » et les relevés horaires (énergies en Wh, température en °C).
Ce module ne dépend que de la bibliothèque standard.
"""
import csv, datetime, pathlib

def lire(chemin):
    lignes = pathlib.Path(chemin).read_text(encoding="utf-8-sig", errors="replace").splitlines()
    meta, i = {}, 0
    while i < len(lignes) and not lignes[i].startswith("TimeStamp"):
        if lignes[i].count(";") == 1 and not lignes[i].startswith(";"):
            k, v = lignes[i].split(";", 1); meta[k.strip()] = v.strip()
        i += 1
    if i == len(lignes):
        raise ValueError("en-tête TimeStamp introuvable : " + str(chemin))
    desc = [l.split(";") for l in lignes[max(0, i - 3):i]]           # catégorie, unité, libellé
    tete = [c.strip() for c in lignes[i].split(";")]
    unites = dict(zip(tete, [c.strip() for c in desc[1]])) if len(desc) == 3 else {}
    libelles = dict(zip(tete, [c.strip() for c in desc[2]])) if len(desc) == 3 else {}
    temps, valeurs = [], {c: [] for c in tete[1:]}
    for r in csv.reader(lignes[i + 1:], delimiter=";"):
        if not r or not r[0].strip():
            continue
        temps.append(datetime.datetime.strptime(r[0].strip(), "%Y-%m-%dT%H:%M:%S%z"))
        for c, v in zip(tete[1:], r[1:] + [""] * (len(tete) - len(r))):
            v = v.strip()
            try: valeurs[c].append(float(v) if v not in ("", "NaN", "nan") else None)
            except ValueError: valeurs[c].append(None)
    return {"meta": meta, "colonnes": tete[1:], "unites": unites, "libelles": libelles, "temps": temps, "valeurs": valeurs}

def semaines(b, colonnes):
    """Agrège au pas hebdomadaire (semaine ISO, lundi). Énergies : somme en kWh ; Tout : moyenne et degrés-jours base 17 °C.
    Une semaine n'est gardée pour une colonne que si au moins 90 % de ses heures sont renseignées."""
    acc = {}
    for k, t in enumerate(b["temps"]):
        lundi = (t - datetime.timedelta(days=t.weekday())).date()
        s = acc.setdefault(lundi, {"n": 0, **{c: [] for c in colonnes}, "Tout": []})
        s["n"] += 1
        for c in colonnes:
            v = b["valeurs"][c][k]
            if v is not None: s[c].append(v)
        v = b["valeurs"].get("Tout", [None] * len(b["temps"]))[k]
        if v is not None: s["Tout"].append(v)
    sortie = []
    for lundi in sorted(acc):
        s = acc[lundi]
        if s["n"] < 160:                                                   # semaine incomplète (bords de période)
            continue
        ligne = {"semaine": lundi.isoformat()}
        for c in colonnes:
            ligne[c] = round(sum(s[c]) / 1000, 3) if len(s[c]) >= 0.9 * 168 else None
        if len(s["Tout"]) >= 0.9 * 168:
            jours = {}
            for k, t in enumerate(b["temps"]):
                pass
            ligne["Tout_moy"] = round(sum(s["Tout"]) / len(s["Tout"]), 2)
            ligne["DJ17"] = round(sum(max(0.0, 17 - x) for x in s["Tout"]) / 24, 2)     # degrés-jours approchés à partir des heures
        else:
            ligne["Tout_moy"] = ligne["DJ17"] = None
        sortie.append(ligne)
    return sortie
