// scripts/empreintes.js — empreintes de version des fichiers chargés par demo/index.html (« js/app.js?v=3f2a9c1b0d »).
// GitHub Pages autorise le navigateur à garder chaque fichier 10 minutes en cache : sans empreinte, une nouvelle page peut
// tourner avec l'ancien app.js (champ du formulaire vide…). L'empreinte change avec le CONTENU du fichier : le navigateur
// recharge exactement ce qui a changé, rien d'autre.
//   node scripts/empreintes.js            → réécrit demo/index.html
//   node scripts/empreintes.js --verifier → code de sortie 1 si une empreinte n'est plus à jour (utilisé par les tests)
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = path.join(__dirname, '..', 'demo'), PAGE = path.join(D, 'index.html');

function empreinte(fichier) { return crypto.createHash('sha256').update(fs.readFileSync(path.join(D, fichier))).digest('hex').slice(0, 10); }
// Page avec les bonnes empreintes : chaque src / href local (sans ../, ni / ni réseau) reçoit ?v=<empreinte>.
function avecEmpreintes(html) {
  return html.replace(/((?:src|href)=")([^"?#]+)(?:\?v=[0-9a-f]*)?(")/g, function (m, a, f, z) {
    if (/^(\.\.|\/|[a-z]+:)/i.test(f) || !fs.existsSync(path.join(D, f))) return m;
    return a + f + '?v=' + empreinte(f) + z;
  });
}
function aJour() { const h = fs.readFileSync(PAGE, 'utf8'); return h === avecEmpreintes(h); }

if (require.main === module) {
  if (process.argv.includes('--verifier')) {
    if (!aJour()) { console.error('demo/index.html : empreintes périmées — lancer « npm run empreintes ».'); process.exit(1); }
    console.log('Empreintes à jour.');
  } else {
    const h = fs.readFileSync(PAGE, 'utf8'), n = avecEmpreintes(h);
    if (n !== h) fs.writeFileSync(PAGE, n);
    console.log(n !== h ? 'demo/index.html : empreintes mises à jour.' : 'Empreintes déjà à jour.');
  }
}
module.exports = { avecEmpreintes, aJour };
