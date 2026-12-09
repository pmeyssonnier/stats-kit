/* demo/js/app.js — page de démonstration de StatsKit : choix du jeu de données (A, B ou importé), onglets
 * « Graphiques » (indicateurs + tuiles) et « Tableau », import / export CSV et Excel, tuiles proposées automatiquement,
 * fenêtre « Ajouter / Modifier une tuile » (formulaire en onglets Données · Apparence · Détail au clic ; JSON synchronisé, affiché à côté sur demande) ; sur chaque tuile : ⠿ déplacer (glisser ou flèches), ⧉ dupliquer, ⬇ PNG, ✏️ modifier, ✕ supprimer (après confirmation). Tout reste dans le navigateur (aucun envoi).
 *   Gardés d'une ouverture à l'autre, dans ce navigateur : les PRÉFÉRENCES D'AFFICHAGE (onglet, colonnes, thème, palette, JSON affiché, jeu A / B / C ;
 *   localStorage « statskit-demo.prefs ») et la CONFIGURATION des jeux A, B et C (KPI et tuiles modifiés : détail au clic, types,
 *   mesures… ; sélecteurs ; colonnes dérivées ; « statskit-demo.config », bouton « ↺ Tuiles d'origine » pour l'effacer) — jamais les données, ni un jeu importé.
 *   Onglet Tableau : « + Colonne dérivée » (année, trimestre, semestre ou numéro du mois d'une colonne de dates / mois) ; ✕ la retire
 *   (refusé tant qu'un KPI, une tuile ou un sélecteur s'en sert).
 * Script CLASSIQUE ; dépend de StatsKit (lib/stats-kit.js), DemoSpec, DemoAuto, DemoIO, DemoTableau, DemoDonnees, DemoDerivees (js/derivees.js), DemoSelecteurs (js/selecteurs.js).
 */
/* global StatsKit, DemoSpec, DemoAuto, DemoIO, DemoTableau, DemoDonnees, DemoDerivees, DemoSelecteurs */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var derivationsValides = DemoDerivees.derivationsValides, appliquerDerivees = DemoDerivees.appliquer;   // js/derivees.js
  // Préférences d'affichage : confort propre à ce navigateur, sans effet si le stockage est refusé (navigation privée, file://…).
  var CLE_PREFS = 'statskit-demo.prefs';
  function lireStockage(cle) { try { var p = JSON.parse(localStorage.getItem(cle) || '{}'); return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; } catch (_e) { return {}; } }
  function ecrireStockage(cle, o) { try { if (Object.keys(o).length) localStorage.setItem(cle, JSON.stringify(o)); else localStorage.removeItem(cle); } catch (_e) { /* stockage refusé : rien n'est gardé */ } }
  var prefs = lireStockage(CLE_PREFS);
  function retenir(cle, val) { prefs[cle] = val; ecrireStockage(CLE_PREFS, prefs); }
  // Configuration des jeux A / B / C (KPI + tuiles) : gardée telle que modifiée ; { id: { kpis, tuiles } }, seulement si elle diffère
  // de l'origine. Relue avec la même validation que l'onglet JSON : un jeu dont un KPI ou une tuile est refusé repart de l'origine.
  var CLE_CONFIG = 'statskit-demo.config';
  var configs = lireStockage(CLE_CONFIG), ORIGINE = {};
  var jeux = DemoDonnees.jeux.map(function (j) {
    var jeu = Object.assign({ colonnes: Object.keys(j.lignes[0] || {}) }, j);
    ORIGINE[j.id] = JSON.stringify({ kpis: j.kpis, tuiles: j.tuiles, selecteurs: j.selecteurs || [], derivees: j.derivees || [] });
    var o = JSON.parse(ORIGINE[j.id]), c = configs[j.id];   // copies : les modifications ne touchent pas DemoDonnees
    // colonnes dérivées d'abord : les tuiles gardées peuvent s'en servir
    var okDer = c && (c.derivees == null || (Array.isArray(c.derivees) && derivationsValides(c.derivees, jeu.colonnes)));
    jeu.derivees = okDer && c.derivees ? c.derivees : o.derivees; appliquerDerivees(jeu);
    var ok = okDer && Array.isArray(c.kpis) && Array.isArray(c.tuiles)
      && c.kpis.every(function (k) { return k && typeof k === 'object' && !DemoSpec.erreursKpi(k, jeu.colonnes).length; })
      && c.tuiles.every(function (t) { return t && typeof t === 'object' && !DemoSpec.erreurs(t, jeu.colonnes).length; })
      && (c.selecteurs == null || (Array.isArray(c.selecteurs) && c.selecteurs.every(function (s) { return !DemoSpec.erreursSelecteur(s, jeu.colonnes).length; })));
    if (c && !ok) { delete configs[j.id]; jeu.derivees = o.derivees; appliquerDerivees(jeu); }
    jeu.kpis = ok ? c.kpis : o.kpis; jeu.tuiles = ok ? c.tuiles : o.tuiles; jeu.selecteurs = ok && c.selecteurs ? c.selecteurs : o.selecteurs;
    return jeu;
  });
  ecrireStockage(CLE_CONFIG, configs);   // une configuration refusée est effacée
  function etat(jeu) { return { kpis: jeu.kpis, tuiles: jeu.tuiles, selecteurs: jeu.selecteurs || [], derivees: jeu.derivees || [] }; }
  function modifie(jeu) { return Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id) && JSON.stringify(etat(jeu)) !== ORIGINE[jeu.id]; }
  // À appeler après chaque changement de KPI ou de tuile (ajout, modification, suppression, annulation, tuiles automatiques).
  function garderConfig(jeu) {
    if (!Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id)) return;   // jeu importé : ses données ne sont pas gardées, sa configuration non plus
    if (modifie(jeu)) configs[jeu.id] = etat(jeu); else delete configs[jeu.id];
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
  var courant = jeux[0], onglet = 'graphes', analyse = [], nImport = 0;
  var edition = null;   // indice de la tuile ouverte dans la fenêtre de modification (null : ajout)
  var sousOnglet = 'donnees';   // onglet du formulaire de tuile : 'donnees' | 'apparence' | 'detail'
  var dernierJson = '', dernierRefus = '';   // JSON écrit par le formulaire (ou dernier JSON valide appliqué) ; raison d'un formulaire incomplet
  var genreDlg = 'tuile'; // objet édité dans la fenêtre : 'tuile' | 'kpi' (edition = son indice dans courant.tuiles ou courant.kpis)
  // Types : registre de StatsKit (libellé, famille, champs du formulaire, pleine largeur conseillée).
  function typeInfo(t) { return Object.prototype.hasOwnProperty.call(StatsKit.types, t) ? StatsKit.types[t] : null; }
  function typeLib(t) { var T = typeInfo(t); return T ? T.libelle : t; }
  function surAxe(t) { var T = typeInfo(t); return !!T && T.famille === 'axes'; }
  // Palettes : celles de StatsKit, avec un libellé ; la palette de la PAGE (préférence) s'applique aux tuiles qui n'ont pas la leur.
  var PALETTES_LIB = { defaut: 'StatsKit (par défaut)', daltonisme: 'Daltonisme (Okabe-Ito)', contrastee: 'Contrastée', vive: 'Vive', pastel: 'Pastel',
    terre: 'Terre', bleus: 'Bleus (dégradé)', verts: 'Verts (dégradé)', chaude: 'Chaude (dégradé)', viridis: 'Viridis (dégradé)', gris: 'Gris (dégradé)' };
  function optionsPalette(vide) {
    return '<option value="">' + esc(vide) + '</option>' + Object.keys(StatsKit.PALETTES).map(function (k) { return '<option value="' + esc(k) + '">' + esc(PALETTES_LIB[k] || k) + '</option>'; }).join('');
  }
  function apercu(el, nom) { el.innerHTML = nom && StatsKit.PALETTES[nom] ? StatsKit.PALETTES[nom].slice(0, 8).map(function (c) { return '<i style="background:' + esc(c) + '"></i>'; }).join('') : ''; }
  var palettePage = '';
  // Champs du formulaire selon le type, d'après ses « champs » dans le registre de StatsKit : data-champ="x" (affiché si le type
  // lit x), data-sans-champ="x" (affiché s'il ne le lit pas). Nuage / bulles → axes x / y ; bulles → taille (ou regroupement) ;
  // carte → fond, liaison aux zones ou lat / lon ; combine → mesure de la ligne. Les bulles par ligne n'ont ni mesure ni détail.
  function selonType() {
    var type = $('fType').value, champs = (typeInfo(type) || { champs: [] }).champs;
    document.querySelectorAll('#pForm [data-champ]').forEach(function (e) { e.hidden = champs.indexOf(e.getAttribute('data-champ')) < 0; });
    document.querySelectorAll('#pForm [data-sans-champ]').forEach(function (e) { e.hidden = champs.indexOf(e.getAttribute('data-sans-champ')) >= 0; });
    var parLigne = type === 'bulles' && $('fTaille').value !== '';
    if (parLigne) document.querySelectorAll('#pForm .si-mesure, #sDetail [data-champ="detail"]').forEach(function (e) { e.hidden = true; });
    // Titre et mesure du détail : seulement avec une colonne de détail (pas pour le Sankey : 3ᵉ niveau) ; colonne si la mesure en a une
    if (!parLigne && type !== 'nuage') {
      var sansDet = !$('fDetail').value || type === 'sankey';
      document.querySelectorAll('#sDetail .si-detail').forEach(function (e) { e.hidden = sansDet; });
      if (!sansDet) $('lblDetChamp').hidden = !$('fDetMesure').value || $('fDetMesure').value === 'compte';
    }
    $('fFiltreVal').closest('label').hidden = !$('fFiltreChamp').value;
    if (type === 'bulles' && !parLigne) $('fEtiq').closest('label').hidden = true;   // une bulle par catégorie : son nom est la catégorie
    $('fCouleur').closest('label').hidden = $('fCouleurMode').value !== 'unique';
    $('kCouleur').closest('label').hidden = $('kCouleurMode').value !== 'unique';
    var cDim = analyse.find(function (c) { return c.nom === $('fDim').value; }) || {};
    if (cDim.genre === 'nombre') $('fTop').closest('label').hidden = true;   // colonne numérique : des tranches, pas de top N
    var points = type === 'carte' && $('fCleFond').value === '';
    document.querySelectorAll('#pForm .si-points').forEach(function (e) { e.hidden = !points; });
    $('lblDim').textContent = type === 'gantt' ? 'Une rangée par (tâche)' : type === 'nuage' ? ($('fSerie').value ? 'Catégorie (infobulle)' : 'Couleur des points') : type === 'bulles' ? (parLigne ? ($('fSerie').value ? 'Catégorie (infobulle)' : 'Couleur des bulles') : 'Une bulle par')
      : type === 'heatmap' ? 'Lignes' : type === 'carte' ? (points ? 'Un point par' : 'Codes des zones') : surAxe(type) ? 'Axe horizontal' : 'Dimension';
    $('lblSerie').textContent = type === 'heatmap' ? 'Colonnes' : 'Série';
  }
  // Propriétés du fond choisi (codes pays, province, région…) ; « Points » : bulles placées par latitude / longitude.
  function majCles() {
    var f = DemoSpec.fond($('fFond').value), v = $('fCleFond').value;
    $('fCleFond').innerHTML = (f ? Object.keys(f.cles).map(function (k) { return '<option value="' + esc(k) + '">' + esc(k + ' — ' + f.cles[k]) + '</option>'; }).join('') : '')
      + '<option value="">Points (latitude / longitude)</option>';
    if ([].some.call($('fCleFond').options, function (o) { return o.value === v; })) $('fCleFond').value = v;
  }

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
  function itemsMenu() { return Array.prototype.filter.call($('menuJeu').querySelectorAll('[role="menuitem"]'), function (b) { return !b.hidden; }); }
  function ouvrirMenu() {
    var seul = jeux.length < 2;
    $('mSupprimer').setAttribute('aria-disabled', String(seul));
    $('mSupprimer').title = seul ? 'Il faut garder au moins un jeu de données.' : '';
    $('mRetablir').hidden = !masques.length;
    $('mRetablir').textContent = '↺ Rétablir les jeux de démonstration (' + masques.length + ')';
    $('menuJeu').hidden = false; $('btnMenuJeu').setAttribute('aria-expanded', 'true'); itemsMenu()[0].focus();
  }
  function fermerMenu(focus) {
    if ($('menuJeu').hidden) return;
    $('menuJeu').hidden = true; $('btnMenuJeu').setAttribute('aria-expanded', 'false'); if (focus) $('btnMenuJeu').focus();
  }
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
    jeux.splice(k, 1); if (!importe(jeu)) { masques.push(jeu); garderNomsMasques(); }
    choisir(jeux[Math.max(0, k - 1)]); $('selJeu').focus();
    message('Jeu « ' + jeu.nom + ' » supprimé.', 'ok', { libelle: 'Annuler', fn: function () {
      var m = masques.indexOf(jeu); if (m >= 0) masques.splice(m, 1);
      if (nomPris(jeu.nom, jeu)) jeu.nom = nomUnique(jeu.nom);
      jeux.splice(Math.min(k, jeux.length), 0, jeu); garderNomsMasques(); choisir(jeu); message('Jeu « ' + jeu.nom + ' » rétabli.', 'ok');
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
    if (!importe(courant)) garderNomsMasques();
    majSelecteur(); $('selJeu').focus();
    if (nom !== avant) message('Jeu renommé : « ' + nom + ' »' + (importe(courant) ? ' (gardé dans l’export Excel).' : '.'), 'ok'); else message('');
    return true;
  }
  function choisir(jeu) { courant = jeu; if (DemoDonnees.jeux.some(function (j) { return j.id === jeu.id; })) retenir('jeu', jeu.id); edition = null; sel.replier(); analyse = DemoAuto.colonnes(jeu.lignes); majSelecteur(); rendu(); }

  // ── Onglets ──────────────────────────────────────────────────────────────────
  function majOnglets() {
    document.querySelectorAll('#ongletsPage [role="tab"]').forEach(function (b) {
      var actif = b.dataset.onglet === onglet; b.setAttribute('aria-selected', actif ? 'true' : 'false'); b.tabIndex = actif ? 0 : -1;
    });
    $('pGraphes').hidden = onglet !== 'graphes'; $('pTableau').hidden = onglet !== 'tableau';
  }

  // ── Sélecteurs (barre au-dessus des onglets) et hiérarchies (fenêtre « Niveaux ») → js/selecteurs.js ──
  // ── Colonnes dérivées : fenêtre « Créer une colonne dérivée » (onglet Tableau) → js/derivees.js ──

  // ── Rendu ────────────────────────────────────────────────────────────────────
  function rendu() {
    sel.viderCache();
    var page = sel.lignesPour(null), nf = page.length !== courant.lignes.length || sel.actifs().length;
    $('description').textContent = courant.description || '';
    $('resume').textContent = (nf ? page.length.toLocaleString('fr-BE') + ' lignes retenues sur ' : '') + courant.lignes.length.toLocaleString('fr-BE') + ' lignes · ' + courant.colonnes.length + ' colonnes · '
      + courant.tuiles.length + ' tuile' + (courant.tuiles.length > 1 ? 's' : '');
    majOnglets(); sel.barre();
    $('btnOrigine').hidden = !modifie(courant);
    if (onglet === 'tableau') { derivees.listeDerivees(); DemoTableau.dessiner($('tableau'), page === courant.lignes ? courant : Object.assign({}, courant, { lignes: page }), analyse); return; }
    // KPI : chacun sur ses lignes (sélecteurs qui le concernent)
    var defs = DemoSpec.versIndicateurs(courant.kpis);
    defs.forEach(function (d, k) { var L = sel.lignesPour(courant.kpis[k]); if (L !== courant.lignes) d.lignes = L; });
    StatsKit.indicateurs('kpis', courant.lignes, defs);
    // ✏️ et ✕ sur chaque KPI (même ordre que courant.kpis)
    [].forEach.call($('kpis').querySelectorAll('.sk-kpi'), function (el, k) {
      var nom = esc(courant.kpis[k].libelle);
      el.classList.toggle('en-edition', genreDlg === 'kpi' && edition === k);
      var act = document.createElement('span'); act.className = 'kpi-actions';
      act.innerHTML = '<button type="button" class="tuile-ico" data-modifier-kpi="' + k + '" title="Modifier" aria-label="Modifier le KPI « ' + nom + ' »">✏️</button>'
        + '<button type="button" class="tuile-ico" data-supprimer-kpi="' + k + '" title="Supprimer" aria-label="Supprimer le KPI « ' + nom + ' »">✕</button>';
      el.appendChild(act);
    });
    var grille = $('grille');
    grille.innerHTML = '';
    courant.tuiles.forEach(function (t, k) {
      var carte = document.createElement('section');
      var nom = esc(t.titre || t.type);
      carte.className = 'carte' + (t.large ? ' large' : '') + (genreDlg === 'tuile' && edition === k ? ' en-edition' : '');
      carte.innerHTML = '<div class="bloc"></div>';
      grille.appendChild(carte);
      var bloc = carte.querySelector('.bloc');
      if (t.largeurLibelles) bloc.style.setProperty('--sk-lbl', t.largeurLibelles + 'px');
      var conf = DemoSpec.versConfig(t);
      if (conf.palette == null && palettePage) { conf.palette = palettePage; conf.imposerPalette = true; }
      // Sélecteurs qui filtrent cette tuile (valeurs retenues) ; une carte filtrée se cadre sur la sélection (pas sur tout le fond)
      var f = sel.actifs().filter(function (s) { return !(t.horsSelecteurs || []).includes(sel.cle(s)); });
      if (f.length && conf.cadrage === 'fond') conf.cadrage = 'donnees';
      if (f.length && conf.cleFond) conf.sansDonnee = false;   // carte de zones filtrée : seulement les zones retenues (ex. les pays du continent)
      conf.auRepli = function (nomSvg) { message('Image enregistrée en SVG (« ' + nomSvg + ' ») : ce navigateur refuse l’export PNG.', 'alerte'); };
      try { StatsKit.bloc(bloc, DemoSpec.lignesDe(t, sel.lignesPour(t)), conf); }
      catch (e) { bloc.innerHTML = '<p class="erreur">Tuile impossible à dessiner : ' + esc(e.message) + '</p>'; }
      // ✏️ et ✕ en haut à droite, à côté du ⬇ PNG de StatsKit (data-sk-hors-image : absents de l'image exportée)
      var tete = bloc.querySelector('.sk-entete');
      if (!tete) { tete = document.createElement('div'); tete.className = 'sk-entete'; tete.innerHTML = '<div class="sk-titre">' + nom + '</div>'; bloc.insertBefore(tete, bloc.firstChild); }
      var act = document.createElement('span'); act.className = 'tuile-actions'; act.setAttribute('data-sk-hors-image', '');
      // ⠿ poignée (à gauche du titre) : glisser (souris ou doigt) pour déplacer la tuile, ou flèches du clavier ; ⧉ dupliquer
      carte.dataset.k = k;
      var poi = document.createElement('span'); poi.className = 'tuile-poignee-zone'; poi.setAttribute('data-sk-hors-image', '');
      poi.innerHTML = '<button type="button" class="tuile-ico tuile-poignee" data-deplacer="' + k + '" title="Déplacer (glisser, ou flèches ← → du clavier)" aria-label="Déplacer la tuile « ' + nom + ' » (position ' + (k + 1) + ' sur ' + courant.tuiles.length + ', flèches pour la déplacer)">⠿</button>';
      tete.insertBefore(poi, tete.firstChild);   // poignée à gauche, devant le titre
      act.innerHTML = '<button type="button" class="tuile-ico" data-dupliquer="' + k + '" title="Dupliquer" aria-label="Dupliquer la tuile « ' + nom + ' »">⧉</button>'
        + '<button type="button" class="tuile-ico" data-modifier="' + k + '" title="Modifier" aria-label="Modifier la tuile « ' + nom + ' »">✏️</button>'
        + '<button type="button" class="tuile-ico" data-supprimer="' + k + '" title="Supprimer" aria-label="Supprimer la tuile « ' + nom + ' »">✕</button>';
      tete.appendChild(act);
      // Sélecteurs qui filtrent cette tuile : rappelés sous le titre
      if (f.length) {
        var note = document.createElement('p'); note.className = 'tuile-filtre';
        note.textContent = '🔎 ' + f.map(function (s) { return sel.cle(s) + ' : ' + sel.resume(s, 4); }).join(' · ');
        tete.parentNode.insertBefore(note, tete.nextSibling);
      }
    });
    if (!courant.tuiles.length) grille.innerHTML = '<p class="vide">Aucune tuile. Ajoutez une tuile ou générez les tuiles automatiques.</p>';
    majFormulaire();
  }

  // ── Formulaire « Ajouter une tuile » ─────────────────────────────────────────
  function options(liste, vide) {
    return (vide ? '<option value="">' + esc(vide) + '</option>' : '') + liste.map(function (c) { return '<option value="' + esc(c.nom) + '">' + esc(c.nom) + '</option>'; }).join('');
  }
  // Filtre de la tuile : valeurs de la colonne choisie (triées), pour « … égale à ».
  function majFiltreVal(v) {
    var c = $('fFiltreChamp').value, vus = new Set();
    if (c) courant.lignes.forEach(function (r) { vus.add(r[c] == null ? '' : String(r[c])); });
    $('fFiltreVal').innerHTML = Array.from(vus).sort(function (a, b) { return a.localeCompare(b, 'fr', { numeric: true }); })
      .map(function (x) { return '<option value="' + esc(x) + '">' + esc(x === '' ? '(vide)' : x) + '</option>'; }).join('');
    if (v != null) $('fFiltreVal').value = String(v);
  }
  // Couleur dans un <input type="color"> (#rrggbb seulement) : une couleur écrite autrement (« teal », rgb()…) est gardée telle
  // quelle tant que l'on ne touche pas au sélecteur de couleur.
  function couleurVers(inp, c) {
    var h = /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + c.slice(1).replace(/./g, '$&$&') : '#1a237e';
    inp.value = h.toLowerCase(); inp.dataset.orig = c || ''; inp.dataset.hex = inp.value;
  }
  function couleurDe(inp) { return inp.dataset.orig && inp.value === inp.dataset.hex ? inp.dataset.orig : inp.value; }
  function colonneDates(col) {
    var v = []; courant.lignes.some(function (r) { var x = r[col]; if (x !== '' && x != null) v.push(x); return v.length >= 300; });
    if (!v.length || (v.every(function (x) { return typeof x === 'number'; }) && new Set(v).size > 60 && !v.every(function (x) { return x > 20000 && x < 100000; }))) return false;
    return v.filter(function (x) { return StatsKit.lireDate(x) != null; }).length >= v.length * 0.8;
  }
  function majFormulaire() {
    var utiles = analyse.filter(function (c) { return c.genre !== 'vide'; }), nums = analyse.filter(function (c) { return c.genre === 'nombre' || c.genre === 'categorie'; });
    $('fType').innerHTML = DemoSpec.TYPES.map(function (t) { return '<option value="' + t + '">' + esc(typeLib(t)) + '</option>'; }).join('');
    $('fDim').innerHTML = options(utiles);
    $('fSerie').innerHTML = options(analyse.filter(function (c) { return c.genre === 'categorie'; }), '(aucune)');
    $('fChamp').innerHTML = options(nums, '—'); $('fDetChamp').innerHTML = options(nums, '—');
    $('fChampL').innerHTML = options(nums, '—');
    $('fFiltreChamp').innerHTML = options(utiles.filter(function (c) { return c.distincts <= 500; }), '(toutes les lignes)'); majFiltreVal();
    var nombres = analyse.filter(function (c) { return c.genre === 'nombre'; });
    $('fX').innerHTML = options(nombres); $('fY').innerHTML = options(nombres);
    if (nombres.length > 1) $('fY').selectedIndex = 1;
    var numeriques = analyse.filter(function (c) { return c.numerique && c.genre !== 'vide'; });   // taille, latitude, longitude
    $('fTaille').innerHTML = '<option value="">(une bulle par catégorie : taille = mesure)</option>' + options(numeriques);
    $('fLat').innerHTML = options(numeriques); $('fLon').innerHTML = options(numeriques);
    $('fEtiq').innerHTML = options(utiles, '(aucun : la catégorie)');
    // Gantt : colonnes de dates (au moins 80 % des valeurs renseignées lisibles par StatsKit.lireDate), début puis fin
    var dates = analyse.filter(function (c) { return c.genre !== 'vide' && colonneDates(c.nom); });
    $('fDebut').innerHTML = options(dates); $('fFin').innerHTML = options(dates);
    var dDeb = dates.find(function (c) { return /d[ée]but|start|depuis/i.test(c.nom); }), dFin = dates.find(function (c) { return /^fin|fin$|_fin|end|jusqu/i.test(c.nom); });
    if (dDeb) $('fDebut').value = dDeb.nom; if (dFin) $('fFin').value = dFin.nom; else if (dates.length > 1) $('fFin').selectedIndex = 1;
    $('fAvance').innerHTML = options(numeriques, '(aucun)');   // numériques : 0 / 25 / 50 / 100 % = peu de valeurs distinctes
    var cAv = numeriques.find(function (c) { return /avanc|progr|r[ée]alis/i.test(c.nom); }); if (cAv) $('fAvance').value = cAv.nom;
    ['lat', 'lon'].forEach(function (a) { var c = numeriques.find(function (x) { return new RegExp('^(' + a + '|' + (a === 'lat' ? 'latitude' : 'longitude|lng') + ')$', 'i').test(x.nom); }); if (c) $(a === 'lat' ? 'fLat' : 'fLon').value = c.nom; });
    var fonds = window.DemoFonds || {};
    $('fFond').innerHTML = Object.keys(fonds).map(function (k) { return '<option value="' + esc(k) + '">' + esc(fonds[k].libelle) + '</option>'; }).join('');
    majCles(); $('fCleFond').selectedIndex = 0;   // par défaut : zones reliées par la 1ʳᵉ propriété du fond (ex. iso3)
    $('fDetail').innerHTML = options(utiles, '(aucun)');
    $('kChamp').innerHTML = options(utiles, '—');
    $('kDistinct').innerHTML = options(utiles, '(chaque ligne)');
  }
  var COULEURS = ['#1a237e', '#c2185b', '#00897b', '#f9a825', '#6a1b9a', '#2e7d32'];
  function valeursSerie(champ, max) {
    var n = Object.create(null); courant.lignes.forEach(function (r) { var v = r[champ]; if (v !== '' && v != null) n[v] = (n[v] || 0) + 1; });
    var o = Object.create(null); Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, max).forEach(function (v, k) { o[v] = { libelle: v, couleur: COULEURS[k] }; });
    return o;
  }
  function toutesSeries(champ) {
    var series = { champ: champ, valeurs: valeursSerie(champ, Infinity) };
    if (courant.lignes.some(function (r) { return r[champ] == null || r[champ] === ''; })) series.autres = { libelle: 'Non renseigné' };
    return series;
  }
  function dimPour(champ, top) {
    var c = analyse.find(function (x) { return x.nom === champ; }) || {}, d = { champ: champ };
    if (c.genre === 'nombre') d.classes = DemoAuto.classesNombre(c.min, c.max);
    else if (c.distincts > top) { d.top = top; d.autres = 'Autres'; }
    return d;
  }
  // Réglages communs à tous les types (nuage compris) : sous-titre, nom des points, top N, filtre, couleur, format, largeur.
  function communs(t, type) {
    if ($('fSousTitre').value.trim()) t.sousTitre = $('fSousTitre').value.trim();
    if ($('fEtiq').value && (type === 'nuage' || (type === 'bulles' && t.taille))) t.etiquette = { champ: $('fEtiq').value };
    // Top N : les N premières valeurs (par la mesure), le reste en « Autres » ; vide = automatique (selon le nombre de valeurs)
    var top = parseInt($('fTop').value, 10);
    if (top > 0 && t.dimension && !t.dimension.classes && !$('fTop').closest('label').hidden) { t.dimension.top = Math.min(200, top); t.dimension.autres = t.dimension.autres || 'Autres'; }
    if ($('fFiltreChamp').value) t.filtre = { champ: $('fFiltreChamp').value, valeur: $('fFiltreVal').value };
    if ($('fCouleurMode').value === 'unique') t.couleur = couleurDe($('fCouleur'));
    if ($('fFormat').value) t.format = $('fFormat').value;
    if ($('fLarge').value === 'pleine') t.large = true; else if ($('fLarge').value === 'demi') delete t.large;
  }
  // Formulaire → tuile JSON (null + message si incomplet).
  function construire(silencieux) {
    var refus = function (txt) { dernierRefus = txt; if (!silencieux) erreurDlg(txt); return null; };
    var type = $('fType').value, dim = $('fDim').value, serie = $('fSerie').value, mes = $('fMesure').value, champ = $('fChamp').value, det = $('fDetail').value;
    var t = { type: type, titre: $('fTitre').value.trim() || dim };
    if (type === 'nuage') {   // un point par ligne : deux colonnes numériques ; la dimension colore les points
      var x = $('fX').value, y = $('fY').value;
      if (!x || !y) return refus('Nuage : choisissez deux colonnes numériques (axes x et y).');
      t.x = { champ: x }; t.y = { champ: y }; if (!$('fTitre').value.trim()) t.titre = y + ' selon ' + x;
      if (dim) t.dimension = { champ: dim };
      // série : couleur et légende (cliquable) des points ; la dimension reste dans l'infobulle
      if (serie && serie === dim) return refus('Nuage : la série doit être une autre colonne que la dimension (« ' + dim + ' »).');
      if (serie) t.series = toutesSeries(serie);
      communs(t, type);
      return DemoSpec.valide(t, courant.colonnes) ? t : refus('Tuile incomplète.');
    }
    if (type === 'bulles') {  // surface = une 3ᵉ colonne (une bulle par ligne) ou mesure (une bulle par catégorie de la dimension)
      var bx = $('fX').value, by = $('fY').value, ta = $('fTaille').value;
      if (!bx || !by) return refus('Bulles : choisissez deux colonnes numériques (axes x et y).');
      t.x = { champ: bx }; t.y = { champ: by }; if (!$('fTitre').value.trim()) t.titre = by + ' selon ' + bx;
      if (ta) { t.taille = { champ: ta }; if (dim) t.dimension = { champ: dim }; det = ''; mes = 'compte'; }
      else { t.regrouper = true; t.dimension = dimPour(dim, 30); }
      // série : couleur et légende (cliquable) ; regroupées, une bulle par catégorie ET par valeur de la série
      if (serie && serie === dim) return refus('Bulles : la série doit être une autre colonne que la dimension (« ' + dim + ' »).');
      if (serie) t.series = toutesSeries(serie);
    } else if (type === 'gantt') {   // une rangée par valeur de la dimension (la tâche), une barre par ligne de début à fin
      var de = $('fDebut').value, fi = $('fFin').value;
      if (!de || !fi) return refus('Gantt : choisissez les colonnes de début et de fin (dates : « 2026-12-09 », « 09/12/2026 »…).');
      t.dimension = { champ: dim }; t.debut = { champ: de }; t.fin = { champ: fi }; t.large = true;
      if ($('fAvance').value) t.avancement = { champ: $('fAvance').value };
      if ($('fAuj').checked) t.aujourdhui = true;
      if (serie && serie === dim) return refus('Gantt : la série doit être une autre colonne que la dimension (« ' + dim + ' »).');
      if (serie) t.series = toutesSeries(serie);
      if (!$('fTitre').value.trim()) t.titre = 'Planning par ' + dim;
      mes = 'compte';
    } else if (type === 'carte') {   // zones reliées par une propriété du fond, ou points placés par latitude / longitude
      var fo = $('fFond').value, cf = $('fCleFond').value;
      t.fond = fo; t.large = true;
      if (cf) { t.cleFond = cf; t.dimension = { champ: dim }; }
      else {
        if (!$('fLat').value || !$('fLon').value) return refus('Carte en points : choisissez les colonnes de latitude et de longitude.');
        t.lat = { champ: $('fLat').value }; t.lon = { champ: $('fLon').value }; t.dimension = { champ: dim };
      }
      if ($('fCadrage').value) t.cadrage = $('fCadrage').value;
    } else if (type === 'heatmap') {   // tableau croisé : dimension en lignes, « Colonnes » en colonnes
      if (!serie) return refus('Heatmap : choisissez la colonne des colonnes (champ « Colonnes »).');
      if (serie === dim) return refus('Heatmap : les lignes et les colonnes doivent être deux colonnes différentes.');
      t.dimension = dimPour(dim, 20); t.colonnes = dimPour(serie, 24); t.large = true;
      if (!$('fTitre').value.trim()) t.titre = dim + ' × ' + serie;
    } else if (surAxe(type)) {         // axe horizontal : toutes les valeurs (pas de « top N »), triées ; série = une courbe / couche par valeur
      t.dimension = dimPour(dim, 1000); t.large = true;
      if (serie) t.series = type === 'combine' ? toutesSeries(serie) : { champ: serie, valeurs: valeursSerie(serie, 8) };
      if (type === 'combine') {
        var mL = $('fMesureL').value, cL = $('fChampL').value;
        if (mL !== 'compte' && !cL) return refus('Barres + ligne : la mesure de la ligne porte sur une colonne, choisissez-la.');
        t.mesureLigne = mL === 'compte' ? { type: 'compte' } : { type: mL, champ: cL };
      }
      if (type === 'aires' && t.series && mes !== 'compte' && mes !== 'somme') {
        return refus('Aires empilées : les couches s’additionnent — choisissez « Nombre de lignes » ou « Somme », ou retirez la série.');
      }
    } else if (type === 'histogramme') {   // distribution d'une colonne numérique : intervalles automatiques (StatsKit), série = empilement
      var cn = analyse.find(function (c) { return c.nom === dim; }) || {};
      if (cn.genre !== 'nombre') return refus('Histogramme : choisissez une colonne numérique (âge, montant…) comme dimension ; pour des catégories, choisissez « Barres ».');
      t.dimension = { champ: dim }; if (!$('fTitre').value.trim()) t.titre = dim + ' (distribution)';
      if (serie) t.series = { champ: serie, valeurs: valeursSerie(serie, 6) };
    } else if (type === 'sankey') {
      var niv = [dim, serie, det].filter(Boolean).filter(function (v, k, a) { return a.indexOf(v) === k; });
      if (niv.length < 2) { return refus('Sankey : choisissez au moins deux colonnes différentes (dimension, série ou détail).'); }
      t.niveaux = niv.map(function (c) { return dimPour(c, 8); }); t.large = true;
    } else {
      t.dimension = dimPour(dim, type === 'treemap' ? 15 : 12);
      if (serie && (type === 'barres' || type === 'barres-empilees')) {
        t.series = toutesSeries(serie);
      } else if (type === 'barres-empilees' || type === 'barres-empilees100' || type === 'pyramide') {
        if (!serie) { return refus('Ce type de tuile demande une série (colonne qui partage chaque barre, ex. sexe).'); }
        t.series = { champ: serie, valeurs: valeursSerie(serie, type === 'pyramide' ? 2 : 6) };
      }
    }
    communs(t, type);
    if ($('fOrient').value && DemoSpec.ORIENTABLES.indexOf(type) >= 0) t.orientation = $('fOrient').value;
    if ($('fPalette').value) t.palette = $('fPalette').value;
    var inf = lireInfos($('fInfo')); if (inf.erreur) return refus(inf.erreur); if (inf.length) t.infobulle = inf;
    if (mes !== 'compte') {
      if (!champ) { return refus('Cette mesure porte sur une colonne : choisissez-la (« sur la colonne »).'); }
      if (!StatsKit.compatible(type, { type: mes, champ: champ }, t.series)) {
        return refus(typeLib(type) + (type === 'sankey' ? ' : les flux s’additionnent' : ' : les parts ou les segments s’additionnent')
          + ' — choisissez « Nombre de lignes » ou « Somme »' + (type === 'sankey' ? '' : ' (ou « Valeurs distinctes », vérifiées sur les données)')
          + ' ; une moyenne ou une médiane ne s’additionne pas.');
      }
      t.mesure = { type: mes, champ: champ };
    }
    if (det && type !== 'sankey') {
      // Mesure du détail : « Celle de la tuile » (défaut, elle la suit) ou une autre (ex. tuile en somme, détail en moyenne)
      var dm = $('fDetMesure').value, dc = $('fDetChamp').value, mDet = t.mesure;
      if (dm) {
        if (dm !== 'compte' && !dc) return refus('Mesure du détail : choisissez sa colonne (« … sur la colonne »).');
        mDet = dm === 'compte' ? { type: 'compte' } : { type: dm, champ: dc };
      }
      var dt = $('fDetailType').value, pb = dt === 'auto' ? null : obstacleDetail(dt, mDet);
      if (pb) return refus('Graphique du détail : ' + pb);
      t.detail = detailDe(det, mDet, dt);
      if (dm && dm === 'compte') delete t.detail.mesure;
      if ($('fDetTitre').value.trim()) t.detail.titre = $('fDetTitre').value.trim();
    }
    if (!DemoSpec.valide(t, courant.colonnes)) { return refus('Tuile incomplète.'); }
    return t;
  }
  // Détail au clic : la MÊME mesure que la tuile, répartie par la colonne choisie, sur les lignes de l'élément cliqué (ex. le solde
  // naturel d'un mois, par commune — et non le nombre de lignes, une par commune). Treemap pour un comptage ou une somme de valeurs
  // positives ; barres sinon (moyenne, ou somme d'une colonne qui a des négatifs : un treemap n'a pas de surface négative).
  // Graphique du détail : celui choisi (« Graphique du détail »), ou en automatique celui qui convient à la mesure.
  // Automatique = le meilleur graphique d'après les DONNÉES : la colonne du détail (dates ? nombres ? combien de valeurs ?) et la
  // mesure (s'additionne-t-elle ? a-t-elle des valeurs négatives ?).
  //   colonne de dates / mois / années (≥ 4 valeurs)          → lignes   (une évolution)
  //   colonne numérique (âge, revenu… découpés en tranches)    → barres   (tranches dans l'ordre, comme un histogramme)
  //   mesure qui ne s'additionne pas, ou valeurs négatives      → barres   (ni parts ni surfaces possibles)
  //   sinon (parts d'un total) : ≤ 5 valeurs → anneau ; ≤ 25 → treemap ; au-delà → barres (12 premières + « Autres »)
  // Dates : « 2025-01 », « 2025-01-15 », « 15/01/2025 », « 2025 T1 » ; années seules (1900 – 2100) si elles sont peu nombreuses
  // (≤ 60 valeurs : un revenu de 1 961 € n'est pas une année).
  var DATE = /^(\d{4}[-/.]\d{1,2}([-/.]\d{1,2})?|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}[-\s]?(T|Q|S)[1-4])$/i;
  function temporel(champ) {
    var vals = []; courant.lignes.some(function (r) { var v = r[champ]; if (v !== '' && v != null) vals.push(String(v).trim()); return vals.length >= 500; });
    var dist = new Set(vals);
    if (dist.size < 4) return false;
    if (vals.every(function (v) { return DATE.test(v); })) return true;
    return dist.size <= 60 && vals.every(function (v) { return /^\d{4}$/.test(v) && +v >= 1900 && +v <= 2100; });
  }
  function typeAutoDetail(det, mesure) {
    var m = mesure || { type: 'compte' }, cm = analyse.find(function (c) { return c.nom === m.champ; }) || {}, cd = analyse.find(function (c) { return c.nom === det; }) || {};
    if (det && temporel(det)) return 'lignes';
    var additif = m.type === 'compte' || (m.type === 'somme' && cm.min != null && cm.min >= 0);
    if (cd.genre === 'nombre') return additif ? 'histogramme' : 'barres';   // distribution ; une moyenne par tranche : des barres
    if (!additif) return 'barres';
    var n = cd.distincts || 0;
    return n && n <= 5 ? 'donut' : n <= 25 ? 'treemap' : 'barres';
  }
  function detailDe(det, mesure, type) {
    var t = type && type !== 'auto' ? type : typeAutoDetail(det, mesure);
    var d = { type: t, titre: 'par ' + det, dimension: t === 'histogramme' ? { champ: det } : t === 'lignes' ? dimPour(det, 1000) : dimPour(det, 12) };
    if (mesure) d.mesure = mesure;
    return d;
  }
  // Pourquoi un graphique de détail choisi ne peut pas montrer la mesure (null s'il le peut) : parts d'une moyenne, surfaces négatives.
  function obstacleDetail(type, mesure) {
    var m = mesure || { type: 'compte' }, col = analyse.find(function (c) { return c.nom === m.champ; }) || {};
    var parts = type === 'treemap' || type === 'donut' || type === 'barres100';
    var cd = analyse.find(function (c) { return c.nom === $('fDetail').value; }) || {};
    if (type === 'histogramme') {
      if (cd.genre !== 'nombre') return 'un histogramme montre la distribution d’une colonne numérique — choisissez « Barres » pour « ' + $('fDetail').value + ' ».';
      if (!StatsKit.compatible(type, m) || (m.type === 'somme' && col.min != null && col.min < 0)) return 'un histogramme additionne les lignes de chaque intervalle ; une ' + m.type + (m.type === 'somme' ? ' de valeurs négatives' : '') + ' ne s’y prête pas — choisissez « Barres ».';
    }
    if (parts && !StatsKit.compatible(type, m)) return typeLib(type) + ' montre des parts d’un total ; une ' + m.type + ' ne s’additionne pas — choisissez « Barres » ou « Lignes ».';
    if (parts && m.type === 'somme' && col.min != null && col.min < 0) return 'la colonne « ' + m.champ + ' » a des valeurs négatives, qu’un ' + typeLib(type).toLowerCase() + ' ne peut pas dessiner — choisissez « Barres » ou « Lignes ».';
    return null;
  }
  // Modification par le formulaire : les réglages qu'il n'affiche pas (libellés, tranches, couleurs, infobulle, filtre…) sont gardés
  // tant que la colonne concernée ne change pas.
  // Fusion : on part de l'objet d'origine COMPLET (tous ses réglages, même inconnus du formulaire : ratio, légende, hauteur,
  // couleurNegative, unite, « une fois par »…) et on n'y remplace que ce que le formulaire règle (type, titre, colonnes, mesure).
  function copie(o) { return JSON.parse(JSON.stringify(o)); }
  function fusionner(orig, t) {
    var r = copie(orig), meme = function (a, b) { return a && b && a.champ === b.champ; };
    ['x', 'y', 'taille', 'lat', 'lon', 'colonnes', 'debut', 'fin', 'avancement'].forEach(function (a) { if (t[a]) r[a] = meme(orig[a], t[a]) ? orig[a] : t[a]; else delete r[a]; });
    ['regrouper', 'fond', 'cleFond', 'cadrage', 'aujourdhui'].forEach(function (a) { if (t[a] != null) r[a] = t[a]; else delete r[a]; });
    if (t.mesureLigne) {
      var ol = orig.mesureLigne || {};
      r.mesureLigne = ol.type === t.mesureLigne.type && (ol.champ || '') === (t.mesureLigne.champ || '') ? orig.mesureLigne : Object.assign({}, ol, t.mesureLigne);
    } else delete r.mesureLigne;
    r.type = t.type; r.titre = t.titre;
    if (t.etiquette) r.etiquette = meme(orig.etiquette, t.etiquette) ? orig.etiquette : t.etiquette; else delete r.etiquette;
    ['sousTitre', 'filtre', 'couleur', 'format'].forEach(function (a) { if (t[a] != null) r[a] = t[a]; else delete r[a]; });
    // Palette : celle du formulaire ; une liste de couleurs (JSON) que le formulaire n'affiche pas est gardée s'il dit « de la page ».
    if (t.palette) { r.palette = t.palette; delete r.imposerPalette; } else if (!Array.isArray(orig.palette)) { delete r.palette; delete r.imposerPalette; }
    if (t.orientation) r.orientation = t.orientation; else delete r.orientation;
    if (t.infobulle) r.infobulle = t.infobulle; else delete r.infobulle;
    // Passage barres ↔ histogramme : la dimension du formulaire (tranches « et + » d'un côté, intervalles automatiques de l'autre).
    var basculeHisto = (orig.type === 'histogramme') !== (t.type === 'histogramme');
    if (t.dimension) r.dimension = meme(orig.dimension, t.dimension) && !basculeHisto ? orig.dimension : t.dimension; else delete r.dimension;
    // Top N du formulaire (s'il est affiché pour ce type) : remplace celui d'origine ; vide = toutes les valeurs
    if (r.dimension && r.dimension === orig.dimension && !$('fTop').closest('label').hidden && !r.dimension.classes) {
      var nTop = parseInt($('fTop').value, 10);
      if ((r.dimension.top || null) !== (nTop > 0 ? nTop : null)) {
        r.dimension = copie(r.dimension);
        if (nTop > 0) { r.dimension.top = Math.min(200, nTop); r.dimension.autres = r.dimension.autres || 'Autres'; } else { delete r.dimension.top; delete r.dimension.autres; }
      }
    }
    if (t.niveaux) r.niveaux = t.niveaux.map(function (n, k) { return orig.niveaux && meme(orig.niveaux[k], n) ? orig.niveaux[k] : n; }); else delete r.niveaux;
    if (t.series) r.series = meme(orig.series, t.series) ? orig.series : t.series; else delete r.series;
    // Détail : même colonne → ses réglages d'origine (titre, couleurs, ratio…) avec le graphique du formulaire ; s'il suivait la mesure
    // de la tuile (même mesure, ou aucune), il suit la nouvelle.
    var memeM = function (a, b) { return ((a || {}).type || 'compte') === ((b || {}).type || 'compte') && ((a || {}).champ || '') === ((b || {}).champ || ''); };
    if (!t.detail) delete r.detail;
    else if (orig.detail && meme(orig.detail.dimension, t.detail.dimension)) {
      var suit = memeM(orig.detail.mesure || orig.mesure, orig.mesure) && !memeM(t.mesure, orig.mesure);
      r.detail = copie(orig.detail);
      // « Automatique » : le graphique d'origine reste, sauf si la mesure suivie change (il s'adapte) ; un choix explicite s'impose.
      var propre = !!$('fDetMesure').value,   // mesure du détail choisie : elle ne suit plus celle de la tuile
        od = orig.detail.mesure || orig.mesure, nd = propre ? t.detail.mesure : null;
      var change = propre && !memeM(od, nd);   // mesure du détail choisie, différente de l'origine : le graphique automatique s'adapte
      if ($('fDetailType').value !== 'auto' || (suit && !propre) || change) r.detail.type = t.detail.type;
      if (propre) {   // mesure propre : type et colonne du formulaire, le reste (unite, distinct…) de l'origine s'ils sont les mêmes
        if (!nd) r.detail.mesure = { type: 'compte' };
        else r.detail.mesure = memeM(orig.detail.mesure, nd) ? orig.detail.mesure : nd;
      } else if (suit || !memeM(od, orig.mesure)) { if (t.mesure) r.detail.mesure = t.mesure; else delete r.detail.mesure; }
      r.detail.titre = t.detail.titre;
    } else r.detail = t.detail;
    // Mesure : type et colonne du formulaire, le reste de l'origine (unite, distinct, valeur…) ; « Nombre de lignes » sans mesure
    // écrite garde une mesure d'origine de type compte (ex. { type: 'compte', distinct: 'nr_hh', unite: 'ménages' }).
    var om = orig.mesure || {}, tm = t.mesure || { type: 'compte' };
    if ((om.type || 'compte') === tm.type && (om.champ || '') === (tm.champ || '')) { if (orig.mesure) r.mesure = orig.mesure; else delete r.mesure; }
    else if (tm.type === 'compte' && !t.mesure && !Object.keys(om).some(function (k) { return k !== 'type' && k !== 'champ'; })) delete r.mesure;
    else { r.mesure = Object.assign({}, om, tm); if (tm.type === 'compte') delete r.mesure.champ; }
    if (t.large) r.large = true; else delete r.large;
    return r;
  }
  // ── Infobulle au formulaire (tuile et KPI) : une ligne par mesure { type, champ, valeur?, libelle, decimales? } ────────────
  // Les réglages qu'une ligne n'affiche pas (distinct, …) sont gardés tant que sa mesure et sa colonne ne changent pas.
  var TYPES_INFO = { moyenne: 'Moyenne', somme: 'Somme', mediane: 'Médiane', min: 'Minimum', max: 'Maximum', distinct: 'Valeurs distinctes',
    part: 'Part d’une valeur (%)', compte: 'Nombre de lignes' };
  function ligneInfo(boite, d) {
    d = d || { type: 'moyenne' };
    var cols = analyse.filter(function (c) { return c.genre !== 'vide'; }), l = document.createElement('div');
    l.className = 'info-ligne'; l._orig = d;
    l.innerHTML = '<label>Mesure <select data-i="type">' + Object.keys(TYPES_INFO).map(function (k) { return '<option value="' + k + '">' + esc(TYPES_INFO[k]) + '</option>'; }).join('') + '</select></label>'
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
      d.libelle = q('libelle') || (t === 'compte' ? 'Lignes : {n}' : t === 'part' ? 'Part de « ' + d.valeur + ' » : {n} %' : TYPES_INFO[t] + ' de ' + champ + ' : {n}');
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

  // ── KPI : formulaire ↔ JSON ──────────────────────────────────────────────────
  function construireKpi(silencieux) {
    var refus = function (txt) { dernierRefus = txt; if (!silencieux) erreurDlg(txt); return null; };
    var mes = $('kMesure').value, champ = $('kChamp').value, k = { libelle: $('kLibelle').value.trim(), mesure: { type: mes } };
    if (mes !== 'compte') {
      if (!champ) return refus('Cette mesure porte sur une colonne : choisissez-la (« … de la colonne »).');
      k.mesure.champ = champ;
    }
    if (mes === 'part') { var v = $('kValeur').value.trim(); if (!v) return refus('Une part (%) demande la valeur à compter (ex. M).'); k.mesure.valeur = v; }
    if ($('kDistinct').value) k.mesure.distinct = $('kDistinct').value;   // « compte » compris : nombre de ménages = lignes, une fois par ménage
    if (!k.libelle) k.libelle = mes === 'compte' ? 'Lignes' : champ + ' (' + $('kMesure').selectedOptions[0].textContent.toLowerCase() + ')';
    var dec = $('kDecimales').value; if (dec !== '') k.decimales = Math.max(0, Math.min(4, parseInt(dec, 10) || 0));
    var suf = $('kSuffixe').value; if (suf.trim()) k.suffixe = ' ' + suf.trim();   // espace devant le suffixe (« 51 % », « 46 ans »)
    if ($('kFormat').value) k.format = $('kFormat').value;
    if ($('kCouleurMode').value === 'unique') k.couleur = couleurDe($('kCouleur'));
    var inf = lireInfos($('kInfo')); if (inf.erreur) return refus(inf.erreur); if (inf.length) k.infobulle = inf;
    return k;
  }
  function remplirKpi(k) {
    var val = function (id, v) { var el = $(id); if ([].some.call(el.options, function (o) { return o.value === v; })) el.value = v; };
    var m = k.mesure || {};
    $('kLibelle').value = k.libelle || ''; val('kMesure', m.type || 'compte'); val('kChamp', m.champ || ''); $('kValeur').value = m.valeur != null ? m.valeur : '';
    val('kDistinct', m.distinct || ''); $('kDecimales').value = k.decimales != null ? k.decimales : ''; $('kSuffixe').value = k.suffixe ? k.suffixe.replace(/^ /, '') : '';
    val('kFormat', k.format || '');
    $('kCouleurMode').value = k.couleur ? 'unique' : ''; couleurVers($('kCouleur'), k.couleur);
    remplirInfos($('kInfo'), k.infobulle);
  }
  function viderKpi() { remplirKpi({ libelle: '', mesure: { type: 'compte' } }); }
  // KPI : même principe — l'origine complète (couleur, infobulle, réglages inconnus), puis tout ce que le formulaire règle.
  function fusionnerKpi(orig, k) {
    var r = copie(orig);
    ['libelle', 'decimales', 'suffixe', 'format', 'couleur', 'infobulle'].forEach(function (c) { if (k[c] !== undefined) r[c] = k[c]; else delete r[c]; });
    r.mesure = Object.assign({}, orig.mesure || {}, k.mesure);
    ['champ', 'valeur', 'distinct'].forEach(function (c) { if (k.mesure[c] === undefined) delete r.mesure[c]; });
    return r;
  }
  // Instantané des champs du formulaire affiché : s'il n'a pas bougé, l'objet de départ est rendu TEL QUEL (JSON → Formulaire → JSON
  // sans retouche = JSON inchangé, même pour une mesure que le formulaire ne sait pas afficher, comme « max » ou « part » d'une tuile).
  function instantane() {
    return [].map.call(document.querySelectorAll(genreDlg === 'kpi' ? '#pFormKpi input, #pFormKpi select' : '#pForm input, #pForm select'), function (e) { return e.value; }).join('\u0001');
  }
  var base = null, depart = null;   // objet de départ de la fenêtre (origine ou dernier JSON valide) et instantané du formulaire rempli avec
  function depuisFormulaire(silencieux) {
    if (base && instantane() === depart) return copie(base);
    var o = genreDlg === 'kpi' ? construireKpi(silencieux) : construire(silencieux);
    return o && base ? (genreDlg === 'kpi' ? fusionnerKpi(base, o) : fusionner(base, o)) : o;
  }

  // ── Fenêtre « Ajouter / Modifier » (une tuile ou un KPI) ─────────────────────
  function liste() { return genreDlg === 'kpi' ? courant.kpis : courant.tuiles; }
  function nomDe(o) { return genreDlg === 'kpi' ? o.libelle : (o.titre || o.type); }
  function erreurDlg(txt) { var e = $('dlgErreur'); e.textContent = txt || ''; e.hidden = !txt; }
  // Panneaux : formulaire de tuile (avec ses onglets) ou de KPI, à gauche ; le JSON, toujours visible, à droite.
  function afficherPanneaux() {
    $('pForm').hidden = genreDlg !== 'tuile'; $('pFormKpi').hidden = genreDlg !== 'kpi';
    document.querySelectorAll('#ongletsForm [role="tab"]').forEach(function (b) {
      var actif = b.dataset.sous === sousOnglet; b.setAttribute('aria-selected', actif ? 'true' : 'false'); b.tabIndex = actif ? 0 : -1;
      $(b.getAttribute('aria-controls')).hidden = !actif;
    });
  }
  function choisirSous(s) { sousOnglet = s; afficherPanneaux(); }
  // JSON affiché ou non (préférence) : il est toujours tenu à jour, c'est lui qui est enregistré ; l'afficher sert aux réglages avancés.
  function voirJson(oui) {
    $('pJson').hidden = !oui; $('dlgTuile').classList.toggle('avec-json', oui);
    $('btnJson').setAttribute('aria-pressed', oui ? 'true' : 'false'); $('btnJson').textContent = oui ? '{ } Masquer le JSON' : '{ } JSON';
  }
  // État du JSON (sous son titre) : à jour, formulaire incomplet, JSON invalide.
  function etatJson(txt, genre) { var e = $('jsonEtat'); e.textContent = txt || ''; e.className = 'json-etat' + (genre ? ' ' + genre : ''); }
  // JSON lisible : indenté, mais un petit tableau ou objet sans imbrication tient sur une ligne ([0, 14, "0 – 14 ans"], { "champ": "age" }).
  function jolie(v, ind) {
    ind = ind || '';
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    var cles = Object.keys(v), simple = cles.every(function (k) { return v[k] === null || typeof v[k] !== 'object'; });
    var ligne = Array.isArray(v) ? '[' + v.map(function (x) { return JSON.stringify(x); }).join(', ') + ']'
      : cles.length ? '{ ' + cles.map(function (k) { return JSON.stringify(k) + ': ' + JSON.stringify(v[k]); }).join(', ') + ' }' : '{}';
    if (simple && ligne.length <= 72) return ligne;
    var sous = ind + '  ', l = Array.isArray(v) ? v.map(function (x) { return sous + jolie(x, sous); }) : Object.keys(v).map(function (k) { return sous + JSON.stringify(k) + ': ' + jolie(v[k], sous); });
    if (!l.length) return Array.isArray(v) ? '[]' : '{}';
    return (Array.isArray(v) ? '[' : '{') + '\n' + l.join(',\n') + '\n' + ind + (Array.isArray(v) ? ']' : '}');
  }
  // Écrit le JSON ; s'il change, fait défiler la zone jusqu'à la première ligne modifiée (ex. « palette », en fin d'objet).
  function ecrireJson(o) {
    var ta = $('fJson'), avant = ta.value.split('\n'), txt = jolie(o), apres = txt.split('\n'), k = 0;
    ta.value = dernierJson = txt;
    while (k < apres.length && avant[k] === apres[k]) k++;
    if (k < apres.length && avant.length > 1) { var h = parseFloat(getComputedStyle(ta).lineHeight) || 17; ta.scrollTop = Math.max(0, k * h - ta.clientHeight / 3); }
  }
  // Formulaire → JSON (à chaque saisie) : l'objet tel qu'il serait enregistré ; formulaire incomplet → JSON inchangé, raison affichée.
  function jsonDepuisFormulaire() {
    var o = depuisFormulaire(true);
    if (o) { ecrireJson(o); erreurDlg(''); etatJson('✓ à jour', 'ok'); } else etatJson('Formulaire incomplet : ' + dernierRefus, 'err');
  }
  // JSON → formulaire (pendant la frappe, après une pause) : un JSON valide devient le nouveau départ (réglages avancés gardés).
  var minuteurJson = 0;
  function formulaireDepuisJson() {
    var t, errs;
    try { t = JSON.parse($('fJson').value); } catch (err) { etatJson('JSON invalide : ' + err.message, 'err'); return; }
    errs = genreDlg === 'kpi' ? DemoSpec.erreursKpi(t, courant.colonnes) : DemoSpec.erreurs(t, courant.colonnes);
    if (errs.length) { etatJson(errs[0] + (errs.length > 1 ? ' (+' + (errs.length - 1) + ')' : ''), 'err'); return; }
    base = t; if (genreDlg === 'kpi') { viderKpi(); remplirKpi(t); } else remplir(t);
    depart = instantane(); dernierJson = $('fJson').value; erreurDlg(''); etatJson('✓ formulaire mis à jour', 'ok');
  }
  function lireJson() {
    var t; try { t = JSON.parse($('fJson').value); } catch (err) { erreurDlg('JSON invalide : ' + err.message); return null; }
    var errs = genreDlg === 'kpi' ? DemoSpec.erreursKpi(t, courant.colonnes) : DemoSpec.erreurs(t, courant.colonnes);
    if (errs.length) {
      erreurDlg((genreDlg === 'kpi' ? 'KPI refusé : ' : 'Configuration refusée : ') + errs.join(' '));
      return null;
    }
    return t;
  }
  function surligner() {
    document.querySelectorAll('#grille .carte').forEach(function (c, i) { c.classList.toggle('en-edition', genreDlg === 'tuile' && i === edition); });
    document.querySelectorAll('#kpis .sk-kpi').forEach(function (c, i) { c.classList.toggle('en-edition', genreDlg === 'kpi' && i === edition); });
  }
  function ouvrirDlg(genre, k) {
    genreDlg = genre; edition = k === undefined ? null : k;
    var o = edition !== null ? liste()[edition] : null;
    majFormulaire(); selonType(); sousOnglet = 'donnees'; erreurDlg(''); afficherPanneaux(); clearTimeout(minuteurJson);
    if (genre === 'kpi') { viderKpi(); if (o) remplirKpi(o); } else { $('fTitre').value = ''; $('fSousTitre').value = ''; $('fEtiq').value = ''; $('fTop').value = ''; $('fFiltreChamp').value = ''; majFiltreVal(); $('fCouleurMode').value = ''; couleurVers($('fCouleur'), ''); $('fFormat').value = ''; $('fLarge').value = ''; $('fDetailType').value = 'auto'; $('fDetTitre').value = ''; $('fDetMesure').value = ''; $('fDetChamp').value = ''; $('fOrient').value = ''; $('fPalette').value = ''; apercu($('apercuFPalette'), ''); remplirInfos($('fInfo'), []); if (o) remplir(o); }
    selonType();
    base = o ? copie(o) : null; depart = instantane();
    if (o) { ecrireJson(o); etatJson(''); } else jsonDepuisFormulaire();
    var quoi = genre === 'kpi' ? 'le KPI' : 'la tuile';
    $('dlgTitre').textContent = o ? '✏️ Modifier ' + quoi + ' « ' + nomDe(o) + ' »' : (genre === 'kpi' ? '➕ Ajouter un KPI' : '➕ Ajouter une tuile');
    $('fValider').textContent = o ? 'Enregistrer' : 'Ajouter';
    surligner();
    $('dlgTuile').showModal(); $(genre === 'kpi' ? 'kLibelle' : 'fTitre').focus();
  }
  function fermerDlg() {
    if ($('dlgTuile').open) $('dlgTuile').close();
    edition = null; surligner();
  }
  function enregistrer(e) {
    e.preventDefault();
    var kpi = genreDlg === 'kpi', l = liste(), orig = edition !== null ? l[edition] : null, o, k;
    // Le JSON a été retouché depuis la dernière synchronisation (frappe en cours, collage) : c'est lui qui est enregistré.
    clearTimeout(minuteurJson);
    if ($('fJson').value !== dernierJson) { o = lireJson(); if (!o) return; }
    else { o = depuisFormulaire(); if (!o) return; }
    var quoi = kpi ? 'KPI' : 'Tuile';
    if (orig) { k = edition; l[k] = o; message(quoi + ' « ' + nomDe(o) + ' » modifié' + (kpi ? '' : 'e') + '.', 'ok'); }
    else { l.push(o); k = l.length - 1; message(quoi + ' « ' + nomDe(o) + ' » ajouté' + (kpi ? '' : 'e') + '.', 'ok'); }
    garderConfig(courant); fermerDlg(); rendu();
    var cible = kpi ? $('kpis').children[k] : $('grille').children[k];
    if (cible) cible.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  // Tuile → champs du formulaire.
  function remplir(t) {
    var niv = t.niveaux || [], val = function (id, v) { var el = $(id); if ([].some.call(el.options, function (o) { return o.value === v; })) el.value = v; };
    $('fTitre').value = t.titre || ''; $('fSousTitre').value = t.sousTitre || '';
    val('fType', t.type); selonType();
    $('fTop').value = t.dimension && t.dimension.top ? t.dimension.top : '';
    $('fEtiq').value = ''; if (t.etiquette) val('fEtiq', t.etiquette.champ);
    val('fFiltreChamp', t.filtre ? t.filtre.champ : ''); majFiltreVal(t.filtre ? t.filtre.valeur : null);
    $('fCouleurMode').value = t.couleur ? 'unique' : ''; couleurVers($('fCouleur'), t.couleur);
    val('fFormat', t.format || '');
    $('fLarge').value = t.large ? 'pleine' : (typeInfo(t.type) || {}).large ? 'demi' : '';
    if (t.x) val('fX', t.x.champ); if (t.y) val('fY', t.y.champ);
    if (t.debut) val('fDebut', t.debut.champ); if (t.fin) val('fFin', t.fin.champ);
    if (t.avancement) val('fAvance', t.avancement.champ); else if (t.type === 'gantt') $('fAvance').value = '';   // nouvelle tuile : colonne devinée conservée
    $('fAuj').checked = !!t.aujourdhui;
    $('fTaille').value = ''; if (t.taille) val('fTaille', t.taille.champ);
    if (typeof t.fond === 'string') val('fFond', t.fond); majCles();
    if (t.type === 'carte') $('fCleFond').value = t.cleFond || ''; else $('fCleFond').selectedIndex = 0;
    if (t.lat) val('fLat', t.lat.champ); if (t.lon) val('fLon', t.lon.champ);
    $('fCadrage').value = t.cadrage === 'fond' ? 'fond' : '';
    selonType();
    if (t.mesureLigne) { val('fMesureL', t.mesureLigne.type || 'compte'); val('fChampL', t.mesureLigne.champ || ''); }
    val('fDim', t.type === 'sankey' ? (niv[0] || {}).champ : (t.dimension || {}).champ);
    val('fSerie', t.type === 'sankey' ? ((niv[1] || {}).champ || '') : t.type === 'heatmap' ? (t.colonnes || {}).champ : (t.series ? t.series.champ : ''));
    val('fDetail', t.type === 'sankey' ? ((niv[2] || {}).champ || '') : (t.detail && t.detail.dimension ? t.detail.dimension.champ : ''));
    // Graphique du détail : « Automatique » s'il est celui que l'automatique choisirait (il suivra alors un changement de mesure).
    // Type hors de la liste (barres empilées…) : « Automatique » affiché, le type d'origine est gardé par la fusion.
    var dType = t.detail && t.detail.type, dansListe = [].some.call($('fDetailType').options, function (o) { return o.value === dType; });
    // Titre et mesure du détail : vides / « Celle de la tuile » s'ils sont automatiques
    var td = t.detail || {}, dimD = td.dimension && td.dimension.champ;
    $('fDetTitre').value = td.titre && td.titre !== 'par ' + dimD ? td.titre : '';
    var mD = td.mesure, mT = t.mesure || { type: 'compte' }, egale = !mD || ((mD.type || 'compte') === (mT.type || 'compte') && (mD.champ || '') === (mT.champ || ''));
    $('fDetMesure').value = egale ? '' : mD.type || 'compte'; val('fDetChamp', egale ? '' : mD.champ || '');
    $('fDetailType').value = dType && dansListe && dType !== typeAutoDetail(t.detail.dimension && t.detail.dimension.champ, t.detail.mesure || t.mesure) ? dType : 'auto';
    $('fOrient').value = t.orientation === 'horizontale' || t.orientation === 'verticale' ? t.orientation : '';
    $('fPalette').value = typeof t.palette === 'string' && StatsKit.PALETTES[t.palette] ? t.palette : ''; apercu($('apercuFPalette'), $('fPalette').value);
    remplirInfos($('fInfo'), t.infobulle);
    val('fMesure', t.mesure ? t.mesure.type : 'compte');
    val('fChamp', t.mesure && t.mesure.champ ? t.mesure.champ : '');
    selonType();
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
  function demanderSuppression(genre, k) {
    var l = genre === 'kpi' ? courant.kpis : courant.tuiles, o = l[k]; if (!o) return;
    var nom = genre === 'kpi' ? o.libelle : (o.titre || o.type);
    confirmer(genre === 'kpi' ? 'Supprimer le KPI ?' : 'Supprimer la tuile ?', '« ' + nom + ' » sera retiré' + (genre === 'kpi' ? '' : 'e') + ' de la page (« Annuler » dans le message qui suit pour le rétablir).',
      'Supprimer', function () { supprimer(genre, k); });
  }
  // Suppression d'une tuile ou d'un KPI (après confirmation), avec « Annuler » (retour à sa place).
  function supprimer(genre, k) {
    var jeu = courant, l = genre === 'kpi' ? jeu.kpis : jeu.tuiles, o = l[k]; if (!o) return;
    var nom = genre === 'kpi' ? 'KPI « ' + o.libelle + ' » supprimé' : 'Tuile « ' + (o.titre || o.type) + ' » supprimée';
    l.splice(k, 1); garderConfig(jeu); rendu();
    message(nom + '.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      l.splice(Math.min(k, l.length), 0, o); garderConfig(jeu); rendu(); message(nom.replace(/supprimée?$/, function (m) { return m === 'supprimée' ? 'rétablie' : 'rétabli'; }) + '.', 'ok');
    } });
  }

  // Duplication : copie juste après l'original, titre suivi de « (copie) », avec « Annuler ».
  function dupliquer(k) {
    var jeu = courant, t = jeu.tuiles[k]; if (!t) return;
    var copie = JSON.parse(JSON.stringify(t)); copie.titre = (t.titre || t.type) + ' (copie)';
    jeu.tuiles.splice(k + 1, 0, copie); garderConfig(jeu); rendu(); focusTuile(k + 1, 'dupliquer');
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
  function importer(fichier) {
    message('Lecture de « ' + fichier.name + ' »…');
    DemoIO.lire(fichier).then(function (r) {
      if (!r.lignes.length) { message('« ' + fichier.name + ' » ne contient aucune ligne de données.', 'alerte'); return; }
      var prop = DemoAuto.proposer(r.lignes);
      var jeu = { id: 'imp' + (++nImport), nom: nomUnique(r.nomJeu || r.nom + ' (importé)'), renomme: !!r.nomJeu, description: 'Importé de « ' + fichier.name + ' ».', lignes: r.lignes, colonnes: r.colonnes,
        kpis: r.config ? r.kpis : prop.kpis, tuiles: r.config ? r.tuiles : prop.tuiles, selecteurs: r.config ? r.selecteurs || [] : [],   // feuille « configuration » présente : elle fait foi, même vide
        derivees: r.config ? r.derivees || [] : [] };
      appliquerDerivees(jeu); jeux.push(jeu); choisir(jeu);
      message(r.lignes.length.toLocaleString('fr-BE') + ' lignes et ' + r.colonnes.length + ' colonnes importées ; tuiles '
        + (r.config ? 'reprises de la feuille « configuration » (' + r.kpis.length + ' KPI, ' + r.tuiles.length + ' tuile' + (r.tuiles.length > 1 ? 's' : '') + ((r.selecteurs || []).length ? ', ' + r.selecteurs.length + ' sélecteur' + (r.selecteurs.length > 1 ? 's' : '') : '') + ((r.derivees || []).length ? ', ' + r.derivees.length + ' colonne' + (r.derivees.length > 1 ? 's dérivées' : ' dérivée') : '') + ')' : 'proposées automatiquement') + (r.ignorees ? ' (' + r.ignorees + ' ligne(s) de configuration ignorée(s))' : '') + '.', 'ok');
    }).catch(function (err) { message('Import impossible : ' + (err && err.message ? err.message : err), 'alerte'); });
  }

  // ── Évènements ───────────────────────────────────────────────────────────────
  $('version').textContent = 'v' + StatsKit.version;
  if (/-dev$/.test(StatsKit.version)) $('version').title = 'Version de développement (branche main) : pas une version publiée';
  $('btnMenuJeu').addEventListener('click', function () { if ($('menuJeu').hidden) ouvrirMenu(); else fermerMenu(true); });
  $('btnMenuJeu').addEventListener('keydown', function (e) { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && $('menuJeu').hidden) { e.preventDefault(); ouvrirMenu(); } });
  $('menuJeu').addEventListener('keydown', function (e) {
    var l = itemsMenu(), i = l.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); fermerMenu(true); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l[e.key === 'Home' ? 0 : l.length - 1].focus(); }
    else if (e.key === 'Tab') fermerMenu(false);
  });
  document.addEventListener('click', function (e) { if (!$('menuJeu').hidden && !e.target.closest('#menuJeu, #btnMenuJeu')) fermerMenu(false); });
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
  $('fType').addEventListener('change', selonType);
  $('fTaille').addEventListener('change', selonType);
  $('fCleFond').addEventListener('change', selonType);
  $('fDetail').addEventListener('change', selonType);
  $('fSerie').addEventListener('change', selonType);
  $('fDetMesure').addEventListener('change', selonType);
  $('fDim').addEventListener('change', selonType);
  $('fFiltreChamp').addEventListener('change', function () { majFiltreVal(); selonType(); });
  $('fCouleurMode').addEventListener('change', selonType);
  $('kCouleurMode').addEventListener('change', selonType);
  $('fFond').addEventListener('change', function () { majCles(); selonType(); });
  $('fichier').addEventListener('change', function () { var f = this.files[0]; if (f) importer(f); this.value = ''; });
  $('btnCsv').addEventListener('click', function () { DemoIO.exporterCsv(courant); message('Export CSV : les données seulement (la configuration des tuiles est dans l’export Excel).', 'ok'); });
  $('btnXlsx').addEventListener('click', function () {
    var b = this; if (!window.XLSX) message('Préparation du module Excel…');
    b.disabled = true;
    DemoIO.exporterXlsx(courant).then(function () { message('Export Excel : feuille « donnees » + feuille « configuration » (indicateurs, tuiles et sélecteurs).', 'ok'); })
      .catch(function (err) { message('Export Excel impossible : ' + (err && err.message ? err.message : err), 'alerte'); })
      .then(function () { b.disabled = false; });
  });
  $('btnAuto').addEventListener('click', function () {
    var p = DemoAuto.proposer(courant.lignes); courant.kpis = p.kpis; courant.tuiles = p.tuiles; garderConfig(courant); message('Tuiles proposées automatiquement d’après les colonnes.', 'ok'); rendu();
  });
  // Retour aux KPI et tuiles d'origine du jeu (A / B / C), avec « Annuler ».
  $('btnOrigine').addEventListener('click', function () {
    var jeu = courant, avant = { kpis: jeu.kpis, tuiles: jeu.tuiles, selecteurs: jeu.selecteurs, derivees: jeu.derivees }, o = JSON.parse(ORIGINE[jeu.id]);
    jeu.kpis = o.kpis; jeu.tuiles = o.tuiles; jeu.selecteurs = o.selecteurs; jeu.derivees = o.derivees; appliquerDerivees(jeu); analyse = DemoAuto.colonnes(jeu.lignes); garderConfig(jeu); rendu();
    message('KPI et tuiles d’origine rétablis.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      jeu.kpis = avant.kpis; jeu.tuiles = avant.tuiles; jeu.selecteurs = avant.selecteurs; jeu.derivees = avant.derivees; appliquerDerivees(jeu);
      if (courant === jeu) analyse = DemoAuto.colonnes(jeu.lignes); garderConfig(jeu); rendu(); message('Modifications rétablies.', 'ok');
    } });
  });
  $('formTuile').addEventListener('submit', enregistrer);
  $('fAnnuler').addEventListener('click', fermerDlg);
  $('dlgFermer').addEventListener('click', fermerDlg);
  $('dlgTuile').addEventListener('close', function () { edition = null; surligner(); });
  $('btnAjout').addEventListener('click', function () { ouvrirDlg('tuile'); });
  $('btnAjoutKpi').addEventListener('click', function () { ouvrirDlg('kpi'); });
  $('kpis').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.modifierKpi != null) ouvrirDlg('kpi', +b.dataset.modifierKpi);
    else if (b.dataset.supprimerKpi != null) demanderSuppression('kpi', +b.dataset.supprimerKpi);
  });
  voirJson(prefs.json === true);
  $('btnJson').addEventListener('click', function () { var oui = $('pJson').hidden; voirJson(oui); retenir('json', oui); if (oui) $('fJson').focus(); });
  $('ongletsForm').addEventListener('click', function (e) { var b = e.target.closest('[role="tab"]'); if (b) choisirSous(b.dataset.sous); });
  $('ongletsForm').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var l = ['donnees', 'apparence', 'detail'], k = l.indexOf(sousOnglet) + (e.key === 'ArrowRight' ? 1 : -1);
    choisirSous(l[(k + l.length) % l.length]); document.querySelector('#ongletsForm [aria-selected="true"]').focus();
  });
  // Synchronisation : formulaire → JSON à chaque saisie ; JSON → formulaire après une pause de frappe (ou à la sortie du champ).
  ['pForm', 'pFormKpi'].forEach(function (id) { ['input', 'change'].forEach(function (ev) { $(id).addEventListener(ev, function () { if ($('dlgTuile').open) jsonDepuisFormulaire(); }); }); });
  $('fJson').addEventListener('input', function () { clearTimeout(minuteurJson); etatJson('…'); minuteurJson = setTimeout(formulaireDepuisJson, 400); });
  $('fJson').addEventListener('change', function () { clearTimeout(minuteurJson); if (this.value !== dernierJson) formulaireDepuisJson(); });
  $('grille').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.modifier != null) ouvrirDlg('tuile', +b.dataset.modifier);
    else if (b.dataset.supprimer != null) demanderSuppression('tuile', +b.dataset.supprimer);
    else if (b.dataset.dupliquer != null) dupliquer(+b.dataset.dupliquer);
  });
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
  $('selPalette').innerHTML = optionsPalette('Couleurs des tuiles');
  $('fPalette').innerHTML = optionsPalette('Palette de la page');
  function palette(nom) { palettePage = nom && StatsKit.PALETTES[nom] ? nom : ''; $('selPalette').value = palettePage; apercu($('apercuPalette'), palettePage); }
  $('selPalette').addEventListener('change', function () { palette(this.value); retenir('palette', palettePage); rendu(); });
  $('fPalette').addEventListener('change', function () { apercu($('apercuFPalette'), this.value); });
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
  if (prefs.onglet === 'graphes' || prefs.onglet === 'tableau') onglet = prefs.onglet;
  courant = jeux.find(function (j) { return j.id === prefs.jeu; }) || courant;

  // Modules de la page (js/selecteurs.js, js/derivees.js…) : ce qu'ils lisent et appellent d'app.js passe par ce contexte.
  var ctx = {
    courant: function () { return courant; },
    reanalyser: function (jeu) { if (jeu === courant) analyse = DemoAuto.colonnes(jeu.lignes); },
    analyse: function () { return analyse; }, choisir: function (jeu) { choisir(jeu); },
    garderConfig: garderConfig, rendu: function () { rendu(); }, message: message, libSelecteur: function (s) { return sel.cle(s); },
  };
  var sel = DemoSelecteurs.installer(ctx), derivees = DemoDerivees.installer(ctx);

  window.Demo = { jeux: jeux, choisir: choisir, importer: importer, courant: function () { return courant; } };   // pour les tests
  choisir(courant);
})();
