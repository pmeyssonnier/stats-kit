/*
 * tests/demo-base.test.js — démonstration de StatsKit : démarrage : jeux A et B, onglet Tableau et tri ; copies de demo/lib/, empreintes, page autonome.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-base.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo } = require('./_demo');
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

  await p.click('#tGraphes'); await p.selectOption('#selJeu', 'B');
  const bb = await etat();
  A(bb.jeu === 'B' && bb.cartes === 9 && bb.kpis === 8 && /460 lignes · 7 colonnes · 17 tuiles/.test(bb.resume),
    'jeu B : 9 graphiques (dont table, tableau croisé, jauge, barres empilées 100 %), 8 tuiles KPI (dont 1 par canal, 1 à plusieurs mesures), 460 lignes → ' + JSON.stringify(bb));

  await fin();
})();
