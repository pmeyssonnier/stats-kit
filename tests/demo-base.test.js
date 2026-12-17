/*
 * tests/demo-base.test.js — démonstration de StatsKit : démarrage : jeux A et B, onglet Tableau et tri ; copies de demo/lib/, empreintes, page autonome.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-base.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, tuile } = require('./_demo');
const fs = require('fs');
const path = require('path');

const R = path.join(__dirname, '..'), D = path.join(R, 'demo');
const memes = (a, b) => fs.readFileSync(path.join(R, a)).equals(fs.readFileSync(path.join(D, b)));
A(memes('src/stats-kit.js', 'lib/stats-kit.js'),
  'demo/lib/stats-kit.js = copie exacte de src/stats-kit.js (« npm run demo » après toute évolution de StatsKit)');
A(memes('src/stats-kit.css', 'lib/stats-kit.css'), 'demo/lib/stats-kit.css = copie exacte de src/stats-kit.css (« npm run demo »)');
const SHEETJS = 'cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41';   // SheetJS CE 0.20.3 (Apache-2.0, cf. THIRD_PARTY.md)
A(require('crypto').createHash('sha256').update(fs.readFileSync(path.join(D, 'lib', 'xlsx.full.min.js'))).digest('hex') === SHEETJS,
  'demo/lib/xlsx.full.min.js = SheetJS 0.20.3 d’origine (empreinte sha256)');
const html = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
const sources = [...html.matchAll(/(?:src|href)="([^"?]+)(?:\?v=[0-9a-f]+)?"/g)].map(m => m[1]);
A(require('../scripts/empreintes').aJour(),
  'demo/index.html : empreintes de version à jour (?v=…, contre le cache du navigateur ; « npm run demo » après une modification)');
A(sources.length >= 8 && sources.every(s => !/^(\.\.|\/|https?:)/.test(s) && fs.existsSync(path.join(D, s))),
  'autonome : tout ce que la page charge est DANS son dossier (aucun ../, aucun réseau) → ' + sources.join(', '));

(async () => {
  const { p, etat, fin } = await ouvrirDemo();
  const a = await etat();
  A(a.jeu === 'A' && a.cartes === 11 && a.kpis === 7 && /219 lignes · 9 colonnes · 18 tuiles/.test(a.resume),
    'jeu A au démarrage : 11 graphiques (dont table, tableau croisé, jauge, histogramme), 7 tuiles KPI, 219 lignes → ' + JSON.stringify(a));

  await p.click('#tTableau');
  const t = await p.evaluate(() => ({ graphes: document.getElementById('pGraphes').hidden,
    lignes: document.querySelectorAll('#tableau tbody tr').length, cols: document.querySelectorAll('#tableau thead th').length,
    sel: document.getElementById('tTableau').getAttribute('aria-selected') }));
  A(t.graphes && t.sel === 'true' && t.lignes === 219 && t.cols === 9,
    'onglet Tableau : 219 lignes × 9 colonnes (dont 2 dérivées : tranches), Graphiques masqué → ' + JSON.stringify(t));
  await p.click('#tableau th button[data-col="age"]'); await p.click('#tableau th button[data-col="age"]');
  const age = await p.evaluate(() => { const k = [...document.querySelectorAll('#tableau thead th')].findIndex(th => th.querySelector('[data-col="age"]'));
    return [...document.querySelectorAll('#tableau tbody tr')].slice(0, 2).map(r => +r.children[k].textContent); });
  A(age[0] >= age[1] && age[0] >= 80, 'tri du tableau : 2ᵉ clic = décroissant → ' + age.join(', '));
  // Audit 0.14.2 : aria-sort sur la colonne triée, focus gardé sur son bouton (le tableau est redessiné) ; couleurs du JSON vérifiées
  // comme par StatsKit ; la valeur d'un filtre égale au nom d'une colonne ne « l'utilise » pas.
  const tri = await p.evaluate(() => ({ sort: document.querySelector('#tableau th[aria-sort]') && document.querySelector('#tableau th[aria-sort]').getAttribute('aria-sort'),
    n: document.querySelectorAll('#tableau th[aria-sort]').length, focus: document.activeElement.dataset.col,
    rgb: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'a' }, couleur: 'rgb(1,2,3;color:red)' }, ['a']).join(' '),
    inherit: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'a' }, couleur: 'inherit' }, ['a']).join(' '),
    oklch: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'a' }, couleur: 'var(--x, oklch(0.5 0.1 200))' }, ['a']).join(' '),
    usages: DemoDerivees.usages({ id: 'z', tuiles: [{ type: 'kpi', titre: 'k', filtre: { champ: 'a', valeur: 'b' } }], selecteurs: [] }, 'b').length,
    usagesA: DemoDerivees.usages({ id: 'z', tuiles: [{ type: 'kpi', titre: 'k', filtre: { champ: 'a', valeur: 'b' } }], selecteurs: [] }, 'a').length }));
  A(tri.sort === 'descending' && tri.n === 1 && tri.focus === 'age' && /illisible/.test(tri.rgb) && /illisible/.test(tri.inherit) && !tri.oklch
    && tri.usages === 0 && tri.usagesA === 1,
    'tableau : aria-sort « descending » sur « age », focus gardé ; couleurs (« ; » refusé, inherit refusé, var(--x, oklch()) accepté) ; '
      + 'valeur de filtre ≠ colonne utilisée → ' + JSON.stringify(tri));

  await p.click('#tGraphes'); await p.selectOption('#selJeu', 'B');
  const bb = await etat();
  A(bb.jeu === 'B' && bb.cartes === 9 && bb.kpis === 8 && /460 lignes · 7 colonnes · 17 tuiles/.test(bb.resume),
    'jeu B : 9 graphiques (dont table, tableau croisé, jauge, barres empilées 100 %), 8 tuiles KPI (dont 1 par canal, 1 à plusieurs mesures), 460 lignes → ' + JSON.stringify(bb));

  // Import : colonnes « constructor » / « toString » gardent leur nom ; référentiel pays : GB et UK (Eurostat) → Royaume-Uni,
  // GR et EL → Grèce, avec le vrai code ISO2.
  const ref = await p.evaluate(() => { const c = DemoIO.parserCsv('constructor;toString;n\nx;y;1');
    const q = v => { const r = DemoPays.chercher(v); return r ? r.iso3 + '/' + r.iso2 : null; };
    return { cols: c.colonnes, pays: ['GB', 'UK', 'GBR', 'GR', 'EL', 'Grèce'].map(q), genre: DemoPays.reconnaitre(['BE', 'FR', 'UK', 'EL', 'DE']) }; });
  A(ref.cols.join() === 'constructor,toString,n' && ref.pays.join() === 'GBR/GB,GBR/GB,GBR/GB,GRC/GR,GRC/GR,GRC/GR' && ref.genre === 'iso2',
    'import : colonnes « constructor », « toString » gardées ; pays : GB / UK → GBR, GR / EL → GRC (ISO2 GB, GR) → ' + JSON.stringify(ref));

  // Export CSV d'une tuile : un texte qui commence par = + - @ est préfixé d'une apostrophe (pas de formule dans un tableur)
  await p.evaluate(async () => { await window.Demo.importer(new File(['ville;n\n=1+1;3\n@SOMME;4\nNamur;5\n'], 'formules.csv', { type: 'text/csv' })); });
  await p.waitForFunction(() => /formules/.test(window.Demo.courant().nom) && document.querySelector('#grille [data-menu-tuile]'));
  const k = await p.evaluate(() => { const t = window.Demo.courant().tuiles; return t.findIndex(x => x.type !== 'kpi' && x.dimension && x.dimension.champ === 'ville'); });
  const [dc] = await Promise.all([p.waitForEvent('download'), tuile(p, k, 'csv')]);
  const csvT = fs.readFileSync(await dc.path(), 'utf8');
  A(k >= 0 && /(^|\n)'=1\+1;/.test(csvT) && /(^|\n)'@SOMME;/.test(csvT) && /(^|\n)Namur;/.test(csvT),
    'export CSV d’une tuile : « =1+1 » et « @SOMME » préfixés d’une apostrophe, « Namur » inchangé → ' + JSON.stringify(csvT.slice(0, 120)));

  await fin();
})();
