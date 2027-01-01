/*
 * tests/demo-audit.test.js — audit du tableau de bord (bouton « Vérifier », demo/js/audit.js). Contrôles (fonction pure) : tuile en
 * erreur, vide (avec ou sans filtre), sans titre, titre long, KPI sous les graphiques, doublon, trop de couleurs, de barres, de lignes
 * de table, trop de tuiles, de KPI, source et date absentes, données anciennes ; tri par niveau. Démo : panneau ouvert et fermé
 * (Échap, ✕), mis à jour à chaque changement, « Placer en haut » (avec « Annuler »), « Voir », « Modifier », « Source et date ».
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-audit.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();

  // ── Contrôles (fonction pure) ──
  const c = await p.evaluate(() => {
    const K = t => Object.assign({ type: 'kpi', mesure: { type: 'compte' } }, t), G = t => Object.assign({ type: 'barres', dimension: { champ: 'a' },
      mesure: { type: 'compte' } }, t), ok = { lignes: 10, total: 10 }, src = { texte: 'Enquête', date: '2026-06-30' };
    const run = (tuiles, rendus, source, lignes, auj) => DemoAudit.controler({ tuiles, rendus: rendus || tuiles.map(() => ok),
      source: source === undefined ? src : source, lignesJeu: lignes || [], aujourdhui: auj || new Date(2026, 11, 15) });
    const codes = l => l.map(x => x.code + (x.k != null ? x.k : '')).join(' ');
    const r = {};
    r.propre = run([K({ titre: 'Ménages' }), G({ titre: 'Par région' })]);
    const tu = [K({ titre: 'A' }), G({ titre: 'Ventes par catégorie' }), G({ titre: '', dimension: { champ: 'e' } }), K({ titre: 'B', mesure: { type: 'somme', champ: 'v' } }), G({ titre: 'Copie', large: true }),
      G({ titre: 'x'.repeat(70), dimension: { champ: 'b' } }), G({ titre: 'Vide', dimension: { champ: 'c' } }), G({ titre: 'Filtrée', dimension: { champ: 'd' } })];
    const re = [ok, { lignes: 10, total: 10, couleurs: 12, barres: 20 }, { erreur: 'colonne « z » absente' }, ok, ok, { lignes: 5, total: 5, lignesTable: 80 },
      { lignes: 0, total: 0, vide: true }, { lignes: 0, total: 30, vide: true }];
    const l = run(tu, re);
    r.codes = codes(l); r.niveaux = l.map(x => x.niveau[0]).join('');
    r.txt = {}; l.forEach(x => { r.txt[x.code + (x.k != null ? x.k : '')] = x.texte; });
    r.monter = (l.find(x => x.code === 'kpiBas') || {}).action;
    r.trop = codes(run(Array.from({ length: 11 }, (_, i) => G({ titre: 'T' + i, dimension: { champ: 'c' + i } }))));
    r.kpis = codes(run(Array.from({ length: 7 }, (_, i) => K({ titre: 'K' + i, mesure: { type: 'somme', champ: 'v' + i } }))));
    r.sansSource = run([G({ titre: 'T' })], null, null).map(x => x.code + ':' + x.texte).join();
    r.sansDate = codes(run([G({ titre: 'T' })], null, { texte: 'Enquête' }));
    const L = [{ m: '2024-03' }, { m: '2024-11' }, { m: 'n/a' }];
    r.ancienMois = run([G({ titre: 'T' })], null, { texte: 'E', date: { champ: 'm' } }, L).map(x => x.texte).join();
    r.recentMois = codes(run([G({ titre: 'T' })], null, { texte: 'E', date: { champ: 'm' } }, L, new Date(2025, 11, 1)));
    r.ancienAn = run([G({ titre: 'T' })], null, { texte: 'E', date: { champ: 'an' } }, [{ an: 2021 }, { an: 2022 }]).map(x => x.texte).join();
    return r;
  });
  A(c.propre.length === 0, 'contrôles : tableau de bord propre (KPI en haut, titres, source et date récente) → aucun point → ' + JSON.stringify(c.propre));
  A(c.codes === 'erreur2 couleurs1 titre2 kpiBas3 doublon4 vide6 vide7 barres1 titreLong5 table5' && c.niveaux === 'crrrrrrccc',
    'contrôles : erreur d’abord, puis à revoir, puis conseils (chacun dans l’ordre des tuiles) → ' + c.codes + ' / ' + c.niveaux);
  A(/ne s’affiche pas : colonne « z » absente/.test(c.txt.erreur2) && /même sans filtre/.test(c.txt.vide6) && /avec les filtres actuels/.test(c.txt.vide7)
    && /position 3/.test(c.txt.titre2) && /mêmes données que « Ventes par catégorie »/.test(c.txt.doublon4) && /12 couleurs/.test(c.txt.couleurs1)
    && /20 barres/.test(c.txt.barres1) && /80 lignes/.test(c.txt.table5) && /70 caractères/.test(c.txt.titreLong5)
    && c.monter.code === 'monter' && c.monter.vers === 1,
    'contrôles : textes (message d’erreur, vide avec ou sans filtre, position, doublon nommé, nombres) ; KPI → « Placer en haut » avant le 1ᵉʳ graphique → '
      + JSON.stringify(c.txt));
  A(c.trop === 'trop' && c.kpis === 'kpiNombre', 'contrôles : plus de 10 tuiles hors chiffres clés (à revoir), plus de 6 KPI (conseil) → ' + c.trop + ' / ' + c.kpis);
  A(/^source:.*ni la date/.test(c.sansSource) && c.sansDate === 'date', 'contrôles : source et date absentes (un seul conseil), date seule absente → '
    + c.sansSource + ' / ' + c.sansDate);
  A(/s’arrêtent en novembre 2024 \(il y a 2 ans\)/.test(c.ancienMois) && c.recentMois === '' && /s’arrêtent en 2022 \(il y a 4 ans\)/.test(c.ancienAn),
    'contrôles : données anciennes (plus de 18 mois) d’après la colonne de date (mois, années ; valeurs illisibles ignorées) → '
      + c.ancienMois + ' / ' + c.ancienAn);

  // ── Démo : panneau ──
  const lire = () => p.evaluate(() => ({ ouvert: !document.getElementById('audit').hidden, res: document.getElementById('auditResume').textContent,
    codes: [...document.querySelectorAll('#auditListe li')].map(li => li.dataset.code),
    exp: document.getElementById('btnAudit').getAttribute('aria-expanded') }));
  await choisirJeu(p, 'B');
  await p.click('#btnAudit');
  const b = await lire();
  A(b.ouvert && b.exp === 'true' && b.res === '1 point à revoir, 1 conseil.' && b.codes.join() === 'trop,date',
    'jeu B : « Vérifier » ouvre le panneau — trop de tuiles, date des données absente → ' + JSON.stringify(b));
  await p.keyboard.press('Escape');
  const ferme = await p.evaluate(() => ({ cache: document.getElementById('audit').hidden, focus: document.activeElement.id }));
  A(ferme.cache && ferme.focus === 'btnAudit', 'Échap ferme le panneau et rend le focus au bouton → ' + JSON.stringify(ferme));

  // jeu F : KPI descendu sous les graphiques → « Placer en haut »
  await choisirJeu(p, 'F');
  await p.click('#btnAudit');
  const f0 = await lire();
  await p.focus('#grille [data-deplacer="0"]'); await p.keyboard.press('End');
  const f1 = await lire();
  await p.click('#auditListe li[data-code="kpiBas"] [data-audit-action]');
  const f2 = await p.evaluate(() => { const t = window.Demo.courant().tuiles, kpi = t.map(x => x.type === 'kpi' && !x.dimension && !x.mesures);
    return { ordre: kpi.lastIndexOf(true) < kpi.indexOf(false), premier: t.findIndex(x => x.titre === 'Ménages'),
      msg: document.getElementById('message').textContent, codes: [...document.querySelectorAll('#auditListe li')].map(li => li.dataset.code) }; });
  A(!f0.codes.some(x => ['erreur', 'vide', 'titre', 'kpiBas', 'doublon', 'couleurs', 'trop'].includes(x)) && f1.codes.includes('kpiBas')
    && f2.ordre && !f2.codes.includes('kpiBas') && /Annuler/.test(f2.msg),
    'jeu F : rien à revoir ; KPI déplacé en fin → signalé aussitôt ; « Placer en haut » le remet avant les graphiques (message avec « Annuler ») → '
      + JSON.stringify({ f0: f0.codes, f1: f1.codes, f2 }));

  // doublon (tuile dupliquée) : « Voir » souligne la tuile, « Modifier » ouvre son formulaire
  const kG = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(x => x.type !== 'kpi'));
  await tuile(p, kG, 'dupliquer');
  const d0 = await lire();
  await p.click('#auditListe li[data-code="doublon"] [data-audit-voir]');
  const vu = await p.evaluate(() => { const li = document.querySelector('#auditListe li[data-code="doublon"]'), a = document.activeElement,
    carte = a.closest('.carte'); return { signalee: !!(carte && carte.classList.contains('signalee')), menu: a.hasAttribute('data-menu-tuile'),
    k: carte && carte.dataset.k, texte: li.textContent }; });
  await p.click('#auditListe li[data-code="doublon"] [data-audit-modifier]');
  await p.waitForSelector('#dlgTuile[open]');
  const mo = await p.evaluate(k => ({ titre: document.getElementById('fTitre').value, attendu: window.Demo.courant().tuiles[k].titre }), +vu.k);
  await p.keyboard.press('Escape');
  A(d0.codes.includes('doublon') && vu.signalee && vu.menu && +vu.k === kG + 1 && mo.titre === mo.attendu,
    'doublon signalé ; « Voir » souligne la copie et met le focus sur son menu ⋯ ; « Modifier » ouvre son formulaire → ' + JSON.stringify({ vu, mo }));

  // tuile vide et sans titre (réglée par le JSON du jeu) : mise à jour au rendu
  await p.evaluate(k => { const t = window.Demo.courant().tuiles[k + 1]; t.titre = ''; t.filtre = { champ: Object.keys(window.Demo.courant().lignes[0])[0], valeur: '§' };
    window.Demo.rendu(); }, kG);
  const v = await lire();
  A(v.codes.includes('vide') && v.codes.includes('titre') && !v.codes.includes('doublon') && /point/.test(v.res),
    'tuile sans titre et vide : signalée au rendu suivant (plus un doublon : son filtre la distingue) → ' + JSON.stringify(v));

  // « Source et date » : onglet Tableau, outil Source et date
  await choisirJeu(p, 'B');
  await p.click('#auditListe li[data-code="date"] [data-audit-action]');
  const s = await p.evaluate(() => ({ tableau: !document.getElementById('pTableau').hidden,
    outil: document.querySelector('#outilsOnglets [aria-selected="true"]').dataset.outil, focus: document.activeElement.id }));
  A(s.tableau && s.outil === 'source' && s.focus === 'oSource', '« Source et date » ouvre l’onglet Tableau sur l’outil Source et date → ' + JSON.stringify(s));
  await p.click('#tGraphes');
  const r = await lire();
  await p.click('#auditFermer');
  A(r.ouvert && (await lire()).ouvert === false, 'retour à Graphiques : le panneau est toujours là ; ✕ le ferme');

  await fin();
})();
