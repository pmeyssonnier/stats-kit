/* demo/js/tableau.js — onglet « Tableau » : les lignes du jeu courant dans un tableau triable.
 *   DemoTableau.dessiner(el, jeu, colonnesAnalysees) — en-têtes cliquables (tri croissant / décroissant), genre de chaque colonne
 *   (catégorie, nombre, identifiant…), pages de 500 lignes (« ◀ Précédentes » / « Suivantes ▶ ») : jamais tout le
 *   jeu d'un coup dans la page (200 000 lignes figeraient le navigateur). Tout texte est échappé.
 * Script CLASSIQUE ; expose window.DemoTableau.
 * Dépend de window.StatsKit (échappement HTML : StatsKit.esc).
 */
/* global StatsKit */
(function (root) {
  'use strict';

  var LIMITE = 500;
  var GENRES = { categorie: 'catégorie', nombre: 'nombre', identifiant: 'identifiant', texte: 'texte', vide: 'vide' };
  var esc = StatsKit.esc;   // échappement HTML : celui de la bibliothèque (une seule définition)
  function cmp(a, b) {
    var na = typeof a === 'number', nb = typeof b === 'number';
    if (na && nb) return a - b;
    if (a === '' || a == null) return 1; if (b === '' || b == null) return -1;
    return String(a).localeCompare(String(b), 'fr', { numeric: true });
  }

  function dessiner(el, jeu, analyse) {
    var etat = { col: null, sens: 1, page: 0 };
    var genre = Object.create(null); (analyse || []).forEach(function (c) { genre[c.nom] = c.genre; });
    var derivee = Object.create(null); (jeu.derivees || []).forEach(function (d) { derivee[d.nom] = d; });   // colonnes dérivées : signalées sous leur nom
    function rendu() {
      var lignes = jeu.lignes.slice();
      if (etat.col) lignes.sort(function (a, b) { return etat.sens * cmp(a[etat.col], b[etat.col]); });
      var pages = Math.max(1, Math.ceil(lignes.length / LIMITE));
      etat.page = Math.min(etat.page, pages - 1);
      var debut = etat.page * LIMITE, vues = lignes.slice(debut, debut + LIMITE);
      var tete = jeu.colonnes.map(function (c) {
        var fl = etat.col === c ? (etat.sens > 0 ? ' ▲' : ' ▼') : '';
        var tri = etat.col === c ? (etat.sens > 0 ? 'ascending' : 'descending') : '';
        return '<th scope="col"' + (tri ? ' aria-sort="' + tri + '"' : '') + '><button type="button" data-col="' + esc(c) + '" aria-label="Trier par ' + esc(c) + '">' + esc(c) + fl + '</button>'
          + '<span class="genre g-' + esc(genre[c] || '') + (derivee[c] ? ' g-derivee' : '') + '"'
            + (derivee[c] ? ' title="' + esc(root.DemoSpec ? root.DemoSpec.resumeDerivee(derivee[c]) : '') + '"' : '') + '>'
          + esc((GENRES[genre[c]] || '') + (derivee[c] ? ' · dérivée de ' + derivee[c].source : '')) + '</span></th>';
      }).join('');
      var corps = vues.map(function (r) {
        return '<tr>' + jeu.colonnes.map(function (c) { var v = r[c]; return '<td' + (typeof v === 'number' ? ' class="num"' : '') + '>' + esc(v)
          + '</td>'; }).join('') + '</tr>';
      }).join('');
      el.innerHTML = '<p class="tab-info">' + jeu.lignes.length.toLocaleString('fr-BE') + ' lignes · ' + jeu.colonnes.length + ' colonnes'
        + (pages > 1 ? ' — lignes ' + (debut + 1).toLocaleString('fr-BE') + ' à ' + (debut + vues.length).toLocaleString('fr-BE')
          + ' <span class="pagination"><button type="button" class="lien" data-page="-1"' + (etat.page ? '' : ' disabled') + '>◀ Précédentes</button>'
          + ' <span class="num-page">page ' + (etat.page + 1) + ' / ' + pages + '</span>'
          + ' <button type="button" class="lien" data-page="1"' + (etat.page < pages - 1 ? '' : ' disabled') + '>Suivantes ▶</button></span>' : '') + '</p>'
        + '<div class="tab-defil"><table class="donnees"><thead><tr>' + tete + '</tr></thead><tbody>' + corps + '</tbody></table></div>';
    }
    el.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      // innerHTML refait le tableau : le focus revient au bouton équivalent (même colonne, même sens de page, ou l'autre s'il est grisé)
      if (b.dataset.page) {
        var sens = b.dataset.page; etat.page += Number(sens); rendu();
        var nb = el.querySelector('[data-page="' + sens + '"]:not([disabled])') || el.querySelector('[data-page]:not([disabled])');
        if (nb) nb.focus(); return;
      }
      var c = b.getAttribute('data-col'); if (c == null) return;
      etat.sens = etat.col === c ? -etat.sens : 1; etat.col = c; etat.page = 0; rendu();
      var nc = el.querySelector('button[data-col="' + CSS.escape(c) + '"]'); if (nc) nc.focus();
    };
    rendu();
  }

  root.DemoTableau = { dessiner: dessiner };
})(typeof window !== 'undefined' ? window : globalThis);
