/*
 * tests/demo-aller-retour.test.js — démonstration de StatsKit : stabilité du formulaire. Pour CHAQUE tuile et CHAQUE KPI des
 * jeux A à E : ✏️ puis « Enregistrer » sans rien toucher → JSON strictement identique (réglages inconnus du formulaire compris).
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-aller-retour.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  for (const j of ['A', 'B', 'C', 'D', 'E']) {
    await choisirJeu(p, j);
    for (const [genre, liste, bouton] of [['tuile', 'tuiles', 'data-modifier'], ['KPI', 'kpis', 'data-modifier-kpi']]) {
      const n = await p.evaluate(l => window.Demo.courant()[l].length, liste), ecarts = [];
      const avant = await p.evaluate(l => JSON.stringify(window.Demo.courant()[l]), liste);
      for (let k = 0; k < n; k++) {
        const o = await p.evaluate(([l, k]) => JSON.stringify(window.Demo.courant()[l][k]), [liste, k]);
        await p.click('[' + bouton + '="' + k + '"]', { force: true });
        // Enregistrer ; refusé (fenêtre restée ouverte) : l'écart est noté avec le message, puis la fenêtre est fermée
        const refus = await p.evaluate(() => {
          document.getElementById('fValider').click(); const d = document.getElementById('dlgTuile');
          if (!d.open) return null; const m = document.getElementById('dlgErreur').textContent; document.getElementById('fAnnuler').click(); return m || 'refusé';
        });
        const r = await p.evaluate(([l, k]) => JSON.stringify(window.Demo.courant()[l][k]), [liste, k]);
        if (refus) ecarts.push(k + ' : refusé (' + refus + ')');
        else if (r !== o) ecarts.push(k + ' : ' + o.slice(0, 80) + ' ≠ ' + r.slice(0, 80));
      }
      const apres = await p.evaluate(l => JSON.stringify(window.Demo.courant()[l]), liste);
      A(n > 0 && !ecarts.length && apres === avant, 'jeu ' + j + ' : ' + n + ' ' + genre + (n > 1 && genre === 'tuile' ? 's' : '') + ' ✏️ → Enregistrer sans retouche = JSON identique' + (ecarts.length ? ' → ' + ecarts.join(' | ') : ''));
    }
  }
  await fin();
})();
