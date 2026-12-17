/*
 * tests/demo-calculs.test.js — calculs PURS de la démonstration, sous Node (sans navigateur, quelques millisecondes) :
 *   js/spec.js (DemoSpec : validation des tuiles (KPI compris), sélecteurs et colonnes dérivées ; conversion vers StatsKit ; dates),
 *   js/auto.js (DemoAuto : genre des colonnes, tranches, tuiles proposées) et StatsKit.lireDate ;
 *   js/pays.js (DemoPays : référentiel des pays), dictionnaire du jeu et colonnes dérivées (tranches, pays), propositions (js/dictionnaire.js).
 * Les scripts de la démo sont des scripts classiques : chargés ici sur globalThis, comme dans la page sur window.
 */
const { A, bilan } = require('./_harness');
const { StatsKit: SK } = require('../src/stats-kit.js');
globalThis.StatsKit = SK;
require('../demo/js/pays.js'); require('../demo/js/spec.js'); require('../demo/js/auto.js'); require('../demo/js/donnees-demo.js');
require('../demo/js/derivees.js'); require('../demo/js/dictionnaire.js');
const S = globalThis.DemoSpec, Au = globalThis.DemoAuto, J = globalThis.DemoDonnees.jeux;
const iso = d => (d ? d.toISOString().slice(0, 10) : d);

// ── StatsKit.lireDate ──
A(iso(SK.lireDate('2026-12-09')) === '2026-12-09' && iso(SK.lireDate('09/12/2026')) === '2026-12-09' && iso(SK.lireDate('9.12.2026')) === '2026-12-09',
  'lireDate : AAAA-MM-JJ, JJ/MM/AAAA, J.MM.AAAA');
A(iso(SK.lireDate('2026-02')) === '2026-02-01' && iso(SK.lireDate('2026-02', true)) === '2026-02-28' && iso(SK.lireDate(2026)) === '2026-01-01'
  && iso(SK.lireDate('2026', true)) === '2026-12-31',
  'lireDate : mois et année → premier jour, ou dernier avec fin');
A(iso(SK.lireDate(46000)) === '2025-12-09', 'lireDate : numéro de série Excel (46000 = 2025-12-09)');
A(['2026-02-30', '31/04/2026', '2026-13', 'demain', '', null, NaN, 12].every(v => SK.lireDate(v) === null), 'lireDate : dates impossibles et textes → null');
A(iso(SK.lireDate('2026-03-04T15:30:00')) === '2026-03-04', 'lireDate : heure ignorée');

// ── DemoSpec : registre et formats ──
A(S.TYPES.join() === Object.keys(SK.types).join(), 'DemoSpec.TYPES = types du registre de StatsKit, dans le même ordre');
A(typeof S.format('euros') === 'function' && S.format('inconnu') === null && S.format('toString') === null,
  'format : nom connu → fonction ; inconnu ou hérité (toString) → null');

// ── DemoSpec : validation d'une tuile ──
const cols = ['region', 'mois', 'ca', 'sexe'];
const tuile = { type: 'barres', titre: 'CA', dimension: { champ: 'region' }, mesure: { type: 'somme', champ: 'ca' } };
A(S.erreurs(tuile, cols).length === 0 && S.valide(tuile, cols), 'tuile valide : aucune erreur');
A(/absente/.test(S.erreurs({ type: 'barres', titre: 't', dimension: { champ: 'regoin' } }, cols)[0]), 'colonne absente signalée');
A(/Type inconnu/.test(S.erreurs({ type: 'camembert' }, cols)[0]), 'type inconnu signalé (liste des types)');
A(S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, positionLibelle: 'dessous' }, cols).length === 0
  && S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, positionLibelle: 'gauche' }, cols).some(e => /positionLibelle/.test(e)),
  'KPI : positionLibelle « dessus » / « dessous » accepté, autre valeur refusée');
A(S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, chiffreEnCouleur: true }, cols).length === 0
  && S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, chiffreEnCouleur: 'oui' }, cols).some(e => /chiffreEnCouleur/.test(e)),
  'KPI : chiffreEnCouleur booléen accepté, autre valeur refusée');
A(S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, tendance: { dimension: { champ: 'region' }, cumul: true } }, cols).length === 0
  && S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, tendance: { dimension: { champ: 'regoin' } } }, cols).some(e => /absente/.test(e))
  && S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, dimension: { champ: 'region' }, tendance: { dimension: { champ: 'region' } } }, cols).some(e => /chiffre seul/.test(e)),
  'KPI : tendance valide ; colonne absente et KPI à plusieurs chiffres refusés');
A(S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, tendance: { dimension: { champ: 'region' }, forme: 'barres', etiquette: 'Par région' } }, cols).length === 0
  && S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, tendance: { dimension: { champ: 'region' }, forme: 'camembert' } }, cols).some(e => /forme/.test(e))
  && S.erreurs({ type: 'kpi', titre: 't', mesure: { type: 'compte' }, tendance: { dimension: { champ: 'region' }, etiquette: 3 } }, cols).some(e => /etiquette/.test(e)),
  'KPI : mini-barres valides ; forme inconnue et étiquette non textuelle refusées');
A(S.erreurs({ type: 'donut', titre: 't', dimension: { champ: 'region' }, orientation: 'verticale' }, cols).some(e => /orientation/.test(e)),
  'orientation refusée hors des barres et de l’histogramme');
A(S.erreurs({ type: 'barres', titre: 't', dimension: { champ: 'region' }, mesure: { type: 'moyenne' } }, cols).length > 0, 'mesure sans sa colonne refusée');
A(S.erreurs({ type: 'gantt', titre: 'g', dimension: { champ: 'region' }, debut: { champ: 'mois' } }, cols).length > 0, 'Gantt sans colonne de fin refusé');
A(S.erreurs(tuile).length === 0 && S.erreurs({ type: 'barres', titre: 't', dimension: { champ: 'nimporte' } }).length === 0,
  'sans liste de colonnes : pas de contrôle des colonnes');

// ── DemoSpec : tuiles KPI (un chiffre, un par valeur, plusieurs mesures), ancien format, sélecteurs ──
A(S.erreurs({ type: 'kpi', titre: 'Lignes', mesure: { type: 'compte' } }, cols).length === 0
  && S.valide({ type: 'kpi', titre: 'CA', mesure: { type: 'somme', champ: 'ca' }, dimension: { champ: 'region', top: 3 } }, cols)
  && S.valide({ type: 'kpi', titre: '% Nord', mesure: { type: 'part', champ: 'region', valeur: 'Nord' }, suffixe: ' %', decimales: 0 }, cols),
    'KPI valides : un chiffre, un par valeur (dimension), une part');
A(/champ/.test(S.erreurs({ type: 'kpi', titre: 'k', mesure: { type: 'moyenne' } }, cols)[0])
  && /mesure manque/.test(S.erreurs({ type: 'kpi', titre: 'k' }, cols)[0])
  && /absente/.test(S.erreurs({ type: 'kpi', titre: 'k', mesure: { type: 'compte' }, dimension: { champ: 'regoin' } }, cols)[0])
  && S.erreurs({ type: 'kpi', titre: 'k', mesure: { type: 'compte' }, decimales: 9 }, cols).length === 1,
    'KPI refusés : mesure sans colonne, sans mesure, dimension absente, décimales hors de 0–6');
const multi = { type: 'kpi', titre: 'Paniers',
  mesures: [{ libelle: 'Min', mesure: { type: 'min', champ: 'ca' }, format: 'euros' },
    { libelle: 'Max', mesure: { type: 'max', champ: 'ca' }, couleur: '#c62828', decimales: 0 }] };
A(S.valide(multi, cols), 'KPI à plusieurs mesures valide');
const errMulti = [
  Object.assign({}, multi, { mesures: [] }), Object.assign({}, multi, { dimension: { champ: 'region' } }),
    Object.assign({}, multi, { mesure: { type: 'compte' } }),
  Object.assign({}, multi, { mesures: [{ mesure: { type: 'compte' } }] }), Object.assign({}, multi, { mesures: [{ libelle: 'x', mesure: { type: 'somme' } }] }),
  Object.assign({}, multi, { mesures: [{ libelle: 'x', mesure: { type: 'compte' }, format: 'dollars' }] }),
    Object.assign({}, multi, { mesures: [{ libelle: 'x', mesure: { type: 'compte' }, couleur: 'pas une couleur' }] }),
].map(t => S.erreurs(t, cols).length);
A(errMulti.every(n => n > 0),
  'KPI à plusieurs mesures refusés : liste vide, avec dimension, avec « mesure », sans libellé, mesure sans colonne, format inconnu, couleur illisible → ' + errMulti);
const conv = S.versConfig(multi);
A(typeof conv.mesures[0].format === 'function' && conv.mesures[0].format(1234) !== '1234' && conv.mesures[1].format === undefined
  && multi.mesures[0].format === 'euros',
  'versConfig : format de chaque indicateur converti (sans toucher la tuile JSON)');
// Ancien format (liste « kpis » à part, jusqu'à la 0.6.0) : les KPI deviennent des tuiles « kpi » en tête, dans leur ordre
const ancien = { kpis: [{ libelle: 'Lignes', mesure: { type: 'compte' } },
  { libelle: 'CA', mesure: { type: 'somme', champ: 'ca' }, format: 'euros' }], tuiles: [tuile], selecteurs: [] };
const mig = S.migrer(ancien);
A(!('kpis' in mig) && mig.tuiles.length === 3 && mig.tuiles[0].type === 'kpi' && mig.tuiles[0].titre === 'Lignes' && !('libelle' in mig.tuiles[0])
  && mig.tuiles[1].format === 'euros'
  && mig.tuiles[2] === tuile && Array.isArray(mig.selecteurs) && mig.tuiles.every(t => S.valide(t, cols)) && ancien.kpis.length === 2,
  'migrer : anciens KPI → tuiles « kpi » en tête (libelle → titre), tuiles et sélecteurs gardés, original intact');
A(S.migrer({ tuiles: [tuile] }).tuiles[0] === tuile && S.migrer(undefined) === undefined, 'migrer : configuration sans « kpis » rendue telle quelle');
A(S.erreursSelecteur({ champ: 'region', valeurs: ['Nord'] }, cols).length === 0
  && S.erreursSelecteur({ niveaux: ['region', 'mois'], chemins: [['Nord'], ['Sud', '2025-01']] }, cols).length === 0,
  'sélecteurs valides : une colonne, ou une hiérarchie avec ses chemins');
A(S.erreursSelecteur({ niveaux: ['region'] }, cols).length === 1 && S.erreursSelecteur({ champ: 'region', portee: 'tout' }, cols).length === 1
  && S.erreursSelecteur({ niveaux: ['region', 'mois'], champ: 'sexe' }, cols).length === 1 && S.erreursSelecteur({ champ: 'pays' }, cols).length === 1,
  'sélecteurs refusés : hiérarchie d’un niveau, portée inconnue, niveaux + champ, colonne absente');

// ── DemoSpec : conversion vers StatsKit ──
const conf = S.versConfig({ type: 'barres', titre: 't', dimension: { champ: 'region' }, palette: 'vive', format: 'euros' });
A(conf.palette === 'vive' && conf.imposerPalette === true && typeof conf.format === 'function', 'versConfig : palette nommée imposée, format → fonction');
A(S.versConfig({ type: 'barres', titre: 't', dimension: { champ: 'region' }, palette: 'vive', imposerPalette: false }).imposerPalette === false,
  'versConfig : imposerPalette: false respecté');
const tuileAvant = JSON.stringify(tuile); S.versConfig(tuile);
A(JSON.stringify(tuile) === tuileAvant, 'versConfig ne modifie pas la tuile JSON');

// ── DemoSpec : colonnes dérivées ──
A(JSON.stringify(S.partiesDate('2025-05')) === '{"a":2025,"m":5}' && JSON.stringify(S.partiesDate('15/11/2025')) === '{"a":2025,"m":11}'
  && JSON.stringify(S.partiesDate('2025 T3')) === '{"a":2025,"t":3}' && JSON.stringify(S.partiesDate('2025-S2')) === '{"a":2025,"s":2}'
    && JSON.stringify(S.partiesDate(2025)) === '{"a":2025}',
  'partiesDate : mois, date, trimestre, semestre, année');
A(S.partiesDate('2025-13') === null && S.partiesDate('31/13/2025') === null && S.partiesDate('abc') === null && S.partiesDate(12.5) === null,
  'partiesDate : illisible → null');
A(S.deriver('annee', '2025-05') === 2025 && S.deriver('trimestre', '2025-05') === '2025 T2' && S.deriver('semestre', '2025-05') === '2025 S1'
  && S.deriver('mois', '2025-05') === 5,
  'deriver : année, trimestre, semestre, mois d’un mois « 2025-05 »');
A(S.deriver('semestre', '2025 T3') === '2025 S2' && S.deriver('trimestre', 2025) === '' && S.deriver('annee', '') === '',
  'deriver : semestre d’un trimestre ; information absente → vide');
const ttd = { nom: 'time_to_do', source: 'date_statut', calcul: 'jours', debut: 'periode_debut' };
A(S.deriver('jours', '15/03/2026', ttd, { periode_debut: '2026-03-01' }) === 14 && S.deriver('jours', '2026-03-01', ttd, { periode_debut: '01/03/2026' }) === 0
  && S.deriver('jours', 46100, ttd, { periode_debut: '2026-01-01' }) === 77,
  'deriver jours (time to do) : 14 jours, 0 le même jour, date Excel (numéro de série) lue');
A(S.deriver('jours', '2026-02-15', ttd, { periode_debut: '2026-03-01' }) === '' && S.deriver('jours', '2026-03', ttd, { periode_debut: '2026-03-01' }) === ''
  && S.deriver('jours', '', ttd, { periode_debut: '2026-03-01' }) === '' && S.deriver('jours', '2026-03-05', ttd, { periode_debut: '' }) === '',
  'deriver jours : fin avant le début, un mois (pas un jour), une date vide → cellule vide');
A(S.erreursDerivee(ttd, ['date_statut', 'periode_debut']).length === 0
  && S.erreursDerivee(Object.assign({}, ttd, { debut: undefined }), ['date_statut']).length === 1
  && S.erreursDerivee(Object.assign({}, ttd, { debut: 'date_statut' }), ['date_statut']).length === 1
  && S.erreursDerivee(ttd, ['date_statut']).length === 1
  && S.resumeDerivee(ttd) === 'time_to_do = jours de « periode_debut » à « date_statut »',
  'colonne dérivée jours : début obligatoire, autre que la source, existant ; résumé');
const kTtd = { type: 'kpi', titre: 'TTD', mesure: { type: 'moyenne', champ: 'j' }, decimales: 1, suffixe: ' j', sousTexte: 'médiane {mediane} · {n} ménages' };
const lTtd = [{ j: 2 }, { j: 3 }, { j: 10 }, { j: '' }];
A(S.erreurs(kTtd, ['j']).length === 0 && S.versConfig(kTtd).sousTexte(5, lTtd) === 'médiane 3 j · 3 ménages'
  && S.versConfig(Object.assign({}, kTtd, { sousTexte: '{min} à {max} · {lignes} lignes · {somme}' })).sousTexte(5, lTtd) === '2 j à 10 j · 4 lignes · 15 j'
  && S.versConfig(Object.assign({}, kTtd, { sousTexte: 'texte fixe' })).sousTexte === 'texte fixe',
  'KPI sousTexte : {mediane}, {n} (valeurs renseignées), {min}, {max}, {lignes}, {somme} au format du chiffre ; texte fixe tel quel');
A(S.erreurs(Object.assign({}, kTtd, { sousTexte: '{ecart}' }), ['j']).length === 1
  && S.erreurs({ type: 'kpi', titre: 'n', mesure: { type: 'compte' }, sousTexte: 'médiane {mediane}' }, []).length === 1
  && S.erreurs({ type: 'kpi', titre: 'n', mesure: { type: 'compte' }, sousTexte: '{lignes} lignes' }, []).length === 0
  && S.erreurs(Object.assign({}, kTtd, { sousTexte: 3 }), ['j']).length === 1,
  'KPI sousTexte : clé inconnue, statistique sans colonne, non-texte refusés ; {lignes} accepté sur un compte');
A(S.erreursDerivee({ nom: 'annee', source: 'mois', calcul: 'annee' }, cols).length === 0, 'colonne dérivée valide');
A(S.erreursDerivee({ nom: 'ca', source: 'mois', calcul: 'annee' }, cols).length === 1
  && S.erreursDerivee({ nom: 'x', source: 'date', calcul: 'annee' }, cols).length === 1
  && S.erreursDerivee({ nom: 'x', source: 'mois', calcul: 'jour' }, cols).length === 1
    && S.erreursDerivee({ nom: ' x', source: 'mois', calcul: 'annee' }, cols).length === 1,
  'colonne dérivée refusée : nom existant, source absente, calcul inconnu, espace en tête');
A(S.resumeDerivee({ nom: 'annee', source: 'mois', calcul: 'annee' }) === 'annee = année de « mois »', 'resumeDerivee : phrase lisible');

// ── DemoAuto : colonnes, tranches, tuiles proposées ──
const genres = Object.fromEntries(Au.colonnes(J[0].lignes).map(c => [c.nom, c.genre]));
A(genres.age === 'nombre' && genres.sexe === 'categorie', 'colonnes (jeu A) : âge numérique, sexe catégorie → ' + JSON.stringify(genres));
const petit = Au.colonnes([{ a: 'x', v: '' }, { a: 'x', v: '' }]);
A(petit.find(c => c.nom === 'v').genre === 'vide' && petit.find(c => c.nom === 'v').renseignes === 0, 'colonne sans valeur : genre « vide »');
const cl = Au.classesNombre(0, 97);
A(cl.length >= 4 && cl[0][0] === 0 && cl[cl.length - 1][1] === null && cl.every((c, k) => !k || c[0] === cl[k - 1][1] + 1),
  'classesNombre : tranches arrondies, contiguës, la dernière « et + » → ' + JSON.stringify(cl));
J.forEach(j => {
  const p = Au.proposer(j.lignes), c = Object.keys(j.lignes[0]);
  const refus = p.tuiles.flatMap(t => S.erreurs(t, c)), nk = p.tuiles.filter(t => t.type === 'kpi').length;
  const enTete = p.tuiles.slice(0, nk).every(t => t.type === 'kpi');
  A(!('kpis' in p) && nk > 0 && p.tuiles.length > nk && enTete && !refus.length,
    'proposer (jeu ' + j.id + ') : ' + nk + ' KPI en tête, ' + (p.tuiles.length - nk) + ' graphiques, tous valides'
      + (refus.length ? ' → ' + refus.join(' | ') : ''));
});
A(Au.proposer([]).tuiles.length === 0, 'proposer sans ligne : aucune tuile');

// ── DemoPays : référentiel ISO3 / ISO2 / nom → pays, sous-continent (ONU adapté), continent ──
const P = globalThis.DemoPays, pa = v => { const x = P.chercher(v); return x ? [x.iso3, x.nom, x.sousContinent, x.continent].join('/') : null; };
A(pa('FRA') === 'FRA/France/Europe de l\'Ouest/Europe' && pa('fr') === 'FRA/France/Europe de l\'Ouest/Europe'
  && pa('france') === 'FRA/France/Europe de l\'Ouest/Europe' && pa('Germany') === 'DEU/Allemagne/Europe de l\'Ouest/Europe',
  'chercher : ISO3, ISO2 (minuscules), nom français sans majuscule, nom anglais → ' + pa('FRA'));
const sc = v => (P.chercher(v) || {}).sousContinent;
A(sc('MEX') === 'Amérique centrale' && sc('USA') === 'Amérique du Nord' && sc('BRA') === 'Amérique du Sud' && sc('CUB') === 'Caraïbes'
  && sc('LBN') === 'Proche-Orient' && sc('SAU') === 'Moyen-Orient'
  && sc('IRN') === 'Moyen-Orient' && sc('GEO') === 'Caucase' && sc('CYP') === 'Europe du Sud' && sc('EGY') === 'Afrique du Nord'
    && sc('JPN') === 'Asie de l\'Est',
  'sous-continents : Amérique du Nord / centrale / du Sud, Caraïbes, Proche-Orient, Moyen-Orient (Iran compris), Caucase, Chypre en Europe du Sud');
A(P.SOUS_CONTINENTS.length === 25 && P.SOUS_CONTINENTS.every(x => P.CONTINENTS.includes(x.continent)) && P.nombre > 240,
  'référentiel : 25 sous-continents rattachés à un continent, ' + P.nombre + ' pays');
A(pa('KOS') === pa('XKX') && pa('XKX') !== null && P.chercher('ZZZ') === null && P.chercher('') === null && P.chercher('FRA', 'iso2') === null,
  'alias (KOS → Kosovo), code inconnu ou genre imposé → null');
A(P.reconnaitre(['BEL', 'FRA', 'DEU', 'XXX', 'BEL']) === null && P.reconnaitre(J[3].lignes.map(l => l.iso3)) === 'iso3'
  && P.reconnaitre(J[3].lignes.map(l => l.pays)) === 'nom'
  && P.reconnaitre(['BE', 'FR', 'DE']) === 'iso2' && P.reconnaitre(['Nord', 'Sud', 'Est']) === null && P.reconnaitre(['BEL', 'FRA']) === null,
  'reconnaitre : ISO3, noms, ISO2 (90 % des valeurs distinctes, 3 au moins) ; régions, deux valeurs ou trop d’inconnues → null');

// ── Colonnes dérivées : tranches et pays ──
const CL = S.classesDepuisBornes([15, 25, 75], 0, true, 'ans');
A(JSON.stringify(CL) === '[[null,14,"0 – 14 ans"],[15,24,"15 – 24 ans"],[25,74,"25 – 74 ans"],[75,null,"75 ans et +"]]',
  'classesDepuisBornes : entiers → [0, 14] … « 75 ans et + » → ' + JSON.stringify(CL));
A(JSON.stringify(S.classesDepuisBornes([2.5, 1], null, false)) === '[[1,2.5,"1 – 2,5"],[2.5,null,"2,5 et +"]]',
  'classesDepuisBornes : bornes triées, décimales (b va à la suivante)');
A([3, 14, 14.5, 15, '24', 99, '', 'abc'].map(v => S.tranche(v, CL))
  .join('|') === '0 – 14 ans|0 – 14 ans|0 – 14 ans|15 – 24 ans|15 – 24 ans|75 ans et +||', 'tranche : bornes, 14,5 dans la tranche du dessous, texte → vide');
A(S.deriver('pays', 'BEL') === 'Belgique' && S.deriver('sous_continent', 'BEL') === 'Europe de l\'Ouest'
  && S.deriver('continent', 'Belgique') === 'Europe' && S.deriver('continent', '??') === '',
  'deriver : pays, sous-continent, continent d’après un code ou un nom ; inconnu → vide');
A(S.ordreDerivee({ calcul: 'tranches', classes: CL }).join('|') === '0 – 14 ans|15 – 24 ans|25 – 74 ans|75 ans et +'
  && S.ordreDerivee({ calcul: 'continent' })[0] === 'Afrique' && S.ordreDerivee({ calcul: 'annee' }) === null,
  'ordreDerivee : tranches dans leur ordre, continents du référentiel, rien pour une année');
A(!S.erreursDerivee({ nom: 'tr', source: 'age', calcul: 'tranches', classes: CL }, ['age']).length
  && S.erreursDerivee({ nom: 'tr', source: 'age', calcul: 'tranches' }, ['age']).length === 1
  && !S.erreursDerivee({ nom: 'sc', source: 'iso3', calcul: 'sous_continent' }, ['iso3']).length,
    'erreursDerivee : tranches sans classes refusées ; sous-continent accepté');
A(S.resumeDerivee({ nom: 'tr', source: 'age', calcul: 'tranches', classes: CL }).endsWith('(4 tranches)'), 'resumeDerivee : nombre de tranches');
const TP = globalThis.DemoDerivees.tranchesProposees('age', [3, 40, 88]);
A(TP.unite === 'ans' && TP.entiers && TP.bornes.join() === '15,25,35,45,55,65,75', 'tranchesProposees : âge → 15, 25 … 75 ans → ' + JSON.stringify(TP));

// ── Dictionnaire du jeu (champs) ──
const CH = { sexe: { nom: 'Sexe', valeurs: { M: { libelle: 'Hommes', couleur: '#1a237e' }, F: { libelle: 'Femmes', couleur: '#c2185b' } },
  ordre: ['M', 'F'] }, nat: { nom: 'Nationalité', libelles: { BE: 'Belge' } } };
const E0 = S.entreeChamp(CH, 'sexe');
A(E0.libelles.F === 'Femmes' && E0.couleurs.M === '#1a237e' && !('valeurs' in E0) && S.entreeChamp(CH, 'toString') === null
  && S.entreeChamp(CH, 'x') === null, 'entreeChamp : « valeurs » → libellés et couleurs ; colonne absente ou héritée → null');
A(!S.erreursChamps(CH, ['sexe', 'nat']).length && S.erreursChamps(CH, ['sexe']).length === 1
  && S.erreursChamps({ a: { couleurs: { x: 'pas une couleur' }, ordre: 'x', nom: 3 } }).length === 3 && S.erreursChamps('x').length === 1,
  'erreursChamps : colonne absente, couleur illisible, ordre et nom de mauvais type');
const tA = S.avecChamps({ type: 'barres', dimension: { champ: 'sexe', libelles: { F: 'Elles' } }, series: { champ: 'nat' }, x: { champ: 'nat' },
  detail: { type: 'donut', dimension: { champ: 'nat' } } }, CH,
  [{ nat: 'BE' }, { nat: 'FR' }, { nat: 'BE' }]);
A(tA.dimension.nom === 'Sexe' && tA.dimension.libelles.F === 'Elles' && tA.dimension.libelles.M === 'Hommes' && tA.dimension.couleurs.F === '#c2185b'
  && tA.dimension.ordre.join() === 'M,F'
  && tA.x.libelle === 'Nationalité' && tA.detail.dimension.libelles.BE === 'Belge' && Object.keys(tA.series.valeurs).join() === 'BE,FR'
    && tA.series.valeurs.BE.libelle === 'Belge' && tA.series.nom === 'Nationalité',
  'avecChamps : nom, libellés, couleurs, ordre (la tuile l’emporte), axes, détail ; série sans valeurs → valeurs des données → ' + JSON.stringify(tA.series));
A(S.avecChamps({ type: 'barres', dimension: { champ: 'age', classes: [[0, 9, 'enfants']] } }, { age: { nom: 'Âge', libelles: { 3: 'trois' } } })
  .dimension.libelles === undefined, 'avecChamps : tranches calculées dans la tuile → libellés du dictionnaire ignorés');
A(S.libelleValeur(CH, 'sexe', 'F') === 'Femmes' && S.libelleValeur(CH, 'sexe', 'X') === 'X' && S.nomColonne(CH, 'nat') === 'Nationalité'
  && S.nomColonne(CH, 'autre') === 'autre', 'libelleValeur, nomColonne');
A(S.champsDuJeu({ derivees: [{ nom: 'tr', source: 'age', calcul: 'tranches', classes: CL }], champs: { tr: { nom: 'Âge' } } }).tr.ordre.length === 4,
  'champsDuJeu : ordre des tranches dérivées + réglages du jeu');
const tl = S.valide({ type: 'barres', dimension: { champ: 'sexe' }, series: { champ: 'nat' } }, ['sexe', 'nat']);
A(tl, 'tuile : série sans « valeurs » acceptée (valeurs tirées des données et du dictionnaire)');

// ── Propositions (détection automatique) ──
const jeuDe = (lignes, extra) => { const j = Object.assign({ id: 'T', colonnes: Object.keys(lignes[0]), lignes, derivees: [], champs: {},
  selecteurs: [], tuiles: [] }, extra); globalThis.DemoDerivees.appliquer(j); return j; };
const pays = ['BEL', 'FRA', 'DEU', 'ITA', 'MAR', 'JPN', 'BRA'];
const jP = jeuDe(Array.from({ length: 14 }, (_, i) => ({ code: pays[i % 7], sexe: i % 2 ? 'F' : 'M', age: 5 + i * 6, v: i })));
const prop = globalThis.DemoDictionnaire.propositions(jP).map(x => x.id);
A(prop.join() === 'pays-noms:code,pays-regions:code,pays-hier:code,sexe:sexe,age:age',
  'propositions : noms des pays (codes ISO), sous-continent et continent, hiérarchie, sexe, tranches d’âge → ' + prop.join());
globalThis.DemoDictionnaire.propositions(jP).forEach(x => x.appliquer(jP)); globalThis.DemoDerivees.appliquer(jP);
A(jP.champs.code.libelles.BEL === 'Belgique' && jP.colonnes.includes('sous_continent') && jP.colonnes.includes('continent')
  && jP.colonnes.includes('tranche_age')
  && jP.selecteurs[0].niveaux.join() === 'continent,sous_continent,code' && jP.champs.sexe.libelles.F === 'Femmes'
    && !globalThis.DemoDictionnaire.propositions(jP).length,
  'propositions appliquées : libellés, colonnes dérivées, sélecteur hiérarchique, puis plus rien à proposer → ' + jP.colonnes.join());
A(!globalThis.DemoDictionnaire.propositions(jeuDe(pays.map(c => ({ code: c })),
  { ignorees: ['pays-noms:code', 'pays-regions:code', 'pays-hier:code'] })).length, 'propositions ignorées (« Ne plus proposer ») : plus proposées');
J.forEach(j => {
  const cols = Object.keys(j.lignes[0]).concat((j.derivees || []).map(d => d.nom));
  A(!S.erreursChamps(j.champs, cols).length && (j.derivees || []).every(d => !S.erreursDerivee(d, cols.filter(c => c !== d.nom)).length),
    'jeu ' + j.id + ' : dictionnaire et colonnes dérivées valides');
});

bilan();
