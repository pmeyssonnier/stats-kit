/* demo/js/donnees-demo.js — les quatre jeux de données FICTIFS de la démonstration et leurs tuiles (format JSON de js/spec.js).
 * Fabriqués ici par un générateur pseudo-aléatoire à GRAINE FIXE : la page est identique à chaque ouverture ; aucune donnée réelle, aucun fichier lu.
 *   A. une population (champs de type enquête : ménage, sexe, âge, nationalité, état civil) ;
 *   B. des ventes (champs sans rapport : preuve que StatsKit n'est lié à aucun métier) ;
 *   C. des indicateurs communaux mensuels (valeurs négatives, séries dans le temps) ;
 *   D. des indicateurs par pays et par année (cartes, bulles, heatmaps).
 * Script CLASSIQUE ; expose window.DemoDonnees = { jeux: [A, B, C, D] } ; un jeu = { id, nom, description, lignes, kpis, tuiles }.
 */
(function (root) {
  'use strict';

  var graine = 20261205;
  function alea() { graine = (graine + 0x6D2B79F5) | 0; var t = Math.imul(graine ^ (graine >>> 15), 1 | graine); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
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
        etat_civil: age < 18 ? 'celibataire' : tirer(age < 35 ? { celibataire: 60, marie: 30, divorce: 6, cohabitant: 14 } : { celibataire: 14, marie: 52, divorce: 16, veuf: age > 65 ? 22 : 3, cohabitant: 8 }),
      });
    }
  }

  var SEXE = { champ: 'sexe', valeurs: { M: { libelle: 'Hommes', couleur: '#1a237e' }, F: { libelle: 'Femmes', couleur: '#c2185b' } } };
  var NATIONALITE = { champ: 'nationalite', libelles: PAYS };
  var TRANCHES = [[0, 14, '0 – 14 ans'], [15, 24, '15 – 24 ans'], [25, 34, '25 – 34 ans'], [35, 44, '35 – 44 ans'], [45, 54, '45 – 54 ans'], [55, 64, '55 – 64 ans'], [65, 74, '65 – 74 ans'], [75, null, '75 ans et +']];
  var MESURES_POP = [
    { type: 'part', champ: 'sexe', valeur: 'M', decimales: 0, libelle: 'Part des hommes : {n} %' },
    { type: 'moyenne', champ: 'age', decimales: 0, libelle: 'Âge moyen : {n} ans' },
    { type: 'moyenne', champ: 'taille_menage', distinct: 'nr_hh', libelle: 'Ménage moyen : {n} pers.' },
  ];
  var DETAIL_NAT = { type: 'treemap', titre: 'par nationalité', dimension: NATIONALITE, infobulle: MESURES_POP };

  var A = {
    id: 'A', nom: 'A — population fictive', description: 'Champs de type enquête : ménage, sexe, âge, nationalité, état civil.',
    lignes: personnes,
    kpis: [
      { libelle: 'Ménages', mesure: { type: 'distinct', champ: 'nr_hh' } },
      { libelle: 'Personnes', mesure: { type: 'compte' } },
      { libelle: 'Taille moyenne des ménages', mesure: { type: 'moyenne', champ: 'taille_menage', distinct: 'nr_hh' }, decimales: 1 },
      { libelle: 'Âge moyen', mesure: { type: 'moyenne', champ: 'age' }, decimales: 0, suffixe: ' ans' },
      { libelle: 'Âge médian', mesure: { type: 'mediane', champ: 'age' }, decimales: 0, suffixe: ' ans' },
      { libelle: '% hommes', mesure: { type: 'part', champ: 'sexe', valeur: 'M' }, decimales: 0, suffixe: ' %', couleur: '#1a237e' },
      { libelle: '% femmes', mesure: { type: 'part', champ: 'sexe', valeur: 'F' }, decimales: 0, suffixe: ' %', couleur: '#c2185b' },
    ],
    tuiles: [
      { type: 'treemap', titre: 'Nationalités', dimension: { champ: 'nationalite', libelles: PAYS, top: 9, autres: 'Autres nationalités' }, infobulle: MESURES_POP },
      { type: 'pyramide', titre: 'Pyramide des âges', sousTitre: 'Cliquer une tranche : nationalités de la tranche',
        dimension: { champ: 'age', classes: TRANCHES }, series: SEXE, mesure: { type: 'compte', unite: 'personnes' }, detail: DETAIL_NAT },
      { type: 'barres-empilees', titre: 'Répartition par taille de ménage', sousTitre: 'Une ligne par ménage (sexe du référent)', largeurLibelles: 110,
        filtre: { champ: 'referent', valeur: '1' },
        dimension: { champ: 'taille_menage', classes: [[1, 1, '1 membre'], [2, 2, '2 membres'], [3, 3, '3 membres'], [4, null, '4 membres et +']] },
        series: SEXE, mesure: { type: 'compte', unite: 'ménages' }, detail: DETAIL_NAT },
      { type: 'barres100', titre: 'État civil', largeurLibelles: 110, dimension: { champ: 'etat_civil', libelles: ETAT },
        infobulle: [{ type: 'moyenne', champ: 'age', decimales: 0, libelle: 'Âge moyen : {n} ans' }],
        detail: { type: 'barres-empilees', titre: "par tranche d'âge et sexe", dimension: { champ: 'age', classes: TRANCHES }, series: SEXE } },
      { type: 'sankey', titre: 'Nationalité → Sexe → Âge', large: true, niveaux: [
        { champ: 'nationalite', libelles: PAYS, top: 6, autres: 'Autres' },
        { champ: 'sexe', libelles: { M: 'Hommes', F: 'Femmes' }, ordre: ['M', 'F'], couleurs: { M: '#1a237e', F: '#c2185b' } },
        { champ: 'age', classes: TRANCHES, couleur: '#90a4ae' }] },
      { type: 'heatmap', titre: 'Âge × état civil', sousTitre: 'Personnes par tranche d’âge et état civil ; cliquer une case : sexe',
        dimension: { champ: 'age', classes: TRANCHES }, colonnes: { champ: 'etat_civil', libelles: ETAT }, mesure: { type: 'compte', unite: 'personnes' },
        detail: { type: 'donut', titre: 'par sexe', dimension: { champ: 'sexe', libelles: { M: 'Hommes', F: 'Femmes' }, couleurs: { M: '#1a237e', F: '#c2185b' } } } },
      { type: 'carte', titre: 'Nationalités dans le monde', sousTitre: 'Pays colorés selon le nombre de personnes ; cliquer un pays : état civil', large: true,
        fond: 'monde', cleFond: 'iso3', dimension: NATIONALITE, mesure: { type: 'compte', unite: 'personnes' }, infobulle: MESURES_POP,
        detail: { type: 'barres', titre: 'par état civil', dimension: { champ: 'etat_civil', libelles: ETAT } } },
    ],
  };

  // ── Jeu B : ventes fictives (aucun champ d'enquête) ──────────────────────────
  var CATEGORIES = { 'Vélos': 16, 'Casques': 9, 'Éclairage': 8, 'Antivols': 7, 'Sacoches': 6, 'Pneus': 6, 'Vêtements': 5, 'Outils': 3, 'Sonnettes': 2, 'Remorques': 1.5 };
  var PRIX = { 'Vélos': [380, 2400], 'Casques': [35, 160], 'Éclairage': [12, 90], 'Antivols': [20, 140], 'Sacoches': [30, 180], 'Pneus': [18, 75], 'Vêtements': [25, 220], 'Outils': [8, 60], 'Sonnettes': [5, 25], 'Remorques': [250, 800] };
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
    lignes: ventes,
    kpis: [
      { libelle: 'Commandes', mesure: { type: 'compte' } },
      { libelle: "Chiffre d'affaires", mesure: { type: 'somme', champ: 'montant' }, format: 'euros' },
      { libelle: 'Panier moyen', mesure: { type: 'moyenne', champ: 'montant' }, format: 'euros' },
      { libelle: 'Panier médian', mesure: { type: 'mediane', champ: 'montant' }, format: 'euros' },
      { libelle: 'Clients distincts', mesure: { type: 'distinct', champ: 'client' } },
      { libelle: 'Part du Web', mesure: { type: 'part', champ: 'canal', valeur: 'Web' }, decimales: 0, suffixe: ' %', couleur: '#00897b' },
    ],
    tuiles: [
      { type: 'barres', titre: "Chiffre d'affaires par catégorie", sousTitre: 'Cliquer une catégorie : répartition par région', couleur: '#00897b',
        dimension: { champ: 'categorie', top: 6, autres: 'Autres catégories' }, mesure: { type: 'somme', champ: 'montant' }, format: 'euros', infobulle: MESURES_VENTES,
        detail: { type: 'treemap', titre: 'par région', dimension: { champ: 'region' }, mesure: { type: 'somme', champ: 'montant' }, ratio: 34 } },
      { type: 'donut', titre: 'Commandes par canal', sousTitre: 'Cliquer un canal : ses 5 premières catégories',
        dimension: { champ: 'canal', couleurs: { Web: '#00897b', Boutique: '#1a237e', 'Téléphone': '#f9a825', Salon: '#6a1b9a' } },
        mesure: { type: 'compte', unite: 'commandes' }, infobulle: MESURES_VENTES,
        detail: { type: 'barres100', titre: '5 premières catégories', dimension: { champ: 'categorie', top: 5, autres: false } } },
      { type: 'barres', titre: 'Panier moyen par région', couleur: '#6a1b9a', dimension: { champ: 'region', ordre: ['Nord', 'Est', 'Centre', 'Ouest', 'Sud'] },
        mesure: { type: 'moyenne', champ: 'montant' }, format: 'euros',
        infobulle: [{ type: 'mediane', champ: 'montant', decimales: 0, libelle: 'Médiane : {n} €' }, { type: 'somme', champ: 'quantite', libelle: 'Articles vendus : {n}' }] },
      { type: 'barres', titre: 'Clients distincts par catégorie', sousTitre: 'Un client achète dans plusieurs catégories : barres (pas de parts d’un total)',
        dimension: { champ: 'categorie' }, mesure: { type: 'distinct', champ: 'client' }, infobulle: MESURES_VENTES },
      { type: 'sankey', titre: 'Région → Canal → Tranche de montant', large: true, niveaux: [
        { champ: 'region' }, { champ: 'canal' },
        { champ: 'montant', classes: [[0, 49, '< 50 €'], [50, 199, '50 – 199 €'], [200, 999, '200 – 999 €'], [1000, null, '1 000 € et +']], couleur: '#90a4ae' }] },
    ],
  };

  // ── Jeu C : indicateurs communaux mensuels fictifs (valeurs NÉGATIVES, séries dans le temps) ─────────────────────
  // 24 mois × 9 communes : naissances, décès, arrivées, départs, soldes (souvent négatifs), chômage, revenu médian.
  // [commune, région, population (milliers), latitude, longitude (approximatives, pour la carte)]
  var COMMUNES = [['Arlon', 'Wallonie', 30, 49.683, 5.816], ['Namur', 'Wallonie', 110, 50.467, 4.867], ['Mons', 'Wallonie', 95, 50.454, 3.952],
    ['Liège', 'Wallonie', 195, 50.633, 5.567], ['Anvers', 'Flandre', 530, 51.219, 4.402], ['Gand', 'Flandre', 265, 51.054, 3.717],
    ['Louvain', 'Flandre', 102, 50.879, 4.701], ['Bruxelles', 'Bruxelles', 190, 50.847, 4.357], ['Ixelles', 'Bruxelles', 87, 50.833, 4.367]];
  var indic = [];
  COMMUNES.forEach(function (c) {
    var pop = c[2] * 1000, tendance = (alea() - 0.55) * 0.004, chom0 = c[1] === 'Wallonie' ? 11 : c[1] === 'Bruxelles' ? 13 : 5.5, rev0 = c[1] === 'Flandre' ? 2650 : c[1] === 'Bruxelles' ? 2250 : 2350;
    for (var m = 0; m < 24; m++) {
      var mois = (2025 + Math.floor(m / 12)) + '-' + String(m % 12 + 1).padStart(2, '0'), saison = Math.sin((m % 12) / 12 * 2 * Math.PI);
      var nais = Math.round(pop / 1000 * (0.85 + 0.12 * saison + alea() * 0.15)), dec = Math.round(pop / 1000 * (0.82 - 0.15 * saison + alea() * 0.2));
      var arr = Math.round(pop / 1000 * (1.2 + alea() * 0.6)), dep = Math.round(pop / 1000 * (1.2 + alea() * 0.6) * (1 - tendance * 60));
      var chom = Math.round((chom0 + 1.2 * Math.cos(m / 24 * 2 * Math.PI) + (alea() - 0.5) * 1.5) * 10) / 10;
      indic.push({ mois: mois, commune: c[0], region: c[1], lat: c[3], lon: c[4], population: pop, naissances: nais, deces: dec, solde_naturel: nais - dec,
        arrivees: arr, departs: dep, solde_migratoire: arr - dep, chomage_pct: chom,
        revenu_median: Math.round(rev0 - chom * 25 + (alea() - 0.5) * 300) });
      pop += nais - dec + arr - dep;
    }
  });
  // Bleu moyen pour la Flandre : lisible sur fond clair ET sombre (le bleu nuit de la palette se perd en thème sombre).
  var REGIONS_C = { Bruxelles: { libelle: 'Bruxelles', couleur: '#f9a825' }, Flandre: { libelle: 'Flandre', couleur: '#1e88e5' }, Wallonie: { libelle: 'Wallonie', couleur: '#c62828' } };
  var C = {
    id: 'C', nom: 'C — indicateurs mensuels fictifs', description: 'Séries dans le temps et soldes négatifs : barres divergentes, lignes, aires, barres + ligne, nuage de points, heatmap, bulles, cartes.',
    lignes: indic,
    kpis: [
      { libelle: 'Naissances', mesure: { type: 'somme', champ: 'naissances' }, format: 'entier' },
      { libelle: 'Décès', mesure: { type: 'somme', champ: 'deces' }, format: 'entier' },
      { libelle: 'Solde naturel', mesure: { type: 'somme', champ: 'solde_naturel' }, format: 'entier', couleur: '#00897b' },
      { libelle: 'Solde migratoire', mesure: { type: 'somme', champ: 'solde_migratoire' }, format: 'entier', couleur: '#c62828' },
      { libelle: 'Chômage moyen', mesure: { type: 'moyenne', champ: 'chomage_pct' }, decimales: 1, suffixe: ' %' },
      { libelle: 'Revenu médian', mesure: { type: 'mediane', champ: 'revenu_median' }, format: 'euros' },
    ],
    tuiles: [
      { type: 'barres', titre: 'Solde migratoire par commune', sousTitre: 'Arrivées − départs sur 24 mois : barres divergentes (axe zéro)',
        dimension: { champ: 'commune' }, mesure: { type: 'somme', champ: 'solde_migratoire' }, format: 'entier',
        detail: { type: 'lignes', titre: 'mois par mois', dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'solde_migratoire' } } },
      { type: 'barres', titre: 'Solde naturel par mois', sousTitre: 'Naissances − décès, toutes communes', couleur: '#00897b',
        dimension: { champ: 'mois', ordre: 'cle' }, mesure: { type: 'somme', champ: 'solde_naturel' }, format: 'entier' },
      { type: 'lignes', titre: 'Taux de chômage moyen par mois', sousTitre: 'Une courbe par région', large: true,
        dimension: { champ: 'mois' }, series: { champ: 'region', valeurs: REGIONS_C }, mesure: { type: 'moyenne', champ: 'chomage_pct' }, format: 'decimal' },
      { type: 'aires', titre: 'Naissances par mois', sousTitre: 'Aires empilées par région (des naissances s’additionnent)', large: true,
        dimension: { champ: 'mois' }, series: { champ: 'region', valeurs: REGIONS_C }, mesure: { type: 'somme', champ: 'naissances' }, format: 'entier' },
      { type: 'combine', titre: 'Naissances et chômage', sousTitre: 'Barres : naissances (axe de gauche) · ligne : chômage moyen en % (axe de droite)', large: true,
        dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'naissances' }, libelleBarres: 'Naissances', format: 'entier',
        mesureLigne: { type: 'moyenne', champ: 'chomage_pct' }, libelleLigne: 'Chômage moyen (%)', formatLigne: 'decimal', couleurLigne: '#c62828' },
      { type: 'aires', titre: 'Solde migratoire mensuel', sousTitre: 'Aire simple : les mois négatifs passent sous l’axe zéro', couleur: '#6a1b9a',
        dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'solde_migratoire' }, format: 'entier' },
      { type: 'nuage', titre: 'Chômage et revenu médian', sousTitre: 'Un point par commune et par mois, couleur = région',
        x: { champ: 'revenu_median', libelle: 'Revenu médian (€)' }, y: { champ: 'chomage_pct', libelle: 'Chômage (%)' },
        dimension: { champ: 'region', couleurs: { Bruxelles: '#f9a825', Flandre: '#1e88e5', Wallonie: '#c62828' } }, format: 'entier' },
      { type: 'heatmap', titre: 'Chômage par commune et par mois', sousTitre: 'Taux moyen (%) : plus la case est foncée, plus le chômage est élevé', large: true,
        dimension: { champ: 'commune' }, colonnes: { champ: 'mois' }, mesure: { type: 'moyenne', champ: 'chomage_pct' }, format: 'decimal', palette: 'chaude' },
      { type: 'bulles', titre: 'Communes : chômage, revenu et naissances', sousTitre: 'Une bulle par commune (moyennes sur 24 mois) ; surface = naissances ; cliquer : mois par mois',
        regrouper: true, dimension: { champ: 'commune' }, x: { champ: 'chomage_pct', libelle: 'Chômage (%)' }, y: { champ: 'revenu_median', libelle: 'Revenu médian (€)' },
        mesure: { type: 'somme', champ: 'naissances' }, format: 'entier',
        detail: { type: 'lignes', titre: 'mois par mois', dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'naissances' } } },
      { type: 'carte', titre: 'Naissances par commune', sousTitre: 'Bulles placées par latitude / longitude ; surface = naissances sur 24 mois',
        fond: 'belgique', lat: { champ: 'lat' }, lon: { champ: 'lon' }, cadrage: 'fond', dimension: { champ: 'commune' },
        mesure: { type: 'somme', champ: 'naissances' }, format: 'entier',
        detail: { type: 'lignes', titre: 'mois par mois', dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'naissances' } } },
      { type: 'carte', titre: 'Chômage moyen par région', sousTitre: 'Régions colorées selon le taux moyen (%)',
        fond: 'belgique', cleFond: 'region', dimension: { champ: 'region' }, mesure: { type: 'moyenne', champ: 'chomage_pct' }, format: 'decimal' },
    ],
  };

  // ── Jeu D : indicateurs par pays et par année (FICTIFS, ordres de grandeur plausibles) ─────────────────────────
  // Fait pour la carte (codes ISO3 du fond « monde », capitales en latitude / longitude), les bulles (PIB, espérance de vie,
  // population) et la heatmap (continent ou pays × année). 45 pays × 10 années (2016 – 2025) = 450 lignes.
  // [iso3, pays, continent, capitale, lat, lon, population 2016 (millions), PIB / hab. 2016 (€), espérance de vie, internet (%), urbain (%), CO₂ / hab. (t)]
  var PAYS_D = [
    ['BEL', 'Belgique', 'Europe', 'Bruxelles', 50.85, 4.35, 11.3, 40000, 81.5, 85, 98, 8.0],
    ['FRA', 'France', 'Europe', 'Paris', 48.86, 2.35, 66.7, 37000, 82.5, 80, 80, 4.6],
    ['DEU', 'Allemagne', 'Europe', 'Berlin', 52.52, 13.40, 82.5, 41000, 81.0, 88, 77, 9.0],
    ['NLD', 'Pays-Bas', 'Europe', 'Amsterdam', 52.37, 4.90, 17.0, 45000, 81.7, 90, 91, 9.2],
    ['ESP', 'Espagne', 'Europe', 'Madrid', 40.42, -3.70, 46.5, 27000, 83.3, 80, 80, 5.3],
    ['ITA', 'Italie', 'Europe', 'Rome', 41.90, 12.50, 60.6, 30000, 83.0, 70, 70, 5.6],
    ['POL', 'Pologne', 'Europe', 'Varsovie', 52.23, 21.01, 38.0, 12000, 77.5, 73, 60, 8.0],
    ['SWE', 'Suède', 'Europe', 'Stockholm', 59.33, 18.07, 10.0, 48000, 82.3, 92, 87, 4.0],
    ['ROU', 'Roumanie', 'Europe', 'Bucarest', 44.43, 26.10, 19.7, 9000, 75.3, 60, 54, 3.8],
    ['GBR', 'Royaume-Uni', 'Europe', 'Londres', 51.51, -0.13, 65.6, 38000, 81.2, 92, 83, 5.6],
    ['NOR', 'Norvège', 'Europe', 'Oslo', 59.91, 10.75, 5.2, 66000, 82.5, 96, 82, 7.5],
    ['UKR', 'Ukraine', 'Europe', 'Kiev', 50.45, 30.52, 42.4, 2200, 71.5, 53, 69, 4.5],
    ['MAR', 'Maroc', 'Afrique', 'Rabat', 34.02, -6.84, 35.0, 2800, 76.0, 58, 61, 1.8],
    ['DZA', 'Algérie', 'Afrique', 'Alger', 36.75, 3.06, 40.6, 3800, 76.0, 43, 71, 3.7],
    ['EGY', 'Égypte', 'Afrique', 'Le Caire', 30.04, 31.24, 94.0, 3000, 71.5, 41, 43, 2.4],
    ['NGA', 'Nigeria', 'Afrique', 'Abuja', 9.08, 7.40, 185.0, 2000, 54.0, 25, 49, 0.6],
    ['SEN', 'Sénégal', 'Afrique', 'Dakar', 14.72, -17.47, 15.0, 1300, 67.0, 26, 46, 0.6],
    ['ETH', 'Éthiopie', 'Afrique', 'Addis-Abeba', 9.03, 38.74, 103.0, 700, 65.0, 15, 20, 0.15],
    ['KEN', 'Kenya', 'Afrique', 'Nairobi', -1.29, 36.82, 48.0, 1400, 65.0, 17, 26, 0.35],
    ['COD', 'RD Congo', 'Afrique', 'Kinshasa', -4.32, 15.31, 79.0, 450, 60.0, 6, 43, 0.05],
    ['ZAF', 'Afrique du Sud', 'Afrique', 'Pretoria', -25.75, 28.19, 56.0, 5500, 63.0, 54, 65, 8.0],
    ['CHN', 'Chine', 'Asie', 'Pékin', 39.90, 116.40, 1380.0, 7500, 76.3, 53, 57, 7.2],
    ['IND', 'Inde', 'Asie', 'New Delhi', 28.61, 77.21, 1325.0, 1600, 68.6, 22, 33, 1.7],
    ['JPN', 'Japon', 'Asie', 'Tokyo', 35.68, 139.69, 127.0, 35000, 84.0, 92, 91, 9.0],
    ['KOR', 'Corée du Sud', 'Asie', 'Séoul', 37.57, 126.98, 51.0, 27000, 82.4, 93, 81, 12.0],
    ['IDN', 'Indonésie', 'Asie', 'Jakarta', -6.21, 106.85, 261.0, 3300, 71.0, 25, 54, 2.0],
    ['VNM', 'Viêt Nam', 'Asie', 'Hanoï', 21.03, 105.85, 93.0, 2100, 75.0, 53, 34, 2.1],
    ['THA', 'Thaïlande', 'Asie', 'Bangkok', 13.76, 100.50, 68.9, 5500, 76.5, 48, 50, 3.7],
    ['BGD', 'Bangladesh', 'Asie', 'Dacca', 23.81, 90.41, 161.0, 1300, 72.0, 18, 36, 0.5],
    ['PAK', 'Pakistan', 'Asie', 'Islamabad', 33.68, 73.05, 203.0, 1300, 66.5, 15, 36, 0.9],
    ['SAU', 'Arabie saoudite', 'Asie', 'Riyad', 24.71, 46.68, 32.0, 19000, 74.5, 74, 83, 18.0],
    ['TUR', 'Turquie', 'Asie', 'Ankara', 39.93, 32.86, 79.8, 9800, 77.0, 58, 74, 4.8],
    ['USA', 'États-Unis', 'Amériques', 'Washington', 38.90, -77.04, 323.0, 52000, 78.7, 85, 82, 15.5],
    ['CAN', 'Canada', 'Amériques', 'Ottawa', 45.42, -75.70, 36.3, 38000, 82.0, 91, 81, 15.0],
    ['MEX', 'Mexique', 'Amériques', 'Mexico', 19.43, -99.13, 123.0, 8000, 75.0, 60, 80, 3.9],
    ['CUB', 'Cuba', 'Amériques', 'La Havane', 23.11, -82.37, 11.4, 7000, 78.5, 40, 77, 2.1],
    ['COL', 'Colombie', 'Amériques', 'Bogota', 4.71, -74.07, 48.2, 5400, 76.8, 58, 80, 1.8],
    ['PER', 'Pérou', 'Amériques', 'Lima', -12.05, -77.04, 31.0, 5500, 76.0, 46, 78, 1.8],
    ['BRA', 'Brésil', 'Amériques', 'Brasília', -15.79, -47.88, 206.0, 7800, 75.3, 60, 86, 2.2],
    ['CHL', 'Chili', 'Amériques', 'Santiago', -33.45, -70.67, 18.0, 12500, 80.0, 75, 87, 4.6],
    ['ARG', 'Argentine', 'Amériques', 'Buenos Aires', -34.60, -58.38, 43.6, 11500, 76.6, 71, 92, 4.2],
    ['AUS', 'Australie', 'Océanie', 'Canberra', -35.28, 149.13, 24.2, 46000, 82.5, 87, 86, 16.5],
    ['NZL', 'Nouvelle-Zélande', 'Océanie', 'Wellington', -41.29, 174.78, 4.7, 36000, 82.0, 88, 86, 7.0],
    ['PNG', 'Papouasie-Nouvelle-Guinée', 'Océanie', 'Port Moresby', -9.44, 147.18, 8.1, 2300, 64.0, 10, 13, 0.8],
    ['FJI', 'Fidji', 'Océanie', 'Suva', -18.14, 178.44, 0.9, 4500, 67.5, 45, 55, 1.3],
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
  var NIVEAUX = { champ: 'niveau_revenu', libelles: { faible: 'Revenu faible', intermediaire: 'Revenu intermédiaire', eleve: 'Revenu élevé' }, ordre: ['faible', 'intermediaire', 'eleve'] };
  var EN_2025 = { champ: 'annee', valeur: '2025' };
  var D = {
    id: 'D', nom: 'D — indicateurs par pays (fictifs)',
    description: '45 pays × 10 années (2016 – 2025) : codes ISO3 et capitales (latitude / longitude) pour les cartes, PIB, espérance de vie et population pour les bulles, années pour les heatmaps. Valeurs fictives (ordres de grandeur plausibles).',
    lignes: pays,
    kpis: [
      { libelle: 'Pays', mesure: { type: 'distinct', champ: 'iso3' } },
      { libelle: 'Années', mesure: { type: 'distinct', champ: 'annee' } },
      { libelle: 'Espérance de vie moyenne', mesure: { type: 'moyenne', champ: 'esperance_vie' }, decimales: 1, suffixe: ' ans' },
      { libelle: 'PIB / hab. médian', mesure: { type: 'mediane', champ: 'pib_hab' }, format: 'euros' },
      { libelle: 'Accès à internet (moyenne)', mesure: { type: 'moyenne', champ: 'internet_pct' }, decimales: 0, suffixe: ' %', couleur: '#00897b' },
    ],
    tuiles: [
      { type: 'carte', titre: 'Espérance de vie', sousTitre: 'Moyenne 2016 – 2025 par pays ; cliquer un pays : année par année', large: true,
        fond: 'monde', cleFond: 'iso3', dimension: { champ: 'iso3', libelles: {} }, mesure: { type: 'moyenne', champ: 'esperance_vie', unite: 'ans' }, format: 'decimal',
        palette: 'verts', infobulle: [{ type: 'moyenne', champ: 'pib_hab', decimales: 0, libelle: 'PIB / hab. moyen : {n} €' }],
        detail: { type: 'lignes', titre: 'année par année', dimension: { champ: 'annee' }, mesure: { type: 'moyenne', champ: 'esperance_vie' } } },
      { type: 'bulles', titre: 'Richesse et santé en 2025', sousTitre: 'Un pays par bulle ; surface = population ; couleur = continent',
        filtre: EN_2025, x: { champ: 'pib_hab', libelle: 'PIB par habitant (€)' }, y: { champ: 'esperance_vie', libelle: 'Espérance de vie (ans)' },
        taille: { champ: 'population_m', libelle: 'population (millions)' }, dimension: { champ: 'continent', couleurs: CONTINENTS }, format: 'entier' },
      { type: 'bulles', titre: 'Continents en 2025', sousTitre: 'Moyennes des pays ; surface = population totale ; cliquer : les pays du continent',
        filtre: EN_2025, regrouper: true, dimension: { champ: 'continent', couleurs: CONTINENTS },
        x: { champ: 'internet_pct', libelle: 'Accès à internet (%)' }, y: { champ: 'esperance_vie', libelle: 'Espérance de vie (ans)' },
        mesure: { type: 'somme', champ: 'population_m', unite: 'millions' }, libelleTaille: 'population (millions)', format: 'entier',
        detail: { type: 'barres', titre: 'population par pays (millions)', dimension: { champ: 'pays' }, mesure: { type: 'somme', champ: 'population_m' } } },
      { type: 'heatmap', titre: 'Accès à internet par continent et par année', sousTitre: 'Part moyenne de la population (%) ; cliquer une case : les pays',
        dimension: { champ: 'continent', ordre: ['Europe', 'Amériques', 'Océanie', 'Asie', 'Afrique'] }, colonnes: { champ: 'annee' },
        mesure: { type: 'moyenne', champ: 'internet_pct' }, format: 'entier', palette: 'bleus',
        detail: { type: 'barres', titre: 'par pays', dimension: { champ: 'pays' }, mesure: { type: 'moyenne', champ: 'internet_pct' } } },
      { type: 'heatmap', titre: 'CO₂ par habitant : les 15 premiers pays', sousTitre: 'Tonnes par habitant et par année (le recul de 2020 se voit dans chaque ligne)', large: true,
        dimension: { champ: 'pays', top: 15, autres: false }, colonnes: { champ: 'annee' }, mesure: { type: 'moyenne', champ: 'co2_hab' }, format: 'decimal', palette: 'chaude' },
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
        mesure: { type: 'moyenne', champ: 'esperance_vie' }, format: 'decimal' },
    ],
  };
  // Carte : les pays sont reliés par leur code ISO3, mais affichés par leur nom.
  PAYS_D.forEach(function (c) { D.tuiles[0].dimension.libelles[c[0]] = c[1]; });

  root.DemoDonnees = { jeux: [A, B, C, D] };
})(typeof window !== 'undefined' ? window : globalThis);
