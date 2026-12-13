/*
 * Régressions du formulaire : un réglage JSON avancé survit à la modification du titre.
 * Axes indépendants, limites fixes et affichage des mois absents.
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  const sauvegarder = async () => {
    await p.click('#fValider');
    await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  };
  const modifier = async type => {
    const k = await p.evaluate(type => window.Demo.courant().tuiles.findIndex(t => t.type === type), type);
    await tuile(p, k, 'modifier');
    return k;
  };
  const lire = k => p.evaluate(k => window.Demo.courant().tuiles[k], k);
  const definirJson = async t => {
    if (!await p.isVisible('#fJson')) await p.click('#btnJson');
    await p.fill('#fJson', JSON.stringify(t));
    await p.waitForFunction(() => document.getElementById('jsonEtat').textContent.includes('formulaire mis à jour'));
  };
  const renommer = async (type, options) => {
    const k = await modifier(type);
    const avant = Object.assign(await lire(k), options);
    await definirJson(avant);
    await p.fill('#fTitre', 'Nom modifié');
    await sauvegarder();
    const apres = await lire(k);
    A(JSON.stringify(apres) === JSON.stringify(Object.assign({}, avant, { titre: 'Nom modifié' })),
      type + ' : modifier le titre conserve tous les autres réglages → ' + JSON.stringify(apres));
    return k;
  };

  await choisirJeu(p, 'B');
  await renommer('jauge', { mesure: { type: 'moyenne', champ: 'montant' }, max: { type: 'max', champ: 'montant' }, pourcent: true });
  await p.evaluate(() => { document.getElementById('btnAjout').click(); document.getElementById('mAjoutTuile').click(); });
  await p.selectOption('#fType', 'jauge'); await p.fill('#fTitre', 'Comptage');
  await sauvegarder();
  A(await p.evaluate(() => window.Demo.courant().tuiles.at(-1).mesure.type === 'compte'),
    'jauge : le nombre de lignes est une mesure complète');

  await choisirJeu(p, 'A');
  const kTable = await modifier('table'), table = await lire(kTable);
  delete table.dimension;
  table.niveaux = ['sexe', 'nationalite', 'etat_civil'].map(champ => ({ champ }));
  await definirJson(table);
  await p.fill('#fTitre', 'Table renommée');
  await sauvegarder();
  A((await lire(kTable)).niveaux.length === 3, 'table : la troisième dimension reste enregistrée après un changement de titre');

  await choisirJeu(p, 'E');
  await renommer('gantt', { aujourdhui: '2026-03-15', defilement: false });

  await choisirJeu(p, 'C');
  const kCombine = await renommer('combine', { palette: 'terre', imposerPalette: false, formatLigne: 'decimal', hauteur: 420 });
  await tuile(p, kCombine, 'modifier'); await p.click('#tApparence');
  await p.click('#fAxesOptions summary');
  const champ = (axe, cle) => p.locator('#fAxes [data-axe="' + axe + '"] [data-axe-reglage="' + cle + '"]');
  await champ('x', 'titre').fill('Période');
  await champ('y', 'titre').fill('Naissances');
  await champ('yDroite', 'titre').fill('Chômage');
  await champ('yDroite', 'unite').fill('%');
  await champ('yDroite', 'decimales').fill('1');
  await champ('yDroite', 'min').fill('20');
  await champ('yDroite', 'max').fill('5');
  await p.click('#fValider');
  A(await p.isVisible('#dlgErreur') && /supérieur/.test(await p.locator('#dlgErreur').textContent()),
    'axes : bornes inversées refusées avant enregistrement');
  await champ('yDroite', 'min').fill('5');
  await champ('yDroite', 'max').fill('20');
  await sauvegarder();
  const combine = await lire(kCombine), carte = p.locator('#grille .carte[data-k="' + kCombine + '"]');
  const droite = await carte.locator('.sk-axe-droit').allTextContents();
  const titres = await carte.locator('.sk-axe-titre').allTextContents();
  A(combine.axes.yDroite.min === 5 && combine.axes.yDroite.max === 20 && combine.imposerPalette === false
    && droite[0] === '5,0 %' && droite.at(-1) === '20,0 %' && ['Période', 'Naissances', 'Chômage'].every(t => titres.includes(t)),
  'combiné : unités, titres et bornes indépendants dans le rendu et dans le JSON → ' + JSON.stringify({ droite, titres }));
  await tuile(p, kCombine, 'modifier'); await p.click('#tApparence');
  if (!await champ('yDroite', 'min').isVisible()) await p.click('#fAxesOptions summary');
  A(await champ('yDroite', 'min').inputValue() === '5', 'axe : la borne enregistrée est préremplie à la réouverture');
  await p.setViewportSize({ width: 390, height: 844 });
  const largeur = await p.locator('#fAxes').evaluate(el => ({ client: el.clientWidth, contenu: el.scrollWidth }));
  A(largeur.client > 0 && largeur.contenu <= largeur.client + 1, 'réglages des axes : pas de débordement horizontal sur téléphone');
  await p.click('#fAnnuler');
  await p.setViewportSize({ width: 1280, height: 900 });

  const kNuage = await modifier('nuage');
  await p.click('#tApparence'); await p.selectOption('#fPalette', 'vive');
  const info = p.locator('#fInfo');
  await info.locator('[data-info-ajout]').click();
  await info.locator('[data-i="type"]').last().selectOption('compte');
  await info.locator('[data-i="libelle"]').last().fill('Nombre : {n}');
  await sauvegarder();
  const nuage = await lire(kNuage), point = p.locator('#grille .carte[data-k="' + kNuage + '"] circle[data-sk-tip]').first();
  A(nuage.palette === 'vive' && (await point.getAttribute('data-sk-tip')).includes('Nombre : 1'),
    'nuage : la palette est enregistrée et la mesure d’infobulle est rendue');

  const temps = await p.evaluate(() => {
    const el = document.createElement('div'); el.style.width = '600px'; document.body.append(el);
    const b = StatsKit.bloc(el, [{ mois: '2025-01', valeur: 0.1 }, { mois: '2025-04', valeur: 0.2 }], {
      type: 'lignes', dimension: { champ: 'mois' }, mesure: { type: 'moyenne', champ: 'valeur' },
      axes: { x: { periode: 'mois' }, y: { min: 0, max: 0.2, unite: '%', multiplicateur: 100 } },
    });
    return { trace: el.querySelector('path[stroke-linejoin]').getAttribute('d'), mois: el.textContent, items: b.items.length,
      bandes: el.querySelectorAll('.sk-bande').length };
  });
  A((temps.trace.match(/M/g) || []).length === 2 && !temps.trace.includes('L') && /2025-02/.test(temps.mois) && /2025-03/.test(temps.mois)
    && /20 %/.test(temps.mois) && temps.items === 2 && temps.bandes === 2,
  'axe mensuel : mois manquants visibles, tracé interrompu, agrégats et détail inchangés → ' + JSON.stringify(temps));

  // Borne fixe près d'une graduation ronde : pas de « 19 » et « 20 » superposés ; borne fixée : l'axe de droite a trait et repères
  const bornes = await p.evaluate(() => {
    const L = ['2025-01', '2025-02', '2025-03'].map((m, i) => ({ m, v: 20 + i * 30, w: 0.05 + i * 0.03 }));
    const el = document.createElement('div'); el.style.width = '600px'; document.body.append(el);
    StatsKit.bloc(el, L, { type: 'lignes', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, axes: { y: { min: 19, max: 100 } } });
    const y = [...el.querySelectorAll('text.sk-axe-txt')].map(t => t.textContent).filter(t => /^\d+$/.test(t)); el.remove();
    const c = document.createElement('div'); c.style.width = '600px'; document.body.append(c);
    StatsKit.bloc(c, L, { type: 'combine', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, mesureLigne: { type: 'moyenne', champ: 'w' },
      axes: { y: { min: 0, max: 130 } } });
    const cote = c.querySelectorAll('.sk-axe-cote').length; c.innerHTML = '';
    StatsKit.bloc(c, L, { type: 'combine', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, mesureLigne: { type: 'moyenne', champ: 'w' } });
    const sans = c.querySelectorAll('.sk-axe-cote').length; c.remove();
    return { y, cote, sans };
  });
  A(bornes.y[0] === '19' && bornes.y[1] !== '20' && bornes.y.at(-1) === '100' && bornes.cote > 2 && bornes.sans === 0,
    'axes : graduation trop proche d’une borne fixe sautée ; axe de droite avec trait et repères si une borne est fixée → ' + JSON.stringify(bornes));
  // Tous les réglages d'axes vidés : plus de clé « axes » dans le JSON
  await choisirJeu(p, 'D');
  const kLignes = await modifier('lignes'); await p.click('#tApparence');
  if (!await champ('y', 'min').isVisible()) await p.click('#fAxesOptions summary');
  for (const [axe, cle] of [['x', 'titre'], ['y', 'titre'], ['y', 'unite'], ['y', 'decimales'], ['y', 'min'], ['y', 'max']]) await champ(axe, cle).fill('');
  await sauvegarder();
  A(!('axes' in await lire(kLignes)), 'axes : tous les réglages vidés → clé « axes » retirée du JSON (pas de « axes: {} »)');

  await fin();
})().catch(err => { console.error(err); process.exit(1); });
