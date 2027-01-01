(function (root) {
  'use strict';

  var VERSION = '0.17.1';   // numéro de la dernière version publiée ; il ne change qu'au moment de publier (voir README)
  var doc = typeof document !== 'undefined' ? document : null;

  // Palette catégorielle stable (15 couleurs contrastées).
  var PALETTE = ['#1a237e', '#00897b', '#f9a825', '#6a1b9a', '#c62828', '#2e7d32', '#0277bd',
    '#ef6c00', '#5d4037', '#ad1457', '#558b2f', '#4527a0', '#00838f', '#9e9d24', '#d84315'];
  // Palettes nommées (config.palette: 'nom') : catégorielles (couleurs distinctes) ou séquentielles (du foncé au clair, pour des
  // catégories ORDONNÉES : tranches, intervalles, mois). « daltonisme » : couleurs distinguables par les daltoniens (Okabe & Ito).
  var PALETTES = {
    defaut: PALETTE,
    daltonisme: ['#0072b2', '#e69f00', '#009e73', '#cc79a7', '#56b4e9', '#d55e00', '#f0e442', '#999999'],
    contrastee: ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac'],
    vive: ['#e41a1c', '#377eb8', '#4daf4a', '#984ea3', '#ff7f00', '#a65628', '#f781bf', '#999999'],
    pastel: ['#8dd3c7', '#bebada', '#fb8072', '#80b1d3', '#fdb462', '#b3de69', '#fccde5', '#bc80bd', '#ccebc5', '#ffed6f'],
    terre: ['#8c510a', '#bf812d', '#35978f', '#01665e', '#dfc27d', '#80cdc1', '#543005', '#003c30'],
    bleus: ['#08306b', '#08519c', '#2171b5', '#4292c6', '#6baed6', '#9ecae1', '#c6dbef'],
    verts: ['#00441b', '#006d2c', '#238b45', '#41ab5d', '#74c476', '#a1d99b', '#c7e9c0'],
    chaude: ['#7f0000', '#b30000', '#d7301f', '#ef6548', '#fc8d59', '#fdbb84', '#fdd49e'],
    viridis: ['#440154', '#482878', '#3e4989', '#31688e', '#26828e', '#1f9e89', '#35b779', '#6ece58', '#b5de2b', '#fde725'],
    gris: ['#252525', '#525252', '#737373', '#969696', '#bdbdbd', '#d9d9d9'],
  };
  function lirePalette(p) { return Array.isArray(p) && p.length ? p : typeof p === 'string' && propre(PALETTES, p) ? PALETTES[p] : PALETTE; }
  // imposerPalette : la palette remplace TOUTES les couleurs écrites dans la configuration (couleur, couleurLigne, couleurs d'une
  // dimension ou d'un niveau, couleurs des séries), détail compris ; couleurNegative (sens) est gardée.
  function sansCouleurs(cfg) {
    var dim = function (d) { if (!d || typeof d !== 'object') return d; var o = Object.assign({}, d); delete o.couleurs; delete o.couleur; return o; };
    var r = Object.assign({}, cfg); delete r.couleur; delete r.couleurLigne;
    if (r.dimension) r.dimension = dim(r.dimension);
    if (Array.isArray(r.niveaux)) r.niveaux = r.niveaux.map(dim);
    if (r.series && r.series.valeurs) {
      var v = {}; Object.keys(r.series.valeurs).forEach(function (k) { var x = Object.assign({}, r.series.valeurs[k] || {}); delete x.couleur; v[k] = x; });
      r.series = Object.assign({}, r.series, { valeurs: v });
      if (r.series.autres) { r.series.autres = Object.assign({}, r.series.autres); delete r.series.autres.couleur; }
    }
    return r;
  }

  // Textes par défaut (français) ; chacun se remplace par config.textes ou config.traduire(cle, defaut).
  var TEXTES = {
    total: 'total', autres: 'Autres', vide: '—', aucun: '—',
    exporter: 'Exporter le bloc en image (PNG)', fermer: 'Fermer le détail',
    ariaDonut: 'Répartition, total {n}', ariaTreemap: 'Carte proportionnelle', ariaSankey: 'Diagramme de flux',
    nonAdditif: 'Mesure « {m} » incompatible avec ce graphique : ses parts ou ses segments s’additionnent, il demande un nombre de lignes ou une somme.',
    cleUnique: 'la clé', doublons: '{n} valeur(s) de « {cle} » figurent dans plusieurs catégories : chacune y est comptée une fois, le total les compterait plusieurs fois. Des barres simples les affichent sans parts.',
    sankeyMesure: 'Mesure « {m} » impossible dans un Sankey : ses flux s’additionnent, il demande un nombre de lignes ou une somme (sans « une fois par »).',
    ariaColonnes: 'Barres verticales', ariaHistogramme: 'Histogramme', ariaHeatmap: 'Carte de chaleur', ariaBulles: 'Graphique à bulles', ariaCarte: 'Carte',
    tailleBulles: 'Surface des bulles : {t} (la plus grande : {max}).', sansDonnee: 'sans donnée',
    horsCarte: '{n} valeur(s) sans zone sur la carte : {liste}.',
    ariaLignes: 'Courbes', ariaAires: 'Aires', ariaCombine: 'Barres et ligne', ariaNuage: 'Nuage de points',
    ariaMatrice: 'Matrice de nuages de points : {vars}',
    matriceResume: 'Résumé de la matrice ({n} lignes) :', matriceVariable: '{v} : {n} valeurs, de {min} à {max}, médiane {med}',
    matricePaire: '{y} selon {x} : corrélation {r} ({n} paires)', matriceDefil: 'Matrice de nuages : faire défiler à l’horizontale',
    matriceVariables: 'Matrice : choisissez de 2 à {max} colonnes numériques (variables) ; {n} reçue(s).',
    ariaRadar: 'Graphique en radar : {axes}',
    radarAxes: 'Radar : il faut de {min} à {max} axes ; {n} reçu(s). Limitez la dimension (top N) ou choisissez une autre colonne.',
    radarVariables: 'Radar : choisissez de {min} à {max} colonnes numériques (variables) ; {n} reçue(s).',
    radarBornes: 'Radar : le maximum doit être plus grand que le minimum.',
    ariaResultat: 'Compte de résultat, {periode} : réel et écarts à {ref}', resPoste: 'Poste', resReel: 'Réel', resBudget: 'Budget',
    resPrecedent: 'N-1', resEcart: 'Δ {ref}', resEcartPct: 'Δ {ref} %', resEtat: 'État', resAnnee: 'Année', resMois: 'Mois',
    resPeriode: 'Période', resPeriodeMois: 'Mois', resCumul: 'Cumul annuel', resComparer: 'Comparer à', resNotes: 'Commentaires',
    resNoteN: 'commentaire {n}', resPoints: 'pt', resMilliers: 'k', resMillions: 'M', resMilliards: 'Md',
    ariaGraphe: 'Graphe de connaissances : {n} nœuds, {l} relations', grapheChamps: 'Graphe : indiquez les colonnes « source » et « cible ».',
    grapheCentre: 'Centrer sur', grapheTout: 'Tout le graphe', grapheSauts: 'Voisinage', grapheSaut1: '1 saut', grapheSaut2: '2 sauts',
    grapheRelation1: '{n} relation', grapheRelations: '{n} relations', grapheVoisin1: '{n} voisin', grapheVoisins: '{n} voisins',
    grapheLien: 'lié à', grapheSansType: '(sans type)', grapheListe: 'Relations du graphe ({n}) :',
    grapheTronque: 'Les {n} nœuds les plus reliés sur {total} : choisissez un nœud dans « Centrer sur » pour voir son voisinage.',
    echantillon: 'Échantillon régulier de {n} points sur {total}.',
    horsIntervalles: '{n} observation(s) hors des intervalles : non comptée(s).',
    tropIntervalles: 'Pas de {pas} trop fin pour ces valeurs : il faudrait {n} intervalles ({max} au plus). Pas conseillé : {conseil} (ou retirez le pas : intervalles automatiques).',
    ariaGantt: 'Diagramme de Gantt', ariaGanttNoms: 'Tâches du diagramme de Gantt',
    ganttDefil: 'Calendrier du Gantt : faire défiler à l’horizontale', ganttIgnorees: '{n} ligne ignorée : dates de début ou de fin illisibles, ou fin avant le début.',
      ganttIgnoreesN: '{n} lignes ignorées : dates de début ou de fin illisibles, ou fin avant le début.',
    jours: '{n} j', avancement: 'Avancement : {n} %', aujourdhui: 'aujourd’hui',
    lignesMesure: 'Lignes', totalTable: 'Total', ariaTable: 'Tableau', ariaCroise: 'Tableau croisé', trier: 'Trier par « {c} »',
    tableTronquee: '{n} premières lignes sur {total} : triez par une colonne pour voir les autres.',
    altDonnees: 'Données du graphique « {nom} » :', altPlus: '… et {n} autres éléments (au survol du graphique).',
    ariaTendance: 'Évolution : {v0} ({debut}) → {v1} ({fin})',
    kpiVs: 'vs {ref}', kpiVsRef: 'vs référence', kpiReference: 'Référence ({ref}) : {v}', kpiReference1: 'Référence : {v}', kpiPoints: '{n} pts',
    kpiFavorable: 'favorable', kpiDefavorable: 'défavorable', kpiObjectif: 'Objectif', kpiAtteint: 'objectif atteint',
    // constat : phrases écrites d'après les données ({…} : trous remplis par la tuile, voir 10-constat.js)
    constatSujet: 'Le total', constatRef: 'la référence', constatEnHausse: 'en hausse de {v}', constatEnBaisse: 'en baisse de {v}',
    constatStable: 'stable', constatValeur: '{sujet} : {valeur}{quand}{compare}.', constatQuand: ' en {periode}',
    constatCompare: ', {evolution} par rapport à {reference}', constatPremier: '{premier} arrive en tête avec {premierValeur}{part}.',
    constatPart: ' ({p} du total)', constatDernier: '{dernier} ferme la marche avec {dernierValeur}.',
    constatHausse: 'Plus forte hausse : {hausse} ({hausseVariation}).', constatBaisse: 'Plus forte baisse : {baisse} ({baisseVariation}).',
    // lignes de référence et annotations (graphiques à axes, barres)
    refMoyenne: 'Moyenne', refMediane: 'Médiane', refMin: 'Minimum', refMax: 'Maximum', refTip: 'Référence — {lib}', refZoneNom: 'Zone',
    refZone: '{lib} : de {de} à {a}', annotationTip: '{cle} — {texte}',
    // mise en forme conditionnelle des tableaux (icônes : texte pour les lecteurs d'écran, légende sous le tableau)
    piedSource: 'Source : {s}', piedDate: 'Données au {d}', piedPeriode: 'Dernière période : {d}',   // pied de tuile (source, date)
    mefHaut: 'élevé', mefMoyen: 'moyen', mefBas: 'faible', mefLegende: '{col} : ▲ à partir de {haut} · ● de {bas} à {haut} · ▼ sous {bas}',
    ariaTendanceBarres: 'Mini-barres : une valeur par catégorie', tendanceN: '{n} valeurs', tendanceN1: '{n} valeur',
    ariaJauge: 'Jauge : {v} (de {min} à {max})', cible: 'Objectif : {v}', jaugeBornes: 'Jauge : le maximum doit être plus grand que le minimum.',
    typeInconnu: 'Type de graphique inconnu « {t} » : {types}.',
    negatif: 'Valeurs négatives : ce graphique montre des parts d’un total ; des barres simples les affichent de part et d’autre de zéro.',
  };

  var CLE_AUTRES = '__autres__';
  // Dictionnaire indexé par des VALEURS DE CELLULE : sans prototype, une valeur « constructor » ou « __proto__ » reste une clé comme une autre.
  function dico() { return Object.create(null); }
  function propre(o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); }
  var SEP = '\u0001';   // séparateur de clés de flux (Sankey) : ne peut pas figurer dans une valeur de cellule lisible

