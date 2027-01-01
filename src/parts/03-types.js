  // ── Registre des types : UNE déclaration par type de graphique ──
  // La bibliothèque en dérive ses règles, et les outils qui la pilotent (formulaire, validation de la démo) leur liste, libellés
  // et champs (StatsKit.types, lecture seule).
  //   libelle : nom à proposer à l'utilisateur
  //   famille : 'categories' (une valeur par catégorie) | 'axes' (axe x de catégories ordonnées, préparé par preparerAxes) |
  //             'points' (x, y numériques) | 'flux' (Sankey, graphe de connaissances) | 'grille' (heatmap, tableau croisé) | 'carte' | 'temps' (Gantt) |
  //             'chiffres' (KPI, jauge) | 'tableau' (table) | 'texte' (constat)
  //   parts   : segments ou surfaces d'un total → mesure additive exigée (cf. compatible)
  //   negatif : valeurs négatives dessinées (sous l'axe zéro, de part et d'autre) ; 'sans-serie' : seulement sans série ; sinon refusées
  //   large   : pleine largeur conseillée
  //   champs  : réglages que le type lit, en plus de type, titre, dimension et des options communes : serie, mesure, top (premières
  //             valeurs), orientation, detail (au clic), xy, taille, etiquette, ligne (2ᵉ mesure), dates (debut, fin, avancement,
  //             aujourdhui), carte (fond, cleFond, lat, lon, cadrage), kpi (dimension facultative, valeur d'une part, « une fois
  //             par », décimales, suffixe), jauge (min, max, seuils, cible), table (2ᵉ dimension,
  //             autres mesures), format (décimales, suffixe des chiffres), matrice (variables : 2 à 8 colonnes numériques),
  //             radar (axes : valeurs de la dimension ou variables, 3 à 12 colonnes numériques ; min, max), resultat (compte,
  //             période, scénario réel / budget, lignes ou états du compte de résultat), graphe (source, cible, relation, types
  //             des nœuds ; une ligne = une relation), references (lignes de référence, zones), annotations (repères sur
  //             une catégorie de l'axe, ou sur un point du nuage), constat (sujet, dimension de classement, comparer, phrases)
  var BARRES_REF = ['serie', 'mesure', 'top', 'orientation', 'detail', 'references', 'annotations'];
  var BARRES = ['serie', 'mesure', 'top', 'orientation', 'detail'], PARTS_CH = ['serie', 'mesure', 'top', 'detail'], SANS_SERIE = ['mesure', 'top', 'detail'];
  var TYPES = gele({
    barres: { libelle: 'Barres', famille: 'categories', negatif: true, champs: BARRES_REF },
    'barres-empilees': { libelle: 'Barres empilées (par série)', famille: 'categories', parts: true, negatif: true, champs: BARRES_REF },
    'barres-empilees100': { libelle: 'Barres empilées 100 % (répartition de la série)', famille: 'categories', parts: true, champs: BARRES },
    barres100: { libelle: 'Barres en % (part du total)', famille: 'categories', parts: true, champs: BARRES },
    histogramme: { libelle: 'Histogramme (distribution d’une colonne numérique)', famille: 'categories', parts: true,
      champs: ['serie', 'mesure', 'orientation', 'detail', 'references'] },
    donut: { libelle: 'Anneau', famille: 'categories', parts: true, champs: SANS_SERIE },   // une part par catégorie : pas de série
    treemap: { libelle: 'Treemap', famille: 'categories', parts: true, champs: SANS_SERIE },
    pyramide: { libelle: 'Pyramide (série à 2 valeurs)', famille: 'categories', parts: true, champs: PARTS_CH },
    sankey: { libelle: 'Sankey (dimension → série → détail)', famille: 'flux', large: true, champs: ['serie', 'mesure', 'detail'] },
    lignes: { libelle: 'Lignes (une courbe par série)', famille: 'axes', negatif: true, large: true, champs: ['serie', 'mesure', 'detail', 'references', 'annotations'] },
    aires: { libelle: 'Aires (empilées par série)', famille: 'axes', negatif: 'sans-serie', large: true, champs: ['serie', 'mesure', 'detail', 'references', 'annotations'] },
    combine: { libelle: 'Barres + ligne (2 mesures)', famille: 'axes', negatif: true, large: true, champs: ['serie', 'mesure', 'detail', 'ligne', 'references', 'annotations'] },
    nuage: { libelle: 'Nuage de points (x, y)', famille: 'points', champs: ['serie', 'xy', 'etiquette', 'references', 'annotations'] },
    matrice: { libelle: 'Matrice de nuages (paires de colonnes)', famille: 'points', large: true, champs: ['serie', 'matrice', 'etiquette'] },
    radar: { libelle: 'Radar (un profil sur 3 à 12 axes)', famille: 'categories', negatif: true,
      champs: ['serie', 'mesure', 'top', 'detail', 'radar', 'format'] },
    bulles: { libelle: 'Bulles (x, y, taille)', famille: 'points', champs: ['serie', 'mesure', 'detail', 'xy', 'taille', 'etiquette'] },
    heatmap: { libelle: 'Heatmap (tableau croisé coloré)', famille: 'grille', large: true, champs: PARTS_CH },
    carte: { libelle: 'Carte (zones ou points)', famille: 'carte', large: true, champs: ['mesure', 'detail', 'carte'] },
    gantt: { libelle: 'Gantt (tâches de début à fin)', famille: 'temps', large: true, champs: ['serie', 'detail', 'dates', 'etiquette'] },
    kpi: { libelle: 'Indicateur (KPI) : un chiffre, ou un par valeur', famille: 'chiffres', negatif: true, champs: ['mesure', 'top', 'detail', 'kpi'] },
    jauge: { libelle: 'Jauge (une valeur entre un minimum et un maximum)', famille: 'chiffres', negatif: true,
      champs: ['mesure', 'detail', 'jauge', 'format'] },
    table: { libelle: 'Table (dimensions et mesures, total)', famille: 'tableau', negatif: true, champs: ['mesure', 'top', 'detail', 'table', 'format', 'miseEnForme'] },
    croise: { libelle: 'Tableau croisé (lignes × colonnes, totaux)', famille: 'grille', negatif: true, large: true, champs: PARTS_CH.concat('miseEnForme') },
    resultat: { libelle: 'Compte de résultat (écarts au budget ou à N-1, cascade)', famille: 'tableau', negatif: true, large: true,
      champs: ['mesure', 'detail', 'resultat', 'format'] },
    graphe: { libelle: 'Graphe de connaissances (entités reliées par des relations)', famille: 'flux', large: true, champs: ['mesure', 'detail', 'graphe'] },
    constat: { libelle: 'Constat (phrases qui disent le chiffre clé, recalculées avec les filtres)', famille: 'texte', negatif: true,
      champs: ['mesure', 'format', 'constat'] },
  });
  function gele(o) { Object.keys(o).forEach(function (k) { Object.freeze(o[k].champs); Object.freeze(o[k]); }); return Object.freeze(o); }
  function typeDe(t) { return Object.prototype.hasOwnProperty.call(TYPES, t) ? TYPES[t] : null; }
  var PARTS = {}, AXES = {};
  Object.keys(TYPES).forEach(function (k) { if (TYPES[k].parts) PARTS[k] = 1; if (TYPES[k].famille === 'axes') AXES[k] = 1; });
  // Sankey : flux pondérés par 1 ou par la valeur d'une colonne → nombre de lignes ou somme SANS dédoublonnage (un « une fois par
  // ménage » n'aurait pas de sens dans des flux ligne à ligne : la mesure serait ignorée).
  function compatible(type, m, series) {
    var T = typeDe(type);
    if (T && (T.famille === 'flux' || (type === 'aires' && series))) return additive(m);
    return !partsDe(type, series) || additive(m) || cleUnique(m) != null;
  }
  // Le type dessine-t-il des parts d'un total (segments, surfaces) ? Barres : seulement empilées par série.
  function partsDe(type, series) { return !!(PARTS[type] || (series && type === 'barres')); }
  function lecteur(champ) { return typeof champ === 'function' ? champ : function (r) { return r == null ? undefined : r[champ]; }; }
  // Libellé sur une seule ligne : retours à la ligne, tabulations et caractères de contrôle d'une donnée importée (cellule CSV sur
  // plusieurs lignes) deviennent une espace ; dans une infobulle, le retour à la ligne sépare les mesures. Les clés ne changent pas.
  // eslint-disable-next-line no-control-regex -- caractères de contrôle voulus
  var CONTROLES = /[\u0000-\u001F\u007F-\u009F\u2028\u2029]+/g;
  function uneLigne(s) {
    s = String(s);
    return s.search(CONTROLES) < 0 ? s : s.replace(CONTROLES, ' ').replace(/ {2,}/g, ' ').trim();
  }
  function estVide(v) { return v == null || v === ''; }
  // Part d'un total en texte (« 12 % » arrondi, « <1 % » pour une part non nulle minuscule).
  function pctTxt(n, total) { var p = total ? n / total * 100 : 0; return (p > 0 && p < 1 ? '<1' : Math.round(p)) + ' %'; }
  // Encre lisible sur une couleur de fond : blanc sur fond foncé, encre foncée sur fond clair.
  function encreSur(hex) {
    var c = String(hex).replace('#', '');
    if (c.length < 6) return '#fff';
    var r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    var L = 0.2126 * r + 0.7152 * g + 0.0722 * b;   // luminance approx (0–255)
    return L > 150 ? '#1a1a1a' : '#fff';
  }

  // Contexte d'un rendu : textes (traduisibles), format des nombres, palette.
  function contexte(cfg) {
    cfg = cfg || {};
    var textes = Object.assign({}, TEXTES, cfg.textes);
    var langue = cfg.langue || (doc && doc.documentElement.lang) || 'fr';
    function fmtDec(n, dec) {
      if (n == null || isNaN(n)) return '—';
      try { return n.toLocaleString(langue, { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
      catch (e) { return n.toFixed(dec); }
    }
    return {
      palette: lirePalette(cfg.palette),
      T: function (cle, vars) {
        var s = typeof cfg.traduire === 'function' ? cfg.traduire(cle, textes[cle]) : textes[cle];
        if (s == null) s = textes[cle] != null ? textes[cle] : cle;
        return String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
      },
      fmtDec: fmtDec, langue: langue,
      // Valeur absente (moyenne d'un groupe sans nombre…) → « — », jamais « 0 », même avec un format de l'appelant (euros…).
      fmt: typeof cfg.format === 'function'
        ? function (n) { return n == null ? fmtDec(null) : cfg.format(n); } : function (n) { return fmtDec(n, n != null && n % 1 ? 1 : 0); },
      // nombre sans le format de l'appelant : axes x / y des bulles (moyennes de colonnes, pas la mesure du bloc)
      fmtNum: function (n) { return fmtDec(n, n != null && n % 1 ? 1 : 0); },
    };
  }

