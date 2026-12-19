/* =====================================================================
   reglages-communs.js — module commun (à COPIER dans chaque appli, chargé
   après notes-idees.js, ajouté au sw.js avec CHANGELOG.md).

   Dessine l'écran Réglages dans le même ordre partout :
     [sections de l'appli] › Affichage › Données › Compte › À propos
   avec les mêmes formes de lignes (lien « Nom … valeur › », segments,
   interrupteur, boutons, nombre). Le look reste celui de l'appli : elle
   donne ses propres classes CSS (cfg.classes) ; sinon style neutre coloré
   par les variables --pm-… : ajouter « .rc-zone, .rc-ecran, .rc-bulle »
   au bloc « .pm-voile, .ni-ecran { --pm-… } » du style.css (--rc-fond =
   fond des écrans Thème / Nouveautés).

   Utilisation :
     ReglagesCommuns.init({ appli, nom, version, classes, theme, excel, notes, compte, reinit, pret })
     ReglagesCommuns.dessiner(conteneur, { avant: [sections], affichage: [lignes], donnees: [lignes] })  // à chaque ouverture
   Une section = { titre, note?, lignes: [ligne…] }. Une ligne :
     { nom, valeur?, ouvrir }                      lien ›
     { nom, choix: [[v, "Libellé"]…], lire, changer } segments
     { nom, interrupteur: true, lire, changer }      interrupteur
     { nom, nombre: { min, max, pas, unite }, lire, changer }
     { nom, liste: [[v, "Libellé"]…], lire, changer }  liste déroulante (petit panneau sur tel)
     { nom, valeur }                                info
     { boutons: [["Libellé", fn, icone?, "danger"?]…] }
     icone: "nom" (option, sur toute ligne)          voir cfg.icone
     { element: Node }                              bloc de l'appli (gardé tel quel)
     cache: true                                    ligne sautée
   Outils : ReglagesCommuns.ecranAllume(oui) (wake lock), .redessiner().
   ===================================================================== */
(function () {
  "use strict";

  // :where() = poids nul : le style.css de l'appli gagne toujours.
  const CSS = `
:where(.rc-btn) { width: 100%; margin: 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
:where(.rc-titre) { display: flex; justify-content: space-between; align-items: baseline; margin: 16px 0 2px; padding: 0 12px;
  font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--pm-discret, GrayText); }
:where(.rc-ligne) { display: flex; align-items: center; gap: 10px; min-height: 44px; box-sizing: border-box; padding: 6px 12px;
  border-bottom: 1px solid var(--pm-trait, rgba(128,128,128,.3)); }
:where(button.rc-ligne:active) { background: var(--pm-appui, rgba(128,128,128,.15)); }
:where(.rc-nom) { flex: 1; min-width: 0; }
:where(.rc-valeur) { color: var(--pm-discret, GrayText); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 55%; }
:where(.rc-segments) { display: flex; flex: none; border: 1px solid var(--pm-trait, rgba(128,128,128,.3)); border-radius: 8px; overflow: hidden; }
:where(.rc-segments button) { margin: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 13px; padding: 6px 10px; cursor: pointer; }
:where(.rc-segments button + button) { border-left: 1px solid var(--pm-trait, rgba(128,128,128,.3)); }
:where(.rc-segments button[aria-pressed="true"]) { background: var(--pm-accent, Highlight); color: var(--pm-fond, Canvas); }
:where(.rc-bascule) { flex: none; position: relative; width: 40px; height: 22px; border-radius: 11px; background: var(--pm-trait, rgba(128,128,128,.3)); }
:where(.rc-bascule)::after { content: ""; position: absolute; top: 3px; left: 3px; width: 16px; height: 16px; border-radius: 50%;
  background: var(--pm-fond, Canvas); transition: transform .15s; }
:where([aria-pressed="true"] > .rc-bascule) { background: var(--pm-accent, Highlight); }
:where([aria-pressed="true"] > .rc-bascule)::after { transform: translateX(18px); }
:where(.rc-boutons) { display: flex; gap: 8px; padding: 10px 12px; }
:where(.rc-bouton) { flex: 1; min-height: 38px; margin: 0; border: 1px solid var(--pm-trait, rgba(128,128,128,.3)); border-radius: 8px;
  background: none; color: inherit; font: inherit; cursor: pointer; }
button.rc-danger { color: var(--rc-danger, #c0392b); }   /* plus fort que la classe bouton de l'appli */
:where(.rc-liste) { max-width: 55%; padding: 4px 6px; border: 1px solid var(--pm-trait, rgba(128,128,128,.3)); border-radius: 6px;
  background: var(--pm-champ, Field); color: inherit; font: inherit; }
:where(.rc-nombre) { width: 64px; padding: 4px 6px; box-sizing: border-box; border: 1px solid var(--pm-trait, rgba(128,128,128,.3)); border-radius: 6px;
  background: var(--pm-champ, Field); color: inherit; font: inherit; text-align: right; }
.rc-sous { display: block; font-size: 12px; color: var(--pm-discret, GrayText); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rc-unite { color: var(--pm-discret, GrayText); font-size: 13px; }
.rc-chevron, .rc-coche { flex: none; width: 18px; height: 18px; color: var(--pm-discret, GrayText); }
.rc-coche { color: var(--pm-accent, Highlight); visibility: hidden; }
[aria-pressed="true"] > .rc-coche { visibility: visible; }
.rc-texte { color: var(--pm-discret, GrayText); font-size: 13px; }
.rc-ecran { position: fixed; inset: 0; z-index: 2147481000; overflow-y: auto; overscroll-behavior: contain;
  background: var(--rc-fond, var(--pm-fond, Canvas)); color: var(--pm-texte, CanvasText); }
:where(.rc-panneau) { min-height: 100%; display: flex; flex-direction: column; font-family: var(--pm-police, inherit); }
:where(.rc-tete) { flex: none; display: flex; align-items: center; gap: 4px; min-height: 48px; padding: 0 6px;
  border-bottom: 1px solid var(--pm-trait, rgba(128,128,128,.3)); }
:where(.rc-tete-titre) { flex: 1; margin: 0; font-size: 17px; font-weight: 600; font-family: inherit; color: inherit; }
:where(.rc-retour) { width: 40px; height: 40px; display: grid; place-items: center; padding: 0; margin: 0; border: 0; border-radius: 8px;
  background: none; color: inherit; cursor: pointer; }
:where(.rc-retour:active) { background: var(--pm-appui, rgba(128,128,128,.15)); }
.rc-retour-b svg { width: 22px; height: 22px; flex: none; }
.rc-corps { flex: 1; padding-bottom: 24px; }
.rc-journal h3 { margin: 14px 12px 4px; font-size: 15px; }
.rc-journal p { margin: 4px 12px; font-size: 14px; line-height: 1.4; }
.rc-journal ul { margin: 0; padding: 0 12px 0 28px; }
.rc-journal li { margin: 3px 0; font-size: 14px; line-height: 1.4; }
.rc-journal code { font-size: 13px; }
.rc-bulle { position: fixed; left: 8px; right: 8px; bottom: 12px; z-index: 2147480000; display: flex; align-items: center; gap: 6px;
  max-width: 460px; margin: 0 auto; padding: 6px 6px 6px 14px; box-sizing: border-box; border-radius: 12px;
  background: var(--pm-texte, CanvasText); color: var(--pm-fond, Canvas); font-family: var(--pm-police, inherit); font-size: 14px;
  box-shadow: 0 4px 14px rgba(0,0,0,.25); }
.rc-bulle span { flex: 1; min-width: 0; }
.rc-bulle button { flex: none; margin: 0; padding: 8px 10px; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
`;

  const SVG = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICONE = {
    retour: SVG('<path d="M5 12h14M5 12l6 6M5 12l6-6"/>'),
    chevron: SVG('<path d="M9 6l6 6-6 6"/>'),
    coche: SVG('<path d="M5 12l5 5 9-10"/>')
  };
  const NOMS_THEME = { auto: "Auto", clair: "Clair", sombre: "Sombre" };

  let cfg = null;
  let C = null;            // classes CSS : celles de l'appli, sinon rc-…
  let dernier = null;      // { conteneur, spec } du dernier dessin (pour redessiner)

  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const val = v => (typeof v === "function" ? v() : v);
  // Icône de l'appli (cfg.icone(nom) → HTML), sinon rien. Noms communs : theme, notes, exporter,
  // importer, deconnexion, nouveautes, reinit, chevron ; les lignes de l'appli donnent les leurs.
  const ic = nom => (nom && cfg.icone && cfg.icone(nom)) || "";

  function styleUneFois() {
    if (document.getElementById("rc-style")) return;
    const s = document.createElement("style");
    s.id = "rc-style";
    s.textContent = CSS;
    document.head.prepend(s);   // en premier : le style.css de l'appli passe après
  }

  // --- Mémoire du module sur cet appareil : rappel de sauvegarde ---
  const cle = () => "rc-" + cfg.appli;
  function memoire() { try { return JSON.parse(localStorage.getItem(cle())) || {}; } catch (e) { return {}; } }
  function memoriser(m) { try { localStorage.setItem(cle(), JSON.stringify(m)); } catch (e) { /* stockage bloqué */ } }
  const JOUR = 864e5;
  const aujourdhui = () => new Date().toISOString().slice(0, 10);
  function ilYa(t) {
    if (!t) return "jamais";
    const j = Math.floor((Date.now() - t) / JOUR);
    return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} j`;
  }
  const rappelJours = () => { const r = memoire().rappel; return r == null ? 30 : r; };

  async function exporter() {
    if (!cfg.excel || !cfg.excel.exporter) return;
    const ok = await cfg.excel.exporter();
    if (ok === false) return;   // annulé ou raté : l'appli l'a déjà dit
    const m = memoire(); m.sauvegarde = Date.now(); memoriser(m);
    redessiner();
  }

  // --- Lignes ---
  // actions[i] : ce que fait l'élément data-rc="i" (une liste par dessin)
  function htmlLigne(l, actions, elements) {
    if (!l || l.cache) return "";
    const i = actions.length;
    const nom = ic(l.icone) + `<span class="${C.nom}">${esc(l.nom)}${l.sous ? `<small class="rc-sous">${esc(val(l.sous))}</small>` : ""}</span>`;
    if (l.element) { elements.push(l.element); return `<div data-rc-el="${elements.length - 1}"></div>`; }
    if (l.boutons) {
      return `<div class="${C.boutons}">${l.boutons.map(([txt, fn, icone, genre]) => {
        actions.push({ clic: fn });
        return `<button type="button" class="${C.bouton}${genre === "danger" ? " rc-danger" : ""}" data-rc="${actions.length - 1}">${ic(icone)}${esc(txt)}</button>`;
      }).join("")}</div>`;
    }
    if (l.choix) {
      actions.push({ choix: l });
      const actuel = l.lire();
      return `<div class="${C.ligne}">${nom}<div class="${C.segments}">${l.choix.map(([v, txt]) =>
        `<button type="button" data-rc="${i}" data-v="${esc(v)}" aria-pressed="${String(v) === String(actuel)}">${esc(txt)}</button>`).join("")}</div></div>`;
    }
    if (l.interrupteur) {
      actions.push({ inter: l });
      return `<button type="button" class="rc-btn ${C.ligne} ${C.inter}" data-rc="${i}" aria-pressed="${!!l.lire()}">${nom}<span class="${C.bascule}"></span></button>`;
    }
    if (l.liste) {
      actions.push({ liste: l });
      const actuel = String(l.lire());
      return `<label class="${C.ligne}">${nom}<select class="${C.liste}" data-rc="${i}">${l.liste.map(([v, txt]) =>
        `<option value="${esc(v)}"${String(v) === actuel ? " selected" : ""}>${esc(txt)}</option>`).join("")}</select></label>`;
    }
    if (l.nombre) {
      actions.push({ nombre: l });
      const n = l.nombre;
      return `<label class="${C.ligne}">${nom}<input type="number" class="${C.nombre}" data-rc="${i}" inputmode="numeric"
        ${n.min != null ? `min="${n.min}"` : ""} ${n.max != null ? `max="${n.max}"` : ""} step="${n.pas || 1}" value="${esc(l.lire())}">${n.unite ? `<span class="rc-unite">${esc(n.unite)}</span>` : ""}</label>`;
    }
    if (l.ouvrir) {
      actions.push({ clic: l.ouvrir });
      const v = val(l.valeur);
      return `<button type="button" class="rc-btn ${C.ligne}" data-rc="${i}">${nom}${v ? `<span class="${C.valeur}">${esc(v)}</span>` : ""}${ic("chevron") || `<span class="rc-chevron">${ICONE.chevron}</span>`}</button>`;
    }
    if (l.texte) return `<div class="${C.ligne} rc-texte">${esc(val(l.texte))}</div>`;
    return `<div class="${C.ligne}">${nom}<span class="${C.valeur}">${esc(val(l.valeur))}</span></div>`;
  }

  function htmlSection(s, actions, elements) {
    if (!s || s.cache) return "";
    const lignes = (s.lignes || []).map(l => htmlLigne(l, actions, elements)).join("");
    if (!lignes) return "";
    const corps = C.groupe ? `<div class="${C.groupe}">${lignes}</div>` : lignes;   // carte de l'appli autour des lignes
    if (!s.titre) return corps;
    return `<h2 class="${C.titre}"><span>${esc(s.titre)}</span>${s.note ? `<span>${esc(val(s.note))}</span>` : ""}</h2>${corps}`;
  }

  // Remplit une boîte avec des sections, et branche les actions.
  function remplir(boite, sections, apres) {
    const actions = [], elements = [];
    boite.innerHTML = sections.map(s => htmlSection(s, actions, elements)).join("");
    boite.querySelectorAll("[data-rc-el]").forEach(p => p.replaceWith(elements[+p.dataset.rcEl]));
    boite.onclick = e => {
      const b = e.target.closest("[data-rc]");
      if (!b || b.tagName === "INPUT" || b.tagName === "SELECT") return;
      const a = actions[+b.dataset.rc];
      if (a.clic) a.clic();
      else if (a.choix) {
        const v = a.choix.choix.find(([x]) => String(x) === b.dataset.v)[0];
        a.choix.changer(v);
      } else if (a.inter) a.inter.changer(!a.inter.lire());
      apres();
    };
    boite.onchange = e => {
      const b = e.target.closest("input[data-rc], select[data-rc]");
      if (!b) return;
      const a = actions[+b.dataset.rc];
      if (a.liste) { a.liste.changer(a.liste.liste.find(([x]) => String(x) === b.value)[0]); apres(); return; }
      const n = a.nombre.nombre;
      let v = Number(b.value);
      if (b.value === "" || isNaN(v)) { b.value = a.nombre.lire(); return; }
      if (n.min != null) v = Math.max(n.min, v);
      if (n.max != null) v = Math.min(n.max, v);
      a.nombre.changer(v);
      apres();
    };
  }

  // --- Sections communes ---
  function sectionsCommunes(spec) {
    const t = cfg.theme;
    const affichage = { titre: "Affichage", note: cfg.noteAppareil, lignes: [
      t ? { nom: "Thème", icone: "theme", valeur: () => NOMS_THEME[t.lire()] || t.lire(), ouvrir: ouvrirTheme } : null,
      ...(spec.affichage || [])
    ] };
    const donnees = { titre: "Données", lignes: [
      cfg.notes ? { nom: cfg.nomNotes || "Notes", icone: "notes", ouvrir: cfg.notes } : null,
      cfg.excel ? { boutons: [["Exporter", exporter, "exporter"], ["Importer", cfg.excel.importer, "importer"]] } : null,
      cfg.excel ? { nom: "Rappel", sous: () => memoire().sauvegarde ? "Fait " + ilYa(memoire().sauvegarde) : "Jamais fait",
        choix: [[0, "Jamais"], [14, "2 sem."], [30, "1 mois"]], lire: rappelJours,
        changer: v => { const m = memoire(); m.rappel = v; memoriser(m); } } : null,
      ...(spec.donnees || [])
    ] };
    const co = cfg.compte;
    const compte = !co ? null : { titre: "Compte", lignes: [
      co.info ? { texte: co.info } : null,
      co.synchro ? { element: co.synchro } : null,
      co.deconnecter ? { boutons: [["Se déconnecter", co.deconnecter, "deconnexion"]] } : null
    ] };
    const apropos = { titre: "À propos", lignes: [
      { nom: "Version", valeur: cfg.version },
      { nom: "Nouveautés", icone: "nouveautes", ouvrir: ouvrirNouveautes },
      ...(cfg.aPropos || []),
      cfg.reinit ? { boutons: [["Réinitialiser cet appareil", reinitialiser, "reinit", "danger"]] } : null
    ] };
    const nettoie = s => s && { ...s, lignes: s.lignes.filter(Boolean) };
    return [affichage, donnees, compte, apropos].map(nettoie);
  }

  function dessiner(conteneur, spec = {}) {
    styleUneFois();
    dernier = { conteneur, spec };
    conteneur.classList.add("rc-zone");   // les variables --pm-… du style.css s'y appliquent
    remplir(conteneur, [...(spec.avant || []), ...sectionsCommunes(spec)], redessiner);
    if (cfg.apres) cfg.apres();
  }
  function redessiner() {
    if (dernier) dessiner(dernier.conteneur, dernier.spec);
    if (sousEcran && sousEcran.redessiner) sousEcran.redessiner();
  }

  // --- Sous-écrans (Thème, Nouveautés) : par-dessus l'appli, comme les Notes ---
  let sousEcran = null;   // { el, jeton, redessiner }
  // Touche retour : garde-fiche.js, ou la pile de l'appli (cfg.garde = { ouvrir(quitter) → jeton, fermer(jeton) })
  const garde = () => cfg.garde || window.GardeFiche;
  function fermerSousEcran() {
    if (!sousEcran) return;
    sousEcran.el.remove();
    if (sousEcran.jeton) garde().fermer(sousEcran.jeton);
    sousEcran = null;
  }
  function ouvrirSousEcran(titre) {
    fermerSousEcran();
    styleUneFois();
    const el = document.createElement("div");
    el.className = "rc-ecran" + (cfg.classeEcran ? " " + cfg.classeEcran : "");
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", titre);
    el.innerHTML = `<div class="${C.panneau}"><div class="${C.tete}"><button type="button" class="rc-retour-b ${C.retour}" aria-label="Retour">${ICONE.retour}</button><h2 class="${C.teteTitre}">${esc(titre)}</h2></div><div class="rc-corps ${C.corps}"></div></div>`;
    el.querySelector(".rc-retour-b").addEventListener("click", fermerSousEcran);
    if (cfg.classeEcran) el.addEventListener("click", e => { if (e.target === el) fermerSousEcran(); });   // fenêtre posée : toucher le fond la ferme
    // Les touchers ne « traversent » pas vers l'appli dessous
    ["pointerdown", "mousedown", "touchstart", "click"].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
    document.body.appendChild(el);
    sousEcran = { el, jeton: garde() ? garde().ouvrir(() => { fermerSousEcran(); return true; }) : null };
    return el.querySelector(".rc-corps");
  }

  function ouvrirTheme() {
    const t = cfg.theme;
    const corps = ouvrirSousEcran("Thème");
    const choixTheme = document.createElement("div");
    const dessinerTheme = () => {
      choixTheme.innerHTML = ["auto", "clair", "sombre"].map(v =>
        `<button type="button" class="rc-btn ${C.ligne}" data-theme="${v}" aria-pressed="${t.lire() === v}"><span class="${C.nom}">${NOMS_THEME[v]}</span><span class="rc-coche">${ICONE.coche}</span></button>`).join("");
    };
    choixTheme.addEventListener("click", e => {
      const b = e.target.closest("[data-theme]");
      if (!b) return;
      t.changer(b.dataset.theme);
      redessiner();
    });
    const plus = document.createElement("div");
    sousEcran.redessiner = () => {
      dessinerTheme();
      remplir(plus, [{ lignes: [{ element: choixTheme }] }, ...(t.plus ? t.plus() : [])], redessiner);
    };
    corps.appendChild(plus);
    sousEcran.redessiner();
  }

  // CHANGELOG.md → HTML (titres ##, listes -, **gras**, `code`). Le titre # est sauté.
  function journalHtml(md) {
    const enLigne = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
    let html = "", liste = false;
    const fin = () => { if (liste) { html += "</ul>"; liste = false; } };
    md.split(/\r?\n/).forEach(l => {
      if (/^#\s/.test(l)) return;
      const t = l.match(/^#{2,}\s+(.*)/);
      const p = l.match(/^\s*[-*]\s+(.*)/);
      if (t) { fin(); html += `<h3>${enLigne(t[1])}</h3>`; }
      else if (p) { if (!liste) { html += "<ul>"; liste = true; } html += `<li>${enLigne(p[1])}</li>`; }
      else if (l.trim()) { fin(); html += `<p>${enLigne(l)}</p>`; }
      else fin();
    });
    fin();
    return html;
  }
  async function ouvrirNouveautes() {
    const corps = ouvrirSousEcran("Nouveautés");
    corps.classList.add("rc-journal");
    corps.innerHTML = `<p>Chargement…</p>`;
    try {
      const r = await fetch("CHANGELOG.md", { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      corps.innerHTML = journalHtml(await r.text());
    } catch (e) {
      corps.innerHTML = `<p>Journal indisponible hors ligne.</p>`;
    }
  }

  function reinitialiser() {
    if (!confirm("Remettre les réglages de cet appareil par défaut ? Tes données ne bougent pas.")) return;
    (cfg.reinit.cles || []).forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* rien */ } });
    const m = memoire(); delete m.rappel; memoriser(m);   // on garde la date de dernière sauvegarde
    location.reload();
  }

  // --- Rappel de sauvegarde au lancement (une fois par jour au plus) ---
  function verifierRappel() {
    if (!cfg.excel) return;
    const m = memoire();
    if (!m.depuis) { m.depuis = Date.now(); memoriser(m); return; }   // 1re fois : on compte à partir d'aujourd'hui
    const jours = rappelJours();
    if (!jours || m.vuLe === aujourdhui()) return;
    if (cfg.pret && !cfg.pret()) return;
    const derniere = m.sauvegarde || m.depuis;
    if (Date.now() - derniere < jours * JOUR) return;
    m.vuLe = aujourdhui(); memoriser(m);
    styleUneFois();
    const b = document.createElement("div");
    b.className = "rc-bulle";
    b.innerHTML = `<span>${m.sauvegarde ? "Dernière sauvegarde Excel " + ilYa(m.sauvegarde) : "Pas encore de sauvegarde Excel"}</span><button type="button" data-b="ok">Exporter</button><button type="button" data-b="x" aria-label="Fermer">✕</button>`;
    const fermer = () => b.remove();
    b.addEventListener("click", e => {
      const x = e.target.closest("[data-b]");
      if (!x) return;
      fermer();
      if (x.dataset.b === "ok") exporter();
    });
    document.body.appendChild(b);
    setTimeout(fermer, 12000);
  }

  // --- Écran allumé (wake lock) : repris tout seul en revenant sur l'appli ---
  // Appelé souvent (à chaque dessin) : une seule demande à la fois, l'état voulu est relu à la fin.
  let verrou = null, veutAllume = false, enCoursWL = false;
  async function ecranAllume(oui) {
    veutAllume = !!oui;
    if (!("wakeLock" in navigator) || enCoursWL) return;
    enCoursWL = true;
    try {
      while (veutAllume !== !!verrou) {
        if (veutAllume) { const v = await navigator.wakeLock.request("screen"); verrou = v; v.addEventListener("release", () => { if (verrou === v) verrou = null; }); }
        else { const v = verrou; verrou = null; await v.release(); }
      }
    } catch (e) { /* refusé (batterie faible…) : tant pis */ }
    enCoursWL = false;
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && veutAllume) ecranAllume(true); });

  document.addEventListener("keydown", e => { if (e.key === "Escape" && sousEcran) { e.stopPropagation(); fermerSousEcran(); } }, true);

  function init(config) {
    cfg = config;
    C = Object.assign({ titre: "rc-titre", ligne: "rc-ligne", nom: "rc-nom", valeur: "rc-valeur", segments: "rc-segments",
      inter: "rc-inter", bascule: "rc-bascule", boutons: "rc-boutons", bouton: "rc-bouton", nombre: "rc-nombre", liste: "rc-liste",
      panneau: "rc-panneau", tete: "rc-tete", teteTitre: "rc-tete-titre", retour: "rc-retour", corps: "", groupe: "" }, cfg.classes);
    setTimeout(verifierRappel, 5000);
  }

  window.ReglagesCommuns = { init, dessiner, redessiner, fermer: fermerSousEcran, ecranAllume, exporter };
})();
