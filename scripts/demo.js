// scripts/demo.js — met la démonstration à jour d'après la bibliothèque, en une commande (npm run demo) :
//   0. assemble src/stats-kit.js à partir des fragments de src/parts/ (scripts/assembler.js) ;
//   1. copie src/stats-kit.js et src/stats-kit.css dans demo/lib/ (la démo est autonome : elle charge SES copies) ;
//   2. réécrit les empreintes ?v=… de demo/index.html (scripts/empreintes.js), pour que le navigateur recharge ce qui a changé.
//   node scripts/demo.js              → copie si besoin, puis empreintes
//   node scripts/demo.js --verifier   → ne modifie rien ; code de sortie 1 si l'assemblage, une copie ou une empreinte est périmé
'use strict';
const fs = require('fs'), path = require('path');
const { avecEmpreintes } = require('./empreintes');
const assemblage = require('./assembler');

const R = path.join(__dirname, '..'), COPIES = ['stats-kit.js', 'stats-kit.css'];
const src = f => path.join(R, 'src', f), lib = f => path.join(R, 'demo', 'lib', f);
const perimees = () => COPIES.filter(f => !fs.existsSync(lib(f)) || !fs.readFileSync(src(f)).equals(fs.readFileSync(lib(f))));

if (process.argv.includes('--verifier')) {
  const asm = !assemblage.aJour(), p = perimees(), page = fs.readFileSync(path.join(R, 'demo', 'index.html'), 'utf8');
  const emp = page !== avecEmpreintes(page);
  if (asm) console.error('src/stats-kit.js : différent de l’assemblage de src/parts/.');
  p.forEach(f => console.error('demo/lib/' + f + ' : différente de src/' + f + '.'));
  if (emp) console.error('demo/index.html : empreintes périmées.');
  if (asm || p.length || emp) { console.error('→ lancer « npm run demo ».'); process.exit(1); }
  console.log('Démo à jour : src/stats-kit.js assemblé, copies de demo/lib/ identiques à src/, empreintes à jour.');
} else {
  if (!assemblage.aJour()) { fs.writeFileSync(path.join(R, 'src', 'stats-kit.js'), assemblage.assembler()); console.log('src/stats-kit.js ← src/parts/'); }
  const p = perimees();
  p.forEach(f => { fs.copyFileSync(src(f), lib(f)); console.log('demo/lib/' + f + ' ← src/' + f); });
  if (!p.length) console.log('Copies de demo/lib/ déjà à jour.');
  const PAGE = path.join(R, 'demo', 'index.html'), h = fs.readFileSync(PAGE, 'utf8'), n = avecEmpreintes(h);
  if (n !== h) fs.writeFileSync(PAGE, n);
  console.log(n !== h ? 'demo/index.html : empreintes mises à jour.' : 'Empreintes déjà à jour.');
}
