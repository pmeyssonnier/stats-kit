/*
 * tests/demo-formulaire-kpi.test.js — démonstration de StatsKit : formulaire « Ajouter / Modifier », suite sœur de demo-formulaire :
 * aller-retour JSON ↔ formulaire (réglages avancés gardés), KPI (une fois par, valeurs distinctes, libellé, mini-courbe et mini-barres,
 * un chiffre par, plusieurs mesures), titres des axes, unités, jauge.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-formulaire-kpi.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  // état de départ : JSON affiché à côté du formulaire (préférence gardée), jeu B
  await p.evaluate(() => localStorage.setItem('statskit-demo.prefs', JSON.stringify({ json: true })));
  await p.reload(); await p.waitForSelector('#grille .carte:not(.carte-kpi)');
  await choisirJeu(p, 'B'); await p.waitForFunction(() => /460 lignes/.test(document.getElementById('resume').textContent));
  // Graphiques d'abord (indices des tuiles = ceux des graphiques) : les tuiles KPI du jeu passent en fin de liste
  await p.evaluate(() => { const c = window.Demo.courant();
    c.tuiles = c.tuiles.filter(t => t.type !== 'kpi').concat(c.tuiles.filter(t => t.type === 'kpi')); window.Demo.choisir(c); });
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
  await tuile(p, kPan, 'modifier');   // « Un chiffre par » est masqué pour plusieurs mesures : valeur posée directement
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
  // Matrice (jeu D) : colonnes cochées préremplies depuis la tuile ; une décochée → retirée, les autres gardent leur libellé ;
  // nouvelle tuile : 4 premières colonnes numériques cochées ; moins de 2 → refus ; validation JSON
  const kMx = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'matrice'));
  await tuile(p, kMx, 'modifier'); await p.click('#tDonnees');
  const mx0 = await p.evaluate(() => ({ coches: [...document.querySelectorAll('#fVars input:checked')].map(c => c.value),
    vis: document.getElementById('fVars').offsetParent !== null, x: document.getElementById('fX').closest('label').offsetParent !== null,
    dim: document.getElementById('lblDim').textContent }));
  await p.uncheck('#fVars input[value="population_m"]'); await p.click('#fValider'); await p.waitForTimeout(400);
  const mx1 = await p.evaluate(k => { const t = window.Demo.courant().tuiles[k];
    const c = [...document.querySelectorAll('#grille .carte')].find(x => x.querySelector('svg.sk-matrice'));
    return { v: t.variables, cases: c.querySelectorAll('.sk-mat-case').length, dim: t.dimension.champ, filtre: !!t.filtre }; }, kMx);
  A(mx0.vis && !mx0.x && mx0.dim === 'Couleur des points' && mx0.coches.sort().join() === 'esperance_vie,internet_pct,pib_hab,population_m'
    && mx1.v.map(v => v.champ + '=' + v.libelle).join() === 'pib_hab=PIB / hab. (€),esperance_vie=Espérance de vie (ans),internet_pct=Internet (%)'
    && mx1.cases === 9 && mx1.dim === 'continent' && mx1.filtre,
    'formulaire matrice : colonnes cochées depuis la tuile ; population décochée → 3 × 3 cases ; ordre, libellés, couleur et filtre gardés → '
      + JSON.stringify([mx0, mx1]));
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'matrice');
  const mx2 = await p.evaluate(() => [...document.querySelectorAll('#fVars input:checked')].length);
  for (const c of await p.$$('#fVars input:checked')) await c.uncheck();
  await p.check('#fVars input[value="pib_hab"]'); await p.click('#fValider');
  const mx3 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.check('#fVars input[value="esperance_vie"]'); await p.click('#fValider'); await p.waitForTimeout(400);
  const mx4 = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(mx2 === 4 && /cochez de 2 à 6/.test(mx3) && mx4.type === 'matrice' && mx4.large && mx4.titre === 'pib_hab × esperance_vie'
    && mx4.variables.map(v => v.champ).join() === 'pib_hab,esperance_vie',
    'formulaire matrice (ajout) : 4 colonnes cochées d’office ; une seule → refus ; deux → tuile « pib_hab × esperance_vie » → ' + JSON.stringify(mx4));
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  const vMx = await p.evaluate(() => [DemoSpec.erreurs({ type: 'matrice', variables: ['a'] }, ['a']),
    DemoSpec.erreurs({ type: 'matrice', variables: ['a', { champ: 'a' }, { champ: 'z' }, {}] }, ['a']),
    DemoSpec.erreurs({ type: 'matrice', variables: ['a', { champ: 'b', libelle: 'B' }] }, ['a', 'b'])]);
  A(vMx[0].some(e => /de 2 à 6/.test(e)) && vMx[1].some(e => /deux fois/.test(e)) && vMx[1].some(e => /« z » absente/.test(e))
    && vMx[1].some(e => /variable 4 n’a pas de colonne/.test(e)) && vMx[2].length === 0,
    'validation JSON matrice : moins de 2 colonnes, doublon, colonne absente, variable sans champ → erreurs ; tuile correcte acceptée → ' + JSON.stringify(vMx));
  // Radar (jeu D) : formulaire prérempli (axes = dimension, bornes 50 – 100, libellés des champs) ; validé sans changement → tuile identique.
  // Ajout en colonnes : cases à cocher (3 à 12), ni dimension ni top ; médiane → mesure sans colonne ; part et bornes inversées refusées.
  const kR = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'radar'));
  const avantR = await p.evaluate(k => JSON.stringify(window.Demo.courant().tuiles[k]), kR);
  await tuile(p, kR, 'modifier'); await p.click('#tDonnees');
  const vu = el => document.getElementById(el).closest('label, fieldset').offsetParent !== null;
  const r0 = await p.evaluate(v => { const vu = new Function('return ' + v)(); return { axes: document.getElementById('fRAxes').value,
    min: document.getElementById('fRMin').value, max: document.getElementById('fRMax').value, vars: vu('fVars'), dim: vu('fDim'),
    lblDim: document.getElementById('lblDim').textContent, lblSerie: document.getElementById('lblSerie').textContent, serie: document.getElementById('fSerie').value }; },
  vu.toString());
  await p.click('#fValider'); await p.waitForTimeout(400);
  const apresR = await p.evaluate(k => JSON.stringify(window.Demo.courant().tuiles[k]), kR);
  A(r0.axes === 'dimension' && r0.min === '50' && r0.max === '100' && !r0.vars && r0.dim && r0.lblDim === 'Axes (une valeur par axe)'
    && r0.lblSerie === 'Polygones (un par valeur)' && r0.serie === 'niveau_revenu' && apresR === avantR,
    'formulaire radar : axes de la dimension, bornes 50 – 100, libellés des champs ; validé sans changement → tuile identique → ' + JSON.stringify(r0)
      + (apresR === avantR ? '' : ' ' + apresR));
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'radar');
  await p.selectOption('#fRAxes', 'colonnes');
  const r1 = await p.evaluate(v => { const vu = new Function('return ' + v)(); return { vars: vu('fVars'), dim: vu('fDim'), champ: vu('fChamp'),
    leg: document.querySelector('#fVars legend').textContent }; }, vu.toString());
  for (const c of await p.$$('#fVars input:checked')) await c.uncheck();
  await p.check('#fVars input[value="pib_hab"]'); await p.check('#fVars input[value="esperance_vie"]'); await p.click('#fValider');
  const r2 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.check('#fVars input[value="internet_pct"]'); await p.selectOption('#fMesure', 'part'); await p.click('#fValider');
  const r3 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.selectOption('#fMesure', 'mediane'); await p.fill('#fRMin', '20'); await p.fill('#fRMax', '10'); await p.click('#fValider');
  const r4 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.fill('#fRMin', ''); await p.fill('#fRMax', ''); await p.click('#fValider'); await p.waitForTimeout(400);
  const r5 = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1];
    const c = [...document.querySelectorAll('#grille .carte')].pop(); return { t: t, pts: c.querySelectorAll('.sk-radar-pt').length }; });
  A(r1.vars && !r1.dim && !r1.champ && /Axes du radar/.test(r1.leg) && /cochez de 3 à 12/.test(r2) && /Radar en colonnes/.test(r3)
    && /maximum doit être plus grand/.test(r4) && r5.t.type === 'radar' && r5.t.titre === 'pib_hab · esperance_vie · internet_pct'
    && r5.t.variables.map(v => v.champ).join() === 'pib_hab,esperance_vie,internet_pct' && JSON.stringify(r5.t.mesure) === '{"type":"mediane"}'
    && !r5.t.dimension && r5.pts === 3,
    'formulaire radar (ajout, colonnes) : cases visibles, ni dimension ni colonne de mesure ; 2 colonnes, part, bornes inversées → refus ; 3 colonnes en médiane → '
      + JSON.stringify([r1, r5]));
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  // dimension de plus de 12 valeurs (pays) : 11 axes + « Autres » = 12 axes, la tuile se dessine (pas 12 + « Autres » = 13, refusé)
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'radar');
  await p.selectOption('#fRAxes', 'dimension'); await p.selectOption('#fDim', 'pays'); await p.selectOption('#fSerie', '');
  await p.click('#fValider'); await p.waitForTimeout(400);
  const r6 = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1], c = [...document.querySelectorAll('#grille .carte')].pop();
    return { dim: t.dimension, axes: c.querySelectorAll('.sk-radar-axe').length, erreur: !!c.querySelector('.sk-erreur'),
      spec: DemoSpec.erreurs(t, window.Demo.courant().colonnes) }; });
  A(r6.dim.top === 11 && r6.dim.autres === 'Autres' && r6.axes === 12 && !r6.erreur && r6.spec.length === 0,
    'formulaire radar sur une dimension de plus de 12 valeurs : 11 axes + « Autres » (12), dessiné sans refus → ' + JSON.stringify(r6));
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  const vR = await p.evaluate(() => [DemoSpec.erreurs({ type: 'radar', variables: ['a', 'b'] }, ['a', 'b']),
    DemoSpec.erreurs({ type: 'radar', variables: ['a', 'b', 'b', 'z'], dimension: { champ: 'a' }, mesure: { type: 'distinct' } }, ['a', 'b']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a' }, min: 10, max: 5 }, ['a']), DemoSpec.erreurs({ type: 'radar' }, ['a']),
    DemoSpec.erreurs({ type: 'radar', variables: ['a', 'b', { champ: 'c', libelle: 'C' }], mesure: { type: 'moyenne' }, max: 100, suffixe: ' %' }, ['a', 'b', 'c']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a' }, series: { champ: 'b' }, mesure: { type: 'moyenne', champ: 'c' }, min: 50 }, ['a', 'b', 'c']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a', top: 12, autres: 'Autres' } }, ['a']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a', top: 13 } }, ['a']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a', top: 11, autres: 'Autres' } }, ['a']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a', top: 12 } }, ['a']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a', top: 12, autres: false } }, ['a']),
    DemoSpec.erreurs({ type: 'radar', dimension: { champ: 'a', top: 13, autres: false } }, ['a'])]);
  A(vR[0].some(e => /de 3 à 12/.test(e)) && vR[1].some(e => /deux fois/.test(e)) && vR[1].some(e => /« z » absente/.test(e))
    && vR[1].some(e => /pas les deux/.test(e)) && vR[1].some(e => /moyenne/.test(e)) && vR[2].some(e => /« max » doit être plus grand/.test(e))
    && vR[3].some(e => /Axes du radar/.test(e)) && vR[4].length === 0 && vR[5].length === 0
    && vR[6].some(e => /12 axes au plus.*11 au plus, « Autres » compris/.test(e)) && vR[7].some(e => /12 axes au plus.*11 au plus, « Autres » compris/.test(e))
    && vR[8].length === 0 && vR[9].some(e => /12 axes au plus.*« Autres » compris \(ou autres: false\)/.test(e))
    && vR[10].length === 0 && vR[11].some(e => /12 axes au plus.*de 12 au plus/.test(e)),
    'validation JSON radar : moins de 3 colonnes, doublon, colonne absente, colonnes + dimension, mesure inconnue, bornes, sans axes, plus de 12 axes '
      + '(top + « Autres », ajouté par défaut : top 12 sans autres: false refusé) → erreurs ; '
      + 'tuiles correctes (colonnes en moyenne sans champ ; dimension + série) acceptées → ' + JSON.stringify(vR));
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

  // Compte de résultat (jeu G) : modifié par le formulaire sans changement → tuile identique (états et lignes gardés) ; ajouté par le
  // formulaire → une ligne par compte + un total, scénario deviné (Réel / Budget), dessiné ; refus sans colonne des mois ou sans somme
  await choisirJeu(p, 'G');
  const avantCR = await p.evaluate(() => JSON.stringify(window.Demo.courant().tuiles.find(t => t.type === 'resultat')));
  await tuile(p, await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'resultat')), 'modifier'); await p.click('#tDonnees');
  const cr0 = await p.evaluate(() => ['fType', 'fDim', 'fRPeriode', 'fRScenario', 'fRReel', 'fRBudget'].map(i => document.getElementById(i).value)
    .concat(document.getElementById('fRCumul').checked, document.getElementById('lblDim').textContent));
  await p.click('#fValider'); await p.waitForTimeout(400);
  const apresCR = await p.evaluate(() => JSON.stringify(window.Demo.courant().tuiles.find(t => t.type === 'resultat')));
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'resultat');
  await p.selectOption('#fDim', 'compte');
  const crMois = await p.evaluate(() => [...document.getElementById('fRPeriode').options].map(o => o.value).join());
  await p.click('#fValider');
  const cr1 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.selectOption('#fRPeriode', 'mois'); await p.selectOption('#fRScenario', 'scenario'); await p.uncheck('#fRCumul'); await p.click('#fValider');
  const cr2 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'montant'); await p.click('#fValider'); await p.waitForTimeout(500);
  const cr3 = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1], c = [...document.querySelectorAll('#grille .carte')].pop();
    return { t: { type: t.type, compte: t.compte, periode: t.periode, cumul: t.cumul, scenario: t.scenario, n: t.lignes.length,
      dernier: t.lignes[t.lignes.length - 1],
      titre: t.titre }, lignes: c.querySelectorAll('.sk-res-table tbody tr').length, cumulActif: c.querySelector('[data-sk-vue="cumul"][aria-pressed="true"]').textContent,
    spec: DemoSpec.erreurs(t, window.Demo.courant().colonnes) }; });
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  A(cr0.join('|') === 'resultat|compte|mois|scenario|Réel|Budget|true|Postes (colonne des comptes)' && apresCR === avantCR
    && crMois === 'mois' && /« Somme »/.test(cr1) && /« Somme »/.test(cr2) && cr3.t.type === 'resultat' && cr3.t.compte === 'compte' && cr3.t.periode === 'mois'
    && cr3.t.cumul === false && JSON.stringify(cr3.t.scenario) === '{"champ":"scenario","reel":"Réel","budget":"Budget"}' && cr3.t.n === 26
    && cr3.t.dernier.libelle === 'Total' && cr3.t.dernier.somme.length === 25 && cr3.t.dernier.total === true && cr3.t.titre === 'Compte de résultat'
    && cr3.lignes === 26 && cr3.cumulActif === 'Mois' && cr3.spec.length === 0,
    'formulaire compte de résultat : rempli, validé sans changement → tuile identique ; ajout : seule colonne de mois proposée, sans somme refusé, puis une ligne par compte '
      + '+ un total, scénario deviné, mois seul par défaut, dessiné → ' + JSON.stringify([cr0, cr1, cr2, cr3]) + (apresCR === avantCR ? '' : ' ' + apresCR));
  const vCR = await p.evaluate(() => {
    const ok = { type: 'resultat', compte: 'c', periode: 'm', mesure: { type: 'somme', champ: 'x' }, scenario: { champ: 's', reel: 'R', budget: 'B' },
      lignes: [{ compte: 'V' }, { compte: 'C', cout: true }, { libelle: 'Marge', somme: ['V', 'C'], total: true }, { libelle: 'Taux', ratio: ['Marge', 'V'] }] };
    const cols = ['c', 'm', 'x', 's'], E = t => DemoSpec.erreurs(Object.assign({}, ok, t), cols);
    return [E({}), E({ compte: null, periode: 'z' }), E({ lignes: [{ compte: 'V' }, { libelle: 'M', somme: ['V', 'X'] }, { compte: 'V', somme: ['V'] }] }),
      E({ lignes: [{ libelle: 'T', ratio: ['V'] }, { titre: 3 }, { compte: 'V', cout: 'oui' }] }), E({ comparer: 'N-1', cumul: 'oui', scenario: { champ: 's' } }),
      E({ lignes: undefined, etats: [{ nom: 'CR', lignes: ok.lignes }, { lignes: [{ compte: 'A' }], stock: 1 }] }), E({ etats: [] }),
      E({ lignes: undefined, etats: [{ nom: 'CR', lignes: ok.lignes }, { nom: 'Bilan', stock: true, lignes: [{ titre: 'Actif' }, { compte: 'A' }] }] })];
  });
  A(vCR[0].length === 0 && vCR[1].some(e => /« compte » manque/.test(e)) && vCR[1].some(e => /« z » absente/.test(e))
    && vCR[2].some(e => /« X » n’est pas une ligne au-dessus/.test(e)) && vCR[2].some(e => /une seule clé/.test(e))
    && vCR[3].some(e => /\[numérateur, dénominateur\]/.test(e)) && vCR[3].some(e => /« titre » : un texte/.test(e)) && vCR[3].some(e => /« cout » : true ou false/.test(e))
    && vCR[4].some(e => /« comparer »/.test(e)) && vCR[4].some(e => /« cumul »/.test(e)) && vCR[4].some(e => /scenario \{ champ, reel/.test(e))
    && vCR[5].some(e => /État 2 : son nom/.test(e)) && vCR[5].some(e => /« stock »/.test(e)) && vCR[6].some(e => /pas les deux/.test(e)) && vCR[7].length === 0,
    'validation JSON compte de résultat : colonnes, références aux lignes au-dessus, une clé par ligne, ratio à 2 termes, booléens, comparer, '
      + 'scénario, états (nom, stock), lignes et états ensemble → erreurs ; tuiles correctes (un état, deux onglets) acceptées → ' + JSON.stringify(vCR));

  // Graphe de connaissances (jeu H) : modifié sans changement → tuile identique (couleurs gardées) ; ajouté : colonnes devinées d'après
  // leur nom, cible obligatoire, source ≠ cible, mesure compte ou somme ; dessiné ; validation JSON
  await choisirJeu(p, 'H');
  const kG = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'graphe'));
  const avantG = await p.evaluate(k => JSON.stringify(window.Demo.courant().tuiles[k]), kG);
  await tuile(p, kG, 'modifier'); await p.click('#tDonnees');
  const g0 = await p.evaluate(() => ['fType', 'fDim', 'fGCible', 'fGRelation', 'fGTypeS', 'fGTypeC'].map(i => document.getElementById(i).value)
    .concat(document.getElementById('lblDim').textContent, document.getElementById('fGCible').closest('label').hidden));
  await p.click('#fValider'); await p.waitForTimeout(400);
  const apresG = await p.evaluate(k => JSON.stringify(window.Demo.courant().tuiles[k]), kG);
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'graphe');
  const g1 = await p.evaluate(() => ['fGCible', 'fGRelation', 'fGTypeS', 'fGTypeC'].map(i => document.getElementById(i).value).join());
  await p.selectOption('#fDim', 'cible'); await p.click('#fValider');
  const g2 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.selectOption('#fDim', 'source'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'annee'); await p.click('#fValider');
  const g3 = await p.evaluate(() => document.getElementById('dlgErreur').textContent);
  await p.selectOption('#fMesure', 'compte'); await p.selectOption('#fGTypeC', ''); await p.click('#fValider'); await p.waitForTimeout(500);
  const g4 = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1], c = [...document.querySelectorAll('#grille .carte')].pop();
    return { t: JSON.stringify(t), noeuds: c.querySelectorAll('.sk-gr-noeud').length, spec: DemoSpec.erreurs(t, window.Demo.courant().colonnes) }; });
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  A(g0.join('|') === 'graphe|source|cible|relation|type_source|type_cible|Source (colonne des entités de départ)|false' && apresG === avantG
    && g1 === 'cible,relation,type_source,type_cible' && /deux colonnes différentes/.test(g2) && /nombre de lignes ou une « Somme »/.test(g3)
    && g4.t === '{"type":"graphe","titre":"Graphe : source → cible","source":"source","cible":"cible","large":true,"relation":"relation","typeSource":"type_source"}'
    && g4.noeuds === 45 && g4.spec.length === 0,
    'formulaire graphe : rempli, validé sans changement → tuile identique ; ajout : colonnes devinées, source = cible et moyenne refusées, '
      + 'type de la cible retiré, dessiné (45 nœuds) → ' + JSON.stringify([g0, g1, g2, g3, g4]) + (apresG === avantG ? '' : ' ' + apresG));
  const vG = await p.evaluate(() => {
    const ok = { type: 'graphe', source: 's', cible: { champ: 'c' }, relation: 'r', typeSource: 'ts', couleurs: { P: '#123456' }, maxNoeuds: 80, sauts: 2,
      centre: 'A', etiquettes: 'toutes' };
    const cols = ['s', 'c', 'r', 'ts'], E = t => DemoSpec.erreurs(Object.assign({}, ok, t), cols);
    return [E({}), E({ source: undefined, cible: 'z' }), E({ cible: 's' }), E({ relation: 3, couleurs: { P: 'url(x)' }, maxNoeuds: 1, sauts: 3 }),
      E({ etiquettes: 'oui', centre: {}, couleurs: [] }), E({ mesure: { type: 'moyenne', champ: 'c' } })];
  });
  A(vG[0].length === 0 && vG[1].some(e => /« source » manque/.test(e)) && vG[1].some(e => /« z » absente/.test(e)) && vG[2].some(e => /deux colonnes différentes/.test(e))
    && vG[3].some(e => /« relation », un nom de colonne/.test(e)) && vG[3].some(e => /couleur illisible/.test(e)) && vG[3].some(e => /maxNoeuds/.test(e))
    && vG[3].some(e => /« sauts » vaut 1 ou 2/.test(e)) && vG[4].some(e => /« etiquettes »/.test(e)) && vG[4].some(e => /« centre »/.test(e))
    && vG[4].some(e => /couleurs \{ type: couleur \}/.test(e)) && vG[5].some(e => /incompatible avec « graphe »/.test(e)),
    'validation JSON graphe : source et cible (colonnes, différentes), relation, couleurs des types, maxNoeuds, sauts, étiquettes, centre, '
      + 'mesure additive → erreurs ; tuile correcte acceptée → ' + JSON.stringify(vG));

  // ── KPI : variation et objectif (jeu D, années 2016 – 2025) ──
  await choisirJeu(p, 'D'); await p.waitForSelector('#grille .sk-kpi-var');
  const iV = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.titre === '2025 par rapport à 2024'));
  const avV = await p.evaluate(i => window.Demo.courant().tuiles[i], iV);
  await tuile(p, iV, 'modifier'); await p.click('#fValider');
  const apV = await p.evaluate(i => window.Demo.courant().tuiles[i], iV);
  A(iV >= 0 && JSON.stringify(apV) === JSON.stringify(avV) && avV.mesures[2].comparer.sens === 'baisse' && avV.mesures[1].objectif === 90,
    'KPI « 2025 par rapport à 2024 » (jeu D) : ouvert au formulaire puis enregistré sans retouche, JSON identique (comparer et objectif de chaque mesure)');
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  const visV0 = await p.evaluate(() => ['kCompSens', 'kCompAff'].map(id => document.getElementById(id).closest('label').hidden));
  await p.fill('#kTitre', 'CO₂ 2025'); await p.selectOption('#kMesure', 'moyenne'); await p.selectOption('#kChamp', 'co2_hab');
  await p.selectOption('#kCompPeriode', 'annee');
  const visV1 = await p.evaluate(() => ['kCompSens', 'kCompAff', 'kObjectif'].map(id => document.getElementById(id).closest('label').hidden));
  await p.selectOption('#kCompSens', 'baisse'); await p.selectOption('#kCompAff', 'les-deux'); await p.fill('#kObjectif', '4,5'); await p.click('#fValider');
  const kV = await p.evaluate(() => { const l = window.Demo.courant().tuiles, c = document.querySelector('#grille .carte[data-k="' + (l.length - 1) + '"]');
    return { t: l[l.length - 1], v: (c.querySelector('.sk-kpi-var') || {}).className, o: (c.querySelector('.sk-kpi-obj-txt') || {}).textContent,
      txt: (c.querySelector('.sk-kpi-var-v') || {}).textContent }; });
  A(visV0.every(Boolean) && !visV1[0] && !visV1[1] && !visV1[2] && JSON.stringify(kV.t.comparer) === '{"periode":"annee","sens":"baisse","affichage":"les-deux"}'
    && kV.t.objectif === 4.5 && /sk-kpi-var/.test(kV.v) && /Objectif 4,5 · \d+ %/.test(kV.o) && /%.*\(/.test(kV.txt),
    'KPI au formulaire : « Comparer à la période précédente de » année, hausse défavorable, « % et écart », objectif 4,5 → comparer et objectif '
      + 'dans le JSON, variation et objectif sous le chiffre ; sens et affichage masqués sans période → ' + JSON.stringify([visV0, visV1, kV]));
  // relu au formulaire ; réglage inconnu du formulaire (libellé) gardé ; période retirée : comparer retiré, sens passé à l'objectif
  const nV = await p.evaluate(() => window.Demo.courant().tuiles.length - 1);
  await p.evaluate(n => { const c = window.Demo.courant(); c.tuiles[n].comparer.libelle = 'vs l’an dernier'; window.Demo.choisir(c); }, nV);
  await tuile(p, nV, 'modifier');
  const reluV = [await p.inputValue('#kCompPeriode'), await p.inputValue('#kCompSens'), await p.inputValue('#kCompAff'), await p.inputValue('#kObjectif')];
  await p.selectOption('#kCompAff', ''); await p.click('#fValider');
  const kV2 = await p.evaluate(n => window.Demo.courant().tuiles[n], nV);
  await tuile(p, nV, 'modifier'); await p.selectOption('#kCompPeriode', ''); await p.click('#fValider');
  const kV3 = await p.evaluate(n => window.Demo.courant().tuiles[n], nV);
  A(reluV.join('|') === 'annee|baisse|les-deux|4.5' && JSON.stringify(kV2.comparer) === '{"periode":"annee","sens":"baisse","libelle":"vs l’an dernier"}'
    && !('comparer' in kV3) && JSON.stringify(kV3.objectif) === '{"valeur":4.5,"sens":"baisse"}',
    'KPI relu (période, sens, affichage, objectif) ; affichage remis à auto : retiré, libellé du JSON gardé ; période retirée : plus de comparer, '
      + 'le sens passe à l’objectif → ' + JSON.stringify([reluV, kV2.comparer, kV3.objectif]));
  // validation JSON
  const vV = await p.evaluate(() => { const c = ['annee', 'co2_hab', 'pays'], E = t => DemoSpec.erreurs(Object.assign({ type: 'kpi', titre: 'K', mesure: { type: 'compte' } }, t), c);
    return [E({ comparer: { periode: 'annee', sens: 'baisse', affichage: 'ecart', libelle: 'vs N-1' }, objectif: { valeur: 3, libelle: 'Plafond', sens: 'baisse' } }),
      E({ comparer: { periode: 'zzz' } }), E({ comparer: { periode: 'annee', valeur: 3 } }), E({ comparer: { periode: 'annee', sens: 'bas', affichage: '%' } }),
      E({ comparer: 'annee' }), E({ objectif: 0 }), E({ objectif: 'beaucoup' }), E({ dimension: { champ: 'pays' }, objectif: 3 }),
      E({ dimension: { champ: 'pays' }, comparer: { valeur: 3 } }), E({ dimension: { champ: 'pays' }, comparer: { periode: { champ: 'annee', courante: 2024 } } }),
      DemoSpec.erreurs({ type: 'kpi', titre: 'M', mesures: [{ libelle: 'a', mesure: { type: 'compte' }, comparer: { periode: 'x' }, objectif: 'x' }] }, c)]; });
  A(vV[0].length === 0 && vV[1].some(e => /« zzz » absente/.test(e)) && vV[2].some(e => /une seule référence/.test(e))
    && vV[3].some(e => /comparer\.sens/.test(e)) && vV[3].some(e => /comparer\.affichage/.test(e)) && vV[4].some(e => /« comparer », \{ periode/.test(e))
    && vV[5].some(e => /objectif/.test(e)) && vV[6].some(e => /objectif/.test(e)) && vV[7].some(e => /chiffre seul/.test(e))
    && vV[8].some(e => /pas à une valeur fixe/.test(e)) && vV[9].length === 0 && vV[10].some(e => /Indicateur 1 \(période\)/.test(e))
    && vV[10].some(e => /Indicateur 1 : « objectif »/.test(e)),
    'validation JSON KPI : comparer (période, sens, affichage, libellé) et objectif corrects acceptés ; colonne absente, deux références, sens / '
      + 'affichage inconnus, comparer non objet, objectif nul ou texte, objectif d’un chiffre par valeur, valeur fixe par valeur, erreurs d’une '
      + 'mesure → erreurs → ' + JSON.stringify(vV));

  await fin();
})();
