/*
 * src/stats-kit.js — StatsKit : blocs statistiques GÉNÉRIQUES pilotés par une configuration, sans dépendance.
 * Dépôt de référence : github.com/pmeyssonnier/stats-kit (licence MIT). Les projets qui l'embarquent en copient une version
 * publiée, sans la modifier.
 *
 * Fichier ASSEMBLÉ (npm run assembler) à partir des fragments src/parts/*.js, un par section « // ── … » : c'est là qu'on le
 * modifie. « node scripts/assembler.js --carte » donne le fragment d'un numéro de ligne.
 *
 * Aucun nom de champ, aucun texte, aucune couleur en dur : tout vient de la configuration (tableaux de données quelconques).
 *
 * Script CLASSIQUE (ouvrable en file://), compatible CSP (aucun handler inline : écouteurs posés par addEventListener),
 * tout texte injecté est échappé ici. Styles d'accompagnement : src/stats-kit.css (classes .sk-*, variables --sk-*).
 *
 * API (window.StatsKit) :
 *   bloc(el, lignes, config)                → dessine un bloc (agrégation + graphique + détail au clic + infobulle + PNG) ;
 *                                             renvoie { el, items, maj(lignes, config?), ouvrirDetail(cle), fermerDetail(), exporterPng() }
 *   indicateurs(el, lignes, defs, options?) → tuiles d'indicateurs (KPI) : [{ libelle, mesure, suffixe?, decimales?, couleur?, sousTexte?, tendance? }]
 *   dessiner(el, type, items, options?)     → primitive : dessine des items DÉJÀ préparés [{ cle, libelle, valeur, series?, info?, couleur? }]
 *   intervalles(valeurs, { intervalles?, pas? }) → classes contiguës [{ min, max, libelle }] d'un histogramme (bornes « rondes »)
 *   agreger(lignes, config)                 → items (fonction pure : groupement, mesure, tri, « top N + Autres », classes) ;
 *                                             items.doublons = clés comptées dans plusieurs catégories (mesure dédoublonnée)
 *   calculer(lignes, mesure)                → nombre (compte | somme | moyenne | mediane | distinct | part | min | max), null si aucune donnée
 *   preparerSankey(lignes, config)          → { colonnes, flux, total, negatif }
 *   lireDate(v, fin?)                       → Date à minuit UTC (Date, AAAA-MM-JJ, JJ/MM/AAAA, AAAA-MM, AAAA, numéro de série Excel) ou null ;
 *                                             fin: true → AAAA-MM et AAAA lus comme le DERNIER jour de la période
 *   nombre(v), additive(mesure), compatible(type, mesure) → lecture stricte d'un nombre ; mesure toujours additive ; couple possible
 *   infoLignes(lignes, defs)                → texte (les lignes de mesures d'une infobulle, une par ligne)
 *   infobulle.attacher(conteneur)           → active l'infobulle (souris / toucher / focus) sur tout [data-sk-tip] du conteneur
 *   exporterPng(el, nomFichier?, options?)  → image PNG de l'élément (repli SVG si le navigateur refuse le canvas ;
 *                                             options.auRepli(nomSvg) est alors appelé — dans un bloc : config.auRepli)
 *   sansCouleurs(config)                    → copie de la configuration sans ses couleurs écrites (détail compris), pour qu'une
 *                                             palette les remplace (cf. config.imposerPalette)
 *   types                                   → registre des types de graphique (lecture seule) : { barres: { libelle, famille, parts?,
 *                                             negatif?, large?, champs: [...] }, … } — cf. « Registre des types »
 *   trousConstat                            → noms des trous {…} des phrases d'un constat (lecture seule)
 *   esc(texte)                              → texte échappé pour HTML / SVG (& < > " ')
 *   PALETTE, PALETTES, TEXTES, encreSur(hex), pctTxt(n, total), version
 *
 * Configuration d'un bloc :
 *   type       : 'barres' | 'barres-empilees' | 'barres-empilees100' | 'barres100' | 'histogramme' | 'donut' | 'pyramide' | 'treemap' | 'sankey'
 *                | 'lignes' | 'aires' | 'combine' (barres + ligne) | 'nuage'   (graphiques à axes, valeurs négatives sous l'axe zéro)
 *                | 'heatmap' | 'bulles' | 'carte' | 'gantt' | 'kpi' (indicateur) | 'jauge' | 'table' | 'croise' (tableau croisé)
 *                | 'constat' (phrases d'après les données)
 *   table      : dimension (ou niveaux: [dimension, …] : une ligne par combinaison) + mesure, ou mesures: [{ libelle, mesure, decimales?,
 *                suffixe?, format?, couleur? }] (une colonne par mesure) ; ligne de total (totaux: false pour la retirer), tri au clic sur
 *                un en-tête, maxLignes (500) ; clic sur une ligne → détail
 *   croise     : tableau croisé — dimension = lignes, colonnes: { champ, … } ; mesure dans chaque case, totaux de ligne, de colonne et
 *                général (chacun calculé sur ses lignes) ; chaleur: true colore les cases ; clic sur une case ou un total → détail
 *   jauge      : mesure entre min (0) et max (100 pour une part, sinon la valeur arrondie au-dessus) ; seuils: [{ valeur, couleur,
 *                libelle? }] (à partir de cette valeur, cette couleur), cible (objectif) ; decimales, suffixe, format comme un KPI
 *   kpi        : mesure → un chiffre ; + dimension → un chiffre par valeur (top N) ; ou mesures: [{ libelle, mesure, decimales?,
 *                suffixe?, format?, couleur? }] → plusieurs chiffres côte à côte ; decimales, suffixe, format(n), couleur (liseré), info
 *                sousTexte : texte (ou fonction(valeur, lignes, item)) visible sous le chiffre (aussi par entrée de « mesures ») ;
 *                positionLibelle: 'dessus' | 'dessous' → libellé au-dessus ou en dessous du chiffre (défaut : un chiffre seul, titre en
 *                haut ; plusieurs chiffres, libellés dessous) ; chiffreEnCouleur: true → le chiffre prend aussi la couleur du liseré ;
 *                comparer: { periode | valeur | lignes, sens?, affichage?, libelle? } → variation (▲ +12,5 % vs 2024, favorable ou
 *                non) ; objectif: n | { valeur, libelle?, sens? } → barre de progression (un chiffre seul, ou par entrée de « mesures ») ;
 *                tendance: { dimension, mesure?, lignes?, cumul?, couleur?, hauteur?, forme?, etiquette? } → mini-courbe sous un chiffre
 *                seul (une valeur par clé de la dimension, ex. un jour AAAA-MM-JJ ; lignes propres possibles ; cumul = somme courante,
 *                mesure additive) ; forme: 'barres' → mini-barres (une par clé : catégories comparées, pas une évolution), touchables
 *                (clé, valeur et rang dans le repère) ; etiquette : repère sous les barres (« Par enquête » → « Par enquête · 6 »)
 *   constat    : des phrases qui disent le chiffre clé, recalculées sur les lignes (filtres compris) — mesure (decimales, suffixe,
 *                format comme un KPI), sujet (« Le chiffre d'affaires »), comparer (comme un KPI : évolution « en hausse de 12,3 % »,
 *                liseré vert ou rouge selon sens), dimension (classement : premier, dernier ; avec comparer.periode, plus forte hausse
 *                et baisse) ; phrases : texte, liste ou fonction(valeurs, lignes) avec des trous {valeur}, {periode}, {evolution},
 *                {premier}, {premierPart}… (liste dans 10-constat.js) ; sans phrases, écrites d'après ce qui est calculable. Une
 *                phrase dont un trou n'est pas calculable est retirée ; la 1ʳᵉ est mise en avant, les autres en liste ; couleur (liseré)
 *   heatmap    : dimension = lignes, colonnes: { champ, … (comme une dimension) } ; une case par couple, couleur = mesure (toute mesure ;
 *                négatives : échelle divergente) ; clic sur une case → détail sur ses lignes
 *   bulles     : x, y comme le nuage + taille: { champ, libelle? } (surface ∝ valeur) ; ou regrouper: true avec une dimension : une bulle par
 *                catégorie (x, y = moyennes, taille = mesure, cliquable) ; series : couleur et légende par série (regroupées : une bulle
 *                par catégorie ET par série)
 *   gantt      : dimension (une rangée par valeur : la tâche), debut: { champ }, fin: { champ } (dates : cf. lireDate), etiquette: { champ }
 *                (nom de chaque barre dans son infobulle, ex. la tâche dans une rangée par responsable), series
 *                facultative (couleur, légende cliquable), avancement: { champ, sur?: 1 | 100 } (0–1 ou 0–100 ; sans « sur » : 100 dès qu'une valeur dépasse 1,
 *                fixé au 1er dessin), aujourdhui: true | date ;
 *                defilement: false (sinon, sous 48 px par mois : noms fixes et calendrier défilant, gradué par mois) ;
 *                une barre par ligne, rangées triées par date de début (ou dimension.ordre) ; clic sur une rangée → détail
 *   carte      : fond: GeoJSON (FeatureCollection de polygones ; projection de Mercator) ; choroplèthe : dimension dont les valeurs sont
 *                celles de la propriété cleFond des zones ; ou points : lat: { champ }, lon: { champ } (une bulle par catégorie de la
 *                dimension, ou par ligne ; surface = mesure) ; cadrage: 'donnees' (défaut) | 'fond' ; cadrageSans: [clés] (zones ou
 *                points dessinés mais pas suivis par le cadre : ex. ['RUS'], l'Europe sans la Sibérie)
 *   barres-empilees100 : barres empilées à 100 % — chaque barre vaut 100 % et se partage entre les valeurs de la série (répartition
 *                de la série DANS chaque catégorie ; series obligatoire, mesure additive) ; barres100 : part de chaque catégorie dans le total
 *                (series facultative : la barre se partage entre ses valeurs, chacune en % du total ; légende cliquable)
 *                ; affichage: 'part' (défaut, « 56% ») | 'nombre' (« 34 ») | 'nombre-part' (« 34 (56%) ») — texte de chaque barre
 *                ; echelle (barres horizontales) : 'total' (défaut : la piste vaut 100 %) | 'max' (la plus forte part remplit la piste)
 *                | 'max-arrondi' (piste de 0 à la dizaine au-dessus de la plus forte part, borne écrite sous les barres)
 *   orientation: 'horizontale' | 'verticale'   (barres, barres empilées, barres empilées 100 %, barres en %, histogramme) ; défaut : horizontale pour les
 *                barres (libellés longs lisibles), verticale pour l'histogramme (axe des valeurs de gauche à droite)
 *   histogramme: DISTRIBUTION d'une colonne NUMÉRIQUE (dimension.champ) en intervalles CONTIGUS de même largeur, tous affichés (vides
 *                compris), barres jointives ; intervalles automatiques (règle de Sturges, bornes « rondes ») ou dimension.intervalles: N,
 *                dimension.pas: largeur, ou dimension.classes ; series : histogramme empilé ; mesure additive (compte, somme)
 *   titre, sousTitre, exportPng (true par défaut quand il y a un titre), nomFichier
 *   dimension  : { champ (nom ou fonction(ligne)), libelle(valeur, ligne), ordre ('valeur' | 'cle' | 'libelle' | [clés] | fonction(a, b)),
 *                  top: N, autres: 'Autres' | false, classes: [{ min, max, libelle }] ou [[min, max, libelle]],
 *                  ignorerVides, couleurs: { clé: couleur } }
 *   series     : { champ, valeurs: { M: { libelle, couleur, unite?(n), entete?(n) }, F: { … } }, autres?: { libelle, couleur } }   (barres empilées, pyramide)
 *   mesure     : { type: 'compte' | 'somme' | 'moyenne' | 'mediane' | 'distinct' | 'min' | 'max', champ, distinct?, unite? }
 *   detail     : configuration d'un bloc (souvent { type: 'treemap', dimension, titre }) dessiné sous le graphique au clic (sans mesure : celle du bloc),
 *                sur la SOUS-POPULATION de l'élément cliqué (passée en paramètre : aucune globale)
 *   infobulle : [{ type: 'part' | 'moyenne' | 'mediane' | 'distinct' | 'somme', champ, valeur?, distinct?, decimales?, libelle: 'Âge moyen : {n}' ou
 *                fonction(n, texte) }]
 *   niveaux    : [dimension, dimension, …]   (Sankey : une colonne par dimension)
 *   lignes / aires : dimension = axe horizontal (triée par clé), series = une courbe / une couche EMPILÉE (mesure additive) par valeur
 *                cumul: true → somme courante dans l'ordre de l'axe (mesure additive ; par série ; item.increment garde la valeur propre)
 *   combine    : barres de `mesure` (axe de gauche) + ligne de `mesureLigne` (axe de droite), chacune par série si configurée
 *   references : [{ valeur: n | 'moyenne' | 'mediane' | 'min' | 'max', libelle?, couleur?, style?: 'tirets'|'plein'|'pointilles',
 *                axe?: 'y'|'x'|'droite' } | { de, a, libelle?, couleur? }] → lignes de référence et zones (barres, histogramme,
 *                lignes, aires, combine, nuage) ; annotations: [{ cle, texte, couleur? }] (trait sur une catégorie de l'axe x)
 *                ou [{ x, y, texte }] (nuage : point entouré)
 *   source / date / pied : pied de tuile « Source : … · Données au … » — source: 'texte' | { texte, lien (http(s)) } ; date:
 *                'AAAA-MM-JJ' | 'AAAA-MM' | Date | texte, ou { champ, libelle? } (la plus récente de la colonne) ; pied: 'image' → dans
 *                l'image exportée seulement. StatsKit.pied(config, lignes) : le même texte hors d'une tuile.
 *   miseEnForme : { barres?, echelle?, icones?: true | { seuils: [bas, haut], sens?: 'baisse' }, regles?: [{ si, valeur, couleur?,
 *                fond?, gras? }] } → mise en forme conditionnelle d'une colonne de table (mesures[i].miseEnForme, ou la tuile si
 *                une seule mesure) ou des cases d'un tableau croisé ; jamais sur les totaux
 *   nuage      : x: { champ, libelle }, y: { champ, libelle }, dimension facultative (couleur des points), maxPoints (4000 : échantillon au-delà) ;
 *                series : la couleur (et la légende cliquable) suit la série, la dimension reste rappelée dans l'infobulle
 *   matrice    : variables: [{ champ, libelle? } | 'champ', …] (2 à 8 colonnes numériques) : un nuage par paire, l'histogramme de chaque
 *                colonne sur la diagonale ; dimension ou series (couleur, légende cliquable), etiquette, maxPoints (800 : échantillon au-delà) ;
 *                infobulles des points écrites au survol, résumé accessible, défilement horizontal sur tuile étroite
 *   radar      : un polygone par valeur de series (sans série : un seul, sa valeur écrite sous chaque axe) ; axes = valeurs de la dimension
 *                (top N, ordre, classes ; toute mesure) ou variables: [{ champ, libelle? } | 'champ', …] (3 à 12 colonnes numériques ;
 *                mesure moyenne par défaut, ou mediane, somme, min, max, part) ; min, max (échelle commune), decimales, suffixe, format
 *   resultat   : compte (colonne du poste), periode (colonne « AAAA-MM » ou date), scenario { champ, reel, budget? }, mesure (somme) ;
 *                lignes: [{ compte } | { libelle, somme: [lignes au-dessus], total? } | { libelle, ratio: [a, b] } | { titre }] (cout,
 *                inverse, note) ou etats: [{ nom, lignes, stock? }] ; comparer ('budget' | 'precedent'), cumul, compact ; sélecteurs
 *                dans la tuile (onglet, année, mois, mois seul / cumul, budget / N-1), cascade du réel, écarts en barres et en %
 *   graphe     : une ligne = une relation ; source, cible, relation, typeSource, typeCible (colonnes), couleurs { type: couleur },
 *                maxNoeuds (150), etiquettes ('auto' | 'toutes' | 'aucune'), centre, sauts (1 | 2) ; disposition par forces,
 *                clic sur un nœud : voisins en avant ; « Centrer sur » (voisinage) dans la tuile ; mesure : compte ou somme
 *   legende: false (barres empilées), indice (pyramide : texte ajouté sous les chiffres de la tranche dans l'infobulle de la ligne), libelles: 'classique' et
 *   infobulleRubans: false (Sankey),
 *   adaptatif: false (treemap / Sankey aux proportions fixes), ratio, hauteur,
 *   (documentation complète, additivité et accessibilité : README.md du dépôt)
 *   couleur (barres simples), couleurNegative (barres négatives, axe zéro), palette ([couleurs] ou nom de PALETTES : 'defaut',
 *   'daltonisme', 'contrastee', 'vive', 'pastel', 'terre', 'bleus', 'verts', 'chaude', 'viridis', 'gris'), imposerPalette: true (la palette
 *   remplace les couleurs écrites dans la configuration, détail compris). Toute couleur s'écrit #hex, nom, rgb()/hsl()…
 *   ou var(--nom) : une autre (« red; background: … ») est retirée et la couleur par défaut la remplace.
 *   textes: { … } ou traduire(cle, defaut), format(n), langue, auClic(item, bloc, evenement) (false : pas de détail), preparer(lignes)
 *   retenus : [clés d'éléments] — marqués (sk-retenu, aria-pressed), les autres estompés (filtrage croisé fait par la page)
 */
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

  // ── Utilitaires ──────────────────────────────────────────────────────────────
  // Couleur de la configuration : seulement une forme CSS simple (#hex, nom, rgb() / hsl()… sans « ; » ni « : », var(--nom),
  // var(--nom, couleur simple)). Tout autre texte est refusé : « red; background-image: url(…) » ajouterait ses propres
  // déclarations dans un attribut style (esc() n'échappe que & < > " '), « url(…) » dans fill / stroke ferait charger une adresse.
  var COULEUR_SIMPLE = '#[0-9a-f]{3,8}|(?!(?:inherit|initial|unset|revert)\\b)[a-z]+|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\\([\\w\\s.,%+/-]*\\)';
  var COULEUR_CSS = new RegExp('^(?:' + COULEUR_SIMPLE + '|var\\(--[\\w-]+(?:\\s*,\\s*(?:' + COULEUR_SIMPLE + '))?\\s*\\))$', 'i');
  function couleurSure(c) { return typeof c === 'string' && COULEUR_CSS.test(c.trim()); }
  // Au moment d'écrire une couleur (attribut style, fill, stroke, dégradé) : la couleur si elle est sûre, sinon un gris neutre.
  // Filet de sécurité : bloc() et indicateurs() ont déjà retiré les couleurs illisibles de la configuration (couleursSures), mais
  // dessiner() reçoit des items déjà calculés, avec leurs propres couleurs.
  function cssCouleur(c) { return couleurSure(c) ? esc(c.trim()) : '#999'; }
  // Configuration sans ses couleurs illisibles (couleur, couleurLigne, couleurNegative, entrées de couleurs { clé: couleur },
  // palette [couleurs]), à toute profondeur (dimension, niveaux, séries, seuils, mesures, détail…) : la couleur par défaut ou celle
  // de la palette les remplace. Copie seulement si quelque chose est retiré (sinon le même objet). Fond de carte et textes : non lus.
  var CLES_COULEUR = { couleur: 1, couleurLigne: 1, couleurNegative: 1 }, SANS_COULEURS = { fond: 1, geo: 1, textes: 1, lignes: 1 };
  function couleursSures(x, prof) {
    prof = prof || 0;
    if (!x || typeof x !== 'object' || prof > 16) return x;   // garde contre une configuration cyclique
    if (Array.isArray(x)) {
      var t = null;
      x.forEach(function (v, i) { var n = couleursSures(v, prof + 1); if (n !== v) { t = t || x.slice(); t[i] = n; } });
      return t || x;
    }
    var proto = Object.getPrototypeOf(x);
    if (proto !== Object.prototype && proto !== null) return x;   // Date, Map, élément… : pas une configuration
    var r = x, copie = function () { if (r === x) r = Object.assign({}, x); };
    Object.keys(x).forEach(function (k) {
      var v = x[k], n;
      if (SANS_COULEURS[k] || typeof v === 'function') return;
      if (CLES_COULEUR[k]) { if (v != null && !couleurSure(v)) { copie(); delete r[k]; } return; }
      if (k === 'couleurs' && v && typeof v === 'object' && !Array.isArray(v)) {
        var bad = Object.keys(v).filter(function (c) { return v[c] != null && !couleurSure(v[c]); });
        if (bad.length) { n = Object.assign(Object.create(Object.getPrototypeOf(v)), v); bad.forEach(function (c) { delete n[c]; }); copie(); r[k] = n; }
        return;
      }
      if (k === 'palette' && Array.isArray(v)) {
        n = v.filter(couleurSure);
        if (n.length !== v.length) { copie(); if (n.length) r[k] = n; else delete r[k]; }
        return;
      }
      n = couleursSures(v, prof + 1);
      if (n !== v) { copie(); r[k] = n; }
    });
    return r;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Nombre d'une cellule : nombre tel quel, sinon texte STRICTEMENT numérique ; null si vide ou illisible (« 12abc » → null).
  // Acceptés : « 12 », « -12,5 », « 12.5 », « 1 234,56 » (espaces, y compris insécables), « 1.234,56 » (point des milliers, virgule décimale),
  // « 1,234.56 » (virgule des milliers, point décimal). Ambigu « 1.234 » / « 1,234 » : lu comme décimal (1,234).
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (v == null) return null;
    var s = String(v).replace(/[\s\u00a0\u202f]/g, '');
    if (s === '') return null;
    if (/^[-+]?\d+([.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.'));
    if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return parseFloat(s.replace(/,/g, ''));
    return null;
  }
  // Minimum / maximum d'une liste SANS étaler la liste en arguments (Math.max.apply plante au-delà de ~100 000 valeurs).
  function minListe(l) { var m = Infinity; for (var i = 0; i < l.length; i++) if (l[i] < m) m = l[i]; return m; }
  function maxListe(l) { var m = -Infinity; for (var i = 0; i < l.length; i++) if (l[i] > m) m = l[i]; return m; }
  // Mesures dont les valeurs de sous-groupes s'additionnent TOUJOURS (barres empilées, pyramide, parts du total) : nombre de lignes
  // ou somme, SANS dédoublonnage. Avec `distinct` (une fois par ménage…) ou une mesure « distinct », c'est vrai seulement si chaque
  // clé tombe dans une seule catégorie : vérifié sur les données (agreger → items.doublons), cf. cleUnique().
  function additive(m) { return (!m || !m.type || m.type === 'compte' || m.type === 'somme') && (!m || m.distinct == null); }
  // Clé comptée une seule fois par la mesure : `distinct` d'un compte / d'une somme, la colonne d'une mesure « distinct » ; sinon null.
  function cleUnique(m) {
    if (!m) return null;
    if (m.type === 'distinct') return m.champ;
    return (!m.type || m.type === 'compte' || m.type === 'somme') && m.distinct != null ? m.distinct : null;
  }
  // Couple graphique / mesure (contrôle de la CONFIGURATION). Anneau, barres en %, barres empilées, pyramide, treemap : des PARTS d'un
  // total, des segments mis bout à bout ou des surfaces → mesure additive (une moyenne de 10 et une de 20 ne font pas 30), ou mesure
  // dédoublonnée dont l'additivité est vérifiée au dessin. Aires empilées (avec séries) : mesure additive (couches mises bout à
  // bout, comme au dessin). Sankey : nombre de lignes ou somme, sans dédoublonnage. Barres simples, lignes, aire seule : toute mesure.
  // Histogramme : la hauteur d'une barre est l'effectif (ou la somme) de l'intervalle ; une moyenne par tranche, ce sont des barres.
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

  // ── Calcul ───────────────────────────────────────────────────────────────────
  // Mesure d'un ensemble de lignes. `distinct` (hors type 'distinct') : chaque valeur de ce champ ne compte qu'UNE fois
  // (ex. taille moyenne des ménages sur des lignes « personnes » : distinct = n° de ménage).
  function calculer(lignes, m) {
    m = m || { type: 'compte' };
    var type = m.type || 'compte', lire = lecteur(m.champ), src = lignes || [];
    if (m.distinct != null && type !== 'distinct') {
      var cle = lecteur(m.distinct), vus = new Set();
      // clé en texte, comme pour le type 'distinct' : 1 (cellule nombre) et '1' (cellule texte) sont la même valeur
      src = src.filter(function (r) { var k = cle(r); if (estVide(k)) return true; k = String(k); if (vus.has(k)) return false; vus.add(k); return true; });
    }
    if (type === 'compte') return src.length;
    if (type === 'distinct') { var s = new Set(); src.forEach(function (r) { var v = lire(r); if (!estVide(v)) s.add(String(v)); }); return s.size; }
    if (type === 'part') {
      var base = src.filter(function (r) { return !estVide(lire(r)); });
      if (!base.length) return null;
      var test = typeof m.valeur === 'function' ? m.valeur
        : Array.isArray(m.valeur) ? function (v) { return m.valeur.map(String).indexOf(String(v)) >= 0; }
          : function (v) { return String(v) === String(m.valeur); };
      return base.filter(function (r) { return test(lire(r), r); }).length / base.length * 100;
    }
    var vals = [];
    src.forEach(function (r) { var n = num(lire(r)); if (n != null) vals.push(n); });
    if (type === 'somme') return vals.reduce(function (a, b) { return a + b; }, 0);
    if (!vals.length) return null;
    if (type === 'moyenne') return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
    if (type === 'min') return minListe(vals);
    if (type === 'max') return maxListe(vals);
    if (type === 'mediane') { vals.sort(function (a, b) { return a - b; }); var k = vals.length >> 1;
      return vals.length % 2 ? vals[k] : (vals[k - 1] + vals[k]) / 2; }
    return null;
  }

  // Lignes d'infobulle d'une sous-population (une mesure par ligne ; une mesure sans donnée est omise).
  function lignesInfo(lignes, defs, C) {
    return (defs || []).map(function (d) {
      var n = calculer(lignes, d);
      if (n == null) return '';
      var dec = d.decimales != null ? d.decimales : (d.type === 'moyenne' || d.type === 'mediane' ? 1 : 0);
      var txt = C.fmtDec(n, dec);
      return typeof d.libelle === 'function' ? d.libelle(n, txt) : String(d.libelle || '{n}').replace('{n}', txt);
    }).filter(Boolean).join('\n');
  }

  function normClasses(classes) {
    var l = classes.map(function (c) {
      var o = Array.isArray(c) ? { min: c[0], max: c[1], libelle: c[2] } : c;
      var min = o.min == null ? -Infinity : o.min, max = o.max == null ? Infinity : o.max;
      return { min: min, max: max, cle: min + '_' + max,
        libelle: o.libelle != null ? uneLigne(o.libelle) : (max === Infinity ? min + '+' : min === max ? String(min) : min + '–' + max) };
    });
    // Tranches contiguës, sans trou ni double compte : quand la suivante commence à la fin de celle-ci ou plus loin, la tranche va
    // jusqu'au début de la suivante, EXCLU — [0, 49] puis [50, 99] : 49,5 → 1re ; [0, 2.5] puis [2.5, 5] : 2,5 → 2e. La dernière
    // garde sa fin incluse ; des tranches qui se chevauchent : la première qui contient la valeur l'emporte.
    l.forEach(function (c, i) { var s = l[i + 1]; c.avant = s && s.min >= c.max ? s.min : null; });
    return l;
  }
  function dansClasse(n, c) { return n >= c.min && (c.avant != null ? n < c.avant : n <= c.max); }
  // Intervalles d'un histogramme : même largeur, « ronde » (1, 2, 2,5, 5 × 10ⁿ), du multiple du pas sous le minimum jusqu'au maximum
  // compris. Nombre visé : opts.intervalles, sinon règle de Sturges (1 + log₂ n), entre 5 et 20 ; ou largeur imposée : opts.pas.
  // Libellés en notation d'intervalle : [a ; b[ (b dans l'intervalle suivant), le dernier fermé [a ; b].
  var MAX_INTERVALLES = 200;
  function intervalles(valeurs, opts, langue) {
    opts = opts || {};
    var v = (valeurs || []).map(num).filter(function (x) { return x != null; });
    if (!v.length) return [];
    var min = minListe(v), max = maxListe(v);
    var k = opts.intervalles > 0 ? Math.round(opts.intervalles) : Math.max(5, Math.min(20, Math.ceil(Math.log2(v.length)) + 1));
    var pas = opts.pas > 0 ? opts.pas : pasRond((max - min) / k || 1);
    // Décimales du pas, sans passer par son écriture (1e-7 s'écrit « 1e-7 » : 0 décimale, bornes arrondies à 0 et observations perdues).
    var dec = 0, xd; while (dec < 20 && ((xd = pas * Math.pow(10, dec)) < 0.5 || Math.abs(Math.round(xd) - xd) > xd * 1e-9)) dec++;
    var rond = function (x) { return Number(x.toFixed(Math.min(20, dec + 2))); };
    var f = function (x) { try { return x.toLocaleString(langue || 'fr', { maximumFractionDigits: dec }); } catch (e) { return String(x); } };
    var debut = Math.floor(min / pas + 1e-9) * pas, out = [], fini = false;
    // La tolérance (1e-9) évite qu'un minimum « rond » (0,3 avec un pas de 0,1) ouvre un intervalle vide ; mais une valeur juste
    // sous une borne (0,9999999999) la ferait passer au-dessus du minimum : on recule alors d'un pas, pour tout couvrir.
    if (rond(debut) > min) debut -= pas;
    // Pas trop fin pour la plage (ex. pas 1 de 0 à 1 000) : aucun intervalle plutôt qu'un histogramme tronqué qui perdrait des
    // observations ; out.trop dit combien il en faudrait et propose un pas (le bloc l'affiche en message).
    var besoin = Math.max(1, Math.ceil((max - debut) / pas - 1e-9));
    if (besoin > MAX_INTERVALLES) {
      var nk = opts.intervalles > 0 ? Math.min(MAX_INTERVALLES, k) : Math.max(5, Math.min(20, Math.ceil(Math.log2(v.length)) + 1));
      var conseil = pasRond((max - min) / nk);
      while (Math.ceil((max - Math.floor(min / conseil + 1e-9) * conseil) / conseil - 1e-9) > MAX_INTERVALLES) conseil = pasRond(conseil * 2.01);
      out.trop = { n: besoin, pas: pas, conseil: conseil };
      return out;
    }
    for (var i = 0; i <= MAX_INTERVALLES && !fini; i++) {
      var a = rond(debut + i * pas), b = rond(debut + (i + 1) * pas);
      out.push({ min: a, max: b });
      fini = b > max || (b === max && i > 0) || (b >= max && min === max);
    }
    out.forEach(function (c, j) { c.libelle = '[' + f(c.min) + ' ; ' + f(c.max) + (j === out.length - 1 ? ']' : '[') ; });
    return out;
  }
  function listeSeries(series) {
    if (!series || !series.valeurs) return null;
    var l = Object.keys(series.valeurs).map(function (k) {
      var d = propre(series.valeurs, k) ? series.valeurs[k] || {} : {};
      return { cle: k, libelle: uneLigne(d.libelle != null ? d.libelle : k), couleur: d.couleur, unite: d.unite, entete: d.entete };
    });
    if (series.autres) l.push({ cle: CLE_AUTRES, libelle: series.autres.libelle || TEXTES.autres, couleur: series.autres.couleur });
    return l;
  }

  // Groupement des lignes selon une dimension → [{ cle, libelle, lignes }] (classes : toutes présentes, même vides).
  function grouper(lignes, dim, C) {
    var lire = lecteur(dim.champ), classes = dim.classes ? normClasses(dim.classes) : null, map = new Map();
    if (classes) classes.forEach(function (c) { map.set(c.cle, { cle: c.cle, libelle: c.libelle, lignes: [], classe: c }); });
    (lignes || []).forEach(function (r) {
      var v = lire(r), cle, vide = false;
      if (classes) {
        var n = num(v); if (n == null) return;
        var c = classes.find(function (x) { return dansClasse(n, x); }); if (!c) return;
        cle = c.cle;
      } else {
        vide = estVide(v);
        if (vide && dim.ignorerVides) return;
        cle = vide ? '' : String(v);
      }
      var g = map.get(cle);
      if (!g) {
        var lib = vide ? C.T('vide') : (typeof dim.libelle === 'function' ? dim.libelle(v, r) : null);
        g = { cle: cle, libelle: uneLigne(estVide(lib) ? v : lib) || C.T('vide'), lignes: [] };
        map.set(cle, g);
      }
      g.lignes.push(r);
    });
    return Array.from(map.values());
  }

  // Série d'une ligne — règle commune aux barres et aux graphiques à axes (courbes, aires, combine) : sa valeur si elle est listée,
  // sinon « Autres » quand la configuration en prévoit une, sinon aucune (null : ligne hors séries).
  function affecteurSeries(series, S) {
    var lire = lecteur(series.champ), connues = S.map(function (s) { return s.cle; });
    return function (r) {
      var k = String(lire(r));
      if (connues.indexOf(k) < 0 || k === CLE_AUTRES) k = series.autres ? CLE_AUTRES : null;
      return k;
    };
  }
  // Lignes de plusieurs groupes réunies (groupe « Autres » d'un top N), une seule copie. Boucle et non [].concat.apply : avec des
  // centaines de milliers de groupes (top N sur une colonne d'identifiants), apply dépasse la pile d'appels.
  function lignesDe(groupes) {
    var n = 0, i, j, k = 0;
    for (i = 0; i < groupes.length; i++) n += groupes[i].lignes.length;
    var r = new Array(n);
    for (i = 0; i < groupes.length; i++) { var l = groupes[i].lignes; for (j = 0; j < l.length; j++) r[k++] = l[j]; }
    return r;
  }
  // Agrégation complète d'un bloc : groupement, mesure (par série le cas échéant), tri, « top N + Autres », infobulle.
  function agreger(lignes, cfg, C) {
    cfg = cfg || {}; C = C || contexte(cfg);
    var dim = cfg.dimension || {}, mesure = cfg.mesure || { type: 'compte' };
    var S = listeSeries(cfg.series), serieDe = S ? affecteurSeries(cfg.series, S) : null;
    function finir(g) {
      if (S) {
        var par = dico(); S.forEach(function (s) { par[s.cle] = []; });
        g.lignes.forEach(function (r) { var k = serieDe(r); if (k != null) par[k].push(r); });
        g.series = dico(); g.valeur = 0;
        S.forEach(function (s) { var v = calculer(par[s.cle], mesure) || 0; g.series[s.cle] = v; g.valeur += v; });
      } else {
        // null = valeur ABSENTE (moyenne, médiane, min, max ou part d'un groupe sans donnée) : gardée null, affichée « — » et
        // classée en dernier ; jamais transformée en 0, qui serait une vraie valeur.
        g.valeur = calculer(g.lignes, mesure);
      }
      if (cfg.infobulle) g.info = lignesInfo(g.lignes, cfg.infobulle, C);
      if (propre(dim.couleurs, g.cle) && dim.couleurs[g.cle]) g.couleur = dim.couleurs[g.cle];
      return g;
    }
    var items = grouper(lignes, dim, C).map(finir);
    if (!dim.classes) items = items.filter(function (i) { return i.valeur !== 0 || i.lignes.length; });
    var parValeur = function (a, b) { return (a.valeur == null) - (b.valeur == null) || (b.valeur || 0) - (a.valeur || 0); };   // absentes en dernier
    var ordre = dim.ordre || (dim.classes ? 'classes' : 'valeur');
    if (typeof ordre === 'function') items.sort(ordre);
    else if (Array.isArray(ordre)) {
      var rang = function (i) { var k = ordre.map(String).indexOf(i.cle); return k < 0 ? ordre.length : k; };
      items.sort(function (a, b) { return rang(a) - rang(b) || parValeur(a, b); });
    } else if (ordre === 'valeur') items.sort(parValeur);
    else if (ordre === 'cle') items.sort(function (a, b) { return a.cle.localeCompare(b.cle, undefined, { numeric: true }); });
    else if (ordre === 'libelle') items.sort(function (a, b) { return a.libelle.localeCompare(b.libelle, undefined, { numeric: true }); });
    // « Top N » : les N plus fortes valeurs restent (dans l'ordre d'affichage), le reste est regroupé en dernier (ou écarté : autres = false).
    if (dim.top > 0 && items.length > dim.top) {
      var garde = new Set(items.slice().sort(parValeur).slice(0, dim.top));
      var reste = items.filter(function (i) { return !garde.has(i); });
      items = items.filter(function (i) { return garde.has(i); });
      if (dim.autres !== false && reste.length) {
        items.push(finir({ cle: CLE_AUTRES, estAutres: true, libelle: typeof dim.autres === 'string' ? dim.autres : C.T('autres'),
          lignes: lignesDe(reste) }));
      }
    }
    // Mesure dédoublonnée : nombre de clés (ménages…) présentes dans PLUSIEURS cases (catégorie × série). 0 → les valeurs
    // s'additionnent (ex. ménages par taille de ménage) ; > 0 → un même ménage compte dans plusieurs barres ou segments (ex. ménages
    // par nationalité de leurs membres), le total et les parts seraient faux.
    var cu = cleUnique(mesure);
    if (cu != null) {
      var lireK = lecteur(cu), ou = new Map(), n = 0;
      items.forEach(function (it) {
        it.lignes.forEach(function (r) {
          var k = lireK(r); if (estVide(k)) return;
          var sk = S ? serieDe(r) : ''; if (sk == null) return;
          var cel = it.cle + SEP + sk, deja = ou.get(k = String(k));
          if (deja === undefined) ou.set(k, cel); else if (deja !== true && deja !== cel) { ou.set(k, true); n++; }
        });
      });
      items.doublons = n;
    }
    return items;
  }

  // Sankey : une colonne par dimension ; une ligne ne compte que si elle a une valeur retenue à CHAQUE niveau.
  function preparerSankey(lignes, cfg, C) {
    // Poids d'une ligne dans les flux : 1 (nombre de lignes) ou la valeur de la colonne (somme, cellule vide ou illisible = 0).
    // Toute autre mesure est REFUSÉE en amont (bloc : message « sankeyMesure ») : elle ne serait pas appliquée aux flux.
    var m = cfg.mesure || { type: 'compte' }, lireM = lecteur(m.champ);
    var poids = m.type === 'somme' ? function (r) { return num(lireM(r)) || 0; } : function () { return 1; };
    var niv = (cfg.niveaux || []).map(function (dim) {
      var items = agreger(lignes, { dimension: dim }, C), idx = new Map();
      items.forEach(function (it) { it.lignes.forEach(function (r) { idx.set(r, it.cle); }); });
      return { dim: dim, items: items, idx: idx };
    });
    var gardees = (lignes || []).filter(function (r) { return niv.every(function (n) { return n.idx.has(r); }); });
    var colonnes = niv.map(function (n) {
      var comptes = dico();
      gardees.forEach(function (r) { var k = n.idx.get(r); comptes[k] = (comptes[k] || 0) + poids(r); });
      var libelles = dico(), couleurs = dico();
      n.items.forEach(function (it) { libelles[it.cle] = it.libelle; if (it.couleur) couleurs[it.cle] = it.couleur; });
      var ordre = n.items.map(function (it) { return it.cle; }).filter(function (k) { return comptes[k] > 0; });
      // ordre par défaut (valeur décroissante) : celui des lignes RETENUES, « Autres » restant en dernier
      if (!n.dim.ordre && !n.dim.classes) ordre.sort(function (a, b) { return (a === CLE_AUTRES) - (b === CLE_AUTRES) || comptes[b] - comptes[a]; });
      return { ordre: ordre,
        comptes: comptes, libelles: libelles, couleurs: couleurs, couleur: n.dim.couleur };
    });
    var flux = [];
    for (var i = 0; i + 1 < niv.length; i++) {
      var f = dico();
      for (var j = 0; j < gardees.length; j++) {
        var r = gardees[j], k = niv[i].idx.get(r) + SEP + niv[i + 1].idx.get(r);
        f[k] = (f[k] || 0) + poids(r);
      }
      flux.push(f);
    }
    return { colonnes: colonnes, flux: flux, total: gardees.reduce(function (t, r) { return t + poids(r); }, 0),
      negatif: gardees.some(function (r) { return poids(r) < 0; }) };
  }

  // ── Rendus (items préparés → HTML / SVG) ─────────────────────────────────────
  function htmlVide(o) { return '<div class="sk-vide">' + esc(o.T('aucun')) + '</div>'; }
  // Élément cliquable : bouton au clavier (Tab, Entrée / Espace) ; avec un détail, aria-expanded dit s'il est ouvert (cf. marquer()).
  function attrClic(o, it) { return o.clic ? ' data-sk-cle="' + esc(it.cle) + '" role="button" tabindex="0"'
    + (o.detail ? ' aria-expanded="false"' : '') : ''; }
  // Même clé, cliquable à la souris seulement (le clavier passe par la légende : un seul arrêt de tabulation par élément).
  function attrClicSouris(o, it) { return o.clic ? ' data-sk-cle="' + esc(it.cle) + '"' : ''; }
  function attrTip(txt) { return ' data-sk-tip="' + esc(txt) + '"'; }
  function couleurDe(it, i, o) { return it.couleur || o.palette[i % o.palette.length]; }
  // Texte d'infobulle d'un élément : « libellé : valeur (part) — série A n / série B n » + lignes de mesures.
  function texteTip(it, total, o) {
    var s = it.libelle + ' : ' + o.fmtV(it.valeur) + (o.additif && total && !o.negatifs ? ' (' + pctTxt(it.valeur, total) + ')' : '');
    if (o.series && it.series) s += ' — ' + o.series.map(function (S) { return S.libelle + ' ' + o.fmtV(it.series[S.cle] || 0); }).join(' / ');
    return it.info ? s + '\n' + it.info : s;
  }
  function sommeItems(items) { return items.reduce(function (s, i) { return s + (i.valeur || 0); }, 0); }
  function htmlLegende(series, o, selection) {
    return '<div class="sk-legende' + (selection && selection.size ? ' sk-legende-filtree' : '') + '">' + series.map(function (S, k) {
      var lib = '<i aria-hidden="true" style="background:' + cssCouleur(S.couleur || o.palette[k % o.palette.length]) + '"></i>' + esc(S.libelle);
      return selection
        ? '<button type="button" class="sk-serie" data-sk-serie="' + k + '" aria-pressed="' + selection.has(S.cle) + '">' + lib + '</button>'
        : '<span>' + lib + '</span>';
    }).join('') + '</div>';
  }

  // Barres empilées à 100 % : part de chaque série dans le total de la catégorie (0 si la catégorie est vide).
  function partSerie(it, S) { return it.valeur ? (it.series[S.cle] || 0) / it.valeur * 100 : 0; }
  function pct1(p) { return (Math.round(p * 10) / 10).toString().replace('.', ',') + ' %'; }
  function texteTip100(it, o) {
    return it.libelle + ' : ' + o.fmtV(it.valeur) + ' — '
      + o.series.map(function (S) { return S.libelle + ' ' + pct1(partSerie(it, S)) + ' (' + o.fmtV(it.series[S.cle] || 0) + ')'; }).join(' / ')
      + (it.info ? '\n' + it.info : '');
  }
  function tipSegment(it, S, o) { return it.libelle + ' — ' + S.libelle + ' : ' + pct1(partSerie(it, S)) + ' (' + o.fmtV(it.series[S.cle] || 0)
    + ' sur ' + o.fmtV(it.valeur) + ')'; }
  function pileSignee(it, series) {
    var min = 0, max = 0;
    var segments = series.map(function (s) {
      var v = it.series[s.cle] || 0, base = v < 0 ? min : max, fin = base + v;
      if (v < 0) min = fin; else max = fin;
      return { debut: Math.min(base, fin), fin: Math.max(base, fin), valeur: v };
    });
    return { min: min, max: max, segments: segments };
  }
  function empilementNegatif(items, series) {
    return items.some(function (it) { return series.some(function (s) { return it.series[s.cle] < 0; }); });
  }

  // Barres horizontales — mode : 'simple' (une couleur), 'empilees' (une portion par série), 'empilees100' (portions en % de la
  // barre, qui vaut 100 %), 'cent' (part du total, en %).
  // Texte d'une barre en % selon o.affichage : 'part' → « 56% », 'nombre' → « 34 », 'nombre-part' → « 34 (56%) » (comme la
  // légende de l'anneau). La longueur de la barre montre toujours la part.
  function texteCent(it, part, o) {
    return o.affichage === 'nombre' ? o.fmt(it.valeur) : o.affichage === 'nombre-part' ? o.fmt(it.valeur) + ' (' + part + ')' : part;
  }
  // Échelle des barres en % (o.echelleBarres, option echelle) : 'total' (défaut, la piste vaut 100 % du total), 'max' (la plus forte part remplit la
  // piste) ou 'max-arrondi' (la piste va de 0 à la dizaine au-dessus de la plus forte part — 5 % sous 5 % —, borne écrite dessous).
  function borneCent(o, pmax) {
    if (o.echelleBarres === 'max') return pmax || 100;
    if (o.echelleBarres === 'max-arrondi') return !pmax ? 100 : pmax <= 5 ? 5 : Math.min(100, Math.ceil(pmax / 10 - 1e-9) * 10);
    return 100;
  }
  function htmlBarres(items, o, mode) {
    if (!items.length) return htmlVide(o);
    if (mode === 'simple' && items.some(function (i) { return i.valeur < 0; })) return htmlDivergentes(items, o);
    if (mode === 'empilees' && empilementNegatif(items, o.series)) return htmlDivergentes(items, o, o.series);
    var tot = sommeItems(items), max = maxListe(items.map(function (i) { return i.valeur || 0; })) || 1;
    var borne = mode === 'cent' ? borneCent(o, tot ? max / tot * 100 : 0) : 100, ech = 100 / borne;
    // lignes de référence (barres simples ou empilées) : l'échelle s'étend jusqu'à elles ; un trait vertical par piste
    var refs = mode === 'simple' || mode === 'empilees' ? resoudreRefs(o, 'y', items.map(function (i) { return i.valeur; }))
      .filter(function (f) { return (f.v != null ? f.v : f.a) >= 0; }) : [];
    if (refs.length) max = Math.max(max, maxListe(bornesRefs(refs)));
    var traitsRef = refs.map(function (f) {
      var pos = function (v) { return (Math.max(0, v) / max * 100).toFixed(2) + '%'; };
      return f.v != null ? '<span class="sk-ref-trait" style="left:' + pos(f.v) + (f.couleur ? ';border-color:' + cssCouleur(f.couleur) : '')
        + (f.style === 'plein' ? ';border-left-style:solid' : f.style === 'pointilles' ? ';border-left-style:dotted' : '') + '"></span>'
        : '<span class="sk-ref-bande" style="left:' + pos(f.de) + ';width:' + ((Math.max(0, f.a) - Math.max(0, f.de)) / max * 100).toFixed(2) + '%'
          + (f.couleur ? ';background:' + cssCouleur(f.couleur) : '') + '"></span>';
    }).join('');
    var rows = items.map(function (it, k) {
      var segs, val, tip = texteTip(it, tot, o);
      if (mode === 'empilees100') {
        segs = o.series.map(function (S, j) {
          var p = partSerie(it, S), coul = cssCouleur(S.couleur || o.palette[j % o.palette.length]); if (!p) return '';
          return '<div class="sk-barre sk-seg100" style="width:' + p.toFixed(2) + '%;background:' + coul + ';color:' + encreSur(coul) + ';border-radius:0"'
            + attrTip(tipSegment(it, S, o)) + '>' + (p >= 12 ? '<i class="sk-seg-cale"></i><span>' + Math.round(p) + ' %</span>' : '') + '</div>';
        }).join('');
        val = o.fmt(it.valeur); tip = texteTip100(it, o);
      } else if (mode === 'empilees') {
        segs = o.series.map(function (S, j) {
          return '<div class="sk-barre" style="width:' + ((it.series[S.cle] || 0) / max * 100).toFixed(1) + '%;background:'
            + cssCouleur(S.couleur || o.palette[j % o.palette.length]) + ';border-radius:0"></div>';
        }).join('');
        val = o.fmt(it.valeur);
      } else if (mode === 'cent') {
        var pct = tot ? it.valeur / tot * 100 : 0;
        // avec une série : la barre (part de la catégorie dans le total) se partage entre ses valeurs, chacune en % du total
        segs = o.series && it.series ? o.series.map(function (S, j) {
          var w = tot ? (it.series[S.cle] || 0) / tot * 100 : 0; if (!w) return '';
          return '<div class="sk-barre" style="width:' + (w * ech).toFixed(2) + '%;background:' + cssCouleur(S.couleur || o.palette[j % o.palette.length])
            + ';border-radius:0"'
            + attrTip(it.libelle + ' — ' + S.libelle + ' : ' + o.fmt(it.series[S.cle] || 0) + ' (' + pct1(w) + ' du total, ' + pct1(partSerie(it, S))
              + ' de « ' + it.libelle + ' »)') + '></div>';
        }).join('') : '<div class="sk-barre" style="width:' + (pct * ech).toFixed(1) + '%;background:' + cssCouleur(couleurDe(it, k, o)) + '"></div>';
        val = texteCent(it, pct.toFixed(0) + '%', o);
        tip = it.libelle + ' : ' + o.fmtV(it.valeur) + ' (' + pct.toFixed(1) + '%)' + (it.info ? '\n' + it.info : '');
      } else {
        segs = it.valeur == null ? '' : '<div class="sk-barre" style="width:' + (Math.max(0, it.valeur) / max * 100).toFixed(1) + '%;background:'
          + cssCouleur(it.couleur || o.couleur || o.palette[0]) + '"></div>';
        val = o.fmt(it.valeur);   // null → « — »
      }
      return '<div class="sk-ligne' + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, it) + attrTip(tip) + '>'
        + '<div class="sk-lbl">' + esc(it.libelle) + '</div><div class="sk-piste' + (refs.length ? ' sk-piste-ref' : '') + '">' + segs + traitsRef + '</div>'
        + '<div class="sk-val">' + esc(val) + '</div></div>';
    }).join('');
    // libellés des références au-dessus des pistes (texte lu une fois par les lecteurs d'écran)
    // (une rangée par libellé : ils ne se chevauchent jamais)
    if (refs.length) rows = '<div class="sk-ligne sk-ref-entete"><div class="sk-lbl"></div><div class="sk-ref-libs" style="height:' + (refs.length * 1.35).toFixed(2)
      + 'em">' + refs.map(function (f, k) {
        var v = f.v != null ? f.v : f.de, p = Math.max(0, v) / max * 100;
        return '<span class="sk-ref-lib" style="top:' + (k * 1.35).toFixed(2) + 'em;' + (p > 60 ? 'right:' + (100 - p).toFixed(2) : 'left:' + p.toFixed(2))
          + '%' + (f.couleur ? ';color:' + cssCouleur(f.couleur) : '') + '"' + attrTip(f.tip) + '>' + esc(f.lib) + '</span>';
      }).join('') + '</div><div class="sk-val"></div></div>' + rows;
    if (mode === 'cent' && o.echelleBarres === 'max-arrondi') rows += '<div class="sk-axe-barres" aria-hidden="true"><div class="sk-lbl"></div>'
      + '<div class="sk-axe-piste"><span>0%</span><span>' + borne + '%</span></div><div class="sk-val"></div></div>';
    // Grille (sk-barres-grille, CSS) : colonne des valeurs commune, à la largeur de la plus longue → toutes les pistes ont la même longueur.
    return ((mode === 'empilees' || mode === 'empilees100' || (mode === 'cent' && o.series)) && o.legende !== false ? htmlLegende(o.series, o) : '')
      + '<div class="sk-barres-grille">' + rows + '</div>';
  }

  // Les séries gardent leur couleur et s'empilent séparément de chaque côté de zéro.
  function htmlDivergentes(items, o, series) {
    var neg = 0, pos = 0;
    var piles = series ? items.map(function (it) { return pileSignee(it, series); }) : null;
    if (piles) piles.forEach(function (p) { neg = Math.min(neg, p.min); pos = Math.max(pos, p.max); });
    else items.forEach(function (i) { var v = i.valeur; if (v != null && v < neg) neg = v; if (v != null && v > pos) pos = v; });
    var etendue = (pos - neg) || 1, zero = -neg / etendue * 100;
    var oN = Object.assign({}, o, { negatifs: true });
    function segment(gauche, largeur, couleur, tip) {
      return '<div class="sk-barre" style="left:' + gauche.toFixed(1) + '%;width:' + largeur.toFixed(1) + '%;background:' + cssCouleur(couleur) + '"'
        + (tip ? attrTip(tip) : '') + '></div>';
    }
    return (series && o.legende !== false ? htmlLegende(series, o) : '') + '<div class="sk-divergentes">' + items.map(function (it, k) {
      var v = it.valeur, l = v == null ? 0 : Math.abs(v) / etendue * 100;
      var coul = v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : (it.couleur || o.couleur || o.palette[0]);
      var barres = piles ? piles[k].segments.map(function (s, j) {
        return s.valeur ? segment((s.debut - neg) / etendue * 100, (s.fin - s.debut) / etendue * 100, series[j].couleur || o.palette[j % o.palette.length],
          it.libelle + ' — ' + series[j].libelle + ' : ' + o.fmt(s.valeur)) : '';
      }).join('') : v == null ? '' : segment(v < 0 ? zero - l : zero, l, coul);
      return '<div class="sk-ligne' + (v < 0 ? ' sk-neg' : '') + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, it) + attrTip(texteTip(it, 0, oN)) + '>'
        + '<div class="sk-lbl">' + esc(it.libelle) + '</div><div class="sk-piste sk-piste-div">'
        + '<div class="sk-zero" style="left:' + zero.toFixed(1) + '%"></div>'
        + barres + '</div>'
        + '<div class="sk-val">' + esc(o.fmt(v)) + '</div></div>';
    }).join('') + '</div>';
  }

  // Pyramide : deux séries dos à dos (1re à gauche, 2e à droite), de la dernière classe (haut) à la première (bas).
  function htmlPyramide(items, o) {
    var S = o.series || [];
    if (S.length < 2 || !items.length) return htmlVide(o);
    var G = S[0], D = S[1], cg = G.couleur || o.palette[0], cd = D.couleur || o.palette[(o.palette === PALETTE ? 4 : 1) % o.palette.length];
    var v = function (it, s) { return (it.series && it.series[s.cle]) || 0; };
    var max = maxListe(items.map(function (d) { return Math.max(v(d, G), v(d, D)); })) || 1;
    var totG = items.reduce(function (s, d) { return s + v(d, G); }, 0), totD = items.reduce(function (s, d) { return s + v(d, D); }, 0);
    var mot = function (s, n) { return typeof s.unite === 'function' ? s.unite(n) : s.libelle; };
    var tete = function (s, n) { return typeof s.entete === 'function' ? s.entete(n, o.fmt(n)) : s.libelle + ' : ' + o.fmt(n); };
    var rows = items.slice().reverse().map(function (d) {
      var g = v(d, G), dr = v(d, D);
      // 2ᵉ côté : 5ᵉ couleur de la palette par défaut (rouge, contraste avec le bleu) ; 2ᵉ couleur d'une autre palette (la plus distincte).
    // Infobulle de la LIGNE (toucher hors des barres, focus clavier) : les chiffres de la tranche, puis l'indice (« Cliquer : … »).
      var tipLigne = d.libelle + ' : ' + o.fmt(g) + ' ' + mot(G, g) + ' · ' + o.fmt(dr) + ' ' + mot(D, dr) + ' (' + pctTxt(g + dr, totG + totD) + ')'
        + (d.info ? '\n' + d.info : '') + '\n' + o.indice;
      return '<div class="sk-pyr-ligne' + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, d) + (o.indice ? attrTip(tipLigne) : '') + '>'
        + '<div class="sk-pyr-g"><span class="sk-pyr-n" style="text-align:right">' + (g ? esc(o.fmt(g)) : '') + '</span>'
        + '<div class="sk-pyr-barre" style="width:' + (g / max * 100).toFixed(1) + '%;background:' + cssCouleur(cg) + '"'
        + attrTip(d.libelle + ' : ' + o.fmt(g) + ' ' + mot(G, g) + ' (' + pctTxt(g, totG + totD) + ')') + '></div></div>'
        + '<div class="sk-pyr-lbl"' + (o.indice ? '' : attrTip(texteTip(d, totG + totD, o))) + '>' + esc(d.libelle) + '</div>'
        + '<div class="sk-pyr-d"><div class="sk-pyr-barre" style="width:' + (dr / max * 100).toFixed(1) + '%;background:' + cssCouleur(cd) + '"'
        + attrTip(d.libelle + ' : ' + o.fmt(dr) + ' ' + mot(D, dr) + ' (' + pctTxt(dr, totG + totD) + ')') + '></div>'
        + '<span class="sk-pyr-n">' + (dr ? esc(o.fmt(dr)) : '') + '</span></div></div>';
    }).join('');
    return '<div class="sk-pyramide"><div class="sk-pyr-tete"><span style="color:' + cssCouleur(cg) + '">' + esc(tete(G, totG)) + '</span>'
      + '<span style="color:' + cssCouleur(cd) + '">' + esc(tete(D, totD)) + '</span></div>' + rows + '</div>';
  }

  // Anneau SVG : total au centre + légende (un clic sur un segment ou sa ligne de légende ouvre le détail).
  function htmlDonut(items, o) {
    var data = items.filter(function (i) { return i.valeur > 0; }), total = sommeItems(data);
    if (!total) return htmlVide(o);
    var cum = 0, segs = '', leg = '';
    data.forEach(function (it, k) {
      var pct = it.valeur / total * 100, col = couleurDe(it, k, o);
      var tip = it.libelle + ' : ' + o.fmtV(it.valeur) + ' (' + pct.toFixed(0) + '%)' + (it.info ? '\n' + it.info : '');
      segs += '<circle cx="21" cy="21" r="15.915" fill="none" stroke="' + cssCouleur(col) + '" stroke-width="6"' + (o.clic ? ' class="sk-clic"' : '')
        + ' stroke-dasharray="' + pct.toFixed(2) + ' ' + (100 - pct).toFixed(2) + '" stroke-dashoffset="' + (25 - cum).toFixed(2) + '"'
        + attrClicSouris(o, it) + attrTip(tip) + '></circle>';
      leg += '<div class="sk-leg-ligne' + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, it) + attrTip(tip) + '>'
        + '<i style="background:' + cssCouleur(col) + '"></i>' + esc(it.libelle) + ' — <b>' + esc(o.fmt(it.valeur)) + '</b> (' + pct.toFixed(0) + '%)</div>';
      cum += pct;
    });
    return '<div class="sk-donut"><svg viewBox="0 0 42 42" role="img" aria-label="' + esc(o.T('ariaDonut', { n: o.fmt(total) })) + '">' + segs
      + '<text x="21" y="20" text-anchor="middle" font-size="' + (String(o.fmt(total)).length > 5 ? 4.2 : 6)
        + '" font-weight="bold" fill="currentColor">' + esc(o.fmt(total)) + '</text>'
      + '<text x="21" y="26" text-anchor="middle" font-size="2.6" class="sk-svg-2">' + esc(o.unite || o.T('total')) + '</text></svg>'
      + '<div class="sk-leg">' + leg + '</div></div>';
  }

  // Treemap « squarified » (algorithme d'origine) : rectangles {x, y, w, h, d} dans un cadre W × H.
  function squarify(data, W, H) {
    var somme = data.reduce(function (s, d) { return s + d.valeur; }, 0);
    var rects = [], x = 0, y = 0, w = W, h = H, i = 0;
    var aire = function (v) { return v / somme * (W * H); };
    while (i < data.length) {
      var libre = Math.min(w, h), row = [], best = Infinity, rowSum = 0, j = i;
      while (j < data.length) {
        var test = row.concat(data[j]), ts = rowSum + data[j].valeur;
        var areas = test.map(function (d) { return aire(d.valeur); });
        var max = maxListe(areas), min = minListe(areas);
        var s2 = ts ? aire(ts) : 0;
        var ratio = Math.max((libre * libre * max) / (s2 * s2 || 1), (s2 * s2) / (libre * libre * min || 1));
        if (ratio <= best) { best = ratio; row = test; rowSum = ts; j++; } else break;
      }
      var cote = aire(rowSum) / libre, off = 0, horizontal = (w >= h);
      for (var k = 0; k < row.length; k++) {
        var len = aire(row[k].valeur) / cote;
        if (horizontal) rects.push({ x: x, y: y + off, w: cote, h: len, d: row[k], n: i + k });
        else rects.push({ x: x + off, y: y, w: len, h: cote, d: row[k], n: i + k });
        off += len;
      }
      if (horizontal) { x += cote; w -= cote; } else { y += cote; h -= cote; }
      i = j;
    }
    return rects;
  }
  function htmlTreemap(items, o) {
    var data = items.filter(function (i) { return i.valeur > 0; }).sort(function (a, b) { return b.valeur - a.valeur; });
    if (!data.length) return htmlVide(o);
    var e = o.echelle || 1, W = 100, H = (o.ratio || 56) * e, total = sommeItems(data);
    var svg = squarify(data, W, H).map(function (r) {
      var col = couleurDe(r.d, r.n, o),   // r.n : rang dans data (posé par squarify, sans recherche)
          ink = encreSur(cssCouleur(col));
      var inkStroke = ink === '#fff' ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.5)';
      var cx = (r.x + r.w / 2).toFixed(2), cy = r.y + r.h / 2;
      var name = String(r.d.libelle), num2 = String(o.fmt(r.d.valeur)), txt;
      // police adaptée à la tuile ; largeur de texte estimée ≈ 0,5·fs·nbCar
      var fs = Math.max(1.1 * e, Math.min(2.1 * e, Math.min(r.h * 0.3, r.w * 1.4 / Math.max(name.length, 4))));
      if ((name.length * fs * 0.5) <= r.w * 0.92 && r.h >= fs * 2.3) {   // nom + valeur (2 lignes)
        txt = '<text x="' + cx + '" y="' + (cy - fs * 0.45).toFixed(2) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink
          + '" font-size="' + fs.toFixed(2) + '">' + esc(name) + '</text>'
          + '<text x="' + cx + '" y="' + (cy + fs * 0.75).toFixed(2) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink
            + '" font-size="' + (fs * 0.85).toFixed(2) + '" opacity="0.9">(' + esc(num2) + ')</text>';
      } else {   // tuile trop petite : au moins la valeur (léger débordement accepté)
        var fsv = Math.max(1, Math.min(fs, r.w * 1.7 / num2.length));
        txt = '<text x="' + cx + '" y="' + cy.toFixed(2) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink + '" font-size="'
          + fsv.toFixed(2) + '" style="paint-order:stroke" stroke="' + inkStroke + '" stroke-width="0.15">' + esc(num2) + '</text>';
      }
      var tip = texteTip(r.d, total, o);
      return '<g' + (o.clic ? ' class="sk-clic"' : '') + attrClic(o, r.d) + attrTip(tip) + (o.clic ? ' aria-label="' + esc(tip) + '"' : '') + '>'
        + '<rect x="' + r.x.toFixed(2) + '" y="' + r.y.toFixed(2) + '" width="' + r.w.toFixed(2) + '" height="' + r.h.toFixed(2) + '" fill="'
          + cssCouleur(col) + '" class="sk-tuile"/>' + txt + '</g>';
    }).join('');
    // Tuiles cliquables : role="group" (sous role="img", les boutons seraient invisibles des lecteurs d'écran).
    return svgRacine('sk-svg sk-treemap', W, H, o.clic, o.T('ariaTreemap')) + svg + '</svg>';
  }

  // Sankey à N colonnes : nœuds empilés proportionnels, rubans de Bézier qui
  // consomment la hauteur de chaque nœud au fur et à mesure ; un ruban prend la couleur de son nœud de départ.
  function htmlSankey(d, o) {
    var cols = (d && d.colonnes) || [];
    if (cols.length < 2 || !cols[0].ordre.length) return htmlVide(o);
    var e = o.echelle || 1, f = Math.min(1, e), W = 100, H = (o.hauteur || 55) * e, GAP = 1.4 * f, NW = 3.2 * f, n = cols.length, FS = 2.1 * e;
    var colX = cols.map(function (c, i) { return 2 + i * (W - 4 - NW) / (n - 1); });
    var pos = cols.map(function (c) {
      var tot = c.ordre.reduce(function (s, k) { return s + c.comptes[k]; }, 0) || 1;
      var usable = H - (c.ordre.length - 1) * GAP, y = 0, p = dico();
      c.ordre.forEach(function (k) { var hh = c.comptes[k] / tot * usable; p[k] = { y: y, h: hh, count: c.comptes[k] }; y += hh + GAP; });
      return { p: p, tot: tot };
    });
    var coul = function (c, k, i) { return c.couleurs[k] || c.couleur || o.palette[i % o.palette.length]; };
    var flows = '';
    for (var i = 0; i + 1 < n; i++) {
      var A = cols[i], B = cols[i + 1], pa = pos[i].p, pb = pos[i + 1].p, usedA = dico(), usedB = dico();
      for (var a = 0; a < A.ordre.length; a++) {
        for (var b = 0; b < B.ordre.length; b++) {
          var ka = A.ordre[a], kb = B.ordre[b], v = d.flux[i][ka + SEP + kb];
          if (!v) continue;
          var ht = v / (pa[ka].count || 1) * pa[ka].h, y1 = pa[ka].y + (usedA[ka] || 0); usedA[ka] = (usedA[ka] || 0) + ht;
          var ht2 = v / (pb[kb].count || 1) * pb[kb].h, y2 = pb[kb].y + (usedB[kb] || 0); usedB[kb] = (usedB[kb] || 0) + ht2;
          var x1 = colX[i] + NW, x2 = colX[i + 1], xm = (x1 + x2) / 2;
          flows += '<path d="M' + x1 + ',' + y1 + ' C' + xm + ',' + y1 + ' ' + xm + ',' + y2 + ' ' + x2 + ',' + y2 + ' L' + x2 + ',' + (y2 + ht)
            + ' C' + xm + ',' + (y2 + ht) + ' ' + xm + ',' + (y1 + ht) + ' ' + x1 + ',' + (y1 + ht) + ' Z" fill="' + cssCouleur(coul(A, ka, a))
              + '" fill-opacity="0.35"'
            + (o.infobulleRubans === false
              ? '' : attrTip(A.libelles[ka] + ' → ' + B.libelles[kb] + ' : ' + o.fmtV(v) + ' (' + pctTxt(v, pos[i].tot) + ')')) + '/>';
        }
      }
    }
    var noeuds = cols.map(function (c, i) {
      // libellé à droite du nœud (dernière colonne : à gauche), avec un halo ; libelles: 'classique' = colonnes centrales centrées sur le nœud, sans halo
      var classique = o.libelles === 'classique';
      var ancre = i === n - 1 ? 'end' : (i === 0 || !classique ? 'start' : 'middle'), x = colX[i];
      var tx = ancre === 'end' ? x - 0.6 : (ancre === 'start' ? x + NW + 0.6 : x + NW / 2);
      return c.ordre.map(function (k, j) {
        var p = pos[i].p[k], tip = c.libelles[k] + ' : ' + o.fmt(p.count) + ' (' + pctTxt(p.count, pos[i].tot) + ')';
        return '<rect x="' + x.toFixed(2) + '" y="' + p.y.toFixed(2) + '" width="' + NW + '" height="' + Math.max(0.4, p.h).toFixed(2) + '" fill="'
          + cssCouleur(coul(c, k, j)) + '"'
          + attrTip(tip) + '></rect>'   // pas d'aria-label : muet sous role="img", la liste .sk-sr reprend l'infobulle
          + '<text x="' + tx.toFixed(2) + '" y="' + (p.y + p.h / 2).toFixed(2) + '" text-anchor="' + ancre
            + '" dominant-baseline="middle" font-size="' + FS.toFixed(2) + '" fill="currentColor"' + (classique ? '' : ' class="sk-sankey-txt"')
          + attrTip(tip) + '>' + esc(c.libelles[k]) + '</text>';
      }).join('');
    }).join('');
    return svgRacine('sk-svg', W, H, false, o.T('ariaSankey')) + flows + noeuds + '</svg>';
  }

  // ── Graphiques à AXES : lignes, aires, barres + ligne (« combine »), nuage de points ───────────────────────────────────
  // Repère en pixels (viewBox = largeur réelle du bloc) : texte net et lisible quelle que soit la taille. Axe des y « arrondi »
  // (pas de 1, 2 ou 5 × 10ⁿ) qui contient toujours 0 pour des barres ou des aires ; valeurs négatives sous l'axe zéro.
  function pasRond(brut) {
    brut = Math.abs(brut) || 1;   // écart attendu > 0 ; 0, NaN ou négatif ne cassent pas l'échelle
    var p = Math.pow(10, Math.floor(Math.log10(brut)));
    return [1, 2, 2.5, 5, 10].map(function (m) { return m * p; }).find(function (x) { return x >= brut; }) || 10 * p;
  }
  function echelleY(min, max, avecZero, n, axe) {
    if (avecZero) { min = Math.min(0, min); max = Math.max(0, max); }
    if (min === max) { min -= 1; max += 1; }
    var pas = pasRond((max - min) / (n || 5)), lo = Math.floor(min / pas) * pas, hi = Math.ceil(max / pas) * pas, ticks = [];
    for (var v = lo, k = 0; v <= hi + pas / 2 && k < 50; k++, v = lo + k * pas) ticks.push(Number(v.toFixed(10)));
    var auto = { min: lo, max: hi, ticks: ticks };
    var fixeMin = axe && Number.isFinite(axe.min), fixeMax = axe && Number.isFinite(axe.max);
    if (!fixeMin && !fixeMax) return auto;
    var bas = fixeMin ? axe.min : Math.min(lo, axe.max - pas), haut = fixeMax ? axe.max : Math.max(hi, axe.min + pas);
    if (!(haut > bas) || !Number.isFinite(haut - bas)) return auto;
    var pasFixe = pasRond((haut - bas) / Math.max(1, n || 5));
    var graduations = [bas], debut = Math.ceil(bas / pasFixe) * pasFixe, eps = pasFixe * 0.000001;
    for (var i = 0; i < 50 && debut + i * pasFixe < haut - eps; i++) {
      // graduation ronde trop près d'une borne fixe (19 et 20) : sautée, les deux textes se chevaucheraient
      var x = debut + i * pasFixe; if (x - bas > pasFixe * 0.4 && haut - x > pasFixe * 0.4) graduations.push(Number(x.toPrecision(14)));
    }
    graduations.push(haut);
    return { min: bas, max: haut, ticks: graduations, fixe: true };
  }

  function formatAxe(o, a, defaut) {
    if (!a || (a.unite == null && a.decimales == null && a.multiplicateur == null)) return defaut;
    return function (v) {
      if (v == null) return defaut(v);
      var n = v * (a.multiplicateur === 100 ? 100 : 1), d = a.decimales;
      return (Number.isInteger(d) && d >= 0 && d <= 6 ? o.fmtDec(n, d) : o.fmtNum(n)) + (a.unite ? ' ' + a.unite : '');
    };
  }

  // Axe temporel mensuel : réserver une place aux mois absents sans ajouter de données aux agrégats ni au détail.
  function moisAxes(items, axe) {
    if (!axe || axe.periode !== 'mois' || items.length < 2) return items;
    var mois = function (it) {
      var m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(it.cle);
      return m ? +m[1] * 12 + +m[2] - 1 : NaN;
    };
    var parMois = new Map(items.map(function (it) { return [mois(it), it]; }));
    if (parMois.has(NaN)) return items;
    var dates = Array.from(parMois.keys()).sort(function (a, b) { return a - b; }), n = dates[dates.length - 1] - dates[0] + 1;
    if (n > 2400) return items;   // périodes extrêmes : conserver le dessin catégoriel
    return Array.from({ length: n }, function (_, i) {
      var d = dates[0] + i, cle = String(Math.floor(d / 12)).padStart(4, '0') + '-' + String(d % 12 + 1).padStart(2, '0');
      return parMois.get(d) || { cle: cle, libelle: cle, lacune: true, valeur: null };
    });
  }

  // Données des graphiques à axes : catégories de l'axe x (dimension, triées par clé : mois, années, tranches…) et, par catégorie,
  // la mesure — par série (une courbe ou une couche par valeur de série ; valeur absente = trou, jamais 0) et la mesure de la ligne
  // d'un « combine ». Le nuage, lui, garde les lignes : un point par ligne (x, y numériques).
  function preparerAxes(lignes, cfg, C) {
    var dim = Object.assign({ ordre: cfg.dimension && cfg.dimension.classes ? 'classes' : 'cle' }, cfg.dimension || {});
    var items = agreger(lignes, { dimension: dim, mesure: cfg.mesure, infobulle: cfg.infobulle }, C);
    var S = listeSeries(cfg.series), serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var ligne = cfg.type === 'combine' ? cfg.mesureLigne || { type: 'compte' } : null;
    items.forEach(function (it) {
      if (S) {   // même affectation que les barres (« Autres » compris) ; une série sans ligne garde la valeur de calculer([]) (vide d'une courbe)
        var par = dico(); S.forEach(function (s) { par[s.cle] = []; });
        it.lignes.forEach(function (r) { var k = serieDe(r); if (k != null) par[k].push(r); });
        it.series = dico();
        S.forEach(function (s) { it.series[s.cle] = calculer(par[s.cle], cfg.mesure); });
        if (ligne) {
          it.series2 = dico();
          S.forEach(function (s) {
            var lignesSerie = par[s.cle];
            it.series2[s.cle] = lignesSerie.length ? calculer(lignesSerie, ligne) : null;
          });
        }
      }
      if (ligne) it.valeur2 = calculer(it.lignes, ligne);
    });
    // cumul (lignes, aires ; mesure additive, vérifiée par le bloc) : somme courante dans l'ordre de l'axe ; une valeur absente
    // compte pour 0 (la courbe reste au niveau atteint). La valeur propre au point reste dans it.increment (et it.seriesIncrement).
    if (cfg.cumul && (cfg.type === 'lignes' || cfg.type === 'aires')) {
      var s = 0, sS = dico();
      items.forEach(function (it) {
        it.increment = it.valeur; s += it.valeur == null ? 0 : it.valeur; it.valeur = s;
        if (it.series) {
          it.seriesIncrement = it.series; it.series = dico();
          Object.keys(it.seriesIncrement).forEach(function (k) {
            var v = it.seriesIncrement[k]; sS[k] = (sS[k] || 0) + (v == null ? 0 : v); it.series[k] = sS[k];
          });
        }
      });
    }
    return items;
  }
  // S (facultatif, nuage et bulles) : séries de la configuration ; la couleur suit alors la série, la dimension reste rappelée (p.d).
  function preparerNuage(lignes, cfg, C, filtrer, S) {
    var lx = lecteur((cfg.x || {}).champ), ly = lecteur((cfg.y || {}).champ), dim = cfg.dimension, lg = dim ? lecteur(dim.champ) : null;
    var serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var ln = cfg.etiquette && cfg.etiquette.champ ? lecteur(cfg.etiquette.champ) : null;   // nom de chaque point (ex. le pays)
    var lt = cfg.type === 'bulles' ? lecteur((cfg.taille || {}).champ) : null;
    var infos = cfg.type === 'nuage' && cfg.infobulle, pts = [];
    (lignes || []).forEach(function (r) {
      var x = num(lx(r)), y = num(ly(r)); if (x == null || y == null) return;
      var g = lg ? lg(r) : '', n = ln ? ln(r) : null;
      var t = lt ? num(lt(r)) : null; if (lt && t == null) return;
      var d = estVide(g) ? '' : String(g);
      var k = serieDe ? serieDe(r) : d; if (k == null) return;
      var p = { x: x, y: y, t: t, g: k, d: d, nom: estVide(n) ? '' : uneLigne(n) };
      if (infos) p.ligne = r;
      pts.push(p);
    });
    var lib = function (g) { var l = dim && typeof dim.libelle === 'function' ? dim.libelle(g) : null;
      return uneLigne(estVide(l) ? g : l) || C.T('vide'); };
    if (S) {
      var presentes = new Set(pts.map(function (p) { return p.g; }));
      var gs = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; })
        .filter(function (s) { return presentes.has(s.cle); });
      return finirNuage(pts, gs, cfg, filtrer, lib, C, true);
    }
    var cles = Array.from(new Set(pts.map(function (p) { return p.g; })));
    cles.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    var groupes = cles.map(function (g, k) {
      return { cle: g, libelle: lib(g), couleur: dim && propre(dim.couleurs, g) ? dim.couleurs[g] : C.palette[k % C.palette.length] };
    });
    return finirNuage(pts, groupes, cfg, filtrer, lib, C);
  }
  function finirNuage(pts, groupes, cfg, filtrer, lib, C, serie) {
    // Filtrer avant d'échantillonner, pour qu'une série rare reste sélectionnable et garde sa couleur.
    if (filtrer) pts = filtrer(groupes, pts, function (p) { return p.g; });
    var total = pts.length, max = cfg.maxPoints || 4000;
    if (total > max) { var pas = total / max, ech = []; for (var i = 0; i < max; i++) ech.push(pts[Math.floor(i * pas)]); pts = ech; }
    if (cfg.type === 'nuage' && cfg.infobulle && pts.length <= 1500) pts.forEach(function (p) {
      p.info = lignesInfo([p.ligne], cfg.infobulle, C); delete p.ligne;
    });
    return { points: pts, total: total, groupes: groupes, libDim: lib, serie: !!serie };
  }
  function txtX(x, y, t, ancre, cls) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + ancre + '" class="'
    + (cls || 'sk-axe-txt') + '">' + esc(t) + '</text>'; }
  // Cadre commun : marges, grille horizontale et graduations de l'axe des y (gauche ; droite pour la ligne d'un combine).
  function cadre(o, eG, eD, marges) {
    var W = Math.max(240, Math.round(o.largeur || 520)), H = o.hauteur || Math.round(Math.max(190, Math.min(320, W * 0.55)));
    var axes = o.axes || {}, titreG = (!marges || marges.titresY !== false) && (axes.y || {}).titre || '', titreD = eD ? (axes.yDroite || {}).titre || '' : '';
    var titreX = marges && marges.titreX && (axes.x || {}).titre || '';
    var fmtA = formatAxe(o, axes.y, function (v) { var s = o.fmt(v); return s.length > 9 ? String(Math.round(v)) : s; });
    // Axe de droite (ligne d'un combine) : au format de la ligne (pourcentage…), pas à celui des barres (euros…).
    var fmtD = formatAxe(o, axes.yDroite,
      o.fmtLigne ? function (v) { var s = o.fmtLigne(v); return s.length > 9 ? String(Math.round(v)) : s; }
        : function (v) { var s = o.fmt(v); return s.length > 9 ? String(Math.round(v)) : s; });
    var lg = Math.max.apply(null, eG.ticks.map(function (t) { return fmtA(t).length; })),
      ld = eD ? Math.max.apply(null, eD.ticks.map(function (t) { return fmtD(t).length; })) : 0;
    var m = { g: 10 + lg * 6.5, d: eD ? 10 + ld * 6.5 : 12,
      h: Math.max(titreG || titreD ? 24 : 10, (marges || {}).h || 10), b: ((marges || {}).b || 26) + (titreX ? 17 : 0) };
    m.g = Math.min(m.g, W / 3); m.d = Math.min(m.d, W / 3);
    var r = { W: W, H: H, x0: m.g, x1: W - m.d, y0: H - m.b, y1: m.h, fmtA: fmtA };
    r.y = function (v) { return r.y0 - (v - eG.min) / (eG.max - eG.min) * (r.y0 - r.y1); };
    r.yD = eD ? function (v) { return r.y0 - (v - eD.min) / (eD.max - eD.min) * (r.y0 - r.y1); } : null;
    var s = '';
    eG.ticks.forEach(function (t) { var y = r.y(t); s += '<line x1="' + r.x0 + '" x2="' + r.x1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1)
      + '" class="' + (t === 0 ? 'sk-axe-zero' : 'sk-grille') + '"/>'
      + txtX(r.x0 - 5, y + 3.5, fmtA(t), 'end'); });
    // axe de droite : si une borne est fixée, ses graduations ne tombent plus sur la grille de gauche → trait d'axe et repères
    var reperes = eD && (eG.fixe || eD.fixe);
    if (reperes) s += '<line x1="' + r.x1.toFixed(1) + '" x2="' + r.x1.toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0 + '" class="sk-axe-cote"/>';
    if (eD) eD.ticks.forEach(function (t) {
      if (reperes) s += '<line x1="' + r.x1.toFixed(1) + '" x2="' + (r.x1 + 4).toFixed(1) + '" y1="' + r.yD(t).toFixed(1) + '" y2="'
        + r.yD(t).toFixed(1) + '" class="sk-axe-cote"/>';
      s += txtX(r.x1 + (reperes ? 7 : 5), r.yD(t) + 3.5, fmtD(t), 'start', 'sk-axe-txt sk-axe-droit');
    });
    var limite = (r.x1 - r.x0) / (titreG && titreD ? 2 : 1);
    if (titreG) s += txtX(r.x0, 13, couper(titreG, limite), 'start', 'sk-axe-titre');
    if (titreD) s += txtX(r.x1, 13, couper(titreD, limite), 'end', 'sk-axe-titre');
    if (titreX) s += txtX((r.x0 + r.x1) / 2, H - 5, couper(titreX, limite), 'middle', 'sk-axe-titre');
    r.svg = s;
    return r;
  }
  // Libellés de l'axe x : un sur k pour qu'ils ne se chevauchent pas (≈ 7 px par caractère).
  function axeX(items, r, xc) {
    var larg = (r.x1 - r.x0) / Math.max(1, items.length), lmax = Math.max.apply(null, items.map(function (i) { return String(i.libelle).length; })) * 6.2 + 8;
    var k = Math.max(1, Math.ceil(lmax / larg)), s = '';
    items.forEach(function (it, i) { if (i % k === 0) s += txtX(xc(i), r.y0 + 16, it.libelle, 'middle'); });
    return s;
  }
  // Colonnes cliquables (détail au clic) et infobulle d'une catégorie : une bande invisible par catégorie, sur toute la hauteur.
  function bandes(items, r, xc, larg, o, tip) {
    return items.map(function (it, i) {
      if (it.lacune) return '';
      return '<rect x="' + (xc(i) - larg / 2).toFixed(1) + '" y="' + r.y1 + '" width="' + larg.toFixed(1) + '" height="' + (r.y0 - r.y1).toFixed(1)
        + '" class="sk-bande' + (o.clic ? ' sk-clic' : '') + '"'
        + attrClic(o, it) + attrTip(tip(it)) + (o.clic ? ' aria-label="' + esc(tip(it).split('\n')[0]) + '"' : '') + '/>';
    }).join('');
  }
  function chemin(pts) { var d = '', ouvert = false;
    pts.forEach(function (p) { if (!p) { ouvert = false; return; } d += (ouvert ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      ouvert = true; }); return d; }
  // Racine SVG commune : classes, repère en pixels, rôle (« group » si des éléments sont cliquables, sinon « img ») et nom accessible.
  // attrs (facultatif) : attributs ajoutés à la balise (ex. largeur et hauteur fixées du Gantt défilant), commençant par une espace.
  function svgRacine(classes, W, H, clic, aria, attrs) { return '<svg' + (attrs || '') + ' class="' + classes + '" viewBox="0 0 ' + W + ' ' + H + '" role="'
    + (clic ? 'group' : 'img') + '" aria-label="' + esc(aria) + '">'; }
  function svgAxes(r, corps, aria) { return svgRacine('sk-svg sk-axes', r.W, r.H, aria.clic, aria.label) + r.svg + corps + '</svg>'; }
  // Graduations verticales d'un axe x numérique (nuage, bulles) : grille, trait du zéro, valeur sous l'axe.
  function rognerTrace(trace, r, fixe) {
    if (!fixe) return trace;
    var w = r.x1 - r.x0, h = r.y0 - r.y1;
    return '<svg x="' + r.x0 + '" y="' + r.y1 + '" width="' + w + '" height="' + h + '" overflow="hidden"'
      + ' viewBox="' + [r.x0, r.y1, w, h].join(' ') + '">' + trace + '</svg>';
  }

  function dansEchelle(v, e) { return !e.fixe || (v >= e.min && v <= e.max); }
  function grilleX(ex, X, r, fmt) {
    return ex.ticks.map(function (t) { return '<line x1="' + X(t).toFixed(1) + '" x2="' + X(t).toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0
      + '" class="' + (t === 0 ? 'sk-axe-zero' : 'sk-grille') + '"/>'
      + txtX(X(t), r.y0 + 16, (fmt || r.fmtA)(t), 'middle'); }).join('');
  }

  // ── Lignes de référence et annotations ──
  // references: [{ valeur: n | 'moyenne' | 'mediane' | 'min' | 'max', libelle?, couleur?, style?: 'tirets' | 'plein' | 'pointilles',
  //   axe?: 'y' (défaut) | 'x' (nuage) | 'droite' (ligne d'un combine) } | { de, a, libelle?, couleur?, axe? } (zone)]
  // valeurs : celles que le graphique trace sur cet axe (moyenne, médiane… calculées sur elles). → [{ v | de, a, lib, tip, couleur, style }]
  var REF_CALCULS = { moyenne: 'refMoyenne', mediane: 'refMediane', min: 'refMin', max: 'refMax' };
  function resoudreRefs(o, axe, valeurs, fmt) {
    var l = Array.isArray(o.references) ? o.references : [], vs = valeurs.filter(function (v) { return typeof v === 'number' && isFinite(v); });
    fmt = fmt || o.fmt;
    return l.map(function (r) {
      if (!r || typeof r !== 'object' || (r.axe || 'y') !== axe) return null;
      var lib = typeof r.libelle === 'string' ? r.libelle : '', base = { couleur: r.couleur, style: r.style };
      if (num(r.de) != null && num(r.a) != null) {
        var de = Math.min(num(r.de), num(r.a)), a = Math.max(num(r.de), num(r.a)), txt = fmt(de) + ' – ' + fmt(a);
        return Object.assign(base, { de: de, a: a, lib: lib || txt, tip: o.T('refZone', { lib: lib || o.T('refZoneNom'), de: fmt(de), a: fmt(a) }) });
      }
      var v = num(r.valeur), cle = REF_CALCULS[r.valeur];
      if (cle) {
        if (!vs.length) return null;
        var t = vs.slice().sort(function (x, y) { return x - y; }), n = t.length;
        v = r.valeur === 'moyenne' ? t.reduce(function (s, x) { return s + x; }, 0) / n : r.valeur === 'min' ? t[0] : r.valeur === 'max' ? t[n - 1]
          : (n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2);
        lib = lib || o.T(cle);
      }
      if (v == null) return null;
      var txt2 = lib ? lib + ' : ' + fmt(v) : fmt(v);
      return Object.assign(base, { v: v, lib: txt2, tip: o.T('refTip', { lib: txt2 }) });
    }).filter(Boolean);
  }
  // nombres à faire entrer dans l'échelle (ligne ou zone visibles)
  function bornesRefs(refs) { return refs.reduce(function (l, r) { return l.concat(r.v != null ? [r.v] : [r.de, r.a]); }, []); }
  var REF_TIRETS = { plein: '', pointilles: '1.5 3', tirets: '6 4' };
  // libellé d'une référence, de sa couleur s'il en a une
  function txtRef(f, x, y, ancre) {
    var t = txtX(x, y, f.lib, ancre, 'sk-ref-txt');
    return f.couleur ? t.replace('<text ', '<text style="fill:' + cssCouleur(f.couleur) + '" ') : t;
  }
  function attrsRef(r) {
    var d = REF_TIRETS[r.style] != null ? REF_TIRETS[r.style] : REF_TIRETS.tirets;
    // couleur en style : la règle .sk-ref l'emporterait sur un attribut stroke
    return (r.couleur ? ' style="stroke:' + cssCouleur(r.couleur) + '"' : '') + ' stroke-dasharray="' + (d || 'none') + '"';
  }
  // Lignes horizontales (Y : valeur → y en pixels ; e : échelle, pour les bornes fixées) ; libellé au bout, au-dessus de la ligne.
  function svgRefsY(refs, r, Y, e, droite) {
    var s = '', dans = function (v) { return !e.fixe || (v >= e.min && v <= e.max); }, pris = [];
    // deux libellés à moins de 12 px l'un de l'autre : le second est décalé (au-dessus, sinon en dessous)
    var place = function (ty) {
      for (var k = 0; k < 6 && pris.some(function (p) { return Math.abs(p - ty) < 12; }); k++) ty = ty - 12 < r.y1 + 9 ? ty + 24 : ty - 12;
      pris.push(ty); return ty;
    };
    refs.forEach(function (f) {
      if (f.v == null) {   // zone
        var a = Math.max(Math.min(f.a, e.max), e.min), de = Math.max(Math.min(f.de, e.max), e.min), y1 = Y(a), y2 = Y(de);
        if (y2 - y1 < 0.5) return;
        s += '<rect x="' + r.x0.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + (r.x1 - r.x0).toFixed(1) + '" height="' + (y2 - y1).toFixed(1)
          + '" class="sk-ref-zone"' + (f.couleur ? ' style="fill:' + cssCouleur(f.couleur) + '"' : '') + attrTip(f.tip) + '/>'
          + txtRef(f, droite ? r.x0 + 4 : r.x1 - 4, place(y2 - y1 >= 16 ? y2 - 4 : y1 - 4), droite ? 'start' : 'end');
        return;
      }
      if (!dans(f.v)) return;
      var y = Y(f.v), ty = place(y - 4 < r.y1 + 9 ? y + 12 : y - 4);
      s += '<line x1="' + r.x0.toFixed(1) + '" x2="' + r.x1.toFixed(1) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="sk-ref"' + attrsRef(f)
        + attrTip(f.tip) + '/>' + txtRef(f, droite ? r.x0 + 4 : r.x1 - 4, ty, droite ? 'start' : 'end');
    });
    return s;
  }
  // Lignes verticales (axe x numérique d'un nuage)
  function svgRefsX(refs, r, X, e) {
    var s = '';
    refs.forEach(function (f) {
      if (f.v == null) {
        var de = X(Math.max(f.de, e.min)), a = X(Math.min(f.a, e.max));
        if (a - de < 0.5) return;
        s += '<rect x="' + de.toFixed(1) + '" y="' + r.y1 + '" width="' + (a - de).toFixed(1) + '" height="' + (r.y0 - r.y1).toFixed(1) + '" class="sk-ref-zone"'
          + (f.couleur ? ' style="fill:' + cssCouleur(f.couleur) + '"' : '') + attrTip(f.tip) + '/>' + txtRef(f, de + 4, r.y1 + 12, 'start');
        return;
      }
      if (f.v < e.min || f.v > e.max) return;
      var x = X(f.v), droite = x > (r.x0 + r.x1) / 2;
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0 + '" class="sk-ref"' + attrsRef(f) + attrTip(f.tip) + '/>'
        + txtRef(f, x + (droite ? -4 : 4), r.y1 + 12, droite ? 'end' : 'start');
    });
    return s;
  }
  // Annotations d'un axe de catégories : [{ cle, texte, couleur? }] → trait vertical sur la catégorie, texte en haut (décalé d'un
  // cran quand deux textes se suivent de près).
  function svgAnnotations(items, o, r, xc) {
    var l = Array.isArray(o.annotations) ? o.annotations : [], s = '', fins = [-Infinity, -Infinity, -Infinity];
    l.map(function (a) {
      if (!a || typeof a.texte !== 'string' || !a.texte || a.cle == null) return null;
      var i = items.findIndex(function (it) { return String(it.cle) === String(a.cle); });
      return i < 0 ? null : { a: a, i: i };
    }).filter(Boolean).sort(function (p, q) { return p.i - q.i; }).forEach(function (p) {
      var x = xc(p.i), droite = x > r.x0 + (r.x1 - r.x0) * 0.6, larg = Math.min(String(p.a.texte).length * 6.6, (r.x1 - r.x0) * 0.6);
      // étage (0 à 2) dont le texte précédent finit avant celui-ci ; sinon le moins encombré
      var deb = droite ? x - 3 - larg : x + 3, cran = fins.findIndex(function (f) { return f + 6 <= deb; });
      if (cran < 0) cran = fins.indexOf(minListe(fins));
      fins[cran] = droite ? x : x + 3 + larg;
      var y = r.y1 + 10 + cran * 13, coul = p.a.couleur ? ' style="stroke:' + cssCouleur(p.a.couleur) + '"' : '';
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (y + 3).toFixed(1) + '" y2="' + r.y0 + '" class="sk-annot"' + coul
        + attrTip(o.T('annotationTip', { cle: items[p.i].libelle, texte: p.a.texte })) + '/>'
        + txtX(x + (droite ? -3 : 3), y, couper(p.a.texte, (r.x1 - r.x0) * 0.6), droite ? 'end' : 'start', 'sk-annot-txt');
    });
    return s;
  }
  // Annotations d'un nuage : [{ x, y, texte }] → cercle autour du point, texte à côté
  function svgAnnotationsXY(o, r, X, Y, ex, ey) {
    var l = Array.isArray(o.annotations) ? o.annotations : [], s = '';
    l.forEach(function (a) {
      var x = a && num(a.x), y = a && num(a.y);
      if (x == null || y == null || typeof a.texte !== 'string' || !a.texte || x < ex.min || x > ex.max || y < ey.min || y > ey.max) return;
      var px = X(x), py = Y(y), droite = px > (r.x0 + r.x1) / 2;
      s += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="7" class="sk-annot-point"' + (a.couleur ? ' style="stroke:' + cssCouleur(a.couleur) + '"' : '')
        + attrTip(a.texte + ' (' + o.fmt(x) + ' ; ' + o.fmt(y) + ')') + '/>'
        + txtX(px + (droite ? -10 : 10), py + 4, couper(a.texte, (r.x1 - r.x0) * 0.45), droite ? 'end' : 'start', 'sk-annot-txt');
    });
    return s;
  }

  // Lignes (une courbe par série) et aires (une couche ; empilées avec des séries).
  function htmlCourbes(items, o, aires) {
    if (!items.length) return htmlVide(o);
    var axes = o.axes || {};
    items = moisAxes(items, axes.x);
    var S = o.series, empile = aires && S;
    var val = function (it, s) { return s ? it.series && it.series[s.cle] : it.valeur; };
    var cumul = items.map(function () { return 0; }), couches = (S || [null]).map(function (s) {
      return items.map(function (it, i) { if (it.lacune) return null; var v = val(it, s); if (v == null) return empile ? [cumul[i], cumul[i]] : null;
        var b = empile ? cumul[i] : 0; if (empile) cumul[i] += v; return [b, empile ? cumul[i] : v]; });
    });
    // Bornes de l'axe : les valeurs tracées ; la base (0 ou couche du dessous) ne compte que pour des aires — des lignes de 11 à 15 %
    // gardent un axe resserré au lieu d'être écrasées en haut d'un axe 0 – 15.
    var tout = []; couches.forEach(function (c) { c.forEach(function (p) { if (p) { tout.push(p[1]); if (aires) tout.push(p[0]); } }); });
    if (!tout.length) return htmlVide(o);
    var traces = []; couches.forEach(function (c) { c.forEach(function (p) { if (p) traces.push(p[1]); }); });
    var refs = resoudreRefs(o, 'y', empile ? cumul : traces, formatAxe(o, axes.y, o.fmt)), tb = tout.concat(bornesRefs(refs));
    var eG = echelleY(minListe(tb), maxListe(tb), aires, 5, axes.y), r = cadre(o, eG, null, { titreX: true });
    var n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var coul = function (k) { return S ? (S[k].couleur || o.palette[k % o.palette.length]) : (o.couleur || o.palette[0]); };
    var corps = '';
    couches.forEach(function (c, k) {
      var haut = c.map(function (p, i) { return p ? [xc(i), r.y(p[1])] : null; });
      if (aires) {   // aire : bord haut puis bord bas (axe zéro ou couche du dessous) en sens inverse, par tronçon sans trou
        var tron = [], cour = [];
        c.forEach(function (p, i) { if (p) cour.push(i); else if (cour.length) { tron.push(cour); cour = []; } }); if (cour.length) tron.push(cour);
        tron.forEach(function (t) {
          var d = chemin(t.map(function (i) { return [xc(i), r.y(c[i][1])]; }))
            + t.slice().reverse().map(function (i) { return 'L' + xc(i).toFixed(1) + ' ' + r.y(empile ? c[i][0] : 0).toFixed(1); }).join('') + 'Z';
          corps += '<path d="' + d + '" fill="' + cssCouleur(coul(k)) + '" fill-opacity="' + (empile ? 0.85 : 0.3) + '" stroke="none"/>';
        });
      }
      corps += '<path d="' + chemin(haut) + '" fill="none" stroke="' + cssCouleur(coul(k)) + '" stroke-width="2" stroke-linejoin="round"/>';
      if (!aires || n <= 40) haut.forEach(function (p) { if (p) corps += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="'
        + (n > 40 ? 1.5 : 2.8) + '" fill="' + cssCouleur(coul(k)) + '"/>'; });
    });
    var tip = function (it) {
      var s = it.libelle + (S ? '' : ' : ' + o.fmtV(it.valeur));
      if (S) s += S.map(function (se) { return '\n' + se.libelle + ' : ' + o.fmtV(it.series[se.cle]); }).join('')
        + (empile ? '\n' + o.T('total') + ' : ' + o.fmtV(S.reduce(function (t, se) { return t + (it.series[se.cle] || 0); }, 0)) : '');
      return it.info ? s + '\n' + it.info : s;
    };
    return (S && o.legende !== false ? htmlLegende(S, o) : '')
      + svgAxes(r, rognerTrace(corps, r, eG.fixe) + svgRefsY(refs, r, r.y, eG) + svgAnnotations(items, o, r, xc) + axeX(items, r, xc)
        + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T(aires ? 'ariaAires' : 'ariaLignes') });
  }

  // Barres VERTICALES (colonnes) — mêmes modes que htmlBarres : 'simple' (négatives sous l'axe zéro), 'empilees', 'cent' ; contigu :
  // histogramme (barres jointives ; axe x gradué aux BORNES des intervalles quand elles sont finies).
  function htmlColonnes(items, o, mode, contigu) {
    if (!items.length) return htmlVide(o);
    var tot = sommeItems(items), cent = mode === 'cent', c100 = mode === 'empilees100', S = mode === 'empilees' || c100 || (cent && !contigu) ? o.series : null;
    var haut = function (it) { return c100 ? (it.valeur ? 100 : 0) : cent ? (tot ? it.valeur / tot * 100 : 0) : it.valeur; };
    var part = function (it, s) { return c100 ? partSerie(it, s) : cent ? (tot ? (it.series[s.cle] || 0) / tot * 100 : 0) : (it.series[s.cle] || 0); };
    var piles = S && !c100 && !cent && empilementNegatif(items, S) ? items.map(function (it) { return pileSignee(it, S); }) : null;
    var vals = piles ? piles.flatMap(function (p) { return [p.min, p.max]; }) : items.map(haut).filter(function (v) { return v != null; }).concat([0]);
    var neg = !cent && minListe(vals) < 0, oN = neg ? Object.assign({}, o, { negatifs: true }) : o;
    var oA = cent || c100 ? Object.assign({}, o, { fmt: function (v) { return Math.round(v) + ' %'; } }) : o;
    var bornes = contigu && items.every(function (it) { return it.classe && isFinite(it.classe.min) && isFinite(it.classe.max); });
    // références : sur les valeurs des barres (hauteur totale d'une barre empilée) ; pas sur des barres en %
    var refs = cent || c100 ? [] : resoudreRefs(o, 'y', items.map(function (it) { return it.valeur; }), formatAxe(o, (o.axes || {}).y, o.fmt));
    vals = vals.concat(bornesRefs(refs));
    var eG = echelleY(minListe(vals), maxListe(vals), true, 5, (o.axes || {}).y);
    var r = cadre(oA, eG, null, { h: 16, b: 26 });
    var n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var bw = contigu ? larg : Math.max(2, Math.min(larg * 0.7, 64)), z = r.y(0), corps = '';
    var rect = function (x, y, h, coul) {
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.5, h).toFixed(1) + '"'
        + (contigu ? ' class="sk-col-contigu"' : (S ? '' : ' rx="2"')) + ' fill="' + cssCouleur(coul) + '"/>';
    };
    var etiquettes = items.every(function (it) { return String(o.fmt(it.valeur)).length * 6.2 + 4 <= larg; });
    items.forEach(function (it, i) {
      var x = xc(i) - bw / 2, v = haut(it);
      if (v == null) return;
      if (piles) {
        piles[i].segments.forEach(function (s, j) {
          if (s.valeur) corps += rect(x, r.y(s.fin), r.y(s.debut) - r.y(s.fin), S[j].couleur || o.palette[j % o.palette.length]);
        });
      } else if (S) {
        var cum = 0;
        S.forEach(function (s, j) {
          var w = part(it, s); if (!w) return;
          var y1 = r.y(cum + w), h = r.y(cum) - y1, coul = s.couleur || o.palette[j % o.palette.length];
          corps += rect(x, y1, h, coul);
          if (c100 && h >= 14 && bw >= 30) corps += '<text x="' + xc(i).toFixed(1) + '" y="' + (y1 + h / 2 + 3.5).toFixed(1)
            + '" text-anchor="middle" class="sk-seg-txt" fill="' + encreSur(cssCouleur(coul)) + '">' + Math.round(w) + ' %</text>';
          cum += w;
        });
      } else {
        var y = r.y(v), coul = v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : cent ? couleurDe(it, i, o) : (it.couleur || o.couleur || o.palette[0]);
        corps += rect(x, Math.min(y, z), Math.abs(z - y), coul);
      }
      var bord = piles ? (v < 0 ? piles[i].min : piles[i].max) : v;
      if (etiquettes && !c100) corps += txtX(xc(i), r.y(bord) + (v < 0 ? 12 : -4), cent ? texteCent(it, Math.round(v) + ' %', o) : o.fmt(it.valeur), 'middle',
        'sk-axe-txt sk-col-val');
    });
    var axe = '';
    if (bornes) {   // graduations aux bornes : 0, 10, 20… (un libellé sur k pour qu'ils ne se chevauchent pas)
      var f = function (x) { try { return x.toLocaleString(o.langue || 'fr', { maximumFractionDigits: 6 }); } catch (e) { return String(x); } };
      var ed = items.map(function (it) { return it.classe.min; }).concat([items[n - 1].classe.max]);
      var lmax = maxListe(ed.map(function (x) { return f(x).length; })) * 6.2 + 8, k = Math.max(1, Math.ceil(lmax / larg));
      ed.forEach(function (x, i) { if (i % k === 0 || i === n) axe += '<line x1="' + (r.x0 + larg * i).toFixed(1) + '" x2="'
        + (r.x0 + larg * i).toFixed(1) + '" y1="' + r.y0 + '" y2="' + (r.y0 + 4) + '" class="sk-axe-zero"/>'
        + (i % k === 0 ? txtX(r.x0 + larg * i, r.y0 + 16, f(x), 'middle') : ''); });
    } else axe = axeX(items, r, xc);
    var tip = function (it) {
      if (c100) return texteTip100(it, o);
      if (cent) { var p = tot ? it.valeur / tot * 100 : 0; return it.libelle + ' : ' + o.fmtV(it.valeur) + ' (' + p.toFixed(1) + '%)'
        + (it.info ? '\n' + it.info : ''); }
      return texteTip(it, tot, oN);
    };
    return (S && o.legende !== false ? htmlLegende(S, o) : '')
      + svgAxes(r, rognerTrace(corps, r, eG.fixe) + svgRefsY(refs, r, r.y, eG) + (contigu ? '' : svgAnnotations(items, o, r, xc)) + axe
        + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T(contigu ? 'ariaHistogramme' : 'ariaColonnes') });
  }

  // Barres groupées (axe de gauche) et une courbe par série (axe de droite).
  function htmlCombine(items, o) {
    if (!items.length) return htmlVide(o);
    var axes = o.axes || {};
    items = moisAxes(items, axes.x);
    var S = o.series, cb = o.couleur || o.palette[0], cl = o.couleurLigne || o.palette[2 % o.palette.length];
    var traces = (S || [null]).map(function (s, j) {
      return {
        couleur: s ? s.couleur || o.palette[j % o.palette.length] : cl,
        barres: items.map(function (it) { return s ? it.series && it.series[s.cle] : it.valeur; }),
        ligne: items.map(function (it) { return s ? it.series2 && it.series2[s.cle] : it.valeur2; }),
      };
    });
    var vb = traces.flatMap(function (t) { return t.barres; }).filter(function (v) { return v != null; }).concat([0]);
    var vl = traces.flatMap(function (t) { return t.ligne; }).filter(function (v) { return v != null; });
    var fB0 = formatAxe(o, axes.y, o.fmt), fL0 = formatAxe(o, axes.yDroite, o.fmtLigne || o.fmt);
    var refsG = resoudreRefs(o, 'y', vb.slice(0, -1), fB0), refsD = vl.length ? resoudreRefs(Object.assign({}, o, { fmt: fL0 }), 'droite', vl, fL0) : [];
    vb = vb.concat(bornesRefs(refsG)); vl = vl.length ? vl.concat(bornesRefs(refsD)) : vl;
    var eG = echelleY(minListe(vb), maxListe(vb), true, 5, axes.y);
    var eD = vl.length ? echelleY(minListe(vl), maxListe(vl), false, eG.ticks.length - 1, axes.yDroite) : null;
    var r = cadre(o, eG, eD, { titreX: true }), n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var z = r.y(0), corps = '', pas = larg * 0.82 / Math.max(1, traces.length), bw = S ? pas * 0.9 : Math.max(2, larg * 0.62);
    traces.forEach(function (t, j) {
      t.barres.forEach(function (v, i) {
        if (v == null || (S && v === 0)) return;
        var y = r.y(v), x = xc(i) + (j - (traces.length - 1) / 2) * pas - bw / 2;
        var coul = S ? t.couleur : v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : cb;
        corps += '<rect x="' + x.toFixed(1) + '" y="' + Math.min(y, z).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="'
          + Math.max(0.5, Math.abs(z - y)).toFixed(1) + '" rx="2" fill="'
          + cssCouleur(coul) + '"' + (S ? ' fill-opacity="0.55"' : '') + '/>';
      });
    });
    if (eD) traces.forEach(function (t) {
      var pts = t.ligne.map(function (v, i) { return v == null ? null : [xc(i), r.yD(v)]; });
      if (!pts.some(Boolean)) return;
      corps += '<path d="' + chemin(pts) + '" fill="none" stroke="' + cssCouleur(t.couleur) + '" stroke-width="2.2" stroke-linejoin="round"/>';
      pts.forEach(function (p) { if (p) corps += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="'
        + (S && n * S.length > 120 ? 1.5 : 2.8) + '" fill="' + cssCouleur(t.couleur) + '"/>'; });
    });
    var fB = formatAxe(o, axes.y, o.fmtV);
    var fL = formatAxe(o, axes.yDroite, function (v) { return v == null || !o.fmtLigne ? o.fmt(v) : o.fmtLigne(v); });
    var tip = function (it) {
      var mesures = S ? o.libBarres + ' / ' + o.libLigne + '\n' + S.map(function (s) {
        return s.libelle + ' : ' + fB(it.series && it.series[s.cle]) + ' / ' + fL(it.series2 && it.series2[s.cle]);
      }).join('\n') : o.libBarres + ' : ' + fB(it.valeur) + '\n' + o.libLigne + ' : ' + fL(it.valeur2);
      return it.libelle + '\n' + mesures + (it.info ? '\n' + it.info : '');
    };
    var legende = o.legende === false ? '' : htmlLegende(S || [{ libelle: o.libBarres, couleur: cb }, { libelle: o.libLigne, couleur: cl }], o);
    return legende + (S ? '<p class="sk-note">← ' + esc(o.libBarres) + ' · ' + esc(o.libLigne) + ' →</p>' : '')
      + svgAxes(r, rognerTrace(corps, r, eG.fixe || (eD && eD.fixe)) + svgRefsY(refsG, r, r.y, eG) + (eD ? svgRefsY(refsD, r, r.yD, eD, true) : '')
        + svgAnnotations(items, o, r, xc) + axeX(items, r, xc) + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T('ariaCombine') });
  }

  // En-tête de l'infobulle d'un point (nuage, matrice) : son nom, puis sa catégorie (couleur) ; avec une série, la couleur suit la
  // série et la dimension reste rappelée.
  function entetePoint(p, d, o, lib) {
    if (!d.serie) return (p.nom ? p.nom + '\n' : '') + (p.g !== '' ? (p.nom ? o.libDim + ' : ' : '') + lib[p.g] + '\n' : '');
    var dl = p.d !== '' ? d.libDim(p.d) : '';
    return (p.nom || dl ? (p.nom || dl) + '\n' : '') + (p.nom && dl ? o.libDim + ' : ' + dl + '\n' : '') + o.libSerie + ' : ' + lib[p.g] + '\n';
  }
  // Nuage de points : x et y numériques ligne par ligne, couleur par catégorie (dimension, facultative) ; au-delà de maxPoints,
  // échantillon régulier, signalé sous le graphique.
  function htmlNuage(d, o) {
    var pts = d.points; if (!pts.length) return htmlVide(o);
    var axes = o.axes || {};
    var fmtX = formatAxe(o, axes.x, o.fmt), fmtY = formatAxe(o, axes.y, o.fmt);
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var refsX = resoudreRefs(o, 'x', xs, fmtX), refsY = resoudreRefs(o, 'y', ys, fmtY);
    xs = xs.concat(bornesRefs(refsX)); ys = ys.concat(bornesRefs(refsY));
    var ex = echelleY(minListe(xs), maxListe(xs), false, 6, axes.x);
    var eY = echelleY(minListe(ys), maxListe(ys), false, 5, axes.y);
    var libX = uneLigne((axes.x || {}).titre || o.libX), libY = uneLigne((axes.y || {}).titre || o.libY);
    var r = cadre(o, eY, null, { h: 22, b: 40, titresY: false }), X = function (v) { return r.x0 + (v - ex.min) / (ex.max - ex.min) * (r.x1 - r.x0); };
    var coul = dico(); d.groupes.forEach(function (g) { coul[g.cle] = g.couleur; });
    var lib = dico(); d.groupes.forEach(function (g) { lib[g.cle] = g.libelle; });
    var s = grilleX(ex, X, r, axes.x ? fmtX : null);
    var rp = pts.length > 1500 ? 1.8 : 3;
    // infobulle : nom du point, puis sa catégorie (couleur) ; avec une série, la couleur suit la série et la dimension reste rappelée
    var entete = function (p) { return entetePoint(p, d, o, lib); };
    pts.forEach(function (p) {
      if (!dansEchelle(p.x, ex) || !dansEchelle(p.y, eY)) return;
      var tip = entete(p) + libX + ' : ' + fmtX(p.x) + '\n' + libY + ' : ' + fmtY(p.y);
      if (p.info) tip += '\n' + p.info;
      s += '<circle cx="' + X(p.x).toFixed(1) + '" cy="' + r.y(p.y).toFixed(1) + '" r="' + rp + '" fill="' + cssCouleur(coul[p.g]) + '" fill-opacity="0.75"'
        + (pts.length <= 1500 ? attrTip(tip) : '') + '/>';
    });
    s += svgRefsY(refsY, r, r.y, eY) + svgRefsX(refsX, r, X, ex) + svgAnnotationsXY(o, r, X, r.y, ex, eY);
    // titres hors de la zone des points
    s += txtX(r.x1, r.y0 + 33, libX + ' →', 'end', 'sk-axe-titre') + txtX(r.x0, r.y1 - 9, '↑ ' + libY, 'start', 'sk-axe-titre');
    return (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + svgAxes(r, s, { clic: false, label: o.T('ariaNuage') })
      + (d.total > pts.length ? '<p class="sk-note">' + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total)))
        + '</p>' : '');
  }


  // Matrice de nuages (scatter plot matrix) : variables: [{ champ, libelle? } | 'champ', …] (2 à 8 colonnes numériques). Hors
  // diagonale, le nuage de chaque paire (ligne i → axe y, colonne j → axe x) ; sur la diagonale, l'histogramme de la colonne (empilé
  // par catégorie). Couleur par dimension ou par série, comme le nuage ; légende cliquable ; au-delà de maxPoints (800), échantillon.
  var MATRICE_MAX = 8;
  function variablesMatrice(cfg) {
    return (Array.isArray(cfg.variables) ? cfg.variables : []).map(function (v) {
      var c = typeof v === 'string' ? { champ: v } : v;
      return c && (typeof c.champ === 'string' || typeof c.champ === 'function')
        ? { champ: c.champ, libelle: uneLigne(c.libelle || (typeof c.champ === 'string' ? c.champ : '')) } : null;
    }).filter(Boolean);
  }
  function preparerMatrice(lignes, cfg, C, filtrer, S) {
    var vars = variablesMatrice(cfg), lv = vars.map(function (v) { return lecteur(v.champ); });
    // Réutilise la préparation du nuage (groupes, couleurs, séries) : x = numéro de la ligne, d'où ses valeurs (null si illisible)
    var vals = [], gardees = (lignes || []).filter(function (r) {
      var v = lv.map(function (l) { return num(l(r)); });
      // une seule valeur lisible suffit pour l'histogramme de sa colonne ; chaque nuage n'en place que les lignes qui ont ses deux valeurs
      if (!v.some(function (x) { return x != null; })) return false;
      vals.push(v); return true;
    }), rang = new Map(gardees.map(function (r, i) { return [r, i]; }));
    var base = Object.assign({}, cfg, { type: 'matrice', x: { champ: function (r) { return rang.get(r); } }, y: { champ: function () { return 0; } },
      infobulle: null, maxPoints: Infinity });
    var d = preparerNuage(gardees, base, C, null, S);
    d.points.forEach(function (p) { p.v = vals[p.x]; });
    var pts = filtrer ? filtrer(d.groupes, d.points, function (p) { return p.g; }) : d.points;
    var echelles = vars.map(function (v, j) {
      var l = pts.map(function (p) { return p.v[j]; }).filter(function (x) { return x != null; });
      return l.length ? echelleY(minListe(l), maxListe(l), false, 3) : null;
    });
    // histogrammes sur TOUS les points (avant l'échantillon) : ~12 intervalles ronds par colonne, comptés par catégorie
    var histos = echelles.map(function (e, j) {
      if (!e) return null;
      var pas = pasRond((e.max - e.min) / 12), lo = Math.floor(e.min / pas) * pas, n = Math.max(1, Math.ceil((e.max - lo) / pas - 1e-9));
      var bins = []; for (var b = 0; b < n; b++) bins.push({ a: lo + b * pas, b: lo + (b + 1) * pas, n: 0, g: dico() });
      pts.forEach(function (p) {
        var x = p.v[j]; if (x == null) return;
        var i = Math.min(n - 1, Math.max(0, Math.floor((x - lo) / pas + 1e-9))), c = bins[i]; c.n++; c.g[p.g] = (c.g[p.g] || 0) + 1;
      });
      return bins;
    });
    // résumé accessible (indépendant des infobulles) : chaque colonne (n, min, médiane, max), chaque paire (corrélation de Pearson)
    var stats = vars.map(function (v, j) {
      var l = pts.map(function (p) { return p.v[j]; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
      var m = l.length, med = m ? (m % 2 ? l[(m - 1) / 2] : (l[m / 2 - 1] + l[m / 2]) / 2) : null;
      return { n: m, min: m ? l[0] : null, max: m ? l[m - 1] : null, med: med };
    }), paires = [];
    for (var a = 0; a < vars.length; a++) for (var b2 = a + 1; b2 < vars.length; b2++) paires.push(correlation(pts, a, b2));
    var total = pts.length, max = cfg.maxPoints || 800;
    if (total > max) { var pasE = total / max, ech = []; for (var i = 0; i < max; i++) ech.push(pts[Math.floor(i * pasE)]); pts = ech; }
    return { vars: vars, points: pts, total: total, groupes: d.groupes, libDim: d.libDim, serie: d.serie, echelles: echelles, histos: histos,
      stats: stats, paires: paires };
  }
  // Corrélation de Pearson des colonnes a et b sur les points qui ont les deux valeurs (null : moins de 3 paires ou colonne constante)
  function correlation(pts, a, b) {
    var xs = [], ys = [];
    pts.forEach(function (p) { if (p.v[a] != null && p.v[b] != null) { xs.push(p.v[a]); ys.push(p.v[b]); } });
    var n = xs.length, mx = 0, my = 0, sxy = 0, sxx = 0, syy = 0, k;
    if (n < 3) return { a: a, b: b, n: n, r: null };
    for (k = 0; k < n; k++) { mx += xs[k]; my += ys[k]; } mx /= n; my /= n;
    for (k = 0; k < n; k++) { var dx = xs[k] - mx, dy = ys[k] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return { a: a, b: b, n: n, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : null };
  }
  // → { html, tip(el) } : les infobulles des points sont écrites au survol (data-sk-tipf = « point,rangée,colonne »), quel que soit
  // leur nombre ; au-dessous d'une largeur minimale de case, la grille défile à l'horizontale dans la tuile.
  function htmlMatrice(d, o) {
    var n = d.vars.length, pts = d.points;
    if (!pts.length) return { html: htmlVide(o) };
    var W = Math.max(240, Math.round(o.largeur || 520)), ecart = n > 4 ? 6 : 10, CMIN = 48;
    // graduations courtes : 150 k, 2 M (cases étroites)
    var fmt = function (v) { var a = Math.abs(v); return a >= 1e6 ? o.fmtNum(v / 1e6) + ' M' : a >= 1e4 ? o.fmtNum(v / 1e3) + ' k' : o.fmtNum(v); };
    var lgT = Math.max.apply(null, d.echelles.map(function (e) { return e ? Math.max.apply(null, e.ticks.map(function (t) { return fmt(t).length; })) : 1; }));
    var mG = 20 + 8 + lgT * 6.2, mD = 10, mH = 6, mB = 16 + 18;
    // écran étroit : cases d'au moins CMIN px, la grille (plus large que la tuile) défile à l'horizontale
    var c = (W - mG - mD - ecart * (n - 1)) / n, defile = c < CMIN;
    if (defile) { c = CMIN; W = Math.ceil(mG + mD + n * c + ecart * (n - 1)); }
    var ch = o.hauteur ? Math.max(CMIN, (o.hauteur - mH - mB - ecart * (n - 1)) / n) : Math.min(c, 170);
    var H = Math.round(mH + mB + n * ch + ecart * (n - 1));
    var X0 = function (j) { return mG + j * (c + ecart); }, Y0 = function (i) { return mH + i * (ch + ecart); };
    var coul = dico(), lib = dico(); d.groupes.forEach(function (g) { coul[g.cle] = g.couleur; lib[g.cle] = g.libelle; });
    var rp = pts.length > 400 ? 1.6 : 2.3, s = '';
    var tip = function (el) {
      var k = String(el.getAttribute('data-sk-tipf') || '').split(',').map(Number), p = pts[k[0]];
      if (!p || !d.vars[k[1]] || !d.vars[k[2]]) return '';
      return entetePoint(p, d, o, lib) + d.vars[k[2]].libelle + ' : ' + fmt(p.v[k[2]]) + '\n' + d.vars[k[1]].libelle + ' : ' + fmt(p.v[k[1]]);
    };
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var x0 = X0(j), y0 = Y0(i), ex = d.echelles[j], ey = d.echelles[i];
      s += '<rect x="' + x0.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + c.toFixed(1) + '" height="' + ch.toFixed(1) + '" class="sk-mat-case"/>';
      if (!ex || !ey) continue;
      var X = function (v) { return x0 + (v - ex.min) / (ex.max - ex.min) * c; };
      var Y = function (v) { return y0 + ch - (v - ey.min) / (ey.max - ey.min) * ch; };
      ex.ticks.forEach(function (t) { s += '<line x1="' + X(t).toFixed(1) + '" x2="' + X(t).toFixed(1) + '" y1="' + y0.toFixed(1) + '" y2="'
        + (y0 + ch).toFixed(1) + '" class="sk-grille"/>'; });
      if (i !== j) ey.ticks.forEach(function (t) { s += '<line x1="' + x0.toFixed(1) + '" x2="' + (x0 + c).toFixed(1) + '" y1="' + Y(t).toFixed(1)
        + '" y2="' + Y(t).toFixed(1) + '" class="sk-grille"/>'; });
      if (i === j) {   // diagonale : histogramme de la colonne, barres empilées par catégorie (ordre de la légende)
        var bins = d.histos[j], hmax = Math.max.apply(null, bins.map(function (b) { return b.n; })) || 1, lv = d.vars[j].libelle;
        bins.forEach(function (b) {
          var xa = X(Math.max(b.a, ex.min)), xb = X(Math.min(b.b, ex.max)), w = Math.max(0.5, xb - xa - 1), haut = y0 + ch;
          var tip = lv + ' : ' + fmt(b.a) + ' – ' + fmt(b.b) + ' : ' + o.fmtNum(b.n);
          if (d.groupes.length > 1) d.groupes.forEach(function (g) { if (b.g[g.cle]) tip += '\n' + g.libelle + ' : ' + o.fmtNum(b.g[g.cle]); });
          d.groupes.forEach(function (g) {
            var k = b.g[g.cle] || 0; if (!k) return;
            var h = k / hmax * (ch - 6);
            s += '<rect x="' + xa.toFixed(1) + '" y="' + (haut - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1)
              + '" fill="' + cssCouleur(coul[g.cle]) + '" fill-opacity="0.8"/>';
            haut -= h;
          });
          if (b.n) s += '<rect x="' + xa.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + ch.toFixed(1)
            + '" class="sk-bande"' + attrTip(tip) + '/>';
        });
      } else {
        pts.forEach(function (p, k) {
          var vx = p.v[j], vy = p.v[i]; if (vx == null || vy == null) return;
          s += '<circle cx="' + X(vx).toFixed(1) + '" cy="' + Y(vy).toFixed(1) + '" r="' + rp + '" fill="' + cssCouleur(coul[p.g])
            + '" fill-opacity="0.7" data-sk-tipf="' + k + ',' + i + ',' + j + '"/>';
        });
      }
      // graduations : y à gauche de la 1ʳᵉ colonne (la diagonale garde l'échelle de sa rangée), x sous la dernière rangée
      // (la plus basse sautée hors dernière rangée : elle toucherait la plus haute de la rangée suivante)
      if (j === 0) ey.ticks.forEach(function (t, k) { if (k || i === n - 1) s += txtX(x0 - 4, Y(t) + 3.5, fmt(t), 'end'); });
      if (i === n - 1) {   // x : bords alignés sur la case ; une graduation qui toucherait la précédente est sautée
        var fin = -Infinity, dern = ex.ticks.length - 1;
        ex.ticks.forEach(function (t, k) {
          var txt = fmt(t), l = txt.length * 6.2, ancre = k === 0 ? 'start' : k === dern ? 'end' : 'middle';
          var g = ancre === 'start' ? X(t) : ancre === 'end' ? X(t) - l : X(t) - l / 2;
          if (g < fin + 5) return;
          s += txtX(X(t), y0 + ch + 13, txt, ancre); fin = g + l;
        });
      }
    }
    // noms des variables : sous les colonnes, et à gauche des rangées (texte vertical)
    d.vars.forEach(function (v, k) {
      s += txtX(X0(k) + c / 2, H - 4, couper(v.libelle, c), 'middle', 'sk-axe-titre');
      var yc = Y0(k) + ch / 2;
      s += '<text x="12" y="' + yc.toFixed(1) + '" transform="rotate(-90 12 ' + yc.toFixed(1) + ')" text-anchor="middle" class="sk-axe-titre">'
        + esc(couper(v.libelle, ch)) + '</text>';
    });
    var aria = o.T('ariaMatrice', { vars: d.vars.map(function (v) { return v.libelle; }).join(', ') });
    var svg = svgRacine('sk-svg sk-matrice', W, H, false, aria, defile ? ' width="' + W + '" height="' + H + '"' : '') + s + '</svg>';
    // résumé pour les lecteurs d'écran (sk-sr-fixe : gardé par alternatives()), sur toutes les lignes, échantillon ou non
    var fr = function (r) { return r == null ? '—' : o.fmtDec(r, 2); };
    var resume = '<div class="sk-sr sk-sr-fixe"><p>' + esc(o.T('matriceResume', { n: o.fmtNum(d.total) })) + '</p><ul>'
      + d.vars.map(function (v, j) { var st = d.stats[j]; return '<li>' + esc(o.T('matriceVariable', { v: v.libelle, n: o.fmtNum(st.n),
        min: st.n ? o.fmtNum(st.min) : '—', max: st.n ? o.fmtNum(st.max) : '—', med: st.n ? o.fmtNum(st.med) : '—' })) + '</li>'; }).join('')
      + d.paires.map(function (q) { return '<li>' + esc(o.T('matricePaire', { x: d.vars[q.a].libelle, y: d.vars[q.b].libelle, r: fr(q.r),
        n: o.fmtNum(q.n) })) + '</li>'; }).join('') + '</ul></div>';
    return { tip: tip, html: (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + (defile ? '<div class="sk-mat-fen" tabindex="0" role="region" aria-label="' + esc(o.T('matriceDefil')) + '">' + svg + '</div>' : svg)
      + resume
      + (d.total > pts.length ? '<p class="sk-note">' + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total)))
        + '</p>' : '') };
  }
  // ── Heatmap, bulles, carte ───────────────────────────────────────────────────────────────────────────────────────────
  // Échelle de couleur d'une valeur : intensité (opacité) de la couleur de base, de 0 au maximum ; valeurs de part et d'autre de 0
  // → divergente (négatives dans couleurNegative). Valeur absente : null (case ou zone neutre).
  function echelleCouleur(vals, o) {
    // Valeurs toutes positives : échelle du minimum au maximum (contraste maximal, ex. un chômage de 4 à 15 %) ; avec des négatives :
    // divergente autour de zéro (négatif → couleurNegative, positif → couleur de base).
    var v = vals.filter(function (x) { return x != null && isFinite(x); }), mn = v.length ? minListe(v) : 0, mx = v.length ? Math.max(0, maxListe(v)) : 0;
    var base = o.couleur || o.palette[0], neg = o.couleurNegative || 'var(--sk-negatif)', lo = mn > 0 && mn < mx ? mn : 0;
    mn = Math.min(mn, lo);
    // Texte clair (sk-fonce) sur une case assez foncée : intensité forte ET couleur foncée (encreSur, comme le treemap) — une
    // couleur de base claire (jaune…) garde le texte foncé. Couleur non hexadécimale (var(--…)) : supposée foncée.
    var claire = function (c) { return encreSur(cssCouleur(c)) !== '#fff'; }, baseClaire = claire(base), negClaire = claire(neg);
    var f = function (x) {
      if (x == null || !isFinite(x)) return null;
      var t = x < 0 ? (mn ? x / mn : 0) : (mx > lo ? (x - lo) / (mx - lo) : 1);
      return { fill: x < 0 ? neg : base, op: 0.12 + 0.88 * t, fonce: t > 0.42 && !(x < 0 ? negClaire : baseClaire) };
    };
    f.min = mn; f.max = mx; f.base = base; f.neg = neg; f.vide = !v.length;
    return f;
  }
  function htmlEchelle(ech, o, extra) {
    if (ech.vide) return '';
    var deg = (ech.min < 0 ? cssCouleur(ech.neg) + ' 0%, transparent 50%, ' : 'transparent 0%, ') + cssCouleur(ech.base) + ' 100%';
    return '<div class="sk-echelle"><span>' + esc(o.fmt(ech.min)) + '</span><i style="background:linear-gradient(90deg,' + deg + ')"></i><span>'
      + esc(o.fmt(ech.max)) + '</span>'
      + (extra || '') + '</div>';
  }
  function couper(t, px) { t = String(t); var n = Math.max(3, Math.floor(px / 6.4)); return t.length > n ? t.slice(0, n - 1) + '…' : t; }

  // Écran tactile (doigt) : true quand le pointeur principal est le doigt (pointer: coarse).
  function tactile() { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; }
  // Taille minimale d'une cible au doigt (WCAG 2.5.5) : hauteur d'une case de heatmap ou d'une rangée de Gantt cliquables.
  var CIBLE = 44;
  // Étiquettes de bulles posées APRÈS les bulles (jamais recouvertes) : à droite, à gauche, au-dessus ou au-dessous de la bulle,
  // ou en diagonale, à la première place qui ne touche ni une autre étiquette ni une autre bulle ; sans place libre, l'étiquette
  // est omise (le nom reste dans l'infobulle) plutôt que d'être écrite sur une bulle voisine.
  function etiquettes(W, H, xMin) {   // W, H : l'étiquette reste dans le dessin (jamais coupée au bord) ; xMin : ne pas couvrir l'axe y
    var bulles = [], demandes = [], dedans = function (b) { return !W || (b.x0 >= (xMin || 2) && b.x1 <= W - 2 && b.y0 >= 0 && b.y1 <= H); };
    // 3 px entre deux étiquettes : deux noms voisins ne se lisent pas comme un seul (« OmanBrunei »)
    var separees = function (b, a) { return b.x1 + 3 <= a.x0 || b.x0 >= a.x1 + 3 || b.y1 <= a.y0 || b.y0 >= a.y1; };
    // une bulle gêne si le rectangle coupe son cercle élargi (point du rectangle le plus proche du centre à moins du rayon + 4)
    // 4 px d'écart : une étiquette ne colle pas à la bulle voisine
    var horsBulle = function (b, c) { var dx = Math.max(b.x0 - c.x, 0, c.x - b.x1), dy = Math.max(b.y0 - c.y, 0, c.y - b.y1);
      return dx * dx + dy * dy >= (c.r + 4) * (c.r + 4); };
    return {
      ajouter: function (cx, cy, rr, txt) { bulles.push({ x: cx, y: cy, r: rr }); if (txt) demandes.push({ x: cx, y: cy, r: rr, t: txt }); },
      svg: function () {
        var poses = [], s = '';
        demandes.forEach(function (d, i) {
          var w = String(d.t).length * 6.6, h = 12, places = [[d.x + d.r + 3, d.y - h / 2, 'start'], [d.x - d.r - 3 - w, d.y - h / 2, 'end'],
            [d.x - w / 2, d.y - d.r - 2 - h, 'middle'], [d.x - w / 2, d.y + d.r + 2, 'middle'],
            [d.x + d.r * 0.7 + 2, d.y - d.r * 0.7 - h, 'start'], [d.x + d.r * 0.7 + 2, d.y + d.r * 0.7, 'start'],
            [d.x - d.r * 0.7 - 2 - w, d.y - d.r * 0.7 - h, 'end'],
              [d.x - d.r * 0.7 - 2 - w, d.y + d.r * 0.7, 'end']].map(function (p) { return { x0: p[0], y0: p[1], x1: p[0] + w, y1: p[1] + h, a: p[2] }; });
          var libre = function (b) { return dedans(b) && poses.every(function (a) { return separees(b, a); }); };
          var b = places.filter(function (p) { return libre(p) && bulles.every(function (c) { return (c.x === d.x && c.y === d.y) || horsBulle(p, c); }); })[0];
          // peu d'étiquettes (≤ 8), ou l'une des 5 plus grandes bulles (demandes rangées de la plus grande à la plus petite :
          // l'Inde au milieu d'un amas) : chacune compte, on accepte alors de couvrir une bulle voisine plutôt que de la taire
          if (!b && (demandes.length <= 8 || i < 5)) b = places.filter(libre)[0];
          if (!b) return;
          poses.push(b);
          s += txtX(b.a === 'start' ? b.x0 : b.a === 'end' ? b.x1 : d.x, b.y1 - 2.5, d.t, b.a, 'sk-axe-txt sk-bulle-txt');
        });
        return s;
      },
    };
  }
  // Heatmap : lignes = dimension, colonnes = config.colonnes (une dimension) ; une case par couple, colorée selon la mesure (toute
  // mesure : la couleur ne s'additionne pas). Ordre par défaut : par clé (mois, codes…) ou par tranches.
  function preparerHeatmap(lignes, cfg, C) {
    // Ordre par défaut : tranches, sinon clé (mois, années…) ; avec un « top N », les plus fortes valeurs de la MESURE d'abord.
    var mesure = cfg.mesure || { type: 'compte' };
    var dimDe = function (d) { d = d || {}; return Object.assign({ ordre: d.classes ? 'classes' : d.top ? 'valeur' : 'cle' }, d); };
    var L = agreger(lignes, { dimension: dimDe(cfg.dimension), mesure: mesure }, C), K = agreger(lignes, { dimension: dimDe(cfg.colonnes), mesure: mesure }, C);
    var idx = new Map(), cases = [];
    K.forEach(function (k) { k.lignes.forEach(function (r) { idx.set(r, k.cle); }); });
    L.forEach(function (l, i) {
      var par = dico(); K.forEach(function (k) { par[k.cle] = []; });
      l.lignes.forEach(function (r) { var k = idx.get(r); if (k != null) par[k].push(r); });
      K.forEach(function (k, j) {
        var ls = par[k.cle];
        cases.push({ cle: l.cle + SEP + k.cle, i: i, j: j, libelle: l.libelle + ' × ' + k.libelle, lignes: ls, valeur: calculer(ls, mesure),
          info: cfg.infobulle && ls.length ? lignesInfo(ls, cfg.infobulle, C) : '' });
      });
    });
    cases.rangs = L; cases.cols = K;
    return cases;
  }
  function htmlHeatmap(cases, o) {
    var L = cases.rangs, K = cases.cols;
    if (!L.length || !K.length) return htmlVide(o);
    var W = Math.max(240, Math.round(o.largeur || 520)), ech = echelleCouleur(cases.map(function (c) { return c.valeur; }), o);
    var lg = Math.min(W * 0.3, maxListe(L.map(function (l) { return String(l.libelle).length; })) * 6.4 + 10);
    // Libellés de colonnes trop larges : tournés de 45° (vers la droite : une marge à droite pour le dernier).
    var lk = maxListe(K.map(function (k) { return String(k.libelle).length; })) * 6.8, tourne = lk > (W - lg - 4) / K.length - 8;
    var cw = (W - lg - 4 - (tourne ? Math.min(110, lk) * 0.7 : 0)) / K.length;
    var ht = tourne ? Math.min(120, lk * 0.72 + 12) : 20,
      ch = Math.max(o.clic && tactile() ? CIBLE + 1.5 : tactile() ? 36 : 18, Math.min(34, cw * 0.62)), H = Math.round(ht + L.length * ch + 4);
    var s = '';
    K.forEach(function (k, j) {
      var x = lg + cw * (j + 0.5);
      s += tourne ? '<text x="' + x.toFixed(1) + '" y="' + (ht - 6) + '" transform="rotate(-45 ' + x.toFixed(1) + ' ' + (ht - 6)
        + ')" class="sk-axe-txt">' + esc(couper(k.libelle, 110 / 0.72)) + '</text>'
        : txtX(x, ht - 6, couper(k.libelle, cw), 'middle');
    });
    L.forEach(function (l, i) { s += txtX(lg - 6, ht + ch * (i + 0.5) + 3.5, couper(l.libelle, lg - 8), 'end'); });
    cases.forEach(function (c) {
      var x = lg + c.j * cw, y = ht + c.i * ch, e = ech(c.valeur), tip = c.libelle + ' : ' + o.fmtV(c.valeur) + (c.info ? '\n' + c.info : '');
      s += '<rect x="' + (x + 0.75).toFixed(1) + '" y="' + (y + 0.75).toFixed(1) + '" width="' + Math.max(1, cw - 1.5).toFixed(1) + '" height="'
        + (ch - 1.5).toFixed(1) + '" rx="2"'
        + ' class="sk-case' + (o.clic && c.lignes.length ? ' sk-clic' : '') + '"'
          + (e ? ' fill="' + cssCouleur(e.fill) + '" fill-opacity="' + e.op.toFixed(2) + '"' : '')
        + (c.lignes.length ? attrClic(o, c) : '') + attrTip(tip) + '/>';
      var t = c.valeur == null ? '' : String(o.fmt(c.valeur));
      if (t && t.length * 6.2 + 4 <= cw && ch >= 16) s += '<text x="' + (x + cw / 2).toFixed(1) + '" y="' + (y + ch / 2 + 3.5).toFixed(1)
        + '" text-anchor="middle" class="sk-case-txt' + (e && e.fonce ? ' sk-fonce' : '') + '">' + esc(t) + '</text>';
    });
    return svgRacine('sk-svg sk-heatmap', W, H, o.clic, o.T('ariaHeatmap')) + s + '</svg>' + htmlEchelle(ech, o);
  }

  // Bulles : nuage de points dont la SURFACE suit une 3ᵉ valeur. Une bulle par ligne (taille: { champ }) ou, avec regrouper: true,
  // une par catégorie de la dimension (x, y = moyennes ; taille = mesure du bloc ; cliquable pour le détail).
  // Avec des séries (S) : couleur et légende (cliquable) par série ; regroupées, une bulle par catégorie ET par série.
  function preparerBulles(lignes, cfg, C, filtrer, S) {
    if (cfg.regrouper && cfg.dimension && S) return bullesParSerie(lignes, cfg, C, filtrer, S);
    if (cfg.regrouper && cfg.dimension) {
      var items = agreger(lignes, { dimension: cfg.dimension, mesure: cfg.mesure, infobulle: cfg.infobulle }, C), pts = [];
      items.forEach(function (it, k) {
        var x = calculer(it.lignes, { type: 'moyenne', champ: (cfg.x || {}).champ }), y = calculer(it.lignes, { type: 'moyenne', champ: (cfg.y || {}).champ });
        if (x == null || y == null || it.valeur == null) return;
        pts.push({ x: x, y: y, t: it.valeur, item: it, libelle: it.libelle, couleur: it.couleur || C.palette[k % C.palette.length] });
      });
      return { points: pts, total: pts.length, groupes: [], items: items, regroupe: true };
    }
    var d = preparerNuage(lignes, cfg, C, filtrer, S), coul = dico();
    d.groupes.forEach(function (g) { coul[g.cle] = g; });
    if (S) {
      // couleur = série ; nom = etiquette, sinon la catégorie de la dimension ; l'infobulle rappelle la catégorie et la série
      d.points = d.points.map(function (p) {
        var dl = p.d !== '' ? d.libDim(p.d) : '';
        return { x: p.x, y: p.y, t: p.t, libelle: p.nom || dl, groupe: p.nom ? dl : '', serie: coul[p.g].libelle, couleur: coul[p.g].couleur };
      });
      d.noms = !!(cfg.etiquette && cfg.etiquette.champ);
      d.items = [];
      return d;
    }
    // libelle = nom du point (etiquette), sinon sa catégorie ; groupe = la catégorie (couleur), rappelée dans l'infobulle sous le nom
    d.points = d.points.map(function (p) {
      var g = p.g !== '' ? coul[p.g].libelle : '';
      return { x: p.x, y: p.y, t: p.t, libelle: p.nom || g, groupe: p.nom ? g : '', couleur: coul[p.g].couleur };
    });
    d.noms = !!(cfg.etiquette && cfg.etiquette.champ);
    d.items = [];
    return d;
  }
  function bullesParSerie(lignes, cfg, C, filtrer, S) {
    var serieDe = affecteurSeries(cfg.series, S), mesure = cfg.mesure || { type: 'compte' };
    var groupes = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; });
    var items = agreger(lignes, { dimension: cfg.dimension, mesure: mesure }, C), pts = [], sub = [], vues = new Set();
    var moy = function (ls, champ) { return calculer(ls, { type: 'moyenne', champ: champ }); };
    items.forEach(function (it) {
      var par = dico(); groupes.forEach(function (g) { par[g.cle] = []; });
      it.lignes.forEach(function (r) { var k = serieDe(r); if (k != null) par[k].push(r); });
      groupes.forEach(function (g) {
        var ls = par[g.cle]; if (!ls.length) return;
        var x = moy(ls, (cfg.x || {}).champ), y = moy(ls, (cfg.y || {}).champ), t = calculer(ls, mesure);
        if (x == null || y == null || t == null) return;
        var item = { cle: it.cle + SEP + g.cle, libelle: it.libelle + ' × ' + g.libelle, valeur: t, lignes: ls, couleur: g.couleur };
        if (cfg.infobulle) item.info = lignesInfo(ls, cfg.infobulle, C);
        vues.add(g.cle);
        sub.push(item);
        pts.push({ x: x, y: y, t: t, item: item, libelle: it.libelle, serie: g.libelle, couleur: g.couleur, g: g.cle });
      });
    });
    groupes = groupes.filter(function (g) { return vues.has(g.cle); });
    if (filtrer) pts = filtrer(groupes, pts, function (p) { return p.g; });
    return { points: pts, total: pts.length, groupes: groupes, items: sub, regroupe: true };
  }
  function htmlBulles(d, o) {
    var pts = d.points; if (!pts.length) return htmlVide(o);
    var mt = maxListe(pts.map(function (p) { return Math.abs(p.t); })) || 1;
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    // Marge de 8 % autour des valeurs, sans passer sous zéro quand elles sont toutes positives (un PIB n'est jamais négatif).
    var pad = function (l) { var a = minListe(l), b = maxListe(l), m = (b - a || Math.abs(a) || 1) * 0.08;
      return [a >= 0 ? Math.max(0, a - m) : a - m, b + m]; };
    var axes = o.axes || {}, px = pad(xs), py = pad(ys);
    var ex = echelleY(px[0], px[1], false, 6, axes.x), eY = echelleY(py[0], py[1], false, 5, axes.y);
    var fmtX = formatAxe(o, axes.x, o.fmtNum), fmtY = formatAxe(o, axes.y, o.fmtNum);
    var libX = uneLigne((axes.x || {}).titre || o.libX), libY = uneLigne((axes.y || {}).titre || o.libY);
    // Axes x / y : moyennes de colonnes (chômage, revenu…) ; le format du bloc (format: 'entier', 'euros'…) ne vaut que pour la taille.
    var r = cadre(Object.assign({}, o, { fmt: o.fmtNum }), eY, null, { h: 22, b: 40, titresY: false }),
      X = function (v) { return r.x0 + (v - ex.min) / (ex.max - ex.min) * (r.x1 - r.x0); };
    // rayon de la plus grande bulle : plus petit quand les bulles sont nombreuses (moins de recouvrements)
    var nb = d.points.length, R = nb > 40 ? Math.max(6, Math.min(16, (r.x1 - r.x0) / 30)) : nb > 10
      ? Math.max(8, Math.min(26, (r.x1 - r.x0) / 20)) : Math.max(10, Math.min(36, (r.x1 - r.x0) / 14)),
        rayon = function (t) { return Math.max(2, Math.sqrt(Math.abs(t) / mt) * R); };
    var s = grilleX(ex, X, r, axes.x ? fmtX : null);
    // noms écrits quel que soit le nombre de bulles : posés de la plus grande à la plus petite, chacun seulement s'il a une place libre
    var etiq = d.regroupe || d.noms, eti = etiquettes(r.W, r.H, r.x0 + 2);
    pts.slice().sort(function (a, b) { return Math.abs(b.t) - Math.abs(a.t); }).forEach(function (p) {
      if (!dansEchelle(p.x, ex) || !dansEchelle(p.y, eY)) return;
      var cx = X(p.x), cy = r.y(p.y), rr = rayon(p.t), coul = p.t < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : p.couleur;
      var tip = (p.libelle ? p.libelle + '\n' : '') + (p.groupe ? o.libDim + ' : ' + p.groupe + '\n' : '')
        + (p.serie ? o.libSerie + ' : ' + p.serie + '\n' : '') + libX + ' : ' + fmtX(p.x) + '\n' + libY + ' : ' + fmtY(p.y) + '\n'
          + o.libT + ' : ' + o.fmt(p.t) + (p.item && p.item.info ? '\n' + p.item.info : '');
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + rr.toFixed(1) + '" fill="' + cssCouleur(coul)
        + '" fill-opacity="0.55" stroke="' + cssCouleur(coul) + '" stroke-width="1"'
        + (p.item && o.clic ? ' class="sk-clic"' + attrClic(o, p.item) : '') + (pts.length <= 1500 ? attrTip(tip) : '') + '/>';
      eti.ajouter(cx, cy, rr, etiq ? couper(p.libelle, 120) : '');
    });
    s += eti.svg();
    s += txtX(r.x1, r.y0 + 33, libX + ' →', 'end', 'sk-axe-titre') + txtX(r.x0, r.y1 - 9, '↑ ' + libY, 'start', 'sk-axe-titre');
    return (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + svgAxes(r, s, { clic: d.regroupe && o.clic, label: o.T('ariaBulles') })
      + '<p class="sk-note">' + esc(o.T('tailleBulles').replace('{t}', o.libT).replace('{max}', o.fmt(mt))) + '</p>'
      + (d.total > pts.length && !d.regroupe ? '<p class="sk-note">'
        + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total))) + '</p>' : '');
  }

  // Carte : fond = GeoJSON (FeatureCollection de polygones, projection de Mercator). Deux modes :
  //   choroplèthe — dimension dont les valeurs sont celles de la propriété `cleFond` des zones (ex. iso3 : BEL, FRA…) ; plusieurs
  //                 zones peuvent partager une valeur (provinces d'une même région) ; zone sans donnée en gris ;
  //   points      — lat / lon (colonnes) : une bulle par catégorie de la dimension (position moyenne) ou par ligne, surface = mesure.
  // cadrage : 'donnees' (zones renseignées ou points ; défaut) ou 'fond' (tout le fond) ; cadrageSans : clés des zones (cleFond) ou
  // des points (dimension) dessinées mais ignorées par le cadre (ex. ['RUS'] : l'Europe sans s'étirer jusqu'au Pacifique).
  function merc(lon, lat) { lat = Math.max(-85, Math.min(85, lat)); return [lon, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI]; }
  function anneaux(g) { return !g ? [] : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? [].concat.apply([], g.coordinates) : []; }
  // Contours PRINCIPAUX d'une zone, pour le cadrage : les polygones d'au moins 20 % de la surface du plus grand. Les îles et
  // territoires éloignés (Guyane pour la France, Svalbard, pointe de la Tchoukotka passée le 180ᵉ méridien…) n'étirent plus
  // le cadre jusqu'à l'autre bout du monde ; ils restent dessinés s'ils y tombent.
  function contoursPrincipaux(g) {
    var polys = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    var aire = function (a) { var s = 0;
      for (var i = 0, j = a.length - 1; i < a.length; j = i++) { var p = merc(a[i][0], a[i][1]), q = merc(a[j][0], a[j][1]);
        s += (q[0] + p[0]) * (q[1] - p[1]); } return Math.abs(s / 2); };
    var aires = polys.map(function (p) { return p[0] ? aire(p[0]) : 0; }), max = maxListe(aires) || 0;
    return polys.filter(function (p, k) { return aires[k] >= max * 0.2; }).map(function (p) { return p[0]; });
  }
  function preparerCarte(lignes, cfg, C) {
    var feats = (cfg.fond && cfg.fond.features) || [], mesure = cfg.mesure || { type: 'compte' };
    if (cfg.lat && cfg.lon) {
      var la = lecteur(cfg.lat.champ), lo = lecteur(cfg.lon.champ), pts = [], items;
      var pos = function (ls) { var a = calculer(ls, { type: 'moyenne', champ: la }), b = calculer(ls, { type: 'moyenne', champ: lo });
        return a == null || b == null ? null : [b, a]; };
      if (cfg.dimension) {
        items = agreger(lignes, { dimension: cfg.dimension, mesure: mesure, infobulle: cfg.infobulle }, C);
        items.forEach(function (it, k) { var p = pos(it.lignes);
          if (p && it.valeur != null) pts.push({ p: p, item: it, couleur: it.couleur || C.palette[k % C.palette.length] }); });
      } else {
        items = [];
        (lignes || []).forEach(function (r, k) { var p = pos([r]), v = calculer([r], mesure);
          if (p && v != null) pts.push({ p: p, item: { cle: String(k), libelle: '', valeur: v, lignes: [r] } }); });
      }
      return { feats: feats, points: pts, items: items, mode: 'points' };
    }
    var cle = cfg.cleFond || 'id', its = agreger(lignes, { dimension: cfg.dimension, mesure: mesure, infobulle: cfg.infobulle }, C), par = dico(),
      connues = dico();
    its.forEach(function (it) { par[it.cle] = it; });
    feats.forEach(function (f) { var v = f.properties && f.properties[cle]; if (v != null) connues[String(v)] = 1; });
    return { feats: feats, items: its, par: par, cle: cle, mode: 'zones', horsCarte: its.filter(function (it) { return !connues[it.cle]; }) };
  }
  function htmlCarte(d, o) {
    var choro = d.mode === 'zones', W = Math.max(240, Math.round(o.largeur || 520));
    // infobulle d'une zone ou d'une bulle : « Russie : 72 ans » (valeur suivie de mesure.unite) ; nom de la taille donné
    // (libelleTaille, taille.libelle) : « Inde », puis « Population (millions) : 1 449,8 » (unité omise si ce nom la contient)
    var valT = function (nom, v) {
      var u = o.unite && !(o.libTx && String(o.libT).indexOf(o.unite) >= 0) ? ' ' + o.unite : '';
      return o.libTx ? (nom ? nom + '\n' : '') + o.libT + ' : ' + o.fmt(v) + u : (nom ? nom + ' : ' : '') + o.fmt(v) + u;
    };
    var cleDe = function (f) { var v = f.properties && f.properties[d.cle]; return v == null ? null : String(v); };
    // Cadrage : étendue (en Mercator) des zones renseignées, des points, ou de tout le fond.
    var b = [Infinity, Infinity, -Infinity, -Infinity],
      etendre = function (p) { var m = merc(p[0], p[1]); b[0] = Math.min(b[0], m[0]); b[1] = Math.min(b[1], m[1]); b[2] = Math.max(b[2], m[0]);
        b[3] = Math.max(b[3], m[1]); };
    var parFond = o.cadrage === 'fond' || (!choro && !d.points.length), sans = dico(),
      cleZone = function (f) { var v = f.properties && f.properties[d.cle || o.cleFond || 'id']; return v == null ? null : String(v); };
    (o.cadrageSans || []).forEach(function (c) { sans[c] = 1; });
    var cadrer = function (exclure) {
      d.feats.forEach(function (f) {
        if (exclure && sans[cleZone(f)]) return;
        if (parFond) anneaux(f.geometry).forEach(function (a) { a.forEach(etendre); });
        else if (choro && d.par[cleDe(f)]) contoursPrincipaux(f.geometry).forEach(function (a) { a.forEach(etendre); });
      });
      if (!choro) d.points.forEach(function (p) { if (!(exclure && sans[p.item.cle])) etendre(p.p); });
    };
    cadrer(true);
    if (!isFinite(b[0])) cadrer(false);   // toutes les zones exclues du cadre : cadre ordinaire plutôt que rien
    if (!isFinite(b[0])) return htmlVide(o);
    // Points seuls (une commune, quelques villes proches) : au moins ~1,5° de longitude autour d'eux, pour voir le fond autour.
    if (!choro && !parFond) {
      var mini = merc(1.5, 0)[0] - merc(0, 0)[0], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
      if (b[2] - b[0] < mini) { b[0] = cx - mini / 2; b[2] = cx + mini / 2; }
      if (b[3] - b[1] < mini * 0.6) { b[1] = cy - mini * 0.3; b[3] = cy + mini * 0.3; }
    }
    var bw = b[2] - b[0] || 1, bh = b[3] - b[1] || 1; b[0] -= bw * 0.04; b[2] += bw * 0.04; b[1] -= bh * 0.04; b[3] += bh * 0.04; bw = b[2] - b[0];
      bh = b[3] - b[1];
    var H = Math.round(Math.max(W * 0.45, Math.min(W * 1.05, W * bh / bw))), k = Math.min(W / bw, H / bh), ox = (W - bw * k) / 2, oy = (H - bh * k) / 2;
    var P = function (p) { var m = merc(p[0], p[1]); return [ox + (m[0] - b[0]) * k, oy + (b[3] - m[1]) * k]; };
    var chemin = function (g) { return anneaux(g)
      .map(function (a) { return 'M' + a.map(function (p) { var q = P(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z'; }).join(''); };
    var ech = choro ? echelleCouleur(d.items.map(function (i) { return i.valeur; }), o) : null, vus = dico(), s = '';
    d.feats.forEach(function (f) {
      var c = cleDe(f), it = choro && c != null ? d.par[c] : null;
      if (choro && !it && o.sansDonnee === false) return;   // seulement les zones renseignées (ex. les pays du continent sélectionné)
      var e = it ? ech(it.valeur) : null, chm = chemin(f.geometry); if (!chm) return;
      var nom = uneLigne((f.properties && (f.properties.nom || f.properties.name)) || c || '');
      s += '<path d="' + chm + '" class="sk-zone' + (it ? ' sk-zone-ok' + (o.clic ? ' sk-clic' : '') : '') + '"'
        + (e ? ' fill="' + cssCouleur(e.fill) + '" fill-opacity="' + e.op.toFixed(2) + '"' : '')
        + (it ? (vus[c] ? attrClicSouris(o, it) : attrClic(o, it))
          + attrTip(valT(it.libelle, it.valeur) + (it.info ? '\n' + it.info : '')) : (choro && nom
            ? attrTip(nom + ' : ' + o.T('sansDonnee')) : '')) + '/>';
      if (it) vus[c] = 1;
    });
    if (!choro) {
      var mt = maxListe(d.points.map(function (p) { return Math.abs(p.item.valeur); })) || 1,
        R = d.points.length > 10 ? Math.max(6, Math.min(22, W / 26)) : Math.max(8, Math.min(30, W / 18)),
          etiq = d.items.length, eti = etiquettes(W, H);   // comme les bulles : tous les points, selon la place libre
      d.points.slice().sort(function (a, z) { return Math.abs(z.item.valeur) - Math.abs(a.item.valeur); }).forEach(function (p) {
        var q = P(p.p), it = p.item, rr = Math.max(2.5, Math.sqrt(Math.abs(it.valeur) / mt) * R),
          coul = it.valeur < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : (o.couleur || p.couleur || o.palette[0]);
        s += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + rr.toFixed(1) + '" fill="' + cssCouleur(coul)
          + '" fill-opacity="0.6" stroke="' + cssCouleur(coul) + '"'
          + (d.items.length && o.clic ? ' class="sk-clic"' + attrClic(o, it) : '')
            + attrTip(valT(it.libelle, it.valeur) + (it.info ? '\n' + it.info : '')) + '/>';
        eti.ajouter(q[0], q[1], rr, etiq ? couper(it.libelle, 110) : '');
      });
      s += eti.svg();
    }
    var hors = choro && d.horsCarte.length ? '<p class="sk-note">'
      + esc(o.T('horsCarte').replace('{n}', d.horsCarte.length)
        .replace('{liste}', d.horsCarte.slice(0, 5).map(function (i) { return i.libelle; }).join(', ') + (d.horsCarte.length > 5 ? '…' : ''))) + '</p>' : '';
    return svgRacine('sk-svg sk-carte', W, H, o.clic, o.T('ariaCarte')) + s + '</svg>'
      + (choro ? htmlEchelle(ech, o, o.sansDonnee === false ? '' : '<span class="sk-sans"><i></i>' + esc(o.T('sansDonnee'))
        + '</span>') : '<p class="sk-note">'
          + esc(o.T('tailleBulles').replace('{t}', o.libT)
            .replace('{max}', o.fmt(maxListe(d.points.map(function (p) { return Math.abs(p.item.valeur); })) || 0))) + '</p>') + hors;
  }

  var MODES_BARRES = { 'barres': 'simple', 'barres-empilees': 'empilees', 'barres-empilees100': 'empilees100', 'barres100': 'cent' };
  // ── Diagramme de Gantt ─────────────────────────────────────────────────────────────────────────────────────────────
  // Une barre par ligne (tâche) de debut à fin, sur un axe du temps ; une rangée par valeur de la dimension (une tâche peut avoir
  // plusieurs périodes). series : couleur et légende cliquable ; avancement : part réalisée (0–1 ou 0–100), plus foncée ;
  // aujourdhui : true ou une date → trait vertical. Lignes sans dates lisibles (ou fin avant début) : ignorées et signalées.
  var JOUR = 86400000;
  // Date d'une cellule → millisecondes UTC à minuit, ou null. fin = true : une période (« 2025-03 », « 2025 ») va jusqu'à son
  // dernier jour. Lu : « 2025-03-15 » (heure ignorée), « 15/03/2025 » (ou - .), « 2025-03 », une année seule, un objet Date,
  // un numéro de série Excel (20 000 à 100 000 : 1954 à 2173).
  function lireDate(v, fin) {
    var jour = function (a, m, d) { var t = Date.UTC(a, m - 1, d), x = new Date(t);
      return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : null; };
    if (v instanceof Date) return isNaN(v) ? null : Date.UTC(v.getFullYear(), v.getMonth(), v.getDate());
    if (typeof v === 'number') {
      if (!isFinite(v)) return null;
      if (Number.isInteger(v) && v >= 1000 && v <= 9999) return fin ? Date.UTC(v, 11, 31) : Date.UTC(v, 0, 1);
      if (v > 20000 && v < 100000) return Date.UTC(1899, 11, 30) + Math.floor(v) * JOUR;
      return null;
    }
    var t = String(v == null ? '' : v).trim(), x;
    if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(t))) return jour(+x[1], +x[2], +x[3]);
    if ((x = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) return jour(+x[3], +x[2], +x[1]);
    if ((x = /^(\d{4})-(\d{1,2})$/.exec(t))) return +x[2] >= 1 && +x[2] <= 12 ? (fin ? Date.UTC(+x[1], +x[2], 0) : Date.UTC(+x[1], +x[2] - 1, 1)) : null;
    if (/^\d{4}$/.test(t)) return lireDate(+t, fin);
    return null;
  }
  // Échelle de l'avancement d'une colonne : 100 dès qu'une valeur dépasse 1, sinon 1.
  function echelleAvancement(lignes, champ) {
    var la = lecteur(champ);
    return (lignes || []).some(function (r) { var n = num(la(r)); return n != null && n > 1; }) ? 100 : 1;
  }
  function preparerGantt(lignes, cfg, C, filtrer, S) {
    var dim = cfg.dimension || {}, lg = lecteur(dim.champ), ld = lecteur((cfg.debut || {}).champ), lf = lecteur((cfg.fin || {}).champ);
    var la = cfg.avancement && cfg.avancement.champ ? lecteur(cfg.avancement.champ) : null, serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var le = cfg.etiquette && cfg.etiquette.champ ? lecteur(cfg.etiquette.champ) : null;   // nom de chaque barre (ex. la tâche d'un responsable)
    var barres = [], ignorees = 0;
    // Échelle de l'avancement, pour TOUTE la colonne : avancement.sur (1 ou 100), sinon 100 dès qu'une valeur dépasse 1
    // (une tâche à 1 sur une colonne « sur 100 » vaut 1 %, pas 100 %). Dans un bloc, elle est fixée sur les lignes du premier
    // dessin (voir bloc) : un filtre (maj) ne la change pas.
    var sur = la ? (cfg.avancement.sur === 100 || cfg.avancement.sur === 1 ? cfg.avancement.sur : echelleAvancement(lignes, cfg.avancement.champ)) : 1;
    (lignes || []).forEach(function (r) {
      var a = lireDate(ld(r)), b = lireDate(lf(r), true);
      if (a == null || b == null || b < a) { ignorees++; return; }
      var k = serieDe ? serieDe(r) : ''; if (k == null) return;   // hors des séries : règle commune (« Autres » si prévu)
      var g = lg(r), av = la ? num(la(r)) : null;
      if (av != null) av = Math.max(0, Math.min(1, av / sur));
      var e = le ? le(r) : null;
      barres.push({ r: r, a: a, b: b, s: k, cle: estVide(g) ? '' : String(g), av: av, e: estVide(e) ? '' : uneLigne(e) });
    });
    var groupes = [];
    if (S) {
      var vues = new Set(barres.map(function (x) { return x.s; }));
      groupes = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; })
        .filter(function (g) { return vues.has(g.cle); });
      if (filtrer) barres = filtrer(groupes, barres, function (x) { return x.s; });
    }
    var lib = function (g) { var l = typeof dim.libelle === 'function' ? dim.libelle(g) : null; return uneLigne(estVide(l) ? g : l) || C.T('vide'); };
    var rangs = new Map();
    barres.forEach(function (x) { var g = rangs.get(x.cle); if (!g) rangs.set(x.cle, g = []); g.push(x); });
    var items = Array.from(rangs.keys()).map(function (cle) {
      var bs = rangs.get(cle), a = minListe(bs.map(function (x) { return x.a; })), b = maxListe(bs.map(function (x) { return x.b; }));
      return { cle: cle, libelle: lib(cle), lignes: bs.map(function (x) { return x.r; }), barres: bs, debut: a, fin: b,
        valeur: Math.round((b - a) / JOUR) + 1 };
    });
    var o = dim.ordre;
    items.sort(Array.isArray(o) ? function (x, y) { var i = o.indexOf(x.cle), j = o.indexOf(y.cle); return (i < 0 ? 1e9 : i) - (j < 0 ? 1e9 : j); }
      : o === 'libelle' || o === 'cle' ? function (x, y) { return String(x[o]).localeCompare(String(y[o]), undefined, { numeric: true }); }
      : typeof o === 'function' ? o
      : function (x, y) { return x.debut - y.debut || x.fin - y.fin || x.libelle.localeCompare(y.libelle); });   // défaut : par date de début
    return { items: items, groupes: groupes, ignorees: ignorees };
  }
  // Graduations de l'axe du temps : jours, semaines (lundis), mois, trimestres, semestres ou années. On garde la plus fine
  // dont les libellés tiennent (largeur estimée de chacun) : tous, sinon un sur deux (graduations gardées) ; pour les mois,
  // l'année dans le libellé (« janv. 2027 »), sinon sur une ligne au-dessus (an). Un libellé qui dépasserait le bord droit
  // est retiré (la graduation reste). Rendu : [{ t, lib, an? }] (lib vide : graduation sans libellé).
  function ticksTemps(t0, t1, px, langue) {
    var d = function (t, opt) { try { return new Date(t).toLocaleDateString(langue, Object.assign({ timeZone: 'UTC' }, opt));
      } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
    var X = function (t) { return (t - t0) / (t1 - t0) * px; }, larg = function (s) { return String(s).length * 6.2 + 8; };
    function dates(p) {   // débuts de période dans [t0, t1]
      var l = [], t;
      if (p.j) {
        t = t0; if (p.j === 7) while (new Date(t).getUTCDay() !== 1) t += JOUR;
        for (; t <= t1 && l.length < 2000; t += p.j * JOUR) l.push(t);
        return l;
      }
      var x = new Date(t0), a = x.getUTCFullYear(), m = Math.ceil((x.getUTCMonth() + (x.getUTCDate() > 1 ? 1 : 0)) / p.m) * p.m;
      for (; l.length < 2000; m += p.m) { t = Date.UTC(a, m, 1); if (t > t1) break; l.push(t); }
      return l;
    }
    function libelle(p, t, ligne, annee) {   // annee : écrire l'année (1er libellé, ou changement d'année) ; ligne : année au-dessus
      var mm = new Date(t).getUTCMonth(), aa = new Date(t).getUTCFullYear();
      if (p.j) return d(t, { day: 'numeric', month: 'short' });
      if (p.m >= 12) return String(aa);
      var per = p.m === 3 ? 'T' + (mm / 3 + 1) : p.m === 6 ? 'S' + (mm / 6 + 1) : d(t, { month: 'short' });
      return per + (annee && !ligne ? ' ' + aa : '');
    }
    function essai(p, k, ligne) {
      var l = dates(p); if (!l.length || (l.length > 1 && X(l[1]) - X(l[0]) < 10)) return null;   // graduations trop serrées
      var an0 = null, out = [], dernier = null;
      for (var i = 0; i < l.length; i++) {
        var aa = new Date(l[i]).getUTCFullYear(), r = { t: l[i], lib: '' };
        if (ligne && aa !== an0) { r.an = String(aa); an0 = aa; }
        if (i % k === 0) {
          r.lib = libelle(p, l[i], ligne, !dernier || new Date(dernier.t).getUTCFullYear() !== aa);
          if (dernier && X(dernier.t) + larg(dernier.lib) > X(l[i])) return null;
          dernier = r;
        }
        out.push(r);
      }
      if (dernier && X(dernier.t) + 3 + larg(dernier.lib) - 8 > px + 8) dernier.lib = '';   // ne pas déborder à droite
      // années au-dessus : la première est retirée si elle touche la suivante
      var ans = out.filter(function (r) { return r.an; });
      if (ans.length > 1 && X(ans[0].t) + larg(ans[0].an) > X(ans[1].t)) delete ans[0].an;
      return out;
    }
    var essais = [[{ j: 1 }, 1], [{ j: 1 }, 2], [{ j: 7 }, 1], [{ j: 7 }, 2], [{ m: 1 }, 1], [{ m: 1 }, 1, true], [{ m: 1 }, 2, true],
      [{ m: 3 }, 1], [{ m: 3 }, 1, true], [{ m: 3 }, 2, true], [{ m: 6 }, 1, true], [{ m: 12 }, 1], [{ m: 12 }, 2], [{ m: 24 }, 1],
      [{ m: 60 }, 1], [{ m: 120 }, 1]];
    var jours = (t1 - t0) / JOUR;   // jours jusqu'à un mois de période, semaines jusqu'à quatre ; au-delà, les mois
    for (var e = 0; e < essais.length; e++) {
      var p = essais[e][0]; if ((p.j === 1 && jours > 31) || (p.j === 7 && jours > 122)) continue;
      var r = essai(p, essais[e][1], essais[e][2]); if (r) return r;
    }
    return dates({ m: 120 }).map(function (t) { return { t: t, lib: String(new Date(t).getUTCFullYear()) }; });
  }
  // Fenêtre défilante : sous PX_MOIS pixels par mois, la colonne des noms reste fixe et le calendrier (au moins PX_MOIS par mois)
  // défile à l'horizontale, placé d'abord sur « aujourd'hui » s'il est dans la période. cfg.defilement: false l'empêche.
  var PX_MOIS = 48;
  function htmlGantt(d, o) {
    var its = d.items, note = d.ignorees ? '<p class="sk-note">'
      + esc(o.T(d.ignorees > 1 ? 'ganttIgnoreesN' : 'ganttIgnorees').replace('{n}', o.fmtNum(d.ignorees))) + '</p>' : '';
    if (!its.length) return htmlVide(o) + note;
    var W = Math.max(300, Math.round(o.largeur || 640)), lmax = Math.max.apply(null, its.map(function (i) { return String(i.libelle).length; }));
    var lw = Math.round(Math.min(W * 0.35, 180, Math.max(56, lmax * 6.4 + 12))), x0 = lw + 8, x1 = W - 12, haut = 26,
      rang = o.clic && tactile() ? CIBLE : 26, bh = 14;
    var H = haut + its.length * rang + 6;
    var t0 = minListe(its.map(function (i) { return i.debut; })), t1 = maxListe(its.map(function (i) { return i.fin; })) + JOUR;
    var auj = o.aujourdhui === true
      ? (function () { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); })() : o.aujourdhui ? lireDate(o.aujourdhui) : null;
    // défilement : le calendrier a son propre repère (xa0 → xa1) dans un second SVG de largeur Wd
    var mois = (t1 - t0) / (30.44 * JOUR), defil = o.defilement !== false && mois > 1 && (x1 - x0) / mois < PX_MOIS;
    var xa0 = defil ? 6 : x0, xa1 = defil ? 6 + Math.ceil(mois * PX_MOIS) : x1, Wd = defil ? xa1 + 12 : W;
    var X = function (t) { return xa0 + (t - t0) / (t1 - t0) * (xa1 - xa0); };
    var ticks = ticksTemps(t0, t1, xa1 - xa0, o.langue);
    if (ticks.some(function (k) { return k.an; })) { haut += 12; H += 12; }   // années sur une ligne au-dessus des mois
    var fmtD = function (t) { try { return new Date(t)
      .toLocaleDateString(o.langue, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
        } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
    var coul = dico(); (d.groupes || []).forEach(function (g) { coul[g.cle] = g; });
    var base = o.couleur || o.palette[0], sN = '', s = '';   // sN : colonne des noms ; s : calendrier
    // graduations en haut, lignes verticales sur toute la hauteur
    ticks.forEach(function (k) { var x = X(k.t); s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (haut - 4) + '" y2="'
      + (H - 6) + '" class="sk-grille"/>' + (k.lib ? txtX(x + 3, haut - 9, k.lib, 'start') : '')
      + (k.an ? txtX(x + 3, haut - 21, k.an, 'start', 'sk-axe-txt sk-gantt-an') : ''); });
    its.forEach(function (it, i) {
      var y = haut + i * rang, cy = y + rang / 2;
      if (i % 2) {
        var fond = function (w) { return '<rect x="0" y="' + y + '" width="' + w + '" height="' + rang + '" class="sk-gantt-fond"/>'; };
        if (defil) { sN += fond(x0); s += fond(Wd); } else s += fond(W);
      }
      if (o.clic) sN += '<rect x="0" y="' + y + '" width="' + (defil ? x0 : W) + '" height="' + rang + '" class="sk-bande sk-clic"' + attrClic(o, it)
        + ' aria-label="' + esc(it.libelle + ' : ' + fmtD(it.debut) + ' – ' + fmtD(it.fin)) + '"/>';
      sN += txtX(lw, cy + 4, couper(it.libelle, lw - 4), 'end', 'sk-gantt-lib');
      it.barres.forEach(function (b) {
        var info = b.info != null ? b.info : it.info, g = coul[b.s], c = g ? g.couleur : base;
        var xa = X(b.a), w = Math.max(3, X(b.b + JOUR) - xa), jours = Math.round((b.b - b.a) / JOUR) + 1;
        var tip = it.libelle + (b.e && b.e !== it.libelle ? '\n' + b.e : '') + (g ? '\n' + o.libSerie + ' : ' + g.libelle : '') + '\n' + fmtD(b.a)
          + ' – ' + fmtD(b.b) + ' (' + o.T('jours').replace('{n}', o.fmtNum(jours)) + ')'
          + (b.av != null ? '\n' + o.T('avancement').replace('{n}', Math.round(b.av * 100)) : '') + (info ? '\n' + info : '');
        s += '<g' + attrTip(tip) + attrClicSouris(o, it) + (o.clic ? ' class="sk-clic"' : '') + '>'
          + '<rect x="' + xa.toFixed(1) + '" y="' + (cy - bh / 2) + '" width="' + w.toFixed(1) + '" height="' + bh + '" rx="3" fill="' + cssCouleur(c) + '"'
            + (b.av != null ? ' fill-opacity="0.35"' : '') + '/>'
          + (b.av ? '<rect x="' + xa.toFixed(1) + '" y="' + (cy - bh / 2) + '" width="' + (w * b.av).toFixed(1) + '" height="' + bh
            + '" rx="3" fill="' + cssCouleur(c) + '"/>' : '')
          + '</g>';
      });
    });
    var Ht = H + (auj != null ? 8 : 0), debut = 0;
    if (auj != null && auj >= t0 && auj <= t1) {
      var xj = X(auj); debut = Math.max(0, Math.round(xj - (W - x0) * 0.3));
      s += '<line x1="' + xj.toFixed(1) + '" x2="' + xj.toFixed(1) + '" y1="' + (haut - 4) + '" y2="' + (H - 6) + '" class="sk-gantt-auj"/>'
        + txtX(xj + 3, H - 1, o.T('aujourdhui'), 'start', 'sk-axe-txt sk-gantt-auj-txt');
    }
    var leg = d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '';
    if (!defil) return leg + svgRacine('sk-svg sk-axes sk-gantt', W, Ht, o.clic, o.T('ariaGantt')) + sN + s + '</svg>' + note;
    // colonne des noms (taille fixe, en pixels) + fenêtre qui défile ; mêmes hauteurs, donc rangées alignées
    var px = function (w) { return ' width="' + w + '" height="' + Ht + '" style="width:' + w + 'px;height:' + Ht + 'px"'; };
    return leg + '<div class="sk-gantt-defil">'
      + svgRacine('sk-svg sk-gantt-noms', x0, Ht, o.clic, o.T('ariaGanttNoms'), px(x0)) + sN + '</svg>'
      + '<div class="sk-gantt-fen" tabindex="0" role="region" aria-label="' + esc(o.T('ganttDefil')) + '" data-sk-debut="' + debut + '">'
      + svgRacine('sk-svg sk-axes sk-gantt', Wd, Ht, o.clic, o.T('ariaGantt'), px(Wd)) + s + '</svg></div></div>' + note;
  }


  // ── Tableaux : table agrégée, tableau croisé ─────────────────────────────────────────────────────────────────────────
  // Texte d'une mesure : format(n), sinon décimales (1 pour une moyenne ou une médiane, 0 sinon) + suffixe ; absente → « — ».
  function texteMesure(d, C) {
    var m = d.mesure || { type: 'compte' }, dec = d.decimales != null ? d.decimales : (m.type === 'moyenne' || m.type === 'mediane' ? 1 : 0);
    return function (n) { return n == null ? C.T('vide') : typeof d.format === 'function' ? d.format(n) : C.fmtDec(n, dec) + (d.suffixe || ''); };
  }
  function nomMesure(m, C) { return !m.type || m.type === 'compte' ? C.T('lignesMesure') : libMesure(m); }
  function nomDim(dim, i) { return (dim && dim.nom) || (dim && typeof dim.champ === 'string' ? dim.champ : '') || '#' + (i + 1); }
  // Colonnes de mesures d'une table : mesures: [{ libelle, mesure, decimales?, suffixe?, format?, couleur? }], ou la mesure du bloc
  // (avec ses decimales, suffixe, format et libelleMesure).
  function colonnesMesures(cf, C) {
    var l = Array.isArray(cf.mesures) && cf.mesures.length ? cf.mesures
      : [{ libelle: cf.libelleMesure, mesure: cf.mesure, decimales: cf.decimales, suffixe: cf.suffixe, format: cf.format, miseEnForme: cf.miseEnForme }];
    return l.map(function (d) {
      var m = d.mesure || { type: 'compte' };
      return { libelle: d.libelle || nomMesure(m, C), mesure: m, txt: texteMesure(Object.assign({}, d, { mesure: m }), C), couleur: d.couleur,
        mef: d.miseEnForme && typeof d.miseEnForme === 'object' ? d.miseEnForme : null };
    });
  }
  // ── Mise en forme conditionnelle d'une colonne (cases du corps, jamais les totaux) ──
  // miseEnForme: { barres?: true | { couleur?, couleurNegative? }, echelle?: true | { couleur?, couleurNegative? },
  //   regles?: [{ si: '<' | '<=' | '>' | '>=' | '=' | '!=', valeur, couleur?, fond?, gras? }] (la 1ʳᵉ vraie s'applique),
  //   icones?: true | { seuils: [bas, haut], sens?: 'hausse' | 'baisse' } }   ; vals : valeurs de la colonne (toutes les lignes)
  // → function(v) → { cls, style, avant, apres } ; f.note : légende des icônes (texte), ou ''
  var MEF_OPS = {
    '<': function (a, b) { return a < b; }, '<=': function (a, b) { return a <= b; }, '>': function (a, b) { return a > b; },
    '>=': function (a, b) { return a >= b; }, '=': function (a, b) { return a === b; }, '!=': function (a, b) { return a !== b; } };
  function quantile(t, p) { var i = (t.length - 1) * p, a = Math.floor(i); return t[a] + (t[Math.min(a + 1, t.length - 1)] - t[a]) * (i - a); }
  function miseEnForme(mef, vals, o, fmt, nom) {
    var v = vals.filter(function (x) { return x != null && isFinite(x); }), rien = function () { return { cls: '', style: '', avant: '', apres: '' }; };
    var actif = mef && (mef.barres || mef.echelle || mef.icones || (Array.isArray(mef.regles) && mef.regles.length));
    if (!actif || !v.length) { rien.note = ''; return rien; }
    var reg = typeof mef.barres === 'object' && mef.barres ? mef.barres : {};
    // barres : depuis un axe (0 ; à gauche si tout est positif), longueur ∝ |valeur| / étendue
    var bMin = Math.min(0, minListe(v)), bMax = Math.max(0, maxListe(v)), et = (bMax - bMin) || 1, axe = -bMin / et * 100;
    // barres : couleur d'accent par défaut (lisible en thème clair ET sombre, derrière un chiffre)
    var bCoul = reg.couleur || o.couleur || 'var(--sk-accent)', bNeg = reg.couleurNegative || o.couleurNegative || 'var(--sk-negatif)';
    var ech = mef.echelle ? echelleCouleur(v, Object.assign({}, o, typeof mef.echelle === 'object' ? { couleur: mef.echelle.couleur || o.couleur,
      couleurNegative: mef.echelle.couleurNegative || o.couleurNegative } : {})) : null;
    var regles = Array.isArray(mef.regles) ? mef.regles.filter(function (r) { return r && MEF_OPS[r.si] && num(r.valeur) != null; }) : [];
    var ic = mef.icones ? (typeof mef.icones === 'object' ? mef.icones : {}) : null, sB, sH, baisse;
    if (ic) {
      var s = Array.isArray(ic.seuils) ? ic.seuils.map(num) : [];
      if (s.length === 2 && s[0] != null && s[1] != null) { sB = Math.min(s[0], s[1]); sH = Math.max(s[0], s[1]); }
      else { var t = v.slice().sort(function (a, b) { return a - b; }); sB = quantile(t, 1 / 3); sH = quantile(t, 2 / 3); }
      baisse = ic.sens === 'baisse';
    }
    var f = function (x) {
      var r = rien(); if (x == null || !isFinite(x)) return r;
      var st = [], cls = ['sk-mef'];
      if (mef.barres) {
        var g = x < 0 ? axe - (-x / et * 100) : axe, w = Math.abs(x) / et * 100;
        r.avant = '<span class="sk-mef-barre" aria-hidden="true" style="left:' + g.toFixed(2) + '%;width:' + w.toFixed(2) + '%;background:'
          + cssCouleur(x < 0 ? bNeg : bCoul) + '"></span>';
      }
      if (ech) { var e = ech(x); if (e) { st.push('background:color-mix(in srgb, ' + cssCouleur(e.fill) + ' ' + Math.round(e.op * 100) + '%, transparent)');
        if (e.fonce) cls.push('sk-fonce'); } }
      var regle = regles.find(function (q) { return MEF_OPS[q.si](x, num(q.valeur)); });
      if (regle) {
        if (regle.fond) { st = st.filter(function (y) { return y.indexOf('background') !== 0; }); st.push('background:' + cssCouleur(regle.fond));
          cls = cls.filter(function (c) { return c !== 'sk-fonce'; }); if (!regle.couleur) st.push('color:' + encreSur(cssCouleur(regle.fond))); }
        if (regle.couleur) st.push('color:' + cssCouleur(regle.couleur));
        if (regle.gras) cls.push('sk-mef-gras');
      }
      if (ic) {
        var niv = x >= sH ? 'haut' : x >= sB ? 'moyen' : 'bas', bon = niv === 'moyen' ? null : (niv === 'haut') !== baisse;
        r.avant += '<span class="sk-mef-ic sk-mef-' + (bon == null ? 'moyen' : bon ? 'bon' : 'mauvais') + '" aria-hidden="true">'
          + (niv === 'haut' ? '▲' : niv === 'bas' ? '▼' : '●') + '</span>';
        r.apres = '<span class="sk-sr sk-sr-fixe"> (' + esc(o.T('mef' + niv.charAt(0).toUpperCase() + niv.slice(1))) + ')</span>';
      }
      r.cls = ' ' + cls.join(' '); r.style = st.length ? ' style="' + st.join(';') + '"' : '';
      return r;
    };
    f.note = ic ? o.T('mefLegende', { col: nom, haut: fmt(sH), bas: fmt(sB) }) : '';
    return f;
  }
  var MAX_LIGNES_TABLE = 500;
  // Table : une ligne par valeur de la dimension (ou par combinaison des dimensions de `niveaux`), une colonne par mesure. Chaque
  // niveau garde ses réglages (classes, top N + « Autres », ordre) ; ordre des lignes : celui des dimensions, niveau par niveau, ou
  // tri choisi (clic sur un en-tête : { col, desc }). Total : chaque mesure calculée sur toutes les lignes retenues (une moyenne
  // reste une moyenne, pas une somme de moyennes).
  function preparerTable(lignes, cf, C, tri) {
    var dims = Array.isArray(cf.niveaux) && cf.niveaux.length ? cf.niveaux : [cf.dimension || {}], M = colonnesMesures(cf, C);
    var niv = dims.map(function (dim) {
      var idx = new Map();
      agreger(lignes, { dimension: dim, mesure: M[0].mesure }, C)
        .forEach(function (it, i) { it.rang = i; it.lignes.forEach(function (r) { idx.set(r, it); }); });
      return idx;
    });
    var map = new Map(), rangs = [], toutes = [];
    (lignes || []).forEach(function (r) {
      var parts = [];
      for (var i = 0; i < niv.length; i++) { var p = niv[i].get(r); if (!p) return; parts.push(p); }
      var k = parts.map(function (q) { return q.cle; }).join(SEP), g = map.get(k);
      if (!g) {
        var libs = parts.map(function (q) { return q.libelle; });
        g = { cle: k, cellules: libs, rangs: parts.map(function (q) { return q.rang; }), libelle: libs.join(' · '), lignes: [] };
        map.set(k, g); rangs.push(g);
      }
      g.lignes.push(r); toutes.push(r);
    });
    rangs.forEach(function (g) {
      g.valeurs = M.map(function (m) { return calculer(g.lignes, m.mesure); }); g.valeur = g.valeurs[0];
      if (cf.infobulle) g.info = lignesInfo(g.lignes, cf.infobulle, C);
    });
    var nd = dims.length;
    rangs.sort(function (a, b) { for (var i = 0; i < nd; i++) if (a.rangs[i] !== b.rangs[i]) return a.rangs[i] - b.rangs[i]; return 0; });
    if (tri && tri.col != null && tri.col < nd + M.length) {   // tri stable : à égalité, l'ordre des dimensions reste
      var c = tri.col, s = tri.desc ? -1 : 1;
      rangs.sort(function (a, b) {
        if (c < nd) return s * String(a.cellules[c]).localeCompare(String(b.cellules[c]), undefined, { numeric: true });
        var x = a.valeurs[c - nd], y = b.valeurs[c - nd];
        return (x == null) - (y == null) || s * ((x || 0) - (y || 0));
      });
    }
    return { rangs: rangs, mesures: M, dims: dims, total: M.map(function (m) { return calculer(toutes, m.mesure); }) };
  }
  // En-tête triable : un bouton (clic, Entrée) ; aria-sort dit le tri en cours.
  function enteteTri(lib, i, tri, o, num) {
    var actif = !!tri && tri.col === i;
    return '<th scope="col" aria-sort="' + (actif ? (tri.desc ? 'descending' : 'ascending') : 'none') + '"' + (num ? ' class="sk-num"' : '') + '>'
      + '<button type="button" class="sk-tri" data-sk-tri="' + i + '" title="' + esc(o.T('trier', { c: lib })) + '">' + esc(lib)
      + '<span aria-hidden="true">' + (actif ? (tri.desc ? ' ▾' : ' ▴') : '') + '</span></button></th>';
  }
  function zoneTable(o, aria, html) { return '<div class="sk-table-zone" tabindex="0" role="region" aria-label="' + esc(aria)
    + '"><table class="sk-table">' + html + '</table></div>'; }
  function htmlTable(d, o, tri) {
    if (!d.rangs.length) return htmlVide(o);
    var nd = d.dims.length, max = o.maxLignes || MAX_LIGNES_TABLE, parDefaut = !tri || tri.col == null, prec = null;
    var tete = '<thead><tr>' + d.dims.map(function (dim, i) { return enteteTri(nomDim(dim, i), i, tri, o); }).join('')
      + d.mesures.map(function (m, j) { return enteteTri(m.libelle, nd + j, tri, o, true); }).join('') + '</tr></thead>';
    var nombre = function (v, j) { var m = d.mesures[j]; return '<td class="sk-num"' + (m.couleur ? ' style="color:' + cssCouleur(m.couleur) + '"' : '')
      + '>' + esc(m.txt(v)) + '</td>'; };
    // mise en forme conditionnelle : sur toutes les lignes (pas seulement les affichées), jamais sur le total
    var mefs = d.mesures.map(function (m, j) {
      return m.mef ? miseEnForme(m.mef, d.rangs.map(function (g) { return g.valeurs[j]; }), o, m.txt, m.libelle) : null;
    });
    var cellule = function (v, j) {
      if (!mefs[j]) return nombre(v, j);
      var m = d.mesures[j], r = mefs[j](v), coul = m.couleur && r.style.indexOf('color:') < 0 ? 'color:' + cssCouleur(m.couleur) : '';
      var style = r.style ? (coul ? r.style.replace('"', '"' + coul + ';') : r.style) : (coul ? ' style="' + coul + '"' : '');
      return '<td class="sk-num' + r.cls + '"' + style + '>' + r.avant + '<span class="sk-mef-v">' + esc(m.txt(v)) + '</span>' + r.apres + '</td>';
    };
    var corps = d.rangs.slice(0, max).map(function (g) {
      var cel = g.cellules.map(function (c, i) {
        // dans l'ordre des dimensions, une valeur qui répète celle de la ligne du dessus (même groupe) est estompée
        var rep = parDefaut && prec && i < nd - 1 && g.cellules.slice(0, i + 1).every(function (x, k) { return x === prec.cellules[k]; });
        var txt = i === 0 && o.clic ? '<span class="sk-table-cle"' + attrClic(o, g) + '>' + esc(c) + '</span>' : esc(c);
        return (i === 0 ? '<th scope="row"' : '<td') + (rep ? ' class="sk-repete"' : '') + '>' + txt + (i === 0 ? '</th>' : '</td>');
      }).join('');
      prec = g;
      return '<tr' + (o.clic ? ' class="sk-clic"' + attrClicSouris(o, g) : '') + (g.info ? attrTip(g.libelle + '\n' + g.info) : '') + '>' + cel
        + g.valeurs.map(cellule).join('') + '</tr>';
    }).join('');
    var pied = o.totaux === false ? '' : '<tfoot><tr><th scope="row"' + (nd > 1 ? ' colspan="' + nd + '"' : '') + '>' + esc(o.T('totalTable')) + '</th>'
      + d.total.map(nombre).join('') + '</tr></tfoot>';
    var notes = mefs.filter(function (f) { return f && f.note; }).map(function (f) { return '<p class="sk-note sk-mef-note">' + esc(f.note) + '</p>'; }).join('');
    return zoneTable(o, o.T('ariaTable'), tete + '<tbody>' + corps + '</tbody>' + pied) + notes
      + (d.rangs.length > max ? '<p class="sk-note">' + esc(o.T('tableTronquee', { n: o.fmtNum(max), total: o.fmtNum(d.rangs.length) })) + '</p>' : '');
  }
  // Tableau croisé : lignes = dimension, colonnes = config.colonnes (comme la heatmap), mesure dans chaque case ; totaux de ligne,
  // de colonne et général, chacun calculé sur ses lignes (toute mesure). Cases et totaux cliquables (détail sur leurs lignes).
  var SEP_TOT = '\u0002';
  function preparerCroise(lignes, cf, C) {
    var cases = preparerHeatmap(lignes, cf, C), L = cases.rangs, K = cases.cols, m = cf.mesure || { type: 'compte' };
    var parL = L.map(function () { return []; }), parK = K.map(function () { return []; }), toutes = [];
    cases.forEach(function (c) { for (var q = 0; q < c.lignes.length; q++) { var r = c.lignes[q]; parL[c.i].push(r); parK[c.j].push(r); toutes.push(r); } });
    var tot = function (cle, lib, ls) {
      var it = { cle: SEP_TOT + cle, libelle: lib, lignes: ls, valeur: calculer(ls, m) };
      if (cf.infobulle && ls.length) it.info = lignesInfo(ls, cf.infobulle, C);
      return it;
    };
    var T = C.T('totalTable');
    cases.totL = L.map(function (l, i) { return tot('L' + l.cle, l.libelle + ' — ' + T, parL[i]); });
    cases.totK = K.map(function (k, j) { return tot('K' + k.cle, k.libelle + ' — ' + T, parK[j]); });
    cases.total = tot('T', T, toutes);
    return cases;
  }
  function htmlCroise(cases, o) {
    var L = cases.rangs, K = cases.cols, tot = o.totaux !== false;
    if (!L.length || !K.length) return htmlVide(o);
    var ech = o.chaleur ? echelleCouleur(cases.map(function (c) { return c.valeur; }), o) : null;
    // mise en forme conditionnelle des cases (chaleur : l'échelle du tableau croisé, gardée) ; jamais sur les totaux
    var mefC = o.miseEnForme ? miseEnForme(o.chaleur ? Object.assign({}, o.miseEnForme, { echelle: false }) : o.miseEnForme,
      cases.filter(function (c) { return c.lignes.length; }).map(function (c) { return c.valeur; }), o, o.fmt, o.libMesure || '') : null;
    var cellule = function (it, cls) {
      var vide = !it.lignes.length, e = ech && !vide && !cls ? ech(it.valeur) : null, r = mefC && !vide && !cls ? mefC(it.valeur) : null;
      var style = e ? ' style="background:color-mix(in srgb, ' + cssCouleur(e.fill) + ' ' + Math.round(e.op * 100) + '%, transparent)"' : '';
      if (r && r.style) style = style ? (/background/.test(r.style) ? r.style : r.style.replace('"', style.slice(8, -1) + ';')) : r.style;
      var tip = it.libelle + ' : ' + o.fmtV(it.valeur) + (it.info ? '\n' + it.info : '');
      var txt = (r ? r.avant + '<span class="sk-mef-v">' : '') + esc(o.fmt(it.valeur)) + (r ? '</span>' + r.apres : '');
      return '<td class="sk-num' + (cls ? ' ' + cls : '') + (e && e.fonce && !(r && /background/.test(r.style)) ? ' sk-fonce' : '') + (r ? r.cls : '')
        + (vide ? ' sk-case-vide' : (o.clic ? ' sk-clic' : ''))
        + '"' + style
        + (vide ? '' : attrClicSouris(o, it) + attrTip(tip)) + '>'
        + (vide ? '' : o.clic ? '<span class="sk-table-cle"' + attrClic(o, it) + '>' + txt + '</span>' : txt) + '</td>';
    };
    var T = esc(o.T('totalTable'));
    var tete = '<thead><tr><th scope="col" class="sk-coin">' + esc([o.libDim, o.libCol].filter(Boolean).join(' × ')) + '</th>'
      + K.map(function (k) { return '<th scope="col" class="sk-num">' + esc(k.libelle) + '</th>'; }).join('')
        + (tot ? '<th scope="col" class="sk-num sk-total">' + T + '</th>' : '') + '</tr></thead>';
    var n = K.length, corps = L.map(function (l, i) {
      return '<tr><th scope="row">' + esc(l.libelle) + '</th>' + cases.slice(i * n, i * n + n).map(function (c) { return cellule(c); }).join('')
        + (tot ? cellule(cases.totL[i], 'sk-total') : '') + '</tr>';
    }).join('');
    var pied = tot ? '<tfoot><tr><th scope="row">' + T + '</th>' + cases.totK.map(function (c) { return cellule(c, 'sk-total'); }).join('')
      + cellule(cases.total, 'sk-total') + '</tr></tfoot>' : '';
    return zoneTable(o, o.T('ariaCroise'), tete + '<tbody>' + corps + '</tbody>' + pied) + (ech ? htmlEchelle(ech, o) : '')
      + (mefC && mefC.note ? '<p class="sk-note sk-mef-note">' + esc(mefC.note) + '</p>' : '');
  }

  // ── Compte de résultat (type 'resultat') : écarts au budget ou à l'année précédente, en tableau et en cascade ──────────────────
  // Lignes du compte (config.lignes, ou config.etats: [{ nom, lignes, stock? }] = onglets) :
  //   { compte: 'Ventes' | ['Ventes', …], libelle?, cout?, inverse?, note? }  poste lu dans les données (colonne config.compte) ;
  //   { libelle, somme: ['Ventes', 'Coût des ventes', …], total?, cout?, note? }  somme des EFFETS des lignes nommées plus haut (un
  //      coût compte en moins) ; total: true → barre depuis 0 (marge, résultat), sinon barre « flottante » sur ses lignes (charges) ;
  //   { libelle, ratio: ['Marge brute', 'Chiffre d’affaires'] }  rapport en % (écart en points) ;  { titre: 'Passif' }  intertitre.
  // Montants positifs pour les produits comme pour les charges : cout: true les retranche et inverse le sens d'un écart (une
  // charge plus haute que prévu est un écart défavorable, en rouge) ; inverse: true inverse seulement ce sens (dettes).
  // Période : config.periode (colonne « AAAA-MM », date) ; réel et budget : config.scenario { champ, reel, budget? } (sans
  // scénario : toutes les lignes sont du réel, comparées à l'année d'avant).
  // Sélecteurs dans la tuile (vue) : onglet, année, mois, mois seul ou cumul depuis janvier, budget ou N-1. Un état « stock »
  // (bilan) prend le seul mois choisi.
  function periodeDe(v) {
    if (v instanceof Date) return isNaN(v) ? null : { a: v.getFullYear(), m: v.getMonth() + 1 };
    var s = /^(\d{4})-(\d{1,2})(?!\d)/.exec(String(v == null ? '' : v).trim());
    return s && +s[2] >= 1 && +s[2] <= 12 ? { a: +s[1], m: +s[2] } : null;
  }
  function etatsResultat(cf) {
    return Array.isArray(cf.etats) && cf.etats.length ? cf.etats : [{ nom: '', lignes: Array.isArray(cf.lignes) ? cf.lignes : [] }];
  }
  function nomMois(m, C, court) {
    var t; try { t = new Date(2000, m - 1, 1).toLocaleString(C.langue, { month: court ? 'short' : 'long' }); } catch (e) { t = String(m); }
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function preparerResultat(lignes, cf, C, vue) {
    vue = vue || {};
    var etats = etatsResultat(cf), io = Math.max(0, Math.min(etats.length - 1, Number(vue.onglet) || 0)), etat = etats[io] || {};
    var sc = cf.scenario && cf.scenario.champ != null ? cf.scenario : null, lireS = sc ? lecteur(sc.champ) : null;
    var REEL = sc ? String(sc.reel) : null, BUD = sc && sc.budget != null ? String(sc.budget) : null;
    var lireC = lecteur(cf.compte), lireP = lecteur(cf.periode), m = cf.mesure || { type: 'somme' };
    var L = [], moisReels = dico(), budgetVu = false;
    (lignes || []).forEach(function (r) {
      var p = periodeDe(lireP(r)); if (!p) return;
      var s = lireS ? String(lireS(r)) : REEL, reel = !lireS || s === REEL, bud = BUD != null && s === BUD;
      if (!reel && !bud) return;
      if (reel) moisReels[p.a * 100 + p.m] = true; else budgetVu = true;
      L.push({ r: r, p: p, reel: reel, c: String(lireC(r)) });
    });
    var cles = Object.keys(moisReels).map(Number).sort(function (a, b) { return a - b; });
    var annees = cles.map(function (k) { return Math.floor(k / 100); }).filter(function (a, i, t) { return t.indexOf(a) === i; });
    var d = { etats: etats, onglet: io, etat: etat, annees: annees, rangs: [] };
    if (!annees.length) return d;
    var a = annees.indexOf(Number(vue.annee)) >= 0 ? Number(vue.annee) : annees[annees.length - 1];
    var mois = cles.filter(function (k) { return Math.floor(k / 100) === a; }).map(function (k) { return k % 100; });
    var mo = mois.indexOf(Number(vue.mois)) >= 0 ? Number(vue.mois) : mois[mois.length - 1];
    var stock = !!etat.stock, cumul = !stock && (vue.cumul != null ? vue.cumul === '1' || vue.cumul === true : cf.cumul !== false);
    var refs = [];
    if (budgetVu) refs.push('budget');
    if (annees.indexOf(a - 1) >= 0) refs.push('precedent');
    var ref = refs.indexOf(vue.ref) >= 0 ? vue.ref : refs.indexOf(cf.comparer) >= 0 ? cf.comparer : refs[0] || null;
    var dans = function (p, an) { return p.a === an && (cumul ? p.m <= mo : p.m === mo); };
    var parC = dico();
    var poser = function (x, k) { (parC[x.c] || (parC[x.c] = { ac: [], ref: [], hist: [] }))[k].push(x.r); };
    // hist : lignes du détail (graphique au clic) — de janvier au mois choisi, réel et comparaison, même pour un seul mois
    var depuisJanvier = function (p, an) { return p.a === an && p.m <= mo; };
    L.forEach(function (x) {
      if (x.reel && dans(x.p, a)) poser(x, 'ac');
      if (ref === 'budget' ? !x.reel && dans(x.p, a) : ref === 'precedent' && x.reel && dans(x.p, a - 1)) poser(x, 'ref');
      if (x.reel && depuisJanvier(x.p, a) || (ref === 'budget' ? !x.reel && depuisJanvier(x.p, a) : ref === 'precedent' && x.reel && depuisJanvier(x.p, a - 1))) {
        poser(x, 'hist');
      }
    });
    Object.assign(d, { annee: a, mois: mois, moisChoisi: mo, cumul: cumul, stock: stock, refs: refs, ref: ref });
    var vals = dico(), mesurer = function (ls) { return ls.length ? calculer(ls, m) : null; };
    var effet = function (v, cout) { return v == null ? null : cout ? -v : v; };
    // lignes du détail d'une somme : celles de ses parties, le montant d'une charge (cout) changé de signe — copies, données intactes —
    // pour que le détail additionne comme le tableau (ventes 100, charges 60 → marge 40, pas 160)
    var champM = typeof m.champ === 'string' ? m.champ : null;
    var signer = function (ls, neg) {
      if (!neg || !champM) return ls;
      return ls.map(function (r) { var c = Object.assign({}, r), v = num(r[champM]); if (v != null) c[champM] = -v; return c; });
    };
    var somme = function (l, k) {
      var t = null; l.forEach(function (x) { if (x && x[k] != null) t = (t || 0) + effet(x[k], x.cout); }); return t;
    };
    d.rangs = (Array.isArray(etat.lignes) ? etat.lignes : []).map(function (l, i) {
      if (!l || typeof l !== 'object') return null;
      if (l.titre != null) return { genre: 'titre', libelle: String(l.titre), cle: 'r' + i };
      var g = { cle: 'r' + i, cout: !!l.cout, inverse: !!l.inverse, note: typeof l.note === 'string' && l.note ? l.note : null, total: !!l.total }, h = [];
      if (l.compte != null) {
        g.genre = 'compte'; g.libelle = String(l.libelle != null ? l.libelle : [].concat(l.compte).join(' + '));
        var ac = [], rf = [];
        [].concat(l.compte).forEach(function (c) { var q = parC[String(c)]; if (q) { ac = ac.concat(q.ac); rf = rf.concat(q.ref); h = h.concat(q.hist); } });
        g.ac = mesurer(ac); g.ref = mesurer(rf);
      } else if (Array.isArray(l.somme) || Array.isArray(l.ratio)) {
        var nomme = function (n) { return vals[String(n)] || null; };
        g.libelle = String(l.libelle != null ? l.libelle : '#' + (i + 1));
        if (Array.isArray(l.somme)) {
          g.genre = 'somme'; var parts = l.somme.map(nomme);
          g.ac = effet(somme(parts, 'ac'), g.cout); g.ref = effet(somme(parts, 'ref'), g.cout);
          parts.forEach(function (x) { if (x && x.lignes) h = h.concat(signer(x.lignes, x.cout)); });
          h = signer(h, g.cout);
        } else {
          g.genre = 'ratio'; var u = nomme(l.ratio[0]), v = nomme(l.ratio[1]);
          var rap = function (k) { return u && v && u[k] != null && v[k] ? u[k] / v[k] * 100 : null; };
          g.ac = rap('ac'); g.ref = rap('ref');
        }
      } else return null;
      g.lignes = h; g.valeur = g.ac;
      g.ecart = g.ac != null && g.ref != null ? g.ac - g.ref : null;
      g.ecartPct = g.ecart != null && g.ref ? g.ecart / Math.abs(g.ref) * 100 : null;
      // écart favorable : hausse d'un produit, baisse d'une charge ; inverse: true retourne le sens sans retrancher (dettes d'un bilan)
      g.bon = g.ecart == null || g.ecart === 0 ? null : (g.cout !== g.inverse) ? g.ecart < 0 : g.ecart > 0;
      vals[g.libelle] = g; if (l.compte != null && !Array.isArray(l.compte)) vals[String(l.compte)] = g;
      return g;
    }).filter(Boolean);
    // cascade du réel : un poste part du cumul courant, un total part de 0 (et devient le cumul), une somme non totale couvre ses
    // lignes (de son début à son arrivée) ; un intertitre repart de 0
    var cur = 0, bornes = [0];
    d.rangs.forEach(function (g) {
      if (g.genre === 'titre') { cur = 0; return; }
      if (g.genre === 'ratio' || g.ac == null) return;
      var e = effet(g.ac, g.cout);
      if (g.genre === 'compte') { g.de = cur; g.a = cur + e; cur = g.a; }
      else if (g.total) { g.de = 0; g.a = e; cur = e; }
      else { g.de = cur - e; g.a = cur; }
      bornes.push(g.de, g.a);
    });
    d.min = minListe(bornes); d.max = maxListe(bornes);
    d.maxEcart = maxListe(d.rangs.filter(function (g) { return g.genre !== 'ratio' && g.ecart != null; }).map(function (g) { return Math.abs(g.ecart); }).concat([0]));
    var n = 0; d.rangs.forEach(function (g) { if (g.note) g.numNote = ++n; });
    return d;
  }
  // Texte des montants : compact (« 13,4 M », « 563,4 k ») par défaut, sinon décimales / suffixe / format de la tuile
  function texteResultat(cf, C) {
    var plein = texteMesure(Object.assign({ decimales: 0 }, cf), C), dec = cf.decimales != null ? cf.decimales : 1;
    var compact = function (v) {
      var x = Math.abs(v), u = x >= 1e9 ? [1e9, C.T('resMilliards')] : x >= 1e6 ? [1e6, C.T('resMillions')] : x >= 1e3 ? [1e3, C.T('resMilliers')] : null;
      return u ? C.fmtDec(v / u[0], dec) + ' ' + u[1] : C.fmtDec(v, 0);
    };
    var txt = function (v) { return v == null ? C.T('vide') : cf.compact === false || typeof cf.format === 'function' ? plein(v) : compact(v); };
    return {
      val: txt,
      pct: function (v, signe) { return v == null ? C.T('vide') : (signe && v > 0 ? '+' : '') + C.fmtDec(v, 1) + ' %'; },
      ecart: function (v) { return v == null ? C.T('vide') : (v > 0 ? '+' : '') + txt(v); },
      pt: function (v) { return v == null ? C.T('vide') : (v > 0 ? '+' : '') + C.fmtDec(v, 1) + ' ' + C.T('resPoints'); },
    };
  }
  function libRef(ref, cf, C) {
    var sc = cf.scenario || {};
    return ref === 'budget' ? String(sc.libelleBudget || C.T('resBudget')) : ref === 'precedent' ? C.T('resPrecedent') : '';
  }
  // Bouton d'un groupe (onglets, mois / cumul, budget / N-1) : data-sk-vue = réglage, data-sk-val = valeur (cf. bloc)
  function segment(aria, cle, choix, actif) {
    return '<div class="sk-seg" role="group" aria-label="' + esc(aria) + '">' + choix.map(function (c) {
      return '<button type="button" data-sk-vue="' + cle + '" data-sk-val="' + esc(c[0]) + '" aria-pressed="' + (String(c[0]) === String(actif))
        + '">' + esc(c[1]) + '</button>';
    }).join('') + '</div>';
  }
  function liste(lib, cle, choix, actif) {
    return '<label class="sk-res-liste"><span>' + esc(lib) + '</span><select data-sk-vue="' + cle + '">' + choix.map(function (c) {
      return '<option value="' + esc(c[0]) + '"' + (String(c[0]) === String(actif) ? ' selected' : '') + '>' + esc(c[1]) + '</option>';
    }).join('') + '</select></label>';
  }
  function dessinResultat(x) {
    var cf = x.cf, C = x.C, o = x.o, d = preparerResultat(x.lignes, cf, C, x.vue);
    var ctrl = d.etats.length > 1 ? segment(C.T('resEtat'), 'onglet', d.etats.map(function (e, i) { return [i, e.nom || '#' + (i + 1)]; }), d.onglet) : '';
    if (!d.annees.length || !d.rangs.length) return { items: [], html: (ctrl ? '<div class="sk-res-ctrl">' + ctrl + '</div>' : '') + htmlVide(o) };
    ctrl += liste(C.T('resAnnee'), 'annee', d.annees.slice().reverse().map(function (a) { return [a, a]; }), d.annee)
      + liste(C.T('resMois'), 'mois', d.mois.map(function (mo) { return [mo, nomMois(mo, C)]; }), d.moisChoisi)
      + (d.stock ? '' : segment(C.T('resPeriode'), 'cumul', [['0', C.T('resPeriodeMois')], ['1', C.T('resCumul')]], d.cumul ? '1' : '0'))
      + (d.refs.length > 1 ? segment(C.T('resComparer'), 'ref', d.refs.map(function (r) { return [r, libRef(r, cf, C)]; }), d.ref) : '');
    var items = d.rangs.filter(function (g) { return g.genre === 'compte' || g.genre === 'somme'; });
    return { items: items, html: '<div class="sk-res-ctrl">' + ctrl + '</div>' + htmlResultat(d, cf, C, o) };
  }
  function htmlResultat(d, cf, C, o) {
    var t = texteResultat(cf, C), sc = cf.scenario || {}, lr = libRef(d.ref, cf, C), lac = String(sc.libelleReel || C.T('resReel'));
    var periode = (d.cumul && d.moisChoisi > 1 ? nomMois(1, C, true) + ' – ' : '') + nomMois(d.moisChoisi, C) + ' ' + d.annee;
    var span = d.max - d.min || 1, pos = function (v) { return (v - d.min) / span * 78; };
    var demi = d.maxEcart || 1;
    var tete = '<thead><tr><th scope="col">' + esc(C.T('resPoste')) + '</th>' + (d.ref ? '<th scope="col" class="sk-num">' + esc(lr) + '</th>' : '')
      + '<th scope="col">' + esc(lac) + '</th>'
      + (d.ref ? '<th scope="col" class="sk-res-centre">' + esc(C.T('resEcart', { ref: lr })) + '</th><th scope="col" class="sk-num">'
        + esc(C.T('resEcartPct', { ref: lr })) + '</th>' : '') + '</tr></thead>';
    var nbCol = d.ref ? 5 : 2;
    var corps = d.rangs.map(function (g) {
      if (g.genre === 'titre') return '<tr class="sk-res-titre"><th scope="rowgroup" colspan="' + nbCol + '">' + esc(g.libelle) + '</th></tr>';
      var pct = g.genre === 'ratio', fort = g.genre === 'somme', clic = o.clic && !pct && g.lignes.length;
      var v = pct ? t.pct : t.val, signe = g.genre === 'somme' && g.total ? '= ' : g.cout ? '− ' : '';
      var note = g.numNote ? ' <span class="sk-res-n" aria-label="' + esc(C.T('resNoteN', { n: g.numNote })) + '">' + g.numNote + '</span>' : '';
      var lib = clic ? '<span class="sk-table-cle"' + attrClic(o, g) + '>' + esc(g.libelle) + '</span>' : esc(g.libelle);
      var tip = g.libelle + '\n' + lac + ' : ' + v(g.ac) + (d.ref ? '\n' + lr + ' : ' + v(g.ref) + '\n' + C.T('resEcart', { ref: lr }) + ' : '
        + (pct ? t.pt(g.ecart) : t.ecart(g.ecart) + (g.ecartPct != null ? ' (' + t.pct(g.ecartPct, true) + ')' : '')) : '');
      var cas;
      if (pct || g.de == null) cas = '<td class="sk-res-cas"><span class="sk-res-v sk-res-seul">' + esc(v(g.ac)) + '</span></td>';
      else {
        var x0 = pos(Math.min(g.de, g.a)), x1 = pos(Math.max(g.de, g.a));
        cas = '<td class="sk-res-cas"><span class="sk-res-b' + (g.total ? ' sk-res-b-total' : '') + '" aria-hidden="true" style="left:' + x0.toFixed(2)
          + '%;width:' + Math.max(0.4, x1 - x0).toFixed(2) + '%"></span><span class="sk-res-v" style="left:calc(' + x1.toFixed(2) + '% + 4px)">'
          + esc(v(g.ac)) + '</span></td>';
      }
      var cls = g.bon == null ? '' : g.bon ? ' sk-res-bon' : ' sk-res-mauvais', ec = '', ep = '';
      if (d.ref) {
        if (pct || g.ecart == null) ec = '<td class="sk-res-ecart"><span class="sk-res-axe" aria-hidden="true"></span><span class="sk-res-v sk-res-pt' + cls
          + '">' + esc(pct ? t.pt(g.ecart) : t.ecart(g.ecart)) + '</span></td>';
        else {
          var w = Math.abs(g.ecart) / demi * 30, droite = g.ecart >= 0;
          ec = '<td class="sk-res-ecart"><span class="sk-res-axe" aria-hidden="true"></span><span class="sk-res-e' + cls + '" aria-hidden="true" style="'
            + (droite ? 'left:50%' : 'right:50%') + ';width:' + Math.max(0.6, w).toFixed(2) + '%"></span><span class="sk-res-v' + cls + '" style="'
            + (droite ? 'left:calc(' + (50 + w).toFixed(2) + '% + 4px)' : 'right:calc(' + (50 + w).toFixed(2) + '% + 4px)') + '">'
            + esc(t.ecart(g.ecart)) + '</span></td>';
        }
        ep = '<td class="sk-num' + cls + '">' + esc(t.pct(g.ecartPct, true)) + '</td>';
      }
      return '<tr class="' + (fort ? 'sk-res-somme' : pct ? 'sk-res-ratio' : 'sk-res-poste') + (clic ? ' sk-clic' : '') + '"' + (clic ? attrClicSouris(o, g) : '')
        + attrTip(tip) + '><th scope="row">' + esc(signe) + lib + note + '</th>' + (d.ref ? '<td class="sk-num">' + esc(v(g.ref)) + '</td>' : '')
        + cas + ec + ep + '</tr>';
    }).join('');
    var notes = d.rangs.filter(function (g) { return g.numNote; }).map(function (g) {
      var ecart = d.ref && g.ecartPct != null ? ' <span class="' + (g.bon == null ? '' : g.bon ? 'sk-res-bon' : 'sk-res-mauvais') + '">'
        + (g.ecart > 0 ? '▲' : g.ecart < 0 ? '▼' : '=') + ' '
        + esc(t.pct(g.ecartPct, true)) + '</span>' : '';
      return '<li><span class="sk-res-n" aria-hidden="true">' + g.numNote + '</span><div><b>' + esc(g.libelle) + ' ' + esc((g.genre === 'ratio' ? t.pct : t.val)(g.ac))
        + '</b>' + ecart + '<br>' + esc(g.note) + '</div></li>';
    }).join('');
    var aria = C.T('ariaResultat', { periode: periode, ref: lr || '—' });
    return '<p class="sk-res-periode">' + esc(periode) + (d.ref ? ' · ' + esc(lac) + ' / ' + esc(lr) + (d.ref === 'precedent' ? ' (' + (d.annee - 1) + ')' : '') : '')
      + '</p><div class="sk-res">' + '<div class="sk-table-zone sk-res-zone" tabindex="0" role="region" aria-label="' + esc(aria) + '"><table class="sk-table sk-res-table">'
      + tete + '<tbody>' + corps + '</tbody></table></div>'
      + (notes ? '<aside class="sk-res-notes" aria-label="' + esc(C.T('resNotes')) + '"><ol>' + notes + '</ol></aside>' : '') + '</div>';
  }
  // ── Constat : des phrases qui disent le chiffre clé, recalculées sur les lignes (filtres compris) ──
  // { type: 'constat', mesure, decimales?, suffixe?, format?, sujet?, dimension?, comparer?, phrases? }
  //   sujet : ce que mesure la tuile, en début de phrase (« Le chiffre d'affaires » ; défaut : texte constatSujet, « Le total ») ;
  //   comparer : comme pour un KPI (periode, valeur fixe ou lignes ; sens ; affichage 'points' ou 'ecart') → variation et évolution
  //   (« en hausse de 12,3 % », « en baisse de 0,4 pt ») ;
  //   dimension : classement des valeurs → premier, dernier et, avec comparer.periode ou comparer.lignes, plus forte hausse et baisse ;
  //   phrases : texte (ou liste de textes, ou fonction(valeurs, lignes) → texte | liste) avec des trous {nom} ; sans phrases, des
  //   phrases écrites d'après ce qui est calculable. Une phrase dont un trou n'est pas calculable (pas de période, une seule valeur…)
  //   est retirée ; un nom inconnu reste écrit tel quel (faute de frappe visible). La 1ʳᵉ phrase est mise en avant, les autres en liste.
  // Trous : valeur, sujet, periode, reference, valeurRef, variation, ecart, evolution, premier, premierValeur, premierPart, dernier,
  //   dernierValeur, dernierPart, nombre (valeurs de la dimension), hausse, hausseVariation, baisse, baisseVariation, lignes.
  var CONSTAT_TROUS = ['valeur', 'sujet', 'periode', 'reference', 'valeurRef', 'variation', 'ecart', 'evolution', 'premier', 'premierValeur',
    'premierPart', 'dernier', 'dernierValeur', 'dernierPart', 'nombre', 'hausse', 'hausseVariation', 'baisse', 'baisseVariation', 'lignes'];
  // Écart entre une valeur et sa référence : en % (en points pour une part), signé → { e, pct, txt } ; null sans les deux valeurs.
  // affichage (comme comparer.affichage d'un KPI) : 'points' → écart en points ; 'ecart' → écart dans l'unité de la mesure (t)
  function ecartConstat(v, ref, m, C, aff, t) {
    if (v == null || ref == null) return null;
    var e = v - ref, signe = e > 0 ? '+' : e < 0 ? '−' : '';
    if (aff === 'ecart') return { e: e, pct: e, txt: signe + t(Math.abs(e)) };
    if (m.type === 'part' || aff === 'points') return { e: e, pct: e, txt: signe + C.T('kpiPoints', { n: C.fmtDec(Math.abs(e), 1) }) };
    if (!ref) return null;
    var p = e / Math.abs(ref) * 100;
    return { e: e, pct: p, txt: signe + C.fmtDec(Math.abs(p), Math.abs(p) < 100 ? 1 : 0) + ' %' };
  }
  // Valeurs d'un constat : { nom: { txt, ton? } } (ton : 'bon' | 'mauvais', pour l'évolution) ; un trou absent n'est pas calculable.
  function valeursConstat(x) {
    var cf = x.cf, C = x.C, m = cf.mesure || { type: 'compte' }, t = texteMesure(cf, C), V = dico();
    var per = periodeKpi(cf.comparer, x.lignes), L = per ? per.lignes : x.lignes, cp = cf.comparer && typeof cf.comparer === 'object' ? cf.comparer : null;
    var met = function (k, txt, ton) { if (txt != null && txt !== '') V[k] = { txt: String(txt), ton: ton }; };
    var sujet = cf.sujet != null && String(cf.sujet).trim() ? String(cf.sujet).trim() : C.T('constatSujet');
    met('sujet', sujet); met('lignes', C.fmtDec(L.length, 0));
    var v = L.length ? calculer(L, m) : null;
    if (v != null) met('valeur', t(v));
    if (per && per.courante != null) met('periode', per.courante);
    // référence : période précédente, lignes de référence ou valeur fixe
    var ref = null, libRef = null;
    if (cp) {
      if (per) { if (per.ref) ref = calculer(per.ref, m); libRef = per.reference; }
      else if (Array.isArray(cp.lignes)) { ref = calculer(cp.lignes, m); libRef = cp.libelle != null ? String(cp.libelle) : C.T('constatRef'); }
      else if (num(cp.valeur) != null) ref = num(cp.valeur);
    }
    var aff = cp && cp.affichage, ec = ecartConstat(v, ref, m, C, aff, t);
    if (ec) {
      var s = cp.sens === 'baisse' || cp.sens === 'neutre' ? cp.sens : 'hausse';
      var bon = ec.e === 0 || s === 'neutre' ? null : s === 'baisse' ? ec.e < 0 : ec.e > 0, ton = bon === true ? 'bon' : bon === false ? 'mauvais' : null;
      met('valeurRef', t(ref)); met('reference', libRef != null ? libRef : t(ref));
      met('variation', ec.txt, ton); met('ecart', (ec.e > 0 ? '+' : ec.e < 0 ? '−' : '') + t(Math.abs(ec.e)), ton);
      var abs = ec.txt.replace(/^[+−]/, '');
      met('evolution', ec.e > 0 ? C.T('constatEnHausse', { v: abs }) : ec.e < 0 ? C.T('constatEnBaisse', { v: abs }) : C.T('constatStable'), ton);
      V.favorable = bon; V.signe = ec.e;
    }
    // classement : toutes les valeurs de la dimension (ni top N ni « Autres »), valeurs absentes écartées
    if (cf.dimension && L.length) {
      var dimT = Object.assign({}, cf, { dimension: Object.assign({}, cf.dimension, { top: null, autres: false }), series: null });
      var its = agreger(L, dimT, C).filter(function (i) { return !i.estAutres && i.valeur != null; })
        .sort(function (a, b) { return b.valeur - a.valeur; });
      var tot = additive(m) ? v : null, part = function (i) { return tot ? pctTxt(i.valeur, tot) : null; };
      met('nombre', C.fmtDec(its.length, 0)); V.n = its.length;
      if (its.length) { met('premier', its[0].libelle); met('premierValeur', t(its[0].valeur)); met('premierPart', part(its[0])); }
      if (its.length > 1) { var d = its[its.length - 1]; met('dernier', d.libelle); met('dernierValeur', t(d.valeur)); met('dernierPart', part(d)); }
      // plus forte hausse et plus forte baisse d'une valeur entre la référence et la période courante
      var lRef = per ? per.ref : cp && Array.isArray(cp.lignes) ? cp.lignes : null;
      if (lRef) {
        var refs = dico(), h = null, b = null;
        agreger(lRef, dimT, C).forEach(function (i) { refs[i.cle] = i.valeur; });
        its.forEach(function (i) {
          var e = ecartConstat(i.valeur, refs[i.cle] != null ? refs[i.cle] : null, m, C, aff, t);
          if (!e) return;
          if (e.pct > 0 && (!h || e.pct > h.e.pct)) h = { i: i, e: e };
          if (e.pct < 0 && (!b || e.pct < b.e.pct)) b = { i: i, e: e };
        });
        if (h) { met('hausse', h.i.libelle); met('hausseVariation', h.e.txt); }
        if (b) { met('baisse', b.i.libelle); met('baisseVariation', b.e.txt); }
      }
    }
    return V;
  }
  // Phrases écrites d'après ce qui est calculable (sans « phrases ») : chiffre et évolution ; avec au moins deux valeurs classées,
  // premier, dernier (trois valeurs ou plus), plus forte hausse, plus forte baisse.
  function phrasesAuto(V, C) {
    var l = [];
    var quand = V.periode ? C.T('constatQuand', { periode: '{periode}' }) : '';
    var cmp = V.evolution ? C.T('constatCompare', { evolution: '{evolution}', reference: V.periode || V.reference.txt !== V.valeurRef.txt
      ? '{reference} ({valeurRef})' : '{reference}' }) : '';
    l.push(C.T('constatValeur', { quand: quand, compare: cmp }));
    if (!(V.n >= 2)) return l;   // classement : au moins deux valeurs (une seule « en tête » avec 100 % ne dit rien)
    if (V.premier) l.push(C.T('constatPremier', { part: V.premierPart ? C.T('constatPart', { p: '{premierPart}' }) : '' }));
    if (V.dernier && V.n >= 3) l.push(C.T('constatDernier'));
    if (V.hausse) l.push(C.T('constatHausse'));
    if (V.baisse) l.push(C.T('constatBaisse'));
    return l;
  }
  function dessinConstat(x) {
    var cf = x.cf, C = x.C, V = valeursConstat(x);
    if (!V.valeur) return { items: [], html: htmlVide(x.o) };
    var ph = typeof cf.phrases === 'function' ? cf.phrases(valeursPubliques(V), x.lignes) : cf.phrases;
    var liste = (Array.isArray(ph) ? ph : ph != null && String(ph).trim() ? [ph] : phrasesAuto(V, C))
      .map(function (p) { return p == null ? '' : String(p).trim(); }).filter(Boolean);
    // trous → valeurs en gras (évolution colorée selon le sens) ; phrase retirée si un trou connu n'est pas calculable
    var rendues = liste.map(function (p) {
      var manque = false;
      var h = esc(p).replace(/\{(\w+)\}/g, function (tout, k) {
        if (CONSTAT_TROUS.indexOf(k) < 0) return tout;
        var e = V[k]; if (!e) { manque = true; return ''; }
        if (k === 'sujet' || k === 'periode' || k === 'reference' || k === 'lignes') return esc(e.txt);
        return '<strong class="sk-constat-v' + (e.ton ? ' sk-' + e.ton : '') + '">' + esc(e.txt) + '</strong>';
      });
      return manque ? null : h.charAt(0) === '<' || !h ? h : h.charAt(0).toUpperCase() + h.slice(1);
    }).filter(function (h) { return h; });
    if (!rendues.length) return { items: [], html: htmlVide(x.o) };
    var ton = V.favorable === true ? ' sk-bon' : V.favorable === false ? ' sk-mauvais' : '';
    // flèche selon le sens de l'écart (▲ hausse, ▼ baisse) ; sa couleur, selon qu'il est favorable ou non (ton du bloc)
    var fleche = V.signe ? '<span class="sk-constat-fleche" aria-hidden="true">' + (V.signe > 0 ? '▲' : '▼') + '</span>' : '';
    return { items: [], html: '<div class="sk-constat' + ton + '"' + (cf.couleur ? ' style="--sk-constat:' + cssCouleur(cf.couleur) + '"' : '') + '>'
      + '<p class="sk-constat-tete">' + fleche + rendues[0] + '</p>'
      + (rendues.length > 1 ? '<ul class="sk-constat-liste">' + rendues.slice(1).map(function (h) { return '<li>' + h + '</li>'; }).join('') + '</ul>' : '')
      + '</div>' };
  }
  // valeurs passées à phrases(valeurs, lignes) : { nom: texte } et favorable (true, false ou null)
  function valeursPubliques(V) {
    var o = {}; CONSTAT_TROUS.forEach(function (k) { if (V[k]) o[k] = V[k].txt; });
    o.favorable = V.favorable === undefined ? null : V.favorable; return o;
  }
  // ── Graphe de connaissances (type 'graphe') ───────────────────────────────────
  // Une ligne = une relation : source → cible, nommée par la colonne relation (facultative). Les nœuds sont les valeurs de source et
  // de cible (même nom = même nœud) ; leur type (colonnes typeSource / typeCible, facultatives) donne la couleur (couleurs { type:
  // couleur }, sinon la palette) et la légende cliquable (types affichés). Plusieurs lignes identiques (source, relation, cible) font
  // une seule flèche, plus épaisse (nombre de lignes, ou somme de la mesure). Taille d'un nœud : ses relations.
  //   source / cible / relation / typeSource / typeCible : nom de colonne ou { champ } ; maxNoeuds (150 : les plus reliés au-delà) ;
  //   etiquettes : 'auto' (défaut : toutes jusqu'à 40 nœuds, sinon les 20 plus reliés ; moitié moins sur tuile étroite) | 'toutes' |
  //   'aucune' ; centre (nœud de départ)
  //   et sauts (1 ou 2) : voisinage d'un nœud, aussi choisi dans la tuile (« Centrer sur ») ; detail (au clic sur un nœud : ses lignes ;
  //   sur une flèche : les siennes).
  // Disposition par forces (Fruchterman-Reingold), déterministe : mêmes données → même dessin. Clic ou Entrée sur un nœud : lui, ses
  // voisins et leurs relations restent en avant, le reste s'estompe (second clic : tout revient).
  var GRAPHE_MAX = 150, GRAPHE_LISTE = 2000, grapheN = 0;
  function champGr(x) { return x == null ? null : typeof x === 'string' ? x : x.champ || null; }
  function preparerGraphe(lignes, cf, C, vue, filtrer, couleurDefaut) {
    var cS = champGr(cf.source), cC = champGr(cf.cible), cR = champGr(cf.relation);
    var cTS = champGr(cf.typeSource) || (cf.source && cf.source.type) || null, cTC = champGr(cf.typeCible) || (cf.cible && cf.cible.type) || null;
    var m = cf.mesure || { type: 'compte' }, poids = m.type === 'somme' && m.champ ? lecteur(m.champ) : null;
    var noeuds = [], parNom = new Map(), liens = [], parLien = new Map(), types = [], parType = new Map();
    function noeud(nom, type) {
      var n = parNom.get(nom);
      if (!n) {
        n = { cle: 'n' + noeuds.length, nom: nom, libelle: uneLigne(nom) || C.T('vide'), type: type, valeur: 0, lignes: [], voisins: new Set() };
        noeuds.push(n); parNom.set(nom, n);
      } else if (n.type == null && type != null) n.type = type;
      return n;
    }
    (lignes || []).forEach(function (r) {
      var s = r == null ? null : r[cS], c = r == null ? null : r[cC];
      if (estVide(s) || estVide(c)) return;
      var tS = cTS && !estVide(r[cTS]) ? String(r[cTS]) : null, tC = cTC && !estVide(r[cTC]) ? String(r[cTC]) : null;
      var a = noeud(String(s), tS), b = noeud(String(c), tC), rel = cR && !estVide(r[cR]) ? String(r[cR]) : '';
      var w = poids ? num(poids(r)) || 0 : 1, k = a.cle + '\u0001' + rel + '\u0001' + b.cle, l = parLien.get(k);
      if (!l) { l = { cle: 'l' + liens.length, a: a, b: b, relation: rel, valeur: 0, lignes: [] }; liens.push(l); parLien.set(k, l); }
      l.valeur += w; l.lignes.push(r);
      a.valeur += w; a.lignes.push(r);
      if (b !== a) { b.valeur += w; b.lignes.push(r); a.voisins.add(b); b.voisins.add(a); }
    });
    noeuds.forEach(function (n) {
      var t = n.type == null ? '' : n.type;
      if (!parType.has(t)) {
        var coul = cf.couleurs && propre(cf.couleurs, t) ? cf.couleurs[t] : null;
        var T = { cle: t, libelle: uneLigne(t) || C.T('grapheSansType'), couleur: coul || null };
        parType.set(t, T); types.push(T);
      }
    });
    types.forEach(function (T, i) { if (!T.couleur) T.couleur = types.length === 1 && couleurDefaut ? couleurDefaut : C.palette[i % C.palette.length]; });
    noeuds.forEach(function (n) { n.couleur = parType.get(n.type == null ? '' : n.type).couleur; n.degre = n.voisins.size; });
    // types affichés (légende) → nœuds visibles ; puis voisinage du centre ; puis les plus reliés
    var vis = cTS || cTC ? (types.length > 1 && filtrer ? filtrer(types, noeuds, function (n) { return n.type == null ? '' : n.type; }) : noeuds) : noeuds;
    var garde = new Set(vis), choix = vis.slice().sort(function (p, q) { return p.nom.localeCompare(q.nom, C.langue); }).slice(0, GRAPHE_LISTE);
    var nomCentre = vue && vue.centre != null ? vue.centre : cf.centre != null ? String(cf.centre) : '';
    var centre = nomCentre !== '' && parNom.has(nomCentre) && garde.has(parNom.get(nomCentre)) ? parNom.get(nomCentre) : null;
    var sauts = Number(vue && vue.sauts != null ? vue.sauts : cf.sauts) === 2 ? 2 : 1;
    if (centre) {
      var pris = new Set([centre]), front = [centre];
      for (var s = 0; s < sauts; s++) {
        var suiv = [];
        front.forEach(function (n) { n.voisins.forEach(function (v) { if (garde.has(v) && !pris.has(v)) { pris.add(v); suiv.push(v); } }); });
        front = suiv;
      }
      vis = vis.filter(function (n) { return pris.has(n); });
    }
    var total = vis.length, max = Math.max(2, Math.floor(num(cf.maxNoeuds) || GRAPHE_MAX));
    if (vis.length > max) {
      var rang = vis.slice().sort(function (p, q) { return (q === centre) - (p === centre) || q.valeur - p.valeur || q.degre - p.degre; });
      var gardes = new Set(rang.slice(0, max));
      vis = vis.filter(function (n) { return gardes.has(n); });
    }
    garde = new Set(vis);
    var lv = liens.filter(function (l) { return garde.has(l.a) && garde.has(l.b); });
    // relations, voisins et lignes (détail) d'un nœud : recalculés sur les flèches retenues (types masqués, voisinage, limite)
    vis.forEach(function (n) { n.valeur = 0; n.lignes = []; n.voisins = new Set(); });
    lv.forEach(function (l) {
      var ajouter = function (n) { n.valeur += l.valeur; l.lignes.forEach(function (r) { n.lignes.push(r); }); };
      ajouter(l.a);
      if (l.b !== l.a) { ajouter(l.b); l.a.voisins.add(l.b); l.b.voisins.add(l.a); }
    });
    vis.forEach(function (n) { n.degre = n.voisins.size; });
    return { noeuds: vis, liens: lv, types: types, total: total, tous: noeuds.length, centre: centre, sauts: sauts, choix: choix,
      champs: !!(cS && cC), mesure: m };
  }
  // Disposition (à la ForceAtlas2) de chaque morceau connexe : spirale de départ (les plus reliés au centre), puis forces —
  // répulsion entre tous les nœuds, plus forte entre nœuds très reliés (les grands carrefours s'écartent, les feuilles restent près
  // de leur voisin), attraction le long des relations proportionnelle à la distance, léger rappel vers le centre — et
  // refroidissement. Les morceaux sont ensuite rangés en rangées (le plus grand d'abord), puis le tout est cadré dans W × H.
  function forcesGraphe(noeuds, liens) {
    var n = noeuds.length;
    noeuds.slice().sort(function (p, q) { return q.m - p.m || q.valeur - p.valeur; })
      .forEach(function (p, i) { var a = i * 2.39996, r = 6 * Math.sqrt(i); p.x = r * Math.cos(a); p.y = r * Math.sin(a); });
    if (n < 2) return;
    var iter = n < 60 ? 450 : 300, t = 6, kr = 12, kg = 0.6;
    for (var it = 0; it < iter; it++) {
      var i, j, p, q, dx, dy, d2, f;
      for (i = 0; i < n; i++) { noeuds[i].dx = 0; noeuds[i].dy = 0; }
      for (i = 0; i < n; i++) {
        p = noeuds[i];
        for (j = i + 1; j < n; j++) {
          q = noeuds[j]; dx = p.x - q.x; dy = p.y - q.y; d2 = dx * dx + dy * dy || 0.01;
          f = kr * p.m * q.m / d2; p.dx += dx * f; p.dy += dy * f; q.dx -= dx * f; q.dy -= dy * f;
        }
      }
      liens.forEach(function (l) {
        if (l.a === l.b) return;
        var ex = l.a.x - l.b.x, ey = l.a.y - l.b.y;
        l.a.dx -= ex; l.a.dy -= ey; l.b.dx += ex; l.b.dy += ey;
      });
      for (i = 0; i < n; i++) {
        p = noeuds[i];
        var dc = Math.sqrt(p.x * p.x + p.y * p.y) || 1;
        p.dx -= p.x / dc * kg * p.m; p.dy -= p.y / dc * kg * p.m;
        var dd = Math.sqrt(p.dx * p.dx + p.dy * p.dy) || 1, pas = Math.min(dd / p.m, t);
        p.x += p.dx / dd * pas; p.y += p.dy / dd * pas;
      }
      t = Math.max(0.05, t * 0.99);
    }
  }
  function disposerGraphe(noeuds, liens, W, H, marge) {
    var n = noeuds.length;
    if (!n) return;
    // degré parmi les relations dessinées (pas celui du graphe complet : légende, voisinage, limite) ; morceaux connexes
    var morceau = new Map(), voisins = new Map();
    noeuds.forEach(function (p) { p.m = 1; voisins.set(p, []); });
    liens.forEach(function (l) { if (l.a !== l.b) { l.a.m++; l.b.m++; voisins.get(l.a).push(l.b); voisins.get(l.b).push(l.a); } });
    var morceaux = [];
    noeuds.forEach(function (p) {
      if (morceau.has(p)) return;
      var m = { noeuds: [], liens: [] }, pile = [p]; morceau.set(p, m); morceaux.push(m);
      var ajouter = function (v) { if (!morceau.has(v)) { morceau.set(v, m); pile.push(v); } };
      while (pile.length) { var q = pile.pop(); m.noeuds.push(q); voisins.get(q).forEach(ajouter); }
    });
    liens.forEach(function (l) { morceau.get(l.a).liens.push(l); });
    morceaux.forEach(function (m) {
      forcesGraphe(m.noeuds, m.liens);
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      m.noeuds.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
      var bord = 8 + 0.08 * Math.max(x1 - x0, y1 - y0);
      m.x0 = x0 - bord; m.y0 = y0 - bord; m.w = x1 - x0 + 2 * bord; m.h = y1 - y0 + 2 * bord;
    });
    // rangées : largeur visée d'après la surface totale et les proportions de la tuile
    morceaux.sort(function (a, b) { return b.noeuds.length - a.noeuds.length || b.w * b.h - a.w * a.h; });
    var aire = morceaux.reduce(function (s, m) { return s + m.w * m.h; }, 0), large = Math.max(morceaux[0].w, Math.sqrt(aire * W / H));
    var x = 0, y = 0, hr = 0;
    morceaux.forEach(function (m) {
      if (x > 0 && x + m.w > large) { x = 0; y += hr; hr = 0; }
      var dx = x - m.x0, dy = y - m.y0;
      m.noeuds.forEach(function (p) { p.x += dx; p.y += dy; });
      x += m.w; hr = Math.max(hr, m.h);
    });
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    noeuds.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    // échelle propre à chaque axe (le graphe occupe la tuile), l'une au plus 1,8 fois l'autre (formes peu déformées)
    var ex = (W - 2 * marge.x) / Math.max(1e-6, x1 - x0), ey = (H - marge.haut - marge.bas) / Math.max(1e-6, y1 - y0), lim = n < 4 ? 14 : 1e6;
    ex = Math.min(ex, ey * 1.8, lim); ey = Math.min(ey, ex * 1.8, lim);
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, my = marge.haut + (H - marge.haut - marge.bas) / 2;
    noeuds.forEach(function (p) { p.x = W / 2 + (p.x - cx) * ex; p.y = my + (p.y - cy) * ey; });
  }
  function dessinGraphe(x) {
    var cf = x.cf, C = x.C, o = x.o;
    var d = preparerGraphe(x.lignes, cf, C, x.vue, x.filtrer, o.couleur);
    if (!d.champs) return { refus: C.T('grapheChamps') };
    if (!d.tous) return { items: [], html: htmlVide(o) };
    var ctrl = liste(C.T('grapheCentre'), 'centre', [['', C.T('grapheTout')]].concat(d.choix.map(function (n) {
      return [n.nom, n.nom + (n.type ? ' (' + n.type + ')' : '')]; })), d.centre ? d.centre.nom : '')
      + (d.centre ? segment(C.T('grapheSauts'), 'sauts', [['1', C.T('grapheSaut1')], ['2', C.T('grapheSaut2')]], String(d.sauts)) : '');
    var r = htmlGraphe(d, cf, C, o);
    return { items: d.noeuds.concat(d.liens), html: '<div class="sk-res-ctrl sk-gr-ctrl">' + ctrl + '</div>' + r.html,
      apres: function (corps) { var svg = corps.querySelector('svg.sk-graphe'); if (svg) activerGraphe(svg, r.voisins); } };
  }
  // Mise en avant d'un nœud (clic, Entrée ou Espace) ou d'une flèche (clic) : classes sk-gr-focus (SVG), sk-voisin, sk-choisi.
  function activerGraphe(svg, voisins) {
    var choisi = null;
    function poser(cle) {
      choisi = cle === choisi ? null : cle;
      svg.classList.toggle('sk-gr-focus', choisi != null);
      var garde = choisi == null ? {} : voisins[choisi] || {};
      [].forEach.call(svg.querySelectorAll('[data-sk-gr]'), function (e) {
        var k = e.getAttribute('data-sk-gr');
        e.classList.toggle('sk-choisi', k === choisi); e.classList.toggle('sk-voisin', garde[k] === true);
        if (e.hasAttribute('aria-pressed')) e.setAttribute('aria-pressed', k === choisi ? 'true' : 'false');
      });
    }
    svg.addEventListener('click', function (e) { var g = e.target.closest('[data-sk-gr]'); if (g) poser(g.getAttribute('data-sk-gr')); });
    svg.addEventListener('keydown', function (e) {
      var g = e.target.closest('.sk-gr-noeud');
      if (g && (e.key === 'Enter' || e.key === ' ')) { if (!g.hasAttribute('data-sk-cle')) e.preventDefault(); poser(g.getAttribute('data-sk-gr')); }
    });
  }
  function htmlGraphe(d, cf, C, o) {
    var N = d.noeuds, L = d.liens, n = N.length;
    // tuile étroite (téléphone) : cadre en portrait, nœuds plus petits, moins de noms écrits
    var W = Math.max(300, Math.round(o.largeur || 640)), etroit = W < 520;
    var H = o.hauteur || Math.round(n <= 6 ? 300 : Math.max(340, Math.min(620, W * (etroit ? 1.35 : 0.62))));
    var vmax = Math.max.apply(null, N.map(function (p) { return p.valeur; }).concat([1]));
    N.forEach(function (p) { p.r = (etroit ? 5 : 6) + (etroit ? 7 : 12) * Math.sqrt(Math.max(0, p.valeur) / vmax); });
    disposerGraphe(N, L, W, H, { x: etroit ? 40 : 70, haut: 28, bas: 30 });
    var mode = cf.etiquettes === 'toutes' || cf.etiquettes === 'aucune' ? cf.etiquettes : 'auto';
    var nbNoms = etroit ? 10 : 20, vus = new Set(mode === 'toutes' || (mode === 'auto' && n <= 2 * nbNoms) ? N
      : mode === 'auto' ? N.slice().sort(function (p, q) { return q.valeur - p.valeur; }).slice(0, nbNoms) : []);
    if (d.centre && mode !== 'aucune') vus.add(d.centre);
    var relVues = mode === 'toutes' || (mode === 'auto' && L.length <= (etroit ? 15 : 30));
    var wv = L.map(function (l) { return l.valeur; }), wmin = wv.length ? minListe(wv) : 0, wmax = wv.length ? maxListe(wv) : 0;
    var epais = function (v) { return wmax > wmin ? 1 + 3 * (v - wmin) / (wmax - wmin) : 1.2; };
    var txtV = texteMesure({ mesure: d.mesure, decimales: cf.decimales, suffixe: cf.suffixe, format: cf.format }, C);
    var compte = d.mesure.type !== 'somme';
    var nbRel = function (v) { return compte ? C.T(v < 2 ? 'grapheRelation1' : 'grapheRelations', { n: C.fmt(v) }) : txtV(v); };
    var voisins = {}, id = 'skgr' + (++grapheN), f = function (v) { return v.toFixed(1); };
    N.forEach(function (p) { voisins[p.cle] = {}; });
    // flèches : plusieurs entre deux mêmes nœuds → arcs écartés ; une boucle (source = cible) au-dessus du nœud
    var paires = new Map();
    L.forEach(function (l) {
      var pk = l.a.cle < l.b.cle ? l.a.cle + '|' + l.b.cle : l.b.cle + '|' + l.a.cle;
      if (!paires.has(pk)) paires.set(pk, []);
      paires.get(pk).push(l);
    });
    var sL = '';
    L.forEach(function (l) {
      var A = l.a, B = l.b, groupe = paires.get(A.cle < B.cle ? A.cle + '|' + B.cle : B.cle + '|' + A.cle), k = groupe.indexOf(l), trace, lx, ly;
      if (A === B) {
        var dec = k * 10;
        trace = 'M' + f(A.x - A.r * 0.6) + ' ' + f(A.y - A.r * 0.8) + ' C' + f(A.x - A.r - 22 - dec) + ' ' + f(A.y - A.r - 34 - dec) + ' '
          + f(A.x + A.r + 22 + dec) + ' ' + f(A.y - A.r - 34 - dec) + ' ' + f(A.x + A.r * 0.6) + ' ' + f(A.y - A.r * 0.8);
        lx = A.x; ly = A.y - A.r - 30 - dec;
      } else {
        var sens = A.cle < B.cle ? 1 : -1, c = (k - (groupe.length - 1) / 2) * 26 * sens;
        var dx = B.x - A.x, dy = B.y - A.y, lg = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / lg, ny = dx / lg;
        var qx = (A.x + B.x) / 2 + nx * c * 2, qy = (A.y + B.y) / 2 + ny * c * 2;
        var u = function (px, py, tx, ty, r) {
          var ex = tx - px, ey = ty - py, e = Math.sqrt(ex * ex + ey * ey) || 1; return [px + ex / e * r, py + ey / e * r];
        };
        var s0 = u(A.x, A.y, qx, qy, A.r + 1), s1 = u(B.x, B.y, qx, qy, B.r + 3);
        trace = 'M' + f(s0[0]) + ' ' + f(s0[1]) + ' Q' + f(qx) + ' ' + f(qy) + ' ' + f(s1[0]) + ' ' + f(s1[1]);
        lx = 0.25 * s0[0] + 0.5 * qx + 0.25 * s1[0]; ly = 0.25 * s0[1] + 0.5 * qy + 0.25 * s1[1];
      }
      voisins[l.cle] = {}; voisins[l.cle][A.cle] = voisins[l.cle][B.cle] = true;
      if (A !== B) { voisins[A.cle][B.cle] = true; voisins[B.cle][A.cle] = true; }
      voisins[A.cle][l.cle] = voisins[B.cle][l.cle] = true;
      var tip = A.nom + ' — ' + (l.relation || C.T('grapheLien')) + ' → ' + B.nom + (compte && l.valeur === 1 ? '' : ' : ' + nbRel(l.valeur));
      sL += '<g class="sk-gr-lien' + (o.clic ? ' sk-clic' : '') + '" data-sk-gr="' + l.cle + '"' + attrClicSouris(o, l) + attrTip(tip) + '>'
        + '<path d="' + trace + '" class="sk-gr-zone"/>'
        + '<path d="' + trace + '" class="sk-gr-trait" stroke-width="' + epais(l.valeur).toFixed(1) + '" marker-end="url(#' + id + ')"/>'
        + (l.relation && mode !== 'aucune' ? txtX(lx, ly + 3, couper(l.relation, 120), 'middle', 'sk-gr-rel' + (relVues ? '' : ' sk-gr-cache')) : '') + '</g>';
    });
    var sN = N.map(function (p) {
      var info = p.nom + (p.type ? ' (' + p.type + ')' : '') + ' : ' + nbRel(p.valeur) + ' · ' + C.T(p.degre < 2 ? 'grapheVoisin1' : 'grapheVoisins', { n: p.degre });
      return '<g class="sk-gr-noeud' + (p === d.centre ? ' sk-gr-centre' : '') + '" data-sk-gr="' + p.cle + '"'
        + (o.clic ? ' data-sk-cle="' + esc(p.cle) + '"' + (o.detail ? ' aria-expanded="false"' : '') : ' aria-pressed="false"')
        + ' role="button" tabindex="0" aria-label="' + esc(info) + '"' + attrTip(info) + '>'
        + '<circle cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + Math.max(24, p.r).toFixed(1) + '" class="sk-bande"/>'   // cible ≥ 44 px au doigt
        + '<circle cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + p.r.toFixed(1) + '" fill="' + cssCouleur(p.couleur) + '" class="sk-gr-pt"/>'
        + (mode === 'aucune' ? '' : txtX(p.x, p.y + p.r + 12, couper(p.nom, 150), 'middle', 'sk-gr-nom' + (vus.has(p) ? '' : ' sk-gr-cache'))) + '</g>';
    }).join('');
    var aria = C.T('ariaGraphe', { n: n, l: L.length });
    var sr = '<div class="sk-sr sk-sr-fixe"><p>' + esc(C.T('grapheListe', { n: L.length })) + '</p><ul>'
      + L.slice(0, ALT_MAX).map(function (l) { return '<li>' + esc(l.a.nom + ' — ' + (l.relation || C.T('grapheLien')) + ' → ' + l.b.nom) + '</li>'; }).join('')
      + (L.length > ALT_MAX ? '<li>' + esc(C.T('altPlus', { n: L.length - ALT_MAX })) + '</li>' : '') + '</ul></div>';
    var note = d.total > n ? '<p class="sk-note sk-gr-note">' + esc(C.T('grapheTronque', { n: n, total: d.total })) + '</p>' : '';
    return { voisins: voisins, html: '<div class="sk-gr">' + svgRacine('sk-svg sk-graphe', W, H, true, aria)
      + '<defs><marker id="' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto">'
      + '<path d="M0,0 L10,5 L0,10 z" class="sk-gr-pointe"/></marker></defs>'
      + '<g class="sk-gr-liens">' + sL + '</g><g class="sk-gr-noeuds">' + sN + '</g></svg>' + sr + note + '</div>' };
  }
  // ── Jauge : une valeur entre un minimum et un maximum (demi-cercle) ; radar (plus bas) ───────────────────────────────
  // min (0 par défaut), max (100 pour une part ; sinon, s'il manque, la valeur arrondie au-dessus : 734 → 1 000), seuils :
  // [{ valeur, couleur, libelle? }] — à partir de cette valeur, cette couleur (zones dessinées en bordure ; l'arc de la valeur prend
  // la couleur de sa zone), cible (trait de l'objectif) ; decimales, suffixe, format comme un KPI.
  // max peut être une mesure ({ type, champ } : ex. la somme de l'indemnité potentielle) calculée sur les mêmes lignes ; un seuil peut
  // s'écrire en pourcentage de l'échelle ({ pourcent: 80, couleur }) ; pourcent: true | 'texte' affiche « 83 % » (+ texte) sous la valeur.
  function dessinJauge(x) {
    var cf = x.cf, C = x.C, m = cf.mesure || { type: 'compte' }, v = calculer(x.lignes, m);
    var min = num(cf.min), max = cf.max && typeof cf.max === 'object' ? calculer(x.lignes, cf.max) : num(cf.max);
    if (min == null) min = 0;
    if (max == null) max = m.type === 'part' && min < 100 ? 100 : v != null && v > min ? min + pasRond(v - min) : min + 1;
    if (!(max > min)) return { refus: C.T('jaugeBornes') };
    var seuils = (Array.isArray(cf.seuils) ? cf.seuils : [])
      .map(function (s) {
        var p = num(s && s.pourcent), val = num(s && s.valeur);
        return { valeur: val != null ? val : p != null ? min + p / 100 * (max - min) : null, couleur: s && s.couleur, libelle: s && s.libelle };
      })
      .filter(function (s) { return s.valeur != null && s.couleur; }).sort(function (a, b) { return a.valeur - b.valeur; });
    var it = { cle: 'jauge', libelle: cf.titre || nomMesure(m, C), valeur: v, lignes: x.lignes };
    if (cf.infobulle) it.info = lignesInfo(x.lignes, cf.infobulle, C);
    return { items: [it], html: htmlJauge(it,
      { min: min, max: max, seuils: seuils, cible: num(cf.cible), txt: texteMesure(cf, C), txtB: texteBorne(cf, C), info: cf.info,
        pct: cf.pourcent && v != null ? C.fmtDec((v - min) / (max - min) * 100, 0) + ' %' + (typeof cf.pourcent === 'string' ? ' ' + cf.pourcent : '') : '' },
      x.o) };
  }
  // Bornes et objectif d'une jauge : un entier s'écrit sans décimales (« 50 ans » et non « 50,0 ans »), la valeur garde les siennes.
  function texteBorne(cf, C) {
    var txt = texteMesure(cf, C), entier = texteMesure(Object.assign({}, cf, { decimales: 0 }), C);   // décimales réglées ou par défaut (moyenne)
    return function (v) { return Math.round(v) === v ? entier(v) : txt(v); };
  }
  function htmlJauge(it, j, o) {
    var W = 220, H = 132, cx = 110, cy = 108, R = 84, ep = 20;
    var u = function (v) { return Math.max(0, Math.min(1, (v - j.min) / (j.max - j.min))); };
    var xy = function (t, r) { var a = Math.PI * (1 - t); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    var pt = function (t, r) { var p = xy(t, r); return p[0].toFixed(2) + ' ' + p[1].toFixed(2); };
    var arc = function (t0, t1, r) { return 'M' + pt(t0, r) + ' A' + r + ' ' + r + ' 0 0 1 ' + pt(t1, r); };
    var v = it.valeur, zone = null;
    j.seuils.forEach(function (s) { if (v != null && v >= s.valeur) zone = s; });
    var coul = (zone && zone.couleur) || o.couleur || o.palette[0], tv = v == null ? 0 : u(v);
    var s = '<path d="' + arc(0, 1, R) + '" class="sk-jauge-piste" stroke-width="' + ep + '" fill="none"/>';
    j.seuils.forEach(function (z, k) {
      var fin = k + 1 < j.seuils.length ? j.seuils[k + 1].valeur : j.max, t0 = u(z.valeur), t1 = u(fin);
      if (t1 > t0) s += '<path d="' + arc(t0, t1, R + ep / 2 + 5) + '" stroke="' + cssCouleur(z.couleur) + '" stroke-width="5" fill="none"/>';
    });
    if (tv > 0) s += '<path d="' + arc(0, tv, R) + '" stroke="' + cssCouleur(coul) + '" stroke-width="' + ep + '" fill="none"/>';
    if (j.cible != null) {
      var a = xy(u(j.cible), R - ep / 2 - 4), b = xy(u(j.cible), R + ep / 2 + 4);
      s += '<line x1="' + a[0].toFixed(2) + '" y1="' + a[1].toFixed(2) + '" x2="' + b[0].toFixed(2) + '" y2="' + b[1].toFixed(2) + '" class="sk-jauge-cible"/>';
    }
    var t = String(j.txt(v)), fs = Math.min(30, 150 / Math.max(1, t.length * 0.58));
    s += '<text x="' + cx + '" y="' + (cy - (j.pct ? 30 : 12)) + '" text-anchor="middle" font-size="' + fs.toFixed(1) + '" class="sk-jauge-val">'
      + esc(t) + '</text>' + (j.pct ? '<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" font-size="13" class="sk-jauge-pct">' + esc(j.pct) + '</text>' : '')
      + txtX(cx - R, cy + 16, j.txtB(j.min), 'middle') + txtX(cx + R, cy + 16, j.txtB(j.max), 'middle');
    var tip = [it.libelle + ' : ' + t + ' (' + j.txtB(j.min) + ' – ' + j.txtB(j.max) + ')', j.pct, zone && zone.libelle ? zone.libelle : '',
      j.cible != null ? o.T('cible', { v: j.txtB(j.cible) }) : '', j.info, it.info].filter(Boolean).join('\n');
    var corps = '<g' + (o.clic ? ' class="sk-clic"' + attrClic(o, it) : '') + attrTip(tip) + '><rect x="0" y="0" width="' + W + '" height="' + H
      + '" class="sk-bande"/>' + s + '</g>';
    return '<div class="sk-jauge">' + svgRacine('sk-svg', W, H, o.clic, o.T('ariaJauge', { v: t + (j.pct ? ', ' + j.pct : ''), min: j.txtB(j.min), max: j.txtB(j.max) })) + corps
      + '</svg></div>';
  }


  var RENDUS = {
    histogramme: function (items, o) {
      var m = o.series ? 'empilees' : 'simple';
      return o.orientation === 'horizontale' ? '<div class="sk-contigu">' + htmlBarres(items, o, m) + '</div>' : htmlColonnes(items, o, m, true);
    },
    donut: htmlDonut, pyramide: htmlPyramide, treemap: htmlTreemap, sankey: htmlSankey, combine: htmlCombine,
    lignes: function (items, o) { return htmlCourbes(items, o, false); },
    aires: function (items, o) { return htmlCourbes(items, o, true); },
  };
  function rendre(type, items, o) {
    if (MODES_BARRES[type]) {
      var mode = type === 'barres' && o.series ? 'empilees' : MODES_BARRES[type];
      return o.orientation === 'verticale' ? htmlColonnes(items, o, mode, false) : htmlBarres(items, o, mode);
    }
    return Object.prototype.hasOwnProperty.call(RENDUS, type) ? RENDUS[type](items, o) : htmlVide(o);
  }
  // Options de rendu à partir d'une configuration (bloc) ou d'options directes (dessiner).
  function libMesure(m) { return (m.type || 'compte') + (typeof m.champ === 'string' ? ' ' + m.champ : ''); }
  // Dimension réglable (hauteur, ratio) : un nombre fini > 0 (au plus 10 000), sinon ignorée (valeur par défaut). Jamais une chaîne :
  // la valeur entre telle quelle dans un attribut SVG.
  function positif(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(v, 10000) : undefined; }
  function optionsRendu(cfg, C, el) {
    var m = cfg.mesure || {}, l = el ? el.clientWidth : 0;
    // Treemap et Sankey sont dessinés dans un repère de 100 de large : à l'échelle 1, texte et hauteur sont réglés pour un bloc
    // d'environ 520 px. Bloc plus étroit (téléphone) → plus haut, texte plus grand ; bloc plus large → plus plat. adaptatif: false = échelle 1.
    var echelle = cfg.adaptatif !== false && l > 0 ? Math.max(0.45, Math.min(1.45, 520 / l)) : 1;
    // fmtV : valeur de la mesure suivie de son unité (« 72 ans »), pour les infobulles ; fmt seul pour les axes
    var uM = typeof m.unite === 'string' && m.unite ? ' ' + m.unite : '';
    return { T: C.T, fmt: C.fmt, fmtV: function (v) { return C.fmt(v) + (v == null ? '' : uM); }, fmtNum: C.fmtNum, palette: C.palette, couleur: cfg.couleur, couleurNegative: cfg.couleurNegative,
      legende: cfg.legende, // barres en % : texte de chaque barre — 'part' (défaut), 'nombre' ou 'nombre-part' ; toute autre valeur → 'part'
      affichage: cfg.affichage === 'nombre' || cfg.affichage === 'nombre-part' ? cfg.affichage : 'part',
      // barres en % horizontales : échelle de la piste — 'total' (défaut), 'max' ou 'max-arrondi' ; toute autre valeur → 'total'
      echelleBarres: cfg.echelle === 'max' || cfg.echelle === 'max-arrondi' ? cfg.echelle : 'total',
      ratio: positif(cfg.ratio), hauteur: positif(cfg.hauteur), indice: cfg.indice, libelles: cfg.libelles,
        infobulleRubans: cfg.infobulleRubans,
      series: listeSeries(cfg.series), additif: additive(m),
      unite: typeof m.unite === 'string' ? m.unite : '', clic: !!(cfg.detail || cfg.auClic || cfg.clic), detail: !!cfg.detail,
      echelle: echelle, largeur: l,
      orientation: cfg.orientation === 'verticale' || cfg.orientation === 'horizontale'
        ? cfg.orientation : (cfg.type === 'histogramme' ? 'verticale' : 'horizontale'),
      // graphiques à axes : couleur et libellé de la ligne d'un « combine », libellés des axes d'un nuage
      axes: cfg.axes || {}, fmtDec: C.fmtDec,
      miseEnForme: cfg.miseEnForme && typeof cfg.miseEnForme === 'object' ? cfg.miseEnForme : null,
      libMesure: cfg.libelleMesure || (m.type && m.type !== 'compte' ? libMesure(m) : C.T('lignesMesure')),
      references: Array.isArray(cfg.references) ? cfg.references : [], annotations: Array.isArray(cfg.annotations) ? cfg.annotations : [],
      couleurLigne: cfg.couleurLigne, fmtLigne: typeof cfg.formatLigne === 'function' ? cfg.formatLigne : null,
      libBarres: uneLigne(cfg.libelleBarres || libMesure(m)), libLigne: uneLigne(cfg.libelleLigne || libMesure(cfg.mesureLigne || {})),
      libDim: uneLigne((cfg.dimension || {}).nom || (cfg.dimension || {}).champ || ''), libCol: (cfg.colonnes || {}).nom || (cfg.colonnes || {}).champ || '',
      totaux: cfg.totaux, chaleur: !!cfg.chaleur, maxLignes: positif(cfg.maxLignes),   // table, tableau croisé
      // nom de la catégorie (couleur) d'un nuage / de bulles
      libSerie: uneLigne((cfg.series || {}).nom || (typeof (cfg.series || {}).champ === 'string' ? cfg.series.champ : '')),
      libX: uneLigne((cfg.x || {}).libelle || (cfg.x || {}).champ || 'x'), libY: uneLigne((cfg.y || {}).libelle || (cfg.y || {}).champ || 'y'),
      // bulles et carte : libellé de la taille ; cadrage de la carte
      libTx: !!((cfg.taille || {}).libelle || cfg.libelleTaille),
      libT: uneLigne((cfg.taille || {}).libelle || (cfg.taille || {}).champ || cfg.libelleTaille || libMesure(m)),
      cadrage: cfg.cadrage, sansDonnee: cfg.sansDonnee, cleFond: cfg.cleFond,
      cadrageSans: Array.isArray(cfg.cadrageSans) ? cfg.cadrageSans.filter(function (c) { return typeof c === 'string' || typeof c === 'number'; })
        .map(String) : [] };
  }
  function elem(el) { return typeof el === 'string' ? (doc && doc.getElementById(el)) : el; }

  // Primitive : items déjà préparés (le calcul reste chez l'appelant) → graphique dans `el`.
  function dessiner(el, type, items, options) {
    el = elem(el); if (!el) return;
    options = options || {};
    el.classList.add('sk-bloc');
    var C = contexte(options);
    el.innerHTML = rendre(type, items, optionsRendu(options, C, el));
    alternatives(el, C);
    infobulle.attacher(el);
  }

  // ── Radar : un profil sur plusieurs axes (3 à 12), un polygone par série ─────────────────────────────────────────────
  // Axes, au choix :
  //   variables: [{ champ, libelle? } | 'champ', …] → un axe par colonne numérique ; la mesure (type moyenne par défaut : moyenne,
  //     mediane, somme, min, max ou part { valeur }) est calculée sur chaque colonne ; « une fois par » (distinct) s'applique ;
  //   sinon, dimension → un axe par valeur (top N, ordre, classes : comme des barres), mesure du bloc (toute mesure).
  // series : un polygone par valeur (couleurs, « Autres », légende cliquable) ; sans série, un seul polygone, sa valeur écrite sous
  // chaque axe. Échelle commune aux axes : min (0 par défaut, ou plus bas si une valeur est négative), max (valeur ronde au-dessus de
  // la plus forte ; 100 pour une part) ; une valeur hors des bornes fixées est posée sur la borne, l'infobulle garde la vraie valeur.
  // Valeur absente (moyenne sans donnée) : pas de point, le contour s'interrompt et le polygone n'est pas rempli.
  // Clic (détail) : sur le nom d'un axe (dimension), ou sur un polygone (variables : ses lignes).
  var RADAR_MIN = 3, RADAR_MAX = 12;
  function mesureRadar(cf) {
    var m = cf.mesure || {}, t = m.type;
    return Object.assign({}, m, { type: !t || t === 'compte' || t === 'distinct' ? 'moyenne' : t });
  }
  function preparerRadar(lignes, cf, C, S) {
    var vars = variablesMatrice(cf), axes, polys, items;
    if (vars.length) {   // un axe par colonne, un polygone par série (ou un seul : toutes les lignes)
      var m = mesureRadar(cf), serieDe = S ? affecteurSeries(cf.series, S) : null;
      axes = vars.map(function (v, i) { return { cle: 'v' + i, libelle: v.libelle || '#' + (i + 1) }; });
      var groupes = S ? S.map(function (s) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur, lignes: [] }; })
        : [{ cle: 'radar', libelle: '', lignes: lignes || [] }];
      if (S) {
        var par = dico(); groupes.forEach(function (g) { par[g.cle] = g; });
        (lignes || []).forEach(function (r) { var k = serieDe(r); if (k != null) par[k].lignes.push(r); });
      }
      polys = groupes.map(function (g) {
        g.valeurs = vars.map(function (v) { return calculer(g.lignes, Object.assign({}, m, { champ: v.champ })); });
        if (cf.infobulle) g.info = lignesInfo(g.lignes, cf.infobulle, C);
        g.sansValeur = true;   // un polygone n'a pas UNE valeur : en-tête du détail sans « — valeur »
        return g;
      });
      items = polys;
      return { axes: axes, polys: polys, items: items, mesure: m, parPoly: true };
    }
    items = agreger(lignes, cf, C);
    axes = items;
    // par série, la mesure recalculée sur les lignes de la case : une moyenne, médiane, part… sans ligne reste ABSENTE, jamais 0
    // (agreger compte 0 pour empiler des barres) ; un nombre de lignes ou une somme sans ligne vaut bien 0
    var mS = cf.mesure || { type: 'compte' }, serieS = S ? affecteurSeries(cf.series, S) : null;
    // valeur d'un axe (en-tête du détail) : la mesure sur toutes ses lignes (une moyenne reste une moyenne, pas la somme des séries)
    if (S) items.forEach(function (it) { it.valeur = calculer(it.lignes, mS); });
    polys = S ? S.map(function (s) {
      return { cle: s.cle, libelle: s.libelle, couleur: s.couleur, valeurs: items.map(function (it) {
        var l = it.lignes.filter(function (r) { return serieS(r) === s.cle; });
        return l.length ? calculer(l, mS) : mS.type === 'compte' || mS.type === 'somme' || mS.type === 'distinct' ? 0 : null;
      }) };
    }) : [{ cle: 'radar', libelle: '', valeurs: items.map(function (it) { return it.valeur; }) }];
    return { axes: axes, polys: polys, items: items, mesure: cf.mesure || { type: 'compte' }, parPoly: false };
  }
  function dessinRadar(x) {
    var cf = x.cf, C = x.C, o = x.o, n0 = variablesMatrice(cf).length;
    if (Array.isArray(cf.variables) && (n0 < RADAR_MIN || n0 > RADAR_MAX)) return { refus: C.T('radarVariables', { n: n0, min: RADAR_MIN, max: RADAR_MAX }) };
    var min = num(cf.min), max = num(cf.max);
    if (min != null && max != null && !(max > min)) return { refus: C.T('radarBornes') };
    var d = preparerRadar(x.lignes, cf, C, x.S);
    if (!d.axes.length) return { items: [], html: htmlVide(o) };
    if (d.axes.length < RADAR_MIN || d.axes.length > RADAR_MAX) return { refus: C.T('radarAxes', { n: d.axes.length, min: RADAR_MIN, max: RADAR_MAX }) };
    d.polys.forEach(function (p, i) { p.couleur = p.couleur || (d.polys.length === 1 && o.couleur) || o.palette[i % o.palette.length]; });
    var vis = d.polys.length > 1 && x.filtrer ? x.filtrer(d.polys, d.polys, function (p) { return p.cle; }) : d.polys;
    return { items: vis === d.polys ? d.items : itemsVisibles(d, vis, cf, x.S), html: htmlRadar(d, vis, cf, C, o, min, max) };
  }
  // Séries choisies dans la légende : le détail suit le graphique. En colonnes, les polygones visibles ; par dimension, chaque axe
  // réduit aux lignes des séries visibles, sa valeur recalculée sur elles (même règle qu'une case : sans ligne, 0 ou absente).
  function itemsVisibles(d, vis, cf, S) {
    if (d.parPoly) return vis;
    var garde = dico(), serieS = affecteurSeries(cf.series, S), m = d.mesure;
    vis.forEach(function (p) { garde[p.cle] = true; });
    return d.items.map(function (it) {
      var l = it.lignes.filter(function (r) { return garde[serieS(r)] === true; });
      return Object.assign({}, it, { lignes: l, valeur: l.length ? calculer(l, m) : m.type === 'compte' || m.type === 'somme' || m.type === 'distinct' ? 0 : null });
    });
  }
  function htmlRadar(d, vis, cf, C, o, min, max) {
    var vals = []; vis.forEach(function (p) { p.valeurs.forEach(function (v) { if (v != null) vals.push(v); }); });
    var part = d.mesure.type === 'part', lo = vals.length ? minListe(vals) : 0, hi = vals.length ? maxListe(vals) : 1;
    // échelle arrondie depuis 0 (ou la plus petite valeur, si elle est négative) ; bornes fixées : min, max, 100 pour une part
    var fMax = max != null ? max : part && hi <= 100 ? 100 : undefined;
    var e = echelleY(min != null ? min : Math.min(0, lo), fMax != null ? fMax : hi, false, 5,
      min != null || fMax != null ? { min: min != null ? min : undefined, max: fMax } : null);
    var txt = texteMesure(Object.assign({}, cf, { mesure: d.mesure }), C), txtB = texteBorne(Object.assign({}, cf, { mesure: d.mesure }), C);
    var uM = typeof d.mesure.unite === 'string' && d.mesure.unite ? ' ' + d.mesure.unite : '';
    var val = function (v) { return txt(v) + (v == null ? '' : uM); };
    var n = d.axes.length, seul = vis.length === 1, libs = d.axes.map(function (a) { return String(a.libelle); });
    var W = Math.max(260, Math.round(o.largeur || 420)), lmax = Math.max.apply(null, libs.map(function (l) { return l.length; }));
    var lw = Math.min(W * 0.26, lmax * 6.4 + 6), R = Math.max(50, Math.min(190, W / 2 - lw - 12));
    var marge = seul ? 100 : 76, H = o.hauteur || Math.round(2 * R + marge);
    R = Math.max(30, Math.min(R, (H - marge) / 2));
    var cx = W / 2, cy = H / 2 + (seul ? 4 : 0);
    var ang = function (k) { return -Math.PI / 2 + 2 * Math.PI * k / n; };
    var ray = function (v) { return (Math.max(e.min, Math.min(e.max, v)) - e.min) / (e.max - e.min) * R; };
    var xy = function (k, r) { return [cx + r * Math.cos(ang(k)), cy + r * Math.sin(ang(k))]; };
    var pt = function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); };
    var s = '';
    // grille : un contour par graduation, un rayon par axe ; graduations écrites le long du premier axe (en haut)
    e.ticks.forEach(function (t, i) {
      if (ray(t) <= 0) return;
      s += '<polygon points="' + d.axes.map(function (a, k) { return pt(xy(k, ray(t))); }).join(' ') + '" class="'
        + (i === e.ticks.length - 1 ? 'sk-radar-bord' : 'sk-grille') + '" fill="none"/>';
    });
    d.axes.forEach(function (a, k) { var p = xy(k, R); s += '<line x1="' + cx + '" y1="' + cy.toFixed(1) + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1)
      + '" class="sk-grille"/>'; });
    e.ticks.forEach(function (t) { if (t !== 0 || e.min !== 0) s += txtX(cx + 4, cy - ray(t) - 3, txtB(t), 'start', 'sk-axe-txt sk-radar-grad'); });
    // polygones : contour (interrompu sur une valeur absente) et surface (s'il est complet), un point par valeur avec son infobulle
    vis.forEach(function (p) {
      var coul = cssCouleur(p.couleur), complet = p.valeurs.every(function (v) { return v != null; });
      var xs = p.valeurs.map(function (v, k) { return v == null ? null : xy(k, ray(v)); });
      var trace = complet ? 'M' + xs.map(pt).join(' L') + ' Z' : chemin(xs.concat([xs[0]]));
      var nom = p.libelle ? p.libelle + ' — ' : '';
      var clic = d.parPoly && o.clic;
      s += '<path d="' + trace + '" class="sk-radar-forme' + (clic ? ' sk-clic' : '') + '" stroke="' + coul + '" fill="' + (complet ? coul : 'none') + '"'
        + (clic ? attrClic(o, p) + ' aria-label="' + esc(p.libelle || cf.titre || '') + '"' : '') + '/>';
      xs.forEach(function (q, k) {
        if (!q) return;
        var tip = nom + d.axes[k].libelle + ' : ' + val(p.valeurs[k]) + (p.info ? '\n' + p.info : '');
        s += '<g' + attrTip(tip) + (clic ? attrClicSouris(o, p) : '') + '><circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="10" class="sk-bande"/>'
          + '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.5" fill="' + coul + '" class="sk-radar-pt"/></g>';
      });
    });
    // noms des axes (avec la valeur sous le nom quand un seul polygone est dessiné) ; dimension : cliquables (détail)
    d.axes.forEach(function (a, k) {
      var c = Math.cos(ang(k)), si = Math.sin(ang(k)), p = xy(k, R + 10);
      var ancre = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle', lignesT = [couper(a.libelle, ancre === 'middle' ? lw * 2 : lw)];
      if (seul) lignesT.push(val(vis[0].valeurs[k]));
      var y = si < -0.3 ? p[1] - 8 - (lignesT.length - 1) * 14 : si > 0.3 ? p[1] + 11 : p[1] + 4 - (lignesT.length - 1) * 7;
      var tip = a.libelle + (vis.length ? ' — ' + vis.map(function (q) { return (q.libelle ? q.libelle + ' ' : '') + val(q.valeurs[k]); }).join(' / ') : '')
        + (a.info ? '\n' + a.info : '');
      var clic = !d.parPoly && o.clic;
      // zone de clic d'au moins 44 × 44 px autour du nom (doigt), invisible
      var lt = Math.max.apply(null, lignesT.map(function (l) { return String(l).length; })) * 6.6;
      var hz = Math.max(44, lignesT.length * 14 + 8), lz = Math.max(44, lt + 8);
      var x0 = ancre === 'start' ? p[0] - 4 : ancre === 'end' ? p[0] - lt - 4 : p[0] - lt / 2 - 4, yc = y - 4 + (lignesT.length - 1) * 7;
      if (lz > lt + 8) x0 -= (lz - lt - 8) / 2;
      s += '<g class="sk-radar-axe' + (clic ? ' sk-clic' : '') + '"' + (clic ? attrClic(o, a) + ' aria-label="' + esc(tip.split('\n')[0]) + '"' + attrTip(tip) : '') + '>'
        + (clic ? '<rect x="' + x0.toFixed(1) + '" y="' + (yc - hz / 2).toFixed(1) + '" width="' + lz.toFixed(1) + '" height="' + hz + '" class="sk-bande"/>' : '')
        + lignesT.map(function (l, i) { return txtX(p[0], y + i * 14, l, ancre, i ? 'sk-radar-val' : 'sk-radar-lbl'); }).join('') + '</g>';
    });
    var clicable = o.clic, aria = C.T('ariaRadar', { axes: libs.join(', ') });
    return '<div class="sk-radar">' + svgRacine('sk-svg sk-radar-svg', W, H, clicable, aria) + s + '</svg></div>';
  }
  // ── Alternative textuelle des graphiques dessinés en image ─────────────────────
  // Un SVG role="img" n'expose que son nom (« Diagramme de flux », « Carte proportionnelle ») : ses éléments, même nommés, restent
  // muets pour un lecteur d'écran. Juste après lui, une liste masquée à l'écran (.sk-sr) reprend le texte de chaque infobulle
  // (« Belgique : 130 (59 %) », « Belgique → Hommes : 60 »), soit ce qu'un survol montre ; au plus ALT_MAX éléments. Sans objet :
  // SVG cliquables (role="group" : chaque élément est un bouton nommé), anneau (sa légende donne les valeurs), jauge (valeur dans
  // son nom).
  var ALT_MAX = 100;
  function alternatives(racine, C) {
    // .sk-sr-fixe : résumé écrit par le dessin lui-même (matrice), gardé
    [].forEach.call(racine.querySelectorAll('.sk-sr:not(.sk-sr-fixe)'), function (x) { x.remove(); });
    [].forEach.call(racine.querySelectorAll('svg[role="img"]'), function (svg) {
      if (svg.closest('.sk-donut, .sk-jauge')) return;
      var vus = new Set(), l = [];
      [].forEach.call(svg.querySelectorAll('[data-sk-tip]'), function (e) {
        var t = e.getAttribute('data-sk-tip').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).join(' ; ');
        if (t && !vus.has(t)) { vus.add(t); l.push(t); }
      });
      if (!l.length) return;
      svg.insertAdjacentHTML('afterend', '<div class="sk-sr"><p>' + esc(C.T('altDonnees', { nom: svg.getAttribute('aria-label') || '' })) + '</p><ul>'
        + l.slice(0, ALT_MAX).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('')
        + (l.length > ALT_MAX ? '<li>' + esc(C.T('altPlus', { n: l.length - ALT_MAX })) + '</li>' : '') + '</ul></div>');
    });
  }

  // ── Infobulle (souris : près du pointeur ; toucher : lue 4 s ; focus clavier) ─
  var bulle = null, minuteur = 0, zones = [], ecoute = false;
  function laBulle() {
    if (!bulle) {
      bulle = doc.createElement('div');
      bulle.id = 'skTip'; bulle.setAttribute('role', 'status'); bulle.setAttribute('aria-live', 'polite');
      doc.documentElement.appendChild(bulle);   // hors d'un <body> éventuellement zoomé : positions = celles du pointeur
    }
    return bulle;
  }
  // Porteur d'une infobulle : data-sk-tip (texte écrit), ou data-sk-tipf (texte calculé au survol par la fonction skTipf de son SVG :
  // matrice de nuages, des milliers de points sans texte dans la page).
  function porteur(cible) {
    if (!cible || !cible.closest || cible.closest('button')) return null;
    var p = cible.closest('[data-sk-tip], [data-sk-tipf]');
    return p && zones.some(function (z) { return z.isConnected && z.contains(p); }) && texteBulle(p) ? p : null;
  }
  function texteBulle(p) {
    if (p.hasAttribute('data-sk-tip')) return p.getAttribute('data-sk-tip');
    var s = p.closest('svg'); return s && typeof s.skTipf === 'function' ? s.skTipf(p) : '';
  }
  function montrer(texte, x, y, annoncer) {
    var b = laBulle();
    b.setAttribute('aria-hidden', annoncer ? 'false' : 'true');   // survol de souris : pas d'annonce à chaque mouvement
    b.textContent = texte; b.classList.add('sk-montre');
    var r = b.getBoundingClientRect(), m = 8, gx = x + 14, gy = y + 18;
    if (gx + r.width > root.innerWidth - m) gx = Math.max(m, x - r.width - 14);
    if (gy + r.height > root.innerHeight - m) gy = Math.max(m, y - r.height - 14);
    b.style.left = Math.round(gx) + 'px'; b.style.top = Math.round(gy) + 'px';
  }
  function cacher() { clearTimeout(minuteur); if (bulle) bulle.classList.remove('sk-montre'); }
  function ecouter() {
    if (ecoute || !doc) return;
    ecoute = true;
    doc.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var p = porteur(e.target);
      if (p) montrer(texteBulle(p), e.clientX, e.clientY, false); else cacher();
    }, { passive: true });
    doc.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse') return;   // doigt / stylet : pas de survol → lecture au toucher
      var p = porteur(e.target);
      if (!p) { cacher(); return; }
      montrer(texteBulle(p), e.clientX, e.clientY, true);
      clearTimeout(minuteur); minuteur = setTimeout(cacher, 4000);
    });
    doc.addEventListener('focusin', function (e) {
      var p = porteur(e.target);
      if (!p) return;   // un focus ailleurs (ex. celui qui suit un toucher) ne referme pas la bulle qu'on vient d'ouvrir
      var r = p.getBoundingClientRect(); montrer(texteBulle(p), r.left + Math.min(r.width, 40), r.top, true);
    });
    ['scroll', 'resize'].forEach(function (ev) { root.addEventListener(ev, cacher, { passive: true }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') cacher(); });
  }
  var infobulle = {
    attacher: function (conteneur) {
      conteneur = elem(conteneur); if (!conteneur) return;
      zones = zones.filter(function (z) { return z.isConnected; });
      if (zones.indexOf(conteneur) < 0) zones.push(conteneur);
      ecouter();
    },
    detacher: function (conteneur) { conteneur = elem(conteneur); zones = zones.filter(function (z) { return z !== conteneur; }); },
    cacher: cacher,
  };

  // ── Export PNG d'un élément ──────────────────────────────────────────────────
  // Copie des styles CALCULÉS (variables CSS résolues, thème) dans le clone : l'image ne dépend d'aucune feuille.
  // Seulement les propriétés utiles : une valeur égale à celle par défaut du navigateur ET à celle du parent est omise (héritée
  // ou non, le rendu ne change pas). Avant : ~350 propriétés par élément, des dizaines de Mo pour un grand tableau.
  // Hauteurs NON copiées pour les éléments HTML (le SVG garde les siennes) : sans les boutons retirés de l'image, l'en-tête et le
  // bloc reprennent leur hauteur naturelle (sinon un vide reste à la place des boutons, ex. une tuile KPI sur téléphone).
  var SVG_NS = 'http://www.w3.org/2000/svg';
  // Valeurs par défaut du navigateur, sans les feuilles de la page : lues dans un cadre vide, une fois par balise et gardées pour
  // les exports suivants (elles ne dépendent pas de la page). Le cadre n'est créé qu'à la première balise pas encore lue, et retiré
  // par fin(). Cadre illisible : de() ne rend rien, tout est alors copié (comme avant).
  // Cadre de 7 × 7 px : invisible, et assez petit pour que les tailles calculées d'un élément vide (largeur d'un bloc…) ne
  // coïncident pas avec celles des éléments exportés ; elles sont alors copiées, comme il faut.
  var DEFAUTS = dico();
  function stylesParDefaut() {
    var f = null, d, w, svg, illisible = false;
    function cadre() {
      if (f || illisible) return !illisible;
      f = doc.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.setAttribute('style', 'position:absolute;left:-10000px;top:0;width:7px;height:7px;border:0;visibility:hidden');
      doc.body.appendChild(f);
      try { d = f.contentDocument; w = f.contentWindow; } catch (err) { d = null; }
      if (!d || !w || !d.body) { f.remove(); f = null; illisible = true; return false; }
      svg = d.createElementNS(SVG_NS, 'svg'); d.body.appendChild(svg);
      return true;
    }
    return {
      de: function (el) {
        var cle = (el.namespaceURI || '') + '|' + el.localName;
        if (!DEFAUTS[cle] && cadre()) {
          var enSvg = el.namespaceURI === SVG_NS, e = enSvg ? d.createElementNS(SVG_NS, el.localName) : d.createElement(el.localName);
          (enSvg && el.localName !== 'svg' ? svg : d.body).appendChild(e);
          DEFAUTS[cle] = valeurs(w.getComputedStyle(e)); e.remove();
        }
        return DEFAUTS[cle];
      },
      fin: function () { if (f) f.remove(); f = null; },
    };
  }
  function valeurs(cs) { var o = {}; for (var i = 0; i < cs.length; i++) o[cs[i]] = cs.getPropertyValue(cs[i]); return o; }
  function copierStyles(src, dst, defauts, parent) {
    var v = valeurs(root.getComputedStyle(src)), base = defauts ? defauts.de(src) : null, txt = '';
    for (var k in v) {
      if (base && v[k] === base[k] && (parent ? v[k] === parent[k] : true)) continue;
      txt += k + ':' + v[k] + ';';
    }
    dst.setAttribute('style', txt);
    var a = src.children, b = dst.children;
    for (var j = 0; j < a.length && j < b.length; j++) copierStyles(a[j], b[j], defauts, v);
  }
  function telechargerBlob(blob, nom) {
    var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function nomSur(s) { return String(s || 'bloc').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'bloc'; }
  // cloneNode() ne copie pas le dessin d'un <canvas> (contenu ajouté au bloc par la page) : le clone reçoit une image de ce dessin, à
  // la même place et à la même taille. Canvas illisible (image d'un autre site) ou vide : laissé tel quel. → racine du clone.
  function figerCanvas(el, clone) {
    var a = [el].concat([].slice.call(el.querySelectorAll('*'))), b = [clone].concat([].slice.call(clone.querySelectorAll('*')));
    a.forEach(function (c, i) {
      if (c.localName !== 'canvas' || !c.width || !c.height || c.closest('[data-sk-hors-image]')) return;
      var url; try { url = c.toDataURL('image/png'); } catch (err) { return; }
      var img = doc.createElement('img'), cs = root.getComputedStyle(c);
      [].forEach.call(b[i].attributes, function (t) { img.setAttribute(t.name, t.value); });
      img.style.width = cs.width; img.style.height = cs.height;   // taille d'un canvas par défaut (300 × 150) : absente des styles copiés
      img.alt = ''; img.src = url;
      if (i) b[i].replaceWith(img); else clone = img;
    });
    return clone;
  }
  // options.auRepli(nomSvg) : appelé quand le navigateur refuse le canvas et que le bloc part en SVG.
  function exporterPng(el, nomFichier, options) {
    el = elem(el); if (!el) return;
    options = options || {};
    cacher();
    var w = Math.ceil(el.offsetWidth), h = Math.ceil(el.offsetHeight), nom = nomSur(nomFichier);
    var clone = el.cloneNode(true), defauts = stylesParDefaut();
    try { copierStyles(el, clone, defauts); } finally { if (defauts) defauts.fin(); }
    clone = figerCanvas(el, clone);
    // Boutons : pas dans l'image. Leurs parents (l'en-tête…) et le bloc perdent leur hauteur copiée : sinon la place des boutons reste vide.
    var libres = [clone];
    clone.querySelectorAll('.sk-sr').forEach(function (x) { x.remove(); });   // alternative textuelle : hors de l'image (et hors de la page)
    // source et date réservées à l'image (pied: 'image') : affichées dans le clone ; l'image peut alors dépasser la hauteur du bloc
    var piedImage = clone.querySelectorAll('.sk-pied-image');
    piedImage.forEach(function (x) {   // ses parents perdent leur hauteur copiée (nulle : le pied était caché)
      x.style.display = 'block';
      for (var a = x.parentElement; a && a !== clone; a = a.parentElement) libres.push(a);
    });
    clone.querySelectorAll('.sk-png, .sk-x, [data-sk-hors-image]').forEach(function (x) {
      for (var a = x.parentElement; a && a !== clone; a = a.parentElement) libres.push(a);
      x.remove();
    });
    libres.forEach(function (a) { ['height', 'min-height', 'block-size', 'min-block-size'].forEach(function (k) { a.style.removeProperty(k); }); });
    clone.style.margin = '0';
    // Hauteur de l'image : celle du clone sans les boutons (mesurée hors de l'écran), jamais plus que le bloc
    var hors = doc.createElement('div');
    hors.setAttribute('style', 'position:absolute;left:-100000px;top:0;width:' + w + 'px;height:auto;display:block');
    hors.appendChild(clone); doc.body.appendChild(hors);
    var hc = Math.ceil(clone.offsetHeight); doc.body.removeChild(hors); hors.removeChild(clone);
    if (hc > 0 && (hc < h || piedImage.length)) h = hc;
    var fond = root.getComputedStyle(el).backgroundColor;
    if (!fond || fond === 'rgba(0, 0, 0, 0)' || fond === 'transparent') {   // bloc sans fond propre : celui du premier ancêtre qui en a un
      for (var p = el.parentElement; p; p = p.parentElement) {
        var f = root.getComputedStyle(p).backgroundColor;
        if (f && f !== 'rgba(0, 0, 0, 0)' && f !== 'transparent') { fond = f; break; }
      }
    }
    // Caractères interdits en XML 1.0 retirés : les clés composées (cases d'une heatmap ou d'un croisé, bulles par série, flux
    // du Sankey) sont séparées par \u0001 / \u0002 dans data-sk-cle ; gardés, ils rendaient le SVG illisible, l'image ne se
    // chargeait dans aucun navigateur et l'export retombait sur un fichier SVG qui ne s'ouvrait pas non plus.
    // eslint-disable-next-line no-control-regex -- caractères de contrôle voulus
    var xml = new XMLSerializer().serializeToString(clone).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject x="0" y="0" width="100%" height="100%">'
      + xml + '</foreignObject></svg>';
    var replierSvg = function () {
      telechargerBlob(new Blob([svg], { type: 'image/svg+xml' }), nom + '.svg');
      if (typeof options.auRepli === 'function') options.auRepli(nom + '.svg');
    };
    // Adresse data: et non Blob URL : Chromium « teinte » le canvas d'un SVG à foreignObject chargé depuis blob: (plus de PNG).
    var img = new Image();
    img.onload = function () {
      try {
        var k = 2, c = doc.createElement('canvas'); c.width = w * k; c.height = h * k;
        var g = c.getContext('2d'); g.scale(k, k); g.fillStyle = fond || '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0);
        c.toBlob(function (b) { if (b) telechargerBlob(b, nom + '.png'); else replierSvg(); }, 'image/png');
      } catch (err) { replierSvg(); }   // canvas « teinté » (certains navigateurs refusent foreignObject)
    };
    img.onerror = replierSvg;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // Histogramme : intervalles automatiques si la dimension n'a pas de classes ; ni « top N » ni autre ordre que celui des intervalles.
  function cfgHistogramme(lignes, cfg, C) {
    var d = Object.assign({}, cfg.dimension || {}), lire = lecteur(d.champ);
    if (!d.classes) d.classes = intervalles((lignes || []).map(lire), { intervalles: d.intervalles, pas: d.pas }, C.langue);
    delete d.top; delete d.ordre;
    return Object.assign({}, cfg, { dimension: d });
  }

  // ── Bloc complet ─────────────────────────────────────────────────────────────
  var HERITE = ['palette', 'imposerPalette', 'textes', 'traduire', 'format', 'langue', 'adaptatif'];
  // Dessin des types à préparation propre : x = { lignes, cf, C, o, filtrer, S (séries ou null) } → { items, html } ou { refus }.
  var DESSINS = {
    nuage: function (x) { return { items: [], html: htmlNuage(preparerNuage(x.lignes, x.cf, x.C, x.filtrer, x.S), x.o) }; },
    matrice: function (x) {
      var n = variablesMatrice(x.cf).length;
      if (n < 2 || n > MATRICE_MAX) return { refus: x.C.T('matriceVariables', { n: n, max: MATRICE_MAX }) };
      var r = htmlMatrice(preparerMatrice(x.lignes, x.cf, x.C, x.filtrer, x.S), x.o);
      // infobulles des points écrites au survol (infobulle : data-sk-tipf + fonction tipf du SVG)
      return { items: [], html: r.html, apres: function (corps) { var s = corps.querySelector('svg.sk-matrice'); if (s && r.tip) s.skTipf = r.tip; } };
    },
    radar: dessinRadar,
    bulles: function (x) { var d = preparerBulles(x.lignes, x.cf, x.C, x.filtrer, x.S); return { items: d.items, html: htmlBulles(d, x.o) }; },
    gantt: function (x) {
      var d = preparerGantt(x.lignes, x.cf, x.C, x.filtrer, x.S);
      // Infobulle de chaque barre : ses propres mesures (une réunion d'un comité : sa charge, pas celle des 7) ; la rangée garde
      // le total de ses lignes (détail, lecteurs d'écran par la bande cliquable).
      if (x.cf.infobulle) d.items.forEach(function (it) {
        it.info = lignesInfo(it.lignes, x.cf.infobulle, x.C);
        it.barres.forEach(function (b) { b.info = it.barres.length > 1 ? lignesInfo([b.r], x.cf.infobulle, x.C) : it.info; });
      });
      return { items: d.items, html: htmlGantt(d, Object.assign({}, x.o, { langue: x.C.langue, aujourdhui: x.cf.aujourdhui,
        defilement: x.cf.defilement })) };
    },
    heatmap: function (x) { var it = preparerHeatmap(x.lignes, x.cf, x.C); return { items: it, html: htmlHeatmap(it, x.o) }; },
    carte: function (x) { var d = preparerCarte(x.lignes, x.cf, x.C); return { items: d.items, html: htmlCarte(d, x.o) }; },
    sankey: function (x) { var d = preparerSankey(x.lignes, x.cf, x.C); return d.negatif
      ? { refus: x.C.T('negatif') } : { items: [], html: htmlSankey(d, x.o) }; },
    kpi: dessinKpi, jauge: dessinJauge, constat: dessinConstat,
    table: function (x) { var d = preparerTable(x.lignes, x.cf, x.C, x.tri); return { items: d.rangs, html: htmlTable(d, x.o, x.tri) }; },
    resultat: dessinResultat, graphe: dessinGraphe,
    croise: function (x) { var c = preparerCroise(x.lignes, x.cf, x.C); return { items: c.concat(c.totL, c.totK, [c.total]), html: htmlCroise(c, x.o) }; },
  };
  // Indicateur (type 'kpi') : sans dimension, UN chiffre (la mesure sur toutes les lignes) ; avec une dimension, un chiffre par
  // valeur (top N, ordre, classes : comme des barres) ; ou PLUSIEURS mesures (mesures: [{ libelle, mesure, decimales?, suffixe?,
  // format?, couleur? }], sans dimension) rangées côte à côte, chacune avec son libellé, son format et la couleur de son chiffre.
  // Toute mesure (part d'une valeur, min, max compris) ; decimales, suffixe ou format(n), couleur (liseré ; aussi le chiffre avec
  // chiffreEnCouleur: true), info (texte) et
  // infobulle (mesures). Avec un détail, le chiffre (ou chaque chiffre) est cliquable.
  function dessinKpi(x) {
    var cf = x.cf, C = x.C, o = x.o;
    var texteDe = function (d) { return texteMesure(d, C); };
    var txt = texteDe(cf);
    // chiffreEnCouleur : le chiffre prend aussi la couleur du liseré (--sk-kpi ; défaut : encre du texte)
    var style = (cf.chiffreEnCouleur ? ' data-sk-chiffre="couleur"' : '') + (cf.couleur ? ' style="--sk-kpi:' + cssCouleur(cf.couleur) + '"' : '');
    // positionLibelle : 'dessus' | 'dessous' — place du libellé par rapport au chiffre. Défaut : un chiffre seul garde son libellé
    // en titre du bloc (au-dessus) ; plusieurs chiffres (mesures, dimension), chacun son libellé dessous. Un chiffre seul en 'dessous' :
    // le titre quitte l'en-tête et passe sous le chiffre (dans la tuile).
    var pos = cf.positionLibelle === 'dessus' || cf.positionLibelle === 'dessous' ? cf.positionLibelle : null;
    // sous : définition qui porte sousTexte (le bloc, ou une entrée de « mesures ») ; tendance : mini-courbe (un seul chiffre)
    // cmp : html de la variation et de l'objectif (comparaisonKpi), placé sous le sous-texte
    var chiffre = function (it, lib, t, sous, tendance, cmp) {
      t = t || txt;
      var tip = [lib ? it.libelle + ' : ' + t(it.valeur) : '', lib && it.cle !== 'kpi' ? '' : cf.info, it.info, it.infoRef].filter(Boolean).join('\n');
      var lbl = lib ? '<div class="sk-kpi-lbl">' + esc(it.libelle) + '</div>' : '', dessus = lib && pos === 'dessus';
      return '<div class="sk-kpi-item' + (o.clic ? ' sk-clic' : '') + (dessus ? ' sk-lbl-dessus' : '') + '"' + attrClic(o, it) + (tip ? attrTip(tip) : '') + '>'
        + (dessus ? lbl : '')
        + '<div class="sk-kpi-val"' + (it.couleur ? ' style="color:' + cssCouleur(it.couleur) + '"' : '') + '>' + esc(t(it.valeur)) + '</div>'
        + (dessus ? '' : lbl) + htmlSousTexte(sous || cf, it.valeur, it.lignes, it)
        + (cmp || '') + (tendance || '') + '</div>';
    };
    if (Array.isArray(cf.mesures) && cf.mesures.length) {
      var cmps = [];
      var its = cf.mesures.map(function (d, i) {
        // comparer de la mesure, sinon celui de la tuile (une même période pour toutes) ; objectif : celui de la mesure
        var dc = Object.assign({}, d, { comparer: d.comparer || cf.comparer }), per = periodeKpi(dc.comparer, x.lignes), L = per ? per.lignes : x.lignes;
        var it = { cle: 'm' + i, libelle: d.libelle || '', valeur: calculer(L, d.mesure || { type: 'compte' }), lignes: L, couleur: d.couleur };
        if (cf.infobulle) it.info = lignesInfo(L, cf.infobulle, C);
        cmps.push(comparaisonKpi(it, dc, per, texteDe(d), C));
        return it;
      });
      return { items: its, html: '<div class="sk-kpi-bloc sk-kpi-liste sk-kpi-multi"' + style + '>'
        + its.map(function (it, i) { return chiffre(it, true, texteDe(cf.mesures[i]), cf.mesures[i], '', cmps[i]); }).join('') + '</div>' };
    }
    // comparer.periode : le chiffre porte sur la période courante (la dernière), la référence sur la précédente
    var per = periodeKpi(cf.comparer, x.lignes), L = per ? per.lignes : x.lignes;
    if (!cf.dimension) {
      var it = { cle: 'kpi', libelle: cf.titre || '', valeur: calculer(L, cf.mesure || { type: 'compte' }), lignes: L };
      if (cf.infobulle) it.info = lignesInfo(L, cf.infobulle, C);
      var cmp = comparaisonKpi(it, cf, per, txt, C);
      return { items: [it], html: '<div class="sk-kpi-bloc"' + style + '>'
        + chiffre(it, pos === 'dessous' && !!it.libelle, null, cf, cf.tendance ? htmlTendance(cf.tendance, x.lignes, cf.mesure, cf.couleur, C) : '', cmp)
        + '</div>' };
    }
    var items = agreger(L, cf, C);
    if (!items.length) return { items: [], html: htmlVide(o) };
    // un chiffre par valeur : référence de la même valeur (période précédente ou comparer.lignes) ; pas d'objectif commun
    var cr = cf.comparer || {}, lRef = per ? per.ref : Array.isArray(cr.lignes) ? cr.lignes : null, refs = dico();
    if (lRef) {
      agreger(lRef, Object.assign({}, cf, { dimension: Object.assign({}, cf.dimension, { top: null, autres: false }) }), C)
        .forEach(function (r) { refs[r.cle] = r.valeur; });
    }
    var cmpsD = items.map(function (i) {
      return lRef && !i.estAutres ? comparaisonKpi(i, cf, { valeurRef: refs[i.cle] != null ? refs[i.cle] : null, reference: per ? per.reference : null },
        txt, C, true) : '';
    });
    return { items: items, html: '<div class="sk-kpi-bloc sk-kpi-liste"' + style + '>'
      + items.map(function (i, k) { return chiffre(i, true, null, null, '', cmpsD[k]); }).join('') + '</div>' };
  }

  // ── Comparaison d'un KPI : variation et objectif ──
  // comparer: { periode?: 'annee' | { champ, courante?, reference? }, valeur?: nombre, lignes?: [...], libelle?, sens?, affichage? }
  //   periode : le chiffre porte sur la période COURANTE (par défaut la dernière valeur de la colonne, dans l'ordre numérique ou
  //   alphabétique : 2025, « 2025-12 »), la référence sur la PRÉCÉDENTE (ou reference) ; valeur : référence fixe ; lignes : lignes
  //   de référence (ex. l'an dernier, chargées à part). sens : 'hausse' (défaut : une hausse est favorable), 'baisse' (charges,
  //   délais : une baisse est favorable), 'neutre' (pas de couleur). affichage : 'pourcent' (défaut), 'ecart', 'les-deux', 'points'
  //   (défaut d'une part : écart en points de %). libelle : texte après la variation (défaut « vs 2025 », « vs 2 500 »…).
  // objectif: nombre | { valeur, libelle?, sens? } : « Objectif 3 000 · 92 % » et une barre de progression ; atteint (≥, ou ≤ avec
  //   sens 'baisse') : en vert, coché ; plafond dépassé (sens 'baisse') : en rouge.
  // → { lignes (période courante), ref (lignes de la période de référence, ou null), courante, reference } ; null sans periode
  function periodeKpi(cp, lignes) {
    var p = cp && cp.periode;
    if (typeof p === 'string' || typeof p === 'number') p = { champ: p };
    if (!p || typeof p !== 'object' || p.champ == null) return null;
    var lire = lecteur(p.champ), vus = dico(), cles = [];
    (lignes || []).forEach(function (r) { var v = lire(r); if (!estVide(v) && !vus[String(v)]) { vus[String(v)] = true; cles.push(String(v)); } });
    var nombres = cles.every(function (k) { return num(k) != null; });
    cles.sort(nombres ? function (a, b) { return num(a) - num(b); } : function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
    var cour = p.courante != null ? String(p.courante) : cles[cles.length - 1], i = cles.indexOf(cour);
    var ref = p.reference != null ? String(p.reference) : i > 0 ? cles[i - 1] : null;
    var de = function (k) { return k == null ? null : (lignes || []).filter(function (r) { var v = lire(r); return !estVide(v) && String(v) === k; }); };
    return { lignes: de(cour) || [], ref: ref != null && vus[ref] ? de(ref) : null, courante: cour == null ? null : cour, reference: ref };
  }
  // Variation (référence, écart, %) et objectif d'un chiffre ; complète l'item (reference, ecart, variation, objectif, atteint,
  // infoRef) et rend le html. d : définition (comparer, objectif, mesure) ; per : periodeKpi, ou { valeurRef, reference } (référence
  // déjà calculée : un chiffre par valeur) ; t : texte d'un montant ; sansObjectif : chiffres par valeur.
  function comparaisonKpi(it, d, per, t, C, sansObjectif) {
    var cp = d.comparer, m = d.mesure || { type: 'compte' }, v = it.valeur, html = '';
    var sens = function (s) { return s === 'baisse' || s === 'neutre' ? s : 'hausse'; };
    if (cp && typeof cp === 'object') {
      var ref = null, libRef = null;
      if (per) {
        if (per.valeurRef !== undefined) ref = per.valeurRef; else if (per.ref) ref = calculer(per.ref, m);
        libRef = per.reference;
      }
      else if (Array.isArray(cp.lignes)) ref = calculer(cp.lignes, m);
      else if (num(cp.valeur) != null) { ref = num(cp.valeur); libRef = t(ref); }
      if (v != null && ref != null) {
        var e = v - ref, pct = ref ? e / Math.abs(ref) * 100 : null, s = sens(cp.sens);
        var aff = ['pourcent', 'ecart', 'les-deux', 'points'].indexOf(cp.affichage) >= 0 ? cp.affichage : m.type === 'part' ? 'points' : 'pourcent';
        var signe = function (n) { return n > 0 ? '+' : n < 0 ? '−' : ''; };
        var txE = signe(e) + t(Math.abs(e)), txP = pct == null ? null : signe(pct) + C.fmtDec(Math.abs(pct), Math.abs(pct) < 100 ? 1 : 0) + ' %';
        var txPt = signe(e) + C.T('kpiPoints', { n: C.fmtDec(Math.abs(e), 1) });
        var val = aff === 'points' ? txPt : aff === 'ecart' || txP == null ? txE : aff === 'les-deux' ? txP + ' (' + txE + ')' : txP;
        var bon = e === 0 || s === 'neutre' ? null : s === 'baisse' ? e < 0 : e > 0;
        var lib = cp.libelle != null ? String(cp.libelle) : libRef != null ? C.T('kpiVs', { ref: libRef }) : C.T('kpiVsRef');
        Object.assign(it, { reference: ref, ecart: e, variation: pct, favorable: bon });
        it.infoRef = per && libRef != null ? C.T('kpiReference', { ref: libRef, v: t(ref) }) : C.T('kpiReference1', { v: t(ref) });
        html += '<div class="sk-kpi-var' + (bon === true ? ' sk-bon' : bon === false ? ' sk-mauvais' : '') + '">'
          + '<span class="sk-kpi-fleche" aria-hidden="true">' + (e > 0 ? '▲' : e < 0 ? '▼' : '=') + '</span> '
          + '<span class="sk-kpi-var-v">' + esc(val) + '</span>' + (lib ? ' <span class="sk-kpi-var-lib">' + esc(lib) + '</span>' : '')
          + (bon == null ? '' : '<span class="sk-sr sk-sr-fixe"> (' + esc(C.T(bon ? 'kpiFavorable' : 'kpiDefavorable')) + ')</span>') + '</div>';
      }
    }
    var ob = sansObjectif ? null : d.objectif, obV = ob != null && typeof ob === 'object' ? num(ob.valeur) : num(ob);
    if (obV != null && obV !== 0 && v != null) {
      var so = sens((typeof ob === 'object' && ob.sens) || (cp && cp.sens)), taux = v / obV * 100;
      var atteint = so === 'baisse' ? v <= obV : v >= obV, libO = typeof ob === 'object' && ob.libelle != null ? String(ob.libelle) : C.T('kpiObjectif');
      // barre : part de l'objectif (pleine au-delà) ; plafond dépassé (sens 'baisse') : en rouge
      var larg = Math.max(0, Math.min(100, taux)), etat = so === 'neutre' ? '' : atteint ? ' sk-bon' : so === 'baisse' ? ' sk-mauvais' : '';
      Object.assign(it, { objectif: obV, tauxObjectif: taux, atteint: atteint });
      html += '<div class="sk-kpi-obj' + etat + '">'
        + '<div class="sk-kpi-obj-barre" aria-hidden="true"><span style="width:' + larg.toFixed(1) + '%"></span></div>'
        + '<div class="sk-kpi-obj-txt">' + (atteint && so !== 'neutre' ? '<span aria-hidden="true">✓ </span>' : '')
        + esc(libO + ' ' + t(obV) + ' · ' + C.fmtDec(taux, 0) + ' %')
        + (atteint && so !== 'neutre' ? '<span class="sk-sr sk-sr-fixe"> (' + esc(C.T('kpiAtteint')) + ')</span>' : '') + '</div></div>';
    }
    return html;
  }

  // Texte visible sous le chiffre d'un KPI : sousTexte = texte, ou fonction(valeur, lignes, item) → texte (rien si vide).
  function htmlSousTexte(d, valeur, lignes, it) {
    var st = d && d.sousTexte, txt = typeof st === 'function' ? st(valeur, lignes || [], it) : st;
    return txt == null || txt === '' ? '' : '<div class="sk-kpi-sous">' + esc(String(txt)) + '</div>';
  }
  // Points d'une TENDANCE (pure) : la mesure par valeur de tendance.dimension, dans l'ordre des clés (des jours AAAA-MM-JJ : l'ordre
  // chronologique), sur tendance.lignes ou, à défaut, les lignes du KPI ; mesure : tendance.mesure, à défaut celle du KPI ;
  // cumul: true → somme courante (mesure additive). → [{ cle, libelle, valeur }] (valeur null = aucune donnée, comptée 0 en cumul).
  function pointsTendance(td, lignes, mesureKpi, C) {
    var L = Array.isArray(td.lignes) ? td.lignes : lignes || [], m = td.mesure || mesureKpi || { type: 'compte' };
    if (!td.dimension || (td.cumul && !additive(m))) return [];
    var items = agreger(L, { dimension: Object.assign({ ordre: 'cle' }, td.dimension, { top: null, autres: false }), mesure: m }, C), s = 0;
    return items.map(function (it) {
      var v = it.valeur;
      if (td.cumul) { s += v == null ? 0 : v; v = s; }
      return { cle: it.cle, libelle: it.libelle, valeur: v };
    });
  }
  // Mini-courbe sous un KPI : ligne + aire légère, sans axe (hauteur td.hauteur, 30 px) ; décorative pour la souris, résumée pour
  // les lecteurs d'écran (« Évolution : de … à … »). Un seul point : trait plat.
  // forme: 'barres' → une barre par clé (catégories comparées, pas une évolution) : voir htmlTendanceBarres.
  function htmlTendance(td, lignes, mesureKpi, couleurKpi, C) {
    var pts = pointsTendance(td, lignes, mesureKpi, C).filter(function (p) { return p.valeur != null; });
    if (!pts.length) return '';
    var vs = pts.map(function (p) { return p.valeur; }), min = Math.min(0, minListe(vs)), max = maxListe(vs);
    var coul = td.couleur || couleurKpi || 'var(--sk-kpi, currentColor)';
    var fmt = texteMesure({ mesure: td.mesure || mesureKpi, decimales: td.decimales, suffixe: td.suffixe, format: td.format }, C);
    if (td.forme === 'barres') return htmlTendanceBarres(pts, td, min, Math.max(0, max), coul, fmt, C);
    if (max === min) max = min + 1;
    if (pts.length === 1) pts = [pts[0], pts[0]];
    var W = 100, H = num(td.hauteur) || 30, n = pts.length;
    var xy = pts.map(function (p, i) { return [i / (n - 1) * W, H - 1 - (p.valeur - min) / (max - min) * (H - 2)]; });
    var ligne = xy.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' ');
    var y0 = (H - 1 - (0 - min) / (max - min) * (H - 2)).toFixed(2);
    var aria = C.T('ariaTendance').replace('{debut}', pts[0].libelle).replace('{fin}', pts[n - 1].libelle)
      .replace('{v0}', fmt(pts[0].valeur)).replace('{v1}', fmt(pts[n - 1].valeur));
    return '<svg class="sk-tendance" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(aria) + '"'
      + ' style="height:' + H + 'px;--sk-tendance:' + cssCouleur(coul) + '">'
      + '<polygon class="sk-tendance-aire" points="0,' + y0 + ' ' + ligne + ' ' + W + ',' + y0 + '"/>'
      + '<polyline class="sk-tendance-ligne" points="' + ligne + '"/></svg>';
  }
  // Mini-barres (tendance.forme 'barres') : une barre par clé, depuis zéro (négatives vers le bas), dans l'ordre des clés. Chaque barre
  // est un bouton : toucher, clic ou flèches du clavier la sélectionnent, et le repère sous les barres affiche alors sa clé, sa valeur
  // et sa position (« 2026-90305 · 58   3 / 6 ») ; re-toucher la barre rend le repère. Repère : tendance.etiquette (« Par enquête »)
  // suivie du nombre de barres, sinon « n valeurs ». Un seul arrêt de tabulation par mini-barres (tabindex mobile).
  function htmlTendanceBarres(pts, td, min, max, coul, fmt, C) {
    if (max === min) max = min + 1;   // toutes les valeurs à 0 : barres plates
    var n = pts.length, H = num(td.hauteur) || 30, etiq = td.etiquette != null ? String(td.etiquette) : '';
    var repere = etiq ? etiq + ' · ' + n : C.T(n === 1 ? 'tendanceN1' : 'tendanceN', { n: n });
    var pct = function (x) { return (x * 100).toFixed(2) + '%'; };
    return '<div class="sk-tendance sk-tendance-barres" role="group" aria-label="' + esc(etiq || C.T('ariaTendanceBarres')) + '"'
      + ' data-sk-repere="' + esc(repere) + '" style="--sk-tendance:' + cssCouleur(coul) + '">'
      + '<div class="sk-tb-zone" style="height:' + H + 'px">'
      + pts.map(function (p, i) {
        var v = fmt(p.valeur), haut = (max - Math.max(p.valeur, 0)) / (max - min), bas = (Math.min(p.valeur, 0) - min) / (max - min);
        return '<button type="button" class="sk-tb" data-sk-tb="' + i + '" data-sk-lib="' + esc(p.libelle) + '" data-sk-val="' + esc(v) + '"'
          + ' aria-pressed="false" tabindex="' + (i === 0 ? 0 : -1) + '" aria-label="' + esc(p.libelle + ' : ' + v) + '">'
          + '<span style="top:' + pct(haut) + ';bottom:' + pct(bas) + '"></span></button>';
      }).join('')
      + '</div><div class="sk-tb-pied"><span class="sk-tb-txt">' + esc(repere) + '</span><span class="sk-tb-pos"></span></div></div>';
  }
  // Toucher / clic / clavier sur une mini-barre (délégué : bloc et indicateurs). → true si l'événement visait une mini-barre.
  function activerTendance(e) {
    var b = e.target && e.target.closest && e.target.closest('[data-sk-tb]');
    if (!b) return false;
    var g = b.closest('.sk-tendance-barres'), bs = g.querySelectorAll('[data-sk-tb]'), i = Number(b.getAttribute('data-sk-tb')), j = i;
    if (e.type === 'keydown') {
      var k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown') j = Math.min(bs.length - 1, i + 1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') j = Math.max(0, i - 1);
      else if (k === 'Home') j = 0;
      else if (k === 'End') j = bs.length - 1;
      else return true;   // Entrée / Espace : le bouton émet lui-même un clic
      e.preventDefault();
    } else if (b.getAttribute('aria-pressed') === 'true') j = -1;   // re-toucher la barre choisie : retour au repère
    for (var x = 0; x < bs.length; x++) {
      bs[x].setAttribute('aria-pressed', x === j ? 'true' : 'false'); bs[x].classList.toggle('sk-actif', x === j);
      bs[x].tabIndex = x === (j < 0 ? i : j) ? 0 : -1;
    }
    var txt = g.querySelector('.sk-tb-txt'), pos = g.querySelector('.sk-tb-pos');
    g.classList.toggle('sk-tb-choisi', j >= 0);
    if (j < 0) { txt.textContent = g.getAttribute('data-sk-repere'); pos.textContent = ''; return true; }
    var c = bs[j], lib = document.createElement('b');
    lib.textContent = c.getAttribute('data-sk-lib');
    txt.textContent = ''; txt.appendChild(lib); txt.appendChild(document.createTextNode(' · ' + c.getAttribute('data-sk-val')));
    pos.textContent = (j + 1) + ' / ' + bs.length;
    if (e.type === 'keydown') c.focus({ preventScroll: true });
    return true;
  }

  // Types dont la légende des séries filtre les lignes avant l'agrégation (les autres : légende simple ou pas de légende).
  var LEGENDE_FILTRE = { lignes: 1, aires: 1, combine: 1, barres: 1, 'barres-empilees': 1, 'barres-empilees100': 1, barres100: 1, histogramme: 1 };
  // ── Source et date des données (pied de tuile) ──
  // source : 'texte' | { texte, lien? } (lien http(s) seulement) ; date : 'AAAA-MM-JJ' | 'AAAA-MM' | Date | texte libre (« T1 2026 »)
  // → « Données au … », ou { champ, libelle? } → la plus récente valeur de la colonne dans les lignes de la tuile (« Dernière période :
  // mars 2026 », suit les filtres). pied: 'image' → seulement dans l'image exportée (PNG), pas à l'écran.
  function texteDate(v, C) {
    var m, f = function (d, o) { try { return d.toLocaleDateString(C.langue, o); } catch (e) { return d.toISOString().slice(0, 10); } };
    if (v instanceof Date) return isNaN(v) ? '' : f(v, { day: 'numeric', month: 'long', year: 'numeric' });
    var s = String(v == null ? '' : v).trim();
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(s))) return f(new Date(+m[1], +m[2] - 1, +m[3]), { day: 'numeric', month: 'long', year: 'numeric' });
    if ((m = /^(\d{4})-(\d{2})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return f(new Date(+m[1], +m[2] - 1, 1), { month: 'long', year: 'numeric' });
    return s;
  }
  function plusRecente(lignes, champ) {
    var lire = lecteur(champ), best = null, cle = null;
    (lignes || []).forEach(function (r) {
      var v = lire(r); if (v == null || v === '') return;
      var k = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : String(v);
      if (typeof k === 'number' && isNaN(k)) return;
      if (cle == null || (typeof k === typeof cle ? k > cle : typeof k === 'string')) { cle = k; best = v; }
    });
    return best;
  }
  function htmlPied(cfg, lignes, C) {
    var s = cfg.source, d = cfg.date, parts = [];
    var texte = typeof s === 'string' ? s : s && typeof s === 'object' && typeof s.texte === 'string' ? s.texte : '';
    var lien = s && typeof s === 'object' && typeof s.lien === 'string' && /^https?:\/\//i.test(s.lien.trim()) ? s.lien.trim() : '';
    if (texte.trim()) parts.push(esc(C.T('piedSource', { s: '\u0001' })).replace('\u0001', lien
      ? '<a href="' + esc(lien) + '" target="_blank" rel="noopener noreferrer">' + esc(texte.trim()) + '</a>' : esc(texte.trim())));
    if (d != null && d !== false && d !== '') {
      var parChamp = typeof d === 'object' && !(d instanceof Date), v = parChamp ? (d.champ ? plusRecente(lignes, d.champ) : null) : d;
      var t = v == null ? '' : texteDate(v, C);
      if (t) parts.push(esc(parChamp && typeof d.libelle === 'string' && d.libelle ? d.libelle + ' ' + t
        : C.T(parChamp ? 'piedPeriode' : 'piedDate', { d: t })));
    }
    return parts.length ? '<p class="sk-pied' + (cfg.pied === 'image' ? ' sk-pied-image' : '') + '">' + parts.join(' · ') + '</p>' : '';
  }
  function bloc(el, lignes, config) {
    el = elem(el); if (!el) return null;
    var cfg = couleursSures(config || {}), C, corps, zoneDetail, zonePied, actif = null, sous = null;   // couleurs illisibles retirées
    var selection = new Set(), seriesLegende = [], tri = null;   // tri : colonne triée d'une table { col, desc }
    var vue = {};   // réglages choisis dans la tuile (compte de résultat : onglet, année, mois, cumul, comparaison ; graphe : centre, sauts)
    var api = { el: el, items: [], config: cfg };

    function monter() {
      // Gantt sans avancement.sur : échelle fixée sur les lignes reçues ici (toutes, en général) ; les mises à jour (maj, lignes
      // filtrées) la gardent, sans quoi la même tâche à 1 passerait de 1 % à 100 % selon les autres lignes visibles.
      var av = cfg.type === 'gantt' && cfg.avancement;
      if (av && av.champ && av.sur !== 1 && av.sur !== 100) cfg = api.config = Object.assign({}, cfg,
        { avancement: Object.assign({}, av, { sur: echelleAvancement(lignes, av.champ) }) });
      C = contexte(cfg);
      var png = cfg.exportPng != null ? cfg.exportPng : !!cfg.titre;
      el.classList.add('sk-bloc');
      // KPI à un chiffre, libellé « dessous » : le titre est dans la tuile, sous le chiffre (dessinKpi) — pas dans l'en-tête
      var titreDansKpi = cfg.type === 'kpi' && cfg.positionLibelle === 'dessous' && !cfg.dimension && !(Array.isArray(cfg.mesures) && cfg.mesures.length);
      var titre = titreDansKpi ? '' : cfg.titre;
      el.innerHTML = (titre || png ? '<div class="sk-entete"><div class="sk-titre">' + esc(titre || '') + '</div>'
          + (png ? '<button type="button" class="sk-png" title="' + esc(C.T('exporter')) + '" aria-label="' + esc(C.T('exporter'))
            + '">⬇</button>' : '') + '</div>' : '')
        + (cfg.sousTitre ? '<div class="sk-sous-titre">' + esc(cfg.sousTitre) + '</div>' : '')
        + '<div class="sk-corps"></div><div class="sk-detail"></div><div class="sk-pied-zone"></div>';
      corps = el.querySelector('.sk-corps'); zoneDetail = el.querySelector('.sk-detail'); zonePied = el.querySelector('.sk-pied-zone');
      var b = el.querySelector('.sk-png');
      if (b) b.addEventListener('click', function () { api.exporterPng(); });
      var activer = function (e) {
        if (activerTendance(e)) return;   // mini-barres d'un KPI (tendance.forme 'barres')
        var serie = e.type === 'click' && e.target.closest && e.target.closest('[data-sk-serie]');
        if (serie && corps.contains(serie)) {
          var i = Number(serie.getAttribute('data-sk-serie')), cle = seriesLegende[i].cle;
          if (selection.has(cle)) selection.delete(cle); else selection.add(cle);
          api.fermerDetail();
          tracer();
          var bouton = corps.querySelector('[data-sk-serie="' + i + '"]');
          if (bouton) bouton.focus({ preventScroll: true });
          return;
        }
        var rv = e.type === 'click' && e.target.closest && e.target.closest('button[data-sk-vue]');
        if (rv && corps.contains(rv)) { changerVue(rv.getAttribute('data-sk-vue'), rv.getAttribute('data-sk-val')); return; }
        var bt = e.type === 'click' && e.target.closest && e.target.closest('[data-sk-tri]');
        if (bt && corps.contains(bt)) {   // table : 1er clic → décroissant pour une mesure, croissant pour une dimension ; 2ᵉ → inverse
          var col = Number(bt.getAttribute('data-sk-tri')), mesureCol = col >= (Array.isArray(cfg.niveaux) && cfg.niveaux.length ? cfg.niveaux.length : 1);
          tri = tri && tri.col === col ? { col: col, desc: !tri.desc } : { col: col, desc: mesureCol };
          api.fermerDetail(); tracer();
          var b2 = corps.querySelector('[data-sk-tri="' + col + '"]'); if (b2) b2.focus({ preventScroll: true });
          return;
        }
        var p = e.target.closest && e.target.closest('[data-sk-cle]');
        if (!p || !corps.contains(p)) return;
        if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); }
        var it = trouver(p.getAttribute('data-sk-cle'));
        if (!it) return;
        // auClic(item, bloc, évènement) : false → pas de détail (la page s'en charge, ex. filtrage croisé qui redessine tout)
        var suite = typeof cfg.auClic === 'function' ? cfg.auClic(it, api, e) : undefined;
        if (cfg.detail && suite !== false) api.ouvrirDetail(it.cle);
      };
      corps.addEventListener('click', activer);
      corps.addEventListener('change', function (e) {
        var s = e.target; if (s && s.matches && s.matches('select[data-sk-vue]')) changerVue(s.getAttribute('data-sk-vue'), s.value);
      });
      corps.addEventListener('keydown', activer);
      infobulle.attacher(el);
    }
    // Réglage choisi dans la tuile (bouton ou liste data-sk-vue) : redessin, détail refermé, focus rendu au même réglage
    function changerVue(cle, val) {
      vue[cle] = val;
      api.fermerDetail(); tracer();
      var sel = corps.querySelector('button[data-sk-vue="' + cle + '"][data-sk-val="' + String(val).replace(/["\\]/g, '') + '"], select[data-sk-vue="' + cle + '"]');
      if (sel) sel.focus({ preventScroll: true });
    }
    function trouver(cle) { for (var i = 0; i < api.items.length; i++) if (api.items[i].cle === String(cle)) return api.items[i]; return null; }
    // Élément du détail ouvert (sk-actif, aria-expanded) ; éléments RETENUS (cfg.retenus : clés, ex. filtrage croisé) : sk-retenu et
    // aria-pressed, les autres estompés (classe sk-retenus du corps).
    function marquer() {
      var liste = Array.isArray(cfg.retenus), ret = liste && cfg.retenus.length ? new Set(cfg.retenus.map(String)) : null;
      corps.classList.toggle('sk-retenus', !!ret);
      corps.querySelectorAll('[data-sk-cle]').forEach(function (n) {
        var k = n.getAttribute('data-sk-cle'), oui = actif != null && k === actif, r = !!ret && ret.has(k);
        n.classList.toggle('sk-actif', oui);
        n.classList.toggle('sk-retenu', r);
        if (n.hasAttribute('aria-expanded')) n.setAttribute('aria-expanded', oui ? 'true' : 'false');
        if (liste && n.getAttribute('role') === 'button') n.setAttribute('aria-pressed', r ? 'true' : 'false');
        else if (!liste) n.removeAttribute('aria-pressed');
      });
    }
    function tracer() { dessin(); alternatives(corps, C); marquer(); zonePied.innerHTML = htmlPied(cfg, lignes, C); }
    function dessin() {
      var cf = cfg.imposerPalette ? sansCouleurs(cfg) : cfg;   // configuration dessinée
      var o = optionsRendu(cf, C, corps), legende = '', ls = lignes;
      seriesLegende = [];
      function filtrer(series, donnees, lire) {
        if (o.legende === false || series.length < 2) { selection.clear(); return donnees; }
        var cles = new Set(series.map(function (s) { return s.cle; }));
        selection.forEach(function (k) { if (!cles.has(k)) selection.delete(k); });
        seriesLegende = series;
        legende = htmlLegende(series, o, selection);
        o.legende = false;   // la légende complète reste visible au-dessus du graphique filtré
        return selection.size ? (donnees || []).filter(function (d) { return selection.has(lire(d)); }) : donnees;
      }
      // Couple graphique / mesure impossible, ou valeurs négatives dans un graphique de parts : message à la place du graphique,
      // rien de faux n'est dessiné (cf. compatible()).
      var refus = function (txt) { api.items = []; corps.innerHTML = legende + '<p class="sk-erreur">' + esc(txt) + '</p>'; };
      // Type absent ou mal écrit : dit, au lieu d'un bloc vide (« — ») sans explication
      if (!typeDe(cf.type)) { refus(C.T('typeInconnu').replace('{t}', cf.type == null ? '' : String(cf.type))
        .replace('{types}', Object.keys(TYPES).join(', '))); return; }
      if (!compatible(cf.type, cf.mesure || {}, o.series)) { refus(C.T(cf.type === 'sankey' ? 'sankeyMesure' : 'nonAdditif')
        .replace('{m}', (cf.mesure || {}).type)); return; }
      // Types qui ont leur propre préparation (nuage, bulles, Gantt, heatmap, carte, Sankey) : DESSINS ; les autres passent par
      // agreger / preparerAxes puis rendre().
      if (Object.prototype.hasOwnProperty.call(DESSINS, cf.type)) {
        var d = DESSINS[cf.type]({ lignes: lignes, cf: cf, C: C, o: o, filtrer: filtrer, S: o.series && o.series.length ? o.series : null, tri: tri,
          vue: vue });
        if (d.refus) { api.items = []; refus(d.refus); return; }
        api.items = d.items; corps.innerHTML = legende + d.html;
        if (d.apres) d.apres(corps);
        // Gantt défilant : fenêtre placée d'abord sur aujourd'hui
        [].forEach.call(corps.querySelectorAll('.sk-gantt-fen[data-sk-debut]'), function (f) { f.scrollLeft = +f.getAttribute('data-sk-debut'); });
        return;
      }
      // couches empilées
      if (cf.type === 'aires' && cf.series && !additive(cf.mesure)) { refus(C.T('nonAdditif').replace('{m}', (cf.mesure || {}).type)); return; }
      // cumul (lignes, aires) : une somme courante n'a de sens que pour une mesure additive
      if ((cf.type === 'lignes' || cf.type === 'aires') && cf.cumul && !additive(cf.mesure)) { refus(C.T('nonAdditif').replace('{m}', (cf.mesure || {}).type)); return; }
      var hi = cf.type === 'histogramme' && !cf.preparer ? cfgHistogramme(lignes, cf, C) : null, trop = hi && hi.dimension.classes.trop;
      if (trop) {
        var nb = function (x) { try { return x.toLocaleString(C.langue || 'fr', { maximumFractionDigits: 10 }); } catch (e) { return String(x); } };
        refus(C.T('tropIntervalles').replace('{pas}', nb(trop.pas)).replace('{n}', nb(trop.n)).replace('{max}', MAX_INTERVALLES)
          .replace('{conseil}', nb(trop.conseil))); return;
      }
      cf = hi || cf;
      if (o.series && !cf.preparer && LEGENDE_FILTRE[cf.type]) {
        ls = filtrer(o.series, lignes, affecteurSeries(cf.series, o.series));
        if (selection.size) {
          var valeurs = dico(), autres = null;
          o.series = o.series.map(function (s, i) {
            return Object.assign({}, s, { couleur: s.couleur || o.palette[i % o.palette.length] });
          }).filter(function (s) { return selection.has(s.cle); });
          o.series.forEach(function (s) { if (s.cle === CLE_AUTRES) autres = s; else valeurs[s.cle] = s; });
          cf = Object.assign({}, cf, { series: Object.assign({}, cf.series, { valeurs: valeurs, autres: autres }) });
        }
      }
      api.items = typeof cf.preparer === 'function' ? (cf.preparer(ls, api) || []) : AXES[cf.type] ? preparerAxes(ls, cf, C)
        : agreger(ls, cf, C);
      // Mesure dédoublonnée : additive seulement sans clé partagée entre catégories ; sinon parts refusées, barres sans pourcentage.
      if (api.items.doublons === 0) o.additif = true;
      if (api.items.doublons > 0 && partsDe(cf.type, o.series)) {
        var cu = cleUnique(cf.mesure);
        refus(C.T('doublons').replace('{n}', api.items.doublons).replace('{cle}', typeof cu === 'string' ? cu : C.T('cleUnique'))); return;
      }
      // Les barres simples ou empilées, les lignes, le combiné et l'aire seule acceptent les négatifs.
      var neg = (typeDe(cf.type) || {}).negatif, negOk = neg === true || (neg === 'sans-serie' && !cf.series);
      if (!negOk && api.items.some(function (i) { return i.valeur < 0
        || (i.series && Object.keys(i.series).some(function (k) { return i.series[k] < 0; })); })) {
        refus(C.T('negatif')); return;
      }
      corps.innerHTML = legende + rendre(cf.type, api.items, o);
      // Histogramme : observations numériques hors de tous les intervalles (classes ou pas imposés) → dites, jamais perdues en silence
      if (cf.type === 'histogramme' && cf.dimension && cf.dimension.classes) {
        var clH = normClasses(cf.dimension.classes), lireH = lecteur(cf.dimension.champ), hors = 0;
        (ls || []).forEach(function (r) { var n = num(lireH(r)); if (n != null && !clH.some(function (c) { return dansClasse(n, c); })) hors++; });
        if (hors) corps.insertAdjacentHTML('beforeend', '<p class="sk-note sk-hors">' + esc(C.T('horsIntervalles').replace('{n}', C.fmt(hors))) + '</p>');
      }
    }

    // Détail : bloc dessiné sous le graphique, sur les lignes de l'élément cliqué (un second clic sur le même élément le referme).
    api.ouvrirDetail = function (cle) {
      var it = trouver(cle);
      if (!it || !cfg.detail) return null;
      if (actif === it.cle) { api.fermerDetail(); return null; }
      actif = it.cle; marquer();
      var d = cfg.detail, m = cfg.mesure || {};
      var unite = typeof m.unite === 'function' ? m.unite(it.valeur) : (m.unite || (cfg.type === 'gantt' ? C.T('jours').replace('{n} ', '') : ''));
      var titre = typeof d.titre === 'function' ? d.titre(it) : (d.titre || '');
      zoneDetail.innerHTML = '<div class="sk-detail-tete"><span><b>' + esc(it.libelle) + '</b>'
        + (it.sansValeur ? '' : ' — ' + esc(C.fmt(it.valeur)) + (unite ? ' ' + esc(unite) : ''))
        + (titre ? ' · ' + esc(titre) : '') + '</span><button type="button" class="sk-x" title="' + esc(C.T('fermer')) + '" aria-label="'
          + esc(C.T('fermer')) + '">✕</button></div>'
        + '<div class="sk-detail-corps"></div>';
      zoneDetail.querySelector('.sk-x').addEventListener('click', api.fermerDetail);
      var herite = {}; HERITE.forEach(function (k) { if (cfg[k] != null) herite[k] = cfg[k]; });
      // Sans mesure propre, le détail reprend celle du bloc : la valeur de l'élément cliqué (ex. un solde du mois) se répartit
      // (par commune…) au lieu d'un simple nombre de lignes.
      if (d.mesure === undefined && cfg.mesure) herite.mesure = cfg.mesure;
      sous = bloc(zoneDetail.querySelector('.sk-detail-corps'), it.lignes || [], Object.assign(herite, d, { titre: '', exportPng: false }));
      return sous;
    };
    api.fermerDetail = function () { actif = null; sous = null; zoneDetail.innerHTML = ''; marquer(); };
    // Nouvelles lignes (filtre, autre fichier) et / ou retouche de configuration : le bloc se redessine, détail refermé.
    api.maj = function (nouvellesLignes, retouche) {
      if (nouvellesLignes) lignes = nouvellesLignes;
      if (retouche) { selection.clear(); tri = null; vue = {}; cfg = api.config = couleursSures(Object.assign({}, cfg, retouche)); monter(); }
      actif = null; sous = null; zoneDetail.innerHTML = '';
      tracer();
      return api;
    };
    // Éléments retenus (filtrage croisé fait par la page) : marqués sans redessin (légende, tri, détail ouvert gardés)
    api.retenir = function (cles) { cfg = api.config = Object.assign({}, cfg, { retenus: Array.isArray(cles) ? cles.slice() : null }); marquer(); return api; };
    api.exporterPng = function (nom) { exporterPng(el, nom || cfg.nomFichier || cfg.titre, cfg); };

    monter(); tracer();
    return api;
  }

  // ── Tuiles d'indicateurs ─────────────────────────────────────────────────────
  // defs : [{ libelle, mesure: { type, champ, … }, decimales?, suffixe?, couleur?, info?, infobulle?, sousTexte?, tendance?, positionLibelle?,
  //   chiffreEnCouleur?, comparer?, objectif? }] (comparer, objectif : comme pour une tuile « kpi », voir comparaisonKpi)
  // options.positionLibelle : 'dessus' | 'dessous' (défaut) pour tous les indicateurs ; options.chiffreEnCouleur : chiffres en couleur.
  //   info : texte fixe au survol ; infobulle : mesures calculées sur toutes les lignes (comme celle d'un bloc), ajoutées dessous.
  function indicateurs(el, lignes, defs, options) {
    el = elem(el); if (!el) return;
    defs = couleursSures(defs); options = couleursSures(options);   // couleurs illisibles retirées
    var C = contexte(options);
    el.classList.add('sk-kpis');
    el.innerHTML = (defs || []).map(function (d) {
      var Lt = Array.isArray(d.lignes) ? d.lignes : lignes;   // lignes propres à l'indicateur (ex. filtre d'un sélecteur)
      var per = periodeKpi(d.comparer, Lt), L = per ? per.lignes : Lt;   // comparer.periode : le chiffre de la période courante
      var n = calculer(L, d.mesure), m = d.mesure || {};
      var dec = d.decimales != null ? d.decimales : (m.type === 'moyenne' || m.type === 'mediane' ? 1 : 0);
      var fmt = function (v) { return typeof d.format === 'function' ? d.format(v) : C.fmtDec(v, dec) + (d.suffixe || ''); };
      var txt = n == null ? '—' : fmt(n), it = { valeur: n };
      var cmp = comparaisonKpi(it, d, per, fmt, C);
      var info = [d.info, d.infobulle ? lignesInfo(L, d.infobulle, C) : '', it.infoRef].filter(Boolean).join('\n');
      // libellé au-dessus ou en dessous du chiffre (défaut : dessous) : positionLibelle de l'indicateur, sinon des options
      var dessus = (d.positionLibelle || (options || {}).positionLibelle) === 'dessus', lbl = '<div class="sk-kpi-lbl">' + esc(d.libelle) + '</div>';
      var enCouleur = d.chiffreEnCouleur != null ? d.chiffreEnCouleur : (options || {}).chiffreEnCouleur;
      return '<div class="sk-kpi"' + (enCouleur ? ' data-sk-chiffre="couleur"' : '') + (d.couleur ? ' style="--sk-kpi:' + cssCouleur(d.couleur) + '"' : '') + (info ? attrTip(info) : '') + '>'
        + (dessus ? lbl : '') + '<div class="sk-kpi-val">' + esc(txt) + '</div>' + (dessus ? '' : lbl)
        + htmlSousTexte(d, n, L) + cmp + (d.tendance ? htmlTendance(d.tendance, Lt, d.mesure, d.couleur, C) : '') + '</div>';
    }).join('');
    infobulle.attacher(el);
    if (!el.__skTendance) {   // mini-barres (tendance.forme 'barres') : délégation, posée une fois par conteneur
      el.__skTendance = true;
      el.addEventListener('click', activerTendance); el.addEventListener('keydown', activerTendance);
    }
  }

  root.StatsKit = {
    version: VERSION, PALETTE: PALETTE, PALETTES: PALETTES, TEXTES: TEXTES, types: TYPES,
    trousConstat: Object.freeze(CONSTAT_TROUS.slice()), esc: esc, sansCouleurs: sansCouleurs,
    bloc: bloc, indicateurs: indicateurs, dessiner: dessiner,
    intervalles: function (valeurs, opts, langue) { return intervalles(valeurs, opts, langue); },
    agreger: function (lignes, cfg) { return agreger(lignes, cfg); },
    // pied (source, date) d'un ensemble de tuiles, hors d'un bloc : HTML « Source : … · Données au … » (vide sans source ni date)
    pied: function (cfg, lignes) { cfg = cfg || {}; return htmlPied(Object.assign({}, cfg, { pied: null }), lignes, contexte(cfg)); },
    calculer: calculer, nombre: num, additive: additive, compatible: compatible,
    preparerSankey: function (lignes, cfg) { return preparerSankey(lignes, cfg || {}, contexte(cfg)); },
    infoLignes: function (lignes, defs, cfg) { return lignesInfo(lignes, defs, contexte(cfg)); },
    infobulle: infobulle, exporterPng: exporterPng, encreSur: encreSur, pctTxt: pctTxt,
    lireDate: function (v, fin) { var t = lireDate(v, !!fin); return t == null ? null : new Date(t); },
  };
})(typeof window !== 'undefined' ? window : this);
