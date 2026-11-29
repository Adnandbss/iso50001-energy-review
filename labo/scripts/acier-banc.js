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
    corr: aciRegles(T), modeles: aciModeles(), series: m.series.length, facteurs: m.facteurs.map(f => f.nom) });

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

async function test() {
  const t0 = Date.now(), B = __ACIER;
  const A = await aciPartieA(B);
  if (typeof aciPartieB === "function") aciPartieB(B, A);
  aciSortie({ type: "fin", ms: Date.now() - t0 });
}
