// scripts/assembler.js — assemble la bibliothèque : src/parts/*.js, recollés dans l'ordre de leur nom, donnent src/stats-kit.js.
// On modifie les fragments de src/parts/ ; src/stats-kit.js reste le fichier unique distribué (démo, versions publiées).
// Les fragments ne sont pas des scripts autonomes (morceaux d'une même fonction englobante) : le lint porte sur le fichier assemblé.
//   node scripts/assembler.js              → réécrit src/stats-kit.js s'il diffère
//   node scripts/assembler.js --verifier   → ne modifie rien ; code de sortie 1 si src/stats-kit.js n'est pas l'assemblage des fragments
//   node scripts/assembler.js --carte      → première ligne de chaque fragment dans src/stats-kit.js (lire un numéro de ligne d'erreur)
'use strict';
const fs = require('fs'), path = require('path');

const R = path.join(__dirname, '..'), PARTS = path.join(R, 'src', 'parts'), CIBLE = path.join(R, 'src', 'stats-kit.js');
const fragments = () => fs.readdirSync(PARTS).filter(f => /^\d\d-[\w-]+\.js$/.test(f)).sort();
const assembler = () => fragments().map(f => fs.readFileSync(path.join(PARTS, f), 'utf8')).join('');
const aJour = () => fs.existsSync(CIBLE) && fs.readFileSync(CIBLE, 'utf8') === assembler();

module.exports = { assembler, aJour, fragments };

if (require.main === module) {
  if (process.argv.includes('--verifier')) {
    if (!aJour()) { console.error('src/stats-kit.js : différent de l’assemblage de src/parts/ → lancer « npm run assembler ».'); process.exit(1); }
    console.log('src/stats-kit.js = assemblage des ' + fragments().length + ' fragments de src/parts/.');
  } else if (process.argv.includes('--carte')) {
    let n = 1;
    fragments().forEach(f => { const t = fs.readFileSync(path.join(PARTS, f), 'utf8'), l = t.split('\n').length - 1;
      console.log(String(n).padStart(5) + ' – ' + String(n + l - 1).padStart(5) + '  src/parts/' + f); n += l; });
  } else if (aJour()) console.log('src/stats-kit.js déjà à jour (' + fragments().length + ' fragments).');
  else { fs.writeFileSync(CIBLE, assembler()); console.log('src/stats-kit.js ← ' + fragments().length + ' fragments de src/parts/'); }
}
