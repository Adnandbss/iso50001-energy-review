/* Laboratoire de prévision : code exécuté DANS la portée de l'outil assemblé (outillage/banc.js), un bâtiment par exécution.
   Entrée : __LABO = { id, categorie, csv, variantes } (préparé par mesurer.js). Sortie : une ligne « @@ » + JSON par résultat.
   L'outil n'est pas modifié : le script appelle ses fonctions (itgOuvrir, itgCalculer, itgCharger, itgModele, itgMco,
   prevRetro, prevPrevoir, prevNaive, prevPoids, prevQuantile) comme le ferait la page.

   Trois mesures par série :
   - « outil » : le test rétrospectif de la page Prévision tel quel (prevRetro). Les équations y sont calées une fois, sur
     tout l'historique, avant le test : les coefficients ont vu les semaines qu'ils prévoient.
   - « actuelle » : la même méthode en protocole strict : à chaque origine, le modèle est recalé par itgModele sur les seules
     semaines connues, puis la prévision suit la logique de prevPrevoir. Le script vérifie qu'il redonne prevPrevoir au
     chiffre près (contrôle « strict ») et qu'il redonne prevRetro quand on lui donne les équations de l'outil (contrôle « tel quel »).
   - les variantes : même protocole, mêmes origines, mêmes échéances, un seul élément changé à la fois. */
const LAB = {
  horizons: [13, 26, 52], nMax: 52, grossier: 10,           // valeur grossière : plus de 10 fois la médiane de la série
  bases: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22], tc: Array.from({ length: 29 }, (x, i) => 8 + i / 2),
  recal: { min: 20, origines: 5 }, alpha: 0.2,
  confinement: [Date.UTC(2020, 2, 9), Date.UTC(2020, 4, 4)]  // semaines (lundis) de fermeture des écoles et crèches au printemps 2020
};
const labSortie = o => console.log("@@" + JSON.stringify(o));
const labMediane = a => { const b = a.filter(v => v != null).sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; };
function labInterp(v) {   // valeurs manquantes d'un facteur météo : interpolation linéaire (même règle que itgGrilles)
  const g = v.slice();
  for (let i = 0; i < g.length; i++) if (g[i] == null) {
    let b = i + 1; while (b < g.length && v[b] == null) b++;
    const va = i ? g[i - 1] : null, vb = b < g.length ? v[b] : null;
    g[i] = va == null ? vb : vb == null ? va : va + (vb - va) / (b - i + 1);
  }
  return g;
}

/* ---- Calendrier norvégien (approché) : part des jours ouvrés de la semaine ---- */
function labPaques(an) {   // dimanche de Pâques (algorithme grégorien anonyme)
  const a = an % 19, b = Math.floor(an / 100), c = an % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mois = Math.floor((h + l - 7 * m + 114) / 31), jour = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(an, mois - 1, jour);
}
const labCalMemo = new Map();
function labCalendrier(lundi) {
  if (labCalMemo.has(lundi)) return labCalMemo.get(lundi);
  const r = { ferie: 0, vacances: 0, ete: 0, fellesferie: 0 };
  for (let d = 0; d < 5; d++) {
    const t = lundi + d * JOUR, D = new Date(t), an = D.getUTCFullYear(), mo = D.getUTCMonth() + 1, j = D.getUTCDate(), E = labPaques(an);
    const fixes = [[1, 1], [5, 1], [5, 17], [12, 24], [12, 25], [12, 26], [12, 31]].some(([a, b]) => a === mo && b === j);
    const mobiles = [-3, -2, 1, 39, 50].some(x => t === E + x * JOUR);
    const w = semaineISO(t).sem;
    if (fixes || mobiles) r.ferie += 0.2;
    else if (w === 8 || w === 40 || (t >= E - 6 * JOUR && t <= E - 4 * JOUR) || (mo === 12 && j >= 21) || (mo === 1 && j <= 2)) r.vacances += 0.2;
    else if ((mo === 6 && j >= 21) || mo === 7 || (mo === 8 && j <= 16)) r.ete += 0.2;
    if (w >= 28 && w <= 30) r.fellesferie += 0.2;
  }
  labCalMemo.set(lundi, r);
  return r;
}

/* ---- Calage à l'origine o : le vrai calage de l'intégration (itgModele), sur les seules semaines connues ---- */
function labCaler(D, o, F) {
  const n = o + 1, Jt = { dates: D.dates.slice(0, n), consos: [], facteurs: F.map(f => ({ nom: f.nom, v: f.brut.slice(0, n) })) };
  const M = itgModele({ nom: "s", energie: "e", niveau: "Site", y: D.yFit.slice(0, n) }, Jt);
  return { c: M.c, b: F.map(f => { const x = M.coefs.find(k => k.nom === f.nom); return x ? x.b : 0; }), err: M.err[1], coefs: M.coefs.map(k => k.nom), r2: M.r2 };
}

/* Variante « forcée » : les facteurs météo sont choisis par itgModele comme ci-dessus, puis les facteurs de calendrier
   entrent d'office (les seuils de l'intégration, faits pour choisir des facteurs explicatifs, les écartent presque toujours).
   Même traitement que itgModele : calage, valeurs au-delà de 5 écarts-types robustes écartées, recalage, erreur type robuste. */
function labCalerForce(D, o, F) {
  const meteo = F.filter(f => !f.cal), base = labCaler(D, o, meteo), noms = new Set(base.coefs);
  const lignes = [];
  for (let j = 0; j <= o; j++) if (D.yFit[j] != null && D.yFit[j] !== 0) lignes.push(j);
  const pris = F.filter(f => noms.has(f.nom) || (f.cal && lignes.filter(j => f.brut[j] != null).length >= ITG.dispo * lignes.length));
  const l0 = lignes.filter(j => pris.every(f => f.brut[j] != null)), varie = f => { const v = l0.map(j => f.brut[j]); return Math.max(...v) > Math.min(...v); };
  const X = pris.filter(f => !f.cal || varie(f)), caler = l => itgMco(l.map(j => D.yFit[j]), X.map(f => l.map(j => f.brut[j])));
  let M = l0.length >= 8 ? caler(l0) : null;
  if (!M) return base;
  const refDe = (M, j) => M.c + X.reduce((s, f, k) => s + M.b[k] * f.brut[j], 0);
  const res = l0.map(j => Math.abs(D.yFit[j] - refDe(M, j))), sig = 1.4826 * labMediane(res);
  const ok = l0.filter((j, i) => !(res[i] > 5 * sig));
  M = caler(ok) || M;
  const rel = ok.map(j => refDe(M, j)).map((r, i) => r > 0 ? Math.abs(D.yFit[ok[i]] - r) / r : null).filter(v => v != null).sort((a, b) => a - b);
  const N = rel.length, ddl = N - (X.length + 1);
  return { c: M.c, b: F.map(f => { const k = X.indexOf(f); return k >= 0 ? M.b[k] : 0; }), err: ddl > 0 ? 1.4826 * rel[N >> 1] * Math.sqrt(N / ddl) : null, coefs: X.map(f => f.nom), r2: M.r2 };
}

/* ---- Prévision à l'origine o : la logique de prevPrevoir (pas hebdomadaire), avec des facteurs de calendrier pris à la date visée ---- */
function labPrevoir(D, o, nmax, F, fit) {
  const tO = D.dates[o];
  const pred = (j, t) => { let r = fit.c; for (let k = 0; k < F.length; k++) if (fit.b[k]) r += fit.b[k] * (F[k].cal && t != null ? F[k].cal(t) : F[k].x[j]); return r * 1000; };
  const ref = [];
  for (let j = 0; j <= o; j++) ref.push(D.yWh[j] != null ? pred(j, null) : null);
  const connues = []; for (let j = 0; j <= o; j++) if (D.yWh[j] != null && ref[j] > 0) connues.push(j);
  const tri = connues.map(j => ref[j]).sort((a, b) => a - b), plancher = tri.length ? DERIVE.plancher * tri[Math.floor(tri.length / 2)] : 0;
  const rel = connues.filter(j => ref[j] >= plancher).map(j => [Math.abs(D.yWh[j] - ref[j]) / ref[j], 1]);
  const sC = fit.err > 0 ? fit.err : null, sM = rel.length >= PREV.minPoints ? prevQuantile(rel, PREV.niveau) / PREV.z : null;
  const sigma = sC == null && sM == null ? null : Math.max(sC || 0, sM || 0);
  const out = { central: [], bas: [], haut: [], nCompares: rel.length, sigma, ref };
  for (let k = 1; k <= nmax; k++) {
    const t = tO + 7 * k * JOUR, paires = [];
    let poids = 0, moy = 0;
    for (let j = 0; j <= o; j++) {
      const w = prevPoids("week", t, D.dates[j]);
      if (!(w > 0)) continue;
      const v = pred(j, t); paires.push([v, w]); poids += w; moy += w * v;
    }
    if (paires.length >= 2 && poids >= PREV.minPoids && sigma != null) {
      const c = Math.max(0, moy / poids), marge = PREV.z * sigma * c;
      const bF = Math.min(c, Math.max(0, prevQuantile(paires, (1 - PREV.niveau) / 2))), hF = Math.max(c, prevQuantile(paires, (1 + PREV.niveau) / 2));
      out.central.push(c); out.bas.push(Math.max(0, c - Math.hypot(c - bF, marge))); out.haut.push(c + Math.hypot(hF - c, marge));
    } else { out.central.push(null); out.bas.push(null); out.haut.push(null); }
  }
  return out;
}

/* ---- Facteurs d'une variante à l'origine o ---- */
function labFacteurs(D, o, V) {
  const tr = [];   // lignes de calage : semaines connues, consommation renseignée
  for (let j = 0; j <= o; j++) if (D.yFit[j] != null && D.yFit[j] !== 0) tr.push(j);
  const meteo = [], info = {};
  if (V.meteo === "dj17") meteo.push({ nom: "Tout", brut: D.Tmoy, x: D.TmoyI }, { nom: "DJ17", brut: D.DJ[17], x: D.DJI[17] });
  else if (V.meteo === "djopt") {   // base des degrés-jours : celle qui explique le mieux la consommation connue (R² d'une régression simple)
    let mieux = null;
    for (const b of LAB.bases) {
      const l = tr.filter(j => D.DJ[b][j] != null), f = l.length >= 8 ? itgMco(l.map(j => D.yFit[j]), [l.map(j => D.DJ[b][j])]) : null;
      if (f && (!mieux || f.r2 > mieux.r2)) mieux = { b, r2: f.r2 };
    }
    const b = mieux ? mieux.b : 17; info.base = b;
    meteo.push({ nom: "Tout", brut: D.Tmoy, x: D.TmoyI }, { nom: "DJ" + b, brut: D.DJ[b], x: D.DJI[b] });
  } else if (V.meteo === "3p4p") {   // point de rupture sur la température moyenne de la semaine (ASHRAE Guideline 14) : pente sous Tc, pente au-dessus
    const l = tr.filter(j => D.Tmoy[j] != null), y = l.map(j => D.yFit[j]);
    let mieux = null;
    for (const tc of LAB.tc) {
      const h = l.map(j => Math.max(0, tc - D.Tmoy[j]) * 7), c = l.map(j => Math.max(0, D.Tmoy[j] - tc) * 7);
      for (const X of [[h, c], [h]]) { const f = l.length >= 8 ? itgMco(y, X) : null; if (f && (!mieux || f.r2 > mieux.r2 + 1e-12)) mieux = { tc, r2: f.r2 }; }
    }
    const tc = mieux ? mieux.tc : 17; info.tc = tc;
    const hb = D.Tmoy.map(v => v == null ? null : Math.max(0, tc - v) * 7), cb = D.Tmoy.map(v => v == null ? null : Math.max(0, v - tc) * 7);
    meteo.push({ nom: "Chauffe", brut: hb, x: labInterp(hb) }, { nom: "Douceur", brut: cb, x: labInterp(cb) });
  }
  const F = meteo.slice();
  if (V.cal === "fixe") for (const k of ["ferie", "vacances", "ete", "fellesferie"]) {
    const v = D.dates.map(t => labCalendrier(t)[k]);
    F.push({ nom: k, brut: v, x: v, cal: t => labCalendrier(t)[k] });
  }
  if (V.cal === "profil") {   // semaines à faible occupation repérées dans l'historique connu : écart relatif médian au modèle météo, par numéro de semaine
    const fit0 = labCaler(D, o, meteo), P0 = labPrevoir(D, o, 0, meteo, fit0), parSem = new Map();
    for (const j of tr) if (P0.ref[j] > 0) {
      const w = Math.min(52, semaineISO(D.dates[j]).sem), an = semaineISO(D.dates[j]).an, r = D.yWh[j] / P0.ref[j] - 1;
      if (!parSem.has(w)) parSem.set(w, []); parSem.get(w).push({ an, r });
    }
    const brut = D.dates.map((t, j) => {   // ligne de calage : profil tiré des AUTRES années seulement (sinon le facteur recopierait la semaine elle-même)
      if (j > o) return null;
      const s = semaineISO(t), l = (parSem.get(Math.min(52, s.sem)) || []).filter(x => x.an !== s.an);
      return l.length ? labMediane(l.map(x => x.r)) : null;
    });
    const cible = t => { const l = parSem.get(Math.min(52, semaineISO(t).sem)); return l && l.length ? labMediane(l.map(x => x.r)) : 0; };
    F.push({ nom: "profil", brut, x: brut, cal: cible });
  }
  return { F, info };
}

/* ---- Mesures ---- */
const labVide = () => ({ n: 0, reel: 0, abs: 0, signe: 0, ape: 0, dans: 0, larg: 0, is: 0, absN: 0, signeN: 0, apeN: 0 });
function labAjouter(g, a, c, b, h, nv) {
  const al = LAB.alpha;
  g.n++; g.reel += a; g.abs += Math.abs(c - a); g.signe += c - a; g.ape += Math.abs(c - a) / a; g.dans += a >= b && a <= h ? 1 : 0;
  g.larg += h - b; g.is += (h - b) + 2 / al * Math.max(0, b - a) + 2 / al * Math.max(0, a - h);
  g.absN += Math.abs(nv - a); g.signeN += nv - a; g.apeN += Math.abs(nv - a) / a;
}
function labCles(t, k) {
  const an = new Date(t).getUTCFullYear(), out = ["tout", "an" + an, t >= LAB.confinement[0] && t <= LAB.confinement[1] ? "confinement" : "hors_confinement"];
  out.push(k <= 4 ? "k01_04" : k <= 13 ? "k05_13" : k <= 26 ? "k14_26" : "k27_52");
  return out;
}

async function test() {
  const B = __LABO, t0 = Date.now();
  await itgOuvrir("hebdo_" + B.id + ".csv", new TextEncoder().encode(B.csv).buffer);
  const T = itg.table;
  // correspondance des colonnes décidée par le script (ce qu'une personne corrigerait dans le tableau de l'étape 3)
  const regles = itg.corr.map(x => ({ col: T.colonnes[x.index].intitule, role: x.role, energie: x.energie || null, niveau: x.niveau || null }));
  itg.corr = T.colonnes.map((c, i) => {
    const R = (role, plus) => Object.assign({ index: i, role, nom: c.intitule, raison: "laboratoire", origine: "personne" }, plus);
    if (i === T.iDate) return R("date");
    if (/^ElImp/.test(c.intitule)) return R("consommation", { nom: "Électricité importée", unite: "kWh", energie: "Électricité", niveau: "Site" });
    if (/^Chaleur/.test(c.intitule)) return R("consommation", { nom: "Chaleur", unite: "kWh", energie: "Chaleur", niveau: "Site" });
    if (/^Tout/.test(c.intitule)) return R("facteur", { nom: "Tout" });
    if (c.intitule === "DJ17") return R("facteur", { nom: "DJ17" });
    return R("ignorer");
  });
  itgCalculer(); itgCharger();
  const m = etat.modele, J = itg.jeu, L = prevLecture();
  verifier(m.dates.length === J.dates.length && m.dates.every((t, j) => t === J.dates[j]), "dates du tableau de bord = dates du fichier");
  const col = re => T.colonnes.find(c => re.test(c.intitule)).valeurs;
  const Tmoy = col(/^Tout/), DJ = {}, DJI = {};
  for (const b of LAB.bases) { DJ[b] = col(new RegExp("^DJ" + b + "$")); DJI[b] = labInterp(DJ[b]); }
  labSortie({ type: "batiment", id: B.id, categorie: B.categorie, regles, modeles: itg.modeles.map(x => ({ nom: x.nom, r2: x.r2, coefs: x.coefs.map(k => k.nom), aberrants: x.aberrants, err: x.err[1] })), alertes: m.alertes.length });

  m.series.forEach((sr, i) => {
    const obs = prevObs(sr), tFin = m.dates[obs[obs.length - 1]], idx = new Map(m.dates.map((t, j) => [t, j]));
    const med = labMediane(sr.conso.filter(v => v > 0)), exclu = sr.conso.map(v => v != null && v > LAB.grossier * med);
    const D = { dates: m.dates, yWh: sr.conso, yFit: J.consos[i].y.map(v => v === 0 ? null : v), Tmoy, TmoyI: labInterp(Tmoy), DJ, DJI };
    const base = { id: B.id, categorie: B.categorie, serie: sr.nom, energie: sr.energie };
    const nmaxDe = o => { let r = 0; while (r < LAB.nMax && m.dates[o] + 7 * (r + 1) * JOUR <= tFin + 3.5 * JOUR) r++; return r; };
    const reel = t => { const j = idx.get(t); return j == null || sr.conso[j] == null || exclu[j] ? null : sr.conso[j]; };

    // 1. l'outil tel quel : prevRetro, et les origines qu'il retient pour chaque horizon
    const ensembles = {};
    for (const H of LAB.horizons) {
      const R = prevRetro(sr, H, false);
      if (!R.possible) { labSortie(Object.assign({ type: "mesure", variante: "outil", H, Heff: 0, possible: false }, base)); continue; }
      ensembles[H] = { origines: [...new Set(R.paires.map(p => p.o))], Heff: R.n };
      const acc = {}, brut = labVide();
      for (const p of R.paires) {
        labAjouter(brut, p.reel, p.central, p.bas, p.haut, p.naive);
        const j = idx.get(p.t); if (exclu[j]) continue;
        for (const k of labCles(p.t, p.k)) labAjouter(acc[k] = acc[k] || labVide(), p.reel, p.central, p.bas, p.haut, p.naive);
      }
      labSortie(Object.assign({ type: "mesure", variante: "outil", H, Heff: R.n, origines: ensembles[H].origines.length, possible: true, acc, brut, global: R.global }, base));
    }
    const U = [...new Set(Object.values(ensembles).flatMap(e => e.origines))].sort((a, b) => a - b);
    if (!U.length) return;
    // origines calculées : toutes celles d'au moins 40 semaines d'historique (les plus anciennes servent au recalibrage de la fourchette)
    const toutes = [...new Set(obs.slice(0, -1).filter(o => m.dates[o] - m.dates[0] >= 40 * 7 * JOUR && nmaxDe(o) > 0).concat(U))].sort((a, b) => a - b);

    // 2. contrôle « outil = strict » : depuis le report des corrections, prevRetro recale le modèle à chaque origine (prevRecaler) ;
    //    sa prévision centrale et la fourchette du modèle (avant recalibrage) doivent redonner celles du protocole strict du script
    const controleOutil = Pts => {
      let pire = 0, nb = 0;
      const R = prevRetro(sr, LAB.horizons[LAB.horizons.length - 1], false);
      if (R.possible) for (const p of R.paires) {
        const P = Pts.res.get(p.o); if (!P || P.central[p.k - 1] == null) continue;
        for (const [a, b] of [[P.central[p.k - 1], p.central], [P.bas[p.k - 1], p.basModele], [P.haut[p.k - 1], p.hautModele]]) pire = Math.max(pire, Math.abs(a - b) / Math.max(1, Math.abs(b)));
        nb++;
      }
      labSortie(Object.assign({ type: "controle", nom: "tel_quel", pire, nb }, base));
    };

    // 3. variantes, protocole strict
    const naive = new Map();
    for (const o of toutes) for (let k = 1; k <= nmaxDe(o); k++) naive.set(o * 100 + k, prevNaive(sr, o, m.dates[o] + 7 * k * JOUR, obs).v);
    const cachePoints = new Map();
    const points = V => {   // prévisions centrales et fourchettes du modèle, pour toutes les origines
      const cle = V.meteo + "|" + V.cal + "|" + !!V.nettoyage + "|" + !!V.force;
      if (cachePoints.has(cle)) return cachePoints.get(cle);
      const res = new Map(), infos = [];
      for (const o of toutes) {
        let Dv = D;
        if (V.nettoyage) {   // valeurs grossières (plus de 10 fois la médiane connue) retirées avant calage, erreur et scénarios
          const md = labMediane(D.yFit.slice(0, o + 1).filter(v => v > 0)), sale = v => v != null && v > LAB.grossier * md;
          Dv = Object.assign({}, D, { yFit: D.yFit.map((v, j) => j <= o && sale(v) ? null : v), yWh: D.yWh.map((v, j) => j <= o && v != null && sale(v / 1000) ? null : v) });
        }
        const { F, info } = labFacteurs(Dv, o, V), fit = (V.force ? labCalerForce : labCaler)(Dv, o, F), P = labPrevoir(Dv, o, nmaxDe(o), F, fit);
        P.fit = fit; res.set(o, P);
        if (U.includes(o)) infos.push(Object.assign({ coefs: fit.coefs }, info));
      }
      const r = { res, infos }; cachePoints.set(cle, r);
      return r;
    };
    controleOutil(points({ meteo: "dj17", cal: null }));
    // export pour une méthode extérieure à la page (labo/scripts/chronos3.py) : la série telle que la page la connaît, les origines
    // retenues par horizon, et la prévision centrale du protocole strict à chaque origine (pour retrouver les mêmes paires)
    if (B.exporter) {
      const Pts = points({ meteo: "dj17", cal: null });
      // une ligne par origine : une seule ligne par série dépasserait le tampon de sortie (64 Ko) et serait coupée à la fin du banc
      labSortie(Object.assign({ type: "export", dates: m.dates, conso: sr.conso, exclu: exclu.map(x => x ? 1 : 0), tmoy: Tmoy, dj17: DJ[17], ensembles }, base));
      for (const o of U) labSortie({ type: "export_origine", id: B.id, serie: sr.nom, o, nmax: nmaxDe(o), central: Pts.res.get(o).central, naive: Array.from({ length: nmaxDe(o) }, (x, k) => naive.get(o * 100 + k + 1)) });
    }
    // contrôle « strict » : la vraie fonction prevPrevoir, avec l'équation recalée à l'origine, redonne labPrevoir (variante actuelle)
    {
      const Pts = points({ meteo: "dj17", cal: null }), garde = { eq: L.eq[i], X: L.X, ref: sr.ref, err: sr.err };
      let pire = 0, nb = 0;
      try {
        L.X = m.dates.map((t, j) => m.facteurs.map(f => f.nom === "Tout" ? D.TmoyI[j] : D.DJI[17][j]));
        for (const o of U.filter((x, n) => n % 7 === 0)) {
          const P = Pts.res.get(o), fit = P.fit;
          L.eq[i] = { b1: fit.c, c1: m.facteurs.map(f => fit.b[f.nom === "Tout" ? 0 : 1]), b2: 0, c2: m.facteurs.map(() => 0), saisonnier: false, saisons: [] };
          sr.ref = sr.conso.map((v, j) => v == null ? null : prevModele(L.eq[i], L.X[j], m.dates[j], false));
          sr.err = [0, fit.err > 0 ? fit.err : 0, 0, 0];
          const Q = prevPrevoir(sr, o, P.central.length, false);
          Q.periodes.forEach((p, k) => { if (p.central != null || P.central[k] != null) { for (const [a, b] of [[P.central[k], p.central], [P.bas[k], p.bas], [P.haut[k], p.haut]]) pire = Math.max(pire, Math.abs(a - b) / Math.max(1, Math.abs(b))); nb++; } });
        }
      } finally { Object.assign(L, { X: garde.X }); L.eq[i] = garde.eq; sr.ref = garde.ref; sr.err = garde.err; }
      labSortie(Object.assign({ type: "controle", nom: "strict", pire, nb }, base));
    }

    for (const V of B.variantes) {
      const Pts = points(V), res = Pts.res;
      // fourchette recalibrée sur les prévisions passées dont le réel était connu à l'origine (échéances voisines) :
      // « empirique » : quantiles 10 % et 90 % des écarts relatifs ; « saison » : idem, cibles à ± 6 semaines de la même époque de l'année ;
      // « conforme » : facteur λ appliqué aux demi-largeurs du modèle, λ = quantile 80 % de l'écart rapporté à la demi-largeur (prédiction conforme)
      const memoBande = new Map();
      const bande = (o, k, c) => {
        if (!["empirique", "saison", "conforme"].includes(V.bande) || c == null) return null;
        if (!memoBande.has(o * 100 + k)) memoBande.set(o * 100 + k, bandeCalc(o, k, c));
        return memoBande.get(o * 100 + k);
      };
      const bandeCalc = (o, k, c) => {
        const tO = m.dates[o], t = tO + 7 * k * JOUR, fen = Math.max(2, Math.round(k / 4)), e = [], vues = new Set();
        const md = labMediane(sr.conso.slice(0, o + 1).filter(v => v > 0));
        for (const o2 of toutes) {
          if (o2 >= o) break;
          const P2 = res.get(o2);
          for (let k2 = Math.max(1, k - fen); k2 <= Math.min(P2.central.length, k + fen); k2++) {
            const t2 = m.dates[o2] + 7 * k2 * JOUR; if (t2 > tO) break;
            const j = idx.get(t2), a = j == null ? null : sr.conso[j], c2 = P2.central[k2 - 1];
            if (a == null || !(c2 > 0) || a > LAB.grossier * md) continue;
            if (V.bande === "saison") { const d = Math.abs(prevJourAn(t) - prevJourAn(t2)); if (Math.min(d, 365.25 - d) > 42) continue; }
            if (V.bande === "conforme") {
              const d = a >= c2 ? P2.haut[k2 - 1] - c2 : c2 - P2.bas[k2 - 1];
              if (!(d > 0)) continue;
              e.push([Math.abs(a - c2) / d, 1]);
            } else e.push([a / c2 - 1, 1]);
            vues.add(o2);
          }
        }
        if (e.length < LAB.recal.min || vues.size < LAB.recal.origines) return null;
        if (V.bande === "conforme") { const P = res.get(o), l = prevQuantile(e, PREV.niveau); return [Math.max(0, c - l * (c - P.bas[k - 1])), c + l * (P.haut[k - 1] - c)]; }
        return [Math.max(0, c * (1 + prevQuantile(e, 0.1))), c * (1 + prevQuantile(e, 0.9))];
      };
      for (const H of LAB.horizons) {
        const E = ensembles[H];
        if (!E) continue;
        const acc = {}; let manque = 0, recal = 0, total = 0;
        for (const o of E.origines) {
          const P = res.get(o);
          if (!P) { manque += E.Heff; continue; }
          for (let k = 1; k <= E.Heff; k++) {
            const t = m.dates[o] + 7 * k * JOUR, a = reel(t);
            if (a == null) continue;
            const c = P.central[k - 1];
            if (c == null) { manque++; continue; }
            let b = P.bas[k - 1], h = P.haut[k - 1];
            const bb = bande(o, k, c); total++;
            if (bb) { [b, h] = bb; recal++; }
            for (const cle of labCles(t, k)) labAjouter(acc[cle] = acc[cle] || labVide(), a, c, b, h, naive.get(o * 100 + k));
          }
        }
        labSortie(Object.assign({ type: "mesure", variante: V.nom, H, Heff: E.Heff, origines: E.origines.length, possible: true, acc, manque, partRecal: total ? recal / total : null,
          infos: H === LAB.horizons[0] ? Pts.infos : undefined }, base));
      }
    }
  });
  labSortie({ type: "fin", id: B.id, ms: Date.now() - t0 });
}
