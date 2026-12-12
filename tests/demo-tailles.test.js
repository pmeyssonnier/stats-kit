/*
 * tests/demo-tailles.test.js — échelle des tailles de texte : cinq tailles (--taille-1 à --taille-5 : 11, 12, 13, 14, 16 px), rien
 * sous 11 px. Relevé de la taille calculée de chaque élément qui porte du texte (ou d'un champ de saisie) sur les quatre jeux, les
 * outils de l'onglet Tableau, la fenêtre « Ajouter / Modifier » (trois onglets) et un écran de téléphone ; textes des graphiques
 * (axes, cases, bulles) compris. Hors échelle, attendus : chiffres des indicateurs (selon la largeur de la tuile), titre de la page
 * d'accueil, pictogrammes des boutons de menu (--taille-icone), valeur de la jauge et étiquettes du treemap et du Sankey (repère du
 * graphique), cases à cocher. Feuilles : aucune taille en dur hors de ces exceptions.
 * Lancer :  CHROMIUM_PATH=… node tests/demo-tailles.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile, outil } = require('./_demo');
const fs = require('fs'), path = require('path');

(async () => {
  // ── Feuilles de style : tailles écrites par les variables, sauf les exceptions ──
  const enDur = [];
  [['src/stats-kit.css', /sk-kpi-val/], ['demo/app.css', /kpi-val|clamp\(/]].forEach(([f, exc]) => {
    fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split('\n').forEach((l, i) => {
      if (/^\s*--/.test(l) || exc.test(l)) return;
      const m = l.match(/font(-size)?:\s*(?:\d00\s+)?[\d.]+(px|em|rem)/g);
      if (m) enDur.push(f + ':' + (i + 1) + ' ' + m.join(' '));
    });
  });
  A(!enDur.length, 'feuilles : tailles de texte par les variables --taille-* / --sk-taille-* (sauf chiffres des indicateurs, titre d\'accueil) → '
    + enDur.join(' | '));

  const { p, fin } = await ouvrirDemo();
  const ECHELLE = [11, 12, 13, 14, 16];
  const releve = () => p.evaluate(() => {
    const r = [];
    document.querySelectorAll('body *').forEach(e => {
      if (!e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return;
      if (e.matches('input[type="checkbox"], input[type="radio"], input[type="color"]')) return;
      const texte = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(e.tagName);
      if (!texte) return;
      // hors échelle : chiffres des indicateurs, titre d'accueil, pictogrammes de menu ; dans un graphique, les textes dimensionnés dans
      // le repère du dessin (treemap, Sankey, jauge) — seuls ceux qui suivent la feuille (axes, cases, bulles : classes sk-*) comptent
      if (e.closest('.sk-kpi-val, #titrePage, .jeu-menu-btn, .tuile-menu-btn')) return;
      if (e.closest('svg') && !e.matches('.sk-axe-txt, .sk-axe-titre, .sk-case-txt, .sk-seg-txt, .sk-seg100, .sk-gantt-lib')) return;
      r.push({ fs: parseFloat(getComputedStyle(e).fontSize), ou: (e.id ? '#' + e.id : e.tagName.toLowerCase())
        + [...e.classList].slice(0, 2).map(c => '.' + c).join('') });
    });
    return r;
  });
  const hors = [], vus = new Set();
  const verifier = async nom => {
    const l = await releve();
    l.forEach(x => { vus.add(x.fs); if (ECHELLE.indexOf(x.fs) < 0) hors.push(nom + ' : ' + x.ou + ' ' + x.fs + ' px'); });
    return l.length;
  };
  let n = 0;
  for (const j of ['A', 'B', 'C', 'D']) { await choisirJeu(p, j); n += await verifier('jeu ' + j); }
  await p.click('#tTableau');
  for (const o of ['donnees', 'derivees', 'libelles', 'colonnes', 'qualite']) { await outil(p, o); n += await verifier('outil ' + o); }
  await p.click('#tGraphes');
  await choisirJeu(p, 'C');
  const kg = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.type !== 'kpi'));
  await tuile(p, kg, 'modifier'); await p.waitForSelector('#dlgTuile[open]');
  for (const s of ['donnees', 'apparence', 'detail']) { await p.click('#ongletsForm [data-sous="' + s + '"]'); n += await verifier('formulaire ' + s); }
  await p.click('#fAnnuler');
  await p.setViewportSize({ width: 390, height: 844 }); await choisirJeu(p, 'A'); n += await verifier('téléphone, jeu A');
  A(n > 1000 && !hors.length, 'texte : ' + n + ' éléments relevés, tous à une taille de l\'échelle (11, 12, 13, 14, 16 px) → '
    + (hors.length ? hors.slice(0, 12).join(' | ') + (hors.length > 12 ? ' (+' + (hors.length - 12) + ')' : '') : 'tailles vues : '
      + [...vus].sort((x, y) => x - y).join(', ')));

  // ── La bibliothèque suit l'échelle de la page : --taille-1 redéfinie → axes et légendes suivent ; sans échelle, valeurs de repli ──
  const suit = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '480px'; document.body.appendChild(d);
    const L = [{ c: 'a', s: 'x' }, { c: 'b', s: 'y' }, { c: 'b', s: 'x' }];
    StatsKit.bloc(d, L, { type: 'lignes', titre: 't', dimension: { champ: 'c' }, series: { champ: 's' } });
    const axe = () => parseFloat(getComputedStyle(d.querySelector('.sk-axe-txt')).fontSize);
    const r = { avant: axe() };
    d.style.setProperty('--taille-1', '13px'); r.page = axe();
    const e = document.createElement('div'); e.className = 'sk-bloc'; document.body.appendChild(e);   // hors de toute page : repli
    document.documentElement.style.setProperty('--taille-1', 'initial'); r.repli = parseFloat(getComputedStyle(e).getPropertyValue('--sk-taille-1')) || 0;
    document.documentElement.style.removeProperty('--taille-1'); d.remove(); e.remove();
    return r;
  });
  A(suit.avant === 11 && suit.page === 13 && suit.repli === 11,
    'bibliothèque : tailles reprises de l\'échelle de la page (--taille-*), 11 px par défaut → ' + JSON.stringify(suit));
  fin();
})();
