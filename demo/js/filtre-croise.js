/* demo/js/filtre-croise.js — FILTRAGE CROISÉ de la démo : un clic sur un élément d'une tuile (barre, part d'anneau, zone de carte,
 * case, ligne de table…) filtre toutes les AUTRES tuiles sur ses valeurs ; la tuile cliquée garde toutes ses lignes, l'élément
 * retenu y est marqué, les autres estompés (config « retenus » de StatsKit). Ctrl / ⌘ + clic : ajoute ou retire un élément de la même
 * tuile ; clic sur l'élément seul retenu (ou ✕ de la pastille « Filtre croisé ») : filtre retiré. Un élément se reconnaît à ses
 * lignes : les valeurs de la dimension de la tuile (et de la 2ᵉ : colonnes d'une heatmap / d'un tableau croisé, niveaux d'une table)
 * de ses lignes. Une tuile de détail garde son détail : il s'ouvre sur l'élément cliqué.
 *   installer(ctx) → { champs(conf, t), clic(t, champs, conf, it, e, api), pour(t, src), retenus(t), note(t, src), pastille(), valider(), vider() }
 *     champs : colonnes qui identifient un élément de la tuile ([] : la tuile ne filtre pas les autres) ; clic : à appeler depuis auClic
 *     (rend false : détail refermé, l'élément n'étant plus retenu) ; pour : fonction qui filtre les lignes d'une tuile (null : pas
 *     de filtre) ; retenus : clés marquées dans la tuile source ; note : rappel sous le titre d'une tuile filtrée ; pastille : barre
 *     des filtres ; valider : filtre oublié si sa tuile a disparu ou si le jeu a changé (à chaque rendu).
 *   Réglage d'une tuile : filtreCroise: false → elle ne filtre pas les autres et ne suit pas leurs clics. Le filtre n'est pas gardé
 *   (rechargement, changement de jeu) et ne touche pas l'onglet Tableau.
 *   ctx (fourni par app.js) : courant(), majCroise() (tuiles mises à jour, pastille), apis().
 * Script CLASSIQUE ; expose window.DemoFiltreCroise ; dépend de StatsKit (esc).
 */
/* global StatsKit */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc, SEP = '\u0001';
  // types dont un élément n'est pas une valeur de dimension (flux, points, compte de résultat, jauge d'un seul chiffre)
  var SANS = ['sankey', 'nuage', 'matrice', 'graphe', 'resultat', 'jauge', 'constat'];

  function installer(ctx) {
    var etat = null;   // { tuile, jeu, champs, items: [{ cle, libelle, cles: Set }] }

    function champs(conf, t) {
      if (!conf || (t && t.filtreCroise === false) || SANS.indexOf(conf.type) >= 0) return [];
      var dims = Array.isArray(conf.niveaux) && conf.niveaux.length ? conf.niveaux : [conf.dimension];
      var l = dims.map(function (d) { return d && typeof d.champ === 'string' ? d.champ : null; });
      if ((conf.type === 'heatmap' || conf.type === 'croise') && conf.colonnes && typeof conf.colonnes.champ === 'string') l.push(conf.colonnes.champ);
      return l.every(Boolean) ? l : [];
    }
    function cleLigne(r, ch) { return ch.map(function (c) { return r[c] == null ? '' : String(r[c]); }).join(SEP); }
    function vider() { etat = null; }
    function valider() {
      if (etat && (etat.jeu !== ctx.courant().id || ctx.courant().tuiles.indexOf(etat.tuile) < 0 || etat.tuile.filtreCroise === false)) etat = null;
    }

    // Clic sur un élément de la tuile t : nouveau filtre, élément ajouté / retiré (Ctrl, ⌘), ou filtre retiré. Les autres tuiles sont
    // mises à jour (ctx.majCroise : maj() de chaque bloc) ; la tuile cliquée n'est pas redessinée (légende, tri, détail gardés).
    function clic(t, ch, conf, it, e, api) {
      if (!it || !Array.isArray(it.lignes) || !it.lignes.length) return undefined;   // mois sans donnée… : comportement habituel
      var cles = new Set(it.lignes.map(function (r) { return cleLigne(r, ch); })), item = { cle: String(it.cle), libelle: it.libelle, cles: cles };
      var ici = etat && etat.tuile === t, multi = ici && e && (e.ctrlKey || e.metaKey);
      var deja = ici ? etat.items.findIndex(function (x) { return x.cle === item.cle; }) : -1;
      if (multi) {
        if (deja >= 0) etat.items.splice(deja, 1); else etat.items.push(item);
        if (!etat.items.length) etat = null;
      } else if (ici && deja >= 0 && etat.items.length === 1) etat = null;
      else etat = { tuile: t, jeu: ctx.courant().id, champs: ch, items: [item] };
      ctx.majCroise();
      // détail : celui de l'élément s'il est retenu (le bloc l'ouvre, ou le referme au 2ᵉ clic), sinon refermé
      var garde = etat && etat.tuile === t && etat.items.some(function (x) { return x.cle === item.cle; });
      if (!garde && conf.detail && api) { api.fermerDetail(); return false; }
      return undefined;
    }
    // Filtre des lignes d'une tuile (pas la tuile source ; tuile d'un autre jeu : si elle a toutes les colonnes)
    function pour(t, src) {
      if (!etat || t === etat.tuile || t.filtreCroise === false || !src) return null;
      var ch = etat.champs;
      if (!ch.every(function (c) { return src.colonnes.indexOf(c) >= 0; })) return null;
      var ens = new Set(); etat.items.forEach(function (x) { x.cles.forEach(function (c) { ens.add(c); }); });
      return function (lignes) { return lignes.filter(function (r) { return ens.has(cleLigne(r, ch)); }); };
    }
    function retenus(t) { return etat && etat.tuile === t ? etat.items.map(function (x) { return x.cle; }) : null; }
    function libelles(n) {
      var l = etat.items.map(function (x) { return x.libelle; });
      return l.length <= n ? l.join(', ') : l.slice(0, n - 1).join(', ') + ' + ' + (l.length - n + 1) + ' autres';
    }
    function note(t, src) { return pour(t, src) ? '🔗 ' + (etat.tuile.titre || etat.tuile.type) + ' : ' + libelles(3) : ''; }
    function pastille() {
      var p = $('filtreCroise'); if (!p) return;
      if (!etat) { p.hidden = true; p.innerHTML = ''; return; }
      p.hidden = false;
      p.innerHTML = '<span class="fc-nom">🔗 ' + esc(etat.tuile.titre || etat.tuile.type) + '</span> <span class="fc-val">' + esc(libelles(3)) + '</span>'
        + ' <button type="button" class="fc-x" data-fc-retirer title="Retirer le filtre croisé" aria-label="Retirer le filtre croisé ('
          + esc(etat.tuile.titre || etat.tuile.type) + ' : ' + esc(libelles(6)) + ')">✕</button>';
    }
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-fc-retirer]');
      if (!b) return;
      var t = etat && etat.tuile; etat = null; ctx.majCroise();
      // focus : sur la tuile qui filtrait (sa poignée), la pastille ayant disparu
      var k = t ? ctx.courant().tuiles.indexOf(t) : -1, c = k >= 0 ? document.querySelector('#grille .carte[data-k="' + k + '"] [data-menu-tuile]') : null;
      if (c) c.focus();
    });
    return { champs: champs, clic: clic, pour: pour, retenus: retenus, note: note, pastille: pastille, valider: valider, vider: vider,
      actif: function () { return !!etat; } };
  }

  root.DemoFiltreCroise = { installer: installer };
})(window);
