/*
 * tests/demo-cartes.test.js — démonstration de StatsKit : jeux C et D : graphiques à axes, heatmap, bulles, cartes, détail par niveaux, nuage et bulles par
 * série.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-cartes.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  // ── Jeu C : barres divergentes et graphiques à axes (lignes, aires, barres + ligne, nuage) ──
  await p.selectOption('#selJeu', 'C'); await p.waitForFunction(() => /744 lignes/.test(document.getElementById('resume').textContent));
  const jc = await p.evaluate(() => { const cartes = [...document.querySelectorAll('#grille .carte:not(.carte-kpi)')];
    return { n: cartes.length, kpis: document.querySelectorAll('#grille .carte-kpi').length, erreurs: document.querySelectorAll('#grille .sk-erreur').length,
      neg: cartes[0].querySelectorAll('.sk-ligne.sk-neg').length, axes: document.querySelectorAll('#grille .sk-axes').length,
      courbes: cartes[2].querySelectorAll('.sk-axes path[fill="none"]').length,
        leg: cartes[2].querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie').length,
      couches: cartes[3].querySelectorAll('.sk-axes path[fill-opacity="0.85"]').length,
      barres: cartes[4].querySelectorAll('.sk-axes rect[rx]').length, droit: cartes[4].querySelectorAll('.sk-axe-droit').length,
      zero: cartes[5].querySelectorAll('.sk-axe-zero').length, points: cartes[6].querySelectorAll('.sk-axes circle').length };
  });
  A(jc.n === 16 && jc.kpis === 6 && jc.erreurs === 0 && jc.axes === 8,
    'jeu C : 16 graphiques (8 à axes, dont les bulles et les repères ; constat), 6 tuiles KPI, aucun message d’erreur → ' + JSON.stringify(jc));
  A(jc.neg >= 1 && jc.courbes === 3 && jc.leg === 3 && jc.couches >= 3 && jc.barres === 24 && jc.droit >= 3 && jc.zero >= 1 && jc.points === 744,
    'jeu C : barres divergentes, 3 courbes (une par région), aires empilées, 24 barres + axe de droite, aire sous zéro, 744 points (31 communes × 24 mois)');
  // Clic sur une barre de commune → détail « mois par mois » en lignes
  await p.click('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) .sk-ligne.sk-clic');
  A(await p.evaluate(() => !!document.querySelector('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) .sk-detail .sk-axes path')),
    'clic sur une commune : détail en lignes (mois par mois)');
  // le clic filtre aussi les autres tuiles (filtrage croisé, vérifié dans demo-filtre-croise) : retiré avant la suite
  const sansFiltre = async () => { if (await p.isVisible('[data-fc-retirer]')) await p.click('[data-fc-retirer]'); };
  await sansFiltre();
  // ── Heatmap, bulles et cartes (jeu C) ──
  const nv = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte:not(.carte-kpi)')];
    const cases = [...c[7].querySelectorAll('rect.sk-case')], op = cases.map(r => +r.getAttribute('fill-opacity'));
    return { cases: cases.length, txt: c[7].querySelectorAll('.sk-case-txt').length, fonce: c[7].querySelectorAll('.sk-case-txt.sk-fonce').length,
      opMin: Math.min(...op), opMax: Math.max(...op), echelle: (c[7].querySelector('.sk-echelle') || {}).textContent || '',
      bulles: c[8].querySelectorAll('.sk-axes circle').length, etiq: c[8].querySelectorAll('.sk-bulle-txt').length,
        note: (c[8].querySelector('.sk-note') || {}).textContent || '',
      barres: c[9].querySelectorAll('.sk-ligne.sk-clic').length,
      zones: c[10].querySelectorAll('path.sk-zone').length, points: c[10].querySelectorAll('circle.sk-clic').length,
      regions: c[11].querySelectorAll('path.sk-zone-ok').length,
      provinces: c[12].querySelectorAll('path.sk-zone-ok').length };
  });
  A(nv.cases === 264 && nv.txt === 264 && nv.fonce > 0 && nv.opMin < 0.2 && nv.opMax > 0.95 && /^\d,\d.*1\d,\d$/.test(nv.echelle),
    'heatmap province × mois : 11 × 24 cases colorées du minimum au maximum, valeurs écrites, blanches sur les cases foncées → ' + JSON.stringify(nv));
  A(nv.bulles === 3 && nv.etiq >= 2 && nv.barres === 3 && /Surface des bulles : somme naissances/.test(nv.note),
    'hiérarchie : bulles et barres par région (3), note de surface');
  A(nv.zones >= 11 && nv.points === 31 && nv.provinces === 11 && nv.regions >= 11,
    'cartes de Belgique : 31 points placés par latitude / longitude ; les 11 provinces ont une donnée ; régions reliées');
  // Région → province → commune, au clic (bulles, barres, carte)
  const carte = n => p.locator('#grille .carte:nth-child(' + n + ' of .carte:not(.carte-kpi))');
  await carte(9).locator('circle[data-sk-cle="Flandre"]').dispatchEvent('click');
  await carte(9).locator('.sk-detail circle[data-sk-cle="Flandre-Occidentale"]').first().dispatchEvent('click');
  const hb = await carte(9).evaluate(e => [...e.querySelectorAll('.sk-detail')].filter(d => d.children.length)
    .map(d => d.querySelectorAll(':scope > div > .sk-axes circle, :scope .sk-axes circle').length));
  A(hb.length >= 2 && hb[0] >= 5 && hb[hb.length - 1] === 3, 'bulles : Flandre → 5 provinces → Flandre-Occidentale : 3 communes → ' + JSON.stringify(hb));
  await sansFiltre();
  await carte(10).locator('.sk-ligne[data-sk-cle="Flandre"]').click();
  await carte(10).locator('.sk-detail .sk-ligne[data-sk-cle="Anvers"]').first().click();
  const hr = await carte(10).evaluate(e => [...e.querySelectorAll('.sk-detail .sk-ligne')].map(l => l.getAttribute('data-sk-cle') || l.textContent));
  A(['Flandre-Orientale', 'Limbourg'].every(k => hr.includes(k)) && hr.some(k => /^Anvers/.test(k) && k !== 'Anvers')
    && hr.some(k => /^Malines/.test(k)), 'barres : Flandre → provinces → Anvers : communes (Anvers, Malines) → ' + JSON.stringify(hr));
  await sansFiltre();
  await carte(12).locator('path.sk-zone-ok[data-sk-cle="Wallonie"]').first().dispatchEvent('click');
  await carte(12).locator('.sk-detail path.sk-zone-ok[data-sk-cle="Liège"]').first().dispatchEvent('click');
  const hc = await carte(12).evaluate(e => ({ prov: e.querySelectorAll('.sk-detail path.sk-zone-ok').length,
    pts: e.querySelectorAll('.sk-detail .sk-detail svg.sk-carte circle').length, txt: e.querySelector('.sk-detail .sk-detail').textContent }));
  A(hc.prov >= 4 && hc.pts >= 1 && /Liège/.test(hc.txt), 'carte : Wallonie → provinces → Liège : point de la commune → ' + JSON.stringify(hc));
  await sansFiltre();
  await carte(11).locator('circle.sk-clic').last().click();
  A(await p.evaluate(() => !!document.querySelector('#grille .carte:nth-child(11 of .carte:not(.carte-kpi)) .sk-detail .sk-axes path')),
    'clic sur un point de la carte : détail mois par mois (lignes)');
  // Validation : 3 niveaux de détail au plus
  const prof = await p.evaluate(() => { const d = { type: 'barres', dimension: 'commune', mesure: { type: 'somme', champ: 'naissances' } };
    const t = { type: 'barres', titre: 't', dimension: 'region', mesure: d.mesure,
      detail: Object.assign({}, d, { detail: Object.assign({}, d, { detail: Object.assign({}, d, { detail: d }) }) }) };
    return window.DemoSpec.erreurs(t); });
  A(/Trop de niveaux de détail/.test(JSON.stringify(prof)), 'validation : plus de 3 niveaux de détail refusés → ' + JSON.stringify(prof));
  // Cas limites : codes hors fond, valeurs négatives, rien à dessiner
  const lim = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d); const r = {};
    StatsKit.bloc(d, [{ p: 'BEL', v: 3 }, { p: 'XXX', v: 2 }, { p: 'FRA', v: -4 }],
      { type: 'carte', titre: 't', fond: DemoFonds.monde.geo, cleFond: 'iso3', dimension: { champ: 'p' }, mesure: { type: 'somme', champ: 'v' } });
    r.hors = (d.querySelector('.sk-note') || {}).textContent || ''; r.ok = d.querySelectorAll('path.sk-zone-ok').length;
    r.neg = d.querySelector('path.sk-zone-ok[fill="var(--sk-negatif)"]') != null;
    StatsKit.bloc(d, [{ a: 'x', b: 'y', v: 1 }, { a: 'x', b: 'z', v: 2 }, { a: 'w', b: 'y', v: 3 }],
      { type: 'heatmap', titre: 't', dimension: { champ: 'a' }, colonnes: { champ: 'b' }, mesure: { type: 'moyenne', champ: 'v' } });
    r.cases = d.querySelectorAll('rect.sk-case').length; r.vides = d.querySelectorAll('rect.sk-case:not([fill])').length;
    StatsKit.bloc(d, [], { type: 'bulles', titre: 't', x: { champ: 'x' }, y: { champ: 'y' }, taille: { champ: 't' } });
    r.videBulles = !!d.querySelector('.sk-vide');
    d.remove(); return r;
  });
  A(/XXX/.test(lim.hors) && lim.ok === 2 && lim.neg, 'carte : code sans zone signalé (« XXX »), valeur négative en couleur négative → ' + JSON.stringify(lim));
  A(lim.cases === 4 && lim.vides === 1, 'heatmap (moyenne) : case sans ligne laissée grise (2 × 2, une vide)');
  A(lim.videBulles, 'bulles sans données : message « rien à afficher »');
  // cadrageSans : la Russie reste dessinée et colorée mais le cadrage ne la suit plus (la France occupe alors plus de place) ;
  // une liste qui exclut tout est ignorée ; une valeur qui n'est pas une liste aussi. Fond réglable par --sk-carte-fond.
  const cs = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d);
    const L = [{ p: 'FRA', v: 3 }, { p: 'RUS', v: 5 }, { p: 'DEU', v: 4 }];
    const largeur = sans => { StatsKit.bloc(d, L, Object.assign({ type: 'carte', titre: 't', fond: DemoFonds.monde.geo, cleFond: 'iso3',
      dimension: { champ: 'p' }, mesure: { type: 'somme', champ: 'v' } }, sans === undefined ? {} : { cadrageSans: sans }));
      const z = [...d.querySelectorAll('path.sk-zone-ok')], fra = z.find(e => /France/.test(e.textContent || e.getAttribute('aria-label') || ''));
      return { w: Math.round((fra || z[0]).getBBox().width), ok: z.length }; };
    const r = { base: largeur(), sans: largeur(['RUS']), tout: largeur(['RUS', 'FRA', 'DEU']), mauvais: largeur('RUS') };
    d.style.setProperty('--sk-carte-fond', 'rgb(1, 2, 3)'); largeur(['RUS']);
    r.fond = getComputedStyle(d.querySelector('path.sk-zone:not([fill])')).fill;
    r.err = [['RUS'], 'RUS', [1]].map(c => window.DemoSpec.erreurs({ type: 'carte', titre: 't', fond: 'monde', cleFond: 'iso3',
      dimension: { champ: 'pays' }, cadrageSans: c }).filter(e => /cadrageSans/.test(e)).length);
    d.remove(); return r;
  });
  A(cs.sans.ok === 3 && cs.sans.w > cs.base.w * 2 && cs.tout.w === cs.base.w && cs.mauvais.w === cs.base.w,
    'carte : cadrageSans [RUS] cadre sur la France et l’Allemagne (Russie toujours colorée) ; liste qui exclut tout ou non-liste ignorée → ' + JSON.stringify(cs));
  A(cs.fond === 'rgb(1, 2, 3)', 'carte : les zones sans valeur prennent --sk-carte-fond → ' + cs.fond);
  A(cs.err.join() === '0,1,1', 'validation : cadrageSans = liste de textes → ' + cs.err.join());
  // ── Jeu D : indicateurs par pays (cartes, bulles, heatmaps) ──
  await p.selectOption('#selJeu', 'D'); await p.waitForFunction(() => /1 ?710 lignes/.test(document.getElementById('resume').textContent.replace(/\s/g, ' ')));
  const jd = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte:not(.carte-kpi)')];
    const lignesCO2 = [...c[4].querySelectorAll('.sk-heatmap > text[text-anchor="end"]')].map(t => t.textContent);
    const D = DemoDonnees.jeux[3].lignes, co2 = {};
    D.forEach(r => { (co2[r.pays] = co2[r.pays] || []).push(r.co2_hab); });
    const moy = l => l.reduce((a, b) => a + b, 0) / l.length, co2Max = Object.keys(co2).sort((a, b) => moy(co2[b]) - moy(co2[a]))[0];
    return { nPays: new Set(D.map(r => r.iso3)).size, codes: [...new Set(D.map(r => r.iso3))], co2Max, n: c.length,
      kpis: [...document.querySelectorAll('#grille .carte-kpi .sk-kpi-val')].map(k => k.textContent),
        erreurs: document.querySelectorAll('#grille .sk-erreur, #grille .erreur').length,
      invalides: DemoDonnees.jeux.map(j => j.tuiles.filter(t => !DemoSpec.valide(t, Object.keys(j.lignes[0]))).map(t => j.id + ' ' + t.titre)).flat(),
      pays: c[0].querySelectorAll('path.sk-zone-ok').length, hors: !!c[0].querySelector('.sk-note'),
      bulles: c[1].querySelectorAll('.sk-axes circle').length, x0: (c[1].querySelector('.sk-axes text.sk-axe-txt[text-anchor="middle"]') || {}).textContent,
      continents: c[2].querySelectorAll('.sk-axes circle').length, etiq: c[2].querySelectorAll('.sk-bulle-txt').length,
      internet: c[3].querySelectorAll('rect.sk-case').length, co2: lignesCO2.length, co2Premier: lignesCO2[0],
      capitales: c[5].querySelectorAll('svg.sk-carte circle').length, niveaux: c[6].querySelectorAll('rect.sk-case').length,
        courbes: c[7].querySelectorAll('.sk-axes path[fill="none"]').length,
      parNiveau: c[8].querySelectorAll('.sk-axes circle').length, legNiveau: [...c[8].querySelectorAll('.sk-legende .sk-serie')].map(b => b.textContent),
      attendus: new Set(D.filter(r => String(r.annee) === '2025').map(r => r.continent + '|' + r.niveau_revenu)).size };
  });
  A(jd.n === 17 && jd.erreurs === 0 && !jd.invalides.length && jd.kpis[0] === String(jd.nPays) && jd.nPays >= 170 && jd.kpis[1] === '10'
    && ['FIN', 'DNK', 'BOL', 'HND', 'GTM', 'NIC', 'ECU'].every(c => jd.codes.includes(c)),
    'jeu D : 17 tuiles (dont 2 tables, tableau croisé, jauge, histogramme, matrice, radar, constat), ' + jd.nPays
      + ' pays (Finlande, Danemark, Bolivie, Honduras, Guatemala, Nicaragua, Équateur…) sur 10 années, toutes les tuiles d’origine (A à D) valides → ' + JSON.stringify(jd));
  A(jd.pays === jd.nPays && !jd.hors && jd.capitales === jd.nPays, 'jeu D : carte du monde — chaque code ISO3 trouve son pays, une capitale placée par pays');
  A(jd.bulles === jd.nPays && jd.x0 === '0' && jd.continents === 5 && jd.etiq === 5,
    'jeu D : bulles par pays en 2025 (axe du PIB à partir de 0), 5 continents tous étiquetés');
  A(jd.internet === 50 && jd.co2 === 15 && jd.co2Premier === jd.co2Max && jd.niveaux === 15 && jd.courbes === 5,
    'jeu D : heatmaps 5 × 10 et « top 15 » trié par la mesure (CO₂ : le plus fort émetteur en tête), 5 courbes');
  A(jd.parNiveau === jd.attendus && jd.parNiveau > 5 && jd.legNiveau.join('|') === 'Revenu faible|Revenu intermédiaire|Revenu élevé',
    'jeu D : bulles par continent ET par niveau de revenu (série), légende des 3 niveaux → ' + jd.parNiveau + ' / ' + jd.attendus);
  // Légende cliquable des bulles par série : un niveau ne garde que ses bulles ; clic sur une bulle = détail de ses pays
  const bs = await p.evaluate(() => { const c = document.querySelectorAll('#grille .carte:not(.carte-kpi)')[8];
    c.querySelector('.sk-serie').click();
    const n = c.querySelectorAll('.sk-axes circle').length, coul = new Set([...c.querySelectorAll('.sk-axes circle')].map(e => e.getAttribute('fill')));
    const tip = c.querySelector('.sk-axes circle').getAttribute('data-sk-tip');
    c.querySelector('.sk-axes circle.sk-clic').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const det = !!c.querySelector('.sk-detail .sk-barres, .sk-detail .sk-barre, .sk-detail svg, .sk-detail [data-sk-cle]');
    c.querySelector('.sk-serie').click();
    return { n, coul: [...coul], tip, det, retour: c.querySelectorAll('.sk-axes circle').length }; });
  A(bs.n >= 1 && bs.n < jd.parNiveau && bs.coul.length === 1 && bs.coul[0] === '#e65100' && /\nNiveau de revenu : Revenu faible\n/.test(bs.tip)
    && bs.det && bs.retour === jd.parNiveau,
    'bulles par série : légende cliquable (un niveau), infobulle « Niveau de revenu : … » (nom du dictionnaire), clic = détail, second clic = toutes → ' + JSON.stringify(bs));
  // Bulles par ligne avec série : couleur = série (valeurs non listées → « Autres »), la dimension reste dans l'infobulle
  const bl = await p.evaluate(() => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d);
    const L = []; ['A', 'B'].forEach((c, i) => ['F', 'M', 'X'].forEach((sx, j) => L.push({ c, s: sx, x: i + 1, y: j + 1, t: 1 + j, n: c + sx })));
    StatsKit.bloc(d, L, { type: 'bulles', x: { champ: 'x' }, y: { champ: 'y' }, taille: { champ: 't' }, dimension: { champ: 'c' }, etiquette: { champ: 'n' },
      series: { champ: 's', valeurs: { F: { libelle: 'Femmes', couleur: '#ad1457' }, M: { libelle: 'Hommes', couleur: '#1565c0' } },
        autres: { libelle: 'Autres', couleur: '#9e9e9e' } } });
    const c = [...d.querySelectorAll('.sk-axes circle')], r = { n: c.length, coul: [...new Set(c.map(e => e.getAttribute('fill')))].sort(),
      leg: [...d.querySelectorAll('.sk-serie')].map(b => b.textContent),
        tip: (c.find(e => /^AF/.test(e.getAttribute('data-sk-tip'))) || { getAttribute: () => '' }).getAttribute('data-sk-tip') };
    d.remove(); return r; });
  A(bl.n === 6 && bl.coul.join() === '#1565c0,#9e9e9e,#ad1457' && bl.leg.join() === 'Femmes,Hommes,Autres' && /^AF\nc : A\ns : Femmes\n/.test(bl.tip),
    'bulles par ligne avec série : couleur et légende par série (« Autres » compris), infobulle nom › dimension › série → ' + JSON.stringify(bl));
  // Nuage avec série : couleur = série (« Autres » compris), légende cliquable (filtre avant échantillonnage), dimension dans l'infobulle
  const nu = await p.evaluate(() => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d);
    const L = []; ['A', 'B'].forEach((c, i) => ['F', 'M',
      'X'].forEach((sx, j) => { for (let k = 0; k < 4; k++) L.push({ c, s: sx, x: i + k, y: j + k, n: c + sx + k }); }));
    StatsKit.bloc(d, L, { type: 'nuage', x: { champ: 'x' }, y: { champ: 'y' }, dimension: { champ: 'c' }, etiquette: { champ: 'n' }, maxPoints: 6,
      series: { champ: 's', valeurs: { F: { libelle: 'Femmes', couleur: '#ad1457' }, M: { libelle: 'Hommes', couleur: '#1565c0' } },
        autres: { libelle: 'Autres', couleur: '#9e9e9e' } } });
    const pts = () => [...d.querySelectorAll('.sk-axes circle')];
    const r = { leg: [...d.querySelectorAll('.sk-serie')].map(b => b.textContent), coul: [...new Set(pts().map(e => e.getAttribute('fill')))].sort(),
      ech: !!d.querySelector('.sk-note') };
    d.querySelector('.sk-serie').click();
    r.filtre = pts().length; r.seule = [...new Set(pts().map(e => e.getAttribute('fill')))].join(); r.tip = pts()[0].getAttribute('data-sk-tip');
    r.pressed = d.querySelector('.sk-serie').getAttribute('aria-pressed');
    d.remove(); return r; });
  A(nu.leg.join() === 'Femmes,Hommes,Autres' && nu.coul.join() === '#1565c0,#9e9e9e,#ad1457' && nu.ech && nu.filtre === 6 && nu.seule === '#ad1457'
    && nu.pressed === 'true'
    && /^AF\d\nc : A\ns : Femmes\nx : /.test(nu.tip),
    'nuage avec série : couleur et légende par série (« Autres » compris), clic = Femmes seules (8 points filtrés avant l’échantillon de 6), infobulle nom › dimension › série → ' + JSON.stringify(nu));
  await p.locator('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) path.sk-zone-ok.sk-clic').first().click();
  A(await p.evaluate(() => !!document.querySelector('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) .sk-detail .sk-axes path')),
    'jeu D : clic sur un pays → espérance de vie année par année');
  await sansFiltre();
  // Bulles par pays : l'infobulle donne le PAYS (etiquette), puis son continent (couleur) ; noms écrits à côté quel que soit le
  // nombre de bulles (171 pays), seulement là où ils ont la place ; la plus grande bulle est toujours nommée
  const tipD = await p.evaluate(() => { const c = document.querySelectorAll('#grille .carte:not(.carte-kpi)')[1],
    l = window.Demo.courant().lignes.filter(r => String(r.annee) === '2025');
    const tips = [...c.querySelectorAll('.sk-axes circle')].map(e => e.getAttribute('data-sk-tip') || '');
    const noms = [...c.querySelectorAll('.sk-bulle-txt')].map(e => e.textContent);
    return { premier: tips[0], pays: [...new Set(l.map(r => r.pays))], ok: tips.every(t => /\nContinent : /.test(t)),
      bulles: tips.length, etiq: noms.length, grande: noms.includes(tips[0].split('\n')[0]) }; });
  A(tipD.ok && tipD.pays.includes(tipD.premier.split('\n')[0]) && tipD.bulles > 40 && tipD.etiq >= 5 && tipD.etiq < tipD.bulles && tipD.grande,
    'bulles par pays : infobulle « pays » puis « Continent : … » ; au-delà de 40 bulles, noms écrits là où ils ont la place, '
    + 'dont la plus grande bulle → ' + JSON.stringify({ premier: tipD.premier.split('\n')[0], bulles: tipD.bulles, noms: tipD.etiq }));

  await fin();
})();
