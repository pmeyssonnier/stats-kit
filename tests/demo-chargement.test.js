/*
 * tests/demo-chargement.test.js — démonstration de StatsKit : SheetJS chargé à la demande, thème du système, registre des types.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-chargement.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { ouvrirDemo } = require('./_demo');

(async () => {
  const { b, p, srv, fin } = await ouvrirDemo();
  // ── SheetJS chargé à la demande ; thème du système à la première visite ──
  {
    const cx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, colorScheme: 'dark' });
    const px = await cx.newPage(), reqs = [];
    px.on('request', r => { if (/xlsx\.full\.min\.js/.test(r.url())) reqs.push(r.url()); });
    await px.goto(srv.url + '/demo/index.html'); await px.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);
    const x0 = await px.evaluate(() => ({ xlsx: typeof window.XLSX,
      gabarit: /xlsx\.full\.min\.js\?v=[0-9a-f]{10}$/.test(document.getElementById('srcXlsx').content.querySelector('script').getAttribute('src')),
      theme: document.documentElement.getAttribute('data-theme'), presse: document.getElementById('btnTheme').getAttribute('aria-pressed') }));
    A(x0.xlsx === 'undefined' && reqs.length === 0 && x0.gabarit,
      'SheetJS non chargé à l’ouverture (adresse et empreinte gardées dans <template id="srcXlsx">) → ' + JSON.stringify(x0) + ' ' + reqs.length);
    A(x0.theme === 'dark' && x0.presse === 'true', 'thème : sans choix gardé, celui du système (sombre) → ' + JSON.stringify(x0));
    // Système qui passe en clair : suivi tant qu'aucun choix n'est gardé ; après un clic, le choix l'emporte
    await px.emulateMedia({ colorScheme: 'light' }); await px.waitForTimeout(100);
    const th1 = await px.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await px.click('#btnTheme'); await px.emulateMedia({ colorScheme: 'dark' }); await px.emulateMedia({ colorScheme: 'light' }); await px.waitForTimeout(100);
    const th2 = await px.evaluate(() => ({ t: document.documentElement.getAttribute('data-theme'),
      garde: JSON.parse(localStorage.getItem('statskit-demo.prefs') || '{}').theme }));
    A(th1 === 'light' && th2.t === 'dark' && th2.garde === 'dark',
      'thème : changement du système suivi en direct, puis le choix du bouton est gardé et prime → ' + JSON.stringify([th1, th2]));
    // Échec de chargement : message d'alerte, bouton réactivé ; nouvel essai réussi
    await px.route('**/xlsx.full.min.js*', r => r.abort());
    await px.click('#btnXlsx'); await px.waitForFunction(() => /impossible/.test(document.getElementById('message').textContent));
    const x1 = await px.evaluate(() => ({ msg: document.getElementById('message').textContent, actif: !document.getElementById('btnXlsx').disabled,
      xlsx: typeof window.XLSX }));
    await px.unroute('**/xlsx.full.min.js*');
    const [dx] = await Promise.all([px.waitForEvent('download'), px.click('#btnXlsx')]);
    const x2 = await px.evaluate(() => ({ msg: document.getElementById('message').textContent, xlsx: typeof window.XLSX,
      scripts: document.querySelectorAll('script[src*="xlsx.full.min.js"]').length }));
    A(/Export Excel impossible : module Excel non chargé/.test(x1.msg) && x1.actif && x1.xlsx === 'undefined',
      'SheetJS : échec de chargement → message clair, bouton réactivé → ' + JSON.stringify(x1));
    A(/\.xlsx$/.test(dx.suggestedFilename()) && /feuille « configuration »/.test(x2.msg) && x2.xlsx === 'object' && x2.scripts === 1,
      'SheetJS : nouvel essai → chargé une seule fois, export réussi → ' + JSON.stringify(x2));
    // Import d'un classeur dans une page neuve : chargement à la demande aussi
    const fx = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skxl-')), 'x.xlsx'); await dx.saveAs(fx);
    const py = await cx.newPage(); await py.goto(srv.url + '/demo/index.html');
      await py.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);
    const x3 = await py.evaluate(async b64 => { const avant = typeof window.XLSX, u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      await window.Demo.importer(new File([u], 'x.xlsx')); await new Promise(r => setTimeout(r, 600));
      return { avant, apres: typeof window.XLSX, nom: window.Demo.courant().nom, msg: document.getElementById('message').textContent }; },
        fs.readFileSync(fx).toString('base64'));
    A(x3.avant === 'undefined' && x3.apres === 'object' && /importé/.test(x3.nom) && /importées/.test(x3.msg),
      'SheetJS : import d’un classeur → chargé à la demande → ' + JSON.stringify(x3));
    await cx.close();
  }

  // ── Registre des types : la démo en dérive liste, libellés et champs du formulaire ──
  const rg = await p.evaluate(() => {
    const T = StatsKit.types, noms = Object.keys(T), champs = new Set(noms.flatMap(k => T[k].champs));
    const attr = [...document.querySelectorAll('[data-champ], [data-sans-champ]')].map(e => e.getAttribute('data-champ') || e.getAttribute('data-sans-champ'));
    // le KPI a son propre formulaire (#pFormKpi) : absent de la liste des graphiques, son champ « kpi » n'a pas de data-champ
    const graphes = noms.filter(k => k !== 'kpi');
    return { spec: DemoSpec.TYPES.join() === noms.join(),
      options: [...document.querySelectorAll('#fType option')].map(o => o.value + '=' + o.textContent)
        .join('|') === graphes.map(k => k + '=' + T[k].libelle).join('|'),
      inconnus: attr.filter(a => !champs.has(a)), sansChamp: [...champs].filter(c => c !== 'kpi' && !attr.includes(c)),
        anciens: document.querySelectorAll('[data-pour], [data-sauf]').length };
  });
  A(rg.spec && rg.options && !rg.inconnus.length && !rg.sansChamp.length && rg.anciens === 0,
    'registre : DemoSpec.TYPES et la liste des graphiques (tous les types sauf « kpi », qui a son formulaire) viennent de StatsKit.types ; chaque data-champ existe dans le registre et chaque champ du registre a son contrôle → ' + JSON.stringify(rg));

  // ── Jetons de design : la démo déclare rayons et espacements ; StatsKit reprend les rayons de la page (repli si absents) ──
  const jt = await p.evaluate(() => {
    const css = (el, p) => getComputedStyle(el).getPropertyValue(p).trim(), racine = document.documentElement;
    // StatsKit.indicateurs (rangée de KPI de la bibliothèque, gardée pour compatibilité) dans la page
    const boite = document.createElement('div'); document.body.appendChild(boite);
      StatsKit.indicateurs(boite, [{ a: 1 }], [{ libelle: 'Lignes', mesure: { type: 'compte' } }]);
    const kpi = boite.querySelector('.sk-kpi'), avant = getComputedStyle(kpi).borderTopLeftRadius;
    racine.style.setProperty('--rayon-l', '3px'); const suit = getComputedStyle(kpi).borderTopLeftRadius; racine.style.removeProperty('--rayon-l');
      boite.remove();
    const rayonTuile = c => getComputedStyle(document.querySelector('#grille .carte' + c)).borderTopLeftRadius;
    const memeRayon = rayonTuile('.carte-kpi') === rayonTuile(':not(.carte-kpi)');
    const nu = document.createElement('div'); nu.className = 'sk-bloc'; document.body.appendChild(nu);   // page sans jetons : valeurs de repli
    racine.style.setProperty('--rayon-s', 'initial'); const repli = css(nu, '--sk-rayon'); racine.style.removeProperty('--rayon-s'); nu.remove();
    return { rayons: ['--rayon-xs', '--rayon-s', '--rayon-m', '--rayon-l'].map(v => css(racine, v)).join(' '), esp: css(racine, '--esp-3'), avant,
      suit, repli, memeRayon };
  });
  A(jt.rayons === '4px 6px 8px 10px' && jt.esp === '8px' && jt.avant === '10px' && jt.suit === '3px' && jt.repli === '6px' && jt.memeRayon,
    'jetons : rayons et espacements de la démo ; un indicateur StatsKit suit --rayon-l de la page, et retombe sur 6 px sans jeton ; tuile KPI et graphique : même rayon → ' + JSON.stringify(jt));

  // Préférence abîmée : palette « constructor » / « toString » (héritées du prototype, pas des palettes) → ignorée, la page s'ouvre
  for (const nom of ['constructor', 'toString']) {
    const cx = await b.newContext({ viewport: { width: 1280, height: 900 } }), px = await cx.newPage(), e = [];
    px.on('pageerror', x => e.push(x.message));
    await cx.addInitScript(n => localStorage.setItem('statskit-demo.prefs', JSON.stringify({ palette: n })), nom);
    await px.goto(srv.url + '/demo/index.html'); await px.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0, null, { timeout: 5000 }).catch(() => {});
    const r = await px.evaluate(() => ({ cartes: document.querySelectorAll('#grille .carte').length, pal: document.getElementById('selPalette').value }));
    A(e.length === 0 && r.cartes > 0 && r.pal === '', 'palette « ' + nom + ' » gardée par erreur : ignorée, tuiles dessinées → ' + JSON.stringify(r) + ' ' + e.join(' | '));
    await cx.close();
  }

  await fin();
})();
