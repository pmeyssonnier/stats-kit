/*
 * tests/demo-colonnes.test.js — démonstration de StatsKit : colonnes retirées du jeu (« ☰ Colonnes… », onglet Tableau).
 * Fenêtre (colonnes utilisées protégées), retrait (tableau, sélecteurs, export), « Annuler », gardé au rechargement, « ↺ » remet
 * la colonne et ses valeurs ; colonne vide signalée par le contrôle de qualité : « Retirer la colonne ».
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-colonnes.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const { ouvrirDemo, choisirJeu, outil } = require('./_demo');

(async () => {
  const { p, dir, fin } = await ouvrirDemo();
  await choisirJeu(p, 'D'); await outil(p, 'colonnes');
  const avant = await p.evaluate(() => ({ cols: window.Demo.courant().colonnes.slice(), urb: window.Demo.courant().lignes.map(l => l.urbain_pct) }));
  await p.click('#btnColonnes');
  const d0 = await p.evaluate(() => { const li = c => document.querySelector('#colListe li[data-col="' + c + '"]');
    return { open: document.getElementById('dlgColonnes').open, n: document.querySelectorAll('#colListe li').length,
      coches: document.querySelectorAll('#colListe input:checked').length,
      iso3: li('iso3').querySelector('input').disabled, usage: li('iso3').querySelector('.col-usage').textContent,
        libre: !li('urbain_pct').querySelector('input').disabled,
      sc: !!li('sous_continent'), etat: document.getElementById('colEtat').textContent, focus: document.activeElement.id }; });
  A(d0.open && d0.n === 14 && d0.coches === 14 && d0.iso3 && /^Utilisée par (tuile|KPI)/.test(d0.usage) && d0.libre && !d0.sc
    && /^14 colonnes gardées\.$/.test(d0.etat) && d0.focus === 'colCherche',
    'fenêtre « Colonnes du jeu » : 14 colonnes des données (pas les dérivées), toutes cochées ; « iso3 » utilisée, protégée, usage cité → '
      + JSON.stringify(d0));
  await p.fill('#colCherche', 'urb');
  A(await p.evaluate(() => [...document.querySelectorAll('#colListe li')].filter(l => !l.hidden).map(l => l.dataset.col).join()) === 'urbain_pct',
    'recherche : « urb » → urbain_pct');
  await p.fill('#colCherche', '');
  await p.uncheck('#colListe input[value="urbain_pct"]'); await p.uncheck('#colListe input[value="capitale"]');
  A(/12 colonnes gardées, 2 retirées/.test(await p.textContent('#colEtat')), 'état : 12 gardées, 2 retirées');
  await p.click('#colOk');
  await p.waitForFunction(() => (window.Demo.courant().retirees || []).length === 2);
  const r1 = await p.evaluate(() => { const j = window.Demo.courant();
    return { cols: j.colonnes.includes('urbain_pct') || j.colonnes.includes('capitale'),
      th: [...document.querySelectorAll('#tableau thead button[data-col]')].map(b => b.dataset.col),
      ligne: 'urbain_pct' in j.lignes[0], msg: document.getElementById('message').textContent,
        puces: [...document.querySelectorAll('#listeRetirees li span')].map(s => s.textContent),
      sel: [...document.querySelectorAll('#selAjout option')].map(o => o.value).includes('capitale'),
        garde: JSON.parse(localStorage.getItem('statskit-demo.config')).D.retirees,
      focus: document.activeElement.id }; });
  A(!r1.cols && !r1.th.includes('urbain_pct') && !r1.ligne && /Colonnes retirées : capitale, urbain_pct\./.test(r1.msg)
    && r1.puces.join() === '🚫 capitale,🚫 urbain_pct' && !r1.sel
    && r1.garde.join() === 'capitale,urbain_pct' && r1.focus === 'btnColonnes',
  'Appliquer : colonnes retirées du jeu (tableau, lignes, sélecteurs), message avec « Annuler », puces, configuration gardée, focus rendu → '
    + JSON.stringify(r1));
  await p.click('#message button');
  A(await p.evaluate(() => !(window.Demo.courant().retirees || []).length && window.Demo.courant().colonnes.includes('capitale')
    && document.getElementById('listeRetirees').hidden),
    'Annuler : colonnes remises');
  // de nouveau retirées, puis gardées après rechargement ; export Excel sans elles
  await p.click('#btnColonnes'); await p.uncheck('#colListe input[value="urbain_pct"]'); await p.uncheck('#colListe input[value="capitale"]');
    await p.click('#colOk');
  await p.waitForFunction(() => (window.Demo.courant().retirees || []).length === 2);
  await p.click('#tGraphes');   // onglet retenu : la grille au rechargement
  await p.reload(); await p.waitForSelector('#grille .carte:not(.carte-kpi)'); await choisirJeu(p, 'D');
  const r2 = await p.evaluate(() => ({ ret: window.Demo.courant().retirees, cols: window.Demo.courant().colonnes.length,
    cartes: document.querySelectorAll('#grille .carte').length }));
  A(r2.ret.join() === 'capitale,urbain_pct' && r2.cols === avant.cols.length - 2 && r2.cartes > 5,
    'rechargement : colonnes toujours retirées, tuiles dessinées → ' + JSON.stringify(r2));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const f = path.join(dir, 'col.xlsx'); await dl.saveAs(f);
  const x = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    return XLSX.utils.sheet_to_json(wb.Sheets.donnees, { header: 1 })[0];
  }, fs.readFileSync(f).toString('base64'));
  A(!x.includes('capitale') && !x.includes('urbain_pct') && x.includes('iso3'),
    'export Excel : colonnes retirées absentes de la feuille « donnees » → ' + x.join(','));
  // ↺ remet une colonne, avec ses valeurs
  await outil(p, 'colonnes');
  await p.click('#listeRetirees [data-remettre="urbain_pct"]');
  const r3 = await p.evaluate(() => ({ ret: window.Demo.courant().retirees, urb: window.Demo.courant().lignes.map(l => l.urbain_pct),
    i: window.Demo.courant().colonnes.indexOf('urbain_pct') }));
  A(r3.ret.join() === 'capitale' && JSON.stringify(r3.urb) === JSON.stringify(avant.urb)
    && r3.i === avant.cols.filter(c => c !== 'capitale').indexOf('urbain_pct'),
      '↺ : colonne remise à sa place, avec toutes ses valeurs → '
        + JSON.stringify({ ret: r3.ret, i: r3.i, attendu: avant.cols.indexOf('urbain_pct'), u: r3.urb.slice(0, 3), a: avant.urb.slice(0, 3) }));
  await p.click('#tGraphes'); await p.click('#btnOrigine');
  A(await p.evaluate(n => !(window.Demo.courant().retirees || []).length && window.Demo.courant().colonnes.join() === n, avant.cols.join()),
    '« Tuiles d’origine » : toutes les colonnes remises');

  // Colonne vide (CSV importé) : « Retirer la colonne » depuis le contrôle de qualité
  const csv = 'ville;vide;n\n' + Array.from({ length: 12 }, (_, i) => ['Liège', 'Namur', 'Mons'][i % 3] + ';;' + i).join('\n');
  await p.setInputFiles('#fichier', { name: 'vide.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  await outil(p, 'qualite');
  await p.click('#qualiteListe [data-q-retirer="vide"]');
  const v = await p.evaluate(() => ({ cols: window.Demo.courant().colonnes, titre: document.getElementById('qualiteTitre').textContent }));
  A(v.cols.join() === 'ville,n' && !/Colonne vide/.test(await p.textContent('#qualiteListe')),
    'contrôle de qualité : colonne vide → « Retirer la colonne » → ' + JSON.stringify(v));
  await fin();
})();
