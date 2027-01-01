/* demo/js/stockage.js — démonstration de StatsKit : jeux IMPORTÉS gardés dans ce navigateur (IndexedDB « statskit-demo »),
 * pour les retrouver après un rechargement de la page. Rien n'est envoyé : tout reste dans le navigateur.
 *   Magasin « jeux »    : { id, n (ordre d'import), nom, renomme, description, config: { tuiles, selecteurs, derivees, champs, retirees, ignorees,
 *                           source } }
 *                         — réécrit à chaque changement (petit).
 *   Magasin « donnees » : { id, colonnes, valeurs: [[valeurs de la colonne 1], …] } — écrit une fois à l'import (colonnes de données
 *                         seulement : les colonnes dérivées sont recalculées, les colonnes retirées gardées avec leurs valeurs).
 * Stockage refusé ou absent (navigation privée, file:// sous certains navigateurs) : lire() rend [], garder() rend false, sans erreur.
 * Script CLASSIQUE : expose DemoStockage.
 */
(function () {
  'use strict';
  var BASE = 'statskit-demo', VERSION = 1, db = null;

  function ouvrir() {
    if (db) return db;
    db = new Promise(function (ok, ko) {
      var req;
      try { req = indexedDB.open(BASE, VERSION); } catch (e) { ko(e); return; }
      req.onupgradeneeded = function () {
        var d = req.result;
        if (!d.objectStoreNames.contains('jeux')) d.createObjectStore('jeux', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('donnees')) d.createObjectStore('donnees', { keyPath: 'id' });
      };
      req.onsuccess = function () { ok(req.result); };
      req.onerror = function () { ko(req.error); };
      req.onblocked = function () { ko(new Error('base bloquée')); };
    });
    db.catch(function () { db = null; });
    return db;
  }
  // Transaction : fn(magasins) ; promesse résolue à la fin de la transaction (valeur rendue par fn, lue à la fin)
  function transaction(noms, mode, fn) {
    return ouvrir().then(function (d) {
      return new Promise(function (ok, ko) {
        var t = d.transaction(noms, mode), m = {}, res;
        noms.forEach(function (n) { m[n] = t.objectStore(n); });
        res = fn(m);
        t.oncomplete = function () { ok(res && 'result' in res ? res.result : res); };
        t.onerror = function () { ko(t.error); };
        t.onabort = function () { ko(t.error || new Error('écriture annulée')); };
      });
    });
  }

  function meta(jeu) {
    return { id: jeu.id, n: jeu.n, nom: jeu.nom, renomme: !!jeu.renomme, lot: jeu.lot || null, description: jeu.description || '',
      config: { tuiles: jeu.tuiles || [], selecteurs: jeu.selecteurs || [], derivees: jeu.derivees || [], champs: jeu.champs || {},
        retirees: jeu.retirees || [], ignorees: jeu.ignorees || [], source: jeu.source || null } };
  }
  // Données d'origine du jeu, par colonne : colonnes de données (dérivées exclues), valeurs des colonnes retirées comprises
  function donnees(jeu) {
    var der = jeu.derivesAppliquees || [], res = jeu.reserve || {};
    var cols = Array.isArray(jeu.colonnesDonnees) ? jeu.colonnesDonnees : jeu.colonnes.filter(function (c) { return der.indexOf(c) < 0; });
    return { id: jeu.id, colonnes: cols.slice(), valeurs: cols.map(function (c) {
      return Object.prototype.hasOwnProperty.call(res, c) ? res[c].slice() : jeu.lignes.map(function (r) { return r[c]; });
    }) };
  }

  // Jeux gardés, dans l'ordre d'import : [{ id, n, nom, renomme, description, config, colonnes, lignes }]. Un jeu incomplet est oublié.
  function lire() {
    return transaction(['jeux', 'donnees'], 'readonly', function (m) {
      var out = { result: null }, rj = m.jeux.getAll(), rd = m.donnees.getAll();
      rd.onsuccess = function () {
        var dd = {}; rd.result.forEach(function (d) { dd[d.id] = d; });
        out.result = (rj.result || []).filter(function (j) { return j && dd[j.id] && j.config; }).sort(function (a, b) { return a.n - b.n; }).map(function (j) {
          var d = dd[j.id], n = d.valeurs.length ? d.valeurs[0].length : 0, lignes = new Array(n);
          for (var i = 0; i < n; i++) { var r = {}; for (var k = 0; k < d.colonnes.length; k++) r[d.colonnes[k]] = d.valeurs[k][i]; lignes[i] = r; }
          return Object.assign({}, j, { colonnes: d.colonnes, lignes: lignes });
        });
      };
      return out;
    }).catch(function () { return []; });
  }
  // avecDonnees : écrit aussi les données (import, ou jeu rétabli après suppression). Rend true si gardé, sinon false.
  function garder(jeu, avecDonnees) {
    var noms = avecDonnees ? ['jeux', 'donnees'] : ['jeux'];
    var m = meta(jeu), d = avecDonnees ? donnees(jeu) : null;
    return transaction(noms, 'readwrite', function (s) {
      if (d) s.donnees.put(d);
      s.jeux.put(m);
    }).then(function () { return true; }, function () { return false; });
  }
  function oublier(id) {
    return transaction(['jeux', 'donnees'], 'readwrite', function (s) { s.jeux.delete(id); s.donnees.delete(id); })
      .then(function () { return true; }, function () { return false; });
  }

  window.DemoStockage = { lire: lire, garder: garder, oublier: oublier };
})();
