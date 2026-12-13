/* demo/js/form-champs.js — FABRIQUES des champs du formulaire de tuile (formulaire.js, table CHAMPS) : texte, liste, nombre, colonne,
 * libellé de colonne, et le champ des seuils d'une jauge (« 30 ; 45 » ou « 50 % ; 80 % » + sens des couleurs).
 * Chaque fabrique rend { id, cle, groupe, fusion, vide, lire(tuile, type), ecrire(tuile) } (voir le commentaire de CHAMPS).
 *   installer(h) → { choisirValeur(id, v), texte(id, cle, groupe), choix(id, cle, groupe), nombre(id, cle, groupe), colonne(id, cle, vider),
 *     libAxe(id, cle), SEUILS }   ;   h : { $ }
 * Script CLASSIQUE ; expose window.DemoFormChamps ; aucune dépendance.
 */
/* global  */
(function (root) {
  'use strict';

  function installer(h) {
    var $ = h.$;
    function choisirValeur(id, v) { var el = $(id); if ([].some.call(el.options, function (o) { return o.value === v; })) el.value = v; }
    function texte(id, cle, groupe) {   // texte libre (espaces retirés) ; vide = absent du JSON
      return { id: id, cle: cle, groupe: groupe, fusion: 'valeur', vide: '',
        lire: function (t) { var v = $(id).value.trim(); if (v) t[cle] = v; },
        ecrire: function (t) { $(id).value = t[cle] || ''; } };
    }
    function choix(id, cle, groupe) {   // liste ; « » = absent du JSON ; une valeur hors de la liste laisse le champ tel quel
      return { id: id, cle: cle, groupe: groupe, fusion: 'valeur', vide: '',
        lire: function (t) { if ($(id).value) t[cle] = $(id).value; },
        ecrire: function (t) { choisirValeur(id, t[cle] || ''); } };
    }
    function nombre(id, cle, groupe) {   // nombre (virgule ou point) ; vide = absent du JSON
      return { id: id, cle: cle, groupe: groupe, fusion: 'valeur', vide: '',
        lire: function (t) { var v = String($(id).value).trim().replace(',', '.'); if (v !== '' && isFinite(Number(v))) t[cle] = Number(v); },
        ecrire: function (t) { $(id).value = t[cle] != null ? t[cle] : ''; } };
    }
    // Seuils d'une jauge : « 30 ; 45 » + sens des couleurs → [{ valeur: min, couleur }, { valeur: 30, … }, { valeur: 45, … }] (à partir de
    // chaque valeur, sa couleur). Texte et sens inchangés depuis l'ouverture : les seuils d'origine (couleurs, libellés) sont gardés.
    var ZONES = ['#c62828', '#ef6c00', '#f9a825', '#7cb342', '#2e7d32'];
    function couleursZones(n, inverse) {
      var l = []; for (var i = 0; i < n; i++) l.push(ZONES[n === 1 ? 4 : Math.round(i * 4 / (n - 1))]);
      return inverse ? l.reverse() : l;
    }
    var SEUILS = { id: 'fJSeuils', cle: 'seuils', groupe: 'jauge', fusion: 'valeur',
      vide: function () { var el = $('fJSeuils'); el.value = ''; $('fJSens').value = ''; el.dataset.orig = ''; el.dataset.txt = ''; el.dataset.sens = ''; },
      // « 30 ; 45 » : valeurs ; « 50 % ; 80 % » : parts de l'échelle (utile si le maximum est calculé) ; couleurs choisies sans seuils :
      // zones à 50 % et 80 % ; seuils sans couleurs choisies : rouge → vert.
      lire: function (t) {
        var el = $('fJSeuils'), txt = el.value.trim(), sens = $('fJSens').value; if (!txt && !sens) return;
        if (el.dataset.orig && txt === el.dataset.txt && sens === el.dataset.sens) { t.seuils = JSON.parse(el.dataset.orig); return; }
        if (!txt) txt = '50 % ; 80 %';
        var pct = txt.indexOf('%') >= 0, min = pct ? 0 : t.min != null ? t.min : 0, cle = pct ? 'pourcent' : 'valeur';
        var v = txt.replace(/%/g, ' ').split(/[;\s]+/).filter(Boolean).map(function (x) { return Number(x.replace(',', '.')); })
          .filter(function (x, k, a) { return isFinite(x) && x > min && a.indexOf(x) === k; }).sort(function (a, b) { return a - b; });
        var c = couleursZones(v.length + 1, sens === 'bas'), z = function (x, k) { var o = {}; o[cle] = x; o.couleur = c[k]; return o; };
        t.seuils = [z(min, 0)].concat(v.map(function (x, k) { return z(x, k + 1); }));
      },
      ecrire: function (t) {
        var el = $('fJSeuils'), l = Array.isArray(t.seuils) ? t.seuils : [], min = t.min != null ? t.min : 0;
        el.value = l.filter(function (x) { return x && (x.pourcent != null ? x.pourcent !== 0 : x.valeur !== min); })
          .map(function (x) { return x.pourcent != null ? String(x.pourcent).replace('.', ',') + ' %' : String(x.valeur).replace('.', ','); }).join(' ; ');
        $('fJSens').value = !l.length ? '' : l.length > 1 && l[0].couleur === ZONES[4] ? 'bas' : 'haut';
        el.dataset.orig = l.length ? JSON.stringify(l) : ''; el.dataset.txt = el.value; el.dataset.sens = $('fJSens').value;
      } };
    function colonne(id, cle, vider) {   // colonne { champ } (x, y, latitude…), lue dans la branche de son type ; vider : '' si la tuile n'en a pas
      return { id: id, cle: cle, ecrire: function (t) { if (vider) $(id).value = ''; if (t[cle]) choisirValeur(id, t[cle].champ); } };
    }
    function libAxe(id, cle) {   // libellé d'une colonne { champ, libelle } ; vide = nom de la colonne
      return { id: id, vide: '', ecrire: function (t) { var l = t[cle] ? t[cle].libelle : cle === 'taille' ? t.libelleTaille : null;   // bulles par catégorie : libelleTaille
        $(id).value = typeof l === 'string' ? l : ''; } };
    }

    return { choisirValeur: choisirValeur, texte: texte, choix: choix, nombre: nombre, colonne: colonne, libAxe: libAxe, SEUILS: SEUILS };
  }

  root.DemoFormChamps = { installer: installer };
})(window);
