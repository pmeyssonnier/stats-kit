/* demo/js/form-detail.js — DÉTAIL AU CLIC du formulaire de tuile : graphique automatique du détail d'après les données, tuile de
 * détail, et raison pour laquelle un graphique choisi ne peut pas montrer la mesure.
 *   installer(h) → { typeAutoDetail(det, mesure), detailDe(det, mesure, type), obstacleDetail(type, mesure) }
 *     h : { $, src(), ana(), dimPour(champ, top), typeLib(type) } (fournis par formulaire.js)
 * Script CLASSIQUE ; expose window.DemoFormDetail ; dépend de StatsKit (compatible).
 */
/* global StatsKit */
(function (root) {
  'use strict';

  function installer(h) {
    var $ = h.$, src = h.src, ana = h.ana, dimPour = h.dimPour, typeLib = h.typeLib;
    // Détail au clic : la MÊME mesure que la tuile, répartie par la colonne choisie, sur les lignes de l'élément cliqué (ex. le solde
    // naturel d'un mois, par commune — et non le nombre de lignes, une par commune). Treemap pour un comptage ou une somme de valeurs
    // positives ; barres sinon (moyenne, ou somme d'une colonne qui a des négatifs : un treemap n'a pas de surface négative).
    // Graphique du détail : celui choisi (« Graphique du détail »), ou en automatique celui qui convient à la mesure.
    // Automatique = le meilleur graphique d'après les DONNÉES : la colonne du détail (dates ? nombres ? combien de valeurs ?) et la
    // mesure (s'additionne-t-elle ? a-t-elle des valeurs négatives ?).
    //   colonne de dates / mois / années (≥ 4 valeurs)          → lignes   (une évolution)
    //   colonne numérique (âge, revenu… découpés en tranches)    → barres   (tranches dans l'ordre, comme un histogramme)
    //   mesure qui ne s'additionne pas, ou valeurs négatives      → barres   (ni parts ni surfaces possibles)
    //   sinon (parts d'un total) : ≤ 5 valeurs → anneau ; ≤ 25 → treemap ; au-delà → barres (12 premières + « Autres »)
    // Dates : « 2025-01 », « 2025-01-15 », « 15/01/2025 », « 2025 T1 » ; années seules (1900 – 2100) si elles sont peu nombreuses
    // (≤ 60 valeurs : un revenu de 1 961 € n'est pas une année).
    var DATE = /^(\d{4}[-/.]\d{1,2}([-/.]\d{1,2})?|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}[-\s]?(T|Q|S)[1-4])$/i;
    function temporel(champ) {
      var vals = []; src().lignes.some(function (r) { var v = r[champ]; if (v !== '' && v != null) vals.push(String(v).trim()); return vals.length >= 500; });
      var dist = new Set(vals);
      if (dist.size < 4) return false;
      if (vals.every(function (v) { return DATE.test(v); })) return true;
      return dist.size <= 60 && vals.every(function (v) { return /^\d{4}$/.test(v) && +v >= 1900 && +v <= 2100; });
    }
    function typeAutoDetail(det, mesure) {
      var m = mesure || { type: 'compte' }, cm = ana().find(function (c) { return c.nom === m.champ; }) || {},
        cd = ana().find(function (c) { return c.nom === det; }) || {};
      if (det && temporel(det)) return 'lignes';
      var additif = m.type === 'compte' || (m.type === 'somme' && cm.min != null && cm.min >= 0);
      if (cd.genre === 'nombre') return additif ? 'histogramme' : 'barres';   // distribution ; une moyenne par tranche : des barres
      if (!additif) return 'barres';
      var n = cd.distincts || 0;
      return n && n <= 5 ? 'donut' : n <= 25 ? 'treemap' : 'barres';
    }
    function detailDe(det, mesure, type) {
      var t = type && type !== 'auto' ? type : typeAutoDetail(det, mesure);
      var d = { type: t, titre: 'par ' + det, dimension: t === 'histogramme' ? { champ: det } : t === 'lignes' ? dimPour(det, 1000) : dimPour(det, 12) };
      if (mesure) d.mesure = mesure;
      return d;
    }
    // Pourquoi un graphique de détail choisi ne peut pas montrer la mesure (null s'il le peut) : parts d'une moyenne, surfaces négatives.
    function obstacleDetail(type, mesure) {
      var m = mesure || { type: 'compte' }, col = ana().find(function (c) { return c.nom === m.champ; }) || {};
      var parts = type === 'treemap' || type === 'donut' || type === 'barres100';
      var cd = ana().find(function (c) { return c.nom === $('fDetail').value; }) || {};
      if (type === 'histogramme') {
        if (cd.genre !== 'nombre') return 'un histogramme montre la distribution d’une colonne numérique — choisissez « Barres » pour « '
          + $('fDetail').value + ' ».';
        if (!StatsKit.compatible(type, m)
          || (m.type === 'somme' && col.min != null && col.min < 0)) return 'un histogramme additionne les lignes de chaque intervalle ; une '
            + m.type + (m.type === 'somme' ? ' de valeurs négatives' : '') + ' ne s’y prête pas — choisissez « Barres ».';
      }
      if (parts && !StatsKit.compatible(type, m)) return typeLib(type) + ' montre des parts d’un total ; une ' + m.type
        + ' ne s’additionne pas — choisissez « Barres » ou « Lignes ».';
      if (parts && m.type === 'somme' && col.min != null && col.min < 0) return 'la colonne « ' + m.champ + ' » a des valeurs négatives, qu’un '
        + typeLib(type).toLowerCase() + ' ne peut pas dessiner — choisissez « Barres » ou « Lignes ».';
      return null;
    }

    return { typeAutoDetail: typeAutoDetail, detailDe: detailDe, obstacleDetail: obstacleDetail };
  }

  root.DemoFormDetail = { installer: installer };
})(window);
