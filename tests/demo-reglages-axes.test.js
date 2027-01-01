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

  // ── Lignes de référence et annotations : formulaire, réglages gardés, validation ──
  await choisirJeu(p, 'C');
  const kRep = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.titre === 'Chômage moyen : repères'));
  const avRep = await lire(kRep);
  await tuile(p, kRep, 'modifier'); await p.click('#tApparence');
  const formRep = [await p.inputValue('#fRefType'), await p.inputValue('#fRefLib'), await p.inputValue('#fAnnot')];
  await sauvegarder();
  A(kRep >= 0 && JSON.stringify(await lire(kRep)) === JSON.stringify(avRep) && formRep[0] === 'moyenne' && formRep[1] === ''
    && formRep[2] === '2025-03 : Plan emploi\n2026-01 : Nouvelle mesure',
    'tuile « Chômage moyen : repères » (jeu C) : 1ʳᵉ référence (moyenne) et annotations au formulaire ; enregistrée sans retouche, JSON identique → '
      + JSON.stringify(formRep));
  // 1ʳᵉ référence changée en valeur fixe + libellé : les deux autres (objectif coloré, zone) gardées ; une annotation ajoutée
  await tuile(p, kRep, 'modifier'); await p.click('#tApparence');
  await p.selectOption('#fRefType', 'valeur');
  const visRef = await p.evaluate(() => ['fRefValeur', 'fRefLib'].map(id => document.getElementById(id).closest('label').hidden));
  await p.fill('#fRefValeur', '9,5'); await p.fill('#fRefLib', 'Seuil');
  await p.fill('#fAnnot', '2025-03 : Plan emploi\n2026-01 : Nouvelle mesure\n2026-06 : Bilan');
  await sauvegarder();
  const apRep = await lire(kRep);
  A(JSON.stringify(apRep.references) === JSON.stringify([{ valeur: 9.5, libelle: 'Seuil' }].concat(avRep.references.slice(1)))
    && apRep.annotations.length === 3 && apRep.annotations[2].cle === '2026-06' && !visRef[0] && !visRef[1]
    && await p.evaluate(k => [...document.querySelectorAll('#grille .carte[data-k="' + k + '"] .sk-ref-txt, #grille .carte[data-k="' + k + '"] .sk-annot-txt')]
      .map(e => e.textContent).join('|'), kRep) === 'Seuil : 9,5 %|Objectif : 8,0 %|Vigilance|Plan emploi|Nouvelle mesure|Bilan',
    'formulaire : « Ligne de référence » valeur fixe 9,5 « Seuil » remplace la moyenne, objectif et zone du JSON gardés ; 3ᵉ annotation → '
      + JSON.stringify([apRep.references, apRep.annotations]));
  // plus de référence au formulaire : la 1ʳᵉ retirée, les autres restent ; annotations vidées : retirées
  await tuile(p, kRep, 'modifier'); await p.click('#tApparence');
  await p.selectOption('#fRefType', ''); await p.fill('#fAnnot', ''); await sauvegarder();
  const sansRep = await lire(kRep);
  A(JSON.stringify(sansRep.references) === JSON.stringify(avRep.references.slice(1)) && !('annotations' in sansRep),
    'référence « (aucune) » : la 1ʳᵉ retirée (objectif et zone gardés) ; annotations vidées : clé retirée → ' + JSON.stringify(sansRep.references));
  // nouvelle tuile : barres horizontales → annotations masquées ; verticales → affichées ; nuage : « x ; y : texte »
  await p.evaluate(() => { document.getElementById('btnAjout').click(); document.getElementById('mAjoutTuile').click(); });
  await p.selectOption('#fType', 'barres'); await p.click('#tApparence');
  const annH = await p.isHidden('#fAnnot'); await p.selectOption('#fOrient', 'verticale'); const annV = await p.isHidden('#fAnnot');
  await p.click('#tDonnees'); await p.selectOption('#fType', 'nuage');
  await p.selectOption('#fX', 'revenu_median'); await p.selectOption('#fY', 'chomage_pct'); await p.click('#tApparence');
  await p.selectOption('#fRefType', 'mediane'); await p.fill('#fAnnot', '2600 ; 12 : Cas isolé\nsans deux-points');
  await p.click('#tDonnees'); await p.fill('#fTitre', 'Nuage repères'); await sauvegarder();
  const nu = await p.evaluate(() => window.Demo.courant().tuiles.at(-1));
  A(annH && !annV && JSON.stringify(nu.references) === '[{"valeur":"mediane"}]' && JSON.stringify(nu.annotations) === '[{"x":2600,"y":12,"texte":"Cas isolé"}]',
    'formulaire : annotations masquées pour des barres horizontales, affichées en vertical ; nuage : médiane et « 2600 ; 12 : Cas isolé » '
      + '(ligne sans deux-points ignorée) → ' + JSON.stringify([annH, annV, nu.references, nu.annotations]));
  // validation JSON
  const vR = await p.evaluate(() => { const c = ['mois', 'v', 'x', 'y'], E = t => DemoSpec.erreurs(Object.assign({ type: 'lignes', titre: 'L',
    dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'v' } }, t), c);
    return [E({ references: [{ valeur: 'moyenne' }, { valeur: 3, libelle: 'O', couleur: '#123', style: 'plein' }, { de: 1, a: 2 }], annotations: [{ cle: '2024-01', texte: 'A' }] }),
      E({ references: [{ valeur: 'moyen' }] }), E({ references: [{ de: 1 }] }), E({ references: [{ valeur: 2, style: 'gras', axe: 'x' }] }), E({ references: {} }),
      E({ annotations: [{ cle: '2024-01' }] }), E({ annotations: [{ texte: 'sans clé' }] }),
      DemoSpec.erreurs({ type: 'donut', titre: 'D', dimension: { champ: 'mois' }, mesure: { type: 'compte' }, references: [{ valeur: 1 }], annotations: [] }, c),
      DemoSpec.erreurs({ type: 'barres', titre: 'B', dimension: { champ: 'mois' }, mesure: { type: 'compte' }, annotations: [{ cle: 'a', texte: 'b' }] }, c),
      DemoSpec.erreurs({ type: 'nuage', titre: 'N', x: { champ: 'x' }, y: { champ: 'y' }, references: [{ valeur: 1, axe: 'x' }], annotations: [{ cle: 'a', texte: 'b' }] }, c)]; });
  A(vR[0].length === 0 && vR[1].some(e => /un nombre, « moyenne »/.test(e)) && vR[2].some(e => /« de » et « a »/.test(e))
    && vR[3].some(e => /« style »/.test(e)) && vR[3].some(e => /« axe » : y pour ce type/.test(e)) && vR[4].some(e => /une liste/.test(e))
    && vR[5].some(e => /le texte manque/.test(e)) && vR[6].some(e => /« cle »/.test(e))
    && vR[7].some(e => /« references » ne vaut que/.test(e)) && vR[7].some(e => /« annotations » ne vaut que/.test(e))
    && vR[8].some(e => /barres verticales/.test(e)) && vR[9].length === 1 && /place du point/.test(vR[9][0]),
    'validation JSON : références (valeur, calcul, zone, libellé, couleur, style) et annotations correctes acceptées ; calcul inconnu, zone '
      + 'incomplète, style ou axe inconnus, pas une liste, annotation sans texte ou sans clé, type sans axes, barres horizontales, '
      + 'nuage sans x / y → erreurs → ' + JSON.stringify(vR));

  await fin();
})().catch(err => { console.error(err); process.exit(1); });
