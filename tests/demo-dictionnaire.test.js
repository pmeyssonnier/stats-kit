/*
 * tests/demo-dictionnaire.test.js — démonstration de StatsKit : dictionnaire du jeu et détection automatique :
 * bandeau de propositions (sous-continent, continent, hiérarchie), « Appliquer », « Annuler », « Ne plus proposer » ;
 * fenêtre « Libellés et couleurs » (nom, libellé, ordre) suivie par les tuiles ; tranches dérivées ; export Excel (lignes « champ »).
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-dictionnaire.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const { ouvrirDemo, choisirJeu } = require('./_demo');

(async () => {
  const { p, dir, fin } = await ouvrirDemo();
  // ── Jeu A : nationalités en codes ISO3 → sous-continent, continent et hiérarchie proposés ──
  const b0 = await p.evaluate(() => ({ vu: !document.getElementById('propositions').hidden, titre: document.getElementById('propTitre').textContent,
    ids: [...document.querySelectorAll('#propListe input')].map(i => i.value), coches: document.querySelectorAll('#propListe input:checked').length }));
  A(b0.vu && /^2 réglages proposés/.test(b0.titre) && b0.ids.join() === 'pays-regions:nationalite,pays-hier:nationalite' && b0.coches === 2,
    'jeu A : bandeau « 2 réglages proposés » (sous-continent et continent, hiérarchie), cochés → ' + JSON.stringify(b0));
  await p.click('#propositions summary');
  await p.uncheck('#propListe input[value="pays-hier:nationalite"]');
  await p.click('#propOk');
  await p.waitForFunction(() => window.Demo.courant().derivees.length === 4, null, { timeout: 5000 }).catch(() => {});
  const b1 = await p.evaluate(() => { const j = window.Demo.courant();
    return { cols: j.colonnes.slice(-3), der: j.derivees.map(d => d.nom).join(), ids: [...document.querySelectorAll('#propListe input')].map(i => i.value), msg: document.getElementById('message').textContent,
      garde: JSON.parse(localStorage.getItem('statskit-demo.config')).A.derivees.length, eu: j.lignes.filter(l => l.nationalite === 'BEL').every(l => l.sous_continent === 'Europe de l\'Ouest' && l.continent === 'Europe') }; });
  A(b1.cols.join() === 'sous_continent,continent,etat_civil' || (b1.der.includes('sous_continent') && b1.der.includes('continent')), 'Appliquer : colonnes « sous_continent » et « continent » ajoutées → ' + b1.der);
  A(b1.eu && b1.ids.join() === 'pays-hier:nationalite' && /1 réglage appliqué/.test(b1.msg) && b1.garde === 4, 'valeurs d’après le code (BEL → Europe de l’Ouest, Europe), réglage gardé, la hiérarchie reste proposée → ' + JSON.stringify(b1));
  await p.click('#message button');
  const b2 = await p.evaluate(() => ({ der: window.Demo.courant().derivees.length, n: document.querySelectorAll('#propListe input').length }));
  A(b2.der === 2 && b2.n === 2, 'Annuler : colonnes retirées, 2 réglages proposés de nouveau');
  await p.click('#propositions summary').catch(() => {});
  await p.click('#propIgnorer');
  A(await p.evaluate(() => document.getElementById('propositions').hidden), '« Ne plus proposer » : bandeau masqué');
  await p.reload(); await p.waitForSelector('#grille .carte:not(.carte-kpi)');
  A(await p.evaluate(() => document.getElementById('propositions').hidden && window.Demo.courant().ignorees.length === 2), 'après rechargement : toujours plus proposé (gardé avec la configuration)');

  // ── Fenêtre « Libellés et couleurs » : sexe (dictionnaire du jeu A), libellé modifié, ordre inversé ──
  await p.click('#tTableau');
  const puces = await p.evaluate(() => [...document.querySelectorAll('#listeChamps button')].map(b => b.textContent));
  A(puces.join() === '🏷 Sexe,🏷 Nationalité,🏷 État civil,🏷 Âge,🏷 Taille du ménage', 'onglet Tableau : colonnes réglées listées (noms du dictionnaire) → ' + puces.join());
  await p.click('#listeChamps [data-champ="sexe"]');
  const d0 = await p.evaluate(() => ({ open: document.getElementById('dlgChamp').open, col: document.getElementById('chColonne').value, nom: document.getElementById('chNom').value,
    vals: [...document.querySelectorAll('#chValeurs tr')].map(tr => tr.dataset.v + '=' + tr.querySelector('.ch-lib').value + (tr.querySelector('.ch-coul-on').checked ? tr.querySelector('.ch-coul-v').value : '')),
    ordre: document.getElementById('chOrdre').checked, pays: document.getElementById('chPays').hidden }));
  A(d0.open && d0.col === 'sexe' && d0.nom === 'Sexe' && d0.vals.join() === 'M=Hommes#1a237e,F=Femmes#c2185b' && d0.ordre && d0.pays,
    'fenêtre « Libellés et couleurs » : nom, libellés, couleurs et ordre du dictionnaire (pas de bouton « pays » pour le sexe) → ' + JSON.stringify(d0));
  await p.fill('#chValeurs tr[data-v="F"] .ch-lib', 'Femmes (F)');
  await p.click('#chValeurs tr[data-v="F"] [data-monter]');
  await p.click('#chOk');
  await p.waitForFunction(() => { const e = window.Demo.courant().champs.sexe; return e && e.libelles && e.libelles.F === 'Femmes (F)'; }, null, { timeout: 5000 }).catch(() => {});   // « close » de la fenêtre : asynchrone
  const d1 = await p.evaluate(() => ({ e: Object.assign({ libelles: {}, ordre: [], couleurs: {} }, window.Demo.courant().champs.sexe), sel: document.activeElement.dataset.champ || document.activeElement.id }));
  A(d1.e.nom === 'Sexe' && d1.e.libelles.F === 'Femmes (F)' && d1.e.ordre.join() === 'F,M' && d1.e.couleurs.M === '#1a237e', 'Enregistrer : libellé et ordre écrits dans le dictionnaire → ' + JSON.stringify(d1.e));
  await p.click('#tGraphes');
  const leg = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')].find(c => /Femmes \(F\)/.test(c.textContent)); return c ? c.querySelector('h3, .carte-titre')?.textContent || 'ok' : null; });
  A(leg !== null, 'tuiles : le nouveau libellé « Femmes (F) » est repris sans toucher aux tuiles → ' + leg);

  // ── Export Excel : lignes « champ » de la configuration, relues à l'identique ──
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const f = path.join(dir, 'dico.xlsx'); await dl.saveAs(f);
  const x = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    const l = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'champ'), re = await DemoIO.lire(new File([u], 'dico.xlsx'));
    return { n: l.length, resume: l[0] && l[0].resume, meme: JSON.stringify(re.champs) === JSON.stringify(window.Demo.courant().champs) };
  }, fs.readFileSync(f).toString('base64'));
  A(x.n === 5 && /^sexe « Sexe » : 2 valeurs, ordre imposé$/.test(x.resume) && x.meme, 'export Excel : une ligne « champ » par colonne réglée, relue à l’identique → ' + JSON.stringify(x));

  // ── Colonne dérivée « tranches » : bornes proposées, aperçu, colonne ajoutée ──
  await p.click('#tTableau'); await p.click('#btnDerivee');
  await p.selectOption('#derSource', 'age'); await p.selectOption('#derCalcul', 'tranches');
  const t0 = await p.evaluate(() => ({ vu: !document.getElementById('derTranches').hidden, bornes: document.getElementById('derBornes').value, unite: document.getElementById('derUnite').value }));
  await p.fill('#derBornes', '18 ; 65'); await p.fill('#derNom', 'grand_age');
  await p.click('#derOk');
  await p.waitForFunction(() => window.Demo.courant().derivees.some(d => d.nom === 'grand_age'), null, { timeout: 5000 }).catch(() => {});
  const t1 = await p.evaluate(() => { const j = window.Demo.courant(); return { d: j.derivees.find(d => d.nom === 'grand_age'), v: [...new Set(j.lignes.map(l => l.grand_age))].sort() }; });
  A(t0.vu && /^15 ; 25 .*75$/.test(t0.bornes) && t0.unite === 'ans' && t1.d && t1.d.classes.length === 3 && t1.v.join() === '0 – 17 ans,18 – 64 ans,65 ans et +',
    'colonne dérivée « tranches » : bornes d’âge proposées (15 … 75 ans), bornes saisies → 3 tranches → ' + JSON.stringify({ t0, v: t1.v }));

  // ── Jeu D : sous-continent déduit de l'ISO3, bouton « noms des pays » pour la colonne ISO3 ──
  await choisirJeu(p, 'D');
  const dD = await p.evaluate(() => ({ cols: window.Demo.courant().colonnes.includes('sous_continent'), bandeau: document.getElementById('propositions').hidden }));
  await p.click('#btnChamps'); await p.selectOption('#chColonne', 'iso3');
  const dP = await p.evaluate(() => !document.getElementById('chPays').hidden);
  await p.click('#chPays');
  const dL = await p.evaluate(() => document.querySelector('#chValeurs tr[data-v="BEL"] .ch-lib').value);
  await p.keyboard.press('Escape');
  A(dD.cols && dD.bandeau && dP && dL === 'Belgique', 'jeu D : colonne « sous_continent » déduite, rien à proposer ; codes ISO3 → « Remplir avec les noms des pays » (BEL → Belgique) → ' + JSON.stringify({ dD, dP, dL }));
  A(await p.evaluate(() => !window.Demo.courant().champs.iso3), 'Échap : fenêtre fermée sans rien enregistrer');
  await fin();
})();
