// Contrôles d'accessibilité et de mise en page écrits à la main, exécutés dans la page (aucune dépendance).
// Le fichier est une expression : le banc le lit et l'évalue tel quel (Runtime.evaluate), il renvoie un objet JSON.
// Ce n'est pas un audit complet : voir outillage/e2e/NOTES.md pour ce qui est vérifié et ce qui ne l'est pas.
(() => {
  const visible = el => el.getClientRects().length > 0;
  const texte = el => (el.textContent || "").replace(/\s+/g, " ").trim();
  const extrait = el => el.outerHTML.replace(/\s+/g, " ").slice(0, 140);
  // Nom donné par ARIA : aria-labelledby résolu, aria-label, title.
  const nomAria = el => {
    const ids = (el.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
    const parIds = ids.map(id => document.getElementById(id)).filter(Boolean).map(texte).join(" ").trim();
    return parIds || (el.getAttribute("aria-label") || "").trim() || (el.getAttribute("title") || "").trim();
  };
  // Bouton ou lien : ARIA, texte, ou image nommée à l'intérieur.
  const nomBouton = el => nomAria(el) || texte(el) ||
    [...el.querySelectorAll("img[alt]")].map(i => i.getAttribute("alt").trim()).join(" ").trim() ||
    [...el.querySelectorAll("svg[aria-label]")].map(s => s.getAttribute("aria-label").trim()).join(" ").trim();
  // Champ : ARIA ou étiquette <label> associée et non vide ; le placeholder seul ne suffit pas.
  const nomChamp = el => nomAria(el) || [...(el.labels || [])].map(texte).join(" ").trim();

  const boutons = [...document.querySelectorAll("button, [role=button], a[href]")].filter(visible).filter(el => !nomBouton(el));
  const champs = [...document.querySelectorAll("input, select, textarea")]
    .filter(el => !(el.tagName === "INPUT" && ["hidden", "submit", "button", "reset", "image"].includes((el.getAttribute("type") || "").toLowerCase())))
    .filter(visible).filter(el => !nomChamp(el));
  const decorative = el => el.getAttribute("aria-hidden") === "true" || ["presentation", "none"].includes(el.getAttribute("role"));
  const images = [
    ...[...document.querySelectorAll("img")].filter(visible).filter(el => !decorative(el) && !(el.getAttribute("alt") || "").trim()),
    ...[...document.querySelectorAll("svg[role=img]")].filter(visible).filter(el => !nomAria(el) && !(el.querySelector(":scope > title") && texte(el.querySelector(":scope > title"))))
  ];
  const ids = [...document.querySelectorAll("[id]")].map(el => el.id).filter(Boolean);
  const vus = new Set(), doubles = new Set();
  for (const id of ids) { if (vus.has(id)) doubles.add(id); vus.add(id); }

  // Débordement horizontal ; en cas de débordement, les éléments qui en sont l'origine (hors conteneur qui défile ou coupe).
  const de = document.documentElement, cw = de.clientWidth, sw = de.scrollWidth, deborde = sw > cw + 1;
  let fautifs = [];
  if (deborde) {
    const contenu = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o !== "visible") return true; } return false; };
    const depasse = el => visible(el) && el.getBoundingClientRect().right > cw + 1;
    fautifs = [...document.body.querySelectorAll("*")].filter(el => depasse(el) && !contenu(el) && !(el.parentElement && el.parentElement !== document.body && depasse(el.parentElement)))
      .slice(0, 5).map(el => ({ element: extrait(el).slice(0, 100), droite: Math.round(el.getBoundingClientRect().right) }));
  }

  // Luminance relative (WCAG) du fond calculé de body, ou de <html> si body est transparent.
  const couleur = el => { const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || [0, 0, 0, 0]; return { rgb: m.slice(0, 3).map(Number), a: m.length > 3 ? Number(m[3]) : 1, brut: getComputedStyle(el).backgroundColor }; };
  let fond = couleur(document.body); if (fond.a === 0) fond = couleur(de);
  if (fond.a === 0) fond = { rgb: [255, 255, 255], a: 1, brut: "transparent (canevas blanc par défaut)" };   // sans color-scheme, le canevas du navigateur est blanc
  const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const luminance = 0.2126 * lin(fond.rgb[0]) + 0.7152 * lin(fond.rgb[1]) + 0.0722 * lin(fond.rgb[2]);

  return {
    h1: [...document.querySelectorAll("h1")].filter(visible).length,
    titre: (document.querySelector("h1") ? texte(document.querySelector("h1")) : "").slice(0, 60),
    largeur: { scrollWidth: sw, clientWidth: cw, debordement: deborde, fautifs },
    boutonsSansNom: boutons.map(extrait),
    champsSansNom: champs.map(extrait),
    imagesSansTexte: images.map(extrait),
    idsEnDouble: [...doubles],
    lang: de.getAttribute("lang") || "",
    fond: fond.brut,
    luminance: Math.round(luminance * 1000) / 1000
  };
})()
