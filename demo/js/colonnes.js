/* demo/js/colonnes.js — COLONNES RETIRÉES du jeu (onglet Tableau, « ☰ Colonnes… »).
 *   DemoColonnes.installer(ctx) → { liste(), ouvrir(), retirer(noms) } :
 *     fenêtre « Colonnes du jeu » : une case par colonne des données (cochée = gardée), recherche, « Tout cocher »,
 *     « Décocher les colonnes vides » ; une colonne utilisée (tuile, KPI, sélecteur, source d'une colonne dérivée, tuile d'un
 *     autre tableau de bord qui lit ce jeu) reste cochée, l'usage est cité. « Appliquer » : jeu.retirees mis à jour (gardé
 *     avec la configuration), message avec « Annuler ».
 *     liste() : puces des colonnes retirées sous les outils du tableau, « ↺ » remet une colonne.
 *   Les valeurs d'une colonne retirée quittent les lignes (DemoDerivees.appliquer, jeu.reserve) : absentes du tableau, des
 *   formulaires, des sélecteurs, de l'analyse et de l'export ; remise, la colonne retrouve ses valeurs et son dictionnaire.
 *   ctx (app.js) : courant(), jeux(), appliquerDerivees(jeu), reanalyser(jeu), garderConfig(jeu), rendu(), message(), libSelecteur(s).
 * Script CLASSIQUE ; expose window.DemoColonnes ; dépend de StatsKit (esc), DemoSpec, DemoDerivees.
 */
/* global StatsKit, DemoSpec, DemoDerivees */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  function vide(v) { return v == null || (typeof v === 'string' && v.trim() === ''); }
  // Pourquoi une colonne ne peut pas être retirée : [] si rien ne s'en sert.
  // tous (facultatif) : tous les jeux, pour compter les tuiles d'autres tableaux de bord qui lisent ce jeu.
  function usages(jeu, c, libSel, tous) {
    return DemoDerivees.usages(jeu, c, libSel, tous).concat((jeu.derivees || []).filter(function (d) { return d.source === c || d.debut === c; })
      .map(function (d) { return 'colonne dérivée « ' + d.nom + ' »'; }));
  }
  function valeurs(jeu, c) { return jeu.reserve && Object.prototype.hasOwnProperty.call(jeu.reserve, c)
    ? jeu.reserve[c] : jeu.lignes.map(function (r) { return r[c]; }); }

  function installer(ctx) {
    var retour = null;
    function appliquer(jeu, ret, texte) {
      var avant = (jeu.retirees || []).slice();
      jeu.retirees = ret; ctx.appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
      ctx.message(texte, 'ok', { libelle: 'Annuler', fn: function () {
        jeu.retirees = avant; ctx.appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
          ctx.message('Colonnes rétablies comme avant.', 'ok');
      } });
    }
    function ouvrir() {
      var j = ctx.courant(), base = DemoDerivees.colonnesBase(j), ret = j.retirees || [];
      $('colListe').innerHTML = base.map(function (c) {
        var v = valeurs(j, c), rempli = v.filter(function (x) { return !vide(x); }).length,
          dist = new Set(v.filter(function (x) { return !vide(x); }).map(String)).size;
        var us = ret.indexOf(c) < 0 ? usages(j, c, ctx.libSelecteur, ctx.jeux()) : [], nom = DemoSpec.nomColonne(j.champs, c);
        return '<li data-col="' + esc(c) + '" data-vide="' + (rempli ? '0' : '1') + '"' + (us.length ? ' class="col-bloquee"' : '') + '><label>'
          + '<input type="checkbox" value="' + esc(c) + '"' + (ret.indexOf(c) < 0 ? ' checked' : '') + (us.length ? ' disabled' : '') + '>'
          + '<span>' + esc(c) + (nom !== c ? ' <span class="col-info">« ' + esc(nom) + ' »</span>' : '') + '</span>'
          + '<span class="col-info">' + (rempli ? dist.toLocaleString('fr-BE') + ' valeur' + (dist > 1 ? 's' : '')
            + (rempli < v.length ? ' · ' + (v.length - rempli).toLocaleString('fr-BE') + ' vide'
              + (v.length - rempli > 1 ? 's' : '') : '') : 'vide') + '</span>'
          + (us.length ? '<span class="col-usage">Utilisée par ' + esc(us.slice(0, 3).join(', ') + (us.length > 3 ? '…' : '')) + '</span>' : '')
            + '</label></li>';
      }).join('');
      $('colCherche').value = ''; etat();
      retour = document.activeElement; $('dlgColonnes').showModal(); $('colCherche').focus();
    }
    function cases() { return Array.from($('colListe').querySelectorAll('input[type="checkbox"]')); }
    function etat() {
      var c = cases(), n = c.filter(function (i) { return !i.checked; }).length;
      $('colEtat').textContent = (c.length - n) + ' colonne' + (c.length - n > 1 ? 's gardées' : ' gardée')
        + (n ? ', ' + n + ' retirée' + (n > 1 ? 's' : '') : '') + '.';
      $('colOk').disabled = n === c.length;   // au moins une colonne
    }
    $('colListe').addEventListener('change', etat);
    $('colCherche').addEventListener('input', function () {
      var q = this.value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      $('colListe').querySelectorAll('li')
        .forEach(function (li) { li.hidden = q && li.textContent.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().indexOf(q) < 0; });
    });
    $('colTout').addEventListener('click', function () { cases().forEach(function (i) { i.checked = true; }); etat(); });
    $('colVides').addEventListener('click',
      function () { cases().forEach(function (i) { if (!i.disabled && i.closest('li').dataset.vide === '1') i.checked = false; }); etat(); });
    $('dlgColonnes').addEventListener('close', function () {
      if ($('dlgColonnes').returnValue === 'oui') {
        var j = ctx.courant(), ret = cases().filter(function (i) { return !i.checked; }).map(function (i) { return i.value; }), avant = j.retirees || [];
        var plus = ret.filter(function (c) { return avant.indexOf(c) < 0; }), moins = avant.filter(function (c) { return ret.indexOf(c) < 0; });
        if (plus.length || moins.length) {
          appliquer(j, ret, (plus.length ? 'Colonne' + (plus.length > 1 ? 's' : '') + ' retirée' + (plus.length > 1 ? 's' : '') + ' : '
            + plus.join(', ') + '. ' : '')
            + (moins.length ? 'Colonne' + (moins.length > 1 ? 's' : '') + ' remise' + (moins.length > 1 ? 's' : '') + ' : ' + moins.join(', ') + '.' : ''));
        }
      }
      if (retour && retour.isConnected) retour.focus();
    });
    $('btnColonnes').addEventListener('click', ouvrir);
    // Puces des colonnes retirées : « ↺ » remet la colonne
    function liste() {
      var r = ctx.courant().retirees || [];
      $('listeRetirees').innerHTML = r.map(function (c) {
        return '<li><span>🚫 ' + esc(c) + '</span><button type="button" class="der-x" data-remettre="' + esc(c) + '" aria-label="Remettre la colonne '
          + esc(c) + '" title="Remettre la colonne">↺</button></li>';
      }).join('');
      $('listeRetirees').hidden = !r.length;
    }
    $('listeRetirees').addEventListener('click', function (e) {
      var b = e.target.closest('[data-remettre]'); if (!b) return;
      var j = ctx.courant(), c = b.dataset.remettre;
      appliquer(j, (j.retirees || []).filter(function (x) { return x !== c; }), 'Colonne « ' + c + ' » remise.');
      $('btnColonnes').focus();
    });
    // Retrait direct (ex. colonne vide signalée par le contrôle de qualité) ; refusé si la colonne sert.
    function retirer(noms) {
      var j = ctx.courant(), bloq = noms.filter(function (c) { return usages(j, c, ctx.libSelecteur, ctx.jeux()).length; });
      if (bloq.length) { ctx.message('« ' + bloq.join(', ') + ' » ne peut pas être retirée : '
        + usages(j, bloq[0], ctx.libSelecteur, ctx.jeux()).join(', ') + '.', 'alerte'); return false; }
      appliquer(j, (j.retirees || []).concat(noms.filter(function (c) { return (j.retirees || []).indexOf(c) < 0; })),
        'Colonne' + (noms.length > 1 ? 's' : '') + ' retirée' + (noms.length > 1 ? 's' : '') + ' : ' + noms.join(', ') + '.');
      return true;
    }
    return { liste: liste, ouvrir: ouvrir, retirer: retirer };
  }

  root.DemoColonnes = { usages: usages, installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
