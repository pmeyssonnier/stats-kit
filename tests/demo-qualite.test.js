/*
 * tests/demo-qualite.test.js — démonstration de StatsKit : contrôle de qualité des données (onglet Tableau, panneau « 🩺 »).
 * Un CSV fictif aux défauts connus (texte parmi des nombres, âge impossible, date illisible, variantes d'écriture, espaces,
 * code pays inconnu, valeurs manquantes, ligne en double, valeur extrême) ; « Voir les lignes » ; feuille Excel « qualite ».
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-qualite.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const fs = require('fs');
const path = require('path');
const { ouvrirDemo, outil } = require('./_demo');

const PAYS = ['BEL', 'FRA', 'DEU', 'NLD', 'LUX', 'ITA', 'ESP', 'PRT', 'AUT', 'CHE'];
const VILLES = ['Liège', 'Namur', 'Gand', 'Mons'];
const lignes = Array.from({ length: 40 }, (_, i) => ({ id: 'D' + (100 + i), ville: VILLES[i % 4], pays: PAYS[i % 10], age: 20 + (i * 7) % 50,
  montant: String(100 + (i * 37) % 90).replace('.', ','), date: '2025-' + String(1 + i % 12).padStart(2, '0') + '-15' }));
lignes[3].montant = 'n/a'; lignes[8].montant = '';                // texte parmi des nombres ; valeur manquante
lignes[5].age = 150;                                             // âge impossible
lignes[6].date = '2025-13-01';                                   // date illisible
lignes[9].ville = 'liege'; lignes[13].ville = 'Mons  Ouest';    // variante d'écriture ; espaces doublés (l'import CSV retire ceux des bords)
lignes[11].pays = 'XXX';                                         // code pays inconnu
lignes[20].montant = '9500';                                     // valeur extrême
const csv = 'id;ville;pays;age;montant;date\n' + lignes.concat([Object.assign({}, lignes[2])])   // ligne en double
  .map(l => [l.id, l.ville, l.pays, l.age, l.montant, l.date].join(';')).join('\n');

(async () => {
  const { p, dir, fin } = await ouvrirDemo();
  // Jeu A (livré) : rien à signaler
  await p.click('#tTableau');
  const a = await p.evaluate(() => ({ titre: document.getElementById('qualiteTitre').textContent,
    ok: document.getElementById('qualite').classList.contains('q-ok'), n: document.querySelectorAll('#qualiteListe .q-voir').length }));
  A(a.titre === 'Qualité des données : aucun problème détecté' && a.ok && a.n === 0, 'jeu A : « aucun problème détecté » (liseré vert) → ' + JSON.stringify(a));

  await p.setInputFiles('#fichier', { name: 'controle.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + csv) });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  await outil(p, 'qualite');
  const q = await p.evaluate(() => ({ onglet: document.getElementById('oQualite').classList.contains('alerte')
    && document.getElementById('nbQualite').textContent, titre: document.getElementById('qualiteTitre').textContent,
      erreur: document.getElementById('qualite').classList.contains('q-erreur'),
    items: [...document.querySelectorAll('#qualiteListe li')].map(li => li.className.replace('q-', '') + ' ' + li.querySelector('strong').textContent),
    ex: [...document.querySelectorAll('#qualiteListe li')].map(li => (li.querySelector('.q-ex') || {}).textContent || '') }));
  const has = t => q.items.some(i => i.includes(t));
  A(/^Qualité des données : 3 erreurs, \d alertes?, \d remarques?$/.test(q.titre) && q.erreur && q.items[0].startsWith('erreur')
    && /^\d+$/.test(q.onglet) && +q.onglet >= 3,
    'CSV aux défauts connus : résumé « 3 erreurs, N alertes… », erreurs en tête, liseré rouge, sous-onglet « Qualité » marqué avec le nombre de problèmes → ' + q.titre + ' / ' + q.onglet);
  A(has('erreur « montant » — Texte dans une colonne de nombres') && has('erreur « age » — Âge impossible') && has('erreur « date » — Dates illisibles'),
    'erreurs : texte parmi des nombres (n/a), âge impossible (150), date illisible (mois 13) → ' + JSON.stringify(q.items));
  A(has('alerte « ville » — Variantes d’écriture') && has('alerte « ville » — Espaces en trop') && has('alerte « pays » — Codes pays inconnus')
    && has('Lignes en double') && has('« montant » — Valeurs extrêmes')
    && has('info « montant » — Valeurs manquantes'),
  'alertes : variantes d’écriture, espaces, code pays inconnu, doublon, valeur extrême ; remarque : valeur manquante');
  A(q.ex.some(e => /Liège \/ liege/.test(e)) && q.ex.some(e => /XXX/.test(e)) && q.ex.some(e => /n\/a/.test(e)) && q.ex.some(e => /9\s?500/.test(e)),
    'exemples cités (Liège / liege, XXX, n/a, 9 500)');

  // « Voir les lignes » : tableau réduit aux lignes concernées, puis « Tout afficher »
  await p.click('#qualiteListe li:has(strong:text("Codes pays inconnus")) .q-voir');
  const v = await p.evaluate(() => ({ lignes: [...document.querySelectorAll('#tableau tbody tr')].map(tr => tr.children[2].textContent),
    filtre: document.getElementById('qualiteFiltre').textContent,
    bouton: document.querySelector('#qualiteListe li.q-actif .q-voir').textContent, focus: document.activeElement.hasAttribute('data-q-tout'),
    onglet: document.querySelector('#outilsOnglets [aria-selected="true"]').dataset.outil, vu: !document.getElementById('opDonnees').hidden }));
  A(v.lignes.join() === 'XXX' && /Lignes concernées par « pays : Codes pays inconnus »/.test(v.filtre) && v.bouton === 'Tout afficher' && v.focus
    && v.onglet === 'donnees' && v.vu,
    '« Voir la ligne » : sous-onglet « Données » affiché, réduit à la ligne XXX, rappel du filtre, focus sur « Tout afficher » → ' + JSON.stringify(v));
  await p.click('#qualiteFiltre [data-q-tout]');
  A(await p.evaluate(() => document.querySelectorAll('#tableau tbody tr').length === 41 && document.getElementById('qualiteFiltre').hidden),
    '« Tout afficher » : 41 lignes de nouveau');

  // Export Excel : feuille « qualite », ignorée au réimport
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const f = path.join(dir, 'qualite.xlsx'); await dl.saveAs(f);
  const x = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    const q = XLSX.utils.sheet_to_json(wb.Sheets.qualite, { defval: '' }), re = await DemoIO.lire(new File([u], 'q.xlsx'));
    return { feuilles: wb.SheetNames, n: q.length, premiere: q[0], lignes: re.lignes.length };
  }, fs.readFileSync(f).toString('base64'));
  A(x.feuilles.includes('qualite') && x.n >= 9 && x.premiere.gravite === 'erreur' && x.premiere.colonne && x.lignes === 41,
    'export Excel : feuille « qualite » (un problème par ligne, erreurs d’abord), réimport des 41 lignes → ' + JSON.stringify(x));
  await fin();
})();
