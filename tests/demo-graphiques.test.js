/*
 * tests/demo-graphiques.test.js — démonstration de StatsKit : graphiques dans la page : audit, légende cliquable, orientation, palettes, divergentes,
 * validation, CSV, tableau paginé.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-graphiques.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, importerCsv } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  await importerCsv(p);   // état de départ : le CSV de logements importé (jeu courant)
  // Audit : histogramme au pas trop fin, hauteur piégée, « Autres » des courbes, tuiles automatiques et série vide, carte en détail
  const au = await auditEval();
  async function auditEval() {
    return p.evaluate(() => {
      const mk = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d); return d; }, r = {};
      // 1. pas 1 sur 0 … 1 000 : message (aucun histogramme tronqué) ; pas conseillé → toutes les observations
      const mille = Array.from({ length: 1001 }, (_x, i) => ({ v: i }));
      let d = mk(); StatsKit.bloc(d, mille, { type: 'histogramme', titre: 'h', dimension: { champ: 'v', pas: 1 } });
      r.msg = (d.querySelector('.sk-erreur') || {}).textContent || ''; r.barres = d.querySelectorAll('.sk-axes rect').length; d.remove();
      d = mk(); const api = StatsKit.bloc(d, mille, { type: 'histogramme', titre: 'h', dimension: { champ: 'v', pas: 100 } });
      r.total = api.items.reduce((a, i) => a + i.valeur, 0); d.remove();
      // 2. hauteur texte (balisage) : ignorée, rien d'injecté ; nombre : appliqué
      d = mk(); StatsKit.bloc(d, mille.slice(0, 20),
        { type: 'lignes', titre: 'l', dimension: { champ: 'v' }, hauteur: '200"><g id="injecte" onmouseover="alert(1)' });
      const vb = d.querySelector('svg').getAttribute('viewBox');
      r.injecte = !!d.querySelector('#injecte, [onmouseover]'); r.vbTexte = vb; d.remove();
      d = mk(); StatsKit.bloc(d, mille.slice(0, 20), { type: 'lignes', titre: 'l', dimension: { champ: 'v' }, hauteur: 260 });
      r.vbNombre = d.querySelector('svg').getAttribute('viewBox'); d.remove();
      r.spec = DemoSpec.erreurs({ type: 'lignes', dimension: { champ: 'v' }, hauteur: '200"' }, ['v']).join(' ');
      // 3. « Autres » : même somme dans les barres empilées et la courbe
      const L = [{ m: 'jan', s: 'a', n: 10 }, { m: 'jan', s: 'b', n: 20 }, { m: 'jan', s: 'c', n: 50 }, { m: 'fev', s: 'a', n: 5 }];
      const ser = { champ: 's', valeurs: { a: {}, b: {} }, autres: { libelle: 'Autres' } }, mes = { type: 'somme', champ: 'n' };
      d = mk(); const be = StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 'b', dimension: { champ: 'm' }, series: ser, mesure: mes }).items; d.remove();
      d = mk(); const li = StatsKit.bloc(d, L, { type: 'lignes', titre: 'l', dimension: { champ: 'm' }, series: ser, mesure: mes }).items; d.remove();
      const autres = its => its.find(i => i.cle === 'jan').series.__autres__;
      r.autresBarres = autres(be); r.autresCourbe = autres(li);
      d = mk(); const ai = StatsKit.bloc(d, L, { type: 'aires', titre: 'a', dimension: { champ: 'm' }, series: ser, mesure: mes }).items; d.remove();
      r.autresAires = autres(ai); r.feva = li.find(i => i.cle === 'fev').series.b;
      // 4. tuiles automatiques : série vide → « Non renseigné », la barre et son détail comptent les mêmes lignes
      const csv = DemoIO.parserCsv('ville;sexe;type\nA;F;x\nA;;y\nA;M;z\nB;F;y\nC;M;x').lignes;
      const t = DemoAuto.proposer(csv).tuiles.find(x => x.type === 'barres-empilees' && x.dimension.champ === 'ville');
      d = mk(); const ba = StatsKit.bloc(d, csv, DemoSpec.versConfig(t));
      r.auto = { total: ba.items.reduce((a, i) => a + i.valeur, 0), A: ba.items.find(i => i.cle === 'A').valeur,
        autres: t.series.autres && t.series.autres.libelle };
      const barreA = d.querySelector('[data-sk-cle="A"]'); if (barreA) barreA.click();
      r.auto.detail = (d.querySelector('.sk-detail-tete b') || {}).parentNode ? d.querySelector('.sk-detail-tete span').textContent : '';
      d.remove();
      // 5. carte en détail : le nom du fond est converti comme pour une tuile
      const D = window.DemoDonnees.jeux.find(j => j.id === 'D').lignes.filter(x => x.annee === 2025);
      d = mk(); StatsKit.bloc(d, D, DemoSpec.versConfig({ type: 'barres', titre: 't', dimension: { champ: 'continent' },
        detail: { type: 'carte', titre: 'pays', dimension: { champ: 'iso3' }, mesure: { type: 'moyenne', champ: 'esperance_vie' }, fond: 'monde',
          cleFond: 'iso3' } }));
      d.querySelector('[data-sk-cle="Europe"]').click();
      r.carteDetail = d.querySelectorAll('.sk-detail path.sk-zone-ok').length;
        r.paysEurope = new Set(D.filter(x => x.continent === 'Europe').map(x => x.iso3)).size; d.remove();
      return r;
    });
  }
  A(/Pas de 1 trop fin.*1\s000 intervalles \(200 au plus\).*Pas conseillé : 100/.test(au.msg) && au.barres === 0 && au.total === 1001,
    'audit 1 — histogramme : pas trop fin → message et pas conseillé, aucune barre ; au pas conseillé, les 1 001 observations → '
      + JSON.stringify({ msg: au.msg, total: au.total }));
  A(!au.injecte && !/injecte|"/.test(au.vbTexte) && /^0 0 \d+ \d+$/.test(au.vbTexte) && / 260$/.test(au.vbNombre) && /hauteur/.test(au.spec),
    'audit 2 — hauteur : texte ignoré (rien d’injecté), nombre appliqué, refus à l’éditeur JSON → '
      + JSON.stringify({ vb: au.vbTexte, vbN: au.vbNombre, spec: au.spec }));
  A(au.autresBarres === 50 && au.autresCourbe === 50 && au.autresAires === 50 && au.feva === 0,
    'audit 3 — « Autres » : 50 dans les barres empilées, les courbes et les aires ; série sans ligne = valeur vide de la mesure → ' + JSON.stringify(au));
  A(au.auto.total === 5 && au.auto.A === 3 && au.auto.autres === 'Non renseigné' && /— 3/.test(au.auto.detail),
    'audit 4 — tuiles automatiques : série vide → « Non renseigné », barre A = 3 = son détail, total 5 → ' + JSON.stringify(au.auto));
  A(au.carteDetail === au.paysEurope && au.carteDetail > 30, 'audit 5 — carte en détail : fond converti, ' + au.carteDetail + ' pays d’Europe dessinés');

  // Prototype intégré : légende cliquable (filtre de séries), barres simples par série, empilement de part et d'autre de zéro,
  // barres + ligne par série, nuage filtré par la légende
  const proto = await p.evaluate(() => {
    const mk = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d); return d; }, r = {};
    const L = [{ c: 'a', s: 'X', n: 1 }, { c: 'a', s: 'Y', n: 2 }, { c: 'a', s: 'Z', n: 4 }, { c: 'b', s: 'X', n: 3 }, { c: 'b', s: 'Z', n: 1 }];
    const ser = { champ: 's', valeurs: { X: {}, Y: {}, Z: {} } }, mes = { type: 'somme', champ: 'n' };
    // 1. légende cliquable : X seul, puis X + Z, puis plus rien de choisi
    let d = mk(), api = StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 'e', dimension: { champ: 'c' }, series: ser, mesure: mes });
    const etat = () => ({ boutons: [...d.querySelectorAll('.sk-legende .sk-serie')].map(b => b.getAttribute('aria-pressed')).join(),
      filtree: !!d.querySelector('.sk-legende-filtree'), a: api.items.find(i => i.cle === 'a').valeur,
        segs: d.querySelectorAll('.sk-ligne .sk-barre').length });
    r.avant = etat();
    d.querySelector('[data-sk-serie="0"]').click(); r.x = etat(); r.focus = document.activeElement === d.querySelector('[data-sk-serie="0"]');
    d.querySelector('[data-sk-serie="2"]').click(); r.xz = etat();
    d.querySelector('[data-sk-serie="0"]').click(); d.querySelector('[data-sk-serie="2"]').click(); r.apres = etat();
    d.querySelector('[data-sk-serie="1"]').click(); api.maj(null, { titre: 'e2' }); r.maj = etat(); d.remove();
    // 2. barres simples avec séries : empilées par série ; moyenne refusée (les segments s'additionnent)
    d = mk(); const bs = StatsKit.bloc(d, L, { type: 'barres', titre: 'b', dimension: { champ: 'c' }, series: ser, mesure: mes });
    r.barresSeries = { legende: d.querySelectorAll('.sk-legende .sk-serie').length, a: bs.items.find(i => i.cle === 'a').series.Z }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'barres', titre: 'b', dimension: { champ: 'c' }, series: ser, mesure: { type: 'moyenne', champ: 'n' } });
    r.moyRefus = !!d.querySelector('.sk-erreur'); d.remove();
    r.compat = [StatsKit.compatible('barres', { type: 'moyenne', champ: 'n' }), StatsKit.compatible('barres', { type: 'moyenne', champ: 'n' }, [{}])];
    // 2b. barres en % avec série : chaque barre découpée par série (part du total), légende ; idem en colonnes
    const serC = { champ: 's', valeurs: { X: { couleur: '#123456' }, Y: { couleur: '#654321' }, Z: { couleur: '#abcdef' } } };
    d = mk(); StatsKit.bloc(d, L, { type: 'barres100', titre: 'p', dimension: { champ: 'c' }, series: serC, mesure: mes });
    const segs = [...d.querySelectorAll('.sk-ligne .sk-barre')];
    r.cent = { legende: d.querySelectorAll('.sk-legende .sk-serie').length, n: segs.length,
      larg: segs.slice(0, 3).map(x => Math.round(parseFloat(x.style.width))).join(), tip: segs[0] && segs[0].getAttribute('data-sk-tip') || '' }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'barres100', titre: 'p', orientation: 'verticale', dimension: { champ: 'c' }, series: serC, mesure: mes });
    r.centV = { legende: d.querySelectorAll('.sk-legende .sk-serie').length,
      rects: d.querySelectorAll('.sk-axes rect[fill="#123456"], .sk-axes rect[fill="#654321"], .sk-axes rect[fill="#abcdef"]').length }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'barres100', titre: 'p', dimension: { champ: 'c' }, mesure: mes });
    r.centSans = { legende: d.querySelectorAll('.sk-legende').length, n: d.querySelectorAll('.sk-ligne .sk-barre').length }; d.remove();
    // affichage : 'part' (défaut), 'nombre', 'nombre-part' — en barres et en colonnes ; valeur inconnue → la part
    const centTextes = (affichage, verticale) => {
      d = mk(); StatsKit.bloc(d, L, { type: 'barres100', titre: 'p', dimension: { champ: 'c' }, mesure: mes, affichage,
        orientation: verticale ? 'verticale' : undefined });
      const s = [...d.querySelectorAll(verticale ? '.sk-col-val' : '.sk-ligne .sk-val')].map(x => x.textContent).join('|'); d.remove(); return s;
    };
    r.centAff = [undefined, 'part', 'nombre', 'nombre-part', 'autre'].map(a => centTextes(a)).join(' / ')
      + ' // ' + [undefined, 'nombre', 'nombre-part'].map(a => centTextes(a, true)).join(' / ');
    // échelle des barres en % : 'total' (défaut), 'max', 'max-arrondi' (borne à la dizaine au-dessus, écrite sous les pistes) ;
    // colonne des valeurs de largeur commune, sans retour à la ligne
    const centEch = (echelle, affichage, larg0, data, extra) => {
      d = mk(); if (larg0) d.style.width = larg0 + 'px';
      StatsKit.bloc(d, data || L, Object.assign({ type: 'barres100', titre: 'p', dimension: { champ: 'c' }, mesure: mes, affichage: affichage || 'nombre-part', echelle }, extra));
      const larg = [...d.querySelectorAll('.sk-ligne .sk-barre')].map(x => Math.round(parseFloat(x.style.width))).join(),
        axe = [...d.querySelectorAll('.sk-axe-barres .sk-axe-piste span')].map(x => x.textContent).join('…'),
        v = [...d.querySelectorAll('.sk-ligne .sk-val')], n = d.querySelectorAll('.sk-ligne').length,
        pistes = [...d.querySelectorAll('.sk-ligne .sk-piste, .sk-axe-piste')].map(x => x.getBoundingClientRect()),
        egales = pistes.every(p => Math.abs(p.width - pistes[0].width) < 0.5 && Math.abs(p.right - pistes[0].right) < 0.5),
        uneLigne = v.every(x => x.getBoundingClientRect().height < 20), minP = Math.round(Math.min(...pistes.map(p => p.width)));
      const out = larg + ' ' + (axe || '-') + ' ' + (uneLigne ? '1ligne' : '2lignes') + ' ' + (egales ? 'pistes=' : 'pistes≠') + ' ' + n;
      d.remove(); return extra && extra.min ? minP : out;
    };
    r.centEch = [undefined, 'total', 'max', 'max-arrondi', 'autre'].map(e => centEch(e)).join(' / ');
    // affichage 'part' (« 4% » plus étroit que « 60% »), grands nombres, carte étroite : pistes égales, piste d'au moins 32 px
    const G = [{ c: 'a', n: 23456 }, { c: 'b', n: 1234 }, { c: 'c', n: 98765432 }];
    r.centLarg = [centEch('max-arrondi', 'part', 0, [{ c: 'a', n: 60 }, { c: 'b', n: 36 }, { c: 'c', n: 4 }]), centEch(undefined, 'nombre-part', 280, G)].join(' / ')
      + ' / min ' + centEch(undefined, 'nombre-part', 200, G, { min: 1 });
    d = mk(); StatsKit.bloc(d, [{ c: 'a', n: -36 }, { c: 'b', n: 1234 }], { type: 'barres', titre: 'p', dimension: { champ: 'c' }, mesure: mes });
    const pd = [...d.querySelectorAll('.sk-divergentes .sk-piste')].map(x => Math.round(x.getBoundingClientRect().width)); r.centDiv = pd.length + ' ' + (new Set(pd).size === 1); d.remove();
    r.borne = [0.4, 4, 5, 5.1, 36, 40, 40.2, 63.6, 99, 100].map(p => { d = mk();
      const lignes = [{ c: 'max', n: p * 10 }]; let reste = (100 - p) * 10; for (let i = 0; reste > 1e-6; i++) { const n = Math.min(reste, p * 10); lignes.push({ c: 'k' + i, n }); reste -= n; }
      StatsKit.bloc(d, lignes, { type: 'barres100', titre: 'p',
        dimension: { champ: 'c' }, mesure: mes, echelle: 'max-arrondi' });
      const b = d.querySelector('.sk-axe-piste span:last-child').textContent; d.remove(); return b; }).join();
    // 3. empilées avec négatifs : piles de part et d'autre de zéro (horizontal et vertical), sans message
    const N = [{ c: 'a', s: 'X', n: 5 }, { c: 'a', s: 'Y', n: -3 }, { c: 'b', s: 'X', n: -2 }, { c: 'b', s: 'Y', n: 4 }];
    const ser2 = { champ: 's', valeurs: { X: { couleur: '#111111' }, Y: { couleur: '#222222' } } };
    d = mk(); StatsKit.bloc(d, N, { type: 'barres-empilees', titre: 'n', dimension: { champ: 'c' }, series: ser2, mesure: mes });
    const zero = parseFloat(d.querySelector('.sk-zero').style.left),
      barres = [...d.querySelectorAll('.sk-divergentes .sk-ligne')[0].querySelectorAll('.sk-barre')];
    r.neg = { erreur: !!d.querySelector('.sk-erreur'), n: barres.length, gaucheY: parseFloat(barres[1].style.left) + parseFloat(barres[1].style.width), zero,
      droiteX: parseFloat(barres[0].style.left), couleurs: barres.map(b => b.style.background).join() }; d.remove();
    d = mk(); StatsKit.bloc(d, N, { type: 'barres-empilees', titre: 'n', orientation: 'verticale', dimension: { champ: 'c' }, series: ser2, mesure: mes });
    r.negV = { erreur: !!d.querySelector('.sk-erreur'), rects: d.querySelectorAll('.sk-axes rect[fill="#111111"], .sk-axes rect[fill="#222222"]')
      .length }; d.remove();
    // 4. barres + ligne par série : barres groupées, une courbe par série, infobulle par série
    d = mk(); const co = StatsKit.bloc(d, L,
      { type: 'combine', titre: 'c', dimension: { champ: 'c' }, series: ser, mesure: mes, mesureLigne: { type: 'compte' } });
    r.combine = { courbes: d.querySelectorAll('.sk-axes path[fill="none"]').length, note: (d.querySelector('.sk-note') || {}).textContent || '',
      bY: co.items.find(i => i.cle === 'b').series2.Y, tip: (d.querySelector('[data-sk-tip]') || { getAttribute: () => '' })
        .getAttribute('data-sk-tip') }; d.remove();
    // 5. nuage : la légende filtre les points d'une catégorie
    const P = Array.from({ length: 30 }, (_x, i) => ({ x: i, y: i % 7, g: ['u', 'v', 'w'][i % 3] }));
    d = mk(); StatsKit.bloc(d, P, { type: 'nuage', titre: 'n', x: { champ: 'x' }, y: { champ: 'y' }, dimension: { champ: 'g' } });
    const pts = () => d.querySelectorAll('.sk-axes circle').length;
    r.nuage = { avant: pts(), boutons: d.querySelectorAll('.sk-legende .sk-serie').length };
    d.querySelector('[data-sk-serie="1"]').click(); r.nuage.v = pts(); d.remove();
    return r;
  });
  A(proto.avant.boutons === 'false,false,false' && !proto.avant.filtree && proto.avant.a === 7 && proto.x.boutons === 'true,false,false'
    && proto.x.filtree && proto.x.a === 1 && proto.focus
    && proto.xz.boutons === 'true,false,true' && proto.xz.a === 5 && proto.apres.boutons === 'false,false,false' && proto.apres.a === 7
      && proto.maj.boutons === 'false,false,false',
    'légende cliquable : X seul (barre a = 1, focus gardé), X + Z (5), rien de choisi = tout (7) ; nouvelle configuration → sélection effacée → '
      + JSON.stringify(proto));
  A(proto.barresSeries.legende === 3 && proto.barresSeries.a === 4 && proto.moyRefus && proto.compat[0] === true && proto.compat[1] === false,
    'barres simples par série : empilées avec légende ; moyenne refusée avec des séries (compatible) → '
      + JSON.stringify({ b: proto.barresSeries, c: proto.compat }));
  A(proto.cent.legende === 3 && proto.cent.n === 5 && proto.cent.larg === '9,18,36' && /X/.test(proto.cent.tip) && proto.centV.legende === 3
    && proto.centV.rects === 5
    && proto.centSans.legende === 0 && proto.centSans.n === 2,
    'barres en % avec série : segments par série (part du total), légende, en barres et en colonnes ; sans série inchangé → '
      + JSON.stringify({ c: proto.cent, v: proto.centV, s: proto.centSans }));
  A(proto.centAff === '64%|36% / 64%|36% / 7|4 / 7 (64%)|4 (36%) / 64%|36% // 64 %|36 % / 7|4 / 7 (64 %)|4 (36 %)',
    'barres en % : affichage part (défaut) / nombre / nombre-part, en barres et en colonnes ; valeur inconnue → la part → ' + proto.centAff);
  A(proto.centEch === '64,36 - 1ligne pistes= 2 / 64,36 - 1ligne pistes= 2 / 100,57 - 1ligne pistes= 2 / 91,52 0%…70% 1ligne pistes= 2 / 64,36 - 1ligne pistes= 2'
    && /^100,60,7 0%…60% 1ligne pistes= 3 \/ \S+ - 1ligne pistes= 3 \/ min (\d+)$/.test(proto.centLarg) && +proto.centLarg.split('min ')[1] >= 32 && proto.centDiv === '2 true'
    && proto.borne === '5%,5%,5%,10%,40%,40%,50%,70%,100%,100%',
    'barres en % : échelle total (défaut) / max / max-arrondi (borne 70 % écrite sous les pistes) / valeur inconnue ; colonne des valeurs commune, sur une ligne (part, grands nombres, carte étroite : piste ≥ 32 px ; divergentes) → '
      + proto.centEch + ' ; ' + proto.centLarg + ' ; divergentes ' + proto.centDiv + ' ; bornes ' + proto.borne);
  A(!proto.neg.erreur && proto.neg.n === 2 && Math.abs(proto.neg.gaucheY - proto.neg.zero) < 0.2
    && Math.abs(proto.neg.droiteX - proto.neg.zero) < 0.2 && /rgb\(17, 17, 17\).*rgb\(34, 34, 34\)/.test(proto.neg.couleurs)
    && !proto.negV.erreur && proto.negV.rects === 4,
    'empilées avec négatifs : chaque série de son côté de zéro, dans sa couleur (horizontal et vertical), sans message → '
      + JSON.stringify({ h: proto.neg, v: proto.negV }));
  A(proto.combine.courbes === 3 && /mesure|somme/.test(proto.combine.note) && proto.combine.bY === null && /\nX : .* \/ /.test(proto.combine.tip),
    'barres + ligne par série : une courbe par série, série absente = pas de point, infobulle par série → ' + JSON.stringify(proto.combine));
  A(proto.nuage.avant === 30 && proto.nuage.boutons === 3 && proto.nuage.v === 10,
    'nuage : la légende filtre les points d’une catégorie (30 → 10) → ' + JSON.stringify(proto.nuage));

  // Orientation : barres verticales (SVG à axes, une colonne par catégorie) ; histogramme vertical par défaut, barres jointives,
  // intervalles automatiques tous affichés, axe gradué aux bornes ; histogramme horizontal ; moyenne refusée
  const ori = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d);
    const L = [{ c: 'a', n: 3 }, { c: 'b', n: 8 }, { c: 'b', n: 21 }, { c: 'c', n: 49 }, { c: 'a', n: 50 }, { c: 'c', n: 9 }];
    const r = {};
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'c' } });
    r.hDefaut = d.querySelectorAll('.sk-ligne').length === 3 && !d.querySelector('.sk-axes');
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'c' }, orientation: 'verticale',
      detail: { type: 'barres', dimension: { champ: 'n' } } });
    const rects = [...d.querySelectorAll('.sk-axes rect:not(.sk-bande)')];
    r.v = { cols: rects.length, bandes: d.querySelectorAll('.sk-bande.sk-clic').length, aria: d.querySelector('.sk-axes').getAttribute('aria-label'),
      separees: rects.length === 3 && +rects[1].getAttribute('x') > +rects[0].getAttribute('x') + +rects[0].getAttribute('width') };
    d.querySelector('.sk-bande.sk-clic').dispatchEvent(new MouseEvent('click', { bubbles: true })); r.v.detail = !!d.querySelector('.sk-detail .sk-ligne');
    // Barres empilées verticales : un segment par série et par catégorie, posés l'un sur l'autre, légende, total au-dessus
    const SE = { champ: 's', valeurs: { x: { libelle: 'X' }, y: { libelle: 'Y' } } };
    const LS = [{ c: 'a', s: 'x' }, { c: 'a', s: 'y' }, { c: 'a', s: 'y' }, { c: 'b', s: 'x' }];
    StatsKit.bloc(d, LS, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE, orientation: 'verticale' });
    const seg = [...d.querySelectorAll('.sk-axes rect:not(.sk-bande)')].map(x => ({ x: +x.getAttribute('x'), y: +x.getAttribute('y'),
      h: +x.getAttribute('height') }));
    r.emp = { segs: seg.length, legende: d.querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie').length,
      empiles: Math.abs(seg[0].y - (seg[1].y + seg[1].h)) < 0.2 && seg[0].x === seg[1].x,
      double: Math.abs(seg[1].h - 2 * seg[0].h) < 0.5, totaux: [...d.querySelectorAll('.sk-col-val')].map(t => t.textContent).join(' '),
      tip: d.querySelector('.sk-bande').getAttribute('data-sk-tip') };
    StatsKit.bloc(d, LS, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE });
    r.emp.horizontal = d.querySelectorAll('.sk-ligne').length === 2 && !d.querySelector('.sk-axes');
    // Barres empilées 100 % : chaque barre vaut 100 % (a : X 1/3, Y 2/3 ; b : X 100 %), horizontales puis verticales
    StatsKit.bloc(d, LS, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' }, series: SE });
    const l100 = [...d.querySelectorAll('.sk-ligne')];
    r.c100 = { lignes: l100.length, largeurs: l100.map(l => [...l.querySelectorAll('.sk-barre')].map(b => b.style.width).join('+')).join(' | '),
      tip: l100[0].getAttribute('data-sk-tip'), seg: l100[0].querySelector('.sk-barre').getAttribute('data-sk-tip'),
        legende: d.querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie').length };
    StatsKit.bloc(d, LS, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' }, series: SE, orientation: 'verticale' });
    const v100 = [...d.querySelectorAll('.sk-axes rect:not(.sk-bande)')].map(x => +x.getAttribute('height'));
    r.c100.v = { segs: v100.length, pleines: Math.abs(v100[0] + v100[1] - v100[2]) < 0.5,
      axe: [...d.querySelectorAll('.sk-axe-txt')].map(t => t.textContent).filter(t => /%$/.test(t)).pop(),
      textes: [...d.querySelectorAll('.sk-seg-txt')].map(t => t.textContent).join(' ') };
    StatsKit.bloc(d, LS, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' }, series: SE, mesure: { type: 'moyenne', champ: 'n' } });
    r.c100.moy = !!d.querySelector('.sk-erreur');
    // texte d'un segment (horizontal) : affiché en entier ou pas du tout, selon la largeur de la tuile (sans redessin)
    const avant = d.style.width, LT = [['X', 54], ['Y', 13], ['Z', 15], ['W', 18]].flatMap(([s, n]) => Array.from({ length: n }, () => ({ c: 'a', s })));
    StatsKit.bloc(d, LT, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' },
      series: { champ: 's', valeurs: { X: { libelle: 'X' }, Y: { libelle: 'Y' }, Z: { libelle: 'Z' }, W: { libelle: 'W' } } } });
    const textes100 = px => { d.style.width = px + 'px';
      return [...d.querySelectorAll('.sk-seg100')].map(b => { const t = b.querySelector('span').getBoundingClientRect(), s = b.getBoundingClientRect();
        if (t.top >= s.bottom) return '-';
        return t.top >= s.top - .5 && t.bottom <= s.bottom + .5 && t.left >= s.left - .5 && t.right <= s.right + .5 ? b.textContent : 'coupé'; }).join(' '); };
    r.c100.large = textes100(600); r.c100.etroit = textes100(260); d.style.width = avant;
    StatsKit.bloc(d, L, { type: 'histogramme', titre: 't', dimension: { champ: 'n' } });
    const hr = [...d.querySelectorAll('.sk-axes rect.sk-col-contigu')];
    r.h = { aria: d.querySelector('.sk-axes').getAttribute('aria-label'), n: hr.length,
      jointives: hr.every((x, i) => !i || Math.abs(+x.getAttribute('x') - (+hr[i - 1].getAttribute('x') + +hr[i - 1].getAttribute('width'))) < 0.2),
      axe: [...d.querySelectorAll('.sk-axes text.sk-axe-txt:not(.sk-col-val)')].map(t => t.textContent).filter(t => /^\d/.test(t)).slice(-3).join(' '),
      tips: [...d.querySelectorAll('.sk-bande')].map(b => b.getAttribute('data-sk-tip').split(' :')[0]).join(' ') };
    StatsKit.bloc(d, L, { type: 'histogramme', titre: 't', dimension: { champ: 'n', pas: 25 }, orientation: 'horizontale' });
    r.hh = [...d.querySelectorAll('.sk-contigu .sk-ligne .sk-lbl')].map(x => x.textContent).join(' ');
    StatsKit.bloc(d, L, { type: 'histogramme', titre: 't', dimension: { champ: 'n' }, mesure: { type: 'moyenne', champ: 'n' } });
    r.moy = !!d.querySelector('.sk-erreur');
    d.remove(); return r;
  });
  A(ori.hDefaut && ori.v.cols === 3 && ori.v.separees && ori.v.bandes === 3 && ori.v.aria === 'Barres verticales' && ori.v.detail,
    'barres : horizontales par défaut ; orientation « verticale » → 3 colonnes séparées, cliquables (détail ouvert) → ' + JSON.stringify(ori.v));
  A(ori.h.aria === 'Histogramme' && ori.h.n >= 3 && ori.h.jointives && /50$/.test(ori.h.axe) && /^\[0 ; /.test(ori.h.tips) && /\]$/.test(ori.h.tips),
    'histogramme : vertical par défaut, barres jointives, intervalles [a ; b[ … [a ; b], axe gradué aux bornes → ' + JSON.stringify(ori.h));
  A(ori.emp.segs === 3 && ori.emp.legende === 2 && ori.emp.empiles && ori.emp.double && ori.emp.totaux === '3 1' && /X 1 \/ Y 2/.test(ori.emp.tip)
    && ori.emp.horizontal,
    'barres empilées : horizontales par défaut ; verticales → segments posés l’un sur l’autre (X 1, Y 2), légende, total au-dessus → '
      + JSON.stringify(ori.emp));
  A(ori.c100.lignes === 2 && ori.c100.largeurs === '33.33%+66.67% | 100%' && /X 33,3 % \(1\) \/ Y 66,7 % \(2\)/.test(ori.c100.tip)
    && /X : 33,3 % \(1 sur 3\)/.test(ori.c100.seg)
    && ori.c100.legende === 2 && ori.c100.v.segs === 3 && ori.c100.v.pleines && ori.c100.v.axe === '100 %' && ori.c100.v.textes === '33 % 67 % 100 %'
      && ori.c100.moy,
    'barres empilées 100 % : chaque barre = 100 % (horizontale et verticale), parts dans l’infobulle et les segments, moyenne refusée → '
      + JSON.stringify(ori.c100));
  A(ori.c100.large === '54 % 13 % 15 % 18 %' && !/coupé/.test(ori.c100.etroit) && /^54 % -/.test(ori.c100.etroit),
    'barres empilées 100 % : texte d\'un segment entier ou masqué, jamais coupé (' + ori.c100.large + ' | ' + ori.c100.etroit + ')');
  A(ori.hh === '[0 ; 25[ [25 ; 50]' && ori.moy, 'histogramme horizontal au pas imposé (2 intervalles) ; moyenne → message → ' + ori.hh);

  // Palettes : nom (PALETTES) ou liste ; sans imposerPalette, les couleurs écrites gardent la main ; avec, la palette remplace tout
  // (séries, catégories, couleur unique, détail compris)
  const pal = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '420px'; document.body.appendChild(d);
    const L = [{ c: 'a', s: 'x' }, { c: 'b', s: 'y' }, { c: 'b', s: 'x' }];
    const SE = { champ: 's', valeurs: { x: { libelle: 'X', couleur: '#123456' }, y: { libelle: 'Y', couleur: '#654321' } } };
    const fonds = () => [...d.querySelectorAll('.sk-barre, .sk-legende i')].map(e => getComputedStyle(e).backgroundColor);
    const r = {};
    StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE, palette: 'daltonisme' });
    r.garde = fonds().includes('rgb(18, 52, 86)');
    StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE, palette: 'daltonisme', imposerPalette: true });
    r.impose = fonds(); 
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'c', couleurs: { a: '#123456' } }, couleur: '#654321',
      palette: ['#ff0000'], imposerPalette: true,
      detail: { type: 'donut', dimension: { champ: 's' } } });
    r.liste = fonds();
    d.querySelector('.sk-ligne.sk-clic').click();
    r.detail = [...d.querySelectorAll('.sk-detail circle')].map(c => c.getAttribute('stroke'));
    StatsKit.bloc(d, L, { type: 'donut', titre: 't', dimension: { champ: 'c' }, palette: 'nom-inconnu' });
    r.inconnue = [...d.querySelectorAll('circle')].map(c => c.getAttribute('stroke'))[0];
    r.noms = Object.keys(StatsKit.PALETTES).length;
    d.remove(); return r;
  });
  A(pal.garde && pal.impose.every(c => c !== 'rgb(18, 52, 86)' && c !== 'rgb(101, 67, 33)') && pal.impose.includes('rgb(0, 114, 178)')
    && pal.impose.includes('rgb(230, 159, 0)')
    && pal.liste.every(c => c === 'rgb(255, 0, 0)') && pal.detail.length === 2 && pal.detail.every(c => c === '#ff0000')
      && pal.inconnue === '#1a237e' && pal.noms >= 10,
    'palettes : couleurs écrites gardées par défaut ; imposerPalette → séries, catégories, couleur unique et détail en couleurs de la palette ; nom inconnu → palette par défaut → ' + JSON.stringify(pal));

  // Barres divergentes : valeurs négatives de part et d'autre d'un axe zéro ; anneau avec négatifs refusé
  const div = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '400px'; document.body.appendChild(d);
    const L = [{ r: 'A', v: 300 }, { r: 'B', v: -100 }, { r: 'C', v: 50 }];
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'r' }, mesure: { type: 'somme', champ: 'v' } });
    const zero = d.querySelector('.sk-zero'), lignes = [...d.querySelectorAll('.sk-ligne')];
    const pos = (l) => { const b = l.querySelector('.sk-barre').getBoundingClientRect(), z = l.querySelector('.sk-zero').getBoundingClientRect();
      return [Math.round(b.left - z.left), Math.round(b.right - z.left)]; };
    const r = { zero: zero && zero.style.left, n: lignes.length, neg: lignes.filter(l => l.classList.contains('sk-neg')).length,
      A: pos(lignes[0]), B: pos(lignes.find(l => l.classList.contains('sk-neg'))), tip: lignes[0].getAttribute('data-sk-tip') };
    StatsKit.bloc(d, L, { type: 'donut', titre: 't', dimension: { champ: 'r' }, mesure: { type: 'somme', champ: 'v' } });
    r.donut = (d.querySelector('.sk-erreur') || {}).textContent || ''; d.remove(); return r;
  });
  A(parseFloat(div.zero) === 25 && div.n === 3 && div.neg === 1 && div.A[0] >= -1 && div.A[1] > 0 && div.B[1] <= 1 && div.B[0] < 0 && !/%/.test(div.tip),
    'barres divergentes : axe à 25 % (−100 … 300), positif à droite, négatif à gauche, pas de % dans l’infobulle → ' + JSON.stringify(div));
  A(/négatives/.test(div.donut), 'anneau avec valeurs négatives → message au lieu du dessin');
  // Compte « une fois par ménage » : anneau accepté si chaque ménage est dans une seule part, refusé sinon
  const dd = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    const L = [{ hh: 1, taille: 2, nat: 'BE' }, { hh: 1, taille: 2, nat: 'FR' }, { hh: 2, taille: 1, nat: 'BE' }];
    const cfg = (champ) => ({ type: 'donut', titre: 't', dimension: { champ }, mesure: { type: 'compte', distinct: 'hh' } });
    StatsKit.bloc(d, L, cfg('taille')); const r = { taille: !!d.querySelector('svg') && !d.querySelector('.sk-erreur') };
    StatsKit.bloc(d, L, cfg('nat')); r.nat = (d.querySelector('.sk-erreur') || {}).textContent || ''; d.remove(); return r;
  });
  A(dd.taille && /1 valeur\(s\) de « hh » figurent dans plusieurs catégories/.test(dd.nat),
    'ménages comptés une fois : anneau par taille dessiné, anneau par nationalité refusé (ménage 1 dans BE et FR) → ' + dd.nat);
  // Valeur absente « — » (pas 0) ; Sankey avec une moyenne → message (la mesure n'est pas ignorée)
  const va = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    const L = [{ g: 'x', v: 5, h: 'a' }, { g: 'y', v: '', h: 'b' }, { g: 'z', v: -2, h: 'a' }];
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'g' }, mesure: { type: 'moyenne', champ: 'v' }, format: n => n + ' €' });
    const lig = [...d.querySelectorAll('.sk-ligne')].map(l => l.querySelector('.sk-lbl').textContent + '=' + l.querySelector('.sk-val').textContent
      + (l.querySelector('.sk-barre') ? '' : '(sans barre)'));
    StatsKit.bloc(d, L, { type: 'sankey', titre: 't', niveaux: [{ champ: 'g' }, { champ: 'h' }], mesure: { type: 'moyenne', champ: 'v' } });
    const r = { lig, sankey: (d.querySelector('.sk-erreur') || {}).textContent || '' }; d.remove(); return r;
  });
  A(va.lig.join(' ') === 'x=5 € z=-2 € y=—(sans barre)', 'valeur absente : « — » sans barre (même avec un format euros), jamais « 0 » → ' + va.lig.join(' '));
  A(/impossible dans un Sankey/.test(va.sankey), 'Sankey + moyenne : message (la mesure n’est pas ignorée) → ' + va.sankey);

  // Colonnes citées : elles doivent exister dans le jeu ; format = propriété propre ; codes à zéro de tête et numéros ≠ nombres
  const val2 = await p.evaluate(() => {
    const cols = ['ville', 'loyer'];
    return { t: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'vile' }, mesure: { type: 'moyenne', champ: 'loyer' },
      infobulle: [{ type: 'somme', champ: 'surfce' }] }, cols),
      k: DemoSpec.erreurs({ type: 'kpi', titre: 'x', mesure: { type: 'somme', champ: 'prix' } }, cols)
        .concat(DemoSpec.erreurs({ type: 'kpi', titre: 'x', mesures: [{ libelle: 'y', mesure: { type: 'max', champ: 'prx' } }] }, cols)),
      sansCols: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'vile' } }).length,
      fmt: ['toString', 'constructor', '__proto__'].map(f => DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'ville' }, format: f }, cols).length),
      conf: typeof DemoSpec.versConfig({ type: 'barres', dimension: { champ: 'ville' }, format: 'constructor' }).format,
      lib: DemoSpec.versConfig({ type: 'barres', dimension: { champ: 'ville', libelles: { a: 'A' } } }).dimension.libelle('constructor'),
      genres: DemoAuto.colonnes(Array.from({ length: 40 }, (_, i) => ({ tel: '04' + (70000000 + i * 7919), dossier: 1000 + i, age: 20 + i % 30 })))
        .map(c => c.nom + ':' + c.genre).join(' ') };
  });
  A(val2.t.length === 2 && val2.t.every(e => /absente du jeu/.test(e)) && /« vile »/.test(val2.t[0]) && /« surfce »/.test(val2.t[1])
    && /« prix »/.test(val2.k[0]) && /« prx »/.test(val2.k[1]) && val2.k.length === 2 && val2.sansCols === 0,
    'validation : colonne absente du jeu signalée (dimension, infobulle, KPI, indicateur d’un KPI multiple) ; sans liste de colonnes, pas de contrôle → ' + val2.t.concat(val2.k).join(' | '));
  A(val2.fmt.join() === '1,1,1' && val2.conf === 'undefined' && val2.lib === 'constructor',
    'formats et libellés : propriétés propres seulement (« toString », « constructor », « __proto__ » refusés)');
  A(val2.genres === 'tel:identifiant dossier:identifiant age:nombre',
    'analyse des colonnes : téléphones à zéro de tête et numéros de dossier = identifiants, âge = nombre → ' + val2.genres);

  // Validation JSON : toutes les erreurs, en phrases
  const errJson = await p.evaluate(() => DemoSpec.erreurs({ type: 'donut',
    dimension: { champ: 'x', classes: [[0, 10], [20, 5]], couleurs: { a: 'pas une couleur!' } },
    mesure: { type: 'moyenne', champ: 'y' }, format: 'dollars' }));
  A(errJson.length === 4 && errJson.some(e => /tranche 2/.test(e)) && errJson.some(e => /couleur illisible/.test(e))
    && errJson.some(e => /incompatible/.test(e)) && errJson.some(e => /Format inconnu/.test(e)),
    'validation JSON : 4 erreurs listées (tranche, couleur, mesure incompatible, format) → ' + errJson.join(' | '));
  A(await p.evaluate(() => DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'x' }, detail: { type: 'treemap', dimension: {} } })
    .some(e => /^Détail — Dimension/.test(e))),
    'validation JSON : le détail est vérifié comme une tuile');
  const cls = await p.evaluate(() => JSON.stringify(DemoAuto.classesNombre(0, 1.3)));
  A(cls === '[[0,0.5,"0 – 0,5"],[0.5,1,"0,5 – 1"],[1,null,"1 et +"]]',
    'tranches automatiques décimales : bornes exactes (pas de 0,30000000000000004) → ' + cls);
  const val = await p.evaluate(() => { const r = DemoIO.parserCsv('a;b;c;d\n1.234,5;0470 12 34;12abc;-3'); return r.lignes[0]; });
  A(val.a === 1234.5 && val.b === '0470 12 34' && val.c === '12abc' && val.d === -3,
    'import CSV : lecture des nombres de StatsKit (« 1.234,5 », « 12abc » texte), zéro de tête gardé en texte → ' + JSON.stringify(val));

  // CSV : séparateur détecté hors guillemets (« ; » dans un champ entre guillemets, colonnes séparées par « , »)
  const sep = await p.evaluate(() => { const r = DemoIO.parserCsv('"a;b;c;d",x,y\n"1;2",3,4\n"5;6",7,8');
    return { cols: r.colonnes, v: r.lignes[0]['a;b;c;d'] }; });
  A(sep.cols.join('|') === 'a;b;c;d|x|y' && sep.v === '1;2', 'import CSV : « ; » entre guillemets ignoré pour choisir le séparateur → ' + sep.cols.join(' | '));

  // Plus de bouton d'export CSV : un seul « Exporter » (classeur Excel, réimportable)
  A(await p.evaluate(() => !document.getElementById('btnCsv') && /Exporter/.test(document.getElementById('btnXlsx').textContent)),
    'un seul bouton « Exporter » (Excel), pas de bouton CSV');

  // Tableau paginé (500 lignes par page) : jamais tout le jeu d'un coup
  await p.evaluate(() => {
    const l = Array.from({ length: 1203 }, (_, i) => 'r' + i + ';' + (i % 7)).join('\n');
    const f = new File(['id;g\n' + l], 'grand.csv', { type: 'text/csv' }); const dt = new DataTransfer(); dt.items.add(f);
    const inp = document.getElementById('fichier'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForFunction(() => /1\D?203 lignes/.test(document.getElementById('resume').textContent));
  // ── StatsKit : type « kpi » (registre) — un chiffre, un par valeur (top N), plusieurs mesures ; détail au clic, ⬇ PNG, échappement ──
  const kp = await p.evaluate(() => {
    const L = [{ r: 'N', v: 10, s: 'M' }, { r: 'N', v: 30, s: 'F' }, { r: 'S', v: 5, s: 'F' }, { r: 'E', v: 1, s: 'M' }, { r: 'O', v: 7, s: 'F' }];
    const mk = () => { const d = document.createElement('div'); document.body.appendChild(d); return d; },
      txt = d => [...d.querySelectorAll('.sk-kpi-item')].map(i => i.textContent);
    let d = mk(); let b = StatsKit.bloc(d, L,
      { type: 'kpi', titre: 'Total', mesure: { type: 'somme', champ: 'v' }, suffixe: ' €', couleur: '#c62828', info: 'Somme des ventes' });
    const un = { items: txt(d), png: !!d.querySelector('.sk-png'), titre: d.querySelector('.sk-titre').textContent,
      lisere: d.querySelector('.sk-kpi-bloc').getAttribute('style'),
      tip: d.querySelector('.sk-kpi-item').getAttribute('data-sk-tip'), clic: !!d.querySelector('.sk-clic'), n: b.items.length }; d.remove();
    d = mk(); b = StatsKit.bloc(d, L,
      { type: 'kpi', titre: 'Par région', mesure: { type: 'somme', champ: 'v' }, dimension: { champ: 'r', top: 2, autres: false },
        detail: { type: 'barres', dimension: { champ: 's' } } });
    const par = { items: txt(d), clic: d.querySelectorAll('.sk-kpi-item.sk-clic').length };
    b.ouvrirDetail('N'); par.detail = d.querySelectorAll('.sk-detail .sk-ligne').length;
      par.actif = (d.querySelector('.sk-kpi-item.sk-actif') || {}).textContent; d.remove();
    d = mk(); StatsKit.bloc(d, L,
      { type: 'kpi', titre: 'Plusieurs',
        mesures: [{ libelle: 'Min', mesure: { type: 'min', champ: 'v' } },
          { libelle: '% F', mesure: { type: 'part', champ: 's', valeur: 'F' }, suffixe: ' %', decimales: 0, couleur: '#00897b' },
      { libelle: '<b>x</b>', mesure: { type: 'max', champ: 'v' }, format: n => n + ' pts' }] });
    const multi = { items: txt(d), couleur: d.querySelectorAll('.sk-kpi-val')[1].style.color, html: !d.querySelector('.sk-kpi-lbl b') }; d.remove();
    d = mk(); StatsKit.bloc(d, [], { type: 'kpi', titre: 'Vide', mesure: { type: 'moyenne', champ: 'v' } }); const vide = txt(d); d.remove();
    return { un, par, multi, vide, reg: StatsKit.types.kpi.famille };
  });
  A(kp.reg === 'chiffres' && kp.un.items.join() === '53 €' && kp.un.png && kp.un.titre === 'Total' && /--sk-kpi:#c62828/.test(kp.un.lisere)
    && kp.un.tip === 'Somme des ventes' && !kp.un.clic && kp.un.n === 1,
    'StatsKit kpi : un chiffre (somme + suffixe), titre, ⬇ PNG, liseré de la couleur, info au survol, pas cliquable sans détail → ' + JSON.stringify(kp.un));
  A(kp.par.items.join(' | ') === '40N | 7O' && kp.par.clic === 2 && kp.par.detail === 2 && kp.par.actif === '40N',
    'StatsKit kpi + dimension (top 2, sans « Autres ») : un chiffre par valeur, cliquable → détail sur ses lignes, chiffre marqué actif → '
      + JSON.stringify(kp.par));
  A(kp.multi.items.join(' | ') === '1Min | 60 %% F | 30 pts<b>x</b>' && /rgb\(0, 137, 123\)/.test(kp.multi.couleur) && kp.multi.html && kp.vide.join() === '—',
    'StatsKit kpi à plusieurs mesures : chacune son libellé, son format (décimales, suffixe, fonction) et sa couleur ; libellés échappés ; sans ligne → « — » → ' + JSON.stringify(kp.multi));

  // ── StatsKit 0.11 : texte sous le chiffre (sousTexte), mini-courbe (tendance), courbe cumulée (cumul) ──
  const tc = await p.evaluate(() => {
    const L = [{ j: '2026-01-03', v: 2, s: 'A' }, { j: '2026-01-01', v: 1, s: 'A' }, { j: '2026-01-02', v: 4, s: 'B' }, { j: '2026-01-03', v: 3, s: 'B' }];
    const mk = () => { const d = document.createElement('div'); d.style.width = '240px'; document.body.appendChild(d); return d; };
    let d = mk();
    StatsKit.bloc(d, L, { type: 'kpi', titre: 'Total', mesure: { type: 'somme', champ: 'v' }, couleur: '#00838f',
      sousTexte: (n, ls) => 'sur ' + ls.length + ' lignes <b>', tendance: { dimension: { champ: 'j' } } });
    const pl = d.querySelector('.sk-tendance .sk-tendance-ligne'), svg = d.querySelector('svg.sk-tendance');
    const kpi = { sous: d.querySelector('.sk-kpi-sous').textContent, html: !d.querySelector('.sk-kpi-sous b'),
      pts: pl ? pl.getAttribute('points').split(' ').length : 0, aria: svg && svg.getAttribute('aria-label'),
      couleur: svg && svg.style.getPropertyValue('--sk-tendance'), h: svg && Math.round(svg.getBoundingClientRect().height) };
    d.remove();
    d = mk();   // tendance cumulée sur des lignes propres (événements), mesure propre ; sousTexte fixe
    StatsKit.bloc(d, L, { type: 'kpi', titre: 'n', sousTexte: 'texte fixe',
      tendance: { lignes: [{ j: 'b' }, { j: 'a' }, { j: 'b' }], dimension: { champ: 'j' }, cumul: true } });
    const ptsC = d.querySelector('.sk-tendance-ligne').getAttribute('points').split(' ').map(x => +x.split(',')[1]);
    const cumulKpi = { sous: d.querySelector('.sk-kpi-sous').textContent, monte: ptsC[1] < ptsC[0], aria: d.querySelector('svg.sk-tendance').getAttribute('aria-label') };
    d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'sans', mesure: { type: 'compte' } });
    const sans = { sous: !!d.querySelector('.sk-kpi-sous'), tend: !!d.querySelector('.sk-tendance') }; d.remove();
    // tendance avec une mesure non additive en cumul : pas de courbe (pas d'erreur)
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'm', mesure: { type: 'moyenne', champ: 'v' }, tendance: { dimension: { champ: 'j' }, cumul: true } });
    const nonAdd = !d.querySelector('.sk-tendance'); d.remove();
    // indicateurs() : sousTexte et tendance aussi
    d = mk(); StatsKit.indicateurs(d, L, [{ libelle: 'Somme', mesure: { type: 'somme', champ: 'v' }, sousTexte: 'net ≈ 7', tendance: { dimension: { champ: 'j' } } }]);
    const ind = { sous: d.querySelector('.sk-kpi-sous').textContent, tend: !!d.querySelector('.sk-tendance') }; d.remove();
    // courbe cumulée : somme courante dans l'ordre de l'axe, par série ; incrément gardé ; moyenne refusée
    d = mk(); const cu = StatsKit.bloc(d, L, { type: 'lignes', titre: 'c', dimension: { champ: 'j' }, mesure: { type: 'somme', champ: 'v' }, cumul: true }).items;
    d.remove();
    d = mk(); const cs = StatsKit.bloc(d, L, { type: 'aires', titre: 'c', dimension: { champ: 'j' }, mesure: { type: 'somme', champ: 'v' }, cumul: true,
      series: { champ: 's', valeurs: { A: { libelle: 'A' }, B: { libelle: 'B' } } } }).items; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'lignes', titre: 'c', dimension: { champ: 'j' }, mesure: { type: 'moyenne', champ: 'v' }, cumul: true });
    const refus = (d.querySelector('.sk-erreur') || {}).textContent || ''; d.remove();
    return { kpi, cumulKpi, sans, nonAdd, ind, cu: cu.map(i => i.valeur + '/' + i.increment).join(' '),
      cs: cs.map(i => i.series.A + ',' + i.series.B).join(' '), refus, version: StatsKit.version };
  });
  A(tc.kpi.sous === 'sur 4 lignes <b>' && tc.kpi.html, 'kpi sousTexte (fonction de la valeur et des lignes) : visible sous le chiffre, échappé → ' + tc.kpi.sous);
  A(tc.kpi.pts === 3 && /^Évolution : 1 \(2026-01-01\) → 5 \(2026-01-03\)$/.test(tc.kpi.aria) && tc.kpi.couleur === '#00838f' && tc.kpi.h === 30,
    'kpi tendance : un point par jour (ordre des clés), couleur du KPI, 30 px, résumé pour les lecteurs d\'écran → ' + JSON.stringify(tc.kpi));
  A(tc.cumulKpi.sous === 'texte fixe' && tc.cumulKpi.monte && /1 \(a\) → 3 \(b\)/.test(tc.cumulKpi.aria),
    'kpi tendance cumulée sur ses propres lignes (compte) : 1 puis 3 → ' + JSON.stringify(tc.cumulKpi));
  A(!tc.sans.sous && !tc.sans.tend && tc.nonAdd, 'sans sousTexte ni tendance : rien en plus ; cumul d\'une moyenne : pas de courbe');
  A(tc.ind.sous === 'net ≈ 7' && tc.ind.tend, 'indicateurs() : sousTexte et tendance aussi');
  A(tc.cu === '1/1 5/4 10/5', 'lignes cumul : somme courante dans l\'ordre de l\'axe, incrément gardé → ' + tc.cu);
  A(tc.cs === '1,0 1,4 3,7', 'aires cumul par série : chaque couche cumule ses propres valeurs → ' + tc.cs);
  A(/incompatible/.test(tc.refus), 'cumul d\'une moyenne : refusé (mesure non additive) → ' + tc.refus);

  // ── StatsKit 0.14 : mini-barres (tendance.forme 'barres') : une barre par clé, repère, choix au toucher et au clavier ──
  const tb = await p.evaluate(() => {
    const L = [{ e: '001', g: 'G-B', n: 9 }, { e: '000', g: 'G-A', n: 18 }, { e: '002', g: 'G-C', n: 24 }, { e: '001', g: 'G-B', n: 0 }];
    const lib = { '000': 'G-A', '001': 'G-B <i>', '002': 'G-C' };
    const d = document.createElement('div'); d.style.width = '240px'; document.body.appendChild(d);
    StatsKit.bloc(d, L, { type: 'kpi', titre: 'Ménages', mesure: { type: 'somme', champ: 'n' }, couleur: '#00838f',
      tendance: { dimension: { champ: 'e', libelle: k => lib[k] }, forme: 'barres', etiquette: 'Par enquête' } });
    const g = d.querySelector('.sk-tendance-barres'), bs = [...g.querySelectorAll('.sk-tb')];
    const etat = () => ({ txt: g.querySelector('.sk-tb-txt').textContent, b: (g.querySelector('.sk-tb-txt b') || {}).textContent || '',
      pos: g.querySelector('.sk-tb-pos').textContent, presse: bs.map(b => b.getAttribute('aria-pressed') === 'true' ? 1 : 0).join(''),
      tab: bs.map(b => b.tabIndex).join(',') });
    const r = { svg: !!d.querySelector('svg.sk-tendance'), n: bs.length, groupe: g.getAttribute('role') + '|' + g.getAttribute('aria-label'),
      labels: bs.map(b => b.getAttribute('aria-label')).join(' ; '), hauts: bs.map(b => Math.round(b.firstChild.getBoundingClientRect().height)).join(','),
      depart: etat(), couleur: g.style.getPropertyValue('--sk-tendance') };
    bs[2].click(); r.clic = etat();
    bs[2].focus(); bs[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); r.fleche = etat();
    r.focus = document.activeElement === bs[1];
    bs[1].click(); r.retour = etat();
    d.remove();
    // sans étiquette : « n valeurs » ; négatives : barre sous la ligne de zéro ; indicateurs() : même comportement au toucher
    const d2 = document.createElement('div'); d2.style.width = '240px'; document.body.appendChild(d2);
    StatsKit.indicateurs(d2, [{ k: 'a', v: 4 }, { k: 'b', v: -2 }], [{ libelle: 'Solde', mesure: { type: 'somme', champ: 'v' }, tendance: { dimension: { champ: 'k' }, forme: 'barres' } }]);
    const sp = [...d2.querySelectorAll('.sk-tb > span')].map(s => s.getBoundingClientRect()), z = d2.querySelector('.sk-tb-zone').getBoundingClientRect();
    r.sans = { txt: d2.querySelector('.sk-tb-txt').textContent, aria: d2.querySelector('.sk-tendance-barres').getAttribute('aria-label'),
      neg: Math.round(sp[1].top) === Math.round(sp[0].bottom) && sp[1].bottom <= z.bottom + 0.5 && sp[0].top >= z.top - 0.5 };
    d2.querySelectorAll('.sk-tb')[1].click(); r.sans.clic = d2.querySelector('.sk-tb-txt').textContent + ' ' + d2.querySelector('.sk-tb-pos').textContent;
    d2.remove();
    return r;
  });
  A(!tb.svg && tb.n === 3 && tb.groupe === 'group|Par enquête' && tb.couleur === '#00838f',
    'mini-barres : une barre (bouton) par clé, groupe nommé par l\'étiquette, couleur du KPI, pas de courbe → ' + tb.n + ' ' + tb.groupe);
  A(tb.labels === 'G-A : 18 ; G-B <i> : 9 ; G-C : 24', 'mini-barres : ordre des clés (chronologique), libellé et valeur de chaque barre → ' + tb.labels);
  const [hA, hB, hC] = tb.hauts.split(',').map(Number);
  A(hC === 30 && hA > hB && hB > 0 && Math.abs(hA / hC - 18 / 24) < 0.1, 'mini-barres : hauteurs proportionnelles depuis zéro (30 px pour la plus grande) → ' + tb.hauts);
  A(tb.depart.txt === 'Par enquête · 3' && tb.depart.pos === '' && tb.depart.presse === '000' && tb.depart.tab === '0,-1,-1',
    'mini-barres : repère « Par enquête · 3 », aucune barre choisie, un seul arrêt de tabulation → ' + JSON.stringify(tb.depart));
  A(tb.clic.b === 'G-C' && tb.clic.txt === 'G-C · 24' && tb.clic.pos === '3 / 3' && tb.clic.presse === '001' && tb.clic.tab === '-1,-1,0',
    'mini-barres : toucher une barre → clé en gras, valeur et rang dans le repère → ' + JSON.stringify(tb.clic));
  A(tb.fleche.b === 'G-B <i>' && tb.fleche.pos === '2 / 3' && tb.fleche.presse === '010' && tb.focus,
    'mini-barres : flèche gauche → barre précédente choisie et focalisée (libellé échappé) → ' + JSON.stringify(tb.fleche));
  A(tb.retour.txt === 'Par enquête · 3' && tb.retour.presse === '000' && tb.retour.tab === '-1,0,-1',
    'mini-barres : re-toucher la barre choisie → retour au repère (le focus reste sur elle) → ' + JSON.stringify(tb.retour));
  A(tb.sans.txt === '2 valeurs' && /une valeur par catégorie/.test(tb.sans.aria) && tb.sans.neg && tb.sans.clic === 'b · -2 2 / 2',
    'mini-barres sans étiquette (« 2 valeurs ») ; valeur négative sous la ligne de zéro ; indicateurs() : toucher actif → ' + JSON.stringify(tb.sans));

  // ── StatsKit 0.12 : place du libellé (positionLibelle) ──
  const pl = await p.evaluate(() => {
    const L = [{ r: 'N', v: 10 }, { r: 'S', v: 5 }];
    const mk = () => { const d = document.createElement('div'); document.body.appendChild(d); return d; };
    const ordre = d => [...d.querySelector('.sk-kpi-item').children].map(e => e.className.replace('sk-kpi-', '')).join(',');
    let d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'Total', mesure: { type: 'somme', champ: 'v' }, sousTexte: 's' });
    const defaut = { ordre: ordre(d), titre: d.querySelector('.sk-titre').textContent }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'Total', mesure: { type: 'somme', champ: 'v' }, sousTexte: 's', positionLibelle: 'dessous', info: 'i' });
    const dessous = { ordre: ordre(d), entete: d.querySelector('.sk-titre') ? d.querySelector('.sk-titre').textContent : null,
      tip: d.querySelector('.sk-kpi-item').getAttribute('data-sk-tip') }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'Total', exportPng: true, mesure: { type: 'somme', champ: 'v' }, positionLibelle: 'dessous' });
    const png = { png: !!d.querySelector('.sk-png'), titre: d.querySelector('.sk-titre').textContent }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'Par r', mesure: { type: 'somme', champ: 'v' }, dimension: { champ: 'r' }, positionLibelle: 'dessus' });
    const dimDessus = ordre(d); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'M', mesures: [{ libelle: 'a', mesure: { type: 'min', champ: 'v' } }] });
    const multiDefaut = ordre(d); d.remove();
    d = mk(); StatsKit.indicateurs(d, L, [{ libelle: 'x', mesure: { type: 'compte' } }, { libelle: 'y', mesure: { type: 'compte' }, positionLibelle: 'dessus' }]);
    const ind = [...d.querySelectorAll('.sk-kpi')].map(k => [...k.children].map(e => e.className.replace('sk-kpi-', '')).join(',')); d.remove();
    d = mk(); StatsKit.indicateurs(d, L, [{ libelle: 'x', mesure: { type: 'compte' } }], { positionLibelle: 'dessus' });
    const indOpt = [...d.querySelector('.sk-kpi').children].map(e => e.className.replace('sk-kpi-', '')).join(','); d.remove();
    return { defaut, dessous, png, dimDessus, multiDefaut, ind, indOpt };
  });
  A(pl.defaut.ordre === 'val,sous' && pl.defaut.titre === 'Total', 'KPI à un chiffre, par défaut : libellé en titre (au-dessus) → ' + JSON.stringify(pl.defaut));
  A(pl.dessous.ordre === 'val,lbl,sous' && !pl.dessous.entete && /Total/.test(pl.dessous.tip) && /i/.test(pl.dessous.tip),
    'positionLibelle « dessous » : libellé sous le chiffre (avant le texte de détail), en-tête sans titre ; infobulle gardée → ' + JSON.stringify(pl.dessous));
  A(pl.png.png && pl.png.titre === '', '« dessous » avec export PNG : bouton gardé, en-tête sans titre');
  A(pl.dimDessus === 'lbl,val' && pl.multiDefaut === 'val,lbl', 'plusieurs chiffres : libellé dessous par défaut, « dessus » le place avant le chiffre');
  A(pl.ind.join(' | ') === 'val,lbl | lbl,val' && pl.indOpt === 'lbl,val', 'indicateurs() : positionLibelle par indicateur ou dans les options');

  // ── StatsKit 0.12 : chiffre en couleur (chiffreEnCouleur) ──
  const cc = await p.evaluate(() => {
    const L = [{ v: 10 }, { v: 5 }];
    const mk = () => { const d = document.createElement('div'); document.body.appendChild(d); return d; };
    const coul = (d, s) => getComputedStyle(d.querySelector(s || '.sk-kpi-val')).color;
    let d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'T', mesure: { type: 'somme', champ: 'v' }, couleur: 'rgb(200, 0, 0)' });
    const defaut = coul(d); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'T', mesure: { type: 'somme', champ: 'v' }, couleur: 'rgb(200, 0, 0)', chiffreEnCouleur: true });
    const actif = coul(d); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'T', couleur: 'rgb(200, 0, 0)', chiffreEnCouleur: true,
      mesures: [{ libelle: 'a', mesure: { type: 'compte' } }, { libelle: 'b', mesure: { type: 'compte' }, couleur: 'rgb(0, 0, 200)' }] });
    const multi = [...d.querySelectorAll('.sk-kpi-val')].map(e => getComputedStyle(e).color); d.remove();
    d = mk(); StatsKit.indicateurs(d, L, [{ libelle: 'x', mesure: { type: 'compte' }, couleur: 'rgb(0, 128, 0)' }], { chiffreEnCouleur: true });
    const ind = coul(d); d.remove();
    return { defaut, actif, multi, ind };
  });
  A(cc.defaut !== 'rgb(200, 0, 0)' && cc.actif === 'rgb(200, 0, 0)', 'chiffreEnCouleur : chiffre de la couleur du liseré (défaut inchangé) → ' + JSON.stringify(cc));
  A(cc.multi[0] === 'rgb(200, 0, 0)' && cc.multi[1] === 'rgb(0, 0, 200)', 'chiffreEnCouleur avec mesures : la couleur propre d’une mesure reste prioritaire');
  A(cc.ind === 'rgb(0, 128, 0)', 'indicateurs() : chiffreEnCouleur en option');

  // ── StatsKit : table, tableau croisé, jauge ──
  const nt = await p.evaluate(() => {
    const L = [{ r: 'N', c: 'web', v: 10, s: 'M' }, { r: 'N', c: 'mag', v: 30, s: 'F' }, { r: 'S', c: 'web', v: 5, s: 'F' },
      { r: 'E', c: 'mag', v: 1, s: 'M' }, { r: 'O', c: 'web', v: 7, s: 'F' }];
    const mk = () => { const d = document.createElement('div'); d.style.width = '520px'; document.body.appendChild(d); return d; }, r = {};
    const lignes = d => [...d.querySelectorAll('tbody tr')].map(t => [...t.children].map(c => c.textContent).join('/'));
    // table : 2 mesures, tri au clic sur l'en-tête, total (une moyenne reste une moyenne), clic sur une ligne → détail
    let d = mk(), b = StatsKit.bloc(d, L,
      { type: 'table', titre: 'T', dimension: { champ: 'r' },
        mesures: [{ libelle: 'Somme', mesure: { type: 'somme', champ: 'v' }, suffixe: ' €' },
          { libelle: '<i>Moy</i>', mesure: { type: 'moyenne', champ: 'v' } }], detail: { type: 'barres', dimension: { champ: 's' } } });
    r.t = { tete: [...d.querySelectorAll('thead th')].map(t => t.textContent), l: lignes(d), pied: d.querySelector('tfoot tr').textContent,
      html: !d.querySelector('thead i'), n: b.items.length };
    d.querySelector('[data-sk-tri="0"]').click(); r.t.alpha = lignes(d).map(x => x[0]).join('');
    r.t.sort = d.querySelector('th[aria-sort="ascending"]') ? 'asc' : '';
    d.querySelector('[data-sk-tri="0"]').click(); r.t.inverse = lignes(d).map(x => x[0]).join('');
    d.querySelector('tbody tr[data-sk-cle="S"]').click(); r.t.detail = d.querySelectorAll('.sk-detail .sk-ligne').length;
      r.t.actif = !!d.querySelector('tr.sk-actif'); d.remove();
    // table à deux niveaux : une ligne par combinaison, ligne de total sur 2 colonnes ; totaux: false
    d = mk(); StatsKit.bloc(d, L, { type: 'table', niveaux: [{ champ: 'c' }, { champ: 's' }], mesure: { type: 'compte' }, totaux: false });
    r.t2 = { l: lignes(d), pied: !d.querySelector('tfoot'), repete: d.querySelectorAll('.sk-repete').length }; d.remove();
    // tableau croisé : cases, totaux de ligne / colonne / général ; case vide ; clic → détail
    d = mk(); StatsKit.bloc(d, L,
      { type: 'croise', titre: 'X', dimension: { champ: 'r' }, colonnes: { champ: 'c' }, mesure: { type: 'somme', champ: 'v' },
        detail: { type: 'barres', dimension: { champ: 's' } }, chaleur: true });
    r.x = { tete: [...d.querySelectorAll('thead th')].map(t => t.textContent).join('|'), l: lignes(d), pied: d.querySelector('tfoot tr').textContent,
      vides: d.querySelectorAll('.sk-case-vide').length, teinte: !!d.querySelector('td[style*="color-mix"]') };
    d.querySelector('tfoot td:last-child').click(); r.x.detail = (d.querySelector('.sk-detail-tete') || {}).textContent; d.remove();
    // jauge : part en %, max 100 par défaut, couleur de la zone, cible ; somme sans max → arrondi au-dessus ; bornes impossibles → message
    d = mk(); StatsKit.bloc(d, L,
      { type: 'jauge', titre: 'J', mesure: { type: 'part', champ: 's', valeur: 'F' }, decimales: 0, suffixe: ' %', cible: 50,
        seuils: [{ valeur: 0, couleur: '#c62828' }, { valeur: 50, couleur: '#2e7d32' }] });
    const arcs = [...d.querySelectorAll('.sk-jauge path[stroke]')].map(x => x.getAttribute('stroke'));
    r.j = { txt: [...d.querySelectorAll('.sk-jauge text')].map(x => x.textContent).join('|'), arc: arcs[arcs.length - 1], zones: arcs.length - 1,
      cible: !!d.querySelector('.sk-jauge-cible'), tip: d.querySelector('[data-sk-tip]').getAttribute('data-sk-tip') }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'jauge', mesure: { type: 'somme', champ: 'v' } });
      r.j.max = [...d.querySelectorAll('.sk-jauge text')].map(x => x.textContent).pop(); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'jauge', mesure: { type: 'compte' }, min: 10, max: 5 });
      r.j.err = (d.querySelector('.sk-erreur') || {}).textContent; d.remove();
    // maximum calculé (somme de v = 53), seuils en % de l'échelle, « 20 % réalisé » sous la valeur (moyenne 10,6)
    d = mk(); StatsKit.bloc(d, L, { type: 'jauge', mesure: { type: 'moyenne', champ: 'v' }, max: { type: 'somme', champ: 'v' }, pourcent: 'réalisé',
      seuils: [{ pourcent: 0, couleur: '#c62828' }, { pourcent: 15, couleur: '#2e7d32' }] });
    const ap = [...d.querySelectorAll('.sk-jauge path[stroke]')].map(x => x.getAttribute('stroke'));
    r.jp = { txt: [...d.querySelectorAll('.sk-jauge text')].map(x => x.textContent).join('|'), arc: ap[ap.length - 1], zones: ap.length - 1,
      tip: d.querySelector('[data-sk-tip]').getAttribute('data-sk-tip') }; d.remove();
    return r;
  });
  A(nt.t.tete.join('|') === 'r|Somme|<i>Moy</i>' && nt.t.html && nt.t.l.join(' ; ') === 'N/40 €/20,0 ; O/7 €/7,0 ; S/5 €/5,0 ; E/1 €/1,0'
    && nt.t.pied === 'Total53 €10,6' && nt.t.n === 4,
    'StatsKit table : une ligne par valeur, une colonne par mesure (libellés échappés), triée par la 1ʳᵉ mesure ; total = mesure sur toutes les lignes (moyenne 10,6) → ' + JSON.stringify(nt.t));
  A(nt.t.alpha === 'ENOS' && nt.t.sort === 'asc' && nt.t.inverse === 'SONE' && nt.t.detail === 1 && nt.t.actif,
    'StatsKit table : clic sur un en-tête → tri (aria-sort), 2ᵉ clic → inverse ; clic sur une ligne → détail, ligne marquée → ' + JSON.stringify(nt.t));
  A(nt.t2.l.join(' ; ') === 'web/F/2 ; web/M/1 ; mag/F/1 ; mag/M/1' && nt.t2.pied && nt.t2.repete === 2,
    'StatsKit table à deux niveaux : une ligne par combinaison (niveau par niveau), valeur répétée estompée, totaux: false → ' + JSON.stringify(nt.t2));
  A(nt.x.tete === 'r × c|mag|web|Total' && nt.x.l.join(' ; ') === 'E/1//1 ; N/30/10/40 ; O//7/7 ; S//5/5' && nt.x.pied === 'Total312253'
    && nt.x.vides === 3 && nt.x.teinte && /^Total — 53/.test(nt.x.detail),
    'StatsKit tableau croisé : cases, totaux de ligne, de colonne et général ; case sans ligne vide ; chaleur ; clic sur le total → détail → '
      + JSON.stringify(nt.x));
  A(nt.j.txt === '60 %|0 %|100 %' && nt.j.arc === '#2e7d32' && nt.j.zones === 2 && nt.j.cible && /Objectif : 50 %/.test(nt.j.tip)
    && nt.j.max === '100' && /maximum/.test(nt.j.err),
    'StatsKit jauge : part (0 – 100 %), arc de la couleur de sa zone, cible ; sans max : arrondi au-dessus (53 → 100) ; min ≥ max → message → '
      + JSON.stringify(nt.j));
  A(nt.jp.txt === '10,6|20 % réalisé|0|53' && nt.jp.arc === '#2e7d32' && nt.jp.zones === 2 && /\n20 % réalisé/.test(nt.jp.tip),
    'StatsKit jauge : maximum calculé (somme sur les mêmes lignes), seuils en % de l\'échelle, pourcentage (+ texte) sous la valeur → '
      + JSON.stringify(nt.jp));

  await p.click('#tTableau');
  const pg = async () => p.evaluate(() => ({ n: document.querySelectorAll('#tableau tbody tr').length,
    info: document.querySelector('#tableau .tab-info').textContent,
    prec: document.querySelector('#tableau [data-page="-1"]').disabled, suiv: document.querySelector('#tableau [data-page="1"]').disabled }));
  const p1 = await pg();
  A(p1.n === 500 && /page 1 \/ 3/.test(p1.info) && p1.prec && !p1.suiv, 'tableau : page 1 / 3, 500 lignes, « Précédentes » grisé → ' + p1.info);
  await p.click('#tableau [data-page="1"]'); await p.click('#tableau [data-page="1"]');
  const p3 = await pg();
  A(p3.n === 203 && /page 3 \/ 3/.test(p3.info) && !p3.prec && p3.suiv, 'tableau : dernière page, 203 lignes, « Suivantes » grisé → ' + p3.info);
  await p.click('#tGraphes');

  // ── Non-régressions (bibliothèque) : histogramme de très petites valeurs, axe droit du combiné, avancement du Gantt sur 100 ──
  const nr = await p.evaluate(() => {
    const div = () => { const e = document.createElement('div'); e.style.width = '600px'; document.body.appendChild(e); return e; };
    const e1 = div(); StatsKit.bloc(e1, [{ v: 1e-7 }, { v: 1.5e-7 }, { v: 2e-7 }],
      { type: 'histogramme', titre: 'h', dimension: { champ: 'v' }, mesure: { type: 'compte' } });
    const total = StatsKit.bloc(div(), [{ v: 1e-7 }, { v: 1.5e-7 }, { v: 2e-7 }],
      { type: 'histogramme', titre: 'h', dimension: { champ: 'v' }, mesure: { type: 'compte' } }).items.reduce((s, i) => s + i.valeur, 0);
    const e1b = div(); StatsKit.bloc(e1b, [{ v: 1 }, { v: 5 }, { v: 50 }],
      { type: 'histogramme', titre: 'h', dimension: { champ: 'v', classes: [[0, 9, '0 – 9']] }, mesure: { type: 'compte' } });
    const e2 = div(); StatsKit.bloc(e2, [{ m: 'jan', ca: 12000, t: 0.42 }, { m: 'fév', ca: 15000, t: 0.55 }],
      { type: 'combine', titre: 'c', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'ca' },
      format: n => Math.round(n).toLocaleString('fr-BE') + ' €', mesureLigne: { type: 'moyenne', champ: 't' }, formatLigne: n => Math.round(n * 100) + ' %' });
    const g = sur => { const e = div();
      StatsKit.bloc(e, [{ t: 'A', d: '2025-01-01', f: '2025-02-01', av: 1 }, { t: 'B', d: '2025-01-10', f: '2025-03-01', av: sur === 1 ? 0.25 : 25 }],
      { type: 'gantt', titre: 'g', dimension: { champ: 't' }, debut: { champ: 'd' }, fin: { champ: 'f' },
        avancement: Object.assign({ champ: 'av' }, sur === 1 ? { sur: 1 } : {}) });
      return [...e.querySelectorAll('[data-sk-tip]')].map(x => (x.dataset.skTip.match(/Avancement : (\d+) %/) || [])[1]).filter(Boolean).join(); };
    return { total, hors: (e1b.querySelector('.sk-hors') || {}).textContent,
      droit: [...e2.querySelectorAll('.sk-axe-droit')].map(t => t.textContent), gantt100: g(100), gantt1: g(1) };
  });
  A(nr.total === 3, 'histogramme de valeurs très petites (1e-7 …) : les 3 observations comptées → ' + nr.total);
  A(nr.hors === '1 observation(s) hors des intervalles : non comptée(s).',
    'histogramme à classes imposées : observations hors des intervalles signalées → ' + nr.hors);
  A(nr.droit.length && nr.droit.every(t => / %$/.test(t)), 'combiné : axe de droite au format de la ligne (%), pas des barres (€) → ' + nr.droit.join(' '));
  A(nr.gantt100 === '1,25' && nr.gantt1 === '100,25',
    'Gantt : avancement sur 100 (1 → 1 %, 25 → 25 %) ; « sur: 1 » imposé (1 → 100 %, 0,25 → 25 %) → ' + nr.gantt100 + ' | ' + nr.gantt1);

  // Correctifs 0.14.1 : couleur illisible de la configuration (« red; background-image: url(…) ») retirée, à toute profondeur
  // (couleur, couleurs d'une dimension, palette, seuils de jauge, KPI, indicateurs) : rien n'entre dans un attribut style ; la
  // couleur de la palette la remplace ; configuration d'origine intacte, et la même quand tout est lisible. Type inconnu : dit.
  const cs = await p.evaluate(() => {
    const mk = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d); return d; };
    const mal = 'red; background-image: url(https://exemple.invalid/x.png)', L = [{ g: 'a', v: 3 }, { g: 'b', v: 5 }];
    const styles = d => [...d.querySelectorAll('[style]')].map(e => e.getAttribute('style')).join(' | '), r = {};
    const cfgB = { type: 'barres', titre: 'b', couleur: mal, dimension: { champ: 'g', couleurs: { a: mal, b: '#123456' } } };
    let d = mk(); const api = StatsKit.bloc(d, L, cfgB);
    r.barres = styles(d); r.intact = cfgB.couleur === mal && cfgB.dimension.couleurs.a === mal; r.copie = api.config !== cfgB; d.remove();
    const bon = { type: 'barres', titre: 'b', couleur: 'rgb(10, 20, 30)', dimension: { champ: 'g' } };
    d = mk(); r.meme = StatsKit.bloc(d, L, bon).config === bon; r.bon = /background:rgb\(10, 20, 30\)/.test(styles(d)); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'donut', titre: 'd', palette: [mal, '#00ff00', 'hsl(0 50% 50%)'], dimension: { champ: 'g' } });
    r.donut = styles(d) + ' ' + [...d.querySelectorAll('circle[stroke]')].map(c => c.getAttribute('stroke')).join(); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'kpi', titre: 'k', couleur: mal, mesure: { type: 'somme', champ: 'v' } }); r.kpi = styles(d); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'jauge', titre: 'j', max: 10, mesure: { type: 'somme', champ: 'v' },
      seuils: [{ pourcent: 0, couleur: mal }, { pourcent: 50, couleur: '#2e7d32' }] }); r.jauge = d.innerHTML; d.remove();
    d = mk(); StatsKit.indicateurs(d, L, [{ libelle: 'i', mesure: { type: 'compte' }, couleur: mal }]); r.ind = styles(d); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'barre', titre: 'x', dimension: { champ: 'g' } });
    r.inconnu = (d.querySelector('.sk-erreur') || {}).textContent || ''; d.remove();
    return r;
  });
  const tous = [cs.barres, cs.donut, cs.kpi, cs.jauge, cs.ind].join(' ');
  A(!/url\(|exemple\.invalid|background-image/.test(tous) && /#123456/.test(cs.barres) && cs.intact && cs.copie && cs.meme && cs.bon
    && /#00ff00/.test(cs.donut) && /#2e7d32/.test(cs.jauge),
    'couleur illisible (« red; background-image: url(…) ») retirée partout (barres, couleurs, palette, KPI, jauge, indicateurs) ; '
      + 'couleurs lisibles gardées ; configuration d’origine intacte → ' + JSON.stringify({ barres: cs.barres, kpi: cs.kpi, ind: cs.ind }));
  A(/^Type de graphique inconnu « barre » : barres, /.test(cs.inconnu), 'type inconnu : message au lieu d’un bloc vide → ' + cs.inconnu);

  // Inventaire 0.15.0 : mots-clés CSS (inherit…) refusés comme couleur ; heatmap sur une couleur claire → texte foncé (pas blanc) ;
  // treemap : couleur de chaque tuile selon son rang (sans recherche linéaire) ; configuration profonde (12 niveaux) filtrée.
  const inv = await p.evaluate(() => {
    const mk = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d); return d; };
    const r = {}, L = [{ a: 'x', b: 'p', v: 1 }, { a: 'x', b: 'q', v: 9 }, { a: 'y', b: 'p', v: 5 }];
    let d = mk(); StatsKit.bloc(d, L, { type: 'barres', titre: 'b', couleur: 'inherit', dimension: { champ: 'a' } });
    r.inherit = /inherit/.test(d.innerHTML); d.remove();
    const fonces = c => { const e = mk(); StatsKit.bloc(e, L, { type: 'heatmap', titre: 'h', couleur: c, dimension: { champ: 'a' },
      colonnes: { champ: 'b' }, mesure: { type: 'somme', champ: 'v' } }); const n = e.querySelectorAll('.sk-case-txt.sk-fonce').length; e.remove(); return n; };
    r.clair = fonces('#ffe082'); r.fonce = fonces('#1a237e');
    const T = Array.from({ length: 6 }, (_, i) => ({ g: 'g' + i, v: 60 - i * 7 }));
    d = mk(); StatsKit.bloc(d, T, { type: 'treemap', titre: 't', palette: ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'], dimension: { champ: 'g' } });
    r.treemap = [...d.querySelectorAll('rect[fill]')].map(x => x.getAttribute('fill')).join(); d.remove();
    let cfg = { type: 'barres', titre: 'p', dimension: { champ: 'a' } }, n = cfg;
    for (let i = 0; i < 12; i++) { n.detail = { type: 'barres', dimension: { champ: 'a' } }; n = n.detail; }
    n.couleur = 'red; background: url(x)';
    d = mk(); const api = StatsKit.bloc(d, L, cfg); let m = api.config; while (m.detail) m = m.detail; r.profond = m.couleur === undefined; d.remove();
    return r;
  });
  A(!inv.inherit && inv.clair === 0 && inv.fonce > 0 && inv.treemap === '#111111,#222222,#333333,#444444,#555555,#666666' && inv.profond,
    'couleur « inherit » retirée ; heatmap jaune clair sans texte blanc, bleu foncé avec ; treemap coloré par rang ; couleur illisible retirée à 12 niveaux → '
      + JSON.stringify(inv));

  // dessiner() reçoit des items déjà calculés, sans passer par couleursSures() : le filet cssCouleur() doit suffire, dans les
  // attributs style comme dans fill / stroke (« url(…) » y ferait charger une adresse). var(--nom, couleur) reste lisible :
  // la mini-courbe d'un KPI sans couleur garde la couleur du KPI (« var(--sk-kpi, currentColor) », gris en 0.14.0 → #69).
  const dz = await p.evaluate(() => {
    const mal = 'url(https://exemple.invalid/x.svg#p)', mal2 = 'red; background-image: url(https://exemple.invalid/x.png)';
    const items = [{ cle: 'a', libelle: 'A', valeur: 3, couleur: mal }, { cle: 'b', libelle: 'B', valeur: -2, couleur: mal2 },
      { cle: 'c', libelle: 'C', valeur: 5 }], r = {};
    ['barres', 'donut', 'treemap', 'histogramme', 'lignes', 'aires'].forEach(t => {
      const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d);
      StatsKit.dessiner(d, t, t === 'donut' || t === 'treemap' ? items.filter(i => i.valeur > 0) : items,
        { couleur: mal, couleurNegative: mal2, palette: [mal, mal2] });
      r[t] = d.innerHTML; d.remove();
    });
    const d = document.createElement('div'); document.body.appendChild(d);
    StatsKit.bloc(d, [{ j: '1', v: 2 }, { j: '2', v: 5 }], { type: 'kpi', titre: 'k', mesure: { type: 'somme', champ: 'v' },
      tendance: { dimension: { champ: 'j' }, mesure: { type: 'somme', champ: 'v' } } });
    r.tendance = [...d.querySelectorAll('[style*="--sk-tendance"]')].map(e => e.getAttribute('style')).join(); d.remove();
    const s = document.createElement('div'); document.body.appendChild(s);
    StatsKit.bloc(s, [{ a: 'x', b: 'y' }, { a: 'x', b: 'z' }], { type: 'sankey', titre: 's', niveaux: [{ champ: 'a' }, { champ: 'b' }] });
    r.sankey = { svg: !!s.querySelector('svg'), aria: s.querySelectorAll('svg rect[aria-label]').length, sr: s.querySelectorAll('.sk-sr li').length };
    s.remove();
    return r;
  });
  const bad = Object.keys(dz).filter(t => typeof dz[t] === 'string' && t !== 'tendance' && /url\(|exemple\.invalid|background-image/.test(dz[t]));
  A(!bad.length && ['barres', 'donut', 'treemap', 'histogramme', 'lignes', 'aires'].every(t => /#999/.test(dz[t])),
    'dessiner() : couleur illisible des items et options (« url(…) », « red; background-image… ») remplacée par du gris, en style, '
      + 'fill et stroke (barres, anneau, carte proportionnelle, histogramme en colonnes, courbes, aires) → ' + (bad.join() || 'ok'));
  A(/--sk-tendance:var\(--sk-kpi, currentColor\)/.test(dz.tendance),
    'KPI sans couleur : mini-courbe à la couleur du KPI (var(--sk-kpi, currentColor)), pas grise → ' + dz.tendance);
  A(dz.sankey.svg && dz.sankey.aria === 0 && dz.sankey.sr > 0,
    'Sankey : nœuds sans aria-label (muets sous role="img"), valeurs dans la liste .sk-sr → ' + JSON.stringify(dz.sankey));

  // Matrice de nuages : un nuage par paire (n × (n − 1) cases), histogramme sur la diagonale, légende qui filtre, valeur illisible
  // écartée de ses seules paires, infobulles (point, intervalle), refus sous 2 variables, échantillon au-delà de maxPoints
  const mat = await p.evaluate(() => {
    const mk = () => { const d = document.createElement('div'); d.style.width = '700px'; document.body.appendChild(d); return d; };
    const L = Array.from({ length: 30 }, (_, i) => ({ a: i, b: i % 7, c: 30 - i, g: ['u', 'v', 'w'][i % 3], n: 'p' + i }));
    L[0].c = 'x';   // ligne 0 : pas de c → absente des 4 cases qui lisent c, présente dans a × b
    let d = mk(); StatsKit.bloc(d, L, { type: 'matrice', titre: 'm', variables: [{ champ: 'a', libelle: 'Alpha' }, 'b', 'c'],
      dimension: { champ: 'g' }, etiquette: { champ: 'n' } });
    const r = { cercles: d.querySelectorAll('svg.sk-matrice circle').length, cases: d.querySelectorAll('.sk-mat-case').length,
      boutons: d.querySelectorAll('.sk-legende .sk-serie').length, aria: d.querySelector('svg.sk-matrice').getAttribute('aria-label'),
      tip: d.querySelector('svg.sk-matrice').skTipf(d.querySelector('circle[data-sk-tipf]')),
      hist: d.querySelector('.sk-bande[data-sk-tip]').getAttribute('data-sk-tip'), sr: d.querySelectorAll('.sk-sr li').length };
    d.querySelector('[data-sk-serie="1"]').click(); r.filtre = d.querySelectorAll('svg.sk-matrice circle').length; d.remove();
    // nuage coloré par une dimension, sans série : infobulle « nom / g : u / a / c », sans ligne « : u » en double
    d = mk(); StatsKit.bloc(d, L.slice(1), { type: 'nuage', titre: 'n', x: { champ: 'a' }, y: { champ: 'c' }, dimension: { champ: 'g' }, etiquette: { champ: 'n' } });
    r.nuage = d.querySelector('circle[data-sk-tip]').getAttribute('data-sk-tip'); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'matrice', titre: 'm', variables: ['a'] }); r.refus = d.querySelector('.sk-erreur').textContent; d.remove();
    // valeur manquante dans une seule colonne : comptée dans l'histogramme de l'autre (A = 1 deux fois)
    d = mk(); StatsKit.bloc(d, [{ A: 1, B: 2 }, { A: 1, B: '' }], { type: 'matrice', titre: 'm', variables: ['A', 'B'] });
    r.histoA = d.querySelector('.sk-bande[data-sk-tip]').getAttribute('data-sk-tip'); r.cerclesAB = d.querySelectorAll('circle').length; d.remove();
    // 301 lignes × 6 colonnes : toutes les infobulles (au survol), résumé accessible (colonnes, corrélations)
    const G = Array.from({ length: 301 }, (_, i) => ({ a: i, b: 2 * i, c: i % 11, d: i % 13, e: i % 5, f: 300 - i }));
    d = mk(); StatsKit.bloc(d, G, { type: 'matrice', titre: 'm', variables: ['a', 'b', 'c', 'd', 'e', 'f'] });
    const sv = d.querySelector('svg.sk-matrice'), cs = [...d.querySelectorAll('circle[data-sk-tipf]')];
    r.g = { cercles: d.querySelectorAll('circle').length, tips: cs.filter(c => sv.skTipf(c)).length, dernier: sv.skTipf(cs[cs.length - 1]),
      resume: [...d.querySelectorAll('.sk-sr-fixe li')].map(l => l.textContent) };
    d.remove();
    // tuile étroite (304 px) : cases d'au moins 48 px, la grille défile dans une fenêtre (région nommée, atteignable au clavier)
    d = mk(); d.style.width = '304px'; StatsKit.bloc(d, G, { type: 'matrice', titre: 'm', variables: ['a', 'b', 'c', 'd', 'e', 'f'] });
    const fen = d.querySelector('.sk-mat-fen'), s2 = d.querySelector('svg.sk-matrice');
    const fins = [...s2.querySelectorAll('.sk-mat-case')].map(x => +x.getAttribute('x') + +x.getAttribute('width'));
    r.etroit = { fen: !!fen, tab: fen && fen.tabIndex, nom: fen && fen.getAttribute('aria-label'), larg: fen && fen.clientWidth,
      defile: fen && fen.scrollWidth > fen.clientWidth, vb: +s2.getAttribute('viewBox').split(' ')[2], fin: Math.max(...fins),
      cases: Math.min(...[...s2.querySelectorAll('.sk-mat-case')].map(x => +x.getAttribute('width'))) };
    d.style.width = '700px'; StatsKit.bloc(d, G, { type: 'matrice', titre: 'm', variables: ['a', 'b', 'c'] }); r.large = !d.querySelector('.sk-mat-fen'); d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'matrice', titre: 'm', variables: ['a', 'b'], maxPoints: 10 });
    r.ech = { cercles: d.querySelectorAll('circle').length, note: d.querySelector('.sk-note').textContent }; d.remove();
    return r;
  });
  A(mat.cases === 9 && mat.cercles === 6 * 30 - 4 && mat.boutons === 3 && mat.filtre === 6 * 10,
    'matrice : 3 × 3 cases, 6 nuages (30 points ; ligne sans « c » absente des 4 cases qui la lisent), légende qui filtre (« v » : 10 points × 6) → ' + JSON.stringify(mat));
  A(mat.aria === 'Matrice de nuages de points : Alpha, b, c' && /^p\d+\ng : [uvw]\n(Alpha|b|c) : [\d,]+\n(Alpha|b|c) : [\d,]+$/.test(mat.tip)
    && /^Alpha : [\d,]+ – [\d,]+ : \d+\nu : \d+/.test(mat.hist) && mat.sr > 0,
    'matrice : nom accessible, infobulle du point (nom, catégorie, x, y) et de l’intervalle (comptes par catégorie), alternative textuelle');
  A(/de 2 à 8 colonnes/.test(mat.refus) && mat.ech.cercles === 20 && /10 points sur 30/.test(mat.ech.note),
    'matrice : refus avec une seule variable ; échantillon de 10 points sur 30 (maxPoints), signalé');
  A(mat.histoA === 'A : 1 – 1,2 : 2' && mat.cerclesAB === 2,
    'matrice : une ligne sans B compte dans l’histogramme de A (2 valeurs), mais pas dans les nuages A × B (1 point × 2 cases) → ' + JSON.stringify([mat.histoA, mat.cerclesAB]));
  A(mat.g.cercles === 30 * 301 && mat.g.tips === mat.g.cercles && /^e : 0\nf : 0$/.test(mat.g.dernier)
    && mat.g.resume.length === 6 + 15 && mat.g.resume[0] === 'a : 301 valeurs, de 0 à 300, médiane 150'
    && mat.g.resume.includes('b selon a : corrélation 1,00 (301 paires)') && mat.g.resume.includes('f selon a : corrélation -1,00 (301 paires)'),
    'matrice : 301 lignes × 6 colonnes → les 9 030 points ont leur infobulle (écrite au survol) ; résumé accessible (6 colonnes, 15 corrélations) → '
      + JSON.stringify([mat.g.cercles, mat.g.tips, mat.g.dernier, mat.g.resume.slice(0, 2)]));
  A(mat.etroit.fen && mat.etroit.tab === 0 && /défiler/.test(mat.etroit.nom) && mat.etroit.defile && mat.etroit.fin <= mat.etroit.vb
    && mat.etroit.cases >= 48 && mat.large,
    'matrice dans 304 px : cases ≥ 48 px, grille entière dans le SVG, défilement horizontal (région nommée, focusable) ; tuile large : pas de défilement → '
      + JSON.stringify(mat.etroit));
  A(/^p1\ng : v\na : 1\nc : 29$/.test(mat.nuage), 'nuage coloré sans série : infobulle sans ligne « : catégorie » en double → ' + JSON.stringify(mat.nuage));

  // Radar : axes = valeurs de la dimension ou colonnes (variables), un polygone par série ; valeur absente (pas 0), légende qui filtre,
  // détail (axe ou polygone), refus (nombre d'axes, bornes), échelle (négatifs, borne fixée, part)
  const rad = await p.evaluate(() => {
    const mk = () => { const d = document.createElement('div'); d.style.width = '520px'; document.body.appendChild(d); return d; };
    const centre = s => { const l = s.querySelector('line.sk-grille'); return [+l.getAttribute('x1'), +l.getAttribute('y1')]; };
    const dist = (s, c) => { const o = centre(s); return Math.hypot(+c.getAttribute('cx') - o[0], +c.getAttribute('cy') - o[1]); };
    const r = {};
    // profil seul (dimension, somme) : 4 axes, valeur écrite sous chaque nom, polygone rempli, alternative textuelle
    const P = [['Délégatif', 44], ['Autocratique', 18], ['Démocratique', 86], ['Formateur', 74]].map(x => ({ style: x[0], score: x[1] }));
    let d = mk(); StatsKit.bloc(d, P, { type: 'radar', titre: 'Profil', dimension: { champ: 'style', ordre: P.map(x => x.style) },
      mesure: { type: 'somme', champ: 'score' }, max: 100, suffixe: ' %' });
    let s = d.querySelector('svg.sk-radar-svg');
    r.profil = { pts: s.querySelectorAll('.sk-radar-pt').length, vals: [...s.querySelectorAll('.sk-radar-val')].map(t => t.textContent),
      tip: s.querySelector('g[data-sk-tip]').getAttribute('data-sk-tip'), aria: s.getAttribute('aria-label'), role: s.getAttribute('role'),
      rempli: s.querySelector('.sk-radar-forme').getAttribute('fill') !== 'none', sr: d.querySelectorAll('.sk-sr li').length,
      grad: [...s.querySelectorAll('.sk-radar-grad')].map(t => t.textContent),
      // 86 sur une échelle de 0 à 100 : 86 % du rayon (contour extérieur = 100)
      ratio: dist(s, s.querySelectorAll('.sk-radar-pt')[2]) / dist(s, s.querySelectorAll('.sk-bande')[0]) };
    const bord = s.querySelector('.sk-radar-bord').getAttribute('points').split(' ')[0].split(',').map(Number), o = centre(s);
    r.profil.ratio = dist(s, s.querySelectorAll('.sk-radar-pt')[2]) / Math.hypot(bord[0] - o[0], bord[1] - o[1]);
    d.remove();
    // séries (moyenne) : la case (z, B) sans ligne reste absente → 5 points, contour de B interrompu, non rempli ; légende ; détail d'un axe
    const S = [{ g: 'x', s: 'A', v: 10 }, { g: 'x', s: 'B', v: 30 }, { g: 'y', s: 'A', v: 20 }, { g: 'y', s: 'B', v: 40 }, { g: 'z', s: 'A', v: 5 }, { g: 'z', s: 'A', v: 15 }];
    d = mk(); let bS = StatsKit.bloc(d, S, { type: 'radar', titre: 'S', dimension: { champ: 'g', ordre: ['x', 'y', 'z'] }, series: { champ: 's', valeurs: { A: {}, B: {} } },
      mesure: { type: 'moyenne', champ: 'v' }, detail: { type: 'barres', dimension: { champ: 's' } } });
    s = d.querySelector('svg.sk-radar-svg');
    const formes = [...s.querySelectorAll('.sk-radar-forme')];
    r.series = { pts: s.querySelectorAll('.sk-radar-pt').length, boutons: d.querySelectorAll('.sk-legende .sk-serie').length,
      remplis: formes.map(f => f.getAttribute('fill') !== 'none'), vals: s.querySelectorAll('.sk-radar-val').length,
      axeZ: s.querySelectorAll('.sk-radar-axe')[2].getAttribute('data-sk-tip'), role: s.getAttribute('role') };
    d.querySelector('[data-sk-serie="0"]').click();
    r.series.filtre = d.querySelectorAll('.sk-radar-pt').length; r.series.valsFiltre = [...d.querySelectorAll('.sk-radar-val')].map(t => t.textContent);
    d.querySelector('.sk-radar-axe').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    r.series.detail = d.querySelector('.sk-detail-tete') && d.querySelector('.sk-detail-tete').textContent;
    // détail filtré comme le graphique : l'axe x réduit aux lignes de A (pas A et B, ni la moyenne des deux)
    r.series.items = bS.items.map(it => it.cle + ':' + it.lignes.map(l => l.s).join('') + ':' + it.valeur).join('|');
    d.remove();
    // colonnes (variables) : moyenne par défaut, un polygone par série cliquable (détail de ses lignes) ; une colonne vide → point absent
    const V = [{ e: 'A', a: 1, b: 10, c: '' }, { e: 'A', a: 3, b: 20, c: '' }, { e: 'B', a: 5, b: 30, c: 7 }];
    d = mk(); let bV = StatsKit.bloc(d, V, { type: 'radar', titre: 'V', variables: [{ champ: 'a', libelle: 'Alpha' }, 'b', 'c'], series: { champ: 'e', valeurs: { A: {}, B: {} } },
      detail: { type: 'barres', dimension: { champ: 'e' } } });
    s = d.querySelector('svg.sk-radar-svg');
    r.vars = { pts: s.querySelectorAll('.sk-radar-pt').length, tips: [...s.querySelectorAll('g[data-sk-tip]')].map(g => g.getAttribute('data-sk-tip')),
      boutons: [...s.querySelectorAll('.sk-radar-forme[role="button"]')].map(f => f.getAttribute('aria-label')), axesClic: s.querySelectorAll('.sk-radar-axe[role]').length };
    s.querySelectorAll('.sk-radar-forme')[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    r.vars.detail = d.querySelector('.sk-detail-tete') && d.querySelector('.sk-detail-tete').textContent;
    d.querySelector('[data-sk-serie="1"]').click(); r.vars.items = bV.items.map(it => it.cle).join();   // légende : B seul
    d.remove();
    // refus : 2 colonnes, 2 ou 13 valeurs de la dimension, maximum sous le minimum
    const refus = c => { const x = mk(); StatsKit.bloc(x, V.concat(Array.from({ length: 13 }, (_, i) => ({ e: 'k' + i, a: i }))), Object.assign({ type: 'radar' }, c));
      const t = x.querySelector('.sk-erreur'); x.remove(); return t ? t.textContent : ''; };
    r.refus = [refus({ variables: ['a', 'b'] }), refus({ dimension: { champ: 'e' } }), refus({ dimension: { champ: 'e', top: 1 } }),
      refus({ variables: ['a', 'b', 'c'], min: 10, max: 5 }), refus({ dimension: { champ: 'e', top: 11 } })];
    // échelle : négatifs (centre sous 0), borne fixée dépassée (point posé sur le bord, vraie valeur dans l'infobulle), part → 0 – 100
    d = mk(); StatsKit.bloc(d, [{ k: 'a', v: -20 }, { k: 'b', v: 10 }, { k: 'c', v: 35 }], { type: 'radar', dimension: { champ: 'k', ordre: ['a', 'b', 'c'] },
      mesure: { type: 'somme', champ: 'v' } });
    r.neg = [...d.querySelectorAll('.sk-radar-grad')].map(t => t.textContent); d.remove();
    d = mk(); StatsKit.bloc(d, [{ k: 'a', v: 150 }, { k: 'b', v: 10 }, { k: 'c', v: 35 }], { type: 'radar', dimension: { champ: 'k', ordre: ['a', 'b', 'c'] },
      mesure: { type: 'somme', champ: 'v' }, max: 100 });
    s = d.querySelector('svg.sk-radar-svg');
    const b2 = s.querySelector('.sk-radar-bord').getAttribute('points').split(' ')[0].split(',').map(Number), o2 = centre(s);
    r.borne = { ratio: dist(s, s.querySelector('.sk-radar-pt')) / Math.hypot(b2[0] - o2[0], b2[1] - o2[1]), tip: s.querySelector('g[data-sk-tip]').getAttribute('data-sk-tip') };
    d.remove();
    d = mk(); StatsKit.bloc(d, [{ q1: 'o', q2: 'n', q3: 'o' }, { q1: 'o', q2: 'o', q3: 'n' }], { type: 'radar', variables: ['q1', 'q2', 'q3'],
      mesure: { type: 'part', valeur: 'o' }, decimales: 0, suffixe: ' %' });
    r.part = { grad: [...d.querySelectorAll('.sk-radar-grad')].map(t => t.textContent).pop(), vals: [...d.querySelectorAll('.sk-radar-val')].map(t => t.textContent) };
    d.remove();
    return r;
  });
  A(rad.profil.pts === 4 && rad.profil.vals.join('|') === '44 %|18 %|86 %|74 %' && rad.profil.tip === 'Délégatif : 44 %'
    && rad.profil.aria === 'Graphique en radar : Délégatif, Autocratique, Démocratique, Formateur' && rad.profil.role === 'img' && rad.profil.rempli
    && rad.profil.sr === 4 && rad.profil.grad.pop() === '100 %' && Math.abs(rad.profil.ratio - 0.86) < 0.01,
    'radar (profil seul) : 4 axes, valeurs sous les noms, infobulle, nom accessible, polygone rempli, 86 à 86 % du rayon, liste pour lecteurs d’écran → '
      + JSON.stringify(rad.profil));
  A(rad.series.pts === 5 && rad.series.boutons === 2 && rad.series.remplis.join() === 'true,false' && rad.series.vals === 0
    && /^z — A 10,0 \/ B —$/.test(rad.series.axeZ) && rad.series.role === 'group' && rad.series.filtre === 3
    && rad.series.valsFiltre.join('|') === '10,0|20,0|10,0' && /^x — 10(,0)?✕?$/.test(rad.series.detail)
    && rad.series.items === 'x:A:10|y:A:20|z:AA:10',
    'radar par série : case sans ligne absente (pas 0, contour ouvert), légende qui filtre (une série : valeurs sous les noms), détail d’un axe '
      + 'filtré comme le graphique (lignes et moyenne de la série choisie) → '
      + JSON.stringify(rad.series));
  A(rad.vars.pts === 5 && rad.vars.tips.includes('A — Alpha : 2,0') && rad.vars.tips.includes('B — c : 7,0') && !rad.vars.tips.some(t => /^A — c/.test(t))
    && rad.vars.boutons.join() === 'A,B' && rad.vars.axesClic === 0 && /^B✕$/.test(rad.vars.detail) && rad.vars.items === 'B',
    'radar en colonnes : moyenne de chaque colonne par série, colonne vide sans point, polygones cliquables (détail de leurs lignes) → ' + JSON.stringify(rad.vars));
  A(/de 3 à 12 colonnes numériques.*2 reçue/.test(rad.refus[0]) && /de 3 à 12 axes ; 15 reçu/.test(rad.refus[1]) && /2 reçu/.test(rad.refus[2])
    && /maximum doit être plus grand/.test(rad.refus[3]) && rad.refus[4] === '',
    'radar : refus sous 3 colonnes, avec 15 ou 2 axes, bornes inversées ; top 11 (+ Autres) accepté → ' + JSON.stringify(rad.refus));
  A(rad.neg[0] === '-20' && rad.neg.includes('0') && Math.abs(rad.borne.ratio - 1) < 0.01 && rad.borne.tip === 'a : 150'
    && rad.part.grad === '100 %' && rad.part.vals.join('|') === '100 %|50 %|50 %',
    'radar : échelle sous 0 pour un négatif ; valeur au-delà du max fixé posée sur le bord (infobulle : 150) ; part → échelle 0 – 100 % → '
      + JSON.stringify([rad.neg, rad.borne, rad.part]));

  // Compte de résultat : réel et budget (ou N-1) de janvier au mois choisi (cumul) ou du mois seul ; sommes d'effets (charge en moins),
  // ratio en %, écart favorable / défavorable selon le sens, cascade, sélecteurs dans la tuile, détail (janvier → mois choisi), onglets
  const res = await p.evaluate(() => {
    const L = [], mois = (a, m) => a + '-0' + m;
    [[1, 100, 40], [2, 120, 50], [3, 90, 30]].forEach(([m, v, c]) => {
      L.push({ mo: mois(2025, m), sc: 'Réel', cpt: 'V', x: v }, { mo: mois(2025, m), sc: 'Réel', cpt: 'C', x: c });
      L.push({ mo: mois(2025, m), sc: 'Budget', cpt: 'V', x: 110 }, { mo: mois(2025, m), sc: 'Budget', cpt: 'C', x: 40 });
      L.push({ mo: mois(2024, m), sc: 'Réel', cpt: 'V', x: 80 }, { mo: mois(2024, m), sc: 'Réel', cpt: 'C', x: 35 });
    });
    const lignes = [{ compte: 'V', libelle: 'Ventes' }, { compte: 'C', libelle: 'Coûts', cout: true, note: 'Hausse des prix' },
      { libelle: 'Marge', somme: ['V', 'C'], total: true }, { libelle: 'Marge %', ratio: ['Marge', 'Ventes'] }];
    const d = document.createElement('div'); d.style.width = '900px'; document.body.appendChild(d);
    const api = StatsKit.bloc(d, L, { type: 'resultat', titre: 'CR', compte: 'cpt', periode: 'mo', scenario: { champ: 'sc', reel: 'Réel', budget: 'Budget' },
      mesure: { type: 'somme', champ: 'x' }, etats: [{ nom: 'CR', lignes }, { nom: 'Bilan', stock: true, lignes: [{ titre: 'Actif' }, { compte: 'V' }] }],
      detail: { type: 'barres', dimension: { champ: 'mo' } } });
    const lire = () => [...d.querySelectorAll('.sk-res-table tbody tr')].map(tr => [...tr.children].map(c => c.textContent.trim()).join('|'));
    const r = { periode: d.querySelector('.sk-res-periode').textContent, ytd: lire(),
      classes: [...d.querySelectorAll('.sk-res-table tbody tr')].map(tr => (tr.children[4] || {}).className),
      barres: [...d.querySelectorAll('.sk-res-b')].map(b => b.getAttribute('style') + (b.classList.contains('sk-res-b-total') ? ' T' : '')),
      notes: [...d.querySelectorAll('.sk-res-notes li')].map(li => li.textContent.replace(/\s+/g, ' ').trim()),
      tetes: [...d.querySelectorAll('.sk-res-table thead th')].map(t => t.textContent),
      ctrl: [...d.querySelectorAll('[data-sk-vue]')].map(x => x.getAttribute('data-sk-vue') + ':' + (x.getAttribute('data-sk-val') || x.value)) };
    d.querySelector('button[data-sk-vue="cumul"][data-sk-val="0"]').click();
    r.mois = lire(); r.coutBon = d.querySelectorAll('.sk-res-table tbody tr')[1].children[4].className;
    r.focus = document.activeElement.getAttribute('data-sk-val');
    d.querySelector('.sk-res-table .sk-table-cle').click();
    r.detail = { lignes: api.items[0].lignes.length, tete: d.querySelector('.sk-detail-tete').textContent };
    d.querySelector('button[data-sk-vue="ref"][data-sk-val="precedent"]').click();
    r.n1 = lire(); r.periodeN1 = d.querySelector('.sk-res-periode').textContent; r.detailFerme = !d.querySelector('.sk-detail-tete');
    const sel = d.querySelector('select[data-sk-vue="mois"]'); sel.value = '2'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    r.fev = lire()[0];
    d.querySelector('button[data-sk-vue="onglet"][data-sk-val="1"]').click();
    r.bilan = { lignes: lire(), cumul: !!d.querySelector('[data-sk-vue="cumul"]') };
    // sans scénario : tout est du réel, comparé à N-1 ; sans aucune période lisible : tuile vide
    const d2 = document.createElement('div'); document.body.appendChild(d2);
    StatsKit.bloc(d2, L.filter(x => x.sc === 'Réel'), { type: 'resultat', compte: 'cpt', periode: 'mo', mesure: { type: 'somme', champ: 'x' }, lignes });
    r.sansScenario = { tetes: [...d2.querySelectorAll('thead th')].map(t => t.textContent), v: d2.querySelector('tbody tr').textContent };
    StatsKit.bloc(d2, [{ mo: 'mars', cpt: 'V', x: 1 }], { type: 'resultat', compte: 'cpt', periode: 'mo', mesure: { type: 'somme', champ: 'x' }, lignes });
    r.vide = !d2.querySelector('table') && !!d2.querySelector('.sk-vide');
    // détail d'une somme : les charges y comptent en moins, comme dans le tableau (ventes 100, charges 60 → marge 40, pas 160)
    const d3 = document.createElement('div'); document.body.appendChild(d3);
    const L3 = [{ mo: '2025-01', cpt: 'V', x: 100, id: 1 }, { mo: '2025-01', cpt: 'C', x: 60, id: 2 }];
    const api3 = StatsKit.bloc(d3, L3, { type: 'resultat', compte: 'cpt', periode: 'mo', mesure: { type: 'somme', champ: 'x' },
      lignes: [{ compte: 'V' }, { compte: 'C', cout: true }, { libelle: 'Marge', somme: ['V', 'C'], total: true },
        { libelle: 'Opposé', somme: ['Marge'], cout: true }], detail: { type: 'barres', dimension: { champ: 'cpt' } } });
    const marge = api3.items.find(i => i.libelle === 'Marge'), sous = api3.ouvrirDetail(marge.cle);
    r.margeDetail = { valeur: marge.valeur, barres: sous.items.map(i => i.cle + ':' + i.valeur).join(), tete: d3.querySelector('.sk-detail-tete').textContent,
      donnees: L3.map(x => x.x).join() };
    const opp = api3.items.find(i => i.libelle === 'Opposé'); api3.ouvrirDetail(opp.cle);
    r.oppose = opp.lignes.map(x => x.cpt + ':' + x.x).join();
    d.remove(); d2.remove(); d3.remove();
    return r;
  });
  A(res.periode === 'Janv. – Mars 2025 · Réel / Budget' && res.ytd[0] === 'Ventes|330|310|-20|-6,1 %' && res.ytd[1] === '− Coûts 1|120|120|0|0,0 %'
    && res.ytd[2] === '= Marge|210|190|-20|-9,5 %' && res.ytd[3] === 'Marge %|63,6 %|61,3 %|-2,3 pt|-3,7 %'
    && /sk-res-mauvais/.test(res.classes[0]) && !/sk-res-(bon|mauvais)/.test(res.classes[1]) && /sk-res-mauvais/.test(res.classes[2]),
    'compte de résultat (cumul, budget) : réel et budget de janvier à mars, charge retranchée, ratio en %, écarts en valeur, % et points → '
      + JSON.stringify([res.periode, res.ytd, res.classes]));
  A(res.barres.length === 3 && /^left:0\.00%;width:78\.00%$/.test(res.barres[0]) && /^left:47\.81%;width:30\.19%$/.test(res.barres[1])
    && /^left:0\.00%;width:47\.81% T$/.test(res.barres[2]) && res.notes.length === 1 && /^1 ?Coûts 120 = 0,0 % ?Hausse des prix$/.test(res.notes[0])
    && res.tetes.join('|') === 'Poste|Budget|Réel|Δ Budget|Δ Budget %'
    && res.ctrl.join() === 'onglet:0,onglet:1,annee:2025,mois:3,cumul:0,cumul:1,ref:budget,ref:precedent',
    'compte de résultat : cascade (poste depuis le cumul, charge vers le bas, total depuis 0), commentaire numéroté, en-têtes, sélecteurs → '
      + JSON.stringify([res.barres, res.notes, res.tetes, res.ctrl]));
  A(res.mois[0] === 'Ventes|110|90|-20|-18,2 %' && res.mois[1] === '− Coûts 1|40|30|-10|-25,0 %' && /sk-res-bon/.test(res.coutBon) && res.focus === '0'
    && res.detail.lignes === 6 && /^Ventes — 90/.test(res.detail.tete)
    && res.n1[0] === 'Ventes|80|90|+10|+12,5 %' && res.n1[2] === '= Marge|45|60|+15|+33,3 %' && res.periodeN1 === 'Mars 2025 · Réel / N-1 (2024)'
    && res.detailFerme && res.fev === 'Ventes|80|120|+40|+50,0 %',
    'compte de résultat : mois seul (charge plus basse = favorable), focus gardé, détail de janvier au mois (réel + budget), N-1, autre mois → '
      + JSON.stringify([res.mois, res.coutBon, res.focus, res.detail, res.n1, res.periodeN1, res.fev]));
  A(res.bilan.lignes.join('/') === 'Actif/V|80|120|+40|+50,0 %' && !res.bilan.cumul && res.sansScenario.tetes.join('|') === 'Poste|N-1|Réel|Δ N-1|Δ N-1 %'
    && /^Ventes240310\+70\+29,2 %$/.test(res.sansScenario.v) && res.vide
    && res.margeDetail.valeur === 40 && res.margeDetail.barres === 'V:100,C:-60' && /^Marge — 40/.test(res.margeDetail.tete)
    && res.margeDetail.donnees === '100,60' && res.oppose === 'V:-100,C:60',
    'compte de résultat : onglet « stock » (mois seul, sans choix du cumul), intertitre ; sans scénario → N-1 ; sans période lisible → vide ; '
      + 'détail d’une somme : charge en moins (100 − 60 = 40), somme « cout » inversée, données d’origine intactes → '
      + JSON.stringify([res.bilan, res.sansScenario, res.vide, res.margeDetail, res.oppose]));

  // Graphe de connaissances : nœuds (source et cible, même nom = même nœud), types (couleurs, légende), flèches regroupées (épaisseur),
  // boucle, nœud choisi (voisins en avant), détail, « Centrer sur » (voisinage), limite de nœuds, refus et tuile vide
  const gr = await p.evaluate(() => {
    const L = [{ s: 'A', ts: 'P', r: 'connaît', c: 'B', tc: 'P' }, { s: 'A', ts: 'P', r: 'travaille pour', c: 'X', tc: 'O' },
      { s: 'B', ts: 'P', r: 'travaille pour', c: 'X', tc: 'O' }, { s: 'B', ts: 'P', r: 'travaille pour', c: 'X', tc: 'O' },
      { s: 'X', ts: 'O', r: 'située à', c: 'V', tc: 'L' }, { s: 'C', ts: 'P', r: 'connaît', c: 'D', tc: 'P' },
      { s: 'A', ts: 'P', r: 'admire', c: 'A', tc: 'P' }, { s: '', ts: 'P', r: 'x', c: 'B', tc: 'P' }];
    const cfg = { type: 'graphe', titre: 'KG', source: 's', typeSource: 'ts', relation: 'r', cible: { champ: 'c' }, typeCible: 'tc', couleurs: { P: '#123456' } };
    const d = document.createElement('div'); d.style.width = '800px'; document.body.appendChild(d);
    StatsKit.bloc(d, L, cfg);
    const svg = () => d.querySelector('svg.sk-graphe');
    const noeud = n => [...d.querySelectorAll('.sk-gr-noeud')].find(g => g.getAttribute('aria-label').startsWith(n + ' ('));
    const lien = t => [...d.querySelectorAll('.sk-gr-lien')].find(g => g.getAttribute('data-sk-tip').startsWith(t));
    const vb = svg().getAttribute('viewBox').split(' ').map(Number);
    const r = { n: d.querySelectorAll('.sk-gr-noeud').length, l: d.querySelectorAll('.sk-gr-lien').length,
      labA: noeud('A').getAttribute('aria-label'), labX: noeud('X').getAttribute('aria-label'),
      fillA: noeud('A').querySelector('.sk-gr-pt').getAttribute('fill'), legende: [...d.querySelectorAll('.sk-legende .sk-serie')].map(b => b.textContent),
      tipBX: lien('B —').getAttribute('data-sk-tip'), epBX: lien('B —').querySelector('.sk-gr-trait').getAttribute('stroke-width'),
      epAB: lien('A — connaît').querySelector('.sk-gr-trait').getAttribute('stroke-width'), boucle: !!lien('A — admire → A'),
      dedans: [...d.querySelectorAll('.sk-gr-pt')].every(c => +c.getAttribute('cx') > 0 && +c.getAttribute('cx') < vb[2] && +c.getAttribute('cy') > 0
        && +c.getAttribute('cy') < vb[3]), pos: [...d.querySelectorAll('.sk-gr-pt')].map(c => c.getAttribute('cx')).join(),
      sr: d.querySelectorAll('.sk-gr .sk-sr li').length, role: svg().getAttribute('role'), aria: svg().getAttribute('aria-label'),
      pointe: !!svg().querySelector('marker path') && /^url\(#skgr\d+\)$/.test(lien('A — connaît').querySelector('.sk-gr-trait').getAttribute('marker-end')) };
    StatsKit.bloc(d, L, cfg); r.meme = [...d.querySelectorAll('.sk-gr-pt')].map(c => c.getAttribute('cx')).join() === r.pos;   // déterministe
    noeud('A').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const cls = g => (g.classList.contains('sk-choisi') ? 'C' : '') + (g.classList.contains('sk-voisin') ? 'V' : '');
    r.focus = { svg: svg().classList.contains('sk-gr-focus'), A: cls(noeud('A')), B: cls(noeud('B')), X: cls(noeud('X')), C: cls(noeud('C')),
      lAB: cls(lien('A — connaît')), lCD: cls(lien('C —')), lXV: cls(lien('X —')), pressed: noeud('A').getAttribute('aria-pressed') };
    noeud('A').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    r.defocus = !svg().classList.contains('sk-gr-focus') && !d.querySelector('.sk-voisin');
    noeud('C').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    r.clavier = svg().classList.contains('sk-gr-focus') && noeud('D').classList.contains('sk-voisin');
    // détail au clic sur un nœud : ses lignes (boucle comptée une fois)
    const api2 = StatsKit.bloc(d, L, Object.assign({}, cfg, { detail: { type: 'barres', dimension: { champ: 'r' } } }));
    noeud('A').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    r.detail = { tete: d.querySelector('.sk-detail-tete').textContent, lignes: api2.items.find(i => i.libelle === 'A').lignes.length,
      expanded: noeud('A').getAttribute('aria-expanded'), focus: svg().classList.contains('sk-gr-focus') };
    // « Centrer sur » : voisinage d'un nœud (1 ou 2 sauts), focus rendu à la liste ; « Tout le graphe » : retour
    const sel = d.querySelector('select[data-sk-vue="centre"]'); r.choix = [...sel.options].map(o => o.textContent);
    sel.value = 'V'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    r.centreV1 = [...d.querySelectorAll('.sk-gr-noeud')].map(g => g.getAttribute('aria-label').split(' (')[0]).sort().join();
    r.labXcentre = noeud('X').getAttribute('aria-label');
    r.focusListe = document.activeElement === d.querySelector('select[data-sk-vue="centre"]');
    d.querySelector('button[data-sk-vue="sauts"][data-sk-val="2"]').click();
    r.centreV2 = [...d.querySelectorAll('.sk-gr-noeud')].map(g => g.getAttribute('aria-label').split(' (')[0]).sort().join();
    r.centre = !!d.querySelector('.sk-gr-centre[aria-label^="V ("]');
    const sel2 = d.querySelector('select[data-sk-vue="centre"]'); sel2.value = ''; sel2.dispatchEvent(new Event('change', { bubbles: true }));
    r.tout = d.querySelectorAll('.sk-gr-noeud').length; r.sansSauts = !d.querySelector('[data-sk-vue="sauts"]');
    // légende : un type seul → ses nœuds et les flèches entre eux
    d.querySelector('.sk-legende [data-sk-serie="0"]').click();
    r.typeP = d.querySelectorAll('.sk-gr-noeud').length + '/' + d.querySelectorAll('.sk-gr-lien').length;
    // relations, voisins et détail recalculés sur les flèches retenues (A reste relié à B et à lui-même, plus à X masqué)
    noeud('A').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    r.filtreA = { lab: noeud('A').getAttribute('aria-label'), lignes: api2.items.find(i => i.libelle === 'A').lignes.map(x => x.r + '>' + x.c).join(),
      tete: d.querySelector('.sk-detail-tete').textContent };
    // limite de nœuds : les plus reliés, avec une note
    StatsKit.bloc(d, L, Object.assign({}, cfg, { maxNoeuds: 3 }));
    r.limite = { noms: [...d.querySelectorAll('.sk-gr-noeud')].map(g => g.getAttribute('aria-label').split(' (')[0]).sort().join(),
      note: (d.querySelector('.sk-gr-note') || {}).textContent };
    StatsKit.bloc(d, L, { type: 'graphe', source: 's', mesure: { type: 'moyenne', champ: 'x' } }); r.refusMoy = (d.querySelector('.sk-erreur') || {}).textContent;
    StatsKit.bloc(d, L, { type: 'graphe', source: 's' }); r.refusCible = (d.querySelector('.sk-erreur') || {}).textContent;
    StatsKit.bloc(d, [], { type: 'graphe', source: 's', cible: 'c' }); r.vide = !!d.querySelector('.sk-vide');
    StatsKit.bloc(d, L.slice(0, 2), { type: 'graphe', source: 's', cible: 'c', relation: 'r' });
    r.sansType = { legende: d.querySelectorAll('.sk-legende').length, rel: [...d.querySelectorAll('.sk-gr-rel:not(.sk-gr-cache)')].map(t => t.textContent).join() };
    d.remove();
    return r;
  });
  A(gr.n === 6 && gr.l === 6 && gr.labA === 'A (P) : 3 relations · 2 voisins' && gr.labX === 'X (O) : 4 relations · 3 voisins' && gr.fillA === '#123456'
    && gr.legende.join() === 'P,O,L' && gr.tipBX === 'B — travaille pour → X : 2 relations' && gr.epBX === '4.0' && gr.epAB === '1.0' && gr.boucle
    && gr.dedans && gr.meme && gr.sr === 6 && gr.role === 'group' && gr.aria === 'Graphe de connaissances : 6 nœuds, 6 relations' && gr.pointe,
    'graphe : 6 nœuds (ligne sans source ignorée), 6 flèches (doublon regroupé, plus épais ; boucle), relations et voisins, couleur du type, '
      + 'légende, pointes, liste pour lecteurs d’écran, dans le cadre, même dessin à chaque fois → ' + JSON.stringify(gr).slice(0, 900));
  A(gr.focus.svg && gr.focus.A === 'C' && gr.focus.B === 'V' && gr.focus.X === 'V' && gr.focus.C === '' && gr.focus.lAB === 'V' && gr.focus.lCD === ''
    && gr.focus.lXV === '' && gr.focus.pressed === 'true' && gr.defocus && gr.clavier
    && /^A — 3/.test(gr.detail.tete) && gr.detail.lignes === 3 && gr.detail.expanded === 'true' && gr.detail.focus,
    'graphe : clic sur un nœud → lui, ses voisins et leurs flèches en avant ; 2ᵉ clic → tout revient ; Entrée au clavier ; détail (ses 3 lignes) → '
      + JSON.stringify([gr.focus, gr.defocus, gr.clavier, gr.detail]));
  A(gr.choix.join('|') === 'Tout le graphe|A (P)|B (P)|C (P)|D (P)|V (L)|X (O)' && gr.centreV1 === 'V,X' && gr.focusListe && gr.centreV2 === 'A,B,V,X' && gr.centre
    && gr.tout === 6 && gr.sansSauts && gr.typeP === '4/3' && gr.limite.noms === 'A,B,X'
    && gr.labXcentre === 'X (O) : 1 relation · 1 voisin' && gr.filtreA.lab === 'A (P) : 2 relations · 1 voisin'
    && gr.filtreA.lignes === 'connaît>B,admire>A' && /^A — 2/.test(gr.filtreA.tete)
    && gr.limite.note === 'Les 3 nœuds les plus reliés sur 6 : choisissez un nœud dans « Centrer sur » pour voir son voisinage.'
    && /moyenne/.test(gr.refusMoy) && /« source » et « cible »/.test(gr.refusCible) && gr.vide && gr.sansType.legende === 0
    && gr.sansType.rel === 'connaît,travaille pour',
    'graphe : « Centrer sur » (1 puis 2 sauts, focus gardé), retour au graphe entier ; légende (un type) : relations, voisins et détail '
      + 'recalculés sur les flèches retenues ; limite de nœuds et note ; '
      + 'mesure non additive et cible absente refusées ; vide ; sans type : pas de légende, relations écrites → '
      + JSON.stringify([gr.choix, gr.centreV1, gr.labXcentre, gr.centreV2, gr.tout, gr.typeP, gr.filtreA, gr.limite, gr.refusMoy, gr.refusCible, gr.sansType]));

  // ── KPI : variation (comparer) et objectif ──
  const kv = await p.evaluate(() => {
    const L = [{ an: 2024, v: 100, reg: 'A', ok: 'o' }, { an: 2024, v: 100, reg: 'B', ok: 'n' }, { an: 2025, v: 150, reg: 'A', ok: 'o' },
      { an: 2025, v: 75, reg: 'B', ok: 'o' }, { an: 2023, v: 10, reg: 'A', ok: 'n' }];
    const hote = document.createElement('div'); document.body.appendChild(hote);
    const mk = cfg => { const d = document.createElement('div'); hote.appendChild(d); return { d, a: StatsKit.bloc(d, L, Object.assign({ type: 'kpi' }, cfg)) }; };
    const q = (d, s) => (d.querySelector(s) || {}).textContent, cls = (d, s) => (d.querySelector(s) || {}).className, r = {};
    let k = mk({ titre: 'Ventes', mesure: { type: 'somme', champ: 'v' }, comparer: { periode: 'an' }, objectif: 300, tendance: { dimension: { champ: 'an' } } });
    const i0 = k.a.items[0];
    r.simple = [i0.valeur, i0.reference, i0.ecart, i0.variation, i0.favorable, i0.lignes.length, q(k.d, '.sk-kpi-var'), cls(k.d, '.sk-kpi-var'),
      q(k.d, '.sk-kpi-obj'), k.d.querySelector('.sk-kpi-obj-barre span').style.width, i0.atteint, q(k.d, '.sk-kpi-var .sk-sr'),
      k.d.querySelector('[data-sk-tip]').getAttribute('data-sk-tip'), k.d.querySelectorAll('svg.sk-tendance polyline').length];
    k = mk({ titre: 'Charges', mesure: { type: 'somme', champ: 'v' }, comparer: { periode: 'an', sens: 'baisse', affichage: 'les-deux' },
      objectif: { valeur: 200, libelle: 'Plafond' } });
    r.baisse = [q(k.d, '.sk-kpi-var'), cls(k.d, '.sk-kpi-var'), q(k.d, '.sk-kpi-obj'), cls(k.d, '.sk-kpi-obj'), k.d.querySelector('.sk-kpi-obj-barre span').style.width];
    k = mk({ titre: 'Délai', mesure: { type: 'somme', champ: 'v' }, objectif: { valeur: 500, sens: 'baisse' } });   // toutes les lignes : 435
    r.plafondOk = [q(k.d, '.sk-kpi-obj'), cls(k.d, '.sk-kpi-obj'), !k.d.querySelector('.sk-kpi-var')];
    k = mk({ titre: 'Part', mesure: { type: 'part', champ: 'ok', valeur: 'o' }, suffixe: ' %', comparer: { periode: 'an' } });
    r.part = q(k.d, '.sk-kpi-var');
    k = mk({ titre: 'Fixe', mesure: { type: 'somme', champ: 'v' }, comparer: { valeur: 500 } });
    r.fixe = [q(k.d, '.sk-kpi-var'), q(k.d, '.sk-kpi-val'), k.a.items[0].infoRef];
    k = mk({ titre: 'Lignes de réf.', mesure: { type: 'somme', champ: 'v' }, comparer: { lignes: [{ v: 40 }, { v: 60 }], libelle: 'vs plan' } });
    r.lignesRef = q(k.d, '.sk-kpi-var');
    k = mk({ titre: 'Neutre', mesure: { type: 'somme', champ: 'v' }, comparer: { periode: 'an', sens: 'neutre', affichage: 'ecart' } });
    r.neutre = [q(k.d, '.sk-kpi-var'), cls(k.d, '.sk-kpi-var')];
    k = mk({ titre: 'Par région', mesure: { type: 'somme', champ: 'v' }, dimension: { champ: 'reg' }, comparer: { periode: 'an' }, objectif: 1 });
    r.dim = [...k.d.querySelectorAll('.sk-kpi-item')].map(e => e.textContent).join(' / ') + ' | obj:' + k.d.querySelectorAll('.sk-kpi-obj').length;
    k = mk({ titre: 'Multi', comparer: { periode: 'an' }, mesures: [{ libelle: 'Somme', mesure: { type: 'somme', champ: 'v' }, objectif: 250 },
      { libelle: 'Lignes', mesure: { type: 'compte' }, comparer: { periode: { champ: 'an', courante: 2024 } } }] });
    r.multi = [...k.d.querySelectorAll('.sk-kpi-item')].map(e => e.textContent).join(' / ');
    k = mk({ titre: 'Stable', mesure: { type: 'compte' }, comparer: { periode: { champ: 'an', courante: 2025, reference: 2024 } } });
    r.stable = [q(k.d, '.sk-kpi-var'), cls(k.d, '.sk-kpi-var')];
    k = mk({ titre: 'Sans réf', mesure: { type: 'compte' }, comparer: { periode: { champ: 'an', courante: 2023 } } });
    r.sansRef = [!!k.d.querySelector('.sk-kpi-var'), q(k.d, '.sk-kpi-val')];
    k = mk({ titre: 'Sans', mesure: { type: 'compte' } });
    r.sans = !k.d.querySelector('.sk-kpi-var, .sk-kpi-obj') && q(k.d, '.sk-kpi-val') === '5';
    const d2 = document.createElement('div'); hote.appendChild(d2);
    StatsKit.indicateurs(d2, L, [{ libelle: 'Total', mesure: { type: 'somme', champ: 'v' }, comparer: { periode: 'an' }, objectif: 200 }]);
    r.indic = d2.textContent;
    hote.remove();
    return r;
  });
  A(kv.simple.slice(0, 6).join() === '225,200,25,12.5,true,2' && kv.simple[6] === '▲ +12,5 % vs 2024 (favorable)' && kv.simple[7] === 'sk-kpi-var sk-bon'
    && kv.simple[8] === 'Objectif 300 · 75 %' && kv.simple[9] === '75%' && kv.simple[10] === false && kv.simple[11] === ' (favorable)'
    && kv.simple[12] === 'Référence (2024) : 200' && kv.simple[13] === 1,
    'KPI comparer.periode : chiffre de la dernière période (2025 : 225), référence de la précédente (2024 : 200), +12,5 % favorable (vert, '
      + 'flèche, « favorable » pour les lecteurs d’écran), infobulle, objectif 75 % (barre), mini-courbe sur toutes les périodes → ' + JSON.stringify(kv.simple));
  A(kv.baisse[0] === '▲ +12,5 % (+25) vs 2024 (défavorable)' && kv.baisse[1] === 'sk-kpi-var sk-mauvais' && kv.baisse[2] === 'Plafond 200 · 113 %'
    && kv.baisse[3] === 'sk-kpi-obj sk-mauvais' && kv.baisse[4] === '100%'
    && kv.plafondOk[0] === '✓ Objectif 500 · 87 % (objectif atteint)' && kv.plafondOk[1] === 'sk-kpi-obj sk-bon' && kv.plafondOk[2],
    'KPI sens « baisse » : hausse défavorable (rouge), « % et écart », plafond dépassé en rouge ; sous le plafond : atteint (vert, coché) → '
      + JSON.stringify([kv.baisse, kv.plafondOk]));
  A(kv.part === '▲ +50,0 pts vs 2024 (favorable)' && kv.fixe[0] === '▼ −13,0 % vs 500 (défavorable)' && kv.fixe[1] === '435'
    && kv.fixe[2] === 'Référence : 500' && kv.lignesRef === '▲ +335 % vs plan (favorable)' && kv.neutre[0] === '▲ +25 vs 2024' && kv.neutre[1] === 'sk-kpi-var'
    && kv.stable[0] === '= 0,0 % vs 2024' && kv.stable[1] === 'sk-kpi-var',
    'KPI : part en points, valeur fixe (toutes les lignes), lignes de référence et libellé, sens neutre (sans couleur), stable → '
      + JSON.stringify([kv.part, kv.fixe, kv.lignesRef, kv.neutre, kv.stable]));
  A(kv.dim === '150A▲ +50,0 % vs 2024 (favorable) / 75B▼ −25,0 % vs 2024 (défavorable) | obj:0'
    && kv.multi === '225Somme▲ +12,5 % vs 2024 (favorable)Objectif 250 · 90 % / 2Lignes▲ +100 % vs 2023 (favorable)'
    && kv.sansRef[0] === false && kv.sansRef[1] === '1' && kv.sans && kv.indic === '225Total▲ +12,5 % vs 2024 (favorable)✓ Objectif 200 · 113 % (objectif atteint)',
    'KPI : un chiffre par valeur (chacun contre sa valeur de 2024, sans objectif commun), plusieurs mesures (comparer de la tuile ou de la '
      + 'mesure, période courante choisie), sans période précédente : pas de variation, sans comparer : rien ; StatsKit.indicateurs aussi → '
      + JSON.stringify([kv.dim, kv.multi, kv.sansRef, kv.indic]));

  // ── Lignes de référence et annotations (bibliothèque) ──
  const rf = await p.evaluate(() => {
    const L = ['2024-01', '2024-02', '2024-03', '2024-04'].flatMap((m, i) => [{ m, v: 10 + i * 10, w: i, g: 'A', x: i, y: i * 2 }, { m, v: 5, w: 1, g: 'B', x: i + 1, y: i }]);
    const hote = document.createElement('div'); hote.style.width = '600px'; document.body.appendChild(hote);
    const mk = cfg => { const d = document.createElement('div'); hote.appendChild(d); StatsKit.bloc(d, L, cfg); return d; };
    const tx = (d, s) => [...d.querySelectorAll(s)].map(e => e.textContent), r = {};
    const base = { dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' } };
    // lignes : sommes 15, 25, 35, 45 → moyenne 30, médiane 30, min 15, max 45 ; objectif 100 : l'échelle s'étend jusqu'à lui
    let d = mk(Object.assign({ type: 'lignes', references: [{ valeur: 'moyenne' }, { valeur: 'mediane', libelle: 'Milieu' }, { valeur: 'max' }, { valeur: 'min' },
      { valeur: 100, libelle: 'Objectif', couleur: '#c62828', style: 'plein' }, { de: 60, a: 80, libelle: 'Zone' }, { valeur: 5, axe: 'x' }, { valeur: 'moyen' }],
      annotations: [{ cle: '2024-02', texte: 'Promo' }, { cle: '2099-01', texte: 'Absente' }, { cle: '2024-03', texte: '' }] }, base));
    const ligne = [...d.querySelectorAll('line.sk-ref')];
    r.lignes = [tx(d, '.sk-ref-txt').join('|'), ligne.length, ligne[4].getAttribute('style'), ligne[4].getAttribute('stroke-dasharray'), ligne[0].getAttribute('stroke-dasharray'),
      d.querySelectorAll('.sk-ref-zone').length, tx(d, '.sk-axe-txt').filter(t => t === '100').length, tx(d, '.sk-annot-txt').join('|'),
      d.querySelector('.sk-annot').getAttribute('data-sk-tip'), ligne[0].getAttribute('data-sk-tip'), d.querySelector('.sk-ref-zone').getAttribute('data-sk-tip')];
    // aires empilées : la moyenne porte sur les totaux ; colonnes en % : pas de référence ; combine : axe de droite
    d = mk(Object.assign({ type: 'aires', series: { champ: 'g' }, references: [{ valeur: 'max' }] }, base)); r.aires = tx(d, '.sk-ref-txt').join('|');
    d = mk(Object.assign({ type: 'barres100', orientation: 'verticale', references: [{ valeur: 1 }] }, base)); r.cent = d.querySelectorAll('.sk-ref, .sk-ref-trait').length;
    d = mk(Object.assign({ type: 'barres', orientation: 'verticale', references: [{ valeur: 'moyenne' }], annotations: [{ cle: '2024-04', texte: 'Fin' }] }, base));
    r.colonnes = [tx(d, '.sk-ref-txt').join('|'), tx(d, '.sk-annot-txt').join('|')];
    d = mk(Object.assign({ type: 'combine', mesureLigne: { type: 'moyenne', champ: 'w' }, references: [{ valeur: 30, libelle: 'S' }, { valeur: 'max', axe: 'droite' }] }, base));
    r.combine = [tx(d, '.sk-ref-txt').join('|'), [...d.querySelectorAll('.sk-ref-txt')].map(e => e.getAttribute('text-anchor')).join()];
    // barres horizontales : un trait par piste, libellés au-dessus, une rangée par libellé ; négatives : pas de trait
    d = mk(Object.assign({ type: 'barres', references: [{ valeur: 'moyenne' }, { valeur: 90, libelle: 'But', couleur: '#2e7d32' }, { de: 0, a: 10 }] }, base));
    r.barres = [d.querySelectorAll('.sk-ligne:not(.sk-ref-entete) .sk-ref-trait').length, d.querySelectorAll('.sk-ref-bande').length, tx(d, '.sk-ref-lib').join('|'),
      d.querySelector('.sk-ref-trait:nth-of-type(2)') ? 1 : 0, (d.querySelector('.sk-ligne:not(.sk-ref-entete) .sk-ref-trait').style.left),
      d.querySelectorAll('.sk-ref-lib')[1].style.color];
    // nuage : lignes y et x, annotation d'un point (hors échelle : ignorée)
    d = mk({ type: 'nuage', x: { champ: 'x' }, y: { champ: 'y' }, references: [{ valeur: 'moyenne' }, { valeur: 2, axe: 'x', libelle: 'x=2' }],
      annotations: [{ x: 3, y: 6, texte: 'Pic' }, { x: 99, y: 99, texte: 'Loin' }] });
    r.nuage = [tx(d, '.sk-ref-txt').join('|'), d.querySelectorAll('.sk-annot-point').length, tx(d, '.sk-annot-txt').join('|'),
      [...d.querySelectorAll('.sk-sr li')].map(l => l.textContent).filter(t => /Référence|Pic/.test(t)).length];
    // sans references ni annotations : rien ; liste pour lecteurs d'écran (lignes sans clic : role img)
    d = mk(Object.assign({ type: 'lignes' }, base)); r.sans = d.querySelectorAll('.sk-ref, .sk-ref-zone, .sk-annot').length;
    hote.remove();
    return r;
  });
  A(rf.lignes[0] === 'Moyenne : 30|Milieu : 30|Maximum : 45|Minimum : 15|Objectif : 100|Zone' && rf.lignes[1] === 5
    && rf.lignes[2] === 'stroke:#c62828' && rf.lignes[3] === 'none' && rf.lignes[4] === '6 4' && rf.lignes[5] === 1 && rf.lignes[6] === 1
    && rf.lignes[7] === 'Promo' && rf.lignes[8] === '2024-02 — Promo' && rf.lignes[9] === 'Référence — Moyenne : 30' && rf.lignes[10] === 'Zone : de 60 à 80',
    'références : moyenne, médiane (libellé), max, min calculés sur la courbe, valeur fixe (couleur, trait plein) dans l’échelle, zone ; axe inconnu '
      + 'et calcul inconnu ignorés ; annotation d’une catégorie (absente ou sans texte : ignorée), infobulles → ' + JSON.stringify(rf.lignes));
  A(rf.aires === 'Maximum : 45' && rf.cent === 0 && rf.colonnes[0] === 'Moyenne : 30' && rf.colonnes[1] === 'Fin'
    && rf.combine[0] === 'S : 30|Maximum : 2' && rf.combine[1] === 'end,start',
    'aires empilées (sur les totaux), pas sur des barres en %, colonnes (référence et annotation), combine (axe de gauche et de droite) → '
      + JSON.stringify([rf.aires, rf.cent, rf.colonnes, rf.combine]));
  A(rf.barres[0] === 8 && rf.barres[1] === 4 && rf.barres[2] === 'Moyenne : 30|But : 90|0 – 10' && rf.barres[4] === '33.33%' && /46, 125, 50/.test(rf.barres[5])
    && rf.nuage[0] === 'Moyenne : 2,3|x=2 : 2' && rf.nuage[1] === 1 && rf.nuage[2] === 'Pic' && rf.nuage[3] === 3 && rf.sans === 0,
    'barres horizontales : un trait par piste (échelle étendue à 90), zone, libellés au-dessus ; nuage : lignes y et x, annotation d’un point '
      + '(hors échelle ignorée), liste pour lecteurs d’écran ; sans réglage : rien → ' + JSON.stringify([rf.barres, rf.nuage, rf.sans]));


  // ── Mise en forme conditionnelle des tableaux (bibliothèque) ──
  const mf = await p.evaluate(() => {
    const L = [['A', 10], ['B', -5], ['C', 20], ['D', 0], ['E', 40]].map(([g, v]) => ({ g, v, h: 'X' }));
    const hote = document.createElement('div'); hote.style.width = '700px'; document.body.appendChild(hote);
    const mk = cfg => { const d = document.createElement('div'); hote.appendChild(d); StatsKit.bloc(d, L, cfg); return d; };
    const S = { type: 'somme', champ: 'v' }, r = {};
    let d = mk({ type: 'table', dimension: { champ: 'g' }, mesures: [
      { libelle: 'B', mesure: S, miseEnForme: { barres: true } },
      { libelle: 'R', mesure: S, miseEnForme: { regles: [{ si: '<', valeur: 0, couleur: '#c62828', gras: true }, { si: '>=', valeur: 20, fond: '#2e7d32' },
        { si: '??', valeur: 1, couleur: 'red' }] } },
      { libelle: 'I', mesure: S, miseEnForme: { icones: true } },
      { libelle: 'J', mesure: S, miseEnForme: { icones: { seuils: [20, 0], sens: 'baisse' } } },
      { libelle: 'E', mesure: S, miseEnForme: { echelle: true } },
      { libelle: 'N', mesure: S }] });
    const rangee = g => [...d.querySelectorAll('tbody tr')].find(tr => tr.querySelector('th').textContent === g).querySelectorAll('td');
    const barre = td => { const b = td.querySelector('.sk-mef-barre'); return b ? [b.style.left, b.style.width, b.style.background] : null; };
    r.barres = [barre(rangee('A')[0]), barre(rangee('B')[0]), barre(rangee('D')[0])];
    r.regles = ['A', 'B', 'C', 'E'].map(g => { const td = rangee(g)[1]; return [td.getAttribute('style') || '', td.classList.contains('sk-mef-gras')]; });
    r.icones = ['A', 'B', 'C', 'D', 'E'].map(g => { const td = rangee(g)[2], i = td.querySelector('.sk-mef-ic'); return i.textContent + i.className.replace('sk-mef-ic sk-mef-', ':'); });
    r.sr = rangee('C')[2].textContent;
    r.baisse = ['B', 'D', 'E'].map(g => { const i = rangee(g)[3].querySelector('.sk-mef-ic'); return i.textContent + i.className.replace('sk-mef-ic sk-mef-', ':'); });
    r.echelle = [rangee('B')[4].getAttribute('style'), rangee('E')[4].className, rangee('A')[4].className];
    r.neutre = [rangee('A')[5].className, rangee('A')[5].innerHTML];
    r.pied = d.querySelectorAll('tfoot .sk-mef, tfoot .sk-mef-ic, tfoot .sk-mef-barre').length;
    r.notes = [...d.querySelectorAll('.sk-mef-note')].map(e => e.textContent);
    r.tip = d.querySelector('.sk-sr') ? 'ok' : '';
    // tableau croisé : règles et icônes sur les cases, jamais sur les totaux ; légende au nom de la mesure
    d = mk({ type: 'croise', dimension: { champ: 'g' }, colonnes: { champ: 'h' }, mesure: S, libelleMesure: 'Solde',
      miseEnForme: { icones: true, regles: [{ si: '<', valeur: 0, couleur: '#c62828' }] } });
    r.croise = [d.querySelectorAll('tbody td.sk-mef').length, d.querySelectorAll('td.sk-total.sk-mef, tfoot .sk-mef-ic').length,
      (d.querySelector('.sk-mef-note') || {}).textContent, [...d.querySelectorAll('tbody td')].filter(td => /color:#c62828/.test(td.getAttribute('style') || '')).length];
    // chaleur gardée : une règle avec un fond la remplace dans sa case (texte lisible) ; barres par-dessus
    d = mk({ type: 'croise', dimension: { champ: 'g' }, colonnes: { champ: 'h' }, mesure: S, chaleur: true, totaux: false,
      miseEnForme: { echelle: true, barres: true, regles: [{ si: '>=', valeur: 40, fond: '#fff59d' }] } });
    const cases = [...d.querySelectorAll('tbody td')];
    r.chaleur = [cases[4].getAttribute('style'), cases[4].classList.contains('sk-fonce'), /color-mix/.test(cases[2].getAttribute('style')),
      d.querySelectorAll('.sk-mef-barre').length, d.querySelectorAll('.sk-echelle').length];
    // sans valeur : rien ; miseEnForme vide : aucune classe
    d = mk({ type: 'table', dimension: { champ: 'g' }, mesure: S, miseEnForme: {} });
    r.vide = d.querySelectorAll('.sk-mef, .sk-mef-note').length;
    hote.remove();
    return r;
  });
  A(JSON.stringify(mf.barres[0].slice(0, 2)) === '["11.11%","22.22%"]' && JSON.stringify(mf.barres[1].slice(0, 2)) === '["0%","11.11%"]'
    && mf.barres[0][2] !== mf.barres[1][2] && mf.barres[2][1] === '0%',
    'barres de données : depuis l’axe (ici à 11 % : le minimum est négatif), longueur ∝ valeur, couleur négative à gauche → ' + JSON.stringify(mf.barres));
  A(mf.regles[0][0] === '' && /color:#c62828/.test(mf.regles[1][0]) && mf.regles[1][1] && /background:#2e7d32/.test(mf.regles[2][0])
    && /color:#fff/.test(mf.regles[2][0]) && !mf.regles[2][1] && /background:#2e7d32/.test(mf.regles[3][0]),
    'règles : la 1ʳᵉ vraie s’applique (couleur + gras ; fond avec texte lisible), règle inconnue ignorée → ' + JSON.stringify(mf.regles));
  A(mf.icones.join(' ') === '●:moyen ▼:mauvais ▲:bon ▼:mauvais ▲:bon' && mf.baisse.join(' ') === '▼:bon ●:moyen ▲:mauvais' && /\(élevé\)/.test(mf.sr)
    && mf.notes[0] === 'I : ▲ à partir de 17 · ● de 3 à 17 · ▼ sous 3' && mf.notes[1] === 'J : ▲ à partir de 20 · ● de 0 à 20 · ▼ sous 0' && mf.notes.length === 2,
    'icônes : tiers automatiques ou seuils (dans le désordre), sens « baisse » (haut = défavorable), forme ET couleur, texte pour lecteurs d’écran, '
      + 'légende sous le tableau → ' + JSON.stringify([mf.icones, mf.baisse, mf.sr, mf.notes]));
  A(/background:color-mix\(in srgb, var\(--sk-negatif\)/.test(mf.echelle[0]) && /sk-fonce/.test(mf.echelle[1]) && !/sk-fonce/.test(mf.echelle[2])
    && mf.neutre[0] === 'sk-num' && !/sk-mef/.test(mf.neutre[1]) && mf.pied === 0 && mf.vide === 0,
    'échelle de couleur (négatif d’une autre couleur, texte clair sur case foncée) ; colonne sans réglage et total intacts ; réglage vide : rien → '
      + JSON.stringify([mf.echelle, mf.neutre, mf.pied, mf.vide]));
  A(mf.croise[0] === 5 && mf.croise[1] === 0 && mf.croise[2] === 'Solde : ▲ à partir de 16,7 · ● de 3,3 à 16,7 · ▼ sous 3,3' && mf.croise[3] === 1
    && /background:#fff59d/.test(mf.chaleur[0]) && !/color-mix/.test(mf.chaleur[0]) && !mf.chaleur[1] && mf.chaleur[2] && mf.chaleur[3] === 5 && mf.chaleur[4] === 1,
    'tableau croisé : règles et icônes sur les cases (pas les totaux), légende au nom de la mesure ; avec chaleur : échelle du croisé gardée, fond '
      + 'd’une règle prioritaire, barres → ' + JSON.stringify([mf.croise, mf.chaleur]));

  await fin();
})();
