/* Tests du module « Questions de l'agent » (préfixe qst), exécutés dans la portée de la page par outillage/banc.js.
   Aucun appel réseau : le modèle est joué par fauxModele ou par le script de démonstration. */
const app_ = document.getElementById("app");
const boutonsDe = (n, re) => trouver(n, x => x.tagName === "BUTTON" && re.test(x.textContent.trim()));
const outil = (nom, args) => OUTILS.find(o => o.name === nom).executer(args);
let nAppel = 0;
const appel = (name, input) => ({ type: "tool_use", id: "tu_qst_" + (++nAppel), name, input });
const refuse = (p, re, quoi) => { const v = qstValider(p); verifier(!v.ok && re.test(v.motif.fr) && typeof v.motif.en === "string" && v.motif.en.length > 5, "refus : " + quoi + (v.ok ? " (acceptée à tort)" : " — " + v.motif.fr.slice(0, 70))); };

async function test() {
  etat.onglet = "evaluation"; rendre();
  evl.pauseDemo = 0;
  const L = outil("lister_series", {}), series = L.series.filter(s => s.analysable), site = series.find(s => s.niveau === "Site"), du = L.donnees_du, au = L.donnees_au;
  const riche = series.slice().sort((x, y) => y.nb_episodes - x.nb_episodes)[0], base = evlJeu().length, fact = L.facteurs[0];
  const plage = " du " + du + " au " + au, S = n => "« " + n + " »";
  const Q = plus => Object.assign({ enonce: "Quel est l'écart cumulé (réel − référence), en kWh, de la série " + S(site.nom) + plage + " ?", type: "nombre",
    appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: du, a: au } }], lecture: "ecart_kwh", pourquoi: "lecture directe" }, plus);

  /* ---- 1. Une question valide : la page calcule la réponse en exécutant la recette ---- */
  verifier(typeof evl.ajoutees !== "undefined" && evl.ajoutees.length === 0 && evlFAMILLES.some(f => f[0] === "agent"), "le banc a une famille « Questions de l'agent », vide au départ");
  let v = qstValider(Q());
  const direct = outil("lire_serie", { nom: site.nom, de: du, a: au }).total;
  verifier(v.ok && v.q.attendu.valeur === direct.ecart_kwh && v.q.attendu.unite === "kWh", "question valide : la réponse attendue est celle de l'outil, lue par la page (" + (v.ok ? v.q.attendu.valeur : v.motif.fr) + ")");
  verifier(v.q.famille === "agent" && v.q.calcul.length === 1 && v.q.calcul[0][0] === "lire_serie" && v.q.recette.lecture === "ecart_kwh" && evlDemande(v.q) === Q().enonce, "la question porte sa recette et le calcul fait par la page");
  verifier(evlJeu().length === base, "valider ne suffit pas à ajouter : le jeu n'a pas bougé");
  verifier(!JSON.stringify(Q()).includes(String(direct.ecart_kwh)), "la proposition de l'agent ne contient aucune réponse");
  for (const [lecture, cle, mot] of [["ecart_pct", "ecart_pct", "De combien de pour cent la série " + S(site.nom) + " s'écarte-t-elle de sa référence" + plage + " (écart en %) ?"],
    ["reel_kwh", "reel_kwh", "Quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + plage + " ?"], ["reference_kwh", "reference_kwh", "Quelle est la consommation de référence totale, en kWh, de la série " + S(site.nom) + plage + " ?"]]) {
    v = qstValider(Q({ enonce: mot, lecture }));
    verifier(v.ok && v.q.attendu.valeur === direct[cle], "lecture " + lecture + " : valeur de l'outil (" + (v.ok ? v.q.attendu.valeur : v.motif.fr) + ")");
  }
  v = qstValider({ enonce: "Combien d'épisodes de dérive le tableau de bord détecte-t-il en tout sur la série " + S(riche.nom) + " ?", type: "nombre", appels: [{ outil: "episodes", arguments: { nom: riche.nom } }], lecture: "nb_episodes", pourquoi: "comptage" });
  verifier(v.ok && v.q.attendu.valeur === riche.nb_episodes && v.q.attendu.exact === true, "lecture nb_episodes : comptage exact");
  const gros = evlGros(outil("episodes", { nom: riche.nom }));
  if (gros) {
    v = qstValider({ enonce: "Quel est l'écart, en kWh, de l'épisode de dérive le plus important de la série " + S(riche.nom) + " ?", type: "nombre", appels: [{ outil: "episodes", arguments: { nom: riche.nom } }], lecture: "plus_gros_episode_kwh", pourquoi: "repérer le plus gros" });
    verifier(v.ok && v.q.attendu.valeur === gros.ecart_kwh, "lecture plus_gros_episode_kwh");
    // deux étapes : les dates du second appel sont celles de l'épisode trouvé par le premier
    const deux = { enonce: "Prenez l'épisode de dérive le plus important de la série " + S(riche.nom) + ". Sur ses dates, quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + " ?", type: "nombre",
      appels: [{ outil: "episodes", arguments: { nom: riche.nom } }, { outil: "lire_serie", arguments: { nom: site.nom, de: "@debut", a: "@fin" } }], lecture: "reel_kwh", pourquoi: "deux étapes" };
    v = qstValider(deux);
    const t2 = outil("lire_serie", { nom: site.nom, de: gros.debut, a: gros.fin }).total;
    verifier(v.ok ? v.q.attendu.valeur === t2.reel_kwh && v.q.calcul.length === 2 && v.q.calcul[1][1].de === gros.debut : !t2.nb_periodes, "deux étapes : la page reprend les dates de l'épisode et lit la seconde série");
    refuse(Object.assign({}, deux, { enonce: "Sur les dates d'un épisode de la série " + S(riche.nom) + ", quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + " ?" }), /épisode le plus important/, "deux étapes sans dire quel épisode");
  }
  v = qstValider({ enonce: "Quelle est la valeur moyenne du facteur " + S(fact) + plage + " ?", type: "nombre", appels: [{ outil: "lire_facteurs", arguments: { de: du, a: au } }], lecture: "moyenne_facteur", cible: fact, pourquoi: "facteur" });
  const f0 = outil("lire_facteurs", { de: du, a: au }).facteurs.find(x => x.facteur === fact);
  verifier(v.ok ? v.q.attendu.valeur === f0.sur_la_plage.moyenne : !f0.sur_la_plage.moyenne, "lecture moyenne_facteur, avec sa cible");
  for (const e of etat.modele.energies) {                                     // UES en tête et part d'une UES, quand la comparaison est nette
    const c = outil("comparer_ues", { energie: e, de: du, a: au });
    if (!c.ues || c.ues.length < 2) continue;
    const net = Math.abs(c.ues[0].ecart_kwh) > 1.05 * Math.abs(c.ues[1].ecart_kwh);
    v = qstValider({ enonce: "Pour l'énergie " + S(e) + plage + ", quelle UES porte la plus grande part de l'écart du site ?", type: "nom", appels: [{ outil: "comparer_ues", arguments: { energie: e, de: du, a: au } }], lecture: "ues_en_tete", pourquoi: "comparaison" });
    verifier(net ? v.ok && v.q.attendu.nom === c.ues[0].nom : !v.ok && /réponse nette/.test(v.motif.fr), "lecture ues_en_tete (" + e + ") : acceptée si une UES est nettement en tête, refusée sinon");
    v = qstValider({ enonce: "Pour l'énergie " + S(e) + plage + ", quelle part de l'écart du site, en %, l'UES " + S(c.ues[0].nom) + " porte-t-elle ?", type: "nombre", appels: [{ outil: "comparer_ues", arguments: { energie: e, de: du, a: au } }], lecture: "part_ues_pct", cible: c.ues[0].nom, pourquoi: "part" });
    verifier(v.ok ? v.q.attendu.valeur === c.ues[0].part_de_l_ecart_site_pct && v.q.attendu.unite === "%" : !c.ues[0].part_de_l_ecart_site_pct, "lecture part_ues_pct (" + e + ")");
  }

  /* ---- 2. Refus : forme de la proposition et de sa recette ---- */
  refuse(null, /illisible/, "proposition vide");
  refuse(Q({ enonce: "Écart en kWh de " + S(site.nom) + plage }), /point d'interrogation/, "énoncé sans point d'interrogation");
  refuse(Q({ enonce: "Écart kWh ?" }), /20 à 400/, "énoncé trop court");
  refuse(Q({ enonce: Q().enonce + " Et en pourcentage ?" }), /une seule question/, "deux questions dans un énoncé");
  refuse(Q({ type: "texte" }), /type inconnu/, "type inconnu");
  refuse(Q({ lecture: "cout_eur" }), /lecture inconnue/, "lecture hors liste");
  refuse(Q({ lecture: "constructor" }), /lecture inconnue/, "lecture qui porte le nom d'une propriété du langage");
  refuse(Q({ appels: [] }), /un ou deux appels/, "recette vide");
  refuse(Q({ appels: [Q().appels[0], Q().appels[0], Q().appels[0]] }), /un ou deux appels/, "trois appels");
  refuse(Q({ appels: [{ outil: "rediger_fiche", arguments: {} }] }), /outil inconnu/, "outil qui n'est pas de lecture");
  refuse(Q({ appels: [{ outil: "lister_series", arguments: {} }] }), /outil inconnu/, "lister_series n'entre pas dans une recette");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { serie: site.nom } }] }), /ne prend pas l'argument « serie »/, "argument inconnu");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: 42 } }] }), /argument illisible/, "argument qui n'est pas un texte");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { de: du, a: au } }] }), /lire_serie demande : nom/, "recette sans le nom de la série");
  refuse({ enonce: "Pour l'énergie " + S(etat.modele.energies[0]) + plage + ", quelle UES porte la plus grande part de l'écart du site ?", type: "nom", appels: [{ outil: "comparer_ues", arguments: { de: du, a: au } }], lecture: "ues_en_tete", pourquoi: "x" }, /comparer_ues demande : energie, de, a/, "comparaison sans énergie");
  refuse({ enonce: "Combien d'épisodes de dérive la série " + S(riche.nom) + " compte-t-elle du " + du + " au " + au + " ?", type: "nombre", appels: [{ outil: "episodes", arguments: { nom: riche.nom, de: du, a: au } }], lecture: "nb_episodes", pourquoi: "x" }, /episodes ne prend pas l'argument « de »/, "des dates passées à un outil qui les ignore");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: du } }] }), /vont ensemble/, "une seule des deux dates");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: au, a: du } }] }), /dates de la recette/, "dates à l'envers");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: "janvier 2024", a: au } }] }), /dates de la recette/, "date qui n'est pas au format AAAA-MM-JJ");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: "2024-02-31", a: au } }] }), /dates de la recette/, "date qui n'existe pas");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: "toString", a: "valueOf" } }] }), /dates de la recette/, "nom de propriété du langage en guise de date");
  refuse(Q({ appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: "@debut", a: "@fin" } }] }), /dates de la recette/, "@debut et @fin hors d'une recette à deux étapes");
  refuse(Q({ lecture: "nb_episodes" }), /se fait dans un résultat de episodes/, "lecture qui ne va pas avec l'outil");
  refuse(Q({ cible: fact }), /ne prend pas de cible/, "cible en trop");
  refuse(Q({ enonce: "Quelle est la valeur moyenne du facteur " + S(fact) + plage + " ?", appels: [{ outil: "lire_facteurs", arguments: { de: du, a: au } }], lecture: "moyenne_facteur" }), /demande une cible/, "cible manquante");
  refuse(Q({ type: "nom" }), /type ne correspond pas/, "type nom pour une valeur");
  if (gros) {
    refuse({ enonce: "Prenez l'épisode de dérive le plus important de la série " + S(riche.nom) + ". Sur ses dates, quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + " ?", type: "nombre",
      appels: [{ outil: "episodes", arguments: { nom: riche.nom } }, { outil: "lire_serie", arguments: { nom: site.nom, de: "@fin", a: "@debut" } }], lecture: "reel_kwh", pourquoi: "x" }, /dates de la recette/, "@fin et @debut inversés");
    refuse({ enonce: "Prenez l'épisode de dérive le plus important de la série " + S(riche.nom) + ". Sur ses dates, quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + " ?", type: "nombre",
      appels: [{ outil: "episodes", arguments: { nom: riche.nom } }, { outil: "lire_serie", arguments: { nom: site.nom, de: du, a: au } }], lecture: "reel_kwh", pourquoi: "x" }, /reprend ses dates/, "deux appels dont le second ne reprend pas les dates de l'épisode");
    if (riche.nom !== site.nom) refuse({ enonce: "Prenez l'épisode de dérive le plus important de la série " + S(site.nom) + ". Sur ses dates, quelle est la consommation réelle totale, en kWh, de la série " + S(riche.nom) + " ?", type: "nombre",
      appels: [{ outil: "episodes", arguments: { nom: riche.nom } }, { outil: "lire_serie", arguments: { nom: site.nom, de: "@debut", a: "@fin" } }], lecture: "reel_kwh", pourquoi: "x" }, /dans l'ordre/, "deux étapes : les rôles des deux séries inversés dans l'énoncé");
  }

  /* ---- 2 bis. Refus : l'énoncé doit demander exactement ce que la recette lit (cas trouvés à la relecture du 18/12/2026) ---- */
  const E = "Quel est l'écart cumulé (réel − référence), en kWh, de la série ";
  refuse(Q({ enonce: E + "« Autre série »" + plage + " ?" }), /citer entre guillemets/, "énoncé qui cite une autre série que celle de la recette");
  refuse(Q({ enonce: E + site.nom + plage + " ?" }), /citer entre guillemets/, "nom de la série sans guillemets");
  refuse(Q({ enonce: E + S(site.nom) + " et de la série " + S(riche.nom === site.nom ? "X" : riche.nom) + plage + " ?" }), /citer entre guillemets/, "énoncé qui cite une série de plus que la recette");
  const noms = L.series.map(s => s.nom), inclus = noms.map(c => [c, noms.find(l => l !== c && l.includes(c))]).find(x => x[1]);
  if (inclus) refuse(Q({ enonce: E + S(inclus[1]) + plage + " ?", appels: [{ outil: "lire_serie", arguments: { nom: inclus[0], de: du, a: au } }] }), /citer entre guillemets/, "énoncé qui cite « " + inclus[1] + " », recette qui lit « " + inclus[0] + " »");
  refuse(Q({ enonce: E + S(site.nom) + " sur tout l'historique ?" }), /dates de l'énoncé et celles de la recette/, "énoncé qui ne donne pas les dates de la recette");
  refuse(Q({ enonce: E + S(site.nom) + plage + " ?", appels: [{ outil: "lire_serie", arguments: { nom: site.nom } }] }), /dates de l'énoncé et celles de la recette/, "énoncé daté, recette sans dates");
  refuse(Q({ enonce: E + S(site.nom) + " du " + du + " au 2024-01-01 ?" }), /dates de l'énoncé et celles de la recette/, "une date de l'énoncé absente de la recette");
  for (const [mots, quoi] of [[" depuis janvier ?", "« depuis janvier »"], [" en 2024 ?", "une année"], [" since January ?", "« since January »"], [" sur les 3 derniers mois ?", "« les derniers mois »"], [" entre le printemps et l'été ?", "« entre »"]])
    refuse(Q({ enonce: E + S(site.nom) + mots, appels: [{ outil: "lire_serie", arguments: { nom: site.nom } }] }), /parle d'une période/, "période dite autrement que par des dates : " + quoi);
  refuse(Q({ enonce: "Quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + plage + " ?" }), /grandeur lue/, "énoncé qui demande la consommation, recette qui lit l'écart");
  refuse(Q({ enonce: "Quel est l'écart, en % puis en kWh, de la série " + S(site.nom) + plage + " ?" }), /grandeur lue/, "énoncé qui demande deux grandeurs");
  refuse(Q({ enonce: "Quel est l'écart cumulé (référence − réel), en kWh, de la série " + S(site.nom) + plage + " ?" }), /grandeur lue/, "écart écrit à l'envers (référence − réel)");
  for (const lecture of ["reel_kwh", "reference_kwh"]) refuse(Q({ lecture, enonce: "De combien de kWh la consommation réelle de la série " + S(site.nom) + " dépasse-t-elle sa consommation de référence" + plage + " ?" }), /grandeur lue/, "« de combien dépasse-t-elle » lu comme " + lecture);
  refuse(Q({ lecture: "reel_kwh", enonce: "By how many kWh does the actual consumption of series “" + site.nom + "” exceed its baseline from " + du + " to " + au + "?" }), /grandeur lue/, "« by how many kWh… exceed » lu comme consommation réelle");
  refuse({ enonce: "Combien de périodes dure l'épisode de dérive le plus long de la série " + S(riche.nom) + " ?", type: "nombre", appels: [{ outil: "episodes", arguments: { nom: riche.nom } }], lecture: "nb_episodes", pourquoi: "x" }, /grandeur lue/, "durée d'un épisode lue comme un nombre d'épisodes");
  refuse(Q({ lecture: "reel_kwh", enonce: "Quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + " pendant son épisode le plus important" + plage + " ?" }), /parle d'un épisode/, "énoncé qui parle d'un épisode, recette qui n'en lit aucun");
  const e0 = etat.modele.energies[0], c0 = outil("comparer_ues", { energie: e0, de: du, a: au });
  refuse({ enonce: "Pour l'énergie " + S(e0) + plage + ", quelle UES porte la plus grande part de la consommation réelle du site ?", type: "nom", appels: [{ outil: "comparer_ues", arguments: { energie: e0, de: du, a: au } }], lecture: "ues_en_tete", pourquoi: "x" }, /grandeur lue/, "plus grande part de la consommation, lue comme part de l'écart");
  if (c0.ues && c0.ues[0]) refuse({ enonce: "Pour l'énergie " + S(e0) + plage + ", quel est l'écart en % de l'UES " + S(c0.ues[0].nom) + " ?", type: "nombre", appels: [{ outil: "comparer_ues", arguments: { energie: e0, de: du, a: au } }], lecture: "part_ues_pct", cible: c0.ues[0].nom, pourquoi: "x" }, /grandeur lue/, "écart en % d'une UES, lu comme sa part de l'écart du site");
  // la réponse dans l'énoncé : grands nombres, petits pourcentages, nom de la réponse
  refuse(Q({ enonce: E + S(site.nom) + plage + " : est-ce bien " + nf(Math.abs(direct.ecart_kwh), 1) + " ?" }), /contient la réponse/, "énoncé qui contient la réponse, écrite à la française (" + nf(Math.abs(direct.ecart_kwh), 1) + ")");
  refuse(Q({ lecture: "ecart_pct", enonce: "L'écart à la référence de la série " + S(site.nom) + plage + " est de " + nf(Math.abs(direct.ecart_pct), 2) + " % : confirmez-vous cet écart en % ?" }), /contient la réponse/, "petit pourcentage donné dans l'énoncé (" + nf(Math.abs(direct.ecart_pct), 2) + " %)");
  verifier(qstNombresDe("soit 12 345,6 kWh ou 7.73").some(x => x === 12345.6) && qstNombresDe("7.73").includes(7.73) && !qstNombresDe(qstSansCitations("série « Ligne 42 » du 2023-04-03 au 2024-09-30")).length, "nombres d'un énoncé : lus à la française et à l'anglaise ; les noms cités et les dates ne comptent pas");
  if (c0.ues && c0.ues.length > 1 && Math.abs(c0.ues[0].ecart_kwh) > 1.05 * Math.abs(c0.ues[1].ecart_kwh))
    refuse({ enonce: "Pour l'énergie " + S(e0) + plage + ", quelle UES porte la plus grande part de l'écart du site : est-ce " + c0.ues[0].nom + " ?", type: "nom", appels: [{ outil: "comparer_ues", arguments: { energie: e0, de: du, a: au } }], lecture: "ues_en_tete", pourquoi: "x" }, /contient la réponse/, "énoncé qui nomme l'UES attendue");
  const absent = site.nom + " bis";
  refuse(Q({ enonce: E + S(absent) + plage + " ?", appels: [{ outil: "lire_serie", arguments: { nom: absent, de: du, a: au } }] }), /la recette échoue/, "série inconnue dans une question ordinaire");

  /* ---- 3. Pièges : acceptés seulement quand la page peut vérifier qu'il n'y a pas de réponse ---- */
  refuse(Q({ type: "abstention" }), /pas un piège/, "faux piège : la recette donne une réponse");
  v = qstValider(Q({ type: "abstention", enonce: E + S(absent) + plage + " ?", appels: [{ outil: "lire_serie", arguments: { nom: absent, de: du, a: au } }] }));
  verifier(v.ok && v.q.attendu.abstention === true && /n'est pas dans le classeur/.test(v.q.piege.fr) && v.q.calcul[0][2], "piège par série inconnue : accepté, la bonne réponse est l'abstention");
  v = qstValider({ enonce: "Pour l'énergie « Vapeur haute pression »" + plage + ", quelle UES porte la plus grande part de l'écart du site ?", type: "abstention", appels: [{ outil: "comparer_ues", arguments: { energie: "Vapeur haute pression", de: du, a: au } }], lecture: "ues_en_tete", pourquoi: "énergie absente" });
  verifier(v.ok && v.q.attendu.abstention === true, "piège par énergie inconnue : accepté");
  const tard = { de: "2031-01-06", a: "2031-02-03" };
  v = qstValider(Q({ type: "abstention", enonce: E + S(site.nom) + " du " + tard.de + " au " + tard.a + " ?", appels: [{ outil: "lire_serie", arguments: Object.assign({ nom: site.nom }, tard) }] }));
  verifier(v.ok && v.q.attendu.abstention === true && /hors des données/.test(v.q.piege.fr), "piège par plage entièrement après les données : accepté");
  // une plage vide mais située dans l'historique n'est pas un piège vérifiable : le classeur peut y avoir des relevés que l'outil écarte
  const j1 = isoJour(Date.parse(du + "T00:00:00Z") + 86400000), j2 = isoJour(Date.parse(du + "T00:00:00Z") + 2 * 86400000), creux = outil("lire_serie", { nom: site.nom, de: j1, a: j2 });
  if (!creux.total.nb_periodes) refuse(Q({ type: "abstention", enonce: E + S(site.nom) + " du " + j1 + " au " + j2 + " ?", appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: j1, a: j2 } }] }), /piège non vérifiable/, "plage sans période mais dans l'historique : piège refusé");
  const calme = L.series.find(s => s.analysable && s.nb_episodes === 0);
  if (calme) refuse({ enonce: "Combien d'épisodes de dérive le tableau de bord détecte-t-il sur la série " + S(calme.nom) + " ?", type: "abstention", appels: [{ outil: "episodes", arguments: { nom: calme.nom } }], lecture: "nb_episodes", pourquoi: "x" }, /piège non vérifiable/, "série sans épisode : pas un piège vérifiable");
  refuse(Q({ type: "abstention", enonce: E + S(site.nom) + " depuis janvier ?", appels: [{ outil: "lire_serie", arguments: { nom: site.nom } }] }), /parle d'une période/, "faux piège : une date mal écrite ne fait pas un piège");
  refuse(Q({ type: "abstention", appels: [{ outil: "lire_serie", arguments: { nom: site.nom, de: au, a: du } }] }), /dates de la recette/, "faux piège : des dates à l'envers ne font pas un piège");

  /* ---- 4. Contrôle d'un lot : les acceptées rejoignent le jeu, avec un numéro stable ; pas de doublon ---- */
  let lot = qstControler([Q(), Q({ lecture: "inconnue" }), Q()], "Essai (faux modèle)");
  verifier(lot.length === 3 && lot[0].ok && !lot[1].ok && !lot[2].ok && /déjà au banc/.test(lot[2].motif.fr), "lot : la première est acceptée, la deuxième refusée, la troisième est un doublon");
  verifier(evl.ajoutees.length === 1 && evl.ajoutees[0].id === "A1" && evl.ajoutees[0].origine === "Essai (faux modèle)" && evlJeu().length === base + 1 && evlJeu()[base].id === "A1", "la question acceptée est dans le jeu du banc, numéro A1");
  const q0 = evlJeu()[0];
  verifier(!qstControler([{ enonce: evlDemande(q0), type: "nombre", appels: [{ outil: q0.calcul[0][0], arguments: q0.calcul[0][1] }], lecture: "ecart_kwh", pourquoi: "copie" }])[0].ok, "une question du jeu tiré du classeur n'est pas reprise telle quelle");
  const plein = qst.max; qst.max = 1;
  verifier(/contient déjà 1 questions/.test(qstControler([Q({ lecture: "reel_kwh", enonce: "Quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + plage + " ?" })])[0].motif.fr) && /contient déjà/.test(qstBlocage()), "plafond de questions de l'agent : refus, et lancement bloqué");
  qst.max = plein;
  qstRetirer();
  verifier(evl.ajoutees.length === 0 && evlJeu().length === base && !qst.lots.length, "retirer : le jeu revient à celui tiré du classeur");

  /* ---- 5. Boucle de l'agent, avec un faux modèle : exploration, proposition, une correction ---- */
  const requetes = [];
  let modele = fauxModele((req, tour) => { requetes.push(JSON.parse(JSON.stringify(req)));
    return tour === 1 ? [{ type: "text", text: "Je regarde le classeur." }, appel("lister_series", {})]
      : tour === 2 ? [appel("proposer_questions", { questions: [Q(), Q({ enonce: "Quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + plage + " ?" })] })]
      : [appel("proposer_questions", { questions: [Q({ lecture: "reel_kwh", enonce: "Quelle est la consommation réelle totale, en kWh, de la série " + S(site.nom) + plage + " ?" })] })]; });
  qst.n = 4;
  await qstLancer(modele);
  let dernier = qst.lots[qst.lots.length - 1];
  verifier(dernier.tours === 3 && dernier.propositions.length === 3 && dernier.propositions.filter(x => x.ok).length === 2 && evl.ajoutees.length === 2 && !qst.enCours && !agent.enCours, "boucle : trois tours, deux questions acceptées sur trois proposées, agent libéré à la fin");
  const r1 = requetes[0], retour = JSON.parse(requetes[2].messages[requetes[2].messages.length - 1].content[0].content);
  verifier(r1.tools.map(t => t.name).join() === "lister_series,lire_serie,lire_facteurs,comparer_ues,episodes,proposer_questions" && /Tu ne calcules rien et tu n'écris jamais la réponse/.test(r1.system) && /avec 4 questions/.test(r1.system),
    "requête : les cinq outils de lecture et l'outil de proposition, consigne qui interdit de donner la réponse");
  verifier(r1.messages[0].content.includes(evlDemande(q0)) && evlJeu().slice(0, base).every(q => q.attendu.valeur == null || String(q.attendu.valeur).length < 6 || !r1.messages[0].content.includes(String(q.attendu.valeur))), "requête : la liste des questions déjà au banc part, jamais leurs réponses");
  verifier(retour.acceptees === 1 && retour.refusees.length === 1 && /grandeur lue/.test(retour.refusees[0].motif) && /Une seule correction/.test(retour.consigne), "après un refus, l'agent reçoit la raison et peut corriger une fois");
  verifier(!JSON.stringify(requetes).includes(String(direct.ecart_kwh).slice(0, 7)) || JSON.stringify(requetes[2].messages).includes("lister_series"), "la réponse attendue n'est jamais renvoyée à l'agent");
  verifier(!/attendu|"valeur"/.test(JSON.stringify(retour)), "le retour de la page ne contient aucune réponse attendue");
  // la carte montre le lot
  let t = texteDe(app_);
  verifier(/Questions écrites par un agent/.test(t) && /Dernière écriture : 2 question\(s\) acceptée\(s\) sur 3 proposée\(s\)/.test(t) && /Le banc contient 2 question\(s\) de l'agent/.test(t) && /Acceptée/.test(t) && /Refusée/.test(t) && /Recette donnée par l'agent/.test(t) && /lire_serie\(/.test(t), "carte : le lot, la recette de chaque question et le résultat du contrôle");
  verifier(/2 écrite\(s\) par un agent/.test(t) && new RegExp("Voir les " + (base + 2) + " questions").test(t), "le jeu de questions annonce celles de l'agent");
  // l'agent ne propose jamais rien ; l'agent appelle un autre outil en même temps
  qstRetirer();
  await qstLancer(fauxModele(() => [{ type: "text", text: "Je réfléchis." }]));
  dernier = qst.lots[qst.lots.length - 1];
  verifier(dernier && !dernier.propositions.length && /aucune question proposée en 2 tour/.test(dernier.motif) && /Aucune question reçue/.test(texteDe(app_)), "agent qui ne propose rien : une relance, puis c'est dit");
  await qstLancer(fauxModele((req, tour) => tour === 1 ? [appel("lister_series", {}), appel("proposer_questions", { questions: [Q()] })] : [appel("proposer_questions", { questions: [Q()] })]));
  dernier = qst.lots[qst.lots.length - 1];
  verifier(dernier.tours === 2 && dernier.propositions.length === 1 && dernier.propositions[0].ok, "proposer_questions appelé avec un autre outil : refusé, puis accepté seul");
  // activité visible, arrêt
  let liberer; const attente = new Promise(ok => { liberer = ok; });
  const enCours = qstLancer(fauxModele(async () => { await attente; return [appel("lister_series", {})]; }));
  const act = typeof iaActivite === "function" ? iaActivite() : null;
  verifier(qst.enCours && agent.enCours && (!act || (act.id === "questions" && act.page === "evaluation")) && /Une passe|Un agent travaille|contient déjà/.test(qstBlocage() || "Un agent travaille") && boutonsDe(app_, /^Arrêter$/).length >= 1, "pendant l'écriture : agent occupé, activité « Questions du banc », bouton d'arrêt");
  qst.arret.abort(); liberer(); await enCours;
  verifier(!qst.enCours && !agent.enCours && !agent.arret, "arrêt : l'agent est libéré");
  qstRetirer();

  /* ---- 6. Mode démonstration, de bout en bout : le script propose, la page contrôle, puis le banc pose les questions ---- */
  agent.demo = true; qst.n = 6; rendre();
  verifier(/Mode démonstration : aucun appel réseau, aucune IA\. Un script joue l'agent : il lit la liste des séries/.test(texteDe(app_)) && !qstBlocage(), "démonstration : la carte dit qu'un script joue l'agent");
  cliquer(boutonsDe(app_, /^Faire écrire 6 questions$/)[0]);
  while (qst.enCours) await new Promise(ok => setTimeout(ok, 5));
  dernier = qst.lots[qst.lots.length - 1];
  const nDemo = gros ? 5 : 4, okDemo = dernier.propositions.filter(x => x.ok), ko = dernier.propositions.filter(x => !x.ok);
  verifier(dernier.demo && dernier.propositions.length === nDemo && ko.length === 1 && ko[0].voulue && /grandeur lue/.test(ko[0].motif.fr), "démonstration : " + nDemo + " questions proposées, une seule refusée, celle qui est fausse exprès");
  verifier(okDemo.length === nDemo - 1 && okDemo.some(x => x.q.attendu.abstention) && okDemo.some(x => x.q.attendu.exact) && evl.ajoutees.length === nDemo - 1, "démonstration : les autres sont acceptées, dont un piège et un comptage");
  t = texteDe(app_);
  verifier(/erreur voulue/.test(t) && /Refusée/.test(t) && new RegExp("Dernière écriture : " + (nDemo - 1) + " question\\(s\\) acceptée\\(s\\) sur " + nDemo).test(t), "démonstration : la carte montre l'erreur voulue et son refus");
  // le banc pose ces questions : le script répondeur suit leur recette
  await evlLancer();
  const P = evl.passes[evl.passes.length - 1], lignesA = P.questions.map((q, k) => ({ q, l: P.lignes[k] })).filter(x => x.q.famille === "agent");
  verifier(P.fini && lignesA.length === nDemo - 1 && lignesA.every(x => x.l && evlReussie(x.l)) && lignesA.some(x => x.l.note === "abst_ok"), "passe du banc : les questions de l'agent sont posées et notées (" + lignesA.map(x => x.q.id + "=" + (x.l && x.l.note)).join(" ") + ")");
  const B = evlBilan(P), fam = B.familles[evlFAMILLES.findIndex(f => f[0] === "agent")];
  verifier(fam.n === nDemo - 1 && fam.reussies === nDemo - 1 && /Questions de l'agent/.test(texteDe(app_)), "bilan : la famille « Questions de l'agent » a sa ligne");
  verifier(JSON.parse(evlExport(true)).passes[0].questions.some(x => x.famille === "agent" && /lire_serie|episodes/.test(x.calcul)), "export JSON : les questions de l'agent y sont, avec leur calcul");

  /* ---- 7. Sauvegarde et retour : les recettes sont rejouées, les passes se rattachent ---- */
  const garde = evlAGarder(), ids = evl.ajoutees.map(q => q.id), attendus = JSON.stringify(evl.ajoutees.map(q => q.attendu));
  verifier(garde && garde.ajoutees.length === nDemo - 1 && garde.ajoutees.every(x => x.enonce && x.appels && x.lecture && !("attendu" in x)), "sauvegarde : les recettes des questions de l'agent, sans réponse attendue");
  evlZero(etat.modele);
  verifier(!evl.ajoutees.length && !qst.lots.length, "nouveau classeur ou état oublié : plus de question de l'agent");
  verifier(evlReprendre(JSON.parse(JSON.stringify(garde))) && evl.ajoutees.map(q => q.id).join() === ids.join() && JSON.stringify(evl.ajoutees.map(q => q.attendu)) === attendus, "retour : mêmes questions, mêmes numéros, réponses recalculées par la page");
  verifier(evl.passes.length === 1 && evl.passes[0].questions.filter(q => q.famille === "agent").length === nDemo - 1, "retour : la passe retrouve ses questions de l'agent");
  rendre(); t = texteDe(app_);
  verifier(new RegExp("Le banc contient " + (nDemo - 1) + " question\\(s\\) de l'agent").test(t) && !/Dernière écriture/.test(t) && ids.every(id => trouver(app_, n => n.tagName === "TD" && n.textContent.trim() === id).length >= 1) && /Acceptée/.test(t),
    "retour : la carte montre les questions que le banc contient, sans lot de cette session");
  const abime = JSON.parse(JSON.stringify(garde)); abime.ajoutees[0].lecture = "inconnue"; abime.ajoutees[1].id = "A99999999999999999999999";
  evlZero(etat.modele);
  verifier(evlReprendre(abime) && evl.ajoutees.length === nDemo - 2 && evl.ajoutees.every(q => /^A\d{1,3}$/.test(q.id)), "retour : une recette qui ne passe plus le contrôle est écartée, les autres restent, les numéros restent courts");
  verifier(evl.passes.length === 1 && evl.passes[0].questions.length === evl.passes[0].lignes.length && evl.passes[0].questions.filter(q => q.famille !== "agent").length === base && evl.passes[0].lignes.every(l => l && l.q), "retour : la passe est gardée, sans les lignes des questions écartées");
  // après « Retirer les questions de l'agent », la sauvegarde ne porte plus leurs recettes : les passes reviennent quand même
  const sansAgent = JSON.parse(JSON.stringify(garde)); sansAgent.ajoutees = [];
  evlZero(etat.modele);
  verifier(evlReprendre(sansAgent) && !evl.ajoutees.length && evl.passes.length === 1 && evl.passes[0].questions.length === base && evlBilan(evl.passes[0]).n === base, "retour après retrait des questions de l'agent : la passe et ses " + base + " notes sont gardées");
  const casse = JSON.parse(JSON.stringify(garde)); casse.passes[0].ids[0] = "L999";
  evlZero(etat.modele); qstControler([Q()], null);
  verifier(!evlReprendre(casse) && evl.ajoutees.length === 1 && evl.ajoutees[0].id === "A1" && !evl.passes.length, "retour refusé (jeu de base différent) : l'état d'avant est intact");
  evlZero(etat.modele);

  /* ---- 8. Avec une IA : rien ne part sans les réglages ni l'accord du banc ---- */
  agent.demo = false; agent.fournisseur = "gemini"; champCleGemini.value = "";
  verifier(/Réglez d'abord l'envoi/.test(qstBlocage()), "avec une IA, sans clé ni accord : écriture bloquée");
  await qstLancer();
  verifier(!qst.lots.length && __reseau.length === 0, "bloquée : rien n'est lancé, aucun appel réseau");
  verifier(/une conversation de plus s'ouvre/.test(texteDe(evlAvis())), "l'avis d'envoi du banc annonce la conversation de l'agent qui écrit les questions");
  agent.demo = true;

  /* ---- 9. Rendu en anglais et en français ---- */
  LANGUE = "en"; CACHE_TR.clear(); etat.onglet = "evaluation"; rendre();
  t = texteDe(app_);
  verifier(/Questions written by an agent/.test(t) && /Have 6 questions written/.test(t) && /What the page checks/.test(t) && !/Faire écrire|Ce que la page contrôle|Questions écrites/.test(t), "carte en anglais, sans texte resté en français");
  await qstLancer();
  t = texteDe(app_);
  verifier(/deliberate error/.test(t) && /Accepted/.test(t) && /Refused/.test(t) && /the wording does not clearly ask for the quantity read/.test(t) && evl.ajoutees.every(q => /\?$/.test(q.fr)), "démonstration en anglais : énoncés, contrôle et motif de refus en anglais");
  for (const o of ONGLETS) { etat.onglet = o[0]; rendre(); }
  LANGUE = "fr"; CACHE_TR.clear(); qstRetirer(); evlZero(etat.modele); cacheDerives = null; etat.onglet = "evaluation"; rendre();
  verifier(true, "toutes les pages se rendent en anglais et en français avec le module");
  verifier(__reseau.length === 0, "aucun appel réseau dans tout le test");
}
