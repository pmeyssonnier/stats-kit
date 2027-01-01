/*
 * tests/demo-selecteurs.test.js — démonstration de StatsKit : sélecteurs et hiérarchies : choix multiple, portée, arbre, export Excel, création et modification
 * des niveaux, infobulle au formulaire.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-selecteurs.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  await choisirJeu(p, 'D');   // état de départ : jeu D (sélecteur continent › sous_continent › pays, noms du dictionnaire)
  const d3 = await p.evaluate(() => ({ niv: window.Demo.courant().selecteurs[0].niveaux,
    nom: document.querySelector('#selecteurs details.sel .sel-nom').textContent }));
  A(d3.niv.join() === 'continent,sous_continent,pays' && d3.nom === 'Continent › Sous-continent › Pays',
    'jeu D : hiérarchie continent › sous-continent › pays (sous-continent déduit de l’ISO3), noms du dictionnaire → ' + JSON.stringify(d3));
  // la suite travaille sur deux niveaux : « Modifier les niveaux » retire le sous-continent
  await p.locator('#selecteurs details.sel summary').first().click(); await p.click('#selecteurs details.sel [data-sel-niveaux]');
  await p.click('#hierNiveaux [data-suppr="1"]'); await p.click('#hierOk'); await p.keyboard.press('Escape');
  // Sélecteur « continent » (jeu D) : choix multiple, filtre KPI, tuiles et tableau ; portée limitée à des tuiles choisies (KPI compris)
  const g0 = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type !== 'kpi'));   // 1ᵉʳ graphique (après les tuiles KPI)
  const selD = p.locator('#selecteurs details.sel').first();
  A(await selD.locator('.sel-nom').textContent() === 'Continent › Pays' && /Toutes/.test(await selD.locator('.sel-val').textContent()),
    'jeu D : sélecteur hiérarchique « continent › pays » présent, toutes les valeurs');
  await selD.locator('summary').click(); await selD.locator('.sel-v').first().waitFor();
  const valsD = await selD.locator('.sel-v span').allTextContents();
  await selD.locator('[data-v="Europe"]').check(); await selD.locator('[data-v="Asie"]').check();
  const fD = await p.evaluate(() => { const L = window.Demo.courant().lignes,
    eu = new Set(L.filter(r => r.continent === 'Europe' || r.continent === 'Asie').map(r => r.iso3));
    return { ouvert: document.querySelector('#selecteurs details.sel').open, val: document.querySelector('#selecteurs .sel-val').textContent,
      kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent, attendu: String(eu.size),
      notes: document.querySelectorAll('#grille .tuile-filtre').length, n: document.querySelectorAll('#grille .carte:not(.carte-kpi), #grille .carte.kpi-liste').length,   // graphiques et KPI en liste
        resume: document.getElementById('resume').textContent,
      zones: document.querySelectorAll('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) path.sk-zone-ok').length }; });
  A(valsD.length === 5 && fD.ouvert && /Asie, Europe|Europe, Asie/.test(fD.val) && fD.kpi === fD.attendu && fD.notes === fD.n
    && /lignes retenues sur/.test(fD.resume) && fD.zones === +fD.attendu,
    'sélecteur : Europe + Asie cochés (fenêtre restée ouverte) → KPI « pays » = ' + fD.kpi
      + ', carte réduite à ces pays, rappel 🔎 sur chaque tuile → ' + JSON.stringify(fD));
  // Carte cadrée sur la sélection : Amériques seules → les zones retenues occupent le dessin (Aléoutiennes, Groenland… n'étirent rien)
  await selD.locator('[data-v="Europe"]').uncheck(); await selD.locator('[data-v="Asie"]').uncheck(); await selD.locator('[data-v="Amériques"]').check();
  const cadre = async n => p.evaluate(n => { const svg = document.querySelectorAll('#grille .carte:not(.carte-kpi)')[n].querySelector('svg.sk-carte'), vb = svg.viewBox.baseVal;
    const bb = [...svg.querySelectorAll(n === 0 ? 'path.sk-zone-ok' : 'circle')].map(e => e.getBBox())
      .reduce((a, b) => ({ x0: Math.min(a.x0, b.x), y0: Math.min(a.y0, b.y), x1: Math.max(a.x1, b.x + b.width),
        y1: Math.max(a.y1, b.y + b.height) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    return { l: +((Math.min(bb.x1, vb.width) - Math.max(bb.x0, 0)) / vb.width).toFixed(2),
      h: +((Math.min(bb.y1, vb.height) - Math.max(bb.y0, 0)) / vb.height).toFixed(2) }; }, n);
  const cAm = await cadre(0), pAm = await cadre(5);
  const seules = await p.evaluate(() => { const c = document.querySelector('#grille .carte:not(.carte-kpi)'),
    L = window.Demo.courant().lignes.filter(r => r.continent === 'Amériques');
    return { ok: c.querySelectorAll('path.sk-zone-ok').length, autres: c.querySelectorAll('path.sk-zone:not(.sk-zone-ok)').length,
      sans: !!c.querySelector('.sk-sans'), attendu: new Set(L.map(r => r.iso3)).size }; });
  A(seules.autres === 0 && !seules.sans && seules.ok >= seules.attendu,
    'carte filtrée : seulement les pays du continent (aucun autre pays en gris, pas de « sans donnée ») → ' + JSON.stringify(seules));
  A(cAm.h >= 0.85 && pAm.h >= 0.85 && cAm.l >= 0.4 && pAm.l >= 0.4,   // Amériques : plus hautes que larges → toute la hauteur
    'cartes filtrées (Amériques) : cadrées sur la sélection, zones et capitales (cadrage « fond » remplacé) → '
      + JSON.stringify({ zones: cAm, capitales: pAm }));
  await selD.locator('[data-v="Amériques"]').uncheck(); await selD.locator('[data-v="Europe"]').check(); await selD.locator('[data-v="Asie"]').check();
  await selD.locator('input[value="choix"]').check();
  const libK = await selD.locator('[data-cible="tuile:0"]').locator('xpath=..').textContent();
  await selD.locator('[data-cible="tuile:0"]').uncheck(); await selD.locator('[data-cible="tuile:' + g0 + '"]').uncheck();
  const pD = await p.evaluate(g0 => ({ kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent,
    hors0: window.Demo.courant().tuiles[g0].horsSelecteurs, horsK: window.Demo.courant().tuiles[0].horsSelecteurs,
    note0: !!document.querySelector('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) .tuile-filtre'),
      note1: !!document.querySelector('#grille .carte:nth-child(2 of .carte:not(.carte-kpi)) .tuile-filtre'),
    zones: document.querySelectorAll('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) path.sk-zone-ok').length,
      total: new Set(window.Demo.courant().lignes.map(r => r.iso3)).size }), g0);
  A(/^\s*KPI Pays$/.test(libK) && pD.kpi === String(pD.total) && JSON.stringify(pD.hors0) === '["continent › pays"]'
    && JSON.stringify(pD.horsK) === '["continent › pays"]' && !pD.note0 && pD.note1 && pD.zones === pD.total,
    'portée « tuiles choisies » (KPI marqués « KPI ») : 1ᵉʳ KPI et 1ᵉʳ graphique décochés → tous les pays, les autres restent filtrés → ' + JSON.stringify(pD));
  await p.keyboard.press('Escape');
  A(await p.evaluate(() => !document.querySelector('#selecteurs details[open]') && document.activeElement.matches('#selecteurs summary')),
    'Échap : sélecteur fermé, focus sur son titre');
  await p.click('#tTableau');
  A(/lignes retenues sur/.test(await p.textContent('#resume'))
    && await p.evaluate(() => /^[\d\s\u202f]+ lignes/.test(document.querySelector('#tableau .tab-info').textContent)
      && !document.querySelector('#tableau .tab-info').textContent.startsWith(String(window.Demo.courant().lignes.length))),
    'tableau : filtré par les sélecteurs');
  await p.click('#tGraphes');
  await p.reload(); await p.waitForSelector('#grille .carte:not(.carte-kpi)'); await p.selectOption('#selJeu', 'D');
  const rD = await p.evaluate(g0 => ({ s: window.Demo.courant().selecteurs, hors: window.Demo.courant().tuiles[g0].horsSelecteurs }), g0);
  A(rD.s[0].chemins.length === 2 && rD.s[0].portee === 'choix' && rD.hors[0] === 'continent › pays',
    'sélecteur gardé après rechargement (valeurs, portée, tuiles choisies)');
  await p.locator('#selecteurs details.sel summary').first().click();
  await p.locator('#selecteurs input[value="page"]').check();
  await p.click('#selecteurs [data-sel-effacer]');
  const eD = await p.evaluate(() => ({ s: window.Demo.courant().selecteurs[0], hors: window.Demo.courant().tuiles.some(t => t.horsSelecteurs),
    resume: document.getElementById('resume').textContent }));
  A(!eD.s.chemins.length && !eD.s.portee && !eD.hors && !/retenues/.test(eD.resume), '« toute la page » puis « Tout effacer » : plus aucun filtre');
  // Arbre continent › pays : déplier l'Europe, la cocher (tous ses pays), décocher la France (→ les autres pays d'Europe), ajouter le Brésil
  const selH = p.locator('#selecteurs details.sel').first();
  await selH.locator('[data-pli=\'Europe\']').click();
  const fr = selH.locator('input[data-chemin=\'["Europe","France"]\']');
  const deplie = { aria: await selH.locator('[data-pli=\'Europe\']').getAttribute('aria-expanded'), fr: await fr.count() };
  await selH.locator('[data-v="Europe"]').first().check();
  const h1 = await p.evaluate(() => ({ ch: window.Demo.courant().selecteurs[0].chemins,
    frCoche: document.querySelector('#selecteurs input[data-chemin=\'["Europe","France"]\']').checked,
      kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent }));
  await selH.locator('input[data-chemin=\'["Europe","France"]\']').uncheck();
  await selH.locator('[data-pli=\'Amériques\']').click();
  await selH.locator('input[data-chemin=\'["Amériques","Brésil"]\']').check();
  const h2 = await p.evaluate(() => { const L = window.Demo.courant().lignes, eu = new Set(L.filter(r => r.continent === 'Europe').map(r => r.iso3)),
    s = window.Demo.courant().selecteurs[0];
    const eur = document.querySelector('#selecteurs input[data-chemin=\'["Europe"]\']');
    return { n: s.chemins.length, eu: eu.size, france: s.chemins.some(c => c[1] === 'France'), europe: s.chemins.some(c => c.length === 1),
      bresil: s.chemins.some(c => c[1] === 'Brésil'),
      mixte: eur.indeterminate && !eur.checked, kpi: document.querySelector('#grille .carte-kpi .sk-kpi-val').textContent,
        val: document.querySelector('#selecteurs .sel-val').textContent,
      zones: document.querySelectorAll('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) path.sk-zone-ok').length }; });
  A(deplie.aria === 'true' && deplie.fr === 1 && JSON.stringify(h1.ch) === '[["Europe"]]' && h1.frCoche,
    'arbre : Europe dépliée (ses pays en dessous), cochée → chemin [Europe], ses pays cochés avec elle → ' + JSON.stringify({ deplie, h1 }));
  A(h2.n === h2.eu && !h2.france && !h2.europe && h2.bresil && h2.mixte && h2.kpi === String(h2.eu) && h2.zones === h2.eu,
    'arbre : France décochée → les autres pays d’Europe (Europe à moitié cochée) ; + Brésil → KPI « pays » = ' + h2.kpi + ' → ' + JSON.stringify(h2));
  // Export Excel avec le sélecteur hiérarchique : json (réimport identique), résumé en clair, feuille « hierarchies » (arbre, lignes, retenu)
  const [dlH] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skhier-')), 'hier.xlsx'); await dlH.saveAs(fH);
  const xH = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    const conf = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'selecteur');
    const h = XLSX.utils.sheet_to_json(wb.Sheets.hierarchies, { header: 1, defval: '' }), s = window.Demo.courant().selecteurs[0];
    const re = await DemoIO.lire(new File([u], 'hier.xlsx'));
    const ligne = (c, p) => h.find(l => l[0] === c && l[1] === p) || [];
    return { feuilles: wb.SheetNames, resume: conf[0].resume, memeJson: JSON.stringify(JSON.parse(conf[0].json)) === JSON.stringify(s),
      titre: h[0][0], entetes: h[1],
      n: h.length - 2, pays: new Set(window.Demo.courant().lignes.map(r => r.iso3)).size, france: ligne('Europe', 'France'),
        belgique: ligne('Europe', 'Belgique'), bresil: ligne('Amériques', 'Brésil'),
      chili: ligne('Amériques', 'Chili'), reimport: JSON.stringify(re.selecteurs) === JSON.stringify(window.Demo.courant().selecteurs),
        donnees: re.lignes.length === window.Demo.courant().lignes.length };
  }, fs.readFileSync(fH).toString('base64'));
  A(JSON.stringify(xH.feuilles.slice(0, 3)) === '["donnees","configuration","hierarchies"]' && xH.memeJson
    && /^continent › pays : Europe › Albanie, .*Amériques › Brésil/.test(xH.resume)
    && /^continent › pays — \d+ choix$/.test(xH.titre) && JSON.stringify(xH.entetes) === '["continent","pays","lignes","retenu"]' && xH.n === xH.pays
    && xH.france[3] === 'non' && xH.belgique[3] === 'oui' && xH.belgique[2] === 10 && xH.bresil[3] === 'oui' && xH.chili[3] === 'non' && xH.reimport
      && xH.donnees,
  'export Excel : sélecteur hiérarchique (json identique au réimport, résumé en clair, feuille « hierarchies » : un pays par ligne, retenu oui / non) → ' + JSON.stringify(xH));
  await selH.locator('summary').click();
  await selH.locator('.sel-cherche').fill('bres');
  const rech = await selH.locator('.sel-v span').allTextContents();
  A(JSON.stringify(rech) === '["Amériques","Brésil"]', 'recherche dans l’arbre (sans accents) : le pays et son continent → ' + JSON.stringify(rech));
  await selH.locator('.sel-cherche').fill('');
  await p.click('#selecteurs [data-sel-effacer]');
  await p.keyboard.press('Escape');
  // ajout / retrait d'un sélecteur
  await p.selectOption('#selAjout', 'niveau_revenu');
  A(await p.evaluate(() => window.Demo.courant().selecteurs.length === 2 && document.querySelector('#selecteurs details[data-i="1"]').open
    && document.activeElement.classList.contains('sel-cherche')), 'ajout d’un sélecteur : ouvert, recherche sous le focus');
  await p.keyboard.type('élev');
  const elev = await p.evaluate(() => [...document.querySelectorAll('#selecteurs details[data-i="1"] .sel-v')].filter(l => !l.hidden)
    .map(l => l.textContent.trim()).join());
  A(/^Revenu élevé\s/.test(elev), 'recherche dans les libellés des valeurs, sans tenir compte des accents (« élev » → Revenu élevé) → ' + elev);
  await p.click('#selecteurs details[data-i="1"] [data-sel-retirer]');
  A(await p.evaluate(() => window.Demo.courant().selecteurs.length === 1 && /retiré/.test(document.getElementById('message').textContent)),
    'retrait d’un sélecteur, avec « Annuler »');
  // Créer une hiérarchie : « 🌳 Créer une hiérarchie… », une colonne par niveau, ordre, avertissements, puis « Créer »
  await p.selectOption('#selAjout', '__hier');
  const hv0 = await p.evaluate(() => ({ open: document.getElementById('dlgHier').open, foc: document.activeElement.matches('#hierNiveaux select'),
    bloque: document.getElementById('hierOk').disabled }));
  await p.selectOption('#hierNiveaux select[data-k="0"]', 'pays'); await p.selectOption('#hierNiveaux select[data-k="1"]', 'niveau_revenu');
  const hvAvert = await p.textContent('#hierEtat');
  await p.click('#hierPlus'); await p.selectOption('#hierNiveaux select[data-k="2"]', 'continent'); await p.click('#hierTrier');
  const hvOrdre = await p.evaluate(() => [...document.querySelectorAll('#hierNiveaux select')].map(e => e.value));
  await p.click('#hierOk');
  const hv1 = await p.evaluate(() => { const s = window.Demo.courant().selecteurs, d = document.querySelector('#selecteurs details[data-i="1"]');
    return { niv: s[1].niveaux, n: s.length, open: !!(d && d.open), nom: d.querySelector('.sel-nom').textContent,
      top: [...d.querySelectorAll('.sel-v span')].map(e => e.textContent), dlg: document.getElementById('dlgHier').open }; });
  A(hv0.open && hv0.foc && hv0.bloque && /« niveau_revenu » \(3 valeurs\) est moins détaillé que « pays »/.test(hvAvert)
    && JSON.stringify(hvOrdre) === '["niveau_revenu","continent","pays"]'
    && JSON.stringify(hv1.niv) === JSON.stringify(hvOrdre) && hv1.n === 2 && hv1.open && !hv1.dlg
      && hv1.nom === 'Niveau de revenu › Continent › Pays' && JSON.stringify(hv1.top) === '["Revenu faible","Revenu intermédiaire","Revenu élevé"]',
    'créer une hiérarchie : niveaux choisis, avertissement d’ordre, « Trier », sélecteur créé et ouvert → ' + JSON.stringify({ hv0, hvAvert, hvOrdre, hv1 }));
  // Modifier les niveaux : retirer « pays » du 1ᵉʳ sélecteur (continent › pays) → sélecteur simple « continent », choix des continents gardés
  await p.keyboard.press('Escape');
  const s0 = p.locator('#selecteurs details[data-i="0"]'); await s0.locator('summary').click();
  await s0.locator('[data-v="Europe"]').first().check();
  await s0.locator('[data-pli=\'Asie\']').click(); await s0.locator('input[data-chemin=\'["Asie","Japon"]\']').check();
  await s0.locator('[data-sel-niveaux]').click();
  const hvDouble = await p.textContent('#hierOk');
  await p.click('#hierNiveaux [data-suppr="1"]'); await p.click('#hierOk');
  const hv2 = await p.evaluate(() => ({ s: window.Demo.courant().selecteurs[0],
    nom: document.querySelector('#selecteurs details[data-i="0"] .sel-nom').textContent }));
  A(hvDouble === 'Appliquer' && JSON.stringify(hv2.s) === '{"champ":"continent","valeurs":["Europe"]}' && hv2.nom === 'Continent',
    'modifier les niveaux : continent › pays → continent (Europe gardée, Japon retiré avec le niveau pays) → ' + JSON.stringify(hv2));
  await p.keyboard.press('Escape');
  await p.click('#btnOrigine').catch(() => {});
  // Infobulle au formulaire : lignes reprises du JSON, ajout d'une mesure → JSON, infobulle de la carte, retrait → JSON sans elle
  await tuile(p, g0, 'modifier'); await p.click('#tApparence');
  const ib0 = await p.evaluate(() => [...document.querySelectorAll('#fInfo .info-ligne')].map(l => [l.querySelector('[data-i="type"]').value,
    l.querySelector('[data-i="champ"]').value, l.querySelector('[data-i="libelle"]').value]));
  await p.click('#fInfo [data-info-ajout]');
  const li = p.locator('#fInfo .info-ligne').last();
  await li.locator('[data-i="type"]').selectOption('part');
  const partVisible = await li.locator('[data-i="valeur"]').isVisible();
  const refusPart = await p.textContent('#jsonEtat');
  await li.locator('[data-i="champ"]').selectOption('continent'); await li.locator('[data-i="valeur"]').fill('Europe');
  const ib1 = JSON.parse(await p.inputValue('#fJson')).infobulle;
  await p.click('#fValider'); await p.waitForTimeout(150);
  const tipBEL = await p.$eval('#grille .carte:nth-child(1 of .carte:not(.carte-kpi)) path.sk-zone-ok[data-sk-cle="BEL"]', e => e.getAttribute('data-sk-tip'));
  await tuile(p, g0, 'modifier'); await p.click('#tApparence');
  await p.click('#fInfo .info-ligne:last-child [data-info-suppr]'); await p.click('#fInfo .info-ligne:last-child [data-info-suppr]');
  const ib2 = JSON.parse(await p.inputValue('#fJson'));
  await p.click('#fValider'); await p.waitForTimeout(150);
  A(JSON.stringify(ib0) === '[["moyenne","pib_hab","PIB / hab. moyen : {n} €"]]' && partVisible && /Infobulle, ligne 2/.test(refusPart)
    && ib1.length === 2 && ib1[1].type === 'part' && ib1[1].valeur === 'Europe' && /Part de « Europe » : \{n\} %/.test(ib1[1].libelle)
    && /PIB \/ hab\. moyen : [\d\s\u202f]+ €\nPart de « Europe » : 100 %/.test(tipBEL) && !('infobulle' in ib2) && /Espérance/.test(ib2.titre),
  'infobulle au formulaire : reprise du JSON, ajout d’une part (valeur exigée, libellé automatique), infobulle de la carte, retrait de toutes les lignes → '
    + JSON.stringify({ ib0, refusPart, ib1, tipBEL, ib2: ib2.infobulle }));
  // KPI : même éditeur
  await tuile(p, 2, 'modifier'); await p.click('#kInfo [data-info-ajout]');
  await p.locator('#kInfo .info-ligne').last().locator('[data-i="champ"]').selectOption('pib_hab');
  const kj = JSON.parse(await p.inputValue('#fJson'));
  await p.click('#fValider'); await p.waitForTimeout(150);
  A(kj.infobulle && kj.infobulle[0].type === 'moyenne' && kj.infobulle[0].champ === 'pib_hab' && kj.infobulle[0].libelle === 'Moyenne de pib_hab : {n}'
    && /^Moyenne de pib_hab : [\d\s\u202f]+,\d$/.test(await p.$eval('#grille .carte[data-k="2"] .sk-kpi-item', e => e.getAttribute('data-sk-tip') || '')),
  'KPI : infobulle réglée au formulaire → ' + JSON.stringify(kj.infobulle));
  await p.click('#btnOrigine');
  await p.selectOption('#selJeu', 'C'); await p.waitForFunction(() => /744 lignes/.test(document.getElementById('resume').textContent));
  // Jeu C : hiérarchie région › province › commune ; cocher le Hainaut (province) → ses villes seules
  const selC = p.locator('#selecteurs details.sel').first();
  const nomC = await selC.locator('.sel-nom').textContent();
  await selC.locator('summary').click(); await selC.locator('[data-pli=\'Wallonie\']').click();
  await selC.locator('[data-pli=\'Wallonie\u0001Hainaut\']').click();
  const villesH = await p.evaluate(() => [...document.querySelectorAll('#selecteurs input[data-chemin^=\'["Wallonie","Hainaut",\']')].map(e => e.dataset.v));
  await selC.locator('input[data-chemin=\'["Wallonie","Hainaut"]\']').check();
  const hC = await p.evaluate(() => { const L = window.Demo.courant().lignes;
    return { attendu: L.filter(r => r.province === 'Hainaut').length, resume: document.getElementById('resume').textContent,
    villes: [...new Set(L.filter(r => r.province === 'Hainaut').map(r => r.commune))].sort(),
      val: document.querySelector('#selecteurs .sel-val').textContent }; });
  A(nomC === 'region › province › commune' && JSON.stringify(villesH.slice().sort()) === JSON.stringify(hC.villes)
    && hC.resume.startsWith(hC.attendu + ' lignes retenues') && hC.val === 'Hainaut',
    'jeu C : arbre région › province › commune, Hainaut coché → ses villes seules → ' + JSON.stringify({ nomC, villesH, hC }));
  await p.click('#selecteurs [data-sel-effacer]'); await p.keyboard.press('Escape');

  await fin();
})();
