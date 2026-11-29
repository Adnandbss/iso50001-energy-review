/* Contrôle des degrés-jours du module idee-18-meteo sur les températures de Drammen (lecture seule, aucun téléchargement).
   Les relevés horaires de température extérieure (« Tout ») des fichiers COFACTOR sont fusionnés par horodatage, puis :
   - méthode du module : température moyenne de chaque jour (heure locale du fichier, 22 heures au moins), puis la MÊME
     agrégation que la page (metPeriodes et metAgreger, lues dans idee-18-meteo/module.js et exécutées telles quelles),
     semaine ISO (lundi = début de période), base 17 ;
   - méthode du laboratoire (convertir.py) : Σ max(0, 17 − T) sur les heures de la semaine ÷ nombre d'heures × 7.
   Rend la corrélation, l'écart moyen et l'écart en mi-saison. N'écrit aucun fichier.
   Usage : node labo/scripts/degres-jours-drammen.js [dossier des données]   (défaut : $DRAMMEN_DONNEES ou labo/donnees-brutes/drammen) */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ICI = __dirname, RACINE = path.join(ICI, "..", "..");
const SOURCE = process.argv[2] || process.env.DRAMMEN_DONNEES || path.join(RACINE, "labo", "donnees-brutes", "drammen");
const BASE = 17, JOUR = 864e5;

// 1. Les fonctions pures du module, exécutées telles quelles (section « 1. Calculs purs » de module.js)
const src = fs.readFileSync(path.join(RACINE, "idee-18-meteo", "module.js"), "utf8");
const pur = src.slice(0, src.indexOf("/* ---- 2. Réseau"));
const ctx = { JOUR, isoJour: t => new Date(t).toISOString().slice(0, 10), Math, isFinite, String, parseFloat, ajouterTraductions() {} };
vm.createContext(ctx);
vm.runInContext(pur + "\nthis.metPeriodes = metPeriodes; this.metAgreger = metAgreger;", ctx);

// 2. Températures horaires, fusionnées par horodatage (heure locale du fichier)
if (!fs.existsSync(SOURCE)) { console.error("Données introuvables : " + SOURCE); process.exit(2); }
const horaire = new Map();                                                  // "AAAA-MM-JJTHH" (local) -> T
for (const f of fs.readdirSync(SOURCE).filter(n => /^building_\d+\.txt$/.test(n)).sort()) {
  const lignes = fs.readFileSync(path.join(SOURCE, f), "utf8").replace(/^﻿/, "").split(/\r?\n/);
  const i = lignes.findIndex(l => l.startsWith("TimeStamp"));
  if (i < 0) continue;
  const k = lignes[i].split(";").map(c => c.trim()).indexOf("Tout");
  if (k < 0) continue;
  for (const l of lignes.slice(i + 1)) {
    const r = l.split(";"), ts = (r[0] || "").trim(), v = parseFloat(r[k]);
    if (ts && isFinite(v) && !horaire.has(ts.slice(0, 13))) horaire.set(ts.slice(0, 13), v);
  }
}

// 3. Moyennes journalières (22 heures au moins) et semaines ISO du laboratoire (168 heures, 90 % de températures)
const parJour = new Map(), parSemaine = new Map();
const lundiDe = jour => { const t = Date.parse(jour + "T00:00:00Z"), j = (new Date(t).getUTCDay() + 6) % 7; return t - j * JOUR; };
for (const [h, T] of horaire) {
  const j = h.slice(0, 10);
  (parJour.get(j) || parJour.set(j, []).get(j)).push(T);
  const l = lundiDe(j);
  (parSemaine.get(l) || parSemaine.set(l, []).get(l)).push(T);
}
const jours = new Map([...parJour].map(([j, T]) => [j, T.length >= 22 ? T.reduce((a, b) => a + b, 0) / T.length : null]));
const lundis = [...parSemaine.keys()].filter(l => parSemaine.get(l).length >= 0.9 * 168).sort((a, b) => a - b);
const labo = lundis.map(l => { const T = parSemaine.get(l); return T.reduce((s, x) => s + Math.max(0, BASE - x), 0) / T.length * 7; });
const tmoy = lundis.map(l => { const T = parSemaine.get(l); return T.reduce((a, b) => a + b, 0) / T.length; });
const page = ctx.metAgreger(jours, ctx.metPeriodes(lundis, "week", "debut"), BASE, "chaud").valeurs;

// 4. Comparaison sur les semaines renseignées des deux côtés
const ok = lundis.map((_, i) => i).filter(i => page[i] != null);
const stats = idx => {
  const a = idx.map(i => page[i]), b = idx.map(i => labo[i]), n = idx.length, m = v => v.reduce((x, y) => x + y, 0) / n;
  const ma = m(a), mb = m(b), cov = m(a.map((x, j) => (x - ma) * (b[j] - mb))), sa = Math.sqrt(m(a.map(x => (x - ma) ** 2))), sb = Math.sqrt(m(b.map(x => (x - mb) ** 2)));
  return { n, r: cov / (sa * sb), ecart: ma - mb, ecartAbs: m(a.map((x, j) => Math.abs(x - b[j]))), labo: mb, relatif: (ma - mb) / mb };
};
const f = (x, d) => x.toFixed(d);
const aff = (nom, s) => console.log(nom.padEnd(36) + " semaines " + String(s.n).padStart(4) + "  r = " + f(s.r, 4) + "  écart moyen (page − labo) = " + f(s.ecart, 2) + " DJ/sem (" + f(100 * s.relatif, 1) + " %)  écart absolu moyen = " + f(s.ecartAbs, 2) + "  DJ17 labo moyen = " + f(s.labo, 1));
console.log("Températures horaires fusionnées : " + horaire.size + " heures, " + jours.size + " jours, du " + [...parJour.keys()].sort()[0] + " au " + [...parJour.keys()].sort().pop());
aff("Toutes les semaines", stats(ok));
aff("Hiver (T moyenne < 5 °C)", stats(ok.filter(i => tmoy[i] < 5)));
aff("Mi-saison (T moyenne de 8 à 15 °C)", stats(ok.filter(i => tmoy[i] >= 8 && tmoy[i] <= 15)));
aff("Été (T moyenne > 15 °C)", stats(ok.filter(i => tmoy[i] > 15)));
