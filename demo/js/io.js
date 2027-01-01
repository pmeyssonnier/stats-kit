/* demo/js/io.js — IMPORT et EXPORT d'un jeu de données (CSV ou classeur Excel), 100 % local (aucun envoi).
 *   lire(fichier)            → Promise<{ nom, lignes, colonnes, config?, tuiles?, nomJeu?, ignorees }>   (config : feuille « configuration » présente)
 *       CSV / TSV / TXT : séparateur détecté (; , ou tabulation), guillemets gérés, BOM retiré, nombres reconnus (« 12,5 » compris ;
 *       un nombre commençant par 0 — téléphone, code — reste du texte).
 *       XLSX / XLS (SheetJS, lib/xlsx.full.min.js) : feuille « donnees » (sinon la 1re feuille), et feuille « configuration »
 *       facultative (colonnes genre | json : une ligne par tuile « tuile », KPI compris, cf. js/spec.js) → mêmes graphiques.
 *       Ancien export (lignes « kpi » : { libelle, mesure, … }) : chaque KPI devient une tuile « kpi », en tête.
 *   lireFeuilles(fichier, choisir) → Promise<[résultats comme lire()]> : classeur à PLUSIEURS feuilles de données → choisir()
 *       (fenêtre de la page) : une ou plusieurs feuilles, un jeu par feuille ou réunies en un jeu (colonne « feuille »).
 *   exporterXlsx(jeu, jeuDe) → Promise<{ lies: [noms], perdues: n }>
 *                              classeur .xlsx : feuille « donnees » + feuille « configuration » (tuiles, KPI compris, et sélecteurs ;
 *                              colonnes dérivées « colonne » ; dictionnaire du jeu « champ » : { champ, nom?, libelles?, couleurs?,
 *                              ordre? }, une ligne par colonne réglée ; colonne « resume » en clair, ex. « continent › pays : Europe, Asie › Japon »,
 *                              « annee = année de « mois » ») + feuille « hierarchies » + feuille « qualite » (problèmes détectés, ignorée au réimport)
 *                              (une par sélecteur hiérarchique, en blocs : niveaux | lignes | retenu — lecture seule, le réimport
 *                              suit la colonne json de « configuration »).
 *                              TABLEAU DE BORD À PLUSIEURS JEUX : chaque autre jeu lu par une tuile (t.jeu, retrouvé par jeuDe(id)) est
 *                              exporté avec lui, sous une référence « j2 », « j3 »… : feuilles « donnees_j2 » (ses données) et
 *                              « configuration_j2 » (même format : nom, tuiles propres, sélecteurs, colonnes dérivées, dictionnaire) ;
 *                              ligne « lien » { jeu: 'j2', nom } dans « configuration » ; la tuile y garde jeu: 'j2'. Au réimport (lire,
 *                              lireFeuilles) : résultat.liens = [{ ref, nom, res }] (res comme lire()), tuiles reliées à leur référence,
 *                              colonnes vérifiées d'après ce jeu ; la page crée les jeux et remplace la référence par leur identifiant.
 *                              Tuile d'un jeu introuvable (supprimé) : non exportée (perdues).
 *   chargerXlsx()            → Promise<XLSX> : SheetJS chargé à la demande (adresse lue dans <template id="srcXlsx"> de la page,
 *                              empreinte de version comprise) ; un seul chargement ; après un échec, un nouvel essai est possible.
 * Script CLASSIQUE ; expose window.DemoIO ; dépend de window.DemoSpec, et de window.XLSX (SheetJS) une fois chargé.
 */
/* global XLSX, DemoSpec, StatsKit */
(function (root) {
  'use strict';

  var FEUILLE_DONNEES = 'donnees', FEUILLE_CONFIG = 'configuration', FEUILLE_HIER = 'hierarchies', FEUILLE_QUALITE = 'qualite';
  // Feuilles d'un jeu lié (tableau de bord à plusieurs jeux) : « donnees_j2 », « configuration_j2 »…
  var FEUILLE_LIEE = /^(donnees|configuration)_j\d+$/;

  // SheetJS n'est chargé qu'au premier besoin : 930 Ko de moins à l'ouverture de la page. Un <script> ajouté fonctionne aussi en
  // file:// et respecte la CSP (script-src 'self').
  var enCours = null;
  function chargerXlsx() {
    if (root.XLSX) return Promise.resolve(root.XLSX);
    if (enCours) return enCours;
    enCours = new Promise(function (ok, ko) {
      var g = document.getElementById('srcXlsx'), modele = g && g.content.querySelector('script');
      if (!modele) { ko(new Error('module Excel introuvable dans la page.')); return; }
      var s = document.createElement('script'); s.src = modele.getAttribute('src');
      s.onload = function () { if (root.XLSX) ok(root.XLSX); else ko(new Error('module Excel illisible.')); };
      s.onerror = function () { s.remove(); ko(new Error('module Excel non chargé (connexion ?). Réessayer.')); };
      document.head.appendChild(s);
    });
    enCours.catch(function () { enCours = null; });   // un nouvel essai recharge
    return enCours;
  }

  function nomSans(nom) { return String(nom || 'jeu').replace(/\.[^.]+$/, ''); }
  function nomFichier(jeu, ext) { return 'statskit_' + String(jeu.nom || 'jeu').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) + '.' + ext; }

  // Valeur lue d'un CSV → nombre selon la lecture de StatsKit (« 12,5 », « 1.234,56 », « 1 234 »…), SAUF un nombre à zéro de tête
  // (« 0470 12 34 56 », « 007 » : téléphone, code) qui reste du texte.
  function valeur(s) {
    var t = String(s).trim();
    if (/^[-+]?0\d/.test(t.replace(/[\s\u00a0\u202f]/g, ''))) return t;
    var n = StatsKit.nombre(t);
    return n === null ? t : n;
  }

  function parserCsv(texte) {
    texte = texte.replace(/^\uFEFF/, '');
    var sep = separateur(texte);
    var lignes = [], champ = '', ligne = [], guil = false;
    for (var i = 0; i < texte.length; i++) {
      var ch = texte[i];
      if (guil) {
        if (ch === '"') { if (texte[i + 1] === '"') { champ += '"'; i++; } else guil = false; } else champ += ch;
      } else if (ch === '"') guil = true;
      else if (ch === sep) { ligne.push(champ); champ = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && texte[i + 1] === '\n') i++;
        ligne.push(champ); champ = ''; lignes.push(ligne); ligne = [];
      } else champ += ch;
    }
    if (champ !== '' || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    lignes = lignes.filter(function (l) { return l.some(function (c) { return String(c).trim() !== ''; }); });
    if (!lignes.length) return { colonnes: [], lignes: [] };
    var entetes = entetesUniques(lignes[0]);
    return { colonnes: entetes, lignes: lignes.slice(1).map(function (l) {
      var o = {}; entetes.forEach(function (h, k) { o[h] = valeur(l[k] == null ? '' : l[k]); }); return o;
    }) };
  }
  // Séparateur : celui qui donne, HORS guillemets, le même nombre de colonnes (> 1) sur les premières lignes ; à égalité, le plus de colonnes.
  // (« "a;b;c",x,y » : 3 colonnes séparées par « , », les « ; » entre guillemets ne comptent pas.)
  function separateur(texte) {
    var echant = [], l = '', guil = false;
    for (var i = 0; i < texte.length && echant.length < 20; i++) {
      var ch = texte[i];
      if (ch === '"') guil = !guil;
      if (!guil && (ch === '\n' || ch === '\r')) { if (l.trim()) echant.push(l); l = ''; if (ch === '\r' && texte[i + 1] === '\n') i++; }
      else l += ch;
    }
    if (l.trim() && echant.length < 20) echant.push(l);
    function compte(ligne, c) { var n = 1, g = false;
      for (var k = 0; k < ligne.length; k++) { if (ligne[k] === '"') g = !g; else if (!g && ligne[k] === c) n++; } return n; }
    var choix = [';', '\t', ','].map(function (c, rang) {
      var n = echant.map(function (x) { return compte(x, c); }), tete = n[0] || 1;
      var regulier = n.filter(function (x) { return x === tete; }).length;
      return { c: c, rang: rang, tete: tete, score: tete > 1 ? regulier : 0 };
    }).sort(function (a, b) { return b.score - a.score || b.tete - a.tete || a.rang - b.rang; });
    return choix[0].c;
  }
  // En-têtes vides ou en double → « colonne 3 », « âge (2) » : chaque colonne garde un nom unique.
  function entetesUniques(l) {
    var vus = Object.create(null);   // sans prototype : une colonne « constructor » garde son nom
    return l.map(function (h, k) {
      var n = String(h == null ? '' : h).trim() || 'colonne ' + (k + 1), base = n, i = 2;
      while (vus[n]) n = base + ' (' + (i++) + ')';
      vus[n] = true; return n;
    });
  }

  // Tuiles de la feuille « configuration » : celles qui citent une colonne absente des données sont écartées (comptées).
  // Colonnes dérivées (genre « colonne ») lues en premier : les tuiles peuvent s'en servir. Leur valeur, si la feuille de données
  // l'a aussi (export précédent), est recalculée : la colonne de données du même nom est retirée par lire().
  // lienCols(ref) (facultatif) : colonnes du jeu lié « ref » (ligne « lien »), null s'il manque ; sans lienCols, une tuile d'un autre jeu
  // est écartée.
  function lireConfig(ws, colonnes, lienCols) {
    var kpis = [], tuiles = [], selecteurs = [], derivees = [], champs = {}, ignorees = 0, rangs = [], nomJeu = '', liens = [], source = null;
    XLSX.utils.sheet_to_json(ws, { defval: '' }).forEach(function (r) {
      var genre = String(r.genre || '').trim(), obj;
      try { obj = JSON.parse(String(r.json || '')); } catch (_e) { ignorees++; return; }
      rangs.push({ genre: genre, obj: obj });
    });
    var base = colonnes.slice();
    rangs.filter(function (x) { return x.genre === 'colonne'; }).forEach(function (x) {
      // colonnes permises : celles des données, sauf la copie exportée de cette colonne (recalculée), plus les dérivées déjà lues ;
      // la source est une colonne des données, pas une autre dérivée
      var d = x.obj, deja = derivees.map(function (o) { return o.nom; });
      var cols = base.filter(function (c) { return (!d || c !== d.nom) && deja.indexOf(c) < 0; }).concat(deja);
      if (!DemoSpec.erreursDerivee(d, cols).length && deja.indexOf(d.source) < 0) derivees.push(d); else ignorees++;
    });
    colonnes = base.filter(function (c) { return !derivees.some(function (d) { return d.nom === c; }); }).concat(derivees.map(function (d) { return d.nom; }));
    // Jeux lus par des tuiles, exportés avec ce tableau de bord (feuilles donnees_<jeu>, configuration_<jeu>) : lus avant les tuiles
    rangs.filter(function (x) { return x.genre === 'lien'; }).forEach(function (x) {
      var o = x.obj;
      if (o && typeof o.jeu === 'string' && /^j\d+$/.test(o.jeu) && liens.indexOf(o.jeu) < 0 && lienCols && lienCols(o.jeu)) liens.push(o.jeu);
      else ignorees++;
    });
    rangs.forEach(function (x) {
      var genre = x.genre, obj = x.obj;
      if (genre === 'colonne') return;
      if (genre === 'lien') return;   // lu avant les tuiles
      if (genre === 'source') { if (!DemoSpec.erreursSourceJeu(obj, colonnes).length && obj) source = obj; else ignorees++; return; }   // source et date du jeu
      if (genre === 'jeu') { if (obj && typeof obj.nom === 'string' && obj.nom.trim()) nomJeu = obj.nom.replace(/\s+/g, ' ').trim().slice(0, 80);
        else ignorees++; return; }
      if (genre === 'champ') {   // dictionnaire du jeu : une ligne par colonne réglée
        var e = obj && typeof obj === 'object' && typeof obj.champ === 'string' ? Object.assign({}, obj) : null, un = {};
        if (e) { delete e.champ; un[obj.champ] = e; }
        if (e && !DemoSpec.erreursChamps(un, colonnes).length) champs[obj.champ] = e; else ignorees++;
        return;
      }
      if (genre === 'kpi') { var t = DemoSpec.depuisKpi(obj); if (DemoSpec.valide(t, colonnes)) kpis.push(t); else ignorees++; }   // ancien format
      else if (genre === 'tuile' && obj && obj.jeu == null && DemoSpec.valide(obj, colonnes)) tuiles.push(obj);
      // tuile d'un jeu lié : colonnes vérifiées d'après ce jeu ; d'un autre jeu non exporté (ancien classeur) : jamais reprise
      else if (genre === 'tuile' && obj && typeof obj.jeu === 'string' && liens.indexOf(obj.jeu) >= 0
        && DemoSpec.valide(Object.assign({}, obj, { jeu: undefined }), lienCols(obj.jeu))) tuiles.push(obj);
      else if (genre === 'selecteur' && !DemoSpec.erreursSelecteur(obj, colonnes).length) selecteurs.push(obj);
      else ignorees++;
    });
    return { tuiles: kpis.concat(tuiles), selecteurs: selecteurs, derivees: derivees, champs: champs, ignorees: ignorees, nomJeu: nomJeu,
      liens: liens, source: source };
  }

  // Vraies cellules de date d'Excel (nombre de jours au format date, ou type « d ») → texte « AAAA-MM-JJ » (« AAAA-MM-JJ HH:MM »
  // avec une heure), lu partout (colonnes dérivées, Gantt, tri) ; sans fuseau horaire (le code de date est décomposé tel quel).
  // date1904 : classeur au calendrier 1904 (Mac) — le même numéro de jour y désigne une date 1 462 jours plus tard.
  function datesEnTexte(ws, date1904) {
    var deux = function (n) { return (n < 10 ? '0' : '') + n; };
    Object.keys(ws).forEach(function (k) {
      if (k.charAt(0) === '!') return;
      var c = ws[k], p = null;
      if (c.t === 'n' && c.z && XLSX.SSF.is_date(c.z)) p = XLSX.SSF.parse_date_code(c.v, { date1904: date1904 });
      else if (c.t === 'd' && c.v instanceof Date && !isNaN(c.v)) p = { y: c.v.getFullYear(), m: c.v.getMonth() + 1, d: c.v.getDate(),
        H: c.v.getHours(), M: c.v.getMinutes() };
      if (!p || !p.y) return;
      // sans format : lue comme texte
      c.t = 's'; c.v = p.y + '-' + deux(p.m) + '-' + deux(p.d) + (p.H || p.M ? ' ' + deux(p.H) + ':' + deux(p.M) : ''); delete c.w; delete c.z;
    });
  }

  function feuillesDonnees(wb) { return wb.SheetNames.filter(function (n) { return n !== FEUILLE_CONFIG && n !== FEUILLE_HIER && n !== FEUILLE_QUALITE
    && !FEUILLE_LIEE.test(n); }); }
  // Feuille lue en { colonnes, lignes } (en-têtes uniques, lignes entièrement vides écartées, dates Excel en texte)
  function lireFeuille(wb, nomF) {
    datesEnTexte(wb.Sheets[nomF], !!(wb.Workbook && wb.Workbook.WBProps && wb.Workbook.WBProps.date1904));
    var brut = XLSX.utils.sheet_to_json(wb.Sheets[nomF], { header: 1, defval: '', raw: true });
    var entetes = entetesUniques(brut[0] || []);
    var lignes = brut.slice(1).filter(function (l) { return l.some(function (c) { return String(c).trim() !== ''; }); })
      .map(function (l) { var o = {}; entetes.forEach(function (h, k) { o[h] = l[k] == null ? '' : l[k]; }); return o; });
    return { colonnes: entetes, lignes: lignes };
  }
  // Feuille « configuration » appliquée à un résultat (feuille de données principale lue seule)
  // nomConfig (interne) : feuille de configuration d'un jeu lié ; ses propres tuiles ne lisent pas d'autre jeu (un seul niveau).
  function appliquerConfig(wb, res, nomConfig) {
    var nc = nomConfig || FEUILLE_CONFIG;
    if (wb.SheetNames.indexOf(nc) < 0) return res;
    var lies = Object.create(null);
    var lienCols = nomConfig ? null : function (ref) {   // jeu lié lu une fois, au premier besoin
      if (!(ref in lies)) {
        var fd = 'donnees_' + ref;
        if (wb.SheetNames.indexOf(fd) < 0) lies[ref] = null;
        else { var f = lireFeuille(wb, fd);
          lies[ref] = appliquerConfig(wb, { nom: res.nom + ' — ' + ref, colonnes: f.colonnes, lignes: f.lignes, ignorees: 0, feuille: fd }, 'configuration_' + ref);
          lies[ref].config = true;   // sans feuille de configuration : sans tuile (jeu lu par le tableau de bord)
          if (!lies[ref].tuiles) { lies[ref].tuiles = []; lies[ref].selecteurs = []; lies[ref].derivees = []; lies[ref].champs = {}; } }
      }
      var l = lies[ref];
      return l ? l.colonnes.concat(l.derivees.map(function (d) { return d.nom; })) : null;
    };
    var c = lireConfig(wb.Sheets[nc], res.colonnes, lienCols);
    // Feuille présente = configuration voulue, même sans tuile (on les avait tous supprimés) : pas de tuiles automatiques.
    res.config = true; res.tuiles = c.tuiles; res.selecteurs = c.selecteurs; res.derivees = c.derivees; res.champs = c.champs; res.ignorees = c.ignorees;
    res.source = c.source;
    if (c.nomJeu) res.nomJeu = c.nomJeu;   // jeu renommé avant l'export
    if (c.liens.length) res.liens = c.liens.map(function (ref) { return { ref: ref, res: lies[ref] }; });
    // valeurs des colonnes dérivées : recalculées d'après leur source (la colonne exportée du même nom est retirée)
    var noms = c.derivees.map(function (d) { return d.nom; });
    if (noms.length) {
      res.colonnes = res.colonnes.filter(function (h) { return noms.indexOf(h) < 0; });
      res.lignes.forEach(function (o) { noms.forEach(function (x) { delete o[x]; }); });
    }
    return res;
  }
  function ouvrirClasseur(fichier) {
    return Promise.all([fichier.arrayBuffer(), chargerXlsx()]).then(function (r) {
      var wb = XLSX.read(r[0], { type: 'array', cellNF: true });   // cellNF : format des cellules (dates)
      var cand = feuillesDonnees(wb);
      if (!cand.length) throw new Error('Aucune feuille de données dans ce classeur.');
      return { wb: wb, cand: cand, principale: cand.indexOf(FEUILLE_DONNEES) >= 0 ? FEUILLE_DONNEES : cand[0] };
    });
  }
  // Un fichier → un jeu : feuille « donnees » (sinon la 1re feuille de données) et sa configuration.
  function lire(fichier) {
    var nom = nomSans(fichier.name);
    if (/\.(xlsx|xls|xlsm|ods)$/i.test(fichier.name)) {
      return ouvrirClasseur(fichier).then(function (c) {
        var f = lireFeuille(c.wb, c.principale);
        return appliquerConfig(c.wb, { nom: nom, colonnes: f.colonnes, lignes: f.lignes, ignorees: 0 });
      });
    }
    return fichier.text().then(function (txt) {
      var p = parserCsv(txt);
      return { nom: nom, colonnes: p.colonnes, lignes: p.lignes, ignorees: 0 };
    });
  }
  // Un fichier → un ou plusieurs jeux. Classeur à plusieurs feuilles de données : choisir(feuilles, principale) est appelé
  //   feuilles : [{ nom, lignes, colonnes }] (nombre de lignes et de colonnes), principale : la feuille proposée par défaut ;
  //   il rend une Promise de { feuilles: [noms], reunir: bool } ou de null (annulé → []).
  //   reunir : un seul jeu, colonnes réunies (dans l'ordre des feuilles), plus une colonne « feuille » (nom de la feuille d'origine) ;
  //   sinon un jeu par feuille, nommé « fichier — feuille ». La feuille « configuration » ne vaut que pour la feuille principale lue seule.
  // CSV, ou classeur à une seule feuille de données : comme lire(), dans une liste.
  function lireFeuilles(fichier, choisir) {
    var nom = nomSans(fichier.name);
    if (!/\.(xlsx|xls|xlsm|ods)$/i.test(fichier.name)) return lire(fichier).then(function (r) { return [r]; });
    return ouvrirClasseur(fichier).then(function (c) {
      if (c.cand.length < 2 || typeof choisir !== 'function') {
        var f0 = lireFeuille(c.wb, c.principale);
        return [appliquerConfig(c.wb, { nom: nom, colonnes: f0.colonnes, lignes: f0.lignes, ignorees: 0 })];
      }
      var lues = {};
      var infos = c.cand.map(function (n) {
        var f = lues[n] = lireFeuille(c.wb, n);
        return { nom: n, lignes: f.lignes.length, colonnes: f.colonnes.length };
      });
      return Promise.resolve(choisir(infos, c.principale)).then(function (choix) {
        var noms = choix && Array.isArray(choix.feuilles) ? c.cand.filter(function (n) { return choix.feuilles.indexOf(n) >= 0; }) : [];
        if (!noms.length) return [];
        if (noms.length === 1 || !choix.reunir) {
          return noms.map(function (n) {
            var f = lues[n], r = { nom: noms.length === 1 && n === c.principale ? nom : nom + ' — ' + n, colonnes: f.colonnes, lignes: f.lignes,
              ignorees: 0, feuille: n };
            return n === c.principale ? appliquerConfig(c.wb, r) : r;   // la configuration vaut pour la feuille principale, seule ou avec d'autres
          });
        }
        // Réunies : colonnes de toutes les feuilles (même nom = même colonne), colonne « feuille » en tête
        var cols = [], colF = 'feuille', k = 2;
        noms.forEach(function (n) { lues[n].colonnes.forEach(function (h) { if (cols.indexOf(h) < 0) cols.push(h); }); });
        while (cols.indexOf(colF) >= 0) colF = 'feuille_' + (k++);
        var lignes = [];
        noms.forEach(function (n) {
          lues[n].lignes.forEach(function (l) {
            var o = {}; o[colF] = n; cols.forEach(function (h) { o[h] = Object.prototype.hasOwnProperty.call(l, h) ? l[h] : ''; }); lignes.push(o);
          });
        });
        return [{ nom: nom + ' — ' + (noms.length <= 3 ? noms.join(' + ') : noms.length + ' feuilles'), colonnes: [colF].concat(cols),
          lignes: lignes, ignorees: 0, feuilles: noms }];
      });
    });
  }



  // Sélecteur → niveaux et chemins retenus (une colonne : chaque valeur est un chemin d'un niveau).
  function niveauxSel(s) { return s.niveaux || [s.champ]; }
  function cheminsSel(s) { return s.niveaux ? (s.chemins || []) : (s.valeurs || []).map(function (v) { return [v]; }); }
  function txt(v) { return v == null ? '' : String(v); }
  function resumeSel(s) {
    var c = cheminsSel(s);
    return niveauxSel(s).join(' › ') + ' : ' + (c.length ? c.map(function (x) { return x.map(txt).join(' › '); }).join(', ') : 'toutes')
      + (s.portee === 'choix' ? ' (tuiles choisies)' : '');
  }
  // Feuille « hierarchies » : pour chaque sélecteur hiérarchique, un bloc — titre, en-têtes (ses niveaux, lignes, retenu),
  // une ligne par chemin complet (continent, pays…) triée, avec le nombre de lignes de données et « oui » / « non » selon la sélection.
  function feuilleHier(jeu) {
    var aoa = [];
    (jeu.selecteurs || []).filter(function (s) { return s.niveaux; }).forEach(function (s) {
      var nv = s.niveaux, choisis = new Set(cheminsSel(s).map(function (c) { return c.map(txt).join('\u0001'); })), n = new Map();
      jeu.lignes.forEach(function (r) { var k = nv.map(function (c) { return txt(r[c]); }).join('\u0001'); n.set(k, (n.get(k) || 0) + 1); });
      var cles = Array.from(n.keys()).sort(function (a, b) {   // niveau par niveau (le séparateur n'entre pas dans la comparaison)
        var x = a.split('\u0001'), y = b.split('\u0001');
        for (var i = 0; i < x.length; i++) { var d = x[i].localeCompare(y[i], 'fr', { numeric: true }); if (d) return d; }
        return 0;
      });
      if (aoa.length) aoa.push([]);
      aoa.push([nv.join(' › ') + ' — ' + (choisis.size ? choisis.size + ' choix' : 'toutes les valeurs')]);
      aoa.push(nv.concat(['lignes', 'retenu']));
      cles.forEach(function (k) {
        var v = k.split('\u0001'), ok = !choisis.size;
        for (var i = 1; i <= v.length && !ok; i++) ok = choisis.has(v.slice(0, i).join('\u0001'));   // un parent retenu retient ses enfants
        aoa.push(v.concat([n.get(k), ok ? 'oui' : 'non']));
      });
    });
    return aoa;
  }
  // Tuiles du jeu lui-même : celles qui lisent un autre jeu (t.jeu) ne sont pas exportées (son identifiant ne vaut que dans ce navigateur)
  function tuilesPropres(jeu) { return (jeu.tuiles || []).filter(function (t) { return t.jeu == null || t.jeu === jeu.id; }); }
  // jeuDe(id) (facultatif) : jeu d'un identifiant, pour exporter les jeux lus par les tuiles (tableau de bord à plusieurs jeux)
  function exporterXlsx(jeu, jeuDe) { return chargerXlsx().then(function () { return ecrireXlsx(jeu, jeuDe); }); }
  function tuileConf(t) { return ['tuile', JSON.stringify(t), (t.titre || '') + ' (' + t.type + ')']; }
  // Lignes de configuration d'un jeu (sans l'en-tête) ; avecNom : nom toujours écrit (jeu lié), sinon seulement s'il a été renommé
  function lignesConfig(jeu, tuiles, avecNom) {
    return (jeu.renomme || avecNom ? [['jeu', JSON.stringify({ nom: jeu.nom }), 'nom du jeu : ' + jeu.nom]] : [])   // nom repris au réimport
      .concat(tuiles.map(tuileConf))
      .concat((jeu.selecteurs || []).map(function (s) { return ['selecteur', JSON.stringify(s), resumeSel(s)]; }))
      .concat((jeu.derivees || []).map(function (d) { return ['colonne', JSON.stringify(d), DemoSpec.resumeDerivee(d)]; }))
      .concat(Object.keys(jeu.champs || {}).filter(function (c) { return jeu.colonnes.indexOf(c) >= 0; })
        .map(function (c) { return ['champ', JSON.stringify(Object.assign({ champ: c }, jeu.champs[c])), DemoSpec.resumeChamp(c, jeu.champs[c])]; }))
      .concat(jeu.source ? [['source', JSON.stringify(jeu.source), 'source et date : ' + [jeu.source.texte, jeu.source.date && (jeu.source.date.champ
        ? 'la plus récente de « ' + jeu.source.date.champ + ' »' : jeu.source.date)].filter(Boolean).join(' · ')]] : []);
  }
  function feuilleConfig(wb, lignes, nom) {
    var ws = XLSX.utils.aoa_to_sheet([['genre', 'json', 'resume']].concat(lignes)); ws['!cols'] = [{ wch: 10 }, { wch: 100 }, { wch: 60 }];
    XLSX.utils.book_append_sheet(wb, ws, nom);
  }
  function ecrireXlsx(jeu, jeuDe) {
    var wb = XLSX.utils.book_new(), refs = {}, lies = [], perdues = 0;
    // Jeux lus par les tuiles (dans l'ordre des tuiles) : référence j2, j3… ; tuile d'un jeu introuvable : écartée
    var tuiles = (jeu.tuiles || []).filter(function (t) {
      if (t.jeu == null || t.jeu === jeu.id) return true;
      if (!(t.jeu in refs)) { var a = typeof jeuDe === 'function' ? jeuDe(t.jeu) : null;
        refs[t.jeu] = a ? 'j' + (lies.length + 2) : null; if (a) lies.push(a); }
      if (!refs[t.jeu]) perdues++;
      return !!refs[t.jeu];
    }).map(function (t) { return t.jeu == null || t.jeu === jeu.id ? t : Object.assign({}, t, { jeu: refs[t.jeu] }); });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(jeu.lignes, { header: jeu.colonnes }), FEUILLE_DONNEES);
    var liens = lies.map(function (a, i) { var r = 'j' + (i + 2);
      return ['lien', JSON.stringify({ jeu: r, nom: a.nom }), 'jeu lu par des tuiles : « ' + a.nom + ' » (feuilles donnees_' + r + ', configuration_' + r + ')']; });
    feuilleConfig(wb, liens.concat(lignesConfig(jeu, tuiles)), FEUILLE_CONFIG);
    var h = feuilleHier(jeu);
    if (h.length) {
      var wh = XLSX.utils.aoa_to_sheet(h), larg = 0; h.forEach(function (l) { larg = Math.max(larg, l.length); });
      wh['!cols'] = Array.from({ length: larg }, function (_x, i) { return { wch: i < larg - 2 ? 24 : 9 }; });
      XLSX.utils.book_append_sheet(wb, wh, FEUILLE_HIER);
    }
    // Feuille « qualite » (lecture seule, ignorée au réimport) : un problème par ligne, s'il y en a
    var q = root.DemoQualite ? root.DemoQualite.analyser(jeu).problemes : [];
    if (q.length) {
      var wq = XLSX.utils.aoa_to_sheet([['gravite', 'colonne', 'controle', 'nombre', 'detail', 'exemples']].concat(q.map(function (p) {
        return [p.gravite, p.colonne || '(toutes)', p.titre, p.n, p.detail, p.exemples.join(' ; ')]; })));
      wq['!cols'] = [{ wch: 8 }, { wch: 18 }, { wch: 30 }, { wch: 8 }, { wch: 90 }, { wch: 50 }];
      XLSX.utils.book_append_sheet(wb, wq, FEUILLE_QUALITE);
    }
    // Jeux liés : leurs données et leur configuration (leurs tuiles propres ; un seul niveau de liens)
    lies.forEach(function (a, i) {
      var r = 'j' + (i + 2);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(a.lignes, { header: a.colonnes }), 'donnees_' + r);
      feuilleConfig(wb, lignesConfig(a, tuilesPropres(a), true), 'configuration_' + r);
    });
    XLSX.writeFile(wb, nomFichier(jeu, 'xlsx'));
    return { lies: lies.map(function (a) { return a.nom; }), perdues: perdues };
  }

  root.DemoIO = { feuilleHier: feuilleHier, resumeSel: resumeSel, lire: lire, lireFeuilles: lireFeuilles, parserCsv: parserCsv,
    separateur: separateur, exporterXlsx: exporterXlsx, tuilesPropres: tuilesPropres, chargerXlsx: chargerXlsx };
})(typeof window !== 'undefined' ? window : globalThis);
