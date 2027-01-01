/*
 * tests/demo-jeux.test.js — démonstration de StatsKit : diagramme de Gantt (jeu E) et menu ⋯ du jeu (renommer, supprimer, rétablir).
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-jeux.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { ouvrirDemo, CSV, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  // ── Diagramme de Gantt (jeu E) ──
  await p.selectOption('#selJeu', 'E'); await p.waitForFunction(() => /24 lignes/.test(document.getElementById('resume').textContent));
  if (await p.isVisible('#tGraphes')) await p.click('#tGraphes');
  const ge = await p.evaluate(() => {
    const L = DemoDonnees.jeux.find(j => j.id === 'E'), g = [...document.querySelectorAll('#grille svg.sk-gantt')];
    const d = StatsKit.lireDate, iso = x => x && x.toISOString().slice(0, 10);
    const libs = [...g[0].querySelectorAll('.sk-gantt-lib')].map(t => t.textContent);
    return { cartes: document.querySelectorAll('#grille .carte:not(.carte-kpi)').length, n: g.length,
      rangs: g.map(s => s.querySelectorAll('rect.sk-bande').length),
      barres: g.map(s => s.querySelectorAll('g.sk-clic').length), lignes: L.lignes.length, taches: new Set(L.lignes.map(r => r.tache)).size,
      resp: new Set(L.lignes.map(r => r.responsable)).size, auj: g.map(s => !!s.querySelector('.sk-gantt-auj')), premier: libs[0], ordre: libs.length,
      invalides: L.tuiles.filter(t => !DemoSpec.valide(t, Object.keys(L.lignes[0]))).map(t => t.titre),
      dates: [iso(d('2026-03-15')), iso(d('15/03/2026')), iso(d('2026-02', true)), iso(d('2026', true)), iso(d(46096)), d('n’importe'), d('2026-13-01')],
      tip: (g[0].querySelector('g.sk-clic[data-sk-tip]') || {}).getAttribute && g[0].querySelector('g.sk-clic').getAttribute('data-sk-tip') };
  });
  A(ge.cartes === 6 && ge.n === 2 && ge.invalides.length === 0, 'jeu E : 6 tuiles dont 2 diagrammes de Gantt et une jauge réalisé / potentiel, toutes valides → ' + JSON.stringify(ge));
  A(ge.rangs[0] === ge.taches && ge.rangs[1] === ge.resp && ge.barres[0] === ge.lignes && ge.barres[1] === ge.lignes,
    'Gantt : une rangée par tâche (ou par responsable), une barre par ligne (comité mensuel = plusieurs barres sur une rangée)');
  A(ge.auj[0] && !ge.auj[1] && ge.premier === 'Ateliers de besoins' && /phase : Cadrage/.test(ge.tip) && /Avancement : 100 %/.test(ge.tip)
    && /\(\d+ j\)/.test(ge.tip),
    'Gantt : trait « aujourd’hui » si demandé, rangées triées par date de début, infobulle (série, dates, durée, avancement)');
  // Infobulle de chaque barre : ses propres mesures (une réunion du comité : sa charge, pas celle des 7) ; Gantt par responsable :
  // le nom de la tâche (etiquette) sous celui du responsable
  const gb = await p.evaluate(() => {
    const g = [...document.querySelectorAll('#grille svg.sk-gantt')], tips = s => [...s.querySelectorAll('g.sk-clic')].map(x => x.getAttribute('data-sk-tip'));
    const L = DemoDonnees.jeux.find(j => j.id === 'E').lignes, comite = tips(g[0]).filter(t => /^Comité de pilotage/.test(t));
    const parResp = tips(g[1]), r0 = L.find(r => r.responsable === 'Alice');
    return { comite: comite.map(t => (t.match(/Charge : ([\d,]+) j/) || [])[1]), n: comite.length,
      charge: L.filter(r => /^Comité/.test(r.tache)).map(r => String(r.charge_j)),
      resp: parResp.filter(t => t.split('\n')[1] === r0.tache && t.startsWith('Alice\n')).length,
        sansTache: parResp.filter(t => !L.some(r => t.split('\n')[1] === r.tache)).length };
  });
  A(gb.n === 7 && gb.comite.join() === gb.charge.join() && gb.resp >= 1 && gb.sansTache === 0,
    'Gantt : infobulle par barre (charge de chaque réunion du comité, pas le total de la rangée) ; par responsable, nom de la tâche de chaque barre → ' + JSON.stringify(gb));
  A(ge.dates.join() === '2026-03-15,2026-03-15,2026-02-28,2026-12-31,2026-03-15,,',
    'lireDate : AAAA-MM-JJ, JJ/MM/AAAA, AAAA-MM et AAAA (fin de période), série Excel ; texte ou mois invalide → null → ' + ge.dates.join());
  // Légende cliquable : n'afficher qu'une phase
  const carteG = p.locator('#grille .carte:not(.carte-kpi)').first();
  await carteG.locator('[data-sk-serie]').filter({ hasText: 'Pilotage' }).click();
  const gf = await carteG.evaluate(c => ({ barres: c.querySelectorAll('svg.sk-gantt g.sk-clic').length,
    rangs: c.querySelectorAll('svg.sk-gantt rect.sk-bande').length }));
  await carteG.locator('[data-sk-serie]').filter({ hasText: 'Pilotage' }).click();
  const gr = await carteG.evaluate(c => c.querySelectorAll('svg.sk-gantt g.sk-clic').length);
  A(gf.barres === 7 && gf.rangs === 1 && gr === ge.lignes,
    'Gantt : légende → seule la phase Pilotage (7 comités sur 1 rangée), puis retour à toutes les barres → ' + JSON.stringify(gf) + ' / ' + gr);
  // Clic sur une barre → détail de la rangée
  await carteG.locator('svg.sk-gantt g.sk-clic').first().click(); await p.waitForTimeout(300);
  const gd = await carteG.evaluate(c => { const d = c.querySelector('.sk-detail'); return d ? d.textContent : ''; });
  A(/Ateliers de besoins/.test(gd) && / j/.test(gd), 'Gantt : clic sur une tâche → détail (charge par responsable) → ' + gd.slice(0, 80));
  // le clic filtre aussi les autres tuiles (filtrage croisé) : retiré par le ✕ de sa pastille
  await p.click('[data-fc-retirer]'); await p.waitForFunction(() => document.getElementById('filtreCroise').hidden);
  // Lignes illisibles ignorées et signalées ; date de fin avant le début
  const gi = await p.evaluate(() => { const el = document.createElement('div'); document.body.appendChild(el);   // sans détail : rangées non cliquables
    StatsKit.bloc(el, [{ t: 'A', d: '2026-01-05', f: '2026-01-20' }, { t: 'B', d: 'demain', f: '2026-02-01' },
      { t: 'C', d: '2026-03-01', f: '2026-02-01' }, { t: 'D', d: '2026-02', f: '2026-03' }],
      { type: 'gantt', titre: 'g', dimension: { champ: 't' }, debut: { champ: 'd' }, fin: { champ: 'f' } });
    const r = { rangs: el.querySelectorAll('.sk-gantt-lib').length, txt: el.textContent,
      tip: [...el.querySelectorAll('g[data-sk-tip]')].map(g => g.getAttribute('data-sk-tip')).join(' / ') }; el.remove(); return r; });
  A(gi.rangs === 2 && /2 lignes ignorées/.test(gi.txt) && /\(59 j\)/.test(gi.tip),
    'Gantt : dates illisibles ou fin < début → lignes ignorées et signalées ; AAAA-MM en fin = dernier jour du mois → ' + JSON.stringify(gi));
  // Formulaire : créer un Gantt
  await p.click('#btnAjout'); await p.click('#mAjoutTuile'); await p.click('#tDonnees'); await p.selectOption('#fType', 'gantt');
  const fg = await p.evaluate(() => ({ deb: document.getElementById('fDebut').value, fin: document.getElementById('fFin').value,
    av: document.getElementById('fAvance').value,
    vis: ['fDebut', 'fFin', 'fAvance', 'fAuj'].every(id => document.getElementById(id).closest('label').offsetParent !== null),
    cache: ['fMesure', 'fChamp'].every(id => document.getElementById(id).closest('label').offsetParent === null),
    etiq: document.getElementById('fEtiq').closest('label').offsetParent !== null && document.getElementById('lblEtiq').textContent }));
  await p.selectOption('#fDim', 'responsable'); await p.selectOption('#fEtiq', 'tache'); await p.check('#fAuj'); await p.click('#fValider');
    await p.waitForTimeout(400);
  const fn = await p.evaluate(() => { const j = window.Demo.courant(), t = j.tuiles[j.tuiles.length - 1],
    c = [...document.querySelectorAll('#grille .carte:not(.carte-kpi)')].pop();
    return { n: j.tuiles.length, type: t.type, titre: t.titre, deb: t.debut && t.debut.champ, fin: t.fin && t.fin.champ, auj: t.aujourdhui,
      etiq: t.etiquette && t.etiquette.champ, rangs: c.querySelectorAll('.sk-gantt-lib').length,
      tip: c.querySelector('svg.sk-gantt g[data-sk-tip]').getAttribute('data-sk-tip').split('\n')[1] }; });
  A(fg.deb === 'debut' && fg.fin === 'fin' && fg.av === 'avancement' && fg.vis && fg.cache && fg.etiq === 'Nom de chaque barre',
    'formulaire Gantt : champs début / fin / avancement devinés et affichés, « Nom de chaque barre » proposé, mesure masquée → ' + JSON.stringify(fg));
  A(fn.n === 11 && fn.type === 'gantt' && fn.titre === 'Planning par responsable' && fn.deb === 'debut' && fn.fin === 'fin' && fn.auj === true
    && fn.rangs === 6 && fn.etiq === 'tache'
    && /\S/.test(fn.tip) && !/^phase/.test(fn.tip),
      'formulaire Gantt : tuile créée (6 rangées, une par responsable, trait du jour, nom de la tâche sur chaque barre) → ' + JSON.stringify(fn));

  // Axe du temps sur grand écran : mois, année au premier et en janvier, aucun libellé hors du cadre, pas de défilement
  await p.selectOption('#selJeu', 'E'); await p.waitForFunction(() => Demo.courant().id === 'E');
  const ax = await p.evaluate(() => { const s = document.querySelector('#grille svg.sk-gantt'), W = s.viewBox.baseVal.width;
    const t = [...s.querySelectorAll('text.sk-axe-txt:not(.sk-gantt-auj-txt)')];
    return { libs: t.map(x => x.textContent), coupe: t.some(x => x.getBBox().x + x.getBBox().width > W),
      defil: !!document.querySelector('#grille .sk-gantt-defil') }; });
  A(ax.libs.length >= 6 && /^sept\. 2026$/.test(ax.libs[0]) && ax.libs.includes('janv. 2027') && ax.libs.includes('oct.') && !ax.coupe && !ax.defil,
    'Gantt (1 280 px) : axe en mois, année au premier mois et en janvier, aucun libellé coupé, sans défilement → ' + JSON.stringify(ax));

  // Case « Trait aujourd'hui » sur une tuile existante : cochée → enregistrée et dessinée ; décochée → retirée (une case ne change
  // pas de « value » : l'instantané du formulaire doit lire « checked »)
  await p.selectOption('#selJeu', 'E'); await p.waitForFunction(() => Demo.courant().id === 'E');
  const kR = await p.evaluate(() => Demo.courant().tuiles.findIndex(t => t.titre === 'Planning par responsable'));
  const etatAuj = () => p.evaluate(k => { const t = Demo.courant().tuiles[k];
    const c = [...document.querySelectorAll('#grille .carte')].find(x => /Planning par responsable/.test(x.textContent));
    return { auj: t.aujourdhui, trait: !!(c && c.querySelector('.sk-gantt-auj')) }; }, kR);
  const a0 = await etatAuj();
  await tuile(p, kR, 'modifier'); await p.click('#tDonnees'); await p.check('#fAuj');
  const jsonAuj = await p.evaluate(() => /"aujourdhui": true/.test(document.getElementById('fJson').value));
  await p.click('#fValider'); await p.waitForTimeout(400);
  const a1 = await etatAuj();
  await tuile(p, kR, 'modifier'); await p.click('#tDonnees'); await p.uncheck('#fAuj'); await p.click('#fValider'); await p.waitForTimeout(400);
  const a2 = await etatAuj();
  A(!a0.auj && !a0.trait && jsonAuj && a1.auj === true && a1.trait && a2.auj === undefined && !a2.trait,
    'Gantt existant : « Trait aujourd’hui » coché → JSON et trait ; décoché → retiré → ' + JSON.stringify([a0, jsonAuj, a1, a2]));

  // ── Menu ⋯ du jeu : renommer, supprimer, rétablir ──
  const renommerPar = async () => { await p.click('#btnMenuJeu'); await p.click('#mRenommer'); };
  await p.evaluate(async csv => { await window.Demo.importer(new File([csv], 'loyers.csv', { type: 'text/csv' })); }, CSV);
  await p.waitForFunction(() => /importé/.test(window.Demo.courant().nom));
  const nmI = await p.evaluate(() => ({ nom: window.Demo.courant().nom }));
  await p.click('#btnMenuJeu');
  const nmM = await p.evaluate(() => ({ ouvert: !document.getElementById('menuJeu').hidden,
    exp: document.getElementById('btnMenuJeu').getAttribute('aria-expanded'),
    focus: document.activeElement.id, items: [...document.querySelectorAll('#menuJeu [role=menuitem]')].filter(b => !b.hidden).map(b => b.id) }));
  await p.keyboard.press('ArrowDown'); const nmF = await p.evaluate(() => document.activeElement.id);
  await p.keyboard.press('Escape');
    const nmEsc = await p.evaluate(() => ({ ferme: document.getElementById('menuJeu').hidden, focus: document.activeElement.id }));
  await p.click('#btnMenuJeu'); await p.click('#tGraphes'); const nmC = await p.evaluate(() => document.getElementById('menuJeu').hidden);
  // Inventaire 0.15.0 : Tab referme le menu et la tabulation repart du bouton ; flèche dans un menu sans entrée visible : pas d'erreur ;
  // focus sorti du menu autrement (programme, raccourci) : le menu se referme.
  const errMenu = []; const surErr = e => errMenu.push(e.message); p.on('pageerror', surErr);
  await p.click('#btnMenuJeu'); await p.keyboard.press('Tab');
  const nmT = await p.evaluate(() => ({ ferme: document.getElementById('menuJeu').hidden, dans: !!document.activeElement.closest('#menuJeu'),
    corps: document.activeElement === document.body }));
  await p.click('#btnMenuJeu');
  await p.evaluate(() => document.querySelectorAll('#menuJeu [role=menuitem]').forEach(b => { b.hidden = true; }));
  await p.evaluate(() => document.getElementById('menuJeu').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
  await p.evaluate(() => document.getElementById('menuJeu').dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true })));
  await p.evaluate(() => { document.querySelectorAll('#menuJeu [role=menuitem]').forEach(b => { b.hidden = false; }); document.getElementById('mRetablir').hidden = true; });
  await p.keyboard.press('Escape');
  await p.click('#btnMenuJeu'); await p.evaluate(() => document.getElementById('selJeu').focus());
  const nmS = await p.evaluate(() => document.getElementById('menuJeu').hidden);
  p.off('pageerror', surErr);
  // « Annuler » d'une suppression cliqué deux fois : le jeu n'est rétabli qu'une fois (pas deux entrées du même jeu)
  const nJ = await p.evaluate(() => Demo.jeux.length);
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer'); await p.click('#confOk');
  const dbl = await p.evaluate(() => { const b = document.querySelector('#message button'); b.click(); b.click();
    const ids = Demo.jeux.map(j => j.id); return { n: ids.length, uniques: new Set(ids).size }; });
  A(dbl.n === nJ && dbl.uniques === nJ, 'suppression puis « Annuler » cliqué deux fois : jeu rétabli une seule fois → ' + JSON.stringify({ nJ, dbl }));
  A(nmT.ferme && !nmT.dans && !nmT.corps && !errMenu.length && nmS,
    'menu ⋯ : Tab referme (focus hors du menu), flèche / Fin sans entrée visible sans erreur, focus sorti → menu refermé → '
      + JSON.stringify({ nmT, errMenu, nmS }));
  await renommerPar();
  const nmO = await p.evaluate(() => ({ form: !document.getElementById('formNom').hidden,
    sel: document.getElementById('selJeu').offsetParent === null, val: document.getElementById('nomJeu').value, focus: document.activeElement.id }));
  await p.fill('#nomJeu', '   '); await p.press('#nomJeu', 'Enter');
  const nmV = await p.evaluate(() => ({ msg: document.getElementById('message').textContent, ouvert: !document.getElementById('formNom').hidden }));
  await p.fill('#nomJeu', 'b — VENTES fictives'); await p.press('#nomJeu', 'Enter');
  const nmD = await p.evaluate(() => ({ msg: document.getElementById('message').textContent, ouvert: !document.getElementById('formNom').hidden }));
  await p.press('#nomJeu', 'Escape');
  const nmE = await p.evaluate(() => ({ ferme: document.getElementById('formNom').hidden, nom: window.Demo.courant().nom }));
  await renommerPar(); await p.fill('#nomJeu', '  Loyers   2026 '); await p.click('#formNom button[type=submit]');
  const nmN = await p.evaluate(() => { const s = document.getElementById('selJeu');
    return { nom: window.Demo.courant().nom, option: s.options[s.selectedIndex].textContent,
    liste: [...s.options].map(o => o.textContent), ferme: document.getElementById('formNom').hidden, msg: document.getElementById('message').textContent }; });
  A(/^loyers \(importé\)$/.test(nmI.nom) && nmM.ouvert && nmM.exp === 'true' && nmM.focus === 'mRenommer'
    && nmM.items.join() === 'mRenommer,mSupprimer' && nmF === 'mSupprimer'
    && nmEsc.ferme && nmEsc.focus === 'btnMenuJeu' && nmC,
      'menu ⋯ : Renommer / Supprimer, focus sur le 1ᵉʳ choix, flèches, Échap (focus rendu), clic à côté → ' + JSON.stringify([nmM, nmF, nmEsc, nmC]));
  A(nmO.form && nmO.sel && nmO.val === nmI.nom && nmO.focus === 'nomJeu', 'renommer : champ ouvert à la place de la liste, prérempli, focus → '
    + JSON.stringify(nmO));
  A(nmV.ouvert && /vide/.test(nmV.msg) && nmD.ouvert && /déjà/.test(nmD.msg) && nmE.ferme && nmE.nom === nmI.nom,
    'renommer : nom vide ou déjà pris (casse ignorée) refusé, Échap annule → ' + JSON.stringify([nmV, nmD, nmE]));
  A(nmN.nom === 'Loyers 2026' && nmN.option === 'Loyers 2026' && nmN.liste.includes('Loyers 2026') && nmN.ferme && /renommé/.test(nmN.msg),
    'renommer : nouveau nom (espaces réduits) dans la liste des jeux → ' + JSON.stringify(nmN));
  // Export Excel → réimport : le nom est repris (rendu unique : le jeu renommé est encore là)
  const [dn] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fn2 = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sknom-')), 'nom.xlsx'); await dn.saveAs(fn2);
  const nmX = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    const conf = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'jeu');
    await window.Demo.importer(new File([u], 'nom.xlsx')); await new Promise(r => setTimeout(r, 300));
    const s = document.getElementById('selJeu');
    return { conf: conf.map(r => r.resume), nom: window.Demo.courant().nom, liste: [...s.options].map(o => o.textContent)
      .filter(t => /Loyers/.test(t)), msg: document.getElementById('message').textContent };
  }, fs.readFileSync(fn2).toString('base64'));
  A(/statskit_Loyers_2026\.xlsx$/.test(dn.suggestedFilename()) && nmX.conf.join() === 'nom du jeu : Loyers 2026' && nmX.nom === 'Loyers 2026 (2)'
    && nmX.liste.join() === 'Loyers 2026,Loyers 2026 (2)' && !/ignorée/.test(nmX.msg),
    'renommer : nom dans le fichier et la feuille « configuration » ; réimport → nom repris (« (2) » s’il est déjà pris) → ' + dn.suggestedFilename()
      + ' ' + JSON.stringify(nmX));

  // Supprimer un jeu importé (confirmation, « Annuler » le rétablit)
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer');
  const sp1 = await p.evaluate(() => ({ dlg: document.getElementById('dlgConfirmer').open, txt: document.getElementById('confTexte').textContent,
    focus: document.activeElement.id }));
  await p.click('#confOk'); await p.waitForTimeout(200);
  const sp2 = await p.evaluate(() => { const s = document.getElementById('selJeu');
    return { liste: [...s.options].map(o => o.textContent), courant: window.Demo.courant().nom, msg: document.getElementById('message').textContent }; });
  await p.click('#message button.lien'); await p.waitForTimeout(200);
  const sp3 = await p.evaluate(() => ({ courant: window.Demo.courant().nom, n: [...document.getElementById('selJeu').options].length }));
  A(sp1.dlg && /réimporter/.test(sp1.txt) && sp1.focus === 'confNon' && !sp2.liste.includes('Loyers 2026 (2)') && sp2.courant === 'Loyers 2026'
    && /supprimé/.test(sp2.msg)
    && sp3.courant === 'Loyers 2026 (2)' && sp3.n === sp2.liste.length + 1,
      'supprimer un jeu importé : confirmation (focus sur Annuler), retiré de la liste, « Annuler » le rétablit → ' + JSON.stringify([sp1, sp2, sp3]));
  // Renommer et supprimer un jeu livré : gardés après rechargement ; « Rétablir les jeux de démonstration »
  await p.selectOption('#selJeu', 'A'); await p.waitForTimeout(200);
  await renommerPar(); await p.fill('#nomJeu', 'Population (démo)'); await p.press('#nomJeu', 'Enter');
  await p.selectOption('#selJeu', 'B'); await p.waitForTimeout(200);
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer');
  const sp4 = await p.evaluate(() => document.getElementById('confTexte').textContent);
  await p.click('#confOk'); await p.waitForTimeout(200);
  await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#grille .carte:not(.carte-kpi)').length > 0);
    await p.evaluate(() => window.Demo.charges);
  const sp5 = await p.evaluate(() => ({ liste: [...document.getElementById('selJeu').options].map(o => o.textContent) }));
  await p.click('#btnMenuJeu');
  const sp6 = await p.evaluate(() => ({ visible: !document.getElementById('mRetablir').hidden, txt: document.getElementById('mRetablir').textContent }));
  await p.click('#mRetablir'); await p.waitForTimeout(200);
  const sp7 = await p.evaluate(() => [...document.getElementById('selJeu').options].map(o => o.value).join());
  const alpha = l => l.slice().sort((a, b) => a.localeCompare(b, 'fr', { numeric: true, sensitivity: 'base' })).join('|') === l.join('|');
  A(/Rétablir les jeux de démonstration/.test(sp4) && sp5.liste[sp5.liste.length - 1] === 'Population (démo)' && alpha(sp5.liste)
    && !sp5.liste.some(t => /^B —/.test(t)) && sp5.liste.length === 9
    && sp6.visible && /\(1\)/.test(sp6.txt) && /^B,C,D,E,F,G,H,imp1-\w{8},imp2-\w{8},A$/.test(sp7),
      'jeu livré : renommé et retiré gardés après rechargement (jeux importés gardés aussi), liste par ordre alphabétique des noms '
        + '(« Population (démo) » après « Loyers 2026 ») ; « Rétablir » le remet dans la liste → '
        + JSON.stringify([sp5, sp6, sp7]));
  // Tri alphabétique : accents et casse ignorés, nombres dans l'ordre (« Jeu 2 » avant « Jeu 10 »)
  const tri = await p.evaluate(() => DemoSpec.parNom(['Jeu 10', 'été', 'Jeu 2', 'Zèbre', 'abeille', 'Été 2'].map(nom => ({ nom })))
    .map(j => j.nom).join('|'));
  A(tri === 'abeille|été|Été 2|Jeu 2|Jeu 10|Zèbre', 'liste des jeux : ordre alphabétique (accents, casse, nombres) → ' + tri);
  // Au moins un jeu : supprimer le dernier est refusé
  const sp8 = await p.evaluate(() => { const J = window.Demo.jeux; J.splice(1); window.Demo.choisir(J[0]); return J.length; });
  await p.click('#btnMenuJeu');
  const sp9 = await p.evaluate(() => document.getElementById('mSupprimer').getAttribute('aria-disabled'));
  await p.click('#mSupprimer', { force: true });   // aria-disabled : cliquable, mais sans effet
  const sp10 = await p.evaluate(() => ({ dlg: document.getElementById('dlgConfirmer').open, msg: document.getElementById('message').textContent }));
  A(sp8 === 1 && sp9 === 'true' && !sp10.dlg && /au moins un/.test(sp10.msg), 'dernier jeu : « Supprimer » désactivé, aucune suppression → '
    + JSON.stringify([sp9, sp10]));

  await fin();
})();
