/*
 * tests/demo-calculs.test.js — calculs PURS de la démonstration, sous Node (sans navigateur, quelques millisecondes) :
 *   js/spec.js (DemoSpec : validation des tuiles, KPI, sélecteurs et colonnes dérivées ; conversion vers StatsKit ; dates),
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

// ── DemoSpec : KPI et sélecteurs ──
A(S.erreursKpi({ libelle: 'Lignes', mesure: { type: 'compte' } }, cols).length === 0 && S.valideKpi({ libelle: 'CA', mesure: { type: 'somme', champ: 'ca' } }, cols), 'KPI valides');
A(/champ/.test(S.erreursKpi({ libelle: 'k', mesure: { type: 'moyenne' } }, cols)[0]), 'KPI : mesure sans colonne refusée');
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
  const refus = p.kpis.flatMap(k => S.erreursKpi(k, c)).concat(p.tuiles.flatMap(t => S.erreurs(t, c)));
  A(p.kpis.length > 0 && p.tuiles.length > 0 && !refus.length, 'proposer (jeu ' + j.id + ') : ' + p.kpis.length + ' KPI, ' + p.tuiles.length + ' tuiles, toutes valides' + (refus.length ? ' → ' + refus.join(' | ') : ''));
});
A(Au.proposer([]).tuiles.length === 0, 'proposer sans ligne : aucune tuile');

bilan();
