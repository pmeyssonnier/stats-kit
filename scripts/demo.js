// scripts/demo.js — met la démonstration à jour d'après la bibliothèque, en une commande (npm run demo) :
//   1. copie src/stats-kit.js et src/stats-kit.css dans demo/lib/ (la démo est autonome : elle charge SES copies) ;
//   2. réécrit les empreintes ?v=… de demo/index.html (scripts/empreintes.js), pour que le navigateur recharge ce qui a changé.
//   node scripts/demo.js              → copie si besoin, puis empreintes
//   node scripts/demo.js --verifier   → ne modifie rien ; code de sortie 1 si une copie ou une empreinte est périmée
'use strict';
const fs = require('fs'), path = require('path');
const { avecEmpreintes } = require('./empreintes');

const R = path.join(__dirname, '..'), COPIES = ['stats-kit.js', 'stats-kit.css'];
const src = f => path.join(R, 'src', f), lib = f => path.join(R, 'demo', 'lib', f);
const perimees = () => COPIES.filter(f => !fs.existsSync(lib(f)) || !fs.readFileSync(src(f)).equals(fs.readFileSync(lib(f))));

if (process.argv.includes('--verifier')) {
  const p = perimees(), page = fs.readFileSync(path.join(R, 'demo', 'index.html'), 'utf8');
  const emp = page !== avecEmpreintes(page);
  p.forEach(f => console.error('demo/lib/' + f + ' : différente de src/' + f + '.'));
  if (emp) console.error('demo/index.html : empreintes périmées.');
  if (p.length || emp) { console.error('→ lancer « npm run demo ».'); process.exit(1); }
  console.log('Démo à jour : copies de demo/lib/ identiques à src/, empreintes à jour.');
} else {
  const p = perimees();
  p.forEach(f => { fs.copyFileSync(src(f), lib(f)); console.log('demo/lib/' + f + ' ← src/' + f); });
  if (!p.length) console.log('Copies de demo/lib/ déjà à jour.');
  const PAGE = path.join(R, 'demo', 'index.html'), h = fs.readFileSync(PAGE, 'utf8'), n = avecEmpreintes(h);
  if (n !== h) fs.writeFileSync(PAGE, n);
  console.log(n !== h ? 'demo/index.html : empreintes mises à jour.' : 'Empreintes déjà à jour.');
}
