/*
 * tests/demo-filtre-croise.test.js — filtrage croisé : StatsKit (config « retenus », api.retenir, auClic(item, bloc, évènement) qui
 * peut empêcher le détail) ; démo (jeu B) : un clic sur un élément filtre les autres tuiles, la tuile cliquée garde ses lignes, sa
 * légende et son tri, marque l'élément retenu et ouvre son détail ; Ctrl + clic ajoute / retire ; second clic, ✕ de la pastille ou
 * changement de jeu : retiré ; case d'une grille (deux colonnes) ; clavier ; sélecteurs en plus ; tuile « filtreCroise: false » ;
 * plein écran sans filtrage ; validation. Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-filtre-croise.test.js
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo({ contexte: { viewport: { width: 1280, height: 1400 } } });

  // ── Bibliothèque ──
  const lib = await p.evaluate(() => {
    const L = [{ c: 'A', s: 'x' }, { c: 'A', s: 'y' }, { c: 'B', s: 'x' }, { c: 'C', s: 'y' }];
    const d = document.createElement('div'); d.style.width = '500px'; document.body.prepend(d);
    const vus = [];
    const api = StatsKit.bloc(d, L, { type: 'barres', titre: 'T', dimension: { champ: 'c' }, series: { champ: 's', valeurs: { x: { libelle: 'X' }, y: { libelle: 'Y' } } }, retenus: ['B'],
      detail: { type: 'barres', dimension: { champ: 's' } }, auClic: (it, b, e) => { vus.push([it.cle, b === api, e && e.type]); return it.cle === 'C' ? false : undefined; } });
    const lignes = () => [...d.querySelectorAll('.sk-ligne.sk-clic')];
    const r = { retenu: lignes().map(l => l.classList.contains('sk-retenu') + ':' + l.getAttribute('aria-pressed')).join(' '),
      estompe: lignes().map(l => getComputedStyle(l).opacity).join(' '), corps: d.querySelector('.sk-corps').classList.contains('sk-retenus') };
    // légende : une série choisie, puis retenir() → pas de redessin (série gardée)
    d.querySelector('[data-sk-serie]').click();
    const serie = d.querySelectorAll('[data-sk-serie][aria-pressed="true"]').length;
    api.retenir(['A', 'C']);
    r.retenir = [lignes().filter(l => l.classList.contains('sk-retenu')).map(l => l.getAttribute('data-sk-cle')).join(), d.querySelectorAll('[data-sk-serie][aria-pressed="true"]').length, serie];
    api.retenir(null);
    r.aucun = [d.querySelector('.sk-corps').classList.contains('sk-retenus'), d.querySelectorAll('.sk-retenu').length, lignes()[0].hasAttribute('aria-pressed') ? lignes()[0].getAttribute('aria-pressed') : 'sans'];
    d.querySelector('[data-sk-serie]').click();   // toutes les séries de nouveau
    lignes().find(l => l.dataset.skCle === 'A').click(); r.detailA = !!d.querySelector('.sk-detail-corps');
    lignes().find(l => l.dataset.skCle === 'C').click(); r.detailC = d.querySelector('.sk-detail').textContent.includes('C');
    r.vus = vus;
    // treemap : classe sk-treemap (tuiles dont la taille est la donnée)
    const t = document.createElement('div'); d.appendChild(t);
    StatsKit.bloc(t, L, { type: 'treemap', dimension: { champ: 'c' }, auClic: () => {} }); r.treemap = !!t.querySelector('svg.sk-treemap [role="button"]');
    d.remove(); return r;
  });
  A(lib.retenu === 'false:false true:true false:false' && lib.corps && lib.estompe.split(' ').map(Number).join() === '0.35,1,0.35',
    'retenus : élément marqué (sk-retenu, aria-pressed), les autres estompés → ' + JSON.stringify(lib));
  A(lib.retenir[0] === 'A' && lib.retenir[1] === 1 && lib.retenir[2] === 1 && !lib.aucun[0] && lib.aucun[1] === 0 && lib.aucun[2] === 'sans',
    'api.retenir() : marques changées sans redessin (série de la légende gardée : « C », sans « x », reste masqué) ; retenir(null) : plus rien d’estompé ni '
      + 'd’aria-pressed');
  A(lib.detailA && !lib.detailC && JSON.stringify(lib.vus) === '[["A",true,"click"],["C",true,"click"]]' && lib.treemap,
    'auClic(item, bloc, évènement) ; false → pas de détail ; treemap cliquable : svg.sk-treemap');

  // ── Démo, jeu B : clic sur « Vélos » (barres par catégorie, avec détail) ──
  await choisirJeu(p, 'B');
  const carte = k => '#grille .carte[data-k="' + k + '"]';
  const kpi = () => p.evaluate(() => Number(document.querySelector('#grille .carte[data-k="0"] .sk-kpi-val').textContent.replace(/\D/g, '')));
  const compte = f => p.evaluate(f => window.Demo.courant().lignes.filter(new Function('r', 'return ' + f)).length, f);
  const total = await kpi();
  await p.click(carte(8) + ' .sk-ligne[data-sk-cle="Vélos"]');
  const v = await p.evaluate(() => { const c = document.querySelector('#grille .carte[data-k="8"]'), pf = document.getElementById('filtreCroise');
    return { pastille: pf.hidden ? null : pf.textContent, lignes: c.querySelectorAll('.sk-corps .sk-ligne.sk-clic').length,
      retenu: [...c.querySelectorAll('.sk-corps .sk-retenu')].map(e => e.dataset.skCle), detail: (c.querySelector('.sk-detail') || {}).textContent || '',
      notes: [...document.querySelectorAll('#grille .tuile-croise')].map(n => +n.closest('.carte').dataset.k),
      noteSource: !!c.querySelector('.tuile-croise'), donut: document.querySelector('#grille .carte[data-k="9"] .sk-donut-total, #grille .carte[data-k="9"] text')
        && document.querySelector('#grille .carte[data-k="9"]').textContent }; });
  const nVelos = await compte("r.categorie === 'Vélos'");
  A(v.pastille === '🔗 Chiffre d\'affaires par catégorie Vélos ✕' && await kpi() === nVelos && nVelos < total && v.lignes >= 7
    && v.retenu.join() === 'Vélos' && /^Vélos/.test(v.detail) && !v.noteSource && v.notes.length >= 8 && !v.notes.some(k => k < 6),
    'clic sur « Vélos » : KPI et autres tuiles filtrés (' + total + ' → ' + nVelos + '), la tuile cliquée garde ses barres, marque « Vélos », ouvre son détail ; '
      + 'pastille et rappel 🔗 sous les autres graphiques (pas sous les KPI d’un chiffre) → ' + JSON.stringify(v));
  // Ctrl + clic : ajoute « Casques », puis le retire
  await p.click(carte(8) + ' .sk-ligne[data-sk-cle="Casques"]', { modifiers: ['Control'] });
  const deux = [await kpi(), await p.textContent('#filtreCroise'), await p.$$eval(carte(8) + ' .sk-corps .sk-retenu', l => l.map(e => e.dataset.skCle).join())];
  await p.click(carte(8) + ' .sk-ligne[data-sk-cle="Casques"]', { modifiers: ['Control'] });
  const un = await kpi();
  A(deux[0] === nVelos + await compte("r.categorie === 'Casques'") && /Vélos, Casques/.test(deux[1]) && deux[2] === 'Vélos,Casques' && un === nVelos,
    'Ctrl + clic : ajoute un élément (union), puis le retire → ' + JSON.stringify(deux));
  // second clic sur l'élément seul retenu : filtre retiré, détail refermé
  await p.click(carte(8) + ' .sk-ligne[data-sk-cle="Vélos"]');
  const off = await p.evaluate(() => [document.getElementById('filtreCroise').hidden, document.querySelectorAll('#grille .sk-retenus, #grille .tuile-croise').length,
    document.querySelector('#grille .carte[data-k="8"] .sk-detail').textContent]);
  A(off[0] && off[1] === 0 && off[2] === '' && await kpi() === total, 'second clic : filtre retiré, tout revient, détail refermé → ' + JSON.stringify(off));

  // ── La tuile cliquée garde son tri ; une autre tuile cliquée remplace le filtre ──
  await p.click(carte(13) + ' [data-sk-tri="1"]');   // table : tri par nombre de commandes (décroissant)
  const ordre = () => p.$$eval(carte(13) + ' tbody tr[data-sk-cle]', l => l.map(e => e.dataset.skCle).join());
  const avantTri = await ordre();
  await p.click(carte(13) + ' tr[data-sk-cle="Casques"]');
  const table = [await ordre() === avantTri, await kpi() === await compte("r.categorie === 'Casques'"), await p.$$eval(carte(13) + ' .sk-retenu', l => l.length > 0)];
  await p.click(carte(9) + ' .sk-corps [data-sk-cle="Web"][tabindex]');
  const rempl = await p.evaluate(() => ({ pastille: document.getElementById('filtreCroise').textContent,
    table: [...document.querySelectorAll('#grille .carte[data-k="13"] tbody tr[data-sk-cle]')].length,
    marque: document.querySelectorAll('#grille .carte[data-k="13"] .sk-retenu').length, note: !!document.querySelector('#grille .carte[data-k="13"] .tuile-croise') }));
  A(table.every(Boolean) && /Commandes par canal Web/.test(rempl.pastille) && await kpi() === await compte("r.canal === 'Web'") && rempl.marque === 0 && rempl.note,
    'table : clic sur une ligne → filtre, son tri gardé ; clic dans une autre tuile : le filtre la remplace, la table est filtrée à son tour → '
      + JSON.stringify([table, rempl]));

  // ── Case d'un tableau croisé : deux colonnes (région × canal) ──
  await p.evaluate(() => [...document.querySelectorAll('#grille .carte[data-k="14"] td[data-sk-cle]')]
    .find(e => e.getAttribute('data-sk-cle') === 'Nord\u0001Web').click());   // grille filtrée sur « Web » (clic précédent)
  A(await kpi() === await compte("r.region === 'Nord' && r.canal === 'Web'"), 'tableau croisé : une case filtre sur sa région ET son canal');
  // ✕ de la pastille : filtre retiré, focus sur la tuile qui filtrait
  await p.click('[data-fc-retirer]');
  const x = await p.evaluate(() => [document.getElementById('filtreCroise').hidden, document.activeElement.getAttribute('data-menu-tuile')]);
  A(x[0] && x[1] === '14' && await kpi() === total, '✕ de la pastille : filtre retiré, focus sur le « ⋯ » de la tuile source → ' + JSON.stringify(x));

  // ── Clavier : Entrée sur un élément ──
  await p.focus(carte(10) + ' .sk-ligne[data-sk-cle="Sud"]'); await p.keyboard.press('Enter');
  const cl = await p.evaluate(() => [document.activeElement.dataset.skCle, document.activeElement.getAttribute('aria-pressed')]);
  A(cl.join() === 'Sud,true' && await kpi() === await compte("r.region === 'Sud'"), 'clavier : Entrée → filtre, focus gardé sur l’élément (aria-pressed) → ' + cl);
  // sélecteur en plus : les deux s'appliquent
  await p.selectOption('#selAjout', 'canal');   // ajouté et ouvert
  await p.check('#selecteurs details[open] input[data-v="Web"]'); await p.keyboard.press('Escape');
  const sc = [await kpi(), await compte("r.region === 'Sud' && r.canal === 'Web'"), await p.isHidden('#filtreCroise')];
  A(sc[0] === sc[1] && !sc[2], 'filtre croisé et sélecteur s’additionnent ; le filtre croisé survit au redessin de la page → ' + JSON.stringify(sc));
  await p.click('#selecteurs details.sel-actif summary'); await p.click('#selecteurs details[open] [data-sel-retirer]');

  // ── Plein écran : le clic ouvre le détail, sans filtrage croisé ──
  await p.click('[data-fc-retirer]');
  await tuile(p, 8, 'plein');
  await p.click('#pleinBloc .sk-ligne[data-sk-cle="Vélos"]');
  const pe = [await p.isHidden('#filtreCroise'), await p.evaluate(() => !!document.querySelector('#pleinBloc .sk-detail-corps'))];
  await p.keyboard.press('Escape'); await p.waitForFunction(() => document.getElementById('plein').hidden);
  A(pe[0] && pe[1], 'plein écran : clic = détail seulement, pas de filtre croisé → ' + JSON.stringify(pe));

  // ── Tuile « filtreCroise: false » : ne filtre pas, n'est pas filtrée ──
  await tuile(p, 10, 'modifier'); await p.click('#tApparence'); await p.uncheck('#fFiltreCroise');
  await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  const k10 = await p.evaluate(() => [window.Demo.courant().tuiles[10].filtreCroise, document.querySelectorAll('#grille .carte[data-k="10"] [data-sk-cle]').length]);
  const avantSud = await p.$$eval(carte(10) + ' .sk-ligne', l => l.length);
  await p.click(carte(8) + ' .sk-ligne[data-sk-cle="Vélos"]');
  const k10b = await p.evaluate(() => [document.querySelectorAll('#grille .carte[data-k="10"] .sk-ligne').length, !!document.querySelector('#grille .carte[data-k="10"] .tuile-croise')]);
  A(k10[0] === false && k10[1] === 0 && k10b[0] === avantSud && !k10b[1], 'case « Filtrage croisé » décochée : tuile non cliquable, non filtrée → ' + JSON.stringify([k10, k10b]));
  await tuile(p, 10, 'modifier'); await p.click('#tApparence'); await p.check('#fFiltreCroise');
  await p.click('#fValider'); await p.waitForFunction(() => !document.getElementById('dlgTuile').open);
  A(await p.evaluate(() => !('filtreCroise' in window.Demo.courant().tuiles[10]) && !document.getElementById('filtreCroise').hidden),
    'case recochée : clé retirée ; le filtre croisé en cours survit à la modification d’une autre tuile');

  // ── Changement de jeu : oublié ; validation ──
  await choisirJeu(p, 'A'); await choisirJeu(p, 'B');
  A(await p.isHidden('#filtreCroise') && await kpi() === total, 'changement de jeu : filtre croisé oublié');
  const val = await p.evaluate(() => [DemoSpec.erreurs({ type: 'barres', titre: 'b', dimension: { champ: 'region' }, filtreCroise: 'non' }, ['region']),
    DemoSpec.erreurs({ type: 'barres', titre: 'b', dimension: { champ: 'region' }, filtreCroise: false }, ['region'])]);
  A(val[0].some(e => /filtreCroise/.test(e)) && !val[1].length, 'validation : « filtreCroise » vrai ou faux → ' + JSON.stringify(val));

  await fin();
})().catch(err => { console.error(err); process.exit(1); });
