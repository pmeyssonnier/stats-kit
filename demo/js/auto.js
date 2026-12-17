/* demo/js/auto.js — analyse des colonnes d'un jeu de données QUELCONQUE et proposition automatique de tuiles.
 *   colonnes(lignes)        → [{ nom, genre, distincts, renseignes, numerique, min?, max? }]
 *                              genre : 'categorie' (≤ 30 valeurs), 'nombre' (numérique, plus de 12 valeurs), 'identifiant' (presque une valeur
 *                              par ligne), 'texte' (beaucoup de valeurs répétées), 'vide' (0 ou 1 valeur)
 *   proposer(lignes)        → { tuiles: [tuile JSON] } : indicateurs (tuiles « kpi ») d'abord, puis graphiques (cf. js/spec.js)
 *   classesNombre(min, max) → classes « arrondies » (6 tranches) d'une colonne numérique
 * Script CLASSIQUE ; expose window.DemoAuto.
 */
(function (root) {
  'use strict';

  function vide(v) { return v == null || String(v).trim() === ''; }
  // Même lecture des nombres que StatsKit (« 12,5 », « 1.234,56 », « 1 234 »… ; « 12abc » → null) : une colonne jugée numérique
  // ici est calculée de la même façon dans les tuiles.
  // Un texte à ZÉRO DE TÊTE (« 0470 12 34 56 », « 00123 ») est un code, pas un nombre : l'import CSV le garde en texte, l'analyse aussi.
  function nombre(v) {
    if (typeof v === 'string' && /^[-+]?0\d/.test(v.replace(/[\s\u00a0\u202f]/g, ''))) return null;
    return root.StatsKit.nombre(v);
  }

  function colonnes(lignes) {
    var noms = [];
    lignes.forEach(function (r) { Object.keys(r).forEach(function (k) { if (noms.indexOf(k) < 0) noms.push(k); }); });
    return noms.map(function (nom) {
      var vals = lignes.map(function (r) { return r[nom]; }).filter(function (v) { return !vide(v); });
      var dist = new Set(vals.map(String)), nums = vals.map(nombre).filter(function (n) { return n !== null; });
      // numerique : valeurs (presque) toutes des nombres, quel que soit le genre (latitude à 9 valeurs, population toute différente…)
      var c = { nom: nom, renseignes: vals.length, distincts: dist.size, numerique: nums.length > 0 && nums.length >= vals.length * 0.95 };
      if (dist.size <= 1) c.genre = 'vide';
      // Entiers presque tous différents (n° de dossier, de ménage, NIS…) : un identifiant, pas une grandeur à découper en tranches.
      else if (nums.length === vals.length && vals.length >= 20 && dist.size >= vals.length * 0.95 && nums.every(Number.isInteger)) c.genre = 'identifiant';
      else if (nums.length >= vals.length * 0.95 && dist.size > 12) {
        c.genre = 'nombre'; c.min = Infinity; c.max = -Infinity;   // boucle : Math.min.apply plante au-delà de ~100 000 valeurs
        nums.forEach(function (n) { if (n < c.min) c.min = n; if (n > c.max) c.max = n; });
      } else if (dist.size <= 30) c.genre = 'categorie';
      else if (dist.size >= vals.length * 0.8) c.genre = 'identifiant';
      else c.genre = 'texte';
      return c;
    });
  }

  // 6 tranches de largeur « ronde » (1, 2, 5 × 10ⁿ) couvrant [min, max] ; la dernière est ouverte (« et + »).
  function classesNombre(min, max) {
    var brut = (max - min) / 6 || 1, p = Math.pow(10, Math.floor(Math.log10(brut))),
      pas = [1, 2, 5, 10].map(function (m) { return m * p; }).find(function (x) { return x >= brut; });
    // Bornes calculées par multiplication et arrondies au pas (une addition répétée de 0,1 donnerait 0,30000000000000004).
    // Pas entier : tranches [a, b − 1] (« 0 – 49 », « 50 – 99 ») ; pas décimal : [a, b] — StatsKit en fait [a, b[, b allant à la suivante.
    var dec = Math.max(0, -Math.floor(Math.log10(pas))), rond = function (x) { return Number(x.toFixed(dec)); };
    var debut = rond(Math.floor(min / pas) * pas), entier = pas >= 1 && Number.isInteger(pas), out = [];
    for (var i = 0; out.length < 8; i++) {
      var a = rond(debut + i * pas), b = rond(debut + (i + 1) * pas);
      if (a > max) break;
      out.push([a, entier ? b - 1 : b, b > max ? fmt(a) + ' et +' : fmt(a) + ' – ' + fmt(entier ? b - 1 : b)]);
    }
    out[out.length - 1][1] = null;
    return out;
  }
  function fmt(n) { return Number(n.toFixed(6)).toLocaleString('fr-BE'); }

  function proposer(lignes) {
    if (!lignes.length) return { tuiles: [] };   // rien à compter : ni KPI ni graphique
    var cols = colonnes(lignes);
    var cats = cols.filter(function (c) { return c.genre === 'categorie' || c.genre === 'texte'; });
    var nums = cols.filter(function (c) { return c.genre === 'nombre'; });
    var ids = cols.filter(function (c) { return c.genre === 'identifiant'; });
    var serie = cats.find(function (c) { return c.distincts === 2; });
    var tuiles = [{ type: 'kpi', titre: 'Lignes', mesure: { type: 'compte' } }];
    ids.slice(0, 1).forEach(function (c) { tuiles.push({ type: 'kpi', titre: c.nom + ' distincts', mesure: { type: 'distinct', champ: c.nom } }); });
    nums.slice(0, 3).forEach(function (c) { tuiles.push({ type: 'kpi', titre: c.nom + ' (moyenne)', mesure: { type: 'moyenne', champ: c.nom },
      format: 'decimal' }); });
    if (serie) tuiles.push({ type: 'kpi', titre: '% ' + firstVal(lignes, serie.nom),
      mesure: { type: 'part', champ: serie.nom, valeur: firstVal(lignes, serie.nom) }, suffixe: ' %', decimales: 0 });

    var autresCats = cats.filter(function (c) { return c !== serie; });
    function detailPour(c) {
      var d = cats.find(function (x) { return x !== c && x !== serie && x.genre !== 'vide'; });
      return d ? { type: 'treemap', titre: 'par ' + d.nom, dimension: { champ: d.nom, top: 12, autres: 'Autres' } } : undefined;
    }
    autresCats.slice(0, 5).forEach(function (c) {
      var t = { titre: c.nom, dimension: { champ: c.nom } };
      if (c.distincts > 12) { t.type = 'treemap'; t.dimension.top = 12; t.dimension.autres = 'Autres'; }
      else if (serie) { t.type = 'barres-empilees'; t.series = seriePour(lignes, serie.nom); t.sousTitre = 'par ' + serie.nom; }
      else if (c.distincts <= 6) t.type = 'donut';
      else t.type = 'barres';
      var d = detailPour(c); if (d && t.type !== 'treemap') t.detail = d;
      tuiles.push(t);
    });
    nums.slice(0, 2).forEach(function (c) {   // distribution d'une colonne numérique : histogramme (intervalles automatiques), empilé par série
      var t = { type: 'histogramme', titre: c.nom + ' (distribution)', dimension: { champ: c.nom }, mesure: { type: 'compte' } };
      if (serie) { t.series = seriePour(lignes, serie.nom); t.sousTitre = 'par ' + serie.nom; }
      var d = detailPour(c); if (d) t.detail = d;
      tuiles.push(t);
    });
    var petites = cats.filter(function (c) { return c.distincts <= 10; });
    if (petites.length >= 2) {
      tuiles.push({ type: 'sankey', large: true, titre: petites.slice(0, 3).map(function (c) { return c.nom; }).join(' → '),
        niveaux: petites.slice(0, 3).map(function (c) { return { champ: c.nom }; }) });
    }
    return { tuiles: tuiles };
  }

  function firstVal(lignes, champ) {
    var n = Object.create(null); lignes.forEach(function (r) { if (!vide(r[champ])) n[r[champ]] = (n[r[champ]] || 0) + 1; });
    return Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0];
  }
  var COULEURS_SERIE = ['#1a237e', '#c2185b'];
  // Séries d'une tuile automatique : les deux valeurs de la colonne, et « Non renseigné » (série « autres ») quand des cellules sont
  // vides — sans elle, ces lignes ne seraient dans aucune série : la barre les perdrait, son détail (toutes les lignes) les compterait.
  function seriePour(lignes, champ) {
    var s = { champ: champ, valeurs: valeursSerie(lignes, champ) };
    if (lignes.some(function (r) { return vide(r[champ]); })) s.autres = { libelle: 'Non renseigné', couleur: '#9e9e9e' };
    return s;
  }
  function valeursSerie(lignes, champ) {
    var v = Object.create(null), k = 0;   // sans prototype : une valeur « constructor » ou « toString » reste une valeur
    lignes.forEach(function (r) { var x = r[champ]; if (!vide(x) && !v[x] && k < 2) v[x] = { libelle: String(x), couleur: COULEURS_SERIE[k++] }; });
    return v;
  }

  root.DemoAuto = { colonnes: colonnes, proposer: proposer, classesNombre: classesNombre, nombre: nombre };
})(typeof window !== 'undefined' ? window : globalThis);
