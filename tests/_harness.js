/*
 * tests/_harness.js — socle commun des suites :
 *     const { chromium, serve, EXEC, A, bilan } = require('./_harness');
 * puis `A(condition, 'message')` pour chaque vérification et `bilan()` en dernière ligne (résumé « N échec(s) » / « OK » + code de sortie).
 * `chromium` charge Playwright à l'USAGE (les suites sans navigateur ne le chargent pas). Chromium : variable CHROMIUM_PATH, sinon celui
 * installé par `npx playwright install chromium`.
 */
const { serve } = require('./_serve');

const EXEC = process.env.CHROMIUM_PATH || undefined;
const AIDE = 'lancez « npm ci » puis « npx playwright-core install chromium » (ou CHROMIUM_PATH=<chemin de Chrome / Chromium>)';
function playwright() {
  try { return require('playwright-core'); } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
    console.log('✗ Playwright absent (dépendances non installées) : ' + AIDE); process.exit(1);
  }
}
const chromium = { launch: (o = {}) => playwright().chromium.launch(Object.assign({}, o, { executablePath: EXEC })).catch(e => {
  if (/executable doesn't exist|ENOENT/i.test(e.message)) { console.log('✗ Navigateur introuvable' + (EXEC ? ' (CHROMIUM_PATH=' + EXEC + ')' : '')
    + ' : ' + AIDE); process.exit(1); }
  throw e;
}) };
let fails = 0;
const A = (cond, msg) => { if (!cond) { fails++; console.log('✗ FAIL ' + msg); } else console.log('✓ ' + msg); };
const bilan = () => { console.log(fails ? `\n${fails} échec(s)` : '\nOK'); process.exit(fails ? 1 : 0); };

module.exports = { chromium, serve, EXEC, A, bilan };
