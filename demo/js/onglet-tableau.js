/* demo/js/onglet-tableau.js — ONGLET TABLEAU de la page : sous-onglets des tableaux de données et onglets d'outils.
 *   DemoOngletTableau.installer(ctx) → { dessiner(page), voirOutil(o, focus), oublier() } :
 *     dessiner(page) : remplit l'onglet (page = lignes retenues par les sélecteurs) ; appelé par le rendu d'app.js.
 *       Sous-onglets (#ongletsTableaux), un par tableau de données du tableau de bord : le jeu de la page, les autres feuilles
 *       importées du même classeur (même lot), puis les jeux lus par ses tuiles (t.jeu). Le tableau d'un autre jeu est en
 *       lecture seule (sélecteurs de la page appliqués si ses colonnes y sont), avec « Ouvrir ce jeu ».
 *       Onglets d'outils (#outilsOnglets) : Données, Colonnes dérivées, Libellés et couleurs, Colonnes, Qualité, Source et date, avec leurs
 *       compteurs ; un seul panneau visible, gardé dans les préférences (« outil »).
 *     voirOutil(o, focus) : montre l'outil o (aussi demandé par les autres modules, via ctx.voirOutil).
 *     oublier() : revient au tableau du jeu de la page (changement de jeu).
 *   ctx (app.js) : courant(), jeux(), jeu(id), choisir(jeu), rendu(), analyse(), prefs, retenir(cle, val),
 *     modules.sel, modules.derivees, modules.dico, modules.cols, modules.qual.
 * Script CLASSIQUE ; expose window.DemoOngletTableau ; dépend de StatsKit (esc), DemoAuto, DemoTableau, DemoQualite.
 */
/* global StatsKit, DemoAuto, DemoTableau, DemoQualite, DemoSpec */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  function installer(ctx) {
    var m = ctx.modules, tableauVu = null, anaAutres = new WeakMap();

    // ── Sous-onglets : un par tableau de données du tableau de bord ──
    function tableauxPage() {
      var courant = ctx.courant(), l = [courant], ajout = function (j) { if (j && l.indexOf(j) < 0) l.push(j); };
      if (courant.lot) ctx.jeux().forEach(function (j) { if (j.lot === courant.lot) ajout(j); });
      courant.tuiles.forEach(function (t) { if (t.jeu) ajout(ctx.jeu(t.jeu)); });
      return l;
    }
    function ongletsTableaux(liste, vu) {
      var o = $('ongletsTableaux'), courant = ctx.courant();
      o.hidden = liste.length < 2;
      o.innerHTML = liste.length < 2 ? '' : liste.map(function (j) {
        var a = j === vu;
        return '<button type="button" role="tab" data-jeu="' + esc(j.id) + '" aria-selected="' + a + '" tabindex="' + (a ? 0 : -1) + '" aria-controls="tableau"'
          + ' title="' + esc(j.nom) + ' — ' + j.lignes.length.toLocaleString('fr-BE') + ' lignes">'
            + (j === courant ? '' : '<span aria-hidden="true">📂 </span>') + esc(j.nom) + '</button>';
      }).join('');
    }
    function voirTableau(id) { tableauVu = id === ctx.courant().id ? null : id; ctx.rendu();
      var b = document.querySelector('#ongletsTableaux [aria-selected="true"]'); if (b) b.focus(); }

    // ── Onglets d'outils (Données, Colonnes dérivées, Libellés et couleurs, Colonnes, Qualité) : un seul panneau visible ; gardé ──
    var OUTILS = ['donnees', 'derivees', 'libelles', 'colonnes', 'qualite', 'source'], outil = OUTILS.indexOf(ctx.prefs.outil) >= 0 ? ctx.prefs.outil : 'donnees';
    function majOutils(o) {
      OUTILS.forEach(function (x) {
        var t = document.querySelector('#outilsOnglets [data-outil="' + x + '"]'), oui = x === o;
        t.setAttribute('aria-selected', String(oui)); t.tabIndex = oui ? 0 : -1;
        $(t.getAttribute('aria-controls')).hidden = !oui;
      });
    }
    function voirOutil(o, focus) {
      if (OUTILS.indexOf(o) < 0) return;
      outil = o; ctx.retenir('outil', o); majOutils(o);
      var t = document.querySelector('#outilsOnglets [data-outil="' + o + '"]');
      if (focus) t.focus();
      t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    // ── Source et date du jeu : { texte?, lien?, date? } (date fixe, ou { champ, libelle? } : la plus récente de la colonne) ──
    function panneauSource() {
      var s = ctx.courant().source || {}, d = s.date, cols = ctx.courant().colonnes;
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('#opSource')) { apercuSource(); return; }   // en cours de saisie
      $('srcTexte').value = s.texte || ''; $('srcLien').value = s.lien || '';
      $('srcMode').value = d == null ? '' : typeof d === 'object' ? 'champ' : 'fixe';
      $('srcDate').value = typeof d === 'string' ? d : '';
      $('srcChamp').innerHTML = cols.map(function (c) { return '<option value="' + esc(c) + '">' + esc(c) + '</option>'; }).join('');
      $('srcChamp').value = d && typeof d === 'object' && cols.indexOf(d.champ) >= 0 ? d.champ : (cols.filter(function (c) {
        return /date|mois|annee|periode|jour/i.test(c); })[0] || cols[0] || '');
      $('srcLib').value = d && typeof d === 'object' && d.libelle || '';
      apercuSource();
    }
    function lireSource() {
      var s = {}, t = $('srcTexte').value.trim(), l = $('srcLien').value.trim(), m = $('srcMode').value;
      if (t) s.texte = t;
      if (l) s.lien = l;
      if (m === 'fixe' && $('srcDate').value.trim()) s.date = $('srcDate').value.trim();
      if (m === 'champ' && $('srcChamp').value) { s.date = { champ: $('srcChamp').value }; if ($('srcLib').value.trim()) s.date.libelle = $('srcLib').value.trim(); }
      return Object.keys(s).length ? s : null;
    }
    function apercuSource() {
      var m = $('srcMode').value;
      $('lblSrcDate').hidden = m !== 'fixe'; $('lblSrcChamp').hidden = $('lblSrcLib').hidden = m !== 'champ';
      var s = lireSource(), c = {};
      if (s && s.texte) c.source = s.lien ? { texte: s.texte, lien: s.lien } : s.texte;
      if (s && s.date != null) c.date = s.date;
      $('srcApercu').innerHTML = StatsKit.pied(c, ctx.courant().lignes) || '(rien)';
    }
    function enregistrerSource() {
      var s = lireSource(), e = DemoSpec.erreursSourceJeu(s, ctx.courant().colonnes);
      $('srcErreur').hidden = !e.length; $('srcErreur').textContent = e.join(' ');
      apercuSource();
      if (e.length) return;
      ctx.courant().source = s; ctx.garderConfig(ctx.courant()); ctx.rendu();
    }
    ['srcTexte', 'srcLien', 'srcDate', 'srcLib'].forEach(function (id) { $(id).addEventListener('input', apercuSource); $(id).addEventListener('change', enregistrerSource); });
    ['srcMode', 'srcChamp'].forEach(function (id) { $(id).addEventListener('change', enregistrerSource); });

    // ── Contenu de l'onglet ──
    function dessiner(page) {
      var courant = ctx.courant(), sel = m.sel;
      var liste = tableauxPage(), vu = liste.filter(function (j) { return j.id === tableauVu; })[0] || courant;
      ongletsTableaux(liste, vu);
      $('pTableau').classList.toggle('autre-tableau', vu !== courant); $('tableauAutre').hidden = vu === courant;
      if (vu !== courant) {   // tableau d'un autre jeu du tableau de bord : lecture seule, sélecteurs de la page appliqués si ses colonnes y sont
        var lv = sel.lignesJeu(vu, null), fa = sel.actifsPour(vu, null);
        $('tableauAutreTexte').textContent = '« ' + vu.nom + ' » : '
          + (lv.length !== vu.lignes.length ? lv.length.toLocaleString('fr-BE') + ' lignes retenues sur ' : '')
          + vu.lignes.length.toLocaleString('fr-BE') + ' lignes · ' + vu.colonnes.length + ' colonnes'
          + (fa.length ? ' (sélecteurs de la page appliqués : ' + fa.map(function (s) { return sel.nom(s); }).join(', ') + ')' : '') + '.';
        if (!anaAutres.has(vu)) anaAutres.set(vu, DemoAuto.colonnes(vu.lignes));
        majOutils('donnees'); $('nbDonnees').textContent = lv.length.toLocaleString('fr-BE');
        DemoTableau.dessiner($('tableau'), lv === vu.lignes ? vu : Object.assign({}, vu, { lignes: lv }), anaAutres.get(vu)); return;
      }
      m.derivees.listeDerivees(); m.dico.listeChamps(); m.cols.liste(); m.qual.panneau(); page = m.qual.filtrer(page);
      // Compteurs des onglets d'outils : lignes affichées, colonnes dérivées, colonnes réglées, colonnes, alertes de qualité
      var qr = DemoQualite.resume(m.qual.analyse()), nAl = qr.n.erreur + qr.n.alerte, ret = (courant.retirees || []).length;
      $('nbDonnees').textContent = page.length.toLocaleString('fr-BE');
      $('nbDerivees').textContent = (courant.derivees || []).length;
      $('nbLibelles').textContent = Object.keys(courant.champs || {}).filter(function (c) { return courant.colonnes.indexOf(c) >= 0; }).length;
      $('nbColonnes').textContent = courant.colonnes.length;
      $('nbSource').textContent = courant.source && (courant.source.texte || courant.source.date != null) ? '✓' : ''; panneauSource();
      $('nbQualite').textContent = nAl || (qr.n.info ? qr.n.info : '✓');
      $('oQualite').classList.toggle('alerte', nAl > 0);
      $('oQualite').title = 'Qualité des données : ' + qr.texte;
      $('colResume').textContent = courant.colonnes.length + ' colonne' + (courant.colonnes.length > 1 ? 's' : '') + ' dans le jeu'
        + (ret ? ', ' + ret + ' retirée' + (ret > 1 ? 's' : '') + ' (↺ pour la remettre)' : '') + '.';
      majOutils(outil);
      DemoTableau.dessiner($('tableau'), page === courant.lignes ? courant : Object.assign({}, courant, { lignes: page }), ctx.analyse());
    }

    $('outilsOnglets').addEventListener('click', function (e) { var b = e.target.closest('[data-outil]'); if (b) voirOutil(b.dataset.outil, true); });
    $('outilsOnglets').addEventListener('keydown', function (e) {
      var k = OUTILS.indexOf(outil), d = { ArrowRight: 1, ArrowLeft: -1, Home: -k, End: OUTILS.length - 1 - k }[e.key]; if (d == null) return;
      e.preventDefault(); voirOutil(OUTILS[(k + d + OUTILS.length) % OUTILS.length], true);
    });
    $('ongletsTableaux').addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) voirTableau(b.dataset.jeu); });
    $('ongletsTableaux').addEventListener('keydown', function (e) {
      var l = Array.prototype.slice.call(this.querySelectorAll('[role="tab"]')), k = l.indexOf(document.activeElement);
      var d = { ArrowRight: 1, ArrowLeft: -1, Home: -k, End: l.length - 1 - k }[e.key]; if (d == null || k < 0) return;
      e.preventDefault(); voirTableau(l[(k + d + l.length) % l.length].dataset.jeu);
    });
    $('btnOuvrirTableau').addEventListener('click', function () { var j = ctx.jeu(tableauVu); if (j && ctx.jeux().indexOf(j) >= 0) ctx.choisir(j); });

    return { dessiner: dessiner, voirOutil: voirOutil, oublier: function () { tableauVu = null; } };
  }

  root.DemoOngletTableau = { installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
