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
