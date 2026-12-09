/* demo/js/io.js — IMPORT et EXPORT d'un jeu de données (CSV ou classeur Excel), 100 % local (aucun envoi).
 *   lire(fichier)            → Promise<{ nom, lignes, colonnes, config?, tuiles?, nomJeu?, ignorees }>   (config : feuille « configuration » présente)
 *       CSV / TSV / TXT : séparateur détecté (; , ou tabulation), guillemets gérés, BOM retiré, nombres reconnus (« 12,5 » compris ;
 *       un nombre commençant par 0 — téléphone, code — reste du texte).
 *       XLSX / XLS (SheetJS, lib/xlsx.full.min.js) : feuille « donnees » (sinon la 1re feuille), et feuille « configuration »
 *       facultative (colonnes genre | json : une ligne par tuile « tuile », KPI compris, cf. js/spec.js) → mêmes graphiques.
 *       Ancien export (lignes « kpi » : { libelle, mesure, … }) : chaque KPI devient une tuile « kpi », en tête.
 *   exporterCsv(jeu)         → fichier .csv (séparateur « ; », BOM UTF-8 pour Excel, cellules =, +, -, @ précédées d'une apostrophe :
 *                              jamais exécutées comme formule). Le CSV ne porte que les DONNÉES.
 *   exporterXlsx(jeu)        → classeur .xlsx : feuille « donnees » + feuille « configuration » (tuiles, KPI compris, et sélecteurs ;
 *                              colonnes dérivées « colonne » ; dictionnaire du jeu « champ » : { champ, nom?, libelles?, couleurs?,
 *                              ordre? }, une ligne par colonne réglée ; colonne « resume » en clair, ex. « continent › pays : Europe, Asie › Japon »,
 *                              « annee = année de « mois » ») + feuille « hierarchies » + feuille « qualite » (problèmes détectés, ignorée au réimport)
 *                              (une par sélecteur hiérarchique, en blocs : niveaux | lignes | retenu — lecture seule, le réimport
 *                              suit la colonne json de « configuration »).
 *   chargerXlsx()            → Promise<XLSX> : SheetJS chargé à la demande (adresse lue dans <template id="srcXlsx"> de la page,
 *                              empreinte de version comprise) ; un seul chargement ; après un échec, un nouvel essai est possible.
 * Script CLASSIQUE ; expose window.DemoIO ; dépend de window.DemoSpec, et de window.XLSX (SheetJS) une fois chargé.
 */
/* global XLSX, DemoSpec, StatsKit */
(function (root) {
  'use strict';

  var FEUILLE_DONNEES = 'donnees', FEUILLE_CONFIG = 'configuration', FEUILLE_HIER = 'hierarchies', FEUILLE_QUALITE = 'qualite';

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
    function compte(ligne, c) { var n = 1, g = false; for (var k = 0; k < ligne.length; k++) { if (ligne[k] === '"') g = !g; else if (!g && ligne[k] === c) n++; } return n; }
    var choix = [';', '\t', ','].map(function (c, rang) {
      var n = echant.map(function (x) { return compte(x, c); }), tete = n[0] || 1;
      var regulier = n.filter(function (x) { return x === tete; }).length;
      return { c: c, rang: rang, tete: tete, score: tete > 1 ? regulier : 0 };
    }).sort(function (a, b) { return b.score - a.score || b.tete - a.tete || a.rang - b.rang; });
    return choix[0].c;
  }
  // En-têtes vides ou en double → « colonne 3 », « âge (2) » : chaque colonne garde un nom unique.
  function entetesUniques(l) {
    var vus = {};
    return l.map(function (h, k) {
      var n = String(h == null ? '' : h).trim() || 'colonne ' + (k + 1), base = n, i = 2;
      while (vus[n]) n = base + ' (' + (i++) + ')';
      vus[n] = true; return n;
    });
  }

  // Tuiles de la feuille « configuration » : celles qui citent une colonne absente des données sont écartées (comptées).
  // Colonnes dérivées (genre « colonne ») lues en premier : les tuiles peuvent s'en servir. Leur valeur, si la feuille de données
  // l'a aussi (export précédent), est recalculée : la colonne de données du même nom est retirée par lire().
  function lireConfig(ws, colonnes) {
    var kpis = [], tuiles = [], selecteurs = [], derivees = [], champs = {}, ignorees = 0, rangs = [], nomJeu = '';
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
    rangs.forEach(function (x) {
      var genre = x.genre, obj = x.obj;
      if (genre === 'colonne') return;
      if (genre === 'jeu') { if (obj && typeof obj.nom === 'string' && obj.nom.trim()) nomJeu = obj.nom.replace(/\s+/g, ' ').trim().slice(0, 80); else ignorees++; return; }
      if (genre === 'champ') {   // dictionnaire du jeu : une ligne par colonne réglée
        var e = obj && typeof obj === 'object' && typeof obj.champ === 'string' ? Object.assign({}, obj) : null, un = {};
        if (e) { delete e.champ; un[obj.champ] = e; }
        if (e && !DemoSpec.erreursChamps(un, colonnes).length) champs[obj.champ] = e; else ignorees++;
        return;
      }
      if (genre === 'kpi') { var t = DemoSpec.depuisKpi(obj); if (DemoSpec.valide(t, colonnes)) kpis.push(t); else ignorees++; }   // ancien format
      else if (genre === 'tuile' && DemoSpec.valide(obj, colonnes)) tuiles.push(obj);
      else if (genre === 'selecteur' && !DemoSpec.erreursSelecteur(obj, colonnes).length) selecteurs.push(obj);
      else ignorees++;
    });
    return { tuiles: kpis.concat(tuiles), selecteurs: selecteurs, derivees: derivees, champs: champs, ignorees: ignorees, nomJeu: nomJeu };
  }

  // Vraies cellules de date d'Excel (nombre de jours au format date, ou type « d ») → texte « AAAA-MM-JJ » (« AAAA-MM-JJ HH:MM »
  // avec une heure), lu partout (colonnes dérivées, Gantt, tri) ; sans fuseau horaire (le code de date est décomposé tel quel).
  function datesEnTexte(ws) {
    var deux = function (n) { return (n < 10 ? '0' : '') + n; };
    Object.keys(ws).forEach(function (k) {
      if (k.charAt(0) === '!') return;
      var c = ws[k], p = null;
      if (c.t === 'n' && c.z && XLSX.SSF.is_date(c.z)) p = XLSX.SSF.parse_date_code(c.v);
      else if (c.t === 'd' && c.v instanceof Date && !isNaN(c.v)) p = { y: c.v.getFullYear(), m: c.v.getMonth() + 1, d: c.v.getDate(), H: c.v.getHours(), M: c.v.getMinutes() };
      if (!p || !p.y) return;
      c.t = 's'; c.v = p.y + '-' + deux(p.m) + '-' + deux(p.d) + (p.H || p.M ? ' ' + deux(p.H) + ':' + deux(p.M) : ''); delete c.w; delete c.z;   // sans format : lue comme texte
    });
  }

  function lire(fichier) {
    var nom = nomSans(fichier.name);
    if (/\.(xlsx|xls|xlsm|ods)$/i.test(fichier.name)) {
      return Promise.all([fichier.arrayBuffer(), chargerXlsx()]).then(function (r) {
        var buf = r[0], wb = XLSX.read(buf, { type: 'array', cellNF: true });   // cellNF : format des cellules (dates)
        var fd = wb.SheetNames.indexOf(FEUILLE_DONNEES) >= 0 ? FEUILLE_DONNEES : wb.SheetNames.find(function (n) { return n !== FEUILLE_CONFIG && n !== FEUILLE_HIER && n !== FEUILLE_QUALITE; });
        if (!fd) throw new Error('Aucune feuille de données dans ce classeur.');
        datesEnTexte(wb.Sheets[fd]);
        var brut = XLSX.utils.sheet_to_json(wb.Sheets[fd], { header: 1, defval: '', raw: true });
        var entetes = entetesUniques(brut[0] || []);
        var lignes = brut.slice(1).filter(function (l) { return l.some(function (c) { return String(c).trim() !== ''; }); })
          .map(function (l) { var o = {}; entetes.forEach(function (h, k) { o[h] = l[k] == null ? '' : l[k]; }); return o; });
        var res = { nom: nom, colonnes: entetes, lignes: lignes, ignorees: 0 };
        if (wb.SheetNames.indexOf(FEUILLE_CONFIG) >= 0) {
          var c = lireConfig(wb.Sheets[FEUILLE_CONFIG], entetes);
          // Feuille présente = configuration voulue, même sans tuile (on les avait tous supprimés) : pas de tuiles automatiques.
          res.config = true; res.tuiles = c.tuiles; res.selecteurs = c.selecteurs; res.derivees = c.derivees; res.champs = c.champs; res.ignorees = c.ignorees;
          if (c.nomJeu) res.nomJeu = c.nomJeu;   // jeu renommé avant l'export
          // valeurs des colonnes dérivées : recalculées d'après leur source (la colonne exportée du même nom est retirée)
          var noms = c.derivees.map(function (d) { return d.nom; });
          if (noms.length) {
            res.colonnes = entetes.filter(function (h) { return noms.indexOf(h) < 0; });
            lignes.forEach(function (o) { noms.forEach(function (n) { delete o[n]; }); });
          }
        }
        return res;
      });
    }
    return fichier.text().then(function (txt) {
      var p = parserCsv(txt);
      return { nom: nom, colonnes: p.colonnes, lignes: p.lignes, ignorees: 0 };
    });
  }

  function telecharger(blob, nom) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  // Cellule CSV : anti-formule (texte commençant par = + - @ → apostrophe) puis guillemets si nécessaire.
  function cellule(v) {
    var s = v == null ? '' : String(v);
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exporterCsv(jeu) {
    var cols = jeu.colonnes, l = [cols.map(cellule).join(';')];
    jeu.lignes.forEach(function (r) { l.push(cols.map(function (c) { return cellule(r[c]); }).join(';')); });
    telecharger(new Blob(['\uFEFF' + l.join('\r\n')], { type: 'text/csv;charset=utf-8' }), nomFichier(jeu, 'csv'));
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
  function exporterXlsx(jeu) { return chargerXlsx().then(function () { ecrireXlsx(jeu); }); }
  function ecrireXlsx(jeu) {
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(jeu.lignes, { header: jeu.colonnes }), FEUILLE_DONNEES);
    var conf = [['genre', 'json', 'resume']]
      .concat(jeu.renomme ? [['jeu', JSON.stringify({ nom: jeu.nom }), 'nom du jeu : ' + jeu.nom]] : [])   // jeu renommé : nom repris au réimport
      .concat((jeu.tuiles || []).map(function (t) { return ['tuile', JSON.stringify(t), (t.titre || '') + ' (' + t.type + ')']; }))
      .concat((jeu.selecteurs || []).map(function (s) { return ['selecteur', JSON.stringify(s), resumeSel(s)]; }))
      .concat((jeu.derivees || []).map(function (d) { return ['colonne', JSON.stringify(d), DemoSpec.resumeDerivee(d)]; }))
      .concat(Object.keys(jeu.champs || {}).filter(function (c) { return jeu.colonnes.indexOf(c) >= 0; }).map(function (c) { return ['champ', JSON.stringify(Object.assign({ champ: c }, jeu.champs[c])), DemoSpec.resumeChamp(c, jeu.champs[c])]; }));
    var ws = XLSX.utils.aoa_to_sheet(conf); ws['!cols'] = [{ wch: 10 }, { wch: 100 }, { wch: 60 }];
    XLSX.utils.book_append_sheet(wb, ws, FEUILLE_CONFIG);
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
    XLSX.writeFile(wb, nomFichier(jeu, 'xlsx'));
  }

  root.DemoIO = { feuilleHier: feuilleHier, resumeSel: resumeSel, lire: lire, parserCsv: parserCsv, separateur: separateur, exporterCsv: exporterCsv, exporterXlsx: exporterXlsx, chargerXlsx: chargerXlsx, cellule: cellule };
})(typeof window !== 'undefined' ? window : globalThis);
