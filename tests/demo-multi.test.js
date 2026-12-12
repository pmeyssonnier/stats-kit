/*
 * tests/demo-multi.test.js — démonstration de StatsKit : tuiles de PLUSIEURS jeux dans un même tableau de bord (tuile.jeu).
 * Formulaire (champ « Données »), dessin avec les données et le dictionnaire de l'autre jeu, sélecteurs communs, rechargement,
 * export Excel (tuile d'un autre jeu non exportée), jeu source supprimé. Données fictives.
 * Lancer :  CHROMIUM_PATH=… node tests/demo-multi.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  const importer = async (nom, csv) => {
    await p.setInputFiles('#fichier', { name: nom, mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await p.waitForFunction(n => window.Demo.courant().description.includes(n), nom);
  };
  // Deux jeux : contacts de juin (3 lignes) et de juillet (5 lignes), même colonne « ville »
  await importer('juillet.csv', 'ville;statut\nLiège;Fait\nNamur;Fait\nLiège;Refus\nMons;Fait\nMons;Absent');
  const idJuillet = await p.evaluate(() => window.Demo.courant().id);
  await importer('juin.csv', 'ville;statut\nLiège;Fait\nNamur;Absent\nLiège;Fait');
  const idJuin = await p.evaluate(() => window.Demo.courant().id);

  // Formulaire : « Données » liste les autres jeux ; choisir juillet → colonnes de juillet ; KPI « Contacts de juillet »
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  const opts = await p.evaluate(() => [...document.querySelectorAll('#fJeu option')].map(o => o.value + ':' + o.textContent));
  await p.selectOption('#fJeu', idJuillet);
  await p.fill('#kTitre', 'Contacts de juillet');
  const json = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  const kpi = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')].find(x => /Contacts de juillet/.test(x.textContent));
    return c && { val: c.querySelector('.sk-kpi-val').textContent, src: (c.querySelector('.tuile-source') || {}).textContent }; });
  A(opts.length >= 2 && opts[0].startsWith(':Ce jeu') && opts.some(o => o.startsWith(idJuillet + ':')) && json.jeu === idJuillet && kpi
    && kpi.val === '5' && /juillet/.test(kpi.src),
    'formulaire « Données » : KPI qui lit un autre jeu (5 contacts de juillet), nom du jeu sous le titre → ' + JSON.stringify({ opts, jeu: json.jeu, kpi }));

  // Graphique d'un autre jeu (objet ajouté sans enregistrer : absent après rechargement) : barres par ville de juillet ;
  // une colonne absente de juillet est refusée
  const g = await p.evaluate(id => {
    const j = window.Demo.courant();
    j.tuiles.push({ type: 'barres', titre: 'Juillet par ville', jeu: id, dimension: { champ: 'ville' } });
    window.Demo.choisir(j);
    const c = [...document.querySelectorAll('#grille .carte')].find(x => /Juillet par ville/.test(x.textContent));
    return { barres: c ? c.querySelectorAll('.sk-barre').length : -1,
      err: DemoSpec.erreurs({ type: 'barres', titre: 'x', jeu: id, dimension: { champ: 'inconnue' } }, j.colonnes).length,
      introuvable: DemoSpec.erreurs({ type: 'kpi', titre: 'x', jeu: 'nimporte', mesure: { type: 'compte' } }, j.colonnes).join() };
  }, idJuillet);
  A(g.barres === 3 && g.err > 0 && /introuvable/.test(g.introuvable),
    'graphique d’un autre jeu : ses valeurs (3 villes) ; colonnes vérifiées d’après ce jeu ; jeu inconnu refusé → ' + JSON.stringify(g));

  // Sélecteur « ville » du tableau de bord (juin) : filtre aussi la tuile de juillet (même colonne)
  const filtre = await p.evaluate(() => {
    const j = window.Demo.courant(); j.selecteurs = [{ champ: 'ville', valeurs: ['Liège'] }]; window.Demo.choisir(j);
    const c = [...document.querySelectorAll('#grille .carte')].find(x => /Contacts de juillet/.test(x.textContent));
    const v = c.querySelector('.sk-kpi-val').textContent;
    j.selecteurs = []; window.Demo.choisir(j);
    return v;
  });
  A(filtre === '2', 'sélecteur « ville = Liège » du tableau de bord : appliqué à la tuile de l’autre jeu (2 contacts) → ' + filtre);

  // Rechargement : la tuile garde son jeu et se dessine une fois les jeux importés rechargés
  await p.evaluate(() => { const j = window.Demo.courant(); window.Demo.choisir(j); });
  await p.waitForTimeout(300);
  await p.reload(); await p.waitForFunction(() => window.Demo && window.Demo.charges); await p.evaluate(() => window.Demo.charges); await p.waitForTimeout(200);
  const apres = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')].find(x => /Contacts de juillet/.test(x.textContent));
    return { jeu: window.Demo.courant().id, val: c && c.querySelector('.sk-kpi-val') ? c.querySelector('.sk-kpi-val').textContent : null }; });
  A(apres.jeu === idJuin && apres.val === '5', 'après rechargement : tuile de l’autre jeu gardée et dessinée → ' + JSON.stringify(apres));

  // Onglet Tableau : un onglet par tableau de données du tableau de bord (juin, et juillet lu par ses tuiles) ; celui de juillet
  // montre ses lignes, sans les outils du jeu de la page, avec « Ouvrir ce jeu »
  await p.click('#tTableau');
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#ongletsTableaux [role="tab"]')].map(b => b.textContent
    + (b.getAttribute('aria-selected') === 'true' ? '*' : '')));
  await p.click('#ongletsTableaux [role="tab"]:nth-child(2)');
  const vueJuillet = await p.evaluate(() => ({ lignes: document.querySelectorAll('#tableau tbody tr').length,
    outils: getComputedStyle(document.getElementById('outilsOnglets')).display,
    texte: document.getElementById('tableauAutreTexte').textContent, ouvrir: !document.getElementById('tableauAutre').hidden }));
  await p.keyboard.press('ArrowLeft');
  const retour = await p.evaluate(() => ({ lignes: document.querySelectorAll('#tableau tbody tr').length,
    outils: getComputedStyle(document.getElementById('outilsOnglets')).display, autre: !document.getElementById('tableauAutre').hidden }));
  await p.click('#tGraphes');
  A(tabs.length === 2 && /juin/.test(tabs[0]) && tabs[0].endsWith('*') && /juillet/.test(tabs[1]) && vueJuillet.lignes === 5
    && vueJuillet.outils === 'none' && vueJuillet.ouvrir
    && /5 lignes · 2 colonnes/.test(vueJuillet.texte) && retour.lignes === 3 && retour.outils !== 'none' && !retour.autre,
    'onglet Tableau : un onglet par tableau (juin, juillet), lignes de juillet sans les outils du jeu, flèche ← : retour à juin → '
      + JSON.stringify({ tabs, vueJuillet, retour }));

  // Export Excel du tableau de bord de juin : les tuiles de juillet ne sont pas dans la feuille « configuration »
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  await p.waitForFunction(() => /non exportée/.test(document.getElementById('message').textContent));
  const ex = await p.evaluate(async b64 => {
    const wb = XLSX.read(Uint8Array.from(atob(b64), c => c.charCodeAt(0)), { type: 'array' });
    return { tuiles: XLSX.utils.sheet_to_json(wb.Sheets.configuration).filter(r => r.genre === 'tuile').map(r => JSON.parse(r.json)).filter(t => t.jeu).length,
      msg: document.getElementById('message').textContent };
  }, require('fs').readFileSync(await dl.path()).toString('base64'));
  A(ex.tuiles === 0 && /1 tuile d’un autre jeu de données non exportée : ses données/.test(ex.msg),
    'export Excel : tuiles d’un autre jeu non exportées, et dit → ' + JSON.stringify(ex));

  // Jeu source supprimé : la tuile le dit (pas d'erreur JS), au lieu de disparaître
  await p.selectOption('#selJeu', idJuillet); await p.waitForTimeout(100);
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer'); await p.click('#confOk'); await p.waitForTimeout(200);
  await p.selectOption('#selJeu', idJuin); await p.waitForTimeout(200);
  const manque = await p.evaluate(() => [...document.querySelectorAll('#grille .carte .erreur')].map(e => e.textContent));
  A(manque.length === 1 && manque.every(t => /introuvable/.test(t)), 'jeu source supprimé : ses tuiles l’indiquent (« introuvable ») → '
    + JSON.stringify(manque));

  // Classeur importé en un jeu par feuille : chaque feuille a son onglet dans l'onglet Tableau, même sans tuile qui la lise,
  // et après rechargement ; « Ouvrir ce jeu » affiche la feuille dans la page
  const lancer = p.evaluate(() => { const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ a: 1 }, { a: 2 }]), 'Enquetes');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ b: 'x' }, { b: 'y' }, { b: 'z' }]), 'Contacts');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ c: 'p' }]), 'Personnes');
    return window.Demo.importer(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'statbel.xlsx')); });
  await p.waitForSelector('#dlgFeuilles[open]'); await p.click('#feuTout'); await p.click('#feuOk'); await lancer;
  const lireTabs = () => p.evaluate(() => [...document.querySelectorAll('#ongletsTableaux [role="tab"]')].map(b => b.textContent.replace(/ \(importé\)/, '')));
  await p.click('#tTableau'); const tabsLot = await lireTabs();
  await p.reload(); await p.waitForFunction(() => window.Demo && window.Demo.charges); await p.evaluate(() => window.Demo.charges); await p.waitForTimeout(200);
  const tabsLot2 = await lireTabs();
  await p.click('#ongletsTableaux [role="tab"]:nth-child(3)'); await p.click('#btnOuvrirTableau');
  const ouvert = await p.evaluate(() => ({ jeu: window.Demo.courant().nom, sel: document.querySelector('#ongletsTableaux [aria-selected="true"]')
    .textContent, lignes: document.querySelectorAll('#tableau tbody tr').length }));
  A(tabsLot.join() === 'statbel — Enquetes,📂 statbel — Contacts,📂 statbel — Personnes' && tabsLot2.join() === tabsLot.join()
    && /Personnes/.test(ouvert.jeu) && /Personnes/.test(ouvert.sel) && ouvert.lignes === 1,
    'classeur en un jeu par feuille : un onglet par feuille (gardé après rechargement), « Ouvrir ce jeu » → ' + JSON.stringify({ tabsLot, tabsLot2, ouvert }));

  await fin();
})().catch(e => { console.error(e); process.exit(1); });
