/*
 * tests/demo-source.test.js — source et date des données : pied de tuile de StatsKit (texte, lien, date fixe ou la plus récente
 * d'une colonne, pied réservé à l'image exportée) ; démo : source du jeu sous le titre, onglet Tableau › Source et date, case
 * « dans l'image exportée » d'une tuile, validation, gardée dans le navigateur, export / import du classeur, fichier importé.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-source.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');
const fs = require('fs');

(async () => {
  const { p, ctx, URL_DEMO, fin } = await ouvrirDemo();

  // ── Bibliothèque : pied de tuile ──
  const lib = await p.evaluate(async () => {
    const L = [{ m: '2025-11', v: 3 }, { m: '2026-03', v: 5 }, { m: '2026-01', v: 2 }];
    const h = document.createElement('div'); h.style.width = '500px'; document.body.prepend(h);
    const mk = c => { const d = document.createElement('div'); h.appendChild(d);
      return [d, StatsKit.bloc(d, L, Object.assign({ type: 'barres', titre: 'T', dimension: { champ: 'm' } }, c))]; };
    const pied = d => d.querySelector('.sk-pied'), r = {};
    let [d, a] = mk({ source: { texte: 'Statbel', lien: 'https://statbel.fgov.be' }, date: { champ: 'm' } });
    r.lien = pied(d).innerHTML; a.maj(L.slice(0, 1)); r.filtre = pied(d).textContent;
    a.ouvrirDetail && (r.detail = d.querySelectorAll('.sk-detail .sk-pied').length);
    [d] = mk({ source: 'Enquête X', date: '2026-03-31' }); r.fixe = pied(d).textContent;
    [d] = mk({ source: { texte: 'Y', lien: 'javascript:alert(1)' }, date: new Date(2026, 0, 5), pied: 'image' });
    r.image = [pied(d).innerHTML, getComputedStyle(pied(d)).display, d.querySelector('.sk-pied a') === null];
    [d] = mk({ date: 'T1 2026' }); r.libre = pied(d).textContent;
    [d] = mk({ date: { champ: 'm', libelle: 'Jusqu’à' } }); r.libelle = pied(d).textContent;
    [d] = mk({ date: '2026-02' }); r.mois = pied(d).textContent;
    [d] = mk({ source: false, date: { champ: 'absente' } }); r.rien = d.querySelectorAll('.sk-pied').length;
    [d] = mk({ textes: { piedSource: 'Bron: {s}', piedDate: 'Gegevens van {d}' }, source: 'Statbel', date: '2026-03-31', langue: 'nl' }); r.nl = pied(d).textContent;
    r.api = [StatsKit.pied({ source: 'S', date: { champ: 'm' } }, L), StatsKit.pied({}, L), StatsKit.pied({ source: 'S', pied: 'image' }, L)];
    // export PNG : le pied réservé à l'image y est visible, l'image s'allonge d'autant
    const xml = [], hauteurs = [], ser = XMLSerializer.prototype.serializeToString, ctx2d = HTMLCanvasElement.prototype.getContext;
    XMLSerializer.prototype.serializeToString = function (n) { const s = ser.call(this, n); xml.push(s); return s; };
    let a0; [d, a0] = mk({}); const wEcran = d.offsetWidth;
    HTMLCanvasElement.prototype.getContext = function () { hauteurs.push(Math.round(this.height * wEcran / this.width)); return ctx2d.apply(this, arguments); };
    a0.exporterPng('sans'); await new Promise(res => setTimeout(res, 800));
    [, a] = mk({ source: 'Source de l’image', date: '2026-03-31', pied: 'image' });
    a.exporterPng('essai'); await new Promise(res => setTimeout(res, 800));
    XMLSerializer.prototype.serializeToString = ser; HTMLCanvasElement.prototype.getContext = ctx2d;
    const svg = xml.find(s => s.includes('Source de l’image')) || '';
    r.png = [!!svg, /sk-pied-image[^>]*style="[^"]*display: block/.test(svg), hauteurs[1] || 0, hauteurs[0] || 0];
    h.remove();
    return r;
  });
  // Export PNG : <canvas> du bloc dessiné à sa place (taille par défaut, taille CSS, élément exporté lui-même), illisible ou vide sans erreur
  const can = await p.evaluate(async () => {
    const h = document.createElement('div'); h.style.cssText = 'width:400px;background:#fff'; document.body.appendChild(h);
    const mk = (w, ht, css, coul, parent) => { const c = document.createElement('canvas'); c.width = w; c.height = ht; c.style.cssText = 'display:block;' + css;
      if (coul) { const g = c.getContext('2d'); g.fillStyle = coul; g.fillRect(0, 0, w, ht); } (parent || h).appendChild(c); return c; };
    mk(300, 150, '', '#ff0000'); mk(600, 300, 'width:300px;height:150px', '#0000ff'); mk(0, 0, '', null);
    const teinte = mk(20, 20, '', '#00ff00'); teinte.toDataURL = () => { throw new DOMException('teinté', 'SecurityError'); };
    const blobs = [], cree = URL.createObjectURL, clic = HTMLAnchorElement.prototype.click;
    URL.createObjectURL = b => { blobs.push(b); return 'blob:x'; }; HTMLAnchorElement.prototype.click = function () {};
    const lire = async (el, pts) => { const n = blobs.length; StatsKit.exporterPng(el, 'c');
      for (let i = 0; i < 100 && blobs.length === n; i++) await new Promise(r => setTimeout(r, 20));
      const im = await createImageBitmap(blobs[n]), c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      return pts.map(q => Array.from(g.getImageData(q[0] * 2, q[1] * 2, 1, 1).data.slice(0, 3)).join()); };
    const bloc = await lire(h, [[10, 10], [290, 140], [310, 10], [10, 160], [290, 290], [310, 200], [10, 310]]);
    const seul = await lire(h.firstChild, [[150, 75]]), types = blobs.map(b => b.type).join();
    URL.createObjectURL = cree; HTMLAnchorElement.prototype.click = clic; const reste = h.querySelectorAll('canvas').length; h.remove();
    return { bloc, seul, types, reste };
  });
  const R = '255,0,0', B = '0,0,255', W = '255,255,255';
  A(can.bloc.join('|') === [R, R, W, B, B, W, W].join('|') && can.seul[0] === R && can.types === 'image/png,image/png' && can.reste === 4,
    'export PNG : <canvas> dessinés à leur place et à leur taille, canvas illisible ou vide laissé vide, page inchangée → ' + JSON.stringify(can));
  // Infobulles : un retour à la ligne dans une donnée ou un nom de colonne n'ajoute pas de ligne
  const bulles = await p.evaluate(() => {
    const L = [{ n: 'Jean\nPaul', g: 'A\r\nB', 'x\ny': 1, v: 2, w: 3 }, { n: 'Léa', g: 'C', 'x\ny': 4, v: 5, w: 1 }];
    const d = document.createElement('div'); document.body.appendChild(d); const r = {};
    const tip = (cfg, sel) => { StatsKit.bloc(d, L, Object.assign({ titre: 't' }, cfg)); const e = d.querySelector(sel || '[data-sk-tip]');
      return e.hasAttribute('data-sk-tip') ? e.getAttribute('data-sk-tip') : e.closest('svg').skTipf(e); };
    r.nuage = tip({ type: 'nuage', x: { champ: 'x\ny' }, y: { champ: 'v' }, dimension: { champ: 'g' }, etiquette: { champ: 'n' } }, 'circle[data-sk-tip]');
    r.matrice = tip({ type: 'matrice', variables: ['x\ny', 'v', 'w'], dimension: { champ: 'g' }, etiquette: { champ: 'n' } }, '[data-sk-tipf]');
    r.barres = tip({ type: 'barres', dimension: { champ: 'g' }, infobulle: [{ type: 'somme', champ: 'v', libelle: 'v : {n}' }] });
    d.remove(); return r;
  });
  A(bulles.nuage === 'Jean Paul\ng : A B\nx y : 1\nv : 2' && bulles.matrice.split('\n').length === 4 && bulles.matrice.startsWith('Jean Paul\ng : A B\n')
    && bulles.barres.split('\n').length === 2 && bulles.barres.startsWith('A B : 1'),
    'infobulles : libellés et noms de colonnes sur une ligne, une mesure par ligne → ' + JSON.stringify(bulles));
  A(lib.lien === 'Source : <a href="https://statbel.fgov.be" target="_blank" rel="noopener noreferrer">Statbel</a> · Dernière période : mars 2026'
    && lib.filtre === 'Source : Statbel · Dernière période : novembre 2025' && lib.fixe === 'Source : Enquête X · Données au 31 mars 2026'
    && lib.mois === 'Données au février 2026' && lib.libre === 'Données au T1 2026' && lib.libelle === 'Jusqu’à mars 2026',
    'pied : source et lien, la plus récente d’une colonne (« 2026-03 » → mars 2026, suit les lignes de maj()), date fixe (jour, mois), texte libre, '
      + 'libellé propre → ' + JSON.stringify([lib.lien, lib.filtre, lib.fixe, lib.mois, lib.libre, lib.libelle]));
  A(lib.image[0] === 'Source : Y · Données au 5 janvier 2026' && lib.image[1] === 'none' && lib.image[2] && lib.rien === 0
    && lib.nl === 'Bron: Statbel · Gegevens van 31 maart 2026'
    && lib.api[0] === '<p class="sk-pied">Source : S · Dernière période : mars 2026</p>' && lib.api[1] === '' && !/sk-pied-image/.test(lib.api[2]),
    'pied : lien javascript: refusé (texte seul), pied: « image » caché à l’écran, source: false / colonne absente → rien, textes et langue '
      + 'remplaçables, StatsKit.pied() hors d’un bloc → ' + JSON.stringify([lib.image, lib.rien, lib.nl, lib.api]));
  A(lib.png[0] && lib.png[1] && lib.png[2] > lib.png[3],
    'export PNG : le pied réservé à l’image y est affiché, l’image plus haute que celle de la même tuile sans pied → ' + JSON.stringify(lib.png));

  // ── Démo : source du jeu sous le titre ; pied des tuiles dans l'image seulement ──
  await choisirJeu(p, 'C');
  const c = await p.evaluate(() => ({ ligne: document.getElementById('sourceJeu').textContent, lien: document.querySelector('#sourceJeu a').href,
    images: document.querySelectorAll('#grille .sk-pied-image').length, visibles: document.querySelectorAll('#grille .sk-pied:not(.sk-pied-image)').length,
    cartes: document.querySelectorAll('#grille .carte').length, orig: document.getElementById('btnOrigine').hidden }));
  A(c.ligne === 'Source : Données fictives — démonstration StatsKit · Dernière période : décembre 2026' && /github\.com\/pmeyssonnier\/stats-kit/.test(c.lien)
    && c.images === c.cartes && c.visibles === 0 && c.orig,
    'jeu C : source et dernière période sous le titre ; chaque tuile la porte dans son image exportée seulement ; pas « modifié » → ' + JSON.stringify(c));
  await choisirJeu(p, 'B');
  A(await p.evaluate(() => document.getElementById('sourceJeu').textContent) === 'Source : Données fictives — démonstration StatsKit',
    'jeu B : source sans date (pas de colonne de période)');

  // ── Onglet Tableau › Source et date : réglage, aperçu, validation, gardé ──
  await p.click('#tTableau'); await p.click('#oSource');
  const avant = await p.evaluate(() => [document.getElementById('srcTexte').value, document.getElementById('srcMode').value,
    document.getElementById('lblSrcChamp').hidden, document.getElementById('nbSource').textContent]);
  await p.fill('#srcTexte', 'Service ventes, extraction ERP'); await p.press('#srcTexte', 'Tab');
  await p.fill('#srcLien', 'ftp://x'); await p.press('#srcLien', 'Tab');
  const erreur = await p.evaluate(() => [document.getElementById('srcErreur').hidden, document.getElementById('srcErreur').textContent,
    window.Demo.courant().source.lien]);
  await p.fill('#srcLien', ''); await p.press('#srcLien', 'Tab');
  await p.selectOption('#srcMode', 'fixe'); await p.fill('#srcDate', '2026-06-30'); await p.press('#srcDate', 'Tab');
  const apres = await p.evaluate(() => [JSON.stringify(window.Demo.courant().source), document.getElementById('srcApercu').textContent,
    document.getElementById('sourceJeu').textContent, document.getElementById('btnOrigine').hidden,
    JSON.parse(localStorage.getItem('statskit-demo.config')).B.source]);
  A(avant.join('|') === 'Données fictives — démonstration StatsKit||true|✓' && !erreur[0] && /« lien », une adresse http/.test(erreur[1])
    && erreur[2] === 'https://github.com/pmeyssonnier/stats-kit'
    && apres[0] === '{"texte":"Service ventes, extraction ERP","date":"2026-06-30"}' && apres[1] === 'Source : Service ventes, extraction ERP · Données au 30 juin 2026'
    && apres[2] === apres[1] && !apres[3] && apres[4].date === '2026-06-30',
    'Tableau › Source et date : champs remplis, lien non http refusé (message, rien enregistré), date fixe ; aperçu, ligne du titre et configuration '
      + 'gardée à jour ; « Tuiles d’origine » proposé → ' + JSON.stringify([avant, erreur, apres]));
  await p.selectOption('#srcMode', 'champ');
  const vis = await p.evaluate(() => [document.getElementById('lblSrcDate').hidden, document.getElementById('lblSrcChamp').hidden,
    document.getElementById('srcChamp').value, JSON.stringify(window.Demo.courant().source.date)]);
  A(vis.join('|') === 'true|false|commande|{"champ":"commande"}', 'date « la plus récente d’une colonne » : choix de la colonne affiché → ' + vis.join('|'));
  // rechargement : gardée ; « Tuiles d'origine » : source d'origine rétablie
  await p.reload(); await p.waitForFunction(() => window.Demo && window.Demo.courant());
  const recharge = await p.evaluate(() => [window.Demo.courant().id, JSON.stringify(window.Demo.courant().source)]);
  await p.click('#tGraphes');
  await p.click('#btnOrigine');
  await p.waitForFunction(() => window.Demo.courant().source.texte === 'Données fictives — démonstration StatsKit');
  const orig = await p.evaluate(() => [JSON.stringify(window.Demo.courant().source.date), document.getElementById('btnOrigine').hidden]);
  A(recharge[0] === 'B' && recharge[1] === '{"texte":"Service ventes, extraction ERP","date":{"champ":"commande"}}' && orig[0] === undefined && orig[1],
    'source du jeu gardée au rechargement, rétablie par « Tuiles d’origine » → ' + JSON.stringify([recharge, orig]));

  // ── Tuile : case « Source et date du jeu dans l'image exportée » ──
  await choisirJeu(p, 'C');
  const kT = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type === 'lignes'));
  await tuile(p, kT, 'modifier'); await p.click('#tApparence'); await p.uncheck('#fSourceImg');
  await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  const sans = await p.evaluate(k => [window.Demo.courant().tuiles[k].source,
    document.querySelectorAll('#grille .carte[data-k="' + k + '"] .sk-pied').length], kT);
  await tuile(p, kT, 'modifier'); await p.click('#tApparence');
  const coche = await p.isChecked('#fSourceImg'); await p.check('#fSourceImg');
  await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  const avec = await p.evaluate(k => ['source' in window.Demo.courant().tuiles[k],
    document.querySelectorAll('#grille .carte[data-k="' + k + '"] .sk-pied-image').length], kT);
  A(sans[0] === false && sans[1] === 0 && !coche && avec[0] === false && avec[1] === 1,
    'tuile : case décochée → source: false, plus de pied ; recochée → clé retirée, pied du jeu dans l’image → ' + JSON.stringify([sans, coche, avec]));
  // source propre (JSON) : visible sous la tuile, gardée par le formulaire
  await tuile(p, kT, 'modifier');
  if (!await p.isVisible('#fJson')) await p.click('#btnJson');
  const tj = await p.evaluate(k => window.Demo.courant().tuiles[k], kT);
  await p.fill('#fJson', JSON.stringify(Object.assign({}, tj, { source: 'Registre national', date: '2026-01-01' })));
  await p.waitForFunction(() => document.getElementById('jsonEtat').textContent.includes('formulaire mis à jour'));
  await p.fill('#fTitre', 'Titre changé');
  await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  const propre = await p.evaluate(k => [window.Demo.courant().tuiles[k].source, window.Demo.courant().tuiles[k].date,
    (document.querySelector('#grille .carte[data-k="' + k + '"] .sk-pied:not(.sk-pied-image)') || {}).textContent], kT);
  A(propre[0] === 'Registre national' && propre[1] === '2026-01-01' && propre[2] === 'Source : Registre national · Données au 1 janvier 2026',
    'tuile à source propre (JSON) : affichée sous la tuile, gardée quand le formulaire change le titre → ' + JSON.stringify(propre));

  // ── Validation JSON ──
  const v = await p.evaluate(() => { const c = ['m', 'v'], E = t => DemoSpec.erreurs(Object.assign({ type: 'barres', titre: 'B', dimension: { champ: 'm' } }, t), c);
    return [E({ source: { texte: 'S', lien: 'https://x.be' }, date: { champ: 'm', libelle: 'Au' }, pied: 'visible' }), E({ source: false }),
      E({ source: 3 }), E({ source: { texte: 'S', lien: 'javascript:x' } }), E({ date: { champ: 'absente' } }), E({ date: 5 }), E({ pied: 'bas' }),
      E({ source: false, date: '2026' }),
      DemoSpec.erreursSourceJeu({ texte: 'S', lien: 'https://x', date: '2026-03' }, c), DemoSpec.erreursSourceJeu(null, c),
      DemoSpec.erreursSourceJeu({ texte: 'S', auteur: 'moi', date: { champ: 'nulle' } }, c), DemoSpec.erreursSourceJeu('S', c)]; });
  A(v[0].length === 0 && v[1].length === 0 && v[2].some(e => /« source » : un texte/.test(e)) && v[3].some(e => /« lien »/.test(e))
    && v[4].some(e => /absente/.test(e)) && v[5].some(e => /« date »/.test(e)) && v[6].some(e => /« pied »/.test(e)) && v[7].some(e => /retirez « date »/.test(e))
    && v[8].length === 0 && v[9].length === 0 && v[10].some(e => /auteur inconnu/.test(e)) && v[10].some(e => /nulle/.test(e)) && v[11].length === 1,
    'validation : source, lien, date (texte ou colonne), pied d’une tuile ; source du jeu (clé inconnue, colonne absente, pas un objet) → ' + JSON.stringify(v));

  // ── Export / import du classeur : ligne « source » ; fichier importé : nom du fichier ──
  await p.evaluate(() => { const j = window.Demo.courant(); j.source = { texte: 'Source exportée', date: { champ: 'mois' } }; });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const b64 = fs.readFileSync(await dl.path()).toString('base64');
  await p.addScriptTag({ url: '/demo/lib/xlsx.full.min.js' });
  const io = await p.evaluate(async b64 => {
    const bytes = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0)), wb = XLSX.read(bytes, { type: 'array' });
    const conf = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).find(r => r.genre === 'source');
    await window.Demo.importer(new File([bytes], 'reexport.xlsx')); await new Promise(r => setTimeout(r, 300));
    const re = JSON.stringify(window.Demo.courant().source);
    const csv = new File(['ville;n\nLiège;1\nNamur;2'], 'loyers.csv', { type: 'text/csv' });
    await window.Demo.importer(csv); await new Promise(r => setTimeout(r, 300));
    return [conf && conf.json, conf && conf.resume, re, window.Demo.courant().source.texte, document.getElementById('sourceJeu').textContent];
  }, b64);
  A(io[0] === '{"texte":"Source exportée","date":{"champ":"mois"}}' && /la plus récente de « mois »/.test(io[1]) && io[2] === io[0]
    && /^Fichier « loyers\.csv », importé le \d{1,2} \S+ \d{4}$/.test(io[3]) && io[4] === 'Source : ' + io[3],
    'export : ligne « source » dans la configuration, reprise à l’import ; CSV importé : source = nom du fichier et date d’import → ' + JSON.stringify(io));
  // jeu importé : source gardée au rechargement (IndexedDB)
  await p.reload(); await p.waitForFunction(() => window.Demo && window.Demo.courant());
  await p.waitForFunction(() => window.Demo.jeux.some(j => /loyers/.test(j.nom)));
  const gardee = await p.evaluate(() => window.Demo.jeux.find(j => /loyers/.test(j.nom)).source.texte);
  A(/^Fichier « loyers\.csv »/.test(gardee), 'jeu importé : source gardée au rechargement → ' + gardee);
  void ctx; void URL_DEMO;

  await fin();
})().catch(err => { console.error(err); process.exit(1); });
