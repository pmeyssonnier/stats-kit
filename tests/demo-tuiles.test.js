/*
 * tests/demo-tuiles.test.js — démonstration de StatsKit : actions sur les tuiles et les KPI : ✏️ modifier (formulaire, JSON), ✕ supprimer + Annuler, ⧉ dupliquer, ⠿ déplacer.
 * Données fictives. Lancer :  CHROMIUM_PATH=… node tests/demo-tuiles.test.js   (toutes les suites : npm test)
 */
const { A } = require('./_harness');
const { ouvrirDemo, choisirJeu } = require('./_demo');

(async () => {
  const { p, fin } = await ouvrirDemo();
  await choisirJeu(p, 'B');   // état de départ : jeu B (5 tuiles, 6 KPI)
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
  await p.click('#btnAjout'); await p.click('#mAjoutKpi');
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

  await fin();
})();
