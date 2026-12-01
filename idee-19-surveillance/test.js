/* Tests du module « Surveillance des relevés » (idee-19-surveillance).
   Lancer : bash outillage/tout-tester.sh .   ou   node outillage/banc.js assemble.js idee-19-surveillance/test.js
   Les séries d'essai sont fabriquées ici, à partir de règles connues : chaque attendu est recalculé à part, sans les fonctions du module. */
async function test() {
  verifier.bavard = false;
  const REF = grillesChargees, NOM = etat.fichier, app_ = document.getElementById("app");
  const proche = (a, b, tol) => a != null && b != null && Math.abs(a - b) <= tol;
  const J0 = Date.UTC(2024, 0, 1);                                       // un lundi
  const jours = n => Array.from({ length: n }, (_, i) => J0 + i * JOUR);
  const bruit = i => ((i * 7919) % 1000) / 1000;                         // entre 0 et 1, jamais deux voisins égaux
  const types = r => r.map(x => x.type).join();
  const page = id => { etat.onglet = id; rendre(); return texteDe(app_); };
  const bouton = (racine, debut) => trouver(racine, n => n.tagName === "BUTTON" && n.textContent.startsWith(debut))[0];
  const choix = (racine, lib) => trouver(racine, n => n.tagName === "SELECT" && n.attrs["aria-label"] === lib)[0];
  const changer = (sel, v) => { sel.value = v; sel.dispatchEvent({ type: "change", target: sel }); };

  /* ---- 1. Problèmes d'une série ---- */
  let d = jours(200), v = d.map((t, i) => 500 + 100 * bruit(i));
  verifier(svSerie(d, v, JOUR, {}).length === 0, "série propre : aucun problème");
  for (let i = 50; i <= 55; i++) v[i] = 512.5;
  v[100] = v[101];
  let r = svSerie(d, v, JOUR, {});
  verifier(r.length === 1 && r[0].type === "fige" && r[0].n === 6 && r[0].debut === d[50] && r[0].fin === d[55] && r[0].valeur === 512.5, "compteur figé : 6 relevés de suite à la même valeur, datés ; deux relevés égaux par hasard ne suffisent pas (" + types(r) + ")");
  const motif = [5, 5, 6, 6, 6, 7, 7, 5];
  verifier(svSerie(d, d.map((t, i) => motif[i % 8]), JOUR, {}).length === 0, "série à faible résolution (plus de 20 % de relevés égaux au précédent) : pas de conclusion sur un compteur figé");
  const fins = Array.from({ length: 960 }, (_, i) => J0 + i * 900000), vf = fins.map((t, i) => 10 + bruit(i));
  for (let i = 200; i < 230; i++) vf[i] = 10.5;
  verifier(svSerie(fins, vf, 900000, { plancher: 96 }).length === 0, "relevés au quart d'heure : 30 relevés égaux (7 h 30) restent sous le plancher d'une journée");
  for (let i = 200; i < 300; i++) vf[i] = 10.5;
  r = svSerie(fins, vf, 900000, { plancher: 96 });
  verifier(r.length === 1 && r[0].type === "fige" && r[0].n === 100, "relevés au quart d'heure : 100 relevés égaux (25 h) signalés");
  // sauts : semaine à 1 000, week-end à 300 ; une valeur dix fois trop grande, une dix fois trop petite
  d = jours(140); v = d.map((t, i) => (i % 7 < 5 ? 1000 + 50 * bruit(i) : 300 + 20 * bruit(i)));
  verifier(svSerie(d, v, JOUR, {}).length === 0, "semaine haute, week-end bas : le week-end n'est pas un saut (comparé aux mêmes jours de la semaine)");
  v[45] *= 10; v[60] /= 10;
  r = svSerie(d, v, JOUR, {});
  verifier(types(r) === "saut,saut" && r[0].debut === d[45] && r[1].debut === d[60] && r[0].attendu > 1000 && r[0].attendu < 1050 && proche(r[0].valeur, v[45], 1e-9), "sauts : la valeur × 10 et la valeur ÷ 10 sont signalées, avec la médiane des relevés comparables (" + types(r) + ")");
  v = d.map((t, i) => (i % 7 < 5 ? 1000 + 50 * bruit(i) : 300 + 20 * bruit(i)) * (i % 10 === 3 ? 10 : 1));
  verifier(svSerie(d, v, JOUR, {}).length === 0, "14 pointes sur 140 relevés : au-delà de 1 %, ce n'est plus une erreur de saisie, rien n'est signalé");
  v = d.map((t, i) => 100 + bruit(i)); v[10] = -5;
  r = svSerie(d, v, JOUR, {});
  verifier(types(r) === "negatif" && r[0].valeur === -5 && svSerie(d, v, JOUR, { etat: true }).length === 0, "valeur négative signalée dans une série positive ; pas pour une grandeur d'état (température)");
  v = d.map((t, i) => i < 120 ? 1000 + 10 * i : 5 + 10 * (i - 120));
  r = svSerie(d, v, JOUR, { index: true });
  verifier(types(r) === "index" && r[0].debut === d[120] && r[0].avant === 2190 && r[0].valeur === 5, "index qui repart en arrière : daté, avec la valeur d'avant et d'après");
  v = d.map((t, i) => 100 + bruit(i)); [0, 1, 2, 30, 31, 32, 33, 139].forEach(i => { v[i] = null; });
  r = svSerie(d, v, JOUR, {});
  verifier(types(r) === "manque" && r[0].n === 4 && r[0].debut === d[30] && r[0].fin === d[33], "valeurs manquantes : la suite du milieu est signalée ; un début tardif et une fin précoce ne le sont pas");
  // relevés absents
  d = jours(60).filter((t, i) => i < 20 || i > 22);
  r = svTrous(d, JOUR);
  verifier(r.length === 1 && r[0].n === 3 && r[0].debut === J0 + 19 * JOUR && r[0].fin === J0 + 23 * JOUR && !r[0].repete, "3 jours absents : une ligne, bornée par le dernier et le prochain relevé");
  d = jours(70).filter((t, i) => i % 7 < 5);
  r = svTrous(d, JOUR);
  verifier(r.length === 1 && r[0].repete === 9 && r[0].chaque === 2 && r[0].n === 18, "un fichier sans relevé le week-end : 9 interruptions de 2 jours, résumées en une ligne (" + JSON.stringify(r.map(x => [x.repete, x.chaque, x.n])) + ")");
  const huit = Array.from({ length: 8 }, (_, i) => ({ type: "manque", n: i + 1, debut: J0 + i * JOUR, fin: J0 + i * JOUR }));
  r = svRegrouper(huit);
  verifier(r.length === 6 && r.slice(0, 5).map(x => x.n).join() === "8,7,6,5,4" && r[5].reste && r[5].repete === 3 && r[5].n === 6, "au-delà de 5 lignes d'un même type, le reste tient en une ligne (3 autres, 6 relevés)");
  verifier(svPas(jours(10)) === JOUR && svMediane([3, 1, 2]) === 2 && svMediane([4, 1, 2, 3]) === 2.5 && svMediane([]) === null, "pas médian et médiane");

  /* ---- 2. Hors horaires, sur des relevés au quart d'heure dont la règle est connue ---- */
  // 4 semaines à partir d'un lundi : 40 kWh par quart d'heure du lundi au vendredi de 8 h à 18 h, 10 sinon, plus un bruit entre 0 et 1
  const N = 28 * 96, dates = Array.from({ length: N }, (_, i) => J0 + i * 900000);
  const ouvert = i => Math.floor(i / 96) % 7 < 5 && Math.floor((i % 96) / 4) >= 8 && Math.floor((i % 96) / 4) < 18;
  const conso = dates.map((t, i) => (ouvert(i) ? 40 : 10) + bruit(i));
  const F = { dates, minutes: 15 }, serie = (valeurs, genre) => ({ nom: "Compteur", energie: "Électricité", niveau: "Site", valeurs, genre, k: 1000 });
  const R = svHhDeduire(F, serie(conso, "somme"));
  verifier(R && R.jours.join() === "true,true,true,true,true,false,false" && R.debut === 8 && R.fin === 18 && R.source === "deduit" && !R.continu, "horaires déduits des relevés : lundi à vendredi, 8 h à 18 h (" + JSON.stringify(R) + ")");
  let ein = 0, eoff = 0, nin = 0, noff = 0; conso.forEach((x, i) => { if (ouvert(i)) { ein += x; nin++; } else { eoff += x; noff++; } });
  let A = svHhSerie(F, serie(conso, "somme"), R);
  verifier(proche(A.part, eoff / (ein + eoff), 1e-12) && proche(A.hors, eoff * 1000, 1e-6) && proche(A.total, (ein + eoff) * 1000, 1e-6) && A.part > 0.37 && A.part < 0.40, "part hors horaires : égale au calcul fait à part (" + fmtPct(A.part) + ")");
  verifier(proche(A.wIn, ein * 1000 / (nin * 0.25), 1e-6) && proche(A.wOff, eoff * 1000 / (noff * 0.25), 1e-6) && proche(A.wIn, 162000, 500) && proche(A.wOff, 42000, 500), "puissances moyennes : 162 kW en horaires, 42 kW hors horaires");
  verifier(proche(A.profil[0][10], 162000, 1500) && proche(A.profil[0][3], 42000, 1500) && proche(A.profil[1][10], 42000, 1500) && A.profil[0].length === 24, "journée type : 162 kW à 10 h un jour travaillé, 42 kW la nuit et le week-end");
  verifier(A.nAnormales === 0 && A.periodes.length === 0 && A.excesAnormal === 0 && A.nPeriodes >= 20 && A.jours === 28, "nuits toutes semblables : aucune n'est dite anormale (" + A.nPeriodes + " périodes)");
  // une nuit à 25 au lieu de 10 : du mercredi 18 h au jeudi 8 h de la troisième semaine
  const i0 = (14 + 2) * 96 + 72, i1 = (14 + 3) * 96 + 32, nuit = conso.map((x, i) => i >= i0 && i < i1 ? x + 15 : x);
  A = svHhSerie(F, serie(nuit, "somme"), R);
  verifier(A.nAnormales === 1 && A.periodes.length === 1 && A.periodes[0].debut === dates[i0] && A.periodes[0].fin === dates[i1] && A.periodes[0].heures === 14, "une nuit anormale : trouvée, du mercredi 18 h au jeudi 8 h, 14 heures");
  verifier(proche(A.periodes[0].exces, 15 * 56 * 1000, 6000) && proche(A.excesAnormal, A.periodes[0].exces, 1e-9) && proche(A.periodes[0].w - A.periodes[0].repere, 60000, 500), "son excès : 15 kWh × 56 relevés = 840 kWh, soit 60 kW au-dessus du niveau habituel du mois (" + fmtEnergie(A.periodes[0].exces) + ")");
  // les mêmes relevés donnés en puissance, puis en index cumulé
  let B = svHhSerie(F, serie(conso.map(x => x * 4), "puissance"), R);
  verifier(proche(B.part, eoff / (ein + eoff), 1e-12) && proche(B.wIn, 162000, 500), "relevés en puissance (kW) : mêmes résultats, puissance × durée du relevé");
  let cumul = 0; const index = conso.map(x => (cumul += x));
  B = svHhSerie(F, serie(index, "index"), R);
  verifier(proche(B.part, eoff / (ein + eoff), 1e-3) && proche(B.total, (ein + eoff - conso[0]) * 1000, 1e-3), "relevés en index cumulé : écart d'un relevé au suivant, le premier n'a pas de consommation");
  const plat = svHhDeduire(F, serie(dates.map((t, i) => 20 + bruit(i)), "somme"));
  A = svHhSerie(F, serie(dates.map((t, i) => 20 + bruit(i)), "somme"), plat);
  verifier(plat.continu && plat.debut === 0 && plat.fin === 24 && plat.jours.every(Boolean) && A.hors === 0 && A.part === 0, "profil plat : site dit en continu, aucune heure hors horaires");
  const poste = { jours: [true, true, true, true, true, true, true], debut: 22, fin: 6 };
  verifier(svDans(poste, 0, 23) && svDans(poste, 0, 5) && !svDans(poste, 0, 12) && !svDans(R, 5, 10) && svDans(R, 0, 8) && !svDans(R, 0, 18), "horaires : poste de nuit (22 h à 6 h), bornes de 8 h à 18 h, samedi non travaillé");
  verifier(svHhDeduire({ dates: dates.slice(0, 96), minutes: 15 }, serie(conso.slice(0, 96), "somme")) === null && svHhTout({ dates: dates.slice(0, 96), minutes: 15, series: [serie(conso.slice(0, 96), "somme")] }).regles.source === "defaut", "un seul jour de relevés : horaires non déductibles, repli sur lundi–vendredi 7 h–19 h, dit par défaut");
  verifier(svTexteRegles(R) === "lun.–ven., 08:00–18:00" && /tous les jours, jour et nuit/.test(svTexteRegles(plat)), "horaires écrits en clair (" + svTexteRegles(R) + ")");

  /* ---- 3. Parcours d'intégration : un export au quart d'heure avec ses défauts ---- */
  // 8 semaines ; compteur général (kWh), température (°C). Défauts : 5 heures de relevés absentes, 2 jours figés, une valeur × 10, 3 cases vides.
  const N8 = 56 * 96, lignes = ["Horodatage;Compteur général élec (kWh);Température ext (°C)"];
  const absent = i => i >= 96 + 4 && i < 96 + 24, fige = i => i >= 12 * 96 && i < 14 * 96, pic = 23 * 96 + 40, vides = i => i >= 30 * 96 + 8 && i < 30 * 96 + 11;
  const valeur = i => fige(i) ? 12.34 : ((ouvert(i) ? 40 : 10) + bruit(i)) * (i === pic ? 10 : 1);
  for (let i = 0; i < N8; i++) if (!absent(i)) lignes.push(new Date(J0 + i * 900000).toISOString().slice(0, 16).replace("T", " ") + ";" + (vides(i) ? "" : valeur(i).toFixed(3)) + ";" + (8 + 5 * Math.sin(i / 96 * 2 * Math.PI) + bruit(i)).toFixed(2));
  const utf8 = s => new TextEncoder().encode(s).buffer, fichier = (name, buf) => ({ name, arrayBuffer: async () => buf });
  etat.modele = null; rendre();
  await itgRecevoir(fichier("export-quart-heure.csv", utf8(lignes.join("\n"))));
  const T = itg.table, P = T && T.problemes;
  verifier(!!T && !T.bloquants.length && T.pas === "day" && !!T.fin && T.fin.minutes === 15 && T.fin.dates.length === N8 - 20 && T.fin.cols.length === 2 && T.fin.cols[0].genre === "somme" && T.fin.cols[1].genre === "moyenne", "relevés fins gardés avant le regroupement par jour : 15 min, deux colonnes, leur genre");
  const de = (type, col) => P.liste.filter(p => p.type === type && (col == null ? p.col == null : p.col && p.col.startsWith(col)));
  verifier(!!P && de("fige", "Compteur").length === 1 && de("fige", "Compteur")[0].n === 192 && de("fige", "Compteur")[0].debut === J0 + 12 * JOUR && de("fige", "Température").length === 0, "intégration : compteur figé pendant 2 jours (192 relevés), daté ; rien sur la température");
  verifier(de("trou", null).length === 1 && de("trou", null)[0].n === 20 && de("saut", "Compteur").length === 1 && de("saut", "Compteur")[0].debut === J0 + pic * 900000 && de("manque", "Compteur").length === 1 && de("manque", "Compteur")[0].n === 3,
    "intégration : 20 relevés absents (5 h), une valeur dix fois trop grande, 3 cases vides (" + P.liste.map(p => p.type + ":" + p.n).join(" ") + ")");
  verifier(P.total === P.liste.length && P.liste[0].type === "fige" && P.liste.every(p => p.cle), "liste classée par type, le compteur figé d'abord ; chaque ligne a sa clé de suivi");
  let txt = texteDe(itgNoeud);
  verifier(txt.includes("Problèmes de données") && txt.includes("Compteur figé") && txt.includes("192 relevés de suite à 12,3 kWh") && txt.includes("Relevés absents") && txt.includes("page Hors horaires") && !txt.includes("à traiter"), "étape 2 : la liste est affichée avec ses dates et ce qu'il faut en faire ; pas encore de suivi");
  if (typeof dsnEtapesItg === "function") {                                // module Design : étapes du parcours et bilan de lecture, avant le détail
    const etapes = () => trouver(itgNoeud, n => n.classList.contains("dsn-etape")).map(n => n.className.replace("dsn-etape dsn-", "")).join(), bilan = texteDe(trouver(itgNoeud, n => n.classList.contains("dsn-bilan"))[0]);
    verifier(etapes() === "fait,cours,attente,attente" && trouver(itgNoeud, n => n.attrs["aria-current"] === "step").length === 1, "étapes de l'intégration : fichier lu, rôles à vérifier, modèles et tableau de bord en attente (" + etapes() + ")");
    verifier(bilan.includes(nf(N8 - 20, 0) + " relevés") && bilan.includes("un toutes les 15 min") && bilan.includes("56 jours") && bilan.includes("1 consommation(s), 2 facteur(s)") && bilan.includes("20 relevé(s)") && bilan.includes("193 relevé(s)"),
      "bilan de lecture : relevés lus, 56 jours à charger, 20 relevés absents, 193 relevés signalés (192 figés, 1 saut)");
    cliquer(bouton(itgNoeud, "Calculer les modèles de référence"));
    verifier(etapes() === "fait,fait,cours,attente" && texteDe(itgNoeud).includes("prêt à charger"), "modèles calculés : l'étape Modèles devient courante, le tableau de bord est prêt à charger");
  }
  cliquer(bouton(itgNoeud, "Calculer les modèles de référence")); cliquer(bouton(itgNoeud, "Charger le tableau de bord"));
  const m = etat.modele, H = sv.horaires;
  verifier(!!m && !!grillesChargees.SURVEILLANCE && !!sv.fin && sv.fin.series.length === 1 && !!sv.problemes && sv.problemes.liste.some(p => p.type === "fige" && p.role === "c" && p.serie === m.series[0].nom), "après chargement : la liste suit dans le tableau de bord, sous le nom de la série ; les relevés fins restent en mémoire");
  verifier(!!H && H.series.length === 1 && H.series[0].nom === m.series[0].nom && H.regles.jours.join() === "true,true,true,true,true,false,false" && H.regles.debut === 8 && H.regles.fin === 18 && H.minutes === 15, "hors horaires : une série (la température est un facteur), horaires déduits lundi–vendredi 8 h–18 h");
  let e1 = 0, e2 = 0; for (let i = 0; i < N8; i++) if (!absent(i) && !vides(i) && !fige(i) && i !== pic) { if (ouvert(i)) e1 += +valeur(i).toFixed(3); else e2 += +valeur(i).toFixed(3); }
  verifier(proche(H.series[0].part, e2 / (e1 + e2), 1e-9) && proche(H.series[0].total, (e1 + e2) * 1000, 1e-3), "hors horaires : part égale au calcul fait à part sur le fichier, relevés figés et saut écartés (" + fmtPct(H.series[0].part) + ")");
  verifier(H.series[0].ecartes === 193 && sv.fin.series[0].valeurs !== T.fin.cols[0].valeurs && T.fin.cols[0].valeurs[pic - 20] > 400, "193 relevés douteux (192 figés, 1 saut) écartés de l'analyse, sur une copie : les relevés du fichier ne sont pas modifiés");
  txt = page("horaires");
  verifier(txt.includes("de la consommation a lieu hors horaires (lun.–ven., 08:00–18:00)") && txt.includes(fmtPct(H.series[0].part)) && txt.includes("Journée type") && txt.includes("Mois par mois") && txt.includes("193 relevé(s) signalé(s) comme figés, sauts ou négatifs sont écartés") && txt.includes("Horaires déduits des relevés") && txt.includes("1 kW de talon en moins") && txt.includes(fmtEnergie(1000 * 118 * 365.25 / 7)) && !txt.includes("intégrez de nouveau"),
    "page Hors horaires : la réponse d'abord, les tuiles, la journée type, le mois par mois, l'origine des horaires");
  verifier(PAGES.find(g => g.groupe === "Piloter").pages.some(p => p[0] === "horaires"), "la page est au menu, dans le groupe Piloter");
  // la personne corrige les horaires
  cliquer(trouver(app_, n => n.tagName === "BUTTON" && n.textContent === "sam.")[0]);
  verifier(sv.choisi && sv.horaires.regles.jours[5] === true && sv.horaires.regles.source === "choisi" && sv.horaires.series[0].part < H.series[0].part && texteDe(app_).includes("Horaires choisis par vous"), "samedi déclaré travaillé : l'analyse est refaite, la part hors horaires baisse, l'origine des horaires est dite");
  changer(choix(app_, "Début des horaires de travail"), "6");
  verifier(sv.horaires.regles.debut === 6 && texteDe(app_).includes("06:00–18:00"), "heure de début changée par la liste");
  const garde = svTravail();
  verifier(garde && garde.horaires === sv.horaires && JSON.stringify(garde).length < 20000, "horaires choisis : gardés avec le travail (moins de 20 Ko)");
  cliquer(bouton(app_, "Revenir aux horaires déduits"));
  verifier(!sv.choisi && sv.horaires === H && svTravail() === null, "retour aux horaires déduits");
  // suivi des problèmes, page Intégration
  txt = page("itg");
  verifier(txt.includes("problème(s) de données détecté(s), dont " + sv.problemes.liste.length + " à traiter") && txt.includes("Consommation concernée") && txt.indexOf("Problèmes de données") < txt.indexOf("Intégrer un autre fichier"), "page Intégration : la liste et son suivi, avant « Intégrer un autre fichier »");
  const pf = sv.problemes.liste.find(p => p.type === "fige"), conc = svConcernee(pf);
  let attendu = 0; m.dates.forEach((t, i) => { if (t >= J0 + 12 * JOUR && t < J0 + 14 * JOUR && m.series[0].ref[i] != null) attendu += m.series[0].ref[i]; });
  verifier(conc > 0 && proche(conc, attendu, 1e-6) && svConcernee(sv.problemes.liste.find(p => p.role === "f") || { role: "f" }) === null, "consommation concernée par le compteur figé : la référence de ses deux jours (" + fmtEnergie(conc) + ") ; vide pour un facteur");
  const ps = sv.problemes.liste.find(p => p.type === "saut"), jp = Math.floor(pic / 96), ip = m.dates.indexOf(J0 + jp * JOUR);
  verifier(ps.minutes === 15 && proche(svConcernee(ps), m.series[0].ref[ip] / 96, 1e-6), "consommation concernée par un saut d'un quart d'heure : un 96e de la référence du jour, pas le jour entier");
  verifier(svConcernee({ role: "c", serie: m.series[0].nom, type: "saut", debut: J0 + 3 * JOUR, fin: J0 + 3 * JOUR, n: 1 }) === m.series[0].ref[m.dates.indexOf(J0 + 3 * JOUR)], "problème d'un fichier journalier : la référence du jour entier");
  changer(choix(app_, "Suivi de ce problème"), "explique");
  verifier(Object.values(sv.suivi).join() === "explique" && texteDe(app_).includes("dont " + (sv.problemes.liste.length - 1) + " à traiter") && svTravail().suivi === sv.suivi, "un problème marqué « expliqué » : le compte à traiter baisse, le suivi rejoint le travail gardé");
  const photo = JSON.parse(JSON.stringify(svTravail()));
  svOublier();
  verifier(Object.keys(sv.suivi).length === 0 && svTravail() === null, "oublier : le suivi repart de zéro");
  verifier(svReprendre(photo) && Object.values(sv.suivi).join() === "explique" && !svReprendre(null) && !svReprendre({ suivi: 3 }) && svReprendre({ suivi: { x: "n'importe quoi" } }) && Object.keys(sv.suivi).length === 0, "reprise du travail gardé ; un état illisible est refusé, un statut inconnu est ignoré");
  // projet rouvert : les grilles suffisent, sans les relevés fins
  charger(grillesChargees, d1904Charge, etat.fichier, null);
  txt = page("horaires");
  verifier(!sv.fin && !!sv.horaires && proche(sv.horaires.series[0].part, H.series[0].part, 1e-12) && sv.problemes.liste.length === P.liste.length && txt.includes("intégrez de nouveau le fichier") && choix(app_, "Début des horaires de travail").disabled === true,
    "projet rouvert : analyse et liste relues dans les grilles ; sans relevés fins, les horaires ne se changent plus et la page le dit");
  LANGUE = "en"; CACHE_TR.clear();
  txt = page("horaires");
  verifier(txt.includes("of consumption happens outside working hours (Mon–Fri, 08:00–18:00)") && txt.includes("Typical day") && txt.includes("1 kW less base load") && !/Journée type|talon|hors horaires/.test(txt), "page Hors horaires en anglais");
  txt = page("itg");
  verifier(txt.includes("data problem(s) detected") && txt.includes("Stuck meter") && txt.includes("readings in a row") && !/Compteur figé|Problèmes de données/.test(txt), "liste des problèmes en anglais");
  LANGUE = "fr"; CACHE_TR.clear();

  /* ---- 4. Classeur préparé : pas de relevés fins, contrôles sur les séries du modèle ---- */
  charger(REF, d1904Charge, NOM, null);
  const PM = sv.problemes;
  verifier(!sv.horaires && !sv.fin && !!PM && Array.isArray(PM.liste) && PM.liste.length <= SV.max && PM.liste.every(p => p.serie || p.col == null) && Object.keys(sv.suivi).length === 0, "classeur préparé : contrôles faits sur les séries du modèle (" + PM.total + " problème(s)), suivi remis à zéro");
  txt = page("horaires");
  verifier(txt.includes("Pas d'analyse hors horaires pour ces données") && txt.includes("total par semaine") && !!bouton(app_, "Ouvrir la page Intégration"), "sans relevés fins : la page dit pourquoi et comment obtenir l'analyse");
  txt = page("itg");
  verifier(txt.includes("Problèmes de données") && (PM.liste.length ? txt.includes("à traiter") : txt.includes("Aucun problème de données détecté")), "classeur préparé : la liste est sur la page Intégration");
  LANGUE = "en"; CACHE_TR.clear();
  verifier(page("horaires").includes("No outside-hours analysis for this data") && page("itg").includes("Data problems"), "état vide en anglais");
  LANGUE = "fr"; CACHE_TR.clear(); page("site");
  verifier(__reseau.length === 0, "aucun appel réseau");
}
