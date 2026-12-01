/* Tests du module « Vitrine » (idee-20-vitrine) : la page d'accueil de présentation.
   Lancer : bash outillage/tout-tester.sh .   ou   node outillage/banc.js assemble.js idee-20-vitrine/test.js
   Le faux DOM ne lit pas les feuilles de style : on vérifie la structure, les actions et les deux langues, pas l'apparence. */
async function test() {
  verifier.bavard = false;
  const REF = grillesChargees, NOM = etat.fichier, app_ = document.getElementById("app");
  const boutons = debut => trouver(app_, n => n.tagName === "BUTTON" && n.textContent.startsWith(debut));
  const accueilNu = () => { etat.modele = null; etat.erreur = null; rendre(); return texteDe(app_); };

  /* ---- 1. Structure ---- */
  let txt = accueilNu();
  const vit = trouver(app_, n => n.classList.contains("vit"))[0];
  verifier(!!vit && app_.children.length === 1 && app_.children[0] === vit, "sans classeur, l'écran d'accueil est la page de présentation, seule dans la page");
  const ids = ["vit-commencer", "vit-etapes", "vit-modules", "vit-preuves", "vit-methode", "vit-confidentialite"];
  verifier(ids.every(id => trouver(vit, n => n.attrs.id === id).length === 1), "six blocs, chacun avec son ancre, sans doublon (" + ids.join(", ") + ")");
  const h1 = trouver(vit, n => n.tagName === "H1");
  verifier(h1.length === 2 && h1[0].textContent === "Déposez vos relevés. Repartez avec la revue." && trouver(vit, n => n.classList.contains("accueil"))[0].children.includes(h1[1]),
    "le titre de la page est la promesse ; l'ancien titre reste dans la carte d'origine, que la feuille de style masque");
  verifier(trouver(vit, n => n.classList.contains("vit-courbe") && n.attrs.role === "img" && /sort du tunnel/.test(n.attrs["aria-label"])).length === 1, "la courbe de tête est une image décrite pour les lecteurs d'écran");
  verifier(trouver(vit, n => n.tagName === "BUTTON").every(b => b.textContent.trim() || b.attrs["aria-label"]) && trouver(vit, n => n.classList.contains("vit-lien") || n.classList.contains("vit-btn")).every(b => b.attrs.type === "button"),
    "chaque bouton a un nom ; ceux de la page sont de type « button »");

  /* ---- 2. L'accueil d'origine est repris tel quel dans « Commencer » ---- */
  const bloc = trouver(vit, n => n.attrs.id === "vit-commencer")[0], dans = (racine, pred) => trouver(racine, pred).length > 0;
  verifier(dans(bloc, n => n.classList.contains("accueil")) && dans(bloc, n => n.classList.contains("guide-accueil")) && dans(bloc, n => n.classList.contains("itg")),
    "« Commencer » contient la carte d'origine, la carte d'intégration d'un fichier brut et le mode d'emploi");
  verifier(boutons("Essayer avec un site fictif").length === 1 && boutons("Choisir un fichier").filter(b => b.textContent === "Choisir un fichier").length === 1 && boutons("Ouvrir un projet").length === 1,
    "les boutons d'origine restent uniques : site fictif, choisir un fichier, ouvrir un projet");
  verifier(txt.includes("Ce que lit la page") && txt.includes("Confidentialité : ") && txt.includes("Mode d'emploi"), "ce que lit la page, la confidentialité et le mode d'emploi sont toujours là");
  verifier(txt.indexOf("Déposez vos relevés") < txt.indexOf("Un site fictif pour voir") && txt.indexOf("Un site fictif pour voir") < txt.indexOf("Du fichier brut à la revue") && txt.indexOf("Chaque page répond à une question") < txt.indexOf("Quand le modèle ne vaut rien")
    && txt.indexOf("Des méthodes publiées") < txt.indexOf("Vos données restent sur votre poste"), "ordre de la page : promesse, commencer, étapes, modules, essais réels, méthode, confidentialité");
  etat.erreur = "Fichier illisible."; rendre();
  verifier(texteDe(trouver(app_, n => n.attrs.id === "vit-commencer")[0]).includes("Fichier illisible."), "une erreur de lecture s'affiche dans le bloc « Commencer »");
  accueilNu();

  /* ---- 3. Actions ---- */
  let clics = 0; const clicOrigine = selecteur.click; selecteur.click = () => { clics++; };
  cliquer(boutons("Déposer un fichier")[0]); cliquer(boutons("Choisir mon fichier")[0]);
  selecteur.click = clicOrigine;
  verifier(clics === 2, "« Déposer un fichier » et « Choisir mon fichier » ouvrent le sélecteur de fichier de l'outil");
  cliquer(boutons("Voir la démonstration")[0]);
  await new Promise(r => setTimeout(r, 30));
  verifier(!!etat.modele && etat.onglet === "ensemble" && !trouver(app_, n => n.classList.contains("vit")).length, "« Voir la démonstration » charge le site fictif et ouvre la vue d'ensemble");
  accueilNu(); cliquer(boutons("Ouvrir le site fictif")[0]);
  await new Promise(r => setTimeout(r, 30));
  verifier(!!etat.modele, "« Ouvrir le site fictif », en bas de page, fait de même");
  accueilNu();
  verifier(trouver(app_, n => n.classList.contains("vit-lien")).length >= 5 && (() => { try { trouver(app_, n => n.classList.contains("vit-lien")).forEach(cliquer); return true; } catch (e) { return false; } })(),
    "les liens de la page défilent vers leur bloc sans erreur, sans toucher à l'adresse");

  /* ---- 4. Deux langues, et rien qui déteigne sur le reste de l'outil ---- */
  LANGUE = "en"; CACHE_TR.clear();
  txt = accueilNu();
  verifier(txt.includes("Drop your readings. Leave with the review.") && txt.includes("From the raw file to the review, in three steps.") && txt.includes("Each page answers one question.") && txt.includes("When the model is worthless, the page says so.")
    && txt.includes("Your data stays on your computer.") && txt.includes("Main electricity meter") && txt.includes("€7,202 / month"), "page en anglais : promesse, étapes, modules, essais réels, confidentialité, chiffres au format anglais");
  verifier(!/Déposez vos relevés|Comment ça marche|Chaque page répond|Quand le modèle|Vos données restent|Voir la démonstration|Compteur général/.test(txt), "aucun texte de la page ne reste en français");
  LANGUE = "fr"; CACHE_TR.clear();
  verifier(!EN.has("Compteur général électricité") && !EN.has("Four de cuisson") && !EN.has("Modules") && !EN.has("Méthode") && !EN.has("Carbone"),
    "les noms de séries et les mots seuls de la page ne sont pas dans la table de traduction : une série du même nom ne serait pas traduite ailleurs");

  /* ---- 5. Le reste de l'outil ne change pas ---- */
  charger(REF, d1904Charge, NOM, null);
  verifier(!!etat.modele && !trouver(app_, n => n.classList.contains("vit")).length && texteDe(app_).length > 200, "avec un classeur chargé, la page de présentation disparaît et le tableau de bord s'affiche");
  verifier(__reseau.length === 0, "aucun appel réseau");
}
