/*
 * tests/demo-ouverture.test.js — ouverture allégée de la démonstration : fonds de carte chargés à la demande (js/fonds.js).
 * Catalogue identique à l'en-tête des fichiers de fonds ; à l'ouverture (jeu A), seul le fond du monde est chargé ; une tuile
 * carte de Belgique reste valide sans son tracé ; jeu C : fond de Belgique chargé une fois, cartes dessinées ; échec réseau :
 * dit sur les tuiles, sans nouvel essai en boucle, puis nouvel essai au changement d'onglet.
 * Lancer :  CHROMIUM_PATH=… node tests/demo-ouverture.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo } = require('./_demo');
const fs = require('fs'), path = require('path'), vm = require('vm');

(async () => {
  // ── Catalogue (js/fonds.js) = en-tête des fichiers fabriqués par outils/fabriquer-fonds.py ──
  const cat = {}; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../demo/js/fonds.js'), 'utf8'), { window: cat });
  const ecarts = Object.keys(cat.DemoCartes.CATALOGUE).filter(nom => {
    const f = { window: { DemoFonds: {} } }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../demo/fonds/' + nom + '.js'), 'utf8'), f);
    const vrai = f.window.DemoFonds[nom], c = cat.DemoCartes.CATALOGUE[nom];
    return !vrai || !vrai.geo || JSON.stringify([vrai.libelle, vrai.source, vrai.cles]) !== JSON.stringify([c.libelle, c.source, c.cles]);
  });
  const fichiers = fs.readdirSync(path.join(__dirname, '../demo/fonds')).map(f => f.replace(/\.js$/, '')).sort();
  A(!ecarts.length && JSON.stringify(fichiers) === JSON.stringify(Object.keys(cat.DemoCartes.CATALOGUE).sort()),
    'catalogue des fonds identique aux fichiers demo/fonds/*.js (libellé, source, propriétés) → écarts : ' + JSON.stringify(ecarts));

  const { p, fin, errs } = await ouvrirDemo({ fondsALaDemande: true });
  const charges = () => p.evaluate(() => [...document.querySelectorAll('head script[src*="fonds/"]')].map(s => s.getAttribute('src').replace(/\?.*/, '')));
  // ── Ouverture (jeu A : une carte du monde) ──
  await p.waitForFunction(() => !document.querySelector('#grille .attente-fond'));
  const a = await p.evaluate(() => ({
    zones: document.querySelectorAll('#grille path.sk-zone-ok').length, belgique: !!DemoFonds.belgique.geo,
    valide: DemoSpec.erreurs({ type: 'carte', titre: 't', fond: 'belgique', cleFond: 'province', dimension: { champ: 'nationalite' },
      mesure: { type: 'compte' } }, Demo.courant().colonnes),
    inconnu: DemoSpec.erreurs({ type: 'carte', titre: 't', fond: 'lune', dimension: { champ: 'nationalite' }, mesure: { type: 'compte' } },
      Demo.courant().colonnes).join(' ') }));
  A(JSON.stringify(await charges()) === '["fonds/monde.js"]' && a.zones > 10 && !a.belgique,
    'ouverture (jeu A) : seul le fond du monde est chargé, la carte est dessinée → ' + JSON.stringify(a));
  A(!a.valide.length && /fond inconnu « lune »/.test(a.inconnu),
    'tuile carte de Belgique valide avant le chargement de son fond (catalogue) ; fond inconnu refusé');

  // ── Jeu B (sans carte) : rien de plus ; jeu C : fond de Belgique en échec réseau ──
  await p.selectOption('#selJeu', 'B'); await p.waitForFunction(() => Demo.courant().id === 'B');
  A(JSON.stringify(await charges()) === '["fonds/monde.js"]', 'jeu B (sans carte) : aucun autre fond chargé');
  let essais = 0;
  await p.route('**/fonds/belgique.js*', r => { essais++; r.abort(); });
  await p.selectOption('#selJeu', 'C');
  await p.waitForFunction(() => document.querySelectorAll('#grille .erreur').length >= 3);
  await p.waitForTimeout(400);
  const e = await p.evaluate(() => ({ erreurs: [...document.querySelectorAll('#grille .erreur')].map(x => x.textContent),
    attente: document.querySelectorAll('#grille .attente-fond').length }));
  A(e.erreurs.length === 3 && e.erreurs.every(t => /fond de carte « belgique » non chargé.*réessayer/.test(t)) && !e.attente && essais === 1,
    'fond non chargé : dit sur les 3 cartes de Belgique, un seul essai (pas de boucle) → '
      + JSON.stringify({ n: e.erreurs.length, essais, texte: e.erreurs[0] }));
  // ── Nouvel essai au changement d'onglet : cartes dessinées, fond chargé une fois ──
  await p.unroute('**/fonds/belgique.js*');
  for (let i = errs.length - 1; i >= 0; i--) if (/ERR_FAILED/.test(errs[i])) errs.splice(i, 1);   // l'échec voulu, vu par la console
  await p.click('#tTableau'); await p.click('#tGraphes');
  await p.waitForFunction(() => !document.querySelector('#grille .attente-fond, #grille .erreur'));
  const c = await p.evaluate(() => ({ points: document.querySelectorAll('#grille circle.sk-clic').length,
    zones: document.querySelectorAll('#grille path.sk-zone-ok').length }));
  const l = await charges();
  A(c.points >= 31 && c.zones >= 22 && l.filter(x => x === 'fonds/belgique.js').length === 1,
    'nouvel essai au changement d’onglet : cartes de Belgique dessinées, fond ajouté une seule fois → ' + JSON.stringify({ c, l }));

  await fin();
})();
