/* =====================================================================
   garde-fiche.js — module commun (à COPIER dans chaque appli, chargé
   après champs-mobile.js, ajouté au sw.js).

   1. Touche retour Android : chaque fenêtre ouverte ajoute une « fausse
      page » à l'historique. Retour = ferme la fenêtre du dessus, au lieu
      de quitter l'écran ou l'appli.
        const jeton = GardeFiche.ouvrir(() => quitter());   // à l'ouverture
        GardeFiche.fermer(jeton);                          // à chaque fermeture
      La fonction donnée à ouvrir() est appelée par la touche retour :
      elle ferme la fenêtre (et renvoie true) ou la garde (renvoie false).

   2. « Modifications non enregistrées » : petite question à 3 boutons.
        GardeFiche.demander().then(r => …)   // "enregistrer" | "jeter" | "rester"
      Et un raccourci pour savoir si une fiche a été touchée :
        const avant = GardeFiche.photo(boite);  …  GardeFiche.photo(boite) !== avant

   Couleurs : celles du bloc .pm-voile { --pm-… } du style.css de l'appli.
   ===================================================================== */
(function () {
  "use strict";

  const pile = [];        // fenêtres ouvertes, la dernière en haut
  let ignorer = 0;        // retours lancés par fermer() : à ne pas traiter
  let enCours = 0;        // retours prévus ou en route
  let attente = [];       // ouvertures arrivées pendant un retour en cours
  let dansRetour = false; // on est en train de traiter la touche retour
  let question = null;    // { voile, finir } quand la question est affichée

  const profondeur = () => (history.state && history.state.gf) || 0;

  function empiler(j) {
    // history.back() est asynchrone : empiler pendant qu'il tourne ferait reculer la mauvaise page
    if (enCours) { attente.push(j); return; }
    pile.push(j);
    history.pushState({ ...(history.state || {}), gf: pile.length }, "");
  }
  function vider() {
    if (enCours || !attente.length) return;
    const a = attente; attente = [];
    a.forEach(empiler);
  }

  function ouvrir(surRetour) {
    const j = { surRetour };
    empiler(j);
    return j;
  }

  function fermer(j) {
    if (!j) return;
    const ia = attente.indexOf(j);
    if (ia >= 0) { attente.splice(ia, 1); return; }
    const i = pile.indexOf(j);
    if (i < 0) return;
    const enHaut = i === pile.length - 1;
    pile.splice(i, 1);
    // Fermée par un bouton : on retire sa fausse page (sauf si la touche retour l'a déjà fait).
    // Un instant plus tard : si l'appli change d'écran juste après (menu → autre page),
    // reculer annulerait ce changement ; dans ce cas on laisse la fausse page.
    if (!dansRetour && enHaut && profondeur() === i + 1) {
      enCours++;
      setTimeout(() => {
        if (profondeur() === i + 1) { ignorer++; history.back(); }
        else { enCours--; vider(); }
      }, 0);
    }
  }

  // Écouteur posé en « capture » sur window : passe avant ceux de l'appli
  addEventListener("popstate", e => {
    if (ignorer) {
      ignorer--; enCours--;
      e.stopImmediatePropagation();
      vider();
      return;
    }
    if (question) {                 // retour pendant la question = « Continuer à modifier »
      e.stopImmediatePropagation();
      history.pushState({ ...(history.state || {}), gf: pile.length }, "");
      question.finir("rester");
      return;
    }
    const cible = profondeur();
    if (pile.length <= cible) return;   // rien à nous : l'appli gère (changement d'écran…)
    e.stopImmediatePropagation();
    dansRetour = true;
    try {
      while (pile.length > cible) {
        const j = pile[pile.length - 1];
        const ferme = j.surRetour() !== false;
        if (!ferme) {                   // la fenêtre reste : on remet sa fausse page
          if (pile[pile.length - 1] === j) history.pushState({ ...(history.state || {}), gf: pile.length }, "");
          break;
        }
        if (pile[pile.length - 1] === j) pile.pop();   // l'appli n'a pas appelé fermer()
      }
    } finally { dansRetour = false; }
  }, true);

  /* ---------- Question « Enregistrer ? » ---------- */

  const CSS = `
.gf-voile { align-items: center; touch-action: auto; padding: 16px; }
.gf-boite { width: 100%; max-width: 340px; border-radius: 14px; padding: 16px 16px 12px;
  background: var(--pm-fond, Canvas); color: var(--pm-texte, CanvasText);
  font-family: var(--pm-police, inherit); box-shadow: 0 8px 28px rgba(0,0,0,.28); }
.gf-titre { margin: 0 0 12px; font-size: 16px; font-weight: 600; }
.gf-boutons { display: flex; flex-direction: column; gap: 6px; }
.gf-boutons button { font: inherit; font-size: 15px; padding: 10px 12px; border-radius: 10px;
  border: 1px solid var(--pm-trait, rgba(127,127,127,.35)); background: transparent; color: inherit; cursor: pointer; }
.gf-boutons .gf-oui { background: #3F9A5A; border-color: #3F9A5A; color: #fff; font-weight: 600; }
.gf-boutons .gf-non { color: #D9534F; }
.gf-boutons .gf-rester { border-color: transparent; color: var(--pm-discret, GrayText); }`;
  let styleMis = false;

  function demander(titre) {
    if (question) return Promise.resolve("rester");
    if (!styleMis) {
      const s = document.createElement("style");
      s.textContent = CSS;
      document.head.appendChild(s);
      styleMis = true;
    }
    return new Promise(resoudre => {
      const voile = document.createElement("div");
      voile.className = "pm-voile gf-voile";
      voile.innerHTML = `<div class="gf-boite" role="alertdialog" aria-modal="true">
        <p class="gf-titre"></p>
        <div class="gf-boutons">
          <button type="button" class="gf-oui" data-gf="enregistrer">Enregistrer</button>
          <button type="button" class="gf-non" data-gf="jeter">Ne pas enregistrer</button>
          <button type="button" class="gf-rester" data-gf="rester">Continuer à modifier</button>
        </div></div>`;
      voile.querySelector(".gf-titre").textContent = titre || "Modifications non enregistrées";
      const finir = r => {
        if (!question) return;
        question = null;
        voile.remove();
        resoudre(r);
      };
      voile.addEventListener("click", e => {
        const b = e.target.closest("[data-gf]");
        if (b) finir(b.dataset.gf);
        else if (e.target === voile) finir("rester");
      });
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // range le clavier
      document.body.appendChild(voile);
      question = { voile, finir };
      voile.querySelector(".gf-oui").focus({ preventScroll: true });
    });
  }
  document.addEventListener("keydown", e => {
    if (question && e.key === "Escape") { e.stopPropagation(); question.finir("rester"); }
  }, true);

  // Empreinte des cases d'une fenêtre (texte, cases à cocher, listes) : sert à voir si on a touché à quelque chose
  function photo(racine, extra) {
    const champs = racine ? [...racine.querySelectorAll("input, textarea, select")] : [];
    return JSON.stringify([champs.map(c =>
      c.type === "checkbox" || c.type === "radio" ? c.checked : c.type === "file" ? "" : c.value), extra === undefined ? null : extra]);
  }

  // Raccourci pour le cas courant : demander puis appliquer le choix
  //   GardeFiche.quitter(modifie, enregistrer, fermerSans) → true si fermée tout de suite
  function quitter(modifie, enregistrer, fermerSans) {
    if (!modifie) { fermerSans(); return true; }
    demander().then(r => {
      if (r === "enregistrer") enregistrer();
      else if (r === "jeter") fermerSans();
    });
    return false;
  }

  /* ---------- Bandeau « Hors ligne » ----------
     Premier lancement sans réseau (rien en mémoire) : l'appli s'ouvre vide avec ce bandeau,
     au lieu d'un écran blanc. GardeFiche.horsLigne(true) / (false) quand les données arrivent. */
  let bandeau = null;
  function horsLigne(oui) {
    if (!oui) { if (bandeau) { bandeau.remove(); bandeau = null; } return; }
    if (bandeau) return;
    bandeau = document.createElement("div");
    bandeau.className = "pm-voile gf-bandeau";
    bandeau.setAttribute("role", "status");
    bandeau.textContent = "Hors ligne : tes données arriveront au retour du réseau";
    bandeau.style.cssText = "inset:auto 8px 8px 8px;background:var(--pm-fond,Canvas);color:var(--pm-texte,CanvasText);"
      + "font:13px/1.3 var(--pm-police,inherit);padding:8px 12px;border-radius:10px;justify-content:center;"
      + "box-shadow:0 4px 16px rgba(0,0,0,.25);pointer-events:none;text-align:center";
    document.body.appendChild(bandeau);
  }

  window.GardeFiche = { ouvrir, fermer, demander, photo, quitter, horsLigne, ouverte: () => pile.length > 0 || !!question };
})();
