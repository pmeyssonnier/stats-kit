/*
 * tests/demo-import.test.js — démonstration de StatsKit : import CSV → tuiles automatiques, ajout d’une tuile, export Excel → réimport, mesure refusée.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-import.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const { ouvrirDemo, CSV } = require('./_demo');

(async () => {
  const { p, etat, dir, fin } = await ouvrirDemo();
  // Import d'un CSV quelconque : nombres « 12,5 » reconnus, code « 0470… » gardé en texte, tuiles proposées automatiquement.
  await p.setInputFiles('#fichier', { name: 'logements.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + CSV) });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  const imp = await etat();
  const typ = await p.evaluate(() => { const l = window.Demo.courant().lignes[0]; return [typeof l.loyer, typeof l.code, l.code]; });
  A(imp.cartes >= 3 && /60 lignes et 6 colonnes/.test(imp.msg) && /automatiquement/.test(imp.msg),
    'import CSV : 60 lignes × 6 colonnes, tuiles proposées automatiquement (' + imp.cartes + ')');
  A(typ[0] === 'number' && typ[1] === 'string' && typ[2] === '0470100', 'import CSV : « 1234,5 » → nombre ; « 0470100 » reste du texte → ' + typ.join(', '));

  // Ajouter une tuile (moyenne d'une colonne)
  await p.click('#btnAjout'); await p.click('#mAjoutTuile');
  A(await p.evaluate(() => document.getElementById('dlgTuile').open && /Ajouter un graphique/.test(document.getElementById('dlgTitre').textContent)
    && document.getElementById('fTitre').value === ''), '+ Ajouter une tuile › Graphique : fenêtre vide');
  await p.click('#tDonnees'); await p.fill('#fTitre', 'Loyer moyen par ville'); await p.selectOption('#fType', 'barres');
    await p.selectOption('#fDim', 'ville');
  await p.click('#tDonnees'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'loyer'); await p.click('#fValider');
  const apres = await etat();
  A(apres.cartes === imp.cartes + 1 && /ajoutée/.test(apres.msg), 'formulaire : tuile ajoutée');
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'pyramide');
    await p.selectOption('#fSerie', ''); await p.click('#fValider');
  A((await etat()).cartes === apres.cartes
    && await p.evaluate(() => /série/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open),
    'formulaire : pyramide sans série refusée, message dans la fenêtre (qui reste ouverte)');
  await p.click('#dlgFermer');

  // Export Excel → réimport : mêmes tuiles (feuille « configuration »)
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fx = path.join(dir, 'export.xlsx'); await dl.saveAs(fx);
  A(/^statskit_.+\.xlsx$/.test(dl.suggestedFilename()) && fs.readFileSync(fx).slice(0, 2).toString() === 'PK',
    'export Excel : classeur .xlsx → ' + dl.suggestedFilename());
  await p.setInputFiles('#fichier', fx);
  await p.waitForFunction(() => /configuration/.test(document.getElementById('message').textContent));
  const re = await etat();
  A(re.cartes === apres.cartes && /60 lignes/.test(re.resume), 'réimport du classeur : mêmes ' + apres.cartes
    + ' tuiles reprises de la feuille « configuration »');

  // Barres empilées + moyenne : refusé au formulaire ; en JSON (sans formulaire), le bloc affiche un message au lieu d'un total faux
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres-empilees');
    await p.selectOption('#fDim', 'ville'); await p.selectOption('#fSerie', 'type');
  await p.click('#tDonnees'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'loyer'); await p.click('#fValider');
  A(await p.evaluate(() => /additionnent/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open),
    'formulaire : moyenne + barres empilées refusée (les segments s’additionnent)');
  await p.click('#fAnnuler');
  const nonAdd = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    StatsKit.bloc(d, [{ v: 'a', s: 'x', n: 10 }, { v: 'a', s: 'y', n: 20 }], { type: 'barres-empilees', titre: 't', dimension: { champ: 'v' },
      series: { champ: 's', valeurs: { x: { libelle: 'x' }, y: { libelle: 'y' } } }, mesure: { type: 'moyenne', champ: 'n' } });
    const r = { msg: (d.querySelector('.sk-erreur') || {}).textContent || '', barres: d.querySelectorAll('rect, .sk-barre').length }; d.remove(); return r;
  });
  A(/incompatible/.test(nonAdd.msg) && nonAdd.barres === 0, 'StatsKit : moyenne empilée → message, aucune barre dessinée → ' + nonAdd.msg);

  // Classeur exporté par une version précédente (lignes « kpi » { libelle, mesure, … } à part) : KPI repris comme tuiles « kpi », en tête
  await p.addScriptTag({ url: '/demo/lib/xlsx.full.min.js' });
  const ancien = await p.evaluate(async () => {
    const wb = XLSX.utils.book_new(), lignes = [{ ville: 'Liège', loyer: 700 }, { ville: 'Namur', loyer: 650 }, { ville: 'Liège', loyer: 800 }];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lignes), 'donnees');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['genre', 'json', 'resume'],
      ['kpi', JSON.stringify({ libelle: 'Logements', mesure: { type: 'compte' } }), 'Logements'],
      ['tuile', JSON.stringify({ type: 'barres', titre: 'Par ville', dimension: { champ: 'ville' } }), 'Par ville (barres)'],
      ['kpi', JSON.stringify({ libelle: 'Loyer moyen', mesure: { type: 'moyenne', champ: 'loyer' }, suffixe: ' €' }), 'Loyer moyen'],
      ['kpi', JSON.stringify({ libelle: 'Faux', mesure: { type: 'somme', champ: 'colonne_absente' } }), 'refusé']]), 'configuration');
    await window.Demo.importer(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'ancien.xlsx')); await new Promise(r => setTimeout(r, 300));
    return { t: window.Demo.courant().tuiles.map(t => t.type + ':' + t.titre),
      kpi: [...document.querySelectorAll('#grille .carte-kpi .sk-kpi-val')].map(v => v.textContent), msg: document.getElementById('message').textContent };
  });
  A(ancien.t.join() === 'kpi:Logements,kpi:Loyer moyen,barres:Par ville' && ancien.kpi.join() === '3,716,7 €' && /\(3 tuiles\)/.test(ancien.msg)
    && /1 ligne\(s\) de configuration ignorée/.test(ancien.msg),
    'import d’un ancien classeur (lignes « kpi ») : KPI convertis en tuiles en tête, KPI à colonne absente écarté (compté) → ' + JSON.stringify(ancien));

  // Classeur exporté avec une sélection (sélecteur « ville » = Liège) : toutes les lignes importées, filtre repris et SIGNALÉ,
  // « Afficher toutes les lignes » le retire (le sélecteur reste, sans choix)
  const filtre = await p.evaluate(async () => {
    const wb = XLSX.utils.book_new(),
      lignes = [{ ville: 'Liège', loyer: 700 }, { ville: 'Namur', loyer: 650 }, { ville: 'Liège', loyer: 800 }, { ville: 'Mons', loyer: 600 }];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(lignes), 'donnees');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['genre', 'json', 'resume'],
      ['tuile', JSON.stringify({ type: 'kpi', titre: 'Logements', mesure: { type: 'compte' } }), ''],
      ['selecteur', JSON.stringify({ champ: 'ville', valeurs: ['Liège'] }), '']]), 'configuration');
    await window.Demo.importer(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'filtre.xlsx')); await new Promise(r => setTimeout(r, 300));
    const m = document.getElementById('message'),
      avant = { msg: m.textContent, alerte: m.classList.contains('alerte'), kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val')
        .textContent, n: window.Demo.courant().lignes.length };
    m.querySelector('button').click(); await new Promise(r => setTimeout(r, 200));
    return { avant, apres: { msg: m.textContent, kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent,
      sel: JSON.stringify(window.Demo.courant().selecteurs) } };
  });
  A(filtre.avant.n === 4 && filtre.avant.kpi === '2' && filtre.avant.alerte
    && /Filtre repris du fichier \(ville : Liège\) : 2 lignes affichées sur 4/.test(filtre.avant.msg)
    && filtre.apres.kpi === '4' && /4 lignes affichées/.test(filtre.apres.msg) && filtre.apres.sel === '[{"champ":"ville","valeurs":[]}]',
    'import d’un classeur filtré : toutes les lignes importées, filtre signalé (lignes affichées / total), « Afficher toutes les lignes » le retire → ' + JSON.stringify(filtre));

  // Vraies cellules de date d'Excel (nombre au format date) → « AAAA-MM-JJ » : colonnes dérivées (mois) calculées
  const dx = await p.evaluate(async () => {
    await DemoIO.chargerXlsx();
    const ws = XLSX.utils.aoa_to_sheet([['date', 'quand', 'n'], [new Date(2025, 2, 15), new Date(2025, 10, 30, 14, 30), 1], ['texte', 45000, 2]],
      { cellDates: true });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'donnees');
    const re = await DemoIO.lire(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'dates.xlsx'));
    return { l: re.lignes, mois: re.lignes.map(l => DemoSpec.deriver('mois', l.date)) };
  });
  A(dx.l[0].date === '2025-03-15' && dx.l[0].quand === '2025-11-30 14:30' && dx.l[1].date === 'texte' && dx.l[1].quand === 45000 && dx.mois[0] === 3,
    'import Excel : cellules de date → « 2025-03-15 » (heure gardée), nombre ordinaire inchangé, colonne dérivée « mois » calculée → ' + JSON.stringify(dx));

  // Classeur à plusieurs feuilles de données : fenêtre « Feuilles à importer » (feuille vide grisée, choix réunir / un jeu par feuille,
  // Échap = annulé) ; feuille « donnees » choisie seule : sa configuration s'applique
  const classeur = await p.evaluate(() => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ ville: 'Liège', n: 1 }, { ville: 'Namur', n: 2 }]), 'donnees');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ ville: 'Mons', n: 3, extra: 'x' }]), 'Juillet');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['vide']]), 'Notes');
    XLSX.utils.book_append_sheet(wb,
      XLSX.utils.aoa_to_sheet([['genre', 'json', 'resume'],
        ['tuile', JSON.stringify({ type: 'kpi', titre: 'Villes', mesure: { type: 'distinct', champ: 'ville' } }), '']]), 'configuration');
    return Array.from(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })));
  });
  const envoyer = async () => { await p.setInputFiles('#fichier',
    { name: 'mois.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(classeur) }); await p.waitForSelector('#dlgFeuilles[open]'); };
  const nJeux = () => p.evaluate(() => window.Demo.jeux.length);
  const n0 = await nJeux();
  await envoyer();
  const fe = await p.evaluate(() => ({ li: [...document.querySelectorAll('#feuListe li')].map(l => { const i = l.querySelector('input');
    return i.value + (i.checked ? '+' : '') + (i.disabled ? '!' : ''); }).join(),
    mode: document.getElementById('feuMode').disabled, focus: document.activeElement.value }));
  await p.keyboard.press('Escape'); await p.waitForFunction(() => /annulé/.test(document.getElementById('message').textContent));
  const annule = await nJeux() === n0;
  await envoyer(); await p.click('#feuOk'); await p.waitForFunction(n => window.Demo.jeux.length === n + 1, n0);
  const seule = await p.evaluate(() => ({ nom: window.Demo.courant().nom, t: window.Demo.courant().tuiles.map(t => t.titre).join(),
    n: window.Demo.courant().lignes.length }));
  await envoyer(); await p.check('#feuListe input[value="Juillet"]');
  const modeActif = await p.evaluate(() => !document.getElementById('feuMode').disabled);
  await p.check('input[name="feuMode"][value="reunir"]'); await p.click('#feuOk'); await p.waitForFunction(n => window.Demo.jeux.length === n + 2, n0);
  const reunies = await p.evaluate(() => { const j = window.Demo.courant();
    return { nom: j.nom, cols: j.colonnes.join(), feuilles: j.lignes.map(l => l.feuille + ':' + l.ville + ':' + l.extra).join('|') }; });
  await envoyer(); await p.click('#feuTout'); await p.click('#feuOk'); await p.waitForFunction(n => window.Demo.jeux.length === n + 4, n0);
  const separes = await p.evaluate(() => ({ noms: window.Demo.jeux.slice(-2).map(j => j.nom + ':' + j.lignes.length).join('|'),
    msg: document.getElementById('message').textContent,
    tuiles: window.Demo.jeux.slice(-2).map(j => j.tuiles.map(t => t.titre).indexOf('Villes') >= 0).join() }));
  A(fe.li === 'donnees+,Juillet,Notes!' && fe.mode && fe.focus === 'donnees' && annule,
    'classeur à plusieurs feuilles : fenêtre de choix (feuille principale cochée, feuille vide grisée, mode grisé pour une feuille), Échap = rien importé → ' + JSON.stringify(fe));
  A(seule.nom === 'mois (importé)' && seule.t === 'Villes' && seule.n === 2, 'feuille « donnees » seule : configuration du classeur appliquée → '
    + JSON.stringify(seule));
  A(modeActif && reunies.nom === 'mois — donnees + Juillet (importé)' && reunies.cols === 'feuille,ville,n,extra'
    && reunies.feuilles === 'donnees:Liège:|donnees:Namur:|Juillet:Mons:x',
    'deux feuilles réunies : un jeu, colonnes réunies, colonne « feuille » d’origine → ' + JSON.stringify(reunies));
  A(separes.noms === 'mois — donnees (importé):2|mois — Juillet (importé):1' && /en 2 jeux/.test(separes.msg) && separes.tuiles === 'true,false'
    && /feuille « configuration » pour la feuille principale/.test(separes.msg),
    'un jeu par feuille : un jeu par feuille cochée (feuille vide ignorée), configuration appliquée à la feuille principale → ' + JSON.stringify(separes));

  await fin();
})();
