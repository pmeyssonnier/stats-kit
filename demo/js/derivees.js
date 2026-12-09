/* demo/js/derivees.js — COLONNES DÉRIVÉES de la démo (ex. « annee » d'après « mois »).
 *   Calculs (sans état) : colonnesBase(jeu), derivationsValides(liste, base), appliquer(jeu), usages(jeu, nom, libSel?).
 *     Calculées sur chaque ligne du jeu, placées juste après leur colonne source ; refaites à chaque changement (les anciennes sont
 *     d'abord retirées). La source est une colonne des données (pas une autre colonne dérivée).
 *   installer(ctx) → { listeDerivees, retirerDerivee } : fenêtre « Créer une colonne dérivée » et liste de l'onglet Tableau.
 *     ctx (fourni par app.js) : courant(), reanalyser(jeu), garderConfig(jeu), rendu(), message(txt, genre, action), libSelecteur(s).
 * Script CLASSIQUE ; expose window.DemoDerivees ; dépend de StatsKit (esc), DemoSpec.
 */
/* global StatsKit, DemoSpec */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  function colonnesBase(jeu) { var d = jeu.derivesAppliquees || []; return jeu.colonnes.filter(function (c) { return d.indexOf(c) < 0; }); }
  function derivationsValides(liste, base) {
    var noms = [];
    return liste.every(function (d) {
      var ok = !DemoSpec.erreursDerivee(d, base.concat(noms)).length; if (ok) noms.push(d.nom); return ok;
    });
  }
  function appliquerDerivees(jeu) {
    var base = colonnesBase(jeu), anciens = jeu.derivesAppliquees || [];
    if (anciens.length) jeu.lignes.forEach(function (r) { anciens.forEach(function (n) { delete r[n]; }); });
    var cols = base.slice();
    (jeu.derivees || []).forEach(function (d) {
      jeu.lignes.forEach(function (r) { r[d.nom] = DemoSpec.deriver(d.calcul, r[d.source]); });
      var i = cols.indexOf(d.source) + 1;
      while (i < cols.length && (jeu.derivees || []).some(function (x) { return x.nom === cols[i] && x.source === d.source; })) i++;
      cols.splice(i, 0, d.nom);
    });
    jeu.colonnes = cols; jeu.derivesAppliquees = (jeu.derivees || []).map(function (d) { return d.nom; });
  }
  // Une colonne dérivée sert-elle à un KPI, une tuile ou un sélecteur ? (valeur de champ, niveau ou source d'une autre)
  function usagesColonne(jeu, nom, libSel) {
    var cite = function (o) { var trouve = false; JSON.stringify(o, function (k, v) { if (v === nom && k !== 'libelle' && k !== 'titre' && k !== 'sousTitre') trouve = true; return v; }); return trouve; };
    return jeu.kpis.filter(cite).map(function (k) { return 'KPI « ' + k.libelle + ' »'; })
      .concat(jeu.tuiles.filter(cite).map(function (t) { return 'tuile « ' + (t.titre || t.type) + ' »'; }))
      .concat((jeu.selecteurs || []).filter(cite).map(function (x) { return 'sélecteur « ' + (libSel ? libSel(x) : '') + ' »'; }));
  }

  function installer(ctx) {
    var retourDer = null;
    // Colonnes de dates ou de mois : au moins 80 % des valeurs renseignées (sur 500) lisibles comme une date ou une période.
    function echantillon(col) {
      var v = []; ctx.courant().lignes.some(function (r) { var x = r[col]; if (x !== '' && x != null) v.push(x); return v.length >= 500; }); return v;
    }
    function calculsPossibles(col) {
      var v = echantillon(col); if (!v.length) return [];
      // des nombres seuls ne sont des années que s'ils sont peu nombreux (un revenu de 1 961 € n'est pas une année), comme pour le détail
      if (v.every(function (x) { return typeof x === 'number'; }) && new Set(v).size > 60) return [];
      return Object.keys(DemoSpec.DERIVATIONS).filter(function (c) {
        return v.filter(function (x) { return DemoSpec.deriver(c, x) !== ''; }).length >= v.length * 0.8;
      });
    }
    function sourcesDerivee() { return colonnesBase(ctx.courant()).filter(function (c) { return calculsPossibles(c).length; }); }
    function nomPropose(calcul, source) {
      var n = DemoSpec.DERIVATIONS[calcul].nom, cols = ctx.courant().colonnes;
      if (cols.indexOf(n) < 0) return n;
      for (var i = 2, m = n + '_' + source; ; i++, m = n + '_' + source + '_' + i) if (cols.indexOf(m) < 0) return m;
    }
    function derEnCours() { return { nom: $('derNom').value.trim(), source: $('derSource').value, calcul: $('derCalcul').value }; }
    function majDerivee(changeNom) {
      var src = $('derSource').value, possibles = src ? calculsPossibles(src) : [], avant = $('derCalcul').value;
      $('derCalcul').innerHTML = possibles.map(function (c) { return '<option value="' + c + '">' + esc(DemoSpec.DERIVATIONS[c].libelle) + '</option>'; }).join('');
      if (possibles.indexOf(avant) >= 0) $('derCalcul').value = avant;
      if (changeNom && $('derCalcul').value) $('derNom').value = nomPropose($('derCalcul').value, src);
      var d = derEnCours(), err = src ? DemoSpec.erreursDerivee(d, ctx.courant().colonnes) : ['Aucune colonne de dates ou de mois dans ce jeu (ex. « 2025-03 », « 15/03/2025 », « 2025 T1 »).'];
      var etat = $('derEtat'); etat.classList.toggle('erreur', !!err.length);
      if (err.length) etat.textContent = err[0];
      else {
        var vus = new Map();
        ctx.courant().lignes.forEach(function (r) { var x = DemoSpec.deriver(d.calcul, r[d.source]); if (!vus.has(x)) vus.set(x, r[d.source]); });
        var vides = vus.has('') ? ctx.courant().lignes.filter(function (r) { return DemoSpec.deriver(d.calcul, r[d.source]) === ''; }).length : 0;
        var ex = Array.from(vus.keys()).filter(function (x) { return x !== ''; }).slice(0, 3).map(function (x) { return vus.get(x) + ' → ' + x; });
        etat.innerHTML = '<p class="der-apercu">' + esc(ex.join(' · ')) + '</p><p class="der-apercu">' + (vus.size - (vides ? 1 : 0)) + ' valeur(s) différente(s)'
          + (vides ? ' ; ' + vides.toLocaleString('fr-BE') + ' ligne(s) sans valeur lisible : cellule vide' : '') + '.</p>';
      }
      $('derOk').disabled = !!err.length;
    }
    $('btnDerivee').addEventListener('click', function () {
      var src = sourcesDerivee();
      $('derSource').innerHTML = src.length ? src.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('') : '<option value="">(aucune colonne de dates)</option>';
      retourDer = document.activeElement; majDerivee(true); $('dlgDerivee').showModal();
    });
    $('derSource').addEventListener('change', function () { majDerivee(true); });
    $('derCalcul').addEventListener('change', function () { majDerivee(true); });
    $('derNom').addEventListener('input', function () { majDerivee(false); });
    $('dlgDerivee').addEventListener('close', function () {
      if ($('dlgDerivee').returnValue !== 'oui') { if (retourDer && retourDer.isConnected) retourDer.focus(); return; }
      var d = derEnCours(), jeu = ctx.courant();
      if (DemoSpec.erreursDerivee(d, jeu.colonnes).length) return;
      jeu.derivees = (jeu.derivees || []).concat([d]); appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
      ctx.message('Colonne « ' + d.nom + ' » créée (' + DemoSpec.resumeDerivee(d).replace(/^[^=]+= /, '') + ') : elle est proposée dans les tuiles, les KPI et les sélecteurs.', 'ok',
        { libelle: 'Annuler', fn: function () { retirerDerivee(jeu, d.nom, true); } });
      $('btnDerivee').focus();
    });
    function retirerDerivee(jeu, nom, sansAnnuler) {
      var us = usagesColonne(jeu, nom, ctx.libSelecteur);
      if (us.length) { ctx.message('La colonne « ' + nom + ' » sert à : ' + us.join(', ') + '. Retirez-la de ' + (us.length > 1 ? 'ces éléments' : 'cet élément') + ' d’abord.', 'alerte'); return; }
      var avant = jeu.derivees, i = avant.findIndex(function (d) { return d.nom === nom; }); if (i < 0) return;
      jeu.derivees = avant.slice(0, i).concat(avant.slice(i + 1)); appliquerDerivees(jeu);
      ctx.reanalyser(jeu);
      ctx.garderConfig(jeu); ctx.rendu();
      ctx.message('Colonne « ' + nom + ' » supprimée.', 'ok', sansAnnuler ? null : { libelle: 'Annuler', fn: function () {
        jeu.derivees = avant; appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu(); ctx.message('Colonne « ' + nom + ' » rétablie.', 'ok');
      } });
    }
    function listeDerivees() {
      var l = ctx.courant().derivees || [];
      $('listeDerivees').innerHTML = l.map(function (d, i) {
        return '<li title="' + esc(DemoSpec.resumeDerivee(d)) + '">' + esc(d.nom) + ' <span class="g-derivee">← ' + esc(d.source) + '</span>'
          + '<button type="button" class="der-x" data-der="' + i + '" aria-label="Supprimer la colonne dérivée ' + esc(d.nom) + '">✕</button></li>';
      }).join('');
      $('listeDerivees').hidden = !l.length;
    }
    $('listeDerivees').addEventListener('click', function (e) {
      var b = e.target.closest('.der-x'); if (!b) return;
      var d = (ctx.courant().derivees || [])[+b.dataset.der]; if (d) retirerDerivee(ctx.courant(), d.nom);
      var reste = $('listeDerivees').querySelector('.der-x'); (reste || $('btnDerivee')).focus();
    });
    return { listeDerivees: listeDerivees, retirerDerivee: retirerDerivee };
  }

  root.DemoDerivees = { colonnesBase: colonnesBase, derivationsValides: derivationsValides, appliquer: appliquerDerivees, usages: usagesColonne, installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
