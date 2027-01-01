/*
 * tests/stats-kit.test.js — StatsKit (src/stats-kit.js, assemblé à partir de src/parts/) : calculs PURS, sans navigateur.
 * La démonstration (demo/) en charge une copie (demo/lib/stats-kit.js), contrôlée par tests/demo-base.test.js (calculs de la démo :
 * tests/demo-calculs.test.js).
 * Mesures (compte, somme, moyenne, médiane, distinct, part, « une fois par clé »), agrégation (classes, séries, tri,
 * « top N + Autres »), préparation du Sankey, échappement des rendus. Données fictives.
 */
const { A, bilan } = require('./_harness');
const { StatsKit: SK } = require('../src/stats-kit.js');

// La bibliothèque se modifie dans src/parts/ : src/stats-kit.js doit être leur assemblage exact (« npm run assembler »).
{
  const asm = require('../scripts/assembler.js'), f = asm.fragments();
  A(asm.aJour() && f.length >= 10 && f[0] === '00-entete.js', 'src/stats-kit.js = assemblage exact des ' + f.length
    + ' fragments de src/parts/ (« npm run assembler » après une modification)');
}

// Toute couleur écrite (style, fill, stroke, dégradé) passe par cssCouleur() : jamais esc() seul, qui laisse « ; » et « url( ».
{
  const src = require('fs').readFileSync(require('path').join(__dirname, '../src/stats-kit.js'), 'utf8');
  const re = /(fill|stroke)="'\s*\+\s*esc\(|(background|color|--sk-[\w-]+):'\s*\+\s*esc\(|esc\(ech\./g, vus = src.match(re) || [];
  A(!vus.length && (src.match(/cssCouleur\(/g) || []).length >= 40,
    'couleurs écrites via cssCouleur() (style, fill, stroke, dégradé), aucune par esc() seul → ' + vus.join(' | '));
}

const L = [
  { hh: 'a', taille: 3, sexe: 'M', age: 40, pays: 'BEL', montant: '12,5' },
  { hh: 'a', taille: 3, sexe: 'F', age: 38, pays: 'BEL', montant: 10 },
  { hh: 'a', taille: 3, sexe: 'F', age: 9, pays: 'BEL', montant: '' },
  { hh: 'b', taille: 1, sexe: 'M', age: 71, pays: 'FRA', montant: 20 },
  { hh: 'c', taille: 2, sexe: 'F', age: 27, pays: 'ITA', montant: 5 },
  { hh: 'c', taille: 2, sexe: 'M', age: 30, pays: '', montant: 2.5 },
];

// Mesures
A(SK.calculer(L, { type: 'compte' }) === 6, 'compte');
A(SK.calculer(L, { type: 'somme', champ: 'montant' }) === 50, 'somme : nombres et textes « 12,5 », vides ignorés');
A(SK.calculer(L, { type: 'moyenne', champ: 'montant' }) === 10, 'moyenne sur les valeurs renseignées');
A(SK.calculer(L, { type: 'mediane', champ: 'age' }) === 34, 'médiane (effectif pair : moyenne des deux centrales)');
A(SK.calculer(L, { type: 'distinct', champ: 'hh' }) === 3, 'distinct');
A(SK.calculer(L, { type: 'part', champ: 'sexe', valeur: 'M' }) === 50, 'part (en %)');
A(SK.calculer(L, { type: 'part', champ: 'pays', valeur: 'BEL' }) === 60, 'part : base = valeurs renseignées');
A(Math.abs(SK.calculer(L, { type: 'moyenne', champ: 'taille', distinct: 'hh' }) - 2) < 1e-9, 'moyenne « une fois par clé » (taille moyenne des ménages)');
A(SK.calculer([], { type: 'moyenne', champ: 'age' }) === null, 'moyenne sans donnée : null');
A(SK.calculer(L, { type: 'max', champ: r => r.age * 2 }) === 142, 'champ donné par une fonction');

// Agrégation simple : tri par valeur, libellé, valeur vide
let it = SK.agreger(L, { dimension: { champ: 'pays', libelle: c => ({ BEL: 'Belgique' })[c] } });
A(it[0].cle === 'BEL' && it[0].libelle === 'Belgique' && it[0].valeur === 3 && it[0].lignes.length === 3, 'groupement : clé, libellé, valeur, lignes');
A(it.find(i => i.cle === 'FRA').libelle === 'FRA', 'libellé absent : la valeur brute');
A(it.find(i => i.cle === '').libelle === '—', 'valeur vide : libellé « — »');
A(!SK.agreger(L, { dimension: { champ: 'pays', ignorerVides: true } }).some(i => i.cle === ''), 'ignorerVides');

// Top N + Autres
it = SK.agreger(L, { dimension: { champ: 'pays', top: 1, autres: 'Reste' } });
A(it.length === 2 && it[1].libelle === 'Reste' && it[1].valeur === 3 && it[1].estAutres, 'top 1 + « Reste » (regroupé en dernier)');
A(SK.agreger(L, { dimension: { champ: 'pays', top: 1, autres: false } }).length === 1, 'top 1 sans « Autres »');

// Classes + séries
it = SK.agreger(L, { dimension: { champ: 'age', classes: [[0, 14], [15, 64, 'actifs'], [65, null]] },
  series: { champ: 'sexe', valeurs: { M: { libelle: 'H' }, F: { libelle: 'F' } } } });
A(it.map(i => i.libelle).join('|') === '0–14|actifs|65+', 'classes : ordre et libellés par défaut');
A(it[1].series.M === 2 && it[1].series.F === 2 && it[1].valeur === 4, 'séries : une valeur par série, total = somme');
A(it[0].series.M === 0 && it[0].valeur === 1, 'classe sans ligne pour une série : 0');

// Ordres
A(SK.agreger(L, { dimension: { champ: 'pays', ordre: ['ITA', 'FRA'], ignorerVides: true } }).map(i => i.cle).join() === 'ITA,FRA,BEL',
  'ordre imposé (liste), le reste ensuite');
A(SK.agreger(L, { dimension: { champ: 'taille', ordre: 'cle' } }).map(i => i.cle).join() === '1,2,3', 'ordre par clé (numérique)');

// Mesure et infobulle par élément
it = SK.agreger(L, { dimension: { champ: 'hh', ordre: 'cle' }, mesure: { type: 'somme', champ: 'montant' },
  infobulle: [{ type: 'moyenne', champ: 'age', decimales: 0, libelle: 'Âge moyen : {n}' },
    { type: 'part', champ: 'sexe', valeur: 'F', libelle: n => 'F ' + Math.round(n) + ' %' }] });
A(it[0].valeur === 22.5 && it[0].info === 'Âge moyen : 29\nF 67 %', 'mesure somme + lignes d\'infobulle');

// Sankey
const s = SK.preparerSankey(L, { niveaux: [{ champ: 'pays', ignorerVides: true }, { champ: 'sexe' }] });
A(s.total === 5 && s.colonnes.length === 2 && s.colonnes[0].comptes.BEL === 3, 'Sankey : lignes sans valeur à un niveau écartées');
A(s.flux[0]['BEL\u0001F'] === 2 && s.flux[0]['FRA\u0001M'] === 1, 'Sankey : flux entre colonnes voisines');

// Divers
A(SK.pctTxt(1, 400) === '<1 %' && SK.pctTxt(1, 2) === '50 %', 'pctTxt');
A(SK.encreSur('#f9a825') === '#1a1a1a' && SK.encreSur('#1a237e') === '#fff', 'encre lisible sur une couleur');
A(typeof SK.bloc === 'function' && typeof SK.infobulle.attacher === 'function' && /^\d+\.\d+\.\d+(-dev)?$/.test(SK.version), 'API exposée');
A(SK.version === require('../package.json').version, 'version de la bibliothèque = version du paquet (' + SK.version + ')');

// ── Exactitude (v0.2.1) ──
A(SK.nombre('12abc') === null && SK.nombre('abc') === null && SK.nombre('12,5,3') === null, 'nombre : texte non numérique → null (plus de « 12abc » lu 12)');
A(SK.nombre('1.234,56') === 1234.56 && SK.nombre('1,234.56') === 1234.56 && SK.nombre('1\u00a0234,5') === 1234.5 && SK.nombre('-12,5') === -12.5
  && SK.nombre(' 7 ') === 7,
  'nombre : milliers (point, virgule, espace insécable) et décimales');
A(SK.calculer([{ x: '12abc' }, { x: '3' }], { type: 'somme', champ: 'x' }) === 3, 'somme : la cellule illisible est ignorée');
const GROS = Array.from({ length: 200000 }, (_, i) => ({ v: i }));
let okGros;
try { okGros = SK.calculer(GROS, { type: 'max', champ: 'v' }) === 199999 && SK.calculer(GROS, { type: 'min', champ: 'v' }) === 0;
  } catch (_e) { okGros = false; }
A(okGros, 'min / max sur 200 000 valeurs sans dépassement de pile');
const tr = SK.agreger([{ a: 49.5 }, { a: 10 }, { a: 99.9 }, { a: 120 }], { dimension: { champ: 'a', classes: [[0, 49], [50, 99], [100, null]] } });
A(tr.map(i => i.valeur).join() === '2,1,1', 'tranches sans trou : 49,5 → « 0–49 », 99,9 → « 50–99 » ('
  + tr.map(i => i.libelle + '=' + i.valeur).join(' ') + ')');
A(SK.additive({ type: 'compte' }) && SK.additive({ type: 'somme', champ: 'x' }) && SK.additive(undefined)
  && !['moyenne', 'mediane', 'min', 'max', 'distinct', 'part'].some(t => SK.additive({ type: t })), 'mesures additives : compte et somme seulement');

// ── v0.2.2 : tranches contiguës, couples graphique / mesure ──
const tr2 = SK.agreger([{ a: 0 }, { a: 2.5 }, { a: 2.49 }, { a: 5 }, { a: 7.5 }], { dimension: { champ: 'a', classes: [[0, 2.5], [2.5, 5], [5, null]] } });
A(tr2.map(i => i.valeur).join() === '2,1,2', 'tranches [0, 2.5] puis [2.5, 5] : 2,5 compté UNE fois, dans la 2ᵉ ('
  + tr2.map(i => i.libelle + '=' + i.valeur).join(' ') + ')');
const tr3 = SK.agreger([{ a: 5 }, { a: 10 }], { dimension: { champ: 'a', classes: [[0, 10], [5, 20]] } });
A(tr3[0].valeur === 2 && tr3[1].valeur === 0, 'tranches qui se chevauchent : la première qui contient la valeur l’emporte');
A(SK.compatible('barres', { type: 'moyenne' }) && SK.compatible('sankey', { type: 'compte' }) && SK.compatible('treemap', { type: 'distinct', champ: 'hh' }),
  'compatible : barres (toute mesure), treemap de valeurs distinctes (vérifié au dessin)');
A(['donut', 'barres100', 'barres-empilees', 'pyramide', 'treemap'].every(t => !SK.compatible(t, { type: 'moyenne' })
  && !SK.compatible(t, { type: 'mediane' }) && SK.compatible(t, { type: 'somme' })),
  'compatible : parts / segments / surfaces refusent moyenne et médiane, acceptent somme');
// Mesure dédoublonnée (« une fois par ménage ») : additive seulement si chaque ménage tombe dans UNE catégorie — vérifié sur les données.
A(!SK.additive({ type: 'compte', distinct: 'hh' }) && !SK.additive({ type: 'somme', champ: 'x', distinct: 'hh' })
  && SK.compatible('donut', { type: 'compte', distinct: 'hh' }),
  'compte « une fois par ménage » : pas additif d’office, accepté par la configuration (contrôle au dessin)');
const mTaille = SK.agreger(L, { dimension: { champ: 'taille', ordre: 'cle' }, mesure: { type: 'compte', distinct: 'hh' } });
A(mTaille.doublons === 0 && mTaille.map(i => i.cle + ':' + i.valeur).join(' ') === '1:1 2:1 3:1',
  'ménages par taille (attribut du ménage) : aucun ménage dans deux catégories → additif (' + mTaille.map(i => i.cle + ':' + i.valeur).join(' ') + ')');
const mPays = SK.agreger(L, { dimension: { champ: 'pays' }, mesure: { type: 'compte', distinct: 'hh' } });
A(mPays.doublons === 1 && SK.calculer(L, { type: 'compte', distinct: 'hh' }) === 3 && mPays.reduce((t, i) => t + i.valeur, 0) === 4,
  'ménages par pays des membres : le ménage c (ITA + vide) est dans deux catégories → doublons = 1 (somme 4 ≠ 3 ménages)');
const mSexe = SK.agreger(L, { dimension: { champ: 'taille' }, series: { champ: 'sexe', valeurs: { M: {}, F: {} } },
  mesure: { type: 'compte', distinct: 'hh' } });
A(mSexe.doublons === 2, 'séries : un ménage avec un homme ET une femme compte dans deux segments → doublons = 2 (ménages a et c)');
A(SK.agreger(L, { dimension: { champ: 'pays' } }).doublons === undefined, 'mesure sans dédoublonnage : pas de contrôle (toujours additive)');

// ── Non-régression : jeu de référence (L) et résultats attendus, mesure par mesure ──
const ATTENDU = [
  [{ type: 'compte' }, 6], [{ type: 'somme', champ: 'montant' }, 50], [{ type: 'moyenne', champ: 'montant' }, 10],
  [{ type: 'mediane', champ: 'age' }, 34], [{ type: 'min', champ: 'age' }, 9], [{ type: 'max', champ: 'age' }, 71],
  [{ type: 'distinct', champ: 'hh' }, 3], [{ type: 'part', champ: 'sexe', valeur: 'F' }, 50],
  [{ type: 'moyenne', champ: 'taille', distinct: 'hh' }, 2],
];
ATTENDU.forEach(([m, v]) => { const r = SK.calculer(L, m); A(Math.abs(r - v) < 1e-9, 'référence ' + JSON.stringify(m) + ' = ' + v + ' (obtenu ' + r + ')'); });
const parPays = SK.agreger(L, { dimension: { champ: 'pays' } }).map(i => i.cle + ':' + i.valeur).join(' ');
A(parPays === 'BEL:3 FRA:1 ITA:1 :1', 'référence : compte par pays, tri décroissant (valeur vide gardée, à la fin) → ' + parPays);
const parSexe = SK.agreger(L, { dimension: { champ: 'hh', ordre: 'cle' }, series: { champ: 'sexe', valeurs: { M: {}, F: {} } } })
  .map(i => i.cle + ':' + i.series.M + '/' + i.series.F + '=' + i.valeur).join(' ');
A(parSexe === 'a:1/2=3 b:1/0=1 c:1/1=2', 'référence : séries M / F par ménage, total = somme des segments → ' + parSexe);

// ── Sankey : la mesure est appliquée aux flux, ou refusée (jamais ignorée) ──
// Aires empilées (avec séries) : mesure additive, comme au dessin ; aire seule et lignes : toute mesure
A(!SK.compatible('aires', { type: 'moyenne', champ: 'x' }, { champ: 's' }) && !SK.compatible('aires', { type: 'compte', distinct: 'hh' }, { champ: 's' })
  && SK.compatible('aires', { type: 'somme', champ: 'x' }, { champ: 's' }) && SK.compatible('aires', { type: 'moyenne', champ: 'x' })
  && SK.compatible('lignes', { type: 'moyenne', champ: 'x' }, { champ: 's' }),
  'compatible : aires empilées refusent une moyenne ou un compte dédoublonné (comme le dessin) ; aire seule et lignes l’acceptent');
// « Top N + Autres » : les lignes du reste sont réunies une seule fois (5 000 catégories) et toutes comptées
(function () {
  const L = []; for (let i = 0; i < 5000; i++) for (let k = 0; k < 20; k++) L.push({ c: 'c' + i, v: 1 });
  const t0 = Date.now(), it = SK.agreger(L, { dimension: { champ: 'c', top: 5 }, mesure: { type: 'compte' } }), ms = Date.now() - t0;
  const au = it[it.length - 1];
  A(it.length === 6 && au.estAutres && au.valeur === 4995 * 20 && au.lignes.length === 4995 * 20 && ms < 2000,
    'top 5 sur 5 000 catégories (100 000 lignes) : « Autres » réunit 99 900 lignes, en ' + ms + ' ms');
})();
A(SK.compatible('sankey', { type: 'compte' }) && SK.compatible('sankey', { type: 'somme', champ: 'x' })
  && !['moyenne', 'mediane', 'min', 'max', 'part', 'distinct'].some(t => SK.compatible('sankey', { type: t, champ: 'x' }))
  && !SK.compatible('sankey', { type: 'compte', distinct: 'hh' }), 'Sankey : nombre de lignes ou somme seulement (ni moyenne, ni « une fois par »)');
const skS = SK.preparerSankey(L, { niveaux: [{ champ: 'hh' }, { champ: 'sexe' }], mesure: { type: 'somme', champ: 'montant' } });
const fluxA = skS.flux[0]['a\u0001M'] + skS.flux[0]['a\u0001F'];
A(skS.total === 50 && fluxA === 22.5 && skS.colonnes[0].comptes.a === 22.5,
  'Sankey « somme » : flux et total pondérés par la colonne (total 50, ménage a = 12,5 + 10) → total ' + skS.total);
A(SK.preparerSankey(L, { niveaux: [{ champ: 'hh' }, { champ: 'sexe' }] }).total === 6, 'Sankey « compte » : total = nombre de lignes');

// ── Valeur absente ≠ 0 ──
const abs = SK.agreger([{ g: 'x', v: 5 }, { g: 'y', v: '' }, { g: 'z', v: -2 }], { dimension: { champ: 'g' }, mesure: { type: 'moyenne', champ: 'v' } });
A(abs.map(i => i.cle + ':' + i.valeur).join(' ') === 'x:5 z:-2 y:null', 'moyenne d’un groupe sans nombre : null (pas 0), classée en dernier → '
  + abs.map(i => i.cle + ':' + i.valeur).join(' '));

// ── Valeurs de cellule « constructor », « __proto__ », « toString » : des catégories comme les autres ──
const proto = [{ c: 'constructor' }, { c: 'constructor' }, { c: '__proto__' }, { c: 'toString' }];
const pr = SK.agreger(proto, { dimension: { champ: 'c', couleurs: {} } }).map(i => i.cle + ':' + i.valeur + (i.couleur ? '!' : '')).join(' ');
A(pr === 'constructor:2 __proto__:1 toString:1', 'catégories « constructor » / « __proto__ » comptées, aucune couleur héritée → ' + pr);
const skP = SK.preparerSankey(proto.map(r => ({ c: r.c, d: 'x' })), { niveaux: [{ champ: 'c' }, { champ: 'd' }] });
A(skP.colonnes[0].comptes.constructor === 2 && skP.flux[0]['constructor\u0001x'] === 2,
  'Sankey : valeur « constructor » comptée (2), pas ajoutée à Object.prototype.constructor');

// ── Histogramme : intervalles contigus de même largeur, bornes « rondes » ──
const iv = SK.intervalles([0, 5, 12, 37, 89, 90]).map(c => c.libelle).join(' ');
A(iv === '[0 ; 20[ [20 ; 40[ [40 ; 60[ [60 ; 80[ [80 ; 100]', 'intervalles automatiques (Sturges, pas rond 20, dernier fermé) → ' + iv);
// Bornes décimales à toutes les échelles : chaque observation tombe dans un intervalle (1e-7 s'écrivait « 1e-7 » : bornes à 0)
[[1e-7, 1.5e-7, 2e-7], [0.0001, 0.00012, 0.00015], [0.1, 0.2, 0.3], [0.3, 0.6, 0.9, 1.2], [0.000123, 0.000456, 0.000789, 0.001], [12, 250, 1999]].forEach(v => {
  const I = SK.intervalles(v), dedans = v.filter(x => I.some((c, j) => x >= c.min && (x < c.max || (j === I.length - 1 && x <= c.max)))).length;
  A(I.length >= 2 && I.length <= 20 && dedans === v.length && I.every(c => c.max > c.min),
    'intervalles de ' + v.join(', ') + ' : ' + dedans + ' / ' + v.length + ' observations comptées → ' + I.map(c => c.libelle).join(' '));
});
const ivP = SK.intervalles([-3, 14], { pas: 5 }).map(c => c.min + '…' + c.max).join(' ');
A(ivP === '-5…0 0…5 5…10 10…15', 'intervalles au pas imposé (5), du multiple sous le minimum → ' + ivP);
A(SK.intervalles([0, 100], { intervalles: 4 }).length === 4 && SK.intervalles([7, 7]).length === 1 && SK.intervalles(['', 'x']).length === 0,
  'intervalles : nombre imposé (4), valeur unique (1 intervalle), aucune valeur numérique (aucun)');
// compatible(type, mesure, séries) : des barres simples AVEC séries s'additionnent comme des barres empilées
A(SK.compatible('barres', { type: 'moyenne', champ: 'x' }) && !SK.compatible('barres', { type: 'moyenne', champ: 'x' }, [{ cle: 'a' }])
  && SK.compatible('barres', { type: 'somme', champ: 'x' }, [{ cle: 'a' }]) && !SK.compatible('barres-empilees', { type: 'moyenne', champ: 'x' }),
  'compatible : moyenne permise en barres simples, refusée dès qu’elles ont des séries ; somme toujours permise');
// Pas trop fin (audit) : jamais d'histogramme tronqué — aucun intervalle, et « trop » dit combien il en faudrait et propose un pas
const mille = Array.from({ length: 1001 }, (_x, i) => ({ v: i }));
const ivT = SK.intervalles(mille.map(r => r.v), { pas: 1 });
const ivC = SK.intervalles(mille.map(r => r.v), { pas: ivT.trop && ivT.trop.conseil });
A(ivT.length === 0 && ivT.trop && ivT.trop.n === 1000 && ivT.trop.pas === 1 && ivC.length > 0 && ivC.length <= 200 && !ivC.trop,
  'intervalles : pas 1 sur 0 … 1 000 → refus (1 000 intervalles, 200 au plus), pas conseillé ' + (ivT.trop || {}).conseil + ' → ' + ivC.length
    + ' intervalles');
const tot = (pas, n) => SK.agreger(mille, { dimension: { champ: 'v', classes: SK.intervalles(mille.map(r => r.v), { pas: pas, intervalles: n }) } })
  .reduce((a, i) => a + i.valeur, 0);
A(tot(5) === 1001 && tot(undefined, 200) === 1001 && tot(undefined) === 1001 && tot(0.5) === 0,
  'histogramme : la somme des intervalles = le nombre d’observations (pas 5 → 200 intervalles, 200 demandés, automatique) ; pas trop fin → rien plutôt qu’un total faux');
const hi = SK.agreger([{ a: 0 }, { a: 10 }, { a: 19.9 }, { a: 20 }, { a: 40 }], { dimension: { champ: 'a', classes: SK.intervalles([0, 50], { pas: 10 }) } });
A(hi.map(i => i.valeur).join(' ') === '1 2 1 0 1', 'histogramme : [a ; b[ (20 dans le 3ᵉ), intervalle vide [30 ; 40[ gardé (0) → '
  + hi.map(i => i.libelle + '=' + i.valeur).join(' '));
A(SK.compatible('histogramme', { type: 'compte' }) && SK.compatible('histogramme', { type: 'somme', champ: 'x' })
  && !SK.compatible('histogramme', { type: 'moyenne', champ: 'x' }),
  'histogramme : compte et somme acceptés, moyenne refusée (elle ne s’additionne pas)');

// ── Registre des types (StatsKit.types) ──
{
  const T = SK.types, noms = Object.keys(T),
    CHAMPS = ['serie', 'mesure', 'top', 'orientation', 'detail', 'xy', 'taille', 'etiquette', 'ligne', 'dates', 'carte', 'kpi', 'jauge', 'table', 'format', 'matrice', 'radar', 'resultat', 'graphe',
      'references', 'annotations', 'miseEnForme', 'constat'];
  const FAMILLES = ['categories', 'axes', 'points', 'flux', 'grille', 'carte', 'temps', 'chiffres', 'tableau', 'texte'];
  A(noms.length === 26 && noms.join() === 'barres,barres-empilees,barres-empilees100,barres100,histogramme,donut,treemap,pyramide,sankey,lignes,aires,combine,nuage,matrice,radar,bulles,heatmap,carte,gantt,kpi,jauge,table,croise,resultat,graphe,constat',
    'registre : les 26 types, dans l’ordre de présentation → ' + noms.join());
  A(noms.every(k => typeof T[k].libelle === 'string' && T[k].libelle && FAMILLES.includes(T[k].famille) && Array.isArray(T[k].champs)
    && T[k].champs.every(c => CHAMPS.includes(c))),
    'registre : chaque type a un libellé, une famille connue et des champs du vocabulaire');
  let gele = Object.isFrozen(T) && noms.every(k => Object.isFrozen(T[k]) && Object.isFrozen(T[k].champs));
  try { T.barres.libelle = 'x'; T.inconnu = {}; } catch (e) { /* mode strict : refus */ }
  A(gele && T.barres.libelle === 'Barres' && !('inconnu' in T), 'registre : en lecture seule (gelé)');
  // Règles dérivées : parts d'un total → mesure additive ; flux (Sankey) → additive seulement ; sinon toute mesure
  const moy = { type: 'moyenne', champ: 'x' };
  A(noms.every(k => SK.compatible(k, moy) === !(T[k].parts || T[k].famille === 'flux')),
    'registre : compatible() suit « parts » et la famille « flux » (moyenne refusée là seulement)');
  A(SK.compatible('barres', moy) && !SK.compatible('barres', moy, [{ cle: 'a' }]), 'registre : barres avec séries = parts (moyenne refusée)');
  A(['table', 'croise', 'jauge'].every(k => SK.compatible(k, moy) && T[k].negatif === true) && T.croise.famille === 'grille'
    && T.jauge.famille === 'chiffres' && T.table.famille === 'tableau',
    'registre : table, tableau croisé, jauge acceptent toute mesure et les valeurs négatives ; familles tableau / grille / chiffres');
  A(['lignes', 'aires', 'combine'].every(k => T[k].famille === 'axes') && noms.filter(k => T[k].famille === 'axes').length === 3,
    'registre : famille « axes » = lignes, aires, combine');
  A(T.kpi.famille === 'chiffres' && !T.kpi.parts && SK.compatible('kpi', { type: 'part', champ: 'sexe', valeur: 'M' }) && SK.compatible('kpi', moy),
    'registre : kpi (famille « chiffres ») accepte toute mesure (part, moyenne…)');
  A(noms.filter(k => T[k].negatif === true).join() === 'barres,barres-empilees,lignes,combine,radar,kpi,jauge,table,croise,resultat,constat'
    && T.aires.negatif === 'sans-serie', 'registre : valeurs négatives (aires : sans série seulement)');
}

// Correctifs 0.14.1 : « une fois par » compare les clés en texte (1 et '1' : une seule valeur, comme le type 'distinct') ;
// top N avec des centaines de milliers de groupes dans « Autres » (plus de dépassement de pile)
{
  const M = [{ m: 1, v: 1 }, { m: '1', v: 1 }, { m: 2, v: 1 }];
  A(SK.calculer(M, { type: 'compte', distinct: 'm' }) === 2 && SK.calculer(M, { type: 'distinct', champ: 'm' }) === 2
    && SK.calculer(M, { type: 'somme', champ: 'v', distinct: 'm' }) === 2,
    '« une fois par » : 1 (nombre) et « 1 » (texte) = une seule clé, comme pour « distinct »');
  const big = Array.from({ length: 200000 }, (_x, i) => ({ id: 'k' + i, n: i % 7 === 0 ? 2 : 1 }));
  let items = null, err = '';
  try { items = SK.agreger(big, { dimension: { champ: 'id', top: 5 } }); } catch (e) { err = e.message; }
  const aut = items && items[items.length - 1];
  A(items && items.length === 6 && aut.estAutres && aut.lignes.length === 199995 && aut.valeur === 199995,
    'top 5 sur 200 000 identifiants : « Autres » réunit 199 995 lignes, sans dépassement de pile' + (err ? ' → ' + err : ''));
}

// Libellés venus des données : sur une seule ligne (cellule CSV sur plusieurs lignes, caractère de contrôle), clés inchangées
{
  const sale = 'Ville\r\nde\t\u0007Liège\u2028', D = [{ v: sale, n: 1 }, { v: '\n', n: 1 }, { v: 'a  b', n: 1 }];
  const it = SK.agreger(D, { dimension: { champ: 'v' } }), de = c => (it.find(i => i.cle === c) || {}).libelle;
  const f = SK.agreger(D, { dimension: { champ: 'v', libelle: () => 'x\ny' } }), c = SK.agreger([{ n: 3 }], { dimension: { champ: 'n', classes: [[0, 9, 'p\nq']] } });
  A(de(sale) === 'Ville de Liège' && de('\n') === SK.TEXTES.vide && de('a  b') === 'a  b' && f[0].libelle === 'x y' && c[0].libelle === 'p q',
    'libellés sur une ligne : retours, tabulations et contrôles → une espace ; clé brute gardée ; valeur sans texte → « vide » ; le reste inchangé → '
      + JSON.stringify(it.map(i => i.libelle)));
}

A(SK.esc('<a href="x">l\'&</a>') === '&lt;a href=&quot;x&quot;&gt;l&#39;&amp;&lt;/a&gt;' && SK.esc(null) === '' && SK.esc(0) === '0',
  'esc : & < > " \' échappés, null → chaîne vide');

bilan();
