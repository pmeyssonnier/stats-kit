/*
 * tests/demo-memoire.test.js — démonstration de StatsKit : mémoire du navigateur (préférences, palette, configuration des jeux) et colonnes dérivées.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-memoire.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { ouvrirDemo, tuile, outil } = require('./_demo');

(async () => {
  const { b, errs, URL_DEMO, fin } = await ouvrirDemo();
  // Préférences d'affichage gardées d'une ouverture à l'autre (onglet, colonnes, thème, jeu) ; stockage illisible → valeurs par défaut
  const cp = await b.newContext({ viewport: { width: 1280, height: 900 } }); const pp = await cp.newPage();
  pp.on('pageerror', e => errs.push('préférences : ' + e.message));
  await pp.goto(URL_DEMO); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  await pp.selectOption('#selJeu', 'B'); await pp.click('#choixCols [data-cols="3"]'); await pp.click('#btnTheme'); await pp.click('#tTableau');
  await pp.reload(); await pp.waitForSelector('#tableau table');
  const pr = await pp.evaluate(() => ({ jeu: document.getElementById('selJeu').value, cols: document.getElementById('grille').dataset.cols,
    actif: document.querySelector('#choixCols .actif').dataset.cols, theme: document.documentElement.dataset.theme,
    onglet: document.querySelector('#ongletsPage [aria-selected="true"]').dataset.onglet, cle: Object.keys(localStorage) }));
  A(pr.jeu === 'B' && pr.cols === '3' && pr.actif === '3' && pr.theme === 'dark' && pr.onglet === 'tableau' && pr.cle.join() === 'statskit-demo.prefs',
    'préférences reprises après rechargement : jeu B, 3 colonnes, thème sombre, onglet Tableau → ' + JSON.stringify(pr));
  await pp.evaluate(() => localStorage.setItem('statskit-demo.prefs', '{pas du json'));
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  A(await pp.evaluate(() => document.getElementById('selJeu').value === 'A' && document.documentElement.dataset.theme === 'light'),
    'préférences illisibles : ignorées, page par défaut (jeu A, thème clair)');

  // Palette de la page : appliquée à toutes les tuiles (couleurs fixées comprises), gardée après rechargement ; une tuile garde la sienne
  await pp.selectOption('#selPalette', 'bleus');
  const couleursPage = () => pp.evaluate(() => [...document.querySelectorAll('#grille .sk-barre, #grille svg rect:not(.sk-bande), #grille circle, #grille path[fill]:not([fill="none"])')]
    .map(e => e.getAttribute('fill') || e.getAttribute('stroke') || getComputedStyle(e).backgroundColor)
      .filter(c => c && c !== 'none' && !/^rgba?\(0, 0, 0, 0\)|transparent/.test(c)));
  const bleus = await pp.evaluate(() => StatsKit.PALETTES.bleus.map(c => { const e = document.createElement('i'); e.style.color = c;
    document.body.appendChild(e); const r = getComputedStyle(e).color; e.remove(); return [c, r]; }).flat());
  // Par défaut (« Couleurs des libellés » cochée) : les couleurs du dictionnaire du jeu sont gardées (Femmes en rose), la palette colore le reste
  const rose = await pp.evaluate(() => { const e = document.createElement('i'); e.style.color = '#c2185b'; document.body.appendChild(e);
    const r = getComputedStyle(e).color; e.remove(); return ['#c2185b', r]; });
  const cd = await couleursPage(),
    visibleDico = await pp.evaluate(() => !document.getElementById('lblDico').hidden && document.getElementById('chkDico').checked);
  A(visibleDico && cd.some(c => rose.includes(c)) && cd.some(c => bleus.includes(c)),
    'palette de la page « bleus », « Couleurs des libellés » cochée : couleurs du dictionnaire gardées (Femmes en rose), le reste en bleus → '
      + [...new Set(cd)].slice(0, 6).join(' '));
  await pp.uncheck('#chkDico');
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  const cp1 = await couleursPage();
  A(await pp.inputValue('#selPalette') === 'bleus' && !(await pp.isChecked('#chkDico')) && cp1.length > 5
    && cp1.every(c => bleus.includes(c) || /^var\(/.test(c)) && await pp.evaluate(() => document.querySelectorAll('#apercuPalette i').length) === 7,
    'palette « bleus », « Couleurs des libellés » décochée : toutes les tuiles en bleus, aperçu affiché, gardés après rechargement → '
      + [...new Set(cp1)].slice(0, 6).join(' '));
  await pp.check('#chkDico');
  await tuile(pp, '#grille .carte:nth-child(1 of .carte:not(.carte-kpi))', 'modifier'); await pp.click('#tApparence');
    await pp.selectOption('#fPalette', 'chaude'); await pp.click('#fValider');
  const t0 = await pp.evaluate(() => window.Demo.courant().tuiles.find(t => t.type !== 'kpi').palette);
  const c0 = await pp.evaluate(() => [...document.querySelectorAll('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) .sk-barre, #grille .carte:nth-child(1 of .carte:not(.carte-kpi)) svg rect:not(.sk-bande), #grille .carte:nth-child(1 of .carte:not(.carte-kpi)) circle')]
    .map(e => e.getAttribute('fill') || e.getAttribute('stroke') || getComputedStyle(e).backgroundColor));
  A(t0 === 'chaude' && c0.some(c => /#7f0000|#b30000|rgb\(127, 0, 0\)|rgb\(179, 0, 0\)/.test(c)),
    'palette propre à une tuile (« chaude ») : prioritaire sur celle de la page → ' + c0.slice(0, 3).join(' '));
  await tuile(pp, '#grille .carte:nth-child(1 of .carte:not(.carte-kpi))', 'modifier'); await pp.click('#tApparence');
    await pp.selectOption('#fPalette', ''); await pp.click('#fValider');
  await pp.selectOption('#selPalette', '');
  A(await pp.evaluate(() => window.Demo.courant().tuiles.find(t => t.type !== 'kpi').palette === undefined
    && !JSON.parse(localStorage.getItem('statskit-demo.prefs')).palette
    && document.getElementById('lblDico').hidden),
    'retour à « Palette de la page » puis « Couleurs des tuiles » : rien ne reste, case « Couleurs des libellés » cachée');

  // Configuration des jeux A / B / C gardée d'une ouverture à l'autre (ex. le détail au clic d'une tuile) ; « ↺ Tuiles d'origine » l'efface
  const detail0 = () => pp.evaluate(() => { const t = window.Demo.courant().tuiles.find(x => x.type !== 'kpi');
    return t.detail && t.detail.dimension ? t.detail.dimension.champ : ''; });
  const origine = await detail0(), cols = await pp.evaluate(() => window.Demo.courant().colonnes);
  const autre = cols.find(c => c !== origine);
  A(await pp.evaluate(() => document.getElementById('btnOrigine').hidden), 'configuration d’origine : bouton « ↺ Tuiles d’origine » caché');
  await tuile(pp, '#grille .carte:nth-child(1 of .carte:not(.carte-kpi))', 'modifier'); await pp.click('#tDetail');
    await pp.selectOption('#fDetail', autre); await pp.click('#fValider');
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  const gard = { detail: await detail0(), bouton: await pp.evaluate(() => !document.getElementById('btnOrigine').hidden),
    cles: await pp.evaluate(() => Object.keys(localStorage).sort().join()) };
  A(gard.detail === autre && gard.bouton && gard.cles === 'statskit-demo.config,statskit-demo.prefs',
    'détail au clic modifié : gardé après rechargement (« ' + origine + ' » → « ' + autre + ' »), bouton « ↺ Tuiles d’origine » visible → '
      + JSON.stringify(gard));
  await pp.click('#btnOrigine'); await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  A(await detail0() === origine && await pp.evaluate(() => document.getElementById('btnOrigine').hidden && !localStorage.getItem('statskit-demo.config')),
    '« ↺ Tuiles d’origine » : configuration d’origine rétablie et effacée du navigateur');
  // Jeu D modifié depuis l'onglet Tableau (source) : « Tuiles d'origine » aussi dans cet onglet et dans le menu ⋯ du jeu
  await pp.selectOption('#selJeu', 'D'); await pp.click('#tTableau'); await pp.click('#outilsOnglets [data-outil="source"]');
  const vis = () => pp.evaluate(() => [!document.getElementById('origineTableau').hidden, !document.getElementById('btnOrigine').hidden]);
  const v0 = await vis(), src0 = await pp.evaluate(() => JSON.stringify(window.Demo.courant().source));
  await pp.fill('#srcTexte', 'Source modifiée'); await pp.dispatchEvent('#srcTexte', 'change');
  const v1 = await vis();
  await pp.click('#btnMenuJeu'); const menu1 = await pp.isVisible('#mOrigine'); await pp.keyboard.press('Escape');
  A(!v0[0] && !v0[1] && v1[0] && v1[1] && menu1 && await pp.isVisible('#btnOrigineT'),
    'jeu D modifié dans l’onglet Tableau : « Tuiles d’origine » affiché dans l’onglet Tableau et le menu ⋯ du jeu → ' + JSON.stringify([v0, v1, menu1]));
  await pp.click('#btnOrigineT');
  const r1 = await pp.evaluate(() => ({ src: JSON.stringify(window.Demo.courant().source), cach: document.getElementById('origineTableau').hidden,
    tab: !document.getElementById('pTableau').hidden, focus: document.activeElement.textContent, conf: localStorage.getItem('statskit-demo.config') }));
  A(r1.src === src0 && r1.cach && r1.tab && r1.focus === 'Annuler' && !r1.conf,
    'onglet Tableau, « Tuiles d’origine » : source d’origine rétablie, on reste dans l’onglet, focus sur « Annuler » → ' + JSON.stringify(r1));
  await pp.click('#tGraphes'); await tuile(pp, 1, 'supprimer'); await pp.click('#confOk');
  await pp.click('#btnMenuJeu'); await pp.click('#mOrigine');
  A(await pp.evaluate(() => window.Demo.courant().tuiles.length === JSON.parse(JSON.stringify(DemoDonnees.jeux.find(j => j.id === 'D').tuiles)).length
    && document.getElementById('btnOrigine').hidden && document.activeElement.textContent === 'Annuler'),
    'menu ⋯ du jeu, « Tuiles d’origine » : tuile supprimée rétablie, bouton caché, focus sur « Annuler »');
  await pp.click('#btnMenuJeu'); const menu2 = await pp.isVisible('#mOrigine'); await pp.keyboard.press('Escape');
  A(!menu2, 'jeu non modifié : « Tuiles d’origine » absent du menu ⋯ du jeu');
  // Tuiles automatiques de chaque jeu : acceptées à la relecture (même validation que l'onglet JSON) → gardées
  const auto = {};
  for (const id of ['A', 'B', 'C', 'D']) {
    await pp.selectOption('#selJeu', id); await pp.click('#btnAuto');
    auto[id] = await pp.evaluate(() => JSON.stringify({ t: window.Demo.courant().tuiles }));
  }
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  const relu = {};
  for (const id of ['A', 'B', 'C', 'D']) { await pp.selectOption('#selJeu', id);
    relu[id] = await pp.evaluate(() => JSON.stringify({ t: window.Demo.courant().tuiles })); }
  A(['A', 'B', 'C', 'D'].every(id => relu[id] === auto[id]), 'tuiles automatiques des jeux A, B, C et D gardées telles quelles après rechargement');
  await pp.evaluate(() => localStorage.setItem('statskit-demo.config',
    JSON.stringify({ A: { kpis: [], tuiles: [{ type: 'barres', dimension: { champ: 'colonne_inconnue' } }] } })));
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)'); await pp.selectOption('#selJeu', 'A');
  A(await pp.evaluate(() => window.Demo.courant().tuiles.length > 1 && !JSON.parse(localStorage.getItem('statskit-demo.config') || '{}').A),
    'configuration gardée invalide (colonne inconnue) : ignorée et effacée, jeu A d’origine');
  // Configuration gardée par une version précédente (liste « kpis » à part) : convertie (KPI = tuiles en tête) et réécrite
  await pp.evaluate(() => localStorage.setItem('statskit-demo.config',
    JSON.stringify({ A: { kpis: [{ libelle: 'Personnes', mesure: { type: 'compte' }, couleur: '#c2185b' }],
    tuiles: [{ type: 'barres', titre: 'Sexe', dimension: { champ: 'sexe' } }], selecteurs: [], derivees: [] } })));
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)'); await pp.selectOption('#selJeu', 'A');
  const mig = await pp.evaluate(() => ({ t: window.Demo.courant().tuiles.map(t => t.type + ':' + t.titre),
    kpi: document.querySelectorAll('#grille .carte-kpi').length,
    lisere: document.querySelector('#grille .carte-kpi').style.getPropertyValue('--sk-kpi'),
      garde: JSON.parse(localStorage.getItem('statskit-demo.config')).A }));
  A(mig.t.join() === 'kpi:Personnes,barres:Sexe,histogramme:Distribution des âges' && mig.kpi === 1 && mig.lisere === '#c2185b' && !('kpis' in mig.garde)
    && mig.garde.tuiles[0].type === 'kpi' && mig.garde.tuiles[0].titre === 'Personnes',
    'configuration de l’ancien format (« kpis » à part) : KPI convertis en tuiles en tête, couleur gardée, réécrite au nouveau format → '
      + JSON.stringify(mig.t));
  // Tuile d'exemple apparue dans une version suivante : ajoutée en fin de tableau de bord (une fois), message ; supprimée ensuite :
  // elle ne revient pas (titres d'origine vus gardés dans « vues »)
  await pp.evaluate(() => { const B = window.DemoDonnees.jeux.find(j => j.id === 'B');
    localStorage.setItem('statskit-demo.config', JSON.stringify({ B: { tuiles: B.tuiles.filter(t => t.titre !== 'Canaux par région').slice(0, 9)
      .map(t => t.titre === 'Commandes' ? Object.assign({}, t, { titre: 'Commandes (modifiée)' }) : t) } })); });
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  const msgEx = await pp.evaluate(() => document.getElementById('message').textContent); await pp.selectOption('#selJeu', 'B');
  const ex = await pp.evaluate(() => ({ t: window.Demo.courant().tuiles.map(t => t.titre), msg: document.getElementById('message').textContent,
    vues: JSON.parse(localStorage.getItem('statskit-demo.config')).B.vues }));
  await pp.evaluate(() => { const c = window.Demo.courant(); c.tuiles = c.tuiles.filter(t => t.titre !== 'Canaux par région');
    window.Demo.choisir(c); });
  await tuile(pp, '#grille .carte:nth-child(1 of .carte:not(.carte-kpi))', 'modifier'); await pp.fill('#fTitre', 'Autre titre'); await pp.click('#fValider');
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)'); await pp.selectOption('#selJeu', 'B');
  const ex2 = await pp.evaluate(() => window.Demo.courant().tuiles.map(t => t.titre));
  A(ex.t.length === 10 && ex.t[9] === 'Canaux par région' && ex.t.includes('Commandes (modifiée)') && /jeu B : « Canaux par région »/.test(msgEx)
    && ex.vues.includes('Canaux par région') && !ex2.includes('Canaux par région') && ex2.length === 9,
    'nouvelle tuile d’exemple : ajoutée une fois en fin de tableau de bord gardé (message), supprimée elle ne revient pas → '
      + JSON.stringify([ex.t.slice(-2), msgEx, ex2.length]));
  // Configuration gardée pour ses seules propositions ignorées (copie des tuiles d'origine + « ignorees », sans « vues » : versions
  // précédentes) : la tuile d'exemple apparue depuis (matrice du jeu D) est ajoutée ; à l'écriture suivante, « vues » est gardé
  await pp.evaluate(() => { const D = window.DemoDonnees.jeux.find(j => j.id === 'D');
    localStorage.setItem('statskit-demo.config', JSON.stringify({ D: { tuiles: D.tuiles.filter(t => t.type !== 'matrice'),
      selecteurs: D.selecteurs || [], derivees: D.derivees || [], champs: D.champs || {}, retirees: [], ignorees: ['pays:iso3'] } })); });
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  const msgIg = await pp.evaluate(() => document.getElementById('message').textContent); await pp.selectOption('#selJeu', 'D');
  const ig = await pp.evaluate(() => ({ mat: window.Demo.courant().tuiles.filter(t => t.type === 'matrice').length,
    svg: !!document.querySelector('#grille svg.sk-matrice'), garde: JSON.parse(localStorage.getItem('statskit-demo.config')).D }));
  A(ig.mat === 1 && ig.svg && /jeu D : « Quatre indicateurs deux à deux \(2025\) »/.test(msgIg) && Array.isArray(ig.garde.vues)
    && ig.garde.vues.includes('Quatre indicateurs deux à deux (2025)') && ig.garde.ignorees.join() === 'pays:iso3',
    'configuration gardée pour des propositions ignorées (sans « vues ») : nouvelle tuile d’exemple ajoutée (matrice du jeu D), « vues » et '
      + 'propositions ignorées gardées → ' + JSON.stringify([ig.mat, msgIg, ig.garde.vues && ig.garde.vues.length]));
  // Configuration MODIFIÉE gardée avant les « vues » (ni « vues » ni « ignorees ») : les tuiles d'exemple ajoutées depuis au jeu D
  // (KPI « 2025 par rapport à 2024 », matrice, radar) sont ajoutées ; une tuile d'origine plus ancienne qu'elle a retirée ne revient pas
  await pp.evaluate(() => { const D = window.DemoDonnees.jeux.find(j => j.id === 'D');
    localStorage.setItem('statskit-demo.config', JSON.stringify({ D: { tuiles: D.tuiles.filter(t => t.type !== 'matrice' && t.type !== 'radar'
      && t.titre !== '2025 par rapport à 2024').slice(1),
      selecteurs: D.selecteurs || [], derivees: D.derivees || [], champs: D.champs || {}, retirees: [] } })); });
  await pp.reload(); await pp.waitForSelector('#grille .carte:not(.carte-kpi)');
  const msgAv = await pp.evaluate(() => document.getElementById('message').textContent); await pp.selectOption('#selJeu', 'D');
  const av = await pp.evaluate(() => { const D = window.DemoDonnees.jeux.find(j => j.id === 'D'), t = window.Demo.courant().tuiles;
    return { types: t.slice(-3).map(x => x.type), kpiVar: t.at(-3).titre,
      n: t.length, attendu: D.tuiles.length - 1, premiere: t.some(x => x.titre === D.tuiles[0].titre),
      radar: !!document.querySelector('#grille svg.sk-radar-svg') }; });
  A(av.types.join() === 'kpi,matrice,radar' && av.kpiVar === '2025 par rapport à 2024' && av.n === av.attendu && !av.premiere && av.radar
    && /2025 par rapport à 2024.*Quatre indicateurs.*Accès à internet/.test(msgAv),
    'configuration modifiée d’avant les « vues » : KPI « 2025 par rapport à 2024 », matrice et radar ajoutés (message), '
      + 'tuile d’origine retirée absente → ' + JSON.stringify([av, msgAv]));
  await cp.close();

  // ── Colonne dérivée : « annee » d'après « mois » (jeu C), dans une tuile, gardée, protégée, exportée / réimportée ──
  {
    const cd = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); const pd = await cd.newPage();
    pd.on('pageerror', e => errs.push('dérivée : ' + e.message));
    await pd.goto(URL_DEMO); await pd.waitForSelector('#grille .carte:not(.carte-kpi)');
    const fmts = await pd.evaluate(() => ['2025-03', '2025-11-30', '15/03/2025', '2025 T3', '2025-S2', 2024, '2024', 'mars', '', '2025-13']
      .map(v => ['annee', 'trimestre', 'semestre', 'mois'].map(c => DemoSpec.deriver(c, v)).join('/')).join(' | '));
    A(fmts === '2025/2025 T1/2025 S1/3 | 2025/2025 T4/2025 S2/11 | 2025/2025 T1/2025 S1/3 | 2025/2025 T3/2025 S2/ | 2025//2025 S2/ | 2024/// | 2024/// | /// | /// | ///',
      'colonne dérivée : formats lus (« 2025-03 », « 2025-11-30 », « 15/03/2025 », « 2025 T3 », « 2025-S2 », année seule) ; illisible ou mois 13 → vide → ' + fmts);
    await pd.selectOption('#selJeu', 'C'); await outil(pd, 'derivees');
    await pd.click('#btnDerivee');
    const dlg = await pd.evaluate(() => ({ sources: [...document.querySelectorAll('#derSource option')].map(o => o.value),
      calculs: [...document.querySelectorAll('#derCalcul option')].map(o => o.value),
      nom: document.getElementById('derNom').value, apercu: document.getElementById('derEtat').textContent, ok: !document.getElementById('derOk').disabled }));
    A(dlg.sources[0] === 'mois' && !dlg.sources.includes('commune') && !dlg.sources.includes('province')
      && dlg.calculs.join() === 'annee,trimestre,semestre,mois' && dlg.nom === 'annee' && /2025-\d\d → 2025/.test(dlg.apercu)
        && /2 valeur\(s\)/.test(dlg.apercu) && dlg.ok,
      'colonne dérivée : source « mois » proposée d’abord (puis les colonnes de nombres, pour les tranches), 4 calculs, nom « annee », aperçu « 2025-03 → 2025 », 2 valeurs → ' + JSON.stringify(dlg));
    await pd.fill('#derNom', 'mois');
      const pris = await pd.evaluate(() => ({ e: document.getElementById('derEtat').textContent, off: document.getElementById('derOk').disabled }));
    A(/existe déjà/.test(pris.e) && pris.off, 'colonne dérivée : un nom déjà pris est refusé (« Créer » inactif)');
    await pd.fill('#derNom', 'annee'); await pd.click('#derOk');
    await pd.waitForFunction(() => (window.Demo.courant().derivees || []).length === 1);   // « close » de la fenêtre : asynchrone
    const cree = await pd.evaluate(() => { const j = window.Demo.courant(), i = j.colonnes.indexOf('annee');
      return { apres: j.colonnes[i - 1], ok: j.lignes.every(r => r.annee === Number(String(r.mois).slice(0, 4))),
        th: [...document.querySelectorAll('#tableau th')].map(t => t.textContent).find(t => /^annee/.test(t)),
        puce: document.getElementById('listeDerivees').textContent, msg: document.getElementById('message').textContent,
          garde: JSON.parse(localStorage.getItem('statskit-demo.config')).C.derivees }; });
    A(cree.apres === 'mois' && cree.ok && /dérivée de mois/.test(cree.th) && /annee/.test(cree.puce) && /créée/.test(cree.msg)
      && JSON.stringify(cree.garde) === '[{"nom":"annee","source":"mois","calcul":"annee"}]',
      'colonne dérivée : « annee » placée après « mois », valeur juste sur chaque ligne, signalée dans le tableau, gardée dans la configuration → '
        + JSON.stringify(cree));
    // une tuile qui s'en sert (heatmap province × année), puis rechargement : colonne et tuile reprises
    await pd.evaluate(() => { const j = window.Demo.courant();
      j.tuiles.push({ type: 'heatmap', titre: 'Naissances par année', dimension: { champ: 'province' }, colonnes: { champ: 'annee' },
        mesure: { type: 'somme', champ: 'naissances' } }); });
    await pd.click('#btnDerivee'); await pd.selectOption('#derCalcul', 'trimestre'); await pd.click('#derOk');   // déclenche garderConfig + rendu
    await pd.waitForFunction(() => (window.Demo.courant().derivees || []).length === 2);   // « close » de la fenêtre : asynchrone, avant le rechargement
    await pd.reload(); await pd.waitForSelector('#listeDerivees li'); await pd.selectOption('#selJeu', 'C');   // onglet Tableau et sous-onglet gardés
    await pd.click('#tGraphes'); await pd.waitForSelector('#grille .carte:not(.carte-kpi)');
    const relu = await pd.evaluate(() => { const j = window.Demo.courant(),
      c = [...document.querySelectorAll('#grille .carte:not(.carte-kpi)')].find(e => /Naissances par année/.test(e.textContent));
      return { cols: j.colonnes.filter(x => /annee|trimestre/.test(x)), cases: c ? c.querySelectorAll('rect.sk-case').length : 0,
        err: c ? !!c.querySelector('.sk-erreur, .erreur') : true, t: j.lignes[0].trimestre,
          attendu: new Set(j.lignes.map(r => r.province)).size * new Set(j.lignes.map(r => r.annee)).size }; });
    A(relu.cols.join() === 'annee,trimestre' && relu.cases === relu.attendu && relu.cases >= 20 && !relu.err && /^\d{4} T[1-4]$/.test(relu.t),
      'colonne dérivée : après rechargement, « annee » et « trimestre » recalculées, la tuile qui s’en sert est dessinée (une case par province et par année) → ' + JSON.stringify(relu));
    // suppression refusée tant qu'une tuile s'en sert ; « trimestre » (libre) supprimée puis rétablie par « Annuler »
    await pd.click('#tTableau');
    await pd.click('#listeDerivees li:first-child .der-x');
    const refus = await pd.evaluate(() => ({ m: document.getElementById('message').textContent, cols: window.Demo.courant().colonnes.includes('annee') }));
    A(/sert à : tuile « Naissances par année »/.test(refus.m) && refus.cols,
      'colonne dérivée utilisée par une tuile : suppression refusée, avec le nom de la tuile');
    await pd.click('#listeDerivees li:nth-child(2) .der-x');
    const sup = await pd.evaluate(() => ({ cols: window.Demo.courant().colonnes.includes('trimestre'), cell: 'trimestre' in window.Demo.courant().lignes[0] }));
    await pd.click('#message .lien');
    const ret = await pd.evaluate(() => window.Demo.courant().colonnes.includes('trimestre'));
    A(!sup.cols && !sup.cell && ret, 'colonne dérivée libre : supprimée (colonne et cellules), puis rétablie par « Annuler »');
    // export Excel : ligne « colonne » dans « configuration » ; réimport → recalculée (pas en double), tuile reprise
    const [dx] = await Promise.all([pd.waitForEvent('download'), pd.click('#btnXlsx')]);
    const fx = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skder-')), 'der.xlsx'); await dx.saveAs(fx);
    const xr = await pd.evaluate(async b64 => {
      const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
      const conf = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'colonne');
      const re = await DemoIO.lire(new File([u], 'der.xlsx'));
      await window.Demo.importer(new File([u], 'der.xlsx')); await new Promise(r => setTimeout(r, 400));
      const j = window.Demo.courant();
      return { resume: conf.map(r => r.resume), derivees: re.derivees.map(d => d.nom), colsLues: re.colonnes.filter(c => /annee|trimestre/.test(c)).length,
        importe: j.colonnes.filter(c => /annee|trimestre/.test(c)), tuile: j.tuiles.some(t => t.titre === 'Naissances par année'), nom: j.nom,
          juste: j.lignes.every(r => r.annee === Number(String(r.mois).slice(0, 4))) };
    }, fs.readFileSync(fx).toString('base64'));
    A(xr.resume.join(' | ') === 'annee = année de « mois » | trimestre = trimestre de « mois »' && xr.derivees.join() === 'annee,trimestre' && xr.colsLues === 0
      && xr.importe.join() === 'annee,trimestre' && xr.tuile && /importé/.test(xr.nom) && xr.juste,
      'export Excel : colonnes dérivées dans « configuration » (résumé en clair) ; réimport → recalculées une seule fois, tuile reprise → '
        + JSON.stringify(xr));
    await cd.close();
  }

  await fin();
})();
