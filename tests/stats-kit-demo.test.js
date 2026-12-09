/*
 * tests/stats-kit-demo.test.js — application de démonstration de StatsKit (demo/, autonome, ouvrable en file://).
 * Les COPIES de demo/lib/ doivent rester identiques à src/ (stats-kit.js, stats-kit.css) ; SheetJS est contrôlé par son empreinte.
 *   - onglets Graphiques / Tableau, choix du jeu A / B / C (tuiles, indicateurs, tri du tableau) ;
 *   - import d'un CSV quelconque → tuiles proposées automatiquement ; formulaire « Ajouter une tuile » ;
 *   - export Excel (données + feuille « configuration ») → réimport : mêmes tuiles ; export CSV protégé contre les formules.
 * Données entièrement FICTIVES. Lancer :  CHROMIUM_PATH=… node tests/stats-kit-demo.test.js
 */
const { chromium, serve, EXEC, A, bilan } = require('./_harness');
const fs = require('fs');
const path = require('path');
const os = require('os');

const R = path.join(__dirname, '..'), D = path.join(R, 'demo');
const memes = (a, b) => fs.readFileSync(path.join(R, a)).equals(fs.readFileSync(path.join(D, b)));
A(memes('src/stats-kit.js', 'lib/stats-kit.js'), 'demo/lib/stats-kit.js = copie exacte de src/stats-kit.js (recopier après toute évolution de StatsKit)');
A(memes('src/stats-kit.css', 'lib/stats-kit.css'), 'demo/lib/stats-kit.css = copie exacte de src/stats-kit.css');
const SHEETJS = 'cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41';   // SheetJS CE 0.20.3 (Apache-2.0, cf. THIRD_PARTY.md)
A(require('crypto').createHash('sha256').update(fs.readFileSync(path.join(D, 'lib', 'xlsx.full.min.js'))).digest('hex') === SHEETJS, 'demo/lib/xlsx.full.min.js = SheetJS 0.20.3 d’origine (empreinte sha256)');
const html = fs.readFileSync(path.join(D, 'index.html'), 'utf8');
const sources = [...html.matchAll(/(?:src|href)="([^"?]+)(?:\?v=[0-9a-f]+)?"/g)].map(m => m[1]);
A(require('../scripts/empreintes').aJour(), 'demo/index.html : empreintes de version à jour (?v=…, contre le cache du navigateur ; « npm run empreintes » après une modification)');
A(sources.length >= 8 && sources.every(s => !/^(\.\.|\/|https?:)/.test(s) && fs.existsSync(path.join(D, s))), 'autonome : tout ce que la page charge est DANS son dossier (aucun ../, aucun réseau) → ' + sources.join(', '));

const CSV = 'ville;type;surface;loyer;chambres;code\n' + Array.from({ length: 60 }, (_, i) =>
  [['Liège', 'Namur', 'Gand', 'Mons'][i % 4], ['Appartement', 'Maison'][i % 2], 30 + (i * 37) % 160, (450 + (i * 53) % 1400) + ',5', 1 + i % 4, '0470' + (100 + i)].join(';')).join('\n');

(async () => {
  const srv = await serve();
  const b = await chromium.launch({ executablePath: EXEC, args: ['--no-sandbox'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(srv.url + '/demo/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);

  const etat = () => p.evaluate(() => ({ cartes: document.querySelectorAll('#grille .carte').length, kpis: document.querySelectorAll('#kpis .sk-kpi').length,
    resume: document.getElementById('resume').textContent, jeu: document.getElementById('selJeu').value, msg: document.getElementById('message').textContent }));
  const a = await etat();
  A(a.jeu === 'A' && a.cartes === 7 && a.kpis === 7 && /219 lignes · 7 colonnes/.test(a.resume), 'jeu A au démarrage : 7 tuiles, 7 indicateurs, 219 lignes → ' + JSON.stringify(a));

  await p.click('#tTableau');
  const t = await p.evaluate(() => ({ graphes: document.getElementById('pGraphes').hidden, lignes: document.querySelectorAll('#tableau tbody tr').length, cols: document.querySelectorAll('#tableau thead th').length,
    sel: document.getElementById('tTableau').getAttribute('aria-selected') }));
  A(t.graphes && t.sel === 'true' && t.lignes === 219 && t.cols === 7, 'onglet Tableau : 219 lignes × 7 colonnes, Graphiques masqué → ' + JSON.stringify(t));
  await p.click('#tableau th button[data-col="age"]'); await p.click('#tableau th button[data-col="age"]');
  const age = await p.evaluate(() => [...document.querySelectorAll('#tableau tbody tr')].slice(0, 2).map(r => +r.children[4].textContent));
  A(age[0] >= age[1] && age[0] >= 80, 'tri du tableau : 2ᵉ clic = décroissant → ' + age.join(', '));

  await p.click('#tGraphes'); await p.selectOption('#selJeu', 'B');
  const bb = await etat();
  A(bb.jeu === 'B' && bb.cartes === 5 && bb.kpis === 6 && /460 lignes/.test(bb.resume), 'jeu B : 5 tuiles, 6 indicateurs, 460 lignes');

  // Icônes en haut à droite de chaque tuile : ⬇ PNG, ⠿ déplacer, ⧉ dupliquer, ✏️ modifier, ✕ supprimer — dans l'en-tête, hors de l'image exportée ; plus de pied de carte
  const ico = await p.evaluate(() => { const c = document.querySelector('#grille .carte'), t = c.querySelector('.sk-entete');
    return { ordre: [...t.querySelectorAll('button')].map(b => b.textContent.trim()), gauche: t.firstElementChild.matches('.tuile-poignee-zone[data-sk-hors-image]') && t.children[1].matches('.sk-titre'), hors: !!t.querySelector('.tuile-actions[data-sk-hors-image]'),
      pied: !!c.querySelector('.pied, textarea'), aria: t.querySelector('[data-supprimer]').getAttribute('aria-label') }; });
  A(ico.ordre.join(' ') === '⠿ ⬇ ⧉ ✏️ ✕' && ico.gauche && ico.hors && !ico.pied && /Supprimer la tuile/.test(ico.aria), 'tuile : ⠿ à gauche devant le titre, ⬇ ⧉ ✏️ ✕ en haut à droite (hors image PNG), plus de JSON ni de boutons en pied → ' + ico.ordre.join(' '));

  // ✏️ → fenêtre pré-remplie (onglet Formulaire) ; Enregistrer remplace la tuile, réglages fins gardés
  await p.click('#grille .carte:nth-child(2) [data-modifier]');
  const pre = await p.evaluate(() => ({ ouvert: document.getElementById('dlgTuile').open, titre: document.getElementById('fTitre').value, type: document.getElementById('fType').value,
    dim: document.getElementById('fDim').value, mes: document.getElementById('fMesure').value, legende: document.getElementById('dlgTitre').textContent,
    bouton: document.getElementById('fValider').textContent, surligne: document.querySelectorAll('#grille .carte.en-edition').length }));
  A(pre.ouvert && pre.titre === 'Commandes par canal' && pre.type === 'donut' && pre.dim === 'canal' && pre.mes === 'compte' && /Modifier la tuile/.test(pre.legende) && pre.bouton === 'Enregistrer' && pre.surligne === 1,
    '✏️ : fenêtre « Modifier la tuile » pré-remplie, carte surlignée → ' + JSON.stringify(pre));
  await p.click('#tDonnees'); await p.fill('#fTitre', 'Canaux (barres)'); await p.selectOption('#fType', 'barres'); await p.click('#fValider');
  const mod = await p.evaluate(() => ({ t: window.Demo.courant().tuiles[1], n: window.Demo.courant().tuiles.length, msg: document.getElementById('message').textContent,
    ouvert: document.getElementById('dlgTuile').open, surligne: document.querySelectorAll('#grille .carte.en-edition').length }));
  A(!mod.ouvert && mod.surligne === 0 && mod.n === 5 && mod.t.titre === 'Canaux (barres)' && mod.t.type === 'barres' && mod.t.dimension.couleurs && mod.t.dimension.couleurs.Web && mod.t.infobulle && /modifiée/.test(mod.msg),
    'Enregistrer : fenêtre fermée, tuile REMPLACÉE (toujours 5), couleurs et infobulle conservées');

  // ✏️ → JSON à côté du formulaire : la configuration complète, modifiable ; JSON invalide refusé dans la fenêtre
  await p.click('#grille .carte:nth-child(3) [data-modifier]');
  const masque = await p.evaluate(() => ({ json: !!document.getElementById('pJson').offsetParent, form: !!document.getElementById('pForm').offsetParent,
    tenu: JSON.parse(document.getElementById('fJson').value).titre, larg: Math.round(document.getElementById('dlgTuile').getBoundingClientRect().width) }));
  A(!masque.json && masque.form && masque.tenu === 'Panier moyen par région' && masque.larg <= 722, 'JSON masqué par défaut : formulaire seul, JSON tenu à jour en coulisse → ' + JSON.stringify(masque));
  await p.click('#btnJson');
  const js = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  const cote = await p.evaluate(() => { const v = id => !!document.getElementById(id).offsetParent, f = document.getElementById('pForm').getBoundingClientRect(), j = document.getElementById('pJson').getBoundingClientRect();
    return { form: v('pForm'), json: v('pJson'), cote: j.left >= f.right - 1, donnees: v('sDonnees'), apparence: v('sApparence'), detail: v('sDetail') }; });
  A(cote.form && cote.json && cote.cote && cote.donnees && !cote.apparence && !cote.detail && await p.getAttribute('#btnJson', 'aria-pressed') === 'true',
    '« { } JSON » : formulaire (onglet Données ouvert) et JSON côte à côte → ' + JSON.stringify(cote));
  A(js.titre === 'Panier moyen par région' && js.format === 'euros' && Array.isArray(js.infobulle), 'onglet JSON : configuration complète de la tuile (format, infobulle…)');
  await p.evaluate(() => { const ta = document.getElementById('fJson'), t = JSON.parse(ta.value); t.titre = 'Panier moyen (JSON)'; t.couleur = '#c62828'; ta.value = JSON.stringify(t); });
  await p.click('#fValider');
  A(await p.evaluate(() => window.Demo.courant().tuiles[2].titre === 'Panier moyen (JSON)' && window.Demo.courant().tuiles[2].couleur === '#c62828' && !document.getElementById('dlgTuile').open), 'JSON modifié puis Enregistrer : tuile mise à jour, fenêtre fermée');
  await p.click('#grille .carte:nth-child(3) [data-modifier]'); await p.fill('#fJson', '{ pas du json'); await p.click('#fValider');
  const inv = await p.evaluate(() => ({ ouvert: document.getElementById('dlgTuile').open, err: document.getElementById('dlgErreur').textContent, titre: window.Demo.courant().tuiles[2].titre }));
  A(inv.ouvert && /JSON invalide/.test(inv.err) && inv.titre === 'Panier moyen (JSON)', 'JSON invalide : refusé dans la fenêtre (qui reste ouverte), tuile inchangée');
  await p.click('#fAnnuler');
  A(await p.evaluate(() => !document.getElementById('dlgTuile').open && !document.querySelector('#grille .carte.en-edition')), 'Annuler : fenêtre fermée sans rien changer');

  // ✕ puis Annuler
  // ✕ : confirmation d'abord (focus sur « Annuler ») ; Annuler puis Échap ne suppriment rien
  await p.click('#grille .carte:nth-child(1) [data-supprimer]');
  const conf = await p.evaluate(() => ({ ouvert: document.getElementById('dlgConfirmer').open, focus: document.activeElement.id, txt: document.getElementById('dlgConfirmer').textContent }));
  A(conf.ouvert && conf.focus === 'confNon' && /Supprimer la tuile \?/.test(conf.txt) && /Chiffre d'affaires par catégorie/.test(conf.txt), '✕ : confirmation demandée, nom de la tuile cité, focus sur « Annuler »');
  await p.click('#confNon');
  A(await p.evaluate(() => !document.getElementById('dlgConfirmer').open && window.Demo.courant().tuiles.length === 5 && document.activeElement.dataset.supprimer === '0'), 'confirmation : « Annuler » ne supprime rien, focus rendu au ✕');
  await p.click('#grille .carte:nth-child(1) [data-supprimer]'); await p.keyboard.press('Escape');
  A(await p.evaluate(() => !document.getElementById('dlgConfirmer').open && window.Demo.courant().tuiles.length === 5), 'confirmation : Échap ne supprime rien');
  await p.click('#grille .carte:nth-child(1) [data-supprimer]'); await p.click('#confOk');
  const sup = await p.evaluate(() => ({ n: window.Demo.courant().tuiles.length, msg: document.getElementById('message').textContent }));
  A(sup.n === 4 && /supprimée/.test(sup.msg) && /Annuler/.test(sup.msg), '✕ : tuile supprimée, message avec « Annuler »');
  await p.click('#message button');
  A(await p.evaluate(() => window.Demo.courant().tuiles.length === 5 && window.Demo.courant().tuiles[0].titre === "Chiffre d'affaires par catégorie"), 'Annuler : tuile rétablie à sa place');

  // ⧉ dupliquer, ⠿ déplacer (clavier et glisser-déposer), chacun avec « Annuler »
  const titres = () => p.evaluate(() => window.Demo.courant().tuiles.map(t => t.titre));
  const ord0 = await titres();
  await p.click('#grille .carte:nth-child(2) [data-dupliquer]');
  let tt = await titres();
  A(tt.length === 6 && tt[2] === ord0[1] + ' (copie)' && await p.evaluate(() => document.activeElement.dataset.dupliquer === '2') && await p.$$eval('#grille .carte', c => c.length) === 6,
    '⧉ : copie insérée juste après l’original, titre « (copie) », dessinée → ' + tt[2]);
  await p.click('#message button');
  A(JSON.stringify(await titres()) === JSON.stringify(ord0), 'Annuler : copie retirée');
  await p.focus('#grille .carte:nth-child(1) [data-deplacer]'); await p.keyboard.press('ArrowRight');
  tt = await titres();
  A(tt[1] === ord0[0] && tt[0] === ord0[1] && await p.evaluate(() => document.activeElement.dataset.deplacer === '1'), '⠿ + → : tuile avancée d’une place, poignée toujours sous le focus');
  await p.keyboard.press('End'); tt = await titres();
  A(tt[4] === ord0[0], '⠿ + Fin : tuile en dernière place');
  await p.keyboard.press('Home'); A((await titres())[0] === ord0[0], '⠿ + Début : tuile en première place');
  const glisser = async (de, vers, apres) => {
    await p.evaluate(() => document.getElementById('grille').scrollIntoView());   // tuiles visées dans la fenêtre (souris réelle)
    const h = await p.locator('#grille .carte:nth-child(' + de + ') [data-deplacer]').boundingBox(), c = await p.locator('#grille .carte:nth-child(' + vers + ')').boundingBox();
    await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down();
    await p.mouse.move(c.x + c.width * (apres ? 0.8 : 0.2), c.y + c.height * (apres ? 0.8 : 0.2), { steps: 6 });
    const marque = await p.locator('#grille .carte:nth-child(' + vers + ')').getAttribute('class');
    await p.mouse.up(); return marque;
  };
  const mq = await glisser(1, 3, true); tt = await titres();
  A(/cible-apres/.test(mq) && tt[2] === ord0[0] && tt[0] === ord0[1] && tt[1] === ord0[2], 'glisser-déposer par ⠿ : repère « après » sur la tuile visée, tuile 1 posée après la 3ᵉ → ' + JSON.stringify(tt.slice(0, 3)));
  await p.click('#message button');
  A(JSON.stringify(await titres()) === JSON.stringify(ord0), 'Annuler : ordre d’origine rétabli');
  await glisser(4, 1, false); tt = await titres();
  A(tt[0] === ord0[3] && tt[1] === ord0[0], 'glisser-déposer : 4ᵉ tuile posée avant la 1ʳᵉ');
  await p.click('#message button');
  await p.locator('#grille .carte:nth-child(2) [data-deplacer]').click();
  A(JSON.stringify(await titres()) === JSON.stringify(ord0), 'simple clic sur ⠿ : rien ne bouge');

  // KPI : ✏️ ✕ sur chaque indicateur ; ➕ Ajouter un KPI ; modification (formulaire, couleur gardée) ; JSON ; suppression + Annuler
  const kp = await p.evaluate(() => ({ n: document.querySelectorAll('#kpis .sk-kpi').length, ico: [...document.querySelectorAll('#kpis .sk-kpi')].every(k => k.querySelector('[data-modifier-kpi]') && k.querySelector('[data-supprimer-kpi]')) }));
  A(kp.n === 6 && kp.ico, 'chaque KPI porte ✏️ et ✕ (' + kp.n + ' KPI)');
  await p.click('#btnAjoutKpi');
  A(await p.evaluate(() => /Ajouter un KPI/.test(document.getElementById('dlgTitre').textContent) && !document.getElementById('pFormKpi').hidden && document.getElementById('pForm').hidden), '➕ Ajouter un KPI : fenêtre avec les champs du KPI (pas ceux des tuiles)');
  await p.fill('#kLibelle', 'Montant maximum'); await p.selectOption('#kMesure', 'max'); await p.selectOption('#kChamp', 'montant'); await p.selectOption('#kFormat', 'euros'); await p.click('#fValider');
  const ajKpi = await p.evaluate(() => { const els = document.querySelectorAll('#kpis .sk-kpi'), d = els[els.length - 1]; return { n: els.length, val: d.querySelector('.sk-kpi-val').textContent, lbl: d.querySelector('.sk-kpi-lbl').textContent, def: window.Demo.courant().kpis[6] }; });
  A(ajKpi.n === 7 && ajKpi.lbl === 'Montant maximum' && /€$/.test(ajKpi.val) && ajKpi.def.mesure.type === 'max' && ajKpi.def.format === 'euros', 'KPI ajouté (maximum du montant, en euros) → ' + ajKpi.val);
  await p.click('#kpis .sk-kpi:nth-child(6) [data-modifier-kpi]');
  const preK = await p.evaluate(() => ({ lib: document.getElementById('kLibelle').value, mes: document.getElementById('kMesure').value, champ: document.getElementById('kChamp').value, val: document.getElementById('kValeur').value,
    titre: document.getElementById('dlgTitre').textContent, surligne: document.querySelectorAll('#kpis .sk-kpi.en-edition').length }));
  A(preK.lib === 'Part du Web' && preK.mes === 'part' && preK.champ === 'canal' && preK.val === 'Web' && /Modifier le KPI/.test(preK.titre) && preK.surligne === 1, '✏️ KPI : fenêtre pré-remplie (part de « Web » dans canal), KPI surligné');
  await p.fill('#kLibelle', 'Commandes en boutique'); await p.fill('#kValeur', 'Boutique'); await p.click('#fValider');
  const modK = await p.evaluate(() => ({ d: window.Demo.courant().kpis[5], lbl: document.querySelectorAll('#kpis .sk-kpi')[5].querySelector('.sk-kpi-lbl').textContent }));
  A(modK.lbl === 'Commandes en boutique' && modK.d.mesure.valeur === 'Boutique' && modK.d.couleur === '#00897b' && modK.d.suffixe === ' %', 'KPI modifié : libellé et valeur changés, couleur (réglage JSON) et suffixe gardés → ' + JSON.stringify(modK));
  await p.click('#kpis .sk-kpi:nth-child(1) [data-modifier-kpi]');
  A(await p.evaluate(() => JSON.parse(document.getElementById('fJson').value).libelle === 'Commandes'), 'onglet JSON du KPI : sa configuration');
  await p.fill('#fJson', '{ "libelle": "Sans mesure" }'); await p.click('#fValider');
  A(await p.evaluate(() => /KPI refusé/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open), 'JSON de KPI incomplet : refusé dans la fenêtre');
  await p.click('#fAnnuler');
  await p.click('#kpis .sk-kpi:nth-child(2) [data-supprimer-kpi]');
  A(await p.evaluate(() => /Supprimer le KPI/.test(document.getElementById('confTitre').textContent)), '✕ KPI : confirmation demandée');
  await p.click('#confOk');
  const supK = await p.evaluate(() => ({ n: window.Demo.courant().kpis.length, msg: document.getElementById('message').textContent }));
  A(supK.n === 6 && /KPI « Chiffre d'affaires » supprimé/.test(supK.msg), '✕ KPI : supprimé, message avec « Annuler »');
  await p.click('#message button');
  A(await p.evaluate(() => window.Demo.courant().kpis.length === 7 && window.Demo.courant().kpis[1].libelle === "Chiffre d'affaires" && /rétabli/.test(document.getElementById('message').textContent)), 'Annuler : KPI rétabli à sa place');

  // Import d'un CSV quelconque : nombres « 12,5 » reconnus, code « 0470… » gardé en texte, tuiles proposées automatiquement.
  await p.setInputFiles('#fichier', { name: 'logements.csv', mimeType: 'text/csv', buffer: Buffer.from('﻿' + CSV) });
  await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  const imp = await etat();
  const typ = await p.evaluate(() => { const l = window.Demo.courant().lignes[0]; return [typeof l.loyer, typeof l.code, l.code]; });
  A(imp.cartes >= 3 && /60 lignes et 6 colonnes/.test(imp.msg) && /automatiquement/.test(imp.msg), 'import CSV : 60 lignes × 6 colonnes, tuiles proposées automatiquement (' + imp.cartes + ')');
  A(typ[0] === 'number' && typ[1] === 'string' && typ[2] === '0470100', 'import CSV : « 1234,5 » → nombre ; « 0470100 » reste du texte → ' + typ.join(', '));

  // Ajouter une tuile (moyenne d'une colonne)
  await p.click('#btnAjout');
  A(await p.evaluate(() => document.getElementById('dlgTuile').open && /Ajouter une tuile/.test(document.getElementById('dlgTitre').textContent) && document.getElementById('fTitre').value === ''), '➕ Ajouter une tuile : fenêtre vide');
  await p.click('#tDonnees'); await p.fill('#fTitre', 'Loyer moyen par ville'); await p.selectOption('#fType', 'barres'); await p.selectOption('#fDim', 'ville');
  await p.click('#tDonnees'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'loyer'); await p.click('#fValider');
  const apres = await etat();
  A(apres.cartes === imp.cartes + 1 && /ajoutée/.test(apres.msg), 'formulaire : tuile ajoutée');
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'pyramide'); await p.selectOption('#fSerie', ''); await p.click('#fValider');
  A((await etat()).cartes === apres.cartes && await p.evaluate(() => /série/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open),
    'formulaire : pyramide sans série refusée, message dans la fenêtre (qui reste ouverte)');
  await p.click('#dlgFermer');

  // Export Excel → réimport : mêmes tuiles (feuille « configuration »)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'skdemo-'));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fx = path.join(dir, 'export.xlsx'); await dl.saveAs(fx);
  A(/^statskit_.+\.xlsx$/.test(dl.suggestedFilename()) && fs.readFileSync(fx).slice(0, 2).toString() === 'PK', 'export Excel : classeur .xlsx → ' + dl.suggestedFilename());
  await p.setInputFiles('#fichier', fx);
  await p.waitForFunction(() => /configuration/.test(document.getElementById('message').textContent));
  const re = await etat();
  A(re.cartes === apres.cartes && /60 lignes/.test(re.resume), 'réimport du classeur : mêmes ' + apres.cartes + ' tuiles reprises de la feuille « configuration »');

  // Barres empilées + moyenne : refusé au formulaire ; en JSON (sans formulaire), le bloc affiche un message au lieu d'un total faux
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres-empilees'); await p.selectOption('#fDim', 'ville'); await p.selectOption('#fSerie', 'type');
  await p.click('#tDonnees'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'loyer'); await p.click('#fValider');
  A(await p.evaluate(() => /additionnent/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open),
    'formulaire : moyenne + barres empilées refusée (les segments s’additionnent)');
  await p.click('#fAnnuler');
  const nonAdd = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    StatsKit.bloc(d, [{ v: 'a', s: 'x', n: 10 }, { v: 'a', s: 'y', n: 20 }], { type: 'barres-empilees', titre: 't', dimension: { champ: 'v' },
      series: { champ: 's', valeurs: { x: { libelle: 'x' }, y: { libelle: 'y' } } }, mesure: { type: 'moyenne', champ: 'n' } });
    const r = { msg: (d.querySelector('.sk-erreur') || {}).textContent || '', barres: d.querySelectorAll('rect, .sk-barre').length }; d.remove(); return r;
  });
  A(/incompatible/.test(nonAdd.msg) && nonAdd.barres === 0, 'StatsKit : moyenne empilée → message, aucune barre dessinée → ' + nonAdd.msg);

  // Audit : histogramme au pas trop fin, hauteur piégée, « Autres » des courbes, tuiles automatiques et série vide, carte en détail
  const au = await auditEval();
  async function auditEval() {
    return p.evaluate(() => {
      const mk = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d); return d; }, r = {};
      // 1. pas 1 sur 0 … 1 000 : message (aucun histogramme tronqué) ; pas conseillé → toutes les observations
      const mille = Array.from({ length: 1001 }, (_x, i) => ({ v: i }));
      let d = mk(); StatsKit.bloc(d, mille, { type: 'histogramme', titre: 'h', dimension: { champ: 'v', pas: 1 } });
      r.msg = (d.querySelector('.sk-erreur') || {}).textContent || ''; r.barres = d.querySelectorAll('.sk-axes rect').length; d.remove();
      d = mk(); const api = StatsKit.bloc(d, mille, { type: 'histogramme', titre: 'h', dimension: { champ: 'v', pas: 100 } });
      r.total = api.items.reduce((a, i) => a + i.valeur, 0); d.remove();
      // 2. hauteur texte (balisage) : ignorée, rien d'injecté ; nombre : appliqué
      d = mk(); StatsKit.bloc(d, mille.slice(0, 20), { type: 'lignes', titre: 'l', dimension: { champ: 'v' }, hauteur: '200"><g id="injecte" onmouseover="alert(1)' });
      const vb = d.querySelector('svg').getAttribute('viewBox');
      r.injecte = !!d.querySelector('#injecte, [onmouseover]'); r.vbTexte = vb; d.remove();
      d = mk(); StatsKit.bloc(d, mille.slice(0, 20), { type: 'lignes', titre: 'l', dimension: { champ: 'v' }, hauteur: 260 });
      r.vbNombre = d.querySelector('svg').getAttribute('viewBox'); d.remove();
      r.spec = DemoSpec.erreurs({ type: 'lignes', dimension: { champ: 'v' }, hauteur: '200"' }, ['v']).join(' ');
      // 3. « Autres » : même somme dans les barres empilées et la courbe
      const L = [{ m: 'jan', s: 'a', n: 10 }, { m: 'jan', s: 'b', n: 20 }, { m: 'jan', s: 'c', n: 50 }, { m: 'fev', s: 'a', n: 5 }];
      const ser = { champ: 's', valeurs: { a: {}, b: {} }, autres: { libelle: 'Autres' } }, mes = { type: 'somme', champ: 'n' };
      d = mk(); const be = StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 'b', dimension: { champ: 'm' }, series: ser, mesure: mes }).items; d.remove();
      d = mk(); const li = StatsKit.bloc(d, L, { type: 'lignes', titre: 'l', dimension: { champ: 'm' }, series: ser, mesure: mes }).items; d.remove();
      const autres = its => its.find(i => i.cle === 'jan').series.__autres__;
      r.autresBarres = autres(be); r.autresCourbe = autres(li);
      d = mk(); const ai = StatsKit.bloc(d, L, { type: 'aires', titre: 'a', dimension: { champ: 'm' }, series: ser, mesure: mes }).items; d.remove();
      r.autresAires = autres(ai); r.feva = li.find(i => i.cle === 'fev').series.b;
      // 4. tuiles automatiques : série vide → « Non renseigné », la barre et son détail comptent les mêmes lignes
      const csv = DemoIO.parserCsv('ville;sexe;type\nA;F;x\nA;;y\nA;M;z\nB;F;y\nC;M;x').lignes;
      const t = DemoAuto.proposer(csv).tuiles.find(x => x.type === 'barres-empilees' && x.dimension.champ === 'ville');
      d = mk(); const ba = StatsKit.bloc(d, csv, DemoSpec.versConfig(t));
      r.auto = { total: ba.items.reduce((a, i) => a + i.valeur, 0), A: ba.items.find(i => i.cle === 'A').valeur, autres: t.series.autres && t.series.autres.libelle };
      const barreA = d.querySelector('[data-sk-cle="A"]'); if (barreA) barreA.click();
      r.auto.detail = (d.querySelector('.sk-detail-tete b') || {}).parentNode ? d.querySelector('.sk-detail-tete span').textContent : '';
      d.remove();
      // 5. carte en détail : le nom du fond est converti comme pour une tuile
      const D = window.DemoDonnees.jeux.find(j => j.id === 'D').lignes.filter(x => x.annee === 2025);
      d = mk(); StatsKit.bloc(d, D, DemoSpec.versConfig({ type: 'barres', titre: 't', dimension: { champ: 'continent' },
        detail: { type: 'carte', titre: 'pays', dimension: { champ: 'iso3' }, mesure: { type: 'moyenne', champ: 'esperance_vie' }, fond: 'monde', cleFond: 'iso3' } }));
      d.querySelector('[data-sk-cle="Europe"]').click();
      r.carteDetail = d.querySelectorAll('.sk-detail path.sk-zone-ok').length; r.paysEurope = new Set(D.filter(x => x.continent === 'Europe').map(x => x.iso3)).size; d.remove();
      return r;
    });
  }
  A(/Pas de 1 trop fin.*1\s000 intervalles \(200 au plus\).*Pas conseillé : 100/.test(au.msg) && au.barres === 0 && au.total === 1001,
    'audit 1 — histogramme : pas trop fin → message et pas conseillé, aucune barre ; au pas conseillé, les 1 001 observations → ' + JSON.stringify({ msg: au.msg, total: au.total }));
  A(!au.injecte && !/injecte|"/.test(au.vbTexte) && /^0 0 \d+ \d+$/.test(au.vbTexte) && / 260$/.test(au.vbNombre) && /hauteur/.test(au.spec),
    'audit 2 — hauteur : texte ignoré (rien d’injecté), nombre appliqué, refus à l’éditeur JSON → ' + JSON.stringify({ vb: au.vbTexte, vbN: au.vbNombre, spec: au.spec }));
  A(au.autresBarres === 50 && au.autresCourbe === 50 && au.autresAires === 50 && au.feva === 0,
    'audit 3 — « Autres » : 50 dans les barres empilées, les courbes et les aires ; série sans ligne = valeur vide de la mesure → ' + JSON.stringify(au));
  A(au.auto.total === 5 && au.auto.A === 3 && au.auto.autres === 'Non renseigné' && /— 3/.test(au.auto.detail),
    'audit 4 — tuiles automatiques : série vide → « Non renseigné », barre A = 3 = son détail, total 5 → ' + JSON.stringify(au.auto));
  A(au.carteDetail === au.paysEurope && au.carteDetail > 30, 'audit 5 — carte en détail : fond converti, ' + au.carteDetail + ' pays d’Europe dessinés');

  // Prototype intégré : légende cliquable (filtre de séries), barres simples par série, empilement de part et d'autre de zéro,
  // barres + ligne par série, nuage filtré par la légende
  const proto = await p.evaluate(() => {
    const mk = () => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d); return d; }, r = {};
    const L = [{ c: 'a', s: 'X', n: 1 }, { c: 'a', s: 'Y', n: 2 }, { c: 'a', s: 'Z', n: 4 }, { c: 'b', s: 'X', n: 3 }, { c: 'b', s: 'Z', n: 1 }];
    const ser = { champ: 's', valeurs: { X: {}, Y: {}, Z: {} } }, mes = { type: 'somme', champ: 'n' };
    // 1. légende cliquable : X seul, puis X + Z, puis plus rien de choisi
    let d = mk(), api = StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 'e', dimension: { champ: 'c' }, series: ser, mesure: mes });
    const etat = () => ({ boutons: [...d.querySelectorAll('.sk-legende .sk-serie')].map(b => b.getAttribute('aria-pressed')).join(),
      filtree: !!d.querySelector('.sk-legende-filtree'), a: api.items.find(i => i.cle === 'a').valeur, segs: d.querySelectorAll('.sk-ligne .sk-barre').length });
    r.avant = etat();
    d.querySelector('[data-sk-serie="0"]').click(); r.x = etat(); r.focus = document.activeElement === d.querySelector('[data-sk-serie="0"]');
    d.querySelector('[data-sk-serie="2"]').click(); r.xz = etat();
    d.querySelector('[data-sk-serie="0"]').click(); d.querySelector('[data-sk-serie="2"]').click(); r.apres = etat();
    d.querySelector('[data-sk-serie="1"]').click(); api.maj(null, { titre: 'e2' }); r.maj = etat(); d.remove();
    // 2. barres simples avec séries : empilées par série ; moyenne refusée (les segments s'additionnent)
    d = mk(); const bs = StatsKit.bloc(d, L, { type: 'barres', titre: 'b', dimension: { champ: 'c' }, series: ser, mesure: mes });
    r.barresSeries = { legende: d.querySelectorAll('.sk-legende .sk-serie').length, a: bs.items.find(i => i.cle === 'a').series.Z }; d.remove();
    d = mk(); StatsKit.bloc(d, L, { type: 'barres', titre: 'b', dimension: { champ: 'c' }, series: ser, mesure: { type: 'moyenne', champ: 'n' } });
    r.moyRefus = !!d.querySelector('.sk-erreur'); d.remove();
    r.compat = [StatsKit.compatible('barres', { type: 'moyenne', champ: 'n' }), StatsKit.compatible('barres', { type: 'moyenne', champ: 'n' }, [{}])];
    // 3. empilées avec négatifs : piles de part et d'autre de zéro (horizontal et vertical), sans message
    const N = [{ c: 'a', s: 'X', n: 5 }, { c: 'a', s: 'Y', n: -3 }, { c: 'b', s: 'X', n: -2 }, { c: 'b', s: 'Y', n: 4 }];
    const ser2 = { champ: 's', valeurs: { X: { couleur: '#111111' }, Y: { couleur: '#222222' } } };
    d = mk(); StatsKit.bloc(d, N, { type: 'barres-empilees', titre: 'n', dimension: { champ: 'c' }, series: ser2, mesure: mes });
    const zero = parseFloat(d.querySelector('.sk-zero').style.left), barres = [...d.querySelectorAll('.sk-divergentes .sk-ligne')[0].querySelectorAll('.sk-barre')];
    r.neg = { erreur: !!d.querySelector('.sk-erreur'), n: barres.length, gaucheY: parseFloat(barres[1].style.left) + parseFloat(barres[1].style.width), zero,
      droiteX: parseFloat(barres[0].style.left), couleurs: barres.map(b => b.style.background).join() }; d.remove();
    d = mk(); StatsKit.bloc(d, N, { type: 'barres-empilees', titre: 'n', orientation: 'verticale', dimension: { champ: 'c' }, series: ser2, mesure: mes });
    r.negV = { erreur: !!d.querySelector('.sk-erreur'), rects: d.querySelectorAll('.sk-axes rect[fill="#111111"], .sk-axes rect[fill="#222222"]').length }; d.remove();
    // 4. barres + ligne par série : barres groupées, une courbe par série, infobulle par série
    d = mk(); const co = StatsKit.bloc(d, L, { type: 'combine', titre: 'c', dimension: { champ: 'c' }, series: ser, mesure: mes, mesureLigne: { type: 'compte' } });
    r.combine = { courbes: d.querySelectorAll('.sk-axes path[fill="none"]').length, note: (d.querySelector('.sk-note') || {}).textContent || '',
      bY: co.items.find(i => i.cle === 'b').series2.Y, tip: (d.querySelector('[data-sk-tip]') || { getAttribute: () => '' }).getAttribute('data-sk-tip') }; d.remove();
    // 5. nuage : la légende filtre les points d'une catégorie
    const P = Array.from({ length: 30 }, (_x, i) => ({ x: i, y: i % 7, g: ['u', 'v', 'w'][i % 3] }));
    d = mk(); StatsKit.bloc(d, P, { type: 'nuage', titre: 'n', x: { champ: 'x' }, y: { champ: 'y' }, dimension: { champ: 'g' } });
    const pts = () => d.querySelectorAll('.sk-axes circle').length;
    r.nuage = { avant: pts(), boutons: d.querySelectorAll('.sk-legende .sk-serie').length };
    d.querySelector('[data-sk-serie="1"]').click(); r.nuage.v = pts(); d.remove();
    return r;
  });
  A(proto.avant.boutons === 'false,false,false' && !proto.avant.filtree && proto.avant.a === 7 && proto.x.boutons === 'true,false,false' && proto.x.filtree && proto.x.a === 1 && proto.focus
    && proto.xz.boutons === 'true,false,true' && proto.xz.a === 5 && proto.apres.boutons === 'false,false,false' && proto.apres.a === 7 && proto.maj.boutons === 'false,false,false',
    'légende cliquable : X seul (barre a = 1, focus gardé), X + Z (5), rien de choisi = tout (7) ; nouvelle configuration → sélection effacée → ' + JSON.stringify(proto));
  A(proto.barresSeries.legende === 3 && proto.barresSeries.a === 4 && proto.moyRefus && proto.compat[0] === true && proto.compat[1] === false,
    'barres simples par série : empilées avec légende ; moyenne refusée avec des séries (compatible) → ' + JSON.stringify({ b: proto.barresSeries, c: proto.compat }));
  A(!proto.neg.erreur && proto.neg.n === 2 && Math.abs(proto.neg.gaucheY - proto.neg.zero) < 0.2 && Math.abs(proto.neg.droiteX - proto.neg.zero) < 0.2 && /rgb\(17, 17, 17\).*rgb\(34, 34, 34\)/.test(proto.neg.couleurs)
    && !proto.negV.erreur && proto.negV.rects === 4,
    'empilées avec négatifs : chaque série de son côté de zéro, dans sa couleur (horizontal et vertical), sans message → ' + JSON.stringify({ h: proto.neg, v: proto.negV }));
  A(proto.combine.courbes === 3 && /mesure|somme/.test(proto.combine.note) && proto.combine.bY === null && /\nX : .* \/ /.test(proto.combine.tip),
    'barres + ligne par série : une courbe par série, série absente = pas de point, infobulle par série → ' + JSON.stringify(proto.combine));
  A(proto.nuage.avant === 30 && proto.nuage.boutons === 3 && proto.nuage.v === 10, 'nuage : la légende filtre les points d’une catégorie (30 → 10) → ' + JSON.stringify(proto.nuage));

  // Orientation : barres verticales (SVG à axes, une colonne par catégorie) ; histogramme vertical par défaut, barres jointives,
  // intervalles automatiques tous affichés, axe gradué aux bornes ; histogramme horizontal ; moyenne refusée
  const ori = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d);
    const L = [{ c: 'a', n: 3 }, { c: 'b', n: 8 }, { c: 'b', n: 21 }, { c: 'c', n: 49 }, { c: 'a', n: 50 }, { c: 'c', n: 9 }];
    const r = {};
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'c' } });
    r.hDefaut = d.querySelectorAll('.sk-ligne').length === 3 && !d.querySelector('.sk-axes');
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'c' }, orientation: 'verticale', detail: { type: 'barres', dimension: { champ: 'n' } } });
    const rects = [...d.querySelectorAll('.sk-axes rect:not(.sk-bande)')];
    r.v = { cols: rects.length, bandes: d.querySelectorAll('.sk-bande.sk-clic').length, aria: d.querySelector('.sk-axes').getAttribute('aria-label'),
      separees: rects.length === 3 && +rects[1].getAttribute('x') > +rects[0].getAttribute('x') + +rects[0].getAttribute('width') };
    d.querySelector('.sk-bande.sk-clic').dispatchEvent(new MouseEvent('click', { bubbles: true })); r.v.detail = !!d.querySelector('.sk-detail .sk-ligne');
    // Barres empilées verticales : un segment par série et par catégorie, posés l'un sur l'autre, légende, total au-dessus
    const SE = { champ: 's', valeurs: { x: { libelle: 'X' }, y: { libelle: 'Y' } } };
    const LS = [{ c: 'a', s: 'x' }, { c: 'a', s: 'y' }, { c: 'a', s: 'y' }, { c: 'b', s: 'x' }];
    StatsKit.bloc(d, LS, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE, orientation: 'verticale' });
    const seg = [...d.querySelectorAll('.sk-axes rect:not(.sk-bande)')].map(x => ({ x: +x.getAttribute('x'), y: +x.getAttribute('y'), h: +x.getAttribute('height') }));
    r.emp = { segs: seg.length, legende: d.querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie').length, empiles: Math.abs(seg[0].y - (seg[1].y + seg[1].h)) < 0.2 && seg[0].x === seg[1].x,
      double: Math.abs(seg[1].h - 2 * seg[0].h) < 0.5, totaux: [...d.querySelectorAll('.sk-col-val')].map(t => t.textContent).join(' '),
      tip: d.querySelector('.sk-bande').getAttribute('data-sk-tip') };
    StatsKit.bloc(d, LS, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE });
    r.emp.horizontal = d.querySelectorAll('.sk-ligne').length === 2 && !d.querySelector('.sk-axes');
    // Barres empilées 100 % : chaque barre vaut 100 % (a : X 1/3, Y 2/3 ; b : X 100 %), horizontales puis verticales
    StatsKit.bloc(d, LS, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' }, series: SE });
    const l100 = [...d.querySelectorAll('.sk-ligne')];
    r.c100 = { lignes: l100.length, largeurs: l100.map(l => [...l.querySelectorAll('.sk-barre')].map(b => b.style.width).join('+')).join(' | '),
      tip: l100[0].getAttribute('data-sk-tip'), seg: l100[0].querySelector('.sk-barre').getAttribute('data-sk-tip'), legende: d.querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie').length };
    StatsKit.bloc(d, LS, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' }, series: SE, orientation: 'verticale' });
    const v100 = [...d.querySelectorAll('.sk-axes rect:not(.sk-bande)')].map(x => +x.getAttribute('height'));
    r.c100.v = { segs: v100.length, pleines: Math.abs(v100[0] + v100[1] - v100[2]) < 0.5, axe: [...d.querySelectorAll('.sk-axe-txt')].map(t => t.textContent).filter(t => /%$/.test(t)).pop(),
      textes: [...d.querySelectorAll('.sk-seg-txt')].map(t => t.textContent).join(' ') };
    StatsKit.bloc(d, LS, { type: 'barres-empilees100', titre: 't', dimension: { champ: 'c' }, series: SE, mesure: { type: 'moyenne', champ: 'n' } });
    r.c100.moy = !!d.querySelector('.sk-erreur');
    StatsKit.bloc(d, L, { type: 'histogramme', titre: 't', dimension: { champ: 'n' } });
    const hr = [...d.querySelectorAll('.sk-axes rect.sk-col-contigu')];
    r.h = { aria: d.querySelector('.sk-axes').getAttribute('aria-label'), n: hr.length,
      jointives: hr.every((x, i) => !i || Math.abs(+x.getAttribute('x') - (+hr[i - 1].getAttribute('x') + +hr[i - 1].getAttribute('width'))) < 0.2),
      axe: [...d.querySelectorAll('.sk-axes text.sk-axe-txt:not(.sk-col-val)')].map(t => t.textContent).filter(t => /^\d/.test(t)).slice(-3).join(' '),
      tips: [...d.querySelectorAll('.sk-bande')].map(b => b.getAttribute('data-sk-tip').split(' :')[0]).join(' ') };
    StatsKit.bloc(d, L, { type: 'histogramme', titre: 't', dimension: { champ: 'n', pas: 25 }, orientation: 'horizontale' });
    r.hh = [...d.querySelectorAll('.sk-contigu .sk-ligne .sk-lbl')].map(x => x.textContent).join(' ');
    StatsKit.bloc(d, L, { type: 'histogramme', titre: 't', dimension: { champ: 'n' }, mesure: { type: 'moyenne', champ: 'n' } });
    r.moy = !!d.querySelector('.sk-erreur');
    d.remove(); return r;
  });
  A(ori.hDefaut && ori.v.cols === 3 && ori.v.separees && ori.v.bandes === 3 && ori.v.aria === 'Barres verticales' && ori.v.detail,
    'barres : horizontales par défaut ; orientation « verticale » → 3 colonnes séparées, cliquables (détail ouvert) → ' + JSON.stringify(ori.v));
  A(ori.h.aria === 'Histogramme' && ori.h.n >= 3 && ori.h.jointives && /50$/.test(ori.h.axe) && /^\[0 ; /.test(ori.h.tips) && /\]$/.test(ori.h.tips),
    'histogramme : vertical par défaut, barres jointives, intervalles [a ; b[ … [a ; b], axe gradué aux bornes → ' + JSON.stringify(ori.h));
  A(ori.emp.segs === 3 && ori.emp.legende === 2 && ori.emp.empiles && ori.emp.double && ori.emp.totaux === '3 1' && /X 1 \/ Y 2/.test(ori.emp.tip) && ori.emp.horizontal,
    'barres empilées : horizontales par défaut ; verticales → segments posés l’un sur l’autre (X 1, Y 2), légende, total au-dessus → ' + JSON.stringify(ori.emp));
  A(ori.c100.lignes === 2 && ori.c100.largeurs === '33.33%+66.67% | 100%' && /X 33,3 % \(1\) \/ Y 66,7 % \(2\)/.test(ori.c100.tip) && /X : 33,3 % \(1 sur 3\)/.test(ori.c100.seg)
    && ori.c100.legende === 2 && ori.c100.v.segs === 3 && ori.c100.v.pleines && ori.c100.v.axe === '100 %' && ori.c100.v.textes === '33 % 67 % 100 %' && ori.c100.moy,
    'barres empilées 100 % : chaque barre = 100 % (horizontale et verticale), parts dans l’infobulle et les segments, moyenne refusée → ' + JSON.stringify(ori.c100));
  A(ori.hh === '[0 ; 25[ [25 ; 50]' && ori.moy, 'histogramme horizontal au pas imposé (2 intervalles) ; moyenne → message → ' + ori.hh);

  // Palettes : nom (PALETTES) ou liste ; sans imposerPalette, les couleurs écrites gardent la main ; avec, la palette remplace tout
  // (séries, catégories, couleur unique, détail compris)
  const pal = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '420px'; document.body.appendChild(d);
    const L = [{ c: 'a', s: 'x' }, { c: 'b', s: 'y' }, { c: 'b', s: 'x' }];
    const SE = { champ: 's', valeurs: { x: { libelle: 'X', couleur: '#123456' }, y: { libelle: 'Y', couleur: '#654321' } } };
    const fonds = () => [...d.querySelectorAll('.sk-barre, .sk-legende i')].map(e => getComputedStyle(e).backgroundColor);
    const r = {};
    StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE, palette: 'daltonisme' });
    r.garde = fonds().includes('rgb(18, 52, 86)');
    StatsKit.bloc(d, L, { type: 'barres-empilees', titre: 't', dimension: { champ: 'c' }, series: SE, palette: 'daltonisme', imposerPalette: true });
    r.impose = fonds(); 
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'c', couleurs: { a: '#123456' } }, couleur: '#654321', palette: ['#ff0000'], imposerPalette: true,
      detail: { type: 'donut', dimension: { champ: 's' } } });
    r.liste = fonds();
    d.querySelector('.sk-ligne.sk-clic').click();
    r.detail = [...d.querySelectorAll('.sk-detail circle')].map(c => c.getAttribute('stroke'));
    StatsKit.bloc(d, L, { type: 'donut', titre: 't', dimension: { champ: 'c' }, palette: 'nom-inconnu' });
    r.inconnue = [...d.querySelectorAll('circle')].map(c => c.getAttribute('stroke'))[0];
    r.noms = Object.keys(StatsKit.PALETTES).length;
    d.remove(); return r;
  });
  A(pal.garde && pal.impose.every(c => c !== 'rgb(18, 52, 86)' && c !== 'rgb(101, 67, 33)') && pal.impose.includes('rgb(0, 114, 178)') && pal.impose.includes('rgb(230, 159, 0)')
    && pal.liste.every(c => c === 'rgb(255, 0, 0)') && pal.detail.length === 2 && pal.detail.every(c => c === '#ff0000') && pal.inconnue === '#1a237e' && pal.noms >= 10,
    'palettes : couleurs écrites gardées par défaut ; imposerPalette → séries, catégories, couleur unique et détail en couleurs de la palette ; nom inconnu → palette par défaut → ' + JSON.stringify(pal));

  // Barres divergentes : valeurs négatives de part et d'autre d'un axe zéro ; anneau avec négatifs refusé
  const div = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '400px'; document.body.appendChild(d);
    const L = [{ r: 'A', v: 300 }, { r: 'B', v: -100 }, { r: 'C', v: 50 }];
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'r' }, mesure: { type: 'somme', champ: 'v' } });
    const zero = d.querySelector('.sk-zero'), lignes = [...d.querySelectorAll('.sk-ligne')];
    const pos = (l) => { const b = l.querySelector('.sk-barre').getBoundingClientRect(), z = l.querySelector('.sk-zero').getBoundingClientRect(); return [Math.round(b.left - z.left), Math.round(b.right - z.left)]; };
    const r = { zero: zero && zero.style.left, n: lignes.length, neg: lignes.filter(l => l.classList.contains('sk-neg')).length,
      A: pos(lignes[0]), B: pos(lignes.find(l => l.classList.contains('sk-neg'))), tip: lignes[0].getAttribute('data-sk-tip') };
    StatsKit.bloc(d, L, { type: 'donut', titre: 't', dimension: { champ: 'r' }, mesure: { type: 'somme', champ: 'v' } });
    r.donut = (d.querySelector('.sk-erreur') || {}).textContent || ''; d.remove(); return r;
  });
  A(parseFloat(div.zero) === 25 && div.n === 3 && div.neg === 1 && div.A[0] >= -1 && div.A[1] > 0 && div.B[1] <= 1 && div.B[0] < 0 && !/%/.test(div.tip),
    'barres divergentes : axe à 25 % (−100 … 300), positif à droite, négatif à gauche, pas de % dans l’infobulle → ' + JSON.stringify(div));
  A(/négatives/.test(div.donut), 'anneau avec valeurs négatives → message au lieu du dessin');
  // Compte « une fois par ménage » : anneau accepté si chaque ménage est dans une seule part, refusé sinon
  const dd = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    const L = [{ hh: 1, taille: 2, nat: 'BE' }, { hh: 1, taille: 2, nat: 'FR' }, { hh: 2, taille: 1, nat: 'BE' }];
    const cfg = (champ) => ({ type: 'donut', titre: 't', dimension: { champ }, mesure: { type: 'compte', distinct: 'hh' } });
    StatsKit.bloc(d, L, cfg('taille')); const r = { taille: !!d.querySelector('svg') && !d.querySelector('.sk-erreur') };
    StatsKit.bloc(d, L, cfg('nat')); r.nat = (d.querySelector('.sk-erreur') || {}).textContent || ''; d.remove(); return r;
  });
  A(dd.taille && /1 valeur\(s\) de « hh » figurent dans plusieurs catégories/.test(dd.nat),
    'ménages comptés une fois : anneau par taille dessiné, anneau par nationalité refusé (ménage 1 dans BE et FR) → ' + dd.nat);
  // Valeur absente « — » (pas 0) ; Sankey avec une moyenne → message (la mesure n'est pas ignorée)
  const va = await p.evaluate(() => {
    const d = document.createElement('div'); document.body.appendChild(d);
    const L = [{ g: 'x', v: 5, h: 'a' }, { g: 'y', v: '', h: 'b' }, { g: 'z', v: -2, h: 'a' }];
    StatsKit.bloc(d, L, { type: 'barres', titre: 't', dimension: { champ: 'g' }, mesure: { type: 'moyenne', champ: 'v' }, format: n => n + ' €' });
    const lig = [...d.querySelectorAll('.sk-ligne')].map(l => l.querySelector('.sk-lbl').textContent + '=' + l.querySelector('.sk-val').textContent + (l.querySelector('.sk-barre') ? '' : '(sans barre)'));
    StatsKit.bloc(d, L, { type: 'sankey', titre: 't', niveaux: [{ champ: 'g' }, { champ: 'h' }], mesure: { type: 'moyenne', champ: 'v' } });
    const r = { lig, sankey: (d.querySelector('.sk-erreur') || {}).textContent || '' }; d.remove(); return r;
  });
  A(va.lig.join(' ') === 'x=5 € z=-2 € y=—(sans barre)', 'valeur absente : « — » sans barre (même avec un format euros), jamais « 0 » → ' + va.lig.join(' '));
  A(/impossible dans un Sankey/.test(va.sankey), 'Sankey + moyenne : message (la mesure n’est pas ignorée) → ' + va.sankey);

  // Colonnes citées : elles doivent exister dans le jeu ; format = propriété propre ; codes à zéro de tête et numéros ≠ nombres
  const val2 = await p.evaluate(() => {
    const cols = ['ville', 'loyer'];
    return { t: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'vile' }, mesure: { type: 'moyenne', champ: 'loyer' }, infobulle: [{ type: 'somme', champ: 'surfce' }] }, cols),
      k: DemoSpec.erreursKpi({ libelle: 'x', mesure: { type: 'somme', champ: 'prix' } }, cols),
      sansCols: DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'vile' } }).length,
      fmt: ['toString', 'constructor', '__proto__'].map(f => DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'ville' }, format: f }, cols).length),
      conf: typeof DemoSpec.versConfig({ type: 'barres', dimension: { champ: 'ville' }, format: 'constructor' }).format,
      lib: DemoSpec.versConfig({ type: 'barres', dimension: { champ: 'ville', libelles: { a: 'A' } } }).dimension.libelle('constructor'),
      genres: DemoAuto.colonnes(Array.from({ length: 40 }, (_, i) => ({ tel: '04' + (70000000 + i * 7919), dossier: 1000 + i, age: 20 + i % 30 })))
        .map(c => c.nom + ':' + c.genre).join(' ') };
  });
  A(val2.t.length === 2 && val2.t.every(e => /absente du jeu/.test(e)) && /« vile »/.test(val2.t[0]) && /« surfce »/.test(val2.t[1]) && /« prix »/.test(val2.k[0]) && val2.sansCols === 0,
    'validation : colonne absente du jeu signalée (dimension, infobulle, KPI) ; sans liste de colonnes, pas de contrôle → ' + val2.t.concat(val2.k).join(' | '));
  A(val2.fmt.join() === '1,1,1' && val2.conf === 'undefined' && val2.lib === 'constructor', 'formats et libellés : propriétés propres seulement (« toString », « constructor », « __proto__ » refusés)');
  A(val2.genres === 'tel:identifiant dossier:identifiant age:nombre', 'analyse des colonnes : téléphones à zéro de tête et numéros de dossier = identifiants, âge = nombre → ' + val2.genres);

  // Validation JSON : toutes les erreurs, en phrases
  const errJson = await p.evaluate(() => DemoSpec.erreurs({ type: 'donut', dimension: { champ: 'x', classes: [[0, 10], [20, 5]], couleurs: { a: 'pas une couleur!' } },
    mesure: { type: 'moyenne', champ: 'y' }, format: 'dollars' }));
  A(errJson.length === 4 && errJson.some(e => /tranche 2/.test(e)) && errJson.some(e => /couleur illisible/.test(e)) && errJson.some(e => /incompatible/.test(e)) && errJson.some(e => /Format inconnu/.test(e)),
    'validation JSON : 4 erreurs listées (tranche, couleur, mesure incompatible, format) → ' + errJson.join(' | '));
  A(await p.evaluate(() => DemoSpec.erreurs({ type: 'barres', dimension: { champ: 'x' }, detail: { type: 'treemap', dimension: {} } }).some(e => /^Détail — Dimension/.test(e))),
    'validation JSON : le détail est vérifié comme une tuile');
  const cls = await p.evaluate(() => JSON.stringify(DemoAuto.classesNombre(0, 1.3)));
  A(cls === '[[0,0.5,"0 – 0,5"],[0.5,1,"0,5 – 1"],[1,null,"1 et +"]]', 'tranches automatiques décimales : bornes exactes (pas de 0,30000000000000004) → ' + cls);
  const val = await p.evaluate(() => { const r = DemoIO.parserCsv('a;b;c;d\n1.234,5;0470 12 34;12abc;-3'); return r.lignes[0]; });
  A(val.a === 1234.5 && val.b === '0470 12 34' && val.c === '12abc' && val.d === -3, 'import CSV : lecture des nombres de StatsKit (« 1.234,5 », « 12abc » texte), zéro de tête gardé en texte → ' + JSON.stringify(val));

  // CSV : séparateur détecté hors guillemets (« ; » dans un champ entre guillemets, colonnes séparées par « , »)
  const sep = await p.evaluate(() => { const r = DemoIO.parserCsv('"a;b;c;d",x,y\n"1;2",3,4\n"5;6",7,8'); return { cols: r.colonnes, v: r.lignes[0]['a;b;c;d'] }; });
  A(sep.cols.join('|') === 'a;b;c;d|x|y' && sep.v === '1;2', 'import CSV : « ; » entre guillemets ignoré pour choisir le séparateur → ' + sep.cols.join(' | '));

  // Export CSV : BOM, séparateur « ; », cellules dangereuses neutralisées
  const cel = await p.evaluate(() => [DemoIO.cellule('=1+1'), DemoIO.cellule('@x'), DemoIO.cellule(-5), DemoIO.cellule('a;b')]);
  A(cel[0] === "'=1+1" && cel[1] === "'@x" && cel[2] === '-5' && cel[3] === '"a;b"', 'export CSV : anti-formule (texte =, @ → apostrophe ; nombre négatif intact), guillemets → ' + cel.join(' | '));
  const [dc] = await Promise.all([p.waitForEvent('download'), p.click('#btnCsv')]);
  const fc = path.join(dir, 'e.csv'); await dc.saveAs(fc); const txt = fs.readFileSync(fc, 'utf8');
  A(txt.charCodeAt(0) === 0xFEFF && txt.split('\r\n')[0] === '﻿ville;type;surface;loyer;chambres;code', 'export CSV : BOM UTF-8 et en-tête « ; »');

  // Tableau paginé (500 lignes par page) : jamais tout le jeu d'un coup
  await p.evaluate(() => {
    const l = Array.from({ length: 1203 }, (_, i) => 'r' + i + ';' + (i % 7)).join('\n');
    const f = new File(['id;g\n' + l], 'grand.csv', { type: 'text/csv' }); const dt = new DataTransfer(); dt.items.add(f);
    const inp = document.getElementById('fichier'); inp.files = dt.files; inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.waitForFunction(() => /1\D?203 lignes/.test(document.getElementById('resume').textContent));
  await p.click('#tTableau');
  const pg = async () => p.evaluate(() => ({ n: document.querySelectorAll('#tableau tbody tr').length, info: document.querySelector('#tableau .tab-info').textContent,
    prec: document.querySelector('#tableau [data-page="-1"]').disabled, suiv: document.querySelector('#tableau [data-page="1"]').disabled }));
  const p1 = await pg();
  A(p1.n === 500 && /page 1 \/ 3/.test(p1.info) && p1.prec && !p1.suiv, 'tableau : page 1 / 3, 500 lignes, « Précédentes » grisé → ' + p1.info);
  await p.click('#tableau [data-page="1"]'); await p.click('#tableau [data-page="1"]');
  const p3 = await pg();
  A(p3.n === 203 && /page 3 \/ 3/.test(p3.info) && !p3.prec && p3.suiv, 'tableau : dernière page, 203 lignes, « Suivantes » grisé → ' + p3.info);
  await p.click('#tGraphes');

  // ── Jeu C : barres divergentes et graphiques à axes (lignes, aires, barres + ligne, nuage) ──
  await p.selectOption('#selJeu', 'C'); await p.waitForFunction(() => /744 lignes/.test(document.getElementById('resume').textContent));
  const jc = await p.evaluate(() => { const cartes = [...document.querySelectorAll('#grille .carte')];
    return { n: cartes.length, kpis: document.querySelectorAll('#kpis .sk-kpi').length, erreurs: document.querySelectorAll('#grille .sk-erreur').length,
      neg: cartes[0].querySelectorAll('.sk-ligne.sk-neg').length, axes: document.querySelectorAll('#grille .sk-axes').length,
      courbes: cartes[2].querySelectorAll('.sk-axes path[fill="none"]').length, leg: cartes[2].querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie').length,
      couches: cartes[3].querySelectorAll('.sk-axes path[fill-opacity="0.85"]').length,
      barres: cartes[4].querySelectorAll('.sk-axes rect[rx]').length, droit: cartes[4].querySelectorAll('.sk-axe-droit').length,
      zero: cartes[5].querySelectorAll('.sk-axe-zero').length, points: cartes[6].querySelectorAll('.sk-axes circle').length };
  });
  A(jc.n === 13 && jc.kpis === 6 && jc.erreurs === 0 && jc.axes === 6, 'jeu C : 13 tuiles (6 à axes, dont les bulles), 6 KPI, aucun message d’erreur → ' + JSON.stringify(jc));
  A(jc.neg >= 1 && jc.courbes === 3 && jc.leg === 3 && jc.couches >= 3 && jc.barres === 24 && jc.droit >= 3 && jc.zero >= 1 && jc.points === 744,
    'jeu C : barres divergentes, 3 courbes (une par région), aires empilées, 24 barres + axe de droite, aire sous zéro, 744 points (31 communes × 24 mois)');
  // Clic sur une barre de commune → détail « mois par mois » en lignes
  await p.click('#grille .carte:first-child .sk-ligne.sk-clic');
  A(await p.evaluate(() => !!document.querySelector('#grille .carte:first-child .sk-detail .sk-axes path')), 'clic sur une commune : détail en lignes (mois par mois)');
  // ── Heatmap, bulles et cartes (jeu C) ──
  const nv = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')];
    const cases = [...c[7].querySelectorAll('rect.sk-case')], op = cases.map(r => +r.getAttribute('fill-opacity'));
    return { cases: cases.length, txt: c[7].querySelectorAll('.sk-case-txt').length, fonce: c[7].querySelectorAll('.sk-case-txt.sk-fonce').length,
      opMin: Math.min(...op), opMax: Math.max(...op), echelle: (c[7].querySelector('.sk-echelle') || {}).textContent || '',
      bulles: c[8].querySelectorAll('.sk-axes circle').length, etiq: c[8].querySelectorAll('.sk-bulle-txt').length, note: (c[8].querySelector('.sk-note') || {}).textContent || '',
      barres: c[9].querySelectorAll('.sk-ligne.sk-clic').length,
      zones: c[10].querySelectorAll('path.sk-zone').length, points: c[10].querySelectorAll('circle.sk-clic').length,
      regions: c[11].querySelectorAll('path.sk-zone-ok').length,
      provinces: c[12].querySelectorAll('path.sk-zone-ok').length };
  });
  A(nv.cases === 264 && nv.txt === 264 && nv.fonce > 0 && nv.opMin < 0.2 && nv.opMax > 0.95 && /^\d,\d.*1\d,\d$/.test(nv.echelle),
    'heatmap province × mois : 11 × 24 cases colorées du minimum au maximum, valeurs écrites, blanches sur les cases foncées → ' + JSON.stringify(nv));
  A(nv.bulles === 3 && nv.etiq >= 2 && nv.barres === 3 && /Surface des bulles : somme naissances/.test(nv.note), 'hiérarchie : bulles et barres par région (3), note de surface');
  A(nv.zones >= 11 && nv.points === 31 && nv.provinces === 11 && nv.regions >= 11, 'cartes de Belgique : 31 points placés par latitude / longitude ; les 11 provinces ont une donnée ; régions reliées');
  // Région → province → commune, au clic (bulles, barres, carte)
  const carte = n => p.locator('#grille .carte:nth-child(' + n + ')');
  await carte(9).locator('circle[data-sk-cle="Flandre"]').dispatchEvent('click');
  await carte(9).locator('.sk-detail circle[data-sk-cle="Flandre-Occidentale"]').first().dispatchEvent('click');
  const hb = await carte(9).evaluate(e => [...e.querySelectorAll('.sk-detail')].filter(d => d.children.length).map(d => d.querySelectorAll(':scope > div > .sk-axes circle, :scope .sk-axes circle').length));
  A(hb.length >= 2 && hb[0] >= 5 && hb[hb.length - 1] === 3, 'bulles : Flandre → 5 provinces → Flandre-Occidentale : 3 communes → ' + JSON.stringify(hb));
  await carte(10).locator('.sk-ligne[data-sk-cle="Flandre"]').click();
  await carte(10).locator('.sk-detail .sk-ligne[data-sk-cle="Anvers"]').first().click();
  const hr = await carte(10).evaluate(e => [...e.querySelectorAll('.sk-detail .sk-ligne')].map(l => l.getAttribute('data-sk-cle') || l.textContent));
  A(['Flandre-Orientale', 'Limbourg'].every(k => hr.includes(k)) && hr.some(k => /^Anvers/.test(k) && k !== 'Anvers') && hr.some(k => /^Malines/.test(k)), 'barres : Flandre → provinces → Anvers : communes (Anvers, Malines) → ' + JSON.stringify(hr));
  await carte(12).locator('path.sk-zone-ok[data-sk-cle="Wallonie"]').first().dispatchEvent('click');
  await carte(12).locator('.sk-detail path.sk-zone-ok[data-sk-cle="Liège"]').first().dispatchEvent('click');
  const hc = await carte(12).evaluate(e => ({ prov: e.querySelectorAll('.sk-detail path.sk-zone-ok').length, pts: e.querySelectorAll('.sk-detail .sk-detail svg.sk-carte circle').length, txt: e.querySelector('.sk-detail .sk-detail').textContent }));
  A(hc.prov >= 4 && hc.pts >= 1 && /Liège/.test(hc.txt), 'carte : Wallonie → provinces → Liège : point de la commune → ' + JSON.stringify(hc));
  await carte(11).locator('circle.sk-clic').last().click();
  A(await p.evaluate(() => !!document.querySelector('#grille .carte:nth-child(11) .sk-detail .sk-axes path')), 'clic sur un point de la carte : détail mois par mois (lignes)');
  // Validation : 3 niveaux de détail au plus
  const prof = await p.evaluate(() => { const d = { type: 'barres', dimension: 'commune', mesure: { type: 'somme', champ: 'naissances' } };
    const t = { type: 'barres', titre: 't', dimension: 'region', mesure: d.mesure, detail: Object.assign({}, d, { detail: Object.assign({}, d, { detail: Object.assign({}, d, { detail: d }) }) }) };
    return window.DemoSpec.erreurs(t); });
  A(/Trop de niveaux de détail/.test(JSON.stringify(prof)), 'validation : plus de 3 niveaux de détail refusés → ' + JSON.stringify(prof));
  // Cas limites : codes hors fond, valeurs négatives, rien à dessiner
  const lim = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d); const r = {};
    StatsKit.bloc(d, [{ p: 'BEL', v: 3 }, { p: 'XXX', v: 2 }, { p: 'FRA', v: -4 }], { type: 'carte', titre: 't', fond: DemoFonds.monde.geo, cleFond: 'iso3', dimension: { champ: 'p' }, mesure: { type: 'somme', champ: 'v' } });
    r.hors = (d.querySelector('.sk-note') || {}).textContent || ''; r.ok = d.querySelectorAll('path.sk-zone-ok').length;
    r.neg = d.querySelector('path.sk-zone-ok[fill="var(--sk-negatif)"]') != null;
    StatsKit.bloc(d, [{ a: 'x', b: 'y', v: 1 }, { a: 'x', b: 'z', v: 2 }, { a: 'w', b: 'y', v: 3 }], { type: 'heatmap', titre: 't', dimension: { champ: 'a' }, colonnes: { champ: 'b' }, mesure: { type: 'moyenne', champ: 'v' } });
    r.cases = d.querySelectorAll('rect.sk-case').length; r.vides = d.querySelectorAll('rect.sk-case:not([fill])').length;
    StatsKit.bloc(d, [], { type: 'bulles', titre: 't', x: { champ: 'x' }, y: { champ: 'y' }, taille: { champ: 't' } });
    r.videBulles = !!d.querySelector('.sk-vide');
    d.remove(); return r;
  });
  A(/XXX/.test(lim.hors) && lim.ok === 2 && lim.neg, 'carte : code sans zone signalé (« XXX »), valeur négative en couleur négative → ' + JSON.stringify(lim));
  A(lim.cases === 4 && lim.vides === 1, 'heatmap (moyenne) : case sans ligne laissée grise (2 × 2, une vide)');
  A(lim.videBulles, 'bulles sans données : message « rien à afficher »');
  // ── Jeu D : indicateurs par pays (cartes, bulles, heatmaps) ──
  await p.selectOption('#selJeu', 'D'); await p.waitForFunction(() => /1 ?710 lignes/.test(document.getElementById('resume').textContent.replace(/\s/g, ' ')));
  const jd = await p.evaluate(() => { const c = [...document.querySelectorAll('#grille .carte')];
    const lignesCO2 = [...c[4].querySelectorAll('.sk-heatmap > text[text-anchor="end"]')].map(t => t.textContent);
    const D = DemoDonnees.jeux[3].lignes, co2 = {};
    D.forEach(r => { (co2[r.pays] = co2[r.pays] || []).push(r.co2_hab); });
    const moy = l => l.reduce((a, b) => a + b, 0) / l.length, co2Max = Object.keys(co2).sort((a, b) => moy(co2[b]) - moy(co2[a]))[0];
    return { nPays: new Set(D.map(r => r.iso3)).size, codes: [...new Set(D.map(r => r.iso3))], co2Max, n: c.length, kpis: [...document.querySelectorAll('#kpis .sk-kpi-val')].map(k => k.textContent), erreurs: document.querySelectorAll('#grille .sk-erreur, #grille .erreur').length,
      invalides: DemoDonnees.jeux.map(j => j.tuiles.filter(t => !DemoSpec.valide(t, Object.keys(j.lignes[0]))).map(t => j.id + ' ' + t.titre)).flat(),
      pays: c[0].querySelectorAll('path.sk-zone-ok').length, hors: !!c[0].querySelector('.sk-note'),
      bulles: c[1].querySelectorAll('.sk-axes circle').length, x0: (c[1].querySelector('.sk-axes text.sk-axe-txt[text-anchor="middle"]') || {}).textContent,
      continents: c[2].querySelectorAll('.sk-axes circle').length, etiq: c[2].querySelectorAll('.sk-bulle-txt').length,
      internet: c[3].querySelectorAll('rect.sk-case').length, co2: lignesCO2.length, co2Premier: lignesCO2[0],
      capitales: c[5].querySelectorAll('svg.sk-carte circle').length, niveaux: c[6].querySelectorAll('rect.sk-case').length, courbes: c[7].querySelectorAll('.sk-axes path[fill="none"]').length,
      parNiveau: c[8].querySelectorAll('.sk-axes circle').length, legNiveau: [...c[8].querySelectorAll('.sk-legende .sk-serie')].map(b => b.textContent),
      attendus: new Set(D.filter(r => String(r.annee) === '2025').map(r => r.continent + '|' + r.niveau_revenu)).size };
  });
  A(jd.n === 9 && jd.erreurs === 0 && !jd.invalides.length && jd.kpis[0] === String(jd.nPays) && jd.nPays >= 170 && jd.kpis[1] === '10'
    && ['FIN', 'DNK', 'BOL', 'HND', 'GTM', 'NIC', 'ECU'].every(c => jd.codes.includes(c)),
    'jeu D : 9 tuiles, ' + jd.nPays + ' pays (Finlande, Danemark, Bolivie, Honduras, Guatemala, Nicaragua, Équateur…) sur 10 années, toutes les tuiles d’origine (A à D) valides → ' + JSON.stringify(jd));
  A(jd.pays === jd.nPays && !jd.hors && jd.capitales === jd.nPays, 'jeu D : carte du monde — chaque code ISO3 trouve son pays, une capitale placée par pays');
  A(jd.bulles === jd.nPays && jd.x0 === '0' && jd.continents === 5 && jd.etiq === 5, 'jeu D : bulles par pays en 2025 (axe du PIB à partir de 0), 5 continents tous étiquetés');
  A(jd.internet === 50 && jd.co2 === 15 && jd.co2Premier === jd.co2Max && jd.niveaux === 15 && jd.courbes === 5,
    'jeu D : heatmaps 5 × 10 et « top 15 » trié par la mesure (CO₂ : le plus fort émetteur en tête), 5 courbes');
  A(jd.parNiveau === jd.attendus && jd.parNiveau > 5 && jd.legNiveau.join('|') === 'Revenu faible|Revenu intermédiaire|Revenu élevé',
    'jeu D : bulles par continent ET par niveau de revenu (série), légende des 3 niveaux → ' + jd.parNiveau + ' / ' + jd.attendus);
  // Légende cliquable des bulles par série : un niveau ne garde que ses bulles ; clic sur une bulle = détail de ses pays
  const bs = await p.evaluate(() => { const c = document.querySelectorAll('#grille .carte')[8];
    c.querySelector('.sk-serie').click();
    const n = c.querySelectorAll('.sk-axes circle').length, coul = new Set([...c.querySelectorAll('.sk-axes circle')].map(e => e.getAttribute('fill')));
    const tip = c.querySelector('.sk-axes circle').getAttribute('data-sk-tip');
    c.querySelector('.sk-axes circle.sk-clic').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const det = !!c.querySelector('.sk-detail .sk-barres, .sk-detail .sk-barre, .sk-detail svg, .sk-detail [data-sk-cle]');
    c.querySelector('.sk-serie').click();
    return { n, coul: [...coul], tip, det, retour: c.querySelectorAll('.sk-axes circle').length }; });
  A(bs.n >= 1 && bs.n < jd.parNiveau && bs.coul.length === 1 && bs.coul[0] === '#e65100' && /\nniveau_revenu : Revenu faible\n/.test(bs.tip) && bs.det && bs.retour === jd.parNiveau,
    'bulles par série : légende cliquable (un niveau), infobulle « niveau_revenu : … », clic = détail, second clic = toutes → ' + JSON.stringify(bs));
  // Bulles par ligne avec série : couleur = série (valeurs non listées → « Autres »), la dimension reste dans l'infobulle
  const bl = await p.evaluate(() => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d);
    const L = []; ['A', 'B'].forEach((c, i) => ['F', 'M', 'X'].forEach((sx, j) => L.push({ c, s: sx, x: i + 1, y: j + 1, t: 1 + j, n: c + sx })));
    StatsKit.bloc(d, L, { type: 'bulles', x: { champ: 'x' }, y: { champ: 'y' }, taille: { champ: 't' }, dimension: { champ: 'c' }, etiquette: { champ: 'n' },
      series: { champ: 's', valeurs: { F: { libelle: 'Femmes', couleur: '#ad1457' }, M: { libelle: 'Hommes', couleur: '#1565c0' } }, autres: { libelle: 'Autres', couleur: '#9e9e9e' } } });
    const c = [...d.querySelectorAll('.sk-axes circle')], r = { n: c.length, coul: [...new Set(c.map(e => e.getAttribute('fill')))].sort(),
      leg: [...d.querySelectorAll('.sk-serie')].map(b => b.textContent), tip: (c.find(e => /^AF/.test(e.getAttribute('data-sk-tip'))) || { getAttribute: () => '' }).getAttribute('data-sk-tip') };
    d.remove(); return r; });
  A(bl.n === 6 && bl.coul.join() === '#1565c0,#9e9e9e,#ad1457' && bl.leg.join() === 'Femmes,Hommes,Autres' && /^AF\nc : A\ns : Femmes\n/.test(bl.tip),
    'bulles par ligne avec série : couleur et légende par série (« Autres » compris), infobulle nom › dimension › série → ' + JSON.stringify(bl));
  // Nuage avec série : couleur = série (« Autres » compris), légende cliquable (filtre avant échantillonnage), dimension dans l'infobulle
  const nu = await p.evaluate(() => { const d = document.createElement('div'); d.style.width = '600px'; document.body.appendChild(d);
    const L = []; ['A', 'B'].forEach((c, i) => ['F', 'M', 'X'].forEach((sx, j) => { for (let k = 0; k < 4; k++) L.push({ c, s: sx, x: i + k, y: j + k, n: c + sx + k }); }));
    StatsKit.bloc(d, L, { type: 'nuage', x: { champ: 'x' }, y: { champ: 'y' }, dimension: { champ: 'c' }, etiquette: { champ: 'n' }, maxPoints: 6,
      series: { champ: 's', valeurs: { F: { libelle: 'Femmes', couleur: '#ad1457' }, M: { libelle: 'Hommes', couleur: '#1565c0' } }, autres: { libelle: 'Autres', couleur: '#9e9e9e' } } });
    const pts = () => [...d.querySelectorAll('.sk-axes circle')];
    const r = { leg: [...d.querySelectorAll('.sk-serie')].map(b => b.textContent), coul: [...new Set(pts().map(e => e.getAttribute('fill')))].sort(), ech: !!d.querySelector('.sk-note') };
    d.querySelector('.sk-serie').click();
    r.filtre = pts().length; r.seule = [...new Set(pts().map(e => e.getAttribute('fill')))].join(); r.tip = pts()[0].getAttribute('data-sk-tip');
    r.pressed = d.querySelector('.sk-serie').getAttribute('aria-pressed');
    d.remove(); return r; });
  A(nu.leg.join() === 'Femmes,Hommes,Autres' && nu.coul.join() === '#1565c0,#9e9e9e,#ad1457' && nu.ech && nu.filtre === 6 && nu.seule === '#ad1457' && nu.pressed === 'true'
    && /^AF\d\nc : A\ns : Femmes\nx : /.test(nu.tip),
    'nuage avec série : couleur et légende par série (« Autres » compris), clic = Femmes seules (8 points filtrés avant l’échantillon de 6), infobulle nom › dimension › série → ' + JSON.stringify(nu));
  await p.locator('#grille .carte:first-child path.sk-zone-ok.sk-clic').first().click();
  A(await p.evaluate(() => !!document.querySelector('#grille .carte:first-child .sk-detail .sk-axes path')), 'jeu D : clic sur un pays → espérance de vie année par année');
  // Bulles par pays : l'infobulle donne le PAYS (etiquette), puis son continent (couleur) ; noms écrits à côté jusqu'à 40 bulles
  const tipD = await p.evaluate(() => { const c = document.querySelectorAll('#grille .carte')[1], l = window.Demo.courant().lignes.filter(r => String(r.annee) === '2025');
    const tips = [...c.querySelectorAll('.sk-axes circle')].map(e => e.getAttribute('data-sk-tip') || '');
    return { premier: tips[0], pays: [...new Set(l.map(r => r.pays))], ok: tips.every(t => /\ncontinent : /.test(t)), etiq: c.querySelectorAll('.sk-bulle-txt').length }; });
  A(tipD.ok && tipD.pays.includes(tipD.premier.split('\n')[0]) && tipD.etiq === 0, 'bulles par pays : infobulle « pays » puis « continent : … », sans noms écrits au-delà de 40 bulles → ' + JSON.stringify(tipD.premier));
  // Sélecteur « continent » (jeu D) : choix multiple, filtre KPI, tuiles et tableau ; portée limitée à des tuiles / KPI choisis
  const selD = p.locator('#selecteurs details.sel').first();
  A(await selD.locator('.sel-nom').textContent() === 'continent › pays' && /Toutes/.test(await selD.locator('.sel-val').textContent()), 'jeu D : sélecteur hiérarchique « continent › pays » présent, toutes les valeurs');
  await selD.locator('summary').click(); await selD.locator('.sel-v').first().waitFor();
  const valsD = await selD.locator('.sel-v span').allTextContents();
  await selD.locator('[data-v="Europe"]').check(); await selD.locator('[data-v="Asie"]').check();
  const fD = await p.evaluate(() => { const L = window.Demo.courant().lignes, eu = new Set(L.filter(r => r.continent === 'Europe' || r.continent === 'Asie').map(r => r.iso3));
    return { ouvert: document.querySelector('#selecteurs details.sel').open, val: document.querySelector('#selecteurs .sel-val').textContent, kpi: document.querySelector('#kpis .sk-kpi-val').textContent, attendu: String(eu.size),
      notes: document.querySelectorAll('#grille .tuile-filtre').length, n: document.querySelectorAll('#grille .carte').length, resume: document.getElementById('resume').textContent,
      zones: document.querySelectorAll('#grille .carte:first-child path.sk-zone-ok').length }; });
  A(valsD.length === 5 && fD.ouvert && /Asie, Europe|Europe, Asie/.test(fD.val) && fD.kpi === fD.attendu && fD.notes === fD.n && /lignes retenues sur/.test(fD.resume) && fD.zones === +fD.attendu,
    'sélecteur : Europe + Asie cochés (fenêtre restée ouverte) → KPI « pays » = ' + fD.kpi + ', carte réduite à ces pays, rappel 🔎 sur chaque tuile → ' + JSON.stringify(fD));
  // Carte cadrée sur la sélection : Amériques seules → les zones retenues occupent le dessin (Aléoutiennes, Groenland… n'étirent rien)
  await selD.locator('[data-v="Europe"]').uncheck(); await selD.locator('[data-v="Asie"]').uncheck(); await selD.locator('[data-v="Amériques"]').check();
  const cadre = async n => p.evaluate(n => { const svg = document.querySelectorAll('#grille .carte')[n].querySelector('svg.sk-carte'), vb = svg.viewBox.baseVal;
    const bb = [...svg.querySelectorAll(n === 0 ? 'path.sk-zone-ok' : 'circle')].map(e => e.getBBox()).reduce((a, b) => ({ x0: Math.min(a.x0, b.x), y0: Math.min(a.y0, b.y), x1: Math.max(a.x1, b.x + b.width), y1: Math.max(a.y1, b.y + b.height) }), { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 });
    return { l: +((Math.min(bb.x1, vb.width) - Math.max(bb.x0, 0)) / vb.width).toFixed(2), h: +((Math.min(bb.y1, vb.height) - Math.max(bb.y0, 0)) / vb.height).toFixed(2) }; }, n);
  const cAm = await cadre(0), pAm = await cadre(5);
  const seules = await p.evaluate(() => { const c = document.querySelector('#grille .carte'), L = window.Demo.courant().lignes.filter(r => r.continent === 'Amériques');
    return { ok: c.querySelectorAll('path.sk-zone-ok').length, autres: c.querySelectorAll('path.sk-zone:not(.sk-zone-ok)').length, sans: !!c.querySelector('.sk-sans'), attendu: new Set(L.map(r => r.iso3)).size }; });
  A(seules.autres === 0 && !seules.sans && seules.ok >= seules.attendu, 'carte filtrée : seulement les pays du continent (aucun autre pays en gris, pas de « sans donnée ») → ' + JSON.stringify(seules));
  A(cAm.h >= 0.85 && pAm.h >= 0.85 && cAm.l >= 0.4 && pAm.l >= 0.4,   // Amériques : plus hautes que larges → toute la hauteur
    'cartes filtrées (Amériques) : cadrées sur la sélection, zones et capitales (cadrage « fond » remplacé) → ' + JSON.stringify({ zones: cAm, capitales: pAm }));
  await selD.locator('[data-v="Amériques"]').uncheck(); await selD.locator('[data-v="Europe"]').check(); await selD.locator('[data-v="Asie"]').check();
  await selD.locator('input[value="choix"]').check();
  await selD.locator('[data-cible="kpi:0"]').uncheck(); await selD.locator('[data-cible="tuile:0"]').uncheck();
  const pD = await p.evaluate(() => ({ kpi: document.querySelector('#kpis .sk-kpi-val').textContent, hors0: window.Demo.courant().tuiles[0].horsSelecteurs, horsK: window.Demo.courant().kpis[0].horsSelecteurs,
    note0: !!document.querySelector('#grille .carte:first-child .tuile-filtre'), note1: !!document.querySelector('#grille .carte:nth-child(2) .tuile-filtre'),
    zones: document.querySelectorAll('#grille .carte:first-child path.sk-zone-ok').length, total: new Set(window.Demo.courant().lignes.map(r => r.iso3)).size }));
  A(pD.kpi === String(pD.total) && JSON.stringify(pD.hors0) === '["continent › pays"]' && JSON.stringify(pD.horsK) === '["continent › pays"]' && !pD.note0 && pD.note1 && pD.zones === pD.total,
    'portée « tuiles et KPI choisis » : 1ᵉʳ KPI et 1ʳᵉ tuile décochés → tous les pays, les autres restent filtrés → ' + JSON.stringify(pD));
  await p.keyboard.press('Escape');
  A(await p.evaluate(() => !document.querySelector('#selecteurs details[open]') && document.activeElement.matches('#selecteurs summary')), 'Échap : sélecteur fermé, focus sur son titre');
  await p.click('#tTableau');
  A(/lignes retenues sur/.test(await p.textContent('#resume')) && await p.evaluate(() => /^[\d\s\u202f]+ lignes/.test(document.querySelector('#tableau .tab-info').textContent) && !document.querySelector('#tableau .tab-info').textContent.startsWith(String(window.Demo.courant().lignes.length))),
    'tableau : filtré par les sélecteurs');
  await p.click('#tGraphes');
  await p.reload(); await p.waitForSelector('#grille .carte'); await p.selectOption('#selJeu', 'D');
  const rD = await p.evaluate(() => ({ s: window.Demo.courant().selecteurs, hors: window.Demo.courant().tuiles[0].horsSelecteurs }));
  A(rD.s[0].chemins.length === 2 && rD.s[0].portee === 'choix' && rD.hors[0] === 'continent › pays', 'sélecteur gardé après rechargement (valeurs, portée, tuiles choisies)');
  await p.locator('#selecteurs details.sel summary').first().click();
  await p.locator('#selecteurs input[value="page"]').check();
  await p.click('#selecteurs [data-sel-effacer]');
  const eD = await p.evaluate(() => ({ s: window.Demo.courant().selecteurs[0], hors: window.Demo.courant().tuiles.some(t => t.horsSelecteurs) || window.Demo.courant().kpis.some(k => k.horsSelecteurs), resume: document.getElementById('resume').textContent }));
  A(!eD.s.chemins.length && !eD.s.portee && !eD.hors && !/retenues/.test(eD.resume), '« toute la page » puis « Tout effacer » : plus aucun filtre');
  // Arbre continent › pays : déplier l'Europe, la cocher (tous ses pays), décocher la France (→ les autres pays d'Europe), ajouter le Brésil
  const selH = p.locator('#selecteurs details.sel').first();
  await selH.locator('[data-pli=\'Europe\']').click();
  const fr = selH.locator('input[data-chemin=\'["Europe","France"]\']');
  const deplie = { aria: await selH.locator('[data-pli=\'Europe\']').getAttribute('aria-expanded'), fr: await fr.count() };
  await selH.locator('[data-v="Europe"]').first().check();
  const h1 = await p.evaluate(() => ({ ch: window.Demo.courant().selecteurs[0].chemins, frCoche: document.querySelector('#selecteurs input[data-chemin=\'["Europe","France"]\']').checked, kpi: document.querySelector('#kpis .sk-kpi-val').textContent }));
  await selH.locator('input[data-chemin=\'["Europe","France"]\']').uncheck();
  await selH.locator('[data-pli=\'Amériques\']').click();
  await selH.locator('input[data-chemin=\'["Amériques","Brésil"]\']').check();
  const h2 = await p.evaluate(() => { const L = window.Demo.courant().lignes, eu = new Set(L.filter(r => r.continent === 'Europe').map(r => r.iso3)), s = window.Demo.courant().selecteurs[0];
    const eur = document.querySelector('#selecteurs input[data-chemin=\'["Europe"]\']');
    return { n: s.chemins.length, eu: eu.size, france: s.chemins.some(c => c[1] === 'France'), europe: s.chemins.some(c => c.length === 1), bresil: s.chemins.some(c => c[1] === 'Brésil'),
      mixte: eur.indeterminate && !eur.checked, kpi: document.querySelector('#kpis .sk-kpi-val').textContent, val: document.querySelector('#selecteurs .sel-val').textContent,
      zones: document.querySelectorAll('#grille .carte:first-child path.sk-zone-ok').length }; });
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
    return { feuilles: wb.SheetNames, resume: conf[0].resume, memeJson: JSON.stringify(JSON.parse(conf[0].json)) === JSON.stringify(s), titre: h[0][0], entetes: h[1],
      n: h.length - 2, pays: new Set(window.Demo.courant().lignes.map(r => r.iso3)).size, france: ligne('Europe', 'France'), belgique: ligne('Europe', 'Belgique'), bresil: ligne('Amériques', 'Brésil'),
      chili: ligne('Amériques', 'Chili'), reimport: JSON.stringify(re.selecteurs) === JSON.stringify(window.Demo.courant().selecteurs), donnees: re.lignes.length === window.Demo.courant().lignes.length };
  }, fs.readFileSync(fH).toString('base64'));
  A(JSON.stringify(xH.feuilles) === '["donnees","configuration","hierarchies"]' && xH.memeJson && /^continent › pays : Europe › Albanie, .*Amériques › Brésil/.test(xH.resume)
    && /^continent › pays — \d+ choix$/.test(xH.titre) && JSON.stringify(xH.entetes) === '["continent","pays","lignes","retenu"]' && xH.n === xH.pays
    && xH.france[3] === 'non' && xH.belgique[3] === 'oui' && xH.belgique[2] === 10 && xH.bresil[3] === 'oui' && xH.chili[3] === 'non' && xH.reimport && xH.donnees,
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
  A(await p.evaluate(() => window.Demo.courant().selecteurs.length === 2 && document.querySelector('#selecteurs details[data-i="1"]').open && document.activeElement.classList.contains('sel-cherche')), 'ajout d’un sélecteur : ouvert, recherche sous le focus');
  await p.keyboard.type('élev');
  A(await p.evaluate(() => [...document.querySelectorAll('#selecteurs details[data-i="1"] .sel-v')].filter(l => !l.hidden).map(l => l.textContent.trim().split(/\s/)[0]).join() === 'eleve'), 'recherche dans les valeurs, sans tenir compte des accents (« élev » → eleve)');
  await p.click('#selecteurs details[data-i="1"] [data-sel-retirer]');
  A(await p.evaluate(() => window.Demo.courant().selecteurs.length === 1 && /retiré/.test(document.getElementById('message').textContent)), 'retrait d’un sélecteur, avec « Annuler »');
  // Créer une hiérarchie : « 🌳 Créer une hiérarchie… », une colonne par niveau, ordre, avertissements, puis « Créer »
  await p.selectOption('#selAjout', '__hier');
  const hv0 = await p.evaluate(() => ({ open: document.getElementById('dlgHier').open, foc: document.activeElement.matches('#hierNiveaux select'), bloque: document.getElementById('hierOk').disabled }));
  await p.selectOption('#hierNiveaux select[data-k="0"]', 'pays'); await p.selectOption('#hierNiveaux select[data-k="1"]', 'niveau_revenu');
  const hvAvert = await p.textContent('#hierEtat');
  await p.click('#hierPlus'); await p.selectOption('#hierNiveaux select[data-k="2"]', 'continent'); await p.click('#hierTrier');
  const hvOrdre = await p.evaluate(() => [...document.querySelectorAll('#hierNiveaux select')].map(e => e.value));
  await p.click('#hierOk');
  const hv1 = await p.evaluate(() => { const s = window.Demo.courant().selecteurs, d = document.querySelector('#selecteurs details[data-i="1"]');
    return { niv: s[1].niveaux, n: s.length, open: !!(d && d.open), nom: d.querySelector('.sel-nom').textContent, top: [...d.querySelectorAll('.sel-v span')].map(e => e.textContent), dlg: document.getElementById('dlgHier').open }; });
  A(hv0.open && hv0.foc && hv0.bloque && /« niveau_revenu » \(3 valeurs\) est moins détaillé que « pays »/.test(hvAvert) && JSON.stringify(hvOrdre) === '["niveau_revenu","continent","pays"]'
    && JSON.stringify(hv1.niv) === JSON.stringify(hvOrdre) && hv1.n === 2 && hv1.open && !hv1.dlg && hv1.nom === 'niveau_revenu › continent › pays' && JSON.stringify(hv1.top) === '["eleve","faible","intermediaire"]',
    'créer une hiérarchie : niveaux choisis, avertissement d’ordre, « Trier », sélecteur créé et ouvert → ' + JSON.stringify({ hv0, hvAvert, hvOrdre, hv1 }));
  // Modifier les niveaux : retirer « pays » du 1ᵉʳ sélecteur (continent › pays) → sélecteur simple « continent », choix des continents gardés
  await p.keyboard.press('Escape');
  const s0 = p.locator('#selecteurs details[data-i="0"]'); await s0.locator('summary').click();
  await s0.locator('[data-v="Europe"]').first().check();
  await s0.locator('[data-pli=\'Asie\']').click(); await s0.locator('input[data-chemin=\'["Asie","Japon"]\']').check();
  await s0.locator('[data-sel-niveaux]').click();
  const hvDouble = await p.textContent('#hierOk');
  await p.click('#hierNiveaux [data-suppr="1"]'); await p.click('#hierOk');
  const hv2 = await p.evaluate(() => ({ s: window.Demo.courant().selecteurs[0], nom: document.querySelector('#selecteurs details[data-i="0"] .sel-nom').textContent }));
  A(hvDouble === 'Appliquer' && JSON.stringify(hv2.s) === '{"champ":"continent","valeurs":["Europe"]}' && hv2.nom === 'continent',
    'modifier les niveaux : continent › pays → continent (Europe gardée, Japon retiré avec le niveau pays) → ' + JSON.stringify(hv2));
  await p.keyboard.press('Escape');
  await p.click('#btnOrigine').catch(() => {});
  // Infobulle au formulaire : lignes reprises du JSON, ajout d'une mesure → JSON, infobulle de la carte, retrait → JSON sans elle
  await p.click('#grille [data-modifier="0"]'); await p.click('#tApparence');
  const ib0 = await p.evaluate(() => [...document.querySelectorAll('#fInfo .info-ligne')].map(l => [l.querySelector('[data-i="type"]').value, l.querySelector('[data-i="champ"]').value, l.querySelector('[data-i="libelle"]').value]));
  await p.click('#fInfo [data-info-ajout]');
  const li = p.locator('#fInfo .info-ligne').last();
  await li.locator('[data-i="type"]').selectOption('part');
  const partVisible = await li.locator('[data-i="valeur"]').isVisible();
  const refusPart = await p.textContent('#jsonEtat');
  await li.locator('[data-i="champ"]').selectOption('continent'); await li.locator('[data-i="valeur"]').fill('Europe');
  const ib1 = JSON.parse(await p.inputValue('#fJson')).infobulle;
  await p.click('#fValider'); await p.waitForTimeout(150);
  const tipBEL = await p.$eval('#grille .carte:first-child path.sk-zone-ok[data-sk-cle="BEL"]', e => e.getAttribute('data-sk-tip'));
  await p.click('#grille [data-modifier="0"]'); await p.click('#tApparence');
  await p.click('#fInfo .info-ligne:last-child [data-info-suppr]'); await p.click('#fInfo .info-ligne:last-child [data-info-suppr]');
  const ib2 = JSON.parse(await p.inputValue('#fJson'));
  await p.click('#fValider'); await p.waitForTimeout(150);
  A(JSON.stringify(ib0) === '[["moyenne","pib_hab","PIB / hab. moyen : {n} €"]]' && partVisible && /Infobulle, ligne 2/.test(refusPart)
    && ib1.length === 2 && ib1[1].type === 'part' && ib1[1].valeur === 'Europe' && /Part de « Europe » : \{n\} %/.test(ib1[1].libelle)
    && /PIB \/ hab\. moyen : [\d\s\u202f]+ €\nPart de « Europe » : 100 %/.test(tipBEL) && !('infobulle' in ib2) && /Espérance/.test(ib2.titre),
  'infobulle au formulaire : reprise du JSON, ajout d’une part (valeur exigée, libellé automatique), infobulle de la carte, retrait de toutes les lignes → '
    + JSON.stringify({ ib0, refusPart, ib1, tipBEL, ib2: ib2.infobulle }));
  // KPI : même éditeur
  await p.click('#kpis [data-modifier-kpi="2"]'); await p.click('#kInfo [data-info-ajout]');
  await p.locator('#kInfo .info-ligne').last().locator('[data-i="champ"]').selectOption('pib_hab');
  const kj = JSON.parse(await p.inputValue('#fJson'));
  await p.click('#fValider'); await p.waitForTimeout(150);
  A(kj.infobulle && kj.infobulle[0].type === 'moyenne' && kj.infobulle[0].champ === 'pib_hab' && kj.infobulle[0].libelle === 'Moyenne de pib_hab : {n}'
    && /^Moyenne de pib_hab : [\d\s\u202f]+,\d$/.test(await p.$eval('#kpis .sk-kpi:nth-child(3)', e => e.getAttribute('data-sk-tip') || '')),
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
  const hC = await p.evaluate(() => { const L = window.Demo.courant().lignes; return { attendu: L.filter(r => r.province === 'Hainaut').length, resume: document.getElementById('resume').textContent,
    villes: [...new Set(L.filter(r => r.province === 'Hainaut').map(r => r.commune))].sort(), val: document.querySelector('#selecteurs .sel-val').textContent }; });
  A(nomC === 'region › province › commune' && JSON.stringify(villesH.slice().sort()) === JSON.stringify(hC.villes) && hC.resume.startsWith(hC.attendu + ' lignes retenues') && hC.val === 'Hainaut',
    'jeu C : arbre région › province › commune, Hainaut coché → ses villes seules → ' + JSON.stringify({ nomC, villesH, hC }));
  await p.click('#selecteurs [data-sel-effacer]'); await p.keyboard.press('Escape');
  // Formulaire : champs propres aux nouveaux types
  const fo = await p.evaluate(() => {
    const vis = id => !document.getElementById(id).closest('label').hidden, r = {};
    const ch = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
    ch('fType', 'heatmap'); r.heat = { serie: vis('fSerie'), lbl: document.getElementById('lblSerie').textContent, x: vis('fX') };
    ch('fType', 'bulles'); r.bul = { x: vis('fX'), taille: vis('fTaille'), mesure: vis('fMesure'), dim: document.getElementById('lblDim').textContent };
    ch('fTaille', 'population'); r.bulLigne = { mesure: vis('fMesure'), dim: document.getElementById('lblDim').textContent }; ch('fTaille', '');
    ch('fType', 'carte'); r.carte = { fond: vis('fFond'), cle: vis('fCleFond'), lat: vis('fLat') };
    ch('fFond', 'belgique'); r.cles = [...document.getElementById('fCleFond').options].map(o => o.value);
    ch('fCleFond', ''); r.points = { lat: vis('fLat'), latVal: document.getElementById('fLat').value, lonVal: document.getElementById('fLon').value, dim: document.getElementById('lblDim').textContent };
    ch('fType', 'barres'); r.barres = { taille: vis('fTaille'), fond: vis('fFond'), serie: document.getElementById('lblSerie').textContent };
    return r;
  });
  A(fo.heat.serie && fo.heat.lbl === 'Colonnes' && !fo.heat.x && fo.bul.x && fo.bul.taille && fo.bul.mesure && fo.bul.dim === 'Une bulle par'
    && !fo.bulLigne.mesure && fo.bulLigne.dim === 'Couleur des bulles' && fo.carte.fond && fo.carte.cle && !fo.carte.lat
    && fo.cles.join() === 'region,province,' && fo.points.lat && fo.points.latVal === 'lat' && fo.points.lonVal === 'lon' && fo.points.dim === 'Un point par'
    && !fo.barres.taille && !fo.barres.fond && fo.barres.serie === 'Série',
  'formulaire : « Colonnes » (heatmap), taille des bulles (sans mesure par ligne), fond de carte, liaison aux zones ou latitude / longitude détectées → ' + JSON.stringify(fo));
  // Formulaire : série pour « barres + ligne » (toutes les valeurs) et « barres » (barres par série, « Non renseigné » si vides)
  const pf = await (await b.newContext({ viewport: { width: 1280, height: 900 } })).newPage();   // page neuve : aucune fenêtre héritée
  await pf.goto(p.url()); await pf.waitForSelector('#grille .carte');
  await pf.selectOption('#selJeu', 'C'); await pf.waitForFunction(() => /744 lignes/.test(document.getElementById('resume').textContent));
  await pf.click('#btnAjout'); await pf.selectOption('#fType', 'combine');
  const serieCombine = await pf.isVisible('#fSerie');
  await pf.selectOption('#fDim', 'mois'); await pf.selectOption('#fSerie', 'region');
  const jC = JSON.parse(await pf.inputValue('#fJson'));
  await pf.selectOption('#fType', 'barres'); await pf.selectOption('#fDim', 'commune'); await pf.selectOption('#fSerie', 'region');
  const jB = JSON.parse(await pf.inputValue('#fJson'));
  await pf.click('#fAnnuler');
  await pf.context().close();
  A(serieCombine && jC.type === 'combine' && jC.series && Object.keys(jC.series.valeurs).sort().join() === 'Bruxelles,Flandre,Wallonie' && !jC.series.autres
    && jB.type === 'barres' && jB.series && Object.keys(jB.series.valeurs).length === 3,
    'formulaire : série proposée pour « barres + ligne » et « barres » (toutes les valeurs de la colonne) → ' + JSON.stringify({ serieCombine, jC, jB }));
  // Cas limites des graphiques à axes
  const ax = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d); const r = {};
    const L = [{ m: '1', v: 3 }, { m: '2', v: '' }, { m: '3', v: 5 }, { m: '4', v: -2 }];
    StatsKit.bloc(d, L, { type: 'lignes', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'moyenne', champ: 'v' } });
    r.morceaux = (d.querySelector('.sk-axes path[fill="none"]').getAttribute('d').match(/M/g) || []).length;   // trou au mois 2 : 2 tronçons
    r.zeroLignes = d.querySelectorAll('.sk-axe-zero').length;
    StatsKit.bloc(d, L.map(x => ({ ...x, s: 'a' })), { type: 'aires', titre: 't', dimension: { champ: 'm' }, series: { champ: 's', valeurs: { a: {} } }, mesure: { type: 'moyenne', champ: 'v' } });
    r.airesMoy = (d.querySelector('.sk-erreur') || {}).textContent || '';
    StatsKit.bloc(d, Array.from({ length: 5000 }, (_, i) => ({ x: i % 97, y: i % 13 })), { type: 'nuage', titre: 't', x: { champ: 'x' }, y: { champ: 'y' } });
    r.points = d.querySelectorAll('.sk-axes circle').length; r.note = (d.querySelector('.sk-note') || {}).textContent || '';
    StatsKit.bloc(d, L, { type: 'combine', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, mesureLigne: { type: 'compte' } });
    r.barresNeg = [...d.querySelectorAll('.sk-axes rect[rx]')].filter(b => /negatif/.test(b.getAttribute('fill'))).length;
    d.remove(); return r;
  });
  // Échelles : graduations rondes (1 / 2 / 2,5 / 5 × 10ⁿ), zéro inclus pour barres et aires, pas pour des lignes loin de zéro, négatifs couverts
  const ech = await p.evaluate(() => {
    const d = document.createElement('div'); d.style.width = '500px'; document.body.appendChild(d);
    const graduations = () => [...d.querySelectorAll('.sk-axes text.sk-axe-txt[text-anchor="end"]')].map(t => Number(t.textContent.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')));
    const r = {};
    const L = (vals) => vals.map((v, i) => ({ m: String(i + 1).padStart(2, '0'), v }));
    StatsKit.bloc(d, L([120, 1698, 917]), { type: 'aires', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, adaptatif: false });
    r.aires = graduations();
    StatsKit.bloc(d, L([11.2, 12.9, 14.6]), { type: 'lignes', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' } });
    r.lignes = graduations();
    StatsKit.bloc(d, L([-260, 340, 15]), { type: 'combine', titre: 't', dimension: { champ: 'm' }, mesure: { type: 'somme', champ: 'v' }, mesureLigne: { type: 'compte' } });
    r.combine = graduations();
    d.remove(); return r;
  });
  const rond = l => l.length >= 3 && l.every((v, i) => !i || Math.abs((v - l[i - 1]) - (l[1] - l[0])) < 1e-9) && /^(1|2|2\.5|5)$/.test(String((l[1] - l[0]) / Math.pow(10, Math.floor(Math.log10(l[1] - l[0])))));
  A(rond(ech.aires) && ech.aires[0] === 0 && ech.aires[ech.aires.length - 1] >= 1698, 'échelle des aires : graduations rondes depuis 0, jusqu’au-delà du maximum → ' + ech.aires.join(' '));
  A(rond(ech.lignes) && ech.lignes[0] > 0 && ech.lignes[0] <= 11.2 && ech.lignes[ech.lignes.length - 1] >= 14.6, 'échelle des lignes : resserrée sur les valeurs (pas forcée à 0) → ' + ech.lignes.join(' '));
  A(rond(ech.combine) && ech.combine[0] <= -260 && ech.combine.includes(0) && ech.combine[ech.combine.length - 1] >= 340, 'échelle des barres + ligne : couvre −260 … 340 et passe par 0 → ' + ech.combine.join(' '));
  A(ax.morceaux === 2 && ax.zeroLignes === 1, 'lignes : valeur absente = trou dans la courbe (2 tronçons), axe zéro tracé (valeur négative)');
  A(/incompatible/.test(ax.airesMoy), 'aires empilées d’une moyenne → message (les couches s’additionnent)');
  A(ax.points === 4000 && /4\D?000 points sur 5\D?000/.test(ax.note), 'nuage de 5 000 lignes : échantillon régulier de 4 000 points, signalé → ' + ax.note);
  A(ax.barresNeg === 1, 'barres + ligne : barre négative sous l’axe zéro, dans la couleur des négatifs');
  // Formulaire : nuage (axes x / y) et barres + ligne (mesure de la ligne)
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'nuage');
  const vis = await p.evaluate(() => ({ x: !document.getElementById('fX').closest('label').hidden, mes: !document.getElementById('fMesure').closest('label').hidden, dim: document.getElementById('lblDim').textContent }));
  await p.click('#tDonnees'); await p.selectOption('#fX', 'revenu_median'); await p.selectOption('#fY', 'chomage_pct'); await p.selectOption('#fDim', 'region'); await p.click('#fValider');
  const tn = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(vis.x && !vis.mes && vis.dim === 'Couleur des points' && tn.type === 'nuage' && tn.x.champ === 'revenu_median' && tn.y.champ === 'chomage_pct' && tn.dimension.champ === 'region',
    'formulaire « Nuage » : axes x / y, couleur des points, sans mesure → ' + JSON.stringify({ x: tn.x, y: tn.y }));
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'combine'); await p.selectOption('#fDim', 'mois');
  await p.click('#tDonnees'); await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'deces'); await p.selectOption('#fMesureL', 'moyenne'); await p.selectOption('#fChampL', 'chomage_pct'); await p.click('#fValider');
  const tc = await p.evaluate(() => { const l = window.Demo.courant().tuiles; const c = document.querySelectorAll('#grille .carte'); return { t: l[l.length - 1], svg: !!c[c.length - 1].querySelector('.sk-axe-droit') }; });
  A(tc.t.type === 'combine' && tc.t.mesure.champ === 'deces' && tc.t.mesureLigne.type === 'moyenne' && tc.t.mesureLigne.champ === 'chomage_pct' && tc.t.large && tc.svg,
    'formulaire « Barres + ligne » : barres = somme des décès, ligne = chômage moyen (axe de droite)');
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'aires'); await p.selectOption('#fSerie', 'region'); await p.selectOption('#fMesure', 'moyenne'); await p.selectOption('#fChamp', 'chomage_pct'); await p.click('#fValider');
  A(await p.evaluate(() => /Aires empilées/.test(document.getElementById('dlgErreur').textContent)), 'formulaire : aires empilées d’une moyenne refusées');
  await p.click('#fAnnuler');
  const vNu = await p.evaluate(() => [DemoSpec.erreurs({ type: 'nuage', x: { champ: 'a' } }), DemoSpec.erreurs({ type: 'combine', dimension: { champ: 'm' } })]);
  A(vNu[0].some(e => /axe y/.test(e)) && vNu[1].some(e => /mesure de la ligne/.test(e)), 'validation JSON : nuage sans axe y, barres + ligne sans mesure de ligne → erreurs');
  // Détail au clic d'une période : la valeur de la période répartie (même mesure que la tuile), pas un nombre de lignes
  await p.click('#grille [data-modifier="1"]'); await p.click('#tDetail'); await p.selectOption('#fDetail', 'commune'); await p.click('#fValider');
  const det = await p.evaluate(() => window.Demo.courant().tuiles[1].detail);
  await p.click('#grille .carte:nth-child(2) .sk-ligne.sk-clic >> nth=14');   // 2026-03
  const rep = await p.evaluate(() => { const c = document.querySelectorAll('#grille .carte')[1], bloc = window.Demo.courant().tuiles[1];
    const vals = [...c.querySelectorAll('.sk-detail .sk-ligne .sk-val')].map(v => Number(v.textContent.replace(/[\s\u202f\u00a0]/g, '').replace('−', '-')));
    const mois = c.querySelector('.sk-ligne.sk-actif .sk-lbl').textContent, attendu = Number(c.querySelector('.sk-ligne.sk-actif .sk-val').textContent.replace(/[\s\u202f\u00a0]/g, ''));
    return { mois, attendu, vals, somme: vals.reduce((a, b) => a + b, 0), titre: bloc.titre };
  });
  A(det.type === 'barres' && det.mesure.type === 'somme' && det.mesure.champ === 'solde_naturel',
    'formulaire : détail « par commune » = même mesure que la tuile (somme du solde naturel), en barres (la colonne a des négatifs) → ' + JSON.stringify({ type: det.type, mesure: det.mesure }));
  A(rep.vals.length === 13 && rep.somme === rep.attendu && !rep.vals.every(v => v === 1),
    'clic sur ' + rep.mois + ' : détail par commune (12 premières + « Autres ») = solde de la période réparti (' + rep.vals.join(' ') + ' ; somme ' + rep.somme + ' = ' + rep.attendu + ')');
  // Choix du graphique du détail : treemap refusé (solde négatif), lignes accepté ; « Automatique » réaffiché pour un type automatique
  await p.click('#grille [data-modifier="1"]');
  const autoAff = await p.evaluate(() => document.getElementById('fDetailType').value);
  await p.click('#tDetail'); await p.selectOption('#fDetailType', 'treemap'); await p.click('#fValider');
  const refusTm = await p.evaluate(() => ({ err: document.getElementById('dlgErreur').textContent, ouvert: document.getElementById('dlgTuile').open }));
  await p.click('#tDetail'); await p.selectOption('#fDetailType', 'lignes'); await p.click('#fValider');
  const dLig = await p.evaluate(() => window.Demo.courant().tuiles[1].detail);
  await p.click('#grille .carte:nth-child(2) .sk-ligne.sk-clic >> nth=3');
  const dlRendu = await p.evaluate(() => !!document.querySelectorAll('#grille .carte')[1].querySelector('.sk-detail .sk-axes path'));
  A(autoAff === 'auto' && refusTm.ouvert && /négatives/.test(refusTm.err) && dLig.type === 'lignes' && dLig.mesure.champ === 'solde_naturel' && dlRendu,
    'graphique du détail au choix : « Automatique » affiché, treemap refusé (valeurs négatives), lignes enregistré et dessiné → ' + refusTm.err.slice(0, 70));
  // « Automatique » d'après les données : mois → lignes ; 3 régions (comptage) → anneau ; 12 provinces → treemap ; colonne numérique (comptage) → histogramme
  const autoTypes = [];
  for (const [dim, det, mes, champ] of [['commune', 'mois', 'compte', ''], ['mois', 'region', 'compte', ''], ['region', 'province', 'somme', 'naissances'], ['region', 'revenu_median', 'compte', '']]) {
    await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres'); await p.selectOption('#fDim', dim); await p.selectOption('#fMesure', mes);
    if (champ) await p.click('#tDonnees'); await p.selectOption('#fChamp', champ);
    await p.click('#tDetail'); await p.selectOption('#fDetail', det); await p.click('#fValider');
    autoTypes.push(det + '→' + await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1].detail.type; }));
  }
  A(autoTypes.join(' ') === 'mois→lignes region→donut province→treemap revenu_median→histogramme',
    'graphique du détail automatique d’après les données : dates → lignes, ≤ 5 valeurs → anneau, ≤ 25 → treemap, colonne numérique → histogramme → ' + autoTypes.join(' '));
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.splice(c.tuiles.length - 4, 4); window.Demo.choisir(c); });
  // Sous-titre, top N, filtre (Données) ; couleur unique, format, largeur (Apparence)
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres'); await p.selectOption('#fDim', 'commune');
  await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'naissances');
  await p.fill('#fTitre', 'Naissances flamandes'); await p.fill('#fSousTitre', 'Top 5 des communes'); await p.fill('#fTop', '5');
  const filtreCache = await p.evaluate(() => document.getElementById('fFiltreVal').closest('label').hidden);
  await p.selectOption('#fFiltreChamp', 'region'); await p.selectOption('#fFiltreVal', 'Flandre');
  await p.click('#tApparence'); await p.selectOption('#fCouleurMode', 'unique'); await p.fill('#fCouleur', '#c62828');
  await p.selectOption('#fFormat', 'entier'); await p.selectOption('#fLarge', 'pleine'); await p.click('#fValider');
  const ap = await p.evaluate(() => { const l = window.Demo.courant().tuiles, t = l[l.length - 1], c = [...document.querySelectorAll('#grille .carte')].pop();
    return { t, large: c.classList.contains('large'), st: (c.querySelector('.sk-sous-titre, .sk-soustitre, .sk-st') || {}).textContent || c.textContent,
      lignes: [...c.querySelectorAll('.sk-ligne')].map(e => e.textContent), coul: getComputedStyle(c.querySelector('.sk-barre')).backgroundColor }; });
  A(filtreCache && ap.t.sousTitre === 'Top 5 des communes' && ap.t.dimension.top === 5 && ap.t.dimension.autres === 'Autres' && ap.t.filtre.champ === 'region' && ap.t.filtre.valeur === 'Flandre'
    && ap.t.couleur === '#c62828' && ap.t.format === 'entier' && ap.t.large === true,
    'formulaire : sous-titre, top 5, filtre region = Flandre, couleur unique, format entier, pleine largeur → JSON ' + JSON.stringify(ap.t).slice(0, 160));
  A(ap.large && /Top 5 des communes/.test(ap.st) && ap.lignes.length === 6 && /Autres/.test(ap.lignes[5]) && !ap.lignes.some(l => /Liège|Bruxelles|Namur/.test(l)) && ap.coul === 'rgb(198, 40, 40)',
    'tuile dessinée : pleine largeur, sous-titre, 5 communes flamandes + « Autres », en rouge → ' + ap.lignes.length + ' lignes, ' + ap.coul);
  const kAp = await p.evaluate(() => window.Demo.courant().tuiles.length - 1);
  await p.click('#grille [data-modifier="' + kAp + '"]');
  const reAp = await p.evaluate(() => ['fSousTitre', 'fTop', 'fFiltreChamp', 'fFiltreVal', 'fCouleurMode', 'fCouleur', 'fFormat', 'fLarge'].map(id => document.getElementById(id).value).join('|'));
  await p.click('#tDonnees'); await p.fill('#fTop', ''); await p.click('#tApparence'); await p.selectOption('#fLarge', 'demi'); await p.selectOption('#fCouleurMode', ''); await p.click('#fValider');
  const ap2 = await p.evaluate(k => window.Demo.courant().tuiles[k], kAp);
  A(reAp === 'Top 5 des communes|5|region|Flandre|unique|#c62828|entier|pleine' && !ap2.dimension.top && !ap2.dimension.autres && !ap2.large && !ap2.couleur && ap2.filtre.valeur === 'Flandre',
    'relu au formulaire ; top vidé → toutes les valeurs, « Une colonne », couleur de la palette (filtre gardé) → ' + reAp);
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  // Couleur d'un KPI au formulaire
  await p.click('#kpis .sk-kpi:nth-child(1) [data-modifier-kpi]'); await p.selectOption('#kCouleurMode', 'unique'); await p.fill('#kCouleur', '#00897b'); await p.click('#fValider');
  A(await p.evaluate(() => window.Demo.courant().kpis[0].couleur === '#00897b' && /--sk-kpi:\s*#00897b/.test(document.querySelector('#kpis .sk-kpi').getAttribute('style') || '')), 'KPI : couleur choisie au formulaire');
  await p.click('#kpis .sk-kpi:nth-child(1) [data-modifier-kpi]'); await p.selectOption('#kCouleurMode', ''); await p.click('#fValider');
  A(await p.evaluate(() => !('couleur' in window.Demo.courant().kpis[0])), 'KPI : « Par défaut » retire la couleur');
  // Titre et mesure du détail au formulaire (onglet Détail au clic) : écrits dans le JSON, relus, gardés quand on ne change que le titre
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'barres'); await p.selectOption('#fDim', 'region');
  await p.selectOption('#fMesure', 'somme'); await p.selectOption('#fChamp', 'naissances');
  await p.click('#tDetail');
  const avantDet = await p.evaluate(() => ({ titre: document.getElementById('fDetTitre').closest('label').hidden, champ: document.getElementById('lblDetChamp').hidden }));
  await p.selectOption('#fDetail', 'commune'); await p.fill('#fDetTitre', 'Communes de la région'); await p.selectOption('#fDetMesure', 'moyenne');
  const champVu = await p.evaluate(() => !document.getElementById('lblDetChamp').hidden);
  await p.selectOption('#fDetChamp', 'chomage_pct'); await p.click('#fValider');
  const dTit = await p.evaluate(() => { const l = window.Demo.courant().tuiles; return l[l.length - 1]; });
  A(avantDet.titre && avantDet.champ && champVu && dTit.detail.titre === 'Communes de la région' && dTit.detail.mesure.type === 'moyenne' && dTit.detail.mesure.champ === 'chomage_pct'
    && dTit.detail.type === 'barres' && dTit.mesure.champ === 'naissances' && !('mesurePropre' in dTit.detail),
    'détail : titre et mesure propres (moyenne du chômage sous une somme de naissances), champs cachés sans colonne de détail → ' + JSON.stringify(dTit.detail));
  const kDet = await p.evaluate(() => window.Demo.courant().tuiles.length - 1);
  await p.click('#grille [data-modifier="' + kDet + '"]'); await p.click('#tDetail');
  const relDet = await p.evaluate(() => ({ t: document.getElementById('fDetTitre').value, m: document.getElementById('fDetMesure').value, c: document.getElementById('fDetChamp').value }));
  await p.fill('#fDetTitre', ''); await p.click('#fValider');
  const dTit2 = await p.evaluate(k => window.Demo.courant().tuiles[k].detail, kDet);
  A(relDet.t === 'Communes de la région' && relDet.m === 'moyenne' && relDet.c === 'chomage_pct' && dTit2.titre === 'par commune' && dTit2.mesure.type === 'moyenne',
    'détail relu au formulaire ; titre vidé → automatique (« par commune »), mesure propre gardée → ' + JSON.stringify(relDet));
  await p.click('#grille [data-modifier="' + kDet + '"]'); await p.click('#tDetail'); await p.selectOption('#fDetMesure', ''); await p.click('#fValider');
  const dTit3 = await p.evaluate(k => window.Demo.courant().tuiles[k].detail, kDet);
  A(dTit3.mesure && dTit3.mesure.type === 'somme' && dTit3.mesure.champ === 'naissances', '« Celle de la tuile » : le détail reprend la mesure de la tuile');
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles.pop(); window.Demo.choisir(c); });
  // Un détail hors de la liste (barres empilées du jeu A) garde son type quand on modifie la tuile au formulaire
  await p.selectOption('#selJeu', 'A');
  const kEmp = await p.evaluate(() => window.Demo.courant().tuiles.findIndex(t => t.detail && t.detail.type === 'barres-empilees'));
  await p.click('#grille [data-modifier="' + kEmp + '"]'); await p.click('#tDonnees'); await p.fill('#fTitre', 'Retitrée'); await p.click('#fValider');
  A(await p.evaluate(k => { const t = window.Demo.courant().tuiles[k]; return t.titre === 'Retitrée' && t.detail.type === 'barres-empilees' && !!t.detail.series; }, kEmp),
    'détail « barres empilées » (hors liste) gardé tel quel quand on retitre la tuile au formulaire');
  await p.selectOption('#selJeu', 'C');
  // StatsKit : un détail sans mesure propre reprend celle du bloc
  const her = await p.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d);
    const b = StatsKit.bloc(d, [{ g: 'a', c: 'x', v: 10 }, { g: 'a', c: 'y', v: 5 }, { g: 'b', c: 'x', v: 1 }],
      { type: 'barres', titre: 't', dimension: { champ: 'g' }, mesure: { type: 'somme', champ: 'v' }, detail: { type: 'treemap', dimension: { champ: 'c' } } });
    const s = b.ouvrirDetail('a'); const r = s.items.map(i => i.cle + ':' + i.valeur).join(' '); d.remove(); return r; });
  A(her === 'x:10 y:5', 'StatsKit : détail sans mesure propre = mesure du bloc (somme 10 / 5, pas 1 / 1) → ' + her);

  // ── Stabilisation ──
  await p.selectOption('#selJeu', 'B'); await p.waitForFunction(() => /460 lignes/.test(document.getElementById('resume').textContent));
  // JSON → Formulaire → JSON : réglages avancés (inconnus du formulaire) gardés ; sans retouche, JSON identique
  await p.click('#grille [data-modifier="0"]');
  const av = await p.evaluate(() => { const t = JSON.parse(document.getElementById('fJson').value);
    t.legende = false; t.couleurNegative = '#123456'; t.hauteur = 180; t.mesure.unite = '€'; t.reglageInconnu = { a: 1 }; return t; });
  await p.fill('#fJson', JSON.stringify(av, null, 2));
  await p.waitForFunction(() => /formulaire mis à jour/.test(document.getElementById('jsonEtat').textContent));
  await p.click('#tApparence'); await p.click('#tDonnees');   // navigation dans les onglets : rien ne change
  const rt = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  A(JSON.stringify(rt) === JSON.stringify(av), 'JSON → formulaire (synchro en direct) → JSON sans retouche : configuration identique (légende, hauteur, couleurNegative, unité, réglage inconnu, ratio du détail)');
  await p.click('#tDonnees'); await p.fill('#fTitre', 'CA (retitré)');
  const enDirect = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  A(enDirect.titre === 'CA (retitré)' && enDirect.hauteur === 180 && /à jour/.test(await p.textContent('#jsonEtat')),
    'saisie dans le formulaire : JSON réécrit aussitôt (titre), réglages avancés gardés');
  await p.click('#fValider');
  const sv = await p.evaluate(() => window.Demo.courant().tuiles[0]);
  A(sv.titre === 'CA (retitré)' && sv.legende === false && sv.couleurNegative === '#123456' && sv.hauteur === 180 && sv.mesure.unite === '€' && sv.reglageInconnu.a === 1 && sv.detail.ratio === 34,
    'titre changé au formulaire puis Enregistrer : tous les réglages avancés gardés → ' + JSON.stringify({ t: sv.titre, l: sv.legende, h: sv.hauteur, r: sv.detail && sv.detail.ratio }));
  // KPI « nombre de ménages » (compte, une fois par ménage) : le formulaire garde « une fois par »
  await p.click('#btnAjoutKpi');
  await p.fill('#fJson', JSON.stringify({ libelle: 'Clients', mesure: { type: 'compte', distinct: 'client' }, couleur: '#00897b', infobulle: [{ type: 'somme', champ: 'montant', libelle: 'CA : {n}' }] }));
  await p.waitForFunction(() => document.getElementById('kLibelle').value === 'Clients');
  await p.fill('#kLibelle', 'Clients (une fois)'); await p.click('#fValider');
  const kc = await p.evaluate(() => { const l = window.Demo.courant().kpis; return l[l.length - 1]; });
  A(kc.libelle === 'Clients (une fois)' && kc.mesure.type === 'compte' && kc.mesure.distinct === 'client' && kc.couleur === '#00897b' && kc.infobulle.length === 1,
    'KPI compte « une fois par client » modifié au formulaire : distinct, couleur et infobulle gardés → ' + JSON.stringify(kc));

  // Clavier et lecteurs d'écran : Importer atteignable, détail annoncé (aria-expanded), treemap cliquable exposé, un arrêt par part d'anneau
  const kb = await p.evaluate(() => {
    const imp = document.getElementById('btnImport'); imp.focus();
    const bar = document.querySelector('#grille .sk-ligne.sk-clic');
    return { imp: document.activeElement === imp && imp.tagName === 'BUTTON', exp: bar.getAttribute('aria-expanded'),
      ...(() => { const d = document.createElement('div'); document.body.appendChild(d);   // anneau cliquable (celui du jeu B a été changé en barres plus haut)
        StatsKit.bloc(d, [{ a: 'x' }, { a: 'y' }, { a: 'y' }], { type: 'donut', titre: 't', dimension: { champ: 'a' }, detail: { type: 'barres', dimension: { champ: 'a' } } });
        const r = { cercles: d.querySelectorAll('circle[tabindex]').length, cerclesCle: d.querySelectorAll('circle[data-sk-cle]').length, legende: d.querySelectorAll('.sk-leg-ligne[tabindex="0"]').length };
        d.remove(); return r; })() };
  });
  await p.focus('#grille .sk-ligne.sk-clic'); await p.keyboard.press('Enter');
  const kb2 = await p.evaluate(() => ({ exp: document.querySelector('#grille .sk-ligne.sk-actif').getAttribute('aria-expanded'), det: !!document.querySelector('#grille .sk-detail-tete') }));
  A(kb.imp && kb.exp === 'false' && kb2.exp === 'true' && kb2.det && kb.cercles === 0 && kb.cerclesCle === 2 && kb.legende === 2,
    'clavier : « Importer » est un bouton ; Entrée ouvre le détail, aria-expanded false → true ; anneau : un seul arrêt par part (légende) → ' + JSON.stringify(Object.assign(kb, { apres: kb2.exp })));
  A(await p.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d);
    StatsKit.bloc(d, [{ a: 'x' }, { a: 'y' }], { type: 'treemap', titre: 't', dimension: { champ: 'a' }, detail: { type: 'barres', dimension: { champ: 'a' } } });
    const r = d.querySelector('svg').getAttribute('role') === 'group' && d.querySelectorAll('g[role="button"]').length === 2; d.remove(); return r; }),
    'treemap cliquable : svg role="group" (boutons exposés aux lecteurs d’écran)');
  // Export sans KPI ni tuile puis réimport : rien ne réapparaît (pas de tuiles automatiques)
  await p.evaluate(() => { const c = window.Demo.courant(); c.kpis.length = 0; c.tuiles.length = 0; window.Demo.choisir(c); });
  const [dv] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fv = path.join(dir, 'vide.xlsx'); await dv.saveAs(fv);
  await p.setInputFiles('#fichier', fv); await p.waitForFunction(() => /importées/.test(document.getElementById('message').textContent));
  const vide = await etat();
  A(vide.cartes === 0 && vide.kpis === 0 && /460 lignes/.test(vide.resume) && /0 KPI, 0 tuile\)/.test(vide.msg),
    'export puis réimport sans KPI ni tuile : 0 KPI, 0 tuile (feuille « configuration » vide respectée) → ' + vide.msg);

  // Tactile : cibles d'au moins 44 px (lignes de barres : 32 px)
  {
    const ct = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const pt = await ct.newPage();
    await pt.goto(srv.url + '/demo/index.html'); await pt.waitForSelector('#grille .carte');
    const petits = await pt.evaluate(() => [...document.querySelectorAll('button, select, [role="button"]')].filter(e => { const r = e.getBoundingClientRect();
      // Zones d'une carte et bulles : leur taille EST la donnée (exception « essentielle » de WCAG 2.5.8), la liste reste au clavier.
      if (!r.width || e.matches('.sk-zone, circle')) return false; const ligne = e.matches('.sk-ligne, .sk-pyr-ligne, .sk-leg-ligne, .sk-case'); return ligne ? r.height < 32 : (r.width < 44 || r.height < 44); })
      .map(e => (e.id || e.className) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height)));
    A(!petits.length, 'tactile (390 px) : boutons, listes et icônes ≥ 44 px, lignes de barres ≥ 32 px' + (petits.length ? ' → ' + petits.slice(0, 5).join(', ') : ''));
    await ct.close();
  }

  // Performances : import CSV + analyse + tuiles, puis tableau, page suivante et tri, à 10 000 / 100 000 / 200 000 lignes
  for (const n of [10000, 100000, 200000]) {
    const r = await p.evaluate(async n => {
      const nats = ['BE', 'FR', 'NL', 'IT', 'MA', 'RO', 'ES', 'PL']; const l = ['hh;sexe;age;nationalite;revenu;commune'];
      for (let i = 0; i < n; i++) l.push((i >> 1) + ';' + (i % 2 ? 'M' : 'F') + ';' + (i * 7 % 95) + ';' + nats[i % 8] + ';' + ((i * 37) % 5000 + 800) + ',5;C' + (i % 40));
      const f = new File([l.join('\n')], 'perf' + n + '.csv'); const msg = document.getElementById('message');
      const t0 = performance.now();
      await new Promise(res => { const o = new MutationObserver(() => { if (/importées/.test(msg.textContent)) { o.disconnect(); res(); } }); o.observe(msg, { childList: true, subtree: true, characterData: true }); window.Demo.importer(f); });
      const t1 = performance.now(); document.getElementById('tTableau').click();
      const t2 = performance.now(); document.querySelector('#tableau [data-page="1"]').click();
      const t3 = performance.now(); document.querySelectorAll('#tableau th button')[2].click();
      const t4 = performance.now(); const info = document.querySelector('#tableau .tab-info').textContent; document.getElementById('tGraphes').click();
      return { n, importer: Math.round(t1 - t0), tableau: Math.round(t2 - t1), page: Math.round(t3 - t2), tri: Math.round(t4 - t3),
        lignes: window.Demo.courant().lignes.length, tuiles: document.querySelectorAll('#grille .carte').length, info };
    }, n);
    // plafonds larges (CI à 2 cœurs) : mesuré en local ≈ 0,1 / 0,6 / 1,2 s pour l'import, < 50 ms pour le tableau
    A(r.lignes === n && r.tuiles >= 3 && r.importer < 20000 && r.tableau < 3000 && r.page < 3000 && r.tri < 5000 && /page 1 \//.test(r.info),
      n.toLocaleString('fr-BE') + ' lignes : import + tuiles ' + r.importer + ' ms, tableau ' + r.tableau + ' ms, page suivante ' + r.page + ' ms, tri ' + r.tri + ' ms');
  }

  // Écrans 360 / 412 / 768 / 1280 px : aucun défilement horizontal (graphiques A et B, tableau, fenêtre), valeurs des KPI entières
  const URL_DEMO = srv.url + '/demo/index.html';
  for (const w of [360, 412, 768, 1280]) {
    const cv = await b.newContext({ viewport: { width: w, height: 800 } }); const pv = await cv.newPage();
    pv.on('pageerror', e => errs.push(w + ' px : ' + e.message));
    await pv.goto(URL_DEMO); await pv.waitForSelector('#grille .carte');
    const deborde = () => pv.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const coupes = () => pv.evaluate(() => [...document.querySelectorAll('#kpis .sk-kpi-val')].filter(v => v.scrollWidth > v.clientWidth + 1).map(v => v.textContent));
    const r = { A: await deborde(), kA: await coupes() };
    await pv.selectOption('#selJeu', 'B'); r.B = await deborde(); r.kB = await coupes();
    await pv.selectOption('#selJeu', 'D'); r.D = await deborde(); r.kD = await coupes();
    await pv.selectOption('#selJeu', 'C'); r.C = await deborde(); r.kC = await coupes();
    r.xC = await pv.evaluate(() => { const t = [...document.querySelectorAll('#grille .sk-axes')][0]; if (!t) return 'aucun axe';   // libellés de l'axe x sans chevauchement
      const b = [...t.querySelectorAll('text.sk-axe-txt[text-anchor="middle"]')].map(e => e.getBBox()); return b.some((x, i) => i && x.x < b[i - 1].x + b[i - 1].width) ? 'chevauchement' : b.length; });
    await pv.selectOption('#selJeu', 'B');
    await pv.click('#tTableau'); r.tab = await deborde(); await pv.click('#tGraphes');
    await pv.click('#btnAjout'); r.dlg = await deborde();
    r.dlgDedans = await pv.evaluate(() => { const x = document.getElementById('dlgTuile').getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth; });
    A(r.A <= 0 && r.B <= 0 && r.C <= 0 && r.D <= 0 && !r.kD.length && r.tab <= 0 && r.dlg <= 0 && r.dlgDedans && !r.kA.length && !r.kB.length && !r.kC.length && typeof r.xC === 'number' && r.xC >= 4,
      w + ' px : pas de défilement horizontal (graphiques A / B, tableau, fenêtre), aucune valeur de KPI coupée → ' + JSON.stringify(r));
    await cv.close();
  }

  // Préférences d'affichage gardées d'une ouverture à l'autre (onglet, colonnes, thème, jeu) ; stockage illisible → valeurs par défaut
  const cp = await b.newContext({ viewport: { width: 1280, height: 900 } }); const pp = await cp.newPage();
  pp.on('pageerror', e => errs.push('préférences : ' + e.message));
  await pp.goto(URL_DEMO); await pp.waitForSelector('#grille .carte');
  await pp.selectOption('#selJeu', 'B'); await pp.click('#choixCols [data-cols="3"]'); await pp.click('#btnTheme'); await pp.click('#tTableau');
  await pp.reload(); await pp.waitForSelector('#tableau table');
  const pr = await pp.evaluate(() => ({ jeu: document.getElementById('selJeu').value, cols: document.getElementById('grille').dataset.cols,
    actif: document.querySelector('#choixCols .actif').dataset.cols, theme: document.documentElement.dataset.theme,
    onglet: document.querySelector('#ongletsPage [aria-selected="true"]').dataset.onglet, cle: Object.keys(localStorage) }));
  A(pr.jeu === 'B' && pr.cols === '3' && pr.actif === '3' && pr.theme === 'dark' && pr.onglet === 'tableau' && pr.cle.join() === 'statskit-demo.prefs',
    'préférences reprises après rechargement : jeu B, 3 colonnes, thème sombre, onglet Tableau → ' + JSON.stringify(pr));
  await pp.evaluate(() => localStorage.setItem('statskit-demo.prefs', '{pas du json'));
  await pp.reload(); await pp.waitForSelector('#grille .carte');
  A(await pp.evaluate(() => document.getElementById('selJeu').value === 'A' && document.documentElement.dataset.theme === 'light'),
    'préférences illisibles : ignorées, page par défaut (jeu A, thème clair)');

  // Palette de la page : appliquée à toutes les tuiles (couleurs fixées comprises), gardée après rechargement ; une tuile garde la sienne
  await pp.selectOption('#selPalette', 'bleus');
  const couleursPage = () => pp.evaluate(() => [...document.querySelectorAll('#grille .sk-barre, #grille svg rect:not(.sk-bande), #grille circle, #grille path[fill]:not([fill="none"])')]
    .map(e => e.getAttribute('fill') || e.getAttribute('stroke') || getComputedStyle(e).backgroundColor).filter(c => c && c !== 'none' && !/^rgba?\(0, 0, 0, 0\)|transparent/.test(c)));
  const bleus = await pp.evaluate(() => StatsKit.PALETTES.bleus.map(c => { const e = document.createElement('i'); e.style.color = c; document.body.appendChild(e); const r = getComputedStyle(e).color; e.remove(); return [c, r]; }).flat());
  await pp.reload(); await pp.waitForSelector('#grille .carte');
  const cp1 = await couleursPage();
  A(await pp.inputValue('#selPalette') === 'bleus' && cp1.length > 5 && cp1.every(c => bleus.includes(c) || /^var\(/.test(c)) && await pp.evaluate(() => document.querySelectorAll('#apercuPalette i').length) === 7,
    'palette de la page « bleus » : toutes les tuiles en bleus, aperçu affiché, gardée après rechargement → ' + [...new Set(cp1)].slice(0, 6).join(' '));
  await pp.click('#grille .carte:nth-child(1) [data-modifier]'); await pp.click('#tApparence'); await pp.selectOption('#fPalette', 'chaude'); await pp.click('#fValider');
  const t0 = await pp.evaluate(() => window.Demo.courant().tuiles[0].palette);
  const c0 = await pp.evaluate(() => [...document.querySelectorAll('#grille .carte:nth-child(1) .sk-barre, #grille .carte:nth-child(1) svg rect:not(.sk-bande), #grille .carte:nth-child(1) circle')]
    .map(e => e.getAttribute('fill') || e.getAttribute('stroke') || getComputedStyle(e).backgroundColor));
  A(t0 === 'chaude' && c0.some(c => /#7f0000|#b30000|rgb\(127, 0, 0\)|rgb\(179, 0, 0\)/.test(c)), 'palette propre à une tuile (« chaude ») : prioritaire sur celle de la page → ' + c0.slice(0, 3).join(' '));
  await pp.click('#grille .carte:nth-child(1) [data-modifier]'); await pp.click('#tApparence'); await pp.selectOption('#fPalette', ''); await pp.click('#fValider');
  await pp.selectOption('#selPalette', '');
  A(await pp.evaluate(() => window.Demo.courant().tuiles[0].palette === undefined && !JSON.parse(localStorage.getItem('statskit-demo.prefs')).palette),
    'retour à « Palette de la page » puis « Couleurs des tuiles » : rien ne reste');

  // Configuration des jeux A / B / C gardée d'une ouverture à l'autre (ex. le détail au clic d'une tuile) ; « ↺ Tuiles d'origine » l'efface
  const detail0 = () => pp.evaluate(() => { const t = window.Demo.courant().tuiles[0]; return t.detail && t.detail.dimension ? t.detail.dimension.champ : ''; });
  const origine = await detail0(), cols = await pp.evaluate(() => window.Demo.courant().colonnes);
  const autre = cols.find(c => c !== origine);
  A(await pp.evaluate(() => document.getElementById('btnOrigine').hidden), 'configuration d’origine : bouton « ↺ Tuiles d’origine » caché');
  await pp.click('#grille .carte:nth-child(1) [data-modifier]'); await pp.click('#tDetail'); await pp.selectOption('#fDetail', autre); await pp.click('#fValider');
  await pp.reload(); await pp.waitForSelector('#grille .carte');
  const gard = { detail: await detail0(), bouton: await pp.evaluate(() => !document.getElementById('btnOrigine').hidden),
    cles: await pp.evaluate(() => Object.keys(localStorage).sort().join()) };
  A(gard.detail === autre && gard.bouton && gard.cles === 'statskit-demo.config,statskit-demo.prefs',
    'détail au clic modifié : gardé après rechargement (« ' + origine + ' » → « ' + autre + ' »), bouton « ↺ Tuiles d’origine » visible → ' + JSON.stringify(gard));
  await pp.click('#btnOrigine'); await pp.reload(); await pp.waitForSelector('#grille .carte');
  A(await detail0() === origine && await pp.evaluate(() => document.getElementById('btnOrigine').hidden && !localStorage.getItem('statskit-demo.config')),
    '« ↺ Tuiles d’origine » : configuration d’origine rétablie et effacée du navigateur');
  // Tuiles automatiques de chaque jeu : acceptées à la relecture (même validation que l'onglet JSON) → gardées
  const auto = {};
  for (const id of ['A', 'B', 'C', 'D']) {
    await pp.selectOption('#selJeu', id); await pp.click('#btnAuto');
    auto[id] = await pp.evaluate(() => JSON.stringify({ k: window.Demo.courant().kpis, t: window.Demo.courant().tuiles }));
  }
  await pp.reload(); await pp.waitForSelector('#grille .carte');
  const relu = {};
  for (const id of ['A', 'B', 'C', 'D']) { await pp.selectOption('#selJeu', id); relu[id] = await pp.evaluate(() => JSON.stringify({ k: window.Demo.courant().kpis, t: window.Demo.courant().tuiles })); }
  A(['A', 'B', 'C', 'D'].every(id => relu[id] === auto[id]), 'tuiles automatiques des jeux A, B, C et D gardées telles quelles après rechargement');
  await pp.evaluate(() => localStorage.setItem('statskit-demo.config', JSON.stringify({ A: { kpis: [], tuiles: [{ type: 'barres', dimension: { champ: 'colonne_inconnue' } }] } })));
  await pp.reload(); await pp.waitForSelector('#grille .carte'); await pp.selectOption('#selJeu', 'A');
  A(await pp.evaluate(() => window.Demo.courant().tuiles.length > 1 && !JSON.parse(localStorage.getItem('statskit-demo.config') || '{}').A),
    'configuration gardée invalide (colonne inconnue) : ignorée et effacée, jeu A d’origine');
  await cp.close();

  // ── Colonne dérivée : « annee » d'après « mois » (jeu C), dans une tuile, gardée, protégée, exportée / réimportée ──
  {
    const cd = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true }); const pd = await cd.newPage();
    pd.on('pageerror', e => errs.push('dérivée : ' + e.message));
    await pd.goto(URL_DEMO); await pd.waitForSelector('#grille .carte');
    const fmts = await pd.evaluate(() => ['2025-03', '2025-11-30', '15/03/2025', '2025 T3', '2025-S2', 2024, '2024', 'mars', '', '2025-13']
      .map(v => ['annee', 'trimestre', 'semestre', 'mois'].map(c => DemoSpec.deriver(c, v)).join('/')).join(' | '));
    A(fmts === '2025/2025 T1/2025 S1/3 | 2025/2025 T4/2025 S2/11 | 2025/2025 T1/2025 S1/3 | 2025/2025 T3/2025 S2/ | 2025//2025 S2/ | 2024/// | 2024/// | /// | /// | ///',
      'colonne dérivée : formats lus (« 2025-03 », « 2025-11-30 », « 15/03/2025 », « 2025 T3 », « 2025-S2 », année seule) ; illisible ou mois 13 → vide → ' + fmts);
    await pd.selectOption('#selJeu', 'C'); await pd.click('#tTableau');
    await pd.click('#btnDerivee');
    const dlg = await pd.evaluate(() => ({ sources: [...document.querySelectorAll('#derSource option')].map(o => o.value), calculs: [...document.querySelectorAll('#derCalcul option')].map(o => o.value),
      nom: document.getElementById('derNom').value, apercu: document.getElementById('derEtat').textContent, ok: !document.getElementById('derOk').disabled }));
    A(dlg.sources.join() === 'mois' && dlg.calculs.join() === 'annee,trimestre,semestre,mois' && dlg.nom === 'annee' && /2025-\d\d → 2025/.test(dlg.apercu) && /2 valeur\(s\)/.test(dlg.apercu) && dlg.ok,
      'colonne dérivée : source « mois » seule proposée (colonne de mois), 4 calculs, nom « annee », aperçu « 2025-03 → 2025 », 2 valeurs → ' + JSON.stringify(dlg));
    await pd.fill('#derNom', 'mois'); const pris = await pd.evaluate(() => ({ e: document.getElementById('derEtat').textContent, off: document.getElementById('derOk').disabled }));
    A(/existe déjà/.test(pris.e) && pris.off, 'colonne dérivée : un nom déjà pris est refusé (« Créer » inactif)');
    await pd.fill('#derNom', 'annee'); await pd.click('#derOk');
    const cree = await pd.evaluate(() => { const j = window.Demo.courant(), i = j.colonnes.indexOf('annee');
      return { apres: j.colonnes[i - 1], ok: j.lignes.every(r => r.annee === Number(String(r.mois).slice(0, 4))), th: [...document.querySelectorAll('#tableau th')].map(t => t.textContent).find(t => /^annee/.test(t)),
        puce: document.getElementById('listeDerivees').textContent, msg: document.getElementById('message').textContent, garde: JSON.parse(localStorage.getItem('statskit-demo.config')).C.derivees }; });
    A(cree.apres === 'mois' && cree.ok && /dérivée de mois/.test(cree.th) && /annee/.test(cree.puce) && /créée/.test(cree.msg)
      && JSON.stringify(cree.garde) === '[{"nom":"annee","source":"mois","calcul":"annee"}]',
      'colonne dérivée : « annee » placée après « mois », valeur juste sur chaque ligne, signalée dans le tableau, gardée dans la configuration → ' + JSON.stringify(cree));
    // une tuile qui s'en sert (heatmap province × année), puis rechargement : colonne et tuile reprises
    await pd.evaluate(() => { const j = window.Demo.courant(); j.tuiles.push({ type: 'heatmap', titre: 'Naissances par année', dimension: { champ: 'province' }, colonnes: { champ: 'annee' }, mesure: { type: 'somme', champ: 'naissances' } }); });
    await pd.click('#btnDerivee'); await pd.selectOption('#derCalcul', 'trimestre'); await pd.click('#derOk');   // déclenche garderConfig + rendu
    await pd.reload(); await pd.waitForSelector('#tableau table'); await pd.selectOption('#selJeu', 'C');   // onglet Tableau gardé
    await pd.click('#tGraphes'); await pd.waitForSelector('#grille .carte');
    const relu = await pd.evaluate(() => { const j = window.Demo.courant(), c = [...document.querySelectorAll('#grille .carte')].find(e => /Naissances par année/.test(e.textContent));
      return { cols: j.colonnes.filter(x => /annee|trimestre/.test(x)), cases: c ? c.querySelectorAll('rect.sk-case').length : 0, err: c ? !!c.querySelector('.sk-erreur, .erreur') : true, t: j.lignes[0].trimestre, attendu: new Set(j.lignes.map(r => r.province)).size * new Set(j.lignes.map(r => r.annee)).size }; });
    A(relu.cols.join() === 'annee,trimestre' && relu.cases === relu.attendu && relu.cases >= 20 && !relu.err && /^\d{4} T[1-4]$/.test(relu.t),
      'colonne dérivée : après rechargement, « annee » et « trimestre » recalculées, la tuile qui s’en sert est dessinée (une case par province et par année) → ' + JSON.stringify(relu));
    // suppression refusée tant qu'une tuile s'en sert ; « trimestre » (libre) supprimée puis rétablie par « Annuler »
    await pd.click('#tTableau');
    await pd.click('#listeDerivees li:first-child .der-x');
    const refus = await pd.evaluate(() => ({ m: document.getElementById('message').textContent, cols: window.Demo.courant().colonnes.includes('annee') }));
    A(/sert à : tuile « Naissances par année »/.test(refus.m) && refus.cols, 'colonne dérivée utilisée par une tuile : suppression refusée, avec le nom de la tuile');
    await pd.click('#listeDerivees li:nth-child(2) .der-x');
    const sup = await pd.evaluate(() => ({ cols: window.Demo.courant().colonnes.includes('trimestre'), cell: 'trimestre' in window.Demo.courant().lignes[0] }));
    await pd.click('#message .lien');
    const ret = await pd.evaluate(() => window.Demo.courant().colonnes.includes('trimestre'));
    A(!sup.cols && !sup.cell && ret, 'colonne dérivée libre : supprimée (colonne et cellules), puis rétablie par « Annuler »');
    // export Excel : ligne « colonne » dans « configuration » ; réimport → recalculée (pas en double), tuile reprise
    const [dx] = await Promise.all([pd.waitForEvent('download'), pd.click('#btnXlsx')]);
    const fx = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skder-')), 'der.xlsx'); await dx.saveAs(fx);
    const xr = await pd.evaluate(async b64 => {
      const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
      const conf = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'colonne');
      const re = await DemoIO.lire(new File([u], 'der.xlsx'));
      await window.Demo.importer(new File([u], 'der.xlsx')); await new Promise(r => setTimeout(r, 400));
      const j = window.Demo.courant();
      return { resume: conf.map(r => r.resume), derivees: re.derivees.map(d => d.nom), colsLues: re.colonnes.filter(c => /annee|trimestre/.test(c)).length,
        importe: j.colonnes.filter(c => /annee|trimestre/.test(c)), tuile: j.tuiles.some(t => t.titre === 'Naissances par année'), nom: j.nom, juste: j.lignes.every(r => r.annee === Number(String(r.mois).slice(0, 4))) };
    }, fs.readFileSync(fx).toString('base64'));
    A(xr.resume.join(' | ') === 'annee = année de « mois » | trimestre = trimestre de « mois »' && xr.derivees.join() === 'annee,trimestre' && xr.colsLues === 0
      && xr.importe.join() === 'annee,trimestre' && xr.tuile && /importé/.test(xr.nom) && xr.juste,
      'export Excel : colonnes dérivées dans « configuration » (résumé en clair) ; réimport → recalculées une seule fois, tuile reprise → ' + JSON.stringify(xr));
    await cd.close();
  }

  // ── Diagramme de Gantt (jeu E) ──
  await p.selectOption('#selJeu', 'E'); await p.waitForFunction(() => /24 lignes/.test(document.getElementById('resume').textContent));
  if (await p.isVisible('#tGraphes')) await p.click('#tGraphes');
  const ge = await p.evaluate(() => {
    const L = DemoDonnees.jeux.find(j => j.id === 'E'), g = [...document.querySelectorAll('#grille svg.sk-gantt')];
    const d = StatsKit.lireDate, iso = x => x && x.toISOString().slice(0, 10);
    const libs = [...g[0].querySelectorAll('.sk-gantt-lib')].map(t => t.textContent);
    return { cartes: document.querySelectorAll('#grille .carte').length, n: g.length, rangs: g.map(s => s.querySelectorAll('rect.sk-bande').length),
      barres: g.map(s => s.querySelectorAll('g.sk-clic').length), lignes: L.lignes.length, taches: new Set(L.lignes.map(r => r.tache)).size,
      resp: new Set(L.lignes.map(r => r.responsable)).size, auj: g.map(s => !!s.querySelector('.sk-gantt-auj')), premier: libs[0], ordre: libs.length,
      invalides: L.tuiles.filter(t => !DemoSpec.valide(t, Object.keys(L.lignes[0]))).map(t => t.titre),
      dates: [iso(d('2026-03-15')), iso(d('15/03/2026')), iso(d('2026-02', true)), iso(d('2026', true)), iso(d(46096)), d('n’importe'), d('2026-13-01')],
      tip: (g[0].querySelector('g.sk-clic[data-sk-tip]') || {}).getAttribute && g[0].querySelector('g.sk-clic').getAttribute('data-sk-tip') };
  });
  A(ge.cartes === 5 && ge.n === 2 && ge.invalides.length === 0, 'jeu E : 5 tuiles dont 2 diagrammes de Gantt, toutes valides → ' + JSON.stringify(ge));
  A(ge.rangs[0] === ge.taches && ge.rangs[1] === ge.resp && ge.barres[0] === ge.lignes && ge.barres[1] === ge.lignes,
    'Gantt : une rangée par tâche (ou par responsable), une barre par ligne (comité mensuel = plusieurs barres sur une rangée)');
  A(ge.auj[0] && !ge.auj[1] && ge.premier === 'Ateliers de besoins' && /phase : Cadrage/.test(ge.tip) && /Avancement : 100 %/.test(ge.tip) && /\(\d+ j\)/.test(ge.tip),
    'Gantt : trait « aujourd’hui » si demandé, rangées triées par date de début, infobulle (série, dates, durée, avancement)');
  A(ge.dates.join() === '2026-03-15,2026-03-15,2026-02-28,2026-12-31,2026-03-15,,', 'lireDate : AAAA-MM-JJ, JJ/MM/AAAA, AAAA-MM et AAAA (fin de période), série Excel ; texte ou mois invalide → null → ' + ge.dates.join());
  // Légende cliquable : n'afficher qu'une phase
  const carteG = p.locator('#grille .carte').first();
  await carteG.locator('[data-sk-serie]').filter({ hasText: 'Pilotage' }).click();
  const gf = await carteG.evaluate(c => ({ barres: c.querySelectorAll('svg.sk-gantt g.sk-clic').length, rangs: c.querySelectorAll('svg.sk-gantt rect.sk-bande').length }));
  await carteG.locator('[data-sk-serie]').filter({ hasText: 'Pilotage' }).click();
  const gr = await carteG.evaluate(c => c.querySelectorAll('svg.sk-gantt g.sk-clic').length);
  A(gf.barres === 7 && gf.rangs === 1 && gr === ge.lignes, 'Gantt : légende → seule la phase Pilotage (7 comités sur 1 rangée), puis retour à toutes les barres → ' + JSON.stringify(gf) + ' / ' + gr);
  // Clic sur une barre → détail de la rangée
  await carteG.locator('svg.sk-gantt g.sk-clic').first().click(); await p.waitForTimeout(300);
  const gd = await carteG.evaluate(c => { const d = c.querySelector('.sk-detail'); return d ? d.textContent : ''; });
  A(/Ateliers de besoins/.test(gd) && / j/.test(gd), 'Gantt : clic sur une tâche → détail (charge par responsable) → ' + gd.slice(0, 80));
  // Lignes illisibles ignorées et signalées ; date de fin avant le début
  const gi = await p.evaluate(() => { const el = document.createElement('div'); document.body.appendChild(el);   // sans détail : rangées non cliquables
    StatsKit.bloc(el, [{ t: 'A', d: '2026-01-05', f: '2026-01-20' }, { t: 'B', d: 'demain', f: '2026-02-01' }, { t: 'C', d: '2026-03-01', f: '2026-02-01' }, { t: 'D', d: '2026-02', f: '2026-03' }],
      { type: 'gantt', titre: 'g', dimension: { champ: 't' }, debut: { champ: 'd' }, fin: { champ: 'f' } });
    const r = { rangs: el.querySelectorAll('.sk-gantt-lib').length, txt: el.textContent, tip: [...el.querySelectorAll('g[data-sk-tip]')].map(g => g.getAttribute('data-sk-tip')).join(' / ') }; el.remove(); return r; });
  A(gi.rangs === 2 && /2 lignes ignorées/.test(gi.txt) && /\(59 j\)/.test(gi.tip), 'Gantt : dates illisibles ou fin < début → lignes ignorées et signalées ; AAAA-MM en fin = dernier jour du mois → ' + JSON.stringify(gi));
  // Formulaire : créer un Gantt
  await p.click('#btnAjout'); await p.click('#tDonnees'); await p.selectOption('#fType', 'gantt');
  const fg = await p.evaluate(() => ({ deb: document.getElementById('fDebut').value, fin: document.getElementById('fFin').value, av: document.getElementById('fAvance').value,
    vis: ['fDebut', 'fFin', 'fAvance', 'fAuj'].every(id => document.getElementById(id).closest('label').offsetParent !== null),
    cache: ['fMesure', 'fChamp'].every(id => document.getElementById(id).closest('label').offsetParent === null) }));
  await p.selectOption('#fDim', 'responsable'); await p.check('#fAuj'); await p.click('#fValider'); await p.waitForTimeout(400);
  const fn = await p.evaluate(() => { const j = window.Demo.courant(), t = j.tuiles[j.tuiles.length - 1], c = [...document.querySelectorAll('#grille .carte')].pop();
    return { n: j.tuiles.length, type: t.type, titre: t.titre, deb: t.debut && t.debut.champ, fin: t.fin && t.fin.champ, auj: t.aujourdhui, rangs: c.querySelectorAll('.sk-gantt-lib').length }; });
  A(fg.deb === 'debut' && fg.fin === 'fin' && fg.av === 'avancement' && fg.vis && fg.cache, 'formulaire Gantt : champs début / fin / avancement devinés et affichés, mesure masquée → ' + JSON.stringify(fg));
  A(fn.n === 6 && fn.type === 'gantt' && fn.titre === 'Planning par responsable' && fn.deb === 'debut' && fn.fin === 'fin' && fn.auj === true && fn.rangs === 6,
    'formulaire Gantt : tuile créée (6 rangées, une par responsable, trait du jour) → ' + JSON.stringify(fn));

  // ── Menu ⋯ du jeu : renommer, supprimer, rétablir ──
  const renommerPar = async () => { await p.click('#btnMenuJeu'); await p.click('#mRenommer'); };
  await p.evaluate(async csv => { await window.Demo.importer(new File([csv], 'loyers.csv', { type: 'text/csv' })); }, CSV);
  await p.waitForFunction(() => /importé/.test(window.Demo.courant().nom));
  const nmI = await p.evaluate(() => ({ nom: window.Demo.courant().nom }));
  await p.click('#btnMenuJeu');
  const nmM = await p.evaluate(() => ({ ouvert: !document.getElementById('menuJeu').hidden, exp: document.getElementById('btnMenuJeu').getAttribute('aria-expanded'),
    focus: document.activeElement.id, items: [...document.querySelectorAll('#menuJeu [role=menuitem]')].filter(b => !b.hidden).map(b => b.id) }));
  await p.keyboard.press('ArrowDown'); const nmF = await p.evaluate(() => document.activeElement.id);
  await p.keyboard.press('Escape'); const nmEsc = await p.evaluate(() => ({ ferme: document.getElementById('menuJeu').hidden, focus: document.activeElement.id }));
  await p.click('#btnMenuJeu'); await p.click('#tGraphes'); const nmC = await p.evaluate(() => document.getElementById('menuJeu').hidden);
  await renommerPar();
  const nmO = await p.evaluate(() => ({ form: !document.getElementById('formNom').hidden, sel: document.getElementById('selJeu').offsetParent === null, val: document.getElementById('nomJeu').value, focus: document.activeElement.id }));
  await p.fill('#nomJeu', '   '); await p.press('#nomJeu', 'Enter');
  const nmV = await p.evaluate(() => ({ msg: document.getElementById('message').textContent, ouvert: !document.getElementById('formNom').hidden }));
  await p.fill('#nomJeu', 'b — VENTES fictives'); await p.press('#nomJeu', 'Enter');
  const nmD = await p.evaluate(() => ({ msg: document.getElementById('message').textContent, ouvert: !document.getElementById('formNom').hidden }));
  await p.press('#nomJeu', 'Escape');
  const nmE = await p.evaluate(() => ({ ferme: document.getElementById('formNom').hidden, nom: window.Demo.courant().nom }));
  await renommerPar(); await p.fill('#nomJeu', '  Loyers   2026 '); await p.click('#formNom button[type=submit]');
  const nmN = await p.evaluate(() => { const s = document.getElementById('selJeu'); return { nom: window.Demo.courant().nom, option: s.options[s.selectedIndex].textContent,
    liste: [...s.options].map(o => o.textContent), ferme: document.getElementById('formNom').hidden, msg: document.getElementById('message').textContent }; });
  A(/^loyers \(importé\)$/.test(nmI.nom) && nmM.ouvert && nmM.exp === 'true' && nmM.focus === 'mRenommer' && nmM.items.join() === 'mRenommer,mSupprimer' && nmF === 'mSupprimer'
    && nmEsc.ferme && nmEsc.focus === 'btnMenuJeu' && nmC, 'menu ⋯ : Renommer / Supprimer, focus sur le 1ᵉʳ choix, flèches, Échap (focus rendu), clic à côté → ' + JSON.stringify([nmM, nmF, nmEsc, nmC]));
  A(nmO.form && nmO.sel && nmO.val === nmI.nom && nmO.focus === 'nomJeu', 'renommer : champ ouvert à la place de la liste, prérempli, focus → ' + JSON.stringify(nmO));
  A(nmV.ouvert && /vide/.test(nmV.msg) && nmD.ouvert && /déjà/.test(nmD.msg) && nmE.ferme && nmE.nom === nmI.nom, 'renommer : nom vide ou déjà pris (casse ignorée) refusé, Échap annule → ' + JSON.stringify([nmV, nmD, nmE]));
  A(nmN.nom === 'Loyers 2026' && nmN.option === 'Loyers 2026' && nmN.liste.includes('Loyers 2026') && nmN.ferme && /renommé/.test(nmN.msg), 'renommer : nouveau nom (espaces réduits) dans la liste des jeux → ' + JSON.stringify(nmN));
  // Export Excel → réimport : le nom est repris (rendu unique : le jeu renommé est encore là)
  const [dn] = await Promise.all([p.waitForEvent('download'), p.click('#btnXlsx')]);
  const fn2 = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sknom-')), 'nom.xlsx'); await dn.saveAs(fn2);
  const nmX = await p.evaluate(async b64 => {
    const u = Uint8Array.from(atob(b64), c => c.charCodeAt(0)), wb = XLSX.read(u, { type: 'array' });
    const conf = XLSX.utils.sheet_to_json(wb.Sheets.configuration, { defval: '' }).filter(r => r.genre === 'jeu');
    await window.Demo.importer(new File([u], 'nom.xlsx')); await new Promise(r => setTimeout(r, 300));
    const s = document.getElementById('selJeu');
    return { conf: conf.map(r => r.resume), nom: window.Demo.courant().nom, liste: [...s.options].map(o => o.textContent).filter(t => /Loyers/.test(t)), msg: document.getElementById('message').textContent };
  }, fs.readFileSync(fn2).toString('base64'));
  A(/statskit_Loyers_2026\.xlsx$/.test(dn.suggestedFilename()) && nmX.conf.join() === 'nom du jeu : Loyers 2026' && nmX.nom === 'Loyers 2026 (2)' && nmX.liste.join() === 'Loyers 2026,Loyers 2026 (2)' && !/ignorée/.test(nmX.msg),
    'renommer : nom dans le fichier et la feuille « configuration » ; réimport → nom repris (« (2) » s’il est déjà pris) → ' + dn.suggestedFilename() + ' ' + JSON.stringify(nmX));

  // Supprimer un jeu importé (confirmation, « Annuler » le rétablit)
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer');
  const sp1 = await p.evaluate(() => ({ dlg: document.getElementById('dlgConfirmer').open, txt: document.getElementById('confTexte').textContent, focus: document.activeElement.id }));
  await p.click('#confOk'); await p.waitForTimeout(200);
  const sp2 = await p.evaluate(() => { const s = document.getElementById('selJeu'); return { liste: [...s.options].map(o => o.textContent), courant: window.Demo.courant().nom, msg: document.getElementById('message').textContent }; });
  await p.click('#message button.lien'); await p.waitForTimeout(200);
  const sp3 = await p.evaluate(() => ({ courant: window.Demo.courant().nom, n: [...document.getElementById('selJeu').options].length }));
  A(sp1.dlg && /réimporter/.test(sp1.txt) && sp1.focus === 'confNon' && !sp2.liste.includes('Loyers 2026 (2)') && sp2.courant === 'Loyers 2026' && /supprimé/.test(sp2.msg)
    && sp3.courant === 'Loyers 2026 (2)' && sp3.n === sp2.liste.length + 1, 'supprimer un jeu importé : confirmation (focus sur Annuler), retiré de la liste, « Annuler » le rétablit → ' + JSON.stringify([sp1, sp2, sp3]));
  // Renommer et supprimer un jeu livré : gardés après rechargement ; « Rétablir les jeux de démonstration »
  await p.selectOption('#selJeu', 'A'); await p.waitForTimeout(200);
  await renommerPar(); await p.fill('#nomJeu', 'Population (démo)'); await p.press('#nomJeu', 'Enter');
  await p.selectOption('#selJeu', 'B'); await p.waitForTimeout(200);
  await p.click('#btnMenuJeu'); await p.click('#mSupprimer');
  const sp4 = await p.evaluate(() => document.getElementById('confTexte').textContent);
  await p.click('#confOk'); await p.waitForTimeout(200);
  await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);
  const sp5 = await p.evaluate(() => ({ liste: [...document.getElementById('selJeu').options].map(o => o.textContent) }));
  await p.click('#btnMenuJeu');
  const sp6 = await p.evaluate(() => ({ visible: !document.getElementById('mRetablir').hidden, txt: document.getElementById('mRetablir').textContent }));
  await p.click('#mRetablir'); await p.waitForTimeout(200);
  const sp7 = await p.evaluate(() => [...document.getElementById('selJeu').options].map(o => o.value).join());
  A(/Rétablir les jeux de démonstration/.test(sp4) && sp5.liste[0] === 'Population (démo)' && !sp5.liste.some(t => /^B —/.test(t)) && sp5.liste.length === 4
    && sp6.visible && /\(1\)/.test(sp6.txt) && sp7 === 'A,B,C,D,E', 'jeu livré : renommé et retiré gardés après rechargement ; « Rétablir » le remet à sa place → ' + JSON.stringify([sp5, sp6, sp7]));
  // Au moins un jeu : supprimer le dernier est refusé
  const sp8 = await p.evaluate(() => { const J = window.Demo.jeux; J.splice(1); window.Demo.choisir(J[0]); return J.length; });
  await p.click('#btnMenuJeu');
  const sp9 = await p.evaluate(() => document.getElementById('mSupprimer').getAttribute('aria-disabled'));
  await p.click('#mSupprimer', { force: true });   // aria-disabled : cliquable, mais sans effet
  const sp10 = await p.evaluate(() => ({ dlg: document.getElementById('dlgConfirmer').open, msg: document.getElementById('message').textContent }));
  A(sp8 === 1 && sp9 === 'true' && !sp10.dlg && /au moins un/.test(sp10.msg), 'dernier jeu : « Supprimer » désactivé, aucune suppression → ' + JSON.stringify([sp9, sp10]));

  // ── SheetJS chargé à la demande ; thème du système à la première visite ──
  {
    const cx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true, colorScheme: 'dark' });
    const px = await cx.newPage(), reqs = [];
    px.on('request', r => { if (/xlsx\.full\.min\.js/.test(r.url())) reqs.push(r.url()); });
    await px.goto(srv.url + '/demo/index.html'); await px.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);
    const x0 = await px.evaluate(() => ({ xlsx: typeof window.XLSX, gabarit: /xlsx\.full\.min\.js\?v=[0-9a-f]{10}$/.test(document.getElementById('srcXlsx').content.querySelector('script').getAttribute('src')),
      theme: document.documentElement.getAttribute('data-theme'), presse: document.getElementById('btnTheme').getAttribute('aria-pressed') }));
    A(x0.xlsx === 'undefined' && reqs.length === 0 && x0.gabarit, 'SheetJS non chargé à l’ouverture (adresse et empreinte gardées dans <template id="srcXlsx">) → ' + JSON.stringify(x0) + ' ' + reqs.length);
    A(x0.theme === 'dark' && x0.presse === 'true', 'thème : sans choix gardé, celui du système (sombre) → ' + JSON.stringify(x0));
    // Système qui passe en clair : suivi tant qu'aucun choix n'est gardé ; après un clic, le choix l'emporte
    await px.emulateMedia({ colorScheme: 'light' }); await px.waitForTimeout(100);
    const th1 = await px.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await px.click('#btnTheme'); await px.emulateMedia({ colorScheme: 'dark' }); await px.emulateMedia({ colorScheme: 'light' }); await px.waitForTimeout(100);
    const th2 = await px.evaluate(() => ({ t: document.documentElement.getAttribute('data-theme'), garde: JSON.parse(localStorage.getItem('statskit-demo.prefs') || '{}').theme }));
    A(th1 === 'light' && th2.t === 'dark' && th2.garde === 'dark', 'thème : changement du système suivi en direct, puis le choix du bouton est gardé et prime → ' + JSON.stringify([th1, th2]));
    // Échec de chargement : message d'alerte, bouton réactivé ; nouvel essai réussi
    await px.route('**/xlsx.full.min.js*', r => r.abort());
    await px.click('#btnXlsx'); await px.waitForFunction(() => /impossible/.test(document.getElementById('message').textContent));
    const x1 = await px.evaluate(() => ({ msg: document.getElementById('message').textContent, actif: !document.getElementById('btnXlsx').disabled, xlsx: typeof window.XLSX }));
    await px.unroute('**/xlsx.full.min.js*');
    const [dx] = await Promise.all([px.waitForEvent('download'), px.click('#btnXlsx')]);
    const x2 = await px.evaluate(() => ({ msg: document.getElementById('message').textContent, xlsx: typeof window.XLSX, scripts: document.querySelectorAll('script[src*="xlsx.full.min.js"]').length }));
    A(/Export Excel impossible : module Excel non chargé/.test(x1.msg) && x1.actif && x1.xlsx === 'undefined', 'SheetJS : échec de chargement → message clair, bouton réactivé → ' + JSON.stringify(x1));
    A(/\.xlsx$/.test(dx.suggestedFilename()) && /feuille « configuration »/.test(x2.msg) && x2.xlsx === 'object' && x2.scripts === 1,
      'SheetJS : nouvel essai → chargé une seule fois, export réussi → ' + JSON.stringify(x2));
    // Import d'un classeur dans une page neuve : chargement à la demande aussi
    const fx = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'skxl-')), 'x.xlsx'); await dx.saveAs(fx);
    const py = await cx.newPage(); await py.goto(srv.url + '/demo/index.html'); await py.waitForFunction(() => document.querySelectorAll('#grille .carte').length > 0);
    const x3 = await py.evaluate(async b64 => { const avant = typeof window.XLSX, u = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      await window.Demo.importer(new File([u], 'x.xlsx')); await new Promise(r => setTimeout(r, 600));
      return { avant, apres: typeof window.XLSX, nom: window.Demo.courant().nom, msg: document.getElementById('message').textContent }; }, fs.readFileSync(fx).toString('base64'));
    A(x3.avant === 'undefined' && x3.apres === 'object' && /importé/.test(x3.nom) && /importées/.test(x3.msg), 'SheetJS : import d’un classeur → chargé à la demande → ' + JSON.stringify(x3));
    await cx.close();
  }

  // ── Registre des types : la démo en dérive liste, libellés et champs du formulaire ──
  const rg = await p.evaluate(() => {
    const T = StatsKit.types, noms = Object.keys(T), champs = new Set(noms.flatMap(k => T[k].champs));
    const attr = [...document.querySelectorAll('[data-champ], [data-sans-champ]')].map(e => e.getAttribute('data-champ') || e.getAttribute('data-sans-champ'));
    return { spec: DemoSpec.TYPES.join() === noms.join(), options: [...document.querySelectorAll('#fType option')].map(o => o.value + '=' + o.textContent).join('|') === noms.map(k => k + '=' + T[k].libelle).join('|'),
      inconnus: attr.filter(a => !champs.has(a)), sansChamp: [...champs].filter(c => !attr.includes(c)), anciens: document.querySelectorAll('[data-pour], [data-sauf]').length };
  });
  A(rg.spec && rg.options && !rg.inconnus.length && !rg.sansChamp.length && rg.anciens === 0,
    'registre : DemoSpec.TYPES et la liste du formulaire viennent de StatsKit.types ; chaque data-champ existe dans le registre et chaque champ du registre a son contrôle → ' + JSON.stringify(rg));

  A(errs.length === 0, 'aucune erreur JS' + (errs.length ? ' → ' + errs.join(' | ') : ''));
  await b.close(); srv.close && srv.close();
  bilan();
})();
