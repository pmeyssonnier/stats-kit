/* demo/js/donnees-demo.js — les deux jeux de données FICTIFS de la démonstration et leurs tuiles (format JSON de js/spec.js).
 * Fabriqués ici par un générateur pseudo-aléatoire à GRAINE FIXE : la page est identique à chaque ouverture ; aucune donnée réelle, aucun fichier lu.
 *   A. une population (champs de type enquête : ménage, sexe, âge, nationalité, état civil) ;
 *   B. des ventes (champs sans rapport : preuve que StatsKit n'est lié à aucun métier).
 * Script CLASSIQUE ; expose window.DemoDonnees = { jeux: [A, B] } ; un jeu = { id, nom, description, lignes, kpis, tuiles }.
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

  root.DemoDonnees = { jeux: [A, B, C] };
})(typeof window !== 'undefined' ? window : globalThis);
