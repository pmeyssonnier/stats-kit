/*
 * tests/demo-acces.test.js — démonstration de StatsKit : accessibilité, tactile (44 px), performances (10 000 à 200 000 lignes), écrans 360 à 1280 px.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-acces.test.js   (toutes les suites : npm test)
 */
const fs = require('fs');
const { A } = require('./_harness');
const path = require('path');
const { ouvrirDemo, choisirJeu } = require('./_demo');

(async () => {
  const { b, p, srv, errs, etat, URL_DEMO, dir, fin } = await ouvrirDemo();
  await choisirJeu(p, 'B');   // état de départ : jeu B
  // Clavier et lecteurs d'écran : Importer atteignable, détail annoncé (aria-expanded), treemap cliquable exposé, un arrêt par part d'anneau
  const kb = await p.evaluate(() => {
    const imp = document.getElementById('btnImport'); imp.focus();
    const bar = document.querySelector('#grille .sk-ligne.sk-clic');
    return { imp: document.activeElement === imp && imp.tagName === 'BUTTON', exp: bar.getAttribute('aria-expanded'),
      ...(() => { const d = document.createElement('div'); document.body.appendChild(d);   // anneau cliquable (celui du jeu B a été changé en barres plus haut)
        StatsKit.bloc(d, [{ a: 'x' }, { a: 'y' }, { a: 'y' }],
          { type: 'donut', titre: 't', dimension: { champ: 'a' }, detail: { type: 'barres', dimension: { champ: 'a' } } });
        const r = { cercles: d.querySelectorAll('circle[tabindex]').length, cerclesCle: d.querySelectorAll('circle[data-sk-cle]').length,
          legende: d.querySelectorAll('.sk-leg-ligne[tabindex="0"]').length };
        d.remove(); return r; })() };
  });
  await p.focus('#grille .sk-ligne.sk-clic'); await p.keyboard.press('Enter');
  const kb2 = await p.evaluate(() => ({ exp: document.querySelector('#grille .sk-ligne.sk-actif').getAttribute('aria-expanded'),
    det: !!document.querySelector('#grille .sk-detail-tete') }));
  A(kb.imp && kb.exp === 'false' && kb2.exp === 'true' && kb2.det && kb.cercles === 0 && kb.cerclesCle === 2 && kb.legende === 2,
    'clavier : « Importer » est un bouton ; Entrée ouvre le détail, aria-expanded false → true ; anneau : un seul arrêt par part (légende) → '
      + JSON.stringify(Object.assign(kb, { apres: kb2.exp })));
  A(await p.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d);
    StatsKit.bloc(d, [{ a: 'x' }, { a: 'y' }],
      { type: 'treemap', titre: 't', dimension: { champ: 'a' }, detail: { type: 'barres', dimension: { champ: 'a' } } });
    const r = d.querySelector('svg').getAttribute('role') === 'group' && d.querySelectorAll('g[role="button"]').length === 2; d.remove(); return r; }),
    'treemap cliquable : svg role="group" (boutons exposés aux lecteurs d’écran)');
  // Bouton « + Ajouter une tuile » : menu Indicateur (KPI) / Graphique (clavier, Échap, clic à côté ; la fenêtre rend le focus au bouton)
  {
    const m = () => p.evaluate(() => ({ ouvert: !document.getElementById('menuAjout').hidden,
      exp: document.getElementById('btnAjout').getAttribute('aria-expanded'),
      focus: document.activeElement.id, dlg: document.getElementById('dlgTuile').open, titre: document.getElementById('dlgTitre').textContent }));
    await p.click('#btnAjout'); const m1 = await m();
    await p.keyboard.press('ArrowDown'); const m2 = await m();
    await p.keyboard.press('ArrowDown'); const m3 = await m();
    await p.keyboard.press('End'); const m4 = await m();
    await p.keyboard.press('Escape'); const m5 = await m();
    A(m1.ouvert && m1.exp === 'true' && m1.focus === 'mAjoutKpi' && m2.focus === 'mAjoutTuile' && m3.focus === 'mAjoutKpi' && m4.focus === 'mAjoutTuile'
      && !m5.ouvert && m5.exp === 'false' && m5.focus === 'btnAjout',
      '« + Ajouter une tuile » : menu ouvert sur « Indicateur (KPI) », flèches en boucle, Fin, Échap → fermé, focus au bouton → '
        + JSON.stringify([m1.focus, m2.focus, m3.focus, m4.focus, m5.focus]));
    await p.focus('#btnAjout'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); const t1 = await m();
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open); const t2 = await m();
    A(t1.dlg && /Ajouter un graphique/.test(t1.titre) && t1.focus === 'fTitre' && !t1.ouvert && t2.focus === 'btnAjout',
      '« + Ajouter une tuile » au clavier : ↓ ↓ puis Entrée → fenêtre « Ajouter un graphique » (focus au titre), menu fermé ; Échap → focus rendu au bouton → ' + JSON.stringify([t1.titre, t1.focus, t2.focus]));
    await p.click('#btnAjout'); await p.click('#mAjoutKpi'); const k1 = await m();
    await p.click('#dlgFermer'); const k2 = await m();
    await p.click('#btnAjout'); await p.click('h1'); const k3 = await m();
    A(k1.dlg && /Ajouter un indicateur/.test(k1.titre) && k1.focus === 'kTitre' && !k2.dlg && !k3.ouvert && k3.exp === 'false',
      '« + Ajouter une tuile » › « Indicateur (KPI) » → fenêtre « Ajouter un indicateur » (focus au titre) ; clic à côté → menu fermé → '
        + JSON.stringify([k1.titre, k1.focus, k3.ouvert]));
  }
  // Export sans tuile (ni KPI) puis réimport : rien ne réapparaît (pas de tuiles automatiques)
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.length = 0; window.Demo.choisir(c); });
  const [dv] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fv = path.join(dir, 'vide.xlsx'); await dv.saveAs(fv);
  await p.setInputFiles('#fichier', fv); await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  const vide = await etat();
  A(vide.cartes === 0 && vide.kpis === 0 && /460 lignes/.test(vide.resume) && /\(0 tuile\)/.test(vide.msg),
    'export puis réimport sans tuile : 0 tuile (feuille « configuration » vide respectée) → ' + vide.msg);

  // Tactile : cibles d'au moins 44 px, sur les six jeux livrés
  {
    const ct = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, acceptDownloads: true });
      const pt = await ct.newPage();
    await pt.goto(srv.url + '/demo/index.html'); await pt.waitForSelector('#grille .carte:not(.carte-kpi)');
    await pt.evaluate(() => Promise.all(Object.keys(DemoCartes.CATALOGUE).map(DemoCartes.charger)));
    const petits = [], vus = {};
    for (const j of ['A', 'B', 'C', 'D', 'F', 'G', 'H', 'E']) {   // E (Gantt) en dernier : vérifié ensuite
      await pt.selectOption('#selJeu', j); await pt.waitForFunction(id => Demo.courant().id === id && !document.querySelector('#grille .attente-fond'), j);
      petits.push(...await pt.evaluate(j => [...document.querySelectorAll('button, select, [role="button"]')].filter(e => { const r = e.getBoundingClientRect();
        // Zones d'une carte, bulles et éléments d'un treemap : leur taille EST la donnée (exception « essentielle » de WCAG 2.5.8),
        // la liste reste au clavier. Lignes de barres, cases de heatmap, rangées de Gantt : 44 px de haut, largeur selon la donnée.
        if (!r.width || e.matches('.sk-zone, circle, .sk-treemap *')) return false;
        const ligne = e.matches('.sk-ligne, .sk-pyr-ligne, .sk-leg-ligne, .sk-case, .sk-bande');
          return ligne ? r.height < 44 : (r.width < 44 || r.height < 44); })
        .map(e => j + ' ' + (e.id || e.getAttribute('class')) + ' ' + Math.round(e.getBoundingClientRect().width) + '×'
          + Math.round(e.getBoundingClientRect().height)), j));
      Object.assign(vus, await pt.evaluate(j => Object.fromEntries(['.sk-ligne.sk-clic', '.sk-pyr-ligne.sk-clic', '.sk-leg-ligne.sk-clic',
        '.sk-case.sk-clic', '.sk-bande.sk-clic']
        .filter(c => document.querySelector('#grille ' + c)).map(c => [c, j])), j));
    }
    A(!petits.length && Object.keys(vus).length === 5,
      'tactile (390 px, jeux A à H) : boutons, listes et icônes ≥ 44 px ; lignes de barres, pyramide, légende en liste, cases de heatmap et rangées de Gantt ≥ 44 px de haut → '
      + (petits.length ? petits.join(', ') : JSON.stringify(vus)));
    // Gantt sur téléphone (jeu E, dernier ouvert) : noms fixes, calendrier défilant gradué par mois, rangées alignées,
    // aucun libellé de l'axe coupé ni chevauchant, fenêtre ouverte sur « aujourd'hui »
    const gm = await pt.evaluate(() => {
      const c = [...document.querySelectorAll('#grille .carte')].find(x => x.querySelector('.sk-gantt-defil')); if (!c) return null;
      const f = c.querySelector('.sk-gantt-fen'), s = f.querySelector('svg.sk-gantt'), noms = c.querySelector('svg.sk-gantt-noms');
      const W = s.viewBox.baseVal.width, txt = [...s.querySelectorAll('text.sk-axe-txt:not(.sk-gantt-an):not(.sk-gantt-auj-txt)')];
      const b = txt.map(t => t.getBBox()), mois = txt.map(t => t.textContent);
      const auj = s.querySelector('line.sk-gantt-auj'), xj = auj ? +auj.getAttribute('x1') : null;
      return { mois, defile: f.scrollWidth > f.clientWidth + 20, pxMois: b.length > 1 ? Math.round(b[1].x - b[0].x) : 0,
        coupe: b.some(r => r.x + r.width > W), chevauche: b.some((r, i) => i && r.x < b[i - 1].x + b[i - 1].width + 2),
        hauteurs: [noms.getBoundingClientRect().height, s.getBoundingClientRect().height].map(Math.round),
        ajVisible: xj == null || (xj >= f.scrollLeft && xj <= f.scrollLeft + f.clientWidth), focus: f.tabIndex === 0,
        noms: noms.querySelectorAll('.sk-gantt-lib').length, bandes: noms.querySelectorAll('.sk-bande.sk-clic').length };
    });
    A(gm && gm.defile && gm.mois.length >= 6 && gm.mois.every(m => /^[a-zéû]+\.?$/i.test(m)) && gm.pxMois >= 44 && !gm.coupe && !gm.chevauche
      && gm.hauteurs[0] === gm.hauteurs[1] && gm.ajVisible && gm.focus && gm.noms > 0 && gm.noms === gm.bandes,
      'Gantt (390 px) : calendrier défilant gradué par mois (≥ 44 px par mois), années au-dessus, aucun libellé coupé ni chevauchant, '
        + 'noms fixes alignés, ouvert sur aujourd’hui, atteignable au clavier → ' + JSON.stringify(gm));
    await pt.selectOption('#selJeu', 'A'); await pt.waitForFunction(() => Demo.courant().id === 'A');
    await pt.tap('#btnAjout');
    const mt = await pt.evaluate(() => [...document.querySelectorAll('#menuAjout [role=menuitem]')].map(e => { const r = e.getBoundingClientRect();
      return { h: Math.round(r.height), dedans: r.left >= 0 && r.right <= innerWidth }; }));
    A(mt.length === 2 && mt.every(x => x.h >= 44 && x.dedans), 'tactile (390 px) : entrées du menu « + Ajouter » ≥ 44 px, dans l’écran → '
      + JSON.stringify(mt));
    await pt.keyboard.press('Escape');
    // Tuiles KPI : un seul « ⋯ » (au lieu de ⬇ ⧉ ✏️ ✕) → en-tête sur une ligne, tuile compacte ; menu Modifier / Dupliquer / Image / Supprimer
    const kp = await pt.evaluate(() => { const k = document.querySelector('.bande-kpi .carte-kpi'), vis = e => e.getBoundingClientRect().width > 0;
      return { h: k.offsetHeight, tete: k.querySelector('.sk-entete').offsetHeight,
        boutons: [...k.querySelectorAll('button')].filter(vis).map(b => b.textContent.trim()) }; });
    A(kp.boutons.join() === '⠿,⋯' && kp.h <= 130, 'tactile : tuile KPI compacte (⠿ et ⋯ seulement, en-tête sur une ligne) → ' + JSON.stringify(kp));
    await pt.tap('.bande-kpi .carte-kpi [data-menu-tuile]');
    const mk = await pt.evaluate(() => ({ items: [...document.querySelectorAll('#menuTuile [role=menuitem]')].map(e => { const r = e.getBoundingClientRect();
      return e.textContent.trim() + ':' + (r.height >= 44 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight); }),
        focus: document.activeElement.dataset.modifier,
      exp: document.querySelector('.bande-kpi .carte-kpi [data-menu-tuile]').getAttribute('aria-expanded') }));
    A(mk.items.join() === '✏️ Modifier:true,⧉ Dupliquer:true,⬇ Image (PNG):true,✕ Supprimer:true' && mk.focus === '0' && mk.exp === 'true',
      'tactile : « ⋯ » d’un KPI → menu (4 actions ≥ 44 px, dans l’écran), focus sur « Modifier » → ' + JSON.stringify(mk));
    await pt.keyboard.press('ArrowDown');
    const fk = await pt.evaluate(() => document.activeElement.dataset.dupliquer);
    await pt.keyboard.press('Escape');
    A(fk === '0' && await pt.evaluate(() => document.getElementById('menuTuile').hidden && document.activeElement.matches('[data-menu-tuile]')),
      'menu « ⋯ » : ↓ suivant, Échap ferme et rend le focus');
    // Tab dans le menu : fermé, la tabulation repart du « ⋯ » de la tuile (pas de la fin de la page)
    await pt.tap('.bande-kpi .carte-kpi [data-menu-tuile]'); await pt.keyboard.press('Tab');
    const tabM = await pt.evaluate(() => { const a = document.activeElement, m = document.querySelector('.bande-kpi .carte-kpi [data-menu-tuile]');
      return { ferme: document.getElementById('menuTuile').hidden, apres: !!(m.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING),
        proche: !!a.closest('.bande-kpi, #grille') }; });
    A(tabM.ferme && tabM.apres && tabM.proche, 'menu « ⋯ » : Tab ferme, focus juste après le « ⋯ » de la tuile → ' + JSON.stringify(tabM));
    await pt.tap('.bande-kpi .carte-kpi [data-menu-tuile]'); await pt.tap('#menuTuile [data-modifier]');
    A(await pt.evaluate(() => document.getElementById('dlgTuile').open && document.getElementById('menuTuile').hidden),
      'menu « ⋯ » › Modifier : formulaire de la tuile ouvert');
    await pt.keyboard.press('Escape');
    // Image PNG d'un KPI : hauteur de la tuile SANS ses boutons (pas de vide entre le titre et le chiffre)
    await pt.tap('.bande-kpi .carte-kpi [data-menu-tuile]');
    const [dk] = await Promise.all([pt.waitForEvent('download'), pt.tap('#menuTuile [data-png]')]);
    const png = fs.readFileSync(await dk.path()), hImg = png.readUInt32BE(20) / 2;
    // hauteur à l'écran avec le pied réservé à l'image (source et date du jeu) affiché, comme dans l'image
    const hKpi = await pt.evaluate(() => { const b = document.querySelector('.bande-kpi .carte-kpi .bloc'), pied = b.querySelector('.sk-pied-image');
      if (pied) pied.style.display = 'block'; const h = b.offsetHeight; if (pied) pied.style.display = ''; return h; });
    A(hImg <= hKpi && hImg >= 40, 'image PNG d’un KPI : ' + hImg + ' px de haut (valeur, libellé, source du jeu ; à l’écran ' + hKpi
      + ' px, les boutons sont dans la marge de la carte) : pas de vide à la place des boutons');
    await ct.close();
  }

  // Performances : import CSV + analyse + tuiles, puis tableau, page suivante et tri, à 10 000 / 100 000 / 200 000 lignes
  for (const n of [10000, 100000, 200000]) {
    const r = await p.evaluate(async n => {
      const nats = ['BE', 'FR', 'NL', 'IT', 'MA', 'RO', 'ES', 'PL']; const l = ['hh;sexe;age;nationalite;revenu;commune'];
      for (let i = 0; i < n; i++) l.push((i >> 1) + ';' + (i % 2 ? 'M' : 'F') + ';' + (i * 7 % 95) + ';' + nats[i % 8] + ';'
        + ((i * 37) % 5000 + 800) + ',5;C' + (i % 40));
      const f = new File([l.join('\n')], 'perf' + n + '.csv'); const msg = document.getElementById('message');
      const t0 = performance.now();
      await new Promise(res => { const o = new MutationObserver(() => { if (/importées/.test(msg.textContent)) { o.disconnect(); res(); } });
        o.observe(msg, { childList: true, subtree: true, characterData: true }); window.Demo.importer(f); });
      const t1 = performance.now(); document.getElementById('tTableau').click();
      const t2 = performance.now(); document.querySelector('#tableau [data-page="1"]').click();
      const t3 = performance.now(); document.querySelectorAll('#tableau th button')[2].click();
      const t4 = performance.now(); const info = document.querySelector('#tableau .tab-info').textContent; document.getElementById('tGraphes').click();
      return { n, importer: Math.round(t1 - t0), tableau: Math.round(t2 - t1), page: Math.round(t3 - t2), tri: Math.round(t4 - t3),
        lignes: window.Demo.courant().lignes.length, tuiles: document.querySelectorAll('#grille .carte:not(.carte-kpi)').length, info };
    }, n);
    // plafonds larges (CI à 2 cœurs) : mesuré en local ≈ 0,1 / 0,6 / 1,2 s pour l'import, < 50 ms pour le tableau
    A(r.lignes === n && r.tuiles >= 3 && r.importer < 20000 && r.tableau < 3000 && r.page < 3000 && r.tri < 5000 && /page 1 \//.test(r.info),
      n.toLocaleString('fr-BE') + ' lignes : import + tuiles ' + r.importer + ' ms, tableau ' + r.tableau + ' ms, page suivante ' + r.page
        + ' ms, tri ' + r.tri + ' ms');
  }

  // Écrans 360 / 412 / 768 / 1280 px : aucun défilement horizontal (graphiques A et B, tableau, fenêtre), valeurs des KPI entières
  for (const w of [360, 412, 768, 1280]) {
    const cv = await b.newContext({ viewport: { width: w, height: 800 } }); const pv = await cv.newPage();
    pv.on('pageerror', e => errs.push(w + ' px : ' + e.message));
    await pv.goto(URL_DEMO); await pv.waitForSelector('#grille .carte:not(.carte-kpi)');
    const deborde = () => pv.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const coupes = () => pv.evaluate(() => [...document.querySelectorAll('#grille .carte-kpi .sk-kpi-val')].filter(v => v.scrollWidth > v.clientWidth
      + 1).map(v => v.textContent));
    const r = { A: await deborde(), kA: await coupes() };
    await pv.selectOption('#selJeu', 'B'); r.B = await deborde(); r.kB = await coupes();
    await pv.selectOption('#selJeu', 'D'); r.D = await deborde(); r.kD = await coupes();
    await pv.selectOption('#selJeu', 'C'); r.C = await deborde(); r.kC = await coupes();
    // libellés de l'axe x sans chevauchement
    r.xC = await pv.evaluate(() => { const t = [...document.querySelectorAll('#grille .sk-axes')][0]; if (!t) return 'aucun axe';
      const b = [...t.querySelectorAll('text.sk-axe-txt[text-anchor="middle"]')].map(e => e.getBBox());
        return b.some((x, i) => i && x.x < b[i - 1].x + b[i - 1].width) ? 'chevauchement' : b.length; });
    await pv.selectOption('#selJeu', 'B');
    await pv.click('#tTableau'); r.tab = await deborde(); await pv.click('#tGraphes');
    await pv.click('#btnAjout'); await pv.click('#mAjoutTuile'); r.dlg = await deborde();
    r.dlgDedans = await pv.evaluate(() => { const x = document.getElementById('dlgTuile').getBoundingClientRect();
      return x.left >= 0 && x.right <= innerWidth; });
    await pv.click('#dlgFermer'); await pv.click('#btnAjout');
    r.menuDedans = await pv.evaluate(() => { const x = document.getElementById('menuAjout').getBoundingClientRect();
      return x.width > 0 && x.left >= 0 && x.right <= document.documentElement.clientWidth; });
    await pv.keyboard.press('Escape');
    // fichier au nom très long (sans espace) : la description passe à la ligne, la liste des jeux le coupe, rien ne déborde
    const NOM = 'Indicateurs_mensuels_des_communes_belges_2025_version_definitive_corrigee_v3.csv';
    await pv.setInputFiles('#fichier', { name: NOM, mimeType: 'text/csv', buffer: Buffer.from('\ufeffville;n\nLiège;3\nNamur;4\n') });
    await pv.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
    r.nom = await deborde(); r.nomEntier = await pv.evaluate(n => document.getElementById('description').textContent.includes(n), NOM);
    A(r.A <= 0 && r.B <= 0 && r.C <= 0 && r.D <= 0 && !r.kD.length && r.tab <= 0 && r.dlg <= 0 && r.dlgDedans && r.menuDedans && !r.kA.length
      && !r.kB.length && !r.kC.length && typeof r.xC === 'number' && r.xC >= 4 && r.nom <= 0 && r.nomEntier,
      w + ' px : pas de défilement horizontal (graphiques A / B, tableau, fenêtre, fichier au nom très long), menu « + Ajouter » dans l’écran, aucune valeur de KPI coupée → ' + JSON.stringify(r));
    await cv.close();
  }

  // ── Alternative textuelle des graphiques dessinés en image (SVG role="img") : liste masquée (.sk-sr) des textes des infobulles ──
  await choisirJeu(p, 'A');
  const alt = await p.evaluate(() => {
    const r = {};
    // dans la démo : chaque SVG « image » (hors anneau et jauge) est suivi de sa liste ; les SVG cliquables n'en ont pas
    const svgs = [...document.querySelectorAll('#grille svg[role="img"], #grille svg[role="group"]')];
    r.sansListe = svgs.filter(s => s.getAttribute('role') === 'img' && !s.closest('.sk-donut, .sk-jauge')
      && !(s.nextElementSibling && s.nextElementSibling.matches('.sk-sr'))).length;
    r.groupeAvecListe = svgs.filter(s => s.getAttribute('role') === 'group' && s.nextElementSibling && s.nextElementSibling.matches('.sk-sr')).length;
    const sk = document.querySelector('#grille svg[aria-label="Diagramme de flux"] + .sk-sr');
    const box = sk.getBoundingClientRect();
    r.sankey = { intro: sk.querySelector('p').textContent, n: sk.querySelectorAll('li').length,
      flux: [...sk.querySelectorAll('li')].some(l => /^Belgique → Hommes : \d+/.test(l.textContent)), taille: box.width * box.height };
    // bibliothèque seule : Sankey non cliquable, treemap cliquable (pas de liste), plus de 100 éléments (plafond et mention), mise à jour
    const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d);
    const L = [];
    for (let i = 0; i < 150; i++) L.push({ a: 'A' + (i % 3), b: 'B' + (i % 2), x: i, y: i % 7 });
    const s = StatsKit.bloc(d, L, { type: 'sankey', titre: 'f', niveaux: [{ champ: 'a' }, { champ: 'b' }] });
    r.lib = [...d.querySelectorAll('.sk-sr li')].map(l => l.textContent);
    s.maj(L.slice(0, 30)); r.apresMaj = d.querySelectorAll('.sk-sr').length;
    StatsKit.bloc(d, L, { type: 'treemap', titre: 't', dimension: { champ: 'a' }, detail: { type: 'barres', dimension: { champ: 'b' } } });
    r.clic = d.querySelectorAll('.sk-sr').length;
    StatsKit.bloc(d, L, { type: 'nuage', titre: 'n', x: { champ: 'x' }, y: { champ: 'y' } });
    r.nuage = { n: d.querySelectorAll('.sk-sr li').length, fin: d.querySelector('.sk-sr li:last-child').textContent };
    StatsKit.bloc(d, L, { type: 'nuage', titre: 'n', x: { champ: 'x' }, y: { champ: 'y' }, textes: { altDonnees: 'Data of « {nom} »:' } });
    r.texte = d.querySelector('.sk-sr p').textContent;
    StatsKit.dessiner(d, 'treemap', [{ cle: 'a', libelle: 'Alpha', valeur: 3 }, { cle: 'b', libelle: 'Bêta', valeur: 1 }]);
    r.dessiner = [...d.querySelectorAll('.sk-sr li')].map(l => l.textContent);
    d.remove();
    return r;
  });
  A(alt.sansListe === 0 && alt.groupeAvecListe === 0 && alt.sankey.intro === 'Données du graphique « Diagramme de flux » :' && alt.sankey.n > 10
    && alt.sankey.flux && alt.sankey.taille <= 1
    && alt.lib.length === 11 && alt.lib.indexOf('A0 → B0 : 25 (17\u202f%)') >= 0 && alt.lib.indexOf('A0 : 50 (33\u202f%)') >= 0 && alt.apresMaj === 1
      && alt.clic === 0
    && alt.nuage.n === 101 && /^… et 50 autres éléments/.test(alt.nuage.fin) && alt.texte === 'Data of « Nuage de points »:'
    && alt.dessiner.join('|') === 'Alpha : 3 (75\u202f%)|Bêta : 1 (25\u202f%)',
  'lecteurs d\'écran : chaque graphique dessiné en image a sa liste masquée des valeurs (flux du Sankey, nœuds…), au plus 100 + mention ; pas de liste pour un graphique cliquable ; textes traduisibles → ' + JSON.stringify(alt));
  // l'image PNG ne contient pas la liste : XML sérialisé par exporterPng (clone du bloc) relevé au passage
  const png = await p.evaluate(() => {
    const orig = XMLSerializer.prototype.serializeToString, vus = [];
    XMLSerializer.prototype.serializeToString = function (n) { const x = orig.call(this, n); vus.push(x); return x; };
    const bloc = document.querySelector('#grille svg[aria-label="Diagramme de flux"]').closest('.sk-bloc');
    const cadres = document.querySelectorAll('iframe').length;
    try { StatsKit.exporterPng(bloc, 'essai'); } finally { XMLSerializer.prototype.serializeToString = orig; }
    const styles = (vus[0] || '').match(/ style="[^"]*"/g) || [];
    return { page: !!bloc.querySelector('.sk-sr'), xml: vus.length, dansImage: vus.some(x => /sk-sr/.test(x)),
      sankey: vus.some(x => /Diagramme de flux/.test(x)), elements: styles.length,
      moyen: Math.round(styles.reduce((t, x) => t + x.length, 0) / Math.max(1, styles.length)), cadres: document.querySelectorAll('iframe').length - cadres };
  });
  A(png.page && png.xml === 1 && png.sankey && !png.dansImage, 'image PNG : sans la liste des valeurs (gardée dans la page) → ' + JSON.stringify(png));
  // Styles copiés dans l'image : seulement ceux qui diffèrent du navigateur ou du parent (avant : ~350 propriétés par élément,
  // ~12 800 caractères par élément ici, 75 Mo pour un tableau de 500 lignes) ; le cadre vide qui lit les valeurs par défaut est retiré.
  A(png.elements > 20 && png.moyen < 5000 && png.cadres === 0,
    'image PNG : styles allégés (' + png.moyen + ' caractères par élément en moyenne sur ' + png.elements + '), cadre de lecture retiré');
  // Clés composées (\u0001 dans data-sk-cle : heatmap, croisé, bulles par série, Sankey) : l'image reste du XML valide, donc un
  // PNG, pas le repli SVG (avant : SVG illisible pour tous les navigateurs, repli sur un fichier SVG qui ne s'ouvrait pas non plus)
  const cles = await p.evaluate(async () => {
    const noms = [], replis = [], xml = [], orig = HTMLAnchorElement.prototype.click, ser = XMLSerializer.prototype.serializeToString;
    HTMLAnchorElement.prototype.click = function () { if (/^Essai_/.test(this.download)) noms.push(this.download); else if (!this.download) orig.call(this); };
    XMLSerializer.prototype.serializeToString = function (n) { const x = ser.call(this, n); xml.push(x); return x; };
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d);
    const L = [{ a: 'x', b: 'y', v: 1 }, { a: 'x', b: 'z', v: 2 }, { a: 'w', b: 'y', v: 3 }];
    const types = [['heatmap', { dimension: { champ: 'a' }, colonnes: { champ: 'b' } }],
      ['croise', { dimension: { champ: 'a' }, colonnes: { champ: 'b' }, chaleur: true }], ['sankey', { source: { champ: 'a' }, cible: { champ: 'b' } }]];
    let avant = 0;
    try {
      for (const [type, c] of types) {
        StatsKit.bloc(d, L, Object.assign({ type, titre: 'Essai ' + type, mesure: { type: 'somme', champ: 'v' }, auClic: () => {},
          auRepli: n => replis.push(n) }, c)).exporterPng();
        for (let i = 0; i < 100 && noms.length + replis.length === avant; i++) await new Promise(r => setTimeout(r, 50));
        avant = noms.length + replis.length;
      }
    } finally { HTMLAnchorElement.prototype.click = orig; XMLSerializer.prototype.serializeToString = ser; d.remove(); }
    // cases et rubans cliquables : leur clé composée (\u0001) est bien dans le XML avant nettoyage
    // eslint-disable-next-line no-control-regex -- caractères de contrôle voulus
    return { noms, replis, cles: xml.filter(x => /data-sk-cle="[^"]*\u0001/.test(x)).length };
  });
  A(cles.noms.join() === 'Essai_heatmap.png,Essai_croise.png,Essai_sankey.png' && cles.replis.length === 0 && cles.cles >= 2,
    'image PNG : clés composées (heatmap, croisé, Sankey) retirées du XML de l’image : PNG et non repli SVG → ' + JSON.stringify(cles));

  await fin();
})();
