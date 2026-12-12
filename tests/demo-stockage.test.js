/*
 * tests/demo-stockage.test.js — démonstration de StatsKit : jeux IMPORTÉS gardés dans le navigateur (IndexedDB, js/stockage.js)
 * après un rechargement : données, tuiles, colonne dérivée, colonne retirée, nom, jeu courant ; suppression = oubli.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-stockage.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, outil } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  const recharger = async () => {
    await p.reload(); await p.waitForFunction(() => window.Demo && window.Demo.charges);
    await p.evaluate(() => window.Demo.charges); await p.waitForTimeout(100);
  };
  const etat = () => p.evaluate(() => {
    const j = window.Demo.courant();
    return { id: j.id, nom: j.nom, n: j.lignes.length, cols: j.colonnes.join(), tuiles: j.tuiles.map(t => t.type + ':' + (t.titre || '')).join('|'),
      derivees: (j.derivees || []).map(d => d.nom).join(), retirees: (j.retirees || []).join(),
        liste: [...document.getElementById('selJeu').options].map(o => o.textContent),
      cartes: document.querySelectorAll('#grille .carte').length, l0: JSON.stringify(j.lignes[0]) };
  });

  // Import d'un classeur Excel (feuille « donnees » seule : tuiles proposées), puis rechargement : le jeu est toujours là, choisi
  await p.addScriptTag({ url: '/demo/lib/xlsx.full.min.js' });
  await p.evaluate(async () => {
    const lignes = Array.from({ length: 40 },
      (_, i) => ({ ville: ['Liège', 'Namur', 'Mons'][i % 3], date: '2026-0' + (1 + i % 9) + '-15', loyer: 500 + i * 7, vide: '' }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lignes), 'donnees');
    await window.Demo.importer(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'loyers.xlsx'));
  });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  const e0 = await etat();
  await p.waitForTimeout(300);
  await recharger();
  const e1 = await etat();
  A(/^imp1-[0-9a-z]{8}$/.test(e0.id) && e1.id === e0.id && e1.nom === e0.nom && e1.n === 40 && e1.cols === e0.cols && e1.tuiles === e0.tuiles && e1.l0 === e0.l0
    && e1.cartes > 0 && e1.liste.includes(e0.nom),
    'jeu XLSX importé : retrouvé après rechargement (données, tuiles, nom), et toujours choisi → '
      + JSON.stringify({ e0: e0.nom, e1: [e1.id, e1.n, e1.cartes] }));

  // Modifications gardées : tuile retirée, nouveau nom
  // passe par les mêmes chemins que l'interface : modules (garderConfig) et renommage
  await p.evaluate(() => { const j = window.Demo.courant(); j.tuiles = j.tuiles.slice(1); });
  await p.click('#btnMenuJeu'); await p.click('#mRenommer'); await p.fill('#nomJeu', 'Loyers gardés'); await p.press('#nomJeu', 'Enter');
  const avant = await etat();
  await p.waitForTimeout(300);
  await recharger();
  const e2 = await etat();
  A(e2.nom === 'Loyers gardés' && e2.tuiles === avant.tuiles && e2.n === 40,
    'jeu importé renommé et modifié : nom et tuiles repris après rechargement → ' + JSON.stringify([e2.nom, e2.tuiles.split('|').length]));

  // Configuration (dérivée + retirée) : enregistrée par le contrôle des colonnes, rechargée avec ses valeurs
  await outil(p, 'colonnes');
  await p.click('#btnColonnes'); await p.waitForSelector('#dlgColonnes[open]');
  await p.uncheck('#colListe li[data-col="vide"] input'); await p.click('#colOk');
  await p.waitForFunction(() => !document.getElementById('dlgColonnes').open);
  await p.waitForTimeout(300);
  await recharger();
  const e3 = await etat();
  await p.click('#tGraphes');
  A(e3.retirees === 'vide' && !e3.cols.split(',').includes('vide') && e3.n === 40,
    'colonne retirée d’un jeu importé : toujours retirée après rechargement → ' + JSON.stringify([e3.cols, e3.retirees]));

  // Deuxième import : les deux gardés, dans l'ordre ; numéro suivant (pas de doublon d'identifiant)
  await p.evaluate(async () => {
    await window.Demo.importer(new File(['a;b\n1;x\n2;y\n3;x'], 'petit.csv', { type: 'text/csv' }));
  });
  await p.waitForFunction(id => window.Demo.courant().id !== id, e0.id);
  await p.waitForTimeout(300);
  await recharger();
  const e4 = await etat();
  const ids = await p.evaluate(() => window.Demo.jeux.map(j => j.id).join());
  A(/^imp2-[0-9a-z]{8}$/.test(e4.id) && ids.endsWith(e0.id + ',' + e4.id),
    'deux jeux importés : gardés tous les deux, dans l’ordre, jeu courant repris → ' + ids);

  // Choix d'un jeu livré : gardé (le jeu importé n'est pas imposé au rechargement)
  await p.selectOption('#selJeu', 'B'); await recharger();
  A((await etat()).id === 'B', 'jeu livré choisi après un jeu importé : repris au rechargement');

  // Suppression d'un jeu importé : oublié après rechargement ; « Annuler » le garde
  await p.selectOption('#selJeu', e4.id); await p.waitForTimeout(100);
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer'); await p.click('#confOk'); await p.waitForTimeout(300);
  await recharger();
  const ids2 = await p.evaluate(() => window.Demo.jeux.map(j => j.id).join());
  await p.selectOption('#selJeu', e0.id); await p.waitForTimeout(100);
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer'); await p.click('#confOk'); await p.waitForTimeout(100);
  await p.click('#message button'); await p.waitForTimeout(300);
  await recharger();
  const ids3 = await p.evaluate(() => window.Demo.jeux.map(j => j.id).join());
  A(!ids2.includes(e4.id) && ids2.includes(e0.id) && ids3.includes(e0.id),
    'jeu importé supprimé : oublié après rechargement ; supprimé puis « Annuler » : gardé → ' + JSON.stringify([ids2, ids3]));

  await fin();
})().catch(e => { console.error(e); process.exit(1); });
