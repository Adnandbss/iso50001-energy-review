/* Laboratoire de détection des dérives : code exécuté DANS la portée de l'outil assemblé (outillage/banc.js), un bâtiment par exécution.
   Entrée : __LABO_DRV = { id, categorie, csv, plan } (préparé par derives.js, qui place derives-commun.js en tête).
   Sortie : une ligne « @@ » + JSON par résultat.

   Rien n'est réécrit : le bâtiment est chargé par l'intégration (itgOuvrir, itgCalculer, itgCharger), la référence est recalée par
   prevRecaler (itgModele sur les seules semaines connues) et prolongée par prevModele, et la détection est derives() de la page,
   appliquée à un modèle réduit à la seule série étudiée, tronquée à la semaine t. Les états globaux touchés (etat.modele,
   cacheDerives, prevMemo.recalages) sont toujours rétablis. */
const DLB = {
  historique: 52,             // semaines comparées exigées avant un début de dérive (et avant le premier suivi des fausses alertes)
  fenetre: 26,                // suivi après le début : 26 semaines au plus
  confinement: [Date.UTC(2020, 2, 9), Date.UTC(2020, 4, 4)]   // fermeture des écoles et crèches au printemps 2020 (LAB.confinement)
};
const dlbSortie = o => console.log("@@" + JSON.stringify(o));
const dlbEcartRel = (a, b) => Math.abs(a - b) / Math.max(1, Math.abs(b));

/* ---- Chargement d'un CSV hebdomadaire, comme une personne : la correspondance des colonnes de labo-banc.js ---- */
async function dlbCharger(nom, csv) {
  await itgOuvrir(nom, new TextEncoder().encode(csv).buffer);
  const T = itg.table;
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
  return etat.modele;
}

/* ---- Références ---- */
/* Figée : calée par prevRecaler sur les semaines ≤ o, prolongée par prevModele sur toutes les semaines relevées. */
function dlbRefFigee(sr, o) {
  const r = prevRecaler(sr, o);
  if (!r) return null;
  const m = etat.modele, L = prevLecture();
  return { err: r.err, ref: m.dates.map((t, j) => sr.conso[j] != null ? prevModele(r.e, L.X[j], t, false) : null) };
}
/* Recalée : calée par prevRecaler sur tout ce qui est connu à t (dérive comprise). */
function dlbRefRecalee(sr, t) {
  const r = prevRecaler(sr, t);
  return r ? { err: r.err, ref: r.ref } : null;
}

/* ---- Détection : derives() de la page sur la seule série, conso et référence masquées après t ---- */
function dlbDetecter(sr, conso, ref, err, t) {
  const m = etat.modele, garde = { modele: m, cache: cacheDerives }, coupe = v => v.map((x, j) => j <= t ? x : null);
  const e = sr.err.slice(); e[RANG[sr.pas]] = err;
  const srT = Object.assign({}, sr, { conso: coupe(conso), ref: coupe(ref), err: e });
  try {
    etat.modele = Object.assign({}, m, { series: [srT] }); cacheDerives = null;
    return derives().analyses[0];
  } finally { etat.modele = garde.modele; cacheDerives = garde.cache; }
}
const dlbOuvertSur = A => A.episodes.find(ep => ep.ouvert && ep.sens === "surconsommation") || null;
const dlbOuvert = A => A.episodes.find(ep => ep.ouvert) || null;
const dlbResumeEp = ep => ({ debut: ep.debut, fin: ep.fin, ecart: ep.ecart, n: ep.n, sens: ep.sens, ouvert: ep.ouvert });
function dlbComparerEpisodes(a, b) {   // nombre d'écarts entre deux listes d'épisodes (même ordre chronologique)
  if (a.length !== b.length) return { egal: false, motif: "nombre " + a.length + " ≠ " + b.length, pire: Infinity };
  let pire = 0, egal = true;
  a.forEach((x, k) => {
    const y = b[k];
    if (x.debut !== y.debut || x.fin !== y.fin || x.ouvert !== y.ouvert || x.sens !== y.sens) egal = false;
    pire = Math.max(pire, dlbEcartRel(x.ecart, y.ecart));
  });
  return { egal: egal && pire <= 1e-9, pire, motif: egal ? null : "dates, sens ou état différents" };
}

/* ---- Contrôle C1 : prevRecaler à la dernière semaine redonne la référence et l'erreur de la page ; la détection sur la série seule redonne ses épisodes ---- */
function dlbControleC1(sr, i, base) {
  const m = etat.modele, tFin = m.dates.length - 1, R = dlbRefRecalee(sr, tFin), Dp = derives(), page = Dp.analyses[i].episodes.map(dlbResumeEp);
  let pireRef = 0, nRef = 0, pireJ = null, manque = 0;
  m.dates.forEach((t, j) => {
    const a = R && R.ref[j], b = sr.ref[j];
    if (sr.conso[j] == null || b == null) return;
    if (a == null) { manque++; return; }
    const e = dlbEcartRel(a, b); nRef++;
    if (e > pireRef) { pireRef = e; pireJ = j; }
  });
  const errPage = sr.err[RANG[sr.pas]], errR = R ? R.err : null;
  const meca = dlbComparerEpisodes(dlbDetecter(sr, sr.conso, sr.ref, errPage, tFin).episodes.map(dlbResumeEp), page);
  const recal = R ? dlbComparerEpisodes(dlbDetecter(sr, sr.conso, R.ref, R.err, tFin).episodes.map(dlbResumeEp), page) : { egal: false, pire: Infinity, motif: "pas de recalage" };
  const res = { pireRef, nRef, manque, semainePire: pireJ == null ? null : isoJour(m.dates[pireJ]), errPage, errRecalee: errR, ecartErr: errR == null ? null : Math.abs(errR - errPage),
    episodesPage: page.length, mecanique: meca, recalage: recal, aberrants: periodesAberrantes(sr).size };
  res.ok = !!R && pireRef <= 1e-9 && manque === 0 && res.ecartErr <= 1e-12 && meca.egal && recal.egal;
  // Écart attendu : l'intégration cale sur les facteurs bruts (une semaine sans température est hors calage), prevRecaler sur la grille
  // FACTEURS INF, où itgGrilles a interpolé le facteur manquant (la semaine entre dans le calage). Vérification de l'explication :
  // les mêmes semaines retirées de la consommation, prevRecaler doit redonner la référence de la page sur toutes les autres.
  const J = itg.jeu, trous = m.dates.map((t, j) => j).filter(j => sr.conso[j] != null && J.facteurs.some(f => f.v[j] == null));
  res.semainesSansFacteur = trous.map(j => isoJour(m.dates[j]));
  if (!res.ok && trous.length) {
    const sans = Object.assign({}, sr, { conso: sr.conso.map((v, j) => trous.includes(j) ? null : v) }), garde = prevMemo.recalages;
    try {
      prevMemo.recalages = new Map();
      const R2 = dlbRefRecalee(sans, tFin);
      let pire = 0;
      m.dates.forEach((t, j) => { if (sans.conso[j] != null && sr.ref[j] != null) pire = Math.max(pire, R2 && R2.ref[j] != null ? dlbEcartRel(R2.ref[j], sr.ref[j]) : Infinity); });
      res.explication = { pireRef: pire, ecartErr: R2 ? Math.abs(R2.err - errPage) : null };
      res.explique = pire <= 1e-9 && res.explication.ecartErr <= 1e-12 && meca.egal;
    } finally { prevMemo.recalages = garde; }
  }
  dlbSortie(Object.assign({ type: "controle", nom: "C1" }, base, res));
  return res;
}

/* ---- Contrôle C2 : la même injection passée par le CSV (itgOuvrir, itgCalculer, itgCharger) redonne la consommation injectée en mémoire ---- */
async function dlbControleC2(B, iSerie, o, forme, a) {
  const m = etat.modele, sr = m.series[iSerie], nom = sr.nom;
  const memoire = sr.conso.map((v, j) => v == null ? null : v * (1 + DERIVES_LAB.multiplicateur(forme, a, j - o)));
  const lignes = B.csv.replace(/\r/g, "").split("\n"), tete = lignes[0].split(";"), col = tete.findIndex(x => /^ElImp/.test(x)), parDate = new Map(m.dates.map((t, j) => [t, j]));
  const injecte = lignes.map((l, k) => {
    if (!k || !l.trim()) return l;
    const c = l.split(";"), d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(c[0]), j = d ? parDate.get(Date.UTC(+d[1], +d[2] - 1, +d[3])) : null;
    if (j == null || c[col] === "") return l;
    const f = 1 + DERIVES_LAB.multiplicateur(forme, a, j - o);
    if (f !== 1) c[col] = String(+c[col] * f);
    return c.join(";");
  }).join("\n");
  const m2 = await dlbCharger("hebdo_" + B.id + "_injecte.csv", injecte), sr2 = m2.series.find(s => s.nom === nom);
  let pire = 0, nb = 0, nulls = 0;
  const memeDates = m2.dates.length === m.dates.length && m2.dates.every((t, j) => t === m.dates[j]);
  if (sr2 && memeDates) memoire.forEach((v, j) => { if ((v == null) !== (sr2.conso[j] == null)) nulls++; else if (v != null) { pire = Math.max(pire, dlbEcartRel(sr2.conso[j], v)); nb++; } });
  const res = { serie: nom, o: isoJour(m.dates[o]), forme, a, pire, nb, nulls, memeDates, ok: !!sr2 && memeDates && nulls === 0 && pire <= 1e-9 };
  dlbSortie(Object.assign({ type: "controle", nom: "C2", id: B.id }, res));
  return res;
}

/* ---- Suivi semaine par semaine après un début o ----
   À chaque semaine t = o … o + 25 : référence de la semaine (refDe), détection sur la série tronquée à t. La détection est la première
   semaine où un épisode de surconsommation est ouvert ; le délai compte les semaines de dérive déjà vues (1 = dès la première).
   Après la détection, on saute à la dernière semaine de la fenêtre (mesure du biais en fin de fenêtre). */
function dlbMesureEp(ep, A, sr, o, part, t) {
  if (!ep) return null;
  const d = ep.iFin - ep.n + 1;
  let injecte = 0;
  for (let j = 0; j <= t; j++) { const b = A.S.idx[j]; if (j >= o && b >= d && b <= ep.iFin && A.ecart[b] != null && sr.conso[j] != null) injecte += sr.conso[j] * part(j - o); }
  return { estime: ep.ecart, injecte, pct: ep.pct, n: ep.n, debut: isoJour(ep.debut) };
}
function dlbSuivre(sr, o, conso, part, refDe) {
  const F = DLB.fenetre, res = { detecte: false, delai: null, aDet: null, aFin: null };
  for (let k = 0; k < F; k++) {
    const t = o + k, R = refDe(t);
    if (!R) continue;
    const A = dlbDetecter(sr, conso, R.ref, R.err, t), ep = dlbOuvertSur(A);
    if (ep && !res.detecte) { Object.assign(res, { detecte: true, delai: k + 1, aDet: dlbMesureEp(ep, A, sr, o, part, t) }); if (k < F - 1) k = F - 2; }
    if (k === F - 1) res.aFin = dlbMesureEp(ep, A, sr, o, part, t);
  }
  return res;
}
const dlbInjecter = (sr, o, forme, a) => {
  const part = k => DERIVES_LAB.multiplicateur(forme, a, k);
  return { part, conso: sr.conso.map((v, j) => v == null ? null : v * (1 + part(j - o))) };
};

/* ---- États de la série non modifiée, référence recalée à chaque semaine (ce que fait la page quand le fichier s'allonge) ---- */
function dlbEtats(sr, tDebut, tFin) {
  const etats = new Map();
  for (let t = tDebut; t <= tFin; t++) {
    const R = dlbRefRecalee(sr, t);
    if (!R) { etats.set(t, null); continue; }
    const A = dlbDetecter(sr, sr.conso, R.ref, R.err, t), sur = dlbOuvertSur(A);
    etats.set(t, { ouvert: !!dlbOuvert(A), sur: sur ? { debut: sur.debut } : null });
  }
  return etats;
}

async function test() {
  const B = __LABO_DRV, P = B.plan, t0 = Date.now();
  const m = await dlbCharger("hebdo_" + B.id + ".csv", B.csv), L = prevLecture();
  verifier(m.dates.every((t, j) => !j || t > m.dates[j - 1]), "dates croissantes");
  verifier(m.series.every(sr => sr.pas === "week" && RANG[sr.pas] === 1), "séries au pas hebdomadaire");
  const depart = JSON.stringify(derives().episodes.map(dlbResumeEp));
  dlbSortie({ type: "batiment", id: B.id, categorie: B.categorie, series: m.series.map(sr => ({ nom: sr.nom, energie: sr.energie, err: sr.err[1], r2: sr.r2 })), lecture: L.ok });

  const c1 = [];
  m.series.forEach((sr, i) => {
    const base = { id: B.id, categorie: B.categorie, serie: sr.nom, energie: sr.energie };
    c1.push(dlbControleC1(sr, i, base));
    const ts = Date.now(), obs = prevObs(sr), H = DLB.historique, F = DLB.fenetre;
    if (obs.length < H + F) { dlbSortie(Object.assign({ type: "plan", candidats: 0, admissibles: 0, debuts: [], exclues: { historique: 1 } }, base)); return; }
    const tDebut = obs[H - 1], tFin = obs[obs.length - 1], releve = new Set(obs);
    // 1. états de la série non modifiée, de la semaine où 52 semaines comparées sont connues jusqu'à la fin
    prevMemo.recalages = new Map();
    const etats = dlbEtats(sr, tDebut, tFin);
    // 2. débuts admissibles : 52 semaines comparées avant, 26 semaines après, semaine relevée, aucun épisode ouvert la semaine d'avant
    //    (la semaine d'avant, les deux modes ont la même référence : celle calée sur les semaines ≤ o − 1)
    const exclues = { nonReleve: 0, ouvert: 0, calage: 0 }, candidats = [];
    for (let o = tDebut + 1; o + F - 1 <= tFin; o++) candidats.push(o);
    const adm = DERIVES_LAB.debutsAdmissibles(candidats, o => {
      if (!releve.has(o)) { exclues.nonReleve++; return false; }
      const e = etats.get(o - 1);
      if (!e) { exclues.calage++; return false; }
      if (e.ouvert) { exclues.ouvert++; return false; }
      return true;
    });
    const debuts = DERIVES_LAB.choisirDebuts(adm, DERIVES_LAB.mulberry32(DERIVES_LAB.graineDe(B.id, sr.nom, P.graine)));
    dlbSortie(Object.assign({ type: "plan", candidats: candidats.length, admissibles: adm.length, debuts: debuts.map(o => isoJour(m.dates[o])), exclues, msEtats: Date.now() - ts }, base));
    // 3. référence figée, calée avant le début : témoin, tailles et formes, contrôles C4 (taille 0) et C5 (marche de +100 %)
    for (const o of debuts) {
      const Rf = dlbRefFigee(sr, o - 1), refDe = () => Rf, cas = { mode: "figee", o: isoJour(m.dates[o]) };
      const temoin = dlbSuivre(sr, o, sr.conso, () => 0, refDe);
      const ligne = (forme, a, r) => dlbSortie(Object.assign({ type: "cas" }, base, cas, { forme, a, detecte: r.detecte, delai: r.delai, aDet: r.aDet, aFin: r.aFin,
        temoinDetecte: temoin.detecte, temoinDelai: temoin.delai }));
      for (const forme of P.formes) for (const a of P.tailles) { const I = dlbInjecter(sr, o, forme, a); ligne(forme, a, dlbSuivre(sr, o, I.conso, I.part, refDe)); }
      const I0 = dlbInjecter(sr, o, "marche", 0), r0 = dlbSuivre(sr, o, I0.conso, I0.part, refDe);
      dlbSortie(Object.assign({ type: "controle", nom: "C4" }, base, cas, { ok: r0.detecte === temoin.detecte && r0.delai === temoin.delai, detecte: r0.detecte, delai: r0.delai, temoinDetecte: temoin.detecte, temoinDelai: temoin.delai }));
      const I5 = dlbInjecter(sr, o, "marche", P.c5), r5 = dlbSuivre(sr, o, I5.conso, I5.part, refDe);
      dlbSortie(Object.assign({ type: "c5" }, base, cas, { a: P.c5, detecte: r5.detecte, delai: r5.delai, err: Rf.err }));
    }
    const tsRecalee = Date.now();
    // 4. référence recalée à chaque semaine sur tout ce qui est connu, dérive comprise. Témoin : les états de la série non modifiée.
    for (const o of debuts) {
      const cas = { mode: "recalee", o: isoJour(m.dates[o]) };
      let tw = null;
      for (let t = o; t < o + F && tw == null; t++) if (etats.get(t) && etats.get(t).sur) tw = t;
      const temoin = { detecte: tw != null, delai: tw == null ? null : tw - o + 1 };
      const suivreRecale = (forme, a) => {
        const I = dlbInjecter(sr, o, forme, a), srI = Object.assign({}, sr, { conso: I.conso });
        prevMemo.recalages = new Map();                                   // la série injectée n'est pas dans le modèle : son recalage ne doit rien hériter
        return dlbSuivre(srI, o, I.conso, I.part, t => dlbRefRecalee(srI, t));
      };
      for (const forme of P.formes) for (const a of P.tailles) {
        const r = suivreRecale(forme, a);
        dlbSortie(Object.assign({ type: "cas" }, base, cas, { forme, a, detecte: r.detecte, delai: r.delai, aDet: r.aDet, aFin: r.aFin, temoinDetecte: temoin.detecte, temoinDelai: temoin.delai }));
      }
      const r0 = suivreRecale("marche", 0);
      dlbSortie(Object.assign({ type: "controle", nom: "C4" }, base, cas, { ok: r0.detecte === temoin.detecte && r0.delai === temoin.delai, detecte: r0.detecte, delai: r0.delai, temoinDetecte: temoin.detecte, temoinDelai: temoin.delai }));
    }
    const msRecalee = Date.now() - tsRecalee;
    // 5. fausses alertes : suivi continu de la série non modifiée, après les 52 premières semaines comparées. Une alerte = un épisode de
    //    surconsommation ouvert à t alors qu'aucun ne l'était à t − 1, ou que son début a changé. En mode figé, la référence est calée
    //    une fois sur les 52 premières semaines comparées.
    const RF0 = dlbRefFigee(sr, tDebut), figes = new Map();
    for (let t = tDebut; t <= tFin; t++) { const s = RF0 ? dlbOuvertSur(dlbDetecter(sr, sr.conso, RF0.ref, RF0.err, t)) : null; figes.set(t, s ? { sur: { debut: s.debut } } : { sur: null }); }
    for (const [mode, E] of [["figee", figes], ["recalee", etats]]) {
      const alertes = [];
      let semaines = 0, semainesHorsFermeture = 0, semainesHors2020 = 0;
      for (let t = tDebut + 1; t <= tFin; t++) {
        const d = m.dates[t], ferme = d >= DLB.confinement[0] && d <= DLB.confinement[1], an2020 = new Date(d).getUTCFullYear() === 2020;
        semaines++; if (!ferme) semainesHorsFermeture++; if (!an2020) semainesHors2020++;
        const a = E.get(t), b = E.get(t - 1), s = a && a.sur, p = b && b.sur;
        if (s && (!p || p.debut !== s.debut)) alertes.push({ t: isoJour(d), debut: isoJour(s.debut), ferme, an2020 });
      }
      dlbSortie(Object.assign({ type: "alertes" }, base, { mode, semainesSuivies: semaines, semainesHorsFermeture, semainesHors2020, alertes: alertes.length,
        alertesHorsFermeture: alertes.filter(x => !x.ferme).length, alertesHors2020: alertes.filter(x => !x.an2020).length, dates: alertes.map(x => x.t) }));
    }
    // 6. détection a posteriori : marche de D semaines terminée, série analysée en entier. Figée : référence calée avant le début ;
    //    recalée : modèle calé sur tout le fichier injecté. Détectée si un épisode de surconsommation recouvre la dérive.
    const tTout = m.dates.length - 1;
    for (const o of debuts) {
      const Rf = dlbRefFigee(sr, o - 1);
      for (const D of P.aPosteriori) for (const a of [0].concat(P.tailles)) {
        const part = k => k < D ? DERIVES_LAB.multiplicateur("marche", a, k) : 0, conso = sr.conso.map((v, j) => v == null ? null : v * (1 + part(j - o))), srI = Object.assign({}, sr, { conso });
        const recouvre = A => A.episodes.some(ep => ep.sens === "surconsommation" && ep.debut <= m.dates[o + D - 1] && ep.fin >= m.dates[o]);
        prevMemo.recalages = new Map();
        const Rr = dlbRefRecalee(srI, tTout);
        dlbSortie(Object.assign({ type: "aposteriori" }, base, { o: isoJour(m.dates[o]), D, a,
          figee: recouvre(dlbDetecter(sr, conso, Rf.ref, Rf.err, tTout)), recalee: Rr ? recouvre(dlbDetecter(srI, conso, Rr.ref, Rr.err, tTout)) : null }));
      }
    }
    dlbSortie(Object.assign({ type: "temps" }, base, { ms: Date.now() - ts, msRecalee }));
  });
  // l'état de la page n'a pas bougé : la détection complète redonne la liste du départ
  cacheDerives = null;
  verifier(JSON.stringify(derives().episodes.map(dlbResumeEp)) === depart, "état de la page rétabli après les mesures");
  if (P.controleCsv) {
    const i = m.series.findIndex(s => /^Électricité/.test(s.nom)), obs = prevObs(m.series[i]);
    await dlbControleC2(B, i, obs[Math.floor(obs.length / 2)], "rampe", 0.1);
  }
  dlbSortie({ type: "fin", id: B.id, ms: Date.now() - t0 });
}
