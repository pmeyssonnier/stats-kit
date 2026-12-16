/*
 * tests/lancer.js — lance toutes les suites, plusieurs à la fois, et résume (vérifications, échecs, durée) :
 *     node tests/lancer.js                 toutes : calculs sous Node, puis la démonstration dans Chromium (CHROMIUM_PATH)
 *     node tests/lancer.js --calculs       seulement les suites sans navigateur (quelques dixièmes de seconde)
 *     node tests/lancer.js demo-jeux …     seulement les suites nommées (nom de fichier, sans .test.js)
 *     node tests/lancer.js --jobs=1        une suite à la fois (débogage) ; --jobs=N : N à la fois
 * Par défaut : autant de suites à la fois que de cœurs, 4 au plus, les plus longues du dernier passage d'abord (tests/.durees.json).
 * Chaque suite garde son processus, son Chromium, son port
 * éphémère et ses dossiers temporaires ; sa sortie est affichée d'un bloc, dans l'ordre de la liste, dès qu'elle est finie.
 * Code de sortie 1 si une suite échoue. Les suites restent lançables seules : node tests/<suite>.test.js
 */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const CALCULS = ['stats-kit', 'demo-calculs'];   // sans navigateur
const DEMO = fs.readdirSync(__dirname).filter(f => /^demo-.*\.test\.js$/.test(f)).map(f => f.replace(/\.test\.js$/, ''))
  .filter(n => !CALCULS.includes(n)).sort((a, b) => (a === 'demo-base' ? -1 : b === 'demo-base' ? 1 : a.localeCompare(b)));
const args = process.argv.slice(2), noms = args.filter(a => !a.startsWith('--'));
// Les plus longues d'abord (durées du dernier passage, gardées dans tests/.durees.json, non suivi par git) : une longue suite lancée
// en dernier finirait seule pendant que les autres processus attendent. Sans durées connues : l'ordre de la liste.
const FDUREES = path.join(__dirname, '.durees.json');
let durees = {};
try { durees = JSON.parse(fs.readFileSync(FDUREES, 'utf8')) || {}; } catch (e) { /* premier passage */ }
const suites = (noms.length ? noms : args.includes('--calculs') ? CALCULS : CALCULS.concat(DEMO))
  .map((n, i) => ({ n, i })).sort((a, b) => ((durees[b.n] || 0) - (durees[a.n] || 0)) || a.i - b.i).map(x => x.n);
const ordreAffiche = noms.length ? noms : args.includes('--calculs') ? CALCULS : CALCULS.concat(DEMO);

const optJobs = args.find(a => a.startsWith('--jobs='));
const jobs = optJobs ? parseInt(optJobs.slice(7), 10) : Math.min(4, (os.availableParallelism ? os.availableParallelism() : os.cpus().length) || 1);
if (!(jobs >= 1)) { console.log('Option invalide : ' + optJobs + ' (attendu : --jobs=N, N ≥ 1)'); process.exit(1); }

// Sans Playwright installé, les suites de la démo ne peuvent pas démarrer : un seul message, au lieu d'une erreur par suite
let sansNavigateur = false;
try { require.resolve('playwright-core'); } catch (e) { sansNavigateur = true; }
if (sansNavigateur && suites.some(n => !CALCULS.includes(n))) {
  console.log('Playwright absent : suites de la démonstration non lancées. Lancez « npm ci » puis « npx playwright-core install chromium ».');
}

// Une suite → { n, ok, ko, ms, code, sortie, saute? } ; jamais rejetée
function lancer(n) {
  const f = path.join(__dirname, n + '.test.js');
  if (!fs.existsSync(f)) return Promise.resolve({ n, ok: 0, ko: 1, ms: 0, code: 1, sortie: 'Suite inconnue : ' + n + '\n' });
  if (sansNavigateur && !CALCULS.includes(n)) return Promise.resolve({ n, ok: 0, ko: 0, ms: 0, code: 1, sortie: '', saute: true });
  return new Promise(resolve => {
    const t0 = Date.now(), morceaux = [];
    const p = spawn(process.execPath, [f], { env: process.env });
    p.stdout.on('data', d => morceaux.push(d));
    p.stderr.on('data', d => morceaux.push(d));
    p.on('error', e => morceaux.push(Buffer.from(String(e) + '\n')));
    p.on('close', code => {
      const sortie = Buffer.concat(morceaux).toString('utf8');
      resolve({ n, ok: (sortie.match(/^✓/gm) || []).length, ko: (sortie.match(/^✗/gm) || []).length, ms: Date.now() - t0,
        code: code == null ? 1 : code, sortie });
    });
  });
}

async function principal() {
  const t0 = Date.now(), bilan = new Array(suites.length);
  let suivante = 0, affichee = 0;
  if (jobs > 1 && suites.length > 1) console.log(suites.length + ' suites, ' + Math.min(jobs, suites.length) + ' à la fois');
  // Affiche, dans l'ordre de la liste, les suites finies dont toutes les précédentes sont déjà affichées
  const afficher = () => {
    while (affichee < suites.length && bilan[affichee]) {
      const b = bilan[affichee++];
      if (!b.saute) { console.log('\n── ' + b.n + ' ──'); process.stdout.write(b.sortie); }
    }
  };
  const ouvrier = async () => {
    while (suivante < suites.length) {
      const i = suivante++;
      bilan[ordreAffiche.indexOf(suites[i])] = await lancer(suites[i]);   // affichage : dans l'ordre de la liste, pas d'exécution
      afficher();
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, suites.length) }, ouvrier));

  // durées gardées pour le prochain passage (suites réussies seulement : une suite arrêtée tôt fausserait l'ordre)
  bilan.forEach(b => { if (b.code === 0 && !b.saute) durees[b.n] = b.ms; });
  try { fs.writeFileSync(FDUREES, JSON.stringify(durees, null, 1) + '\n'); } catch (e) { /* dossier en lecture seule : ordre par défaut */ }

  console.log('\n── Bilan ──');
  bilan.forEach(b => console.log((b.code === 0 ? '✓' : '✗') + ' ' + b.n.padEnd(22) + String(b.ok).padStart(4) + ' vérifications'
    + (b.ko ? ', ' + b.ko + ' échec(s)' : '')
    + (b.saute ? ', non lancée (Playwright absent)' : b.code !== 0 && !b.ko ? ', arrêt anormal (code ' + b.code + ')' : '') + '  '
      + (b.ms / 1000).toFixed(1) + ' s'));
  const total = bilan.reduce((s, b) => s + b.ok, 0), rate = bilan.filter(b => b.code !== 0);
  const duree = ((Date.now() - t0) / 1000).toFixed(1) + ' s' + (jobs > 1 && suites.length > 1 ? ' (' + Math.min(jobs, suites.length) + ' à la fois)' : '');
  console.log(rate.length ? '\n' + rate.length + ' suite(s) en échec — ' + duree : '\nOK — ' + total + ' vérifications, ' + bilan.length + ' suites, ' + duree);
  process.exit(rate.length ? 1 : 0);
}

principal();
