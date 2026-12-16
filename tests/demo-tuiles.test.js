/*
 * tests/demo-tuiles.test.js — démonstration de StatsKit : actions sur les tuiles (graphiques, puis KPI) : ✏️ modifier (formulaire, JSON), ✕ supprimer +
 * Annuler,
 *   ⧉ dupliquer, ⠿ déplacer ; « + Ajouter une tuile » › Indicateur (KPI) ; bande de KPI.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-tuiles.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu, tuile } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  // jeu B : 8 tuiles KPI en tête (6 chiffres, 1 par canal, 1 à plusieurs mesures), puis 8 graphiques (dont table, tableau croisé, jauge)
  await choisirJeu(p, 'B');
  // Graphiques d'abord, seuls : les tuiles KPI sont mises de côté (rétablies plus bas)
  await p.evaluate(() => { const c = window.Demo.courant(); window.__kpi = c.tuiles.filter(t => t.type === 'kpi');
    c.tuiles = c.tuiles.filter(t => t.type !== 'kpi' && t.titre !== 'Canaux par région'); window.Demo.choisir(c); });   // 8 graphiques
  // En-tête de chaque tuile : ⠿ déplacer à gauche du titre, un seul « ⋯ » à droite (menu des actions) — hors de l'image exportée ; plus de pied de carte
  const ico = await p.evaluate(() => { const c = document.querySelector('#grille .carte'), t = c.querySelector('.sk-entete'),
    vis = e => e.getBoundingClientRect().width > 0;
    return { ordre: [...t.querySelectorAll('button')].filter(vis).map(b => b.textContent.trim()),
      gauche: t.firstElementChild.matches('.tuile-poignee-zone[data-sk-hors-image]') && t.children[1].matches('.sk-titre'),
        hors: !!t.querySelector('.tuile-actions[data-sk-hors-image]'),
      pied: !!c.querySelector('.pied, textarea'), aria: t.querySelector('[data-menu-tuile]').getAttribute('aria-label') }; });
  A(ico.ordre.join(' ') === '⠿ ⋯' && ico.gauche && ico.hors && !ico.pied && /Actions de la tuile/.test(ico.aria),
    'tuile : ⠿ à gauche devant le titre, « ⋯ » en haut à droite (hors image PNG), plus de JSON ni de boutons en pied → ' + ico.ordre.join(' '));
  // Menu « ⋯ » d'un graphique : Plein écran, Modifier, Dupliquer, Image, Données (CSV), Pleine largeur, Supprimer ; CSV = ce que montre le graphique
  await p.click('#grille [data-menu-tuile="0"]');
  const mg = await p.evaluate(() => [...document.querySelectorAll('#menuTuile [role=menuitem]')].map(b => b.textContent.trim()).join(' | '));
  A(mg === '⛶ Plein écran | ✏️ Modifier | ⧉ Dupliquer | ⬇ Image (PNG) | ⬇ Données (CSV) | ⤢ Pleine largeur | ✕ Supprimer',
    'menu « ⋯ » d’un graphique : 7 actions → ' + mg);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#menuTuile [data-csv]')]);
  const csv = require('fs').readFileSync(await dl.path(), 'utf8');
  A(dl.suggestedFilename() === 'Chiffre_d_affaires_par_categorie.csv' && csv.charCodeAt(0) === 0xfeff && /^\ufeff[^\n]*;total\r\n/.test(csv)
    && csv.split('\r\n').length > 2 && !/\d\.\d/.test(csv),
    'Données (CSV) : une ligne par catégorie, « ; », virgule décimale, BOM pour Excel → ' + dl.suggestedFilename() + ' : ' + JSON.stringify(csv.slice(0, 80)));
  await tuile(p, 0, 'largeur');
  const lg = await p.evaluate(() => ({ t: window.Demo.courant().tuiles[0].large,
    c: document.querySelector('#grille .carte').classList.contains('large'), f: document.activeElement.dataset.menuTuile }));
  await tuile(p, 0, 'largeur');
  A(lg.t === true && lg.c && lg.f === '0' && !await p.evaluate(() => window.Demo.courant().tuiles[0].large),
    '⋯ › Pleine largeur puis Demi-largeur : la tuile s’élargit puis revient, focus gardé sur « ⋯ » → ' + JSON.stringify(lg));

  // ⋯ › Plein écran : la tuile redessinée sur toute la fenêtre, au-dessus d'une page inerte ; l'infobulle reste visible au-dessus du calque ;
  // Échap, « ✕ Fermer » ou le retour du navigateur referment, focus rendu au « ⋯ »
  await tuile(p, 0, 'plein');
  const pl = await p.evaluate(() => { const c = document.getElementById('plein'), s = c.querySelector('#pleinBloc');
    return { vu: !c.hidden, titre: c.querySelector('.sk-titre') && c.querySelector('.sk-titre').textContent, w: s && Math.round(s.getBoundingClientRect().width),
      inerte: document.querySelector('main').inert, focus: document.activeElement.id, etat: history.state && history.state.skPlein,
      dans: c.querySelector('.plein-carte').getBoundingClientRect().bottom <= innerHeight }; });
  A(pl.vu && pl.titre === "Chiffre d'affaires par catégorie" && pl.w > 900 && pl.inerte && pl.focus === 'pleinFermer' && pl.etat && pl.dans,
    '⋯ › Plein écran : graphique redessiné en grand, page derrière inerte, focus sur « Fermer », entrée d’historique → ' + JSON.stringify(pl));
  await p.hover('#pleinBloc [data-sk-cle]');
  A(await p.evaluate(() => { const t = document.getElementById('skTip'); return !!t && t.classList.contains('sk-montre')
    && +getComputedStyle(t).zIndex > +getComputedStyle(document.getElementById('plein')).zIndex; }), 'plein écran : infobulle affichée au-dessus du calque');
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => document.getElementById('plein').hidden && !(history.state && history.state.skPlein));
  A(await p.evaluate(() => !document.querySelector('main').inert && document.activeElement.dataset.menuTuile === '0'
    && !document.getElementById('pleinBloc').children.length), 'Échap : plein écran refermé, page de nouveau active, focus rendu au « ⋯ »');
  await tuile(p, 0, 'plein'); await p.goBack();
  await p.waitForFunction(() => document.getElementById('plein').hidden);
  A(await p.evaluate(() => /index\.html/.test(location.href) && document.activeElement.dataset.menuTuile === '0'),
    'retour du navigateur : referme le plein écran sans quitter la démo');
  await tuile(p, 0, 'plein'); await p.click('#pleinFermer');
  await p.waitForFunction(() => document.getElementById('plein').hidden && !(history.state && history.state.skPlein));
  A(true, '« ✕ Fermer » : plein écran refermé, entrée d’historique retirée');
  // Téléphone : la grille n'a qu'une colonne, « Pleine largeur » n'y change rien → absent du menu ; le plein écran reste proposé
  await p.setViewportSize({ width: 412, height: 839 });
  await tuile(p, 0, 'plein');
  const tel = await p.evaluate(() => { const s = document.querySelector('#pleinBloc');
    return { w: s && Math.round(s.getBoundingClientRect().width) }; });
  await p.click('#pleinFermer'); await p.waitForFunction(() => document.getElementById('plein').hidden);
  await p.click('#grille [data-menu-tuile="0"]');
  const mt = await p.evaluate(() => [...document.querySelectorAll('#menuTuile [role=menuitem]')].map(b => b.textContent.trim()).join(' | '));
  await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 1280, height: 900 });
  A(mt === '⛶ Plein écran | ✏️ Modifier | ⧉ Dupliquer | ⬇ Image (PNG) | ⬇ Données (CSV) | ✕ Supprimer' && tel.w > 300 && tel.w < 412,
    'téléphone : menu sans « Pleine largeur », plein écran à la largeur de l’écran → ' + mt + ' / ' + tel.w);

  // ✏️ → fenêtre pré-remplie (onglet Formulaire) ; Enregistrer remplace la tuile, réglages fins gardés
  await tuile(p, '#grille .carte:nth-child(2)', 'modifier');
  const pre = await p.evaluate(() => ({ ouvert: document.getElementById('dlgTuile').open, titre: document.getElementById('fTitre').value,
    type: document.getElementById('fType').value,
    dim: document.getElementById('fDim').value, mes: document.getElementById('fMesure').value, legende: document.getElementById('dlgTitre').textContent,
    bouton: document.getElementById('fValider').textContent, surligne: document.querySelectorAll('#grille .carte.en-edition').length }));
  A(pre.ouvert && pre.titre === 'Commandes par canal' && pre.type === 'donut' && pre.dim === 'canal' && pre.mes === 'compte'
    && /Modifier le graphique/.test(pre.legende) && pre.bouton === 'Enregistrer' && pre.surligne === 1,
    '✏️ : fenêtre « Modifier le graphique » pré-remplie, carte surlignée → ' + JSON.stringify(pre));
  await p.click('#tDonnees'); await p.fill('#fTitre', 'Canaux (barres)'); await p.selectOption('#fType', 'barres'); await p.click('#fValider');
  const mod = await p.evaluate(() => ({ t: window.Demo.courant().tuiles[1], n: window.Demo.courant().tuiles.length,
    msg: document.getElementById('message').textContent,
    ouvert: document.getElementById('dlgTuile').open, surligne: document.querySelectorAll('#grille .carte.en-edition').length }));
  A(!mod.ouvert && mod.surligne === 0 && mod.n === 8 && mod.t.titre === 'Canaux (barres)' && mod.t.type === 'barres' && mod.t.dimension.couleurs
    && mod.t.dimension.couleurs.Web && mod.t.infobulle && /modifiée/.test(mod.msg),
    'Enregistrer : fenêtre fermée, tuile REMPLACÉE (toujours 8), couleurs et infobulle conservées');

  // ✏️ → JSON à côté du formulaire : la configuration complète, modifiable ; JSON invalide refusé dans la fenêtre
  await tuile(p, '#grille .carte:nth-child(3)', 'modifier');
  const masque = await p.evaluate(() => ({ json: !!document.getElementById('pJson').offsetParent, form: !!document.getElementById('pForm').offsetParent,
    tenu: JSON.parse(document.getElementById('fJson').value).titre, larg: Math.round(document.getElementById('dlgTuile').getBoundingClientRect().width) }));
  A(!masque.json && masque.form && masque.tenu === 'Panier moyen par région' && masque.larg <= 722,
    'JSON masqué par défaut : formulaire seul, JSON tenu à jour en coulisse → ' + JSON.stringify(masque));
  await p.click('#btnJson');
  const js = await p.evaluate(() => JSON.parse(document.getElementById('fJson').value));
  const cote = await p.evaluate(() => { const v = id => !!document.getElementById(id).offsetParent,
    f = document.getElementById('pForm').getBoundingClientRect(), j = document.getElementById('pJson').getBoundingClientRect();
    return { form: v('pForm'), json: v('pJson'), cote: j.left >= f.right - 1, donnees: v('sDonnees'), apparence: v('sApparence'), detail: v('sDetail') }; });
  A(cote.form && cote.json && cote.cote && cote.donnees && !cote.apparence && !cote.detail && await p.getAttribute('#btnJson', 'aria-pressed') === 'true',
    '« { } JSON » : formulaire (onglet Données ouvert) et JSON côte à côte → ' + JSON.stringify(cote));
  A(js.titre === 'Panier moyen par région' && js.format === 'euros' && Array.isArray(js.infobulle),
    'onglet JSON : configuration complète de la tuile (format, infobulle…)');
  await p.evaluate(() => { const ta = document.getElementById('fJson'), t = JSON.parse(ta.value); t.titre = 'Panier moyen (JSON)';
    t.couleur = '#c62828'; ta.value = JSON.stringify(t); });
  await p.click('#fValider');
  A(await p.evaluate(() => window.Demo.courant().tuiles[2].titre === 'Panier moyen (JSON)' && window.Demo.courant().tuiles[2].couleur === '#c62828'
    && !document.getElementById('dlgTuile').open), 'JSON modifié puis Enregistrer : tuile mise à jour, fenêtre fermée');
  await tuile(p, '#grille .carte:nth-child(3)', 'modifier'); await p.fill('#fJson', '{ pas du json'); await p.click('#fValider');
  const inv = await p.evaluate(() => ({ ouvert: document.getElementById('dlgTuile').open, err: document.getElementById('dlgErreur').textContent,
    titre: window.Demo.courant().tuiles[2].titre }));
  A(inv.ouvert && /JSON invalide/.test(inv.err) && inv.titre === 'Panier moyen (JSON)',
    'JSON invalide : refusé dans la fenêtre (qui reste ouverte), tuile inchangée');
  await p.click('#fAnnuler');
  A(await p.evaluate(() => !document.getElementById('dlgTuile').open && !document.querySelector('#grille .carte.en-edition')),
    'Annuler : fenêtre fermée sans rien changer');

  // ✕ puis Annuler
  // ✕ : confirmation d'abord (focus sur « Annuler ») ; Annuler puis Échap ne suppriment rien
  await tuile(p, '#grille .carte:nth-child(1)', 'supprimer');
  const conf = await p.evaluate(() => ({ ouvert: document.getElementById('dlgConfirmer').open, focus: document.activeElement.id,
    txt: document.getElementById('dlgConfirmer').textContent }));
  A(conf.ouvert && conf.focus === 'confNon' && /Supprimer la tuile \?/.test(conf.txt) && /Chiffre d'affaires par catégorie/.test(conf.txt),
    '✕ : confirmation demandée, nom de la tuile cité, focus sur « Annuler »');
  await p.click('#confNon');
  A(await p.evaluate(() => !document.getElementById('dlgConfirmer').open && window.Demo.courant().tuiles.length === 8
    && document.activeElement.dataset.menuTuile === '0'), 'confirmation : « Annuler » ne supprime rien, focus rendu au « ⋯ » de la tuile');
  await tuile(p, '#grille .carte:nth-child(1)', 'supprimer'); await p.keyboard.press('Escape');
  A(await p.evaluate(() => !document.getElementById('dlgConfirmer').open && window.Demo.courant().tuiles.length === 8),
    'confirmation : Échap ne supprime rien');
  await tuile(p, '#grille .carte:nth-child(1)', 'supprimer'); await p.click('#confOk');
  const sup = await p.evaluate(() => ({ n: window.Demo.courant().tuiles.length, msg: document.getElementById('message').textContent }));
  A(sup.n === 7 && /supprimée/.test(sup.msg) && /Annuler/.test(sup.msg), '✕ : tuile supprimée, message avec « Annuler »');
  await p.click('#message button');
  A(await p.evaluate(() => window.Demo.courant().tuiles.length === 8 && window.Demo.courant()
    .tuiles[0].titre === "Chiffre d'affaires par catégorie"), 'Annuler : tuile rétablie à sa place');

  // ⧉ dupliquer, ⠿ déplacer (clavier et glisser-déposer), chacun avec « Annuler »
  const titres = () => p.evaluate(() => window.Demo.courant().tuiles.map(t => t.titre));
  const ord0 = await titres();
  await tuile(p, '#grille .carte:nth-child(2)', 'dupliquer');
  let tt = await titres();
  A(tt.length === 9 && tt[2] === ord0[1] + ' (copie)' && await p.evaluate(() => document.activeElement.dataset.menuTuile === '2')
    && await p.$$eval('#grille .carte', c => c.length) === 9,
    '⧉ : copie insérée juste après l’original, titre « (copie) », dessinée → ' + tt[2]);
  await p.click('#message button');
  A(JSON.stringify(await titres()) === JSON.stringify(ord0), 'Annuler : copie retirée');
  await p.focus('#grille .carte:nth-child(1) [data-deplacer]'); await p.keyboard.press('ArrowRight');
  tt = await titres();
  A(tt[1] === ord0[0] && tt[0] === ord0[1] && await p.evaluate(() => document.activeElement.dataset.deplacer === '1'),
    '⠿ + → : tuile avancée d’une place, poignée toujours sous le focus');
  await p.keyboard.press('End'); tt = await titres();
  A(tt[7] === ord0[0], '⠿ + Fin : tuile en dernière place');
  await p.keyboard.press('Home'); A((await titres())[0] === ord0[0], '⠿ + Début : tuile en première place');
  const glisser = async (de, vers, apres) => {
    await p.evaluate(() => document.getElementById('grille').scrollIntoView());   // tuiles visées dans la fenêtre (souris réelle)
    const h = await p.locator('#grille .carte:nth-child(' + de + ') [data-deplacer]').boundingBox(),
      c = await p.locator('#grille .carte:nth-child(' + vers + ')').boundingBox();
    await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down();
    await p.mouse.move(c.x + c.width * (apres ? 0.8 : 0.2), c.y + c.height * (apres ? 0.8 : 0.2), { steps: 6 });
    const marque = await p.locator('#grille .carte:nth-child(' + vers + ')').getAttribute('class');
    await p.mouse.up(); return marque;
  };
  const mq = await glisser(1, 3, true); tt = await titres();
  A(/cible-apres/.test(mq) && tt[2] === ord0[0] && tt[0] === ord0[1] && tt[1] === ord0[2],
    'glisser-déposer par ⠿ : repère « après » sur la tuile visée, tuile 1 posée après la 3ᵉ → ' + JSON.stringify(tt.slice(0, 3)));
  await p.click('#message button');
  A(JSON.stringify(await titres()) === JSON.stringify(ord0), 'Annuler : ordre d’origine rétabli');
  await glisser(4, 1, false); tt = await titres();
  A(tt[0] === ord0[3] && tt[1] === ord0[0], 'glisser-déposer : 4ᵉ tuile posée avant la 1ʳᵉ');
  await p.click('#message button');
  await p.locator('#grille .carte:nth-child(2) [data-deplacer]').click();
  A(JSON.stringify(await titres()) === JSON.stringify(ord0), 'simple clic sur ⠿ : rien ne bouge');

  // Tuiles KPI (rétablies en tête) : une BANDE pour les chiffres seuls qui se suivent ; les KPI à liste (dimension, plusieurs mesures)
  // prennent la place d'un graphique ; mêmes icônes que les graphiques ; ✏️ ouvre le formulaire de l'indicateur
  await p.evaluate(() => { const c = window.Demo.courant(); c.tuiles = window.__kpi.concat(c.tuiles); window.Demo.choisir(c); });
  const kp = await p.evaluate(() => { const k = [...document.querySelectorAll('#grille .carte-kpi')], b = document.querySelectorAll('#grille > .bande-kpi');
    return { n: k.length, bandes: b.length, dansBande: b[0] ? b[0].querySelectorAll('.carte-kpi').length : 0,
      listes: document.querySelectorAll('#grille > .carte-kpi.kpi-liste').length,
      ico: k.every(c => [...c.querySelectorAll('.sk-entete button')].filter(x => x.getBoundingClientRect().width > 0).map(x => x.textContent.trim())
        .join(' ') === '⠿ ⋯'),
      ordre: [...document.querySelectorAll('#grille .carte')].map(c => +c.dataset.k).every((k2, i) => k2 === i),
      ligne: (() => { const r = [...b[0].children].map(c => Math.round(c.getBoundingClientRect().top)); return new Set(r).size; })(),
      multi: [...document.querySelectorAll('#grille .carte-kpi.kpi-liste')].pop().querySelectorAll('.sk-kpi-item').length }; });
  A(kp.n === 8 && kp.bandes === 1 && kp.dansBande === 6 && kp.listes === 2 && kp.ico && kp.ordre && kp.ligne === 1 && kp.multi === 4,
    'tuiles KPI : 6 chiffres côte à côte dans une bande (une ligne à 1280 px), 2 KPI à liste (par canal ; 4 mesures) hors bande, ⠿ et ⋯ sur chacune, ordre des tuiles gardé → ' + JSON.stringify(kp));
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
  A(await p.evaluate(() => /Ajouter un indicateur/.test(document.getElementById('dlgTitre').textContent)
    && !document.getElementById('pFormKpi').hidden && document.getElementById('pForm').hidden),
    '+ Ajouter une tuile › Indicateur (KPI) : fenêtre avec les champs du KPI (pas ceux des graphiques)');
  await p.fill('#kTitre', 'Montant maximum'); await p.selectOption('#kMesure', 'max'); await p.selectOption('#kChamp', 'montant');
    await p.selectOption('#kFormat', 'euros'); await p.click('#fValider');
  const ajKpi = await p.evaluate(() => { const l = window.Demo.courant().tuiles, c = document.querySelector('#grille .carte[data-k="' + (l.length - 1) + '"]');
    return { n: l.length, val: c.querySelector('.sk-kpi-val').textContent, titre: c.querySelector('.sk-titre').textContent,
      bande: !!c.closest('.bande-kpi'), def: l[l.length - 1] }; });
  A(ajKpi.n === 17 && ajKpi.titre === 'Montant maximum' && /€$/.test(ajKpi.val) && ajKpi.bande && ajKpi.def.type === 'kpi'
    && ajKpi.def.mesure.type === 'max' && ajKpi.def.format === 'euros',
    'KPI ajouté en fin de grille (maximum du montant, en euros), dans sa propre bande → ' + ajKpi.val);
  await tuile(p, 5, 'modifier');
  const preK = await p.evaluate(() => ({ lib: document.getElementById('kTitre').value, mes: document.getElementById('kMesure').value,
    champ: document.getElementById('kChamp').value, val: document.getElementById('kValeur').value,
    titre: document.getElementById('dlgTitre').textContent, kpi: !document.getElementById('pFormKpi').hidden,
      surligne: document.querySelectorAll('#grille .carte.en-edition').length }));
  A(preK.lib === 'Part du Web' && preK.mes === 'part' && preK.champ === 'canal' && preK.val === 'Web' && /Modifier l’indicateur/.test(preK.titre)
    && preK.kpi && preK.surligne === 1,
    '✏️ sur un KPI : formulaire de l’indicateur pré-rempli (part de « Web » dans canal), tuile surlignée');
  await p.fill('#kTitre', 'Commandes en boutique'); await p.fill('#kValeur', 'Boutique'); await p.click('#fValider');
  const modK = await p.evaluate(() => ({ d: window.Demo.courant().tuiles[5], titre: document.querySelector('#grille .carte[data-k="5"] .sk-titre').textContent,
    lisere: document.querySelector('#grille .carte[data-k="5"]').style.getPropertyValue('--sk-kpi') }));
  A(modK.titre === 'Commandes en boutique' && modK.d.mesure.valeur === 'Boutique' && modK.d.couleur === '#00897b' && modK.lisere === '#00897b'
    && modK.d.suffixe === ' %',
    'KPI modifié : titre et valeur changés, couleur (liseré) et suffixe gardés → ' + JSON.stringify(modK));
  await tuile(p, 0, 'modifier');
  A(await p.evaluate(() => { const j = JSON.parse(document.getElementById('fJson').value); return j.type === 'kpi' && j.titre === 'Commandes'; }),
    'JSON du KPI : sa configuration de tuile (type « kpi »)');
  await p.fill('#fJson', '{ "type": "kpi", "titre": "Sans mesure" }'); await p.click('#fValider');
  A(await p.evaluate(() => /KPI refusé/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open),
    'JSON de KPI incomplet : refusé dans la fenêtre');
  await p.fill('#fJson', '{ "type": "barres", "titre": "x", "dimension": { "champ": "canal" } }'); await p.click('#fValider');
  A(await p.evaluate(() => /indicateur/.test(document.getElementById('dlgErreur').textContent) && document.getElementById('dlgTuile').open
    && window.Demo.courant().tuiles[0].type === 'kpi'),
    'formulaire d’un KPI : un JSON de graphique refusé (le KPI reste un KPI)');
  await p.click('#fAnnuler');
  await tuile(p, 8, 'modifier');
  A(await p.evaluate(() => !document.getElementById('pForm').hidden && ![...document.getElementById('fType').options].some(o => o.value === 'kpi')),
    '✏️ sur un graphique : formulaire du graphique, sans le type « kpi » dans la liste');
  await p.click('#fAnnuler');
  await tuile(p, 1, 'supprimer');
  A(await p.evaluate(() => /Supprimer la tuile/.test(document.getElementById('confTitre').textContent)
    && /Chiffre d'affaires/.test(document.getElementById('confTexte').textContent)), '✕ KPI : confirmation demandée');
  await p.click('#confOk');
  const supK = await p.evaluate(() => ({ n: window.Demo.courant().tuiles.length, msg: document.getElementById('message').textContent,
    bande: document.querySelector('#grille > .bande-kpi').children.length }));
  A(supK.n === 16 && supK.bande === 5 && /Tuile « Chiffre d'affaires » supprimée/.test(supK.msg),
    '✕ KPI : supprimé (5 chiffres dans la bande), message avec « Annuler »');
  A(await p.evaluate(() => document.activeElement === document.querySelector('#message button')),
    '✕ KPI : le « ⋯ » d\'origine a disparu → focus sur « Annuler » du message (pas perdu sur la page)');
  await p.click('#message button');
  A(await p.evaluate(() => window.Demo.courant().tuiles.length === 17 && window.Demo.courant().tuiles[1].titre === "Chiffre d'affaires"
    && /rétablie/.test(document.getElementById('message').textContent)), 'Annuler : KPI rétabli à sa place');
  A(await p.evaluate(() => document.activeElement.id === 'message'), 'Annuler : bouton remplacé par le message → focus sur le message (lu)');
  const tk = () => p.evaluate(() => window.Demo.courant().tuiles.slice(0, 3).map(t => t.titre));
  const k0 = await tk();
  await p.focus('#grille [data-deplacer="0"]'); await p.keyboard.press('ArrowRight');
  const k1 = await tk();
  A(k1[0] === k0[1] && k1[1] === k0[0] && await p.evaluate(() => document.activeElement.dataset.deplacer === '1'),
    '⠿ + → sur un KPI : échangé avec le suivant dans la bande, focus suivi → ' + JSON.stringify(k1));
  await p.click('#message button');
  A(JSON.stringify(await tk()) === JSON.stringify(k0), 'Annuler : ordre des KPI rétabli');

  await fin();
})();
