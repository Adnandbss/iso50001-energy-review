/* ============================================================================
   Module « Vitrine » (idee-20-vitrine, préfixe vit) : l'écran d'accueil devient une page de présentation.
   En tête, la promesse et la courbe qui sort de son tunnel ; puis le bloc « Commencer », qui reprend tel quel l'accueil d'origine
   (site fictif, choix du fichier, projet, intégration d'un fichier brut, mode d'emploi) ; puis les étapes, les modules,
   les essais sur de vrais compteurs, la méthode et la confidentialité. Aucun calcul n'est touché : le module enveloppe accueil().
   Direction « Courbe de charge » : fond encre, un accent vif ; les jetons sont dans module.css, limités à .vit.
   ============================================================================ */
/* Phrase fixe : sa traduction est déclarée là où elle est écrite. Un mot seul ou un nom de série passe par Lg(), jamais par la table de traduction :
   une série ou une colonne du même nom serait traduite dans tout l'outil. */
const vitT = (fr, en) => { if (!EN.has(fr)) ajouterTraductions([[fr, en]]); return fr; };
const vitAller = id => () => { const n = document.getElementById(id); if (n && n.scrollIntoView) n.scrollIntoView({ behavior: "smooth", block: "start" }); };
const vitFichier = () => selecteur.click();
const vitFictif = () => { if (typeof accCharger === "function") accCharger(); };
function vitLogo() {
  return s("svg", { class: "vit-logo", viewBox: "0 0 28 28", "aria-hidden": "true", focusable: "false" },
    s("rect", { width: 28, height: 28, rx: 8, class: "vit-logo-fond" }),
    s("path", { d: "M6 17c2.5 0 3-6 5.5-6s3 8 5.5 8 3-5 5-5", class: "vit-logo-trait" }));
}
/* La courbe du réel suit sa référence, puis sort du tunnel : c'est le coeur du produit, dessiné en tête de page. Points fixes, sans donnée. */
function vitCourbe() {
  const svg = s("svg", { class: "vit-courbe", viewBox: "0 0 880 300", role: "img",
    "aria-label": Lg("Courbe du réel qui suit sa référence, puis sort du tunnel par le haut : une dérive", "Actual consumption follows its baseline, then leaves the band from above: a drift") });
  for (const y of [60, 130, 200, 270]) svg.append(s("line", { x1: 0, y1: y, x2: 880, y2: y, class: "vit-grille" }));
  svg.append(
    s("rect", { x: 520, y: 20, width: 360, height: 260, rx: 8, class: "vit-zone" }),
    s("polygon", { class: "vit-tunnel", points: "0,144 80,124 160,134 240,109 320,124 400,114 480,129 560,114 640,124 720,109 800,119 880,114 880,166 800,171 720,161 640,176 560,166 480,181 400,166 320,176 240,161 160,186 80,176 0,196" }),
    s("polyline", { class: "vit-ref", points: "0,170 80,150 160,160 240,135 320,150 400,140 480,155 560,140 640,150 720,135 800,145 880,140" }),
    s("polyline", { class: "vit-reel", points: "0,176 80,144 160,166 240,128 320,156 400,133 480,150 560,118 640,104 720,92 800,98 862,86" }),
    s("circle", { cx: 862, cy: 86, r: 6, class: "vit-pouls" }), s("circle", { cx: 862, cy: 86, r: 5, class: "vit-point" }),
    s("text", { x: 532, y: 44, class: "vit-note" }, Lg("dérive en cours depuis S21", "drift under way since W21")));
  return svg;
}
const vitMini = (lib, val, det) => h("div", { class: "vit-mini" }, h("div", { class: "vit-lib" }, lib), h("div", { class: "vit-val" }, val, det ? h("span", null, " " + det) : null));
const vitBloc = (id, surtitre, titre, ...contenu) => h("section", { class: "vit-bloc vit-rev", id },
  surtitre ? h("p", { class: "vit-sur" }, surtitre) : null, h("h2", { class: "vit-h2" }, titre), contenu.flat());
const vitCarte = (classe, sur, titre, texte, ...plus) => h("article", { class: "vit-carte " + classe }, sur ? h("div", { class: "vit-lib" }, sur) : null, h("h3", null, titre), h("p", null, texte), plus.flat());
/* Petits tracés des cartes de modules : décoratifs. */
const vitTrace = (...formes) => s("svg", { class: "vit-trace", viewBox: "0 0 300 60", "aria-hidden": "true", focusable: "false" }, formes);

function vitTete() {
  const lien = (fr, en, id) => h("button", { type: "button", class: "vit-lien", onclick: vitAller(id) }, Lg(fr, en));
  return h("header", { class: "vit-tete" }, h("div", { class: "vit-large" },
    h("nav", { class: "vit-nav", "aria-label": vitT("Navigation de la page", "Page navigation") },
      h("div", { class: "vit-marque" }, vitLogo(), h("span", null, "Revue énergétique")),
      h("div", { class: "vit-liens" }, lien("Comment ça marche", "How it works", "vit-etapes"), lien("Modules", "Modules", "vit-modules"), lien("Méthode", "Method", "vit-methode"), lien("Confidentialité", "Privacy", "vit-confidentialite")),
      h("div", { class: "vit-outils" }, choixLangue(), typeof dsnChoixTheme === "function" ? dsnChoixTheme() : null)),
    h("div", { class: "vit-hero" },
      h("div", { class: "vit-accroche" },
        h("p", { class: "vit-sur" }, vitT("ISO 50001 · revue énergétique", "ISO 50001 · energy review")),
        h("h1", null, vitT("Déposez vos relevés. Repartez avec la revue.", "Drop your readings. Leave with the review.")),
        h("p", { class: "vit-chapeau" }, vitT("L'outil lit votre export de compteurs, trouve seul les facteurs qui expliquent vos consommations, chiffre les dérives et rédige la revue énergétique.",
          "The tool reads your meter export, finds by itself the variables that explain your consumption, puts a cost on drifts and drafts the energy review.")),
        h("div", { class: "vit-actions" },
          h("button", { type: "button", class: "vit-btn vit-plein", onclick: vitFichier }, vitT("Déposer un fichier", "Drop a file")),
          typeof accCharger === "function" ? h("button", { type: "button", class: "vit-btn", onclick: vitFictif }, vitT("Voir la démonstration", "See the demo")) : null),
        h("p", { class: "vit-petit" }, vitT("Excel, CSV ou TXT, du relevé 10 minutes au total mensuel. Rien à installer : le fichier ne quitte pas votre navigateur.",
          "Excel, CSV or TXT, from 10-minute readings to monthly totals. Nothing to install: the file never leaves your browser."))),
      h("div", { class: "vit-apercu" },
        h("div", { class: "vit-apercu-tete" }, h("b", null, Lg("Compteur général électricité", "Main electricity meter")), h("span", null, vitT("réel · référence · tunnel ± 2 écarts-types", "actual · baseline · band ± 2 standard deviations"))),
        vitCourbe(),
        h("div", { class: "vit-minis" },
          vitMini(Lg("Dérive en cours", "Drift under way"), Lg("7 202 € / mois", "€7,202 / month")),
          vitMini(Lg("Modèles fiables", "Reliable models"), "8 / 8", Lg("R² médian 0,97", "median R² 0.97")),
          vitMini(Lg("Atterrissage 2026", "2026 landing"), Lg("1,12 M€", "€1.12M"))),
        h("p", { class: "vit-petit" }, vitT("Chiffres du site fictif de la démonstration.", "Figures from the demo's fictitious site."))))));
}
function vitEtapes() {
  const puce = t => h("span", { class: "vit-puce" }, t);
  return vitBloc("vit-etapes", vitT("Comment ça marche", "How it works"), vitT("Du fichier brut à la revue, en trois temps.", "From the raw file to the review, in three steps."),
    h("div", { class: "vit-grille3" },
      vitCarte("", "01", vitT("Vous déposez l'export", "You drop the export"),
        vitT("Tel qu'il sort du compteur ou de la GTB. Dates dans toutes les écritures, en-têtes sur plusieurs lignes, une feuille par mois : l'outil s'y retrouve.",
          "As it comes out of the meter or the building management system. Dates in any notation, multi-row headers, one sheet per month: the tool copes."),
        h("div", { class: "vit-puces" }, puce(".xlsx"), puce(".csv"), puce(".txt"), puce(Lg("10 min → mois", "10 min → month")))),
      vitCarte("", "02", vitT("L'outil trouve les facteurs", "The tool finds the variables"),
        vitT("Toutes les combinaisons de facteurs sont essayées, puis validées sur des mois que le modèle n'a pas vus. Un modèle faible est annoncé comme tel.",
          "Every combination of variables is tried, then validated on months the model has not seen. A weak model is announced as such."),
        h("div", { class: "vit-equation" }, h("div", null, h("span", null, Lg("Électricité =", "Electricity =")), " 9 000"), h("div", null, "+ 62 × Production"), h("div", null, Lg("+ 310 × DJU froid", "+ 310 × cooling degree days")))),
      vitCarte("", "03", vitT("Vous pilotez et rendez compte", "You steer and report"),
        vitT("Dérives chiffrées en euros et en CO₂e, prévision avec sa fourchette, nuits anormales, puis la revue ISO 50001 rédigée, à relire et à signer.",
          "Drifts priced in euros and CO₂e, a forecast with its range, abnormal nights, then the ISO 50001 review drafted, for you to check and sign."),
        h("div", { class: "vit-lignes" },
          h("div", { class: "vit-ligne vit-chaud" }, h("span", null, Lg("Compteur général électricité", "Main electricity meter")), h("b", null, Lg("+43,2 k€", "+€43.2k"))),
          h("div", { class: "vit-ligne" }, h("span", null, Lg("Four de cuisson", "Baking oven")), h("b", null, Lg("+4 629 €", "+€4,629")))))));
}
function vitModules() {
  const C = (classe, sur, titre, texte, trace) => vitCarte(classe, sur, titre, texte, trace || null);
  return vitBloc("vit-modules", Lg("Modules", "Modules"), vitT("Chaque page répond à une question.", "Each page answers one question."),
    h("div", { class: "vit-grille3" },
      C("vit-sombre", Lg("Dérives", "Drifts"), vitT("Qu'est-ce qui dérape, et combien ça coûte ?", "What is drifting, and what does it cost?"),
        vitT("Les épisodes classés par enjeu, sans double compte. Un agent instruit chaque dérive ; ses chiffres sont vérifiés.", "Episodes ranked by stake, without double counting. An agent investigates each drift; its numbers are checked."),
        vitTrace(s("polyline", { class: "vit-t-ref", points: "0,40 40,38 80,40 120,36 160,38 200,36 240,38 300,36" }), s("polyline", { class: "vit-t-vif", points: "0,40 40,36 80,42 120,34 160,38 200,22 240,14 300,8" }))),
      C("", Lg("Prévision", "Forecast"), vitT("Où finira l'année ?", "Where will the year end?"),
        vitT("De 3 à 12 mois, avec une fourchette à 80 % recalée sur les erreurs passées et un test contre une méthode naïve.", "From 3 to 12 months, with an 80% range recalibrated on past errors and a test against a naive method."),
        vitTrace(s("polygon", { class: "vit-t-aire", points: "170,30 300,6 300,52" }), s("polyline", { class: "vit-t-encre", points: "0,38 40,30 80,36 120,28 170,30" }), s("polyline", { class: "vit-t-vert", points: "170,30 220,28 260,30 300,28" }))),
      C("", Lg("Hors horaires", "Outside hours"), vitT("Que consomme le site quand il est fermé ?", "What does the site use when it is closed?"),
        vitT("Talon de nuit, journée type, nuits et week-ends anormaux classés par excès d'énergie.", "Night base load, typical day, abnormal nights and weekends ranked by excess energy."),
        vitTrace(s("rect", { class: "vit-t-aire", x: 100, y: 0, width: 110, height: 60 }), s("polyline", { class: "vit-t-encre", points: "0,48 90,48 105,14 150,8 200,16 215,48 300,48" }))),
      C("", Lg("Simulateur", "Simulator"), vitT("Et si la production montait de 10 % ?", "What if production rose by 10%?"),
        vitT("Rejoue les modèles de référence et signale quand on sort de ce qu'ils ont appris.", "Replays the baseline models and flags when you leave what they have learned.")),
      C("", Lg("Carbone", "Carbon"), vitT("Quelles émissions, Scopes 1 et 2 ?", "What emissions, Scopes 1 and 2?"),
        vitT("GHG Protocol, approches localisation et marché, facteurs datés et sourcés.", "GHG Protocol, location-based and market-based methods, dated and sourced factors.")),
      C("vit-pale", Lg("Revue ISO 50001", "ISO 50001 review"), vitT("Que dire à la direction ?", "What to tell management?"),
        vitT("Sept sections rédigées à partir de faits calculés, contrôlées, puis signées par une personne.", "Seven sections drafted from computed facts, checked, then signed by a person."))));
}
function vitPreuves() {
  const L = (nom, detail, r2, classe, verdict) => h("div", { class: "vit-preuve" }, h("div", null, h("b", null, nom), h("span", null, detail)),
    h("div", { class: "vit-verdict" }, h("span", { class: "vit-r2" }, r2), h("span", { class: "vit-pastille " + classe }, verdict)));
  return h("section", { class: "vit-bloc vit-rev vit-duo", id: "vit-preuves" },
    h("div", null, h("p", { class: "vit-sur" }, vitT("Essayé sur de vrais compteurs", "Tried on real meters")),
      h("h2", { class: "vit-h2" }, vitT("Quand le modèle ne vaut rien, la page le dit.", "When the model is worthless, the page says so.")),
      h("p", { class: "vit-texte" }, vitT("Chaque référence reçoit un verdict : solide, faible ou inutilisable. Il vient de sa capacité à prévoir des mois qu'elle n'a pas vus, pas d'un R² flatteur.",
        "Each baseline gets a verdict: sound, weak or unusable. It comes from its ability to forecast months it has not seen, not from a flattering R²."))),
    h("div", { class: "vit-preuves" },
      L(vitT("Un bâtiment de Drammen, Norvège", "A building in Drammen, Norway"), Lg("relevés publics", "public readings"), Lg("R² 0,88", "R² 0.88"), "vit-ok", Lg("Référence solide", "Sound baseline")),
      L(vitT("Aciérie, Corée du Sud", "Steel plant, South Korea"), vitT("relevés au quart d'heure", "15-minute readings"), Lg("R² 0,41", "R² 0.41"), "vit-moyen", Lg("Référence faible", "Weak baseline")),
      L(vitT("Site de Melbourne, Australie", "Melbourne site, Australia"), Lg("tout le fichier", "whole file"), Lg("R² 0,07", "R² 0.07"), "vit-ko", Lg("Inutilisable", "Unusable"))));
}
function vitMethode() {
  const M = (t, d) => h("div", null, h("b", null, t), h("p", null, d));
  return h("section", { class: "vit-bloc vit-rev", id: "vit-methode" }, h("div", { class: "vit-panneau" },
    h("h2", { class: "vit-h2" }, vitT("Des méthodes publiées, des chiffres vérifiables.", "Published methods, numbers you can check.")),
    h("div", { class: "vit-grille4" },
      M("ISO 50006", vitT("Situation de référence calée sur une période choisie, puis suivie.", "Baseline fitted on a chosen period, then tracked.")),
      M("ASHRAE G14", vitT("Seuils de calage et incertitude des économies.", "Calibration thresholds and savings uncertainty.")),
      M("GHG Protocol", vitT("Scopes 1 et 2, localisation et marché.", "Scopes 1 and 2, location-based and market-based.")),
      M(vitT("Plus de 2 500 contrôles", "Over 2,500 checks"), vitT("Rejoués à chaque version de l'outil.", "Replayed on every version of the tool.")))));
}
function vitConfidentialite() {
  const P = (t, d) => h("div", null, h("h3", null, t), h("p", null, d));
  return vitBloc("vit-confidentialite", Lg("Confidentialité", "Privacy"), vitT("Vos données restent sur votre poste.", "Your data stays on your computer."),
    h("div", { class: "vit-grille3 vit-nus" },
      P(vitT("Lu dans le navigateur", "Read in the browser"), vitT("Aucun serveur ne reçoit le fichier. Tous les calculs tournent sur votre machine.", "No server receives the file. Every computation runs on your machine.")),
      P(vitT("IA facultative, sur accord", "Optional AI, with consent"), typeof iaRelaisOuvert === "function" && iaRelaisOuvert()                // sur le site de démonstration, le mode « Gemini hébergé » du module IA permet d'essayer une IA sans clé
        ? vitT("Sans clé, un script joue la démonstration ; sur ce site, vous pouvez aussi essayer une vraie IA sans clé, par le relais du site. Dans tous les cas, un écran liste exactement ce qui part avant chaque envoi.", "Without a key, a script plays the demo; on this site, you can also try a real AI with no key, through the site's relay. In every case, a screen lists exactly what leaves before anything is sent.")
        : vitT("Sans clé, un script joue la démonstration. Avec une clé, un écran liste exactement ce qui part avant chaque envoi.", "Without a key, a script plays the demo. With a key, a screen lists exactly what leaves before anything is sent.")),
      P(vitT("Un projet à emporter", "A project to take away"), vitT("Votre travail s'exporte dans un fichier, à rouvrir ou à transmettre.", "Your work exports to a file, to reopen or hand over."))));
}
/* L'accueil d'origine, tel quel, sous un titre : c'est là que tout se déclenche et que l'intégration d'un fichier s'affiche. */
function vitCommencer(base) {
  return h("section", { class: "vit-bloc vit-commencer", id: "vit-commencer" },
    h("p", { class: "vit-sur" }, Lg("Commencer", "Get started")),
    h("h2", { class: "vit-h2" }, vitT("Un site fictif pour voir, ou votre fichier pour de vrai.", "A fictitious site to look around, or your own file for real.")),
    base);
}
function vitPage(base) {
  const racine = h("div", { class: "vit" }, vitTete(), vitCommencer(base), vitEtapes(), vitModules(), vitPreuves(), vitMethode(), vitConfidentialite(),
    h("section", { class: "vit-bloc vit-rev" }, h("div", { class: "vit-final" },
      h("h2", { class: "vit-h2" }, vitT("Déposez votre fichier ici.", "Drop your file here.")),
      h("p", { class: "vit-texte" }, vitT("Ou commencez par le site fictif : une usine inventée, deux ans de relevés, une visite guidée d'une minute.", "Or start with the fictitious site: an invented plant, two years of readings, a one-minute guided tour.")),
      h("div", { class: "vit-actions" }, h("button", { type: "button", class: "vit-btn vit-encre", onclick: vitFichier }, vitT("Choisir mon fichier", "Choose my file")),
        typeof accCharger === "function" ? h("button", { type: "button", class: "vit-btn vit-contour", onclick: vitFictif }, vitT("Ouvrir le site fictif", "Open the fictitious site")) : null))),
    h("footer", { class: "vit-pied" }, h("div", { class: "vit-large" }, h("span", null, vitT("Revue énergétique · un seul fichier HTML, sans dépendance", "Energy review · a single HTML file, no dependency")),
      h("button", { type: "button", class: "vit-lien", onclick: vitAller("vit-commencer") }, vitT("Revenir au début", "Back to the start")))));
  // les blocs apparaissent en entrant à l'écran ; sans observateur (ou si les animations sont réduites), tout est visible d'emblée
  if (typeof IntersectionObserver === "function" && !(typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    racine.classList.add("vit-anim");
    const obs = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add("vit-vu"); obs.unobserve(e.target); } }, { rootMargin: "0px 0px -8% 0px" });
    setTimeout(() => { for (const n of racine.querySelectorAll(".vit-rev")) obs.observe(n); }, 0);
  }
  return racine;
}
if (typeof accueil === "function") accueil = (f => function () {
  const base = f.apply(this, arguments);
  try { return vitPage(base); } catch (e) { console.error(e); return base; }
})(accueil);
