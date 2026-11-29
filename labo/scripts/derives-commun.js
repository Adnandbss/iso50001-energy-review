/* Laboratoire de détection des dérives : aides pures, sans état ni réseau.
   Le même fichier sert côté Node (require, pour derives.js et derives-test.js) et côté page : derives.js le place en tête
   du code exécuté dans la portée de l'outil (derives-banc.js). Aucune règle de détection ici : la détection reste celle de la page.
   Tirages reproductibles : une graine fixe par bâtiment et par série (graineDe), un générateur mulberry32. */
const DERIVES_LAB = (() => {
  const GRAINE = "piste1-derives-2026";

  /* FNV-1a 32 bits sur les unités de code UTF-16 de la chaîne. */
  function fnv1a(texte) {
    let h = 0x811c9dc5;
    for (let i = 0; i < texte.length; i++) { h ^= texte.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  /* Générateur pseudo-aléatoire mulberry32 : renvoie une fonction qui donne un nombre dans [0, 1). */
  function mulberry32(graine) {
    let a = graine >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const graineDe = (id, serie, graine) => fnv1a((graine || GRAINE) + "|" + id + "|" + serie);

  /* Part ajoutée à la consommation k semaines après le début de la dérive (k < 0 : avant le début).
     Marche : a dès la première semaine. Rampe : a × (k + 1) ÷ 13, plafonnée à a après 13 semaines. */
  function multiplicateur(forme, a, k) {
    if (k < 0) return 0;
    if (forme === "marche") return a;
    if (forme === "rampe") return a * Math.min(1, (k + 1) / 13);
    throw new Error("forme inconnue : " + forme);
  }

  /* Débuts possibles, dans l'ordre ; puis un début tiré par tiers de la liste (trois au plus, distincts, triés). */
  const debutsAdmissibles = (indices, ok) => indices.filter(ok).sort((x, y) => x - y);
  function choisirDebuts(admissibles, rng, n = 3) {
    const a = admissibles.slice().sort((x, y) => x - y), N = a.length, out = [];
    for (let k = 0; k < n; k++) {
      const g = a.slice(Math.floor(k * N / n), Math.floor((k + 1) * N / n));
      if (g.length) out.push(g[Math.min(g.length - 1, Math.floor(rng() * g.length))]);
    }
    return out;
  }

  /* Médiane (moyenne des deux valeurs centrales, comme labMediane) et quantile interpolé (même règle : q = 0,5 redonne la médiane). */
  const trier = v => v.filter(x => x != null && !Number.isNaN(x)).sort((x, y) => x - y);
  function quantile(v, q) {
    const b = trier(v), n = b.length;
    if (!n) return null;
    const p = (n - 1) * q, i = Math.floor(p), f = p - i;
    if (i + 1 >= n) return b[n - 1];
    if (f === 0) return b[i];
    if (b[i + 1] === Infinity) return Infinity;                          // censuré : la position tombe entre une valeur et « jamais »
    return b[i] + f * (b[i + 1] - b[i]);
  }
  const mediane = v => quantile(v, 0.5);
  /* Médiane d'un échantillon censuré (Infinity = non détecté) : définie seulement si plus de la moitié des cas sont détectés. */
  function medianeCensuree(v) {
    const r = mediane(v);
    return r == null || r === Infinity ? null : r;
  }

  /* Intervalle à 95 % de la médiane, par rééchantillonnage des séries (les cas d'une même série ne sont pas indépendants).
     valeursParSerie : un tableau de valeurs par série (vide pour une série sans valeur : elle reste dans le tirage).
     Rend [bas, haut], ou null sans valeur. */
  function bootstrapMediane(valeursParSerie, rng, B = 1000, stat = mediane) {
    const S = valeursParSerie.filter(Array.isArray);
    if (!S.some(v => v.length)) return null;
    const meds = [];
    for (let b = 0; b < B; b++) {
      const tirage = [];
      for (let k = 0; k < S.length; k++) tirage.push(...S[Math.floor(rng() * S.length)]);
      const m = stat(tirage);
      if (m != null) meds.push(m);
    }
    return meds.length ? [quantile(meds, 0.025), quantile(meds, 0.975)] : null;
  }

  return { GRAINE, fnv1a, mulberry32, graineDe, multiplicateur, debutsAdmissibles, choisirDebuts, quantile, mediane, medianeCensuree, bootstrapMediane };
})();
if (typeof module !== "undefined" && module.exports) module.exports = DERIVES_LAB;
