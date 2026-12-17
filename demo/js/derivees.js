/* demo/js/derivees.js — COLONNES DÉRIVÉES de la démo (ex. « annee » d'après « mois », « tranche_age » d'après « age »,
 *   « continent » d'après un code pays).
 *   Calculs (sans état) : colonnesBase(jeu), derivationsValides(liste, base), appliquer(jeu), usages(jeu, nom, libSel?, tous?).
 *     appliquer() retire aussi les colonnes de jeu.retirees (valeurs gardées à part dans jeu.reserve, rétablies si on les remet).
 *     Calculées sur chaque ligne du jeu, placées juste après leur colonne source ; refaites à chaque changement (les anciennes sont
 *     d'abord retirées). La source est une colonne des données (pas une autre colonne dérivée) ; le calcul 'jours' lit aussi la
 *     colonne debut de la même ligne (time to do : jours entre la date de début et celle de la source).
 *   installer(ctx) → { listeDerivees, retirerDerivee } : fenêtre « Créer une colonne dérivée » et liste de l'onglet Tableau.
 *     ctx (fourni par app.js) : courant(), reanalyser(jeu), garderConfig(jeu), rendu(), message(txt, genre, action), libSelecteur(s).
 *   tranchesProposees(nom, valeurs) → { bornes, unite, entiers, debut } : tranches proposées pour une colonne de nombres (âge : 15, 25…
 *     75 ans ; sinon des tranches rondes, 8 au plus).
 * Script CLASSIQUE ; expose window.DemoDerivees ; dépend de StatsKit (esc), DemoSpec, DemoAuto (classesNombre), DemoPays.
 */
/* global StatsKit, DemoSpec, DemoAuto, DemoPays */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  // Colonnes des DONNÉES (sans les dérivées), retirées comprises : relevées au premier calcul.
  function colonnesBase(jeu) {
    if (Array.isArray(jeu.colonnesDonnees)) return jeu.colonnesDonnees;
    var d = jeu.derivesAppliquees || []; return jeu.colonnes.filter(function (c) { return d.indexOf(c) < 0; });
  }
  function derivationsValides(liste, base) {
    var noms = [];
    return liste.every(function (d) {
      var ok = !DemoSpec.erreursDerivee(d, base.concat(noms)).length; if (ok) noms.push(d.nom); return ok;
    });
  }
  // Colonnes retirées (jeu.retirees) : leurs valeurs quittent les lignes (rangées à part, jeu.reserve, pour les rétablir) ; elles
  // disparaissent du tableau, des formulaires, des sélecteurs, de l'analyse et de l'export.
  function appliquerDerivees(jeu) {
    var base = colonnesBase(jeu), anciens = jeu.derivesAppliquees || [];
    jeu.colonnesDonnees = base;
    if (anciens.length) jeu.lignes.forEach(function (r) { anciens.forEach(function (n) { delete r[n]; }); });
    var ret = (jeu.retirees || []).filter(function (c) { return base.indexOf(c) >= 0; }), res = jeu.reserve || (jeu.reserve = {});
    Object.keys(res).forEach(function (c) {
      if (ret.indexOf(c) >= 0) return;
      var v = res[c]; jeu.lignes.forEach(function (r, i) { r[c] = v[i]; }); delete res[c];
    });
    ret.forEach(function (c) {
      if (Object.prototype.hasOwnProperty.call(res, c)) return;
      res[c] = jeu.lignes.map(function (r) { return r[c]; }); jeu.lignes.forEach(function (r) { delete r[c]; });
    });
    var cols = base.filter(function (c) { return ret.indexOf(c) < 0; });
    (jeu.derivees || []).forEach(function (d) {
      jeu.lignes.forEach(function (r) { r[d.nom] = DemoSpec.deriver(d.calcul, r[d.source], d, r); });
      var i = cols.indexOf(d.source) + 1;
      while (i < cols.length && (jeu.derivees || []).some(function (x) { return x.nom === cols[i] && x.source === d.source; })) i++;
      cols.splice(i, 0, d.nom);
    });
    jeu.colonnes = cols; jeu.derivesAppliquees = (jeu.derivees || []).map(function (d) { return d.nom; });
  }
  // Une colonne sert-elle à une tuile (KPI compris) ou un sélecteur ? (valeur de champ, niveau ou source d'une autre)
  // tous (facultatif) : tous les jeux ; les tuiles des AUTRES tableaux de bord qui lisent ce jeu (t.jeu) comptent aussi.
  function usagesColonne(jeu, nom, libSel, tous) {
    var cite = function (o) { var trouve = false;
      JSON.stringify(o, function (k, v) { if (v === nom && k !== 'libelle' && k !== 'titre' && k !== 'sousTitre' && !(k === 'valeur' && this && this.champ != null)) trouve = true; return v; }); return trouve; };
    var lib = function (t) { return (t.type === 'kpi' ? 'KPI « ' : 'tuile « ') + (t.titre || t.type) + ' »'; };
    return jeu.tuiles.filter(function (t) { return (t.jeu == null || t.jeu === jeu.id) && cite(t); }).map(lib)
      .concat((jeu.selecteurs || []).filter(cite).map(function (x) { return 'sélecteur « ' + (libSel ? libSel(x) : '') + ' »'; }))
      .concat((tous || []).filter(function (h) { return h !== jeu; }).reduce(function (acc, h) {
        return acc.concat((h.tuiles || []).filter(function (t) { return t && t.jeu === jeu.id && cite(t); })
          .map(function (t) { return lib(t) + ' du tableau de bord « ' + h.nom + ' »'; }));
      }, []));
  }

  // Tranches proposées pour une colonne de nombres : un âge (0 à 120 ans, nombres entiers) en tranches de 10 ans de 15 à 75 ;
  // sinon des tranches rondes (DemoAuto.classesNombre, 8 au plus).
  var AGE = /^(age|âge|age_|âge_)|(^|_)(age|âge)$/i;
  function tranchesProposees(nom, valeurs) {
    var n = valeurs.map(DemoSpec.nombre).filter(function (x) { return x != null; });
    if (!n.length) return null;
    var mn = Math.min.apply(null, n), mx = Math.max.apply(null, n), entiers = n.every(Number.isInteger);
    if (AGE.test(nom) && entiers && mn >= 0 && mx <= 120) return { bornes: [15, 25, 35, 45, 55, 65, 75], unite: 'ans', entiers: true, debut: 0 };
    var cl = DemoAuto.classesNombre(mn, mx);
    return { bornes: cl.slice(1).map(function (c) { return c[0]; }), unite: '', entiers: entiers, debut: cl[0][0] };
  }

  function installer(ctx) {
    var retourDer = null, enEdition = null;   // enEdition : rang de la colonne dérivée modifiée (✏️), null pour une création
    // Colonnes de dates ou de mois : au moins 80 % des valeurs renseignées (sur 500) lisibles comme une date ou une période.
    function echantillon(col) {
      var v = []; ctx.courant().lignes.some(function (r) { var x = r[col]; if (x !== '' && x != null) v.push(x); return v.length >= 500; }); return v;
    }
    // Colonnes de dates au jour près (80 % des valeurs renseignées) : sources et débuts possibles du calcul 'jours'
    function datesJour(col) {
      var v = echantillon(col); return v.length > 0 && v.filter(function (x) { return DemoSpec.jourDe(x) != null; }).length >= v.length * 0.8;
    }
    function debutsPossibles(src) { return colonnesBase(ctx.courant()).filter(function (c) { return c !== src && datesJour(c); }); }
    function calculsPossibles(col) {
      var v = echantillon(col); if (!v.length) return [];
      var nombres = v.filter(function (x) { return DemoSpec.nombre(x) != null; }).length >= v.length * 0.8, distincts = new Set(v.map(String)).size;
      var pays = root.DemoPays ? DemoPays.reconnaitre(v) : null;
      return Object.keys(DemoSpec.DERIVATIONS).filter(function (c) {
        var fam = DemoSpec.DERIVATIONS[c].famille;
        if (fam === 'nombre') return nombres && distincts >= 3 && !pays;
        if (fam === 'pays') return !!pays && !(c === 'pays' && pays === 'nom');   // des noms de pays : pas de « nom du pays »
        if (fam === 'jours') return datesJour(col) && debutsPossibles(col).length > 0;   // une autre colonne de dates pour le début
        // des nombres seuls ne sont des années que s'ils sont peu nombreux (un revenu de 1 961 € n'est pas une année), comme pour le détail
        if (v.every(function (x) { return typeof x === 'number'; }) && distincts > 60) return false;
        return v.filter(function (x) { return DemoSpec.deriver(c, x) !== ''; }).length >= v.length * 0.8;
      });
    }
    function sourcesDerivee() { return colonnesBase(ctx.courant()).filter(function (c) { return calculsPossibles(c).length; }); }
    function nomPropose(calcul, source) {
      var n = DemoSpec.DERIVATIONS[calcul].nom, cols = ctx.courant().colonnes;
      if (cols.indexOf(n) < 0) return n;
      for (var i = 2, m = n + '_' + source; ; i++, m = n + '_' + source + '_' + i) if (cols.indexOf(m) < 0) return m;
    }
    // Tranches : bornes saisies (« 15 ; 25 ; 35 », décimales avec une virgule) et unité ; entiers ou non d'après la colonne source.
    function lireBornes(txt) {
      var b = String(txt || '').split(/[;\s]+/).filter(Boolean).map(function (x) { return DemoSpec.nombre(x); });
      return b.length && b.every(function (x) { return x != null; }) ? b : null;
    }
    function derEnCours() {
      var d = { nom: $('derNom').value.trim(), source: $('derSource').value, calcul: $('derCalcul').value };
      if (d.calcul === 'tranches') {
        var b = lireBornes($('derBornes').value), v = echantillon(d.source).map(DemoSpec.nombre).filter(function (x) { return x != null; });
        d.classes = b ? DemoSpec.classesDepuisBornes(b, v.length ? Math.min.apply(null, v) : null, v.every(Number.isInteger), $('derUnite').value) : null;
      }
      if (d.calcul === 'jours') d.debut = $('derDebut').value;
      return d;
    }
    function majDerivee(changeNom) {
      var src = $('derSource').value, possibles = src ? calculsPossibles(src) : [], avant = $('derCalcul').value;
      $('derCalcul').innerHTML = possibles.map(function (c) { return '<option value="' + c + '">' + esc(DemoSpec.DERIVATIONS[c].libelle)
        + '</option>'; }).join('');
      if (possibles.indexOf(avant) >= 0) $('derCalcul').value = avant;
      var tr = $('derCalcul').value === 'tranches', jr = $('derCalcul').value === 'jours';
      $('derTranches').hidden = !tr; $('derJours').hidden = !jr;
      if (jr) {   // date de début : une autre colonne de dates (« debut », « periode_debut »… proposée d'abord)
        var debs = debutsPossibles(src), avantDeb = $('derDebut').value;
        $('derDebut').innerHTML = debs.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
        if (debs.indexOf(avantDeb) >= 0) $('derDebut').value = avantDeb;
        else { var deb = debs.filter(function (c) { return /d[ée]but|start|begin/i.test(c); })[0]; if (deb) $('derDebut').value = deb; }
      }
      if (changeNom && tr) {   // source ou calcul changé : tranches proposées pour cette colonne
        var p = tranchesProposees(src, echantillon(src));
        $('derBornes').value = p ? p.bornes.map(function (x) { return x.toLocaleString('fr-BE'); }).join(' ; ') : ''; $('derUnite').value = p ? p.unite : '';
      }
      if (changeNom && $('derCalcul').value) $('derNom').value = tr ? nomPropose('tranches', src)
        .replace(/^tranche$/, 'tranche_' + src) : nomPropose($('derCalcul').value, src);
      var d = derEnCours(), err = src
        ? DemoSpec.erreursDerivee(d, colonnesLibres()) : ['Aucune colonne de dates, de nombres ou de pays dans ce jeu (ex. « 2025-03 », un âge, un code pays « BEL »).'];
      if (tr && !err.length && !d.classes) err = ['Bornes illisibles : des nombres séparés par « ; » (ex. 15 ; 25 ; 35).'];
      var etat = $('derEtat'); etat.classList.toggle('erreur', !!err.length);
      if (err.length) etat.textContent = err[0];
      else {
        var vus = new Map();
        var deJours = d.calcul === 'jours', ent = function (r) { return deJours ? r[d.debut] + ' → ' + r[d.source] : r[d.source]; };
        ctx.courant().lignes.forEach(function (r) { var x = DemoSpec.deriver(d.calcul, r[d.source], d, r); if (!vus.has(x)) vus.set(x, ent(r)); });
        var vides = vus.has('') ? ctx.courant().lignes.filter(function (r) { return DemoSpec.deriver(d.calcul, r[d.source], d, r) === ''; }).length : 0;
        var ex = Array.from(vus.keys()).filter(function (x) { return x !== ''; }).slice(0, 3).map(function (x) {
          return vus.get(x) + ' → ' + x + (deJours ? ' j' : ''); });
        etat.innerHTML = '<p class="der-apercu">' + esc(ex.join(' · ')) + '</p><p class="der-apercu">' + (vus.size - (vides ? 1 : 0))
          + ' valeur(s) différente(s)'
          + (vides ? ' ; ' + vides.toLocaleString('fr-BE') + ' ligne(s) sans valeur lisible' + (deJours ? ' ou terminée(s) avant le début' : '')
            + ' : cellule vide' : '') + '.'
          + (deJours ? ' Pour le time to do des seuls ménages réalisés : une tuile KPI « moyenne » de cette colonne, filtrée (ex. realise = 1).' : '')
          + '</p>';
      }
      $('derOk').disabled = !!err.length;
    }
    // Colonnes du jeu pour le contrôle du nom : en modification, sans la colonne modifiée elle-même
    function colonnesLibres() {
      var d = enEdition == null ? null : (ctx.courant().derivees || [])[enEdition];
      return ctx.courant().colonnes.filter(function (c) { return !d || c !== d.nom; });
    }
    function sources(garder) {
      var src = sourcesDerivee(); if (garder && src.indexOf(garder) < 0) src.unshift(garder);
      $('derSource').innerHTML = src.length ? src.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; })
        .join('') : '<option value="">(aucune colonne utilisable)</option>';
    }
    function ouvrirDerivee(i) {
      var d = i == null ? null : (ctx.courant().derivees || [])[i];
      enEdition = d ? i : null; retourDer = document.activeElement;
      $('derTitre').textContent = d ? 'Modifier la colonne « ' + d.nom + ' »' : 'Créer une colonne dérivée';
      $('derOk').textContent = d ? 'Enregistrer' : 'Créer';
      sources(d && d.source);
      if (!d) majDerivee(true);
      else {   // fenêtre pré-remplie : source, calcul, bornes et unité des tranches, nom
        $('derSource').value = d.source;
        $('derCalcul').innerHTML = '<option value="' + esc(d.calcul) + '"></option>'; $('derCalcul').value = d.calcul;
        var cl = Array.isArray(d.classes) ? d.classes : [], der = cl.length ? String(cl[cl.length - 1][2] || '') : '',
          u = /^[-\d\s.,\u202f\u00a0]+(.*?) et \+$/.exec(der);
        $('derBornes').value = cl.filter(function (c) { return c[0] != null; }).map(function (c) { return Number(c[0]).toLocaleString('fr-BE'); }).join(' ; ');
        $('derUnite').value = u ? u[1].trim() : '';
        if (d.calcul === 'jours') $('derDebut').innerHTML = '<option value="' + esc(d.debut) + '">' + esc(d.debut) + '</option>';
        majDerivee(false); $('derNom').value = d.nom; majDerivee(false);
      }
      $('dlgDerivee').showModal();
    }
    $('btnDerivee').addEventListener('click', function () { ouvrirDerivee(null); });
    $('derSource').addEventListener('change', function () { majDerivee(true); });
    $('derCalcul').addEventListener('change', function () { majDerivee(true); });
    $('derNom').addEventListener('input', function () { majDerivee(false); });
    $('derBornes').addEventListener('input', function () { majDerivee(false); });
    $('derUnite').addEventListener('input', function () { majDerivee(false); });
    $('derDebut').addEventListener('change', function () { majDerivee(false); });
    $('dlgDerivee').addEventListener('close', function () {
      if ($('dlgDerivee').returnValue !== 'oui') { if (retourDer && retourDer.isConnected) retourDer.focus(); return; }
      var d = derEnCours(), jeu = ctx.courant();
      if (DemoSpec.erreursDerivee(d, colonnesLibres()).length) return;
      if (enEdition != null) { modifierDerivee(jeu, enEdition, d); return; }
      jeu.derivees = (jeu.derivees || []).concat([d]); appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
      ctx.message('Colonne « ' + d.nom + ' » créée (' + DemoSpec.resumeDerivee(d).replace(/^[^=]+= /, '')
        + ') : elle est proposée dans les tuiles (graphiques et KPI) et les sélecteurs.', 'ok',
        { libelle: 'Annuler', fn: function () { retirerDerivee(jeu, d.nom, true); } });
      $('btnDerivee').focus();
    });
    // Modification (✏️) : la colonne est recalculée ; renommée, ses réglages du dictionnaire suivent, mais pas si une tuile, un sélecteur
    // ou une autre colonne dérivée l'utilise sous son ancien nom.
    function modifierDerivee(jeu, i, d) {
      var avant = jeu.derivees, champsAvant = jeu.champs, ancien = avant[i], renomme = ancien.nom !== d.nom;
      var us = renomme ? usagesColonne(jeu, ancien.nom, ctx.libSelecteur, ctx.jeux()) : [];
      if (us.length) { ctx.message('« ' + ancien.nom + ' » sert à : ' + us.join(', ') + '. Gardez son nom, ou retirez-la de '
        + (us.length > 1 ? 'ces éléments' : 'cet élément') + ' d’abord.', 'alerte'); return; }
      jeu.derivees = avant.slice(); jeu.derivees[i] = d;
      if (renomme && jeu.champs && Object.prototype.hasOwnProperty.call(jeu.champs, ancien.nom)) {
        jeu.champs = Object.assign({}, jeu.champs); jeu.champs[d.nom] = jeu.champs[ancien.nom]; delete jeu.champs[ancien.nom];
      }
      appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
      ctx.message('Colonne « ' + d.nom + ' » modifiée (' + DemoSpec.resumeDerivee(d).replace(/^[^=]+= /, '') + ').', 'ok',
        { libelle: 'Annuler', fn: function () {
        jeu.derivees = avant; jeu.champs = champsAvant; appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
          ctx.message('Modification annulée.', 'ok');
      } });
      var b = $('listeDerivees').querySelector('[data-der-mod="' + i + '"]'); if (b) b.focus();
    }
    function retirerDerivee(jeu, nom, sansAnnuler) {
      var us = usagesColonne(jeu, nom, ctx.libSelecteur, ctx.jeux());
      if (us.length) { ctx.message('La colonne « ' + nom + ' » sert à : ' + us.join(', ') + '. Retirez-la de '
        + (us.length > 1 ? 'ces éléments' : 'cet élément') + ' d’abord.', 'alerte'); return; }
      var avant = jeu.derivees, i = avant.findIndex(function (d) { return d.nom === nom; }); if (i < 0) return;
      var champsAvant = jeu.champs;   // ses réglages du dictionnaire partent avec elle (rendus par « Annuler »)
      if (jeu.champs && Object.prototype.hasOwnProperty.call(jeu.champs, nom)) { jeu.champs = Object.assign({}, jeu.champs); delete jeu.champs[nom]; }
      jeu.derivees = avant.slice(0, i).concat(avant.slice(i + 1)); appliquerDerivees(jeu);
      ctx.reanalyser(jeu);
      ctx.garderConfig(jeu); ctx.rendu();
      ctx.message('Colonne « ' + nom + ' » supprimée.', 'ok', sansAnnuler ? null : { libelle: 'Annuler', fn: function () {
        jeu.derivees = avant; jeu.champs = champsAvant; appliquerDerivees(jeu); ctx.reanalyser(jeu); ctx.garderConfig(jeu); ctx.rendu();
          ctx.message('Colonne « ' + nom + ' » rétablie.', 'ok');
      } });
    }
    // Une carte par colonne dérivée : nom, calcul et valeurs (ex. « age → 0 – 14 ans, 15 – 24 ans… »), ✏️ modifier, ✕ supprimer
    function apercu(d) {
      if (d.calcul === 'jours') return d.debut + ' → ' + d.source + ' : jours (time to do)';
      if (d.calcul === 'tranches' && Array.isArray(d.classes)) return d.source + ' → ' + d.classes.map(function (c) { return c[2]; }).join(', ');
      return d.source + ' → ' + ((DemoSpec.DERIVATIONS[d.calcul] || {}).libelle || d.calcul).replace(/ \(.*\)$/, '').toLowerCase();
    }
    function listeDerivees() {
      var l = ctx.courant().derivees || [];
      $('listeDerivees').innerHTML = l.length ? l.map(function (d, i) {
        return '<li class="outil-carte" title="' + esc(DemoSpec.resumeDerivee(d)) + '"><strong>' + esc(d.nom) + '</strong><small>' + esc(apercu(d)) + '</small>'
          + '<button type="button" class="tuile-ico" data-der-mod="' + i + '" title="Modifier" aria-label="Modifier la colonne dérivée ' + esc(d.nom)
            + '">✏️</button>'
          + '<button type="button" class="tuile-ico der-x" data-der="' + i + '" title="Supprimer" aria-label="Supprimer la colonne dérivée '
            + esc(d.nom) + '">✕</button></li>';
      }).join('') : '<li class="outil-vide">Aucune colonne dérivée. « + Ajouter » en crée une (tranches, année, continent, time to do…).</li>';
    }
    $('listeDerivees').addEventListener('click', function (e) {
      var m = e.target.closest('[data-der-mod]'); if (m) { ouvrirDerivee(+m.dataset.derMod); return; }
      var b = e.target.closest('.der-x'); if (!b) return;
      var d = (ctx.courant().derivees || [])[+b.dataset.der]; if (d) retirerDerivee(ctx.courant(), d.nom);
      var reste = $('listeDerivees').querySelector('.der-x'); (reste || $('btnDerivee')).focus();
    });
    return { listeDerivees: listeDerivees, retirerDerivee: retirerDerivee, ouvrir: ouvrirDerivee };
  }

  root.DemoDerivees = { colonnesBase: colonnesBase, derivationsValides: derivationsValides, appliquer: appliquerDerivees, usages: usagesColonne,
    tranchesProposees: tranchesProposees, installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
