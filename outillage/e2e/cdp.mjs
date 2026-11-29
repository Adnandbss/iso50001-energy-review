// Banc de bout en bout : Chrome sans fenêtre piloté par le protocole DevTools, avec le WebSocket natif de Node (22 ou plus).
// Aucune dépendance, aucune installation. Chrome est lancé sur un port libre (port 0) avec un profil temporaire :
// aucun conflit avec un autre Chrome, un autre agent ou le navigateur intégré. Toute requête http(s) de la page est refusée.
//
//   import { lancer } from "./cdp.mjs";
//   const s = await lancer({ largeur: 1280, hauteur: 900 });
//   try { await s.naviguer("file:///…/assemble.html"); const v = await s.evaluer("document.title"); } finally { await s.fermer(); }
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const pause = ms => new Promise(r => setTimeout(r, ms));
export const SCHEMAS_PERMIS = /^(file|data|blob|about):/i;      // tout le reste est une requête externe

function sortir(message) {
  console.error("e2e : " + message);
  process.exit(2);
}

/* Chrome : CHROME_PATH, puis l'emplacement habituel sous macOS, puis les noms courants cherchés dans PATH (Linux, runner GitHub). */
export function trouverChrome() {
  if (process.env.CHROME_PATH) return fs.existsSync(process.env.CHROME_PATH) ? process.env.CHROME_PATH : null;
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (fs.existsSync(mac)) return mac;
  const dossiers = (process.env.PATH || "").split(path.delimiter).filter(Boolean);
  for (const nom of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"])
    for (const d of dossiers) { const c = path.join(d, nom); if (fs.existsSync(c)) return c; }
  return null;
}

export async function lancer({ largeur = 1280, hauteur = 900, delaiGlobal = 300000 } = {}) {
  if (typeof globalThis.WebSocket !== "function") sortir("WebSocket natif absent : Node " + process.versions.node + " ; il faut Node 22 ou plus.");
  const exe = trouverChrome();
  if (!exe) sortir("Chrome introuvable : définissez CHROME_PATH, ou installez Google Chrome (macOS) ou google-chrome / chromium (Linux).");

  const profil = fs.mkdtempSync(path.join(os.tmpdir(), "e2e-chrome-"));
  const options = ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profil, "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--disable-component-update", "--disable-sync", "--disable-extensions", "--disable-gpu", "--mute-audio",
    "--hide-scrollbars", "--lang=fr-FR", "--window-size=" + largeur + "," + hauteur];
  if (process.env.CI && process.platform === "linux") options.push("--no-sandbox");    // AppArmor du runner Ubuntu : pas de bac à sable utilisable ; la page testée est un fichier local
  options.push("about:blank");
  const chrome = spawn(exe, options, { stdio: ["ignore", "ignore", "pipe"], detached: process.platform !== "win32" });
  let journalChrome = "";
  chrome.stderr.on("data", d => { journalChrome = (journalChrome + d).slice(-4000); });
  let sortiChrome = false;
  const finChrome = new Promise(r => chrome.on("exit", () => { sortiChrome = true; r(); }));

  // Événements collectés pendant toute la session.
  const ev = { exceptions: [], consoleErreurs: [], consoleAvertissements: [], journal: [], requetesExternes: [], bloquees: [], reponsesExternes: [], websockets: [], dialogues: [] };
  const attente = new Map(), abonnes = new Map();
  let ws = null, numero = 0, ferme = false, fermeture = null;

  // Un seul arrêt, partagé : un second appel (finally après un signal) attend la fin du premier au lieu de rendre la main tout de suite.
  function fermer() { if (!fermeture) fermeture = arreter(); return fermeture; }
  async function arreter() {
    ferme = true;
    clearTimeout(minuteur);
    process.off("SIGINT", surSignal); process.off("SIGTERM", surSignal);
    try { if (ws && ws.readyState === 1) { ws.send(JSON.stringify({ id: ++numero, method: "Browser.close" })); } } catch (e) {}
    await Promise.race([finChrome, pause(4000)]);
    try { if (ws) ws.close(); } catch (e) {}
    if (!sortiChrome) { try { chrome.kill("SIGTERM"); } catch (e) {} await Promise.race([finChrome, pause(3000)]); }
    if (!sortiChrome) { try { process.kill(-chrome.pid, "SIGKILL"); } catch (e) { try { chrome.kill("SIGKILL"); } catch (e2) {} } await Promise.race([finChrome, pause(2000)]); }
    try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (e) { console.error("e2e : profil temporaire non supprimé : " + profil); }
  }
  const surSignal = () => { console.error("e2e : interrompu"); fermer().then(() => process.exit(2)); };
  process.on("SIGINT", surSignal); process.on("SIGTERM", surSignal);
  const minuteur = setTimeout(() => { console.error("e2e : délai global de " + delaiGlobal / 1000 + " s dépassé"); fermer().then(() => process.exit(2)); }, delaiGlobal);

  try {
    // Port choisi par Chrome, écrit dans le profil (port 0 : jamais de conflit).
    const fichierPort = path.join(profil, "DevToolsActivePort");
    let port = null;
    for (let k = 0; k < 150 && !port && !sortiChrome; k++) {
      await pause(100);
      try { const l = fs.readFileSync(fichierPort, "utf8").split("\n"); if (/^\d+$/.test(l[0])) port = l[0]; } catch (e) {}
    }
    if (!port) throw new Error("Chrome n'a pas ouvert de port DevTools." + (journalChrome ? "\n" + journalChrome : ""));
    // Cible « page » : boucle locale entre le banc et Chrome, pas un appel de la page testée.
    let cible = null;
    for (let k = 0; k < 50 && !cible; k++) {
      try { cible = (await (await fetch("http://127.0.0.1:" + port + "/json/list")).json()).find(t => t.type === "page"); } catch (e) {}
      if (!cible) await pause(100);
    }
    if (!cible) throw new Error("aucune page dans Chrome (port " + port + ")");
    ws = new WebSocket(cible.webSocketDebuggerUrl);
    await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = () => ko(new Error("WebSocket DevTools injoignable")); });
  } catch (e) { await fermer(); throw e; }

  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id && attente.has(m.id)) { const { ok, ko } = attente.get(m.id); attente.delete(m.id); m.error ? ko(new Error(m.error.message + (m.error.data ? " (" + m.error.data + ")" : ""))) : ok(m.result); return; }
    if (!m.method) return;
    const p = m.params || {};
    switch (m.method) {
      case "Runtime.exceptionThrown": { const d = p.exceptionDetails || {}; ev.exceptions.push((d.exception && d.exception.description || d.text || "exception").split("\n")[0]); break; }
      case "Runtime.consoleAPICalled": {
        const texte = (p.args || []).map(a => a.value !== undefined ? String(a.value) : a.description || a.type).join(" ").slice(0, 300);
        if (p.type === "error" || p.type === "assert") ev.consoleErreurs.push(texte);
        else if (p.type === "warning") ev.consoleAvertissements.push(texte);
        break;
      }
      case "Log.entryAdded": if (p.entry && p.entry.level === "error") ev.journal.push((p.entry.source + " : " + p.entry.text).slice(0, 300)); break;
      case "Network.requestWillBeSent": if (!SCHEMAS_PERMIS.test(p.request.url)) ev.requetesExternes.push(p.request.url); break;
      case "Network.responseReceived": if (!SCHEMAS_PERMIS.test(p.response.url)) ev.reponsesExternes.push(p.response.url); break;
      case "Network.webSocketCreated": ev.websockets.push(p.url); break;
      case "Fetch.requestPaused":                                     // toute requête http(s) : notée puis refusée, rien ne sort
        ev.bloquees.push(p.request.url);
        cmd("Fetch.failRequest", { requestId: p.requestId, errorReason: "BlockedByClient" }).catch(() => {});
        break;
      case "Page.javascriptDialogOpening":
        ev.dialogues.push(p.type + " : " + p.message);
        cmd("Page.handleJavaScriptDialog", { accept: false }).catch(() => {});
        break;
    }
    const liste = abonnes.get(m.method);
    if (liste) { abonnes.delete(m.method); for (const f of liste) f(p); }
  };
  ws.onclose = () => { for (const { ko } of attente.values()) ko(new Error("connexion DevTools fermée")); attente.clear(); };

  function cmd(method, params = {}, ms = 30000) {
    if (ferme || !ws || ws.readyState !== 1) return Promise.reject(new Error("session fermée : " + method));
    return new Promise((ok, ko) => {
      const i = ++numero;
      const t = setTimeout(() => { attente.delete(i); ko(new Error(method + " : pas de réponse en " + ms + " ms")); }, ms);
      attente.set(i, { ok: r => { clearTimeout(t); ok(r); }, ko: x => { clearTimeout(t); ko(x); } });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  }
  // Prochain événement d'un type donné (à demander avant l'action qui le provoque).
  function prochain(method, ms = 30000) {
    const promesse = new Promise((ok, ko) => {
      const t = setTimeout(() => ko(new Error("événement " + method + " absent après " + ms + " ms")), ms);
      if (!abonnes.has(method)) abonnes.set(method, []);
      abonnes.get(method).push(p => { clearTimeout(t); ok(p); });
    });
    promesse.catch(() => {});                                      // attente abandonnée si l'action échoue : pas de rejet non traité
    return promesse;
  }
  async function evaluer(expr) {
    const r = await cmd("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) {
      const d = r.exceptionDetails;
      throw new Error("erreur dans la page : " + ((d.exception && d.exception.description) || d.text).split("\n")[0] + " — " + expr.slice(0, 100));
    }
    return r.result ? r.result.value : undefined;
  }
  // Interroge toutes les 100 ms jusqu'à une valeur vraie ; les erreurs passagères (page en cours de chargement) sont réessayées.
  async function attendre(expr, ms = 15000) {
    const fin = Date.now() + ms; let derniere = null;
    while (Date.now() < fin) {
      try { const v = await evaluer(expr); if (v) return v; } catch (e) { derniere = e; }
      await pause(100);
    }
    throw new Error("délai de " + ms + " ms dépassé en attendant : " + expr.slice(0, 120) + (derniere ? " (" + derniere.message + ")" : ""));
  }
  async function naviguer(url) {
    const charge = prochain("Page.loadEventFired");
    const r = await cmd("Page.navigate", { url });
    if (r.errorText) throw new Error("navigation impossible : " + r.errorText + " — " + url);
    await charge;
  }
  async function recharger() { const charge = prochain("Page.loadEventFired"); await cmd("Page.reload", { ignoreCache: true }); await charge; }
  async function touche(key, code, keyCode) {
    for (const type of ["keyDown", "keyUp"]) await cmd("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
  // Vrai clic de souris au centre de l'élément (amené à l'écran) : un élément recouvert ne reçoit pas le clic.
  async function cliquer(exprElement) {
    const pos = await evaluer(`(() => { const el = ${exprElement}; if (!el) return null; el.scrollIntoView({ block: "center", inline: "center" });
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return null; const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const dessus = document.elementFromPoint(x, y); return { x, y, atteint: !!dessus && (dessus === el || el.contains(dessus)), dessus: dessus ? dessus.tagName + "." + dessus.className : "" }; })()`);
    if (!pos) throw new Error("élément introuvable ou invisible : " + exprElement.slice(0, 100));
    if (!pos.atteint) throw new Error("élément recouvert par " + pos.dessus + " : " + exprElement.slice(0, 100));
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
      await cmd("Input.dispatchMouseEvent", { type, x: pos.x, y: pos.y, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 });
  }
  async function capture(fichier) {
    const r = await cmd("Page.captureScreenshot", { format: "png" });
    fs.mkdirSync(path.dirname(fichier), { recursive: true });
    fs.writeFileSync(fichier, Buffer.from(r.data, "base64"));
  }
  async function taille(l, h) {
    await cmd("Emulation.setDeviceMetricsOverride", { width: l, height: h, deviceScaleFactor: 1, mobile: l < 600 });
  }

  try {
    await cmd("Runtime.enable"); await cmd("Log.enable"); await cmd("Network.enable"); await cmd("Page.enable");
    await cmd("Fetch.enable", { patterns: [{ urlPattern: "http://*" }, { urlPattern: "https://*" }] });
    await taille(largeur, hauteur);
  } catch (e) { await fermer(); throw e; }

  return { cmd, prochain, evaluer, attendre, naviguer, recharger, touche, cliquer, capture, taille, fermer, pause, ev, profil, chrome: exe };
}
