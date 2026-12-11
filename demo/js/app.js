/* demo/js/app.js — page de démonstration de StatsKit : choix du jeu de données (A, B ou importé), onglets
 * « Graphiques » (tuiles : indicateurs KPI et graphiques) et « Tableau », import CSV ou Excel, export Excel (bouton « Exporter »), tuiles proposées automatiquement,
 * bouton « + Ajouter une tuile » (Indicateur (KPI) ou Graphique, chacun son formulaire ; JSON synchronisé, affiché à côté sur demande) ; sur chaque tuile : ⠿ déplacer (glisser ou flèches), ⧉ dupliquer, ⬇ PNG, ✏️ modifier, ✕ supprimer (après confirmation). Tout reste dans le navigateur (aucun envoi).
 *   Gardés d'une ouverture à l'autre, dans ce navigateur : les PRÉFÉRENCES D'AFFICHAGE (onglet, colonnes, thème, palette, JSON affiché, jeu A / B / C ;
 *   localStorage « statskit-demo.prefs ») et la CONFIGURATION des jeux A, B et C (tuiles modifiées : détail au clic, types,
 *   mesures… ; sélecteurs ; colonnes dérivées ; « statskit-demo.config », bouton « ↺ Tuiles d'origine » pour l'effacer).
 *   Les JEUX IMPORTÉS (données, tuiles, nom) sont gardés dans IndexedDB (js/stockage.js), jusqu'à leur suppression (menu ⋯).
 *   Onglet Tableau : « + Colonne dérivée » (année, trimestre, semestre ou numéro du mois d'une colonne de dates / mois) ; ✕ la retire
 *   (refusé tant qu'une tuile ou un sélecteur s'en sert).
 * Script CLASSIQUE ; dépend de StatsKit (lib/stats-kit.js), DemoSpec, DemoAuto, DemoIO, DemoTableau, DemoDonnees, DemoDerivees (js/derivees.js), DemoSelecteurs (js/selecteurs.js),
 *   DemoFormulaire (js/formulaire.js), DemoDictionnaire (js/dictionnaire.js : dictionnaire du jeu, réglages proposés), DemoPays (js/pays.js),
 *   DemoQualite (js/qualite.js : contrôle de qualité des données), DemoColonnes (js/colonnes.js : colonnes retirées du jeu),
 *   DemoStockage (js/stockage.js : jeux importés gardés dans le navigateur).
 */
/* global StatsKit, DemoSpec, DemoAuto, DemoIO, DemoTableau, DemoDonnees, DemoDerivees, DemoSelecteurs, DemoFormulaire, DemoDictionnaire, DemoQualite, DemoColonnes, DemoStockage */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var derivationsValides = DemoDerivees.derivationsValides, appliquerDerivees = DemoDerivees.appliquer;   // js/derivees.js
  // Préférences d'affichage : confort propre à ce navigateur, sans effet si le stockage est refusé (navigation privée, file://…).
  var CLE_PREFS = 'statskit-demo.prefs';
  function lireStockage(cle) { try { var p = JSON.parse(localStorage.getItem(cle) || '{}'); return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; } catch (_e) { return {}; } }
  function ecrireStockage(cle, o) { try { if (Object.keys(o).length) localStorage.setItem(cle, JSON.stringify(o)); else localStorage.removeItem(cle); } catch (_e) { /* stockage refusé : rien n'est gardé */ } }
  var prefs = lireStockage(CLE_PREFS), jeuVoulu = prefs.jeu;   // jeu voulu : peut être un jeu importé, chargé après coup
  function retenir(cle, val) { prefs[cle] = val; ecrireStockage(CLE_PREFS, prefs); }
  // Configuration des jeux A / B / C (tuiles, KPI compris) : gardée telle que modifiée ; { id: { tuiles, … } }, seulement si elle diffère
  // de l'origine. Relue avec la même validation que l'onglet JSON : un jeu dont une tuile est refusée repart de l'origine.
  // Ancien format (liste « kpis » à part) : converti (DemoSpec.migrer, les KPI deviennent des tuiles en tête).
  var CLE_CONFIG = 'statskit-demo.config';
  // Tuile d'un autre jeu (t.jeu) : colonnes de ce jeu pour la validation (js/spec.js) ; undefined tant que les jeux importés ne
  // sont pas rechargés (le jeu peut être l'un d'eux), null s'il n'existe pas.
  var importsCharges = false;
  DemoSpec.colonnesJeu = function (id) {
    var j = trouverJeu(id);
    return j ? j.colonnes : importsCharges && jeux ? null : undefined;
  };
  // Tuile gardée (navigateur) : validée comme à l'onglet JSON, sauf une tuile qui lit un AUTRE jeu (t.jeu) : sa structure seulement.
  // Ses colonnes dépendent de ce jeu, qui a pu changer depuis (colonne retirée…) : l'erreur s'affiche alors sur cette seule tuile,
  // au lieu de refuser toute la configuration du tableau de bord (et de la remplacer par les tuiles d'origine).
  function tuileGardeeValide(t, jeu) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return false;
    if (t.jeu != null && t.jeu !== jeu.id) return typeof t.jeu === 'string' && t.jeu !== '' && !DemoSpec.erreurs(Object.assign({}, t, { jeu: undefined })).length;
    return !DemoSpec.erreurs(t, jeu.colonnes).length;
  }
  function trouverJeu(id) { return (jeux || []).concat(masques || []).find(function (j) { return j.id === id; }) || null; }
  var configs = lireStockage(CLE_CONFIG), ORIGINE = {};
  var jeux = DemoDonnees.jeux.map(function (j) {
    var jeu = Object.assign({ colonnes: Object.keys(j.lignes[0] || {}) }, DemoSpec.migrer(j));
    ORIGINE[j.id] = JSON.stringify({ tuiles: jeu.tuiles, selecteurs: j.selecteurs || [], derivees: j.derivees || [], champs: j.champs || {}, retirees: j.retirees || [] });
    var o = JSON.parse(ORIGINE[j.id]), c = DemoSpec.migrer(configs[j.id]);   // copies : les modifications ne touchent pas DemoDonnees
    // colonnes dérivées d'abord : les tuiles gardées peuvent s'en servir
    var okDer = c && (c.derivees == null || (Array.isArray(c.derivees) && derivationsValides(c.derivees, jeu.colonnes)))
      && (c.retirees == null || (Array.isArray(c.retirees) && c.retirees.every(function (x) { return jeu.colonnes.indexOf(x) >= 0 && !(c.derivees || o.derivees).some(function (d) { return d.source === x; }); })));
    jeu.derivees = okDer && c.derivees ? c.derivees : o.derivees; jeu.retirees = okDer && c.retirees ? c.retirees : o.retirees; appliquerDerivees(jeu);
    var ok = okDer && Array.isArray(c.tuiles)
      && c.tuiles.every(function (t) { return tuileGardeeValide(t, jeu); })
      && (c.selecteurs == null || (Array.isArray(c.selecteurs) && c.selecteurs.every(function (s) { return !DemoSpec.erreursSelecteur(s, jeu.colonnes).length; })))
      && !DemoSpec.erreursChamps(c.champs, jeu.colonnesDonnees.concat(jeu.derivesAppliquees)).length;   // dictionnaire : colonnes retirées comprises
    if (c && !ok) { delete configs[j.id]; jeu.derivees = o.derivees; jeu.retirees = o.retirees; appliquerDerivees(jeu); }
    if (ok && c !== configs[j.id]) configs[j.id] = c;   // ancien format converti : réécrit tel quel
    jeu.tuiles = ok ? c.tuiles : o.tuiles; jeu.selecteurs = ok && c.selecteurs ? c.selecteurs : o.selecteurs;
    jeu.champs = ok && c.champs ? c.champs : o.champs; jeu.ignorees = ok && Array.isArray(c.ignorees) ? c.ignorees : [];
    return jeu;
  });
  ecrireStockage(CLE_CONFIG, configs);   // une configuration refusée est effacée
  function etat(jeu) { return { tuiles: jeu.tuiles, selecteurs: jeu.selecteurs || [], derivees: jeu.derivees || [], champs: jeu.champs || {}, retirees: jeu.retirees || [] }; }
  function modifie(jeu) { return Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id) && JSON.stringify(etat(jeu)) !== ORIGINE[jeu.id]; }
  // À appeler après chaque changement de tuile (ajout, modification, suppression, annulation, tuiles automatiques).
  // Propositions ignorées (« ignorees », js/dictionnaire.js) : gardées avec la configuration, sans compter comme une modification.
  function garderConfig(jeu) {
    if (!Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id)) { garderImporte(jeu, false); return; }   // jeu importé : IndexedDB (js/stockage.js)
    var ign = (jeu.ignorees || []).length ? { ignorees: jeu.ignorees } : {};
    if (modifie(jeu)) configs[jeu.id] = Object.assign(etat(jeu), ign);
    else if (ign.ignorees) configs[jeu.id] = Object.assign(JSON.parse(ORIGINE[jeu.id]), ign);
    else delete configs[jeu.id];
    ecrireStockage(CLE_CONFIG, configs);
  }
  // ── Colonnes dérivées (ex. « annee » d'après « mois ») : calculs dans js/derivees.js ──
  // Noms donnés aux jeux livrés et jeux livrés retirés de la liste : gardés dans les préférences (pas dans la configuration :
  // « Tuiles d'origine » ne les touche pas). Un nom vide, trop long ou en double, ou tout retirer, est ignoré.
  var nomsOrigine = {}, masques = [];
  jeux.forEach(function (j) { nomsOrigine[j.id] = j.nom; });
  if (prefs.noms && typeof prefs.noms === 'object') jeux.forEach(function (j) {
    var n = prefs.noms[j.id];
    if (typeof n === 'string' && n.trim() && n.length <= 80 && !jeux.some(function (x) { return x !== j && x.nom.toLocaleLowerCase('fr') === n.toLocaleLowerCase('fr'); })) { j.nom = n; j.renomme = true; }
  });
  if (Array.isArray(prefs.masques)) {
    var retires = jeux.filter(function (j) { return prefs.masques.indexOf(j.id) >= 0; });
    if (retires.length < jeux.length) retires.forEach(function (j) { masques.push(j); jeux.splice(jeux.indexOf(j), 1); });
  }
  // nImport : numéro du dernier jeu importé (identifiants imp1, imp2…). Gardé dans les préférences et jamais redescendu : un
  // identifiant supprimé n'est pas réattribué (les tuiles qui lisaient ce jeu restent en erreur au lieu de lire un autre fichier).
  var courant = jeux[0], tableauVu = null, onglet = 'graphes', analyse = [], nImport = Number.isInteger(prefs.nImport) && prefs.nImport > 0 ? prefs.nImport : 0;
  var palettePage = '', garderDico = true;   // palette de la page ; garder les couleurs du dictionnaire du jeu
  // Tuile sans ses propres couleurs (détail compris) : la palette de la page les remplace, le dictionnaire du jeu les remet ensuite
  function sansCouleursTuile(t) { var r = StatsKit.sansCouleurs(t); if (t.detail && typeof t.detail === 'object') r.detail = StatsKit.sansCouleurs(t.detail); return r; }

  var esc = StatsKit.esc;   // échappement HTML : celui de la bibliothèque (une seule définition)
  // Message sous le bandeau ; action facultative = bouton (ex. « Annuler » après une suppression).
  function message(txt, genre, action) {
    var m = $('message'); m.textContent = txt || ''; m.className = 'message' + (genre ? ' ' + genre : ''); m.hidden = !txt;
    if (action) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = action.libelle;
      b.addEventListener('click', function () { action.fn(); }); m.appendChild(document.createTextNode(' ')); m.appendChild(b);
    }
  }

  // ── Sélecteur de jeu ─────────────────────────────────────────────────────────
  function majSelecteur() {
    $('selJeu').innerHTML = jeux.map(function (j) { return '<option value="' + esc(j.id) + '"' + (j === courant ? ' selected' : '') + '>' + esc(j.nom) + '</option>'; }).join('');
    fermerMenu(false); fermerNom();
  }
  function importe(jeu) { return !Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id); }
  function garderNomsMasques() {
    var noms = {}; jeux.concat(masques).forEach(function (j) { if (!importe(j) && j.nom !== nomsOrigine[j.id]) noms[j.id] = j.nom; });
    prefs.noms = noms; prefs.masques = masques.map(function (j) { return j.id; }); ecrireStockage(CLE_PREFS, prefs);
  }
  // ── Menu ⋯ du jeu : Renommer, Supprimer, Rétablir les jeux de démonstration (flèches, Échap, clic à côté) ──
  // Menu déroulant (bouton aria-haspopup + liste role="menu") : flèches, Début / Fin, Échap (focus rendu au bouton), Tab, clic à côté.
  // avant() prépare les entrées à l'ouverture. Sert au menu ⋯ du jeu et au bouton « + Ajouter une tuile » (Indicateur ou Graphique).
  function menuDeroulant(bouton, liste, avant) {
    function items() { return Array.prototype.filter.call(liste.querySelectorAll('[role="menuitem"]'), function (b) { return !b.hidden; }); }
    function ouvrir() {
      if (avant) avant();
      liste.style.left = liste.style.right = ''; liste.hidden = false; bouton.setAttribute('aria-expanded', 'true');
      // Gardé dans l'écran : recalé sur l'autre bord du bouton s'il déborde
      var r = liste.getBoundingClientRect(), w = document.documentElement.clientWidth;
      if (r.right > w) { liste.style.left = 'auto'; liste.style.right = '0'; } else if (r.left < 0) { liste.style.left = '0'; liste.style.right = 'auto'; }
      items()[0].focus();
    }
    function fermer(focus) {
      if (liste.hidden) return;
      liste.hidden = true; bouton.setAttribute('aria-expanded', 'false'); if (focus) bouton.focus();
    }
    bouton.addEventListener('click', function () { if (liste.hidden) ouvrir(); else fermer(true); });
    bouton.addEventListener('keydown', function (e) { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && liste.hidden) { e.preventDefault(); ouvrir(); } });
    liste.addEventListener('keydown', function (e) {
      var l = items(), i = l.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); fermer(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l[e.key === 'Home' ? 0 : l.length - 1].focus(); }
      else if (e.key === 'Tab') fermer(false);
    });
    document.addEventListener('click', function (e) { if (!liste.hidden && !liste.contains(e.target) && !bouton.contains(e.target)) fermer(false); });
    return { fermer: fermer };
  }
  function preparerMenuJeu() {
    var seul = jeux.length < 2;
    $('mSupprimer').setAttribute('aria-disabled', String(seul));
    $('mSupprimer').title = seul ? 'Il faut garder au moins un jeu de données.' : '';
    $('mRetablir').hidden = !masques.length;
    $('mRetablir').textContent = '↺ Rétablir les jeux de démonstration (' + masques.length + ')';
  }
  function fermerMenu(focus) { if (menuJeu) menuJeu.fermer(focus); }
  // Suppression (après confirmation) : un jeu livré est seulement retiré de la liste (rétablissable) ; un jeu importé est oublié.
  function demanderSuppressionJeu() {
    if (jeux.length < 2) { message('Il faut garder au moins un jeu de données.', 'alerte'); return; }
    var jeu = courant;
    confirmer('Supprimer le jeu de données ?', importe(jeu)
      ? '« ' + jeu.nom + ' » et ses données importées seront retirés de la page. Pour le retrouver ensuite, il faudra réimporter le fichier.'
      : '« ' + jeu.nom + ' » sera retiré de la liste. Il pourra être rétabli par le menu ⋯ › « Rétablir les jeux de démonstration ».',
    'Supprimer', function () { supprimerJeu(jeu); });
  }
  function supprimerJeu(jeu) {
    var k = jeux.indexOf(jeu); if (k < 0 || jeux.length < 2) return;
    jeux.splice(k, 1); if (!importe(jeu)) { masques.push(jeu); garderNomsMasques(); } else DemoStockage.oublier(jeu.id);
    choisir(jeux[Math.max(0, k - 1)]); $('selJeu').focus();
    message('Jeu « ' + jeu.nom + ' » supprimé.', 'ok', { libelle: 'Annuler', fn: function () {
      var m = masques.indexOf(jeu); if (m >= 0) masques.splice(m, 1);
      if (nomPris(jeu.nom, jeu)) jeu.nom = nomUnique(jeu.nom);
      jeux.splice(Math.min(k, jeux.length), 0, jeu); garderNomsMasques(); if (importe(jeu)) garderImporte(jeu, true);
      choisir(jeu); message('Jeu « ' + jeu.nom + ' » rétabli.', 'ok');
    } });
  }
  function retablirJeux() {
    var n = masques.length; if (!n) return;
    masques.splice(0).forEach(function (j) {
      if (nomPris(j.nom, j)) j.nom = nomUnique(j.nom);
      var ordre = DemoDonnees.jeux.map(function (x) { return x.id; }), i = ordre.indexOf(j.id), pos = 0;   // à sa place parmi les jeux livrés
      while (pos < jeux.length && !importe(jeux[pos]) && ordre.indexOf(jeux[pos].id) < i) pos++;
      jeux.splice(pos, 0, j);
    });
    garderNomsMasques(); majSelecteur(); $('selJeu').focus();
    message(n + (n > 1 ? ' jeux de démonstration rétablis.' : ' jeu de démonstration rétabli.'), 'ok');
  }
  // Renommer n'importe quel jeu : nom non vide, unique (casse ignorée) parmi les jeux, retirés compris. Jeu livré : nom gardé
  // dans le navigateur ; tout jeu renommé : nom écrit dans l'export Excel (repris au réimport).
  function nomPris(nom, sauf) { var n = nom.toLocaleLowerCase('fr'); return jeux.concat(masques).some(function (j) { return j !== sauf && j.nom.toLocaleLowerCase('fr') === n; }); }
  function nomUnique(nom) { var n = nom, k = 2; while (nomPris(n)) n = nom + ' (' + (k++) + ')'; return n; }
  function ouvrirNom() {
    $('selJeu').parentNode.hidden = true; $('formNom').hidden = false;
    $('nomJeu').value = courant.nom; $('nomJeu').focus(); $('nomJeu').select();
  }
  function fermerNom() { $('formNom').hidden = true; $('selJeu').parentNode.hidden = false; }
  function renommer(nom) {
    nom = String(nom || '').replace(/\s+/g, ' ').trim();
    if (!nom) { message('Le nom du jeu ne peut pas être vide.', 'alerte'); return false; }
    if (nomPris(nom, courant)) { message('Un autre jeu s’appelle déjà « ' + nom + ' ».', 'alerte'); return false; }
    var avant = courant.nom; courant.nom = nom; courant.renomme = importe(courant) || nom !== nomsOrigine[courant.id];
    if (!importe(courant)) garderNomsMasques(); else garderImporte(courant, false);
    majSelecteur(); $('selJeu').focus();
    if (nom !== avant) message('Jeu renommé : « ' + nom + ' »' + (importe(courant) ? ' (gardé dans l’export Excel).' : '.'), 'ok'); else message('');
    return true;
  }
  function choisir(jeu) { courant = jeu; tableauVu = null; jeuVoulu = null; retenir('jeu', jeu.id); form.oublier(); sel.replier(); analyse = DemoAuto.colonnes(jeu.lignes); majSelecteur(); rendu(); }

  // ── Onglets ──────────────────────────────────────────────────────────────────
  function majOnglets() {
    document.querySelectorAll('#ongletsPage [role="tab"]').forEach(function (b) {
      var actif = b.dataset.onglet === onglet; b.setAttribute('aria-selected', actif ? 'true' : 'false'); b.tabIndex = actif ? 0 : -1;
    });
    $('pGraphes').hidden = onglet !== 'graphes'; $('pTableau').hidden = onglet !== 'tableau';
  }

  // ── Onglets de l'onglet Tableau : un par tableau de données du tableau de bord ─────
  // Le jeu de la page, les autres feuilles importées du même classeur (même lot), puis les jeux lus par ses tuiles (t.jeu).
  var anaAutres = new WeakMap();
  function tableauxPage() {
    var l = [courant], ajout = function (j) { if (j && l.indexOf(j) < 0) l.push(j); };
    if (courant.lot) jeux.forEach(function (j) { if (j.lot === courant.lot) ajout(j); });
    courant.tuiles.forEach(function (t) { if (t.jeu) ajout(trouverJeu(t.jeu)); });
    return l;
  }
  function ongletsTableaux(liste, vu) {
    var o = $('ongletsTableaux');
    o.hidden = liste.length < 2;
    o.innerHTML = liste.length < 2 ? '' : liste.map(function (j) {
      var a = j === vu;
      return '<button type="button" role="tab" data-jeu="' + esc(j.id) + '" aria-selected="' + a + '" tabindex="' + (a ? 0 : -1) + '" aria-controls="tableau"'
        + ' title="' + esc(j.nom) + ' — ' + j.lignes.length.toLocaleString('fr-BE') + ' lignes">' + (j === courant ? '' : '<span aria-hidden="true">📂 </span>') + esc(j.nom) + '</button>';
    }).join('');
  }
  function voirTableau(id) { tableauVu = id === courant.id ? null : id; rendu(); var b = document.querySelector('#ongletsTableaux [aria-selected="true"]'); if (b) b.focus(); }

  // ── Sélecteurs (barre au-dessus des onglets) et hiérarchies (fenêtre « Niveaux ») → js/selecteurs.js ──
  // ── Colonnes dérivées : fenêtre « Créer une colonne dérivée » (onglet Tableau) → js/derivees.js ──

  // ── Rendu ────────────────────────────────────────────────────────────────────
  function rendu() {
    sel.viderCache();
    var page = sel.lignesPour(null), nf = page.length !== courant.lignes.length || sel.actifs().length;
    $('description').textContent = courant.description || '';
    $('resume').textContent = (nf ? page.length.toLocaleString('fr-BE') + ' lignes retenues sur ' : '') + courant.lignes.length.toLocaleString('fr-BE') + ' lignes · ' + courant.colonnes.length + ' colonnes · '
      + courant.tuiles.length + ' tuile' + (courant.tuiles.length > 1 ? 's' : '');
    majOnglets(); sel.barre(); dico.bandeau();
    $('btnOrigine').hidden = !modifie(courant);
    if (onglet === 'tableau') {
      var liste = tableauxPage(), vu = liste.filter(function (j) { return j.id === tableauVu; })[0] || courant;
      ongletsTableaux(liste, vu);
      $('pTableau').classList.toggle('autre-tableau', vu !== courant); $('tableauAutre').hidden = vu === courant;
      if (vu !== courant) {   // tableau d'un autre jeu du tableau de bord : lecture seule, sélecteurs de la page appliqués si ses colonnes y sont
        var lv = sel.lignesJeu(vu, null), fa = sel.actifsPour(vu, null);
        $('tableauAutreTexte').textContent = '« ' + vu.nom + ' » : ' + (lv.length !== vu.lignes.length ? lv.length.toLocaleString('fr-BE') + ' lignes retenues sur ' : '')
          + vu.lignes.length.toLocaleString('fr-BE') + ' lignes · ' + vu.colonnes.length + ' colonnes'
          + (fa.length ? ' (sélecteurs de la page appliqués : ' + fa.map(function (s) { return sel.nom(s); }).join(', ') + ')' : '') + '.';
        if (!anaAutres.has(vu)) anaAutres.set(vu, DemoAuto.colonnes(vu.lignes));
        majOutils('donnees'); $('nbDonnees').textContent = lv.length.toLocaleString('fr-BE');
        DemoTableau.dessiner($('tableau'), lv === vu.lignes ? vu : Object.assign({}, vu, { lignes: lv }), anaAutres.get(vu)); return;
      }
      derivees.listeDerivees(); dico.listeChamps(); cols.liste(); qual.panneau(); page = qual.filtrer(page);
      // Compteurs des onglets d'outils : lignes affichées, colonnes dérivées, colonnes réglées, colonnes, alertes de qualité
      var qr = DemoQualite.resume(qual.analyse()), nAl = qr.n.erreur + qr.n.alerte, ret = (courant.retirees || []).length;
      $('nbDonnees').textContent = page.length.toLocaleString('fr-BE');
      $('nbDerivees').textContent = (courant.derivees || []).length;
      $('nbLibelles').textContent = Object.keys(courant.champs || {}).filter(function (c) { return courant.colonnes.indexOf(c) >= 0; }).length;
      $('nbColonnes').textContent = courant.colonnes.length;
      $('nbQualite').textContent = nAl || (qr.n.info ? qr.n.info : '✓');
      $('oQualite').classList.toggle('alerte', nAl > 0);
      $('oQualite').title = 'Qualité des données : ' + qr.texte;
      $('colResume').textContent = courant.colonnes.length + ' colonne' + (courant.colonnes.length > 1 ? 's' : '') + ' dans le jeu' + (ret ? ', ' + ret + ' retirée' + (ret > 1 ? 's' : '') + ' (↺ pour la remettre)' : '') + '.';
      majOutils(outil);
      DemoTableau.dessiner($('tableau'), page === courant.lignes ? courant : Object.assign({}, courant, { lignes: page }), analyse); return;
    }
    var grille = $('grille'), bande = null, champsJeu = DemoSpec.champsDuJeu(courant);
    grille.innerHTML = ''; apis = [];
    courant.tuiles.forEach(function (t, k) {
      var carte = document.createElement('section');
      // KPI d'un seul chiffre (sans dimension ni mesures) : les tuiles qui se suivent forment une BANDE sur toute la largeur, où elles se rangent
      // côte à côte, sur une ou plusieurs lignes selon la place ; tout autre tuile ferme la bande.
      var chiffre = t.type === 'kpi' && !t.dimension && !t.mesures;
      if (chiffre && !bande) { bande = document.createElement('div'); bande.className = 'bande-kpi'; grille.appendChild(bande); }
      if (!chiffre) bande = null;
      var nom = esc(t.titre || t.type);
      // KPI : tuile compacte (dans sa bande) ; une liste de chiffres (dimension) prend la place d'un graphique
      carte.className = 'carte' + (t.type === 'kpi' ? ' carte-kpi' + (chiffre ? '' : ' kpi-liste') : '') + (t.large ? ' large' : '') + (form.enEdition(k) ? ' en-edition' : '');
      carte.innerHTML = '<div class="bloc"></div>';
      (chiffre ? bande : grille).appendChild(carte);
      if (t.type === 'kpi' && t.couleur) carte.style.setProperty('--sk-kpi', t.couleur);   // liseré du KPI
      var bloc = carte.querySelector('.bloc');
      if (t.largeurLibelles) bloc.style.setProperty('--sk-lbl', t.largeurLibelles + 'px');
      // Données de la tuile : celles du jeu courant, ou d'un autre jeu (t.jeu : tuiles de plusieurs jeux dans un même tableau de bord)
      var src = t.jeu && t.jeu !== courant.id ? trouverJeu(t.jeu) : courant, autre = src !== courant, f = [], pb = '';
      if (!src) pb = importsCharges ? 'Jeu de données « ' + t.jeu + ' » introuvable (supprimé ?). Modifiez la tuile pour choisir un autre jeu, ou supprimez-la.' : 'Chargement du jeu de données…';
      else if (autre) { var ej = DemoSpec.erreurs(t, src.colonnes); if (ej.length) pb = 'Tuile impossible à dessiner avec « ' + src.nom + ' » : ' + ej[0]; }
      if (pb) bloc.innerHTML = '<div class="sk-entete"><div class="sk-titre">' + nom + '</div></div><p class="erreur">' + esc(pb) + '</p>';
      else {
        var lignesT = DemoSpec.lignesDe(t, autre ? sel.lignesJeu(src, t) : sel.lignesPour(t));
        // dictionnaire du jeu (libellés, couleurs, ordre, noms) ; valeurs d'une série sans « valeurs » : celles de tout le jeu (stables quand on filtre)
        // Palette de la page (tuile sans palette propre) : elle remplace les couleurs écrites dans la tuile ; celles du dictionnaire du jeu
        // (« Libellés et couleurs ») sont gardées, sauf si « Couleurs des libellés » est décoché (la palette remplace alors tout).
        var pal = t.palette == null && palettePage, dico = pal && garderDico, base = dico ? sansCouleursTuile(t) : t;
        var conf = DemoSpec.versConfig(DemoSpec.avecChamps(base, autre ? DemoSpec.champsDuJeu(src) : champsJeu, DemoSpec.lignesDe(t, src.lignes)));
        if (pal) { conf.palette = palettePage; conf.imposerPalette = !dico; }
        // Gantt sans « avancement.sur » : échelle (0–1 ou 0–100) lue sur TOUTES les lignes du jeu, pas sur les lignes filtrées
        var av = conf.type === 'gantt' && conf.avancement;
        if (av && av.champ && av.sur !== 1 && av.sur !== 100) {
          conf.avancement = Object.assign({}, av, { sur: DemoSpec.lignesDe(t, src.lignes).some(function (r) { var n = DemoSpec.nombre(r[av.champ]); return n != null && n > 1; }) ? 100 : 1 });
        }
        // Sélecteurs qui filtrent cette tuile (valeurs retenues) ; une carte filtrée se cadre sur la sélection (pas sur tout le fond)
        f = autre ? sel.actifsPour(src, t) : sel.actifs().filter(function (s) { return !(t.horsSelecteurs || []).includes(sel.cle(s)); });
        if (f.length && conf.cadrage === 'fond') conf.cadrage = 'donnees';
        if (f.length && conf.cleFond) conf.sansDonnee = false;   // carte de zones filtrée : seulement les zones retenues (ex. les pays du continent)
        conf.auRepli = function (nomSvg) { message('Image enregistrée en SVG (« ' + nomSvg + ' ») : ce navigateur refuse l’export PNG.', 'alerte'); };
        try { apis[k] = { api: StatsKit.bloc(bloc, lignesT, conf), lignes: lignesT, conf: conf }; }
        catch (e) { bloc.innerHTML = '<p class="erreur">Tuile impossible à dessiner : ' + esc(e.message) + '</p>'; }
      }
      // « ⋯ » en haut à droite : menu des actions (data-sk-hors-image : absent de l'image exportée) ; le ⬇ PNG de StatsKit est masqué (CSS), le menu le déclenche
      var tete = bloc.querySelector('.sk-entete');
      if (!tete) { tete = document.createElement('div'); tete.className = 'sk-entete'; tete.innerHTML = '<div class="sk-titre">' + nom + '</div>'; bloc.insertBefore(tete, bloc.firstChild); }
      var act = document.createElement('span'); act.className = 'tuile-actions'; act.setAttribute('data-sk-hors-image', '');
      // ⠿ poignée (à gauche du titre) : glisser (souris ou doigt) pour déplacer la tuile, ou flèches du clavier ; ⧉ dupliquer
      carte.dataset.k = k;
      var poi = document.createElement('span'); poi.className = 'tuile-poignee-zone'; poi.setAttribute('data-sk-hors-image', '');
      poi.innerHTML = '<button type="button" class="tuile-ico tuile-poignee" data-deplacer="' + k + '" title="Déplacer (glisser, ou flèches ← → du clavier)" aria-label="Déplacer la tuile « ' + nom + ' » (position ' + (k + 1) + ' sur ' + courant.tuiles.length + ', flèches pour la déplacer)">⠿</button>';
      tete.insertBefore(poi, tete.firstChild);   // poignée à gauche, devant le titre
      // Un seul « ⋯ » pour toutes les tuiles (KPI et graphiques) : Modifier, Dupliquer, Image, Données (CSV), Largeur, Supprimer
      act.innerHTML = '<button type="button" class="tuile-ico tuile-menu-btn" data-menu-tuile="' + k + '" aria-haspopup="menu" aria-expanded="false" title="Actions" aria-label="Actions de la tuile « ' + nom + ' »">⋯</button>';
      tete.appendChild(act);
      // Tuile d'un autre jeu : son nom sous le titre (aussi dans l'image exportée)
      if (autre && src) {
        var srcNote = document.createElement('p'); srcNote.className = 'tuile-source'; srcNote.textContent = '📂 ' + src.nom; srcNote.title = 'Données du jeu « ' + src.nom + ' »';
        tete.parentNode.insertBefore(srcNote, tete.nextSibling);
      }
      // Sélecteurs qui filtrent cette tuile : rappelés sous le titre (pas dans un KPI d'un chiffre : la barre des sélecteurs suffit)
      if (f.length && !chiffre) {
        var note = document.createElement('p'); note.className = 'tuile-filtre';
        note.textContent = '🔎 ' + f.map(function (s) { return sel.nom(s) + ' : ' + sel.resume(s, 4); }).join(' · ');
        tete.parentNode.insertBefore(note, tete.nextSibling);
      }
    });
    if (!courant.tuiles.length) grille.innerHTML = '<p class="vide">Aucune tuile. Ajoutez une tuile ou générez les tuiles automatiques.</p>';
    form.maj();
  }

  // Confirmation (fenêtre modale) : `fn` n'est appelée que sur « Supprimer » (aussitôt, au clic) ; Échap ou « Annuler » ne font
  // rien et rendent le focus au bouton d'origine. Le focus va d'abord sur « Annuler » : Entrée par réflexe ne supprime rien.
  var aConfirmer = null, retourConfirmer = null;
  function confirmer(titre, texte, ok, fn) {
    var d = $('dlgConfirmer'); $('confTitre').textContent = titre; $('confTexte').textContent = texte; $('confOk').textContent = ok;
    aConfirmer = fn; retourConfirmer = document.activeElement; d.returnValue = ''; d.showModal(); $('confNon').focus();
  }
  $('confOk').addEventListener('click', function (e) { e.preventDefault(); var f = aConfirmer; aConfirmer = null; $('dlgConfirmer').close('oui'); if (f) f(); });
  $('dlgConfirmer').addEventListener('close', function () {
    if (aConfirmer) { aConfirmer = null; if (retourConfirmer && retourConfirmer.isConnected) retourConfirmer.focus(); }
  });
  function demanderSuppression(k) {
    var o = courant.tuiles[k]; if (!o) return;
    confirmer('Supprimer la tuile ?', '« ' + (o.titre || o.type) + ' » sera retirée de la page (« Annuler » dans le message qui suit pour la rétablir).',
      'Supprimer', function () { supprimer(k); });
  }
  // Suppression d'une tuile (graphique ou KPI, après confirmation), avec « Annuler » (retour à sa place).
  function supprimer(k) {
    var jeu = courant, l = jeu.tuiles, o = l[k]; if (!o) return;
    var nom = 'Tuile « ' + (o.titre || o.type) + ' » supprimée';
    l.splice(k, 1); garderConfig(jeu); rendu();
    message(nom + '.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      l.splice(Math.min(k, l.length), 0, o); garderConfig(jeu); rendu(); message(nom.replace(/supprimée$/, 'rétablie') + '.', 'ok');
    } });
  }

  // Duplication : copie juste après l'original, titre suivi de « (copie) », avec « Annuler ».
  function dupliquer(k) {
    var jeu = courant, t = jeu.tuiles[k]; if (!t) return;
    var copie = JSON.parse(JSON.stringify(t)); copie.titre = (t.titre || t.type) + ' (copie)';
    jeu.tuiles.splice(k + 1, 0, copie); garderConfig(jeu); rendu(); focusTuile(k + 1, 'menu-tuile');
    message('Tuile « ' + (t.titre || t.type) + ' » dupliquée.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      var i = jeu.tuiles.indexOf(copie); if (i >= 0) { jeu.tuiles.splice(i, 1); garderConfig(jeu); rendu(); } message('Copie retirée.', 'ok');
    } });
  }
  // Déplacement de la tuile `de` à la position `vers` (indices de la liste après retrait), avec « Annuler ».
  function deplacer(de, vers, garderFocus) {
    var jeu = courant, l = jeu.tuiles; vers = Math.max(0, Math.min(l.length - 1, vers));
    if (de === vers || !l[de]) return;
    var t = l.splice(de, 1)[0]; l.splice(vers, 0, t); garderConfig(jeu); rendu();
    if (garderFocus) focusTuile(vers, 'deplacer');
    message('Tuile « ' + (t.titre || t.type) + ' » déplacée en position ' + (vers + 1) + ' sur ' + l.length + '.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      var i = l.indexOf(t); if (i >= 0) { l.splice(i, 1); l.splice(de, 0, t); garderConfig(jeu); rendu(); } message('Déplacement annulé.', 'ok');
    } });
  }
  function focusTuile(k, quoi) { var b = document.querySelector('#grille [data-' + quoi + '="' + k + '"]'); if (b) b.focus(); }
  // Glisser-déposer par la poignée ⠿ (évènements pointeur : souris, doigt et stylet). La tuile survolée montre où la tuile
  // déplacée viendra : avant elle (moitié gauche / haute) ou après (moitié droite / basse).
  var glisse = null;
  function cibleSous(x, y) {
    var el = document.elementFromPoint(x, y), c = el && el.closest('#grille .carte'); if (!c || !glisse || +c.dataset.k === glisse.de) return null;
    // tuile seule sur sa ligne (large, ou grille d'une colonne) : avant = au-dessus, après = au-dessous ; sinon gauche / droite
    var r = c.getBoundingClientRect(), g = $('grille').getBoundingClientRect(), v = r.width > g.width * 0.75, apres = v ? y > r.top + r.height / 2 : x > r.left + r.width / 2;
    return { carte: c, k: +c.dataset.k, apres: apres, v: v };
  }
  function marquer(c) {
    document.querySelectorAll('#grille .cible-avant, #grille .cible-apres').forEach(function (e) { e.classList.remove('cible-avant', 'cible-apres', 'cible-v'); });
    if (c) { c.carte.classList.add(c.apres ? 'cible-apres' : 'cible-avant'); c.carte.classList.toggle('cible-v', c.v); }
  }
  $('grille').addEventListener('pointerdown', function (e) {
    var b = e.target.closest('[data-deplacer]'); if (!b || e.button > 0) return;
    e.preventDefault(); b.setPointerCapture(e.pointerId);
    glisse = { de: +b.dataset.deplacer, x: e.clientX, y: e.clientY, bouge: false, cible: null, carte: b.closest('.carte') };
  });
  $('grille').addEventListener('pointermove', function (e) {
    if (!glisse) return;
    if (!glisse.bouge && Math.abs(e.clientX - glisse.x) + Math.abs(e.clientY - glisse.y) < 6) return;
    glisse.bouge = true; glisse.carte.classList.add('en-deplacement');
    glisse.cible = cibleSous(e.clientX, e.clientY); marquer(glisse.cible);
  });
  function finGlisse(e, annule) {
    if (!glisse) return;
    var g = glisse; glisse = null; marquer(null); g.carte.classList.remove('en-deplacement');
    if (annule || !g.bouge) return;
    var c = cibleSous(e.clientX, e.clientY) || g.cible; if (!c) return;
    var vers = c.k + (c.apres ? 1 : 0); if (vers > g.de) vers--;
    deplacer(g.de, vers, true);
  }
  $('grille').addEventListener('pointerup', function (e) { finGlisse(e, false); });
  $('grille').addEventListener('pointercancel', function (e) { finGlisse(e, true); });
  // Clavier sur la poignée : ← ↑ avant, → ↓ après, Début / Fin : première / dernière place.
  $('grille').addEventListener('keydown', function (e) {
    var b = e.target.closest('[data-deplacer]'); if (!b) return;
    var k = +b.dataset.deplacer, n = courant.tuiles.length;
    var vers = { ArrowLeft: k - 1, ArrowUp: k - 1, ArrowRight: k + 1, ArrowDown: k + 1, Home: 0, End: n - 1 }[e.key];
    if (vers == null) return;
    e.preventDefault(); deplacer(k, vers, true);
  });

  // ── Import / export ──────────────────────────────────────────────────────────
  // Jeu importé (résultat de DemoIO.lire / lireFeuilles) : ajouté à la liste et gardé dans le navigateur
  function nouveauJeu(r, fichier, lot) {
    var prop = r.config ? null : DemoAuto.proposer(r.lignes);
    retenir('nImport', ++nImport);
    var jeu = { id: 'imp' + nImport, n: nImport, nom: nomUnique(r.nomJeu || r.nom + ' (importé)'), renomme: !!r.nomJeu,
      lot: lot || null, description: 'Importé de « ' + fichier.name + ' »' + (r.feuille ? ', feuille « ' + r.feuille + ' »' : r.feuilles ? ', feuilles « ' + r.feuilles.join(' », « ') + ' »' : '') + '.', lignes: r.lignes, colonnes: r.colonnes,
      tuiles: r.config ? r.tuiles : prop.tuiles, selecteurs: r.config ? r.selecteurs || [] : [],   // feuille « configuration » présente : elle fait foi, même vide
      derivees: r.config ? r.derivees || [] : [], champs: r.config ? r.champs || {} : {}, ignorees: [], retirees: [] };
    appliquerDerivees(jeu); jeux.push(jeu);
    return jeu;
  }
  // Fenêtre « Feuilles à importer » (classeur à plusieurs feuilles de données) → Promise<{ feuilles, reunir } | null>
  function choisirFeuilles(infos, principale) {
    return new Promise(function (ok) {
      var d = $('dlgFeuilles'), retour = document.activeElement;
      $('feuListe').innerHTML = infos.map(function (f) {
        return '<li><label><input type="checkbox" value="' + esc(f.nom) + '"' + (f.nom === principale ? ' checked' : '') + (f.lignes ? '' : ' disabled') + '>'
          + '<span>' + esc(f.nom) + '</span><span class="col-info">' + f.lignes.toLocaleString('fr-BE') + ' ligne' + (f.lignes > 1 ? 's' : '') + ' · ' + f.colonnes + ' colonne' + (f.colonnes > 1 ? 's' : '') + '</span></label></li>';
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
    var filtres = courant === jeu ? sel.actifs() : [];
    if (!filtres.length) return { texte: '', action: null };
    return { texte: ' Filtre repris du fichier (' + filtres.map(function (s) { return sel.nom(s) + ' : ' + sel.resume(s, 3); }).join(' ; ') + ') : '
        + sel.lignesPour(null).length.toLocaleString('fr-BE') + ' lignes affichées sur ' + jeu.lignes.length.toLocaleString('fr-BE') + ' dans « ' + jeu.nom + ' ».',
      action: { libelle: 'Afficher toutes les lignes', fn: function () { if (courant !== jeu) choisir(jeu); sel.toutAfficher(); message('Filtre retiré : ' + jeu.lignes.length.toLocaleString('fr-BE') + ' lignes affichées.', 'ok'); } } };
  }
  function importer(fichier) {
    message('Lecture de « ' + fichier.name + ' »…');
    return DemoIO.lireFeuilles(fichier, choisirFeuilles).then(function (liste) {
      if (!liste.length) { message('Import annulé : aucune feuille choisie.'); return; }
      var pleins = liste.filter(function (x) { return x.lignes.length; });
      if (!pleins.length) { message('« ' + fichier.name + ' » ne contient aucune ligne de données.', 'alerte'); return; }
      if (pleins.length > 1) {   // un jeu par feuille : le premier est affiché
        var lot = 'lot' + (nImport + 1), crees = pleins.map(function (x) { return nouveauJeu(x, fichier, lot); });
        choisir(crees[0]); crees.forEach(function (j) { garderImporte(j, true, true); });
        var av = avisFiltre(crees[0]);   // jeu affiché (feuille principale) : sa sélection reprise est signalée comme pour une seule feuille
        message(pleins.reduce(function (t, x) { return t + x.lignes.length; }, 0).toLocaleString('fr-BE') + ' lignes importées en ' + crees.length + ' jeux : '
          + crees.map(function (j) { return '« ' + j.nom + ' » (' + j.lignes.length.toLocaleString('fr-BE') + ')'; }).join(', ') + ' ; tuiles ' + (pleins.some(function (x) { return x.config; }) ? 'de la feuille « configuration » pour la feuille principale, proposées automatiquement pour les autres' : 'proposées automatiquement') + '. Choisissez le jeu dans la liste ; onglet Tableau : un onglet par feuille.'
          + av.texte, av.action ? 'alerte' : 'ok', av.action);
        return;
      }
      var r = pleins[0], jeu = nouveauJeu(r, fichier);
      choisir(jeu);
      garderImporte(jeu, true, true);
      var avis = avisFiltre(jeu);
      message(r.lignes.length.toLocaleString('fr-BE') + ' lignes et ' + r.colonnes.length + ' colonnes importées ; tuiles '
        + (r.config ? 'reprises de la feuille « configuration » (' + r.tuiles.length + ' tuile' + (r.tuiles.length > 1 ? 's' : '') + ((r.selecteurs || []).length ? ', ' + r.selecteurs.length + ' sélecteur' + (r.selecteurs.length > 1 ? 's' : '') : '') + ((r.derivees || []).length ? ', ' + r.derivees.length + ' colonne' + (r.derivees.length > 1 ? 's dérivées' : ' dérivée') : '') + ')' : 'proposées automatiquement') + (r.ignorees ? ' (' + r.ignorees + ' ligne(s) de configuration ignorée(s))' : '') + '.'
        + avis.texte, avis.action ? 'alerte' : 'ok', avis.action);
    }).catch(function (err) { message('Import impossible : ' + (err && err.message ? err.message : err), 'alerte'); });
  }

  // Jeu importé gardé dans le navigateur (IndexedDB) ; avecDonnees : données comprises (import, jeu rétabli). Échec à l'import
  // (place refusée, navigation privée) : signalé, le jeu reste utilisable jusqu'au rechargement.
  function garderImporte(jeu, avecDonnees, signaler) {
    return DemoStockage.garder(jeu, avecDonnees).then(function (ok) {
      if (!ok && signaler && jeux.indexOf(jeu) >= 0) {
        var m = $('message'); m.textContent += ' Ce navigateur n’a pas pu garder le jeu : il faudra le réimporter après un rechargement.';
      }
      return ok;
    });
  }
  // Jeux importés gardés : rechargés après le démarrage (lecture asynchrone), à la suite des jeux livrés. Configuration relue
  // avec la même validation que les jeux livrés ; refusée : tuiles proposées automatiquement.
  function rechargerImportes() {
    return DemoStockage.lire().then(function (liste) {
      liste.forEach(function (g) {
        if (jeux.concat(masques).some(function (j) { return j.id === g.id; })) return;
        var c = g.config, jeu = { id: g.id, n: g.n, nom: nomPris(g.nom) ? nomUnique(g.nom) : g.nom, renomme: g.renomme, lot: g.lot || null, description: g.description,
          lignes: g.lignes, colonnes: g.colonnes.slice(), selecteurs: [], derivees: [], champs: {}, ignorees: [], retirees: [] };
        if ((g.n || 0) > nImport) retenir('nImport', nImport = g.n);
        var okDer = Array.isArray(c.derivees) && derivationsValides(c.derivees, jeu.colonnes)
          && Array.isArray(c.retirees) && c.retirees.every(function (x) { return jeu.colonnes.indexOf(x) >= 0 && !c.derivees.some(function (d) { return d.source === x; }); });
        if (okDer) { jeu.derivees = c.derivees; jeu.retirees = c.retirees; }
        appliquerDerivees(jeu);
        var ok = okDer && Array.isArray(c.tuiles) && c.tuiles.every(function (t) { return tuileGardeeValide(t, jeu); })
          && Array.isArray(c.selecteurs) && c.selecteurs.every(function (x) { return !DemoSpec.erreursSelecteur(x, jeu.colonnes).length; })
          && !DemoSpec.erreursChamps(c.champs, jeu.colonnesDonnees.concat(jeu.derivesAppliquees)).length;
        if (!ok) { jeu.derivees = []; jeu.retirees = []; appliquerDerivees(jeu); jeu.tuiles = DemoAuto.proposer(jeu.lignes).tuiles; garderImporte(jeu, false); }
        else { jeu.tuiles = c.tuiles; jeu.selecteurs = c.selecteurs; jeu.champs = c.champs || {}; jeu.ignorees = Array.isArray(c.ignorees) ? c.ignorees : []; }
        jeux.push(jeu);
        if (jeuVoulu === jeu.id) choisir(jeu);
      });
      importsCharges = true;
      if (liste.length) majSelecteur();
      rendu();   // tuiles qui lisent un jeu importé : dessinées maintenant qu'il est là
      return liste.length;
    });
  }

  // Onglets d'outils du Tableau (Données, Colonnes dérivées, Libellés et couleurs, Colonnes, Qualité) : un seul panneau visible ; gardé.
  var OUTILS = ['donnees', 'derivees', 'libelles', 'colonnes', 'qualite'], outil = OUTILS.indexOf(prefs.outil) >= 0 ? prefs.outil : 'donnees';
  function majOutils(o) {
    OUTILS.forEach(function (x) {
      var t = document.querySelector('#outilsOnglets [data-outil="' + x + '"]'), oui = x === o;
      t.setAttribute('aria-selected', String(oui)); t.tabIndex = oui ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !oui;
    });
  }
  function voirOutil(o, focus) {
    if (OUTILS.indexOf(o) < 0) return;
    outil = o; retenir('outil', o); majOutils(o);
    var t = document.querySelector('#outilsOnglets [data-outil="' + o + '"]');
    if (focus) t.focus();
    t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  $('outilsOnglets').addEventListener('click', function (e) { var b = e.target.closest('[data-outil]'); if (b) voirOutil(b.dataset.outil, true); });
  $('outilsOnglets').addEventListener('keydown', function (e) {
    var k = OUTILS.indexOf(outil), d = { ArrowRight: 1, ArrowLeft: -1, Home: -k, End: OUTILS.length - 1 - k }[e.key]; if (d == null) return;
    e.preventDefault(); voirOutil(OUTILS[(k + d + OUTILS.length) % OUTILS.length], true);
  });

  // Modules de la page (js/formulaire.js, js/selecteurs.js, js/derivees.js) : ce qu'ils lisent et appellent d'app.js passe par ce contexte.
  var ctx = {
    courant: function () { return courant; },
    reanalyser: function (jeu) { if (jeu === courant) analyse = DemoAuto.colonnes(jeu.lignes); },
    analyse: function () { return analyse; }, choisir: function (jeu) { choisir(jeu); },
    jeux: function () { return jeux; }, jeu: function (id) { return trouverJeu(id); },
    garderConfig: garderConfig, rendu: function () { rendu(); }, message: message, libSelecteur: function (s) { return sel.cle(s); },
    appliquerDerivees: appliquerDerivees, voirOutil: function (o, focus) { voirOutil(o, focus); },
  };
  var form = DemoFormulaire.installer(ctx), sel = DemoSelecteurs.installer(ctx), derivees = DemoDerivees.installer(ctx), dico = DemoDictionnaire.installer(ctx), qual = DemoQualite.installer(ctx), cols = DemoColonnes.installer(ctx);
  ctx.retirerColonnes = function (noms) { return cols.retirer(noms); };   // contrôle de qualité : « Retirer la colonne » (vide)


  // ── Évènements ───────────────────────────────────────────────────────────────
  $('version').textContent = 'v' + StatsKit.version;
  if (/-dev$/.test(StatsKit.version)) $('version').title = 'Version de développement (branche main) : pas une version publiée';
  var menuJeu = menuDeroulant($('btnMenuJeu'), $('menuJeu'), preparerMenuJeu);
  // « + Ajouter une tuile » : Indicateur (KPI) ou Graphique, chacun son formulaire ; le menu se ferme en rendant le focus au bouton,
  // que la fenêtre lui rendra à sa fermeture
  var menuAjout = menuDeroulant($('btnAjout'), $('menuAjout'));
  $('mAjoutTuile').addEventListener('click', function () { menuAjout.fermer(true); form.ouvrir('tuile'); });
  $('mAjoutKpi').addEventListener('click', function () { menuAjout.fermer(true); form.ouvrir('kpi'); });
  $('mRenommer').addEventListener('click', function () { fermerMenu(false); ouvrirNom(); });
  $('mSupprimer').addEventListener('click', function () {
    if (this.getAttribute('aria-disabled') === 'true') { fermerMenu(true); message('Il faut garder au moins un jeu de données.', 'alerte'); return; }
    fermerMenu(true); demanderSuppressionJeu();
  });
  $('mRetablir').addEventListener('click', function () { fermerMenu(false); retablirJeux(); });
  $('formNom').addEventListener('submit', function (e) { e.preventDefault(); renommer($('nomJeu').value); });
  $('nomAnnuler').addEventListener('click', function () { fermerNom(); message(''); $('btnMenuJeu').focus(); });
  $('nomJeu').addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fermerNom(); message(''); $('btnMenuJeu').focus(); } });
  $('selJeu').addEventListener('change', function () { choisir(jeux.find(function (j) { return j.id === $('selJeu').value; })); message(''); });
  // Bouton (et non <label for>) : atteignable au clavier, il ouvre le choix du fichier.
  $('btnImport').addEventListener('click', function () { $('fichier').click(); });
  $('fichier').addEventListener('change', function () { var f = this.files[0]; if (f) importer(f); this.value = ''; });
  $('btnXlsx').addEventListener('click', function () {
    var b = this; if (!window.XLSX) message('Préparation du module Excel…');
    b.disabled = true;
    var autres = courant.tuiles.length - DemoIO.tuilesPropres(courant).length;
    DemoIO.exporterXlsx(courant).then(function () { message('Export Excel : feuille « donnees » + feuille « configuration » (tuiles et sélecteurs).' + (autres ? ' ' + autres + ' tuile' + (autres > 1 ? 's' : '') + ' d’un autre jeu de données non exportée' + (autres > 1 ? 's : leurs' : ' : ses') + ' données ne sont pas dans ce fichier.' : ''), 'ok'); })
      .catch(function (err) { message('Export Excel impossible : ' + (err && err.message ? err.message : err), 'alerte'); })
      .then(function () { b.disabled = false; });
  });
  $('btnAuto').addEventListener('click', function () {
    var p = DemoAuto.proposer(courant.lignes); courant.tuiles = p.tuiles; garderConfig(courant); message('Tuiles proposées automatiquement d’après les colonnes.', 'ok'); rendu();
  });
  // Retour aux tuiles d'origine du jeu (A / B / C), avec « Annuler ».
  $('btnOrigine').addEventListener('click', function () {
    var jeu = courant, avant = { tuiles: jeu.tuiles, selecteurs: jeu.selecteurs, derivees: jeu.derivees, champs: jeu.champs, retirees: jeu.retirees }, o = JSON.parse(ORIGINE[jeu.id]);
    jeu.tuiles = o.tuiles; jeu.selecteurs = o.selecteurs; jeu.derivees = o.derivees; jeu.champs = o.champs; jeu.retirees = o.retirees; appliquerDerivees(jeu); analyse = DemoAuto.colonnes(jeu.lignes); garderConfig(jeu); rendu();
    message('Tuiles d’origine rétablies.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      jeu.tuiles = avant.tuiles; jeu.selecteurs = avant.selecteurs; jeu.derivees = avant.derivees; jeu.champs = avant.champs; jeu.retirees = avant.retirees; appliquerDerivees(jeu);
      if (courant === jeu) analyse = DemoAuto.colonnes(jeu.lignes); garderConfig(jeu); rendu(); message('Modifications rétablies.', 'ok');
    } });
  });
  form.voirJson(prefs.json === true);
  $('btnJson').addEventListener('click', function () { var oui = $('pJson').hidden; form.voirJson(oui); retenir('json', oui); if (oui) $('fJson').focus(); });
  function actionTuile(b) {
    if (b.dataset.modifier != null) form.ouvrir(form.genreDe(courant.tuiles[+b.dataset.modifier]), +b.dataset.modifier);   // formulaire de son objet
    else if (b.dataset.supprimer != null) demanderSuppression(+b.dataset.supprimer);
    else if (b.dataset.dupliquer != null) dupliquer(+b.dataset.dupliquer);
    else if (b.dataset.png != null) { var p = document.querySelector('#grille .carte[data-k="' + b.dataset.png + '"] .sk-png'); if (p) p.click(); }
    else if (b.dataset.csv != null) csvTuile(+b.dataset.csv);
    else if (b.dataset.largeur != null) largeurTuile(+b.dataset.largeur);
    else if (b.dataset.menuTuile != null) ouvrirMenuTuile(b);
  }
  // Données d'une tuile en CSV (« ; », virgule décimale, BOM pour Excel) : ce que montre le graphique (une ligne par catégorie,
  // une colonne par série), ou, pour les tuiles sans catégories (nuage, Gantt, table…), ses lignes filtrées.
  var apis = [];
  function csvTuile(k) {
    var t = courant.tuiles[k], a = apis[k]; if (!t || !a) return;
    var cel = function (v) { v = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var its = (a.api && a.api.items) || [], lignes, tete;
    if (its.length && its.every(function (i) { return i && i.cle != null && typeof i.valeur === 'number'; })) {
      var ser = a.conf.series && a.conf.series.valeurs, cles = [];
      if (ser) its.forEach(function (i) { Object.keys(i.series || {}).forEach(function (c) { if (cles.indexOf(c) < 0) cles.push(c); }); });
      var dch = (t.dimension || {}).champ, dn = dch && DemoSpec.entreeChamp(DemoSpec.champsDuJeu(courant), dch); tete = [(dn && dn.nom) || dch || 'catégorie'].concat(cles.length ? cles.map(function (c) { return (ser[c] && ser[c].libelle) || c; }) : []).concat(['total']);
      lignes = its.map(function (i) { return [i.libelle != null ? i.libelle : i.cle].concat(cles.map(function (c) { return (i.series || {})[c] || 0; })).concat([i.valeur]); });
    } else {
      var cols = courant.colonnes.slice(); tete = cols;
      lignes = a.lignes.map(function (r) { return cols.map(function (c) { return r[c]; }); });
    }
    var txt = '\ufeff' + [tete].concat(lignes).map(function (l) { return l.map(cel).join(';'); }).join('\r\n');
    // nom de fichier sûr partout (comme l'image PNG de StatsKit) : sans accents ni ponctuation
    var nomF = String(t.titre || t.type).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'tuile', u = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    var l = document.createElement('a'); l.href = u; l.download = nomF + '.csv'; document.body.appendChild(l); l.click(); l.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 1000);
    message('Données de « ' + (t.titre || t.type) + ' » enregistrées (« ' + nomF + '.csv », ' + lignes.length + ' lignes).', 'ok');
  }
  // Pleine largeur ↔ demi-largeur (comme le champ « Largeur » du formulaire)
  function largeurTuile(k) {
    var t = courant.tuiles[k]; if (!t) return;
    if (t.large) delete t.large; else t.large = true;
    garderConfig(courant); rendu();
    var b = document.querySelector('#grille [data-menu-tuile="' + k + '"]'); if (b) b.focus();
  }
  $('grille').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) actionTuile(b); });
  // Menu « ⋯ » d'une tuile : sous le bouton (au-dessus s'il n'y a pas la place), flèches ↑ ↓, Échap.
  var menuDe = null;
  function fermerMenuTuile(rendre) {
    if (!menuDe) return;
    var b = menuDe; menuDe = null; $('menuTuile').hidden = true; b.setAttribute('aria-expanded', 'false');
    if (rendre && b.isConnected) b.focus();
  }
  function ouvrirMenuTuile(b) {
    if (menuDe === b) { fermerMenuTuile(true); return; }
    fermerMenuTuile(false);
    var k = b.dataset.menuTuile, m = $('menuTuile'), t = courant.tuiles[+k] || {}, nom = t.titre || t.type || '';
    var chiffre = t.type === 'kpi' && !t.dimension && !t.mesures, png = !!document.querySelector('#grille .carte[data-k="' + k + '"] .sk-png');
    m.setAttribute('aria-label', 'Actions de la tuile « ' + nom + ' »');
    m.innerHTML = '<button type="button" role="menuitem" data-modifier="' + k + '"><span aria-hidden="true">✏️</span> Modifier</button>'
      + '<button type="button" role="menuitem" data-dupliquer="' + k + '"><span aria-hidden="true">⧉</span> Dupliquer</button>'
      + (png ? '<button type="button" role="menuitem" data-png="' + k + '"><span aria-hidden="true">⬇</span> Image (PNG)</button>' : '')
      + (chiffre || !apis[+k] ? '' : '<button type="button" role="menuitem" data-csv="' + k + '"><span aria-hidden="true">⬇</span> Données (CSV)</button>')
      + (chiffre ? '' : '<button type="button" role="menuitem" data-largeur="' + k + '"><span aria-hidden="true">' + (t.large ? '⇥' : '⤢') + '</span> ' + (t.large ? 'Demi-largeur' : 'Pleine largeur') + '</button>')
      + '<hr role="separator">'
      + '<button type="button" role="menuitem" data-supprimer="' + k + '" class="menu-suppr"><span aria-hidden="true">✕</span> Supprimer</button>';
    m.hidden = false; menuDe = b; b.setAttribute('aria-expanded', 'true');
    var r = b.getBoundingClientRect(), mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, r.right - mw)) + 'px';
    m.style.top = (r.bottom + mh + 8 <= window.innerHeight ? r.bottom + 4 : Math.max(8, r.top - mh - 4)) + 'px';
    m.querySelector('button').focus();
  }
  $('menuTuile').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var d = menuDe; fermerMenuTuile(false);
    if (d && d.isConnected) d.focus();   // focus sur « ⋯ » : une fenêtre ouverte par l'action (formulaire, confirmation) l'y rendra
    actionTuile(b);
    if (d && d.isConnected && !document.querySelector('dialog[open]') && (b.dataset.png != null || b.dataset.csv != null)) d.focus();
  });
  $('menuTuile').addEventListener('keydown', function (e) {
    var l = Array.from($('menuTuile').querySelectorAll('button')), i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); fermerMenuTuile(true); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l[e.key === 'Home' ? 0 : l.length - 1].focus(); }
    else if (e.key === 'Tab') fermerMenuTuile(false);
  });
  document.addEventListener('pointerdown', function (e) { if (menuDe && !e.target.closest('#menuTuile') && e.target.closest('[data-menu-tuile]') !== menuDe) fermerMenuTuile(false); });
  window.addEventListener('resize', function () { fermerMenuTuile(false); });
  window.addEventListener('scroll', function () { fermerMenuTuile(false); }, { passive: true });
  $('ongletsTableaux').addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) voirTableau(b.dataset.jeu); });
  $('ongletsTableaux').addEventListener('keydown', function (e) {
    var l = Array.prototype.slice.call(this.querySelectorAll('[role="tab"]')), k = l.indexOf(document.activeElement);
    var d = { ArrowRight: 1, ArrowLeft: -1, Home: -k, End: l.length - 1 - k }[e.key]; if (d == null || k < 0) return;
    e.preventDefault(); voirTableau(l[(k + d + l.length) % l.length].dataset.jeu);
  });
  $('btnOuvrirTableau').addEventListener('click', function () { var j = trouverJeu(tableauVu); if (j && jeux.indexOf(j) >= 0) choisir(j); });
  $('ongletsPage').addEventListener('click', function (e) {
    var b = e.target.closest('[role="tab"]'); if (!b) return; onglet = b.dataset.onglet; retenir('onglet', onglet); rendu(); b.focus();
  });
  $('ongletsPage').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onglet = onglet === 'graphes' ? 'tableau' : 'graphes'; retenir('onglet', onglet); rendu(); document.querySelector('#ongletsPage [role="tab"][aria-selected="true"]').focus();
  });
  // Thème : celui choisi (bouton, gardé) ; sinon celui du système, suivi en direct tant qu'aucun choix n'est gardé.
  var themeSysteme = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function theme(t) {
    var sombre = t === 'dark';
    document.documentElement.setAttribute('data-theme', sombre ? 'dark' : 'light');
    $('btnTheme').setAttribute('aria-pressed', String(sombre));
  }
  $('btnTheme').addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; theme(t); retenir('theme', t);
  });
  function colonnes(n) {
    var b = document.querySelector('#choixCols button[data-cols="' + n + '"]'); if (!b) return;
    $('grille').setAttribute('data-cols', String(n));
    document.querySelectorAll('#choixCols button').forEach(function (x) {
      x.classList.toggle('actif', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
  }
  $('selPalette').innerHTML = form.optionsPalette('Couleurs des tuiles');
  function palette(nom) { palettePage = nom && StatsKit.PALETTES[nom] ? nom : ''; $('selPalette').value = palettePage; form.apercu($('apercuPalette'), palettePage); $('lblDico').hidden = !palettePage; }
  $('selPalette').addEventListener('change', function () { palette(this.value); retenir('palette', palettePage); rendu(); });
  $('chkDico').addEventListener('change', function () { garderDico = this.checked; retenir('couleursDico', garderDico); rendu(); });
  $('choixCols').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-cols]'); if (!b) return;
    colonnes(b.getAttribute('data-cols')); retenir('cols', b.getAttribute('data-cols'));
  });

  // Reprise des préférences (valeurs inconnues ignorées)
  if (prefs.theme === 'dark' || prefs.theme === 'light') theme(prefs.theme);
  else if (themeSysteme) theme(themeSysteme.matches ? 'dark' : 'light');
  if (themeSysteme && themeSysteme.addEventListener) themeSysteme.addEventListener('change', function (e) { if (prefs.theme !== 'dark' && prefs.theme !== 'light') theme(e.matches ? 'dark' : 'light'); });
  if (['1', '2', '3'].indexOf(String(prefs.cols)) >= 0) colonnes(prefs.cols);
  if (typeof prefs.palette === 'string') palette(prefs.palette);
  if (prefs.couleursDico === false) { garderDico = false; $('chkDico').checked = false; }
  if (prefs.onglet === 'graphes' || prefs.onglet === 'tableau') onglet = prefs.onglet;
  courant = jeux.find(function (j) { return j.id === prefs.jeu; }) || courant;

  var voulu = jeuVoulu;
  window.Demo = { jeux: jeux, choisir: choisir, importer: importer, courant: function () { return courant; } };   // pour les tests
  choisir(courant);
  jeuVoulu = voulu;   // un jeu importé voulu est choisi à son chargement, si l'on n'a pas choisi un autre jeu entre-temps
  window.Demo.charges = rechargerImportes();   // promesse : nombre de jeux importés rechargés (tests)
})();
