/*
 * tests/_demo.js — ouverture de la démonstration pour les suites tests/demo-*.test.js :
 *     const { ouvrirDemo, choisirJeu, importerCsv, CSV, tuile } = require('./_demo');
 *     const { b, ctx, p, srv, errs, etat, URL_DEMO, dir, fin } = await ouvrirDemo();
 * Page neuve (1280 × 900, téléchargements acceptés) sur demo/index.html, tuiles du jeu A dessinées, fonds de carte chargés ; erreurs JS et console
 * collectées dans errs ; choisirJeu(p, 'C') et importerCsv(p) : état de départ d'une suite (un jeu livré, ou le CSV importé) ; dir : dossier temporaire
 * (fichiers exportés). fin() vérifie « aucune erreur JS », ferme le navigateur et le serveur, puis affiche le bilan.
 */
const { chromium, serve, EXEC, A, bilan } = require('./_harness');
const fs = require('fs');
const path = require('path');
const os = require('os');

// CSV fictif (60 logements) pour l'import : nombres « 12,5 », codes « 0470… » à garder en texte
const CSV = 'ville;type;surface;loyer;chambres;code\n' + Array.from({ length: 60 }, (_, i) =>
  [['Liège', 'Namur', 'Gand', 'Mons'][i % 4], ['Appartement', 'Maison'][i % 2], 30 + (i * 37) % 160, (450 + (i * 53) % 1400) + ',5', 1 + i % 4,
    '0470' + (100 + i)].join(';')).join('\n');

async function choisirJeu(p, id) {
  await p.selectOption('#selJeu', id);
  await p.waitForFunction(id => window.Demo.courant().id === id, id);
}
async function importerCsv(p) {
  await p.setInputFiles('#fichier', { name: 'logements.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeff' + CSV) });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
}

// opts.fondsALaDemande : ne pas précharger les fonds de carte (js/fonds.js) ; sinon ils sont chargés dès l'ouverture, pour que
// les suites lisent les cartes aussitôt un jeu choisi (le chargement à la demande est vérifié par demo-ouverture).
// opts.contexte : options du contexte Playwright (ex. un téléphone : devices['Pixel 7']) à la place de la fenêtre 1280 × 900.
async function ouvrirDemo(opts) {
  const srv = await serve();
  const b = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
  const ctx = await b.newContext(Object.assign({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }, opts && opts.contexte));
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const URL_DEMO = srv.url + '/demo/index.html', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skdemo-'));
  await p.goto(URL_DEMO, { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);
  if (!(opts && opts.fondsALaDemande)) {
    await p.evaluate(() => Promise.all(Object.keys(DemoCartes.CATALOGUE).map(DemoCartes.charger)));
    await p.waitForFunction(() => !document.querySelector('#grille .attente-fond'));
  }
  // graphiques, tuiles KPI
  const etat = () => p.evaluate(() => ({ cartes: document.querySelectorAll('#grille .carte:not(.carte-kpi)').length,
    kpis: document.querySelectorAll('#grille .carte-kpi').length,
   
    resume: document.getElementById('resume').textContent, jeu: document.getElementById('selJeu').value,
      msg: document.getElementById('message').textContent }));
  const fin = async () => {
    A(errs.length === 0, 'aucune erreur JS' + (errs.length ? ' → ' + errs.join(' | ') : ''));
    await b.close(); if (srv.close) srv.close();
    bilan();
  };
  return { srv, b, ctx, p, errs, etat, URL_DEMO, dir, fin };
}

// Action d'une tuile par son menu « ⋯ » : `cible` = rang de la tuile (nombre) ou sélecteur de sa carte ; action = modifier, dupliquer,
// supprimer, png, csv, largeur, plein.
async function tuile(p, cible, action) {
  const b = typeof cible === 'number' ? '#grille [data-menu-tuile="' + cible + '"]' : cible + ' [data-menu-tuile]';
  // Le menu se ferme quand la page défile ; or l'évènement « scroll » arrive une image APRÈS le défilement : celui d'un enregistrement
  // (en douceur) ou celui de Playwright amenant « ⋯ » à l'écran refermerait le menu à peine ouvert. Donc : « ⋯ » amené à l'écran
  // d'abord, puis attente d'une page immobile (3 images de suite) avant le clic ; nouvel essai s'il s'est refermé quand même.
  for (let i = 0; ; i++) {
    await p.$eval(b, el => { const r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) el.scrollIntoView({ block: 'center' }); });
    await p.evaluate(() => new Promise(r => { let y = NaN, n = 0;
      (function f() { if (scrollY === y) { if (++n >= 3) return r(); } else { n = 0; y = scrollY; } requestAnimationFrame(f); })(); }));
    if (await p.isVisible('#menuTuile')) await p.keyboard.press('Escape');
    await p.click(b);
    try { await p.click('#menuTuile [data-' + action + ']', { timeout: 1500 }); return; } catch (e) { if (i >= 3) throw e; await p.waitForTimeout(400); }
  }
}

// onglet Tableau → sous-onglet d'outil (donnees, derivees, libelles, colonnes, qualite)
async function outil(p, nom) {
  if (!(await p.isVisible('#outilsOnglets'))) await p.click('#tTableau');
  await p.click('#outilsOnglets [data-outil="' + nom + '"]');
}

module.exports = { ouvrirDemo, choisirJeu, importerCsv, CSV, tuile, outil };
