/*
 * tests/lancer.js — lance toutes les suites, une par une, et résume (vérifications, échecs, durée) :
 *     node tests/lancer.js                 toutes : calculs sous Node, puis la démonstration dans Chromium (CHROMIUM_PATH)
 *     node tests/lancer.js --calculs       seulement les suites sans navigateur (quelques dixièmes de seconde)
 *     node tests/lancer.js demo-jeux …     seulement les suites nommées (nom de fichier, sans .test.js)
 * Code de sortie 1 si une suite échoue. Les suites restent lançables seules : node tests/<suite>.test.js
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const CALCULS = ['stats-kit', 'demo-calculs'];   // sans navigateur
const DEMO = fs.readdirSync(__dirname).filter(f => /^demo-.*\.test\.js$/.test(f)).map(f => f.replace(/\.test\.js$/, ''))
  .filter(n => !CALCULS.includes(n)).sort((a, b) => (a === 'demo-base' ? -1 : b === 'demo-base' ? 1 : a.localeCompare(b)));
const args = process.argv.slice(2), noms = args.filter(a => !a.startsWith('--'));
const suites = noms.length ? noms : args.includes('--calculs') ? CALCULS : CALCULS.concat(DEMO);

// Sans Playwright installé, les suites de la démo ne peuvent pas démarrer : un seul message, au lieu d'une erreur par suite
let sansNavigateur = false;
try { require.resolve('playwright-core'); } catch (e) { sansNavigateur = true; }
if (sansNavigateur && suites.some(n => !CALCULS.includes(n))) {
  console.log('Playwright absent : suites de la démonstration non lancées. Lancez « npm ci » puis « npx playwright-core install chromium ».');
}

const bilan = [];
for (const n of suites) {
  const f = path.join(__dirname, n + '.test.js');
  if (sansNavigateur && !CALCULS.includes(n) && fs.existsSync(f)) { bilan.push({ n, ok: 0, ko: 0, ms: 0, code: 1, saute: true }); continue; }
  if (!fs.existsSync(f)) { console.log('Suite inconnue : ' + n); bilan.push({ n, ok: 0, ko: 1, ms: 0, code: 1 }); continue; }
  console.log('\n── ' + n + ' ──');
  const t0 = Date.now(), r = spawnSync(process.execPath, [f], { encoding: 'utf8', env: process.env, maxBuffer: 64 * 1024 * 1024 });
  const sortie = (r.stdout || '') + (r.stderr || '');
  process.stdout.write(sortie);
  bilan.push({ n, ok: (sortie.match(/^✓/gm) || []).length, ko: (sortie.match(/^✗/gm) || []).length, ms: Date.now() - t0, code: r.status });
}
console.log('\n── Bilan ──');
bilan.forEach(b => console.log((b.code === 0 ? '✓' : '✗') + ' ' + b.n.padEnd(22) + String(b.ok).padStart(4) + ' vérifications'
  + (b.ko ? ', ' + b.ko + ' échec(s)' : '')
  + (b.saute ? ', non lancée (Playwright absent)' : b.code !== 0 && !b.ko ? ', arrêt anormal (code ' + b.code + ')' : '') + '  '
    + (b.ms / 1000).toFixed(1) + ' s'));
const total = bilan.reduce((s, b) => s + b.ok, 0), rate = bilan.filter(b => b.code !== 0);
console.log(rate.length ? '\n' + rate.length + ' suite(s) en échec' : '\nOK — ' + total + ' vérifications, ' + bilan.length + ' suites');
process.exit(rate.length ? 1 : 0);
