/* demo/js/formulaire.js — FORMULAIRE de la démo : fenêtre « Ajouter / Modifier » une tuile. Deux formulaires selon l'objet de
 * la tuile : GRAPHIQUE (onglets Données, Apparence, Détail ; champs selon le type, registre StatsKit.types) ou INDICATEUR (KPI :
 * tuile de type « kpi » — mesure, dimension facultative, format) ; infobulle ; JSON synchronisé ; palettes.
 * Ce qui est propre à chaque type (libellés des champs, colonnes lues et écrites, messages d'un formulaire incomplet) est décrit
 * dans la table FORMES (formes.js) : un nouveau type s'y ajoute en une entrée, sans toucher à construire(), remplir() ni fusionner().
 *   installer(ctx) → { ouvrir(genre, k?), maj(), voirJson(oui), enEdition(k), oublier(), optionsPalette(vide), apercu(el, nom), genreDe(t) }
 *     ouvrir : ouvre la fenêtre, genre 'tuile' (graphique) ou 'kpi' (ajout, ou modification de la tuile k : ouvrir(genreDe(t), k)) ;
 *     maj : listes de colonnes du formulaire (après un rendu) ;
 *     enEdition : la tuile k est-elle ouverte dans la fenêtre ; oublier : aucune tuile en édition (changement de jeu).
 *     ctx (fourni par app.js) : courant(), analyse(), jeux(), jeu(id), garderConfig(jeu), rendu(), message(txt, genre, action), choisir(jeu).
 *     Champ « Données » : la tuile peut lire un AUTRE jeu (tuile.jeu) ; les listes de colonnes sont alors les siennes.
 * Parties dans leurs propres scripts : form-champs.js (fabriques des champs), form-lignes.js (lignes de l'infobulle et indicateurs
 * ajoutés), form-axes.js (réglages des axes), form-detail.js (détail au clic).
 * Script CLASSIQUE ; expose window.DemoFormulaire ; dépend de StatsKit (esc, types, PALETTES), DemoSpec, DemoAuto, DemoFormes,
 * DemoFormChamps, DemoFormLignes, DemoFormAxes, DemoFormDetail.
 */
/* global StatsKit, DemoSpec, DemoAuto, DemoFormes, DemoFormChamps, DemoFormLignes, DemoFormAxes, DemoFormDetail */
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
    function majJeux() {   // liste « Données » : le jeu courant d'abord, puis les autres par ordre alphabétique
      var c = ctx.courant(), l = ctx.jeux().filter(function (j) { return j !== c; });
      if (srcId && l.every(function (j) { return j.id !== srcId; }) && ctx.jeu(srcId)) l.push(ctx.jeu(srcId));   // jeu retiré de la liste, encore lu
      $('fJeu').innerHTML = '<option value="">Ce jeu (« ' + esc(c.nom) + ' »)</option>'
        + DemoSpec.parNom(l).map(function (j) { return '<option value="' + esc(j.id) + '">' + esc(j.nom) + '</option>'; }).join('');
      $('fJeu').value = srcId || '';
      $('fJeu').closest('label').hidden = !l.length;
    }
    function fixerSource(id) { srcId = id && id !== ctx.courant().id && ctx.jeu(id) ? id : null; majJeux(); }
    // Ce qui est propre à chaque type (libellés, colonnes lues et écrites, messages) : table FORMES de formes.js.
    // Parties du formulaire dans leurs propres scripts : fabriques des champs, lignes répétées (infobulle, indicateurs), axes, détail.
    var fc = DemoFormChamps.installer({ $: $ });
    var choisirValeur = fc.choisirValeur, texte = fc.texte, choix = fc.choix, nombre = fc.nombre, colonne = fc.colonne, libAxe = fc.libAxe,
      SEUILS = fc.SEUILS;
    var fl = DemoFormLignes.installer({ $: $, ana: ana, options: options, copie: copie, selonType: selonType,
      majJson: function () { if ($('dlgTuile').open) jsonDepuisFormulaire(); } });
    var remplirInfos = fl.remplirInfos, lireInfos = fl.lireInfos, remplirIndics = fl.remplirIndics,
      lireIndics = fl.lireIndics, libelleAuto = fl.libelleAuto;
    var fa = DemoFormAxes.installer({ $: $ }), majAxes = fa.majAxes, champsAxes = fa.champsAxes;
    var formes = DemoFormes.creer({ $: $, src: src, ana: ana, lireGroupe: lireGroupe, lireIndics: lireIndics, libelleAuto: libelleAuto });
    var forme = formes.forme, libelle = formes.libelle, dimPour = formes.dimPour;
    var fd = DemoFormDetail.installer({ $: $, src: src, ana: ana, dimPour: dimPour, typeLib: typeLib });
    var typeAutoDetail = fd.typeAutoDetail, detailDe = fd.detailDe, obstacleDetail = fd.obstacleDetail;
    // Types : registre de StatsKit (libellé, famille, champs du formulaire, pleine largeur conseillée).
    function typeInfo(t) { return Object.prototype.hasOwnProperty.call(StatsKit.types, t) ? StatsKit.types[t] : null; }
    function typeLib(t) { var T = typeInfo(t); return T ? T.libelle : t; }
    // Palettes : celles de StatsKit, avec un libellé ; la palette de la PAGE (préférence) s'applique aux tuiles qui n'ont pas la leur.
    var PALETTES_LIB = { defaut: 'StatsKit (par défaut)', daltonisme: 'Daltonisme (Okabe-Ito)', contrastee: 'Contrastée', vive: 'Vive', pastel: 'Pastel',
      terre: 'Terre', bleus: 'Bleus (dégradé)', verts: 'Verts (dégradé)', chaude: 'Chaude (dégradé)', viridis: 'Viridis (dégradé)', gris: 'Gris (dégradé)' };
    function optionsPalette(vide) {
      return '<option value="">' + esc(vide) + '</option>' + Object.keys(StatsKit.PALETTES)
        .map(function (k) { return '<option value="' + esc(k) + '">' + esc(PALETTES_LIB[k] || k) + '</option>'; }).join('');
    }
    // Nom de palette connu : clé propre de StatsKit.PALETTES (« constructor », « toString »… hérités du prototype refusés)
    function paletteConnue(nom) { return typeof nom === 'string' && Object.prototype.hasOwnProperty.call(StatsKit.PALETTES, nom); }
    function apercu(el, nom) { el.innerHTML = paletteConnue(nom) ? StatsKit.PALETTES[nom].slice(0, 8)
      .map(function (c) { return '<i style="background:' + esc(c) + '"></i>'; }).join('') : ''; }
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
      // référence : valeur si « valeur fixe », libellé dès qu'une référence est choisie ; annotations : pas sur des barres horizontales
      if (champs.indexOf('references') >= 0) {
        $('fRefValeur').closest('label').hidden = $('fRefType').value !== 'valeur'; $('fRefLib').closest('label').hidden = !$('fRefType').value;
      }
      if ((type === 'barres' || type === 'barres-empilees') && $('fOrient').value !== 'verticale') $('fAnnot').closest('label').hidden = true;
      if (champs.indexOf('miseEnForme') >= 0) {   // sens : avec les icônes ; seuil et couleur : dès qu'une règle est choisie
        $('fMefSens').closest('label').hidden = $('fMefStyle').value !== 'icones';
        $('fMefVal').closest('label').hidden = $('fMefCoul').closest('label').hidden = !$('fMefSi').value;
      }
      if (type === 'constat') $('fCSens').closest('label').hidden = !$('fCPeriode').value;   // sens : avec une comparaison
      if (type === 'bulles' && !parLigne) $('fEtiq').closest('label').hidden = true;   // une bulle par catégorie : son nom est la catégorie
      $('lblEtiq').textContent = type === 'gantt' ? 'Nom de chaque barre' : 'Nom de chaque point';
      $('fCouleur').closest('label').hidden = $('fCouleurMode').value !== 'unique';
      $('kCouleur').closest('label').hidden = $('kCouleurMode').value !== 'unique';
      $('kFiltreVal').closest('label').hidden = !$('kFiltreChamp').value;
      var kDim = ana().find(function (c) { return c.nom === $('kDim').value; });
      $('kTop').closest('label').hidden = !kDim || kDim.genre === 'nombre';   // un chiffre par valeur : top N (pas de tranches)
      $('kValeur').closest('label').hidden = $('kMesure').value !== 'part';
      var multi = !!$('kAutres').querySelector('.indic-ligne');   // plusieurs indicateurs : libellé du 1ᵉʳ ; ni dimension ni top
      $('kLibelle').closest('label').hidden = !multi;
      $('kDim').closest('label').hidden = multi; if (multi) $('kTop').closest('label').hidden = true;
      // mini-courbe : un chiffre seul (ni plusieurs indicateurs ni « un chiffre par ») ; « cumulée » si une colonne est choisie
      var unSeul = !multi && !$('kDim').value;
      $('kTendance').closest('label').hidden = !unSeul; ['kTendCumul', 'kTendForme', 'kTendEtiquette'].forEach(function (id) { $(id).closest('label').hidden = !unSeul || !$('kTendance').value; });
      // comparaison : sens si une période ou un objectif ; affichage si une période ; objectif : un chiffre seul
      $('kObjectif').closest('label').hidden = !unSeul;
      $('kCompSens').closest('label').hidden = !$('kCompPeriode').value && !(unSeul && $('kObjectif').value.trim());
      $('kCompAff').closest('label').hidden = !$('kCompPeriode').value;
      $('kChamp').closest('label').hidden = $('kMesure').value === 'compte';
      // « Valeurs distinctes » compte déjà chaque valeur une fois : « Compter une fois par » ne s'applique pas (ignoré par StatsKit)
      $('kDistinct').closest('label').hidden = $('kMesure').value === 'distinct';
      var cDim = ana().find(function (c) { return c.nom === $('fDim').value; }) || {};
      if (cDim.genre === 'nombre') $('fTop').closest('label').hidden = true;   // colonne numérique : des tranches, pas de top N
      var points = type === 'carte' && $('fCleFond').value === '';
      document.querySelectorAll('#pForm .si-points').forEach(function (e) { e.hidden = !points; });
      $('fValeur').closest('label').hidden = $('fValeur').closest('label').hidden || $('fMesure').value !== 'part';
      $('fDim').closest('label').hidden = !!F.sansDim;   // jauge : une seule valeur, la mesure sur toutes les lignes
      // radar en colonnes : un axe par colonne cochée (fVars, comme la matrice) ; ni dimension, ni top N, ni colonne de la mesure (chaque
      // axe a la sienne)
      var radarCol = type === 'radar' && $('fRAxes').value === 'colonnes';
      $('fVars').hidden = !(type === 'matrice' || radarCol);
      $('fVars').querySelector('legend').textContent = type === 'radar'
        ? 'Axes du radar (3 à 12 colonnes numériques ; moyenne de chacune, ou la mesure choisie)' : 'Colonnes de la matrice (2 à 6 nombres)';
      if (radarCol) ['fDim', 'fTop', 'fChamp', 'fValeur'].forEach(function (id) { $(id).closest('label').hidden = true; });
      var e = { parLigne: parLigne, points: points, serie: $('fSerie').value };
      $('lblDim').textContent = libelle(F.dim, e, 'Dimension'); $('lblSerie').textContent = libelle(F.serie, e, 'Série');
      majAxes(type);
    }
    // Propriétés du fond choisi (codes pays, province, région…) ; « Points » : bulles placées par latitude / longitude.
    function majCles() {
      var f = DemoSpec.fond($('fFond').value), v = $('fCleFond').value;
      $('fCleFond').innerHTML = (f ? Object.keys(f.cles)
        .map(function (k) { return '<option value="' + esc(k) + '">' + esc(k + ' — ' + f.cles[k]) + '</option>'; }).join('') : '')
        + '<option value="">Points (latitude / longitude)</option>';
      if ([].some.call($('fCleFond').options, function (o) { return o.value === v; })) $('fCleFond').value = v;
    }
    // ── Formulaire « Ajouter une tuile » ─────────────────────────────────────────
    // Champ du graphe de connaissances : colonne lue dans la tuile (nom ou { champ }) ; nouvelle tuile : colonne au nom évocateur
    function grapheCol(id, cle, devine) {
      var choisir = function (v) { $(id).value = ''; if (v) choisirValeur(id, v); };
      return { id: id, vide: function () { var c = ana().find(function (x) { return devine.test(x.nom); }); choisir(c ? c.nom : ''); },
        ecrire: function (t) { var v = t[cle]; choisir(typeof v === 'string' ? v : v && v.champ); } };
    }
    function options(liste, vide) {
      return (vide ? '<option value="">' + esc(vide) + '</option>' : '')
        + liste.map(function (c) { return '<option value="' + esc(c.nom) + '">' + esc(c.nom) + '</option>'; }).join('');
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
      if (!v.length || (v.every(function (x) { return typeof x === 'number'; }) && new Set(v).size > 60
        && !v.every(function (x) { return x > 20000 && x < 100000; }))) return false;
      return v.filter(function (x) { return StatsKit.lireDate(x) != null; }).length >= v.length * 0.8;
    }
    // Colonne de mois (compte de résultat) : au moins 80 % des valeurs renseignées en « AAAA-MM… » ou dates
    function colonneMois(col) {
      var v = []; src().lignes.some(function (r) { var x = r[col]; if (x !== '' && x != null) v.push(x); return v.length >= 300; });
      return !!v.length && v.filter(function (x) { return x instanceof Date || /^\d{4}-\d{1,2}(?!\d)/.test(String(x).trim()); }).length >= v.length * 0.8;
    }
    // ── Table des champs ─────────────────────────────────────────────────────────
    // Chaque réglage du formulaire déclare une fois : son champ (id), sa clé JSON, et comment il se VIDE (ajout d'une tuile), s'ÉCRIT
    // (tuile → champ) et se LIT (champ → tuile). groupe : moment où construire() le lit — 'communs' (tous les types, nuage compris),
    // 'apparence' (après les réglages communs, sauf nuage), 'carte' / 'gantt' (dans la branche de ce type) ; aucun : lu ailleurs
    // (titre par défaut, détail). fusion 'valeur' : à la modification, la valeur du formulaire remplace celle d'origine (ou l'efface).
    // Ce qui dépend du type (dimension, série, niveaux, colonnes propres) est décrit par type dans FORMES (formes.js).
    var CHAMPS = [
      { id: 'fTitre', vide: '', ecrire: function (t) { $('fTitre').value = t.titre || ''; } },   // lu par construire() : titre par défaut selon le type
      texte('fSousTitre', 'sousTitre', 'communs'),
      { id: 'fEtiq', cle: 'etiquette', groupe: 'communs', vide: '',   // nom des points (nuage, bulles placées par ligne) ou des barres (Gantt)
        lire: function (t, type) { if ($('fEtiq').value
          && (type === 'nuage' || type === 'matrice' || type === 'gantt' || (type === 'bulles' && t.taille))) t.etiquette = { champ: $('fEtiq').value }; },
        ecrire: function (t) { $('fEtiq').value = ''; if (t.etiquette) choisirValeur('fEtiq', t.etiquette.champ); } },
      { id: 'fTop', groupe: 'communs', vide: '',   // top N : les N premières valeurs (par la mesure), le reste en « Autres » ; vide = automatique
        lire: function (t) {
          var top = parseInt($('fTop').value, 10);
          if (top > 0 && t.dimension && !t.dimension.classes && !$('fTop').closest('label').hidden) { t.dimension.top = Math.min(200, top);
            t.dimension.autres = t.dimension.autres || 'Autres'; }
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
      // Source et date du jeu dans l'image exportée : décochée → source: false (ni source ni date) ; une source propre (JSON) est gardée
      { id: 'fFiltreCroise', cle: 'filtreCroise', groupe: 'communs', vide: function () { $('fFiltreCroise').checked = true; },
        lire: function (t) { if (!$('fFiltreCroise').checked) t.filtreCroise = false; },
        ecrire: function (t) { $('fFiltreCroise').checked = t.filtreCroise !== false; } },
      { id: 'fSourceImg', cle: 'source', groupe: 'communs', vide: function () { $('fSourceImg').checked = true; },
        lire: function (t) { if (!$('fSourceImg').checked) t.source = false; },
        ecrire: function (t) { $('fSourceImg').checked = t.source !== false; } },
      { id: 'fLarge', groupe: 'communs', vide: '',   // largeur : « pleine » (large), « demi » (sans large), « » = celle du type
        lire: function (t) { if ($('fLarge').value === 'pleine') t.large = true; else if ($('fLarge').value === 'demi') delete t.large; },
        ecrire: function (t) { $('fLarge').value = t.large ? 'pleine' : (typeInfo(t.type) || {}).large ? 'demi' : ''; } },
      { id: 'fOrient', cle: 'orientation', groupe: 'apparence', vide: '',
        lire: function (t, type) { if ($('fOrient').value && DemoSpec.ORIENTABLES.indexOf(type) >= 0) t.orientation = $('fOrient').value; },
        ecrire: function (t) { $('fOrient').value = t.orientation === 'horizontale' || t.orientation === 'verticale' ? t.orientation : ''; } },
      { id: 'fPalette', cle: 'palette', groupe: 'apparence',   // palette nommée ; une liste de couleurs (JSON) n'est pas affichée
        vide: function () { $('fPalette').value = ''; apercu($('apercuFPalette'), ''); },
        lire: function (t) { if ($('fPalette').value) t.palette = $('fPalette').value; },
        ecrire: function (t) { $('fPalette').value = paletteConnue(t.palette) ? t.palette : '';
          apercu($('apercuFPalette'), $('fPalette').value); } },
      // Ligne de référence : la 1ʳᵉ de « references » si le formulaire sait l'écrire (moyenne, médiane, valeur fixe, axe des y) ; les
      // autres (zones, axe x, 2ᵉ ligne…) restent dans le JSON (fusionner). Annotations : « clé : texte », une par ligne.
      { id: 'fRefType', cle: 'references', groupe: 'communs', vide: function () { ['fRefType', 'fRefValeur', 'fRefLib'].forEach(function (id) { $(id).value = ''; }); },
        lire: function (t, type) {
          var m = $('fRefType').value, v = String($('fRefValeur').value).trim().replace(',', '.');
          if (!m || !litChamp(type, 'references') || (m === 'valeur' && (v === '' || !isFinite(Number(v))))) return;
          var f = { valeur: m === 'valeur' ? Number(v) : m }; if ($('fRefLib').value.trim()) f.libelle = $('fRefLib').value.trim();
          t.references = [f];
        },
        ecrire: function (t) {
          var f = refSimple((t.references || [])[0]);
          $('fRefType').value = !f ? '' : typeof f.valeur === 'number' ? 'valeur' : f.valeur;
          $('fRefValeur').value = f && typeof f.valeur === 'number' ? f.valeur : ''; $('fRefLib').value = f && f.libelle || '';
        } },
      // Mise en forme conditionnelle (table : 1ʳᵉ colonne de mesure ; croisé : les cases) : un style et une règle « valeur < seuil → couleur,
      // gras ». Le reste (seuils des icônes, fonds, autres règles) reste dans le JSON (fusionMef).
      { id: 'fMefStyle', cle: 'miseEnForme', groupe: 'communs',
        vide: function () { ['fMefStyle', 'fMefSens', 'fMefSi', 'fMefVal'].forEach(function (id) { $(id).value = ''; }); $('fMefCoul').value = MEF_COUL; },
        lire: function (t, type) {
          if (!litChamp(type, 'miseEnForme')) return;
          var st = $('fMefStyle').value, si = $('fMefSi').value, v = String($('fMefVal').value).trim().replace(',', '.'), f = {};
          if (st) f.style = st;
          if (st === 'icones' && $('fMefSens').value) f.sens = 'baisse';
          if (si && v !== '' && isFinite(Number(v))) f.regle = { si: si, valeur: Number(v), couleur: $('fMefCoul').value, gras: true };
          if (f.style || f.regle) t.miseEnForme = versMef(f);
        },
        ecrire: function (t) {
          var m = mefDe(t) || {}, r = regleSimple((m.regles || [])[0]), st = ['barres', 'echelle', 'icones'].find(function (k) { return m[k]; });
          $('fMefStyle').value = st || ''; $('fMefSens').value = m.icones && m.icones.sens === 'baisse' ? 'baisse' : '';
          $('fMefSi').value = r ? r.si : ''; $('fMefVal').value = r ? r.valeur : ''; $('fMefCoul').value = r && /^#[0-9a-f]{6}$/i.test(r.couleur || '') ? r.couleur : MEF_COUL;
        } },
      { id: 'fAnnot', cle: 'annotations', groupe: 'communs', vide: '',
        lire: function (t, type) {
          if (!litChamp(type, 'annotations')) return;
          var l = $('fAnnot').value.split('\n').map(function (x) {
            var k = x.indexOf(':'); if (k < 0) return null;
            var cle = x.slice(0, k).trim(), texte = x.slice(k + 1).trim(); if (!cle || !texte) return null;
            if (type === 'nuage') {
              var xy = cle.split(';').map(function (n) { return Number(n.trim().replace(',', '.')); });
              return xy.length === 2 && xy.every(isFinite) ? { x: xy[0], y: xy[1], texte: texte } : null;
            }
            return { cle: cle, texte: texte };
          }).filter(Boolean);
          if (l.length) t.annotations = l;
        },
        ecrire: function (t) {
          $('fAnnot').value = (Array.isArray(t.annotations) ? t.annotations : []).map(function (a) {
            return !a || !a.texte ? '' : a.cle != null ? a.cle + ' : ' + a.texte : a.x != null ? a.x + ' ; ' + a.y + ' : ' + a.texte : '';
          }).filter(Boolean).join('\n');
        } },
      { id: 'fCadrage', cle: 'cadrage', groupe: 'carte',
        lire: function (t) { if ($('fCadrage').value) t.cadrage = $('fCadrage').value; },
        ecrire: function (t) { $('fCadrage').value = t.cadrage === 'fond' ? 'fond' : ''; } },
      { id: 'fAvance', cle: 'avancement', groupe: 'gantt',
        lire: function (t) { if ($('fAvance').value) t.avancement = { champ: $('fAvance').value }; },
        // nouvelle tuile : colonne devinée conservée
        ecrire: function (t) { if (t.avancement) choisirValeur('fAvance', t.avancement.champ); else if (t.type === 'gantt') $('fAvance').value = ''; } },
      { id: 'fAuj', cle: 'aujourdhui', groupe: 'gantt',
        lire: function (t) { if ($('fAuj').checked) t.aujourdhui = true; },
        ecrire: function (t) { $('fAuj').checked = !!t.aujourdhui; } },
      // matrice : colonnes cochées (lues par formes.js) ; nouvelle tuile : les 4 premières
      { id: 'fVars', vide: function () { cocherVars(null); }, ecrire: function (t) { cocherVars(t.variables); } },
      // radar : axes = valeurs de la dimension ou colonnes cochées (fVars) ; bornes de l'échelle (communes aux axes)
      { id: 'fRAxes', vide: 'dimension', ecrire: function (t) { $('fRAxes').value = Array.isArray(t.variables) ? 'colonnes' : 'dimension'; } },
      nombre('fRMin', 'min', 'radar'), nombre('fRMax', 'max', 'radar'),
      // compte de résultat : colonne des mois, scénario (valeurs du réel et du budget devinées si vides), cumul par défaut
      { id: 'fRPeriode', ecrire: function (t) { if (t.periode) choisirValeur('fRPeriode', t.periode); } },
      { id: 'fRScenario', vide: '', ecrire: function (t) { choisirValeur('fRScenario', t.scenario ? t.scenario.champ : ''); } },
      { id: 'fRReel', vide: '', ecrire: function (t) { $('fRReel').value = t.scenario && t.scenario.reel != null ? t.scenario.reel : ''; } },
      { id: 'fRBudget', vide: '', ecrire: function (t) { $('fRBudget').value = t.scenario && t.scenario.budget != null ? t.scenario.budget : ''; } },
      { id: 'fRCumul', vide: function () { $('fRCumul').checked = true; }, ecrire: function (t) { $('fRCumul').checked = t.cumul !== false; } },
      // graphe : cible, relation, types de la source et de la cible (colonnes devinées d'après leur nom pour une nouvelle tuile)
      grapheCol('fGCible', 'cible', /^(cible|target|vers|destination|objet|to)$|cible/i),
      grapheCol('fGRelation', 'relation', /relation|lien|pr[ée]dicat|edge|verbe/i),
      grapheCol('fGTypeS', 'typeSource', /type.?(de.?la.?)?source|source.?type/i),
      grapheCol('fGTypeC', 'typeCible', /type.?(de.?la.?)?cible|cible.?type|target.?type/i),
      colonne('fX', 'x'), colonne('fY', 'y'), colonne('fDebut', 'debut'), colonne('fFin', 'fin'), colonne('fTaille', 'taille', true),
      colonne('fLat', 'lat'), colonne('fLon', 'lon'),
      // titres des axes x, y et nom de la taille (nuage, bulles) : lus avec leur colonne (formes.js) ; libellés des barres et de la ligne
      libAxe('fXLib', 'x'), libAxe('fYLib', 'y'), libAxe('fTailleLib', 'taille'),
      // nom de la taille des bulles d'une carte à points (libelleTaille) ; bulles par catégorie : fTailleLib (formes.js)
      { id: 'fLibTaille', cle: 'libelleTaille', groupe: 'carte', fusion: 'valeur', vide: '',
        lire: function (t) { var v = $('fLibTaille').value.trim(); if (v && $('fCleFond').value === '') t.libelleTaille = v; },
        ecrire: function (t) { $('fLibTaille').value = typeof t.libelleTaille === 'string' ? t.libelleTaille : ''; } },
      texte('fLibBarres', 'libelleBarres', 'ligne'), texte('fLibLigne', 'libelleLigne', 'ligne'),
      // jauge : minimum, maximum, objectif, seuils des couleurs ; jauge et table : décimales, suffixe des chiffres
      nombre('fJMin', 'min', 'jauge'),
      { id: 'fJMax', cle: 'max', groupe: 'jauge', fusion: 'valeur',   // nombre, ou la mesure sur une colonne (type fixé après la mesure)
        vide: function () { $('fJMax').value = ''; $('fJMaxChamp').value = ''; },
        lire: function (t) { var c = $('fJMaxChamp').value, v = String($('fJMax').value).trim().replace(',', '.');
          if (c) t.max = { type: 'somme', champ: c }; else if (v !== '' && isFinite(Number(v))) t.max = Number(v); },
        ecrire: function (t) { var o = t.max && typeof t.max === 'object';
          $('fJMax').value = o || t.max == null ? '' : t.max; choisirValeur('fJMaxChamp', o ? t.max.champ || '' : ''); } },
      { id: 'fJPct', cle: 'pourcent', groupe: 'jauge', fusion: 'valeur',   // « 83 % » (+ texte) sous la valeur
        vide: function () { $('fJPct').checked = false; $('fJPctTxt').value = ''; },
        lire: function (t) { if ($('fJPct').checked) t.pourcent = $('fJPctTxt').value.trim() || true; },
        ecrire: function (t) { $('fJPct').checked = !!t.pourcent; $('fJPctTxt').value = typeof t.pourcent === 'string' ? t.pourcent : ''; } }, nombre('fJCible', 'cible', 'jauge'), SEUILS,
      // constat : sujet, classement (dimension facultative), comparaison à la période précédente, phrases (une par ligne)
      texte('fCSujet', 'sujet', 'constat'),
      { id: 'fCDim', groupe: 'constat', vide: '',
        lire: function (t) { if ($('fCDim').value) t.dimension = { champ: $('fCDim').value }; },
        ecrire: function (t) { choisirValeur('fCDim', t.type === 'constat' && t.dimension ? t.dimension.champ : ''); } },
      { id: 'fCPeriode', groupe: 'constat', vide: function () { $('fCPeriode').value = ''; $('fCSens').value = ''; },
        lire: function (t) { if ($('fCPeriode').value) { t.comparer = { periode: $('fCPeriode').value }; if ($('fCSens').value) t.comparer.sens = $('fCSens').value; } },
        ecrire: function (t) { var cp = t.type === 'constat' && t.comparer || {}, p = typeof cp.periode === 'string' ? cp.periode : cp.periode && cp.periode.champ;
          choisirValeur('fCPeriode', p || ''); $('fCSens').value = cp.sens === 'baisse' || cp.sens === 'neutre' ? cp.sens : ''; } },
      { id: 'fCPhrases', groupe: 'constat', vide: '',
        lire: function (t) { var l = $('fCPhrases').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
          if (l.length) t.phrases = l.length === 1 ? l[0] : l; },
        ecrire: function (t) { var ph = t.type === 'constat' ? t.phrases : null; $('fCPhrases').value = Array.isArray(ph) ? ph.join('\n') : typeof ph === 'string' ? ph : ''; } },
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
    function litChamp(type, c) { return ((typeInfo(type) || {}).champs || []).indexOf(c) >= 0; }
    // Mise en forme : celle de la tuile, ou de la 1ʳᵉ colonne d'une table à plusieurs mesures
    var MEF_COUL = '#c62828', MEF_OPS = ['<', '<=', '>', '>=', '='];
    function mefDe(t) { return t.miseEnForme || (Array.isArray(t.mesures) && t.mesures[0] && t.mesures[0].miseEnForme) || null; }
    function regleSimple(r) { return r && MEF_OPS.indexOf(r.si) >= 0 && typeof r.valeur === 'number' ? r : null; }
    function versMef(f) {   // { style, sens, regle } du formulaire → miseEnForme
      var m = {};
      if (f.style) m[f.style] = f.style === 'icones' && f.sens ? { sens: f.sens } : true;
      if (f.regle) m.regles = [f.regle];
      return m;
    }
    // Fusion : le style et la 1ʳᵉ règle viennent du formulaire ; les réglages qu'il n'affiche pas (seuils et couleurs d'un style
    // gardé, fond d'une règle, règles suivantes) sont gardés.
    function fusionMef(o, f) {
      o = o || {};
      var r = Object.assign({}, o);
      ['barres', 'echelle', 'icones'].forEach(function (k) { delete r[k]; });
      ['barres', 'echelle', 'icones'].forEach(function (k) {
        if (!f || !f[k]) return;
        var base = typeof o[k] === 'object' && o[k] ? Object.assign({}, o[k]) : {};
        if (k === 'icones') { if (f.icones.sens) base.sens = f.icones.sens; else delete base.sens; }
        r[k] = Object.keys(base).length ? base : true;
      });
      var oR = Array.isArray(o.regles) ? o.regles : [], base = regleSimple(oR[0]), reste = base ? oR.slice(1) : oR, fr = f && f.regles && f.regles[0];
      if (fr) {
        fr = Object.assign({}, base || {}, fr);
        if (base && !base.couleur && base.fond && fr.couleur === MEF_COUL) delete fr.couleur;   // règle « fond » : couleur non choisie
        if (base && base.gras == null) delete fr.gras;
      }
      var regles = (fr ? [fr] : []).concat(reste);
      if (regles.length) r.regles = regles; else delete r.regles;
      return ['barres', 'echelle', 'icones', 'regles'].some(function (k) { return r[k]; }) ? r : null;
    }
    // référence que le formulaire sait écrire : moyenne, médiane ou valeur fixe, sur l'axe des y
    function refSimple(f) {
      return f && typeof f === 'object' && (f.axe || 'y') === 'y' && f.de == null && (typeof f.valeur === 'number' || f.valeur === 'moyenne' || f.valeur === 'mediane')
        ? f : null;
    }
    function lireGroupe(t, type, groupe) { CHAMPS.forEach(function (c) { if (c.groupe === groupe) c.lire(t, type); }); }
    function cocherVars(vars) {
      var champs = Array.isArray(vars) ? vars.map(function (v) { return typeof v === 'string' ? v : (v || {}).champ; }) : null;
      [].forEach.call($('fVars').querySelectorAll('input'), function (c, i) { c.checked = champs ? champs.indexOf(c.value) >= 0 : i < 4; });
    }
    function viderChamps() {
      champsAxes(null, false); $('fUnite').value = '';
      $('fMesure').value = 'compte'; $('fMesureL').value = 'compte';
      CHAMPS.forEach(function (c) { if (typeof c.vide === 'function') c.vide(); else if (c.vide != null) $(c.id).value = c.vide; });
    }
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
      choix('kPosLibelle', 'positionLibelle'),   // libellé au-dessus / en dessous du chiffre (toute la tuile)
      texte('kSousTexte', 'sousTexte'),   // texte sous le chiffre : {mediane}, {n}… recalculés (DemoSpec.versConfig)
      { id: 'kTendance', cle: 'tendance',   // mini-courbe sous le chiffre : une valeur par clé de la colonne (des dates : ordre chronologique)
        lire: function (k) { if ($('kTendance').value && !k.mesures && !k.dimension) { k.tendance = { dimension: { champ: $('kTendance').value } };
          if ($('kTendCumul').checked) k.tendance.cumul = true;
          if ($('kTendForme').value === 'barres') k.tendance.forme = 'barres';   // mini-barres : une barre par valeur (pas une évolution)
          if ($('kTendEtiquette').value.trim()) k.tendance.etiquette = $('kTendEtiquette').value.trim(); } },
        ecrire: function (k) { var td = k.tendance; choisirValeur('kTendance', td && td.dimension ? td.dimension.champ : ''); $('kTendCumul').checked = !!(td && td.cumul);
          $('kTendForme').value = td && td.forme === 'barres' ? 'barres' : ''; $('kTendEtiquette').value = td && td.etiquette != null ? td.etiquette : ''; } },
      // Comparaison : période précédente (colonne), sens favorable, affichage ; objectif (un chiffre seul). Le sens sert aussi à
      // l'objectif sans comparaison ({ valeur, sens }). Lus après le reste ; fusionnerKpi garde les réglages inconnus (libellé…).
      { id: 'kObjectif', cle: 'objectif',
        lire: function (k) { var v = String($('kObjectif').value).trim().replace(',', '.');
          if (v !== '' && isFinite(Number(v)) && Number(v) && !k.mesures && !k.dimension) k.objectif = Number(v); },
        ecrire: function (k) { var o = k.objectif; $('kObjectif').value = o == null ? '' : typeof o === 'object' ? (o.valeur != null ? o.valeur : '') : o; } },
      { id: 'kCompPeriode', cle: 'comparer',
        lire: function (k) {
          var sens = $('kCompSens').value;
          if ($('kCompPeriode').value) {
            k.comparer = { periode: $('kCompPeriode').value };
            if (sens) k.comparer.sens = sens;
            if ($('kCompAff').value) k.comparer.affichage = $('kCompAff').value;
          } else if (sens && k.objectif != null) k.objectif = { valeur: k.objectif, sens: sens };
        },
        ecrire: function (k) {
          var cp = k.comparer || {}, p = typeof cp.periode === 'string' ? cp.periode : cp.periode && cp.periode.champ;
          choisirValeur('kCompPeriode', p || '');
          $('kCompSens').value = cp.sens || (k.objectif && k.objectif.sens) || ''; $('kCompAff').value = cp.affichage || '';
        } },
      { id: 'kCouleur', cle: 'couleur', multi: true,
        lire: function (k) { if ($('kCouleurMode').value === 'unique') k.couleur = couleurDe($('kCouleur')); },
        ecrire: function (k) { $('kCouleurMode').value = k.couleur ? 'unique' : ''; couleurVers($('kCouleur'), k.couleur); } },
      { id: 'kChiffreCouleur', cle: 'chiffreEnCouleur',   // le chiffre prend aussi la couleur du liseré (toute la tuile)
        lire: function (k) { if ($('kChiffreCouleur').checked) k.chiffreEnCouleur = true; },
        ecrire: function (k) { $('kChiffreCouleur').checked = !!k.chiffreEnCouleur; } },
    ];

    function majFormulaire() {
      var utiles = ana().filter(function (c) { return c.genre !== 'vide'; }), nums = ana()
        .filter(function (c) { return c.genre === 'nombre' || c.genre === 'categorie'; });
      $('fType').innerHTML = DemoSpec.TYPES.filter(function (t) { return t !== 'kpi'; })
        .map(function (t) { return '<option value="' + t + '">' + esc(typeLib(t)) + '</option>'; }).join('');
      $('fDim').innerHTML = options(utiles);
      $('fSerie').innerHTML = options(ana().filter(function (c) { return c.genre === 'categorie'; }), '(aucune)');
      $('fChamp').innerHTML = options(nums, '—'); $('fDetChamp').innerHTML = options(nums, '—');
      $('fChampL').innerHTML = options(nums, '—');
      $('fFiltreChamp').innerHTML = options(utiles.filter(function (c) { return c.distincts <= 500; }), '(toutes les lignes)'); majFiltreVal();
      var nombres = ana().filter(function (c) { return c.genre === 'nombre'; });
      $('fX').innerHTML = options(nombres); $('fY').innerHTML = options(nombres);
      if (nombres.length > 1) $('fY').selectedIndex = 1;
      $('fVars').querySelector('.vars-liste').innerHTML = nombres.map(function (c) {   // matrice : une case par colonne numérique
        return '<label><input type="checkbox" value="' + esc(c.nom) + '"> ' + esc(c.nom) + '</label>'; }).join('') || '<em>Aucune colonne numérique</em>';
      var numeriques = ana().filter(function (c) { return c.numerique && c.genre !== 'vide'; });   // taille, latitude, longitude
      $('fTaille').innerHTML = '<option value="">(une bulle par catégorie : taille = mesure)</option>' + options(numeriques);
      $('fLat').innerHTML = options(numeriques); $('fLon').innerHTML = options(numeriques);
      $('fJMaxChamp').innerHTML = options(numeriques, '(aucun : le nombre ci-dessus)');   // jauge : maximum calculé (potentiel)
      $('fEtiq').innerHTML = options(utiles, '(aucun : la catégorie)');
      // Gantt : colonnes de dates (au moins 80 % des valeurs renseignées lisibles par StatsKit.lireDate), début puis fin
      var dates = ana().filter(function (c) { return c.genre !== 'vide' && colonneDates(c.nom); });
      $('fDebut').innerHTML = options(dates); $('fFin').innerHTML = options(dates);
      var dDeb = dates.find(function (c) { return /d[ée]but|start|depuis/i.test(c.nom); }),
        dFin = dates.find(function (c) { return /^fin|fin$|_fin|end|jusqu/i.test(c.nom); });
      if (dDeb) $('fDebut').value = dDeb.nom; if (dFin) $('fFin').value = dFin.nom; else if (dates.length > 1) $('fFin').selectedIndex = 1;
      $('fAvance').innerHTML = options(numeriques, '(aucun)');
      // compte de résultat : colonnes de mois (« 2025-03 », dates) ; scénario : colonnes de quelques valeurs
      var moisCol = ana().filter(function (c) { return c.genre !== 'vide' && colonneMois(c.nom); });
      $('fRPeriode').innerHTML = options(moisCol);
      $('fGCible').innerHTML = options(utiles, '—');   // graphe : cible obligatoire, relation et types facultatifs
      ['fGRelation', 'fGTypeS', 'fGTypeC'].forEach(function (id) { $(id).innerHTML = options(utiles, '(aucune)'); });
      $('fRScenario').innerHTML = options(ana().filter(function (c) { return c.genre === 'categorie' && c.distincts <= 12; }), '(aucun : tout est du réel, comparé à N-1)');   // numériques : 0 / 25 / 50 / 100 % = peu de valeurs distinctes
      var cAv = numeriques.find(function (c) { return /avanc|progr|r[ée]alis/i.test(c.nom); }); if (cAv) $('fAvance').value = cAv.nom;
      ['lat', 'lon'].forEach(function (a) { var c = numeriques.find(function (x) { return new RegExp('^(' + a + '|'
        + (a === 'lat' ? 'latitude' : 'longitude|lng') + ')$', 'i').test(x.nom); }); if (c) $(a === 'lat' ? 'fLat' : 'fLon').value = c.nom; });
      var fonds = window.DemoFonds || {};
      $('fFond').innerHTML = Object.keys(fonds).map(function (k) { return '<option value="' + esc(k) + '">' + esc(fonds[k].libelle) + '</option>'; }).join('');
      majCles(); $('fCleFond').selectedIndex = 0;   // par défaut : zones reliées par la 1ʳᵉ propriété du fond (ex. iso3)
      $('fDetail').innerHTML = options(utiles, '(aucun)');
      $('fDim2').innerHTML = options(utiles, '(aucune)');
      $('kChamp').innerHTML = options(utiles, '—');
      $('kDim').innerHTML = options(utiles, '(aucune : un seul chiffre)');
      $('kTendance').innerHTML = options(utiles, '(aucune)');
      $('fCDim').innerHTML = options(utiles, '(aucun classement)'); $('fCPeriode').innerHTML = options(utiles, '(aucune)');
    $('kCompPeriode').innerHTML = options(utiles, '(aucune)');
      $('kFiltreChamp').innerHTML = options(utiles.filter(function (c) { return c.distincts <= 500; }), '(toutes les lignes)'); majFiltreVal(null, 'k');
      $('kDistinct').innerHTML = options(utiles, '(chaque ligne)');
    }
    // Réglages communs à tous les types (nuage compris) : sous-titre, nom des points, top N, filtre, couleur, format, largeur.
    function communs(t, type) { lireGroupe(t, type, 'communs'); }
    // Formulaire → tuile JSON (null + message si incomplet) : champs propres au type (FORMES), réglages communs, mesure, détail.
    function construire(silencieux) {
      var refus = function (txt) { dernierRefus = txt; if (!silencieux) erreurDlg(txt); return null; };
      var type = $('fType').value, F = forme(type), champ = $('fChamp').value;
      var v = { dim: $('fDim').value, serie: $('fSerie').value, det: $('fDetail').value, mes: $('fMesure').value, titre: $('fTitre').value.trim() };
      var t = { type: type, titre: v.titre || v.dim };
      var pb = F.lire(t, v); if (pb) return refus(pb);
      communs(t, type);
      if ((typeInfo(type) || { champs: [] }).champs.indexOf('format') >= 0) lireGroupe(t, type, 'format');   // décimales, suffixe (jauge, table)
      lireGroupe(t, type, 'apparence');   // orientation, palette
      var axes = champsAxes(null, true); if (axes) t.axes = axes;
      var inf = lireInfos($('fInfo')); if (inf.erreur) return refus(inf.erreur); if (inf.length) t.infobulle = inf;
      if (F.points) return t;
      var mes = v.mes, det = v.det;
      if (mes !== 'compte') {
        if (!champ) { return refus('Cette mesure porte sur une colonne : choisissez-la (« sur la colonne »).'); }
        if (!StatsKit.compatible(type, { type: mes, champ: champ }, t.series)) {
          return refus(typeLib(type) + (type === 'sankey' ? ' : les flux s’additionnent' : ' : les parts ou les segments s’additionnent')
            + ' — choisissez « Nombre de lignes » ou « Somme »' + (type === 'sankey' ? '' : ' (ou « Valeurs distinctes », vérifiées sur les données)')
            + ' ; une moyenne ou une médiane ne s’additionne pas.');
        }
        t.mesure = { type: mes, champ: champ };
        if (mes === 'part') { var vp = $('fValeur').value.trim(); if (!vp) return refus('Une part (%) demande la valeur comptée (ex. Web).');
          t.mesure.valeur = vp; }
      }
      // unité de la mesure (« 72 ans ») : écrite après la valeur dans les infobulles et le détail
      var uni = $('fUnite').value.trim();
      if (uni && !$('fUnite').closest('label').hidden) { t.mesure = t.mesure || { type: 'compte' }; t.mesure.unite = uni; }
      if (F.apres) { pb = F.apres(t, v); if (pb) return refus(pb); }   // titre de la jauge, mesures de la table
      if (t.miseEnForme && Array.isArray(t.mesures) && t.mesures.length) { t.mesures[0].miseEnForme = t.miseEnForme; delete t.miseEnForme; }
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
      return t;
    }
    // Modification par le formulaire : les réglages qu'il n'affiche pas (libellés, tranches, couleurs, infobulle, filtre…) sont gardés
    // tant que la colonne concernée ne change pas.
    // Fusion : on part de l'objet d'origine COMPLET (tous ses réglages, même inconnus du formulaire : ratio, légende, hauteur,
    // couleurNegative, unite, « une fois par »…) et on n'y remplace que ce que le formulaire règle (type, titre, colonnes, mesure).
    function copie(o) { return JSON.parse(JSON.stringify(o)); }
    function fusionner(orig, t) {
      var fMef = mefDe(t);   // lue avant que la 1ʳᵉ mesure d'une table reprenne ses réglages d'origine (plus bas)
      var r = copie(orig), meme = function (a, b) { return a && b && a.champ === b.champ; };
      if (t.axes) r.axes = t.axes; else delete r.axes;   // tous les réglages vidés : plus de clé « axes » (pas de « axes: {} »)
      formes.CLES_COLONNES.forEach(function (a) { if (t[a]) r[a] = meme(orig[a], t[a]) ? orig[a] : t[a]; else delete r[a]; });
      // titres des axes (x, y, taille) : ceux du formulaire, même colonne ou non
      ['x', 'y', 'taille'].forEach(function (a) {
        if (!r[a] || !t[a] || r[a] === t[a]) return;
        r[a] = Object.assign({}, r[a]); if (t[a].libelle) r[a].libelle = t[a].libelle; else delete r[a].libelle;
      });
      formes.CLES_REGLAGES.forEach(function (a) { if (t[a] != null) r[a] = t[a]; else delete r[a]; });
      // matrice : une colonne gardée garde son libellé et sa place d'origine ; les colonnes ajoutées viennent après
      if (t.variables && Array.isArray(orig.variables)) {
        var chOrig = orig.variables.map(function (x) { return typeof x === 'string' ? x : (x || {}).champ; }),
          cochees = t.variables.map(function (v) { return v.champ; });
        r.variables = orig.variables.filter(function (x, i) { return cochees.indexOf(chOrig[i]) >= 0; })
          .concat(t.variables.filter(function (v) { return chOrig.indexOf(v.champ) < 0; }));
      }
      if (t.mesureLigne) {
        var ol = orig.mesureLigne || {};
        r.mesureLigne = ol.type === t.mesureLigne.type && (ol.champ || '') === (t.mesureLigne.champ || '')
          ? orig.mesureLigne : Object.assign({}, ol, t.mesureLigne);
      } else delete r.mesureLigne;
      r.type = t.type; r.titre = t.titre;
      if (t.etiquette) r.etiquette = meme(orig.etiquette, t.etiquette) ? orig.etiquette : t.etiquette; else delete r.etiquette;
      CHAMPS.filter(function (c) { return c.fusion === 'valeur'; }).map(function (c) { return c.cle; })
        .forEach(function (a) { if (t[a] != null) r[a] = t[a]; else delete r[a]; });
      // Palette : celle du formulaire ; une liste de couleurs (JSON) que le formulaire n'affiche pas est gardée s'il dit « de la page ».
      if (t.palette) { r.palette = t.palette; delete r.imposerPalette; } else if (!Array.isArray(orig.palette)) { delete r.palette; delete r.imposerPalette; }
      if (t.orientation) r.orientation = t.orientation; else delete r.orientation;
      if (t.type === 'constat') fusionComparaison(orig.type === 'constat' ? orig : {}, t, r);   // comparer : libellé… gardés (même période)
      if (t.infobulle) r.infobulle = t.infobulle; else delete r.infobulle;
      // références : la 1ʳᵉ (si le formulaire l'affichait) remplacée par celle du formulaire (couleur et style gardés) ; les autres gardées
      var oRef = Array.isArray(orig.references) ? orig.references : [], base = refSimple(oRef[0]), reste = base ? oRef.slice(1) : oRef;
      var fRef = t.references ? Object.assign({}, base || {}, t.references[0]) : null;
      if (fRef && !t.references[0].libelle) delete fRef.libelle;
      var refs = (fRef ? [fRef] : []).concat(litChamp(t.type, 'references') ? reste : []);
      if (refs.length) r.references = refs; else delete r.references;
      // annotations : celles du formulaire ; une annotation inchangée (même clé ou point, même texte) garde sa couleur
      if (t.annotations) r.annotations = t.annotations.map(function (a) {
        var o = (Array.isArray(orig.annotations) ? orig.annotations : []).find(function (b) { return b && b.texte === a.texte
          && (a.cle != null ? String(b.cle) === a.cle : b.x === a.x && b.y === a.y); });
        return o ? Object.assign({}, o, a) : a;
      }); else delete r.annotations;
      // Passage barres ↔ histogramme : la dimension du formulaire (tranches « et + » d'un côté, intervalles automatiques de l'autre).
      var basculeHisto = (orig.type === 'histogramme') !== (t.type === 'histogramme');
      if (t.dimension) r.dimension = meme(orig.dimension, t.dimension) && !basculeHisto ? orig.dimension : t.dimension; else delete r.dimension;
      // Top N du formulaire (s'il est affiché pour ce type) : remplace celui d'origine ; vide = toutes les valeurs
      if (r.dimension && r.dimension === orig.dimension && !$('fTop').closest('label').hidden && !r.dimension.classes) {
        var nTop = parseInt($('fTop').value, 10);
        if ((r.dimension.top || null) !== (nTop > 0 ? nTop : null)) {
          r.dimension = copie(r.dimension);
          if (nTop > 0) { r.dimension.top = Math.min(200, nTop); r.dimension.autres = r.dimension.autres || 'Autres';
            } else { delete r.dimension.top; delete r.dimension.autres; }
        }
      }
      if (t.niveaux) r.niveaux = t.niveaux.map(function (n, k) { return orig.niveaux && meme(orig.niveaux[k], n) ? orig.niveaux[k] : n; });
      else delete r.niveaux;
      if (r.niveaux && t.type === 'table' && orig.type === 'table' && orig.niveaux) r.niveaux = r.niveaux.concat(orig.niveaux.slice(2));
      if (t.series) r.series = meme(orig.series, t.series) ? orig.series : t.series; else delete r.series;
      // Détail : même colonne → ses réglages d'origine (titre, couleurs, ratio…) avec le graphique du formulaire ; s'il suivait la mesure
      // de la tuile (même mesure, ou aucune), il suit la nouvelle.
      var memeM = function (a, b) {
        a = a || {}; b = b || {};
        return (a.type || 'compte') === (b.type || 'compte') && (a.champ || '') === (b.champ || '')
          && String(a.valeur == null ? '' : a.valeur) === String(b.valeur == null ? '' : b.valeur);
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
      // 1) même type et même colonne : la mesure d'origine telle quelle ;
      // 2) « Nombre de lignes » sans autre réglage d'origine : pas de clé « mesure » (le compte est la mesure par défaut) ;
      // 3) sinon : l'origine (unite, distinct…) recouverte par le formulaire (type, champ), sans « champ » pour un compte
      //    ni « valeur » hors « part » (clés sans objet pour le nouveau type).
      if (memeM(om, tm)) { if (orig.mesure) r.mesure = orig.mesure; else delete r.mesure; }
      else if (tm.type === 'compte' && !t.mesure && !Object.keys(om).some(function (k) { return k !== 'type' && k !== 'champ'; })) delete r.mesure;
      else { r.mesure = Object.assign({}, om, tm); if (tm.type === 'compte') delete r.mesure.champ; if (tm.type !== 'part') delete r.mesure.valeur; }
      // unité : celle du formulaire (champ affiché) ; vidée → retirée (une unité calculée, fonction du JSON, est gardée)
      if (!$('fUnite').closest('label').hidden && !t.mesures && (tm.unite || (r.mesure && typeof r.mesure.unite === 'string'))) {
        r.mesure = Object.assign({}, r.mesure || { type: 'compte' });
        if (tm.unite) r.mesure.unite = tm.unite; else delete r.mesure.unite;
        if (r.mesure.type === 'compte' && Object.keys(r.mesure).length === 1) delete r.mesure;
      }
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
      // source : décochée → false (date et pied retirés) ; cochée → celle d'origine si elle est propre à la tuile, sinon celle du jeu
      if (t.source === false) { r.source = false; delete r.date; delete r.pied; } else if (orig.source === false) delete r.source;
      if (t.filtreCroise === false) r.filtreCroise = false; else delete r.filtreCroise;
      // mise en forme : sur la tuile, ou sur la 1ʳᵉ colonne d'une table à plusieurs mesures
      if (litChamp(t.type, 'miseEnForme')) {
        var mef = fusionMef(mefDe(orig), fMef);
        delete r.miseEnForme; if (r.mesures) { r.mesures[0] = Object.assign({}, r.mesures[0]); delete r.mesures[0].miseEnForme; }
        if (mef) { if (r.mesures) r.mesures[0].miseEnForme = mef; else r.miseEnForme = mef; }
      } else delete r.miseEnForme;
      if (t.large) r.large = true; else delete r.large;
      return r;
    }
    // ── KPI : formulaire ↔ JSON ──────────────────────────────────────────────────
    function construireKpi(silencieux) {
      var refus = function (txt) { dernierRefus = txt; if (!silencieux) erreurDlg(txt); return null; };
      var mes = $('kMesure').value, champ = $('kChamp').value, k = { type: 'kpi', titre: $('kTitre').value.trim(), mesure: { type: mes } };
      if (mes !== 'compte') {
        if (!champ) return refus('Cette mesure porte sur une colonne : choisissez-la (« … de la colonne »).');
        k.mesure.champ = champ;
      }
      if (mes === 'part') { var v = $('kValeur').value.trim(); if (!v) return refus('Une part (%) demande la valeur à compter (ex. M).'); k.mesure.valeur = v; }
      // « compte » compris : nombre de ménages = lignes, une fois par ménage ; pas pour « Valeurs distinctes » (sans effet)
      if ($('kDistinct').value && mes !== 'distinct') k.mesure.distinct = $('kDistinct').value;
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
      var multi = Array.isArray(k.mesures) && k.mesures.length,
        p = multi ? Object.assign({}, k.mesures[0], { titre: k.titre, filtre: k.filtre, comparer: k.comparer,
          positionLibelle: k.positionLibelle, chiffreEnCouleur: k.chiffreEnCouleur }) : k, m = p.mesure || {};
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
      // mini-courbe : réglages de l'origine (mesure, couleur, hauteur…) gardés si la colonne est la même
      if (k.tendance && orig.tendance && orig.tendance.dimension && orig.tendance.dimension.champ === k.tendance.dimension.champ) {
        r.tendance = Object.assign({}, orig.tendance, k.tendance, { dimension: Object.assign({}, orig.tendance.dimension, k.tendance.dimension) });
        ['cumul', 'forme', 'etiquette'].forEach(function (c) { if (k.tendance[c] === undefined) delete r.tendance[c]; });
      }
      fusionComparaison(orig, k, r);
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
    // Comparaison et objectif : réglages de l'origine que le formulaire ne montre pas (libellé, période courante…) gardés quand la
    // colonne (ou la valeur) est la même ; une comparaison à une valeur fixe ou à des lignes (absente du formulaire) est gardée.
    function fusionComparaison(orig, k, r) {
      var oc = orig.comparer, kc = k.comparer, champ = function (c) { return c && (typeof c.periode === 'string' ? c.periode : c.periode && c.periode.champ); };
      if (kc && oc && champ(oc) === champ(kc)) {
        r.comparer = Object.assign({}, oc, kc, { periode: oc.periode });
        ['sens', 'affichage'].forEach(function (c) { if (kc[c] === undefined) delete r.comparer[c]; });
      } else if (!kc && oc && oc.periode == null) r.comparer = oc;
      var ov = orig.objectif, kv = k.objectif, val = function (o) { return o != null && typeof o === 'object' ? o.valeur : o; };
      if (kv != null && ov != null && typeof ov === 'object' && val(ov) === val(kv)) {
        r.objectif = Object.assign({}, ov, typeof kv === 'object' ? kv : { valeur: kv });
        if (typeof kv !== 'object' || kv.sens === undefined) delete r.objectif.sens;
      }
    }
    // KPI à plusieurs mesures : chaque indicateur garde ce que le formulaire ne règle pas (couleur d'un indicateur suivant, format…).
    function fusionnerMulti(orig, k) {
      var r = copie(orig), om = Array.isArray(orig.mesures) ? orig.mesures : [orig];
      ['mesure', 'dimension', 'decimales', 'suffixe', 'format', 'couleur'].forEach(function (c) { delete r[c]; });
      ['titre', 'filtre', 'infobulle', 'positionLibelle', 'chiffreEnCouleur', 'comparer'].forEach(function (c) { if (k[c] !== undefined) r[c] = k[c]; else delete r[c]; });
      delete r.objectif; fusionComparaison(orig, k, r);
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
      // JSON d'une liste : aucune valeur saisie (même avec un séparateur) ne peut décaler les champs suivants
      return JSON.stringify([$('fJeu').value].concat([].map.call(document.querySelectorAll(genreDlg === 'kpi'
        ? '#pFormKpi input, #pFormKpi select' : '#pForm input, #pForm select'), function (e) {
        return e.type === 'checkbox' || e.type === 'radio' ? String(e.checked) : e.value; })));   // case : cochée ou non
    }
    // La projection du formulaire peut omettre des options ou normaliser des valeurs.
    // On reporte sur le JSON uniquement les différences entre les deux projections.
    function reporterModifications(orig, avant, apres) {
      var resultat = Object.assign({}, orig), propre = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
      new Set(Object.keys(avant).concat(Object.keys(apres))).forEach(function (cle) {
        var a = propre(avant, cle) ? avant[cle] : undefined, b = propre(apres, cle) ? apres[cle] : undefined;
        if (JSON.stringify(a) === JSON.stringify(b)) return;
        if (b === undefined) { delete resultat[cle]; return; }
        var objet = function (v) { return v && typeof v === 'object' && !Array.isArray(v); };
        var initial = propre(orig, cle) ? orig[cle] : undefined;
        var valeur = [initial, a, b].every(objet) ? reporterModifications(initial, a, b) : b;
        Object.defineProperty(resultat, cle, { value: valeur, enumerable: true, writable: true, configurable: true });
      });
      return resultat;
    }
    var base = null, depart = null, projectionDepart = null;
    function memoriserDepart() {
      depart = instantane();
      var t = base && genreDlg !== 'kpi' ? construire(true) : null;
      projectionDepart = t ? fusionner(base, t) : null;
    }
    function depuisFormulaire(silencieux) {
      if (base && instantane() === depart) return copie(base);
      var o = genreDlg === 'kpi' ? construireKpi(silencieux) : construire(silencieux);
      o = o && base ? (genreDlg === 'kpi' ? fusionnerKpi(base, o) : fusionner(base, o)) : o;
      if (o && base && projectionDepart && o.type === base.type) o = reporterModifications(base, projectionDepart, o);
      if (o) { if (srcId) o.jeu = srcId; else delete o.jeu; }   // données d'un autre jeu (champ « Données »)
      if (o && genreDlg !== 'kpi') {
        var erreurs = DemoSpec.erreurs(o, src().colonnes);
        if (erreurs.length) { dernierRefus = erreurs[0]; if (!silencieux) erreurDlg(dernierRefus); return null; }
      }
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
      var sous = ind + '  ', l = Array.isArray(v) ? v.map(function (x) { return sous + jolie(x, sous); }) : Object.keys(v)
        .map(function (k) { return sous + JSON.stringify(k) + ': ' + jolie(v[k], sous); });
      if (!l.length) return Array.isArray(v) ? '[]' : '{}';
      return (Array.isArray(v) ? '[' : '{') + '\n' + l.join(',\n') + '\n' + ind + (Array.isArray(v) ? ']' : '}');
    }
    // Écrit le JSON ; s'il change, fait défiler la zone jusqu'à la première ligne modifiée (ex. « palette », en fin d'objet).
    function ecrireJson(o) {
      var ta = $('fJson'), avant = ta.value.split('\n'), txt = jolie(o), apres = txt.split('\n'), k = 0;
      ta.value = dernierJson = txt;
      while (k < apres.length && avant[k] === apres[k]) k++;
      if (k < apres.length && avant.length > 1) { var h = parseFloat(getComputedStyle(ta).lineHeight) || 17;
        ta.scrollTop = Math.max(0, k * h - ta.clientHeight / 3); }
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
      memoriserDepart(); dernierJson = $('fJson').value; erreurDlg(''); etatJson('✓ formulaire mis à jour', 'ok');
    }
    // JSON de la fenêtre : une tuile valide, de l'objet du formulaire ouvert (un KPI reste un KPI, un graphique un graphique ;
    // pour changer d'objet, supprimer la tuile et en ajouter une autre).
    function erreursJson(t) {
      // Colonnes du jeu de la page : une tuile qui lit un autre jeu (« jeu » dans le JSON) est vérifiée sur les colonnes de CE jeu
      // (DemoSpec.erreurs les prend alors elle-même). Pas src() : le JSON modifié à la main peut avoir retiré ou changé « jeu ».
      var errs = DemoSpec.erreurs(t, ctx.courant().colonnes);
      if (!errs.length && genreDe(t) !== genreDlg) errs = [genreDlg === 'kpi'
        ? 'Ce formulaire est celui d’un indicateur : « type » doit rester « kpi ».' : 'Pour un indicateur (KPI), ajoutez une tuile « Indicateur ».'];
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
      if (genre === 'kpi') { viderKpi(); if (o) remplirKpi(o); } else { viderChamps(); remplirInfos($('fInfo'), []); remplirIndics([], 'fAutres');
        if (o) remplir(o); }
      selonType();
      $('fAxesOptions').open = false;
      base = o ? copie(o) : null; memoriserDepart();
      if (o) { ecrireJson(o); etatJson(''); } else jsonDepuisFormulaire();
      var quoi = genre === 'kpi' ? 'l’indicateur' : 'le graphique';
      $('dlgTitre').textContent = o ? '✏️ Modifier ' + quoi + ' « ' + nomDe(o)
        + ' »' : (genre === 'kpi' ? '➕ Ajouter un indicateur (KPI)' : '➕ Ajouter un graphique');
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
      val('fType', t.type); champsAxes(t.axes, false);
      CHAMPS.forEach(function (c) { if (c.ecrire) c.ecrire(t); });   // titre, sous-titre, top N, filtre, couleur, format, largeur, colonnes…
      if (typeof t.fond === 'string') val('fFond', t.fond); majCles();
      if (t.type === 'carte') $('fCleFond').value = t.cleFond || ''; else $('fCleFond').selectedIndex = 0;
      if (t.mesureLigne) { val('fMesureL', t.mesureLigne.type || 'compte'); val('fChampL', t.mesureLigne.champ || ''); }
      // colonnes des champs Dimension, Série, Détail (et 2ᵉ dimension) : selon le type (FORMES)
      var c = formes.colonnesDe(t);
      val('fDim', c.dim); $('fDim2').value = ''; if (c.dim2) val('fDim2', c.dim2);
      val('fSerie', c.serie); val('fDetail', c.detail);
      // Graphique du détail : « Automatique » s'il est celui que l'automatique choisirait (il suivra alors un changement de mesure).
      // Type hors de la liste (barres empilées…) : « Automatique » affiché, le type d'origine est gardé par la fusion.
      var dType = t.detail && t.detail.type, dansListe = [].some.call($('fDetailType').options, function (o) { return o.value === dType; });
      // Titre et mesure du détail : vides / « Celle de la tuile » s'ils sont automatiques
      var td = t.detail || {}, dimD = td.dimension && td.dimension.champ;
      $('fDetTitre').value = td.titre && td.titre !== 'par ' + dimD ? td.titre : '';
      var mD = td.mesure, mT = t.mesure || { type: 'compte' },
        egale = !mD || ((mD.type || 'compte') === (mT.type || 'compte') && (mD.champ || '') === (mT.champ || ''));
      $('fDetMesure').value = egale ? '' : mD.type || 'compte'; val('fDetChamp', egale ? '' : mD.champ || '');
      $('fDetailType').value = dType && dansListe
        && dType !== typeAutoDetail(t.detail.dimension && t.detail.dimension.champ, t.detail.mesure || t.mesure) ? dType : 'auto';
      remplirInfos($('fInfo'), t.infobulle);
      // table à plusieurs mesures : les champs principaux montrent la 1ʳᵉ (décimales, suffixe, format compris), les lignes la suite
      var multi = t.type === 'table' && Array.isArray(t.mesures) && t.mesures.length, m = multi ? t.mesures[0].mesure || {} : t.mesure || {};
      if (multi) { var p0 = t.mesures[0]; $('fDecimales').value = p0.decimales != null ? p0.decimales : '';
        $('fSuffixe').value = p0.suffixe ? p0.suffixe.replace(/^ /, '') : ''; $('fFormat').value = ''; val('fFormat', p0.format || ''); }
      remplirIndics(multi ? t.mesures.slice(1) : [], 'fAutres');
      $('fMesure').value = 'compte'; val('fMesure', m.type || 'compte');
      $('fChamp').value = ''; val('fChamp', m.champ || '');
      $('fValeur').value = m.valeur != null ? m.valeur : '';
      $('fUnite').value = typeof m.unite === 'string' ? m.unite : '';
      selonType();
    }

      // Évènements du formulaire et de la fenêtre
    $('fType').addEventListener('change', selonType);
    $('fOrient').addEventListener('change', selonType);
    $('fRefType').addEventListener('change', selonType);
    $('fMefStyle').addEventListener('change', selonType); $('fMefSi').addEventListener('change', selonType);
    $('fTaille').addEventListener('change', selonType);
    $('fRAxes').addEventListener('change', selonType);
    $('fCPeriode').addEventListener('change', selonType);
    // jauge : des seuils saisis colorent les zones (rouge → vert si rien n'est choisi) ; « Aucune » retire les seuils
    $('fJSeuils').addEventListener('input', function () { if ($('fJSeuils').value.trim() && !$('fJSens').value) $('fJSens').value = 'haut'; });
    $('fJSens').addEventListener('change', function () { if (!$('fJSens').value) $('fJSeuils').value = ''; });
    // autre colonne : son titre d'axe repart du nom de la colonne
    [['fX', 'fXLib'], ['fY', 'fYLib'], ['fTaille', 'fTailleLib']].forEach(function (c) {
      $(c[0]).addEventListener('change', function () { $(c[1]).value = ''; });
    });
    $('fCleFond').addEventListener('change', selonType);
    $('fDetail').addEventListener('change', selonType);
    $('fSerie').addEventListener('change', selonType);
    $('fDetMesure').addEventListener('change', selonType);
    $('fDim').addEventListener('change', selonType);
    $('fMesure').addEventListener('change', selonType);
    $('fFiltreChamp').addEventListener('change', function () { majFiltreVal(); selonType(); });
    $('fCouleurMode').addEventListener('change', selonType);
    ['kCouleurMode', 'kMesure', 'kDim', 'kTendance', 'kCompPeriode'].forEach(function (id) { $(id).addEventListener('change', selonType); });
    $('kObjectif').addEventListener('input', selonType);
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
    ['pForm', 'pFormKpi'].forEach(function (id) { ['input',
      'change'].forEach(function (ev) { $(id).addEventListener(ev, function () { if ($('dlgTuile').open) jsonDepuisFormulaire(); }); }); });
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
