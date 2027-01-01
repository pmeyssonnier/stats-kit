/* demo/js/tuiles.js — ACTIONS SUR LES TUILES de l'onglet Graphiques (grille #grille, menu « ⋯ » #menuTuile).
 *   DemoTuiles.installer(ctx) → { fermerMenu(rendre), deplacer(de, vers) } :
 *     menu « ⋯ » d'une tuile : Plein écran, Modifier, Dupliquer, Image (PNG), Données (CSV), Pleine / Demi-largeur (pas sur
 *       téléphone : une seule colonne, rien ne changerait), Supprimer (après
 *       confirmation) ; sous le bouton (au-dessus s'il n'y a pas la place), flèches ↑ ↓, Début / Fin, Échap, clic à côté.
 *     plein écran : la tuile redessinée sur toute la fenêtre (#plein) ; « Fermer », Échap ou « retour » du téléphone la referment.
 *     poignée ⠿ : glisser (souris, doigt, stylet) ou flèches du clavier pour déplacer la tuile.
 *     Chaque action (suppression, duplication, déplacement) laisse un message avec « Annuler ».
 *   ctx (app.js) : courant(), choisir(jeu), garderConfig(jeu), rendu(), message(), confirmer(titre, texte, ok, fn),
 *     apis() (tuiles dessinées : { api, lignes, conf } par position), modules.form.
 * Script CLASSIQUE ; expose window.DemoTuiles ; dépend de StatsKit et DemoSpec.
 */
/* global DemoSpec, StatsKit */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  function installer(ctx) {
    var message = ctx.message, form = ctx.modules.form;
    function courant() { return ctx.courant(); }
    function rendu() { ctx.rendu(); }
    // Plein écran : la tuile seule, sans filtrage croisé (le clic ouvre le détail comme d'habitude) ; éléments retenus gardés marqués
    function pleinConf(a) { var c = Object.assign({}, a.conf); delete c.auClic; return c; }

    function demanderSuppression(k) {
      var o = courant().tuiles[k]; if (!o) return;
      ctx.confirmer('Supprimer la tuile ?', '« ' + (o.titre || o.type) + ' » sera retirée de la page (« Annuler » dans le message qui suit pour la rétablir).',
        'Supprimer', function () { supprimer(k); });
    }
    // Suppression d'une tuile (graphique ou KPI, après confirmation), avec « Annuler » (retour à sa place).
    function supprimer(k) {
      var jeu = courant(), l = jeu.tuiles, o = l[k]; if (!o) return;
      var nom = 'Tuile « ' + (o.titre || o.type) + ' » supprimée';
      l.splice(k, 1); ctx.garderConfig(jeu); rendu();
      message(nom + '.', 'ok', { libelle: 'Annuler', fn: function () {
        if (courant() !== jeu) ctx.choisir(jeu);
        l.splice(Math.min(k, l.length), 0, o); ctx.garderConfig(jeu); rendu(); message(nom.replace(/supprimée$/, 'rétablie') + '.', 'ok');
      } });
    }

    // Duplication : copie juste après l'original, titre suivi de « (copie) », avec « Annuler ».
    function dupliquer(k) {
      var jeu = courant(), t = jeu.tuiles[k]; if (!t) return;
      var copie = JSON.parse(JSON.stringify(t)); copie.titre = (t.titre || t.type) + ' (copie)';
      jeu.tuiles.splice(k + 1, 0, copie); ctx.garderConfig(jeu); rendu(); focusTuile(k + 1, 'menu-tuile');
      message('Tuile « ' + (t.titre || t.type) + ' » dupliquée.', 'ok', { libelle: 'Annuler', fn: function () {
        if (courant() !== jeu) ctx.choisir(jeu);
        var i = jeu.tuiles.indexOf(copie); if (i >= 0) { jeu.tuiles.splice(i, 1); ctx.garderConfig(jeu); rendu(); } message('Copie retirée.', 'ok');
      } });
    }
    // Déplacement de la tuile `de` à la position `vers` (indices de la liste après retrait), avec « Annuler ».
    function deplacer(de, vers, garderFocus) {
      var jeu = courant(), l = jeu.tuiles; vers = Math.max(0, Math.min(l.length - 1, vers));
      if (de === vers || !l[de]) return;
      var t = l.splice(de, 1)[0]; l.splice(vers, 0, t); ctx.garderConfig(jeu); rendu();
      if (garderFocus) focusTuile(vers, 'deplacer');
      message('Tuile « ' + (t.titre || t.type) + ' » déplacée en position ' + (vers + 1) + ' sur ' + l.length + '.', 'ok',
        { libelle: 'Annuler', fn: function () {
        if (courant() !== jeu) ctx.choisir(jeu);
        var i = l.indexOf(t); if (i >= 0) { l.splice(i, 1); l.splice(de, 0, t); ctx.garderConfig(jeu); rendu(); } message('Déplacement annulé.', 'ok');
      } });
    }
    function focusTuile(k, quoi) { var b = document.querySelector('#grille [data-' + quoi + '="' + k + '"]'); if (b) b.focus(); }
    // Glisser-déposer par la poignée ⠿ (évènements pointeur : souris, doigt et stylet). La tuile survolée montre où la tuile
    // déplacée viendra : avant elle (moitié gauche / haute) ou après (moitié droite / basse).
    var glisse = null;
    function cibleSous(x, y) {
      var el = document.elementFromPoint(x, y), c = el && el.closest('#grille .carte'); if (!c || !glisse || +c.dataset.k === glisse.de) return null;
      // tuile seule sur sa ligne (large, ou grille d'une colonne) : avant = au-dessus, après = au-dessous ; sinon gauche / droite
      var r = c.getBoundingClientRect(), g = $('grille').getBoundingClientRect(), v = r.width > g.width * 0.75,
        apres = v ? y > r.top + r.height / 2 : x > r.left + r.width / 2;
      return { carte: c, k: +c.dataset.k, apres: apres, v: v };
    }
    function marquer(c) {
      document.querySelectorAll('#grille .cible-avant, #grille .cible-apres')
        .forEach(function (e) { e.classList.remove('cible-avant', 'cible-apres', 'cible-v'); });
      if (c) { c.carte.classList.add(c.apres ? 'cible-apres' : 'cible-avant'); c.carte.classList.toggle('cible-v', c.v); }
    }
    $('grille').addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-deplacer]'); if (!b || e.button > 0) return;
      e.preventDefault(); b.setPointerCapture(e.pointerId);
      glisse = { de: +b.dataset.deplacer, x: e.clientX, y: e.clientY, bouge: false, cible: null, carte: b.closest('.carte') };
    });
    $('grille').addEventListener('pointermove', function (e) {
      if (!glisse) return;
      if (!glisse.bouge && Math.abs(e.clientX - glisse.x) + Math.abs(e.clientY - glisse.y) < 6) return;
      glisse.bouge = true; glisse.carte.classList.add('en-deplacement');
      glisse.cible = cibleSous(e.clientX, e.clientY); marquer(glisse.cible);
    });
    function finGlisse(e, annule) {
      if (!glisse) return;
      var g = glisse; glisse = null; marquer(null); g.carte.classList.remove('en-deplacement');
      if (annule || !g.bouge) return;
      var c = cibleSous(e.clientX, e.clientY) || g.cible; if (!c) return;
      var vers = c.k + (c.apres ? 1 : 0); if (vers > g.de) vers--;
      deplacer(g.de, vers, true);
    }
    $('grille').addEventListener('pointerup', function (e) { finGlisse(e, false); });
    $('grille').addEventListener('pointercancel', function (e) { finGlisse(e, true); });
    // Clavier sur la poignée : ← ↑ avant, → ↓ après, Début / Fin : première / dernière place.
    $('grille').addEventListener('keydown', function (e) {
      var b = e.target.closest('[data-deplacer]'); if (!b) return;
      var k = +b.dataset.deplacer, n = courant().tuiles.length;
      var vers = { ArrowLeft: k - 1, ArrowUp: k - 1, ArrowRight: k + 1, ArrowDown: k + 1, Home: 0, End: n - 1 }[e.key];
      if (vers == null) return;
      e.preventDefault(); deplacer(k, vers, true);
    });

    function actionTuile(b) {
      var c = courant();
      if (b.dataset.modifier != null) form.ouvrir(form.genreDe(c.tuiles[+b.dataset.modifier]), +b.dataset.modifier);   // formulaire de son objet
      else if (b.dataset.supprimer != null) demanderSuppression(+b.dataset.supprimer);
      else if (b.dataset.dupliquer != null) dupliquer(+b.dataset.dupliquer);
      else if (b.dataset.png != null) { var p = document.querySelector('#grille .carte[data-k="' + b.dataset.png + '"] .sk-png'); if (p) p.click(); }
      else if (b.dataset.csv != null) csvTuile(+b.dataset.csv);
      else if (b.dataset.largeur != null) largeurTuile(+b.dataset.largeur);
      else if (b.dataset.plein != null) ouvrirPlein(+b.dataset.plein);
      else if (b.dataset.menuTuile != null) ouvrirMenuTuile(b);
    }
    // Données d'une tuile en CSV (« ; », virgule décimale, BOM pour Excel) : ce que montre le graphique (une ligne par catégorie,
    // une colonne par série), ou, pour les tuiles sans catégories (nuage, Gantt, table…), ses lignes filtrées.
    function csvTuile(k) {
      var jeu = courant(), t = jeu.tuiles[k], a = ctx.apis()[k]; if (!t || !a) return;
      // Texte commençant par = + - @ (ou tabulation) : préfixé d'une apostrophe, pour qu'un tableur ne l'exécute pas comme formule
      var cel = function (v) { v = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v).replace(/^[=+\-@\t\r]/, "'$&");
        return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var its = (a.api && a.api.items) || [], lignes, tete;
      if (its.length && its.every(function (i) { return i && i.cle != null && typeof i.valeur === 'number'; })) {
        var ser = a.conf.series && a.conf.series.valeurs, cles = [];
        if (ser) its.forEach(function (i) { Object.keys(i.series || {}).forEach(function (c) { if (cles.indexOf(c) < 0) cles.push(c); }); });
        var dch = (t.dimension || {}).champ, dn = dch && DemoSpec.entreeChamp(DemoSpec.champsDuJeu(jeu), dch);
          tete = [(dn && dn.nom) || dch || 'catégorie'].concat(cles.length ? cles.map(function (c) { return (ser[c] && ser[c].libelle) || c; }) : [])
            .concat(['total']);
        lignes = its.map(function (i) { return [i.libelle != null
          ? i.libelle : i.cle].concat(cles.map(function (c) { return (i.series || {})[c] || 0; })).concat([i.valeur]); });
      } else {
        var cols = jeu.colonnes.slice(); tete = cols;
        lignes = a.lignes.map(function (r) { return cols.map(function (c) { return r[c]; }); });
      }
      var txt = '﻿' + [tete].concat(lignes).map(function (l) { return l.map(cel).join(';'); }).join('\r\n');
      // nom de fichier sûr partout (comme l'image PNG de StatsKit) : sans accents ni ponctuation
      var nomF = String(t.titre || t.type).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60)
        || 'tuile', u = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
      var l = document.createElement('a'); l.href = u; l.download = nomF + '.csv'; document.body.appendChild(l); l.click(); l.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
      message('Données de « ' + (t.titre || t.type) + ' » enregistrées (« ' + nomF + '.csv », ' + lignes.length + ' lignes).', 'ok');
    }
    // Pleine largeur ↔ demi-largeur (comme le champ « Largeur » du formulaire)
    function largeurTuile(k) {
      var t = courant().tuiles[k]; if (!t) return;
      if (t.large) delete t.large; else t.large = true;
      ctx.garderConfig(courant()); rendu();
      var b = document.querySelector('#grille [data-menu-tuile="' + k + '"]'); if (b) b.focus();
    }
    // Plein écran : la tuile REDESSINÉE dans un calque qui couvre la fenêtre (mêmes lignes, même configuration ; mise en page à
    // la taille de l'écran, et non une image agrandie), avec ses rappels de filtre et de jeu ; le reste de la page est inerte.
    // Fermer : bouton, Échap, ou « retour » du téléphone (une entrée d'historique est ajoutée à l'ouverture). Rotation de l'écran ou
    // nouvelle largeur de fenêtre : redessinée à la nouvelle taille.
    // Téléphone tenu droit + graphique nettement plus large que haut (carte du monde, courbes…) : en plus, VRAI plein écran du navigateur et passage en
    // paysage (Android). iPhone (pas de plein écran hors vidéo) et iPad (orientation non verrouillable) refusent : le calque reste seul.
    var plein = null, inertes = [], minuteurPlein = 0, guetteBulle = null;
    function veutPaysage(k) {
      var s = document.querySelector('#grille .carte[data-k="' + k + '"] > .bloc svg.sk-svg'), r = s && s.getBoundingClientRect();
      // nettement plus large que haut (courbes, aires, nuage, bulles, histogramme, carte du monde) ; une jauge n'y gagne rien
      return !!(r && r.height && r.width / r.height >= 1.4 && (courant().tuiles[k] || {}).type !== 'jauge' && $('plein').requestFullscreen && screen.orientation && screen.orientation.lock
        && matchMedia('(pointer: coarse) and (max-width: 760px) and (orientation: portrait)').matches);
    }
    function versPaysage() {
      var el = $('plein'), ouvert = plein;
      el.requestFullscreen({ navigationUI: 'hide' }).then(function () {
        if (plein !== ouvert || document.fullscreenElement !== el) return;
        ouvert.navigateur = true;
        return screen.orientation.lock('landscape');
      }).catch(function () { if (plein === ouvert) { ouvert.sortieVoulue = true; quitterPleinEcranNavigateur(); } });
    }
    function quitterPleinEcranNavigateur() {
      try { screen.orientation.unlock(); } catch (e) { /* rien à déverrouiller */ }
      return document.fullscreenElement ? document.exitFullscreen().catch(function () {}) : Promise.resolve();
    }
    // L'infobulle de StatsKit est posée sur <html> : sous le plein écran du navigateur (couche supérieure), elle serait cachée.
    // On la loge dans le calque tant qu'il est en plein écran (y compris si StatsKit ne la crée qu'ensuite), puis on la rend.
    function logerBulle(dedans) {
      var t = document.getElementById('skTip');
      if (guetteBulle) { guetteBulle.disconnect(); guetteBulle = null; }
      if (dedans) {
        if (t) $('plein').appendChild(t);
        guetteBulle = new MutationObserver(function () { var n = document.getElementById('skTip'); if (n && n.parentNode === document.documentElement) $('plein').appendChild(n); });
        guetteBulle.observe(document.documentElement, { childList: true });
      } else if (t && t.parentNode !== document.documentElement) document.documentElement.appendChild(t);
    }
    document.addEventListener('fullscreenchange', function () {
      var dedans = !!plein && document.fullscreenElement === $('plein');
      logerBulle(dedans);
      // sortie du plein écran par l'utilisateur (retour d'Android, geste) : le calque se referme avec
      if (!dedans && plein && plein.navigateur && !plein.sortieVoulue) fermerPlein(false);
    });
    function dessinerPlein() {
      var a = ctx.apis()[plein.k], b = $('pleinBloc'), src = document.querySelector('#grille .carte[data-k="' + plein.k + '"] > .bloc');
      if (!a) { fermerPlein(true); return; }
      b.innerHTML = ''; b.setAttribute('style', (src && src.getAttribute('style')) || '');
      var kpi = src && src.parentNode.style.getPropertyValue('--sk-kpi'); $('pleinBloc').parentNode.style.setProperty('--sk-kpi', kpi || '');
      b.parentNode.style.maxWidth = '';
      StatsKit.bloc(b, a.lignes, pleinConf(a));
      ajusterHauteurPlein(b, a);
      var tete = b.querySelector('.sk-entete');
      if (tete && src) Array.from(src.querySelectorAll(':scope > .tuile-filtre, :scope > .tuile-source')).reverse()
        .forEach(function (n) { tete.parentNode.insertBefore(n.cloneNode(true), tete.nextSibling); });
      plein.largeur = window.innerWidth;
    }
    // Graphique à proportions fixes (carte, nuage…) plus haut que la fenêtre : on le redessine plus étroit pour qu'il tienne sans défiler.
    // Un graphique dont la hauteur ne dépend pas de la largeur (barres, tableau) n'y gagne rien : on garde alors la pleine largeur.
    function ajusterHauteurPlein(b, a) {
      var corps = b.closest('.plein-corps'), carte = b.parentNode, svg = b.querySelector('svg.sk-svg');
      var px = function (el, p) { return parseFloat(getComputedStyle(el)[p]) || 0; };
      var marge = px(carte, 'paddingTop') + px(carte, 'paddingBottom') + px(corps, 'paddingTop') + px(corps, 'paddingBottom') + 4;
      var trop = b.offsetHeight + marge - corps.clientHeight;
      if (!svg || trop <= 0) return;
      var h = svg.getBoundingClientRect().height, w = carte.offsetWidth;
      if (h - trop < 180) return;
      var avant = b.offsetHeight;
      carte.style.maxWidth = Math.max(320, Math.floor(w * (h - trop) / h)) + 'px';
      b.innerHTML = ''; StatsKit.bloc(b, a.lignes, pleinConf(a));
      if (b.offsetHeight >= avant - 4) { carte.style.maxWidth = ''; b.innerHTML = ''; StatsKit.bloc(b, a.lignes, pleinConf(a)); }
    }
    function ouvrirPlein(k) {
      var t = courant().tuiles[k]; if (!t || !ctx.apis()[k] || plein) return;
      plein = { k: k };
      $('plein').setAttribute('aria-label', 'Plein écran : ' + (t.titre || t.type));
      inertes = Array.from(document.body.children).filter(function (el) { return el.id !== 'plein' && !el.inert && el.tagName !== 'SCRIPT'; });
      inertes.forEach(function (el) { el.inert = true; });
      $('plein').hidden = false; document.documentElement.classList.add('plein-ouvert');
      if (veutPaysage(k)) versPaysage();   // dans le geste (clic du menu) : sinon le navigateur refuse
      dessinerPlein(); $('pleinFermer').focus();
      history.pushState({ skPlein: true }, '');
    }
    function fermerPlein(parHistorique) {
      if (!plein) return;
      if (!parHistorique && history.state && history.state.skPlein) {   // retirer l'entrée d'historique : « popstate » referme
        var ouvert = plein; history.back(); setTimeout(function () { if (plein === ouvert) fermerPlein(true); }, 400); return;
      }
      var k = plein.k, nav = plein.navigateur; plein = null; clearTimeout(minuteurPlein);
      // la sortie du plein écran du navigateur retire le focus : on le rend au « ⋯ » une fois qu'elle est faite
      if (nav || document.fullscreenElement) quitterPleinEcranNavigateur().then(function () { if (!plein) focusTuile(k, 'menu-tuile'); });
      logerBulle(false);
      $('plein').hidden = true; $('pleinBloc').innerHTML = ''; document.documentElement.classList.remove('plein-ouvert');
      inertes.forEach(function (el) { el.inert = false; }); inertes = [];
      focusTuile(k, 'menu-tuile');
    }
    $('pleinFermer').addEventListener('click', function () { fermerPlein(false); });
    window.addEventListener('popstate', function () { if (plein) fermerPlein(true); });
    document.addEventListener('keydown', function (e) { if (plein && e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); fermerPlein(false); } });
    window.addEventListener('resize', function () {
      if (!plein || window.innerWidth === plein.largeur) return;
      clearTimeout(minuteurPlein); minuteurPlein = setTimeout(function () { if (plein) dessinerPlein(); }, 150);
    });
    $('grille').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) actionTuile(b); });
    // Menu « ⋯ » d'une tuile : sous le bouton (au-dessus s'il n'y a pas la place), flèches ↑ ↓, Échap.
    var menuDe = null;
    function fermerMenuTuile(rendre) {
      if (!menuDe) return;
      var b = menuDe; menuDe = null; $('menuTuile').hidden = true; b.setAttribute('aria-expanded', 'false');
      if (rendre && b.isConnected) b.focus();
    }
    function ouvrirMenuTuile(b) {
      if (menuDe === b) { fermerMenuTuile(true); return; }
      fermerMenuTuile(false);
      var k = b.dataset.menuTuile, m = $('menuTuile'), t = courant().tuiles[+k] || {}, nom = t.titre || t.type || '';
      var chiffre = t.type === 'kpi' && !t.dimension && !t.mesures, png = !!document.querySelector('#grille .carte[data-k="' + k + '"] .sk-png');
      // téléphone (grille d'une seule colonne, voir app.css) : « Pleine largeur » ne changerait rien, l'entrée est retirée
      var etroit = window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
      m.setAttribute('aria-label', 'Actions de la tuile « ' + nom + ' »');
      m.innerHTML = (chiffre || !ctx.apis()[+k] ? '' : '<button type="button" role="menuitem" data-plein="' + k
          + '"><span aria-hidden="true">⛶</span> Plein écran</button>')
        + '<button type="button" role="menuitem" data-modifier="' + k + '"><span aria-hidden="true">✏️</span> Modifier</button>'
        + '<button type="button" role="menuitem" data-dupliquer="' + k + '"><span aria-hidden="true">⧉</span> Dupliquer</button>'
        + (png ? '<button type="button" role="menuitem" data-png="' + k + '"><span aria-hidden="true">⬇</span> Image (PNG)</button>' : '')
        + (chiffre || !ctx.apis()[+k] ? '' : '<button type="button" role="menuitem" data-csv="' + k
          + '"><span aria-hidden="true">⬇</span> Données (CSV)</button>')
        + (chiffre || etroit ? '' : '<button type="button" role="menuitem" data-largeur="' + k + '"><span aria-hidden="true">' + (t.large ? '⇥' : '⤢')
          + '</span> ' + (t.large ? 'Demi-largeur' : 'Pleine largeur') + '</button>')
        + '<hr role="separator">'
        + '<button type="button" role="menuitem" data-supprimer="' + k + '" class="menu-suppr"><span aria-hidden="true">✕</span> Supprimer</button>';
      m.hidden = false; menuDe = b; b.setAttribute('aria-expanded', 'true');
      var r = b.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
      m.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.right - mw)) + 'px';
      m.style.top = (r.bottom + mh + 8 <= window.innerHeight ? r.bottom + 4 : Math.max(8, r.top - mh - 4)) + 'px';
      m.querySelector('button').focus();
    }
    $('menuTuile').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var d = menuDe; fermerMenuTuile(false);
      if (d && d.isConnected) d.focus();   // focus sur « ⋯ » : une fenêtre ouverte par l'action (formulaire, confirmation) l'y rendra
      actionTuile(b);
      if (d && d.isConnected && !document.querySelector('dialog[open]') && (b.dataset.png != null || b.dataset.csv != null)) d.focus();
    });
    $('menuTuile').addEventListener('keydown', function (e) {
      var l = Array.from($('menuTuile').querySelectorAll('button')), i = l.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); fermerMenuTuile(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l[e.key === 'Home' ? 0 : l.length - 1].focus(); }
      else if (e.key === 'Tab') fermerMenuTuile(true);   // focus rendu au « ⋯ » : la tabulation repart de la tuile
    });
    document.addEventListener('pointerdown',
      function (e) { if (menuDe && !e.target.closest('#menuTuile') && e.target.closest('[data-menu-tuile]') !== menuDe) fermerMenuTuile(false); });
    window.addEventListener('resize', function () { fermerMenuTuile(false); });
    window.addEventListener('scroll', function () { fermerMenuTuile(false); }, { passive: true });

    return { fermerMenu: fermerMenuTuile, deplacer: deplacer };
  }

  root.DemoTuiles = { installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
