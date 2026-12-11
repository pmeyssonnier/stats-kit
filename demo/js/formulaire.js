/* demo/js/formulaire.js — FORMULAIRE de la démo : fenêtre « Ajouter / Modifier » une tuile. Deux formulaires selon l'objet de
 * la tuile : GRAPHIQUE (onglets Données, Apparence, Détail ; champs selon le type, registre StatsKit.types) ou INDICATEUR (KPI :
 * tuile de type « kpi » — mesure, dimension facultative, format) ; infobulle ; JSON synchronisé ; palettes.
 * Ce qui est propre à chaque type (libellés des champs, colonnes lues et écrites, messages d'un formulaire incomplet) est décrit
 * dans la table FORMES : un nouveau type s'y ajoute en une entrée, sans toucher à construire(), remplir() ni fusionner().
 *   installer(ctx) → { ouvrir(genre, k?), maj(), voirJson(oui), enEdition(k), oublier(), optionsPalette(vide), apercu(el, nom), genreDe(t) }
 *     ouvrir : ouvre la fenêtre, genre 'tuile' (graphique) ou 'kpi' (ajout, ou modification de la tuile k : ouvrir(genreDe(t), k)) ;
 *     maj : listes de colonnes du formulaire (après un rendu) ;
 *     enEdition : la tuile k est-elle ouverte dans la fenêtre ; oublier : aucune tuile en édition (changement de jeu).
 *     ctx (fourni par app.js) : courant(), analyse(), jeux(), jeu(id), garderConfig(jeu), rendu(), message(txt, genre, action), choisir(jeu).
 *     Champ « Données » : la tuile peut lire un AUTRE jeu (tuile.jeu) ; les listes de colonnes sont alors les siennes.
 * Script CLASSIQUE ; expose window.DemoFormulaire ; dépend de StatsKit (esc, types, PALETTES), DemoSpec, DemoAuto.
 */
/* global StatsKit, DemoSpec, DemoAuto */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  function installer(ctx) {
    var edition = null;   // indice de la tuile ouverte dans la fenêtre de modification (null : ajout)
    var sousOnglet = 'donnees';   // onglet du formulaire de tuile : 'donnees' | 'apparence' | 'detail'
    var dernierJson = '', dernierRefus = '';   // JSON écrit par le formulaire (ou dernier JSON valide appliqué) ; raison d'un formulaire incomplet
    var genreDlg = 'tuile'; // formulaire affiché : 'tuile' (graphique) | 'kpi' (indicateur) ; edition = indice dans courant.tuiles
    // Jeu dont la tuile lit les données (champ « Données ») : null = le jeu courant ; sinon l'id d'un autre jeu (tuile.jeu)
    var srcId = null, anaCache = new WeakMap();
    function src() { return (srcId && ctx.jeu(srcId)) || ctx.courant(); }
    function ana() {   // colonnes analysées du jeu source (celles du jeu courant : ctx.analyse(), tenues à jour par la page)
      var j = src(); if (j === ctx.courant()) return ctx.analyse();
      if (!anaCache.has(j)) anaCache.set(j, DemoAuto.colonnes(j.lignes));
      return anaCache.get(j);
    }
    function majJeux() {   // liste « Données » : le jeu courant d'abord, puis les autres
      var c = ctx.courant(), l = ctx.jeux().filter(function (j) { return j !== c; });
      if (srcId && l.every(function (j) { return j.id !== srcId; }) && ctx.jeu(srcId)) l.push(ctx.jeu(srcId));   // jeu retiré de la liste, encore lu
      $('fJeu').innerHTML = '<option value="">Ce jeu (« ' + esc(c.nom) + ' »)</option>'
        + l.map(function (j) { return '<option value="' + esc(j.id) + '">' + esc(j.nom) + '</option>'; }).join('');
      $('fJeu').value = srcId || '';
      $('fJeu').closest('label').hidden = !l.length;
    }
    function fixerSource(id) { srcId = id && id !== ctx.courant().id && ctx.jeu(id) ? id : null; majJeux(); }
    // Types : registre de StatsKit (libellé, famille, champs du formulaire, pleine largeur conseillée).
    function typeInfo(t) { return Object.prototype.hasOwnProperty.call(StatsKit.types, t) ? StatsKit.types[t] : null; }
    function typeLib(t) { var T = typeInfo(t); return T ? T.libelle : t; }
    // Palettes : celles de StatsKit, avec un libellé ; la palette de la PAGE (préférence) s'applique aux tuiles qui n'ont pas la leur.
    var PALETTES_LIB = { defaut: 'StatsKit (par défaut)', daltonisme: 'Daltonisme (Okabe-Ito)', contrastee: 'Contrastée', vive: 'Vive', pastel: 'Pastel',
      terre: 'Terre', bleus: 'Bleus (dégradé)', verts: 'Verts (dégradé)', chaude: 'Chaude (dégradé)', viridis: 'Viridis (dégradé)', gris: 'Gris (dégradé)' };
    function optionsPalette(vide) {
      return '<option value="">' + esc(vide) + '</option>' + Object.keys(StatsKit.PALETTES).map(function (k) { return '<option value="' + esc(k) + '">' + esc(PALETTES_LIB[k] || k) + '</option>'; }).join('');
    }
    function apercu(el, nom) { el.innerHTML = nom && StatsKit.PALETTES[nom] ? StatsKit.PALETTES[nom].slice(0, 8).map(function (c) { return '<i style="background:' + esc(c) + '"></i>'; }).join('') : ''; }
    // Champs du formulaire selon le type, d'après ses « champs » dans le registre de StatsKit : data-champ="x" (affiché si le type
    // lit x), data-sans-champ="x" (affiché s'il ne le lit pas). Nuage / bulles → axes x / y ; bulles → taille (ou regroupement) ;
    // carte → fond, liaison aux zones ou lat / lon ; combine → mesure de la ligne. Les bulles par ligne n'ont ni mesure ni détail.
    function selonType() {
      var type = $('fType').value, champs = (typeInfo(type) || { champs: [] }).champs, F = forme(type);
      document.querySelectorAll('#pForm [data-champ]').forEach(function (e) { e.hidden = champs.indexOf(e.getAttribute('data-champ')) < 0; });
      document.querySelectorAll('#pForm [data-sans-champ]').forEach(function (e) { e.hidden = champs.indexOf(e.getAttribute('data-sans-champ')) >= 0; });
      var parLigne = type === 'bulles' && $('fTaille').value !== '';
      if (parLigne) document.querySelectorAll('#pForm .si-mesure, #sDetail [data-champ="detail"]').forEach(function (e) { e.hidden = true; });
      // Titre et mesure du détail : seulement avec une colonne de détail (pas pour le Sankey : 3ᵉ niveau) ; colonne si la mesure en a une
      if (!parLigne && !F.points) {
        var sansDet = !$('fDetail').value || F.niveauDetail;
        document.querySelectorAll('#sDetail .si-detail').forEach(function (e) { e.hidden = sansDet; });
        if (!sansDet) $('lblDetChamp').hidden = !$('fDetMesure').value || $('fDetMesure').value === 'compte';
      }
      $('fFiltreVal').closest('label').hidden = !$('fFiltreChamp').value;
      if (type === 'bulles' && !parLigne) $('fEtiq').closest('label').hidden = true;   // une bulle par catégorie : son nom est la catégorie
      $('fCouleur').closest('label').hidden = $('fCouleurMode').value !== 'unique';
      $('kCouleur').closest('label').hidden = $('kCouleurMode').value !== 'unique';
      $('kFiltreVal').closest('label').hidden = !$('kFiltreChamp').value;
      var kDim = ana().find(function (c) { return c.nom === $('kDim').value; });
      $('kTop').closest('label').hidden = !kDim || kDim.genre === 'nombre';   // un chiffre par valeur : top N (pas de tranches)
      $('kValeur').closest('label').hidden = $('kMesure').value !== 'part';
      var multi = !!$('kAutres').querySelector('.indic-ligne');   // plusieurs indicateurs : libellé du 1ᵉʳ ; ni dimension ni top
      $('kLibelle').closest('label').hidden = !multi;
      $('kDim').closest('label').hidden = multi; if (multi) $('kTop').closest('label').hidden = true;
      $('kChamp').closest('label').hidden = $('kMesure').value === 'compte';
      var cDim = ana().find(function (c) { return c.nom === $('fDim').value; }) || {};
      if (cDim.genre === 'nombre') $('fTop').closest('label').hidden = true;   // colonne numérique : des tranches, pas de top N
      var points = type === 'carte' && $('fCleFond').value === '';
      document.querySelectorAll('#pForm .si-points').forEach(function (e) { e.hidden = !points; });
      $('fValeur').closest('label').hidden = $('fValeur').closest('label').hidden || $('fMesure').value !== 'part';
      $('fDim').closest('label').hidden = !!F.sansDim;   // jauge : une seule valeur, la mesure sur toutes les lignes
      var e = { parLigne: parLigne, points: points, serie: $('fSerie').value };
      $('lblDim').textContent = libelle(F.dim, e, 'Dimension'); $('lblSerie').textContent = libelle(F.serie, e, 'Série');
    }
    // Propriétés du fond choisi (codes pays, province, région…) ; « Points » : bulles placées par latitude / longitude.
    function majCles() {
      var f = DemoSpec.fond($('fFond').value), v = $('fCleFond').value;
      $('fCleFond').innerHTML = (f ? Object.keys(f.cles).map(function (k) { return '<option value="' + esc(k) + '">' + esc(k + ' — ' + f.cles[k]) + '</option>'; }).join('') : '')
        + '<option value="">Points (latitude / longitude)</option>';
      if ([].some.call($('fCleFond').options, function (o) { return o.value === v; })) $('fCleFond').value = v;
    }
    // ── Formulaire « Ajouter une tuile » ─────────────────────────────────────────
    function options(liste, vide) {
      return (vide ? '<option value="">' + esc(vide) + '</option>' : '') + liste.map(function (c) { return '<option value="' + esc(c.nom) + '">' + esc(c.nom) + '</option>'; }).join('');
    }
    // Filtre de la tuile : valeurs de la colonne choisie (triées), pour « … égale à ».
    function majFiltreVal(v, pre) {
      pre = pre || 'f';
      var c = $(pre + 'FiltreChamp').value, vus = new Set();
      if (c) src().lignes.forEach(function (r) { vus.add(r[c] == null ? '' : String(r[c])); });
      $(pre + 'FiltreVal').innerHTML = Array.from(vus).sort(function (a, b) { return a.localeCompare(b, 'fr', { numeric: true }); })
        .map(function (x) { return '<option value="' + esc(x) + '">' + esc(x === '' ? '(vide)' : x) + '</option>'; }).join('');
      if (v != null) $(pre + 'FiltreVal').value = String(v);
    }
    // Couleur dans un <input type="color"> (#rrggbb seulement) : une couleur écrite autrement (« teal », rgb()…) est gardée telle
    // quelle tant que l'on ne touche pas au sélecteur de couleur.
    function couleurVers(inp, c) {
      var h = /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + c.slice(1).replace(/./g, '$&$&') : '#1a237e';
      inp.value = h.toLowerCase(); inp.dataset.orig = c || ''; inp.dataset.hex = inp.value;
    }
    function couleurDe(inp) { return inp.dataset.orig && inp.value === inp.dataset.hex ? inp.dataset.orig : inp.value; }
    function colonneDates(col) {
      var v = []; src().lignes.some(function (r) { var x = r[col]; if (x !== '' && x != null) v.push(x); return v.length >= 300; });
      if (!v.length || (v.every(function (x) { return typeof x === 'number'; }) && new Set(v).size > 60 && !v.every(function (x) { return x > 20000 && x < 100000; }))) return false;
      return v.filter(function (x) { return StatsKit.lireDate(x) != null; }).length >= v.length * 0.8;
    }
    // ── Table des champs ─────────────────────────────────────────────────────────
    // Chaque réglage du formulaire déclare une fois : son champ (id), sa clé JSON, et comment il se VIDE (ajout d'une tuile), s'ÉCRIT
    // (tuile → champ) et se LIT (champ → tuile). groupe : moment où construire() le lit — 'communs' (tous les types, nuage compris),
    // 'apparence' (après les réglages communs, sauf nuage), 'carte' / 'gantt' (dans la branche de ce type) ; aucun : lu ailleurs
    // (titre par défaut, détail). fusion 'valeur' : à la modification, la valeur du formulaire remplace celle d'origine (ou l'efface).
    // Ce qui dépend du type (dimension, série, niveaux, colonnes propres) est décrit par type dans FORMES (plus bas).
    function choisirValeur(id, v) { var el = $(id); if ([].some.call(el.options, function (o) { return o.value === v; })) el.value = v; }
    function texte(id, cle, groupe) {   // texte libre (espaces retirés) ; vide = absent du JSON
      return { id: id, cle: cle, groupe: groupe, fusion: 'valeur', vide: '',
        lire: function (t) { var v = $(id).value.trim(); if (v) t[cle] = v; },
        ecrire: function (t) { $(id).value = t[cle] || ''; } };
    }
    function choix(id, cle, groupe) {   // liste ; « » = absent du JSON ; une valeur hors de la liste laisse le champ tel quel
      return { id: id, cle: cle, groupe: groupe, fusion: 'valeur', vide: '',
        lire: function (t) { if ($(id).value) t[cle] = $(id).value; },
        ecrire: function (t) { choisirValeur(id, t[cle] || ''); } };
    }
    function nombre(id, cle, groupe) {   // nombre (virgule ou point) ; vide = absent du JSON
      return { id: id, cle: cle, groupe: groupe, fusion: 'valeur', vide: '',
        lire: function (t) { var v = String($(id).value).trim().replace(',', '.'); if (v !== '' && isFinite(Number(v))) t[cle] = Number(v); },
        ecrire: function (t) { $(id).value = t[cle] != null ? t[cle] : ''; } };
    }
    // Seuils d'une jauge : « 30 ; 45 » + sens des couleurs → [{ valeur: min, couleur }, { valeur: 30, … }, { valeur: 45, … }] (à partir de
    // chaque valeur, sa couleur). Texte et sens inchangés depuis l'ouverture : les seuils d'origine (couleurs, libellés) sont gardés.
    var ZONES = ['#c62828', '#ef6c00', '#f9a825', '#7cb342', '#2e7d32'];
    function couleursZones(n, inverse) {
      var l = []; for (var i = 0; i < n; i++) l.push(ZONES[n === 1 ? 4 : Math.round(i * 4 / (n - 1))]);
      return inverse ? l.reverse() : l;
    }
    var SEUILS = { id: 'fJSeuils', cle: 'seuils', groupe: 'jauge', fusion: 'valeur',
      vide: function () { var el = $('fJSeuils'); el.value = ''; $('fJSens').value = ''; el.dataset.orig = ''; el.dataset.txt = ''; el.dataset.sens = ''; },
      lire: function (t) {
        var el = $('fJSeuils'), txt = el.value.trim(); if (!txt) return;
        if (el.dataset.orig && txt === el.dataset.txt && $('fJSens').value === el.dataset.sens) { t.seuils = JSON.parse(el.dataset.orig); return; }
        var min = t.min != null ? t.min : 0;
        var v = txt.split(/[;\s]+/).map(function (x) { return Number(x.replace(',', '.')); })
          .filter(function (x, k, a) { return x !== '' && isFinite(x) && x > min && a.indexOf(x) === k; }).sort(function (a, b) { return a - b; });
        var c = couleursZones(v.length + 1, $('fJSens').value === 'bas');
        t.seuils = [{ valeur: min, couleur: c[0] }].concat(v.map(function (x, k) { return { valeur: x, couleur: c[k + 1] }; }));
      },
      ecrire: function (t) {
        var el = $('fJSeuils'), l = Array.isArray(t.seuils) ? t.seuils : [], min = t.min != null ? t.min : 0;
        el.value = l.filter(function (x) { return x && x.valeur !== min; }).map(function (x) { return String(x.valeur).replace('.', ','); }).join(' ; ');
        $('fJSens').value = l.length > 1 && l[0].couleur === ZONES[4] ? 'bas' : '';
        el.dataset.orig = l.length ? JSON.stringify(l) : ''; el.dataset.txt = el.value; el.dataset.sens = $('fJSens').value;
      } };
    function colonne(id, cle, vider) {   // colonne { champ } (x, y, latitude…), lue dans la branche de son type ; vider : '' si la tuile n'en a pas
      return { id: id, cle: cle, ecrire: function (t) { if (vider) $(id).value = ''; if (t[cle]) choisirValeur(id, t[cle].champ); } };
    }
    var CHAMPS = [
      { id: 'fTitre', vide: '', ecrire: function (t) { $('fTitre').value = t.titre || ''; } },   // lu par construire() : titre par défaut selon le type
      texte('fSousTitre', 'sousTitre', 'communs'),
      { id: 'fEtiq', cle: 'etiquette', groupe: 'communs', vide: '',   // nom des points : nuage, ou bulles placées par ligne
        lire: function (t, type) { if ($('fEtiq').value && (type === 'nuage' || (type === 'bulles' && t.taille))) t.etiquette = { champ: $('fEtiq').value }; },
        ecrire: function (t) { $('fEtiq').value = ''; if (t.etiquette) choisirValeur('fEtiq', t.etiquette.champ); } },
      { id: 'fTop', groupe: 'communs', vide: '',   // top N : les N premières valeurs (par la mesure), le reste en « Autres » ; vide = automatique
        lire: function (t) {
          var top = parseInt($('fTop').value, 10);
          if (top > 0 && t.dimension && !t.dimension.classes && !$('fTop').closest('label').hidden) { t.dimension.top = Math.min(200, top); t.dimension.autres = t.dimension.autres || 'Autres'; }
        },
        ecrire: function (t) { $('fTop').value = t.dimension && t.dimension.top ? t.dimension.top : ''; } },
      { id: 'fFiltreChamp', cle: 'filtre', groupe: 'communs', fusion: 'valeur',   // filtre : colonne et valeur (fFiltreVal, liste refaite)
        vide: function () { $('fFiltreChamp').value = ''; majFiltreVal(); },
        lire: function (t) { if ($('fFiltreChamp').value) t.filtre = { champ: $('fFiltreChamp').value, valeur: $('fFiltreVal').value }; },
        ecrire: function (t) { choisirValeur('fFiltreChamp', t.filtre ? t.filtre.champ : ''); majFiltreVal(t.filtre ? t.filtre.valeur : null); } },
      { id: 'fCouleur', cle: 'couleur', groupe: 'communs', fusion: 'valeur',   // couleur unique (fCouleurMode = 'unique') ou palette
        vide: function () { $('fCouleurMode').value = ''; couleurVers($('fCouleur'), ''); },
        lire: function (t) { if ($('fCouleurMode').value === 'unique') t.couleur = couleurDe($('fCouleur')); },
        ecrire: function (t) { $('fCouleurMode').value = t.couleur ? 'unique' : ''; couleurVers($('fCouleur'), t.couleur); } },
      choix('fFormat', 'format', 'communs'),
      { id: 'fLarge', groupe: 'communs', vide: '',   // largeur : « pleine » (large), « demi » (sans large), « » = celle du type
        lire: function (t) { if ($('fLarge').value === 'pleine') t.large = true; else if ($('fLarge').value === 'demi') delete t.large; },
        ecrire: function (t) { $('fLarge').value = t.large ? 'pleine' : (typeInfo(t.type) || {}).large ? 'demi' : ''; } },
      { id: 'fOrient', cle: 'orientation', groupe: 'apparence', vide: '',
        lire: function (t, type) { if ($('fOrient').value && DemoSpec.ORIENTABLES.indexOf(type) >= 0) t.orientation = $('fOrient').value; },
        ecrire: function (t) { $('fOrient').value = t.orientation === 'horizontale' || t.orientation === 'verticale' ? t.orientation : ''; } },
      { id: 'fPalette', cle: 'palette', groupe: 'apparence',   // palette nommée ; une liste de couleurs (JSON) n'est pas affichée
        vide: function () { $('fPalette').value = ''; apercu($('apercuFPalette'), ''); },
        lire: function (t) { if ($('fPalette').value) t.palette = $('fPalette').value; },
        ecrire: function (t) { $('fPalette').value = typeof t.palette === 'string' && StatsKit.PALETTES[t.palette] ? t.palette : ''; apercu($('apercuFPalette'), $('fPalette').value); } },
      { id: 'fCadrage', cle: 'cadrage', groupe: 'carte',
        lire: function (t) { if ($('fCadrage').value) t.cadrage = $('fCadrage').value; },
        ecrire: function (t) { $('fCadrage').value = t.cadrage === 'fond' ? 'fond' : ''; } },
      { id: 'fAvance', cle: 'avancement', groupe: 'gantt',
        lire: function (t) { if ($('fAvance').value) t.avancement = { champ: $('fAvance').value }; },
        ecrire: function (t) { if (t.avancement) choisirValeur('fAvance', t.avancement.champ); else if (t.type === 'gantt') $('fAvance').value = ''; } },   // nouvelle tuile : colonne devinée conservée
      { id: 'fAuj', cle: 'aujourdhui', groupe: 'gantt',
        lire: function (t) { if ($('fAuj').checked) t.aujourdhui = true; },
        ecrire: function (t) { $('fAuj').checked = !!t.aujourdhui; } },
      colonne('fX', 'x'), colonne('fY', 'y'), colonne('fDebut', 'debut'), colonne('fFin', 'fin'), colonne('fTaille', 'taille', true),
      colonne('fLat', 'lat'), colonne('fLon', 'lon'),
      // jauge : minimum, maximum, objectif, seuils des couleurs ; jauge et table : décimales, suffixe des chiffres
      nombre('fJMin', 'min', 'jauge'), nombre('fJMax', 'max', 'jauge'), nombre('fJCible', 'cible', 'jauge'), SEUILS,
      { id: 'fDecimales', cle: 'decimales', groupe: 'format', fusion: 'valeur', vide: '',
        lire: function (t) { var d = $('fDecimales').value; if (d !== '') t.decimales = Math.max(0, Math.min(6, parseInt(d, 10) || 0)); },
        ecrire: function (t) { $('fDecimales').value = t.decimales != null ? t.decimales : ''; } },
      { id: 'fSuffixe', cle: 'suffixe', groupe: 'format', fusion: 'valeur', vide: '',   // espace devant (« 51 % »)
        lire: function (t) { var x = $('fSuffixe').value.trim(); if (x) t.suffixe = ' ' + x; },
        ecrire: function (t) { $('fSuffixe').value = t.suffixe ? t.suffixe.replace(/^ /, '') : ''; } },
      { id: 'fDim2', vide: '' }, { id: 'fValeur', vide: '' },   // écrits et lus avec la dimension et la mesure (remplir, construire)
      // Détail au clic : remis à zéro ici ; écrit et lu avec le détail (remplir, construire)
      { id: 'fDetailType', vide: 'auto' }, { id: 'fDetTitre', vide: '' }, { id: 'fDetMesure', vide: '' }, { id: 'fDetChamp', vide: '' },
    ];
    function lireGroupe(t, type, groupe) { CHAMPS.forEach(function (c) { if (c.groupe === groupe) c.lire(t, type); }); }
    function viderChamps() { CHAMPS.forEach(function (c) { if (typeof c.vide === 'function') c.vide(); else if (c.vide != null) $(c.id).value = c.vide; }); }
    // KPI : titre (lu par construireKpi : titre par défaut), filtre, décimales, suffixe, format, couleur. Mesure et dimension :
    // construireKpi.
    var CHAMPS_KPI = [
      { id: 'kTitre', cle: 'titre', ecrire: function (k) { $('kTitre').value = k.titre || ''; } },
      { id: 'kFiltreChamp', cle: 'filtre',
        lire: function (k) { if ($('kFiltreChamp').value) k.filtre = { champ: $('kFiltreChamp').value, valeur: $('kFiltreVal').value }; },
        ecrire: function (k) { choisirValeur('kFiltreChamp', k.filtre ? k.filtre.champ : ''); majFiltreVal(k.filtre ? k.filtre.valeur : null, 'k'); } },
      { id: 'kDecimales', cle: 'decimales', multi: true,
        lire: function (k) { var dec = $('kDecimales').value; if (dec !== '') k.decimales = Math.max(0, Math.min(4, parseInt(dec, 10) || 0)); },
        ecrire: function (k) { $('kDecimales').value = k.decimales != null ? k.decimales : ''; } },
      { id: 'kSuffixe', cle: 'suffixe', multi: true,   // espace devant le suffixe (« 51 % », « 46 ans »)
        lire: function (k) { var suf = $('kSuffixe').value; if (suf.trim()) k.suffixe = ' ' + suf.trim(); },
        ecrire: function (k) { $('kSuffixe').value = k.suffixe ? k.suffixe.replace(/^ /, '') : ''; } },
      Object.assign(choix('kFormat', 'format'), { multi: true }),
      { id: 'kCouleur', cle: 'couleur', multi: true,
        lire: function (k) { if ($('kCouleurMode').value === 'unique') k.couleur = couleurDe($('kCouleur')); },
        ecrire: function (k) { $('kCouleurMode').value = k.couleur ? 'unique' : ''; couleurVers($('kCouleur'), k.couleur); } },
    ];

    function majFormulaire() {
      var utiles = ana().filter(function (c) { return c.genre !== 'vide'; }), nums = ana().filter(function (c) { return c.genre === 'nombre' || c.genre === 'categorie'; });
      $('fType').innerHTML = DemoSpec.TYPES.filter(function (t) { return t !== 'kpi'; }).map(function (t) { return '<option value="' + t + '">' + esc(typeLib(t)) + '</option>'; }).join('');
      $('fDim').innerHTML = options(utiles);
      $('fSerie').innerHTML = options(ana().filter(function (c) { return c.genre === 'categorie'; }), '(aucune)');
      $('fChamp').innerHTML = options(nums, '—'); $('fDetChamp').innerHTML = options(nums, '—');
      $('fChampL').innerHTML = options(nums, '—');
      $('fFiltreChamp').innerHTML = options(utiles.filter(function (c) { return c.distincts <= 500; }), '(toutes les lignes)'); majFiltreVal();
      var nombres = ana().filter(function (c) { return c.genre === 'nombre'; });
      $('fX').innerHTML = options(nombres); $('fY').innerHTML = options(nombres);
      if (nombres.length > 1) $('fY').selectedIndex = 1;
      var numeriques = ana().filter(function (c) { return c.numerique && c.genre !== 'vide'; });   // taille, latitude, longitude
      $('fTaille').innerHTML = '<option value="">(une bulle par catégorie : taille = mesure)</option>' + options(numeriques);
      $('fLat').innerHTML = options(numeriques); $('fLon').innerHTML = options(numeriques);
      $('fEtiq').innerHTML = options(utiles, '(aucun : la catégorie)');
      // Gantt : colonnes de dates (au moins 80 % des valeurs renseignées lisibles par StatsKit.lireDate), début puis fin
      var dates = ana().filter(function (c) { return c.genre !== 'vide' && colonneDates(c.nom); });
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
      $('fDim2').innerHTML = options(utiles, '(aucune)');
      $('kChamp').innerHTML = options(utiles, '—');
      $('kDim').innerHTML = options(utiles, '(aucune : un seul chiffre)');
      $('kFiltreChamp').innerHTML = options(utiles.filter(function (c) { return c.distincts <= 500; }), '(toutes les lignes)'); majFiltreVal(null, 'k');
      $('kDistinct').innerHTML = options(utiles, '(chaque ligne)');
    }
    var COULEURS = ['#1a237e', '#c2185b', '#00897b', '#f9a825', '#6a1b9a', '#2e7d32'];
    // Valeurs d'une série (les plus fréquentes, rangées selon l'ordre du dictionnaire du jeu) : libellé et couleur écrits dans la tuile
    // seulement s'ils ne sont pas réglés dans « Libellés et couleurs » (sinon la tuile les figerait, ex. « M » au lieu de « Hommes »).
    function valeursSerie(champ, max) {
      var n = Object.create(null); src().lignes.forEach(function (r) { var v = r[champ]; if (v !== '' && v != null) n[v] = (n[v] || 0) + 1; });
      var E = DemoSpec.entreeChamp(DemoSpec.champsDuJeu(src()), champ) || {}, lib = E.libelles || {}, cou = E.couleurs || {};
      var ordre = Array.isArray(E.ordre) ? E.ordre.map(String) : [];
      var garde = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, max);
      var rang = function (v) { var i = ordre.indexOf(v); return i < 0 ? ordre.length + garde.indexOf(v) : i; };
      var o = Object.create(null);
      garde.slice().sort(function (a, b) { return rang(a) - rang(b); }).forEach(function (v, k) {
        var x = {};
        if (!Object.prototype.hasOwnProperty.call(lib, v)) x.libelle = v;
        if (!Object.prototype.hasOwnProperty.call(cou, v)) x.couleur = COULEURS[k % COULEURS.length];
        o[v] = x;
      });
      return o;
    }
    function toutesSeries(champ) {
      var series = { champ: champ, valeurs: valeursSerie(champ, Infinity) };
      if (src().lignes.some(function (r) { return r[champ] == null || r[champ] === ''; })) series.autres = { libelle: 'Non renseigné' };
      return series;
    }
    function dimPour(champ, top) {
      var c = ana().find(function (x) { return x.nom === champ; }) || {}, d = { champ: champ };
      if (c.genre === 'nombre') d.classes = DemoAuto.classesNombre(c.min, c.max);
      else if (c.distincts > top) { d.top = top; d.autres = 'Autres'; }
      return d;
    }
    // Réglages communs à tous les types (nuage compris) : sous-titre, nom des points, top N, filtre, couleur, format, largeur.
    function communs(t, type) { lireGroupe(t, type, 'communs'); }
    // ── Formes : ce qui est propre à chaque type (dimension, série, niveaux, colonnes, mesure) ──────────────────────────────
    // Une entrée par type du formulaire :
    //   dim, serie : libellés des champs « Dimension » et « Série » (texte, ou fonction de l'état e = { parLigne, points, serie }) ;
    //   lire(t, v) : champs propres → tuile t ; v = { dim, serie, det, mes, titre (saisi) }, que lire peut changer (pas de détail, mesure
    //     imposée) ; renvoie le message d'un formulaire incomplet ;
    //   apres(t, v) : après la mesure (titre de la jauge, mesures de la table) ; renvoie un message s'il y a lieu ;
    //   ecrire(t) : tuile → { dim, serie, detail, dim2 } : colonnes à montrer dans ces champs (défaut : dimension, séries, détail) ;
    //   points : un point par ligne (nuage) : ni mesure, ni détail, ni apparence ; sansDim : pas de champ « Dimension » (jauge) ;
    //   niveauDetail : le champ « Détail » est un niveau du graphique (Sankey), pas un détail au clic ;
    //   colonnes / reglages : clés propres au type, colonnes { champ } (gardées à la modification si la colonne ne change pas) ou
    //     valeurs simples (celles du formulaire) ; les clés des autres types sont retirées de la tuile.
    function autreQue(nom, v) { return v.serie && v.serie === v.dim ? nom + ' : la série doit être une autre colonne que la dimension (« ' + v.dim + ' »).' : ''; }
    function sansTitre(v) { return !v.titre; }
    function axes(extra) {   // axe horizontal : toutes les valeurs (pas de « top N »), triées ; série = une courbe / couche par valeur
      return { dim: 'Axe horizontal',
        lire: function (t, v) {
          t.dimension = dimPour(v.dim, 1000); t.large = true;
          if (v.serie) t.series = t.type === 'combine' ? toutesSeries(v.serie) : { champ: v.serie, valeurs: valeursSerie(v.serie, 8) };
          return extra ? extra(t, v) : '';
        } };
    }
    // Catégories : une valeur par catégorie (top N) ; serie : 'toutes' (toutes ses valeurs) ou N (les N plus fréquentes), requise ou non.
    function categories(top, serie, requise) {
      return { lire: function (t, v) {
        t.dimension = dimPour(v.dim, top);
        if (!serie) return '';
        if (!v.serie) return requise ? 'Ce type de tuile demande une série (colonne qui partage chaque barre, ex. sexe).' : '';
        t.series = serie === 'toutes' ? toutesSeries(v.serie) : { champ: v.serie, valeurs: valeursSerie(v.serie, serie) };
        return '';
      } };
    }
    function croise(nom) {   // tableau croisé (coloré ou non) : dimension en lignes, « Colonnes » en colonnes
      return { dim: 'Lignes', serie: 'Colonnes', colonnes: ['colonnes'],
        lire: function (t, v) {
          if (!v.serie) return nom + ' : choisissez la colonne des colonnes (champ « Colonnes »).';
          if (v.serie === v.dim) return nom + ' : les lignes et les colonnes doivent être deux colonnes différentes.';
          t.dimension = dimPour(v.dim, 20); t.colonnes = dimPour(v.serie, 24); t.large = true;
          if (sansTitre(v)) t.titre = v.dim + ' × ' + v.serie;
          return '';
        },
        ecrire: function (t) { return { dim: (t.dimension || {}).champ, serie: (t.colonnes || {}).champ, detail: detailDeTuile(t) }; } };
    }
    var FORMES = {
      nuage: { points: true, colonnes: ['x', 'y'],   // un point par ligne : deux colonnes numériques ; la dimension colore les points
        dim: function (e) { return e.serie ? 'Catégorie (infobulle)' : 'Couleur des points'; },
        lire: function (t, v) {
          var x = $('fX').value, y = $('fY').value;
          if (!x || !y) return 'Nuage : choisissez deux colonnes numériques (axes x et y).';
          t.x = { champ: x }; t.y = { champ: y }; if (sansTitre(v)) t.titre = y + ' selon ' + x;
          if (v.dim) t.dimension = { champ: v.dim };
          // série : couleur et légende (cliquable) des points ; la dimension reste dans l'infobulle
          var pb = autreQue('Nuage', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          return '';
        } },
      bulles: { colonnes: ['x', 'y', 'taille'], reglages: ['regrouper'],
        // surface = une 3ᵉ colonne (une bulle par ligne) ou la mesure (une bulle par catégorie de la dimension)
        dim: function (e) { return e.parLigne ? (e.serie ? 'Catégorie (infobulle)' : 'Couleur des bulles') : 'Une bulle par'; },
        lire: function (t, v) {
          var x = $('fX').value, y = $('fY').value, ta = $('fTaille').value;
          if (!x || !y) return 'Bulles : choisissez deux colonnes numériques (axes x et y).';
          t.x = { champ: x }; t.y = { champ: y }; if (sansTitre(v)) t.titre = y + ' selon ' + x;
          if (ta) { t.taille = { champ: ta }; if (v.dim) t.dimension = { champ: v.dim }; v.det = ''; v.mes = 'compte'; }
          else { t.regrouper = true; t.dimension = dimPour(v.dim, 30); }
          // série : couleur et légende (cliquable) ; regroupées, une bulle par catégorie ET par valeur de la série
          var pb = autreQue('Bulles', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          return '';
        } },
      gantt: { dim: 'Une rangée par (tâche)', colonnes: ['debut', 'fin', 'avancement'], reglages: ['aujourdhui'],
        // une rangée par valeur de la dimension (la tâche), une barre par ligne de début à fin
        lire: function (t, v) {
          var de = $('fDebut').value, fi = $('fFin').value;
          if (!de || !fi) return 'Gantt : choisissez les colonnes de début et de fin (dates : « 2026-12-09 », « 09/12/2026 »…).';
          t.dimension = { champ: v.dim }; t.debut = { champ: de }; t.fin = { champ: fi }; t.large = true;
          lireGroupe(t, t.type, 'gantt');   // avancement, trait « aujourd'hui »
          var pb = autreQue('Gantt', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          if (sansTitre(v)) t.titre = 'Planning par ' + v.dim;
          v.mes = 'compte';
          return '';
        } },
      carte: { colonnes: ['lat', 'lon'], reglages: ['fond', 'cleFond', 'cadrage'],
        // zones reliées par une propriété du fond, ou points placés par latitude / longitude
        dim: function (e) { return e.points ? 'Un point par' : 'Codes des zones'; },
        lire: function (t, v) {
          var cf = $('fCleFond').value;
          t.fond = $('fFond').value; t.large = true;
          if (cf) { t.cleFond = cf; t.dimension = { champ: v.dim }; }
          else {
            if (!$('fLat').value || !$('fLon').value) return 'Carte en points : choisissez les colonnes de latitude et de longitude.';
            t.lat = { champ: $('fLat').value }; t.lon = { champ: $('fLon').value }; t.dimension = { champ: v.dim };
          }
          lireGroupe(t, t.type, 'carte');   // cadrage
          return '';
        } },
      jauge: { sansDim: true,   // une valeur : la mesure sur toutes les lignes, entre un minimum et un maximum
        lire: function (t) {
          lireGroupe(t, t.type, 'jauge');   // min, max, objectif, seuils
          if (t.max != null && t.max <= (t.min != null ? t.min : 0)) return 'Jauge : le maximum doit être plus grand que le minimum (0 par défaut).';
          delete t.titre;   // titre par défaut : la mesure (après)
          return '';
        },
        apres: function (t, v) {   // titre : celui saisi ou la mesure, en 2ᵉ position du JSON
          var titre = v.titre || libelleAuto(t.mesure || { type: 'compte' }), reste = {};
          Object.keys(t).forEach(function (k) { if (k !== 'type' && k !== 'titre') reste[k] = t[k]; delete t[k]; });
          Object.assign(t, { type: 'jauge', titre: titre }, reste);
          return '';
        } },
      table: { dim: 'Une ligne par',   // une ligne par valeur de la dimension (et de la 2ᵉ), une colonne par mesure
        lire: function (t, v) {
          var d2 = $('fDim2').value;
          if (d2 && d2 === v.dim) return 'Table : la 2ᵉ dimension doit être une autre colonne que la 1ʳᵉ (« ' + v.dim + ' »).';
          if (d2) t.niveaux = [dimPour(v.dim, 200), dimPour(d2, 200)]; else t.dimension = dimPour(v.dim, 200);
          if (d2 && sansTitre(v)) t.titre = v.dim + ' × ' + d2;
          return '';
        },
        apres: function (t) {   // autres mesures : une colonne chacune ; la 1ʳᵉ est celle des champs principaux (avec décimales, suffixe, format)
          var autres = lireIndics('fAutres'); if (autres.erreur) return autres.erreur;
          if (autres.length) {
            var m0 = t.mesure || { type: 'compte' }, premier = { libelle: libelleAuto(m0), mesure: m0 };
            ['decimales', 'suffixe', 'format'].forEach(function (c) { if (t[c] != null) { premier[c] = t[c]; delete t[c]; } });
            delete t.mesure; t.mesures = [premier].concat(autres);
          }
          return '';
        },
        ecrire: function (t) {
          var niv = t.niveaux || [];
          return { dim: niv.length ? (niv[0] || {}).champ : (t.dimension || {}).champ, dim2: niv[1] ? niv[1].champ : '', serie: t.series ? t.series.champ : '', detail: detailDeTuile(t) };
        } },
      heatmap: croise('Heatmap'),
      croise: croise('Tableau croisé'),
      lignes: axes(),
      aires: axes(function (t, v) {
        if (t.series && v.mes !== 'compte' && v.mes !== 'somme') return 'Aires empilées : les couches s’additionnent — choisissez « Nombre de lignes » ou « Somme », ou retirez la série.';
        return '';
      }),
      combine: axes(function (t) {
        var mL = $('fMesureL').value, cL = $('fChampL').value;
        if (mL !== 'compte' && !cL) return 'Barres + ligne : la mesure de la ligne porte sur une colonne, choisissez-la.';
        t.mesureLigne = mL === 'compte' ? { type: 'compte' } : { type: mL, champ: cL };
        return '';
      }),
      histogramme: {   // distribution d'une colonne numérique : intervalles automatiques (StatsKit), série = empilement
        lire: function (t, v) {
          var cn = ana().find(function (c) { return c.nom === v.dim; }) || {};
          if (cn.genre !== 'nombre') return 'Histogramme : choisissez une colonne numérique (âge, montant…) comme dimension ; pour des catégories, choisissez « Barres ».';
          t.dimension = { champ: v.dim }; if (sansTitre(v)) t.titre = v.dim + ' (distribution)';
          if (v.serie) t.series = { champ: v.serie, valeurs: valeursSerie(v.serie, 6) };
          return '';
        } },
      sankey: { niveauDetail: true,   // niveaux : dimension → série → détail
        lire: function (t, v) {
          var niv = [v.dim, v.serie, v.det].filter(Boolean).filter(function (c, k, a) { return a.indexOf(c) === k; });
          if (niv.length < 2) return 'Sankey : choisissez au moins deux colonnes différentes (dimension, série ou détail).';
          t.niveaux = niv.map(function (c) { return dimPour(c, 8); }); t.large = true;
          v.det = '';   // le détail est le 3ᵉ niveau, pas un détail au clic
          return '';
        },
        ecrire: function (t) { var niv = t.niveaux || []; return { dim: (niv[0] || {}).champ, serie: (niv[1] || {}).champ || '', detail: (niv[2] || {}).champ || '' }; } },
      barres: categories(12, 'toutes'),
      'barres-empilees': categories(12, 'toutes', true),
      barres100: categories(12, 'toutes'),   // barres en % : chaque barre se partage entre les valeurs de la série
      'barres-empilees100': categories(12, 6, true),
      pyramide: categories(12, 2, true),
      donut: categories(12),
      treemap: categories(15),
    };
    function detailDeTuile(t) { return t.detail && t.detail.dimension ? t.detail.dimension.champ : ''; }
    function forme(type) { return Object.prototype.hasOwnProperty.call(FORMES, type) ? FORMES[type] : categories(12); }
    function libelle(x, e, defaut) { return typeof x === 'function' ? x(e) : x || defaut; }
    // Clés propres à un type (union de toutes les formes) : retirées d'une tuile dont le nouveau type ne les écrit pas.
    var CLES_COLONNES = [], CLES_REGLAGES = [];
    Object.keys(FORMES).forEach(function (k) {
      (FORMES[k].colonnes || []).forEach(function (c) { if (CLES_COLONNES.indexOf(c) < 0) CLES_COLONNES.push(c); });
      (FORMES[k].reglages || []).forEach(function (c) { if (CLES_REGLAGES.indexOf(c) < 0) CLES_REGLAGES.push(c); });
    });
    // Formulaire → tuile JSON (null + message si incomplet) : champs propres au type (FORMES), réglages communs, mesure, détail.
    function construire(silencieux) {
      var refus = function (txt) { dernierRefus = txt; if (!silencieux) erreurDlg(txt); return null; };
      var type = $('fType').value, F = forme(type), champ = $('fChamp').value;
      var v = { dim: $('fDim').value, serie: $('fSerie').value, det: $('fDetail').value, mes: $('fMesure').value, titre: $('fTitre').value.trim() };
      var t = { type: type, titre: v.titre || v.dim };
      var pb = F.lire(t, v); if (pb) return refus(pb);
      if (F.points) { communs(t, type); return DemoSpec.valide(t, src().colonnes) ? t : refus('Tuile incomplète.'); }
      communs(t, type);
      if ((typeInfo(type) || { champs: [] }).champs.indexOf('format') >= 0) lireGroupe(t, type, 'format');   // décimales, suffixe (jauge, table)
      lireGroupe(t, type, 'apparence');   // orientation, palette
      var inf = lireInfos($('fInfo')); if (inf.erreur) return refus(inf.erreur); if (inf.length) t.infobulle = inf;
      var mes = v.mes, det = v.det;
      if (mes !== 'compte') {
        if (!champ) { return refus('Cette mesure porte sur une colonne : choisissez-la (« sur la colonne »).'); }
        if (!StatsKit.compatible(type, { type: mes, champ: champ }, t.series)) {
          return refus(typeLib(type) + (type === 'sankey' ? ' : les flux s’additionnent' : ' : les parts ou les segments s’additionnent')
            + ' — choisissez « Nombre de lignes » ou « Somme »' + (type === 'sankey' ? '' : ' (ou « Valeurs distinctes », vérifiées sur les données)')
            + ' ; une moyenne ou une médiane ne s’additionne pas.');
        }
        t.mesure = { type: mes, champ: champ };
        if (mes === 'part') { var vp = $('fValeur').value.trim(); if (!vp) return refus('Une part (%) demande la valeur comptée (ex. Web).'); t.mesure.valeur = vp; }
      }
      if (F.apres) { pb = F.apres(t, v); if (pb) return refus(pb); }   // titre de la jauge, mesures de la table
      if (det) {
        // Mesure du détail : « Celle de la tuile » (défaut, elle la suit) ou une autre (ex. tuile en somme, détail en moyenne)
        var dm = $('fDetMesure').value, dc = $('fDetChamp').value, mDet = t.mesure;
        if (dm) {
          if (dm !== 'compte' && !dc) return refus('Mesure du détail : choisissez sa colonne (« … sur la colonne »).');
          mDet = dm === 'compte' ? { type: 'compte' } : { type: dm, champ: dc };
        }
        var dt = $('fDetailType').value, obstacle = dt === 'auto' ? null : obstacleDetail(dt, mDet);
        if (obstacle) return refus('Graphique du détail : ' + obstacle);
        t.detail = detailDe(det, mDet, dt);
        if (dm && dm === 'compte') delete t.detail.mesure;
        if ($('fDetTitre').value.trim()) t.detail.titre = $('fDetTitre').value.trim();
      }
      if (!DemoSpec.valide(t, src().colonnes)) { return refus('Tuile incomplète.'); }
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
      var vals = []; src().lignes.some(function (r) { var v = r[champ]; if (v !== '' && v != null) vals.push(String(v).trim()); return vals.length >= 500; });
      var dist = new Set(vals);
      if (dist.size < 4) return false;
      if (vals.every(function (v) { return DATE.test(v); })) return true;
      return dist.size <= 60 && vals.every(function (v) { return /^\d{4}$/.test(v) && +v >= 1900 && +v <= 2100; });
    }
    function typeAutoDetail(det, mesure) {
      var m = mesure || { type: 'compte' }, cm = ana().find(function (c) { return c.nom === m.champ; }) || {}, cd = ana().find(function (c) { return c.nom === det; }) || {};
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
      var m = mesure || { type: 'compte' }, col = ana().find(function (c) { return c.nom === m.champ; }) || {};
      var parts = type === 'treemap' || type === 'donut' || type === 'barres100';
      var cd = ana().find(function (c) { return c.nom === $('fDetail').value; }) || {};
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
      CLES_COLONNES.forEach(function (a) { if (t[a]) r[a] = meme(orig[a], t[a]) ? orig[a] : t[a]; else delete r[a]; });
      CLES_REGLAGES.forEach(function (a) { if (t[a] != null) r[a] = t[a]; else delete r[a]; });
      if (t.mesureLigne) {
        var ol = orig.mesureLigne || {};
        r.mesureLigne = ol.type === t.mesureLigne.type && (ol.champ || '') === (t.mesureLigne.champ || '') ? orig.mesureLigne : Object.assign({}, ol, t.mesureLigne);
      } else delete r.mesureLigne;
      r.type = t.type; r.titre = t.titre;
      if (t.etiquette) r.etiquette = meme(orig.etiquette, t.etiquette) ? orig.etiquette : t.etiquette; else delete r.etiquette;
      CHAMPS.filter(function (c) { return c.fusion === 'valeur'; }).map(function (c) { return c.cle; }).forEach(function (a) { if (t[a] != null) r[a] = t[a]; else delete r[a]; });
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
      var memeM = function (a, b) {
        a = a || {}; b = b || {};
        return (a.type || 'compte') === (b.type || 'compte') && (a.champ || '') === (b.champ || '') && String(a.valeur == null ? '' : a.valeur) === String(b.valeur == null ? '' : b.valeur);
      };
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
      if (memeM(om, tm)) { if (orig.mesure) r.mesure = orig.mesure; else delete r.mesure; }
      else if (tm.type === 'compte' && !t.mesure && !Object.keys(om).some(function (k) { return k !== 'type' && k !== 'champ'; })) delete r.mesure;
      else { r.mesure = Object.assign({}, om, tm); if (tm.type === 'compte') delete r.mesure.champ; if (tm.type !== 'part') delete r.mesure.valeur; }
      // table à plusieurs mesures : la 1ʳᵉ garde ses réglages d'origine (libellé, couleur…) si elle est la même ; les suivantes, ceux de leur ligne
      if (t.mesures) {
        var o0 = Array.isArray(orig.mesures) && orig.mesures[0], p0 = t.mesures[0];
        if (o0 && memeM(o0.mesure, p0.mesure)) {
          var x0 = Object.assign({}, o0);
          ['decimales', 'suffixe', 'format'].forEach(function (c) { if (p0[c] !== undefined) x0[c] = p0[c]; else delete x0[c]; });
          t.mesures[0] = x0;
        }
        r.mesures = t.mesures; delete r.mesure;
      } else delete r.mesures;
      if (t.large) r.large = true; else delete r.large;
      return r;
    }
    // ── Infobulle au formulaire (tuile et KPI) : une ligne par mesure { type, champ, valeur?, libelle, decimales? } ────────────
    // Les réglages qu'une ligne n'affiche pas (distinct, …) sont gardés tant que sa mesure et sa colonne ne changent pas.
    var TYPES_INFO = { moyenne: 'Moyenne', somme: 'Somme', mediane: 'Médiane', min: 'Minimum', max: 'Maximum', distinct: 'Valeurs distinctes',
      part: 'Part d’une valeur (%)', compte: 'Nombre de lignes' };
    function ligneInfo(boite, d) {
      d = d || { type: 'moyenne' };
      var cols = ana().filter(function (c) { return c.genre !== 'vide'; }), l = document.createElement('div');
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

    // ── KPI à plusieurs mesures : « Autres indicateurs de la tuile », une ligne par indicateur { libelle, mesure, decimales?, suffixe? }
    // (le 1ᵉʳ indicateur est celui des champs principaux). Couleur, format et réglages d'une ligne qu'elle n'affiche pas : gardés.
    function ligneIndic(d, boite) {
      boite = boite || 'kAutres';
      d = d || { libelle: '', mesure: { type: 'compte' } };
      var m = d.mesure || {}, cols = ana().filter(function (c) { return c.genre !== 'vide'; }), l = document.createElement('div');
      l.className = 'info-ligne indic-ligne'; l._orig = d;
      l.innerHTML = '<label>Libellé <input data-i="libelle" type="text" placeholder="(ex. Panier moyen)"></label>'
        + '<label>Mesure <select data-i="type">' + Object.keys(TYPES_INFO).map(function (k) { return '<option value="' + k + '">' + esc(TYPES_INFO[k]) + '</option>'; }).join('') + '</select></label>'
        + '<label data-i-champ>Colonne <select data-i="champ">' + options(cols, '—') + '</select></label>'
        + '<label data-i-valeur>Valeur comptée <input data-i="valeur" type="text" placeholder="(ex. M)"></label>'
        + '<label>Décimales <input data-i="decimales" type="number" min="0" max="6" step="1" placeholder="auto"></label>'
        + '<label>Suffixe <input data-i="suffixe" type="text" placeholder="(ex. %)"></label>'
        + '<button type="button" class="tuile-ico" data-indic-suppr title="Retirer" aria-label="' + (boite === 'kAutres' ? 'Retirer cet indicateur de la tuile' : 'Retirer cette mesure de la table') + '">✕</button>';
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
    function libelleAuto(m) { var t = m.type || 'compte'; return t === 'compte' ? 'Lignes' : t === 'part' ? '% ' + m.valeur : m.champ + ' (' + TYPES_INFO[t].toLowerCase() + ')'; }
    function lireIndics(boite) {
      boite = boite || 'kAutres';
      var l = [], erreur = '';
      [].forEach.call($(boite).querySelectorAll('.indic-ligne'), function (ligne, k) {
        var q = function (c) { return ligne.querySelector('[data-i="' + c + '"]').value.trim(); }, t = q('type'), champ = q('champ'), o = ligne._orig || {}, om = o.mesure || {};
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

    // ── KPI : formulaire ↔ JSON ──────────────────────────────────────────────────
    function construireKpi(silencieux) {
      var refus = function (txt) { dernierRefus = txt; if (!silencieux) erreurDlg(txt); return null; };
      var mes = $('kMesure').value, champ = $('kChamp').value, k = { type: 'kpi', titre: $('kTitre').value.trim(), mesure: { type: mes } };
      if (mes !== 'compte') {
        if (!champ) return refus('Cette mesure porte sur une colonne : choisissez-la (« … de la colonne »).');
        k.mesure.champ = champ;
      }
      if (mes === 'part') { var v = $('kValeur').value.trim(); if (!v) return refus('Une part (%) demande la valeur à compter (ex. M).'); k.mesure.valeur = v; }
      if ($('kDistinct').value) k.mesure.distinct = $('kDistinct').value;   // « compte » compris : nombre de ménages = lignes, une fois par ménage
      if (!k.titre) k.titre = mes === 'compte' ? 'Lignes' : champ + ' (' + $('kMesure').selectedOptions[0].textContent.toLowerCase() + ')';
      var autres = lireIndics(); if (autres.erreur) return refus(autres.erreur);
      if (autres.length) {   // plusieurs indicateurs : le 1ᵉʳ est celui des champs principaux (libellé, mesure, décimales, suffixe, format, couleur)
        if ($('kDim').value) return refus('Plusieurs indicateurs dans la tuile : sans « Un chiffre par » (choisissez « aucune »).');
        var premier = { libelle: $('kLibelle').value.trim() || k.titre, mesure: k.mesure };
        CHAMPS_KPI.forEach(function (c) { if (c.lire && c.multi) c.lire(premier); });   // décimales, suffixe, format, couleur
        delete k.mesure; k.mesures = [premier].concat(autres);
        CHAMPS_KPI.forEach(function (c) { if (c.lire && !c.multi) c.lire(k); });   // filtre
        var infM = lireInfos($('kInfo')); if (infM.erreur) return refus(infM.erreur); if (infM.length) k.infobulle = infM;
        return k;
      }
      if ($('kDim').value) {   // un chiffre par valeur de la dimension (top N : les plus grandes)
        k.dimension = { champ: $('kDim').value };
        var top = parseInt($('kTop').value, 10);
        if (!$('kTop').closest('label').hidden && top > 0) { k.dimension.top = top; k.dimension.autres = false; }   // les N plus grands, sans case « Autres »
      }
      CHAMPS_KPI.forEach(function (c) { if (c.lire) c.lire(k); });   // décimales, suffixe, format, couleur
      var inf = lireInfos($('kInfo')); if (inf.erreur) return refus(inf.erreur); if (inf.length) k.infobulle = inf;
      return k;
    }
    function remplirKpi(k) {
      // plusieurs mesures : les champs principaux montrent la 1ʳᵉ (et le titre de la tuile), les lignes « Autres indicateurs » la suite
      var multi = Array.isArray(k.mesures) && k.mesures.length, p = multi ? Object.assign({}, k.mesures[0], { titre: k.titre, filtre: k.filtre }) : k, m = p.mesure || {};
      CHAMPS_KPI.forEach(function (c) { c.ecrire(p); });
      $('kLibelle').value = multi ? k.mesures[0].libelle || '' : ''; remplirIndics(multi ? k.mesures.slice(1) : []);
      choisirValeur('kMesure', m.type || 'compte'); choisirValeur('kChamp', m.champ || ''); $('kValeur').value = m.valeur != null ? m.valeur : '';
      choisirValeur('kDistinct', m.distinct || '');
      choisirValeur('kDim', k.dimension ? k.dimension.champ : ''); $('kTop').value = k.dimension && k.dimension.top ? k.dimension.top : '';
      remplirInfos($('kInfo'), k.infobulle);
    }
    function viderKpi() { remplirKpi({ type: 'kpi', titre: '', mesure: { type: 'compte' } }); }
    // KPI : même principe — l'origine complète (couleur, infobulle, réglages inconnus), puis tout ce que le formulaire règle.
    function fusionnerKpi(orig, k) {
      if (k.mesures) return fusionnerMulti(orig, k);
      var r = copie(orig); delete r.mesures;
      CHAMPS_KPI.map(function (c) { return c.cle; }).concat(['infobulle']).forEach(function (c) { if (k[c] !== undefined) r[c] = k[c]; else delete r[c]; });
      r.mesure = Object.assign({}, orig.mesure || {}, k.mesure);
      ['champ', 'valeur', 'distinct'].forEach(function (c) { if (k.mesure[c] === undefined) delete r.mesure[c]; });
      // dimension : réglages de l'origine gardés (libellés, « Autres »…) si la colonne est la même
      if (!k.dimension) delete r.dimension;
      else {
        var meme = orig.dimension && orig.dimension.champ === k.dimension.champ;
        r.dimension = Object.assign({}, meme ? orig.dimension : {}, k.dimension);
        if (meme && orig.dimension.autres !== undefined) r.dimension.autres = orig.dimension.autres;   // « Autres » réglé dans le JSON : gardé
        if (k.dimension.top === undefined) { delete r.dimension.top; if (r.dimension.autres === false) delete r.dimension.autres; }
      }
      return r;
    }
    // KPI à plusieurs mesures : chaque indicateur garde ce que le formulaire ne règle pas (couleur d'un indicateur suivant, format…).
    function fusionnerMulti(orig, k) {
      var r = copie(orig), om = Array.isArray(orig.mesures) ? orig.mesures : [orig];
      ['mesure', 'dimension', 'decimales', 'suffixe', 'format', 'couleur'].forEach(function (c) { delete r[c]; });
      ['titre', 'filtre', 'infobulle'].forEach(function (c) { if (k[c] !== undefined) r[c] = k[c]; else delete r[c]; });
      r.mesures = k.mesures.map(function (d, i) {
        var o = om[i] || {}, x = Object.assign({}, i === 0 ? {} : o, d);
        if (i === 0) ['decimales', 'suffixe', 'format', 'couleur'].forEach(function (c) { if (d[c] === undefined) delete x[c]; });   // champs principaux
        x.mesure = Object.assign({}, o.mesure && o.mesure.type === d.mesure.type ? o.mesure : {}, d.mesure);
        ['champ', 'valeur', 'distinct'].forEach(function (c) { if (d.mesure[c] === undefined) delete x.mesure[c]; });
        return x;
      });
      return r;
    }
    // Instantané des champs du formulaire affiché : s'il n'a pas bougé, l'objet de départ est rendu TEL QUEL (JSON → Formulaire → JSON
    // sans retouche = JSON inchangé, même pour une mesure que le formulaire ne sait pas afficher, comme « max » ou « part » d'une tuile).
    function instantane() {
      return [$('fJeu').value].concat([].map.call(document.querySelectorAll(genreDlg === 'kpi' ? '#pFormKpi input, #pFormKpi select' : '#pForm input, #pForm select'), function (e) { return e.value; })).join('\u0001');
    }
    var base = null, depart = null;   // objet de départ de la fenêtre (origine ou dernier JSON valide) et instantané du formulaire rempli avec
    function depuisFormulaire(silencieux) {
      if (base && instantane() === depart) return copie(base);
      var o = genreDlg === 'kpi' ? construireKpi(silencieux) : construire(silencieux);
      o = o && base ? (genreDlg === 'kpi' ? fusionnerKpi(base, o) : fusionner(base, o)) : o;
      if (o) { if (srcId) o.jeu = srcId; else delete o.jeu; }   // données d'un autre jeu (champ « Données »)
      return o;
    }

    // ── Fenêtre « Ajouter / Modifier » une tuile (graphique ou indicateur) ──────
    function liste() { return ctx.courant().tuiles; }
    function nomDe(o) { return o.titre || o.type; }
    function genreDe(t) { return t && t.type === 'kpi' ? 'kpi' : 'tuile'; }   // formulaire d'une tuile : celui de son objet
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
      errs = erreursJson(t);
      if (errs.length) { etatJson(errs[0] + (errs.length > 1 ? ' (+' + (errs.length - 1) + ')' : ''), 'err'); return; }
      base = t;
      if ((t.jeu || null) !== srcId) { fixerSource(t.jeu); majFormulaire(); }   // autre jeu : ses colonnes dans les listes
      if (genreDlg === 'kpi') { viderKpi(); remplirKpi(t); } else remplir(t);
      selonType();
      depart = instantane(); dernierJson = $('fJson').value; erreurDlg(''); etatJson('✓ formulaire mis à jour', 'ok');
    }
    // JSON de la fenêtre : une tuile valide, de l'objet du formulaire ouvert (un KPI reste un KPI, un graphique un graphique ;
    // pour changer d'objet, supprimer la tuile et en ajouter une autre).
    function erreursJson(t) {
      var errs = DemoSpec.erreurs(t, ctx.courant().colonnes);
      if (!errs.length && genreDe(t) !== genreDlg) errs = [genreDlg === 'kpi' ? 'Ce formulaire est celui d’un indicateur : « type » doit rester « kpi ».' : 'Pour un indicateur (KPI), ajoutez une tuile « Indicateur ».'];
      return errs;
    }
    function lireJson() {
      var t; try { t = JSON.parse($('fJson').value); } catch (err) { erreurDlg('JSON invalide : ' + err.message); return null; }
      var errs = erreursJson(t);
      if (errs.length) {
        erreurDlg((genreDlg === 'kpi' ? 'KPI refusé : ' : 'Configuration refusée : ') + errs.join(' '));
        return null;
      }
      return t;
    }
    function surligner() {
      document.querySelectorAll('#grille .carte').forEach(function (c, i) { c.classList.toggle('en-edition', i === edition); });
    }
    function ouvrirDlg(genre, k) {
      genreDlg = genre; edition = k === undefined ? null : k;
      var o = edition !== null ? liste()[edition] : null;
      fixerSource(o && o.jeu); majFormulaire(); selonType(); sousOnglet = 'donnees'; erreurDlg(''); afficherPanneaux(); clearTimeout(minuteurJson);
      if (genre === 'kpi') { viderKpi(); if (o) remplirKpi(o); } else { viderChamps(); remplirInfos($('fInfo'), []); remplirIndics([], 'fAutres'); if (o) remplir(o); }
      selonType();
      base = o ? copie(o) : null; depart = instantane();
      if (o) { ecrireJson(o); etatJson(''); } else jsonDepuisFormulaire();
      var quoi = genre === 'kpi' ? 'l’indicateur' : 'le graphique';
      $('dlgTitre').textContent = o ? '✏️ Modifier ' + quoi + ' « ' + nomDe(o) + ' »' : (genre === 'kpi' ? '➕ Ajouter un indicateur (KPI)' : '➕ Ajouter un graphique');
      $('fValider').textContent = o ? 'Enregistrer' : 'Ajouter';
      surligner();
      $('dlgTuile').showModal(); $(genre === 'kpi' ? 'kTitre' : 'fTitre').focus();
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
      var quoi = kpi ? 'Indicateur' : 'Tuile';
      if (orig) { k = edition; l[k] = o; ctx.message(quoi + ' « ' + nomDe(o) + ' » modifié' + (kpi ? '' : 'e') + '.', 'ok'); }
      else { l.push(o); k = l.length - 1; ctx.message(quoi + ' « ' + nomDe(o) + ' » ajouté' + (kpi ? '' : 'e') + '.', 'ok'); }
      ctx.garderConfig(ctx.courant()); fermerDlg(); ctx.rendu();
      var cible = document.querySelector('#grille .carte[data-k="' + k + '"]');   // une tuile KPI est dans sa bande
      if (cible) cible.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    // Tuile → champs du formulaire.
    function remplir(t) {
      var val = choisirValeur;
      val('fType', t.type);
      CHAMPS.forEach(function (c) { if (c.ecrire) c.ecrire(t); });   // titre, sous-titre, top N, filtre, couleur, format, largeur, colonnes…
      if (typeof t.fond === 'string') val('fFond', t.fond); majCles();
      if (t.type === 'carte') $('fCleFond').value = t.cleFond || ''; else $('fCleFond').selectedIndex = 0;
      if (t.mesureLigne) { val('fMesureL', t.mesureLigne.type || 'compte'); val('fChampL', t.mesureLigne.champ || ''); }
      // colonnes des champs Dimension, Série, Détail (et 2ᵉ dimension) : selon le type (FORMES)
      var F = forme(t.type), c = F.ecrire ? F.ecrire(t) : { dim: (t.dimension || {}).champ, serie: t.series ? t.series.champ : '', detail: detailDeTuile(t) };
      val('fDim', c.dim); $('fDim2').value = ''; if (c.dim2) val('fDim2', c.dim2);
      val('fSerie', c.serie); val('fDetail', c.detail);
      // Graphique du détail : « Automatique » s'il est celui que l'automatique choisirait (il suivra alors un changement de mesure).
      // Type hors de la liste (barres empilées…) : « Automatique » affiché, le type d'origine est gardé par la fusion.
      var dType = t.detail && t.detail.type, dansListe = [].some.call($('fDetailType').options, function (o) { return o.value === dType; });
      // Titre et mesure du détail : vides / « Celle de la tuile » s'ils sont automatiques
      var td = t.detail || {}, dimD = td.dimension && td.dimension.champ;
      $('fDetTitre').value = td.titre && td.titre !== 'par ' + dimD ? td.titre : '';
      var mD = td.mesure, mT = t.mesure || { type: 'compte' }, egale = !mD || ((mD.type || 'compte') === (mT.type || 'compte') && (mD.champ || '') === (mT.champ || ''));
      $('fDetMesure').value = egale ? '' : mD.type || 'compte'; val('fDetChamp', egale ? '' : mD.champ || '');
      $('fDetailType').value = dType && dansListe && dType !== typeAutoDetail(t.detail.dimension && t.detail.dimension.champ, t.detail.mesure || t.mesure) ? dType : 'auto';
      remplirInfos($('fInfo'), t.infobulle);
      // table à plusieurs mesures : les champs principaux montrent la 1ʳᵉ (décimales, suffixe, format compris), les lignes la suite
      var multi = t.type === 'table' && Array.isArray(t.mesures) && t.mesures.length, m = multi ? t.mesures[0].mesure || {} : t.mesure || {};
      if (multi) { var p0 = t.mesures[0]; $('fDecimales').value = p0.decimales != null ? p0.decimales : ''; $('fSuffixe').value = p0.suffixe ? p0.suffixe.replace(/^ /, '') : ''; $('fFormat').value = ''; val('fFormat', p0.format || ''); }
      remplirIndics(multi ? t.mesures.slice(1) : [], 'fAutres');
      $('fMesure').value = 'compte'; val('fMesure', m.type || 'compte');
      $('fChamp').value = ''; val('fChamp', m.champ || '');
      $('fValeur').value = m.valeur != null ? m.valeur : '';
      selonType();
    }

      // Évènements du formulaire et de la fenêtre
    $('fType').addEventListener('change', selonType);
    $('fTaille').addEventListener('change', selonType);
    $('fCleFond').addEventListener('change', selonType);
    $('fDetail').addEventListener('change', selonType);
    $('fSerie').addEventListener('change', selonType);
    $('fDetMesure').addEventListener('change', selonType);
    $('fDim').addEventListener('change', selonType);
    $('fMesure').addEventListener('change', selonType);
    $('fFiltreChamp').addEventListener('change', function () { majFiltreVal(); selonType(); });
    $('fCouleurMode').addEventListener('change', selonType);
    ['kCouleurMode', 'kMesure', 'kDim'].forEach(function (id) { $(id).addEventListener('change', selonType); });
    $('kFiltreChamp').addEventListener('change', function () { majFiltreVal(null, 'k'); selonType(); });
    $('fFond').addEventListener('change', function () { majCles(); selonType(); });
    $('formTuile').addEventListener('submit', enregistrer);
    // Autre jeu choisi : listes de colonnes de ce jeu ; les réglages qui dépendent des colonnes repartent de zéro
    $('fJeu').addEventListener('change', function () {
      fixerSource(this.value); majFormulaire(); base = null;
      if (genreDlg === 'kpi') viderKpi(); else viderChamps();
      selonType(); jsonDepuisFormulaire();
    });
    $('fAnnuler').addEventListener('click', fermerDlg);
    $('dlgFermer').addEventListener('click', fermerDlg);
    $('dlgTuile').addEventListener('close', function () { edition = null; surligner(); });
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
    $('fPalette').innerHTML = optionsPalette('Palette de la page');
    $('fPalette').addEventListener('change', function () { apercu($('apercuFPalette'), this.value); });

    return {
      ouvrir: ouvrirDlg, maj: majFormulaire, voirJson: voirJson, optionsPalette: optionsPalette, apercu: apercu,
      enEdition: function (k) { return edition === k; }, oublier: function () { edition = null; }, genreDe: genreDe,
    };
  }

  root.DemoFormulaire = { installer: installer };
})(window);
