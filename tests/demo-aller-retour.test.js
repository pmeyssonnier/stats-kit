/*
 * tests/demo-aller-retour.test.js — démonstration de StatsKit : stabilité du formulaire. Pour CHAQUE tuile (graphique ou KPI) des
 * jeux A à H : ✏️ puis « Enregistrer » sans rien toucher → JSON strictement identique (réglages inconnus du formulaire compris).
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-aller-retour.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  for (const j of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    await choisirJeu(p, j);
    // chaque tuile s'ouvre dans le formulaire de son objet (graphique ou indicateur) ; tous deux doivent rendre le JSON intact
    for (const [genre, liste, bouton, elements] of [['tuile', 'tuiles', 'data-menu-tuile', '#grille .carte']]) {
      const n = await p.evaluate(l => window.Demo.courant()[l].length, liste), ecarts = [];
      const avant = await p.evaluate(l => JSON.stringify(window.Demo.courant()[l]), liste);
      for (let k = 0; k < n; k++) {
        const o = await p.evaluate(([l, k]) => JSON.stringify(window.Demo.courant()[l][k]), [liste, k]);
        // ⋯ › Modifier par un clic sur l'élément lui-même (pas aux coordonnées : la page défile en douceur après chaque enregistrement) ;
        // Enregistrer seulement si la fenêtre s'est ouverte sur CET élément ; refusé (fenêtre restée ouverte) : écart noté, fenêtre fermée
        const refus = await p.evaluate(([sel, els, k]) => {
          const d = document.getElementById('dlgTuile'), b = document.querySelector(sel); if (!b) return 'bouton ✏️ ' + k + ' introuvable';
          b.click(); const mod = document.querySelector('#menuTuile [data-modifier]'); if (!mod) return 'menu ⋯ ' + k + ' sans « Modifier »';
            mod.click(); const el = document.querySelectorAll(els)[k];
              if (!d.open || !el || !el.classList.contains('en-edition')) return 'fenêtre non ouverte pour ' + k;
          document.getElementById('fValider').click();
          if (!d.open) return null; const m = document.getElementById('dlgErreur').textContent; document.getElementById('fAnnuler').click();
            return 'refusé (' + (m || '?') + ')';
        }, ['[' + bouton + '="' + k + '"]', elements, k]);
        const r = await p.evaluate(([l, k]) => JSON.stringify(window.Demo.courant()[l][k]), [liste, k]);
        if (refus) ecarts.push(k + ' : ' + refus);
        else if (r !== o) ecarts.push(k + ' : ' + o.slice(0, 80) + ' ≠ ' + r.slice(0, 80));
      }
      const apres = await p.evaluate(l => JSON.stringify(window.Demo.courant()[l]), liste);
      if (apres !== avant) ecarts.push('liste modifiée : ' + JSON.parse(avant).length + ' → ' + JSON.parse(apres).length + ' élément(s)');
      const nk = await p.evaluate(() => window.Demo.courant().tuiles.filter(t => t.type === 'kpi').length);
      A(n > 0 && nk > 0 && !ecarts.length, 'jeu ' + j + ' : ' + n + ' ' + genre + 's (' + nk + ' KPI, ' + (n - nk)
        + ' graphiques) ✏️ → Enregistrer sans retouche = JSON identique' + (ecarts.length ? ' → ' + ecarts.join(' | ') : ''));
    }
  }
  await fin();
})();
