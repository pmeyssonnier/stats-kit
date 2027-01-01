/*
 * tests/demo-constat.test.js — tuile « constat » : phrases écrites d'après les données. Bibliothèque : phrases automatiques
 * (chiffre, évolution, premier, dernier, plus forte hausse et baisse), phrases à trous, phrase retirée si un trou manque, nom inconnu
 * gardé, fonction, liseré selon le sens, points et écart, échappement, maj() ; démo : exemples des jeux C et D, suit le filtrage croisé,
 * formulaire (ajout, modification, réglages gardés), validation du JSON.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-constat.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();

  // ── Bibliothèque ──
  const lib = await p.evaluate(() => {
    const L = [['2024', 'Vélos', 100], ['2024', 'Casques', 50], ['2024', 'Gants', 30], ['2025', 'Vélos', 130], ['2025', 'Casques', 40],
      ['2025', 'Gants', 45]].map(([a, c, m]) => ({ annee: a, cat: c, montant: m }));
    const h = document.createElement('div'); h.style.width = '560px'; document.body.prepend(h);
    const mk = (c, l) => { const d = document.createElement('div'); h.appendChild(d);
      const a = StatsKit.bloc(d, l || L, Object.assign({ type: 'constat', titre: 'T' }, c)); return [d, a]; };
    // espaces insécables (séparateur des milliers, « 12 % ») → espaces : comparaisons lisibles
    const txt = d => [...d.querySelectorAll('.sk-constat-tete, .sk-constat-liste li')].map(e => e.textContent.replace(/[\u00a0\u202f]/g, ' ')), r = {};
    const M = { type: 'somme', champ: 'montant' };
    let [d, a] = mk({ mesure: M, suffixe: ' €', sujet: 'Le chiffre d’affaires', dimension: { champ: 'cat' }, comparer: { periode: 'annee' } });
    r.auto = txt(d); r.ton = [d.querySelector('.sk-constat').className, d.querySelector('.sk-constat-tete .sk-bon').textContent,
      d.querySelectorAll('[data-sk-cle], [role="button"]').length];
    a.maj(L.filter(x => x.cat !== 'Vélos')); r.maj = txt(d)[0];
    [d] = mk({ mesure: M }); r.seul = txt(d);
    [d] = mk({ mesure: M, comparer: { valeur: 300, sens: 'baisse' } }); r.fixe = [txt(d)[0], d.querySelector('.sk-constat').className];
    [d] = mk({ mesure: M, comparer: { periode: 'annee', affichage: 'ecart' }, suffixe: ' €' }); r.ecart = txt(d)[0];
    [d] = mk({ mesure: { type: 'moyenne', champ: 'montant' }, decimales: 1, comparer: { periode: 'annee', affichage: 'points', sens: 'neutre' } });
    r.points = [txt(d)[0], d.querySelector('.sk-constat').className];
    [d] = mk({ mesure: M, dimension: { champ: 'cat' }, phrases: ['{premier} : {premierPart} du total.', 'Hausse : {hausse}.', 'Inconnu {xyz}.'] });
    r.trous = txt(d);
    [d] = mk({ mesure: M, phrases: v => 'Fonction : ' + v.valeur + ' / ' + v.favorable }); r.fonction = txt(d);
    [d] = mk({ mesure: M, dimension: { champ: 'cat' }, phrases: '<b>{premier}</b> & co' },
      [{ annee: '2025', cat: '<img src=x onerror=alert(1)>', montant: 5 }]);
    r.esc = [d.querySelector('.sk-constat-tete').innerHTML, d.querySelectorAll('img, b').length];
    [d] = mk({ mesure: M }, []); r.vide = [d.querySelectorAll('.sk-vide').length, d.querySelectorAll('.sk-constat').length];
    [d] = mk({ mesure: M, phrases: ['Hausse : {hausse}.'] }); r.rien = d.querySelectorAll('.sk-vide').length;
    r.trousApi = [StatsKit.trousConstat.length, Object.isFrozen(StatsKit.trousConstat), StatsKit.types.constat.famille];
    h.remove();
    return r;
  });
  A(JSON.stringify(lib.auto) === JSON.stringify([
    '▲Le chiffre d’affaires : 215 € en 2025, en hausse de 19,4 % par rapport à 2024 (180 €).', 'Vélos arrive en tête avec 130 € (60 % du total).',
    'Casques ferme la marche avec 40 €.', 'Plus forte hausse : Gants (+50,0 %).', 'Plus forte baisse : Casques (−20,0 %).']),
    'phrases automatiques : chiffre de la dernière période et évolution, premier (part du total), dernier, plus forte hausse et baisse → '
      + JSON.stringify(lib.auto));
  A(/sk-bon/.test(lib.ton[0]) && lib.ton[1] === 'en hausse de 19,4 %' && lib.ton[2] === 0
    && lib.maj === '▲Le chiffre d’affaires : 85 € en 2025, en hausse de 6,3 % par rapport à 2024 (80 €).',
    'hausse favorable : liseré vert, évolution en vert ; rien de cliquable ; maj() recalcule les phrases → ' + JSON.stringify([lib.ton, lib.maj]));
  A(JSON.stringify(lib.seul) === '["Le total : 395."]' && lib.fixe[0] === '▲Le total : 395, en hausse de 31,7 % par rapport à 300.'
    && /sk-mauvais/.test(lib.fixe[1]) && lib.ecart === '▲Le total : 215 € en 2025, en hausse de 35 € par rapport à 2024 (180 €).'
    && lib.points[0] === '▲Le total : 71,7 en 2025, en hausse de 11,7 pts par rapport à 2024 (60,0).' && !/sk-bon|sk-mauvais/.test(lib.points[1]),
    'sans comparaison : une phrase ; valeur fixe (sens « baisse » : hausse défavorable, liseré rouge) ; écart dans l’unité ; points, sens neutre → '
      + JSON.stringify([lib.seul, lib.fixe, lib.ecart, lib.points]));
  A(JSON.stringify(lib.trous) === '["Vélos : 58 % du total.","Inconnu {xyz}."]' && JSON.stringify(lib.fonction) === '["Fonction : 395 / null"]',
    'phrases à trous : phrase au trou incalculable retirée (pas de période), nom inconnu laissé visible ; phrases(valeurs) → '
      + JSON.stringify([lib.trous, lib.fonction]));
  A(lib.esc[1] === 0 && /&lt;b&gt;/.test(lib.esc[0]) && /&lt;img/.test(lib.esc[0]) && lib.vide.join() === '1,0' && lib.rien === 1
    && lib.trousApi[0] === 20 && lib.trousApi[1] && lib.trousApi[2] === 'texte',
    'phrases et libellés échappés ; aucune ligne ou aucune phrase calculable : « — » ; StatsKit.trousConstat (20, figé) → '
      + JSON.stringify([lib.esc, lib.vide, lib.rien, lib.trousApi]));

  // ── Démo : exemples des jeux D et C ──
  await choisirJeu(p, 'D');
  const cD = '#grille .carte:has(.sk-constat)', esp = s => s.replace(/[\u00a0\u202f]/g, ' ');
  const d0 = await p.$eval(cD, c => [c.querySelector('h3, .sk-titre') ? c.querySelector('h3, .sk-titre').textContent : '',
    c.querySelector('.sk-constat-tete').textContent, c.querySelectorAll('.sk-constat-liste li').length]);
  d0[1] = esp(d0[1]);
  A(/À retenir : population/.test(d0[0]) && /^▲La population des pays retenus : [\d ]+ millions en 2025, en hausse de [\d,]+ % par rapport à 2024/.test(d0[1])
    && d0[2] >= 2, 'jeu D : constat « À retenir : population » (2025 comparée à 2024, classement des continents) → ' + JSON.stringify(d0));
  // filtrage croisé : un continent choisi dans une autre tuile → le constat ne parle plus que de lui
  await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')].find(x => /Continents en 2025/.test(x.textContent)
    && x.querySelector('[data-sk-cle="Europe"]')); c.querySelector('[data-sk-cle="Europe"]').dispatchEvent(new MouseEvent('click', { bubbles: true })); });
  await p.waitForFunction(() => !document.getElementById('filtreCroise').hidden);
  const d1 = await p.$eval(cD, c => [c.querySelector('.sk-constat-tete').textContent, [...c.querySelectorAll('.sk-constat-liste li')].map(x => x.textContent),
    c.querySelector('.tuile-croise') ? c.querySelector('.tuile-croise').textContent : '']);
  A(esp(d1[0]) !== d0[1] && /^▲La population des pays retenus : /.test(d1[0]) && d1[1].length === 0 && /Europe/.test(d1[2]),
    'filtrage croisé (Europe) : constat recalculé sur l’Europe seule (une valeur : pas de classement), rappel sous le titre → ' + JSON.stringify(d1));
  await p.click('[data-fc-retirer]');
  await choisirJeu(p, 'C');
  const c0 = await p.$eval(cD, c => [c.querySelector('.sk-constat').className, c.querySelector('.sk-constat-tete').textContent,
    c.querySelectorAll('.sk-constat-liste li').length]);
  A(/^.Chômage moyen en 2026-12 : [\d,]+ %, en (hausse|baisse) de [\d,]+ pts par rapport à 2026-11 \([\d,]+ %\)\.$/.test(c0[1]) && c0[2] >= 2
    && /sk-(bon|mauvais)/.test(c0[0]) && (/baisse/.test(c0[1]) === /sk-bon/.test(c0[0])),
    'jeu C : phrases écrites, dernier mois comparé au précédent en points ; une baisse du chômage est favorable → ' + JSON.stringify(c0));

  // ── Formulaire : ajout, modification ──
  await choisirJeu(p, 'B');
  await p.click('#btnAjout'); await p.click('#mAjoutTuile');
  await p.selectOption('#fType', 'constat');
  const vis = await p.evaluate(() => ['fDim', 'fCSujet', 'fCDim', 'fCPeriode', 'fCSens', 'fCPhrases', 'fDecimales', 'fMesure']
    .map(id => id + ':' + !document.getElementById(id).closest('label').hidden));
  A(vis.join() === 'fDim:false,fCSujet:true,fCDim:true,fCPeriode:true,fCSens:false,fCPhrases:true,fDecimales:true,fMesure:true',
    'formulaire, type Constat : sujet, classement, période, phrases, mesure et format ; ni dimension ni sens sans période → ' + vis.join());
  await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'montant'); await p.fill('#fSuffixe', '€');
  await p.fill('#fCSujet', 'Le chiffre d’affaires'); await p.selectOption('#fCDim', 'categorie');
  await p.fill('#fCPhrases', '{sujet} : {valeur}.\n{premier} arrive en tête ({premierPart}).');
  await p.click('#fValider');
  const aj = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1], c = [...document.querySelectorAll('#grille .carte')].pop();
    return [t, c.querySelector('.sk-constat') ? c.querySelector('.sk-constat').textContent : '']; });
  const trie = o => JSON.stringify(Object.keys(o).sort().reduce((r, k) => (r[k] = o[k], r), {}));
  A(trie(aj[0]) === trie({ type: 'constat', titre: 'À retenir', mesure: { type: 'somme', champ: 'montant' }, suffixe: ' €',
    sujet: 'Le chiffre d’affaires', dimension: { champ: 'categorie' }, phrases: ['{sujet} : {valeur}.', '{premier} arrive en tête ({premierPart}).'] })
    && /^Le chiffre d’affaires : [\d ]+ €\..+ arrive en tête \(\d+ %\)\.$/.test(esp(aj[1])),
    'ajout d’un constat par le formulaire (titre par défaut « À retenir », une phrase par ligne) → ' + JSON.stringify(aj));
  // modification : réglages inconnus du formulaire gardés (libellé de la comparaison, couleur du classement) ; période choisie
  const n = await p.evaluate(() => { const c = window.Demo.courant(), t = c.tuiles[c.tuiles.length - 1];
    t.dimension.libelles = { Vélos: 'Vélos (tous)' }; t.comparer = { valeur: 20000, libelle: 'le budget' }; window.Demo.choisir(c); return c.tuiles.length - 1; });
  await tuile(p, n, 'modifier');
  const rempli = await p.evaluate(() => ['fCSujet', 'fCDim', 'fCPeriode', 'fCPhrases'].map(id => document.getElementById(id).value));
  await p.fill('#fCPhrases', ''); await p.fill('#fTitre', 'Ventes : le point'); await p.click('#fValider');
  const mo = await p.evaluate(n => window.Demo.courant().tuiles[n], n);
  A(rempli.join('|') === 'Le chiffre d’affaires|categorie||{sujet} : {valeur}.\n{premier} arrive en tête ({premierPart}).'
    && mo.titre === 'Ventes : le point' && !('phrases' in mo) && mo.dimension.libelles['Vélos'] === 'Vélos (tous)'
    && mo.comparer && mo.comparer.valeur === 20000 && mo.comparer.libelle === 'le budget',
    'modification : champs remplis, phrases vidées (automatiques), classement et comparaison à une valeur fixe gardés → ' + JSON.stringify([rempli, mo]));
  await tuile(p, n, 'modifier'); await p.selectOption('#fCPeriode', 'region');
  const sensVu = await p.evaluate(() => !document.getElementById('fCSens').closest('label').hidden);
  await p.selectOption('#fCSens', 'baisse'); await p.click('#fValider');
  const mo2 = await p.evaluate(n => window.Demo.courant().tuiles[n].comparer, n);
  A(sensVu && JSON.stringify(mo2) === '{"periode":"region","sens":"baisse"}',
    'période choisie : le sens apparaît ; comparer: { periode, sens } → ' + JSON.stringify(mo2));

  // ── Validation du JSON ──
  const v = await p.evaluate(() => {
    const cols = window.Demo.courant().colonnes, E = t => DemoSpec.erreurs(Object.assign({ type: 'constat', titre: 'T' }, t), cols);
    return { ok: E({ phrases: ['{valeur} ; {premier}'], dimension: { champ: 'region' }, comparer: { periode: 'region', sens: 'baisse' } }),
      inconnu: E({ phrases: 'Total : {total} {valeurr}' }), trop: E({ phrases: Array(9).fill('a') }), vide: E({ phrases: [''] }),
      sujet: E({ sujet: 12 }), dim: E({ dimension: { champ: 'nope' } }), cmp: E({ comparer: { periode: 'region', sens: 'bas' } }),
      dec: E({ decimales: 9 }) };
  });
  A(!v.ok.length && /\{total\}, \{valeurr\} inconnus/.test(v.inconnu[0]) && /1 à 8 textes/.test(v.trop[0]) && /1 à 8 textes/.test(v.vide[0])
    && /sujet/.test(v.sujet[0]) && v.dim.length === 1 && /comparer\.sens/.test(v.cmp[0]) && /Décimales/.test(v.dec[0]),
    'validation : trous inconnus nommés, 1 à 8 phrases non vides, sujet texte, colonne du classement, comparaison, décimales → ' + JSON.stringify(v));

  await fin();
})();
