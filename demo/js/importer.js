/* demo/js/importer.js — IMPORT et EXPORT des jeux de données (boutons « Importer » et « Exporter » du bandeau).
 *   DemoImport.installer(ctx) → { importer(fichier), garder(jeu, avecDonnees, signaler), recharger(), charges() } :
 *     importer : fichier CSV ou Excel lu par DemoIO (classeur à plusieurs feuilles : fenêtre « Feuilles à importer », un jeu par
 *       feuille ou feuilles réunies) ; jeu ajouté à la liste, choisi, gardé dans le navigateur ; filtre repris du fichier signalé
 *       (« Afficher toutes les lignes »).
 *     garder : jeu importé gardé dans IndexedDB (js/stockage.js) ; un échec à l'import est ajouté au message.
 *     recharger : jeux importés gardés, relus après le démarrage (configuration validée comme celle des jeux livrés).
 *     charges() : vrai une fois les jeux importés relus (une tuile qui lit un jeu absent est alors en erreur, pas en chargement).
 *   Identifiants « imp<n>-<suffixe> » : n = numéro d'ordre (préférences « nImport », jamais redescendu ; ordre des jeux), suffixe
 *   tiré au hasard. Un identifiant n'est donc jamais réattribué, même par deux onglets ouverts en même temps ou après un jeu
 *   supprimé sous une version précédente (identifiants « imp1 »…) : une tuile qui lisait un jeu supprimé reste en erreur au lieu
 *   de lire un autre fichier, et un import n'en écrase pas un autre dans IndexedDB.
 *   ctx (app.js) : courant(), jeux(), jeu(id), masques(), choisir(jeu), rendu(), message(), majSelecteur(), nomPris(nom), nomUnique(nom),
 *     jeuVoulu(), prefs, retenir(cle, val), appliquerDerivees(jeu), tuileGardeeValide(t, jeu), modules.sel.
 * Script CLASSIQUE ; expose window.DemoImport ; dépend de StatsKit (esc), DemoSpec, DemoAuto, DemoIO, DemoDerivees, DemoStockage.
 */
/* global StatsKit, DemoSpec, DemoAuto, DemoIO, DemoDerivees, DemoStockage */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  function installer(ctx) {
    var message = ctx.message, sel = ctx.modules.sel, charges = false;
    var nImport = Number.isInteger(ctx.prefs.nImport) && ctx.prefs.nImport > 0 ? ctx.prefs.nImport : 0;

    // Suffixe aléatoire (8 caractères base 36) des identifiants de jeu et de lot
    function suffixe() {
      var c = root.crypto && root.crypto.getRandomValues
        ? root.crypto.getRandomValues(new Uint32Array(2)) : [Math.random() * 4294967296, Math.random() * 4294967296];
      return Array.prototype.map.call(c, function (x) { return ('000000' + (x >>> 0).toString(36)).slice(-4); }).join('');
    }
    // Jeu importé (résultat de DemoIO.lire / lireFeuilles) : ajouté à la liste et gardé dans le navigateur.
    // Tableau de bord à plusieurs jeux (r.liens : jeux lus par ses tuiles, exportés avec lui) : chaque jeu lié est créé à sa suite
    // (ajouté à `lies`), et les tuiles qui le lisent prennent son identifiant à la place de la référence du classeur (« j2 »…).
    // Jeu importé et ses jeux liés (classeur exporté avec des tuiles qui lisent d'autres jeux) : le jeu principal entre d'abord dans
    // la liste, pour que les noms des jeux liés soient rendus uniques face à lui (nomUnique) ; puis chaque jeu lié, dans l'ordre
    // du fichier ; enfin les tuiles du principal sont repointées des identifiants du fichier (l.ref) vers ceux des jeux créés.
    function nouveauJeu(r, fichier, lot, lies) {
      var jeu = fabriquer(r, fichier, lot), ids = {};
      ctx.jeux().push(jeu);   // dans la liste avant les jeux liés : noms uniques entre eux
      (r.liens || []).forEach(function (l) {
        var a = fabriquer(l.res, fichier, lot, jeu.nom); ids[l.ref] = a.id; ctx.jeux().push(a); if (lies) lies.push(a); });
      jeu.tuiles = jeu.tuiles.map(function (t) { return t.jeu != null && ids[t.jeu] ? Object.assign({}, t, { jeu: ids[t.jeu] }) : t; });
      return jeu;
    }
    // Jeu d'un résultat de lecture (pas encore dans la liste) ; pour : nom du tableau de bord qui lit ce jeu (jeu lié)
    function fabriquer(r, fichier, lot, pour) {
      var prop = r.config ? null : DemoAuto.proposer(r.lignes), id;
      var pris = function (x) { return ctx.jeu(x); };
      ctx.retenir('nImport', ++nImport);
      do id = 'imp' + nImport + '-' + suffixe(); while (pris(id));
      var jeu = { id: id, n: nImport, nom: ctx.nomUnique(r.nomJeu || r.nom + ' (importé)'), renomme: !!r.nomJeu,
        lot: lot || null, description: 'Importé de « ' + fichier.name + ' »'
          + (r.feuille ? ', feuille « ' + r.feuille + ' »' : r.feuilles ? ', feuilles « ' + r.feuilles.join(' », « ') + ' »' : '')
            + (pour ? ' (jeu lu par le tableau de bord « ' + pour + ' »)' : '') + '.',
            lignes: r.lignes, colonnes: r.colonnes,
        // feuille « configuration » présente : elle fait foi, même vide
        tuiles: r.config ? r.tuiles : prop.tuiles, selecteurs: r.config ? r.selecteurs || [] : [],
        derivees: r.config ? r.derivees || [] : [], champs: r.config ? r.champs || {} : {}, ignorees: [], retirees: [],
        // source : celle du classeur exporté, sinon le nom du fichier et la date d'import (modifiable : Tableau › Source et date)
        source: r.config && r.source ? r.source
          : { texte: 'Fichier « ' + fichier.name + ' », importé le ' + new Date().toLocaleDateString('fr-BE', { day: 'numeric', month: 'long', year: 'numeric' }) } };
      ctx.appliquerDerivees(jeu);
      return jeu;
    }
    // Fenêtre « Feuilles à importer » (classeur à plusieurs feuilles de données) → Promise<{ feuilles, reunir } | null>
    function choisirFeuilles(infos, principale) {
      return new Promise(function (ok) {
        var d = $('dlgFeuilles'), retour = document.activeElement;
        $('feuListe').innerHTML = infos.map(function (f) {
          return '<li><label><input type="checkbox" value="' + esc(f.nom) + '"' + (f.nom === principale ? ' checked' : '') + (f.lignes ? '' : ' disabled') + '>'
            + '<span>' + esc(f.nom) + '</span><span class="col-info">' + f.lignes.toLocaleString('fr-BE') + ' ligne' + (f.lignes > 1 ? 's' : '')
              + ' · ' + f.colonnes + ' colonne' + (f.colonnes > 1 ? 's' : '') + '</span></label></li>';
        }).join('');
        var cases = function () { return Array.prototype.slice.call($('feuListe').querySelectorAll('input:not(:disabled)')); };
        var etat = function () {
          var n = cases().filter(function (i) { return i.checked; }).length;
          $('feuMode').disabled = n < 2; $('feuOk').disabled = !n;
          $('feuEtat').textContent = n ? n + ' feuille' + (n > 1 ? 's' : '') + ' cochée' + (n > 1 ? 's' : '') : 'Cochez au moins une feuille.';
        };
        var tout = function (v) { return function () { cases().forEach(function (i) { i.checked = v; }); etat(); }; };
        $('feuTout').onclick = tout(true); $('feuAucune').onclick = tout(false); $('feuListe').onchange = etat;
        d.querySelector('input[name="feuMode"][value="separes"]').checked = true;
        d.returnValue = ''; etat();
        d.addEventListener('close', function fin() {
          d.removeEventListener('close', fin);
          if (retour && retour.isConnected) retour.focus();
          if (d.returnValue !== 'oui') { ok(null); return; }
          ok({ feuilles: cases().filter(function (i) { return i.checked; }).map(function (i) { return i.value; }),
            reunir: d.querySelector('input[name="feuMode"]:checked').value === 'reunir' });
        });
        d.showModal(); (cases().find(function (i) { return i.checked; }) || cases()[0] || $('feuOk')).focus();
      });
    }
    // Sélection reprise du fichier (sélecteurs avec des choix) pour le jeu importé affiché : dite clairement, avec le nombre de lignes
    // affichées, et annulable (« Afficher toutes les lignes »). Même avis pour un import d'une feuille ou de plusieurs.
    function avisFiltre(jeu) {
      var filtres = ctx.courant() === jeu ? sel.actifs() : [];
      if (!filtres.length) return { texte: '', action: null };
      return { texte: ' Filtre repris du fichier (' + filtres.map(function (s) { return sel.nom(s) + ' : ' + sel.resume(s, 3); }).join(' ; ') + ') : '
          + sel.lignesPour(null).length.toLocaleString('fr-BE') + ' lignes affichées sur ' + jeu.lignes.length.toLocaleString('fr-BE') + ' dans « '
            + jeu.nom + ' ».',
        action: { libelle: 'Afficher toutes les lignes',
          fn: function () { if (ctx.courant() !== jeu) ctx.choisir(jeu); sel.toutAfficher();
            message('Filtre retiré : ' + jeu.lignes.length.toLocaleString('fr-BE') + ' lignes affichées.', 'ok'); } } };
    }
    // Jeux lus par le tableau de bord, importés avec lui (classeur exporté d'un tableau de bord à plusieurs jeux)
    function texteLies(lies) {
      return lies.length ? ' Avec ' + (lies.length > 1 ? 'les ' + lies.length + ' jeux lus' : 'le jeu lu') + ' par ses tuiles : '
        + lies.map(function (j) { return '« ' + j.nom + ' » (' + j.lignes.length.toLocaleString('fr-BE') + ' lignes)'; }).join(', ') + '.' : '';
    }
    function importer(fichier) {
      message('Lecture de « ' + fichier.name + ' »…');
      return DemoIO.lireFeuilles(fichier, choisirFeuilles).then(function (liste) {
        if (!liste.length) { message('Import annulé : aucune feuille choisie.'); return; }
        var pleins = liste.filter(function (x) { return x.lignes.length; });
        if (!pleins.length) { message('« ' + fichier.name + ' » ne contient aucune ligne de données.', 'alerte'); return; }
        if (pleins.length > 1) {   // un jeu par feuille : celui de la feuille principale (feuille « configuration ») est affiché, sinon le premier
          var lot = 'lot-' + suffixe(), liesLot = [], crees = pleins.map(function (x) { return nouveauJeu(x, fichier, lot, liesLot); });
          var vu = crees[Math.max(0, pleins.findIndex(function (x) { return x.config; }))];
          ctx.choisir(vu); crees.concat(liesLot).forEach(function (j) { garder(j, true, true); });
          var av = avisFiltre(vu);   // jeu affiché : sa sélection reprise est signalée comme pour une seule feuille, quel que soit l'ordre des feuilles
          message(pleins.reduce(function (t, x) { return t + x.lignes.length; }, 0).toLocaleString('fr-BE') + ' lignes importées en ' + crees.length
            + ' jeux : '
            + crees.map(function (j) { return '« ' + j.nom + ' » (' + j.lignes.length.toLocaleString('fr-BE') + ')'; }).join(', ') + ' ; tuiles '
              + (pleins.some(function (x) { return x.config; })
                ? 'de la feuille « configuration » pour la feuille principale, proposées automatiquement pour les autres' : 'proposées automatiquement') + '. Choisissez le jeu dans la liste ; onglet Tableau : un onglet par feuille.'
            + texteLies(liesLot) + av.texte, av.action ? 'alerte' : 'ok', av.action);
          return;
        }
        var r = pleins[0], lies = [], jeu = nouveauJeu(r, fichier, null, lies);
        ctx.choisir(jeu);
        garder(jeu, true, true); lies.forEach(function (j) { garder(j, true, true); });
        var avis = avisFiltre(jeu);
        message(r.lignes.length.toLocaleString('fr-BE') + ' lignes et ' + r.colonnes.length + ' colonnes importées ; tuiles '
          + (r.config ? 'reprises de la feuille « configuration » (' + r.tuiles.length + ' tuile' + (r.tuiles.length > 1 ? 's' : '')
            + ((r.selecteurs || []).length ? ', ' + r.selecteurs.length + ' sélecteur' + (r.selecteurs.length > 1 ? 's' : '') : '')
              + ((r.derivees || []).length ? ', ' + r.derivees.length + ' colonne' + (r.derivees.length > 1 ? 's dérivées' : ' dérivée') : '')
                + ')' : 'proposées automatiquement') + (r.ignorees ? ' (' + r.ignorees + ' ligne(s) de configuration ignorée(s))' : '') + '.'
          + texteLies(lies) + avis.texte, avis.action ? 'alerte' : 'ok', avis.action);
      }).catch(function (err) { message('Import impossible : ' + (err && err.message ? err.message : err), 'alerte'); });
    }

    // Jeu importé gardé dans le navigateur (IndexedDB) ; avecDonnees : données comprises (import, jeu rétabli). Échec à l'import
    // (place refusée, navigation privée) : signalé, le jeu reste utilisable jusqu'au rechargement.
    function garder(jeu, avecDonnees, signaler) {
      return DemoStockage.garder(jeu, avecDonnees).then(function (ok) {
        if (!ok && signaler && ctx.jeux().indexOf(jeu) >= 0) {
          // ajouté au message (sans textContent +=, qui retirerait son bouton d'action)
          $('message').appendChild(document.createTextNode(' Ce navigateur n’a pas pu garder le jeu : il faudra le réimporter après un rechargement.'));
        }
        return ok;
      });
    }
    // Jeux importés gardés : rechargés après le démarrage (lecture asynchrone), à la suite des jeux livrés. Configuration relue
    // avec la même validation que les jeux livrés ; refusée : tuiles proposées automatiquement.
    function recharger() {
      return DemoStockage.lire().then(function (liste) {
        var jeux = ctx.jeux();
        liste.forEach(function (g) {
          if (jeux.concat(ctx.masques()).some(function (j) { return j.id === g.id; })) return;
          var c = g.config, jeu = { id: g.id, n: g.n, nom: ctx.nomPris(g.nom) ? ctx.nomUnique(g.nom) : g.nom, renomme: g.renomme, lot: g.lot || null,
            description: g.description,
            lignes: g.lignes, colonnes: g.colonnes.slice(), selecteurs: [], derivees: [], champs: {}, ignorees: [], retirees: [] };
          if ((g.n || 0) > nImport) ctx.retenir('nImport', nImport = g.n);
          var okDer = Array.isArray(c.derivees) && DemoDerivees.derivationsValides(c.derivees, jeu.colonnes)
            && Array.isArray(c.retirees) && c.retirees.every(function (x) { return jeu.colonnes.indexOf(x) >= 0
              && !c.derivees.some(function (d) { return d.source === x || d.debut === x; }); });
          if (okDer) { jeu.derivees = c.derivees; jeu.retirees = c.retirees; }
          ctx.appliquerDerivees(jeu);
          var ok = okDer && Array.isArray(c.tuiles) && c.tuiles.every(function (t) { return ctx.tuileGardeeValide(t, jeu); })
            && Array.isArray(c.selecteurs) && c.selecteurs.every(function (x) { return !DemoSpec.erreursSelecteur(x, jeu.colonnes).length; })
            && !DemoSpec.erreursChamps(c.champs, jeu.colonnesDonnees.concat(jeu.derivesAppliquees)).length;
          if (!ok) { jeu.derivees = []; jeu.retirees = []; ctx.appliquerDerivees(jeu); jeu.tuiles = DemoAuto.proposer(jeu.lignes).tuiles; garder(jeu, false); }
          else { jeu.tuiles = c.tuiles; jeu.selecteurs = c.selecteurs; jeu.champs = c.champs || {};
            jeu.source = c.source && !DemoSpec.erreursSourceJeu(c.source, jeu.colonnes).length ? c.source : null;
            jeu.ignorees = Array.isArray(c.ignorees) ? c.ignorees : []; }
          jeux.push(jeu);
          if (ctx.jeuVoulu() === jeu.id) ctx.choisir(jeu);
        });
        charges = true;
        if (liste.length) ctx.majSelecteur();
        ctx.rendu();   // tuiles qui lisent un jeu importé : dessinées maintenant qu'il est là
        return liste.length;
      });
    }

    // Bouton (et non <label for>) : atteignable au clavier, il ouvre le choix du fichier.
    $('btnImport').addEventListener('click', function () { $('fichier').click(); });
    $('fichier').addEventListener('change', function () { var f = this.files[0]; if (f) importer(f); this.value = ''; });
    $('btnXlsx').addEventListener('click', function () {
      var b = this, courant = ctx.courant(); if (!window.XLSX) message('Préparation du module Excel…');
      b.disabled = true;
      DemoIO.exporterXlsx(courant, ctx.jeu).then(function (x) {
        var n = x.lies.length, p = x.perdues;
        message('Export Excel : feuille « donnees » + feuille « configuration » (tuiles et sélecteurs).'
          + (n ? ' Avec ' + (n > 1 ? 'les ' + n + ' jeux lus' : 'le jeu lu') + ' par des tuiles : ' + x.lies.map(function (m) { return '« ' + m + ' »'; }).join(', ')
            + ' (feuilles « donnees_j2 », « configuration_j2 »' + (n > 1 ? '…' : '') + ') ; réimporté, le tableau de bord les retrouve.' : '')
          + (p ? ' ' + p + ' tuile' + (p > 1 ? 's' : '') + ' d’un jeu introuvable non exportée' + (p > 1 ? 's' : '') + '.' : ''), p ? 'alerte' : 'ok');
      })
        .catch(function (err) { message('Export Excel impossible : ' + (err && err.message ? err.message : err), 'alerte'); })
        .then(function () { b.disabled = false; });
    });

    return { importer: importer, garder: garder, recharger: recharger, charges: function () { return charges; } };
  }

  root.DemoImport = { installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
