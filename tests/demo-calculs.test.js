/*
 * tests/demo-calculs.test.js — calculs PURS de la démonstration, sous Node (sans navigateur, quelques millisecondes) :
 *   js/spec.js (DemoSpec : validation des tuiles (KPI compris), sélecteurs et colonnes dérivées ; conversion vers StatsKit ; dates),
 *   js/auto.js (DemoAuto : genre des colonnes, tranches, tuiles proposées) et StatsKit.lireDate.
 * Les scripts de la démo sont des scripts classiques : chargés ici sur globalThis, comme dans la page sur window.
 */
const { A, bilan } = require('./_harness');
const { StatsKit: SK } = require('../src/stats-kit.js');
globalThis.StatsKit = SK;
require('../demo/js/spec.js'); require('../demo/js/auto.js'); require('../demo/js/donnees-demo.js');
const S = globalThis.DemoSpec, Au = globalThis.DemoAuto, J = globalThis.DemoDonnees.jeux;
const iso = d => (d ? d.toISOString().slice(0, 10) : d);

// ── StatsKit.lireDate ──
A(iso(SK.lireDate('2026-12-09')) === '2026-12-09' && iso(SK.lireDate('09/12/2026')) === '2026-12-09' && iso(SK.lireDate('9.12.2026')) === '2026-12-09',
  'lireDate : AAAA-MM-JJ, JJ/MM/AAAA, J.MM.AAAA');
A(iso(SK.lireDate('2026-02')) === '2026-02-01' && iso(SK.lireDate('2026-02', true)) === '2026-02-28' && iso(SK.lireDate(2026)) === '2026-01-01' && iso(SK.lireDate('2026', true)) === '2026-12-31',
  'lireDate : mois et année → premier jour, ou dernier avec fin');
A(iso(SK.lireDate(46000)) === '2025-12-09', 'lireDate : numéro de série Excel (46000 = 2025-12-09)');
A(['2026-02-30', '31/04/2026', '2026-13', 'demain', '', null, NaN, 12].every(v => SK.lireDate(v) === null), 'lireDate : dates impossibles et textes → null');
A(iso(SK.lireDate('2026-03-04T15:30:00')) === '2026-03-04', 'lireDate : heure ignorée');

// ── DemoSpec : registre et formats ──
A(S.TYPES.join() === Object.keys(SK.types).join(), 'DemoSpec.TYPES = types du registre de StatsKit, dans le même ordre');
A(typeof S.format('euros') === 'function' && S.format('inconnu') === null && S.format('toString') === null, 'format : nom connu → fonction ; inconnu ou hérité (toString) → null');

// ── DemoSpec : validation d'une tuile ──
const cols = ['region', 'mois', 'ca', 'sexe'];
const tuile = { type: 'barres', titre: 'CA', dimension: { champ: 'region' }, mesure: { type: 'somme', champ: 'ca' } };
A(S.erreurs(tuile, cols).length === 0 && S.valide(tuile, cols), 'tuile valide : aucune erreur');
A(/absente/.test(S.erreurs({ type: 'barres', titre: 't', dimension: { champ: 'regoin' } }, cols)[0]), 'colonne absente signalée');
A(/Type inconnu/.test(S.erreurs({ type: 'camembert' }, cols)[0]), 'type inconnu signalé (liste des types)');
A(S.erreurs({ type: 'donut', titre: 't', dimension: { champ: 'region' }, orientation: 'verticale' }, cols).some(e => /orientation/.test(e)), 'orientation refusée hors des barres et de l’histogramme');
A(S.erreurs({ type: 'barres', titre: 't', dimension: { champ: 'region' }, mesure: { type: 'moyenne' } }, cols).length > 0, 'mesure sans sa colonne refusée');
A(S.erreurs({ type: 'gantt', titre: 'g', dimension: { champ: 'region' }, debut: { champ: 'mois' } }, cols).length > 0, 'Gantt sans colonne de fin refusé');
A(S.erreurs(tuile).length === 0 && S.erreurs({ type: 'barres', titre: 't', dimension: { champ: 'nimporte' } }).length === 0, 'sans liste de colonnes : pas de contrôle des colonnes');

// ── DemoSpec : tuiles KPI (un chiffre, un par valeur, plusieurs mesures), ancien format, sélecteurs ──
A(S.erreurs({ type: 'kpi', titre: 'Lignes', mesure: { type: 'compte' } }, cols).length === 0 && S.valide({ type: 'kpi', titre: 'CA', mesure: { type: 'somme', champ: 'ca' }, dimension: { champ: 'region', top: 3 } }, cols)
  && S.valide({ type: 'kpi', titre: '% Nord', mesure: { type: 'part', champ: 'region', valeur: 'Nord' }, suffixe: ' %', decimales: 0 }, cols), 'KPI valides : un chiffre, un par valeur (dimension), une part');
A(/champ/.test(S.erreurs({ type: 'kpi', titre: 'k', mesure: { type: 'moyenne' } }, cols)[0]) && /mesure manque/.test(S.erreurs({ type: 'kpi', titre: 'k' }, cols)[0])
  && /absente/.test(S.erreurs({ type: 'kpi', titre: 'k', mesure: { type: 'compte' }, dimension: { champ: 'regoin' } }, cols)[0])
  && S.erreurs({ type: 'kpi', titre: 'k', mesure: { type: 'compte' }, decimales: 9 }, cols).length === 1, 'KPI refusés : mesure sans colonne, sans mesure, dimension absente, décimales hors de 0–6');
const multi = { type: 'kpi', titre: 'Paniers', mesures: [{ libelle: 'Min', mesure: { type: 'min', champ: 'ca' }, format: 'euros' }, { libelle: 'Max', mesure: { type: 'max', champ: 'ca' }, couleur: '#c62828', decimales: 0 }] };
A(S.valide(multi, cols), 'KPI à plusieurs mesures valide');
const errMulti = [
  Object.assign({}, multi, { mesures: [] }), Object.assign({}, multi, { dimension: { champ: 'region' } }), Object.assign({}, multi, { mesure: { type: 'compte' } }),
  Object.assign({}, multi, { mesures: [{ mesure: { type: 'compte' } }] }), Object.assign({}, multi, { mesures: [{ libelle: 'x', mesure: { type: 'somme' } }] }),
  Object.assign({}, multi, { mesures: [{ libelle: 'x', mesure: { type: 'compte' }, format: 'dollars' }] }), Object.assign({}, multi, { mesures: [{ libelle: 'x', mesure: { type: 'compte' }, couleur: 'pas une couleur' }] }),
].map(t => S.erreurs(t, cols).length);
A(errMulti.every(n => n > 0), 'KPI à plusieurs mesures refusés : liste vide, avec dimension, avec « mesure », sans libellé, mesure sans colonne, format inconnu, couleur illisible → ' + errMulti);
const conv = S.versConfig(multi);
A(typeof conv.mesures[0].format === 'function' && conv.mesures[0].format(1234) !== '1234' && conv.mesures[1].format === undefined && multi.mesures[0].format === 'euros',
  'versConfig : format de chaque indicateur converti (sans toucher la tuile JSON)');
// Ancien format (liste « kpis » à part, jusqu'à la 0.6.0) : les KPI deviennent des tuiles « kpi » en tête, dans leur ordre
const ancien = { kpis: [{ libelle: 'Lignes', mesure: { type: 'compte' } }, { libelle: 'CA', mesure: { type: 'somme', champ: 'ca' }, format: 'euros' }], tuiles: [tuile], selecteurs: [] };
const mig = S.migrer(ancien);
A(!('kpis' in mig) && mig.tuiles.length === 3 && mig.tuiles[0].type === 'kpi' && mig.tuiles[0].titre === 'Lignes' && !('libelle' in mig.tuiles[0]) && mig.tuiles[1].format === 'euros'
  && mig.tuiles[2] === tuile && Array.isArray(mig.selecteurs) && mig.tuiles.every(t => S.valide(t, cols)) && ancien.kpis.length === 2,
  'migrer : anciens KPI → tuiles « kpi » en tête (libelle → titre), tuiles et sélecteurs gardés, original intact');
A(S.migrer({ tuiles: [tuile] }).tuiles[0] === tuile && S.migrer(undefined) === undefined, 'migrer : configuration sans « kpis » rendue telle quelle');
A(S.erreursSelecteur({ champ: 'region', valeurs: ['Nord'] }, cols).length === 0 && S.erreursSelecteur({ niveaux: ['region', 'mois'], chemins: [['Nord'], ['Sud', '2025-01']] }, cols).length === 0,
  'sélecteurs valides : une colonne, ou une hiérarchie avec ses chemins');
A(S.erreursSelecteur({ niveaux: ['region'] }, cols).length === 1 && S.erreursSelecteur({ champ: 'region', portee: 'tout' }, cols).length === 1
  && S.erreursSelecteur({ niveaux: ['region', 'mois'], champ: 'sexe' }, cols).length === 1 && S.erreursSelecteur({ champ: 'pays' }, cols).length === 1,
  'sélecteurs refusés : hiérarchie d’un niveau, portée inconnue, niveaux + champ, colonne absente');

// ── DemoSpec : conversion vers StatsKit ──
const conf = S.versConfig({ type: 'barres', titre: 't', dimension: { champ: 'region' }, palette: 'vive', format: 'euros' });
A(conf.palette === 'vive' && conf.imposerPalette === true && typeof conf.format === 'function', 'versConfig : palette nommée imposée, format → fonction');
A(S.versConfig({ type: 'barres', titre: 't', dimension: { champ: 'region' }, palette: 'vive', imposerPalette: false }).imposerPalette === false, 'versConfig : imposerPalette: false respecté');
const tuileAvant = JSON.stringify(tuile); S.versConfig(tuile);
A(JSON.stringify(tuile) === tuileAvant, 'versConfig ne modifie pas la tuile JSON');

// ── DemoSpec : colonnes dérivées ──
A(JSON.stringify(S.partiesDate('2025-05')) === '{"a":2025,"m":5}' && JSON.stringify(S.partiesDate('15/11/2025')) === '{"a":2025,"m":11}'
  && JSON.stringify(S.partiesDate('2025 T3')) === '{"a":2025,"t":3}' && JSON.stringify(S.partiesDate('2025-S2')) === '{"a":2025,"s":2}' && JSON.stringify(S.partiesDate(2025)) === '{"a":2025}',
  'partiesDate : mois, date, trimestre, semestre, année');
A(S.partiesDate('2025-13') === null && S.partiesDate('31/13/2025') === null && S.partiesDate('abc') === null && S.partiesDate(12.5) === null, 'partiesDate : illisible → null');
A(S.deriver('annee', '2025-05') === 2025 && S.deriver('trimestre', '2025-05') === '2025 T2' && S.deriver('semestre', '2025-05') === '2025 S1' && S.deriver('mois', '2025-05') === 5,
  'deriver : année, trimestre, semestre, mois d’un mois « 2025-05 »');
A(S.deriver('semestre', '2025 T3') === '2025 S2' && S.deriver('trimestre', 2025) === '' && S.deriver('annee', '') === '', 'deriver : semestre d’un trimestre ; information absente → vide');
A(S.erreursDerivee({ nom: 'annee', source: 'mois', calcul: 'annee' }, cols).length === 0, 'colonne dérivée valide');
A(S.erreursDerivee({ nom: 'ca', source: 'mois', calcul: 'annee' }, cols).length === 1 && S.erreursDerivee({ nom: 'x', source: 'date', calcul: 'annee' }, cols).length === 1
  && S.erreursDerivee({ nom: 'x', source: 'mois', calcul: 'jour' }, cols).length === 1 && S.erreursDerivee({ nom: ' x', source: 'mois', calcul: 'annee' }, cols).length === 1,
  'colonne dérivée refusée : nom existant, source absente, calcul inconnu, espace en tête');
A(S.resumeDerivee({ nom: 'annee', source: 'mois', calcul: 'annee' }) === 'annee = année de « mois »', 'resumeDerivee : phrase lisible');

// ── DemoAuto : colonnes, tranches, tuiles proposées ──
const genres = Object.fromEntries(Au.colonnes(J[0].lignes).map(c => [c.nom, c.genre]));
A(genres.age === 'nombre' && genres.sexe === 'categorie', 'colonnes (jeu A) : âge numérique, sexe catégorie → ' + JSON.stringify(genres));
const petit = Au.colonnes([{ a: 'x', v: '' }, { a: 'x', v: '' }]);
A(petit.find(c => c.nom === 'v').genre === 'vide' && petit.find(c => c.nom === 'v').renseignes === 0, 'colonne sans valeur : genre « vide »');
const cl = Au.classesNombre(0, 97);
A(cl.length >= 4 && cl[0][0] === 0 && cl[cl.length - 1][1] === null && cl.every((c, k) => !k || c[0] === cl[k - 1][1] + 1), 'classesNombre : tranches arrondies, contiguës, la dernière « et + » → ' + JSON.stringify(cl));
J.forEach(j => {
  const p = Au.proposer(j.lignes), c = Object.keys(j.lignes[0]);
  const refus = p.tuiles.flatMap(t => S.erreurs(t, c)), nk = p.tuiles.filter(t => t.type === 'kpi').length;
  const enTete = p.tuiles.slice(0, nk).every(t => t.type === 'kpi');
  A(!('kpis' in p) && nk > 0 && p.tuiles.length > nk && enTete && !refus.length, 'proposer (jeu ' + j.id + ') : ' + nk + ' KPI en tête, ' + (p.tuiles.length - nk) + ' graphiques, tous valides' + (refus.length ? ' → ' + refus.join(' | ') : ''));
});
A(Au.proposer([]).tuiles.length === 0, 'proposer sans ligne : aucune tuile');

bilan();
