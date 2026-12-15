/*
 * tests/demo-formulaire.test.js — démonstration de StatsKit : formulaire « Ajouter / Modifier » : champs par type, séries, détail au clic, réglages, JSON ↔
 * formulaire.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-formulaire.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { b, p, fin } = await ouvrirDemo();
  // état de départ : JSON affiché à côté du formulaire (préférence gardée), jeu C
  await p.evaluate(() => localStorage.setItem('statskit-demo.prefs', JSON.stringify({ json: true })));
  await p.reload(); await p.waitForSelector('#grille .carte:not(.carte-kpi)');
  await choisirJeu(p, 'C');
  // Graphiques d'abord (indices des tuiles = ceux des graphiques) : les tuiles KPI du jeu passent en fin de liste
  const graphesDabord = () => p.evaluate(() => { const c = window.Demo.courant();
    c.tuiles = c.tuiles.filter(t => t.type !== 'kpi').concat(c.tuiles.filter(t => t.type === 'kpi')); window.Demo.choisir(c); });
  await graphesDabord();
  // Formulaire : champs propres aux nouveaux types
  const fo = await p.evaluate(() => {
    const vis = id => !document.getElementById(id).closest('label').hidden, r = {};
    const ch = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
    ch('fType', 'heatmap'); r.heat = { serie: vis('fSerie'), lbl: document.getElementById('lblSerie').textContent, x: vis('fX') };
    ch('fType', 'bulles'); r.bul = { x: vis('fX'), taille: vis('fTaille'), mesure: vis('fMesure'), dim: document.getElementById('lblDim').textContent };
    ch('fTaille', 'population'); r.bulLigne = { mesure: vis('fMesure'), dim: document.getElementById('lblDim').textContent }; ch('fTaille', '');
    ch('fType', 'carte'); r.carte = { fond: vis('fFond'), cle: vis('fCleFond'), lat: vis('fLat') };
    ch('fFond', 'belgique'); r.cles = [...document.getElementById('fCleFond').options].map(o => o.value);
    ch('fCleFond', ''); r.points = { lat: vis('fLat'), latVal: document.getElementById('fLat').value, lonVal: document.getElementById('fLon').value,
      dim: document.getElementById('lblDim').textContent };
    ch('fType', 'barres'); r.barres = { taille: vis('fTaille'), fond: vis('fFond'), serie: document.getElementById('lblSerie').textContent };
    return r;
  });
  A(fo.heat.serie && fo.heat.lbl === 'Colonnes' && !fo.heat.x && fo.bul.x && fo.bul.taille && fo.bul.mesure && fo.bul.dim === 'Une bulle par'
    && !fo.bulLigne.mesure && fo.bulLigne.dim === 'Couleur des bulles' && fo.carte.fond && fo.carte.cle && !fo.carte.lat
    && fo.cles.join() === 'region,province,' && fo.points.lat && fo.points.latVal === 'lat' && fo.points.lonVal === 'lon' && fo.points.dim === 'Un point par'
    && !fo.barres.taille && !fo.barres.fond && fo.barres.serie === 'Série',
  'formulaire : « Colonnes » (heatmap), taille des bulles (sans mesure par ligne), fond de carte, liaison aux zones ou latitude / longitude détectées → ' + JSON.stringify(fo));
  // Formulaire : série pour « barres + ligne » (toutes les valeurs) et « barres » (barres par série, « Non renseigné » si vides)
  const pf = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();   // page neuve : aucune fenêtre héritée
  await pf.goto(p.url()); await pf.waitForSelector('#grille .carte:not(.carte-kpi)');
  await pf.selectOption('#selJeu', 'C'); await pf.waitForFunction(() => /744 lignes/.test(document.getElementById('resume').textContent));
  await pf.click('#btnAjout'); await pf.click('#mAjoutTuile'); await pf.selectOption('#fType', 'combine');
  const serieCombine = await pf.isVisible('#fSerie');
  await pf.selectOption('#fDim', 'mois'); await pf.selectOption('#fSerie', 'region');
  const jC = JSON.parse(await pf.inputValue('#fJson'));
  await pf.selectOption('#fType', 'barres'); await pf.selectOption('#fDim', 'commune'); await pf.selectOption('#fSerie', 'region');
  const jB = JSON.parse(await pf.inputValue('#fJson'));
  await pf.selectOption('#fType', 'barres100'); await pf.selectOption('#fSerie', 'region');
  const jP = JSON.parse(await pf.inputValue('#fJson'));
  await pf.selectOption('#fType', 'donut'); const serieDonut = await pf.isVisible('#fSerie');
  await pf.click('#fAnnuler');
  await pf.context().close();
  A(serieCombine && jC.type === 'combine' && jC.series && Object.keys(jC.series.valeurs).sort().join() === 'Bruxelles,Flandre,Wallonie' && !jC.series.autres
    && jB.type === 'barres' && jB.series && Object.keys(jB.series.valeurs).length === 3
    && jP.type === 'barres100' && jP.series && jP.series.champ === 'region' && Object.keys(jP.series.valeurs).length === 3 && !serieDonut,
    'formulaire : série gardée pour « barres + ligne », « barres » et « barres en % » ; pas de série pour l\'anneau → '
      + JSON.stringify({ serieCombine, jC, jB, jP, serieDonut }));
  // Cas limites des graphiques à axes
  const ax = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d); const r = {};
    const L = [{ m: '1', v: 3 }, { m: '2', v: '' }, { m: '3', v: 5 }, { m: '4', v: -2 }];
    StatsKit.bloc(d, L, { type: 'lignes', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'moyenne', champ: 'v' } });
    r.morceaux = (d.querySelector('.sk-axes path[fill="none"]').getAttribute('d').match(/M/g) || []).length;   // trou au mois 2 : 2 tronçons
    r.zeroLignes = d.querySelectorAll('.sk-axe-zero').length;
    StatsKit.bloc(d, L.map(x => ({ ...x, s: 'a' })),
      { type: 'aires', titre: 't', dimension: { champ: 'm' }, series: { champ: 's', valeurs: { a: {} } }, mesure: { type: 'moyenne', champ: 'v' } });
    r.airesMoy = (d.querySelector('.sk-erreur') || {}).textContent || '';
    StatsKit.bloc(d, Array.from({ length: 5000 }, (_, i) => ({ x: i % 97, y: i % 13 })), { type: 'nuage', titre: 't', x: { champ: 'x' }, y: { champ: 'y' } });
    r.points = d.querySelectorAll('.sk-axes circle').length; r.note = (d.querySelector('.sk-note') || {}).textContent || '';
    StatsKit.bloc(d, L, { type: 'combine', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, mesureLigne: { type: 'compte' } });
    r.barresNeg = [...d.querySelectorAll('.sk-axes rect[rx]')].filter(b => /negatif/.test(b.getAttribute('fill'))).length;
    d.remove(); return r;
  });
  // Échelles : graduations rondes (1 / 2 / 2,5 / 5 × 10ⁿ), zéro inclus pour barres et aires, pas pour des lignes loin de zéro, négatifs couverts
  const ech = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d);
    const graduations = () => [...d.querySelectorAll('.sk-axes text.sk-axe-txt[text-anchor="end"]')].map(t => Number(t.textContent.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')));
    const r = {};
    const L = (vals) => vals.map((v, i) => ({ m: String(i + 1).padStart(2, '0'), v }));
    StatsKit.bloc(d, L([120, 1698, 917]), { type: 'aires', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, adaptatif: false });
    r.aires = graduations();
    StatsKit.bloc(d, L([11.2, 12.9, 14.6]), { type: 'lignes', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' } });
    r.lignes = graduations();
    StatsKit.bloc(d, L([-260, 340, 15]),
      { type: 'combine', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, mesureLigne: { type: 'compte' } });
    r.combine = graduations();
    d.remove(); return r;
  });
  const rond = l => l.length >= 3 && l.every((v, i) => !i || Math.abs((v - l[i - 1]) - (l[1] - l[0])) < 1e-9)
    && /^(1|2|2\.5|5)$/.test(String((l[1] - l[0]) / Math.pow(10, Math.floor(Math.log10(l[1] - l[0])))));
  A(rond(ech.aires) && ech.aires[0] === 0 && ech.aires[ech.aires.length - 1] >= 1698,
    'échelle des aires : graduations rondes depuis 0, jusqu’au-delà du maximum → ' + ech.aires.join(' '));
  A(rond(ech.lignes) && ech.lignes[0] > 0 && ech.lignes[0] <= 11.2 && ech.lignes[ech.lignes.length - 1] >= 14.6,
    'échelle des lignes : resserrée sur les valeurs (pas forcée à 0) → ' + ech.lignes.join(' '));
  A(rond(ech.combine) && ech.combine[0] <= -260 && ech.combine.includes(0) && ech.combine[ech.combine.length - 1] >= 340,
    'échelle des barres + ligne : couvre −260 … 340 et passe par 0 → ' + ech.combine.join(' '));
  A(ax.morceaux === 2 && ax.zeroLignes === 1, 'lignes : valeur absente = trou dans la courbe (2 tronçons), axe zéro tracé (valeur négative)');
  A(/incompatible/.test(ax.airesMoy), 'aires empilées d’une moyenne → message (les couches s’additionnent)');
  A(ax.points === 4000 && /4\D?000 points sur 5\D?000/.test(ax.note), 'nuage de 5 000 lignes : échantillon régulier de 4 000 points, signalé → ' + ax.note);
  A(ax.barresNeg === 1, 'barres + ligne : barre négative sous l’axe zéro, dans la couleur des négatifs');
  // Formulaire : nuage (axes x / y) et barres + ligne (mesure de la ligne)
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'nuage');
  const vis = await p.evaluate(() => ({ x: !document.getElementById('fX').closest('label').hidden,
    mes: !document.getElementById('fMesure').closest('label').hidden, dim: document.getElementById('lblDim').textContent }));
  await p.click('#tDonnees'); await p.selectOption('#fX', 'revenu_median'); await p.selectOption('#fY', 'chomage_pct');
    await p.selectOption('#fDim', 'region'); await p.click('#fValider');
  const tn = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(vis.x && !vis.mes && vis.dim === 'Couleur des points' && tn.type === 'nuage' && tn.x.champ === 'revenu_median' && tn.y.champ === 'chomage_pct'
    && tn.dimension.champ === 'region',
    'formulaire « Nuage » : axes x / y, couleur des points, sans mesure → ' + JSON.stringify({ x: tn.x, y: tn.y }));
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'combine');
    await p.selectOption('#fDim', 'mois');
  await p.click('#tDonnees'); await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'deces');
    await p.selectOption('#fMesureL', 'moyenne'); await p.selectOption('#fChampL', 'chomage_pct'); await p.click('#fValider');
  const tc = await p.evaluate(() => { const l = window.Demo.courant().tuiles; const c = document.querySelectorAll('#grille .carte:not(.carte-kpi)');
    return { t: l[l.length - 1], svg: !!c[c.length - 1].querySelector('.sk-axe-droit') }; });
  A(tc.t.type === 'combine' && tc.t.mesure.champ === 'deces' && tc.t.mesureLigne.type === 'moyenne' && tc.t.mesureLigne.champ === 'chomage_pct'
    && tc.t.large && tc.svg,
    'formulaire « Barres + ligne » : barres = somme des décès, ligne = chômage moyen (axe de droite)');
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'aires');
    await p.selectOption('#fSerie', 'region'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'chomage_pct');
      await p.click('#fValider');
  A(await p.evaluate(() => /Aires empilées/.test(document.getElementById('dlgErreur').textContent)), 'formulaire : aires empilées d’une moyenne refusées');
  await p.click('#fAnnuler');
  const vNu = await p.evaluate(() => [DemoSpec.erreurs({ type: 'nuage', x: { champ: 'a' } }),
    DemoSpec.erreurs({ type: 'combine', dimension: { champ: 'm' } })]);
  A(vNu[0].some(e => /axe y/.test(e)) && vNu[1].some(e => /mesure de la ligne/.test(e)),
    'validation JSON : nuage sans axe y, barres + ligne sans mesure de ligne → erreurs');
  // Détail au clic d'une période : la valeur de la période répartie (même mesure que la tuile), pas un nombre de lignes
  await tuile(p, 1, 'modifier'); await p.click('#tDetail'); await p.selectOption('#fDetail', 'commune'); await p.click('#fValider');
  const det = await p.evaluate(() => window.Demo.courant().tuiles[1].detail);
  await p.click('#grille .carte:nth-child(2 of .carte:not(.carte-kpi)) .sk-ligne.sk-clic >> nth=14');   // 2026-03
  const rep = await p.evaluate(() => { const c = document.querySelectorAll('#grille .carte:not(.carte-kpi)')[1], bloc = window.Demo.courant().tuiles[1];
    const vals = [...c.querySelectorAll('.sk-detail .sk-ligne .sk-val')].map(v => Number(v.textContent.replace(/[\s\u202f\u00a0]/g, '').replace('−', '-')));
    const mois = c.querySelector('.sk-ligne.sk-actif .sk-lbl').textContent,
      attendu = Number(c.querySelector('.sk-ligne.sk-actif .sk-val').textContent.replace(/[\s\u202f\u00a0]/g, ''));
    return { mois, attendu, vals, somme: vals.reduce((a, b) => a + b, 0), titre: bloc.titre };
  });
  A(det.type === 'barres' && det.mesure.type === 'somme' && det.mesure.champ === 'solde_naturel',
    'formulaire : détail « par commune » = même mesure que la tuile (somme du solde naturel), en barres (la colonne a des négatifs) → '
      + JSON.stringify({ type: det.type, mesure: det.mesure }));
  A(rep.vals.length === 13 && rep.somme === rep.attendu && !rep.vals.every(v => v === 1),
    'clic sur ' + rep.mois + ' : détail par commune (12 premières + « Autres ») = solde de la période réparti (' + rep.vals.join(' ') + ' ; somme '
      + rep.somme + ' = ' + rep.attendu + ')');
  // Choix du graphique du détail : treemap refusé (solde négatif), lignes accepté ; « Automatique » réaffiché pour un type automatique
  await tuile(p, 1, 'modifier');
  const autoAff = await p.evaluate(() => document.getElementById('fDetailType').value);
  await p.click('#tDetail'); await p.selectOption('#fDetailType', 'treemap'); await p.click('#fValider');
  const refusTm = await p.evaluate(() => ({ err: document.getElementById('dlgErreur').textContent, ouvert: document.getElementById('dlgTuile').open }));
  await p.click('#tDetail'); await p.selectOption('#fDetailType', 'lignes'); await p.click('#fValider');
  const dLig = await p.evaluate(() => window.Demo.courant().tuiles[1].detail);
  await p.click('#grille .carte:nth-child(2 of .carte:not(.carte-kpi)) .sk-ligne.sk-clic >> nth=3');
  const dlRendu = await p.evaluate(() => !!document.querySelectorAll('#grille .carte:not(.carte-kpi)')[1].querySelector('.sk-detail .sk-axes path'));
  A(autoAff === 'auto' && refusTm.ouvert && /négatives/.test(refusTm.err) && dLig.type === 'lignes' && dLig.mesure.champ === 'solde_naturel' && dlRendu,
    'graphique du détail au choix : « Automatique » affiché, treemap refusé (valeurs négatives), lignes enregistré et dessiné → ' + refusTm.err.slice(0, 70));
  // « Automatique » d'après les données : mois → lignes ; 3 régions (comptage) → anneau ; 12 provinces → treemap ; colonne numérique (comptage) → histogramme
  const autoTypes = [];
  for (const [dim, det, mes, champ] of [['commune', 'mois', 'compte', ''], ['mois', 'region', 'compte', ''],
    ['region', 'province', 'somme', 'naissances'], ['region', 'revenu_median', 'compte', '']]) {
    await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres');
      await p.selectOption('#fDim', dim); await p.selectOption('#fMesure', mes);
    if (champ) await p.click('#tDonnees'); await p.selectOption('#fChamp', champ);
    await p.click('#tDetail'); await p.selectOption('#fDetail', det); await p.click('#fValider');
    autoTypes.push(det + '→' + await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1].detail.type; }));
  }
  A(autoTypes.join(' ') === 'mois→lignes region→donut province→treemap revenu_median→histogramme',
    'graphique du détail automatique d’après les données : dates → lignes, ≤ 5 valeurs → anneau, ≤ 25 → treemap, colonne numérique → histogramme → '
      + autoTypes.join(' '));
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.splice(c.tuiles.length - 4, 4); window.Demo.choisir(c); });
  // Sous-titre, top N, filtre (Données) ; couleur unique, format, largeur (Apparence)
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres');
    await p.selectOption('#fDim', 'commune');
  await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'naissances');
  await p.fill('#fTitre', 'Naissances flamandes'); await p.fill('#fSousTitre', 'Top 5 des communes'); await p.fill('#fTop', '5');
  const filtreCache = await p.evaluate(() => document.getElementById('fFiltreVal').closest('label').hidden);
  await p.selectOption('#fFiltreChamp', 'region'); await p.selectOption('#fFiltreVal', 'Flandre');
  await p.click('#tApparence'); await p.selectOption('#fCouleurMode', 'unique'); await p.fill('#fCouleur', '#c62828');
  await p.selectOption('#fFormat', 'entier'); await p.selectOption('#fLarge', 'pleine'); await p.click('#fValider');
  const ap = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1],
    c = [...document.querySelectorAll('#grille .carte:not(.carte-kpi)')].pop();
    return { t, large: c.classList.contains('large'), st: (c.querySelector('.sk-sous-titre, .sk-soustitre, .sk-st') || {}).textContent || c.textContent,
      lignes: [...c.querySelectorAll('.sk-ligne')].map(e => e.textContent), coul: getComputedStyle(c.querySelector('.sk-barre')).backgroundColor }; });
  A(filtreCache && ap.t.sousTitre === 'Top 5 des communes' && ap.t.dimension.top === 5 && ap.t.dimension.autres === 'Autres'
    && ap.t.filtre.champ === 'region' && ap.t.filtre.valeur === 'Flandre'
    && ap.t.couleur === '#c62828' && ap.t.format === 'entier' && ap.t.large === true,
    'formulaire : sous-titre, top 5, filtre region = Flandre, couleur unique, format entier, pleine largeur → JSON ' + JSON.stringify(ap.t).slice(0, 160));
  A(ap.large && /Top 5 des communes/.test(ap.st) && ap.lignes.length === 6 && /Autres/.test(ap.lignes[5])
    && !ap.lignes.some(l => /Liège|Bruxelles|Namur/.test(l)) && ap.coul === 'rgb(198, 40, 40)',
    'tuile dessinée : pleine largeur, sous-titre, 5 communes flamandes + « Autres », en rouge → ' + ap.lignes.length + ' lignes, ' + ap.coul);
  const kAp = await p.evaluate(() => window.Demo.courant().tuiles.length - 1);
  await tuile(p, kAp, 'modifier');
  const reAp = await p.evaluate(() => ['fSousTitre', 'fTop', 'fFiltreChamp', 'fFiltreVal', 'fCouleurMode', 'fCouleur', 'fFormat',
    'fLarge'].map(id => document.getElementById(id).value).join('|'));
  await p.click('#tDonnees'); await p.fill('#fTop', ''); await p.click('#tApparence'); await p.selectOption('#fLarge', 'demi');
    await p.selectOption('#fCouleurMode', ''); await p.click('#fValider');
  const ap2 = await p.evaluate(k => window.Demo.courant().tuiles[k], kAp);
  A(reAp === 'Top 5 des communes|5|region|Flandre|unique|#c62828|entier|pleine' && !ap2.dimension.top && !ap2.dimension.autres && !ap2.large
    && !ap2.couleur && ap2.filtre.valeur === 'Flandre',
    'relu au formulaire ; top vidé → toutes les valeurs, « Une colonne », couleur de la palette (filtre gardé) → ' + reAp);
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  // Couleur d'un KPI au formulaire (liseré de sa tuile)
  const kK = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'kpi' && !t.couleur));
  await tuile(p, kK, 'modifier'); await p.selectOption('#kCouleurMode', 'unique'); await p.fill('#kCouleur', '#00897b'); await p.click('#fValider');
  A(await p.evaluate(k => window.Demo.courant().tuiles[k].couleur === '#00897b'
    && document.querySelector('#grille .carte[data-k="' + k + '"]').style.getPropertyValue('--sk-kpi') === '#00897b', kK),
      'KPI : couleur choisie au formulaire (liseré de la tuile)');
  await tuile(p, kK, 'modifier'); await p.selectOption('#kCouleurMode', ''); await p.click('#fValider');
  A(await p.evaluate(k => !('couleur' in window.Demo.courant().tuiles[k]) && !document.querySelector('#grille .carte[data-k="' + k + '"]')
    .style.getPropertyValue('--sk-kpi'), kK), 'KPI : « Par défaut » retire la couleur');
  // Titre et mesure du détail au formulaire (onglet Détail au clic) : écrits dans le JSON, relus, gardés quand on ne change que le titre
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres');
    await p.selectOption('#fDim', 'region');
  await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'naissances');
  await p.click('#tDetail');
  const avantDet = await p.evaluate(() => ({ titre: document.getElementById('fDetTitre').closest('label').hidden,
    champ: document.getElementById('lblDetChamp').hidden }));
  await p.selectOption('#fDetail', 'commune'); await p.fill('#fDetTitre', 'Communes de la région'); await p.selectOption('#fDetMesure', 'moyenne');
  const champVu = await p.evaluate(() => !document.getElementById('lblDetChamp').hidden);
  await p.selectOption('#fDetChamp', 'chomage_pct'); await p.click('#fValider');
  const dTit = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(avantDet.titre && avantDet.champ && champVu && dTit.detail.titre === 'Communes de la région' && dTit.detail.mesure.type === 'moyenne'
    && dTit.detail.mesure.champ === 'chomage_pct'
    && dTit.detail.type === 'barres' && dTit.mesure.champ === 'naissances' && !('mesurePropre' in dTit.detail),
    'détail : titre et mesure propres (moyenne du chômage sous une somme de naissances), champs cachés sans colonne de détail → '
      + JSON.stringify(dTit.detail));
  const kDet = await p.evaluate(() => window.Demo.courant().tuiles.length - 1);
  await tuile(p, kDet, 'modifier'); await p.click('#tDetail');
  const relDet = await p.evaluate(() => ({ t: document.getElementById('fDetTitre').value, m: document.getElementById('fDetMesure').value,
    c: document.getElementById('fDetChamp').value }));
  await p.fill('#fDetTitre', ''); await p.click('#fValider');
  const dTit2 = await p.evaluate(k => window.Demo.courant().tuiles[k].detail, kDet);
  A(relDet.t === 'Communes de la région' && relDet.m === 'moyenne' && relDet.c === 'chomage_pct' && dTit2.titre === 'par commune'
    && dTit2.mesure.type === 'moyenne',
    'détail relu au formulaire ; titre vidé → automatique (« par commune »), mesure propre gardée → ' + JSON.stringify(relDet));
  await tuile(p, kDet, 'modifier'); await p.click('#tDetail'); await p.selectOption('#fDetMesure', ''); await p.click('#fValider');
  const dTit3 = await p.evaluate(k => window.Demo.courant().tuiles[k].detail, kDet);
  A(dTit3.mesure && dTit3.mesure.type === 'somme' && dTit3.mesure.champ === 'naissances', '« Celle de la tuile » : le détail reprend la mesure de la tuile');
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  // Un détail hors de la liste (barres empilées du jeu A) garde son type quand on modifie la tuile au formulaire
  await p.selectOption('#selJeu', 'A');
  const kEmp = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.detail && t.detail.type === 'barres-empilees'));
  await tuile(p, kEmp, 'modifier'); await p.click('#tDonnees'); await p.fill('#fTitre', 'Retitrée'); await p.click('#fValider');
  A(await p.evaluate(k => { const t = window.Demo.courant().tuiles[k]; return t.titre === 'Retitrée' && t.detail.type === 'barres-empilees'
    && !!t.detail.series; }, kEmp),
    'détail « barres empilées » (hors liste) gardé tel quel quand on retitre la tuile au formulaire');
  await p.selectOption('#selJeu', 'C');
  // StatsKit : un détail sans mesure propre reprend celle du bloc
  const her = await p.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d);
    const b = StatsKit.bloc(d, [{ g: 'a', c: 'x', v: 10 }, { g: 'a', c: 'y', v: 5 }, { g: 'b', c: 'x', v: 1 }],
      { type: 'barres', titre: 't', dimension: { champ: 'g' }, mesure: { type: 'somme', champ: 'v' }, detail: { type: 'treemap', dimension: { champ: 'c' } } });
    const s = b.ouvrirDetail('a'); const r = s.items.map(i => i.cle + ':' + i.valeur).join(' '); d.remove(); return r; });
  A(her === 'x:10 y:5', 'StatsKit : détail sans mesure propre = mesure du bloc (somme 10 / 5, pas 1 / 1) → ' + her);

  // ── Stabilisation ──
  await p.selectOption('#selJeu', 'B'); await p.waitForFunction(() => /460 lignes/.test(document.getElementById('resume').textContent));
  await graphesDabord();
  // JSON → Formulaire → JSON : réglages avancés (inconnus du formulaire) gardés ; sans retouche, JSON identique
  await tuile(p, 0, 'modifier');
  const av = await p.evaluate(() => { const t = JSON.parse(document.getElementById('fJson').value);
    t.legende = false; t.couleurNegative = '#123456'; t.hauteur = 180; t.mesure.unite = '€'; t.reglageInconnu = { a: 1 }; return t; });
  await p.fill('#fJson', JSON.stringify(av, null, 2));
  await p.waitForFunction(() => /formulaire mis à jour/.test(document.getElementById('jsonEtat').textContent));
  await p.click('#tApparence'); await p.click('#tDonnees');   // navigation dans les onglets : rien ne change
  const rt = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  A(JSON.stringify(rt) === JSON.stringify(av),
    'JSON → formulaire (synchro en direct) → JSON sans retouche : configuration identique (légende, hauteur, couleurNegative, unité, réglage inconnu, ratio du détail)');
  await p.click('#tDonnees'); await p.fill('#fTitre', 'CA (retitré)');
  const enDirect = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  A(enDirect.titre === 'CA (retitré)' && enDirect.hauteur === 180 && /à jour/.test(await p.textContent('#jsonEtat')),
    'saisie dans le formulaire : JSON réécrit aussitôt (titre), réglages avancés gardés');
  await p.click('#fValider');
  const sv = await p.evaluate(() => window.Demo.courant().tuiles[0]);
  A(sv.titre === 'CA (retitré)' && sv.legende === false && sv.couleurNegative === '#123456' && sv.hauteur === 180 && sv.mesure.unite === '€'
    && sv.reglageInconnu.a === 1 && sv.detail.ratio === 34,
    'titre changé au formulaire puis Enregistrer : tous les réglages avancés gardés → '
      + JSON.stringify({ t: sv.titre, l: sv.legende, h: sv.hauteur, r: sv.detail && sv.detail.ratio }));
  // KPI « nombre de ménages » (compte, une fois par ménage) : le formulaire garde « une fois par »
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  await p.fill('#fJson', JSON.stringify({ type: 'kpi', titre: 'Clients', mesure: { type: 'compte', distinct: 'client' }, couleur: '#00897b',
    infobulle: [{ type: 'somme', champ: 'montant', libelle: 'CA : {n}' }] }));
  await p.waitForFunction(() => document.getElementById('kTitre').value === 'Clients');
  await p.fill('#kTitre', 'Clients (une fois)'); await p.click('#fValider');
  const kc = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(kc.type === 'kpi' && kc.titre === 'Clients (une fois)' && kc.mesure.type === 'compte' && kc.mesure.distinct === 'client'
    && kc.couleur === '#00897b' && kc.infobulle.length === 1,
    'KPI compte « une fois par client » modifié au formulaire : distinct, couleur et infobulle gardés → ' + JSON.stringify(kc));

  // KPI « Valeurs distinctes » : « Compter une fois par » masqué (sans effet : chaque valeur ne compte déjà qu'une fois) et retiré du JSON
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  await p.fill('#fJson', JSON.stringify({ type: 'kpi', titre: 'Clients distincts', mesure: { type: 'distinct', champ: 'client', distinct: 'region' } }));
  await p.waitForFunction(() => document.getElementById('kTitre').value === 'Clients distincts');
  const kv0 = await p.evaluate(() => document.getElementById('kDistinct').closest('label').hidden);
  await p.selectOption('#kMesure', 'compte');
  const kv1 = await p.evaluate(() => document.getElementById('kDistinct').closest('label').hidden);
  await p.selectOption('#kMesure', 'distinct'); await p.fill('#kTitre', 'Clients (distincts)'); await p.click('#fValider');
  const kv = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(kv0 === true && kv1 === false && kv.mesure.type === 'distinct' && kv.mesure.champ === 'client' && !('distinct' in kv.mesure),
    'KPI « Valeurs distinctes » : « Compter une fois par » masqué (affiché pour un compte), distinct retiré dès qu’on modifie la tuile → '
      + JSON.stringify([kv0, kv1, kv.mesure]));

  // KPI : place du libellé (« Libellé : en dessous du chiffre ») → positionLibelle dans la configuration, libellé dans la tuile sous le chiffre
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  await p.fill('#kTitre', 'Commandes'); await p.selectOption('#kPosLibelle', 'dessous'); await p.check('#kChiffreCouleur');
  // mini-courbe : la 1ʳᵉ colonne proposée, cumulée
  const colTend = await p.evaluate(() => [...document.getElementById('kTendance').options].map(o => o.value).find(v => v));
  await p.selectOption('#kTendance', colTend); await p.check('#kTendCumul'); await p.click('#fValider');
  const kl = await p.evaluate(() => { const l = window.Demo.courant().tuiles, c = document.querySelector('#grille .carte[data-k="' + (l.length - 1) + '"]');
    const it = c.querySelector('.sk-kpi-item'), enfants = [...it.children].map(e => e.className);
    return { coul: l[l.length - 1].chiffreEnCouleur, attr: c.querySelector('[data-sk-chiffre="couleur"]') ? 1 : 0, pos: l[l.length - 1].positionLibelle, ordre: enfants.slice(0, 2).join(','), lbl: (it.querySelector('.sk-kpi-lbl') || {}).textContent,
      titreEntete: (c.querySelector('.sk-titre') || { textContent: '' }).textContent, tend: l[l.length - 1].tendance, courbe: !!c.querySelector('svg.sk-tendance') }; });
  A(kl.coul === true && kl.attr === 1, 'KPI « Chiffre en couleur » : chiffreEnCouleur dans le JSON, appliqué à la tuile → ' + JSON.stringify(kl));
  A(kl.pos === 'dessous' && kl.ordre === 'sk-kpi-val,sk-kpi-lbl' && kl.lbl === 'Commandes' && kl.titreEntete === '',
    'KPI « Libellé : en dessous » : positionLibelle « dessous » dans le JSON, libellé sous le chiffre, plus dans l’en-tête → ' + JSON.stringify(kl));
  await tuile(p, await p.evaluate(() => window.Demo.courant().tuiles.length - 1), 'modifier');
  A(kl.tend && kl.tend.dimension.champ === colTend && kl.tend.cumul === true && kl.courbe,
    'KPI « Mini-courbe par » ' + colTend + ', cumulée : tendance dans le JSON, mini-courbe sous le chiffre → ' + JSON.stringify(kl.tend));
  A(await p.inputValue('#kPosLibelle') === 'dessous' && await p.inputValue('#kTendance') === colTend && await p.isChecked('#kTendCumul') && await p.isChecked('#kChiffreCouleur'),
    'KPI relu au formulaire : « Libellé » en dessous, mini-courbe, « cumulée » et « Chiffre en couleur » retrouvés');
  // mini-barres (0.14) : « … en barres » et « … repère » → tendance.forme / etiquette ; barres sous le chiffre ; relus au formulaire
  await p.selectOption('#kTendForme', 'barres'); await p.fill('#kTendEtiquette', 'Par enquête'); await p.click('#fValider');
  const kb = await p.evaluate(() => { const l = window.Demo.courant().tuiles, c = document.querySelector('#grille .carte[data-k="' + (l.length - 1) + '"]');
    return { tend: l[l.length - 1].tendance, barres: c.querySelectorAll('.sk-tendance-barres .sk-tb').length, svg: !!c.querySelector('svg.sk-tendance'),
      repere: (c.querySelector('.sk-tb-txt') || {}).textContent }; });
  A(kb.tend.forme === 'barres' && kb.tend.etiquette === 'Par enquête' && kb.tend.cumul === true && kb.barres > 0 && !kb.svg && /^Par enquête · \d+$/.test(kb.repere),
    'KPI « … en barres » + « … repère » : forme et étiquette dans le JSON, mini-barres et repère sous le chiffre → ' + JSON.stringify(kb));
  await tuile(p, await p.evaluate(() => window.Demo.courant().tuiles.length - 1), 'modifier');
  A(await p.inputValue('#kTendForme') === 'barres' && await p.inputValue('#kTendEtiquette') === 'Par enquête', 'mini-barres relues au formulaire (forme, repère)');
  await p.selectOption('#kTendForme', ''); await p.fill('#kTendEtiquette', ''); await p.click('#fValider');
  const kr = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1].tendance; });
  A(kr && !('forme' in kr) && !('etiquette' in kr) && kr.cumul === true, 'retour à la courbe : « forme » et « etiquette » retirés du JSON, le reste gardé → ' + JSON.stringify(kr));
  await tuile(p, await p.evaluate(() => window.Demo.courant().tuiles.length - 1), 'modifier');
  await p.selectOption('#kTendance', ''); await p.click('#fValider');
  A(!(await p.evaluate(() => { const l = window.Demo.courant().tuiles; return 'tendance' in l[l.length - 1]; })), 'mini-courbe retirée (« aucune ») : plus de « tendance » dans le JSON');
  await tuile(p, await p.evaluate(() => window.Demo.courant().tuiles.length - 1), 'modifier');
  await p.click('#fValider');

  // KPI « un chiffre par » : dimension et top N au formulaire
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  const topCache = await p.isHidden('#kTop');
  await p.fill('#kTitre', 'CA par région'); await p.selectOption('#kMesure', 'somme'); await p.selectOption('#kChamp', 'montant');
    await p.selectOption('#kFormat', 'euros');
  await p.selectOption('#kDim', 'region'); await p.fill('#kTop', '3'); await p.click('#fValider');
  const kd = await p.evaluate(() => { const l = window.Demo.courant().tuiles, c = document.querySelector('#grille .carte[data-k="' + (l.length - 1) + '"]');
    return { t: l[l.length - 1], items: [...c.querySelectorAll('.sk-kpi-item')].map(i => i.querySelector('.sk-kpi-lbl').textContent + '='
      + i.querySelector('.sk-kpi-val').textContent), liste: c.classList.contains('kpi-liste'), bande: !!c.closest('.bande-kpi') }; });
  A(topCache && kd.t.dimension.champ === 'region' && kd.t.dimension.top === 3 && kd.t.dimension.autres === false && kd.items.length === 3
    && kd.items.every(i => /€$/.test(i)) && kd.liste && !kd.bande,
    'KPI « un chiffre par » région (top 3, euros) : les 3 plus grands chiffres, libellés, sans case « Autres », tuile de la taille d’un graphique (hors bande) → ' + kd.items.join(' · '));
  // KPI à plusieurs mesures : « Autres indicateurs de la tuile » (lignes), le 1ᵉʳ indicateur est celui des champs principaux
  const kPan = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.titre === 'Paniers'));
  const panAvant = await p.evaluate(k => JSON.stringify(window.Demo.courant().tuiles[k]), kPan);
  await tuile(p, kPan, 'modifier');
  const pm = await p.evaluate(() => ({ lignes: document.querySelectorAll('#kAutres .indic-ligne').length,
    lib1: document.getElementById('kLibelle').value, libVisible: !document.getElementById('kLibelle').closest('label').hidden,
    dimCache: document.getElementById('kDim').closest('label').hidden, mes: document.getElementById('kMesure').value,
      lib2: document.querySelector('#kAutres .indic-ligne [data-i="libelle"]').value }));
  A(pm.lignes === 3 && pm.lib1 === 'Panier minimum' && pm.libVisible && pm.dimCache && pm.mes === 'min' && pm.lib2 === 'Panier médian',
    'KPI à plusieurs mesures relu : 1ᵉʳ indicateur dans les champs principaux (libellé affiché), 3 autres en lignes, « Un chiffre par » masqué → '
      + JSON.stringify(pm));
  await p.click('#kAutres [data-indic-ajout]');
  const ln = p.locator('#kAutres .indic-ligne').last();
  await ln.locator('[data-i="type"]').selectOption('part'); await ln.locator('[data-i="champ"]').selectOption('canal');
  const refusInd = await p.textContent('#jsonEtat');
  await ln.locator('[data-i="valeur"]').fill('Web'); await ln.locator('[data-i="suffixe"]').fill('%'); await ln.locator('[data-i="decimales"]').fill('0');
  await p.click('#fValider');
  const pa = await p.evaluate(k => ({ t: window.Demo.courant().tuiles[k],
    items: [...document.querySelectorAll('#grille .carte[data-k="' + k + '"] .sk-kpi-item')].map(i => i.querySelector('.sk-kpi-lbl').textContent
      + '=' + i.querySelector('.sk-kpi-val').textContent),
    rouge: document.querySelector('#grille .carte[data-k="' + k + '"] .sk-kpi-item:nth-child(3) .sk-kpi-val').style.color }), kPan);
  const m5 = pa.t.mesures[4];
  A(/Indicateur 5 : une part/.test(refusInd) && pa.t.mesures.length === 5 && m5.libelle === '% Web' && m5.mesure.type === 'part'
    && m5.mesure.valeur === 'Web' && m5.suffixe === ' %' && m5.decimales === 0
    && pa.t.mesures[2].couleur === '#c62828' && pa.t.mesures[0].format === 'euros' && pa.items.length === 5 && /^% Web=\d+ %$/.test(pa.items[4])
      && /rgb\(198, 40, 40\)/.test(pa.rouge),
    'KPI : un indicateur ajouté (part de « Web », libellé automatique, suffixe, décimales) ; couleurs et formats des autres gardés → ' + pa.items.join(' · '));
  await tuile(p, kPan, 'modifier'); await p.selectOption('#kDim', 'region').catch(() => {});
  await p.evaluate(() => { const d = document.getElementById('kDim'); d.value = 'region'; d.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.click('#fValider');
  const refusDim = await p.evaluate(() => ({ ouvert: document.getElementById('dlgTuile').open, err: document.getElementById('dlgErreur').textContent }));
  A(refusDim.ouvert && /sans « Un chiffre par »/.test(refusDim.err),
    'KPI à plusieurs mesures + « Un chiffre par » : refusé (une seule mesure par chiffre de dimension) → ' + refusDim.err);
  await p.evaluate(() => { const d = document.getElementById('kDim'); d.value = ''; d.dispatchEvent(new Event('change', { bubbles: true })); });
  while (await p.locator('#kAutres [data-indic-suppr]').count()) await p.locator('#kAutres [data-indic-suppr]').first().click();
  await p.click('#fValider');
  const un = await p.evaluate(k => ({ t: window.Demo.courant().tuiles[k], bande: !!document.querySelector('#grille .carte[data-k="' + k + '"]')
    .closest('.bande-kpi') }), kPan);
  A(!un.t.mesures && un.t.mesure.type === 'min' && un.t.format === 'euros' && un.t.titre === 'Paniers' && un.bande,
    'tous les autres indicateurs retirés : KPI d’un chiffre (1ᵉʳ indicateur : minimum, en euros), rangé dans une bande → ' + JSON.stringify(un.t));
  await p.evaluate(([k, t]) => { const c = window.Demo.courant(); c.tuiles[k] = JSON.parse(t); window.Demo.choisir(c); }, [kPan, panAvant]);

  // Titres des axes au formulaire (bulles du jeu D) : préremplis depuis la tuile, modifiés, vidés (= nom de la colonne) ; colonne changée
  // → titre remis à vide ; barres + ligne : noms des barres et de la ligne
  await choisirJeu(p, 'D');
  const kB = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.titre === 'Richesse et santé en 2025'));
  await tuile(p, kB, 'modifier'); await p.click('#tDonnees');
  const lu = await p.evaluate(() => ['fXLib', 'fYLib', 'fTailleLib'].map(id => [document.getElementById(id).value,
    document.getElementById(id).closest('label').offsetParent !== null]));
  await p.fill('#fXLib', 'Richesse (PIB/hab., €)'); await p.fill('#fYLib', ''); await p.click('#fValider'); await p.waitForTimeout(400);
  const ab = await p.evaluate(k => { const t = window.Demo.courant().tuiles[k], c = document.querySelectorAll('#grille .carte:not(.carte-kpi)');
    const carte = [...c].find(x => /Richesse et santé/.test(x.textContent));
    return { x: t.x, y: t.y, taille: t.taille, axes: [...carte.querySelectorAll('.sk-axe-titre')].map(e => e.textContent) }; }, kB);
  A(lu[0][0] === 'PIB par habitant (€)' && lu[1][0] === 'Espérance de vie (ans)' && lu[2][0] === 'population (millions)' && lu.every(l => l[1]),
    'formulaire bulles : titres des axes x, y et nom de la taille affichés et préremplis depuis la tuile → ' + JSON.stringify(lu));
  A(ab.x.champ === 'pib_hab' && ab.x.libelle === 'Richesse (PIB/hab., €)' && ab.y.champ === 'esperance_vie' && !('libelle' in ab.y)
    && ab.taille.libelle === 'population (millions)' && ab.axes.some(a => a.includes('Richesse (PIB/hab., €)'))
    && ab.axes.some(a => a.includes('esperance_vie')),
    'formulaire bulles : titre x modifié (JSON et graphique), titre y vidé → nom de la colonne, taille gardée → ' + JSON.stringify(ab));
  await tuile(p, kB, 'modifier'); await p.click('#tDonnees');
  await p.selectOption('#fX', 'esperance_vie'); await p.selectOption('#fY', 'pib_hab');
  const vide = await p.evaluate(() => [document.getElementById('fXLib').value, document.getElementById('fYLib').value]);
  await p.click('#fAnnuler'); await p.waitForTimeout(300);
  A(vide[0] === '' && vide[1] === '', 'formulaire bulles : autre colonne choisie → son titre repart du nom de la colonne → ' + JSON.stringify(vide));
  // Carte à points (jeu D) : « Nom de la taille » prérempli depuis libelleTaille, modifié → JSON et note sous la carte
  const kM = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.titre === 'Population en 2025'));
  await tuile(p, kM, 'modifier'); await p.click('#tDonnees');
  const lm = await p.evaluate(() => [document.getElementById('fLibTaille').value,
    document.getElementById('fLibTaille').closest('label').offsetParent !== null]);
  await p.fill('#fLibTaille', 'Habitants (millions)'); await p.click('#fValider'); await p.waitForTimeout(400);
  const am = await p.evaluate(k => { const t = window.Demo.courant().tuiles[k];
    const c = [...document.querySelectorAll('#grille .carte')].find(x => /Population en 2025/.test(x.textContent));
    return { lt: t.libelleTaille, note: (c.querySelector('.sk-note') || {}).textContent || '',
      tip: c.querySelector('circle[data-sk-tip]').getAttribute('data-sk-tip') }; }, kM);
  A(lm[0] === 'population (millions)' && lm[1] && am.lt === 'Habitants (millions)' && /Habitants \(millions\)/.test(am.note)
    && /^[^\n]+\nHabitants \(millions\) : [\d\u202f ,]+$/.test(am.tip),
    'formulaire carte à points : « Nom de la taille » prérempli, modifié (JSON, note sous la carte, infobulle « pays / nom : valeur ») → ' + JSON.stringify([lm, am]));
  // Unité de la mesure : infobulle « Russie : 72,3 ans » (carte à zones), champ « Unité » prérempli, modifié, vidé
  const kE = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.titre === 'Espérance de vie' && t.type === 'carte'));
  const tipE = () => p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')].find(x => x.querySelector('.sk-carte')
    && /Espérance de vie/.test(x.querySelector('.sk-titre').textContent));
    return (c.querySelector('[data-sk-tip^="Russie"]') || {}).getAttribute('data-sk-tip'); });
  const u0 = await tipE();
  await tuile(p, kE, 'modifier'); await p.click('#tDonnees');
  const uf = await p.evaluate(() => document.getElementById('fUnite').value);
  await p.fill('#fUnite', 'années'); await p.click('#fValider'); await p.waitForTimeout(400);
  const u1 = await tipE(), m1 = await p.evaluate(k => window.Demo.courant().tuiles[k].mesure, kE);
  await tuile(p, kE, 'modifier'); await p.click('#tDonnees'); await p.fill('#fUnite', ''); await p.click('#fValider'); await p.waitForTimeout(400);
  const u2 = await tipE(), m2 = await p.evaluate(k => window.Demo.courant().tuiles[k].mesure, kE);
  A(/^Russie : [\d,]+ ans(\n|$)/.test(u0) && uf === 'ans' && /^Russie : [\d,]+ années/.test(u1) && m1.unite === 'années' && m1.type === 'moyenne'
    && /^Russie : [\d,]+(\n|$)/.test(u2) && !('unite' in m2) && m2.champ === 'esperance_vie',
    'unité de la mesure : infobulle « Russie : 72 ans », champ « Unité » prérempli, modifié (JSON, infobulle), vidé → retirée → '
      + JSON.stringify([u0, uf, u1, m1, u2, m2]));
  await choisirJeu(p, 'C');
  const kC = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'combine'));
  await tuile(p, kC, 'modifier'); await p.click('#tDonnees');
  const lc = await p.evaluate(() => [document.getElementById('fLibBarres').value, document.getElementById('fLibLigne').value,
    document.getElementById('fLibLigne').closest('label').offsetParent !== null]);
  await p.fill('#fLibBarres', 'Bébés nés'); await p.fill('#fLibLigne', ''); await p.click('#fValider'); await p.waitForTimeout(400);
  const ac = await p.evaluate(k => { const t = window.Demo.courant().tuiles[k]; return { b: t.libelleBarres, l: t.libelleLigne,
    leg: [...document.querySelectorAll('#grille .carte')].find(x => /Naissances et chômage/.test(x.textContent)).textContent }; }, kC);
  A(lc[0] === 'Naissances' && lc[1] === 'Chômage moyen (%)' && lc[2] && ac.b === 'Bébés nés' && !('l' in ac && ac.l) && /Bébés nés/.test(ac.leg),
    'formulaire barres + ligne : noms des barres et de la ligne préremplis, modifiés (légende), vidés (= automatique) → '
      + JSON.stringify([lc, ac.b, ac.l]));

  // jauge : couleurs choisies sans seuils → zones à 50 % et 80 % ; maximum calculé sur une colonne (même mesure que la valeur) ;
  // pourcentage affiché ; « Aucune » retire les zones
  await choisirJeu(p, 'B');
  const kJ = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'jauge'));
  await tuile(p, kJ, 'modifier'); await p.click('#tDonnees');
  const j0 = await p.evaluate(() => [document.getElementById('fJSens').value, document.getElementById('fJSeuils').value]);
  await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'montant');
  await p.fill('#fJSeuils', ''); await p.selectOption('#fJSens', 'bas'); await p.selectOption('#fJMaxChamp', 'montant');
  await p.check('#fJPct'); await p.fill('#fJPctTxt', 'réalisé'); await p.fill('#fSuffixe', ''); await p.click('#fValider'); await p.waitForTimeout(400);
  const j1 = await p.evaluate(k => { const t = window.Demo.courant().tuiles[k], c = [...document.querySelectorAll('#grille .carte')]
    .find(x => x.querySelector('.sk-jauge')); return { max: t.max, pct: t.pourcent, seuils: t.seuils, txt: c.querySelector('.sk-jauge-pct').textContent }; }, kJ);
  await tuile(p, kJ, 'modifier'); await p.click('#tDonnees');
  const j2 = await p.evaluate(() => ['fJSens', 'fJSeuils', 'fJMaxChamp', 'fJPctTxt'].map(i => document.getElementById(i).value)
    .concat(document.getElementById('fJPct').checked));
  await p.selectOption('#fJSens', ''); await p.click('#fValider'); await p.waitForTimeout(400);
  const j3 = await p.evaluate(k => window.Demo.courant().tuiles[k].seuils, kJ);
  A(j0[0] === 'haut' && j0[1] === '30 ; 45' && j1.max.type === 'moyenne' && j1.max.champ === 'montant' && j1.pct === 'réalisé'
    && j1.txt === '100 % réalisé' && j1.seuils.map(z => z.pourcent + z.couleur).join() === '0#2e7d32,50#f9a825,80#c62828'
    && j2.join() === 'bas,50 % ; 80 %,montant,réalisé,true' && j3 === undefined,
    'formulaire jauge : seuils « 30 ; 45 » en rouge → vert ; couleurs sans seuils → 50 % et 80 % ; maximum calculé (moyenne du montant) ; '
      + '« 100 % réalisé » ; formulaire rempli à la réouverture ; « Aucune » retire les zones → ' + JSON.stringify([j0, j1, j2, j3]));

  await fin();
})();
