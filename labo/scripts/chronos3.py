"""Chronos-3 (Amazon, modèle de fondation pour séries temporelles) mesuré sur les 51 compteurs de Drammen,
avec le protocole strict du laboratoire : mêmes séries, mêmes origines, mêmes échéances, mêmes indicateurs que la page.

Entrées (produites par `node labo/scripts/mesurer.js --exporter`) :
  labo/resultats/export.jsonl    la série telle que la page la connaît, les origines retenues par horizon,
                                 la prévision centrale du protocole strict et la méthode naïve à chaque origine
  labo/resultats/mesures.jsonl   les mesures de la page (variantes « actuelle » et « bande_conforme »)

Usage :
  python3 labo/scripts/chronos3.py --controle                    sans modèle : refait les totaux de la page à partir de l'export
  python labo/scripts/chronos3.py --modeles tiny,base            prévisions (gardées dans labo/resultats/chronos3-<modèle>-<variante>.jsonl)
  python labo/scripts/chronos3.py --resumer                      écrit labo/resultats/CHRONOS.md et CHRONOS.json à partir des prévisions gardées

Ce que le modèle reçoit à l'origine o : les semaines 0 à o, rien d'autre. Trois variantes :
  seul            la consommation seule
  meteo_passee    + température moyenne et degrés-jours base 17 des semaines connues
  meteo_normales  + pour les semaines à prévoir, les degrés-jours « normaux » : moyenne des mêmes semaines des années connues
Le point prévu est la médiane (quantile 50 %), la fourchette à 80 % va du quantile 10 % au quantile 90 %.
Chaque prévision est faite seule (cross_learning=False) : par défaut le modèle fait circuler l'information entre les séries d'un lot,
ce qui montrerait à une origine précoce l'historique d'une origine tardive de la même série.
Le modèle et ses dépendances ne sont pas dans le dépôt : voir labo/RAPPORT.md, section 12."""
import argparse
import json
import math
import os
import statistics
import sys
import time

RACINE = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
RES = os.path.join(RACINE, "labo", "resultats")
JOUR = 86400000
HORIZONS = [13, 26, 52]
ALPHA = 0.2
VARIANTES = ["seul", "meteo_passee", "meteo_normales"]
TRANCHES = ["tout", "k01_04", "k05_13", "k14_26", "k27_52"]
# variantes du laboratoire reprises comme repères : la page mesurée honnêtement, sa fourchette recalibrée, et la meilleure variante du laboratoire
PAGE = {"actuelle": ("page", "Page, protocole strict"), "bande_conforme": ("page_conforme", "Page, fourchette recalibrée"),
        "cal_fixe_conforme": ("labo_calendrier", "Laboratoire, calendrier imposé + fourchette recalibrée")}
# fermeture des écoles et des crèches en Norvège au printemps 2020 (section 5 du rapport), en millisecondes UTC
FERMETURE = (1583712000000, 1588550400000)


# ---------------------------------------------------------------- lecture
def charger():
    series, ordre = {}, []
    with open(os.path.join(RES, "export.jsonl"), encoding="utf-8") as f:
        for ligne in f:
            x = json.loads(ligne)
            cle = (x["id"], x["serie"])
            if x["type"] == "export":
                x["origines"] = {}
                x["idx"] = {t: j for j, t in enumerate(x["dates"])}
                series[cle] = x
                ordre.append(cle)
            elif x["type"] == "export_origine":
                series[cle]["origines"][x["o"]] = x
    return [series[c] for c in ordre]


def mesures_page():
    """Totaux de la page par (id, série, variante, H, tranche)."""
    out = {}
    with open(os.path.join(RES, "mesures.jsonl"), encoding="utf-8") as f:
        for ligne in f:
            x = json.loads(ligne)
            if x.get("type") == "mesure" and x.get("possible") and x["variante"] in PAGE:
                for tr, g in x["acc"].items():
                    out[(x["id"], x["serie"], x["variante"], x["H"], tr)] = g
    return out


def tranche(k):
    return "k01_04" if k <= 4 else "k05_13" if k <= 13 else "k14_26" if k <= 26 else "k27_52"


def paires(S, H):
    """Les paires (origine, échéance) que le laboratoire compte pour l'horizon H, dans le même ordre et avec les mêmes exclusions."""
    E = S["ensembles"].get(str(H))
    if not E:
        return
    for o in E["origines"]:
        P = S["origines"][o]
        for k in range(1, E["Heff"] + 1):
            j = S["idx"].get(S["dates"][o] + 7 * k * JOUR)
            if j is None or S["conso"][j] is None or S["exclu"][j]:
                continue
            if k > len(P["central"]) or P["central"][k - 1] is None:
                continue
            yield o, k, S["conso"][j], P["central"][k - 1], P["naive"][k - 1]


def vide():
    return dict(n=0, reel=0.0, abs=0.0, signe=0.0, ape=0.0, dans=0, larg=0.0, IS=0.0, absN=0.0)


def ajouter(g, a, c, b, h, nv):
    g["n"] += 1
    g["reel"] += a
    g["abs"] += abs(c - a)
    g["signe"] += c - a
    g["ape"] += abs(c - a) / a
    if b is not None:
        g["dans"] += 1 if b <= a <= h else 0
        g["larg"] += h - b
        g["IS"] += (h - b) + 2 / ALPHA * max(0, b - a) + 2 / ALPHA * max(0, a - h)
    g["absN"] += abs(nv - a)


# ---------------------------------------------------------------- contrôle sans modèle
def controle(series):
    """Avec la prévision centrale exportée, le script doit redonner les totaux de la page (variante « actuelle ») : mêmes paires, mêmes sommes."""
    page, pire, nb, n_paires = mesures_page(), 0.0, 0, 0
    for S in series:
        for H in HORIZONS:
            acc = {}
            for o, k, a, c, nv in paires(S, H):
                for tr in ("tout", tranche(k)):
                    ajouter(acc.setdefault(tr, vide()), a, c, None, None, nv)
            for tr, g in acc.items():
                ref = page.get((S["id"], S["serie"], "actuelle", H, tr))
                assert ref is not None and ref["n"] == g["n"], (S["id"], S["serie"], H, tr, ref and ref["n"], g["n"])
                for a, b in ((g["reel"], ref["reel"]), (g["abs"], ref["abs"]), (g["signe"], ref["signe"]), (g["ape"], ref["ape"]), (g["absN"], ref["absN"])):
                    pire = max(pire, abs(a - b) / max(1.0, abs(b)))
                nb += 1
                if tr == "tout":
                    n_paires += g["n"]
    print("contrôle : %d totaux refaits sur %d séries, %d paires, pire écart relatif %.1e" % (nb, len(series), n_paires, pire))
    assert pire < 1e-9, "le script ne redonne pas les totaux de la page"
    return True


# ---------------------------------------------------------------- prévisions du modèle
def normales(S, o, nmax):
    """Degrés-jours « normaux » des semaines à prévoir : moyenne des semaines connues à moins de 10 jours du même jour de l'année."""
    connus = [(S["dates"][j], S["dj17"][j]) for j in range(o + 1) if S["dj17"][j] is not None]
    an = 365.25 * JOUR
    out = []
    for k in range(1, nmax + 1):
        t = S["dates"][o] + 7 * k * JOUR
        v = [x for (u, x) in connus if min((t - u) % an, (u - t) % an) <= 10 * JOUR]
        out.append(sum(v) / len(v) if v else (sum(x for _, x in connus) / len(connus) if connus else 0.0))
    return out


def combler(v):
    """Valeur manquante d'un facteur : dernière valeur connue (rien de postérieur n'est utilisé), sinon première connue."""
    out, dernier = [], next((x for x in v if x is not None), 0.0)
    for x in v:
        dernier = x if x is not None else dernier
        out.append(dernier)
    return out


def prevoir(series, modele, variante, appareil, lot):
    import numpy as np
    import pandas as pd
    from chronos import Chronos3Pipeline

    chemin = os.path.join(RES, "chronos3-%s-%s.jsonl" % (modele, variante))
    deja = set()
    if os.path.exists(chemin):
        with open(chemin, encoding="utf-8") as f:
            deja = {(x["id"], x["serie"], x["o"]) for x in map(json.loads, f)}
    a_faire = [(S, o) for S in series for o in sorted(S["origines"]) if (S["id"], S["serie"], o) not in deja]
    print("%s / %s : %d prévisions à faire, %d déjà gardées" % (modele, variante, len(a_faire), len(deja)))
    if not a_faire:
        return
    pipeline = Chronos3Pipeline.from_pretrained("amazon/chronos-3-" + modele, device_map=appareil)
    t0, fait = time.time(), 0
    with open(chemin, "a", encoding="utf-8") as sortie:
        for d in range(0, len(a_faire), lot):
            morceau, ctx, fut = a_faire[d:d + lot], [], []
            for S, o in morceau:
                cle = "%s|%s|%d" % (S["id"], S["serie"], o)
                ts = pd.to_datetime(S["dates"][:o + 1], unit="ms")
                bloc = {"id": cle, "timestamp": ts, "target": [np.nan if v is None else float(v) for v in S["conso"][:o + 1]]}
                if variante != "seul":
                    bloc["tmoy"] = combler(S["tmoy"][:o + 1])
                    bloc["dj17"] = combler(S["dj17"][:o + 1])
                ctx.append(pd.DataFrame(bloc))
                if variante == "meteo_normales":
                    tf = pd.to_datetime([S["dates"][o] + 7 * k * JOUR for k in range(1, 53)], unit="ms")
                    fut.append(pd.DataFrame({"id": cle, "timestamp": tf, "dj17": normales(S, o, 52)}))
            # cross_learning=False est indispensable : par défaut, les séries d'un même lot partagent leur information, or un lot réunit ici
            # la même série vue de plusieurs origines : l'historique d'une origine tardive contient les semaines qu'une origine précoce doit prévoir
            arguments = dict(prediction_length=52, quantile_levels=[0.1, 0.5, 0.9], id_column="id", timestamp_column="timestamp", target="target",
                             cross_learning=False, freq="W-MON")
            if fut:
                arguments["future_df"] = pd.concat(fut, ignore_index=True)
            pred = pipeline.predict_df(pd.concat(ctx, ignore_index=True), **arguments)
            for cle, g in pred.groupby("id", sort=False):
                ident, serie, o = cle.split("|")
                g = g.sort_values("timestamp")
                sortie.write(json.dumps({"id": ident, "serie": serie, "o": int(o), "q10": [float(v) for v in g["0.1"]], "q50": [float(v) for v in g["0.5"]],
                                         "q90": [float(v) for v in g["0.9"]]}, ensure_ascii=False) + "\n")
            sortie.flush()
            fait += len(morceau)
            print("  %d / %d, %.0f s" % (fait, len(a_faire), time.time() - t0), flush=True)


# ---------------------------------------------------------------- résumé
def mediane(v):
    v = [x for x in v if x is not None and not math.isnan(x)]
    return statistics.median(v) if v else None


def indicateurs(g):
    r = dict(n=g["n"], wape=g["abs"] / g["reel"], mape=g["ape"] / g["n"], biais=g["signe"] / g["reel"], wape_naive=g["absN"] / g["reel"])
    r.update(couverture=g["dans"] / g["n"], largeur=g["larg"] / g["reel"], score=g["IS"] / g["reel"])
    return r


def indicateurs_page(g):
    return dict(n=g["n"], wape=g["abs"] / g["reel"], mape=g["ape"] / g["n"], biais=g["signe"] / g["reel"], wape_naive=g["absN"] / g["reel"],
                couverture=g["dans"] / g["n"], largeur=g["larg"] / g["reel"], score=g["is"] / g["reel"])


def mesurer(series, modele, variante):
    chemin = os.path.join(RES, "chronos3-%s-%s.jsonl" % (modele, variante))
    if not os.path.exists(chemin):
        return None
    with open(chemin, encoding="utf-8") as f:
        P = {(x["id"], x["serie"], x["o"]): x for x in map(json.loads, f)}
    out, manque = {}, 0
    for S in series:
        for H in HORIZONS:
            acc = {}
            for o, k, a, _c, nv in paires(S, H):
                p = P.get((S["id"], S["serie"], o))
                if p is None:
                    manque += 1
                    continue
                c, b, h = max(0.0, p["q50"][k - 1]), max(0.0, p["q10"][k - 1]), max(0.0, p["q90"][k - 1])
                for tr in ("tout", tranche(k)):
                    ajouter(acc.setdefault(tr, vide()), a, c, b, h, nv)
            for tr, g in acc.items():
                out[(S["id"], S["serie"], H, tr)] = indicateurs(g)
    return out, manque


def wilcoxon(d):
    """Test des rangs signés de Wilcoxon, bilatéral, approximation normale (rangs moyens pour les ex æquo)."""
    d = [x for x in d if x != 0]
    n = len(d)
    if n < 10:
        return None
    ordre, rang, i = sorted(range(n), key=lambda j: abs(d[j])), [0.0] * n, 0
    while i < n:
        j = i
        while j + 1 < n and abs(d[ordre[j + 1]]) == abs(d[ordre[i]]):
            j += 1
        for t in range(i, j + 1):
            rang[ordre[t]] = (i + j) / 2 + 1
        i = j + 1
    w = sum(rang[j] for j in range(n) if d[j] > 0)
    z = (w - n * (n + 1) / 4) / math.sqrt(n * (n + 1) * (2 * n + 1) / 24)
    return 1 - math.erf(abs(z) / math.sqrt(2))


def petit(p):
    return "—" if p is None else "< 0,001" if p < 0.001 else ("%.3f" % p).replace(".", ",")


def fermeture(series, codes, groupes):
    """Sommes |écart|, réel, écart par (groupe, méthode) sur les semaines visées pendant la fermeture, électricité, horizon 26."""
    P = {}
    for code, _ in codes:
        modele, variante = code.split("/")
        with open(os.path.join(RES, "chronos3-%s-%s.jsonl" % (modele, variante)), encoding="utf-8") as f:
            P[code] = {(x["id"], x["serie"], x["o"]): x["q50"] for x in map(json.loads, f)}
    acc = {}
    for S in series:
        if S["energie"] != "Électricité" or S["categorie"] not in groupes:
            continue
        for o, k, a, c, nv in paires(S, 26):
            if not (FERMETURE[0] <= S["dates"][o] + 7 * k * JOUR < FERMETURE[1]):
                continue
            vus = [("page", c), ("naive", nv)] + [(code, max(0.0, p[(S["id"], S["serie"], o)][k - 1])) for code, p in P.items() if (S["id"], S["serie"], o) in p]
            for code, v in vus:
                g = acc.setdefault((S["categorie"], code), [0.0, 0.0, 0.0])
                g[0] += abs(v - a)
                g[1] += a
                g[2] += v - a
    return acc


def pc(v, signe=False):
    return "—" if v is None else (("%+.1f" if signe else "%.1f") % (100 * v)).replace(".", ",") + " %"


def resumer(series):
    page = mesures_page()
    ref = {code: {} for code, _ in PAGE.values()}
    for (i, s, var, H, tr), g in page.items():
        ref[PAGE[var][0]][(i, s, H, tr)] = indicateurs_page(g)
    methodes = [(code, nom, ref[code]) for code, nom in PAGE.values()]
    manques = {}
    for modele in ["tiny", "mini", "small", "base", "large"]:
        for variante in VARIANTES:
            r = mesurer(series, modele, variante)
            if r:
                methodes.append(("%s/%s" % (modele, variante), "Chronos-3 %s, %s" % (modele, variante.replace("_", " ")), r[0]))
                manques["%s/%s" % (modele, variante)] = r[1]
    cles_series = [(S["id"], S["serie"]) for S in series]
    cat = {(S["id"], S["serie"]): (S["categorie"], S["energie"]) for S in series}
    donnees = {"horizons": HORIZONS, "series": len(series), "methodes": {}, "manques": manques}
    L = ["# Chronos-3 face à la méthode de la page, sur les 51 compteurs de Drammen", "",
         "*Généré par `labo/scripts/chronos3.py --resumer`. Protocole, lecture et limites : `labo/RAPPORT.md`, section 12.*", "",
         "Médiane des séries (chaque compteur pèse autant). Mêmes origines et mêmes échéances pour toutes les méthodes. "
         "« Mieux / pire que la page » et « que la naïve » : erreur (WAPE) plus basse ou plus haute de plus de 10 %, la règle de la page. "
         "« Améliorées / dégradées » : erreur de la série plus basse ou plus haute de plus de 1 % (relatif) que celle de la page, la règle de la section 4 du rapport ; "
         "p : test des rangs signés de Wilcoxon sur les écarts par série (approximation normale). "
         "« Séries bien couvertes » : celles dont la fourchette contient entre 70 et 90 % des réels.", ""]
    for H in HORIZONS:
        L += ["## Horizon %d semaines" % H, "",
              "| Méthode | Erreur médiane (WAPE) | Erreur absolue moyenne (MAPE) | Biais | Réels dans la fourchette à 80 % | Largeur de la fourchette | Score d'intervalle | Séries bien couvertes | Mieux / pire que la naïve | Mieux / pire que la page | Améliorées / dégradées | p |",
              "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|"]
        base = ref["page"]
        for code, nom, R in methodes:
            lignes = [R.get((i, s, H, "tout")) for (i, s) in cles_series]
            ok = [x for x in lignes if x]
            if not ok:
                continue
            mn = sum(1 for x in ok if x["wape"] < 0.9 * x["wape_naive"])
            pn = sum(1 for x in ok if x["wape"] > 1.1 * x["wape_naive"])
            mp = pp = am = dg = 0
            ecarts = []
            for (i, s), x in zip(cles_series, lignes):
                b = base.get((i, s, H, "tout"))
                if x and b:
                    mp += x["wape"] < 0.9 * b["wape"]
                    pp += x["wape"] > 1.1 * b["wape"]
                    am += x["wape"] < 0.99 * b["wape"]
                    dg += x["wape"] > 1.01 * b["wape"]
                    ecarts.append(x["wape"] - b["wape"])
            p = None if code == "page" else wilcoxon(ecarts)
            couv = sum(1 for x in ok if 0.7 <= x["couverture"] <= 0.9)
            m = {k: mediane([x[k] for x in ok]) for k in ("wape", "mape", "biais", "couverture", "largeur", "score", "wape_naive")}
            donnees["methodes"].setdefault(code, {})[str(H)] = dict(m, series=len(ok), mieux_naive=mn, pire_naive=pn, mieux_page=mp, pire_page=pp,
                                                                     ameliorees=am, degradees=dg, p=p, ecart_median=mediane(ecarts), bien_couvertes=couv,
                                                                     paires=sum(x["n"] for x in ok))
            sans = code.startswith("page")
            L.append("| %s | %s | %s | %s | %s | %s | %s | %d / %d | %d / %d | %s | %s | %s |" % (
                nom, pc(m["wape"]), pc(m["mape"]), pc(m["biais"], True), pc(m["couverture"]), pc(m["largeur"]), ("%.3f" % m["score"]).replace(".", ","), couv, len(ok), mn, pn,
                "—" if sans else "%d / %d" % (mp, pp), "—" if sans else "%d / %d" % (am, dg), "—" if sans else petit(p)))
        L += ["", "Méthode naïve (même semaine un an plus tôt) : erreur médiane %s." % pc(mediane([base[(i, s, H, "tout")]["wape_naive"] for (i, s) in cles_series if (i, s, H, "tout") in base])), ""]
    # par échéance, à 26 et 52 semaines
    for H, tranches, titres in ((26, TRANCHES[1:4], "Semaines 1 à 4 | 5 à 13 | 14 à 26"), (52, TRANCHES[1:], "Semaines 1 à 4 | 5 à 13 | 14 à 26 | 27 à 52")):
        L += ["## À %d semaines, par échéance (erreur médiane)" % H, "", "| Méthode | %s |" % titres, "|---|" + "---:|" * len(tranches)]
        for code, nom, R in methodes:
            v = [mediane([R[(i, s, H, tr)]["wape"] for (i, s) in cles_series if (i, s, H, tr) in R]) for tr in tranches]
            if v[0] is not None and code != "page_conforme":
                L.append("| %s | %s |" % (nom, " | ".join(pc(x) for x in v)))
                donnees["methodes"][code]["echeances_%d" % H] = v
        L.append("")
    H = 26
    familles = [("Électricité", lambda c: c[1] == "Électricité"), ("Chaleur", lambda c: c[1] != "Électricité")] + [(k, (lambda k: lambda c: c[0] == k and c[1] == "Électricité")(k)) for k in sorted({c[0] for c in cat.values()})]
    L += ["## À 26 semaines, par famille de compteurs (erreur médiane)", "", "| Méthode | " + " | ".join("%s (%d)" % (n, sum(1 for c in cat.values() if f(c))) for n, f in familles) + " |", "|---|" + "---:|" * len(familles)]
    for code, nom, R in methodes:
        v = [mediane([R[(i, s, H, "tout")]["wape"] for (i, s) in cles_series if f(cat[(i, s)]) and (i, s, H, "tout") in R]) for _, f in familles]
        if any(x is not None for x in v) and code != "page_conforme":
            L.append("| %s | %s |" % (nom, " | ".join(pc(x) for x in v)))
            donnees["methodes"][code]["familles_26"] = dict(zip([n for n, _ in familles], v))
    # fermeture du printemps 2020 : erreur cumulée des semaines visées, électricité, horizon 26 semaines
    groupes = sorted({c[0] for c in cat.values()})
    cumul = fermeture(series, [(c, n) for c, n, _ in methodes if "/" in c], groupes)
    L += ["", "## Fermeture du printemps 2020 (semaines du 9 mars au 4 mai), électricité, horizon 26 semaines", "",
          "Erreur cumulée (Σ|prévu − réel| ÷ Σ réel) et biais sur les seules semaines visées dans cette période.", "",
          "| Méthode | " + " | ".join(groupes) + " |", "|---|" + "---:|" * len(groupes)]
    for code, nom in [("page", PAGE["actuelle"][1]), ("naive", "Méthode naïve")] + [(c, n) for c, n, _ in methodes if "/" in c]:
        v = [cumul.get((g, code)) for g in groupes]
        L.append("| %s | %s |" % (nom, " | ".join("—" if x is None or not x[1] else "%s (biais %s)" % (pc(x[0] / x[1]), pc(x[2] / x[1], True)) for x in v)))
        donnees.setdefault("fermeture_26", {})[code] = {g: (None if x is None or not x[1] else dict(wape=x[0] / x[1], biais=x[2] / x[1])) for g, x in zip(groupes, v)}
    with open(os.path.join(RES, "CHRONOS.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    with open(os.path.join(RES, "CHRONOS.json"), "w", encoding="utf-8") as f:
        json.dump(donnees, f, ensure_ascii=False, indent=1)
    print("\n".join(L))


def main():
    A = argparse.ArgumentParser()
    A.add_argument("--controle", action="store_true")
    A.add_argument("--resumer", action="store_true")
    A.add_argument("--modeles", default="")
    A.add_argument("--variantes", default=",".join(VARIANTES))
    A.add_argument("--appareil", default="cpu")
    A.add_argument("--lot", type=int, default=64)
    A.add_argument("--series", default="", help="identifiants de bâtiments, pour un essai court")
    a = A.parse_args()
    series = charger()
    if a.series:
        series = [S for S in series if S["id"] in a.series.split(",")]
    controle(series)
    for modele in [m for m in a.modeles.split(",") if m]:
        for variante in a.variantes.split(","):
            prevoir(series, modele, variante, a.appareil, a.lot)
    if a.resumer or a.modeles:
        resumer(series)


if __name__ == "__main__":
    main()
