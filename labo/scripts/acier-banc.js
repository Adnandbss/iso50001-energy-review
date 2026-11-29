/* Seconde validation du laboratoire : une aciérie (UCI, jeu 851, 2018), code exécuté DANS la portée de l'outil assemblé (outillage/banc.js).
   Entrée : __ACIER = { csvJour, csvComplet, csvBrut, variantes } (préparé par mesurer_acier.js). Sortie : une ligne « @@ » + JSON par résultat.
   L'outil n'est pas modifié : le script appelle ses fonctions comme le ferait la page.

   Partie A, « passer par l'outil comme une personne » : le fichier au quart d'heure, le fichier journalier avec toutes les colonnes
   d'origine (ce que proposent les règles de l'intégration), puis le fichier journalier avec la correspondance d'une personne ; ce que
   la page Prévision et la Vue d'ensemble en disent.
   Partie B, « protocole strict » : à chaque origine, modèle recalé par itgModele sur les seuls jours connus (même entrée que prevRecaler),
   facteurs calendaires pris à la date visée (ils sont connus d'avance), fourchette du modèle et fourchette conforme (prevLambdas). */
const ACI = {
  horizons: [7, 28, 91, 182], debut: 55,          // première origine : 56e jour (8 semaines de calage)
  alpha: 0.2, controles: 10, logiquePage: 5,      // Winkler à 80 % ; origines du contrôle de recalage ; échéances notées pour la logique de la page
  tranches: [[1, 7], [8, 28], [29, 91], [92, 182]],
  reference: ["Semaine ouvrée", "Férié", "Dimanche"]   // facteurs de la correspondance choisie par la personne (variante de référence)
};
const aciSortie = o => console.log("@@" + JSON.stringify(o));
const aciEnc = s => new TextEncoder().encode(s).buffer;
const aciMediane = a => { const b = a.filter(v => v != null).sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : null; };
const aciRegles = T => itg.corr.map(x => ({ col: T.colonnes[x.index].intitule, role: x.role, energie: x.energie || null, niveau: x.niveau || null, unite: x.unite || null, raison: x.raison || null }));
const aciModeles = () => itg.modeles.map(x => ({ nom: x.nom, n: x.n, c: x.c, r2: x.r2, coefs: x.coefs.map(k => ({ nom: k.nom, b: k.b, r: k.r })), err: x.err[0], aberrants: x.aberrants, ecartes: x.ecartes.map(k => ({ nom: k.nom, motif: k.motif })) }));
const aciMessages = l => { const g = LANGUE; LANGUE = "fr"; try { return l.map(itgMessage); } finally { LANGUE = g; } };
const aciTexte = n => { const g = LANGUE; LANGUE = "fr"; try { return texteDe(n).replace(/\s+/g, " ").trim(); } finally { LANGUE = g; } };

/* ---- Partie A : l'outil, comme une personne ---- */
async function aciPartieA(B) {
  // 1. le fichier d'origine, au quart d'heure
  if (B.csvBrut) {
    await itgOuvrir("Steel_industry_data.csv", aciEnc(B.csvBrut));
    const T = itg.table;
    verifier(T.bloquants.some(b => b[0] === "infra" && b[1] === 15), "fichier au quart d'heure : bloqué (relevé toutes les 15 minutes)");
    aciSortie({ type: "A_brut", lignes: T.dates.length, bloquants: T.bloquants, messages: aciMessages(T.bloquants), avert: T.avert });
  }
  // 2. le fichier journalier avec toutes les colonnes d'origine : ce que proposent les règles, et le calage qui en sort
  await itgOuvrir("acier_jour_complet.csv", aciEnc(B.csvComplet));
  let T = itg.table;
  const reglesComplet = aciRegles(T);
  itgCalculer();
  aciSortie({ type: "A_complet", pas: T.pas, dates: T.dates.length, avert: T.avert, messages: aciMessages(T.avert), regles: reglesComplet, modeles: aciModeles() });
  // 3. le fichier journalier converti : proposition des règles, puis correspondance d'une personne
  await itgOuvrir("acier_jour.csv", aciEnc(B.csvJour));
  T = itg.table;
  verifier(!T.bloquants.length, "fichier journalier : aucun blocage");
  verifier(T.pas === "day" && T.dates.length === 365, "fichier journalier : pas « jour », 365 dates");
  const reglesJour = aciRegles(T);
  // règle de l'historique court telle qu'elle était avant la correction du 28 novembre 2026 (écart entre première et dernière date, dernière période oubliée)
  const ecartJours = (T.dates[T.dates.length - 1] - T.dates[0]) / JOUR, avant = ecartJours < 365 ? ["court", Math.max(1, Math.round(ecartJours / 30.4))] : null;
  itgCalculer();
  const modelesRegles = aciModeles();
  itg.corr = T.colonnes.map((c, i) => {
    const R = (role, plus) => Object.assign({ index: i, role, nom: c.intitule, raison: "laboratoire", origine: "personne" }, plus);
    if (i === T.iDate) return R("date");
    if (/^Consommation/.test(c.intitule)) return R("consommation", { nom: "Électricité", unite: "kWh", energie: "Électricité", niveau: "Site" });
    if (ACI.reference.includes(c.intitule)) return R("facteur", { nom: c.intitule });
    return R("ignorer");
  });
  itgCalculer(); itgCharger();
  const m = etat.modele, J = itg.jeu, sr = m.series[0];
  verifier(m.dates.length === J.dates.length && m.dates.every((t, j) => t === J.dates[j]), "dates du tableau de bord = dates du fichier");
  verifier(prevLecture().fidele[0].ok, "la relecture des équations redonne la référence du tableau de bord");
  aciSortie({ type: "A_jour", pas: T.pas, dates: T.dates.length, bloquants: T.bloquants, avert: T.avert, messages: aciMessages(T.avert), regles: reglesJour, modelesRegles,
    corr: aciRegles(T), modeles: aciModeles(), series: m.series.length, facteurs: m.facteurs.map(f => f.nom), ecartJours, avantCorrection: avant ? { avert: avant, message: aciMessages([avant])[0] } : null });

  // 4. la page Prévision : horizons, test rétrospectif, prévision 2019
  const horizons = prevHorizons(sr), obs = prevObs(sr);
  // ce que la règle des poids permet, recalculé ici sans prevRetro : à chaque origine, échéances consécutives dont le poids d'historique atteint PREV.minPoids
  const okDe = o => { let k = 0; const tO = m.dates[o];
    for (;;) { const t = prevDate(sr.pas, tO, k + 1); if (t > m.dates[obs[obs.length - 1]] + 0.5 * JOUR) return k;
      let w = 0, np = 0; for (let j = 0; j <= o; j++) { const x = prevPoids(sr.pas, t, m.dates[j]); if (x > 0) { w += x; np++; } }
      if (np < 2 || w < PREV.minPoids) return k; k++; } };
  const oks = obs.slice(0, -1).map(o => ({ o, ok: okDe(o) })).filter(x => x.ok > 0);
  const retros = [];
  for (const n of [91, 182, 365]) {
    const R = prevRetro(sr, n, false);
    let H = 0, attendues = [];
    for (let k = Math.min(n, Math.max(0, ...oks.map(x => x.ok))); k >= R.min && !H; k--) { const l = oks.filter(x => x.ok >= k); if (l.length >= PREV.minOrigines) { H = k; attendues = l.map(x => x.o); } }
    const vues = R.possible ? [...new Set(R.paires.map(p => p.o))].sort((a, b) => a - b) : [];
    verifier(R.possible === (H > 0) && (!H || (R.n === H && vues.length === attendues.length && vues.every((o, i) => o === attendues[i]))), "test rétrospectif à " + n + " jours : origines et échéance = celles que permet la règle des poids (PREV.minPoids)");
    retros.push({ nVoulu: n, possible: R.possible, n: R.n, origines: R.origines, min: R.min, nPaires: R.nPaires || 0, nCibles: R.nCibles || 0, de: R.de ? isoJour(R.de) : null, a: R.a ? isoJour(R.a) : null,
      global: R.global || null, partRecal: R.partRecal == null ? null : R.partRecal, nAn1: R.nAn1 || 0, recale: R.recale, dates: vues.map(o => isoJour(m.dates[o])),
      paires: R.possible ? R.paires.map(p => ({ o: isoJour(m.dates[p.o]), k: p.k, t: isoJour(p.t), reel: p.reel, central: p.central, bas: p.bas, haut: p.haut, naive: p.naive })) : [] });
  }
  // origine la plus tardive à 7 jours d'avance sans le recours aux premiers jours de janvier : la fenêtre de ± 10 jours ne suffit pas seule
  const sansJanvier = k => (11 - k) * (12 - k) / 22;   // poids des seules lignes de la fenêtre qui précèdent la cible de k jours ou plus
  Object.assign(prevEtat, { horizon: 3, derive: false, cumul: "annee", serie: sr.nom });
  const K = prevCalcul(sr), tot = p => ({ central: somme(p.map(x => x.central)), bas: somme(p.map(x => x.bas)), haut: somme(p.map(x => x.haut)) });
  const page = h("div", null, prevPage());
  const constat = trouver(page, x => x.classList && x.classList.contains("prev-reponse"))[0];
  // la Vue d'ensemble, recalculée
  accMemo = null;
  const KA = accCalcul();
  aciSortie({ type: "A_page", fidele: prevLecture().fidele[0], horizons, retros, poidsFenetre: [5, 6, 7].map(k => ({ k, poids: sansJanvier(k) })),
    prevision: { horizon: K.horizon.n, tot3: tot(K.P.periodes.slice(0, K.horizon.n)), att: K.att.ok ? { lib: K.att.lib, n: K.att.n, nReel: K.att.nReel, reel: K.att.reel, central: K.att.central, bas: K.att.bas, haut: K.att.haut } : null,
      lambdas: K.P.lambdas ? [...new Set(K.P.lambdas)] : null, premier: isoJour(K.P.periodes[0].t), dernier: isoJour(K.P.periodes[K.P.periodes.length - 1].t), sigma: K.P.sigma },
    constat: constat ? aciTexte(constat) : null,
    accueil: { titre: (() => { const g = LANGUE; LANGUE = "fr"; try { return accTitre(KA); } finally { LANGUE = g; } })(), sous: (() => { const g = LANGUE; LANGUE = "fr"; try { return accSous(KA); } finally { LANGUE = g; } })(),
      pct: KA.bilan.pct, mois: KA.bilan.mois, reel: KA.bilan.reel, ref: KA.bilan.ref } });
  return { T, m, sr, obs };
}

/* ---- Partie B : protocole strict ----
   Origines : chaque jour depuis le 56e (8 semaines de calage) ; pour un horizon H, celles qui laissent H jours de réel derrière elles.
   À chaque origine o : modèle recalé par itgModele sur les jours ≤ o, avec exactement l'entrée de prevRecaler (kWh, 0 = manquant,
   relevés aberrants retirés) ; prévision du jour visé = modèle(facteurs à cette date) ; fourchette c ± z·σ·c, σ calculé comme
   prevPrevoir (plus grande de l'erreur du modèle et du quantile 80 % des écarts relatifs connus ÷ z) ; fourchette conforme : λ de la vraie
   prevLambdas, avec les seules comparaisons dont le réel était connu à l'origine, appliqué par prevBorner. */
function aciCsv(texte) {   // CSV « ; » écrit par convertir_acier.py : colonne -> valeurs (nombres quand c'en sont)
  const l = texte.trim().split(/\r?\n/).map(x => x.split(";")), out = {};
  l[0].forEach((c, i) => { out[c] = l.slice(1).map(r => r[i] === "" || r[i] == null ? null : isFinite(+r[i]) ? +r[i] : r[i]); });
  return out;
}
const aciVide = () => ({ n: 0, reel: 0, abs: 0, signe: 0, ape: 0, dansM: 0, largM: 0, isM: 0, dansC: 0, largC: 0, isC: 0, recal: 0, absN1: 0, signeN1: 0, apeN1: 0, absN2: 0, signeN2: 0, apeN2: 0 });
const aciWinkler = (a, b, h) => (h - b) + 2 / ACI.alpha * Math.max(0, b - a) + 2 / ACI.alpha * Math.max(0, a - h);
function aciAjouter(g, a, c, pm, pc, n1, n2, recal) {
  g.n++; g.reel += a; g.abs += Math.abs(c - a); g.signe += c - a; g.ape += Math.abs(c - a) / a;
  g.dansM += a >= pm.bas && a <= pm.haut ? 1 : 0; g.largM += pm.haut - pm.bas; g.isM += aciWinkler(a, pm.bas, pm.haut);
  g.dansC += a >= pc.bas && a <= pc.haut ? 1 : 0; g.largC += pc.haut - pc.bas; g.isC += aciWinkler(a, pc.bas, pc.haut); g.recal += recal ? 1 : 0;
  g.absN1 += Math.abs(n1 - a); g.signeN1 += n1 - a; g.apeN1 += Math.abs(n1 - a) / a;
  g.absN2 += Math.abs(n2 - a); g.signeN2 += n2 - a; g.apeN2 += Math.abs(n2 - a) / a;
}

function aciPartieB(B, A) {
  const { m, sr } = A, N = m.dates.length, ab = periodesAberrantes(sr);
  verifier(m.dates.every((t, j) => !j || t - m.dates[j - 1] === JOUR), "dates journalières consécutives, sans trou");
  const yK = m.dates.map((t, j) => sr.conso[j] == null || ab.has(j) ? null : sr.conso[j] / 1000);   // entrée de prevRecaler
  const F = {};
  for (const f of m.facteurs) F[f.nom] = f.valeurs;
  const Cp = aciCsv(B.csvComplet), Jr = aciCsv(B.csvJour);
  verifier(Cp.date.length === N && Cp.date.every((d, j) => d === isoJour(m.dates[j])), "fichier complet aligné sur les dates du tableau de bord");
  verifier(ACI.reference.every(n => F[n] && F[n].every((v, j) => v === Jr[n][j])), "facteurs du tableau de bord = colonnes du fichier journalier");
  F["CO2(tCO2)"] = Cp["CO2(tCO2)"];
  const typeJour = j => F["Férié"][j] === 1 ? "ferie" : F["Semaine ouvrée"][j] === 1 ? "ouvre" : "weekend";
  const tranche = k => { const t = ACI.tranches.find(([d, f]) => k >= d && k <= f); return "k" + String(t[0]).padStart(3, "0") + "_" + String(t[1]).padStart(3, "0"); };
  const cles = (j, k) => ["tout", typeJour(j), "m" + String(new Date(m.dates[j]).getUTCMonth() + 1).padStart(2, "0"), tranche(k)];
  aciSortie({ type: "B_aberrants", n: ab.size, dates: [...ab].map(j => isoJour(m.dates[j])) });

  /* calage : la vraie fonction de l'intégration (sélection pas à pas), ou les facteurs imposés (même traitement des valeurs aberrantes) */
  const caler = (o, noms) => {
    const n = o + 1, J = { dates: m.dates.slice(0, n), consos: [], facteurs: noms.map(nm => ({ nom: nm, v: F[nm].slice(0, n) })) };
    const M = itgModele({ nom: sr.nom, energie: sr.energie, niveau: sr.groupe === "site" ? "Site" : "UES", y: yK.slice(0, n) }, J);
    return { c: M.c, b: noms.map(nm => { const k = M.coefs.find(x => x.nom === nm); return k ? k.b : 0; }), err: M.err[RANG[sr.pas]], coefs: M.coefs.map(k => k.nom), n: M.n, r2: M.r2 };
  };
  const calerForce = (o, noms) => {
    const lignes = []; for (let j = 0; j <= o; j++) if (yK[j] != null && yK[j] !== 0) lignes.push(j);
    const X = noms.filter(nm => { const v = lignes.map(j => F[nm][j]); return Math.max(...v) > Math.min(...v); });
    const ajuster = l => l.length >= ITG.minPoints ? itgMco(l.map(j => yK[j]), X.map(nm => l.map(j => F[nm][j]))) : null;
    let M = ajuster(lignes);
    if (!M) return caler(o, noms);
    const refDe = (M, j) => M.c + X.reduce((s, nm, k) => s + M.b[k] * F[nm][j], 0);
    const res = lignes.map(j => Math.abs(yK[j] - refDe(M, j))), tri = res.slice().sort((a, b) => a - b), sig = 1.4826 * tri[tri.length >> 1];
    const ok = sig > 1e-9 * Math.abs(M.moy) ? lignes.filter((j, i) => !(res[i] > 5 * sig)) : lignes;
    M = ajuster(ok) || M;
    const rel = ok.map(j => [j, refDe(M, j)]).filter(x => x[1] > 0).map(([j, r]) => Math.abs(yK[j] - r) / r).sort((a, b) => a - b), Nn = rel.length, ddl = Nn - (X.length + 1);
    return { c: M.c, b: noms.map(nm => { const k = X.indexOf(nm); return k >= 0 ? M.b[k] : 0; }), err: ddl > 0 ? 1.4826 * rel[Nn >> 1] * Math.sqrt(Nn / ddl) : null, coefs: X.slice(), n: ok.length, r2: M.r2 };
  };
  /* prévision à l'origine o, pour tous les jours qui suivent : facteurs à la date visée ; σ comme prevPrevoir */
  const prevoir = (o, noms, fit) => {
    const pred = j => { let r = fit.c; noms.forEach((nm, k) => { if (fit.b[k]) r += fit.b[k] * F[nm][j]; }); return r * 1000; };
    const connues = []; for (let j = 0; j <= o; j++) if (sr.conso[j] != null && !ab.has(j) && pred(j) > 0) connues.push(j);
    const tri = connues.map(pred).sort((a, b) => a - b), plancher = tri.length ? DERIVE.plancher * tri[Math.floor(tri.length / 2)] : 0;
    const rel = connues.filter(j => pred(j) >= plancher).map(j => [Math.abs(sr.conso[j] - pred(j)) / pred(j), 1]);
    const sC = fit.err > 0 ? fit.err : null, sM = rel.length >= PREV.minPoints ? prevQuantile(rel, PREV.niveau) / PREV.z : null;
    const sigma = sC == null && sM == null ? null : Math.max(sC || 0, sM || 0), P = [];
    for (let j = o + 1; j < N; j++) {
      if (sigma == null) { P.push(null); continue; }
      const c = Math.max(0, pred(j)), mg = PREV.z * sigma * c;
      P.push({ central: c, bas: Math.max(0, c - mg), haut: c + mg });
    }
    return { P, sigma };
  };

  const origines = []; for (let o = ACI.debut; o <= N - 2; o++) origines.push(o);
  // méthodes naïves : celle de la page (prevNaive), et « même jour de la semaine précédente » (dernier jour connu qui tombe le même jour de la semaine)
  const obsP = prevObs(sr), naive1 = new Map(), finAn = Date.UTC(new Date(m.dates[0]).getUTCFullYear(), 0, 1) + 365 * JOUR - 3 * JOUR;
  let nAn1 = 0, an1Hors = 0, nNaive = 0;
  for (const o of origines) for (let j = o + 1; j < N; j++) {
    const r = prevNaive(sr, o, m.dates[j], obsP); naive1.set(o * 1000 + j, r.v); nNaive++;
    if (r.an1) { nAn1++; if (m.dates[j] < finAn) an1Hors++; }   // « un an plus tôt » ne peut exister que pour une cible à 3 jours au plus de la fin de l'année (tolérance de prevNaive)
  }
  verifier(an1Hors === 0, "naïve de la page : « même période un an plus tôt » seulement pour les cibles des 3 derniers jours de l'année, sinon dernière valeur");
  aciSortie({ type: "B_naive", n: nNaive, an1: nAn1, an1Hors });
  const naive2 = (o, j) => sr.conso[j - 7 * Math.ceil((j - o) / 7)];

  // contrôle (a) : le calage du laboratoire sur les 365 jours redonne le modèle chargé dans le tableau de bord
  {
    const fit = caler(N - 1, ACI.reference), M0 = itg.modeles[0], ec = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));
    let pire = ec(fit.c, M0.c);
    ACI.reference.forEach((nm, k) => { const x = M0.coefs.find(c => c.nom === nm); pire = Math.max(pire, ec(fit.b[k], x ? x.b : 0)); });
    verifier(pire <= 1e-9 && fit.coefs.join("|") === M0.coefs.map(c => c.nom).join("|"), "calage du laboratoire sur 365 jours = modèle de l'intégration (mêmes facteurs, écart ≤ 1e-9)");
    aciSortie({ type: "controle", nom: "calage", pire, facteurs: fit.coefs, errLabo: fit.err, errItg: M0.err[0] });
  }
  // contrôle (b) : à 10 origines réparties, le calage du laboratoire = prevRecaler (constante, coefficients, erreur)
  {
    let pire = 0, errEgal = true, n = 0;
    for (let i = 0; i < ACI.controles; i++) {
      const o = origines[Math.round(i * (origines.length - 1) / (ACI.controles - 1))], R = prevRecaler(sr, o), fit = caler(o, m.facteurs.map(f => f.nom));
      if (!R) { errEgal = false; continue; }
      const ec = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));
      pire = Math.max(pire, ec(fit.c, R.e.b1), ...fit.b.map((b, k) => b === R.e.c1[k] ? 0 : ec(b, R.e.c1[k])));
      if (fit.err !== R.err) errEgal = false;
      n++;
    }
    verifier(n === ACI.controles && pire <= 1e-12 && errEgal, "recalage du laboratoire = prevRecaler à " + ACI.controles + " origines (écart ≤ 1e-12, erreur identique)");
    aciSortie({ type: "controle", nom: "recalage", pire, errEgal, n });
  }

  const calculer = V => {
    const res = new Map(), choix = {};
    for (const o of origines) {
      const fit = (V.mode === "impose" ? calerForce : caler)(o, V.facteurs), P = prevoir(o, V.facteurs, fit);
      res.set(o, Object.assign(P, { fit }));
      for (const c of fit.coefs) choix[c] = (choix[c] || 0) + 1;
    }
    const scores = [];   // comparaisons de toutes les prévisions à toutes leurs échéances (comme prevRetro) : matière du recalibrage
    for (const o of origines) res.get(o).P.forEach((p, i) => {
      const j = o + 1 + i, a = sr.conso[j];
      if (!p || a == null || ab.has(j)) return;
      const d = a >= p.central ? p.haut - p.central : p.central - p.bas;
      if (d > 0) scores.push({ o, k: i + 1, t: m.dates[j], s: Math.abs(a - p.central) / d });
    });
    return { res, choix, scores };
  };
  const mesurer = (V, calc) => {
    for (const H of ACI.horizons) {
      const Os = origines.filter(o => o + H <= N - 1), instants = Os.map(o => m.dates[o]), lam = [];
      for (let k = 1; k <= H; k++) lam.push(prevLambdas(calc.scores, k, instants));
      // causalité du recalibrage : le λ d'une origine repose sur autant de comparaisons qu'il y en a dont le réel date d'avant elle
      let causal = true;
      for (const k of [1, H]) { const f = prevFenetre(k), pool = calc.scores.filter(x => Math.abs(x.k - k) <= f);
        Os.forEach((o, i) => { if (i % 25) return; const l = lam[k - 1][i]; if (l && l.n !== pool.filter(x => x.t <= m.dates[o]).length) causal = false; }); }
      verifier(causal, V.nom + ", " + H + " j : λ calculé avec les seules comparaisons dont le réel était connu à l'origine");
      const acc = {}, sem = { n: 0, reel: 0, abs: 0, signe: 0, dansM: 0, dansC: 0, absN1: 0, absN2: 0, origines: 0 };
      let nPaires = 0, manque = 0;
      Os.forEach((o, i) => {
        const P = calc.res.get(o).P, nSem = new Date(m.dates[o]).getUTCDay() === 0 ? Math.floor(H / 7) : 0;   // origine un dimanche : semaines ISO complètes
        const W = Array.from({ length: nSem }, () => ({ a: 0, c: 0, bm: 0, hm: 0, bc: 0, hc: 0, n1: 0, n2: 0, entier: true }));
        for (let k = 1; k <= H; k++) {
          const j = o + k, p = P[k - 1], a = sr.conso[j], w = k <= 7 * nSem ? W[Math.floor((k - 1) / 7)] : null;
          if (!p || a == null || ab.has(j) || !(a > 0)) { manque++; if (w) w.entier = false; continue; }
          const l = lam[k - 1][i], pc = prevBorner(p, l ? l.l : null), n1 = naive1.get(o * 1000 + j), n2 = naive2(o, j);
          for (const c of cles(j, k)) aciAjouter(acc[c] = acc[c] || aciVide(), a, p.central, p, pc, n1, n2, !!l);
          nPaires++;
          if (w) { w.a += a; w.c += p.central; w.bm += p.bas; w.hm += p.haut; w.bc += pc.bas; w.hc += pc.haut; w.n1 += n1; w.n2 += n2; }
        }
        if (nSem) sem.origines++;
        for (const w of W) if (w.entier) { sem.n++; sem.reel += w.a; sem.abs += Math.abs(w.c - w.a); sem.signe += w.c - w.a; sem.dansM += w.a >= w.bm && w.a <= w.hm ? 1 : 0; sem.dansC += w.a >= w.bc && w.a <= w.hc ? 1 : 0; sem.absN1 += Math.abs(w.n1 - w.a); sem.absN2 += Math.abs(w.n2 - w.a); }
      });
      verifier(nPaires === Os.length * H && manque === 0, V.nom + ", " + H + " j : " + Os.length + " origines × " + H + " jours = " + nPaires + " paires, aucun réel nul ou manquant");
      aciSortie({ type: "mesure", variante: V.nom, mode: V.mode, contreExemple: !!V.contreExemple, facteurs: V.facteurs, H, origines: Os.length, de: isoJour(m.dates[Os[0]]), a: isoJour(m.dates[Os[Os.length - 1]]),
        nPaires, acc, sem, choix: Object.fromEntries(Object.entries(calc.choix).map(([k, v]) => [k, v / origines.length])) });
    }
  };
  let ref = null;
  for (const V of B.variantes) {
    const calc = calculer(V);
    mesurer(V, calc);
    if (V.mode === "selection" && V.facteurs.join("|") === ACI.reference.join("|")) ref = calc;
  }

  // la logique de la page (prevPrevoir avec le modèle recalé par prevRecaler : facteurs des jours voisins du calendrier, ± 10 jours), notée sur les 5 premières échéances
  if (ref) {
    const acc = {}, ajout = (cle, a, p, q) => { const g = acc[cle] = acc[cle] || { n: 0, reel: 0, absP: 0, signeP: 0, dansP: 0, absS: 0, signeS: 0, dansS: 0 };
      g.n++; g.reel += a; g.absP += Math.abs(p.central - a); g.signeP += p.central - a; g.dansP += a >= p.bas && a <= p.haut ? 1 : 0;
      g.absS += Math.abs(q.central - a); g.signeS += q.central - a; g.dansS += a >= q.bas && a <= q.haut ? 1 : 0; };
    let manque = 0;
    for (const o of origines) {
      const R = prevRecaler(sr, o), P = prevPrevoir(sr, o, Math.min(ACI.logiquePage, N - 1 - o), false, R);
      P.periodes.forEach((p, i) => { const j = o + 1 + i, a = sr.conso[j], q = ref.res.get(o).P[i];
        if (p.central == null || a == null || !q) { manque++; return; }
        for (const c of ["tout", typeJour(j)]) ajout(c, a, p, q); });
    }
    verifier(manque === 0, "logique de la page : une prévision à chaque origine pour les " + ACI.logiquePage + " premières échéances");
    aciSortie({ type: "logique_page", k: ACI.logiquePage, origines: origines.length, acc });
  }
}

async function test() {
  const t0 = Date.now(), B = __ACIER;
  const A = await aciPartieA(B);
  if (typeof aciPartieB === "function") aciPartieB(B, A);
  aciSortie({ type: "fin", ms: Date.now() - t0 });
}
