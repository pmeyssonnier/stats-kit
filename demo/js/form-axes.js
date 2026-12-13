/* demo/js/form-axes.js — RÉGLAGES DES AXES du formulaire de tuile (« Apparence › Réglages des axes ») : axe horizontal, axe des
 * valeurs, axe de droite (barres + ligne) ; titre, unité, décimales, bornes, multiplicateur, espacement des mois.
 *   installer(h) → { majAxes(type), champsAxes(axes, lire) }   ;   h : { $ }
 *     majAxes : réglages visibles selon le type (et l'orientation) ; champsAxes(axes, false) écrit la clé axes d'une tuile dans les
 *     champs, champsAxes(null, true) la lit (undefined si rien n'est réglé).
 * Script CLASSIQUE ; expose window.DemoFormAxes ; dépend de DemoSpec (ORIENTABLES).
 */
/* global DemoSpec */
(function (root) {
  'use strict';

  function installer(h) {
    var $ = h.$;
    var AXES = { x: 'Axe horizontal', y: 'Axe des valeurs', yDroite: 'Axe de droite (ligne)' };
    var REGLAGES_AXE = {
      titre: ['Titre', 'text'], unite: ['Unité (suffixe)', 'text'], decimales: ['Décimales', 'number', 'min="0" max="6" step="1"'],
      min: ['Borne minimale', 'number', 'step="any"'], max: ['Borne maximale', 'number', 'step="any"'],
      multiplicateur: ['Multiplier les valeurs affichées par', 'select'], periode: ['Espacement horizontal', 'select'],
    };
    var formAxes = $('fAxes');
    formAxes.innerHTML = Object.keys(AXES).map(function (axe) {
      var defs = Object.keys(REGLAGES_AXE).map(function (cle) {
        var d = REGLAGES_AXE[cle], select = cle === 'periode'
          ? '<option value="">Catégories</option><option value="mois">Mois (AAAA-MM)</option>'
          : '<option value="">1 (valeur telle quelle)</option><option value="100">100 (fraction vers %)</option>';
        var attr = ' data-axe-reglage="' + cle + '"';
        return '<label>' + d[0] + (d[1] === 'select' ? '<select' + attr + '>' + select + '</select>'
          : '<input' + attr + ' type="' + d[1] + '" ' + (d[2] || '') + ' placeholder="Auto">') + '</label>';
      }).join('');
      return '<fieldset class="infobulle" data-axe="' + axe + '"><legend>' + AXES[axe] + '</legend>' + defs + '</fieldset>';
    }).join('');

    function majAxes(type) {
      var xy = type === 'nuage' || type === 'bulles', temps = ['lignes', 'aires', 'combine'].indexOf(type) >= 0;
      var colonnes = DemoSpec.ORIENTABLES.indexOf(type) >= 0 && ($('fOrient').value || (type === 'histogramme' ? 'verticale' : '')) === 'verticale';
      $('fAxesOptions').hidden = !(xy || temps || colonnes);
      formAxes.querySelectorAll('[data-axe]').forEach(function (el) {
        var axe = el.dataset.axe;
        el.hidden = axe === 'yDroite' ? type !== 'combine' : axe === 'x' && !(xy || temps);
        el.querySelectorAll('[data-axe-reglage]').forEach(function (inp) {
          var cle = inp.dataset.axeReglage;
          inp.closest('label').hidden = cle === 'periode' ? !(axe === 'x' && temps) : axe === 'x' && (temps ? cle !== 'titre' : cle === 'titre');
        });
      });
      // Les titres X/Y d'un nuage ou de bulles se règlent déjà avec la colonne.
      formAxes.querySelector('[data-axe="y"] [data-axe-reglage="titre"]').closest('label').hidden = xy;
    }

    function champsAxes(axes, lire) {
      if (lire && $('fAxesOptions').hidden) return;
      var r = {};
      formAxes.querySelectorAll('[data-axe]').forEach(function (el) {
        var axe = el.dataset.axe, valeurs = {};
        el.querySelectorAll('[data-axe-reglage]').forEach(function (inp) {
          var cle = inp.dataset.axeReglage;
          if (!lire) { var x = axes && axes[axe] ? axes[axe][cle] : null; inp.value = x != null ? x : ''; return; }
          if (el.hidden || inp.closest('label').hidden || !inp.value.trim()) return;
          var v = inp.value.trim();
          valeurs[cle] = ['decimales', 'min', 'max', 'multiplicateur'].indexOf(cle) >= 0 ? Number(v) : v;
        });
        if (Object.keys(valeurs).length) r[axe] = valeurs;
      });
      return Object.keys(r).length ? r : undefined;
    }

    return { majAxes: majAxes, champsAxes: champsAxes };
  }

  root.DemoFormAxes = { installer: installer };
})(window);
