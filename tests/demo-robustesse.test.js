/*
 * tests/demo-robustesse.test.js — non-régressions de l'audit du 11 décembre 2026 (PR #31 à #39) :
 *   P1 identifiant d'un jeu importé supprimé jamais réattribué (une tuile qui le lisait ne lit pas le fichier suivant) ;
 *   P1 colonne lue par la tuile d'un AUTRE tableau de bord : retrait refusé, et au rechargement la configuration de ce tableau
 *      de bord est gardée (erreur sur la seule tuile) ;
 *   P2 classeur Excel au calendrier 1904 ; avancement du Gantt stable quand les lignes changent (maj) ; histogramme automatique
 *      qui couvre une valeur juste sous une borne ;
 *   P3 import d'un classeur en un jeu par feuille : filtre repris signalé comme pour une seule feuille.
 * Suivi du même audit (0.8.0) : identifiants d'import uniques même entre deux onglets ouverts ensemble ou après un import supprimé
 *   sous une version précédente (identifiant « imp1 ») ; filtre repris signalé quel que soit l'ordre des feuilles.
 * Données fictives.
 * Lancer :  CHROMIUM_PATH=… node tests/demo-robustesse.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, outil } = require('./_demo');

(async () => {
  const { p, ctx, URL_DEMO, fin } = await ouvrirDemo();
  const importer = async (nom, csv) => {
    await p.setInputFiles('#fichier', { name: nom, mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await p.waitForFunction(n => window.Demo.courant().description.includes(n), nom);
    return p.evaluate(() => window.Demo.courant().id);
  };
  const recharger = async () => {
    await p.reload(); await p.waitForFunction(() => window.Demo && window.Demo.charges); await p.evaluate(() => window.Demo.charges);
      await p.waitForTimeout(200);
  };
  // KPI ajouté par le formulaire (enregistré) : jeu lu (facultatif), mesure et colonne (facultatives)
  const kpi = async (titre, jeu, mesure, champ) => {
    await p.click('#btnAjout'); await p.click('#mAjoutKpi');
    if (jeu) await p.selectOption('#fJeu', jeu);
    await p.fill('#kTitre', titre);
    if (mesure) { await p.selectOption('#kMesure', mesure); if (champ) await p.selectOption('#kChamp', champ); }
    await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  };
  const carte = titre => p.evaluate(t => {
    const c = [...document.querySelectorAll('#grille .carte')].find(x => (x.querySelector('.sk-titre') || {}).textContent === t);
    if (!c) return null;
    const v = c.querySelector('.sk-kpi-val'), e = c.querySelector('.erreur');
    return { val: v ? v.textContent : null, err: e ? e.textContent : null };
  }, titre);
  const supprimerJeu = async id => {
    await p.selectOption('#selJeu', id); await p.waitForFunction(id => window.Demo.courant().id === id, id);
    await p.click('#btnMenuJeu'); await p.click('#mSupprimer'); await p.click('#confOk');
    await p.waitForFunction(id => !window.Demo.jeux.some(j => j.id === id), id);
  };

  // ── P1 : jeu importé supprimé, page rechargée, nouvel import : la tuile qui lisait l'ancien jeu ne lit pas le nouveau ──
  const id1 = await importer('deux.csv', 'v\n1\n2');
  await choisirJeu(p, 'A');
  await kpi('Lignes importées', id1);
  const avant = await carte('Lignes importées');
  await supprimerJeu(id1);
  await recharger();
  const id2 = await importer('cinq.csv', 'v\n1\n2\n3\n4\n5');
  await choisirJeu(p, 'A');
  const apres = await carte('Lignes importées');
  A(avant && avant.val === '2' && id2 !== id1 && apres && apres.val === null && /introuvable/.test(apres.err || ''),
    'jeu importé supprimé puis nouvel import après rechargement : nouvel identifiant, la tuile reste « introuvable » (pas 5) → '
    + JSON.stringify({ id1, id2, avant, apres }));
  await supprimerJeu(id2);

  // ── P1 : colonne lue par la tuile d'un autre tableau de bord ──
  const src = await importer('source.csv', 'ville;montant\nLiège;10\nNamur;20');
  const hote = await importer('hote.csv', 'ville;n\nLiège;1\nMons;2\nGand;3');
  await kpi('Local', null);
  await kpi('Montant source', src, 'somme', 'montant');
  const k0 = { local: await carte('Local'), ext: await carte('Montant source') };
  // Dans le jeu source : « montant » ne peut pas être décochée, l'usage (autre tableau de bord) est cité
  await choisirJeu(p, src);
  await outil(p, 'colonnes'); await p.click('#btnColonnes'); await p.waitForSelector('#dlgColonnes[open]');
  const col = await p.evaluate(() => { const li = document.querySelector('#colListe li[data-col="montant"]');
    return { off: li.querySelector('input').disabled, usage: (li.querySelector('.col-usage') || {}).textContent }; });
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.getElementById('dlgColonnes').open);
  A(k0.local.val === '3' && k0.ext.val === '30' && col.off && /KPI « Montant source » du tableau de bord « hote/.test(col.usage || ''),
    'colonne lue par le KPI d’un autre tableau de bord : retrait impossible, usage cité → ' + JSON.stringify({ k0, col }));
  // Colonne retirée malgré tout (configuration gardée d'avant le correctif) : au rechargement, le tableau de bord hôte garde ses
  // tuiles ; seule celle qui lit « montant » est en erreur
  await p.evaluate(async id => { const j = window.Demo.jeux.find(x => x.id === id); j.retirees = ['montant'];
    j.tuiles = j.tuiles.filter(t => !/montant/.test(JSON.stringify(t))); await DemoStockage.garder(j, false); }, src);
  await recharger();
  await choisirJeu(p, hote); await p.click('#tGraphes');   // l'onglet Tableau (ouvert plus haut) est retenu
  const k1 = { local: await carte('Local'), ext: await carte('Montant source'),
    titres: await p.evaluate(() => window.Demo.courant().tuiles.map(t => t.titre)) };
  A(k1.local && k1.local.val === '3' && k1.ext && k1.ext.val === null && /montant/.test(k1.ext.err || '') && k1.titres.includes('Local')
    && k1.titres.includes('Montant source'),
    'rechargement avec la colonne retirée : configuration du tableau de bord gardée, erreur sur la seule tuile concernée → ' + JSON.stringify(k1));

  // ── P3 : classeur filtré importé en un jeu par feuille : filtre repris signalé, « Afficher toutes les lignes » ──
  await p.evaluate(() => DemoIO.chargerXlsx());
  const lancer = p.evaluate(() => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ ville: 'Liège' }, { ville: 'Namur' }]), 'donnees');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ ville: 'Mons' }]), 'autre');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['genre', 'json', 'resume'],
      ['tuile', JSON.stringify({ type: 'kpi', titre: 'Lignes', mesure: { type: 'compte' } }), ''],
      ['selecteur', JSON.stringify({ champ: 'ville', valeurs: ['Liège'] }), '']]), 'configuration');
    return window.Demo.importer(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'feuilles.xlsx'));
  });
  await p.waitForSelector('#dlgFeuilles[open]'); await p.click('#feuTout'); await p.click('#feuOk'); await lancer; await p.waitForTimeout(200);
  const mf = await p.evaluate(() => { const m = document.getElementById('message');
    return { msg: m.textContent, alerte: m.classList.contains('alerte'), bouton: (m.querySelector('button') || {}).textContent,
      kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent }; });
  await p.click('#message button'); await p.waitForTimeout(200);
  const mf2 = await p.evaluate(() => document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent);
  A(/3 lignes importées en 2 jeux/.test(mf.msg) && /Filtre repris du fichier \(ville : Liège\) : 1 lignes? affichées? sur 2/.test(mf.msg) && mf.alerte
    && mf.bouton === 'Afficher toutes les lignes' && mf.kpi === '1' && mf2 === '2',
    'classeur filtré en un jeu par feuille : filtre repris signalé et annulable, comme pour une seule feuille → ' + JSON.stringify({ mf, mf2 }));

  // ── Suivi P3 : même classeur, feuille « autre » AVANT « donnees » : le jeu de la feuille principale est affiché et averti ──
  const lancer2 = p.evaluate(() => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ ville: 'Mons' }]), 'autre');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ ville: 'Liège' }, { ville: 'Namur' }]), 'donnees');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['genre', 'json', 'resume'],
      ['tuile', JSON.stringify({ type: 'kpi', titre: 'Lignes', mesure: { type: 'compte' } }), ''],
      ['selecteur', JSON.stringify({ champ: 'ville', valeurs: ['Liège'] }), '']]), 'configuration');
    return window.Demo.importer(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'ordre.xlsx'));
  });
  await p.waitForSelector('#dlgFeuilles[open]'); await p.click('#feuTout'); await p.click('#feuOk'); await lancer2; await p.waitForTimeout(200);
  const mo = await p.evaluate(() => { const m = document.getElementById('message');
    return { msg: m.textContent, bouton: (m.querySelector('button') || {}).textContent, jeu: window.Demo.courant().description,
      kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent }; });
  await p.click('#message button'); await p.waitForTimeout(200);
  const mo2 = await p.evaluate(() => document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent);
  A(/feuille « donnees »/.test(mo.jeu) && /Filtre repris du fichier \(ville : Liège\) : 1 lignes? affichées? sur 2/.test(mo.msg)
    && mo.bouton === 'Afficher toutes les lignes' && mo.kpi === '1' && mo2 === '2',
    'feuille « autre » avant « donnees » : jeu de la feuille principale affiché, filtre signalé et annulable → ' + JSON.stringify({ mo, mo2 }));

  // ── Suivi P1 : deux onglets ouverts ensemble importent chacun un fichier : identifiants distincts, les deux gardés ──
  const p2 = await ctx.newPage(); await p2.goto(URL_DEMO); await p2.waitForFunction(() => window.Demo && window.Demo.charges);
    await p2.evaluate(() => window.Demo.charges);
  const imp = async (pg, nom, csv) => { await pg.setInputFiles('#fichier', { name: nom, mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await pg.waitForFunction(n => window.Demo.courant().description.includes(n), nom); await pg.waitForTimeout(200);
    return pg.evaluate(() => { const j = window.Demo.courant(); return { id: j.id, n: j.n }; }); };
  const o1 = await imp(p, 'onglet1.csv', 'v\n1\n2'), o2 = await imp(p2, 'onglet2.csv', 'v\n1\n2\n3\n4\n5');
  await p2.close(); await recharger();
  const o3 = await p.evaluate(ids => ids.map(id => { const j = window.Demo.jeux.find(x => x.id === id); return j ? j.lignes.length : null; }), [o1.id, o2.id]);
  A(o1.n === o2.n && o1.id !== o2.id && o3[0] === 2 && o3[1] === 5,
    'deux onglets, un import chacun (même numéro) : identifiants distincts, les deux jeux gardés → ' + JSON.stringify({ o1, o2, lignes: o3 }));

  // ── Suivi P1 : tuile qui lit un jeu « imp1 » supprimé sous une version précédente (compteur absent des préférences) ──
  await p.evaluate(() => {
    const c = JSON.parse(localStorage.getItem('statskit-demo.config')), t = c.A.tuiles.find(x => x.titre === 'Lignes importées'); t.jeu = 'imp1';
    localStorage.setItem('statskit-demo.config', JSON.stringify(c));
    const pr = JSON.parse(localStorage.getItem('statskit-demo.prefs')); delete pr.nImport; localStorage.setItem('statskit-demo.prefs', JSON.stringify(pr));
  });
  await recharger();
  for (const id of [o1.id, o2.id]) await supprimerJeu(id);
  await recharger();
  const idNeuf = await importer('apres-maj.csv', 'v\n1\n2\n3\n4\n5');
  await choisirJeu(p, 'A');
  const vieux = await carte('Lignes importées');
  A(idNeuf !== 'imp1' && /^imp\d+-[0-9a-z]{8}$/.test(idNeuf) && vieux && vieux.val === null && /« imp1 » introuvable/.test(vieux.err || ''),
    'ancien identifiant « imp1 » (jeu supprimé, compteur absent) : le nouvel import reçoit un autre identifiant, la tuile reste « introuvable » → '
      + JSON.stringify({ idNeuf, vieux }));

  // ── P2 : dates Excel au calendrier 1900 et 1904 (même jour : 1er février 2026) ──
  await p.evaluate(() => DemoIO.chargerXlsx());   // page rechargée plus haut
  const dates = await p.evaluate(async () => {
    const lire = async (n, d1904) => {
      const ws = XLSX.utils.aoa_to_sheet([['jour'], [n]]); ws.A2.z = 'yyyy-mm-dd';
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'donnees');
      if (d1904) wb.Workbook = { WBProps: { date1904: true } };
      return (await DemoIO.lire(new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'dates.xlsx'))).lignes[0].jour;
    };
    return { d1900: await lire(46054, false), d1904: await lire(44592, true) };
  });
  A(dates.d1900 === '2026-02-01' && dates.d1904 === '2026-02-01', 'dates Excel : calendrier 1900 (46054) et 1904 (44592) → 2026-02-01 → '
    + JSON.stringify(dates));

  // ── P2 : Gantt sans « sur » : l'échelle reste celle du premier dessin quand les lignes changent (bloc.maj) ;
  //    histogramme automatique : une valeur juste sous une borne est comptée ──
  const lib = await p.evaluate(() => {
    const div = () => { const e = document.createElement('div'); e.style.width = '600px'; document.body.appendChild(e); return e; };
    const pc = e => [...e.querySelectorAll('[data-sk-tip]')].map(x => (x.dataset.skTip.match(/Avancement : (\d+) %/) || [])[1]).filter(Boolean).join();
    const L = [{ t: 'A', d: '2025-01-01', f: '2025-02-01', av: 1 }, { t: 'B', d: '2025-01-10', f: '2025-03-01', av: 25 }];
    const e = div(), b = StatsKit.bloc(e, L,
      { type: 'gantt', titre: 'g', dimension: { champ: 't' }, debut: { champ: 'd' }, fin: { champ: 'f' }, avancement: { champ: 'av' } });
    const tous = pc(e); b.maj([L[0]]); const filtre = pc(e);
    const h = StatsKit.bloc(div(), [{ v: 0.9999999999 }, { v: 1 }, { v: 2 }],
      { type: 'histogramme', titre: 'h', dimension: { champ: 'v' }, mesure: { type: 'compte' } });
    return { tous, filtre, total: h.items.reduce((s, i) => s + i.valeur, 0), hors: !!h.el.querySelector('.sk-hors') };
  });
  A(lib.tous === '1,25' && lib.filtre === '1', 'Gantt : avancement 1 → 1 % avant et après bloc.maj (une seule tâche gardée) → ' + lib.tous + ' | '
    + lib.filtre);
  A(lib.total === 3 && !lib.hors, 'histogramme automatique : 0,9999999999, 1 et 2 → 3 observations comptées, aucune hors intervalle → ' + JSON.stringify(lib));

  await fin();
})().catch(e => { console.error(e); process.exit(1); });
