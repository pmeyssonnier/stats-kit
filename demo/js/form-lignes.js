/* demo/js/form-lignes.js — LIGNES RÉPÉTÉES du formulaire de tuile : mesures de l'infobulle (tuile et KPI : fInfo, kInfo) et
 * indicateurs ajoutés (KPI à plusieurs mesures : kAutres ; autres mesures d'une table : fAutres) ; ajout, retrait, lecture.
 *   installer(h) → { TYPES_INFO, remplirInfos(boite, liste), lireInfos(boite), remplirIndics(liste, boite?), lireIndics(boite?),
 *     libelleAuto(mesure) }   ;   lire* rend la liste JSON, ou { erreur } si une ligne est incomplète.
 *     h : { $, ana(), options(liste, vide), copie(o), majJson() (formulaire → JSON si la fenêtre est ouverte), selonType() }
 * Script CLASSIQUE ; expose window.DemoFormLignes ; dépend de StatsKit (esc).
 */
/* global StatsKit */
(function (root) {
  'use strict';

  function installer(h) {
    var $ = h.$, ana = h.ana, options = h.options, copie = h.copie, esc = StatsKit.esc;
    var jsonDepuisFormulaire = h.majJson, selonType = h.selonType;
    // ── Infobulle au formulaire (tuile et KPI) : une ligne par mesure { type, champ, valeur?, libelle, decimales? } ────────────
    // Les réglages qu'une ligne n'affiche pas (distinct, …) sont gardés tant que sa mesure et sa colonne ne changent pas.
    var TYPES_INFO = { moyenne: 'Moyenne', somme: 'Somme', mediane: 'Médiane', min: 'Minimum', max: 'Maximum', distinct: 'Valeurs distinctes',
      part: 'Part d’une valeur (%)', compte: 'Nombre de lignes' };
    function ligneInfo(boite, d) {
      d = d || { type: 'moyenne' };
      var cols = ana().filter(function (c) { return c.genre !== 'vide'; }), l = document.createElement('div');
      l.className = 'info-ligne'; l._orig = d;
      l.innerHTML = '<label>Mesure <select data-i="type">' + Object.keys(TYPES_INFO)
        .map(function (k) { return '<option value="' + k + '">' + esc(TYPES_INFO[k]) + '</option>'; }).join('') + '</select></label>'
        + '<label data-i-champ>Colonne <select data-i="champ">' + options(cols, '—') + '</select></label>'
        + '<label data-i-valeur>Valeur comptée <input data-i="valeur" type="text" placeholder="(ex. M)"></label>'
        + '<label>Libellé ({n} = la valeur) <input data-i="libelle" type="text" placeholder="(automatique)"></label>'
        + '<label>Décimales <input data-i="decimales" type="number" min="0" max="6" step="1" placeholder="auto"></label>'
        + '<button type="button" class="tuile-ico" data-info-suppr title="Retirer" aria-label="Retirer cette mesure de l’infobulle">✕</button>';
      var q = function (k) { return l.querySelector('[data-i="' + k + '"]'); };
      if (TYPES_INFO[d.type]) q('type').value = d.type;
      if ([].some.call(q('champ').options, function (o) { return o.value === d.champ; })) q('champ').value = d.champ;
      q('valeur').value = d.valeur != null ? d.valeur : ''; q('libelle').value = typeof d.libelle === 'string' ? d.libelle : '';
      q('decimales').value = d.decimales != null ? d.decimales : '';
      boite.querySelector('.info-lignes').appendChild(l); champsInfo(l);
      return l;
    }
    function champsInfo(l) {   // colonne : sauf « nombre de lignes » ; valeur : pour une part seulement
      var t = l.querySelector('[data-i="type"]').value;
      l.querySelector('[data-i-champ]').hidden = t === 'compte'; l.querySelector('[data-i-valeur]').hidden = t !== 'part';
    }
    function remplirInfos(boite, liste) {
      boite.querySelector('.info-lignes').innerHTML = '';
      (Array.isArray(liste) ? liste : []).forEach(function (d) { ligneInfo(boite, d); });
    }
    // Lignes → liste JSON ; { erreur } si une ligne est incomplète.
    function lireInfos(boite) {
      var l = [], erreur = '';
      [].forEach.call(boite.querySelectorAll('.info-ligne'), function (ligne, k) {
        var q = function (c) { return ligne.querySelector('[data-i="' + c + '"]').value.trim(); }, t = q('type'), champ = q('champ'), o = ligne._orig || {};
        if (t !== 'compte' && !champ) { erreur = erreur || 'Infobulle, ligne ' + (k + 1) + ' : choisissez la colonne.'; return; }
        if (t === 'part' && !q('valeur')) { erreur = erreur || 'Infobulle, ligne ' + (k + 1) + ' : une part (%) demande la valeur comptée (ex. M).'; return; }
        var d = o.type === t && (o.champ || '') === (t === 'compte' ? '' : champ) ? copie(o) : {};
        d.type = t; if (t !== 'compte') d.champ = champ; else delete d.champ;
        if (t === 'part') d.valeur = q('valeur'); else delete d.valeur;
        var dec = q('decimales'); if (dec !== '') d.decimales = Math.max(0, Math.min(6, parseInt(dec, 10) || 0)); else delete d.decimales;
        d.libelle = q('libelle') || (t === 'compte' ? 'Lignes : {n}' : t === 'part' ? 'Part de « ' + d.valeur + ' » : {n} %' : TYPES_INFO[t] + ' de '
          + champ + ' : {n}');
        l.push(d);
      });
      return erreur ? { erreur: erreur } : l;
    }
    ['fInfo', 'kInfo'].forEach(function (id) {
      var boite = $(id), maj = function () { if ($('dlgTuile').open) jsonDepuisFormulaire(); };
      boite.addEventListener('click', function (e) {
        if (e.target.closest('[data-info-ajout]')) { var l = ligneInfo(boite); l.querySelector('[data-i="champ"]').focus(); maj(); }
        var x = e.target.closest('[data-info-suppr]');
        if (x) { x.closest('.info-ligne').remove(); boite.querySelector('[data-info-ajout]').focus(); maj(); }
      });
      boite.addEventListener('change', function (e) { var l = e.target.closest('.info-ligne'); if (l) champsInfo(l); });
    });

    // ── KPI à plusieurs mesures : « Autres indicateurs de la tuile », une ligne par indicateur { libelle, mesure, decimales?, suffixe? }
    // (le 1ᵉʳ indicateur est celui des champs principaux). Couleur, format et réglages d'une ligne qu'elle n'affiche pas : gardés.
    function ligneIndic(d, boite) {
      boite = boite || 'kAutres';
      d = d || { libelle: '', mesure: { type: 'compte' } };
      var m = d.mesure || {}, cols = ana().filter(function (c) { return c.genre !== 'vide'; }), l = document.createElement('div');
      l.className = 'info-ligne indic-ligne'; l._orig = d;
      l.innerHTML = '<label>Libellé <input data-i="libelle" type="text" placeholder="(ex. Panier moyen)"></label>'
        + '<label>Mesure <select data-i="type">'
          + Object.keys(TYPES_INFO).map(function (k) { return '<option value="' + k + '">' + esc(TYPES_INFO[k]) + '</option>'; }).join('') + '</select></label>'
        + '<label data-i-champ>Colonne <select data-i="champ">' + options(cols, '—') + '</select></label>'
        + '<label data-i-valeur>Valeur comptée <input data-i="valeur" type="text" placeholder="(ex. M)"></label>'
        + '<label>Décimales <input data-i="decimales" type="number" min="0" max="6" step="1" placeholder="auto"></label>'
        + '<label>Suffixe <input data-i="suffixe" type="text" placeholder="(ex. %)"></label>'
        + '<button type="button" class="tuile-ico" data-indic-suppr title="Retirer" aria-label="'
          + (boite === 'kAutres' ? 'Retirer cet indicateur de la tuile' : 'Retirer cette mesure de la table') + '">✕</button>';
      var q = function (k) { return l.querySelector('[data-i="' + k + '"]'); };
      q('type').value = TYPES_INFO[m.type] ? m.type : 'compte';
      if ([].some.call(q('champ').options, function (o) { return o.value === m.champ; })) q('champ').value = m.champ;
      q('valeur').value = m.valeur != null ? m.valeur : ''; q('libelle').value = d.libelle || '';
      q('decimales').value = d.decimales != null ? d.decimales : ''; q('suffixe').value = d.suffixe ? d.suffixe.replace(/^ /, '') : '';
      $(boite).querySelector('.info-lignes').appendChild(l); champsInfo(l);
      return l;
    }
    function remplirIndics(liste, boite) {
      boite = boite || 'kAutres';
      $(boite).querySelector('.info-lignes').innerHTML = '';
      (liste || []).forEach(function (d) { ligneIndic(d, boite); });
    }
    function libelleAuto(m) { var t = m.type || 'compte'; return t === 'compte' ? 'Lignes' : t === 'part' ? '% ' + m.valeur : m.champ + ' ('
      + TYPES_INFO[t].toLowerCase() + ')'; }
    function lireIndics(boite) {
      boite = boite || 'kAutres';
      var l = [], erreur = '';
      [].forEach.call($(boite).querySelectorAll('.indic-ligne'), function (ligne, k) {
        var q = function (c) { return ligne.querySelector('[data-i="' + c + '"]').value.trim(); }, t = q('type'), champ = q('champ'),
          o = ligne._orig || {}, om = o.mesure || {};
        var ou = (boite === 'kAutres' ? 'Indicateur ' : 'Mesure ') + (k + 2);
        if (t !== 'compte' && !champ) { erreur = erreur || ou + ' : choisissez la colonne.'; return; }
        if (t === 'part' && !q('valeur')) { erreur = erreur || ou + ' : une part (%) demande la valeur comptée (ex. M).'; return; }
        var d = copie(o), m = om.type === t && (om.champ || '') === (t === 'compte' ? '' : champ) ? copie(om) : {};
        m.type = t; if (t !== 'compte') m.champ = champ; else delete m.champ;
        if (t === 'part') m.valeur = q('valeur'); else delete m.valeur;
        d.mesure = m;
        d.libelle = q('libelle') || libelleAuto(m);
        var dec = q('decimales'); if (dec !== '') d.decimales = Math.max(0, Math.min(6, parseInt(dec, 10) || 0)); else delete d.decimales;
        if (q('suffixe')) d.suffixe = ' ' + q('suffixe'); else delete d.suffixe;
        l.push(d);
      });
      return erreur ? { erreur: erreur } : l;
    }
    ['kAutres', 'fAutres'].forEach(function (id) {   // indicateurs d'un KPI, autres mesures d'une table
      $(id).addEventListener('click', function (e) {
        var maj = function () { selonType(); if ($('dlgTuile').open) jsonDepuisFormulaire(); };
        if (e.target.closest('[data-indic-ajout]')) { var l = ligneIndic(null, id); l.querySelector('[data-i="libelle"]').focus(); maj(); }
        var x = e.target.closest('[data-indic-suppr]');
        if (x) { x.closest('.indic-ligne').remove(); $(id).querySelector('[data-indic-ajout]').focus(); maj(); }
      });
      $(id).addEventListener('change', function (e) { var l = e.target.closest('.indic-ligne'); if (l) champsInfo(l); });
    });

    return { TYPES_INFO: TYPES_INFO, remplirInfos: remplirInfos, lireInfos: lireInfos, remplirIndics: remplirIndics, lireIndics: lireIndics,
      libelleAuto: libelleAuto };
  }

  root.DemoFormLignes = { installer: installer };
})(window);
