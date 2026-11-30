/* Essais du module Intégration. Le banc a déjà chargé le classeur de référence : on garde ses grilles pour comparer le format, puis on suit le parcours du module
   sur les fichiers d'essai (en chaînes à la fin de ce fichier, fabriqués par generer.js à partir de modèles connus). */
async function test() {
  verifier.bavard = false;
  const REF = grillesChargees, serieRef = etat.modele.series.length;
  const utf8 = s => new TextEncoder().encode(s).buffer, latin1 = s => Uint8Array.from(s, c => c.charCodeAt(0)).buffer, base64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const fichier = (name, buf) => ({ name, arrayBuffer: async () => buf });
  const jour = t => t == null ? null : new Date(t).toISOString().slice(0, 10), proche = (a, b, tol) => Math.abs(a - b) <= tol;
  const bouton = (racine, debut) => trouver(racine, n => n.tagName === "BUTTON" && n.textContent.startsWith(debut))[0];
  const codes = l => l.map(a => a[0]).join(",");
  const E = ITG_ESSAIS, V = ITG_VERITE;

  /* ---- 1. Lecture ---- */
  let d = itgDecoder(latin1(E.large));
  verifier(d.codage === "Windows-1252" && d.texte.includes("Élec général"), "un fichier Windows-1252 est décodé avec ses accents");
  verifier(itgDecoder(utf8(E.mois)).codage === "UTF-8" && itgDecoder(utf8("﻿a;b")).texte === "a;b", "UTF-8 reconnu, marque d'ordre des octets retirée");
  const csvLarge = itgLireCsv(E.large), csvLong = itgLireCsv(E.long), csvMois = itgLireCsv(E.mois);
  verifier(csvLarge.sep === ";" && csvLong.sep === "," && csvMois.sep === "\t", "séparateurs détectés : point-virgule, virgule, tabulation");
  verifier(csvLong.lignes.some(l => l[1] === "Air comprime, compresseurs") && csvLong.lignes.every(l => l.length === 5), "un champ entre guillemets qui contient le séparateur reste une seule cellule");
  verifier(JSON.stringify(itgLireCsv('a,b\n"x ""y""\nz",2\n').lignes) === '[["a","b"],["x \\"y\\"\\nz","2"]]', "guillemets doublés et retour à la ligne dans un champ");
  // dates
  const D = [["03/04/2023", "2023-04-03"], ["3.4.23", "2023-04-03"], ["2024-02-29", "2024-02-29"], ["2023-02-30", null], ["31/04/2024", null], ["2024-03-10 14:30", "2024-03-10"], ["janv. 2024", "2024-01-01"], ["Février 2023", "2023-02-01"],
    ["1er mars 2024", "2024-03-01"], ["15 août 2023", "2023-08-15"], ["déc-23", "2023-12-01"], ["Jul 2024", "2024-07-01"], ["2024 juin", "2024-06-01"], ["12/2023", "2023-12-01"], ["2024-05", "2024-05-01"], ["Total", null], ["12,5", null], ["Total 2023", null]];
  for (const [txt, attendu] of D) verifier(jour(itgDate(txt)) === attendu, "date « " + txt + " » lue " + attendu + " (obtenu " + jour(itgDate(txt)) + ")");
  verifier(itgDate("2024-03-10 14:30") === Date.UTC(2024, 2, 10, 14, 30), "heure lue");
  let dd = itgEnDates(["01/02/2024", "15/02/2024", "n.d.", "29/02/2024"]);
  verifier(dd.type === "date" && jour(dd.valeurs[1]) === "2024-02-15" && dd.valeurs[2] === null, "colonne de dates reconnue, une valeur manquante tolérée");
  verifier(itgEnDates(["12,5", "13,1", "ok"]).type === undefined && itgEnDates(["", "-"]).type === "vide", "une colonne de nombres n'est pas une colonne de dates ; colonne vide reconnue");
  // nombres
  const Nb = [["1 234,56", ",", 1234.56], ["1.234,56", ",", 1234.56], ["1,234.56", ".", 1234.56], ["-12,5", ",", -12.5], ["−3", ",", -3], ["1e3", ".", 1000], ["12 kWh", ",", null], ["1 234", ",", 1234]];
  for (const [txt, dec, attendu] of Nb) verifier(itgNombre(txt, dec) === attendu, "nombre « " + txt + " » lu " + attendu);
  verifier(itgManque("n.d.") && itgManque("-") && itgManque("") && itgManque("N/A") && !itgManque("0") && !itgManque(0), "valeurs manquantes reconnues, zéro gardé");
  let vo = itgVotes(["12,5", "1 234,5", "0,125"]); verifier(vo.v === 3 && vo.p === 0, "votes : virgule décimale");
  vo = itgVotes(["1,234", "12,345"]); verifier(vo.v === 0 && vo.p === 0 && vo.amb === 2, "« 1,234 » est indécidable seul");
  vo = itgVotes(["1,234,567", "12.5"]); verifier(vo.p === 2, "virgule répétée = milliers, donc point décimal");
  const I = [["Élec général (kWh)", "Élec général", "kWh"], ["Gaz PCE [MWh]", "Gaz PCE", "MWh"], ["Atelier presses kWh", "Atelier presses", "kWh"], ["CPT_GAZ_MWh", "CPT GAZ", "MWh"], ["DJU (Chauffage)", "DJU (Chauffage)", null], ["Prod [t/S]", "Prod", "t/S"], ["Temp. ext. (°C)", "Temp. ext.", "°C"]];
  for (const [txt, nom, unite] of I) { const r = itgIntitule(txt); verifier(r.nom === nom && r.unite === unite, "intitulé « " + txt + " » -> « " + nom + " », unité " + unite + " (obtenu « " + r.nom + " », " + r.unite + ")"); }
  verifier(itgUniteEnergie("MWh PCS") === "MWh" && itgUniteEnergie("kwh/sem") === "kWh" && itgUniteEnergie("Wh") === "Wh" && itgUniteEnergie("kW") === null && itgUniteEnergie("m3") === null, "unités d'énergie reconnues, puissance et volume écartés");
  // Excel quelconque
  const feuilles = await itgLireExcel(base64(E.classeur64));
  verifier(feuilles.length === 2 && feuilles[1].nom === "Relevés" && feuilles[1].lignes.length === 61, "classeur d'essai : deux feuilles lues, 61 lignes de relevés");
  verifier(feuilles[1].lignes[1][0] === "2024-01-01" && feuilles[1].lignes[2][0] === "2024-01-08" && typeof feuilles[1].lignes[1][1] === "number", "cellule au format de date -> AAAA-MM-JJ ; format personnalisé « kWh » -> nombre");
  const reel = await itgLireExcel(__buf);
  verifier(["CONSO", "FACTEURS INF", "EQUATION", "WIKI"].every(n => reel.some(f => f.nom.trim().toUpperCase() === n)), "classeur de référence : toutes ses feuilles sont lues par la lecture générique (" + reel.length + " feuilles)");

  /* ---- 2. Profil ---- */
  const TL = itgAnalyser(csvLarge.lignes, ";");
  verifier(!TL.bloquants.length && TL.dates.length === 102 && TL.pas === "week" && TL.iDate === 0 && !TL.long, "large : 102 semaines, pas hebdomadaire, tableau large (" + TL.dates.length + ", " + TL.pas + ")");
  verifier(jour(TL.dates[0]) === "2023-01-02" && jour(TL.dates[101]) === "2024-12-23", "large : dates JJ/MM/AAAA lues du 02/01/2023 au 23/12/2024");
  const av = Object.fromEntries(TL.avert);
  verifier(av.parasites === 3 && av.sansdate === 1 && av.doublons === 1 && av.trous === 2 && !("court" in av), "large : 3 lignes parasites, 1 ligne sans date (total), 1 doublon, 2 semaines absentes (" + JSON.stringify(TL.avert) + ")");
  const col = (T, debut) => T.colonnes.find(c => c.intitule.startsWith(debut));
  verifier(TL.colonnes.map(c => c.type).join(",") === "date,nombre,nombre,nombre,nombre,nombre,nombre,nombre,nombre,texte,texte", "large : types devinés (" + TL.colonnes.map(c => c.type).join(",") + ")");
  verifier(col(TL, "Élec").unite === "kWh" && col(TL, "Gaz").unite === "MWh" && col(TL, "Atelier").unite === "kWh" && col(TL, "Production").unite === "t" && col(TL, "DJU").unite === null, "large : unités lues dans les intitulés");
  const e0 = +E.large.split("\r\n")[4].split(";")[1].replace(/\s/g, "").replace(",", ".");
  verifier(col(TL, "Élec").valeurs[0] === e0 && e0 > 40000, "large : « 78 123,4 » lu comme un nombre à virgule décimale et espace des milliers (" + e0 + ")");
  verifier(col(TL, "Gaz").decAmbigue && col(TL, "Gaz").stats.max < 200 && col(TL, "Gaz").stats.min > 1, "large : colonne à trois décimales indécidable seule, tranchée par la convention du fichier (MWh entre 1 et 200) et signalée");
  verifier(col(TL, "Élec").stats.aberrants === 1 && col(TL, "Gaz").valeurs.filter(v => v == null).length === 2 && proche(col(TL, "Gaz").manquants, 2 / 102, 1e-9), "large : 1 valeur aberrante, 2 manquants (« » et « - »)");
  verifier(col(TL, "Atelier").valeurs[20] === 27500.5, "large : date en double, la dernière valeur renseignée est gardée");
  verifier(col(TL, "Froid").valeurs.filter(v => v == null).length === 1 && col(TL, "Froid").type === "nombre", "large : « n.d. » compté comme manquant");

  const TG = itgAnalyser(csvLong.lignes, ",");
  verifier(!TG.bloquants.length && TG.long === true && TG.dates.length === 140 && TG.pas === "day" && TG.colonnes.length === 7 && TG.colonnes[6].calendrier === "lun-ven", "long : tableau long reconnu, 5 points de mesure remis en colonnes sur 140 jours, plus le facteur « jour ouvré » ajouté par la page");
  const ag = Object.fromEntries(TG.avert);
  verifier(ag.long === 5 && ag.doublons === 1 && ag.court >= 4, "long : 1 relevé en double, historique court signalé (" + JSON.stringify(TG.avert) + ")");
  verifier(col(TG, "Chaudiere").unite === "kWh" && col(TG, "Chaudiere").indice === "Gaz" && col(TG, "Chaudiere").valeurs.filter(v => v == null).length === 2 && col(TG, "Temperature").unite === "°C", "long : unité et énergie reprises des colonnes voisines, 2 relevés absents");
  const TM = itgAnalyser(csvMois.lignes, "\t");
  verifier(!TM.bloquants.length && TM.dates.length === 36 && TM.pas === "month" && jour(TM.dates[0]) === "2022-01-01" && jour(TM.dates[35]) === "2024-12-01", "mensuel : 36 mois en lettres lus, pas mensuel");
  verifier(col(TM, "Electricite").unite === "MWh" && col(TM, "Electricite").nom === "Electricite" && col(TM, "DJU").unite === null, "mensuel : unités lues dans les intitulés");
  // historique d'un an : la dernière période compte (un fichier journalier du 1er janvier au 31 décembre couvre 365 jours, pas 364)
  const suite = (n, pas) => [["Date", "Conso (kWh)"]].concat(Array.from({ length: n }, (x, i) => { const t = pas === "mois" ? Date.UTC(2018, i, 1) : Date.UTC(2018, 0, 1) + i * (pas === "semaine" ? 7 : 1) * JOUR; return [jour(t), String(100 + (i % 7) * 3)]; }));
  const court = (n, pas) => Object.fromEntries(itgAnalyser(suite(n, pas), ";").avert).court;
  verifier(court(365, "jour") == null && court(364, "jour") === 11, "historique : 365 jours (01/01 → 31/12) = un an ; 364 jours = 11 mois, signalé (" + court(364, "jour") + ")");
  verifier(court(52, "semaine") == null && court(51, "semaine") === 11, "historique : 52 lundis consécutifs = un an ; 51 = court");
  verifier(court(12, "mois") == null && court(11, "mois") === 11, "historique : 12 mois au 1er du mois = un an ; 11 = court");
  const horaire = n => [["Date", "Conso (kWh)"]].concat(Array.from({ length: n }, (x, i) => { const t = Date.UTC(2018, 0, 1, 1) + i * 3600000; return [new Date(t).toISOString().slice(0, 16).replace("T", " "), String(10 + (i % 24))]; }));
  const ah = n => Object.fromEntries(itgAnalyser(horaire(n), ";").avert).court;
  verifier(ah(8760) == null && ah(8736) === 11, "historique : 8 760 relevés horaires = un an (pas d'avertissement contradictoire) ; 8 736 = court");
  // cas inutilisables : message clair, pas d'exception
  const TI = itgAnalyser(itgLireCsv(E.inutilisable).lignes, ";");
  verifier(codes(TI.bloquants) === "date" && /Aucune date reconnue/.test(itgMessage(TI.bloquants[0])), "inutilisable : fichier sans date refusé avec un message clair");
  verifier(codes(itgAnalyser(itgLireCsv("Bonjour,\nvoici le compte rendu de la réunion.\nCordialement\n").lignes, ",").bloquants) === "entete", "inutilisable : un texte sans tableau est refusé (pas d'en-tête)");
  verifier(codes(itgAnalyser(itgLireCsv("date;kWh\n01/01/2024;10\n02/01/2024;12\n03/01/2024;11\n").lignes, ";").bloquants) === "lignes", "inutilisable : trois dates, c'est trop peu");
  verifier(codes(itgAnalyser(itgLireCsv("date;note\n" + Array.from({ length: 12 }, (x, i) => "2024-01-" + String(i + 1).padStart(2, "0") + ";ras" + i).join("\n")).lignes, ";").bloquants) === "nombres", "inutilisable : des dates mais aucun nombre");
  verifier(codes(itgAnalyser([], ";").bloquants) === "entete", "inutilisable : fichier vide");
  // relevés au quart d'heure
  const h = (() => { let a = 7; return () => { a = (a * 1103515245 + 12345) % 2147483648; return a / 2147483648; }; })();
  const quart = ["horodatage;Compteur (kWh);Temp (°C)"];
  for (let i = 0; i < 12 * 96; i++) { const t = Date.UTC(2024, 4, 1) + i * 900000, jr = Math.floor(i / 96); if (jr === 5 && i % 96 >= 40) continue; quart.push(new Date(t).toISOString().slice(0, 16).replace("T", " ") + ";" + (10 + jr + h()).toFixed(2) + ";" + (15 + jr).toFixed(1)); }
  const TQ = itgAnalyser(itgLireCsv(quart.join("\n")).lignes, ";");
  // attendu, recalculé ici à partir du texte du fichier : somme des 96 relevés de chaque jour, jour 5 incomplet (40 relevés sur 96)
  const pres = (a, b, e) => Math.abs(a - b) <= e;
  const parJourAttendu = new Map();
  for (const l of quart.slice(1)) { const [t, c] = l.split(";"), j = t.slice(0, 10); parJourAttendu.set(j, (parJourAttendu.get(j) || []).concat(+c)); }
  const jq = [...parJourAttendu.keys()], cq = TQ.colonnes.find(c => c.nom === "Compteur"), tq = TQ.colonnes.find(c => c.nom === "Temp");
  verifier(!TQ.bloquants.length && TQ.pas === "day" && TQ.dates.length === 12 && TQ.dates.map(isoJour).join() === jq.join() && codes(TQ.avert).includes("parjour") && codes(TQ.avert).includes("incomplets"),
    "relevés au quart d'heure : regroupés en 12 jours, plus de refus ; avertissements « par jour » et « jour incomplet » (" + codes(TQ.bloquants) + " / " + codes(TQ.avert) + ")");
  verifier(cq.regroupement === "somme" && jq.every((j, i) => i === 5 ? cq.valeurs[i] === null : pres(cq.valeurs[i], parJourAttendu.get(j).reduce((a, b) => a + b, 0), 1e-9)),
    "consommation au quart d'heure : somme exacte des 96 relevés de chaque jour ; le jour à 40 relevés sur 96 reste vide");
  verifier(tq.regroupement === "moyenne" && tq.unite === "°C" && tq.valeurs.every((v, i) => i === 5 ? v === null : pres(v, 15 + i, 1e-9)), "température (°C) au quart d'heure : moyenne du jour (15, 16, 17…) ; jour incomplet laissé vide");
  verifier(/par pas de 15 min/.test(itgMessage(TQ.avert.find(a => a[0] === "parjour"))) && /1 jour\(s\)/.test(itgMessage(TQ.avert.find(a => a[0] === "incomplets"))), "messages : « un relevé par pas de 15 min », « 1 jour(s) à moins de 90 % »");
  // horaire : puissance (kW), index cumulé, et un relevé vide qui est ramené au jour entier ; premier jour partiel retiré
  const hor = ["Horodatage;Puissance (kW);Index compteur (kWh);Atelier (kWh)"];
  for (let i = 6; i < 24 * 11; i++) { const t = new Date(Date.UTC(2025, 0, 1) + i * 3600000).toISOString().slice(0, 16).replace("T", " "); hor.push(t + ";" + (2 + (i % 24 < 12 ? 1 : 0) + Math.floor(i / 24) % 2) + ";" + (1000 + 5 * i + Math.max(0, i - 120)) + ";" + (i === 24 * 3 + 7 ? "" : 4 + Math.floor(i / 24) % 3)); }
  const TH = itgAnalyser(itgLireCsv(hor.join("\n")).lignes, ";"), ph = TH.colonnes.find(c => c.nom === "Puissance"), ih = TH.colonnes.find(c => c.nom === "Index compteur"), atl = TH.colonnes.find(c => c.nom === "Atelier");
  verifier(TH.dates.length === 10 && isoJour(TH.dates[0]) === "2025-01-02" && !TH.bloquants.length, "horaire : le 1er janvier commence à 6 h (18 relevés sur 24), il est retiré ; 10 jours gardés");
  verifier(ph.regroupement === "puissance" && ph.unite === "kWh" && ph.valeurs.every((v, k) => v === 60 + 24 * ((k + 1) % 2)), "puissance (kW) horaire : 12 h à 3 kW + 12 h à 2 kW = 60 kWh par jour (84 un jour sur deux, +1 kW), unité devenue kWh");
  verifier(ih.regroupement === "index" && JSON.stringify(ih.valeurs) === JSON.stringify([120, 120, 120, 120, 143, 144, 144, 144, 144, 144]), "index cumulé : écart d'un jour à l'autre (120 kWh, puis +1 kWh par heure à partir du 6 janvier 0 h : 143, 144) ; le 2 janvier se calcule sur la veille retirée (" + ih.valeurs.join(" ") + ")");
  verifier(atl.regroupement === "somme" && atl.valeurs.length === 10 && atl.valeurs.every((v, k) => pres(v, 24 * (4 + (k + 1) % 3), 1e-9)), "un relevé vide sur 24 (le 4 janvier) : somme des 23 autres ramenée au jour entier (23 × 6 × 24/23 = 144) ; les autres jours 24 × 4, 5 ou 6");
  const tableAvant = itg.table; itg.table = TH; const RH = itgRegles(itgCharge()); itg.table = tableAvant;
  verifier(RH.find(x => x.nom === "Puissance").role === "consommation" && RH.find(x => x.nom === "Puissance").unite === "kWh" && RH.find(x => x.nom === "Index compteur").role === "consommation",
    "règles : une puissance convertie et un index converti deviennent des consommations en kWh (« " + RH.map(x => x.nom + " : " + x.role).join(", ") + " »)");
  // changement d'heure : un jour de 23 relevés horaires garde sa somme telle quelle (pas d'extrapolation)
  const joursDst = ["2025-03-27", "2025-03-28", "2025-03-29", "2025-03-30", "2025-03-31", "2025-04-01", "2025-04-02", "2025-04-03", "2025-04-04"], dst = ["date;Conso (kWh)"];
  joursDst.forEach((j, k) => { for (let hh = 0; hh < 24; hh++) if (!(k === 3 && hh === 2)) dst.push(j + " " + String(hh).padStart(2, "0") + ":00;1"); });
  const TD = itgAnalyser(itgLireCsv(dst.join("\n")).lignes, ";"), cdst = TD.colonnes.find(c => c.nom === "Conso");
  verifier(TD.dates.length === 9 && cdst.valeurs[3] === 23 && cdst.valeurs.filter((v, i) => i !== 3).every(v => v === 24), "changement d'heure : le 30 mars à 23 relevés compte 23 kWh, pas 24 (aucune extrapolation)");
  // calendrier : colonne texte à deux valeurs → facteur 0/1 ; « jour ouvré » ajouté à un fichier journalier, sauf s'il existe déjà
  const cal = ["date;Usage_kWh;Lagging_Current_Power_Factor;WeekStatus"];
  for (let k = 0; k < 35; k++) { const t = Date.UTC(2024, 0, 1) + k * JOUR, js = new Date(t).getUTCDay(), we = js === 0 || js === 6; cal.push(isoJour(t) + ";" + (we ? 900 + k : 3000 + k) + ";" + (80 + k % 5) + ";" + (we ? "Weekend" : "Weekday")); }
  const TC = itgAnalyser(itgLireCsv(cal.join("\n")).lignes, ";"), ws = TC.colonnes.find(c => /WeekStatus/.test(c.intitule));
  verifier(ws.type === "nombre" && ws.intitule === "WeekStatus (Weekend = 1)" && ws.valeurs[0] === 0 && ws.valeurs[5] === 1 && ws.valeurs[6] === 1 && ws.valeurs.filter(v => v === 1).length === 10,
    "texte à deux valeurs : WeekStatus devient un facteur 0/1, « Weekend = 1 » (la valeur la plus rare ; 6 et 7 janvier 2024 = samedi et dimanche)");
  verifier(!TC.colonnes.some(c => c.calendrier) && !codes(TC.avert).includes("calendrier"), "jour ouvré : pas ajouté quand une colonne du fichier dit déjà la même chose (WeekStatus)");
  itg.table = TC; const RC = itgRegles(itgCharge()); itg.table = tableAvant;
  const uc = RC.find(x => x.nom === "Usage");
  verifier(uc.role === "consommation" && uc.energie === "Électricité" && uc.niveau === "Site" && RC.find(x => /WeekStatus/.test(x.nom)).role === "facteur" && RC.find(x => /Power Factor/.test(x.nom)).role === "ignorer",
    "règles : seule consommation → Site ; facteur de puissance dans le fichier → Électricité ; WeekStatus → facteur ; facteur de puissance écarté (" + RC.map(x => x.nom + " : " + x.role + (x.energie ? "/" + x.energie + "/" + x.niveau : "")).join(", ") + ")");
  const TJ = itgAnalyser(itgLireCsv(cal.map(l => l.split(";").slice(0, 2).join(";")).join("\n")).lignes, ";"), jo = TJ.colonnes.find(c => c.calendrier);
  verifier(!!jo && jo.intitule === "Jour ouvré (lun.–ven. = 1)" && jo.valeurs[0] === 1 && jo.valeurs[4] === 1 && jo.valeurs[5] === 0 && jo.valeurs[6] === 0 && jo.valeurs[7] === 1 && codes(TJ.avert).includes("calendrier"),
    "jour ouvré ajouté à un fichier journalier : 1er janvier 2024 (lundi) = 1, vendredi 5 = 1, samedi 6 et dimanche 7 = 0, lundi 8 = 1 (jours fériés non comptés)");
  itg.table = TJ; verifier(itgRegles(itgCharge()).find(x => /Jour ouvré/.test(x.nom)).role === "facteur", "règles : le jour ouvré est proposé comme facteur"); itg.table = tableAvant;
  verifier(!itgAnalyser(itgLireCsv(E.large).lignes, ";").colonnes.some(c => c.calendrier), "jour ouvré : jamais ajouté à un fichier hebdomadaire");
  /* ---- Période de référence choisie : calage sur la période, suivi sur tout le fichier ---- */
  {
    const alea = (g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; })(23), dates = [], prod = [], y = [];
    for (let k = 0; k < 3 * 365; k++) { const t = Date.UTC(2021, 0, 1) + k * JOUR, p = 50 + 30 * alea(), an = new Date(t).getUTCFullYear(); dates.push(t); prod.push(p); y.push((1000 + 20 * p) * (an === 2023 ? 1.1 : 1) * (1 + 0.02 * (alea() - 0.5))); }
    const O = itgPeriodes({ dates, pas: "day" });
    verifier(O.map(o => o.v).join() === "tout,premiers,derniers,an2021,an2022,an2023,dates" && isoJour(O[1].fin) === "2021-12-31" && isoJour(O[2].debut) === "2023-01-01" && isoJour(O[4].debut) === "2022-01-01" && isoJour(O[4].fin) === "2022-12-31",
      "périodes proposées pour 3 ans de jours : tout le fichier, 12 premiers mois, 12 derniers mois, chaque année civile, dates choisies (" + O.map(o => o.v).join(", ") + ")");
    verifier(itgPeriodes({ dates: dates.slice(0, 200), pas: "day" }).map(o => o.v).join() === "tout,dates", "moins de 13 mois : ni années ni 12 premiers ou derniers mois, seulement tout le fichier ou des dates");
    const J = { dates, consos: [], facteurs: [{ nom: "Prod", v: prod }] }, S = { nom: "Usine", energie: "Électricité", niveau: "Site", y };
    const tout = itgModele(S, J, null), m21 = itgModele(S, J, { debut: Date.UTC(2021, 0, 1), fin: Date.UTC(2021, 11, 31) });
    verifier(m21.n === 365 && isoJour(m21.debut) === "2021-01-01" && isoJour(m21.fin) === "2021-12-31" && pres(m21.coefs[0].b, 20, 0.5) && pres(m21.c, 1000, 30) && tout.n === 1095 && !pres(tout.c, 1000, 30),
      "calage sur 2021 seule : 365 points, modèle vrai retrouvé (1 000 + 20 × Prod : " + Math.round(m21.c) + " + " + m21.coefs[0].b.toFixed(2) + " × Prod) ; sur tout le fichier, la hausse de 2023 fausse la constante (" + Math.round(tout.c) + ")");
    verifier(m21.suivi && isoJour(m21.suivi.fin) === "2023-12-31" && m21.glisse && pres(m21.glisse[0].ecart, 0, 0.005) && pres(m21.glisse[2].ecart, 0.1, 0.01) && /écart moyen du réel à la référence, par année : 2021 : /.test(texteDe(itgFiche(m21))) && /appliquée à tout le fichier, du 01\/01\/2021 au 31\/12\/2023/.test(texteDe(itgFiche(m21))),
      "suivi : la référence de 2021 appliquée à 2023 fait ressortir +10 % (" + (m21.glisse ? m21.glisse.map(x => x.an + " " + (100 * x.ecart).toFixed(1) + " %").join(", ") : "rien") + "), et la fiche le dit");
    verifier(itgVerdict(m21).cle === "ok" && itgVerdict(m21).cle === "ok", "verdict calculé sur la période de calage : référence solide pour 2021");
  }
  /* ---- Validité de la référence : verdict, glissement d'une année à l'autre, électricité du réseau ---- */
  {
    const base = { coefs: [{ nom: "Prod" }], r2: 0.9, hors: 0.05, horsNul: 0.2 };
    const v1 = itgVerdict(base), v2 = itgVerdict(Object.assign({}, base, { r2: 0.4, hors: 0.15 })), v3 = itgVerdict(Object.assign({}, base, { r2: 0.07, hors: 0.158, horsNul: 0.163 })), v4 = itgVerdict(Object.assign({}, base, { coefs: [] })), v5 = itgVerdict({ coefs: [], r2: 0 });
    verifier(v1.cle === "ok" && /75 %/.test(Lg(...v1.texte)) && v2.cle === "faible" && /25 %/.test(Lg(...v2.texte)) && v3.cle === "nul" && v4.cle === "nul" && v5 === null,
      "verdict : R² 0,9 et erreur hors calage 4 fois plus petite que la moyenne = solide ; R² 0,4 = faible ; à peine mieux que la moyenne (15,8 % contre 16,3 %) ou sans facteur = inutilisable ; ancien modèle = pas de verdict");
    // trois ans de jours : la consommation monte de 10 % la troisième année sans que les facteurs le disent
    const alea = (g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; })(7), dates = [], prod = [], y = [];
    for (let k = 0; k < 3 * 365; k++) { const t = Date.UTC(2021, 0, 1) + k * JOUR, p = 50 + 30 * alea(); dates.push(t); prod.push(p); y.push((1000 + 20 * p) * (new Date(t).getUTCFullYear() === 2023 ? 1.1 : 1) * (1 + 0.02 * (alea() - 0.5))); }
    const mg = itgModele({ nom: "Usine", energie: "Électricité", niveau: "Site", y }, { dates, consos: [], facteurs: [{ nom: "Prod", v: prod }] });
    verifier(!!mg.glisse && mg.glisse.length === 3 && mg.glisse[2].ecart - mg.glisse[0].ecart > 0.08 && /glisse d'une année à l'autre \(2021 : /.test(texteDe(itgFiche(mg))),
      "glissement : +10 % la troisième année, que la production n'explique pas, est signalé sur la fiche avec l'écart de chaque année (" + (mg.glisse ? mg.glisse.map(x => x.an + " " + (100 * x.ecart).toFixed(1) + " %").join(", ") : "rien") + ")");
    const y2 = prod.map(p => (1000 + 20 * p) * (1 + 0.02 * (alea() - 0.5))), ms = itgModele({ nom: "Usine", energie: "Électricité", niveau: "Site", y: y2 }, { dates, consos: [], facteurs: [{ nom: "Prod", v: prod }] });
    verifier(ms.glisse === null && itgVerdict(ms).cle === "ok" && /Référence solide/.test(texteDe(itgFiche(ms))), "sans changement d'une année à l'autre : pas d'alerte de glissement, référence solide affichée");
    const RG = itgRegles({ date: 0, colonnes: [["date", "date"], ["total_grid", "nombre"], ["avg_inflow", "nombre"]].map(([intitule, type], index) => ({ index, intitule, type, unite_detectee: null, min: 0, max: 1 })) });
    verifier(RG[1].role === "consommation" && RG[1].energie === "Électricité" && RG[1].niveau === "Site" && RG[2].role === "facteur", "règles : « total_grid » (électricité prise au réseau) est la consommation d'électricité du site ; « avg_inflow » un facteur candidat");
  }
  /* ---- Lecture des dates : écritures, colonnes séparées, en-têtes, feuilles par mois ---- */
  {
    const iso = t => t == null ? null : new Date(t).toISOString().slice(0, 16).replace("T", " ");
    const cas = [ // écriture, lecture attendue (AAAA-MM-JJ hh:mm)
      ["2024-01-31", "2024-01-31 00:00"], ["2024/01/31", "2024-01-31 00:00"], ["2024.01.31", "2024-01-31 00:00"], ["31/01/2024", "2024-01-31 00:00"], ["31.01.24", "2024-01-31 00:00"], ["31-01-2024", "2024-01-31 00:00"],
      ["20240131", "2024-01-31 00:00"], ["2024-01", "2024-01-01 00:00"], ["01/2024", "2024-01-01 00:00"],
      ["2024-01-31T13:30:00Z", "2024-01-31 13:30"], ["2024-01-31 13:30:05.250", "2024-01-31 13:30"], ["2024-01-31T13:30:00+01:00", "2024-01-31 13:30"], ["31/01/2024 13h30", "2024-01-31 13:30"], ["31/01/2024 1:30 PM", "2024-01-31 13:30"], ["31/01/2024 12:05 am", "2024-01-31 00:05"], ["31/01/2024 à 7h", "2024-01-31 07:00"],
      ["31 janv. 2024", "2024-01-31 00:00"], ["1er mars 2024", "2024-03-01 00:00"], ["31 janvier 2024", "2024-01-31 00:00"], ["lundi 5 février 2024", "2024-02-05 00:00"], ["Monday, 5 February 2024", "2024-02-05 00:00"], ["Jan 31, 2024", "2024-01-31 00:00"], ["January 31st, 2024", "2024-01-31 00:00"],
      ["31-Jan-24", "2024-01-31 00:00"], ["janv-24", "2024-01-01 00:00"], ["Jan 2024", "2024-01-01 00:00"], ["2024 Januar", "2024-01-01 00:00"], ["août 2024", "2024-08-01 00:00"], ["déc. 2024", "2024-12-01 00:00"],
      ["31 de enero de 2024", "2024-01-31 00:00"], ["5 März 2024", "2024-03-05 00:00"], ["5 maggio 2024", "2024-05-05 00:00"], ["5 outubro 2024", "2024-10-05 00:00"], ["5 mei 2024", "2024-05-05 00:00"],
      ["2024-W05", "2024-01-29 00:00"], ["2024W01", "2024-01-01 00:00"], ["S05 2024", "2024-01-29 00:00"], ["Semaine 5 2024", "2024-01-29 00:00"], ["2021-W01", "2021-01-04 00:00"]];
    const rates = cas.filter(([e, a]) => iso(itgDate(e)) !== a).map(([e, a]) => e + " → " + iso(itgDate(e)) + " (attendu " + a + ")");
    verifier(!rates.length, cas.length + " écritures de date lues (français, anglais, espagnol, allemand, italien, portugais, néerlandais ; heures ; semaines)" + (rates.length ? " — ratées : " + rates.join(" ; ") : ""));
    const faux = ["30/02/2024", "2024-13-01", "32 janv. 2024", "12345678", "maison 2024", "marge 24", "1 234,5", "TGBT 2024", "12:30", "2024", "janvier", "5 janvier", "25:00 31/01/2024"].filter(e => itgDate(e) != null);
    verifier(!faux.length, "ne sont pas des dates : 30 février, mois 13, un nombre, « maison 2024 », « marge 24 », une heure seule, une année seule, un mois sans année" + (faux.length ? " — lus à tort : " + faux.join(", ") : ""));
    verifier(iso(itgDate("03/04/2024")) === "2024-04-03 00:00" && iso(itgDate("03/04/2024", true)) === "2024-03-04 00:00", "« 03/04/2024 » : 3 avril par défaut, 4 mars quand le mois vient d'abord");
    // mois d'abord : décidé par la colonne
    const usa = ["DateTime,Zone (kWh),Temp (°C)"]; for (let k = 0; k < 40; k++) { const d = new Date(Date.UTC(2017, 0, 1) + k * JOUR); usa.push((d.getUTCMonth() + 1) + "/" + d.getUTCDate() + "/2017 0:00," + (100 + k) + "," + (10 + k % 5)); }
    const TU = itgAnalyser(itgLireCsv(usa.join("\n")).lignes, ",");
    verifier(!TU.bloquants.length && TU.dates.length === 40 && isoJour(TU.dates[0]) === "2017-01-01" && isoJour(TU.dates[39]) === "2017-02-09" && codes(TU.avert).includes("moisdabord"), "dates américaines « 1/13/2017 0:00 » : lues le mois d'abord (40 jours du 01/01 au 09/02/2017), et signalé");
    // nombres qui sont des dates
    const nb = (entete, f) => { const L = [entete + ";Conso (kWh)"]; for (let k = 0; k < 30; k++) L.push(f(k) + ";" + (500 + 7 * (k % 6))); return itgAnalyser(itgLireCsv(L.join("\n")).lignes, ";"); };
    const p2 = v => String(v).padStart(2, "0"), jour = k => new Date(Date.UTC(2024, 0, 15) + k * JOUR);
    const TS = nb("Date", k => 45306 + k), TC = nb("Jour", k => jour(k).getUTCFullYear() + p2(jour(k).getUTCMonth() + 1) + p2(jour(k).getUTCDate())), TX = nb("timestamp", k => 1705276800 + k * 86400), TM = nb("Mois", k => 202201 + (k % 12) + 100 * Math.floor(k / 12));
    verifier([TS, TC, TX].every(T => !T.bloquants.length && T.dates.length === 30 && isoJour(T.dates[0]) === "2024-01-15" && isoJour(T.dates[29]) === "2024-02-13") && codes(TS.avert).includes("datenombre") && codes(TX.avert).includes("datenombre") && !TM.bloquants.length && isoJour(TM.dates[0]) === "2022-01-01" && isoJour(TM.dates[29]) === "2024-06-01" && TM.pas === "month",
      "nombres lus comme des dates : numéro de série Excel 45306, 20240115, horodatage Unix 1705276800 (tous le 15/01/2024) ; 202201 = janvier 2022 (" + [TS, TC, TX, TM].map(T => T.dates.length ? isoJour(T.dates[0]) : codes(T.bloquants)).join(", ") + ")");
    const TN = nb("Compteur A", k => 45000 + k * k);
    verifier(codes(TN.bloquants) === "date", "un index de compteur autour de 45 000 n'est pas pris pour des dates (pas d'en-tête de date, progression irrégulière)");
    // date répartie sur plusieurs colonnes
    const comp = (entete, f, n) => { const L = [entete]; for (let k = 0; k < (n || 60); k++) L.push(f(k)); return itgAnalyser(itgLireCsv(L.join("\n")).lignes, ";"); };
    const TA = comp("Year;Month;Day;Electricity (kWh);ORD", k => { const d = new Date(Date.UTC(2023, 11, 20) + k * JOUR); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 900 + k, 50 + k % 9].join(";"); });
    verifier(!TA.bloquants.length && TA.dates.length === 60 && isoJour(TA.dates[0]) === "2023-12-20" && isoJour(TA.dates[59]) === "2024-02-17" && TA.colonnes.length === 4 && TA.colonnes[0].type === "date" && !TA.colonnes.some(c => /Year|Month|Day/.test(c.intitule)) && /Year \+ Month \+ Day/.test(itgMessage(TA.avert.find(a => a[0] === "composee"))),
      "Année, Mois et Jour dans trois colonnes : date reconstituée (60 jours du 20/12/2023 au 17/02/2024), les trois colonnes retirées, et c'est dit");
    const moisFr = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
    const TB = comp("Année;Mois;Gaz (MWh);DJU", k => [k % 12 ? "" : 2022 + Math.floor(k / 12), moisFr[k % 12], 100 + k, 300 - k].join(";"), 36);
    verifier(!TB.bloquants.length && TB.dates.length === 36 && isoJour(TB.dates[0]) === "2022-01-01" && isoJour(TB.dates[35]) === "2024-12-01" && TB.pas === "month", "année écrite une fois par bloc et mois en lettres : l'année du dessus est reprise (36 mois de janvier 2022 à décembre 2024)");
    const TW = comp("Année;Semaine;Élec (kWh)", k => [2024, k + 1, 1000 + k].join(";"), 30);
    verifier(!TW.bloquants.length && TW.dates.length === 30 && isoJour(TW.dates[0]) === "2024-01-01" && isoJour(TW.dates[4]) === "2024-01-29" && TW.pas === "week", "année et numéro de semaine : lundi de la semaine ISO (semaine 1 de 2024 = 01/01, semaine 5 = 29/01)");
    const TY = comp("Year;Day;Elec (kWh)", k => [2024, k + 1, 1000 + k].join(";"), 70);
    verifier(!TY.bloquants.length && isoJour(TY.dates[0]) === "2024-01-01" && isoJour(TY.dates[59]) === "2024-02-29" && isoJour(TY.dates[69]) === "2024-03-10", "année et jour de l'année (1 à 366), sans colonne de mois : le jour 60 de 2024 est le 29 février");
    const TH2 = comp("Année;Mois;Jour;Heure;Élec (kWh)", k => [2024, 3, 1 + Math.floor(k / 24), k % 24, 10 + k % 24].join(";"), 24 * 12);
    verifier(!TH2.bloquants.length && TH2.dates.length === 12 && TH2.parJour && TH2.parJour.attendus === 24 && TH2.colonnes.find(c => c.nom === "Élec").valeurs[0] === 516, "année, mois, jour et heure : relevés horaires reconstitués puis regroupés par jour (Σ 10 à 33 = 516)");
    // dates en en-tête de colonnes
    const ent = ["Compteur;" + Array.from({ length: 14 }, (x, k) => "janv févr mars avr mai juin juil août sept oct nov déc".split(" ")[k % 12] + "-" + (23 + Math.floor(k / 12))).join(";"), "Élec général (kWh);" + Array.from({ length: 14 }, (x, k) => 1000 + k).join(";"), "Gaz (kWh);" + Array.from({ length: 14 }, (x, k) => 2000 - k).join(";")];
    const TR = itgAnalyser(itgLireCsv(["Suivi annuel", ""].concat(ent).join("\n")).lignes, ";");
    verifier(!TR.bloquants.length && TR.dates.length === 14 && isoJour(TR.dates[0]) === "2023-01-01" && isoJour(TR.dates[13]) === "2024-02-01" && TR.colonnes.find(c => /Gaz/.test(c.intitule)).valeurs[13] === 1987 && codes(TR.avert).includes("retourne"),
      "dates en en-tête de colonnes (« janv-23 », « févr-23 »…), une ligne par compteur : tableau retourné, 14 mois, valeurs à leur place (" + (TR.bloquants.length ? codes(TR.bloquants) : TR.dates.length) + ")");
    // une feuille par mois
    const feuilles = ["Enero", "Febrero", "Marzo", "Summary"].map((nom, k) => ({ nom, lignes: nom === "Summary" ? [["Total", 1]] : [["Year", "Day", "ORD", "Electricity (kWh)"]].concat([2011, 2012].flatMap(a => Array.from({ length: 28 }, (x, j) => [a, j + 1, 100 + j, 2000 + 10 * k + j]))) }));
    const RM = itgReunirMois(feuilles), TF = itgAnalyser(RM.lignes, null);
    verifier(RM.reunies === 3 && RM.lignes.length === 1 + 3 * 56 && !TF.bloquants.length && TF.dates.length === 168 && isoJour(TF.dates[0]) === "2011-01-01" && isoJour(TF.dates[28]) === "2011-02-01" && isoJour(TF.dates[167]) === "2012-03-28" && TF.colonnes.find(c => c.nom === "Electricity").valeurs[28] === 2010,
      "une feuille par mois (« Enero », « Febrero », « Marzo »), année et jour en colonnes : 3 feuilles réunies, 168 dates du 01/01/2011 au 28/03/2012, la feuille « Summary » laissée de côté");
    verifier(itgReunirMois(feuilles.slice(0, 2).concat(feuilles[3])) === null && itgReunirMois([{ nom: "Données", lignes: feuilles[0].lignes }, { nom: "Notes", lignes: [["a"]] }]) === null && JSON.stringify(itgFeuilleMois("Feb 2024")) === '{"mois":2,"an":2024}' && JSON.stringify(itgFeuilleMois("2024-03")) === '{"mois":3,"an":2024}' && itgFeuilleMois("Summary") === null && itgFeuilleMois("Marge") === null,
      "feuilles par mois : pas de réunion sous 3 feuilles de mois ; « Feb 2024 » et « 2024-03 » donnent le mois et l'année ; « Summary » et « Marge » ne sont pas des mois");
  }
  /* ---- Recherche exhaustive des facteurs, validée sur des mois non vus ---- */
  {
    const alea = (g => () => { g = (g * 1103515245 + 12345) % 2147483648; return g / 2147483648; })(11), gauss = () => { let t = 0; for (let k = 0; k < 6; k++) t += alea(); return (t - 3) * Math.SQRT2; };
    const inv = itgInverse([[4, 7], [2, 6]], 1e-12);
    verifier(pres(inv[0][0], 0.6, 1e-12) && pres(inv[0][1], -0.7, 1e-12) && pres(inv[1][0], -0.2, 1e-12) && pres(inv[1][1], 0.4, 1e-12) && itgInverse([[1, 2], [2, 4]], 1e-9) === null, "inverse : [[4, 7], [2, 6]]⁻¹ = [[0,6, −0,7], [−0,2, 0,4]] ; matrice singulière refusée");
    const jr = k => Date.UTC(2024, 0, 1) + k * JOUR, P7 = itgPlis(Array.from({ length: 200 }, (x, k) => jr(k))), PM = itgPlis(Array.from({ length: 36 }, (x, k) => Date.UTC(2022, k, 1)));
    verifier(P7.genre === "mois" && P7.n === 7 && P7.de[0] === 0 && P7.de[31] === 1 && P7.de[199] === 6 && PM.genre === "point" && PM.n === 36 && itgPlis(Array.from({ length: 20 }, (x, k) => jr(k))).genre === "bloc" && itgPlis(Array.from({ length: 20 }, (x, k) => jr(k))).n === 6 && itgPlis(Array.from({ length: 10 }, (x, k) => jr(k))).n === 10,
      "plis de validation : 200 jours = 7 mois civils ; 36 mois = un point par pli ; 20 jours = 6 blocs ; 10 jours = un point par pli");
    verifier(itgRho([1, -1, 1, -1]) === -0.75 && itgCorrT(-0.75) === 1 && itgRho([1, 1, 1, 1]) === 0.75 && pres(itgCorrT(0.75), Math.sqrt(0.25 / 1.75), 1e-12) && pres(itgCorrT(0.58) * 4.46, 2.30, 0.01),
      "autocorrélation : écarts alternés ρ = −0,75, pas de correction ; écarts égaux ρ = 0,75, t × 0,378 ; avec ρ = 0,58 un t de 4,46 vaut 2,30");
    // 240 jours : y = 500 + 6·x1 + bruit ; x2 = bruit pur ; x3 = x1 + un peu de bruit (double x1)
    const N = 240, dates = Array.from({ length: N }, (x, k) => jr(k)), x1 = dates.map(() => 50 + 10 * gauss()), x2 = dates.map(() => 20 + 5 * gauss()), x3 = x1.map(v => v + 2 * gauss()), y = x1.map(v => 500 + 6 * v + 15 * gauss());
    const R = itgChercher(y, [x1, x2, x3], dates, 6);
    verifier(JSON.stringify(R.choix) === "[0]" && ["t", "gain"].includes(R.motifs[1]) && R.motifs[2] === "redondant" && R.testes === 7 && R.plis.genre === "mois" && R.plis.n === 8 && R.E < R.Enul,
      "recherche : 7 combinaisons de 3 candidats essayées sur 8 mois ; le vrai facteur est retenu seul, le bruit est écarté (t ou gain), le doublon aussi (redondant) — " + JSON.stringify(R.choix) + " " + R.motifs.join(","));
    // l'erreur hors calage, recalculée ici sans les produits croisés : chaque mois prédit par un calage direct (itgMco) sur les autres mois
    const direct = cols => { const mo = dates.map(t => new Date(t).getUTCMonth()); let sce = 0;
      for (const m0 of new Set(mo)) { const app = [], tst = []; mo.forEach((v, k) => (v === m0 ? tst : app).push(k)); const F = itgMco(app.map(k => y[k]), cols.map(c => app.map(k => c[k])));
        for (const k of tst) sce += (y[k] - F.c - cols.reduce((a, c, j) => a + F.b[j] * c[k], 0)) ** 2; }
      return Math.sqrt(sce / N) / (y.reduce((a, b) => a + b, 0) / N); };
    verifier(pres(R.E, direct([x1]), 1e-9) && pres(R.Enul, direct([]), 1e-9), "erreur hors calage : identique au calage direct mois par mois (" + (100 * R.E).toFixed(3) + " % avec le facteur, " + (100 * R.Enul).toFixed(3) + " % avec la moyenne seule)");
    verifier(itgChercher(y, [x2], dates, 6).choix.length === 0 && itgChercher(y, [x1.map(() => 3)], dates, 6).choix.length === 0, "recherche : un candidat sans effet, ou constant, ne donne aucun facteur (la moyenne seule reste la référence)");
    // un facteur qui fait BAISSER la consommation est gardé (le classeur d'origine exigeait t ≥ 2 et l'aurait rejeté)
    const yn = x1.map(v => 2000 - 6 * v + 15 * gauss()), Rn = itgChercher(yn, [x1, x2], dates, 6);
    verifier(JSON.stringify(Rn.choix) === "[0]", "recherche : un facteur à coefficient négatif et significatif est retenu (|t|, pas t)");
    // jours d'arrêt expliqués par un facteur : ils restent dans le calage ; une erreur de saisie isolée en sort
    const act = dates.slice(0, 120).map((t, k) => k % 15 === 7 ? 0.1 : 1), ya = act.map(a => 2000 + 10000 * a + 100 * gauss()), J = { dates: dates.slice(0, 120), consos: [], facteurs: [{ nom: "Activité", v: act }] };
    const ma = itgModele({ nom: "Usine", energie: "Électricité", niveau: "Site", y: ya }, J);
    verifier(ma.aberrants === 0 && ma.n === 120 && ma.coefs.length === 1 && pres(ma.coefs[0].b, 10000, 150) && ma.r2 > 0.99 && itgStats(ya).aberrants === 8,
      "8 jours d'arrêt sur 120, extrêmes mais expliqués par l'activité : tous gardés (n = 120, coefficient " + Math.round(ma.coefs[0].b) + " pour 10 000, R² " + ma.r2.toFixed(3) + ")");
    const yb = ya.slice(); yb[40] *= 10; const mb = itgModele({ nom: "Usine", energie: "Électricité", niveau: "Site", y: yb }, J);
    verifier(mb.aberrants === 1 && mb.n === 119 && pres(mb.coefs[0].b, 10000, 150), "une valeur dix fois trop grande, que le modèle n'explique pas : seule écartée du calage (n = 119), le coefficient ne bouge pas");
    verifier(pres(ma.cvrmse, ma.rmse / (ya.reduce((a, b) => a + b, 0) / 120), 1e-12) && ma.hors > 0 && ma.hors < ma.horsNul && ma.testes === 1 && ma.plis.genre === "bloc" && ma.plis.n === 6 && pres(ma.coefs[0].tc, ma.coefs[0].t * itgCorrT(ma.rho), 1e-9) && ma.debut === dates[0] && ma.fin === dates[119],
      "fiche : CV(RMSE) = RMSE ÷ moyenne, erreur hors calage sous celle de la moyenne seule (4 mois de données : 6 blocs de dates), t corrigé = t × correction, période du calage");
    // une donnée manquante n'est jamais lue comme un zéro : la ligne sort du calage
    const trou = ["date;Conso (kWh);Prod (t)"]; for (let k = 0; k < 40; k++) trou.push(isoJour(jr(k)) + ";" + (100 + 3 * (k % 7) + (k % 3)) + ";" + (k === 12 ? "" : k % 7));
    const TT = itgAnalyser(itgLireCsv(trou.join("\n")).lignes, ";"), cp = TT.colonnes.find(c => c.nom === "Prod");
    verifier(cp.valeurs[12] === null && cp.valeurs[7] === 0 && cp.valeurs.filter(v => v === 0).length === 6, "donnée manquante : une case vide reste vide (null), jamais 0 ; un vrai 0 reste 0");
    const mt = itgModele({ nom: "Conso", energie: "Électricité", niveau: "Site", y: TT.colonnes.find(c => c.nom === "Conso").valeurs }, { dates: TT.dates, consos: [], facteurs: [{ nom: "Prod", v: cp.valeurs }] });
    verifier(mt.n === 39 && mt.coefs.length === 1 && pres(mt.coefs[0].b, 3, 0.2), "donnée manquante : la ligne sans facteur sort du calage (39 points sur 40), le coefficient vrai (3) est retrouvé");
    // règles : colonnes du classeur d'origine
    const RG = itgRegles({ date: 0, colonnes: [["Date", "date"], ["Consumption", "nombre"], ["HDD", "nombre"], ["Activité élec", "nombre"], ["Solvant", "nombre"], ["Semaine", "nombre"], ["N° lot", "nombre"]].map(([intitule, type], index) => ({ index, intitule, type, unite_detectee: null, min: 0, max: 1 })) }).map(x => x.role + ":" + x.raison);
    verifier(RG.join(",") === "date:date,consommation:supposee,facteur:facteur,facteur:facteur,facteur:candidat,ignorer:repere,ignorer:repere",
      "règles : « Consumption » est la consommation, « Activité élec » un facteur (plus une consommation électrique), « Solvant » un facteur candidat ; un numéro de semaine ou de lot est écarté (" + RG.join(",") + ")");
    // un modèle enregistré avant la fiche (sans erreur hors calage) s'affiche encore
    const vieux = itgFiche({ nom: "Ancien", niveau: "Site", energie: "Gaz", n: 50, c: 10, pas: 1, err: [null, 0.1, 0.05, null], aberrants: 0, r2: 0.8, r2a: 0.79, q2: 0.78, coefs: [{ nom: "DJU", b: 2, t: 9, r: 0.9 }], ecartes: [] });
    verifier(/Ancien/.test(texteDe(vieux)) && /2 × « DJU »/.test(texteDe(vieux)) && !/hors calage/.test(texteDe(vieux)), "fiche : un modèle enregistré avant cette version (sans validation) s'affiche sans erreur, sans chiffre inventé");
  }
  // date et heure dans deux colonnes (comme éCO2mix, demi-heure, MW)
  const eco = ["Date;Heures;Consommation (MW)"];
  for (let j = 1; j <= 9; j++) for (let k = 0; k < 48; k++) eco.push("2024-06-0" + j + ";" + String(k >> 1).padStart(2, "0") + ":" + (k % 2 ? "30" : "00") + ";" + 50000);
  const TE = itgAnalyser(itgLireCsv(eco.join("\n")).lignes, ";"), ce = TE.colonnes.find(c => c.nom === "Consommation");
  verifier(!TE.long && TE.dates.length === 9 && codes(TE.avert).includes("heures") && !TE.colonnes.some(c => c.intitule === "Heures") && ce.unite === "MWh" && ce.valeurs.every(v => v === 1200000),
    "date et heures séparées (éCO2mix) : heures ajoutées aux dates, pas lu comme un tableau long ; 50 000 MW toute la journée = 1 200 000 MWh par jour");

  /* ---- 3. Correspondance par les règles (mode démonstration) ---- */
  etat.modele = null; rendre();                                           // écran d'accueil, avant tout chargement
  let app = document.getElementById("app");
  verifier(texteDe(app).includes("Intégrez un fichier brut") && !!bouton(app, "Choisir un fichier de données"), "l'écran d'accueil propose le parcours d'intégration");
  await itgRecevoir(fichier("essai-large-sale.csv", latin1(E.large)));
  verifier(itg.fichier && itg.fichier.sep === ";" && itg.fichier.codage === "Windows-1252" && itg.table.dates.length === 102, "parcours : fichier large reçu, lu et profilé");
  const role = debut => itg.corr.find(x => itg.table.colonnes[x.index].intitule.startsWith(debut));
  verifier(itg.corr.map(x => x.role).join(",") === "date,consommation,consommation,consommation,consommation,facteur,facteur,facteur,ignorer,ignorer,ignorer", "règles, large : rôles proposés (" + itg.corr.map(x => x.role).join(",") + ")");
  verifier(role("Élec").energie === "Électricité" && role("Élec").niveau === "Site" && role("Élec").unite === "kWh" && role("Gaz").energie === "Gaz" && role("Gaz").unite === "MWh" && role("Gaz").niveau === "Site", "règles, large : énergie, unité et niveau des compteurs généraux");
  verifier(role("Atelier").energie === ITG.aPreciser && role("Atelier").niveau === "UES" && role("Index").raison === "index" && role("Code").raison === "texte" && role("Humidité").role === "facteur", "règles, large : énergie inconnue laissée à préciser, index de compteur écarté");
  { const R = itgRegles({ date: 0, colonnes: [["Semaine", "date"], ["DJ17", "nombre"], ["HDD", "nombre"], ["dj", "nombre"], ["Adresse", "nombre"]].map(([intitule, type], index) => ({ index, intitule, type, unite_detectee: null, min: 0, max: 1 })) }).map(x => x.role + ":" + x.raison);
    verifier(R.join(",") === "date:date,facteur:facteur,facteur:facteur,facteur:facteur,facteur:candidat", "règles : « DJ17 », « HDD » et « dj » sont reconnus comme degrés-jours ; « Adresse » ne l'est pas, elle n'est qu'un facteur candidat (" + R.join(",") + ")"); }
  verifier(itg.moteur === null && !itg.refus && __reseau.length === 0, "la première proposition vient du script de démonstration, sans réseau");
  app = document.getElementById("app");
  let txt = texteDe(app);
  verifier(txt.includes("1. Fichier lu") && txt.includes("2. Qualité des données") && txt.includes("3. Rôle de chaque colonne") && txt.includes("Mode démonstration") && txt.includes("règles du module (sans IA)") && txt.includes("2 période(s) absente(s)"), "accueil : étapes 1 à 3 affichées, mode démonstration annoncé");
  verifier(!txt.includes("4. Modèles de référence"), "les modèles ne sont pas calculés avant la validation de la correspondance");

  /* ---- 3 bis. Correspondance par un modèle : faux modèles, dont des propositions absurdes ---- */
  const avant = JSON.stringify(itg.corr);
  let demande = null;
  const sage = fauxModele(q => { demande = q; return [{ type: "text", text: "Voici ma proposition." }, { type: "tool_use", id: "t1", name: "proposer_correspondance", input: { colonnes: [
    { index: 0, role: "date", raison: "dates" }, { index: 1, role: "consommation", nom: "Électricité, compteur général", energie: "Électricité", unite: "kWh", niveau: "Site", raison: "compteur général en kWh" },
    { index: 2, role: "consommation", nom: "Gaz, point de livraison", energie: "Gaz", unite: "MWh", niveau: "Site", raison: "PCE en MWh" }, { index: 3, role: "consommation", nom: "Atelier presses", energie: "Électricité", unite: "kWh", niveau: "UES", raison: "sous-compteur" },
    { index: 4, role: "consommation", nom: "Froid process", energie: "Électricité", unite: "kWh", niveau: "UES", raison: "groupes froids" }, { index: 5, role: "facteur", nom: "Production", raison: "tonnage" }, { index: 6, role: "facteur", nom: "DJU chauffage", raison: "rigueur climatique" },
    { index: 7, role: "ignorer", raison: "sans lien avec le procédé" }, { index: 8, role: "ignorer", raison: "index cumulé" }, { index: 9, role: "ignorer", raison: "constante" }, { index: 10, role: "ignorer", raison: "commentaire" }] } }]; });
  let v = await itgDemander(sage, "faux modèle");
  verifier(!v.refus && !v.sig.length && itg.moteur === "faux modèle" && role("Atelier").energie === "Électricité" && role("Atelier").origine === "ia" && role("Humidité").role === "ignorer" && role("Élec").nom === "Électricité, compteur général", "IA (faux modèle) : une proposition sensée est acceptée telle quelle");
  const envoi = JSON.stringify(demande), charge = JSON.parse(demande.messages[0].content.replace(/^[^{]*/, ""));
  verifier(demande.tools.length === 1 && demande.tools[0].name === "proposer_correspondance" && demande.tools[0].input_schema.properties.colonnes.items.properties.role.enum.join() === "date,consommation,facteur,ignorer", "IA : la demande porte un seul outil structuré");
  verifier(charge.colonnes.length === 11 && charge.colonnes.every(c => c.exemples.length === 5) && charge.lignes === 102 && charge.colonnes[1].intitule === "Élec général (kWh)", "IA : la demande contient les intitulés, 5 valeurs d'exemple par colonne et les statistiques");
  const ligne60 = E.large.split("\r\n")[60].split(";");
  verifier(!envoi.includes("essai-large-sale") && !envoi.includes(ligne60[0].split("/").reverse().join("-")) && !envoi.includes(String(col(itg.table, "Élec").valeurs[55])), "IA : ni le nom du fichier ni les lignes au-delà des 5 premières ne sont dans la demande");
  const sain = JSON.stringify(itg.corr);
  v = await itgDemander(fauxModele(() => [{ type: "text", text: "La colonne 1 est la consommation." }]), "faux modèle");
  verifier(v.refus === "outil" && JSON.stringify(itg.corr) === sain && itg.refus === "outil", "IA absurde : une réponse sans outil est refusée, la proposition précédente est gardée");
  v = await itgDemander(fauxModele(() => [{ type: "tool_use", id: "t2", name: "proposer_correspondance", input: { colonnes: itg.table.colonnes.map((c, i) => ({ index: i, role: "ignorer", raison: "rien d'utile" })) } }]), "faux modèle");
  verifier(v.refus === "aucune" && JSON.stringify(itg.corr) === sain, "IA absurde : une proposition sans aucune consommation est refusée");
  v = await itgDemander(fauxModele(() => [{ type: "tool_use", id: "t3", name: "proposer_correspondance", input: { colonnes: "toutes" } }]), "faux modèle");
  verifier(v.refus === "outil", "IA absurde : une entrée d'outil mal formée est refusée");
  v = await itgDemander(fauxModele(() => [{ type: "tool_use", id: "t4", name: "proposer_correspondance", input: { colonnes: [
    { index: 0, role: "consommation", energie: "Électricité", unite: "kWh", niveau: "Site", raison: "la date est une consommation" }, { index: 10, role: "facteur", raison: "le commentaire explique tout" }, { index: 9, role: "date", raison: "code = date" },
    { index: 99, role: "facteur", raison: "colonne inventée" }, { index: 5, role: "magie", raison: "?" }, { index: 2, role: "consommation", energie: "Gaz", unite: "kWh", niveau: "Site", raison: "gaz en kWh" },
    { index: 6, role: "consommation", energie: "", unite: "litres", niveau: "Usine", raison: "DJU en litres" }, { index: 1, role: "consommation", nom: "X".repeat(200), energie: "Électricité", unite: "kWh", niveau: "Site", raison: "ok" }, { index: 1, role: "ignorer", raison: "doublon" }] } }]), "faux modèle");
  verifier(!v.refus && ["fauxdate", "pasnombre", "inconnue", "oubli", "unitediff", "unite"].every(c => codes(v.sig).split(",").includes(c)) && v.sig.length === 12, "IA absurde : chaque incohérence est signalée (" + [...new Set(v.sig.map(a => a[0]))].join(", ") + ")");
  verifier(role("Semaine").role === "date" && role("Commentaire").role === "ignorer" && role("Code").role === "ignorer" && role("Gaz").unite === "MWh" && role("Production").origine === "regles" && role("Élec").nom.length === 60, "IA absurde : la date reste la date, un texte n'est ni consommation ni facteur, l'unité de l'intitulé l'emporte, les règles complètent");
  verifier(role("DJU").role === "consommation" && role("DJU").unite === "kWh" && role("DJU").niveau === "UES" && role("DJU").energie === ITG.aPreciser, "IA absurde : ce que le profil ne peut pas contredire est gardé, signalé, et laissé à la personne (DJU pris pour une consommation)");
  itgPeindre(); txt = texteDe(itgNoeud);
  verifier(txt.includes("Contrôle de la proposition par la page") && txt.includes("la colonne de dates est celle que la page a reconnue") && txt.includes("contraire à l'intitulé du fichier") && txt.includes("Proposition de : faux modèle"), "IA absurde : les signalements sont affichés, avec l'origine de la proposition");
  // garde-fous d'envoi : sans accord donné sur l'avis du module, rien ne part, même avec l'accord de la page Instruction
  const vraiGemini = appelGemini; let appels = 0, recu = null;
  appelGemini = async q => { appels++; recu = q; return (await sage(q)); };
  agent.demo = false; agent.fournisseur = "gemini"; agent.accord = false; champCleGemini.value = "";
  itgPeindre(); txt = texteDe(itgNoeud);
  verifier(txt.includes("Mode IA : Gemini") && txt.includes("Envoi impossible") && !bouton(itgNoeud, "Demander une proposition"), "mode IA sans autorisation ni clé : envoi annoncé impossible, pas de bouton");
  await itgProposer(); verifier(appels === 0, "mode IA sans autorisation : aucun appel");
  agent.accord = "gemini"; champCleGemini.value = "cle-de-test";
  itgPeindre(); txt = texteDe(itgNoeud);
  verifier(txt.includes("Avant l'envoi : ce qui quittera ce poste") && txt.includes("les intitulés des 11 colonnes") && txt.includes("Voir tout ce qui sera envoyé") && !bouton(itgNoeud, "Demander une proposition"), "mode IA : l'avis d'envoi du module s'affiche, l'accord de la page Instruction ne suffit pas");
  const pre = trouver(itgNoeud, n => n.tagName === "PRE")[0];
  await itgProposer(); verifier(appels === 0, "mode IA sans accord sur l'avis du module : aucun appel");
  cliquer(bouton(itgNoeud, "J'autorise cet envoi"));
  verifier(itg.accord === "gemini" && !!bouton(itgNoeud, "Demander une proposition à Gemini"), "accord donné sur l'avis : le bouton de demande apparaît");
  await itgProposer();
  verifier(appels === 1 && pre && pre.textContent === JSON.stringify(recu, null, 1), "après accord : un seul appel, et le texte envoyé est exactement celui que l'avis montrait");
  verifier(/^Gemini \(/.test(itg.moteur) && role("Atelier").origine === "ia" && !itg.enCours, "après accord : proposition de l'IA retenue et signée (" + itg.moteur + ")");
  appelGemini = async () => { throw new Error("Quota ou limite de débit Gemini atteint."); };
  await itgProposer(); verifier(/Quota/.test(itg.erreur) && role("Atelier").origine === "ia" && texteDe(itgNoeud).includes("Quota"), "échec de l'IA : message affiché, proposition précédente gardée");
  // une demande longue se voit et s'arrête
  appelGemini = (q, signal) => new Promise((ok, ko) => signal.addEventListener("abort", () => ko(new DOMException("arrêt", "AbortError")), { once: true }));
  const attente = itgProposer();
  verifier(itg.enCours && texteDe(itgNoeud).includes("Demande en cours") && !!bouton(itgNoeud, "Arrêter") && bouton(itgNoeud, "Calculer les modèles").disabled, "demande en cours : affichée, avec un bouton d'arrêt ; le calcul des modèles attend");
  cliquer(bouton(itgNoeud, "Arrêter")); await attente;
  verifier(!itg.enCours && /Demande arrêtée/.test(itg.erreur) && role("Atelier").origine === "ia", "arrêt : la demande s'interrompt, la proposition précédente est gardée");
  appelGemini = vraiGemini; agent.demo = true; agent.accord = false; champCleGemini.value = ""; itg.erreur = null;
  verifier(__reseau.length === 0, "aucun appel réseau pendant ces essais");

  /* ---- 4. Modèles : calculs sur des cas dont la réponse est connue ---- */
  let f = itgMco([1, 3, 2, 5, 4], [[1, 2, 3, 4, 5]]);
  verifier(proche(f.b[0], 0.8, 1e-12) && proche(f.c, 0.6, 1e-12) && proche(f.r2, 0.64, 1e-12) && f.n === 5 && f.p === 2, "moindres carrés : pente 0,8, constante 0,6, R² 0,64 sur un cas calculé à la main");
  const x1 = Array.from({ length: 30 }, (x, i) => 10 + 7 * Math.sin(i)), x2 = Array.from({ length: 30 }, (x, i) => (i * 37) % 11), y0 = x1.map((a, i) => 3 + 2 * a - 0.5 * x2[i]);
  f = itgMco(y0, [x1, x2]);
  verifier(proche(f.c, 3, 1e-9) && proche(f.b[0], 2, 1e-9) && proche(f.b[1], -0.5, 1e-9) && proche(f.r2, 1, 1e-12), "moindres carrés : coefficients exacts sur des données sans bruit");
  verifier(itgMco(y0, [x1, x1.map(a => 2 * a + 1)]) === null, "moindres carrés : facteurs colinéaires refusés");
  const yb = y0.map((a, i) => a + Math.sin(i * 1.7)); f = itgMco(yb, [x1, x2]);
  let press = 0, sct = 0; const my = somme(yb) / 30;
  for (let i = 0; i < 30; i++) { const sans = a => a.filter((x, j) => j !== i), g = itgMco(sans(yb), [sans(x1), sans(x2)]); press += (yb[i] - g.c - g.b[0] * x1[i] - g.b[1] * x2[i]) ** 2; sct += (yb[i] - my) ** 2; }
  verifier(proche(f.q2, 1 - press / sct, 1e-9) && f.q2 < f.r2 && f.r2a < f.r2, "R² validé : identique au recalage point par point (un point retiré à la fois)");
  // la personne corrige la proposition des règles, puis valide
  await itgChoisirFeuille(0);
  verifier(itg.moteur === null && role("Atelier").origine === "regles", "nouvelle analyse : retour à la proposition des règles");
  const ligneDe = debut => trouver(itgNoeud, n => n.tagName === "TR" && n.textContent.startsWith(debut)).pop(), change = (n, valeur) => { n.value = valeur; n.dispatchEvent({ type: "change", target: n }); };
  for (const nom of ["Atelier presses kWh", "Froid process (kWh)"]) change(trouver(ligneDe(nom), n => n.tagName === "INPUT" && n.attrs["aria-label"] === "Énergie")[0], "Électricité");
  verifier(role("Atelier").energie === "Électricité" && role("Atelier").origine === "personne" && role("Froid").energie === "Électricité", "la personne corrige l'énergie de deux colonnes dans le tableau");
  cliquer(bouton(itgNoeud, "Calculer les modèles de référence"));
  verifier(itg.modeles && itg.modeles.length === 4 && texteDe(itgNoeud).includes("4. Modèles de référence"), "étape 4 : quatre modèles calculés et affichés");
  const retrouve = (modeles, verite, etiquette) => {
    for (const nom in verite) {
      const m = modeles.find(x => x.nom === nom), vr = verite[nom], attendus = Object.keys(vr).filter(k => k !== "c" && k !== "bruit");
      verifier(!!m && m.coefs.map(c => c.nom).sort().join("|") === attendus.sort().join("|"), etiquette + " « " + nom + " » : facteurs retenus = facteurs du modèle vrai (" + (m ? m.coefs.map(c => c.nom).join(", ") : "absent") + ")");
      if (!m) continue;
      for (const c of m.coefs) { const et = Math.abs(c.b / c.t); verifier(Math.abs(c.b - vr[c.nom]) <= 3 * et && Math.abs(c.b - vr[c.nom]) <= 0.2 * Math.abs(vr[c.nom]), etiquette + " « " + nom + " » : coefficient de « " + c.nom + " » " + c.b.toFixed(2) + " pour " + vr[c.nom] + " (± " + et.toFixed(2) + ")"); }
      verifier(Math.abs(m.c - vr.c) <= 0.25 * Math.abs(vr.c), etiquette + " « " + nom + " » : constante " + m.c.toFixed(0) + " pour " + vr.c);
      verifier(m.r2 > 0.5 && m.r2 < 0.9995 && m.q2 <= m.r2 && m.r2 - m.q2 < 0.1 && m.err[m.pas] > 0 && m.err[m.pas] < 0.25, etiquette + " « " + nom + " » : R² " + m.r2.toFixed(3) + ", R² validé " + m.q2.toFixed(3) + ", erreur type " + (m.err[m.pas] * 100).toFixed(1) + " %");
    }
  };
  retrouve(itg.modeles, V.large, "large");
  { const tf = texteDe(itgNoeud);
    verifier(tf.includes("Situation énergétique de référence, par consommation") && tf.includes("t corrigé") && tf.includes("hors calage, sur un mois non vu") && /\d+ combinaison\(s\) de facteurs essayée\(s\), validées sur \d+ pli\(s\)/.test(tf) && tf.includes("Durbin-Watson") && tf.includes("Constante"),
      "fiche « Situation énergétique de référence » à l'écran : paramètres et t corrigé, erreur hors calage, combinaisons essayées, Durbin-Watson"); }
  const mE = itg.modeles[0];
  verifier(mE.aberrants === 1 && mE.n === 100 && mE.pas === 1 && mE.ecartes.some(c => c.nom === "Humidité" && c.motif === "t"), "large : la valeur aberrante est hors calage (100 points sur 102, un DJU manquant), « Humidité » est écartée (coefficient non distinct de zéro) — obtenu : aberrants " + mE.aberrants + ", n " + mE.n + ", pas " + mE.pas + ", écartés " + mE.ecartes.map(c => c.nom + ":" + c.motif).join(","));
  verifier(proche(mE.err[1], V.large["Élec général"].bruit / 77000, 0.012) && mE.err[2] < mE.err[1] && mE.err[3] < mE.err[2] && mE.err[0] === null, "large : erreur type hebdomadaire proche du bruit injecté, plus faible au mois et à l'année");
  // garde-fou contre le surajustement : peu de points
  const petit = (n, k) => { const J = { dates: Array.from({ length: n }, (x, i) => Date.UTC(2024, i, 1)), facteurs: Array.from({ length: k }, (x, j) => ({ nom: "f" + j, v: Array.from({ length: n }, (y, i) => Math.sin(i * (j + 1.3)) + j) })) };
    const y = J.dates.map((t, i) => 100 + 20 * J.facteurs[0].v[i] + 3 * Math.cos(i * 2.1)); return itgModele({ nom: "s", y }, J); };
  let mp = petit(12, 4); verifier(mp.coefs.length === 1 && mp.coefs[0].nom === "f0" && mp.ecartes.some(c => c.motif === "max"), "garde-fou : 12 points, un seul facteur admis, le bon");
  mp = petit(6, 2); verifier(mp.coefs.length === 0 && mp.r2 === 0 && mp.ecartes.every(c => c.motif === "peu") && proche(mp.c, somme(Array.from({ length: 6 }, (x, i) => 100 + 20 * Math.sin(i * 1.3) + 3 * Math.cos(i * 2.1))) / 6, 1e-9), "garde-fou : 6 points, aucun facteur, la référence est la moyenne");

  /* ---- 5. Grilles et chargement ---- */
  const rapport = {}, G = itgGrilles(itg.jeu, itg.modeles, rapport);
  verifier(Object.keys(REF).every(k => Array.isArray(G[k])) && G.CONSO[0] === null && G.CONSO[1][0] === null, "grilles : les mêmes feuilles que le classeur de référence, indices à partir de 1");
  verifier([["CONSO", 1], ["FACTEURS INF", 1], ["EQUATION", 1], ["EQUATION", 2], ["EQUATION 2", 1]].every(([k, l]) => G[k][l][1] === REF[k][l][1]) && [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15].every(l => G.WIKI[l][1] === REF.WIKI[l][1]) && G.WIKI.length === 16, "grilles : mêmes libellés de première colonne que le classeur de référence (CONSO, FACTEURS INF, EQUATION, lignes lues du WIKI), 15 lignes dans le WIKI");
  verifier(typeof G.CONSO[2][1] === "number" && G.CONSO[2][1] === 44928 && typeof REF.CONSO[2][1] === "number" && G["FACTEURS INF"][2][1] === 44928 && G.CONSO.length === 104, "grilles : dates en numéros de série Excel comme dans la référence (02/01/2023 = 44928), même ligne dans CONSO et FACTEURS INF");
  verifier(G.CONSO[2][2] === e0 && proche(G.CONSO[2][3], col(itg.table, "Gaz").valeurs[0] * 1000, 1e-6) && G.WIKI[2][3] === "Gaz" && G.WIKI[3][2] === "Site" && G.WIKI[10][2] === "Simple", "grilles : consommations en kWh (MWh convertis), énergie, niveau et type dans le WIKI");
  verifier(G.EQUATION[3][1] === G["FACTEURS INF"][1][2] && G.EQUATION[2][2] === mE.c && G.EQUATION[3][2] === mE.coefs.find(c => c.nom === "Production").b && G.EQUATION[5][2] === null && G.WIKI[15][2] === mE.r2 && G.WIKI[7][2] === mE.err[1], "grilles : constante, coefficients, R² et erreurs aux positions lues par calculer()");
  const trou = itg.jeu.facteurs[1].v.indexOf(null);
  verifier(rapport.interp === 1 && trou === 68 && proche(G["FACTEURS INF"][trou + 2][3], (itg.jeu.facteurs[1].v[trou - 1] + itg.jeu.facteurs[1].v[trou + 1]) / 2, 1e-9), "grilles : le DJU manquant d'un facteur retenu est interpolé (et compté), la valeur d'origine reste absente du calage");
  cliquer(bouton(itgNoeud, "Charger le tableau de bord"));
  let m = etat.modele;
  verifier(!!m && etat.fichier === "essai-large-sale.csv" && m.series.length === 4 && m.facteurs.length === 3 && m.dates.length === 102 && m.pasFin === "week" && m.energies.join() === "Électricité,Gaz", "charger() réussit sur les grilles du module : 4 séries, 3 facteurs, 102 dates, 2 énergies");
  verifier(m.alertes.length === 1 && /intégrées par la page/.test(m.alertes[0]), "calculer() ne relève aucune incohérence dans les grilles ; seule l'alerte de provenance du module est affichée (" + m.alertes.length + ")");
  const sE = m.series[0], fP = m.facteurs.find(x => x.nom === "Production"), fD = m.facteurs.find(x => x.nom === "DJU chauffage");
  verifier(sE.conso[0] === e0 * 1000 && sE.groupe === "site" && sE.pas === "week" && sE.r2 === mE.r2 && sE.err[1] === mE.err[1] && sE.nbPoints === 102, "modèle chargé : consommation en Wh, niveau, pas, R² et erreur repris");
  verifier(proche(sE.ref[3], 1000 * (mE.c + mE.coefs.find(c => c.nom === "Production").b * fP.valeurs[3] + mE.coefs.find(c => c.nom === "DJU chauffage").b * fD.valeurs[3]), 1e-6), "modèle chargé : la référence du tableau de bord est bien constante + coefficients × facteurs");
  const eps = derives().episodes;
  verifier(eps.some(e => e.serie === sE.nom && e.sens === "surconsommation" && jour(e.debut) === "2023-10-09" && e.zmax > 10), "la valeur aberrante injectée (facteur dix, semaine du 09/10/2023) ressort comme une dérive du tableau de bord");
  const pages = lang => { for (const o of ONGLETS) { etat.onglet = o[0]; let err = null; try { rendre(); } catch (e) { err = e; } verifier(!err && texteDe(document.getElementById("app")).length > 300, "données intégrées (" + lang + ") : la page « " + o[0] + " » se rend" + (err ? " : " + err.message : "")); } };
  pages("fr");
  etat.onglet = "itg"; rendre(); txt = texteDe(document.getElementById("app"));
  verifier(txt.includes("Données intégrées par la page") && txt.includes("essai-large-sale.csv") && txt.includes("règles du module (sans IA), corrigée par une personne") && txt.includes("Limites :") && txt.includes("interpolée(s)") && txt.includes("Remplacer les données du tableau de bord"), "page Intégration : compte rendu, méthode, limites, et parcours gardé pour rejouer une étape");
  LANGUE = "en"; CACHE_TR.clear(); pages("en");
  etat.onglet = "itg"; rendre(); txt = texteDe(document.getElementById("app"));
  verifier(txt.includes("Data integrated by the page") && txt.includes("Baseline models") && txt.includes("Role of each column") && txt.includes("Limits:") && txt.includes("module rules (no AI), corrected by a person") && txt.includes("Demo mode") && !/Rôle de chaque|Modèles de référence|Qualité des données|Fichier lu/.test(txt), "page Intégration en anglais : textes traduits");
  etat.onglet = "site"; rendre(); verifier(texteDe(document.getElementById("app")).includes("Data integrated by the page from a raw file"), "l'alerte de provenance est traduite");
  LANGUE = "fr"; CACHE_TR.clear();

  /* ---- Copie figée : mêmes grilles après un passage par JSON, compte rendu retrouvé, rien d'écrit dans le navigateur ---- */
  const copie = JSON.parse(JSON.stringify({ fichier: etat.fichier, d1904: d1904Charge, grilles: grillesChargees }).replace(/</g, "\\u003c"));
  const m2 = calculer(copie.grilles, copie.d1904), memes = k => JSON.stringify(m2.series.map(x => x[k])) === JSON.stringify(m.series.map(x => x[k]));
  verifier(JSON.stringify(m2.dates) === JSON.stringify(m.dates) && ["nom", "energie", "niveau", "conso", "ref", "an1", "err", "r2", "pas"].every(memes) && JSON.stringify(m2.facteurs) === JSON.stringify(m.facteurs), "copie figée : les grilles du module donnent le même modèle après sérialisation JSON");
  charger(copie.grilles, copie.d1904, copie.fichier, "25/11/2026");
  etat.onglet = "itg"; rendre(); txt = texteDe(document.getElementById("app"));
  verifier(etat.figee === "25/11/2026" && itg.rapport && itg.rapport.fichier === "essai-large-sale.csv" && itg.fichier === null && txt.includes("Données intégrées par la page") && txt.includes("Retenus :"), "copie figée : la page Intégration retrouve son compte rendu dans les grilles, le parcours est remis à zéro");
  verifier(["revue-energetique.itg", "itg"].every(p => localStorage.getItem(p) === null), "le module n'écrit rien dans le stockage du navigateur");

  /* ---- Les autres fichiers, de bout en bout par l'interface ---- */
  const parcours = async (nom, buf) => { etat.modele = null; rendre(); await itgRecevoir(fichier(nom, buf)); if (itg.table && !itg.table.bloquants.length && itg.corr.some(x => x.role === "consommation")) { cliquer(bouton(itgNoeud, "Calculer les modèles de référence")); const ms = itg.modeles; cliquer(bouton(itgNoeud, "Charger le tableau de bord")); return ms; } return null; };
  let ms = await parcours("essai-long.csv", utf8(E.long)); m = etat.modele;
  verifier(!!ms && !!m && m.series.length === 3 && m.facteurs.length === 3 && m.facteurs.some(f => /Jour ouvré/.test(f.nom || f)) && m.pasFin === "day" && m.series.map(x => x.groupe).join() === "site,site,ues" && m.energies.join() === "Électricité,Gaz" && m.alertes.length === 1, "long : chargé par les seules règles (3 séries journalières, 2 facteurs du fichier plus le jour ouvré, niveaux et énergies reconnus)");
  if (ms) { retrouve(ms, V.long, "long"); verifier(ms[1].coefs[0].b < 0 && ms[1].n === 138, "long : coefficient négatif de la température retrouvé pour le chauffage, 138 points (2 relevés absents)"); }
  pages("fr, long");
  ms = await parcours("essai-mensuel.tsv", utf8(E.mois)); m = etat.modele;
  verifier(!!ms && !!m && m.series.length === 2 && m.pasFin === "month" && m.series[0].pas === "month" && m.dates.length === 36 && proche(m.series[0].conso[0], col(itg.table, "Electricite").valeurs[0] * 1e6, 1e-3), "mensuel : chargé, pas mensuel, MWh convertis en Wh");
  if (ms) { retrouve(ms, V.mois, "mensuel"); verifier(ms[0].err[2] > 0 && ms[0].err[1] === null && ms[0].ecartes[0].motif === "redondant", "mensuel : erreur donnée au mois, pas à la semaine ; un facteur qui double l'autre (corrélation > 0,9) est écarté"); }
  pages("fr, mensuel");
  ms = await parcours("essai-classeur.xlsx", base64(E.classeur64)); m = etat.modele;
  verifier(!!ms && itg.fichier.feuilles.length === 2 && itg.feuille === 1 && !!m && m.series.length === 2 && m.facteurs.length === 2 && m.dates.length === 60, "classeur quelconque : refusé par le chemin d'origine, repris par le parcours ; la feuille de relevés est choisie seule");
  if (ms) verifier(ms[0].coefs.length === 1 && proche(ms[0].coefs[0].b, 80, 8) && ms[1].coefs.length === 1 && proche(ms[1].coefs[0].b, 700, 40), "classeur quelconque : coefficients retrouvés (80 kWh par tonne, 700 kWh par DJU)");
  pages("fr, classeur");
  // relevés au quart d'heure : regroupés par jour à l'écran, le parcours continue
  ms = await parcours("quart-heure.csv", utf8(quart.join("\n")));
  verifier(itg.table && itg.table.pas === "day" && texteDe(itgNoeud).includes("Un relevé par pas de 15 min") && texteDe(itgNoeud).includes("somme par jour") && texteDe(itgNoeud).includes("moyenne par jour") && texteDe(itgNoeud).includes("3. Rôle") && !texteDe(itgNoeud).includes("Fournissez un total par jour"),
    "quart d'heure : regroupement annoncé à l'écran (pas, somme et moyenne par colonne), le parcours continue à l'étape 3");
  // période choisie à l'écran sur le CSV long (140 jours) : dates choisies, calage sur les 4 premiers mois, suivi sur tout le fichier
  {
    etat.modele = null; rendre(); await itgRecevoir(fichier("essai-long.csv", utf8(E.long)));
    const aOption = n => n.tagName === "SELECT" && trouver(n, o => o.tagName === "OPTION" && o.value === "dates").length > 0, regler = (n, v) => { n.value = v; n.dispatchEvent({ type: "change", target: n }); };
    regler(trouver(itgNoeud, aOption)[0], "dates");
    const [du, au] = trouver(itgNoeud, n => n.tagName === "INPUT" && n.attrs.type === "date");
    regler(au, "2024-04-30");
    const txt = texteDe(itgNoeud);
    verifier(!!du && du.value === "2024-01-01" && itg.periode.v === "dates" && /121 date\(s\) du fichier dans la période de référence/.test(txt), "période choisie à l'écran : dates du 01/01 au 30/04/2024, 121 dates annoncées");
    cliquer(bouton(itgNoeud, "Calculer les modèles de référence"));
    const ms = itg.modeles;
    verifier(ms.every(m => m.n <= 121 && isoJour(m.fin) <= "2024-04-30" && m.suivi && isoJour(m.suivi.fin) === "2024-05-19") && /La référence est appliquée à tout le fichier/.test(texteDe(itgNoeud)), "modèles calés sur la période seule (" + ms.map(m => m.n).join(", ") + " points), appliqués à tout le fichier");
    cliquer(bouton(itgNoeud, "Charger le tableau de bord"));
    const R = mvRapport(), sr = etat.modele.series[0], G = mvSerie(sr);
    verifier(R && R.periode && isoJour(R.periode.fin) === "2024-04-30" && G.ok && G.periode && G.n === 4 && G.libA === "avr. 2024" && /période de référence choisie/.test(mvDetail(G)),
      "tableau de bord : la période est gardée dans le compte rendu, et G14 la prend pour période de référence, mois complets seulement (" + (G.ok ? G.libDe + " – " + G.libA : "non calculable") + ")");
    const R2 = mvRapport(); R2.periode = { debut: Date.UTC(2024, 0, 1), fin: Date.UTC(2024, 2, 10) };
    const G2 = mvPeriodeRef(mvMensuel(sr), true, { debut: Date.UTC(2024, 0, 15), fin: Date.UTC(2024, 2, 10) });
    verifier(G2.idx.length === 1 && mvMensuel(sr).libs[G2.idx[0]] === "févr. 2024", "G14, période du 15/01 au 10/03 : seul février est un mois complet de la période");
    itgVider();
    etat.modele = null; rendre(); await itgRecevoir(fichier("essai-long.csv", utf8(E.long)));
    regler(trouver(itgNoeud, aOption)[0], "dates");
    regler(trouver(itgNoeud, n => n.tagName === "INPUT" && n.attrs.type === "date")[1], "2024-01-04");
    verifier(bouton(itgNoeud, "Calculer les modèles de référence").disabled && /Trop peu de dates \(4, il en faut 8\)/.test(texteDe(itgNoeud)), "période trop courte (4 dates) : calcul impossible, et c'est dit");
    itgVider();
  }
  // le classeur de référence, pris comme un fichier quelconque : une de ses feuilles suffit
  etat.modele = null; await itgOuvrir("classeur-renomme.xlsx", __buf);
  verifier(itg.fichier.feuilles.length >= 4 && itg.table && !itg.table.bloquants.length && itg.corr.length > 2, "classeur de référence lu comme un fichier quelconque : une feuille est proposée et profilée (« " + itg.fichier.feuilles[itg.feuille].nom + " », " + itg.table.dates.length + " dates, " + itg.table.colonnes.length + " colonnes)");
  const iConso = itg.fichier.feuilles.findIndex(x => x.nom.trim().toUpperCase() === "CONSO");
  await itgChoisirFeuille(iConso);
  verifier(itg.table.dates.length === 104 && itg.table.pas === "week" && itg.table.colonnes.length === serieRef + 1 && jour(itg.table.dates[0]) === "2023-04-03", "feuille CONSO du classeur de référence : 104 semaines à partir du 03/04/2023, " + serieRef + " colonnes de nombres");
  for (const x of itg.corr) if (x.role !== "date") Object.assign(x, { role: "consommation", unite: "kWh", energie: "Électricité", niveau: x.index === 1 ? "Site" : "UES" });
  itgCalculer(); itgCharger(); m = etat.modele;
  verifier(!!m && m.series.length === serieRef && m.facteurs.length === 0 && m.series.every(x => x.r2 === 0), "sans aucun facteur : chargement possible, chaque référence est une moyenne (R² 0)");
  pages("fr, sans facteur");
  // cas inutilisables par l'interface (les erreurs attendues ne sont pas recopiées dans la sortie du banc)
  const journalErreurs = console.error; console.error = () => {};
  etat.modele = null; rendre();
  await itgRecevoir(fichier("essai-inutilisable.csv", utf8(E.inutilisable)));
  txt = texteDe(document.getElementById("app"));
  verifier(etat.modele === null && txt.includes("Ce fichier ne peut pas être intégré tel quel") && txt.includes("Aucune date reconnue") && !txt.includes("3. Rôle") && !bouton(itgNoeud, "Calculer"), "inutilisable : message clair à l'écran, le parcours s'arrête à l'étape 2");
  await itgRecevoir(fichier("photo.png", Uint8Array.from([0x89, 0x50, 0x4E, 0x47, 0, 0, 0, 13, 0, 0, 1, 0]).buffer));
  txt = texteDe(document.getElementById("app"));
  verifier(itg.fichier === null && txt.includes("Fichier illisible"), "inutilisable : un fichier binaire est refusé avec un message clair");
  await itgRecevoir(fichier("ancien.xlsx", utf8("pas une archive")));
  verifier(itg.fichier === null && /n'est pas un classeur Excel/.test(itg.erreur), "inutilisable : un faux .xlsx donne le message d'origine du lecteur");
  LANGUE = "en"; CACHE_TR.clear(); await itgRecevoir(fichier("essai-inutilisable.csv", utf8(E.inutilisable)));
  txt = texteDe(document.getElementById("app"));
  verifier(txt.includes("This file cannot be integrated as it is") && txt.includes("No date recognised") && txt.includes("Integrate a raw file"), "inutilisable : message clair en anglais aussi");
  LANGUE = "fr"; CACHE_TR.clear(); console.error = journalErreurs;
  // accueil : le bouton « Choisir un fichier » et « Changer de fichier » acceptent CSV, TSV et TXT, et les envoient à l'intégration
  verifier(["csv", "tsv", "txt", "xlsx", "xlsm"].every(x => selecteur.accept.split(",").includes("." + x)), "sélecteur de l'accueil : CSV, TSV, TXT et Excel acceptés (" + selecteur.accept + ")");
  etat.modele = null; rendre();
  verifier(!!trouver(document.getElementById("app"), n => n.tagName === "BUTTON" && n.textContent === "Choisir un fichier")[0] && texteDe(document.getElementById("app")).includes("Excel, CSV ou TXT"), "accueil : la phrase et le bouton annoncent Excel, CSV et TXT");
  await ouvrir(fichier("releves.txt", latin1(E.large)));
  verifier(etat.modele === null && itg.fichier && itg.fichier.nom === "releves.txt" && itg.table && itg.table.dates.length > 50 && texteDe(document.getElementById("app")).includes("3. Rôle"), "accueil : un .txt choisi par le bouton est lu par l'intégration (" + (itg.table ? itg.table.dates.length : 0) + " dates)");
  let projetOuvert = null; const cntOrigine = typeof cntOuvrirProjet === "function" ? cntOuvrirProjet : null;
  if (cntOrigine) { cntOuvrirProjet = f => { projetOuvert = f.name; }; await ouvrir(fichier("projet.json", utf8("{}"))); cntOuvrirProjet = cntOrigine;
    verifier(projetOuvert === "projet.json", "accueil : un projet .json garde le chemin du module Continuité, pas celui de l'intégration"); }
  itgVider();
  // le classeur attendu, passé par l'entrée du module, suit le chemin d'origine
  await itgRecevoir(fichier("SER.xlsm", __buf)); m = etat.modele;
  verifier(!!m && m.series.length === serieRef && itg.rapport === null && itg.fichier === null && JSON.stringify(Object.keys(grillesChargees)) === JSON.stringify(Object.keys(REF)), "le classeur attendu, reçu par le module, est chargé par le chemin d'origine ; le parcours est remis à zéro");
  etat.onglet = "itg"; rendre(); verifier(texteDe(document.getElementById("app")).includes("Intégrer un autre fichier") && !texteDe(document.getElementById("app")).includes("Données intégrées par la page"), "page Intégration sur le classeur d'origine : pas de compte rendu, parcours proposé");
  verifier(__reseau.length === 0, "aucun appel réseau sur tout le parcours en mode démonstration");
}
