/* ============================================================================
   Module « Surveillance des relevés » (idee-19-surveillance, préfixe sv)
   1. Problèmes de données : compteur figé, compteur remis à zéro, saut, valeur négative, relevés absents, valeurs manquantes.
      Cherchés à l'intégration d'un fichier (sur les relevés fins quand il y en a) ou, pour un classeur préparé, sur les séries du modèle ;
      listés avec leurs dates, puis suivis : à traiter, expliqué, corrigé à la source.
   2. Consommation hors horaires : avec des relevés plus fins que la journée, part consommée la nuit et les jours non travaillés, talon,
      nuits et week-ends anormaux et leur excès. Les horaires sont déduits des relevés ; la personne les corrige.
   Méthode, seuils et limites : idee-19-surveillance/NOTES.md.
   ============================================================================ */
const SV = { fauxPositifs: 0.05, figeMin: 3, repetMax: 0.2,        // compteur figé : fausses alertes attendues par série, longueur minimale, part de répétitions au-delà de laquelle on ne conclut pas
  sautRapport: 5, sautSigma: 8, voisins: 3, sautPart: 0.01,         // saut : 5 fois plus ou moins que les relevés comparables, et à plus de 8 écarts-types robustes ; au-delà de 1 % des relevés, ce n'est plus une erreur
  habitude: 8, parType: 5, max: 60,                                 // 8 interruptions de même longueur = une habitude du fichier ; 5 lignes par type et par série, 60 en tout
  hh: { plat: 0.15, seuil: 0.5, z: 3, ecart: 0.1, minPeriodes: 8, top: 12, coupure: 6, minHeures: 2,
    defaut: { jours: [true, true, true, true, true, false, false], debut: 7, fin: 19 } } };
const SV_TYPES = ["fige", "index", "saut", "negatif", "trou", "manque"];
const sv = { problemes: null, suivi: {}, horaires: null, origine: null, choisi: false, fin: null, deItg: false, serie: null };
const svT = (fr, en) => { if (!EN.has(fr)) ajouterTraductions([[fr, en]]); return fr; };   // texte fixe : sa traduction est déclarée là où il est écrit
const svBrut = t => document.createTextNode(String(t));                                      // donnée du fichier : jamais traduite
const svJour = t => LANGUE === "en" ? isoJour(t) : fmtDate(t);
const svQuand = t => svJour(t) + (t % JOUR ? " " + new Date(t).toISOString().slice(11, 16) : "");
const svNb = v => v == null || !isFinite(v) ? "–" : nf(v, Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : 4);
const svP = w => w == null || !isFinite(w) ? "–" : Math.abs(w) >= 1e6 ? nf(w / 1e6, 2) + " MW" : Math.abs(w) >= 1e3 ? nf(w / 1e3, Math.abs(w) >= 1e5 ? 0 : 1) + " kW" : nf(w, 0) + " W";
function svMediane(a) { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[n >> 1] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; }
/* Pas d'une suite de dates : l'écart médian, en millisecondes. */
function svPas(d) { const e = []; for (let i = 1; i < d.length; i++) e.push(d[i] - d[i - 1]); e.sort((a, b) => a - b); return e.length ? e[e.length >> 1] : JOUR; }

/* ---- 1. Problèmes de données ---- */
/* Relevés absents : écarts de plus d'un pas et demi dans la suite des dates. Des interruptions de même longueur, nombreuses, sont une habitude
   du fichier (pas de relevé le week-end) : une seule ligne les résume. */
function svTrous(d, pas) {
  const t = [], par = new Map();
  for (let i = 1; i < d.length; i++) {
    const k = Math.round((d[i] - d[i - 1]) / pas) - 1;
    if (d[i] - d[i - 1] > 1.5 * pas && k >= 1) { t.push({ type: "trou", debut: d[i - 1], fin: d[i], n: k }); par.set(k, (par.get(k) || 0) + 1); }
  }
  const out = t.filter(x => par.get(x.n) < SV.habitude);
  for (const [k, c] of par) if (c >= SV.habitude) { const g = t.filter(x => x.n === k); out.push({ type: "trou", debut: g[0].debut, fin: g[g.length - 1].fin, n: k * c, repete: c, chaque: k }); }
  return out;
}
/* Problèmes d'une série. d : dates croissantes (ms) ; v : valeurs, null = manquante ; pas : en ms.
   o.index : compteur cumulé (seules ses baisses sont cherchées) ; o.etat : grandeur qui peut être négative ; o.plancher : longueur minimale d'une suite figée. */
function svSerie(d, v, pas, o) {
  const out = [], n = v.length;
  let a = 0, b = n - 1;                              // une série qui commence plus tard ou s'arrête plus tôt n'est pas un trou
  while (a < n && v[a] == null) a++;
  while (b >= 0 && v[b] == null) b--;
  for (let i = a; i <= b; i++) if (v[i] == null) { let j = i; while (v[j + 1] == null) j++; out.push({ type: "manque", debut: d[i], fin: d[j], n: j - i + 1 }); i = j; }
  if (o.index) {
    for (let i = a + 1, p = a; i <= b; i++) if (v[i] != null) { if (v[i] < v[p]) out.push({ type: "index", debut: d[i], fin: d[i], n: 1, valeur: v[i], avant: v[p] }); p = i; }
    return out;
  }
  // compteur figé : la même valeur non nulle, sur des relevés qui se suivent, plus longtemps que le hasard ne le permet dans cette série
  const suites = []; let paires = 0, egales = 0, long = 1;
  for (let i = a + 1, deb = a; i <= b + 1; i++) {
    const meme = i <= b && v[i] != null && v[i] !== 0 && v[i] === v[i - 1] && d[i] - d[i - 1] <= 1.5 * pas;
    if (i <= b && v[i] != null && v[i - 1] != null) { paires++; if (meme) egales++; }
    if (!meme) { if (i - deb >= 2) { suites.push([deb, i - 1]); long = Math.max(long, i - deb); } deb = i; }
  }
  const q = Math.max(0.5, egales - (long - 1)) / Math.max(1, paires - (long - 1));   // part habituelle de relevés égaux au précédent, hors de la plus longue suite
  if (suites.length && q <= SV.repetMax) {
    const besoin = Math.max(o.plancher || 0, SV.figeMin, 1 + Math.ceil(Math.log(SV.fauxPositifs / Math.max(2, b - a + 1)) / Math.log(q)));
    for (const [i, j] of suites) if (j - i + 1 >= besoin) out.push({ type: "fige", debut: d[i], fin: d[j], n: j - i + 1, valeur: v[i] });
  }
  // saut : comparé aux relevés comparables (même jour de la semaine et même heure, 3 semaines avant et après ; les 3 périodes voisines pour un pas plus long)
  const rang = pas <= JOUR ? new Map(d.map((t, i) => [t, i])) : null, med = new Array(n).fill(null), ecarts = [], sauts = [];
  for (let i = a; i <= b; i++) {
    if (v[i] == null) continue;
    const vo = [];
    for (let k = 1; k <= SV.voisins; k++) for (const s of [-1, 1]) { const j = rang ? rang.get(d[i] + s * k * 7 * JOUR) : i + s * k, x = j == null ? null : v[j]; if (x != null && x !== 0) vo.push(x); }
    if (vo.length >= 3) { med[i] = svMediane(vo); ecarts.push(Math.abs(v[i] - med[i])); }
  }
  const S = ecarts.length ? 1.4826 * svMediane(ecarts) : Infinity;
  for (let i = a; i <= b; i++) if (med[i] > 0 && v[i] > 0 && Math.abs(v[i] - med[i]) > SV.sautSigma * S && (v[i] >= SV.sautRapport * med[i] || v[i] <= med[i] / SV.sautRapport))
    sauts.push({ type: "saut", debut: d[i], fin: d[i], n: 1, valeur: v[i], attendu: med[i] });
  if (sauts.length <= Math.max(3, SV.sautPart * (b - a + 1))) out.push(...sauts);
  if (!o.etat) {                                     // négatif : seulement si la série est positive par ailleurs
    const neg = [], pl = v.filter(x => x != null).length;
    for (let i = a; i <= b; i++) if (v[i] != null && v[i] < 0) neg.push({ type: "negatif", debut: d[i], fin: d[i], n: 1, valeur: v[i] });
    if (neg.length <= 1 + SV.sautPart * pl) out.push(...neg);
  }
  return out;
}
/* Par type : les plus longs d'abord ; au-delà de SV.parType, le reste tient en une ligne. */
function svRegrouper(items) {
  const out = [];
  for (const type of SV_TYPES) {
    const g = items.filter(x => x.type === type).sort((x, y) => y.n - x.n || x.debut - y.debut), r = g.slice(SV.parType);
    out.push(...g.slice(0, SV.parType));
    if (r.length) out.push({ type, reste: true, repete: r.length, n: somme(r.map(x => x.n)), debut: r.reduce((m, x) => Math.min(m, x.debut), Infinity), fin: r.reduce((m, x) => Math.max(m, x.fin), -Infinity) });
  }
  return out;
}
function svClasser(brut) {
  brut.sort((x, y) => SV_TYPES.indexOf(x.type) - SV_TYPES.indexOf(y.type) || y.n - x.n || x.debut - y.debut);
  for (const p of brut) p.cle = [p.type, p.serie || p.col || "", p.debut, p.reste ? "r" : p.repete ? "h" : ""].join("|");
  return { liste: brut.slice(0, SV.max), total: brut.length };
}
/* À l'intégration : sur les relevés fins s'il y en a (T.fin), sinon au pas du fichier. */
function svProblemesTable(T) {
  const F = T.fin || null, pasT = svPas(T.dates), d = F ? F.dates : T.dates, pas = F ? F.minutes * 60000 : pasT, brut = svRegrouper(svTrous(d, pas)), douteux = new Map();
  T.colonnes.forEach((c, k) => {
    if (c.type !== "nombre" || !c.valeurs || c.binaire || c.calendrier || c.met) return;
    const f = F && F.cols.find(x => x.c === c), nom = itgNorme(c.intitule), unite = f ? f.unite : c.unite;
    const o = { index: f ? f.genre === "index" : /\bindex\b|cumul/.test(nom) || itgCroissante(c.valeurs), etat: /^°/.test(unite || "") || ITG_ETAT.test(nom), plancher: f ? Math.round(1440 / F.minutes) : 0 };
    const items = f ? svSerie(d, f.valeurs, pas, o) : svSerie(T.dates, c.valeurs, pasT, o);
    if (f) douteux.set(k, items.filter(x => x.type === "fige" || x.type === "saut" || x.type === "negatif").map(x => [x.debut, x.fin]));
    for (const x of svRegrouper(items)) brut.push(Object.assign(x, { k, col: c.intitule, unite: unite || null }));
  });
  return Object.assign(svClasser(brut), { douteux });
}
/* Classeur préparé (pas d'intégration par la page) : les mêmes contrôles, sur les séries et les facteurs du modèle. */
function svProblemesModele(m) {
  const pas = svPas(m.dates), brut = svRegrouper(svTrous(m.dates, pas));
  for (const s of m.series) for (const x of svRegrouper(svSerie(m.dates, s.conso, pas, {}))) brut.push(Object.assign(x, { serie: s.nom, role: "c", wh: true }));
  for (const f of m.facteurs) for (const x of svRegrouper(svSerie(m.dates, f.valeurs, pas, { etat: true }))) brut.push(Object.assign(x, { serie: f.nom, role: "f" }));
  return svClasser(brut);
}

/* ---- 2. Consommation hors horaires ---- */
/* Énergie de chaque relevé, dans l'unité de la colonne : la valeur pour une consommation, puissance × durée pour une puissance, écart au relevé précédent pour un index. */
function svEnergies(F, s) {
  const v = s.valeurs, hPas = F.minutes / 60, pas = F.minutes * 60000;
  if (s.genre === "puissance") return v.map(x => x == null || x < 0 ? null : x * hPas);
  if (s.genre === "index") { let p = -1; return v.map((x, i) => { if (x == null) return null; const e = p >= 0 && x >= v[p] && F.dates[i] - F.dates[p] <= 1.5 * pas ? x - v[p] : null; p = i; return e; }); }
  return v.map(x => x == null || x < 0 ? null : x);
}
const svLundi = t => (new Date(t).getUTCDay() + 6) % 7;                 // 0 = lundi
const svDans = (R, jour, heure) => R.jours[jour] && (R.debut < R.fin ? heure >= R.debut && heure < R.fin : R.debut > R.fin && (heure >= R.debut || heure < R.fin));
/* Horaires déduits des relevés : jours travaillés = ceux dont la consommation médiane dépasse le milieu entre le jour le plus bas et le plus haut ;
   heures = la plus longue suite d'heures où la puissance moyenne des jours travaillés dépasse le milieu entre son creux et sa pointe.
   Profil plat (moins de 15 % d'écart) : le site est dit en continu. null s'il y a trop peu de jours complets. */
function svHhDeduire(F, s) {
  const e = svEnergies(F, s), E = Math.round(1440 / F.minutes), jours = new Map(), parJour = Array.from({ length: 7 }, () => []);
  F.dates.forEach((t, i) => { if (e[i] == null) return; const j = Math.floor(t / JOUR), g = jours.get(j) || [0, 0]; g[0] += e[i]; g[1]++; jours.set(j, g); });
  for (const [j, g] of jours) if (g[1] >= 0.9 * E) parJour[svLundi(j * JOUR)].push(g[0]);
  const med = parJour.map(x => x.length >= 2 ? svMediane(x) : null), connus = med.filter(x => x != null);
  if (connus.length < 3) return null;
  const hi = Math.max(...connus), lo = Math.min(...connus), plat = !(hi > 0) || (hi - lo) / hi < SV.hh.plat, travail = med.map(x => x != null && (plat || x >= lo + 0.5 * (hi - lo)));
  const som = new Array(24).fill(0), nb = new Array(24).fill(0);
  F.dates.forEach((t, i) => { if (e[i] != null && travail[svLundi(t)]) { const hr = new Date(t).getUTCHours(); som[hr] += e[i]; nb[hr]++; } });
  const P = som.map((x, k) => nb[k] ? x / nb[k] : null), vus = P.filter(x => x != null), pointe = Math.max(...vus), creux = Math.min(...vus);
  const continu = { jours: travail, debut: 0, fin: 24, continu: true, source: "deduit" };
  if (!(pointe > 0) || (pointe - creux) / pointe < SV.hh.plat) return continu;
  const haut = P.map(x => x != null && x >= creux + SV.hh.seuil * (pointe - creux));
  let d0 = -1, L0 = 0;
  for (let k = 0; k < 24; k++) if (haut[k] && !haut[(k + 23) % 24]) { let L = 0; while (L < 24 && haut[(k + L) % 24]) L++; if (L > L0) { d0 = k; L0 = L; } }
  return d0 < 0 ? continu : { jours: travail, debut: d0, fin: (d0 + L0) % 24 || 24, source: "deduit" };
}
/* Une consommation face aux horaires R. Énergies en Wh, puissances en W (s.k : unité de la colonne -> Wh).
   Période hors horaires : une nuit, ou un week-end d'un seul tenant. Chacune est comparée aux autres du même mois civil (avec le mois voisin si le mois
   en compte moins de 8, à tout le fichier s'il en manque encore) : anormale si sa puissance moyenne dépasse la médiane de plus de 3 écarts-types robustes
   et de plus de 10 %. Son excès est l'énergie au-dessus de cette médiane, le niveau habituel du mois. */
function svHhSerie(F, s, R) {
  const e = svEnergies(F, s), n = e.length, pas = F.minutes * 60000, hPas = F.minutes / 60, k = s.k;
  const prof = [0, 1].map(() => ({ s: new Array(24).fill(0), n: new Array(24).fill(0) })), mois = new Map(), periodes = [];
  let Ein = 0, Eoff = 0, nIn = 0, nOff = 0, cur = null;
  for (let i = 0; i < n; i++) {
    const t = F.dates[i], dt = new Date(t), jour = (dt.getUTCDay() + 6) % 7, hr = dt.getUTCHours(), dans = svDans(R, jour, hr), x = e[i];
    if (x != null) {
      const m = dt.getUTCFullYear() * 12 + dt.getUTCMonth(); let g = mois.get(m); if (!g) mois.set(m, g = [0, 0, 0, 0]);
      if (dans) { Ein += x; nIn++; g[0] += x; g[1]++; } else { Eoff += x; nOff++; g[2] += x; g[3]++; }
      const p = prof[R.jours[jour] ? 0 : 1]; p.s[hr] += x; p.n[hr]++;
    }
    if (dans) { cur = null; continue; }
    if (!cur || t - cur.fin > SV.hh.coupure * 36e5) periodes.push(cur = { debut: t, fin: t, n: 0, e: 0 });
    cur.fin = t; if (x != null) { cur.n++; cur.e += x; }
  }
  const moisDe = t => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); }, P = [], parMois = new Map(), stats = new Map();
  for (const p of periodes) {
    const heures = p.n * hPas;
    if (p.n < 0.9 * (Math.round((p.fin - p.debut) / pas) + 1) || heures < SV.hh.minHeures) continue;
    const x = { debut: p.debut, fin: p.fin + pas, heures, w: p.e * k / heures, m: moisDe(p.debut) };
    P.push(x); if (!parMois.has(x.m)) parMois.set(x.m, []); parMois.get(x.m).push(x.w);
  }
  const stat = a => { const md = svMediane(a); return { med: md, s: 1.4826 * svMediane(a.map(x => Math.abs(x - md))) }; };
  const groupe = m => { let g = parMois.get(m); if (g.length < SV.hh.minPeriodes) g = g.concat(parMois.get(m - 1) || parMois.get(m + 1) || []); return g.length >= SV.hh.minPeriodes ? g : P.map(p => p.w); };
  for (const p of P) {
    let S = stats.get(p.m); if (!S) stats.set(p.m, S = stat(groupe(p.m)));
    p.repere = S.med; p.exces = Math.max(0, p.w - S.med) * p.heures; p.z = S.s > 0 ? (p.w - S.med) / S.s : 0; p.haut = p.w > S.med * (1 + SV.hh.ecart);
  }
  const duree = n ? (F.dates[n - 1] - F.dates[0] + pas) / JOUR : 0, anormales = P.filter(p => p.z >= SV.hh.z && p.haut && p.exces > 0).sort((x, y) => y.exces - x.exces);
  const W = (x, c) => c ? x * k / (c * hPas) : null, total = (Ein + Eoff) * k;
  return { nom: s.nom, energie: s.energie, niveau: s.niveau, total, hors: Eoff * k, part: total > 0 ? Eoff * k / total : null, wIn: W(Ein, nIn), wOff: W(Eoff, nOff), jours: duree, ecartes: s.ecartes || 0,
    nPeriodes: P.length, nAnormales: anormales.length, excesAnormal: somme(anormales.map(p => p.exces)),
    profil: prof.map(p => p.s.map((x, hr) => W(x, p.n[hr]))), mois: [...mois].sort((x, y) => x[0] - y[0]).map(([m, g]) => ({ m, wIn: W(g[0], g[1]), wOff: W(g[2], g[3]) })),
    periodes: anormales.slice(0, SV.hh.top).map(p => ({ debut: p.debut, fin: p.fin, heures: p.heures, w: p.w, repere: p.repere, exces: p.exces })) };
}
/* Toutes les consommations en relevés fins, face aux mêmes horaires (ceux du site). R absent : déduits du compteur général, sinon lundi–vendredi, 7 h–19 h. */
function svHhTout(fin, R) {
  if (!fin || !fin.series.length) return null;
  const ref = fin.series.find(s => s.niveau === "Site" && /lec/i.test(s.energie)) || fin.series.find(s => s.niveau === "Site") || fin.series[0];
  const regles = R || svHhDeduire(fin, ref) || Object.assign({ source: "defaut" }, SV.hh.defaut);
  return { regles, minutes: fin.minutes, reference: ref.nom, series: fin.series.map(s => svHhSerie(fin, s, regles)) };
}

/* ---- 3. Accroches à l'intégration (idee-6) ---- */
/* Les relevés fins sont gardés avant leur regroupement par jour : c'est sur eux que se lisent un compteur figé et la consommation de nuit. */
if (typeof itgParJour === "function") itgParJour = (f => function (T, cols, med) {
  const fin = { dates: T.dates, minutes: Math.round(med * 1440), cols: cols.filter(c => c.type === "nombre" && c.valeurs).map(c => ({ c, valeurs: c.valeurs, unite: c.unite })) };
  const r = f.apply(this, arguments);
  for (const x of fin.cols) x.genre = x.c.regroupement;
  T.fin = fin;
  return r;
})(itgParJour);
if (typeof itgAnalyser === "function") itgAnalyser = (f => function () {
  const T = f.apply(this, arguments);
  try { if (T && !T.bloquants.length) T.problemes = svProblemesTable(T); } catch (e) { console.error(e); }
  return T;
})(itgAnalyser);
/* Ce qui suit le fichier dans le tableau de bord : les problèmes des colonnes gardées, sous le nom de leur série, et l'analyse hors horaires. */
function svAGarder(J) {
  const T = itg.table, noms = new Map(); let ic = 0, ifa = 0;
  if (!T || !itg.corr) return null;
  for (const x of itg.corr) {
    if (x.role === "consommation" && J.consos[ic]) noms.set(x.index, { serie: J.consos[ic].nom, role: "c", x, s: J.consos[ic++] });
    else if (x.role === "facteur" && J.facteurs[ifa]) noms.set(x.index, { serie: J.facteurs[ifa++].nom, role: "f" });
  }
  const P = T.problemes ? svClasser(T.problemes.liste.filter(p => p.col == null || noms.has(p.k)).map(p => { const o = noms.get(p.k), q = Object.assign({}, p, o ? { serie: o.serie, role: o.role } : null, T.fin && o ? { minutes: T.fin.minutes } : null); delete q.cle; delete q.k; return q; })) : null;
  let fin = null;
  if (T.fin) {
    const series = [], D = T.fin.dates;
    for (const f of T.fin.cols) {
      const k = T.colonnes.indexOf(f.c), o = noms.get(k), dx = (T.problemes && T.problemes.douteux.get(k)) || [];
      if (!o || o.role !== "c" || f.genre === "moyenne") continue;
      let valeurs = f.valeurs, ecartes = 0;                // un relevé figé, un saut ou une valeur négative n'est pas une mesure : écarté de l'analyse
      if (dx.length && f.genre !== "index") { valeurs = valeurs.slice(); for (let i = 0, j = 0; i < D.length && j < dx.length; i++) { while (j < dx.length && D[i] > dx[j][1]) j++; if (j < dx.length && D[i] >= dx[j][0] && valeurs[i] != null) { valeurs[i] = null; ecartes++; } } }
      series.push({ nom: o.serie, energie: o.s.energie, niveau: o.s.niveau, valeurs, genre: f.genre, k: ITG.unites[o.x.unite] * 1000, ecartes });
    }
    if (series.length) fin = { dates: T.fin.dates, minutes: T.fin.minutes, series };
  }
  return { donnees: { v: 1, problemes: P, horaires: svHhTout(fin) }, fin };
}
if (typeof itgGrilles === "function") itgGrilles = (f => function (J) {
  const g = f.apply(this, arguments);
  try { const d = typeof itg !== "undefined" && J ? svAGarder(J) : null; if (d && g) { g.SURVEILLANCE = [null, [null, JSON.stringify(d.donnees)]]; sv.fin = d.fin; sv.deItg = true; } } catch (e) { console.error(e); }
  return g;
})(itgGrilles);

/* ---- 4. Affichage des problèmes ---- */
const SV_LIB = { fige: ["Compteur figé", "Stuck meter"], index: ["Compteur remis à zéro", "Meter reset"], saut: ["Saut", "Spike"], negatif: ["Valeur négative", "Negative value"], trou: ["Relevés absents", "Missing readings"], manque: ["Valeurs manquantes", "Missing values"] };
const SV_CONSEIL = {
  fige: ["la même valeur, relevé après relevé, plus longtemps que le hasard ne le permet dans cette série. Sans doute des valeurs recopiées, pas mesurées. Vérifiez le compteur ou sa télérelève.", "the same value, reading after reading, for longer than chance allows in this series. Probably copied, not measured. Check the meter or its remote reading."],
  index: ["l'index repart en arrière, donc le compteur a été remplacé ou remis à zéro. La consommation de ce relevé n'est pas calculée. Notez la date du changement.", "the index goes backwards, so the meter was replaced or reset. The consumption of that reading is not computed. Note the date of the change."],
  saut: ["au moins 5 fois plus, ou 5 fois moins, que les relevés comparables (mêmes jours de la semaine, 3 semaines avant et après). Erreur de saisie, changement d'unité, rattrapage de relevés, ou simple jour d'arrêt ? À corriger à la source, ou à marquer comme expliqué.", "at least 5 times more, or 5 times less, than comparable readings (same weekdays, 3 weeks before and after). Typing error, unit change, catch-up reading, or just a day off? To be corrected at the source, or marked as explained."],
  negatif: ["dans une série positive par ailleurs. Vérifiez le sens du compteur ou la saisie.", "in an otherwise positive series. Check the meter direction or the entry."],
  trou: ["des dates manquent dans le fichier. Récupérez l'export complet, ou notez la raison (arrêt, panne de télérelève).", "dates are missing from the file. Get the full export, or note the reason (shutdown, remote reading failure)."],
  manque: ["la date existe, la case est vide pour cette colonne.", "the date exists, the cell is empty for this column."] };
const SV_SUIVI = [["", "À traiter", "To handle"], ["explique", "Expliqué", "Explained"], ["corrige", "Corrigé à la source", "Fixed at the source"]];
function svDetail(p) {
  const val = x => p.wh ? fmtEnergie(x) : svNb(x) + (p.unite ? " " + p.unite : ""), nb = nf(p.n, 0);
  if (p.reste) return Lg(nf(p.repete, 0) + " autres, " + nb + " relevé(s) en tout", nf(p.repete, 0) + " more, " + nb + " reading(s) in all");
  if (p.type === "fige") return Lg(nb + " relevés de suite à " + val(p.valeur), nb + " readings in a row at " + val(p.valeur));
  if (p.type === "index") return Lg("de " + val(p.avant) + " à " + val(p.valeur), "from " + val(p.avant) + " to " + val(p.valeur));
  if (p.type === "saut") return Lg(val(p.valeur) + " ; relevés comparables : " + val(p.attendu), val(p.valeur) + "; comparable readings: " + val(p.attendu));
  if (p.type === "negatif") return val(p.valeur);
  if (p.repete) return Lg(nf(p.repete, 0) + " interruptions de " + nf(p.chaque, 0) + " relevé(s) : une habitude du fichier (jours sans relevé ?)", nf(p.repete, 0) + " breaks of " + nf(p.chaque, 0) + " reading(s): a habit of the file (days with no reading?)");
  return Lg(nb + " relevé(s)", nb + " reading(s)");
}
const svPeriode = p => p.type === "trou" && !p.repete ? Lg("entre le " + svQuand(p.debut) + " et le " + svQuand(p.fin), "between " + svQuand(p.debut) + " and " + svQuand(p.fin))
  : p.debut === p.fin ? svQuand(p.debut) : Lg("du " + svQuand(p.debut) + " au " + svQuand(p.fin), svQuand(p.debut) + " to " + svQuand(p.fin));
/* Consommation de référence sur la durée du problème : ce que la série aurait dû mesurer. Vide pour un facteur ou une ligne de résumé.
   Problème trouvé sur des relevés fins (p.minutes) : la référence de chaque jour compte pour la part du jour que le problème couvre. */
function svConcernee(p) {
  const m = etat.modele, s = p.role === "c" && m && !p.repete ? m.series.find(x => x.nom === p.serie) : null;
  if (!s) return null;
  let wh = 0, n = 0;
  const a = p.minutes ? p.debut : Math.floor(p.debut / JOUR) * JOUR, b = p.minutes ? p.fin + p.minutes * 60000 : p.fin + 1;
  m.dates.forEach((t, i) => {
    if (s.ref[i] == null) return;
    const part = p.minutes ? Math.max(0, Math.min(b, t + JOUR) - Math.max(a, t)) / JOUR : +(t >= a && t < b);
    if (part > 0) { wh += s.ref[i] * part; n++; }
  });
  return n ? wh : null;
}
/* suivi : vrai dans le tableau de bord (colonnes « consommation concernée » et « suivi ») ; faux à l'étape 2 de l'intégration. */
function svVueListe(P, suivi) {
  if (!P.liste.length) return [h("p", { class: "note" }, svT("Aucun problème de données détecté : ni compteur figé, ni saut, ni relevé absent, ni valeur manquante.", "No data problem detected: no stuck meter, spike, missing reading or missing value."))];
  const reste = P.liste.filter(p => !sv.suivi[p.cle]).length, types = SV_TYPES.filter(t => P.liste.some(p => p.type === t));
  const choix = p => { const sel = liste(SV_SUIVI.map(x => ({ v: x[0], t: svT(x[1], x[2]) })), sv.suivi[p.cle] || "", v => { if (v) sv.suivi[p.cle] = v; else delete sv.suivi[p.cle]; if (typeof cntPlusTard === "function") cntPlusTard(); itgPeindre(); }); sel.setAttribute("aria-label", svT("Suivi de ce problème", "Tracking of this problem")); return sel; };
  const lignes = P.liste.map(p => [h("span", { class: "sv-type sv-" + p.type + (suivi && sv.suivi[p.cle] ? " sv-clos" : "") }, svT(...SV_LIB[p.type])), p.serie || p.col ? svBrut(p.serie || p.col) : svT("Toutes les colonnes", "All columns"), h("div", null, svPeriode(p), h("div", { class: "sv-det" }, svDetail(p)))]
    .concat(suivi ? [(x => x == null ? "–" : fmtEnergie(x))(svConcernee(p)), choix(p)] : []));
  return [h("p", null, h("b", null, Lg(nf(P.total, 0) + " problème(s) de données détecté(s)", nf(P.total, 0) + " data problem(s) detected") + (suivi ? Lg(", dont " + reste + " à traiter.", ", " + reste + " of them to handle.") : ".")),
      P.total > P.liste.length ? Lg(" Les " + P.liste.length + " premiers sont listés.", " The first " + P.liste.length + " are listed.") : null),
    h("div", { class: "itg-gauche sv-liste" }, tableau([svT("Problème", "Problem"), suivi ? svT("Série", "Series") : "Colonne", svT("Quand et détail", "When and detail")].concat(suivi ? [svT("Consommation concernée", "Consumption concerned"), svT("Suivi", "Tracking")] : []), lignes)),
    h("ul", { class: "note sv-conseils" }, types.map(t => h("li", null, h("b", null, svT(...SV_LIB[t])), Lg(" : ", ": "), svT(...SV_CONSEIL[t])))),
    h("div", { class: "note" }, suivi ? svT("Signalés, pas corrigés : les valeurs restent telles qu'elles sont dans le fichier. Consommation concernée : la référence du modèle sur la durée du problème. Le suivi est gardé avec votre travail.", "Flagged, not corrected: values stay as they are in the file. Consumption concerned: the model's baseline over the duration of the problem. Tracking is kept with your work.")
      : svT("Signalés, pas corrigés : les valeurs restent telles qu'elles sont dans le fichier. Après chargement, la page Intégration garde cette liste pour le suivi.", "Flagged, not corrected: values stay as they are in the file. After loading, the Integration page keeps this list for tracking."))];
}
if (typeof itgVueQualite === "function") itgVueQualite = (f => function () {
  const s = f.apply(this, arguments), T = itg.table;
  if (s && s.append && T && T.problemes) s.append(h("h3", { class: "sv-titre" }, svT("Problèmes de données", "Data problems")), ...svVueListe(T.problemes, false),
    T.fin ? h("p", { class: "note" }, svT("Relevés plus fins que la journée : après chargement, la page Hors horaires sépare la consommation du jour, de la nuit et des jours non travaillés.", "Readings finer than a day: after loading, the Outside hours page splits consumption between day, night and non-working days.")) : null);
  return s;
})(itgVueQualite);
/* Dans le tableau de bord : la liste et son suivi, en tête de la page Intégration, avant « Intégrer un autre fichier ». */
if (typeof itgPeindre === "function") itgPeindre = (f => function () {
  const r = f.apply(this, arguments);
  try { const t = etat.modele && sv.problemes ? itgNoeud.querySelector(".itg-titre") : null; if (t) itgNoeud.insertBefore(h("section", { class: "carte sv-carte" }, h("div", { class: "carte-tete" }, h("h2", null, svT("Problèmes de données", "Data problems"))), ...svVueListe(sv.problemes, true)), t); } catch (e) { console.error(e); }
  return r;
})(itgPeindre);

/* ---- 5. Page « Hors horaires » ---- */
const svJours = () => Lg("lun. mar. mer. jeu. ven. sam. dim.", "Mon Tue Wed Thu Fri Sat Sun").split(" ");
const svHeure = k => String(k).padStart(2, "0") + ":00";
function svTexteRegles(R) {
  const J = svJours(), on = R.jours.map((x, i) => x ? i : -1).filter(i => i >= 0), suite = on.length > 1 && on.every((x, i) => !i || x === on[i - 1] + 1);
  const jours = !on.length ? Lg("aucun jour", "no day") : on.length === 7 ? Lg("tous les jours", "every day") : suite ? J[on[0]] + "–" + J[on[on.length - 1]] : on.map(i => J[i]).join(", ");
  return jours + (R.debut === 0 && R.fin === 24 ? Lg(", jour et nuit", ", day and night") : ", " + svHeure(R.debut) + "–" + svHeure(R.fin));
}
function svRegler(R) {
  if (!sv.fin) return;
  if (R) { sv.horaires = svHhTout(sv.fin, Object.assign({}, R, { source: "choisi", continu: false })); sv.choisi = true; } else { sv.horaires = sv.origine; sv.choisi = false; }
  if (typeof cntPlusTard === "function") cntPlusTard();
  rendre();
}
function svPageHoraires() {
  const H = sv.horaires, m = etat.modele;
  if (!H || !H.series || !H.series.length) return [h("div", { class: "constat" }, h("p", { class: "titre" }, svT("Pas d'analyse hors horaires pour ces données.", "No outside-hours analysis for this data.")),
      h("p", { class: "suite" }, Lg("Il faut des relevés plus fins que la journée (par heure, par quart d'heure, par 10 minutes). Les données chargées donnent un total par " + (NOM_PAS[m.pasFin] || "période") + " : la page ne peut pas séparer le jour de la nuit.",
        "Readings finer than a day are needed (hourly, 15-minute, 10-minute). The loaded data gives one total per " + M(NOM_PAS[m.pasFin] || "période") + ": the page cannot tell day from night."))),
    h("section", { class: "carte" }, h("div", { class: "carte-tete" }, h("h2", null, svT("Comment l'obtenir", "How to get it"))),
      h("p", null, svT("Intégrez l'export brut du compteur ou de la gestion technique du bâtiment, tel qu'il est : la page garde les relevés fins pour cette analyse, puis les regroupe par jour pour le reste du tableau de bord.", "Integrate the raw export of the meter or of the building management system, as it is: the page keeps the fine readings for this analysis, then groups them by day for the rest of the dashboard.")),
      h("p", null, h("button", { class: "btn", onclick: () => aller("itg") }, svT("Ouvrir la page Intégration", "Open the Integration page"))))];
  const S = H.series.find(x => x.nom === sv.serie) || H.series[0], R = H.regles, vif = !!sv.fin, J = svJours(), regles = svTexteRegles(R), euros = wh => { const c = coutDe(S.energie, wh); return c == null ? null : fmtEuros(c); };
  const rien = !(S.hors > 0), rap = S.wIn > 0 && S.wOff != null ? S.wOff / S.wIn : null, cAn = euros(S.excesAnormal);
  const hAn = (168 - R.jours.filter(Boolean).length * ((R.fin - R.debut + 24) % 24 || (R.debut === 0 && R.fin === 24 ? 24 : 0))) * 365.25 / 7, cKw = euros(1000 * hAn);   // heures hors horaires par an, d'après les seuls horaires
  const constat = rien ? h("div", { class: "constat" }, h("p", { class: "titre" }, Lg("« " + S.nom + " » : aucune heure hors horaires avec ces réglages (" + regles + ").", "“" + S.nom + "”: no outside hours with these settings (" + regles + ").")),
      h("p", { class: "suite" }, R.continu ? svT("Les relevés ne montrent ni creux de nuit ni jour d'arrêt nets : le site semble tourner en continu. S'il a des horaires, indiquez-les ci-dessous.", "The readings show no clear night dip or day off: the site seems to run continuously. If it has working hours, set them below.") : svT("Choisissez des jours et des heures de travail ci-dessous.", "Choose working days and hours below.")))
    : h("div", { class: "constat" + (S.nAnormales ? " alerte" : "") }, h("p", { class: "titre" }, Lg("« " + S.nom + " » : " + fmtPct(S.part) + " de la consommation a lieu hors horaires (" + regles + ").", "“" + S.nom + "”: " + fmtPct(S.part) + " of consumption happens outside working hours (" + regles + ").")),
      h("p", { class: "suite" }, Lg("Hors horaires, la puissance moyenne est de " + svP(S.wOff) + (rap == null ? "" : ", soit " + fmtPct(rap) + " de celle des heures de travail (" + svP(S.wIn) + ")") + ". ", "Outside hours, mean power is " + svP(S.wOff) + (rap == null ? "" : ", i.e. " + fmtPct(rap) + " of working-hours power (" + svP(S.wIn) + ")") + ". "),
        S.nAnormales ? Lg(S.nAnormales + " nuit(s) ou jour(s) non travaillé(s) sur " + S.nPeriodes + " sortent de l'ordinaire : " + fmtEnergie(S.excesAnormal) + " de trop" + (cAn ? ", environ " + cAn : "") + ".", S.nAnormales + " night(s) or non-working day(s) out of " + S.nPeriodes + " stand out: " + fmtEnergie(S.excesAnormal) + " too much" + (cAn ? ", about " + cAn : "") + ".")
          : Lg("Aucune nuit ni aucun jour non travaillé ne sort de l'ordinaire (" + S.nPeriodes + " périodes comparées).", "No night or non-working day stands out (" + S.nPeriodes + " periods compared).")));
  const choisir = o => svRegler(Object.assign({}, R, o)), opt = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => ({ v: String(a + i), t: svHeure(a + i) }));
  const selH = (cle, a, b, lib) => { const sel = liste(opt(a, b), String(R[cle]), v => choisir({ [cle]: +v })); sel.disabled = !vif; sel.setAttribute("aria-label", lib); return sel; };
  const filtres = h("div", { class: "filtres" },
    H.series.length > 1 ? filtre(svT("Consommation", "Consumption"), liste(H.series.map(x => ({ v: x.nom, t: x.nom })), S.nom, v => { sv.serie = v; rendre(); })) : null,
    h("div", { class: "filtre" }, h("span", null, svT("Jours travaillés", "Working days")), h("div", { class: "segments sv-jours", role: "group" }, J.map((nom, i) => h("button", { type: "button", "aria-pressed": String(!!R.jours[i]), disabled: !vif || null, onclick: () => choisir({ jours: R.jours.map((x, k) => k === i ? !x : !!x) }) }, nom)))),
    filtre(svT("De", "From"), selH("debut", 0, 23, svT("Début des horaires de travail", "Start of working hours"))), filtre(svT("À", "To"), selH("fin", 1, 24, svT("Fin des horaires de travail", "End of working hours"))),
    vif && sv.choisi ? h("button", { class: "lien", onclick: () => svRegler(null) }, svT("Revenir aux horaires déduits", "Back to the inferred hours")) : null);
  const origine = h("p", { class: "note" }, R.source === "choisi" ? svT("Horaires choisis par vous.", "Hours chosen by you.") : R.source === "defaut" ? svT("Horaires par défaut : trop peu de jours complets pour les déduire des relevés.", "Default hours: too few complete days to infer them from the readings.")
      : Lg("Horaires déduits des relevés de « " + H.reference + " » : corrigez-les s'ils sont faux.", "Hours inferred from the readings of “" + H.reference + "”: correct them if they are wrong."),
    vif ? null : svT(" Pour les changer, intégrez de nouveau le fichier : les relevés fins ne sont pas gardés dans le projet.", " To change them, integrate the file again: the fine readings are not kept in the project."));
  const tuiles = h("div", { class: "tuiles" },
    tuile(svT("Part hors horaires", "Outside-hours share"), fmtPct(S.part), Lg(fmtEnergie(S.hors) + " sur " + fmtEnergie(S.total), fmtEnergie(S.hors) + " out of " + fmtEnergie(S.total)), true),
    tuile(svT("Talon hors horaires", "Outside-hours base load"), svP(S.wOff), rap == null ? null : Lg(fmtPct(rap) + " de la puissance en horaires", fmtPct(rap) + " of working-hours power")),
    tuile(svT("Nuits et jours non travaillés anormaux", "Abnormal nights and days off"), nf(S.nAnormales, 0), Lg(fmtEnergie(S.excesAnormal) + " de trop" + (cAn ? " · " + cAn : ""), fmtEnergie(S.excesAnormal) + " too much" + (cAn ? " · " + cAn : ""))),
    tuile(svT("1 kW de talon en moins", "1 kW less base load"), rien ? "–" : fmtEnergie(1000 * hAn), rien ? null : Lg("par an" + (cKw ? " · " + cKw : "") + " · " + nf(hAn, 0) + " h hors horaires", "per year" + (cKw ? " · " + cKw : "") + " · " + nf(hAn, 0) + " h outside hours")));
  const maxW = Math.max(1, ...S.profil.flat().concat(S.mois.flatMap(x => [x.wIn, x.wOff])).filter(x => x != null)), u = maxW >= 1e6 ? { div: 1e6, nom: "MW" } : maxW >= 1e3 ? { div: 1e3, nom: "kW" } : { div: 1, nom: "W" };
  const heures = Array.from({ length: 24 }, (_, k) => svHeure(k)), sP = [{ nom: Lg("Jour travaillé", "Working day"), valeurs: S.profil[0], couleur: COULEURS[0] }, { nom: Lg("Jour non travaillé", "Non-working day"), valeurs: S.profil[1], couleur: COULEURS[1] }].filter(x => x.valeurs.some(v => v != null));
  const libMois = x => String(x % 12 + 1).padStart(2, "0") + "/" + Math.floor(x / 12), sM = [{ nom: Lg("Hors horaires", "Outside hours"), valeurs: S.mois.map(x => x.wOff), couleur: COULEURS[1] }, { nom: Lg("En horaires", "Working hours"), valeurs: S.mois.map(x => x.wIn), couleur: COULEURS[0] }];
  const graphe = (series, etiquettes, marques) => zone => graphCourbes(zone, { etiquettes, series, unite: u, fmtValeur: svP, titre: Lg("Puissance moyenne", "Mean power"), marques });
  const cartes = [carte({ id: "sv-profil", titre: svT("Journée type", "Typical day"), sous: svT("puissance moyenne par heure", "mean power per hour"), legende: sP.map(x => ({ nom: x.nom, couleur: x.couleur })),
      dessiner: graphe(sP, heures, R.debut < R.fin && !(R.debut === 0 && R.fin === 24) ? [{ de: R.debut, a: R.fin - 1, texte: Lg("Horaires de travail", "Working hours") }] : null),
      table: () => ({ entetes: [svT("Heure", "Hour")].concat(sP.map(x => x.nom)), lignes: heures.map((x, k) => [x].concat(sP.map(y => svP(y.valeurs[k])))) }),
      note: svT("Un talon élevé la nuit ou un jour non travaillé vient d'équipements qui restent en marche : ventilation, air comprimé, froid, éclairage, veilles.", "A high base load at night or on a day off comes from equipment left running: ventilation, compressed air, cooling, lighting, standby.") })];
  if (S.mois.length >= 2) cartes.push(carte({ id: "sv-mois", titre: svT("Mois par mois", "Month by month"), sous: svT("puissance moyenne, en horaires et hors horaires", "mean power, in and outside working hours"), legende: sM.map(x => ({ nom: x.nom, couleur: x.couleur })),
    dessiner: graphe(sM, S.mois.map(x => libMois(x.m))), table: () => ({ entetes: [svT("Mois", "Month")].concat(sM.map(x => x.nom)), lignes: S.mois.map(x => [libMois(x.m), svP(x.wOff), svP(x.wIn)]) }),
    note: svT("Un talon qui monte d'un mois à l'autre sans que l'activité change est une dérive : un équipement de plus reste en marche.", "A base load that rises from month to month while activity does not change is a drift: one more piece of equipment is left running.") }));
  cartes.push(h("section", { class: "carte" }, h("div", { class: "carte-tete" }, h("h2", null, svT("Nuits et jours non travaillés à regarder en premier", "Nights and days off to look at first"))),
    S.periodes.length ? tableau([svT("Période", "Period"), svT("Durée", "Duration"), svT("Puissance moyenne", "Mean power"), svT("Niveau habituel du mois", "Usual level of the month"), svT("Excès", "Excess"), svT("Coût estimé", "Estimated cost")],
      S.periodes.map(p => [svQuand(p.debut) + " → " + svQuand(p.fin), nf(p.heures, 0) + " h", svP(p.w), svP(p.repere), fmtEnergie(p.exces), euros(p.exces) || "–"]))
      : h("p", { class: "note" }, svT("Aucune période ne dépasse nettement la médiane du mois (3 écarts-types robustes et 10 %).", "No period clearly exceeds the month's median (3 robust standard deviations and 10%).")),
    S.ecartes ? h("div", { class: "note" }, Lg(nf(S.ecartes, 0) + " relevé(s) signalé(s) comme figés, sauts ou négatifs sont écartés de cette analyse : ce ne sont pas des mesures.", nf(S.ecartes, 0) + " reading(s) flagged as stuck, spikes or negative are left out of this analysis: they are not measurements.")) : null,
    h("div", { class: "note" }, svT("Classées par excès d'énergie. À rapprocher du journal du site : astreinte, production de nuit, essai, équipement oublié ?", "Ranked by excess energy. Compare with the site log: on-call work, night production, a test, equipment left on?"))));
  const methode = repli("sv-methode", null,
    h("div", { class: "note" }, Lg("Méthode : chaque relevé (un toutes les " + H.minutes + " min) est rangé en horaires ou hors horaires d'après son jour et son heure, lus tels qu'écrits dans le fichier. Une période hors horaires est une nuit, ou un week-end d'un seul tenant ; elle est gardée si 90 % de ses relevés sont présents. Elle est comparée aux autres périodes du même mois civil (avec le mois voisin si le mois en compte moins de " + SV.hh.minPeriodes + ") : anormale si sa puissance moyenne dépasse la médiane de plus de " + SV.hh.z + " écarts-types robustes et de plus de " + nf(SV.hh.ecart * 100, 0) + " %. Son excès est l'énergie au-dessus de cette médiane, le niveau habituel du mois. « 1 kW de talon en moins » : 1 kW × le nombre d'heures hors horaires d'une année, d'après les seuls horaires. Coûts : prix de l'énergie saisis dans la valorisation.",
      "Method: each reading (one every " + H.minutes + " min) is filed as working hours or outside hours from its day and time, read as written in the file. An outside-hours period is a night, or a whole weekend; it is kept if 90% of its readings are present. It is compared with the other periods of the same calendar month (with the neighbouring month if the month has fewer than " + SV.hh.minPeriodes + "): abnormal if its mean power exceeds the median by more than " + SV.hh.z + " robust standard deviations and by more than " + nf(SV.hh.ecart * 100, 0) + "%. Its excess is the energy above that median, the usual level of the month. “1 kW less base load”: 1 kW × the number of outside hours in a year, from the working hours alone. Costs: energy prices entered in the valuation settings.")),
    h("div", { class: "note attention" }, svT("Limites : un excès est un écart à l'habitude du mois, pas une économie garantie ; un usage qui suit la météo (chauffage) varie d'une nuit à l'autre sans rien d'anormal. Les jours fériés et les arrêts ne sont pas connus : ils comptent comme des jours travaillés peu chargés. Une heure de fin avant l'heure de début décrit un poste de nuit, rattaché au jour où il finit. L'heure du relevé est prise comme le début de son intervalle. Sur moins d'un an, la saison n'est pas couverte.",
      "Limits: an excess is a gap from the month's habit, not a guaranteed saving; a weather-driven use (heating) varies from night to night with nothing abnormal. Public holidays and shutdowns are not known: they count as lightly loaded working days. An end hour before the start hour describes a night shift, attached to the day it ends. The reading's time is taken as the start of its interval. Under a year, seasonality is not covered.")));
  return [constat, filtres, origine, tuiles, ...cartes, methode];
}

/* ---- 6. Chargement, travail gardé, page ---- */
/* Placée en tête : la reprise du travail gardé (module Continuité) vient après, et retrouve un état propre. */
AU_CHARGEMENT.unshift(m => {
  Object.assign(sv, { problemes: null, horaires: null, origine: null, choisi: false, suivi: {}, serie: null });
  if (sv.deItg) sv.deItg = false; else sv.fin = null;
  try { const g = grillesChargees && grillesChargees.SURVEILLANCE, d = g ? JSON.parse(g[1][1]) : null; if (d) { sv.problemes = d.problemes || null; sv.horaires = sv.origine = d.horaires || null; } } catch (e) { console.error(e); }
  if (!sv.problemes) try { sv.problemes = svProblemesModele(m); } catch (e) { console.error(e); }
});
function svTravail() { return Object.keys(sv.suivi).length || sv.choisi ? { suivi: sv.suivi, horaires: sv.choisi ? sv.horaires : null } : null; }
function svReprendre(d) {
  if (!d || typeof d !== "object" || !d.suivi || typeof d.suivi !== "object") return false;
  sv.suivi = {};
  for (const [k, v] of Object.entries(d.suivi)) if (SV_SUIVI.some(x => x[0] && x[0] === v)) sv.suivi[k] = v;
  const H = d.horaires;
  if (H && H.regles && Array.isArray(H.regles.jours) && Array.isArray(H.series) && H.series.every(s => s && Array.isArray(s.profil) && Array.isArray(s.mois) && Array.isArray(s.periodes))) { sv.horaires = H; sv.choisi = true; }
  return true;
}
function svOublier() { sv.suivi = {}; sv.choisi = false; sv.horaires = sv.origine; }
if (typeof CNT_PARTIES !== "undefined" && Array.isArray(CNT_PARTIES) && !CNT_PARTIES.some(p => p.id === "sv"))
  CNT_PARTIES.push({ id: "sv", fr: "Suivi des problèmes de données et horaires de travail", en: "Data-problem tracking and working hours", garder: svTravail, reprendre: svReprendre, oublier: svOublier });
/* Section du mode d'emploi, avant « partager » ; idee-9 la numérote avec les autres. */
(function svGuide() {
  if (typeof GUIDE === "undefined" || GUIDE.some(s => s.id === "surveillance")) return;
  const rang = GUIDE.findIndex(s => s.id === "partager");
  GUIDE.splice(rang < 0 ? GUIDE.length : rang, 0, { id: "surveillance", t: ["1. Problèmes de données et consommation hors horaires", "1. Data problems and consumption outside working hours"], b: [
    ["p", "À l'intégration d'un fichier, la page cherche les problèmes de données et les liste avec leurs dates : compteur figé (la même valeur répétée plus longtemps que le hasard ne le permet), compteur remis à zéro, saut (une valeur au moins 5 fois plus grande ou plus petite que les relevés comparables), valeur négative, relevés absents, valeurs manquantes. Rien n'est corrigé : les valeurs restent celles du fichier. Après chargement, la liste est en tête de la page Intégration ; pour chaque ligne, dites si elle reste à traiter, si elle est expliquée (un jour d'arrêt, par exemple) ou corrigée à la source. Ce suivi est gardé avec votre travail. Pour un classeur préparé, les mêmes contrôles portent sur les séries du tableau de bord.",
      "When a file is integrated, the page looks for data problems and lists them with their dates: stuck meter (the same value repeated for longer than chance allows), meter reset, spike (a value at least 5 times larger or smaller than comparable readings), negative value, missing readings, missing values. Nothing is corrected: values stay those of the file. After loading, the list is at the top of the Integration page; for each line, say whether it is still to handle, explained (a day off, for instance) or fixed at the source. This tracking is kept with your work. For a prepared workbook, the same checks run on the dashboard's series."],
    ["p", "Si le fichier donne des relevés plus fins que la journée (par heure, par quart d'heure), la page Hors horaires dit quelle part de la consommation a lieu la nuit et les jours non travaillés, la puissance qui reste appelée quand le site est fermé (le talon), et les nuits ou les week-ends qui sortent de l'ordinaire, avec leur excès d'énergie et son coût. Les horaires de travail sont déduits des relevés : corrigez-les avec les boutons des jours et les deux listes d'heures. Les relevés signalés comme figés, sauts ou négatifs sont écartés de cette analyse. Un excès est un écart à l'habitude du mois, pas une économie garantie.",
      "If the file gives readings finer than a day (hourly, 15-minute), the Outside hours page tells what share of consumption happens at night and on non-working days, the power still drawn when the site is closed (the base load), and the nights or weekends that stand out, with their excess energy and its cost. Working hours are inferred from the readings: correct them with the day buttons and the two hour lists. Readings flagged as stuck, spikes or negative are left out of this analysis. An excess is a gap from the month's habit, not a guaranteed saving."],
    ["vers", [["horaires", "Ouvrir la page Hors horaires", "Open the Outside hours page"]]]] });   // un seul bouton par page dans le mode d'emploi : la page Intégration a déjà le sien
})();
ICONES.horaires = "M13 9.6A5.5 5.5 0 1 1 6.4 3a4.3 4.3 0 0 0 6.6 6.6z";
ajouterPage("Analyse", "horaires", "Hors horaires", "Consommation hors horaires", ICONES.horaires, svPageHoraires);
ajouterTraductions([["Hors horaires", "Outside hours"], ["Consommation hors horaires", "Consumption outside working hours"]]);
