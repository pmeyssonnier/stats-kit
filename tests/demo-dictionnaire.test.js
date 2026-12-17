/*
 * tests/demo-dictionnaire.test.js — démonstration de StatsKit : dictionnaire du jeu et détection automatique :
 * bandeau de propositions (sous-continent, continent, hiérarchie), « Appliquer », « Annuler », « Ne plus proposer » ;
 * fenêtre « Libellés et couleurs » (nom, libellé, ordre) suivie par les tuiles ; tranches dérivées ; export Excel (lignes « champ ») ;
 * time to do (export d'enquête fictif : periode_debut, date_statut, realise) : proposition (colonne, tuile KPI avec médiane et nombre de
 * ménages), valeurs
 * affichées, « Annuler », création à la main (calcul « Jours depuis une autre date »), colonne de début protégée.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-dictionnaire.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const { ouvrirDemo, choisirJeu, outil } = require('./_demo');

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
    return { cols: j.colonnes.slice(-3), der: j.derivees.map(d => d.nom).join(),
      ids: [...document.querySelectorAll('#propListe input')].map(i => i.value), msg: document.getElementById('message').textContent,
      garde: JSON.parse(localStorage.getItem('statskit-demo.config')).A.derivees.length,
        eu: j.lignes.filter(l => l.nationalite === 'BEL').every(l => l.sous_continent === 'Europe de l\'Ouest' && l.continent === 'Europe') }; });
  A(b1.cols.join() === 'sous_continent,continent,etat_civil' || (b1.der.includes('sous_continent') && b1.der.includes('continent')),
    'Appliquer : colonnes « sous_continent » et « continent » ajoutées → ' + b1.der);
  A(b1.eu && b1.ids.join() === 'pays-hier:nationalite' && /1 réglage appliqué/.test(b1.msg) && b1.garde === 4,
    'valeurs d’après le code (BEL → Europe de l’Ouest, Europe), réglage gardé, la hiérarchie reste proposée → ' + JSON.stringify(b1));
  await p.click('#message button');
  const b2 = await p.evaluate(() => ({ der: window.Demo.courant().derivees.length, n: document.querySelectorAll('#propListe input').length }));
  A(b2.der === 2 && b2.n === 2, 'Annuler : colonnes retirées, 2 réglages proposés de nouveau');
  await p.click('#propositions summary').catch(() => {});
  await p.click('#propIgnorer');
  A(await p.evaluate(() => document.getElementById('propositions').hidden), '« Ne plus proposer » : bandeau masqué');
  await p.reload(); await p.waitForSelector('#grille .carte:not(.carte-kpi)');
  A(await p.evaluate(() => document.getElementById('propositions').hidden && window.Demo.courant().ignorees.length === 2),
    'après rechargement : toujours plus proposé (gardé avec la configuration)');

  // ── Fenêtre « Libellés et couleurs » : sexe (dictionnaire du jeu A), libellé modifié, ordre inversé ──
  await outil(p, 'libelles');
  const puces = await p.evaluate(() => { const b = [...document.querySelectorAll('#listeChamps button')], i = b.findIndex(x => !x.classList.contains('regle'));
    return { regles: b.filter(x => x.classList.contains('regle')).map(x => x.firstChild.textContent).sort(),
      apres: b.slice(i).every(x => !x.classList.contains('regle')), n: b.length, nCols: window.Demo.courant().colonnes.length,
      onglet: document.getElementById('nbLibelles').textContent }; });
  A(puces.regles.join() === 'Nationalité,Sexe,Taille du ménage,Âge,État civil' && puces.apres && puces.n === puces.nCols && puces.onglet === '5',
    'sous-onglet « Libellés et couleurs » : toutes les colonnes en pastilles, les 5 réglées d’abord (noms du dictionnaire), compteur 5 → '
      + JSON.stringify(puces));
  await p.click('#listeChamps [data-champ="sexe"]');
  const d0 = await p.evaluate(() => ({ open: document.getElementById('dlgChamp').open, col: document.getElementById('chColonne').value,
    nom: document.getElementById('chNom').value,
    vals: [...document.querySelectorAll('#chValeurs li')].map(li => li.dataset.v + '=' + li.querySelector('.ch-lib').value + (li.dataset.coul || '')),
    ordre: document.getElementById('chOrdre').checked, pays: document.getElementById('chPays').hidden }));
  A(d0.open && d0.col === 'sexe' && d0.nom === 'Sexe' && d0.vals.join() === 'M=Hommes#1a237e,F=Femmes#c2185b' && d0.ordre && d0.pays,
    'fenêtre « Libellés et couleurs » : nom, libellés, couleurs et ordre du dictionnaire (pas de bouton « pays » pour le sexe) → ' + JSON.stringify(d0));
  // Palettes en un clic : Statbel (la plus fréquente reçoit la 1ʳᵉ couleur), « Sans couleur », puis Annuler n'enregistre rien
  await p.click('#dlgChamp [data-pal="aucune"]');
  const pal0 = await p.evaluate(() => ({ c: [...document.querySelectorAll('#chValeurs li')].map(li => li.dataset.coul || '-').join(),
    vides: document.querySelectorAll('#chValeurs .ch-pastille.vide').length }));
  await p.click('#dlgChamp [data-pal="statbel"]');
  const pal1 = await p.evaluate(() => { const l = [...document.querySelectorAll('#chValeurs li')].sort((a, b) => b.dataset.n - a.dataset.n);
    return { c: l.map(li => li.dataset.coul), apercu: [...document.querySelectorAll('#chApercu i')].map(i => i.style.background).length,
      etat: document.getElementById('chEtat').textContent }; });
  A(pal0.c === '-,-' && pal0.vides === 2 && pal1.c.join() === '#1a237e,#00897b' && pal1.apercu === 2 && /Statbel/.test(pal1.etat),
    'palettes : « Sans couleur » retire les couleurs (pastilles hachurées), « Statbel » les donne de la valeur la plus fréquente à la plus rare, barre d’aperçu → ' + JSON.stringify({ pal0, pal1 }));
  await p.click('#dlgChamp [data-pal="aucune"]');
  await p.evaluate(() => { const i = document.querySelector('#chValeurs li[data-v="M"] .ch-coul-v'); i.value = '#1a237e';
    i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => { const i = document.querySelector('#chValeurs li[data-v="F"] .ch-coul-v'); i.value = '#c2185b';
    i.dispatchEvent(new Event('input', { bubbles: true })); });
  A(await p.evaluate(() => [...document.querySelectorAll('#chValeurs li')].map(li => li.dataset.coul).join()) === '#1a237e,#c2185b',
    'pastille : choisir une couleur l’impose à la valeur');
  await p.fill('#chValeurs li[data-v="F"] .ch-lib', 'Femmes (F)');
  await p.click('#chValeurs li[data-v="F"] [data-monter]');
  await p.click('#chOk');
  // « close » de la fenêtre : asynchrone
  await p.waitForFunction(() => { const e = window.Demo.courant().champs.sexe; return e && e.libelles && e.libelles.F === 'Femmes (F)'; }, null,
    { timeout: 5000 }).catch(() => {});
  const d1 = await p.evaluate(() => ({ e: Object.assign({ libelles: {}, ordre: [], couleurs: {} }, window.Demo.courant().champs.sexe),
    sel: document.activeElement.dataset.champ || document.activeElement.id }));
  A(d1.e.nom === 'Sexe' && d1.e.libelles.F === 'Femmes (F)' && d1.e.ordre.join() === 'F,M' && d1.e.couleurs.M === '#1a237e',
    'Enregistrer : libellé et ordre écrits dans le dictionnaire → ' + JSON.stringify(d1.e));
  await p.click('#tGraphes');
  const leg = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')].find(c => /Femmes \(F\)/.test(c.textContent));
    return c ? c.querySelector('h3, .carte-titre')?.textContent || 'ok' : null; });
  A(leg !== null, 'tuiles : le nouveau libellé « Femmes (F) » est repris sans toucher aux tuiles → ' + leg);

  // ── Export Excel : lignes « champ » de la configuration, relues à l'identique ──
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const f = path.join(dir, 'dico.xlsx'); await dl.saveAs(f);
  const x = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    const l = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'champ'),
      re = await DemoIO.lire(new File([u], 'dico.xlsx'));
    return { n: l.length, resume: l[0] && l[0].resume, meme: JSON.stringify(re.champs) === JSON.stringify(window.Demo.courant().champs) };
  }, fs.readFileSync(f).toString('base64'));
  A(x.n === 5 && /^sexe « Sexe » : 2 valeurs, ordre imposé$/.test(x.resume) && x.meme,
    'export Excel : une ligne « champ » par colonne réglée, relue à l’identique → ' + JSON.stringify(x));

  // ── Colonne dérivée « tranches » : bornes proposées, aperçu, colonne ajoutée ──
  await outil(p, 'derivees'); await p.click('#btnDerivee');
  await p.selectOption('#derSource', 'age'); await p.selectOption('#derCalcul', 'tranches');
  const t0 = await p.evaluate(() => ({ vu: !document.getElementById('derTranches').hidden, bornes: document.getElementById('derBornes').value,
    unite: document.getElementById('derUnite').value }));
  await p.fill('#derBornes', '18 ; 65'); await p.fill('#derNom', 'grand_age');
  await p.click('#derOk');
  await p.waitForFunction(() => window.Demo.courant().derivees.some(d => d.nom === 'grand_age'), null, { timeout: 5000 }).catch(() => {});
  const t1 = await p.evaluate(() => { const j = window.Demo.courant();
    return { d: j.derivees.find(d => d.nom === 'grand_age'), v: [...new Set(j.lignes.map(l => l.grand_age))].sort() }; });
  A(t0.vu && /^15 ; 25 .*75$/.test(t0.bornes) && t0.unite === 'ans' && t1.d && t1.d.classes.length === 3
    && t1.v.join() === '0 – 17 ans,18 – 64 ans,65 ans et +',
    'colonne dérivée « tranches » : bornes d’âge proposées (15 … 75 ans), bornes saisies → 3 tranches → ' + JSON.stringify({ t0, v: t1.v }));

  // ── ✏️ Modifier une colonne dérivée : fenêtre pré-remplie, bornes changées, même nom ──
  const iG = await p.evaluate(() => window.Demo.courant().derivees.findIndex(d => d.nom === 'grand_age'));
  const carte = await p.evaluate(i => document.querySelector('#listeDerivees [data-der-mod="' + i + '"]').closest('li').textContent, iG);
  await p.click('#listeDerivees [data-der-mod="' + iG + '"]');
  const m0 = await p.evaluate(() => ({ titre: document.getElementById('derTitre').textContent, ok: document.getElementById('derOk').textContent,
    src: document.getElementById('derSource').value,
    calc: document.getElementById('derCalcul').value, bornes: document.getElementById('derBornes').value,
      unite: document.getElementById('derUnite').value, nom: document.getElementById('derNom').value,
    actif: !document.getElementById('derOk').disabled }));
  A(/grand_age/.test(carte) && /0 – 17 ans/.test(carte) && m0.titre === 'Modifier la colonne « grand_age »' && m0.ok === 'Enregistrer'
    && m0.src === 'age' && m0.calc === 'tranches'
    && m0.bornes === '18 ; 65' && m0.unite === 'ans' && m0.nom === 'grand_age' && m0.actif,
  '✏️ colonne dérivée : carte avec aperçu des tranches, fenêtre pré-remplie (source, calcul, bornes, unité, nom), son propre nom accepté → '
    + JSON.stringify(m0));
  await p.fill('#derNom', 'age');
  A(await p.evaluate(() => /existe déjà/.test(document.getElementById('derEtat').textContent) && document.getElementById('derOk').disabled),
    '✏️ : le nom d’une autre colonne est refusé');
  await p.fill('#derNom', 'grand_age'); await p.fill('#derBornes', '18 ; 40 ; 65'); await p.click('#derOk');
  await p.waitForFunction(() => { const d = window.Demo.courant().derivees.find(x => x.nom === 'grand_age'); return d && d.classes.length === 4; },
    null, { timeout: 5000 }).catch(() => {});
  const m1 = await p.evaluate(() => { const j = window.Demo.courant();
    return { n: j.derivees.filter(d => d.nom === 'grand_age').length, v: [...new Set(j.lignes.map(l => l.grand_age))].sort(),
    msg: document.getElementById('message').textContent }; });
  A(m1.n === 1 && m1.v.join() === '0 – 17 ans,18 – 39 ans,40 – 64 ans,65 ans et +' && /modifiée/.test(m1.msg),
    '✏️ Enregistrer : la même colonne recalculée sur chaque ligne (4 tranches), message → ' + JSON.stringify(m1));

  // ── Jeu D : sous-continent déduit de l'ISO3, bouton « noms des pays » pour la colonne ISO3 ──
  await choisirJeu(p, 'D');
  const dD = await p.evaluate(() => ({ cols: window.Demo.courant().colonnes.includes('sous_continent'),
    bandeau: document.getElementById('propositions').hidden }));
  await outil(p, 'libelles'); await p.click('#btnChamps'); await p.selectOption('#chColonne', 'iso3');
  const dP = await p.evaluate(() => !document.getElementById('chPays').hidden);
  await p.click('#chPays');
  const dL = await p.evaluate(() => document.querySelector('#chValeurs li[data-v="BEL"] .ch-lib').value);
  await p.keyboard.press('Escape');
  A(dD.cols && dD.bandeau && dP && dL === 'Belgique',
    'jeu D : colonne « sous_continent » déduite, rien à proposer ; codes ISO3 → « Remplir avec les noms des pays » (BEL → Belgique) → '
      + JSON.stringify({ dD, dP, dL }));
  A(await p.evaluate(() => !window.Demo.courant().champs.iso3), 'Échap : fenêtre fermée sans rien enregistrer');

  // ── Time to do : export d'enquête fictif (une ligne par ménage) ──
  // 40 ménages ; 32 réalisés, du 5 au 24 janvier (0 à 19 jours après le début du 5 janvier) → délai moyen 10 j ; 8 non réalisés sans date
  const csvTtd = 'enquete;periode_debut;periode_fin;menage;statut;realise;date_statut\n' + Array.from({ length: 40 }, (_, i) =>
    ['LFS', '05/01/2026', '01/02/2026', 'M' + (100 + i), i % 5 ? 'Réalisé' : 'Refus', i % 5 ? 1 : 0,
      i % 5 ? String(5 + i % 20).padStart(2, '0') + '/01/2026' : ''].join(';')).join('\n');
  await p.setInputFiles('#fichier', { name: 'enquete.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeff' + csvTtd) });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  const tP = await p.evaluate(() => Array.from(document.querySelectorAll('#propListe li')).map(li => li.textContent.trim()).filter(t => /Time to do/.test(t)));
  A(tP.length === 1 && tP[0].indexOf('« time_to_do » (jours de « periode_debut » à « date_statut ») et tuile KPI (délai moyen, médiane et nombre de ménages)') > 0
    && /« realise » = 1/.test(tP[0]),
    'time to do : proposé d’après periode_debut et date_statut, filtré sur realise = 1 → ' + JSON.stringify(tP));
  await p.click('#tGraphes'); await p.click('#propositions summary');
  await p.evaluate(() => document.querySelectorAll('#propListe input').forEach(i => { i.checked = /^ttd:/.test(i.value); }));
  await p.click('#propOk');
  await p.waitForFunction(() => Array.from(document.querySelectorAll('#grille .carte-kpi')).some(c => /Time to do/.test(c.textContent)));
  const tA = await p.evaluate(() => { const j = window.Demo.courant(), k = Array.from(document.querySelectorAll('#grille .carte-kpi'))
    .find(c => /Time to do/.test(c.textContent));
  return { v: j.lignes.slice(0, 6).map(r => r.time_to_do), kpi: k ? k.textContent.replace(/\s+/g, ' ') : '',
    filtres: j.tuiles.filter(t => /Time to do/.test(t.titre)).map(t => t.filtre && t.filtre.champ + '=' + t.filtre.valeur) }; });
  A(tA.v.join() === ',1,2,3,4,' && /Time to do\D*10,0 j\s*médiane 10 j · 32 ménages/.test(tA.kpi) && tA.filtres.join() === 'realise=1',
    'time to do appliqué : jours par ménage (vide si non daté), un KPI « 10,0 j » et dessous « médiane 10 j · 32 ménages » (réalisés datés) → '
      + JSON.stringify(tA));
  // le texte suit les sélecteurs : réalisés du 5 au 9 janvier seulement (délais 1 à 4) → médiane 2,5 j sur 8 ménages
  const tF = await p.evaluate(() => { const T = window.DemoSpec, t = window.Demo.courant().tuiles.find(x => /Time to do/.test(x.titre));
    const c = T.versConfig(t), l = window.Demo.courant().lignes.filter(r => r.realise === 1 && r.time_to_do !== '' && r.time_to_do < 5);
    return c.sousTexte(null, l); });
  A(tF === 'médiane 2,5 j · 8 ménages', 'sous-texte recalculé sur les lignes de la tuile → ' + tF);
  await p.click('#message button');
  await p.waitForFunction(() => !window.Demo.courant().colonnes.includes('time_to_do'));
  A(await p.evaluate(() => !window.Demo.courant().tuiles.some(t => /Time to do/.test(t.titre || ''))), '« Annuler » : colonne et tuiles du time to do retirées');
  // À la main : onglet Tableau › Colonnes dérivées › « + Ajouter », source date_statut, calcul « Jours depuis… », début proposé
  await outil(p, 'derivees'); await p.click('#btnDerivee');
  await p.selectOption('#derSource', 'date_statut'); await p.selectOption('#derCalcul', 'jours');
  const tM = await p.evaluate(() => ({ deb: document.getElementById('derDebut').value, vu: !document.getElementById('derJours').hidden,
    nom: document.getElementById('derNom').value, etat: document.getElementById('derEtat').textContent,
    debuts: Array.from(document.getElementById('derDebut').options).map(o => o.value) }));
  A(tM.vu && tM.deb === 'periode_debut' && tM.debuts.join() === 'periode_debut,periode_fin' && tM.nom === 'time_to_do'
    && /05\/01\/2026 → 06\/01\/2026 → 1 j/.test(tM.etat) && /8 ligne\(s\) sans valeur lisible ou terminée\(s\) avant le début/.test(tM.etat),
  'création à la main : date de début proposée (periode_debut), aperçu « début → fin → jours », lignes sans date comptées → ' + JSON.stringify(tM));
  await p.click('#derOk');
  await p.waitForFunction(() => window.Demo.courant().colonnes.includes('time_to_do'));
  await outil(p, 'colonnes'); await p.click('#btnColonnes');
  const tC = await p.evaluate(() => { const li = document.querySelector('#colListe li[data-col="periode_debut"]');
    return li ? (li.querySelector('input').disabled ? 'bloquée · ' : '') + li.textContent.replace(/\s+/g, ' ') : ''; });
  await p.keyboard.press('Escape');
  A(/^bloquée · .*Utilisée par colonne dérivée « time_to_do »/.test(tC), 'la colonne de début (periode_debut) sert à « time_to_do » : elle ne peut pas être retirée → ' + tC);

  // ── Jeu F (livré) : suivi d'enquête, KPI time to do déjà en place, rien à proposer ──
  await choisirJeu(p, 'F'); await p.click('#tGraphes');
  await p.waitForFunction(() => Array.from(document.querySelectorAll('#grille .carte-kpi')).some(c => /Time to do/.test(c.textContent)));
  const tJ = await p.evaluate(() => { const j = window.Demo.courant(), v = j.lignes.filter(r => r.realise === 1).map(r => r.time_to_do).sort((a, b) => a - b);
    const k = v.length >> 1, moy = v.reduce((a, b) => a + b, 0) / v.length, med = v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2;
    const fr = (x, d) => x.toLocaleString('fr-BE', { minimumFractionDigits: d, maximumFractionDigits: d });
    const attendu = fr(moy, 1) + ' j' + 'médiane ' + med.toLocaleString('fr-BE', { maximumFractionDigits: 1 }) + ' j · ' + v.length + ' ménages';
    const kpi = Array.from(document.querySelectorAll('#grille .carte-kpi')).find(c => /Time to do/.test(c.textContent)).textContent.replace(/\s+/g, ' ');
    return { ok: kpi.indexOf(attendu) >= 0, attendu, kpi, bandeau: document.getElementById('propositions').hidden,
      vides: j.lignes.filter(r => r.realise === 1 && r.time_to_do === '').length }; });
  A(tJ.ok && tJ.bandeau && tJ.vides === 0, 'jeu F : KPI « ⏱️ Time to do » (moyenne, médiane, ménages) recalculé à l’identique, rien à proposer → '
    + JSON.stringify(tJ));
  await fin();
})();
