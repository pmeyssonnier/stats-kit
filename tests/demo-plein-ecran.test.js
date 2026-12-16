/*
 * tests/demo-plein-ecran.test.js — démonstration de StatsKit : plein écran d'une tuile sur un téléphone Android (Pixel 7 simulé).
 * Graphique plus large que haut : vrai plein écran du navigateur + passage en paysage ; infobulle logée dans le calque ; sortie du plein
 * écran = fermeture ; refus du paysage (iPad) = calque seul. Graphique haut ou carré : calque seul.
 * Le verrouillage d'orientation est remplacé par un témoin (Chromium sans écran ne sait pas tourner).
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-plein-ecran.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');
const { devices } = require('playwright-core');

(async () => {
  const { p, fin } = await ouvrirDemo({ contexte: devices['Pixel 7'] });
  await choisirJeu(p, 'D');
  // témoin du verrouillage : appels notés ; « refus » : rejette comme l'iPad
  await p.evaluate(() => { window.__or = []; window.__refus = false;
    screen.orientation.lock = o => { window.__or.push('lock:' + o); return window.__refus ? Promise.reject(new Error('NotSupportedError')) : Promise.resolve(); };
    screen.orientation.unlock = () => { window.__or.push('unlock'); }; });
  const rangs = await p.evaluate(() => { const r = k => { const s = document.querySelector('#grille .carte[data-k="' + k + '"] > .bloc svg.sk-svg');
    if (!s) return 0; const b = s.getBoundingClientRect(); return b.width / b.height; };
    const t = window.Demo.courant().tuiles.map((x, k) => ({ k, type: x.type, r: r(k) }));
    return { large: (t.find(x => x.type === 'carte') || {}).k, etroit: (t.find(x => x.type !== 'kpi' && x.r > 0 && x.r < 1.4) || {}).k }; });
  A(rangs.large !== undefined && rangs.etroit !== undefined, 'jeu D : une carte (large) et un graphique haut ou carré → ' + JSON.stringify(rangs));
  const voir = () => p.evaluate(() => ({ ouvert: !document.getElementById('plein').hidden, fs: document.fullscreenElement && document.fullscreenElement.id,
    or: window.__or.join(','), bulle: document.getElementById('skTip') && document.getElementById('skTip').parentNode.id || 'html',
    hist: !!(history.state && history.state.skPlein) }));

  // Carte : plein écran du navigateur, puis paysage ; l'infobulle (créée ensuite par StatsKit) est logée dans le calque
  await tuile(p, rangs.large, 'plein');
  await p.waitForFunction(() => document.fullscreenElement && window.__or.length);
  await p.tap('#pleinBloc [data-sk-tip]');
  await p.waitForFunction(() => document.getElementById('skTip') && document.getElementById('skTip').classList.contains('sk-montre'));
  const v1 = await voir();
  A(v1.ouvert && v1.fs === 'plein' && v1.or === 'lock:landscape' && v1.bulle === 'plein' && v1.hist,
    'carte : vrai plein écran + paysage demandé, infobulle affichée DANS le calque → ' + JSON.stringify(v1));
  // « ✕ Fermer » : sortie du plein écran, orientation rendue, infobulle remise sur <html>, focus au « ⋯ »
  await p.evaluate(() => document.getElementById('pleinFermer').click());
  await p.waitForFunction(k => document.getElementById('plein').hidden && !document.fullscreenElement && !(history.state && history.state.skPlein)
    && document.activeElement.dataset.menuTuile === String(k), rangs.large, { timeout: 3000 }).catch(() => {});
  const v2 = await voir();
  A(v2.or === 'lock:landscape,unlock' && v2.bulle === 'html' && await p.evaluate(k => document.activeElement.dataset.menuTuile === String(k), rangs.large),
    '« ✕ Fermer » : plein écran quitté, orientation déverrouillée, infobulle rendue, focus au « ⋯ » → ' + JSON.stringify(v2));

  // Sortie du plein écran par le téléphone (retour d'Android) : le calque se referme aussi, entrée d'historique retirée
  await p.evaluate(() => { window.__or = []; });
  await tuile(p, rangs.large, 'plein');
  await p.waitForFunction(() => document.fullscreenElement && window.__or.length);
  await p.evaluate(() => document.exitFullscreen());
  await p.waitForFunction(() => document.getElementById('plein').hidden && !(history.state && history.state.skPlein));
  A(/index\.html/.test(p.url()) && (await voir()).bulle === 'html', 'sortie du plein écran par le téléphone : la vue se referme, sans quitter la démo');

  // Retour du navigateur pendant le plein écran : idem
  await tuile(p, rangs.large, 'plein');
  await p.waitForFunction(() => document.fullscreenElement);
  await p.goBack();
  await p.waitForFunction(() => document.getElementById('plein').hidden && !document.fullscreenElement);
  A(/index\.html/.test(p.url()), 'retour du navigateur : plein écran quitté et vue refermée');

  // Paysage refusé (iPad) : on sort du plein écran du navigateur, le calque reste ouvert
  await p.evaluate(() => { window.__or = []; window.__refus = true; });
  await tuile(p, rangs.large, 'plein');
  await p.waitForFunction(() => window.__or.length && !document.fullscreenElement);
  await p.waitForTimeout(300);
  const v3 = await voir();
  A(v3.ouvert && !v3.fs && v3.hist, 'paysage refusé : plein écran du navigateur quitté, la vue reste ouverte (calque) → ' + JSON.stringify(v3));
  await p.evaluate(() => document.getElementById('pleinFermer').click());
  await p.waitForFunction(() => document.getElementById('plein').hidden);

  // Graphique haut ou carré : calque seul, ni plein écran du navigateur ni paysage
  await p.evaluate(() => { window.__or = []; window.__refus = false; });
  await tuile(p, rangs.etroit, 'plein');
  await p.waitForTimeout(400);
  const v4 = await voir();
  A(v4.ouvert && !v4.fs && v4.or === '', 'graphique haut ou carré : calque seul, pas de paysage → ' + JSON.stringify(v4));
  await p.evaluate(() => document.getElementById('pleinFermer').click());
  await p.waitForFunction(() => document.getElementById('plein').hidden);

  await fin();
})();
