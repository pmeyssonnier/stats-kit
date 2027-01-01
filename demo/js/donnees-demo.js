/* demo/js/donnees-demo.js — les huit jeux de données FICTIFS de la démonstration et leurs tuiles (format JSON de js/spec.js).
 * Fabriqués ici par un générateur pseudo-aléatoire à GRAINE FIXE : la page est identique à chaque ouverture ; aucune donnée réelle, aucun fichier lu.
 *   A. une population (champs de type enquête : ménage, sexe, âge, nationalité, état civil) ;
 *   B. des ventes (champs sans rapport : preuve que StatsKit n'est lié à aucun métier) ;
 *   C. des indicateurs communaux mensuels (valeurs négatives, séries dans le temps) ;
 *   D. des indicateurs par pays et par année (cartes, bulles, heatmaps) ;
 *   E. le planning d'un projet (diagramme de Gantt) ;
 *   F. le suivi d'une enquête (une ligne par ménage, comme la feuille « Détail ménages » de statbel-app) : statuts et time to do ;
 *   G. des états financiers (réel et budget par mois : compte de résultat, flux de trésorerie, bilan) ;
 *   H. un graphe de connaissances (une ligne par relation : personnes, organisations, projets, technologies, villes).
 * Script CLASSIQUE ; expose window.DemoDonnees = { jeux: [A, B, C, D, E, F, G, H] } ; un jeu = { id, nom, description, lignes, tuiles }
 * (les KPI sont des tuiles de type « kpi »).
 */
(function (root) {
  'use strict';

  var graine = 20261205;
  function alea() { graine = (graine + 0x6D2B79F5) | 0; var t = Math.imul(graine ^ (graine >>> 15), 1 | graine);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  function tirer(poids) {   // { valeur: poids } → une valeur
    var tot = 0, k; for (k in poids) tot += poids[k];
    var x = alea() * tot; for (k in poids) { x -= poids[k]; if (x <= 0) return k; }
    return k;
  }
  function entre(a, b) { return a + Math.floor(alea() * (b - a + 1)); }

  // ── Jeu A : population fictive ───────────────────────────────────────────────
  var PAYS = { BEL: 'Belgique', FRA: 'France', NLD: 'Pays-Bas', ITA: 'Italie', MAR: 'Maroc', ESP: 'Espagne', POL: 'Pologne', ROU: 'Roumanie',
    PRT: 'Portugal', DEU: 'Allemagne', TUR: 'Turquie', COD: 'Congo (RDC)', SYR: 'Syrie', IND: 'Inde' };
  var POIDS_PAYS = { BEL: 62, FRA: 7, NLD: 6, ITA: 5, MAR: 5, ESP: 3, POL: 3, ROU: 3, PRT: 2, DEU: 2, TUR: 2, COD: 1.5, SYR: 1, IND: 1 };
  var ETAT = { celibataire: 'Célibataire', marie: 'Marié(e)', divorce: 'Divorcé(e)', veuf: 'Veuf / veuve', cohabitant: 'Cohabitant légal' };

  var personnes = [];
  for (var h = 1; h <= 96; h++) {
    var taille = +tirer({ 1: 34, 2: 30, 3: 14, 4: 12, 5: 5, 6: 2 }), nat = tirer(POIDS_PAYS);
    for (var m = 0; m < taille; m++) {
      var enfant = m >= 2, age = enfant ? entre(0, 22) : entre(22, 88);
      personnes.push({
        nr_hh: 'M' + h, referent: m === 0 ? '1' : '0', taille_menage: taille,
        sexe: tirer({ M: 49, F: 51 }), age: age,
        nationalite: alea() < 0.9 ? nat : tirer(POIDS_PAYS),
        etat_civil: age < 18 ? 'celibataire' : tirer(age < 35
          ? { celibataire: 60, marie: 30, divorce: 6, cohabitant: 14 } : { celibataire: 14, marie: 52, divorce: 16, veuf: age > 65 ? 22 : 3, cohabitant: 8 }),
      });
    }
  }

  // Dictionnaire du jeu (js/spec.js, « champs ») : libellés, couleurs, ordre et nom affiché réglés UNE fois pour toutes les tuiles,
  // les sélecteurs et les infobulles ; tranches d'âge et de taille de ménage en colonnes dérivées (« tranches »), qui gardent leur ordre.
  var TRANCHES = [[0, 14, '0 – 14 ans'], [15, 24, '15 – 24 ans'], [25, 34, '25 – 34 ans'], [35, 44, '35 – 44 ans'], [45, 54, '45 – 54 ans'],
    [55, 64, '55 – 64 ans'], [65, 74, '65 – 74 ans'], [75, null, '75 ans et +']];
  var MESURES_POP = [
    { type: 'part', champ: 'sexe', valeur: 'M', decimales: 0, libelle: 'Part des hommes : {n} %' },
    { type: 'moyenne', champ: 'age', decimales: 0, libelle: 'Âge moyen : {n} ans' },
    { type: 'moyenne', champ: 'taille_menage', distinct: 'nr_hh', libelle: 'Ménage moyen : {n} pers.' },
  ];
  var DETAIL_NAT = { type: 'treemap', titre: 'par nationalité', dimension: { champ: 'nationalite' }, infobulle: MESURES_POP };
  var PAR_SEXE = { type: 'donut', titre: 'par sexe', dimension: { champ: 'sexe' } };

  var A = {
    id: 'A', nom: 'A — population fictive', description: 'Champs de type enquête : ménage, sexe, âge, nationalité, état civil.',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit' },
    lignes: personnes,
    derivees: [
      { nom: 'tranche_age', source: 'age', calcul: 'tranches', classes: TRANCHES },
      { nom: 'tranche_taille', source: 'taille_menage', calcul: 'tranches',
        classes: [[1, 1, '1 membre'], [2, 2, '2 membres'], [3, 3, '3 membres'], [4, null, '4 membres et +']] },
    ],
    champs: {
      sexe: { nom: 'Sexe', valeurs: { M: { libelle: 'Hommes', couleur: '#1a237e' }, F: { libelle: 'Femmes', couleur: '#c2185b' } }, ordre: ['M', 'F'] },
      nationalite: { nom: 'Nationalité', libelles: PAYS },
      etat_civil: { nom: 'État civil', libelles: ETAT },
      tranche_age: { nom: 'Âge' },
      tranche_taille: { nom: 'Taille du ménage' },
    },
    tuiles: [
      // Indicateurs (KPI) : des tuiles « kpi » compactes, côte à côte en tête de grille
      { type: 'kpi', titre: 'Ménages', mesure: { type: 'distinct', champ: 'nr_hh' } },
      { type: 'kpi', titre: 'Personnes', mesure: { type: 'compte' } },
      { type: 'kpi', titre: 'Taille moyenne des ménages', mesure: { type: 'moyenne', champ: 'taille_menage', distinct: 'nr_hh' }, decimales: 1 },
      { type: 'kpi', titre: 'Âge moyen', mesure: { type: 'moyenne', champ: 'age' }, decimales: 0, suffixe: ' ans' },
      { type: 'kpi', titre: 'Âge médian', mesure: { type: 'mediane', champ: 'age' }, decimales: 0, suffixe: ' ans' },
      { type: 'kpi', titre: '% hommes', mesure: { type: 'part', champ: 'sexe', valeur: 'M' }, decimales: 0, suffixe: ' %', couleur: '#1a237e' },
      { type: 'kpi', titre: '% femmes', mesure: { type: 'part', champ: 'sexe', valeur: 'F' }, decimales: 0, suffixe: ' %', couleur: '#c2185b' },
      // Graphiques : colonnes citées par leur nom seul (libellés, couleurs, ordre : dictionnaire du jeu)
      { type: 'treemap', titre: 'Nationalités', dimension: { champ: 'nationalite', top: 9, autres: 'Autres nationalités' }, infobulle: MESURES_POP },
      { type: 'pyramide', titre: 'Pyramide des âges', sousTitre: 'Cliquer une tranche : nationalités de la tranche',
        dimension: { champ: 'tranche_age' }, series: { champ: 'sexe' }, mesure: { type: 'compte', unite: 'personnes' }, detail: DETAIL_NAT },
      { type: 'barres-empilees', titre: 'Répartition par taille de ménage', sousTitre: 'Une ligne par ménage (sexe du référent)', largeurLibelles: 110,
        filtre: { champ: 'referent', valeur: '1' },
        dimension: { champ: 'tranche_taille' }, series: { champ: 'sexe' }, mesure: { type: 'compte', unite: 'ménages' }, detail: DETAIL_NAT },
      { type: 'barres100', titre: 'État civil', largeurLibelles: 110, dimension: { champ: 'etat_civil' },
        infobulle: [{ type: 'moyenne', champ: 'age', decimales: 0, libelle: 'Âge moyen : {n} ans' }],
        detail: { type: 'barres-empilees', titre: "par tranche d'âge et sexe", dimension: { champ: 'tranche_age' }, series: { champ: 'sexe' } } },
      { type: 'sankey', titre: 'Nationalité → Sexe → Âge', large: true, niveaux: [
        { champ: 'nationalite', top: 6, autres: 'Autres' }, { champ: 'sexe' }, { champ: 'tranche_age', couleur: '#90a4ae' }] },
      { type: 'heatmap', titre: 'Âge × état civil', sousTitre: 'Personnes par tranche d’âge et état civil ; cliquer une case : sexe',
        dimension: { champ: 'tranche_age' }, colonnes: { champ: 'etat_civil' }, mesure: { type: 'compte', unite: 'personnes' }, detail: PAR_SEXE },
      { type: 'carte', titre: 'Nationalités dans le monde', sousTitre: 'Pays colorés selon le nombre de personnes ; cliquer un pays : état civil', large: true,
        fond: 'monde', cleFond: 'iso3', dimension: { champ: 'nationalite' }, mesure: { type: 'compte', unite: 'personnes' }, infobulle: MESURES_POP,
        detail: { type: 'barres', titre: 'par état civil', dimension: { champ: 'etat_civil' } } },
      { type: 'table', titre: 'Profil par nationalité', sousTitre: 'Cliquer un en-tête : trier ; une ligne : pyramide des âges',
        dimension: { champ: 'nationalite' },
        mesures: [{ libelle: 'Personnes', mesure: { type: 'compte' } }, { libelle: 'Ménages', mesure: { type: 'distinct', champ: 'nr_hh' } },
          { libelle: 'Âge moyen', mesure: { type: 'moyenne', champ: 'age' }, decimales: 0, suffixe: ' ans' },
          { libelle: 'Âge médian', mesure: { type: 'mediane', champ: 'age' }, decimales: 0, suffixe: ' ans' },
          { libelle: '% femmes', mesure: { type: 'part', champ: 'sexe', valeur: 'F' }, decimales: 0, suffixe: ' %', couleur: '#c2185b' }],
        detail: { type: 'pyramide', titre: 'pyramide des âges', dimension: { champ: 'tranche_age' }, series: { champ: 'sexe' } } },
      { type: 'croise', titre: "Tranche d'âge × état civil", sousTitre: 'Personnes ; totaux de ligne et de colonne ; cliquer une case : sexe', large: true,
        dimension: { champ: 'tranche_age' }, colonnes: { champ: 'etat_civil' }, mesure: { type: 'compte', unite: 'personnes' }, detail: PAR_SEXE },
      { type: 'jauge', titre: 'Part des personnes de nationalité belge', sousTitre: 'Cliquer : toutes les nationalités',
        mesure: { type: 'part', champ: 'nationalite', valeur: 'BEL' }, decimales: 0, suffixe: ' %', seuils: [
          { valeur: 0, couleur: '#90caf9', libelle: 'Minorité' }, { valeur: 50, couleur: '#1565c0', libelle: 'Majorité' }],
        detail: DETAIL_NAT },
      { type: 'histogramme', titre: 'Distribution des âges', sousTitre: 'Personnes par intervalle de 5 ans ; cliquer : par sexe',
        dimension: { champ: 'age', pas: 5 }, mesure: { type: 'compte', unite: 'personnes' }, axes: { y: { titre: 'Personnes', decimales: 0 } },
        detail: PAR_SEXE },
    ],
  };

  // ── Jeu B : ventes fictives (aucun champ d'enquête) ──────────────────────────
  var CATEGORIES = { 'Vélos': 16, 'Casques': 9, 'Éclairage': 8, 'Antivols': 7, 'Sacoches': 6, 'Pneus': 6, 'Vêtements': 5, 'Outils': 3,
    'Sonnettes': 2, 'Remorques': 1.5 };
  var PRIX = { 'Vélos': [380, 2400], 'Casques': [35, 160], 'Éclairage': [12, 90], 'Antivols': [20, 140], 'Sacoches': [30, 180], 'Pneus': [18, 75],
    'Vêtements': [25, 220], 'Outils': [8, 60], 'Sonnettes': [5, 25], 'Remorques': [250, 800] };
  var ventes = [];
  for (var v = 1; v <= 460; v++) {
    var cat = tirer(CATEGORIES), region = tirer({ Nord: 30, Sud: 22, Est: 16, Ouest: 20, Centre: 12 });
    ventes.push({
      commande: 'C' + (1000 + v), client: 'K' + entre(1, 170), region: region, categorie: cat,
      canal: tirer(region === 'Centre' ? { Boutique: 60, Web: 30, 'Téléphone': 6, Salon: 4 } : { Boutique: 34, Web: 46, 'Téléphone': 10, Salon: 10 }),
      montant: Math.round(entre(PRIX[cat][0], PRIX[cat][1]) * (0.9 + alea() * 0.3)),
      quantite: entre(1, 4),
    });
  }
  var MESURES_VENTES = [
    { type: 'moyenne', champ: 'montant', decimales: 0, libelle: 'Panier moyen : {n} €' },
    { type: 'distinct', champ: 'client', libelle: 'Clients distincts : {n}' },
    { type: 'part', champ: 'canal', valeur: 'Web', decimales: 0, libelle: 'Part du Web : {n} %' },
  ];
  var B = {
    id: 'B', nom: 'B — ventes fictives', description: "Champs sans rapport avec l'enquête : preuve que StatsKit n'est lié à aucun métier.",
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit' },
    lignes: ventes,
    tuiles: [
      // Indicateurs (KPI) : des tuiles « kpi » compactes, côte à côte en tête de grille
      { type: 'kpi', titre: 'Commandes', mesure: { type: 'compte' } },
      { type: 'kpi', titre: "Chiffre d'affaires", mesure: { type: 'somme', champ: 'montant' }, format: 'euros' },
      { type: 'kpi', titre: 'Panier moyen', mesure: { type: 'moyenne', champ: 'montant' }, format: 'euros' },
      { type: 'kpi', titre: 'Panier médian', mesure: { type: 'mediane', champ: 'montant' }, format: 'euros' },
      { type: 'kpi', titre: 'Clients distincts', mesure: { type: 'distinct', champ: 'client' } },
      { type: 'kpi', titre: 'Part du Web', mesure: { type: 'part', champ: 'canal', valeur: 'Web' }, decimales: 0, suffixe: ' %', couleur: '#00897b' },
      { type: 'kpi', titre: "Chiffre d'affaires par canal", dimension: { champ: 'canal' }, mesure: { type: 'somme', champ: 'montant' }, format: 'euros' },
      { type: 'kpi', titre: 'Paniers', mesures: [   // plusieurs indicateurs dans une tuile
        { libelle: 'Panier minimum', mesure: { type: 'min', champ: 'montant' }, format: 'euros' },
        { libelle: 'Panier médian', mesure: { type: 'mediane', champ: 'montant' }, format: 'euros', couleur: '#00897b' },
        { libelle: 'Panier maximum', mesure: { type: 'max', champ: 'montant' }, format: 'euros', couleur: '#c62828' },
        { libelle: 'Articles par commande', mesure: { type: 'moyenne', champ: 'quantite' }, decimales: 1 },
      ] },
      // Graphiques
      { type: 'barres', titre: "Chiffre d'affaires par catégorie", sousTitre: 'Cliquer une catégorie : répartition par région', couleur: '#00897b',
        dimension: { champ: 'categorie', top: 6, autres: 'Autres catégories' }, mesure: { type: 'somme', champ: 'montant' }, format: 'euros',
          infobulle: MESURES_VENTES,
        detail: { type: 'treemap', titre: 'par région', dimension: { champ: 'region' }, mesure: { type: 'somme', champ: 'montant' }, ratio: 34 } },
      { type: 'donut', titre: 'Commandes par canal', sousTitre: 'Cliquer un canal : ses 5 premières catégories',
        dimension: { champ: 'canal', couleurs: { Web: '#00897b', Boutique: '#1a237e', 'Téléphone': '#f9a825', Salon: '#6a1b9a' } },
        mesure: { type: 'compte', unite: 'commandes' }, infobulle: MESURES_VENTES,
        detail: { type: 'barres100', titre: '5 premières catégories', dimension: { champ: 'categorie', top: 5, autres: false } } },
      { type: 'barres', titre: 'Panier moyen par région', couleur: '#6a1b9a', dimension: { champ: 'region', ordre: ['Nord', 'Est', 'Centre', 'Ouest', 'Sud'] },
        mesure: { type: 'moyenne', champ: 'montant' }, format: 'euros',
        infobulle: [{ type: 'mediane', champ: 'montant', decimales: 0, libelle: 'Médiane : {n} €' },
          { type: 'somme', champ: 'quantite', libelle: 'Articles vendus : {n}' }] },
      { type: 'barres', titre: 'Clients distincts par catégorie', sousTitre: 'Un client achète dans plusieurs catégories : barres (pas de parts d’un total)',
        dimension: { champ: 'categorie' }, mesure: { type: 'distinct', champ: 'client' }, infobulle: MESURES_VENTES },
      { type: 'sankey', titre: 'Région → Canal → Tranche de montant', large: true, niveaux: [
        { champ: 'region' }, { champ: 'canal' },
        { champ: 'montant', classes: [[0, 49, '< 50 €'], [50, 199, '50 – 199 €'], [200, 999, '200 – 999 €'], [1000, null, '1 000 € et +']],
          couleur: '#90a4ae' }] },
      // table : une colonne par mesure, total, tri au clic sur un en-tête
      { type: 'table', titre: 'Ventes par catégorie', sousTitre: 'Cliquer un en-tête : trier ; une ligne : répartition par région',
        dimension: { champ: 'categorie' },
        mesures: [{ libelle: 'Commandes', mesure: { type: 'compte' } },
          { libelle: "Chiffre d'affaires", mesure: { type: 'somme', champ: 'montant' }, format: 'euros' },
          { libelle: 'Panier moyen', mesure: { type: 'moyenne', champ: 'montant' }, format: 'euros', couleur: '#6a1b9a' },
            { libelle: 'Articles', mesure: { type: 'somme', champ: 'quantite' } }],
        detail: { type: 'barres', titre: 'par région', dimension: { champ: 'region' } } },
      { type: 'croise', titre: "Chiffre d'affaires : région × canal", sousTitre: 'Totaux de ligne et de colonne ; cliquer une case : ses catégories',
        chaleur: true,
        dimension: { champ: 'region', ordre: ['Nord', 'Est', 'Centre', 'Ouest', 'Sud'] }, colonnes: { champ: 'canal' },
          mesure: { type: 'somme', champ: 'montant' }, format: 'euros',
        detail: { type: 'treemap', titre: 'par catégorie', dimension: { champ: 'categorie' }, ratio: 34 } },
      { type: 'jauge', titre: 'Part des commandes Web', sousTitre: 'Objectif : 50 %', mesure: { type: 'part', champ: 'canal', valeur: 'Web' },
        decimales: 0, suffixe: ' %',
        seuils: [{ valeur: 0, couleur: '#c62828', libelle: 'Sous 30 % : à relancer' }, { valeur: 30, couleur: '#f9a825' },
          { valeur: 45, couleur: '#2e7d32', libelle: 'Proche de l’objectif' }], cible: 50,
        detail: { type: 'barres', titre: 'par région', dimension: { champ: 'region' } } },
      { type: 'barres-empilees100', titre: 'Canaux par région', sousTitre: 'Répartition des commandes de chaque région entre les canaux',
        dimension: { champ: 'region', ordre: ['Nord', 'Est', 'Centre', 'Ouest', 'Sud'] },
        series: { champ: 'canal', valeurs: { Web: { libelle: 'Web', couleur: '#00897b' }, Boutique: { libelle: 'Boutique', couleur: '#1a237e' },
          'Téléphone': { libelle: 'Téléphone', couleur: '#f9a825' }, Salon: { libelle: 'Salon', couleur: '#6a1b9a' } } } },
    ],
  };

  // ── Jeu C : indicateurs communaux mensuels fictifs (valeurs NÉGATIVES, séries dans le temps) ─────────────────────
  // 24 mois × 31 communes : naissances, décès, arrivées, départs, soldes (souvent négatifs), chômage, revenu médian.
  // [commune, région, population (milliers), latitude, longitude (approximatives, pour la carte), province (comme dans le fond « belgique »)]
  // Flandre : au moins une commune dans chacune de ses 5 provinces.
  var COMMUNES = [['Arlon', 'Wallonie', 30, 49.683, 5.816, 'Luxembourg'], ['Namur', 'Wallonie', 110, 50.467, 4.867, 'Namur'],
    ['Mons', 'Wallonie', 95, 50.454, 3.952, 'Hainaut'], ['Liège', 'Wallonie', 195, 50.633, 5.567, 'Liège'],
    ['Anvers', 'Flandre', 530, 51.219, 4.402, 'Anvers'], ['Gand', 'Flandre', 265, 51.054, 3.717, 'Flandre-Orientale'],
    ['Louvain', 'Flandre', 102, 50.879, 4.701, 'Brabant flamand'], ['Bruxelles', 'Bruxelles', 190, 50.847, 4.357, 'Bruxelles-Capitale'],
    ['Ixelles', 'Bruxelles', 87, 50.833, 4.367, 'Bruxelles-Capitale'],
    ['Bruges', 'Flandre', 118, 51.209, 3.225, 'Flandre-Occidentale'], ['Courtrai', 'Flandre', 77, 50.828, 3.265, 'Flandre-Occidentale'],
    ['Ostende', 'Flandre', 71, 51.216, 2.927, 'Flandre-Occidentale'], ['Malines', 'Flandre', 87, 51.026, 4.478, 'Anvers'],
    ['Hasselt', 'Flandre', 78, 50.931, 5.338, 'Limbourg'], ['Genk', 'Flandre', 66, 50.965, 5.500, 'Limbourg'],
    ['Alost', 'Flandre', 87, 50.938, 4.040, 'Flandre-Orientale'], ['Saint-Nicolas', 'Flandre', 79, 51.165, 4.143, 'Flandre-Orientale'],
    // les plus grandes villes de chaque province (2 à 3 par province, Brabant wallon compris)
    ['Turnhout', 'Flandre', 47, 51.322, 4.944, 'Anvers'], ['Saint-Trond', 'Flandre', 41, 50.816, 5.186, 'Limbourg'],
    ['Vilvorde', 'Flandre', 45, 50.928, 4.425, 'Brabant flamand'], ['Dilbeek', 'Flandre', 43, 50.848, 4.259, 'Brabant flamand'],
    ['Schaerbeek', 'Bruxelles', 133, 50.867, 4.373, 'Bruxelles-Capitale'], ['Anderlecht', 'Bruxelles', 125, 50.836, 4.308, 'Bruxelles-Capitale'],
    ['Charleroi', 'Wallonie', 202, 50.411, 4.444, 'Hainaut'], ['La Louvière', 'Wallonie', 81, 50.480, 4.188, 'Hainaut'],
    ['Seraing', 'Wallonie', 64, 50.583, 5.500, 'Liège'], ['Verviers', 'Wallonie', 55, 50.589, 5.862, 'Liège'],
    ['Sambreville', 'Wallonie', 29, 50.438, 4.616, 'Namur'], ['Marche-en-Famenne', 'Wallonie', 18, 50.227, 5.344, 'Luxembourg'],
    ['Braine-l\'Alleud', 'Wallonie', 40, 50.683, 4.368, 'Brabant wallon'], ['Wavre', 'Wallonie', 35, 50.717, 4.601, 'Brabant wallon']];
  var indic = [];
  COMMUNES.forEach(function (c) {
    var pop = c[2] * 1000, tendance = (alea() - 0.55) * 0.004, chom0 = c[1] === 'Wallonie' ? 11 : c[1] === 'Bruxelles' ? 13 : 5.5,
      rev0 = c[1] === 'Flandre' ? 2650 : c[1] === 'Bruxelles' ? 2250 : 2350;
    // niveau propre à la commune (± 30 % de chômage, ± 250 € de revenu) : les communes d'une même région ne se superposent pas
    var ecart = alea() - 0.5; chom0 *= 1 + ecart * 0.6; rev0 -= ecart * 500;
    for (var m = 0; m < 24; m++) {
      var mois = (2025 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0'), saison = Math.sin((m % 12) / 12 * 2 * Math.PI);
      var nais = Math.round(pop / 1000 * (0.85 + 0.12 * saison + alea() * 0.15)), dec = Math.round(pop / 1000 * (0.82 - 0.15 * saison + alea() * 0.2));
      var arr = Math.round(pop / 1000 * (1.2 + alea() * 0.6)), dep = Math.round(pop / 1000 * (1.2 + alea() * 0.6) * (1 - tendance * 60));
      var chom = Math.round((chom0 + 1.2 * Math.cos(m / 24 * 2 * Math.PI) + (alea() - 0.5) * 1.5) * 10) / 10;
      indic.push({ mois: mois, commune: c[0], region: c[1], province: c[5], lat: c[3], lon: c[4], population: pop, naissances: nais, deces: dec,
        solde_naturel: nais - dec,
        arrivees: arr, departs: dep, solde_migratoire: arr - dep, chomage_pct: chom,
        revenu_median: Math.round(rev0 - chom * 25 + (alea() - 0.5) * 300) });
      pop += nais - dec + arr - dep;
    }
  });
  // Bleu moyen pour la Flandre : lisible sur fond clair ET sombre (le bleu nuit de la palette se perd en thème sombre).
  var REGIONS_C = { Bruxelles: { libelle: 'Bruxelles', couleur: '#f9a825' }, Flandre: { libelle: 'Flandre', couleur: '#1e88e5' },
    Wallonie: { libelle: 'Wallonie', couleur: '#c62828' } };
  // Réglages communs des tuiles hiérarchiques (région → province → commune)
  var X_CHOMAGE = { champ: 'chomage_pct', libelle: 'Chômage (%)' }, Y_REVENU = { champ: 'revenu_median', libelle: 'Revenu médian (€)' };
  var NAISSANCES = { type: 'somme', champ: 'naissances' }, CHOMAGE = { type: 'moyenne', champ: 'chomage_pct' };
  var C = {
    id: 'C', nom: 'C — indicateurs mensuels fictifs',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit', date: { champ: 'mois' } },
      description: 'Séries dans le temps et soldes négatifs : barres divergentes, lignes, aires, barres + ligne, nuage de points, heatmap, bulles, cartes ; 31 communes belges : les plus grandes villes de chaque province (11 provinces et Bruxelles-Capitale).',
    lignes: indic,
    selecteurs: [{ niveaux: ['region', 'province', 'commune'], chemins: [] }],   // région › province › commune (ville)
    tuiles: [
      // Indicateurs (KPI) : des tuiles « kpi » compactes, côte à côte en tête de grille
      { type: 'kpi', titre: 'Naissances', mesure: { type: 'somme', champ: 'naissances' }, format: 'entier' },
      { type: 'kpi', titre: 'Décès', mesure: { type: 'somme', champ: 'deces' }, format: 'entier' },
      { type: 'kpi', titre: 'Solde naturel', mesure: { type: 'somme', champ: 'solde_naturel' }, format: 'entier', couleur: '#00897b' },
      { type: 'kpi', titre: 'Solde migratoire', mesure: { type: 'somme', champ: 'solde_migratoire' }, format: 'entier', couleur: '#c62828' },
      { type: 'kpi', titre: 'Chômage moyen', mesure: { type: 'moyenne', champ: 'chomage_pct' }, decimales: 1, suffixe: ' %' },
      { type: 'kpi', titre: 'Revenu médian', mesure: { type: 'mediane', champ: 'revenu_median' }, format: 'euros' },
      // Graphiques
      { type: 'barres', titre: 'Solde migratoire par commune', sousTitre: 'Arrivées − départs sur 24 mois : barres divergentes (axe zéro)',
        dimension: { champ: 'commune' }, mesure: { type: 'somme', champ: 'solde_migratoire' }, format: 'entier',
        detail: { type: 'lignes', titre: 'mois par mois', dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'solde_migratoire' } } },
      { type: 'barres', titre: 'Solde naturel par mois', sousTitre: 'Naissances − décès, toutes communes', couleur: '#00897b',
        dimension: { champ: 'mois', ordre: 'cle' }, mesure: { type: 'somme', champ: 'solde_naturel' }, format: 'entier' },
      { type: 'lignes', titre: 'Taux de chômage moyen par mois', sousTitre: 'Une courbe par région', large: true,
        dimension: { champ: 'mois' }, series: { champ: 'region', valeurs: REGIONS_C }, mesure: { type: 'moyenne', champ: 'chomage_pct' }, format: 'decimal' },
      { type: 'aires', titre: 'Naissances par mois', sousTitre: 'Aires empilées par région (des naissances s’additionnent)', large: true,
        dimension: { champ: 'mois' }, series: { champ: 'region', valeurs: REGIONS_C }, mesure: { type: 'somme', champ: 'naissances' }, format: 'entier' },
      { type: 'combine', titre: 'Naissances et chômage',
        sousTitre: 'Barres : naissances (axe de gauche) · ligne : chômage moyen en % (axe de droite)', large: true,
        dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'naissances' }, libelleBarres: 'Naissances', format: 'entier',
        mesureLigne: { type: 'moyenne', champ: 'chomage_pct' }, libelleLigne: 'Chômage moyen (%)', formatLigne: 'decimal',
        axes: { x: { titre: 'Mois', periode: 'mois' }, y: { titre: 'Naissances', min: 0, decimales: 0 },
          yDroite: { titre: 'Chômage', unite: '%', decimales: 1, min: 0 } }, couleurLigne: '#c62828' },
      { type: 'aires', titre: 'Solde migratoire mensuel', sousTitre: 'Aire simple : les mois négatifs passent sous l’axe zéro', couleur: '#6a1b9a',
        dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'solde_migratoire' }, format: 'entier' },
      { type: 'nuage', titre: 'Chômage et revenu médian', sousTitre: 'Un point par commune et par mois, couleur = région',
        x: { champ: 'revenu_median', libelle: 'Revenu médian (€)' }, y: { champ: 'chomage_pct', libelle: 'Chômage (%)' },
        dimension: { champ: 'region', couleurs: { Bruxelles: '#f9a825', Flandre: '#1e88e5', Wallonie: '#c62828' } }, format: 'entier' },
      { type: 'heatmap', titre: 'Chômage par province et par mois',
        sousTitre: 'Taux moyen (%) : plus la case est foncée, plus le chômage est élevé ; cliquer une case : les communes', large: true,
        dimension: { champ: 'province' }, colonnes: { champ: 'mois' }, mesure: { type: 'moyenne', champ: 'chomage_pct' }, format: 'decimal', palette: 'chaude',
        detail: { type: 'barres', titre: 'par commune', dimension: { champ: 'commune' }, mesure: { type: 'moyenne', champ: 'chomage_pct' } } },
      { type: 'bulles', titre: 'Chômage, revenu et naissances : région → province → commune',
        sousTitre: 'Moyennes sur 24 mois ; surface = naissances ; cliquer une région : ses provinces, puis une province : ses communes',
        regrouper: true, dimension: { champ: 'region' }, x: X_CHOMAGE, y: Y_REVENU, mesure: NAISSANCES, format: 'entier',
        detail: { type: 'bulles', titre: 'provinces de la région', regrouper: true, dimension: { champ: 'province' }, x: X_CHOMAGE, y: Y_REVENU,
          mesure: NAISSANCES,
          detail: { type: 'bulles', titre: 'communes de la province', regrouper: true, dimension: { champ: 'commune' }, x: X_CHOMAGE, y: Y_REVENU,
            mesure: NAISSANCES } } },
      { type: 'barres', titre: 'Naissances : région → province → commune',
        sousTitre: 'Somme sur 24 mois ; cliquer une région : ses provinces, puis une province : ses communes',
        dimension: { champ: 'region' }, mesure: NAISSANCES, format: 'entier', couleur: '#00897b',
        detail: { type: 'barres', titre: 'par province', dimension: { champ: 'province' }, mesure: NAISSANCES,
          detail: { type: 'barres', titre: 'par commune', dimension: { champ: 'commune' }, mesure: NAISSANCES } } },
      { type: 'carte', titre: 'Naissances par commune', sousTitre: 'Bulles placées par latitude / longitude ; surface = naissances sur 24 mois',
        fond: 'belgique', lat: { champ: 'lat' }, lon: { champ: 'lon' }, cadrage: 'fond', dimension: { champ: 'commune' },
        mesure: { type: 'somme', champ: 'naissances' }, format: 'entier',
        detail: { type: 'lignes', titre: 'mois par mois', dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'naissances' } } },
      { type: 'carte', titre: 'Chômage moyen : région → province → commune',
        sousTitre: 'Taux moyen (%) ; cliquer une région : ses provinces, puis une province : ses communes',
        fond: 'belgique', cleFond: 'region', dimension: { champ: 'region' }, mesure: CHOMAGE, format: 'decimal',
        detail: { type: 'carte', titre: 'provinces de la région', fond: 'belgique', cleFond: 'province', dimension: { champ: 'province' }, mesure: CHOMAGE,
          detail: { type: 'carte', titre: 'communes de la province', fond: 'belgique', lat: { champ: 'lat' }, lon: { champ: 'lon' },
            dimension: { champ: 'commune' }, mesure: CHOMAGE, libelleTaille: 'chômage moyen (%)' } } },
      { type: 'carte', titre: 'Naissances par province',
        sousTitre: 'Somme des communes de la province sur 24 mois (Brabant wallon : aucune commune) ; cliquer : les communes',
        fond: 'belgique', cleFond: 'province', dimension: { champ: 'province' }, mesure: { type: 'somme', champ: 'naissances' }, format: 'entier',
          palette: 'bleus',
        detail: { type: 'carte', titre: 'communes de la province', fond: 'belgique', lat: { champ: 'lat' }, lon: { champ: 'lon' },
          dimension: { champ: 'commune' }, mesure: { type: 'somme', champ: 'naissances' } } },
      { type: 'lignes', titre: 'Revenu médian par mois', sousTitre: 'Médiane des communes, par région ; axe réglé (titre, unité, bornes)', large: true,
        dimension: { champ: 'mois' }, series: { champ: 'region' }, mesure: { type: 'mediane', champ: 'revenu_median', unite: '€' }, format: 'entier',
        axes: { x: { titre: 'Mois', periode: 'mois' }, y: { titre: 'Revenu médian', unite: '€', decimales: 0, min: 1500, max: 3000 } } },
      // Lignes de référence et annotations : moyenne (calculée sur la courbe), objectif fixe, zone ; repères sur deux mois
      { type: 'lignes', titre: 'Chômage moyen : repères', sousTitre: 'Moyenne de la période, objectif et zone de vigilance ; deux événements annotés',
        large: true, dimension: { champ: 'mois' }, mesure: { type: 'moyenne', champ: 'chomage_pct' }, format: 'decimal', couleur: '#c62828',
        axes: { x: { titre: 'Mois', periode: 'mois' }, y: { unite: '%', decimales: 1 } },
        references: [{ valeur: 'moyenne' }, { valeur: 8, libelle: 'Objectif', couleur: '#2e7d32', style: 'plein' },
          { de: 9.5, a: 11, libelle: 'Vigilance', couleur: '#ef6c00' }],
        annotations: [{ cle: '2025-03', texte: 'Plan emploi' }, { cle: '2026-01', texte: 'Nouvelle mesure' }] },
      // Constat à phrases écrites : trous {…} remplis d'après les données ; une baisse du chômage est favorable (liseré vert)
      { type: 'constat', titre: 'Chômage : le point du mois', mesure: { type: 'moyenne', champ: 'chomage_pct' }, decimales: 1, suffixe: ' %',
        dimension: { champ: 'province' }, comparer: { periode: 'mois', sens: 'baisse', affichage: 'points' },
        phrases: ['Chômage moyen en {periode} : {valeur}, {evolution} par rapport à {reference} ({valeurRef}).',
          'Le plus élevé : {premier} ({premierValeur}) ; le plus bas : {dernier} ({dernierValeur}).',
          'Plus forte hausse sur un mois : {hausse} ({hausseVariation}).', 'Plus forte baisse sur un mois : {baisse} ({baisseVariation}).'] },
    ],
  };

  // ── Jeu D : indicateurs par pays et par année (FICTIFS, ordres de grandeur plausibles) ─────────────────────────
  // Fait pour la carte (codes ISO3 du fond « monde », capitales en latitude / longitude), les bulles (PIB, espérance de vie,
  // population) et la heatmap (continent ou pays × année). 171 pays (tous ceux du fond « monde », sauf terres australes et
  // territoires disputés sans données propres) × 10 années (2016 – 2025) = 1710 lignes.
  // [iso3, pays, continent, capitale, lat, lon, population 2016 (millions), PIB / hab. 2016 (€), espérance de vie, internet (%), urbain (%), CO₂ / hab. (t)]
  var PAYS_D = [
    ['ALB', 'Albanie', 'Europe', 'Tirana', 41.33, 19.82, 2.9, 3800, 78.3, 66, 58, 1.6],
    ['DEU', 'Allemagne', 'Europe', 'Berlin', 52.52, 13.40, 82.5, 41000, 81.0, 88, 77, 9.0],
    ['AUT', 'Autriche', 'Europe', 'Vienne', 48.21, 16.37, 8.7, 40000, 81.6, 84, 58, 7.3],
    ['BEL', 'Belgique', 'Europe', 'Bruxelles', 50.85, 4.35, 11.3, 40000, 81.5, 85, 98, 8.0],
    ['BLR', 'Biélorussie', 'Europe', 'Minsk', 53.90, 27.57, 9.5, 4500, 73.9, 71, 78, 6.4],
    ['BIH', 'Bosnie-Herzégovine', 'Europe', 'Sarajevo', 43.86, 18.41, 3.5, 4500, 77.1, 65, 48, 6.3],
    ['BGR', 'Bulgarie', 'Europe', 'Sofia', 42.70, 23.32, 7.1, 6800, 74.8, 60, 74, 6.0],
    ['CYP', 'Chypre', 'Europe', 'Nicosie', 35.17, 33.36, 1.2, 21000, 80.8, 76, 67, 5.9],
    ['HRV', 'Croatie', 'Europe', 'Zagreb', 45.81, 15.98, 4.2, 11000, 78.0, 72, 56, 4.1],
    ['DNK', 'Danemark', 'Europe', 'Copenhague', 55.68, 12.57, 5.7, 49000, 80.9, 97, 88, 5.8],
    ['ESP', 'Espagne', 'Europe', 'Madrid', 40.42, -3.70, 46.5, 27000, 83.3, 80, 80, 5.3],
    ['EST', 'Estonie', 'Europe', 'Tallinn', 59.44, 24.75, 1.3, 16000, 78.0, 87, 69, 13.0],
    ['FIN', 'Finlande', 'Europe', 'Helsinki', 60.17, 24.94, 5.5, 39000, 81.4, 88, 85, 8.5],
    ['FRA', 'France', 'Europe', 'Paris', 48.86, 2.35, 66.7, 37000, 82.5, 80, 80, 4.6],
    ['GRC', 'Grèce', 'Europe', 'Athènes', 37.98, 23.73, 10.8, 16000, 81.4, 69, 78, 6.2],
    ['HUN', 'Hongrie', 'Europe', 'Budapest', 47.50, 19.04, 9.8, 11500, 76.0, 79, 71, 4.8],
    ['IRL', 'Irlande', 'Europe', 'Dublin', 53.35, -6.26, 4.7, 57000, 81.6, 85, 63, 8.0],
    ['ISL', 'Islande', 'Europe', 'Reykjavik', 64.15, -21.94, 0.34, 54000, 82.5, 98, 94, 6.0],
    ['ITA', 'Italie', 'Europe', 'Rome', 41.90, 12.50, 60.6, 30000, 83.0, 70, 70, 5.6],
    ['KOS', 'Kosovo', 'Europe', 'Pristina', 42.66, 21.17, 1.8, 3300, 71.5, 80, 50, 4.5],
    ['LVA', 'Lettonie', 'Europe', 'Riga', 56.95, 24.11, 2.0, 12500, 74.6, 80, 68, 3.6],
    ['LTU', 'Lituanie', 'Europe', 'Vilnius', 54.69, 25.28, 2.9, 13500, 74.6, 74, 67, 4.3],
    ['LUX', 'Luxembourg', 'Europe', 'Luxembourg', 49.61, 6.13, 0.58, 95000, 82.0, 98, 90, 15.5],
    ['MKD', 'Macédoine du Nord', 'Europe', 'Skopje', 42.00, 21.43, 2.1, 4800, 75.7, 72, 58, 3.5],
    ['MDA', 'Moldavie', 'Europe', 'Chisinau', 47.01, 28.86, 3.6, 1700, 71.5, 71, 43, 1.4],
    ['MNE', 'Monténégro', 'Europe', 'Podgorica', 42.44, 19.26, 0.62, 6600, 76.8, 70, 66, 3.6],
    ['NOR', 'Norvège', 'Europe', 'Oslo', 59.91, 10.75, 5.2, 66000, 82.5, 96, 82, 7.5],
    ['NLD', 'Pays-Bas', 'Europe', 'Amsterdam', 52.37, 4.90, 17.0, 45000, 81.7, 90, 91, 9.2],
    ['POL', 'Pologne', 'Europe', 'Varsovie', 52.23, 21.01, 38.0, 12000, 77.5, 73, 60, 8.0],
    ['PRT', 'Portugal', 'Europe', 'Lisbonne', 38.72, -9.14, 10.3, 18000, 81.1, 70, 64, 4.7],
    ['ROU', 'Roumanie', 'Europe', 'Bucarest', 44.43, 26.10, 19.7, 9000, 75.3, 60, 54, 3.8],
    ['GBR', 'Royaume-Uni', 'Europe', 'Londres', 51.51, -0.13, 65.6, 38000, 81.2, 92, 83, 5.6],
    ['RUS', 'Russie', 'Europe', 'Moscou', 55.76, 37.62, 144.3, 7900, 71.6, 73, 74, 11.4],
    ['SRB', 'Serbie', 'Europe', 'Belgrade', 44.79, 20.45, 7.1, 5200, 75.5, 67, 56, 6.3],
    ['SVK', 'Slovaquie', 'Europe', 'Bratislava', 48.15, 17.11, 5.4, 15000, 77.0, 80, 54, 6.0],
    ['SVN', 'Slovénie', 'Europe', 'Ljubljana', 46.06, 14.51, 2.1, 19000, 81.0, 75, 54, 6.2],
    ['CHE', 'Suisse', 'Europe', 'Berne', 46.95, 7.45, 8.4, 72000, 83.0, 89, 74, 4.6],
    ['SWE', 'Suède', 'Europe', 'Stockholm', 59.33, 18.07, 10.0, 48000, 82.3, 92, 87, 4.0],
    ['CZE', 'Tchéquie', 'Europe', 'Prague', 50.08, 14.44, 10.6, 16500, 79.0, 77, 74, 9.6],
    ['UKR', 'Ukraine', 'Europe', 'Kiev', 50.45, 30.52, 42.4, 2200, 71.5, 53, 69, 4.5],
    ['ZAF', 'Afrique du Sud', 'Afrique', 'Pretoria', -25.75, 28.19, 56.0, 5500, 63.0, 54, 65, 8.0],
    ['DZA', 'Algérie', 'Afrique', 'Alger', 36.75, 3.06, 40.6, 3800, 76.0, 43, 71, 3.7],
    ['AGO', 'Angola', 'Afrique', 'Luanda', -8.84, 13.23, 28.8, 3100, 61.0, 13, 64, 1.0],
    ['BWA', 'Botswana', 'Afrique', 'Gaborone', -24.63, 25.92, 2.2, 6400, 67.0, 39, 68, 3.0],
    ['BFA', 'Burkina Faso', 'Afrique', 'Ouagadougou', 12.37, -1.52, 18.6, 600, 60.5, 14, 29, 0.2],
    ['BDI', 'Burundi', 'Afrique', 'Gitega', -3.43, 29.93, 10.5, 250, 60.5, 5, 13, 0.04],
    ['BEN', 'Bénin', 'Afrique', 'Porto-Novo', 6.50, 2.60, 10.9, 1100, 61.0, 12, 46, 0.6],
    ['CMR', 'Cameroun', 'Afrique', 'Yaoundé', 3.85, 11.50, 23.4, 1300, 58.0, 23, 56, 0.3],
    ['CAF', 'Centrafrique', 'Afrique', 'Bangui', 4.39, 18.56, 4.6, 380, 52.0, 4, 41, 0.04],
    ['COG', 'Congo', 'Afrique', 'Brazzaville', -4.27, 15.27, 5.1, 1800, 64.0, 8, 66, 0.6],
    ['CIV', 'Côte d\'Ivoire', 'Afrique', 'Yamoussoukro', 6.82, -5.28, 23.7, 1700, 57.0, 22, 50, 0.4],
    ['DJI', 'Djibouti', 'Afrique', 'Djibouti', 11.59, 43.15, 0.94, 2500, 66.0, 13, 77, 0.4],
    ['SWZ', 'Eswatini', 'Afrique', 'Mbabane', -26.31, 31.14, 1.1, 3500, 57.0, 41, 24, 0.9],
    ['GAB', 'Gabon', 'Afrique', 'Libreville', 0.39, 9.45, 2.0, 6600, 66.0, 48, 89, 2.5],
    ['GMB', 'Gambie', 'Afrique', 'Banjul', 13.45, -16.58, 2.1, 650, 61.5, 19, 60, 0.3],
    ['GHA', 'Ghana', 'Afrique', 'Accra', 5.60, -0.19, 28.2, 1800, 63.0, 35, 55, 0.6],
    ['GIN', 'Guinée', 'Afrique', 'Conakry', 9.64, -13.58, 11.7, 750, 60.5, 10, 36, 0.3],
    ['GNQ', 'Guinée équatoriale', 'Afrique', 'Malabo', 3.75, 8.78, 1.2, 9000, 58.0, 24, 72, 5.0],
    ['GNB', 'Guinée-Bissau', 'Afrique', 'Bissau', 11.86, -15.60, 1.8, 600, 58.5, 4, 43, 0.2],
    ['KEN', 'Kenya', 'Afrique', 'Nairobi', -1.29, 36.82, 48.0, 1400, 65.0, 17, 26, 0.35],
    ['LSO', 'Lesotho', 'Afrique', 'Maseru', -29.31, 27.48, 2.1, 1000, 52.0, 25, 28, 1.0],
    ['LBY', 'Libye', 'Afrique', 'Tripoli', 32.89, 13.19, 6.4, 5500, 72.0, 20, 80, 8.0],
    ['LBR', 'Libéria', 'Afrique', 'Monrovia', 6.30, -10.80, 4.6, 650, 63.0, 7, 51, 0.2],
    ['MDG', 'Madagascar', 'Afrique', 'Antananarivo', -18.88, 47.51, 24.9, 400, 65.5, 5, 36, 0.1],
    ['MWI', 'Malawi', 'Afrique', 'Lilongwe', -13.96, 33.79, 17.4, 450, 63.0, 11, 16, 0.08],
    ['MLI', 'Mali', 'Afrique', 'Bamako', 12.64, -8.00, 18.0, 750, 58.0, 11, 41, 0.2],
    ['MAR', 'Maroc', 'Afrique', 'Rabat', 34.02, -6.84, 35.0, 2800, 76.0, 58, 61, 1.8],
    ['MRT', 'Mauritanie', 'Afrique', 'Nouakchott', 18.08, -15.98, 4.3, 1500, 64.0, 18, 52, 0.7],
    ['MOZ', 'Mozambique', 'Afrique', 'Maputo', -25.97, 32.57, 28.0, 400, 59.0, 17, 35, 0.2],
    ['NAM', 'Namibie', 'Afrique', 'Windhoek', -22.56, 17.08, 2.4, 4500, 63.0, 31, 48, 1.6],
    ['NER', 'Niger', 'Afrique', 'Niamey', 13.51, 2.11, 20.8, 450, 61.5, 4, 16, 0.1],
    ['NGA', 'Nigeria', 'Afrique', 'Abuja', 9.08, 7.40, 185.0, 2000, 54.0, 25, 49, 0.6],
    ['UGA', 'Ouganda', 'Afrique', 'Kampala', 0.35, 32.58, 41.5, 600, 62.0, 21, 23, 0.1],
    ['COD', 'RD Congo', 'Afrique', 'Kinshasa', -4.32, 15.31, 79.0, 450, 60.0, 6, 43, 0.05],
    ['RWA', 'Rwanda', 'Afrique', 'Kigali', -1.95, 30.06, 11.9, 700, 68.0, 20, 17, 0.1],
    ['SLE', 'Sierra Leone', 'Afrique', 'Freetown', 8.47, -13.23, 7.4, 450, 53.5, 12, 41, 0.15],
    ['SOM', 'Somalie', 'Afrique', 'Mogadiscio', 2.05, 45.32, 14.0, 400, 56.0, 2, 44, 0.05],
    ['SDN', 'Soudan', 'Afrique', 'Khartoum', 15.50, 32.56, 39.8, 2200, 64.5, 26, 34, 0.5],
    ['SDS', 'Soudan du Sud', 'Afrique', 'Djouba', 4.85, 31.58, 10.8, 400, 57.0, 6, 19, 0.15],
    ['SEN', 'Sénégal', 'Afrique', 'Dakar', 14.72, -17.47, 15.0, 1300, 67.0, 26, 46, 0.6],
    ['TZA', 'Tanzanie', 'Afrique', 'Dodoma', -6.16, 35.75, 55.6, 900, 64.5, 13, 33, 0.2],
    ['TCD', 'Tchad', 'Afrique', 'N\'Djaména', 12.13, 15.06, 14.5, 650, 53.5, 5, 23, 0.06],
    ['TGO', 'Togo', 'Afrique', 'Lomé', 6.13, 1.22, 7.6, 550, 60.5, 11, 41, 0.3],
    ['TUN', 'Tunisie', 'Afrique', 'Tunis', 36.81, 10.18, 11.3, 3500, 76.0, 50, 68, 2.4],
    ['ZMB', 'Zambie', 'Afrique', 'Lusaka', -15.39, 28.32, 16.6, 1200, 62.5, 25, 42, 0.3],
    ['ZWE', 'Zimbabwe', 'Afrique', 'Harare', -17.83, 31.05, 14.0, 1000, 60.5, 23, 32, 0.8],
    ['EGY', 'Égypte', 'Afrique', 'Le Caire', 30.04, 31.24, 94.0, 3000, 71.5, 41, 43, 2.4],
    ['ERI', 'Érythrée', 'Afrique', 'Asmara', 15.32, 38.93, 3.2, 550, 65.0, 1, 39, 0.2],
    ['ETH', 'Éthiopie', 'Afrique', 'Addis-Abeba', 9.03, 38.74, 103.0, 700, 65.0, 15, 20, 0.15],
    ['AFG', 'Afghanistan', 'Asie', 'Kaboul', 34.53, 69.17, 35.4, 500, 63.5, 11, 25, 0.2],
    ['SAU', 'Arabie saoudite', 'Asie', 'Riyad', 24.71, 46.68, 32.0, 19000, 74.5, 74, 83, 18.0],
    ['ARM', 'Arménie', 'Asie', 'Erevan', 40.18, 44.51, 2.9, 3300, 74.7, 64, 63, 1.8],
    ['AZE', 'Azerbaïdjan', 'Asie', 'Bakou', 40.41, 49.87, 9.8, 3500, 72.5, 78, 55, 3.3],
    ['BGD', 'Bangladesh', 'Asie', 'Dacca', 23.81, 90.41, 161.0, 1300, 72.0, 18, 36, 0.5],
    ['BTN', 'Bhoutan', 'Asie', 'Thimphou', 27.47, 89.64, 0.73, 2800, 70.5, 42, 39, 1.8],
    ['MMR', 'Birmanie', 'Asie', 'Naypyidaw', 19.76, 96.08, 52.9, 1100, 66.5, 25, 30, 0.4],
    ['BRN', 'Brunei', 'Asie', 'Bandar Seri Begawan', 4.90, 114.94, 0.42, 24000, 75.7, 90, 77, 17.0],
    ['KHM', 'Cambodge', 'Asie', 'Phnom Penh', 11.56, 104.92, 15.8, 1200, 69.5, 33, 23, 0.6],
    ['CHN', 'Chine', 'Asie', 'Pékin', 39.90, 116.40, 1380.0, 7500, 76.3, 53, 57, 7.2],
    ['PRK', 'Corée du Nord', 'Asie', 'Pyongyang', 39.04, 125.76, 25.4, 600, 72.0, 1, 61, 1.6],
    ['KOR', 'Corée du Sud', 'Asie', 'Séoul', 37.57, 126.98, 51.0, 27000, 82.4, 93, 81, 12.0],
    ['GEO', 'Géorgie', 'Asie', 'Tbilissi', 41.72, 44.79, 3.7, 3700, 73.5, 58, 58, 2.6],
    ['IND', 'Inde', 'Asie', 'New Delhi', 28.61, 77.21, 1325.0, 1600, 68.6, 22, 33, 1.7],
    ['IDN', 'Indonésie', 'Asie', 'Jakarta', -6.21, 106.85, 261.0, 3300, 71.0, 25, 54, 2.0],
    ['IRQ', 'Irak', 'Asie', 'Bagdad', 33.31, 44.36, 36.6, 4400, 70.0, 50, 70, 4.5],
    ['IRN', 'Iran', 'Asie', 'Téhéran', 35.69, 51.39, 80.3, 4800, 76.0, 53, 74, 7.8],
    ['ISR', 'Israël', 'Asie', 'Jérusalem', 31.77, 35.21, 8.5, 34000, 82.4, 80, 92, 7.5],
    ['JPN', 'Japon', 'Asie', 'Tokyo', 35.68, 139.69, 127.0, 35000, 84.0, 92, 91, 9.0],
    ['JOR', 'Jordanie', 'Asie', 'Amman', 31.95, 35.93, 9.6, 3800, 74.3, 62, 90, 2.6],
    ['KAZ', 'Kazakhstan', 'Asie', 'Astana', 51.17, 71.45, 17.8, 6800, 72.0, 77, 57, 14.0],
    ['KGZ', 'Kirghizistan', 'Asie', 'Bichkek', 42.87, 74.59, 6.1, 1000, 71.0, 35, 36, 1.7],
    ['KWT', 'Koweït', 'Asie', 'Koweït', 29.38, 47.99, 4.1, 26000, 75.4, 86, 100, 23.0],
    ['LAO', 'Laos', 'Asie', 'Vientiane', 17.97, 102.63, 6.8, 2200, 67.0, 22, 34, 0.9],
    ['LBN', 'Liban', 'Asie', 'Beyrouth', 33.89, 35.50, 6.0, 7200, 78.5, 76, 88, 4.0],
    ['MYS', 'Malaisie', 'Asie', 'Kuala Lumpur', 3.14, 101.69, 31.5, 8900, 75.5, 79, 75, 7.8],
    ['MNG', 'Mongolie', 'Asie', 'Oulan-Bator', 47.89, 106.91, 3.0, 3300, 69.5, 23, 68, 7.0],
    ['NPL', 'Népal', 'Asie', 'Katmandou', 27.72, 85.32, 27.3, 750, 70.0, 20, 19, 0.3],
    ['OMN', 'Oman', 'Asie', 'Mascate', 23.59, 58.41, 4.5, 14000, 77.0, 76, 84, 15.0],
    ['UZB', 'Ouzbékistan', 'Asie', 'Tachkent', 41.30, 69.24, 31.8, 2000, 71.0, 47, 50, 3.3],
    ['PAK', 'Pakistan', 'Asie', 'Islamabad', 33.68, 73.05, 203.0, 1300, 66.5, 15, 36, 0.9],
    ['PSX', 'Palestine', 'Asie', 'Ramallah', 31.90, 35.20, 4.5, 3000, 73.5, 61, 76, 0.7],
    ['PHL', 'Philippines', 'Asie', 'Manille', 14.60, 120.98, 103.7, 2700, 71.0, 55, 46, 1.2],
    ['QAT', 'Qatar', 'Asie', 'Doha', 25.29, 51.53, 2.6, 53000, 80.0, 94, 99, 38.0],
    ['LKA', 'Sri Lanka', 'Asie', 'Colombo', 6.93, 79.86, 21.2, 3500, 76.0, 32, 18, 1.0],
    ['SYR', 'Syrie', 'Asie', 'Damas', 33.51, 36.29, 17.5, 1000, 71.0, 31, 53, 1.5],
    ['TJK', 'Tadjikistan', 'Asie', 'Douchanbé', 38.56, 68.79, 8.7, 750, 70.5, 20, 27, 0.6],
    ['TWN', 'Taïwan', 'Asie', 'Taipei', 25.03, 121.57, 23.5, 21000, 80.0, 80, 78, 11.5],
    ['THA', 'Thaïlande', 'Asie', 'Bangkok', 13.76, 100.50, 68.9, 5500, 76.5, 48, 50, 3.7],
    ['TLS', 'Timor oriental', 'Asie', 'Dili', -8.56, 125.57, 1.2, 1300, 69.0, 25, 31, 0.4],
    ['TKM', 'Turkménistan', 'Asie', 'Achgabat', 37.96, 58.33, 5.6, 6000, 67.5, 18, 51, 12.0],
    ['TUR', 'Turquie', 'Asie', 'Ankara', 39.93, 32.86, 79.8, 9800, 77.0, 58, 74, 4.8],
    ['VNM', 'Viêt Nam', 'Asie', 'Hanoï', 21.03, 105.85, 93.0, 2100, 75.0, 53, 34, 2.1],
    ['YEM', 'Yémen', 'Asie', 'Sanaa', 15.37, 44.19, 27.2, 900, 66.0, 25, 36, 0.4],
    ['ARE', 'Émirats arabes unis', 'Asie', 'Abou Dabi', 24.45, 54.38, 9.4, 35000, 77.5, 91, 86, 21.0],
    ['ARG', 'Argentine', 'Amériques', 'Buenos Aires', -34.60, -58.38, 43.6, 11500, 76.6, 71, 92, 4.2],
    ['BHS', 'Bahamas', 'Amériques', 'Nassau', 25.05, -77.34, 0.38, 28000, 73.5, 80, 83, 5.5],
    ['BLZ', 'Belize', 'Amériques', 'Belmopan', 17.25, -88.77, 0.37, 4400, 74.0, 45, 45, 1.6],
    ['BOL', 'Bolivie', 'Amériques', 'La Paz', -16.50, -68.15, 11.0, 2900, 70.5, 40, 69, 1.9],
    ['BRA', 'Brésil', 'Amériques', 'Brasília', -15.79, -47.88, 206.0, 7800, 75.3, 60, 86, 2.2],
    ['CAN', 'Canada', 'Amériques', 'Ottawa', 45.42, -75.70, 36.3, 38000, 82.0, 91, 81, 15.0],
    ['CHL', 'Chili', 'Amériques', 'Santiago', -33.45, -70.67, 18.0, 12500, 80.0, 75, 87, 4.6],
    ['COL', 'Colombie', 'Amériques', 'Bogota', 4.71, -74.07, 48.2, 5400, 76.8, 58, 80, 1.8],
    ['CRI', 'Costa Rica', 'Amériques', 'San José', 9.93, -84.08, 4.9, 10500, 79.8, 66, 78, 1.6],
    ['CUB', 'Cuba', 'Amériques', 'La Havane', 23.11, -82.37, 11.4, 7000, 78.5, 40, 77, 2.1],
    ['GRL', 'Groenland', 'Amériques', 'Nuuk', 64.18, -51.72, 0.056, 48000, 71.5, 69, 87, 9.5],
    ['GTM', 'Guatemala', 'Amériques', 'Guatemala', 14.63, -90.51, 16.6, 3800, 73.5, 35, 51, 1.0],
    ['GUY', 'Guyana', 'Amériques', 'Georgetown', 6.80, -58.16, 0.77, 4300, 69.5, 37, 27, 2.6],
    ['HTI', 'Haïti', 'Amériques', 'Port-au-Prince', 18.54, -72.34, 10.8, 700, 63.5, 12, 54, 0.3],
    ['HND', 'Honduras', 'Amériques', 'Tegucigalpa', 14.07, -87.19, 9.1, 2200, 74.5, 30, 55, 1.1],
    ['JAM', 'Jamaïque', 'Amériques', 'Kingston', 17.97, -76.79, 2.9, 4600, 74.5, 44, 55, 2.7],
    ['MEX', 'Mexique', 'Amériques', 'Mexico', 19.43, -99.13, 123.0, 8000, 75.0, 60, 80, 3.9],
    ['NIC', 'Nicaragua', 'Amériques', 'Managua', 12.11, -86.24, 6.3, 1900, 74.0, 25, 58, 0.8],
    ['PAN', 'Panama', 'Amériques', 'Panama', 8.98, -79.52, 4.0, 13000, 78.0, 54, 67, 2.6],
    ['PRY', 'Paraguay', 'Amériques', 'Asuncion', -25.26, -57.58, 6.7, 4800, 74.0, 51, 61, 1.0],
    ['PRI', 'Porto Rico', 'Amériques', 'San Juan', 18.47, -66.11, 3.4, 28000, 79.5, 70, 94, 6.0],
    ['PER', 'Pérou', 'Amériques', 'Lima', -12.05, -77.04, 31.0, 5500, 76.0, 46, 78, 1.8],
    ['DOM', 'République dominicaine', 'Amériques', 'Saint-Domingue', 18.49, -69.93, 10.5, 6600, 73.5, 61, 79, 2.2],
    ['SLV', 'Salvador', 'Amériques', 'San Salvador', 13.69, -89.22, 6.3, 3300, 73.0, 29, 71, 1.0],
    ['SUR', 'Suriname', 'Amériques', 'Paramaribo', 5.85, -55.20, 0.56, 5600, 71.5, 48, 66, 3.5],
    ['TTO', 'Trinité-et-Tobago', 'Amériques', 'Port-d\'Espagne', 10.65, -61.52, 1.4, 15000, 73.5, 74, 53, 25.0],
    ['URY', 'Uruguay', 'Amériques', 'Montevideo', -34.90, -56.16, 3.4, 15000, 77.5, 66, 95, 2.0],
    ['VEN', 'Venezuela', 'Amériques', 'Caracas', 10.48, -66.90, 30.0, 8000, 72.5, 60, 88, 5.0],
    ['ECU', 'Équateur', 'Amériques', 'Quito', -0.18, -78.47, 16.4, 5500, 76.5, 54, 63, 2.6],
    ['USA', 'États-Unis', 'Amériques', 'Washington', 38.90, -77.04, 323.0, 52000, 78.7, 85, 82, 15.5],
    ['AUS', 'Australie', 'Océanie', 'Canberra', -35.28, 149.13, 24.2, 46000, 82.5, 87, 86, 16.5],
    ['FJI', 'Fidji', 'Océanie', 'Suva', -18.14, 178.44, 0.9, 4500, 67.5, 45, 55, 1.3],
    ['NCL', 'Nouvelle-Calédonie', 'Océanie', 'Nouméa', -22.27, 166.45, 0.27, 32000, 77.5, 74, 70, 15.0],
    ['NZL', 'Nouvelle-Zélande', 'Océanie', 'Wellington', -41.29, 174.78, 4.7, 36000, 82.0, 88, 86, 7.0],
    ['PNG', 'Papouasie-Nouvelle-Guinée', 'Océanie', 'Port Moresby', -9.44, 147.18, 8.1, 2300, 64.0, 10, 13, 0.8],
    ['VUT', 'Vanuatu', 'Océanie', 'Port-Vila', -17.73, 168.32, 0.27, 2700, 70.0, 24, 25, 0.5],
    ['SLB', 'Îles Salomon', 'Océanie', 'Honiara', -9.43, 159.95, 0.6, 1800, 72.5, 11, 23, 0.4],
  ];
  var CROISSANCE_POP = { Europe: 0.002, Afrique: 0.025, Asie: 0.010, 'Amériques': 0.009, 'Océanie': 0.012 };
  var arrondi = function (x, d) { var m = Math.pow(10, d); return Math.round(x * m) / m; };
  var pays = [];
  PAYS_D.forEach(function (c) {
    var pop = c[6], pib = c[7], vie = c[8], net = c[9], urb = c[10], co2 = c[11];
    var niveau = pib < 3500 ? 'faible' : pib < 15000 ? 'intermediaire' : 'eleve';
    for (var an = 2016; an <= 2025; an++) {
      if (an > 2016) {
        var choc = an === 2020 ? -0.065 : an === 2021 ? 0.05 : 0;   // crise sanitaire : recul en 2020, rebond en 2021
        pop *= 1 + CROISSANCE_POP[c[2]] * (0.8 + alea() * 0.4);
        pib *= 1 + (niveau === 'eleve' ? 0.014 : niveau === 'intermediaire' ? 0.028 : 0.038) + choc + (alea() - 0.5) * 0.03;
        vie += 0.18 + (an === 2020 || an === 2021 ? -0.55 : an === 2022 ? 0.6 : 0) + (alea() - 0.5) * 0.15;
        net = Math.min(99, net + (100 - net) * (0.1 + alea() * 0.06));
        urb = Math.min(99, urb + 0.25 + alea() * 0.25);
        co2 *= 1 + (niveau === 'eleve' ? -0.018 : 0.02) + (an === 2020 ? -0.06 : an === 2021 ? 0.05 : 0) + (alea() - 0.5) * 0.02;
      }
      pays.push({ annee: an, iso3: c[0], pays: c[1], continent: c[2], capitale: c[3], lat: c[4], lon: c[5], niveau_revenu: niveau,
        population_m: arrondi(pop, 1), pib_hab: Math.round(pib / 10) * 10, esperance_vie: arrondi(vie, 1),
        internet_pct: arrondi(net, 1), urbain_pct: arrondi(urb, 1), co2_hab: arrondi(co2, 2) });
    }
  });
  var CONTINENTS = { Europe: '#1a237e', Afrique: '#f9a825', Asie: '#c2185b', 'Amériques': '#00897b', 'Océanie': '#6a1b9a' };
  var NIVEAUX = { champ: 'niveau_revenu', libelles: { faible: 'Revenu faible', intermediaire: 'Revenu intermédiaire', eleve: 'Revenu élevé' },
    ordre: ['faible', 'intermediaire', 'eleve'] };
  var EN_2025 = { champ: 'annee', valeur: '2025' };
  var D = {
    id: 'D', nom: 'D — indicateurs par pays (fictifs)',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit', date: { champ: 'annee' } },
    // sous-continent déduit du code ISO3 (référentiel ONU adapté, js/pays.js) : rien à répéter dans les graphiques
    derivees: [{ nom: 'sous_continent', source: 'iso3', calcul: 'sous_continent' }],
    // dictionnaire du jeu : noms des colonnes, couleurs et libellés des valeurs, communs à tous les graphiques
    champs: {
      continent: { nom: 'Continent', couleurs: CONTINENTS },
      sous_continent: { nom: 'Sous-continent' },
      pays: { nom: 'Pays' },
      niveau_revenu: { nom: 'Niveau de revenu', libelles: NIVEAUX.libelles, ordre: NIVEAUX.ordre }
    },
    selecteurs: [{ niveaux: ['continent', 'sous_continent', 'pays'], chemins: [] }],   // sélecteur hiérarchique de la page (choix multiple)
    description: PAYS_D.length + ' pays × 10 années (2016 – 2025) : codes ISO3 et capitales (latitude / longitude) pour les cartes, PIB, espérance de vie et population pour les bulles et la matrice de nuages, années pour les heatmaps. Valeurs fictives (ordres de grandeur plausibles).',
    lignes: pays,
    tuiles: [
      // Indicateurs (KPI) : des tuiles « kpi » compactes, côte à côte en tête de grille
      { type: 'kpi', titre: 'Pays', mesure: { type: 'distinct', champ: 'iso3' } },
      { type: 'kpi', titre: 'Années', mesure: { type: 'distinct', champ: 'annee' } },
      { type: 'kpi', titre: 'Espérance de vie moyenne', mesure: { type: 'moyenne', champ: 'esperance_vie' }, decimales: 1, suffixe: ' ans' },
      { type: 'kpi', titre: 'PIB / hab. médian', mesure: { type: 'mediane', champ: 'pib_hab' }, format: 'euros' },
      { type: 'kpi', titre: 'Accès à internet (moyenne)', mesure: { type: 'moyenne', champ: 'internet_pct' }, decimales: 0, suffixe: ' %', couleur: '#00897b' },
      // Variation et objectif : chaque chiffre porte sur 2025 et se compare à 2024 (comparer.periode) ; le CO₂ : une baisse est favorable
      { type: 'kpi', titre: '2025 par rapport à 2024', info: 'Moyennes des pays en 2025, comparées à 2024', mesures: [
        { libelle: 'Espérance de vie', mesure: { type: 'moyenne', champ: 'esperance_vie' }, decimales: 1, suffixe: ' ans',
          comparer: { periode: 'annee', affichage: 'ecart' } },
        { libelle: 'Accès à internet', mesure: { type: 'moyenne', champ: 'internet_pct' }, decimales: 0, suffixe: ' %',
          comparer: { periode: 'annee', affichage: 'points' }, objectif: 90 },
        { libelle: 'CO₂ par habitant', mesure: { type: 'moyenne', champ: 'co2_hab' }, decimales: 1, suffixe: ' t',
          comparer: { periode: 'annee', sens: 'baisse' } }] },
      // Graphiques
      { type: 'carte', titre: 'Espérance de vie', sousTitre: 'Moyenne 2016 – 2025 par pays ; cliquer un pays : année par année', large: true,
        fond: 'monde', cleFond: 'iso3', cadrageSans: ['RUS'], dimension: { champ: 'iso3', libelles: {} },
          mesure: { type: 'moyenne', champ: 'esperance_vie', unite: 'ans' }, format: 'decimal',
        palette: 'verts', infobulle: [{ type: 'moyenne', champ: 'pib_hab', decimales: 0, libelle: 'PIB / hab. moyen : {n} €' }],
        detail: { type: 'lignes', titre: 'année par année', dimension: { champ: 'annee' }, mesure: { type: 'moyenne', champ: 'esperance_vie' } } },
      { type: 'bulles', titre: 'Richesse et santé en 2025', sousTitre: 'Un pays par bulle ; surface = population ; couleur = continent',
        filtre: EN_2025, x: { champ: 'pib_hab', libelle: 'PIB par habitant (€)' }, y: { champ: 'esperance_vie', libelle: 'Espérance de vie (ans)' },
        taille: { champ: 'population_m', libelle: 'population (millions)' }, dimension: { champ: 'continent', couleurs: CONTINENTS },
          etiquette: { champ: 'pays' }, format: 'entier' },
      { type: 'bulles', titre: 'Continents en 2025', sousTitre: 'Moyennes des pays ; surface = population totale ; cliquer : les pays du continent',
        filtre: EN_2025, regrouper: true, dimension: { champ: 'continent', couleurs: CONTINENTS },
        x: { champ: 'internet_pct', libelle: 'Accès à internet (%)' }, y: { champ: 'esperance_vie', libelle: 'Espérance de vie (ans)' },
        mesure: { type: 'somme', champ: 'population_m', unite: 'millions' }, libelleTaille: 'population (millions)', format: 'entier',
        detail: { type: 'barres', titre: '15 pays les plus peuplés (millions)', dimension: { champ: 'pays', top: 15, autres: 'Autres pays' },
          mesure: { type: 'somme', champ: 'population_m' } } },
      { type: 'heatmap', titre: 'Accès à internet par continent et par année', sousTitre: 'Part moyenne de la population (%) ; cliquer une case : les pays',
        dimension: { champ: 'continent', ordre: ['Europe', 'Amériques', 'Océanie', 'Asie', 'Afrique'] }, colonnes: { champ: 'annee' },
        mesure: { type: 'moyenne', champ: 'internet_pct' }, format: 'entier', palette: 'bleus',
        detail: { type: 'barres', titre: 'par pays', dimension: { champ: 'pays' }, mesure: { type: 'moyenne', champ: 'internet_pct' } } },
      { type: 'heatmap', titre: 'CO₂ par habitant : les 15 premiers pays',
        sousTitre: 'Tonnes par habitant et par année (le recul de 2020 se voit dans chaque ligne)', large: true,
        dimension: { champ: 'pays', top: 15, autres: false }, colonnes: { champ: 'annee' }, mesure: { type: 'moyenne', champ: 'co2_hab' },
          format: 'decimal', palette: 'chaude' },
      { type: 'carte', titre: 'Population en 2025', sousTitre: 'Une bulle par capitale ; surface = population du pays', large: true,
        filtre: EN_2025, fond: 'monde', cadrage: 'fond', lat: { champ: 'lat' }, lon: { champ: 'lon' }, dimension: { champ: 'pays' },
        mesure: { type: 'somme', champ: 'population_m', unite: 'millions' }, libelleTaille: 'population (millions)', format: 'decimal', couleur: '#c2185b' },
      { type: 'heatmap', titre: 'Continent × niveau de revenu', sousTitre: 'Nombre de pays (niveau fixé d’après le PIB / hab. de 2016)',
        filtre: EN_2025, dimension: { champ: 'continent' }, colonnes: NIVEAUX, mesure: { type: 'compte', unite: 'pays' },
        detail: { type: 'barres', titre: 'pays', dimension: { champ: 'pays' }, mesure: { type: 'somme', champ: 'population_m' } } },
      { type: 'lignes', titre: 'Espérance de vie par continent', sousTitre: 'Moyenne des pays, une courbe par continent', large: true,
        dimension: { champ: 'annee' }, series: { champ: 'continent', valeurs: { Europe: { libelle: 'Europe', couleur: CONTINENTS.Europe },
          'Amériques': { libelle: 'Amériques', couleur: CONTINENTS['Amériques'] }, 'Océanie': { libelle: 'Océanie', couleur: CONTINENTS['Océanie'] },
          Asie: { libelle: 'Asie', couleur: CONTINENTS.Asie }, Afrique: { libelle: 'Afrique', couleur: CONTINENTS.Afrique } } },
        mesure: { type: 'moyenne', champ: 'esperance_vie' }, format: 'decimal',
        axes: { x: { titre: 'Année' }, y: { titre: 'Espérance de vie', unite: 'ans', decimales: 0, min: 50, max: 90 } } },
      { type: 'bulles', titre: 'Continents par niveau de revenu en 2025',
        sousTitre: 'Une bulle par continent et par niveau ; surface = population ; cliquer la légende pour comparer un niveau',
        filtre: EN_2025, regrouper: true, dimension: { champ: 'continent' },
        series: { champ: 'niveau_revenu',
          valeurs: { faible: { libelle: 'Revenu faible', couleur: '#e65100' }, intermediaire: { libelle: 'Revenu intermédiaire', couleur: '#f9a825' },
          eleve: { libelle: 'Revenu élevé', couleur: '#2e7d32' } } },
        x: { champ: 'pib_hab', libelle: 'PIB par habitant (€)' }, y: { champ: 'esperance_vie', libelle: 'Espérance de vie (ans)' },
        mesure: { type: 'somme', champ: 'population_m', unite: 'millions' }, libelleTaille: 'population (millions)', format: 'entier',
        detail: { type: 'barres', titre: 'pays (millions)', dimension: { champ: 'pays' }, mesure: { type: 'somme', champ: 'population_m' } } },
      { type: 'table', titre: 'Continents en 2025', sousTitre: 'Cliquer un en-tête : trier ; une ligne : ses 15 pays les plus peuplés', filtre: EN_2025,
        dimension: { champ: 'continent', ordre: ['Europe', 'Amériques', 'Océanie', 'Asie', 'Afrique'], nom: 'Continent' },
        mesures: [{ libelle: 'Pays', mesure: { type: 'distinct', champ: 'iso3' } },
          { libelle: 'Population', mesure: { type: 'somme', champ: 'population_m' }, decimales: 0, suffixe: ' M' },
          { libelle: 'PIB / hab. moyen', mesure: { type: 'moyenne', champ: 'pib_hab' }, format: 'euros' },
          { libelle: 'Espérance de vie', mesure: { type: 'moyenne', champ: 'esperance_vie' }, decimales: 1, suffixe: ' ans', couleur: '#2e7d32' },
          { libelle: 'Internet', mesure: { type: 'moyenne', champ: 'internet_pct' }, decimales: 0, suffixe: ' %' }],
        detail: { type: 'barres', titre: '15 pays les plus peuplés (millions)', dimension: { champ: 'pays', top: 15, autres: 'Autres pays' },
          mesure: { type: 'somme', champ: 'population_m' } } },
      { type: 'croise', titre: 'Population en 2025 : continent × niveau de revenu',
        sousTitre: 'Millions d’habitants ; totaux de ligne et de colonne ; cliquer une case : les pays',
        filtre: EN_2025, chaleur: true, palette: 'verts',
        dimension: { champ: 'continent', ordre: ['Europe', 'Amériques', 'Océanie', 'Asie', 'Afrique'], nom: 'Continent' },
          colonnes: Object.assign({ nom: 'Niveau de revenu' }, NIVEAUX),
        mesure: { type: 'somme', champ: 'population_m', unite: 'millions' }, format: 'entier',
        detail: { type: 'barres', titre: 'pays (millions)', dimension: { champ: 'pays' }, mesure: { type: 'somme', champ: 'population_m' } } },
      { type: 'jauge', titre: 'Espérance de vie moyenne en 2025', sousTitre: 'Moyenne des pays ; objectif : 75 ans ; cliquer : par continent', filtre: EN_2025,
        mesure: { type: 'moyenne', champ: 'esperance_vie' }, decimales: 1, suffixe: ' ans', min: 50, max: 90, cible: 75, seuils: [
          { valeur: 50, couleur: '#c62828', libelle: 'Faible' }, { valeur: 65, couleur: '#f9a825', libelle: 'Moyenne' },
            { valeur: 75, couleur: '#2e7d32', libelle: 'Élevée' }],
        detail: { type: 'barres', titre: 'par continent', dimension: { champ: 'continent' }, mesure: { type: 'moyenne', champ: 'esperance_vie' } } },
      { type: 'histogramme', titre: 'Espérance de vie des pays en 2025', sousTitre: 'Nombre de pays par intervalle de 2,5 ans ; cliquer : par continent',
        filtre: EN_2025, dimension: { champ: 'esperance_vie', pas: 2.5 }, mesure: { type: 'compte', unite: 'pays' },
        axes: { y: { titre: 'Pays', decimales: 0 } },
        detail: { type: 'donut', titre: 'par continent', dimension: { champ: 'continent' } } },
      { type: 'matrice', titre: 'Quatre indicateurs deux à deux (2025)', sousTitre: 'Un point par pays ; diagonale : distribution de chaque indicateur ; couleur = continent',
        large: true, filtre: EN_2025, variables: [{ champ: 'pib_hab', libelle: 'PIB / hab. (€)' }, { champ: 'esperance_vie', libelle: 'Espérance de vie (ans)' },
          { champ: 'internet_pct', libelle: 'Internet (%)' }, { champ: 'population_m', libelle: 'Population (M)' }],
        dimension: { champ: 'continent', couleurs: CONTINENTS }, etiquette: { champ: 'pays' } },
      { type: 'radar', titre: 'Accès à internet par niveau de revenu (2025)',
        sousTitre: 'Part moyenne de la population (échelle de 50 à 100 %) ; un axe par continent, un polygone par niveau ; cliquer un continent : ses pays',
        filtre: EN_2025, dimension: { champ: 'continent', ordre: ['Europe', 'Amériques', 'Océanie', 'Asie', 'Afrique'] },
        series: { champ: 'niveau_revenu',
          valeurs: { faible: { libelle: 'Revenu faible', couleur: '#e65100' }, intermediaire: { libelle: 'Revenu intermédiaire', couleur: '#f9a825' },
          eleve: { libelle: 'Revenu élevé', couleur: '#2e7d32' } } },
        mesure: { type: 'moyenne', champ: 'internet_pct', unite: '%' }, min: 50, max: 100, decimales: 0,
        detail: { type: 'barres', titre: 'par pays', dimension: { champ: 'pays' }, mesure: { type: 'moyenne', champ: 'internet_pct' } } },
      // mise en forme conditionnelle : une par colonne (barres de données, icônes, règles, échelle de couleur)
      { type: 'table', titre: 'Sous-continents en 2025 : repères', filtre: EN_2025, large: true,
        sousTitre: 'Espérance de vie : ▲ dès 78 ans, ▼ sous 70 ; internet sous 80 % en rouge, dès 95 % sur fond vert ; CO₂ : plus foncé = plus émis',
        dimension: { champ: 'sous_continent', nom: 'Sous-continent' },
        mesures: [{ libelle: 'Population', mesure: { type: 'somme', champ: 'population_m' }, decimales: 0, suffixe: ' M', miseEnForme: { barres: true } },
          { libelle: 'Espérance de vie', mesure: { type: 'moyenne', champ: 'esperance_vie' }, decimales: 1, suffixe: ' ans',
            miseEnForme: { icones: { seuils: [70, 78] } } },
          { libelle: 'Accès à internet', mesure: { type: 'moyenne', champ: 'internet_pct' }, decimales: 0, suffixe: ' %',
            miseEnForme: { regles: [{ si: '<', valeur: 80, couleur: 'var(--sk-negatif)', gras: true }, { si: '>=', valeur: 95, fond: '#dcedc8' }] } },
          { libelle: 'CO₂ par habitant', mesure: { type: 'moyenne', champ: 'co2_hab' }, decimales: 1, suffixe: ' t', miseEnForme: { echelle: { couleur: '#6d4c41' } } }],
        detail: { type: 'barres', titre: 'pays (millions)', dimension: { champ: 'pays' }, mesure: { type: 'somme', champ: 'population_m' } } },
      // Constat : phrases écrites d'après les données (filtres compris) — dernière année comparée à la précédente, classement des continents
      { type: 'constat', titre: 'À retenir : population', sujet: 'La population des pays retenus', mesure: { type: 'somme', champ: 'population_m' },
        decimales: 0, suffixe: ' millions', dimension: { champ: 'continent' }, comparer: { periode: 'annee' } },
    ],
  };
  // Carte des zones (reliée au fond par le code ISO3) : chaque code affiché par le nom du pays. L'autre carte du jeu (points,
  // lat / lon) a la colonne « pays » pour dimension : déjà des noms, pas de libellés à ajouter.
  var carteIso = D.tuiles.filter(function (t) { return t.type === 'carte' && t.dimension && t.dimension.champ === 'iso3'; })[0];
  PAYS_D.forEach(function (c) { carteIso.dimension.libelles[c[0]] = c[1]; });

  // ── Jeu E : planning d'un projet fictif (diagramme de Gantt) ──
  // Une ligne par tâche (ou par séance : le comité de pilotage revient chaque mois, sur la même rangée), dates AAAA-MM-JJ,
  // avancement en %, charge en jours-personne ; durée en jours calendaires (début et fin compris).
  var TACHES = [
    ['Ateliers de besoins', 'Cadrage', 'Alice', '2026-09-01', '2026-09-18', 100, 12],
    ['Note de cadrage', 'Cadrage', 'Bruno', '2026-09-14', '2026-09-30', 100, 8],
    ['Validation du budget', 'Cadrage', 'Chloé', '2026-10-01', '2026-10-02', 100, 1],
    ['Maquettes', 'Conception', 'Diane', '2026-10-01', '2026-10-30', 100, 20],
    ['Architecture technique', 'Conception', 'Bruno', '2026-10-05', '2026-10-23', 100, 15],
    ['Plan de tests', 'Conception', 'Émile', '2026-10-19', '2026-11-06', 100, 10],
    ['Socle technique', 'Réalisation', 'Bruno', '2026-11-02', '2026-11-27', 100, 18],
    ['Pages publiques', 'Réalisation', 'Diane', '2026-11-16', '2026-12-23', 60, 25],
    ['Espace client', 'Réalisation', 'Farid', '2026-11-23', '2027-01-29', 35, 35],
    ['Moteur de recherche', 'Réalisation', 'Farid', '2026-12-01', '2027-01-15', 20, 16],
    ['Import des contenus', 'Réalisation', 'Alice', '2027-01-04', '2027-01-22', 0, 9],
    ['Tests fonctionnels', 'Recette', 'Émile', '2027-01-18', '2027-02-12', 0, 18],
    ['Accessibilité', 'Recette', 'Diane', '2027-02-01', '2027-02-12', 0, 6],
    ['Corrections', 'Recette', 'Farid', '2027-02-08', '2027-02-26', 0, 12],
    ['Formation', 'Déploiement', 'Chloé', '2027-02-22', '2027-03-05', 0, 5],
    ['Mise en ligne', 'Déploiement', 'Bruno', '2027-03-08', '2027-03-08', 0, 1],
    ['Suivi après mise en ligne', 'Déploiement', 'Émile', '2027-03-09', '2027-03-31', 0, 8],
  ];
  ['2026-09-30', '2026-10-28', '2026-11-25', '2026-12-16', '2027-01-27', '2027-02-24', '2027-03-31'].forEach(function (d) {
    TACHES.push(['Comité de pilotage', 'Pilotage', 'Chloé', d, d, d < '2026-12-01' ? 100 : 0, 1]);
  });
  var PHASES = { valeurs: { Cadrage: { libelle: 'Cadrage', couleur: '#5e35b1' }, Conception: { libelle: 'Conception', couleur: '#1e88e5' },
    'Réalisation': { libelle: 'Réalisation', couleur: '#2e7d32' }, Recette: { libelle: 'Recette', couleur: '#f9a825' },
    'Déploiement': { libelle: 'Déploiement', couleur: '#e65100' }, Pilotage: { libelle: 'Pilotage', couleur: '#757575' } } };
  var ORDRE_PHASES = ['Cadrage', 'Conception', 'Réalisation', 'Recette', 'Déploiement', 'Pilotage'];
  var E = {
    id: 'E', nom: 'E — planning de projet (fictif)',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit' },
    description: 'Diagramme de Gantt : une barre par tâche, de sa date de début à sa date de fin, colorée par phase, avec l’avancement et la date du jour ; le comité de pilotage revient chaque mois sur la même rangée.',
    lignes: TACHES.map(function (t) {
      return { tache: t[0], phase: t[1], responsable: t[2], debut: t[3], fin: t[4], avancement: t[5], charge_j: t[6],
        charge_faite_j: Math.round(t[6] * t[5]) / 100,   // charge × avancement : le travail déjà fait
        duree_j: Math.round((Date.parse(t[4]) - Date.parse(t[3])) / 86400000) + 1 };
    }),
    tuiles: [
      // Indicateurs (KPI) : des tuiles « kpi » compactes, côte à côte en tête de grille
      { type: 'kpi', titre: 'Tâches', mesure: { type: 'distinct', champ: 'tache' } },
      { type: 'kpi', titre: 'Charge totale', mesure: { type: 'somme', champ: 'charge_j' }, suffixe: ' j' },
      { type: 'kpi', titre: 'Avancement moyen', mesure: { type: 'moyenne', champ: 'avancement' }, decimales: 0, suffixe: ' %', couleur: '#2e7d32' },
      { type: 'kpi', titre: 'Durée médiane d’une tâche', mesure: { type: 'mediane', champ: 'duree_j' }, suffixe: ' j' },
      // Graphiques
      { type: 'gantt', titre: 'Planning du projet',
        sousTitre: 'Une barre par tâche, couleur = phase, partie foncée = avancement ; cliquer une tâche : sa charge par responsable', large: true,
        dimension: { champ: 'tache' }, debut: { champ: 'debut' }, fin: { champ: 'fin' }, avancement: { champ: 'avancement' }, aujourdhui: true,
        series: { champ: 'phase', valeurs: PHASES.valeurs },
        infobulle: [{ type: 'somme', champ: 'charge_j', libelle: 'Charge : {n} j' }],
        detail: { type: 'barres', titre: 'charge par responsable (j)', dimension: { champ: 'responsable' }, mesure: { type: 'somme', champ: 'charge_j' } } },
      { type: 'gantt', titre: 'Planning par responsable', sousTitre: 'Une rangée par personne : ses tâches à la suite', large: true,
        dimension: { champ: 'responsable', ordre: 'libelle' }, debut: { champ: 'debut' }, fin: { champ: 'fin' }, etiquette: { champ: 'tache' },
        series: { champ: 'phase', valeurs: PHASES.valeurs },
        detail: { type: 'barres', titre: 'charge par tâche (j)', dimension: { champ: 'tache' }, mesure: { type: 'somme', champ: 'charge_j' } } },
      { type: 'barres', titre: 'Charge par responsable', sousTitre: 'Jours-personne, par phase', dimension: { champ: 'responsable' },
        series: { champ: 'phase', valeurs: PHASES.valeurs }, mesure: { type: 'somme', champ: 'charge_j', unite: 'j' } },
      { type: 'donut', titre: 'Charge par phase', sousTitre: 'Jours-personne', dimension: { champ: 'phase', ordre: ORDRE_PHASES,
        couleurs: { Cadrage: '#5e35b1', Conception: '#1e88e5', 'Réalisation': '#2e7d32', Recette: '#f9a825', 'Déploiement': '#e65100', Pilotage: '#757575' } },
        mesure: { type: 'somme', champ: 'charge_j', unite: 'j' } },
      { type: 'barres', titre: 'Avancement moyen par phase', sousTitre: '% réalisé (moyenne des tâches)', dimension: { champ: 'phase', ordre: ORDRE_PHASES },
        mesure: { type: 'moyenne', champ: 'avancement', unite: '%' }, format: 'entier', couleur: '#2e7d32' },
      { type: 'jauge', titre: 'Charge réalisée', sousTitre: 'Jours faits (charge × avancement) sur la charge totale ; cliquer : par phase',
        mesure: { type: 'somme', champ: 'charge_faite_j' }, max: { type: 'somme', champ: 'charge_j' }, pourcent: 'réalisé', decimales: 0, suffixe: ' j',
        seuils: [{ pourcent: 0, couleur: '#c62828' }, { pourcent: 50, couleur: '#f9a825' }, { pourcent: 80, couleur: '#2e7d32' }],
        detail: { type: 'barres', titre: 'jours faits par phase', dimension: { champ: 'phase', ordre: ORDRE_PHASES } } },
    ],
  };

  // ── Jeu F : suivi d'une enquête fictive (une ligne par ménage) ──
  // Colonnes de la feuille « Détail ménages » de statbel-app (en partie) : enquête, période (début, fin), méthode, ménage, statut,
  // realise (0 / 1), date du statut, visites. Time to do : jours entre le début de la période et la date de réalisation (colonne dérivée).
  var ENQUETES_F = [
    ['Enquête A – Gand', '2026-09-07', '2026-10-04', 'CAPI'], ['Enquête B – Liège', '2026-09-21', '2026-10-18', 'CAPI'],
    ['Enquête C – Namur', '2026-10-05', '2026-11-01', 'CATI/CAWI']];
  var STATUTS_F = { 'Réalisé': '#2e7d32', Refus: '#c62828', Absent: '#f9a825', 'Déménagé': '#6a1b9a', 'Non contacté': '#9e9e9e' };
  var iso = function (t) { return new Date(t).toISOString().slice(0, 10); };
  var menagesF = [];
  ENQUETES_F.forEach(function (e, k) {
    var t0 = Date.parse(e[1]), jours = Math.round((Date.parse(e[2]) - t0) / 864e5);
    for (var i = 1; i <= 40; i++) {
      var st = tirer({ 'Réalisé': 70, Refus: 12, Absent: 8, 'Déménagé': 4, 'Non contacté': 6 });
      // délai : la plupart des ménages vus dans les deux premières semaines, quelques-uns tard dans la période (vague C plus rapide)
      var delai = Math.min(jours, Math.floor(Math.pow(alea(), k === 2 ? 2.2 : 1.5) * (jours + 1)));
      menagesF.push({ enquete: e[0], periode_debut: e[1], periode_fin: e[2], methode: e[3], menage: 'M' + (k + 1) + String(i).padStart(2, '0'),
        statut: st, realise: st === 'Réalisé' ? 1 : 0, date_statut: st === 'Non contacté' ? '' : iso(t0 + delai * 864e5),
        nb_visites: st === 'Non contacté' ? 0 : entre(1, st === 'Réalisé' ? 3 : 4) });
    }
  });
  var REALISES = { champ: 'realise', valeur: 1 };
  var F = {
    id: 'F', nom: 'F — suivi d’enquête (fictif)',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit', date: { champ: 'date_statut', libelle: 'Statuts à jour au' } },
    description: 'Une ligne par ménage, comme l’export « Détail ménages » de statbel-app : statuts par enquête, et le time to do (jours entre le début de la période et la réalisation).',
    lignes: menagesF,
    derivees: [{ nom: 'time_to_do', source: 'date_statut', calcul: 'jours', debut: 'periode_debut' }],
    champs: {
      enquete: { nom: 'Enquête' }, methode: { nom: 'Méthode' }, time_to_do: { nom: 'Time to do (jours)' },
      statut: { nom: 'Statut', couleurs: STATUTS_F, ordre: Object.keys(STATUTS_F) },
      realise: { nom: 'Réalisé', valeurs: { 1: { libelle: 'Réalisé', couleur: '#2e7d32' }, 0: { libelle: 'Non réalisé', couleur: '#9e9e9e' } }, ordre: ['1', '0'] },
    },
    tuiles: [
      // Indicateurs (KPI)
      { type: 'kpi', titre: 'Ménages', mesure: { type: 'compte' }, sousTexte: 'sur 3 enquêtes' },
      { type: 'kpi', titre: 'Réalisés', mesure: { type: 'part', champ: 'realise', valeur: 1 }, decimales: 0, suffixe: ' %', couleur: '#2e7d32' },
      // Time to do : le délai moyen ; dessous, la médiane et le nombre de ménages comptés (réalisés datés), comme dans statbel-app
      { type: 'kpi', titre: '⏱️ Time to do', mesure: { type: 'moyenne', champ: 'time_to_do' }, decimales: 1, suffixe: ' j', filtre: REALISES,
        couleur: '#ef6c00', chiffreEnCouleur: true, sousTexte: 'médiane {mediane} · {n} ménages',
        info: 'Délai moyen, en jours, entre le début de la période de l’enquête et la date où le ménage a été réalisé. Ménages réalisés seulement.' },
      { type: 'kpi', titre: 'Visites par ménage', mesure: { type: 'moyenne', champ: 'nb_visites' }, decimales: 1, sousTexte: 'de {min} à {max} visites' },
      // Graphiques
      { type: 'donut', titre: 'Statuts', sousTitre: 'Cliquer un statut : par enquête', dimension: { champ: 'statut' },
        detail: { type: 'barres', titre: 'par enquête', dimension: { champ: 'enquete' } } },
      { type: 'barres', titre: 'Time to do par enquête', sousTitre: 'Délai moyen des ménages réalisés, en jours ; cliquer : par méthode',
        filtre: REALISES, dimension: { champ: 'enquete' }, mesure: { type: 'moyenne', champ: 'time_to_do', unite: 'j' }, format: 'decimal', couleur: '#ef6c00',
        largeurLibelles: 130,
        infobulle: [{ type: 'mediane', champ: 'time_to_do', libelle: 'Médiane : {n} j' }, { type: 'compte', libelle: '{n} ménages réalisés' }],
        detail: { type: 'barres', titre: 'par méthode', dimension: { champ: 'methode' } } },
      { type: 'histogramme', titre: 'Répartition des délais', sousTitre: 'Ménages réalisés par semaine écoulée depuis le début de la période',
        filtre: REALISES, dimension: { champ: 'time_to_do', pas: 7 }, mesure: { type: 'compte', unite: 'ménages' }, couleur: '#ef6c00', large: true,
        axes: { y: { titre: 'Ménages', decimales: 0 } },
        detail: { type: 'barres', titre: 'par enquête', dimension: { champ: 'enquete' } } },
      { type: 'barres-empilees100', titre: 'Statuts par enquête', sousTitre: 'Répartition des ménages de chaque enquête', large: true, largeurLibelles: 130,
        dimension: { champ: 'enquete' }, series: { champ: 'statut' } },
    ],
  };

  // ── Jeu G : finances fictives (compte de résultat, flux de trésorerie, bilan), réel et budget par mois ──
  // Une ligne par entité, mois, scénario et compte ; montants positifs (les charges aussi : la tuile les retranche). Réel jusqu'en
  // octobre 2025, budget sur 2024 et 2025.
  var ENTITES_G = { Belgique: 1, France: 1.6, Luxembourg: 0.45 };
  // [état, rubrique, compte, montant mensuel de base (Belgique, k€), saisonnalité, dérive annuelle du réel]
  var COMPTES_G = [
    ['Compte de résultat', 'Chiffre d’affaires', 'Ventes de produits', 1100, 0.18, 0.06],
    ['Compte de résultat', 'Chiffre d’affaires', 'Services', 780, 0.08, -0.04],
    ['Compte de résultat', 'Coût des ventes', 'Coût des produits', 240, 0.15, 0.02],
    ['Compte de résultat', 'Coût des ventes', 'Coût des services', 410, 0.06, 0.05],
    ['Compte de résultat', 'Charges d’exploitation', 'Recherche et développement', 250, 0.02, 0.3],
    ['Compte de résultat', 'Charges d’exploitation', 'Ventes et marketing', 330, 0.12, 0.01],
    ['Compte de résultat', 'Charges d’exploitation', 'Frais généraux', 100, 0.02, -0.05],
    ['Compte de résultat', 'Autres', 'Autres produits', 20, 0.3, 0],
    ['Compte de résultat', 'Impôts', 'Impôts sur le résultat', 120, 0.05, -0.08],
    ['Flux de trésorerie', 'Exploitation', 'Encaissements clients', 1830, 0.15, 0.02],
    ['Flux de trésorerie', 'Exploitation', 'Paiements fournisseurs', 860, 0.12, 0.04],
    ['Flux de trésorerie', 'Exploitation', 'Salaires et charges sociales', 520, 0.04, 0.03],
    ['Flux de trésorerie', 'Exploitation', 'Impôts payés', 110, 0.4, -0.05],
    ['Flux de trésorerie', 'Investissement', 'Investissements', 150, 0.5, 0.2],
    ['Flux de trésorerie', 'Investissement', 'Cessions d’actifs', 15, 0.8, 0],
    ['Flux de trésorerie', 'Financement', 'Nouveaux emprunts', 60, 0.9, -0.2],
    ['Flux de trésorerie', 'Financement', 'Remboursements d’emprunts', 70, 0.1, 0],
    ['Flux de trésorerie', 'Financement', 'Dividendes versés', 25, 0.9, 0],
    ['Bilan', 'Actif', 'Immobilisations', 9200, 0.01, 0.03],
    ['Bilan', 'Actif', 'Stocks', 1450, 0.06, 0.08],
    ['Bilan', 'Actif', 'Créances clients', 2300, 0.08, 0.05],
    ['Bilan', 'Actif', 'Trésorerie', 1900, 0.1, -0.06],
    ['Bilan', 'Passif', 'Capitaux propres', 7100, 0.01, 0.04],
    ['Bilan', 'Passif', 'Dettes financières', 4300, 0.02, -0.03],
    ['Bilan', 'Passif', 'Dettes fournisseurs', 3450, 0.07, 0.06]];
  var lignesG = [];
  Object.keys(ENTITES_G).forEach(function (ent) {
    COMPTES_G.forEach(function (c, ci) {
      for (var an = 2024; an <= 2025; an++) {
        for (var mo = 1; mo <= 12; mo++) {
          // budget : base × entité × croissance prévue × saison ; réel : le budget × dérive du compte (plus marquée en 2025) × bruit
          var saison = 1 + c[4] * Math.sin((mo + ci) / 12 * 2 * Math.PI), budget = c[3] * ENTITES_G[ent] * (an === 2025 ? 1.05 : 1) * saison * 1000;
          var mois = an + '-' + String(mo).padStart(2, '0'), base = { entite: ent, mois: mois, etat: c[0], rubrique: c[1], compte: c[2] };
          // colonnes « reel » / « budget » : le montant de leur scénario (vide sinon), pour les KPI (un seul filtre par tuile)
          lignesG.push(Object.assign({ scenario: 'Budget', montant: Math.round(budget), reel: '', budget: Math.round(budget) }, base));
          if (an === 2025 && mo > 10) continue;
          var derive = 1 + c[5] * (an === 2025 ? mo / 12 : mo / 36), bruit = 0.92 + alea() * 0.16;
          var mr = Math.round(budget * derive * bruit);
          lignesG.push(Object.assign({ scenario: 'Réel', montant: mr, reel: mr, budget: '' }, base));
        }
      }
    });
  });
  var CR_G = [
    { compte: 'Ventes de produits' },
    { compte: 'Services', note: 'Nouvelles offres de conseil lancées au printemps ; les contrats récurrents ralentissent.' },
    { libelle: 'Chiffre d’affaires', somme: ['Ventes de produits', 'Services'], total: true },
    { compte: 'Coût des produits', cout: true }, { compte: 'Coût des services', cout: true },
    { libelle: 'Coût des ventes', somme: ['Coût des produits', 'Coût des services'], cout: true },
    { libelle: 'Marge brute', somme: ['Chiffre d’affaires', 'Coût des ventes'], total: true },
    { libelle: 'Marge brute %', ratio: ['Marge brute', 'Chiffre d’affaires'] },
    { compte: 'Recherche et développement', cout: true, note: 'Sous-traitance confiée à un nouveau prestataire, plus cher que prévu.' },
    { compte: 'Ventes et marketing', cout: true, note: 'Campagnes publicitaires non prévues au budget.' },
    { compte: 'Frais généraux', cout: true },
    { libelle: 'Charges d’exploitation', somme: ['Recherche et développement', 'Ventes et marketing', 'Frais généraux'], cout: true },
    { libelle: 'Résultat d’exploitation', somme: ['Marge brute', 'Charges d’exploitation'], total: true },
    { libelle: 'Marge d’exploitation %', ratio: ['Résultat d’exploitation', 'Chiffre d’affaires'] },
    { compte: 'Autres produits' },
    { libelle: 'Résultat avant impôts', somme: ['Résultat d’exploitation', 'Autres produits'], total: true },
    { compte: 'Impôts sur le résultat', cout: true },
    { libelle: 'Résultat net', somme: ['Résultat avant impôts', 'Impôts sur le résultat'], total: true },
    { libelle: 'Marge nette %', ratio: ['Résultat net', 'Chiffre d’affaires'] }];
  var FLUX_G = [
    { compte: 'Encaissements clients' }, { compte: 'Paiements fournisseurs', cout: true },
    { compte: 'Salaires et charges sociales', cout: true }, { compte: 'Impôts payés', cout: true },
    { libelle: 'Flux d’exploitation', somme: ['Encaissements clients', 'Paiements fournisseurs', 'Salaires et charges sociales', 'Impôts payés'], total: true },
    { compte: 'Investissements', cout: true }, { compte: 'Cessions d’actifs' },
    { libelle: 'Flux d’investissement', somme: ['Investissements', 'Cessions d’actifs'] },
    { compte: 'Nouveaux emprunts' }, { compte: 'Remboursements d’emprunts', cout: true }, { compte: 'Dividendes versés', cout: true },
    { libelle: 'Flux de financement', somme: ['Nouveaux emprunts', 'Remboursements d’emprunts', 'Dividendes versés'] },
    { libelle: 'Variation de trésorerie', somme: ['Flux d’exploitation', 'Flux d’investissement', 'Flux de financement'], total: true }];
  var BILAN_G = [
    { titre: 'Actif' }, { compte: 'Immobilisations' }, { compte: 'Stocks' }, { compte: 'Créances clients' }, { compte: 'Trésorerie' },
    { libelle: 'Total de l’actif', somme: ['Immobilisations', 'Stocks', 'Créances clients', 'Trésorerie'], total: true },
    { titre: 'Passif' }, { compte: 'Capitaux propres' }, { compte: 'Dettes financières', inverse: true },
    { compte: 'Dettes fournisseurs', inverse: true },
    { libelle: 'Total du passif', somme: ['Capitaux propres', 'Dettes financières', 'Dettes fournisseurs'], total: true }];
  var G = {
    id: 'G', nom: 'G — finances fictives',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit' },
    description: 'Compte de résultat, flux de trésorerie et bilan par entité et par mois, réel et budget : écarts au budget ou à l’année précédente.',
    lignes: lignesG,
    selecteurs: [{ champ: 'entite', valeurs: [] }],
    champs: {
      entite: { nom: 'Entité' }, mois: { nom: 'Mois' }, etat: { nom: 'État' }, rubrique: { nom: 'Rubrique' }, compte: { nom: 'Compte' },
      montant: { nom: 'Montant (€)' }, reel: { nom: 'Réel (€)' }, budget: { nom: 'Budget (€)' },
      scenario: { nom: 'Scénario', valeurs: { 'Réel': { couleur: '#263238' }, Budget: { couleur: '#90a4ae' } }, ordre: ['Réel', 'Budget'] },
    },
    tuiles: [
      { type: 'kpi', titre: 'Chiffre d’affaires réel', mesure: { type: 'somme', champ: 'reel' }, format: 'euros', filtre: { champ: 'rubrique', valeur: 'Chiffre d’affaires' },
        sousTexte: 'janvier 2024 – octobre 2025', couleur: '#263238' },
      { type: 'kpi', titre: 'Chiffre d’affaires budget', mesure: { type: 'somme', champ: 'budget' }, format: 'euros',
        filtre: { champ: 'rubrique', valeur: 'Chiffre d’affaires' }, sousTexte: '2024 – 2025 (années complètes)', couleur: '#90a4ae' },
      { type: 'resultat', titre: 'États financiers', sousTitre: 'Réel et écarts au budget ou à l’année précédente ; cliquer un poste : réel et budget par mois',
        large: true, compte: 'compte', periode: 'mois', scenario: { champ: 'scenario', reel: 'Réel', budget: 'Budget' },
        mesure: { type: 'somme', champ: 'montant', unite: '€' },
        etats: [{ nom: 'Compte de résultat', lignes: CR_G }, { nom: 'Flux de trésorerie', lignes: FLUX_G }, { nom: 'Bilan', lignes: BILAN_G, stock: true }],
        detail: { type: 'lignes', titre: 'par mois', dimension: { champ: 'mois' }, series: { champ: 'scenario' } } },
      { type: 'lignes', titre: 'Chiffre d’affaires par mois', sousTitre: 'Réel et budget', large: true, filtre: { champ: 'rubrique', valeur: 'Chiffre d’affaires' },
        dimension: { champ: 'mois' }, series: { champ: 'scenario' }, mesure: { type: 'somme', champ: 'montant', unite: '€' },
        detail: { type: 'barres', titre: 'par entité', dimension: { champ: 'entite' } } },
      { type: 'croise', titre: 'Compte de résultat par compte', sousTitre: 'Réel et budget, toutes les périodes ; cliquer une case : par entité', large: true,
        filtre: { champ: 'etat', valeur: 'Compte de résultat' }, dimension: { champ: 'compte', ordre: CR_G.filter(function (l) { return l.compte; })
          .map(function (l) { return l.compte; }) }, colonnes: { champ: 'scenario' }, mesure: { type: 'somme', champ: 'montant', unite: '€' },
        detail: { type: 'barres', titre: 'par entité', dimension: { champ: 'entite' } } },
    ],
  };

  // ── Jeu H : graphe de connaissances fictif (une ligne = une relation entre deux entités) ──
  // Personnes, organisations, projets, technologies et villes INVENTÉS ; relations : travaille pour, dirige, participe à, maîtrise,
  // utilise, finance, située à, partenaire de, connaît. Colonne « annee » : année où la relation commence.
  var ORGS_H = { 'Aurora Labs': 'Liège', 'Nordwind Énergie': 'Gand', 'Céleste Santé': 'Namur', 'Atelier Quartz': 'Lille',
    'Banque Méridienne': 'Luxembourg', 'Institut Polaris': 'Liège' };
  var PERS_H = ['Alice Moreau', 'Bruno Lambert', 'Chloé Dubois', 'David Peeters', 'Emma Janssens', 'Farid Benali', 'Gaëlle Simon',
    'Hugo Martens', 'Inès Claes', 'Julien Lefèvre', 'Karin Wouters', 'Lucas Renard', 'Maya Goossens', 'Noah Dupont', 'Olivia Hermans',
    'Pierre Fontaine', 'Sara Maes', 'Tom Willems'];
  var PROJ_H = ['Héliotrope', 'Atlas', 'Boréal', 'Cassiopée', 'Delta', 'Orion', 'Pégase', 'Zéphyr'];
  var TECH_H = ['Python', 'Neo4j', 'Kubernetes', 'PostgreSQL', 'Qlik Sense', 'PL/SQL', 'React', 'Spark'];
  var lignesH = [], orgsH = Object.keys(ORGS_H);
  function rel(s, ts, r, c, tc) { lignesH.push({ source: s, type_source: ts, relation: r, cible: c, type_cible: tc, annee: entre(2018, 2025) }); }
  function choisirH(liste, n) {   // n valeurs différentes, au hasard
    var l = liste.slice(), r = []; while (r.length < n && l.length) r.push(l.splice(Math.floor(alea() * l.length), 1)[0]); return r;
  }
  orgsH.forEach(function (o) { rel(o, 'Organisation', 'située à', ORGS_H[o], 'Ville'); });
  [['Aurora Labs', 'Institut Polaris'], ['Nordwind Énergie', 'Banque Méridienne'], ['Céleste Santé', 'Institut Polaris'],
    ['Atelier Quartz', 'Aurora Labs']].forEach(function (p) { rel(p[0], 'Organisation', 'partenaire de', p[1], 'Organisation'); });
  var orgDe = {};
  PERS_H.forEach(function (p, i) { orgDe[p] = orgsH[i % orgsH.length]; rel(p, 'Personne', 'travaille pour', orgDe[p], 'Organisation'); });
  PROJ_H.forEach(function (pr, i) {
    var chef = PERS_H[(i * 5) % PERS_H.length];
    rel(orgDe[chef], 'Organisation', 'pilote', pr, 'Projet');
    if (alea() < 0.6) rel(tirer({ 'Banque Méridienne': 3, 'Institut Polaris': 2, 'Nordwind Énergie': 1 }), 'Organisation', 'finance', pr, 'Projet');
    rel(chef, 'Personne', 'dirige', pr, 'Projet');
    choisirH(PERS_H.filter(function (p) { return p !== chef; }), entre(2, 4)).forEach(function (p) { rel(p, 'Personne', 'participe à', pr, 'Projet'); });
    choisirH(TECH_H, entre(2, 3)).forEach(function (t) { rel(pr, 'Projet', 'utilise', t, 'Technologie'); });
  });
  PERS_H.forEach(function (p) { choisirH(TECH_H, entre(1, 3)).forEach(function (t) { rel(p, 'Personne', 'maîtrise', t, 'Technologie'); }); });
  for (var kH = 0; kH < 10; kH++) {
    var duo = choisirH(PERS_H, 2); rel(duo[0], 'Personne', 'connaît', duo[1], 'Personne');
  }
  var TYPES_H = { Personne: '#1f6f8b', Organisation: '#c0392b', Projet: '#e67e22', Technologie: '#27ae60', Ville: '#8e44ad' };
  var H = {
    id: 'H', nom: 'H — graphe de connaissances (fictif)',
    source: { texte: 'Données fictives — démonstration StatsKit', lien: 'https://github.com/pmeyssonnier/stats-kit', date: { champ: 'annee' } },
    description: 'Personnes, organisations, projets, technologies et villes inventés, reliés par des relations nommées (une ligne par relation).',
    lignes: lignesH,
    selecteurs: [{ champ: 'relation', valeurs: [] }],
    champs: {
      source: { nom: 'Source' }, type_source: { nom: 'Type de la source' }, relation: { nom: 'Relation' }, cible: { nom: 'Cible' },
      type_cible: { nom: 'Type de la cible' }, annee: { nom: 'Année' },
    },
    tuiles: [
      { type: 'kpi', titre: 'Relations', mesure: { type: 'compte' }, sousTexte: 'lignes du graphe', couleur: '#1f6f8b' },
      { type: 'kpi', titre: 'Personnes', mesure: { type: 'distinct', champ: 'source' }, filtre: { champ: 'type_source', valeur: 'Personne' },
        sousTexte: 'reliées à au moins une entité', couleur: '#1f6f8b' },
      { type: 'graphe', titre: 'Graphe de connaissances', sousTitre: 'Cliquer un nœud : ses voisins en avant et ses relations dessous ; « Centrer sur » : '
        + 'son voisinage', large: true, source: 'source', typeSource: 'type_source', relation: 'relation', cible: 'cible', typeCible: 'type_cible',
        couleurs: TYPES_H, detail: { type: 'barres', titre: 'par relation', dimension: { champ: 'relation' } } },
      { type: 'barres', titre: 'Relations par type', dimension: { champ: 'relation' }, series: { champ: 'type_source' },
        detail: { type: 'barres', titre: 'par cible', dimension: { champ: 'cible' } } },
      { type: 'barres', titre: 'Technologies les plus maîtrisées', filtre: { champ: 'relation', valeur: 'maîtrise' }, dimension: { champ: 'cible' },
        couleur: '#27ae60', detail: { type: 'barres', titre: 'par organisation', dimension: { champ: 'source' } } },
    ],
  };

  root.DemoDonnees = { jeux: [A, B, C, D, E, F, G, H] };
})(typeof window !== 'undefined' ? window : globalThis);
