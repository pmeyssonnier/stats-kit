/* demo/js/app.js — page de démonstration de StatsKit : choix du jeu de données (A, B ou importé), onglets
 * « Graphiques » (tuiles : indicateurs KPI et graphiques) et « Tableau », tuiles proposées automatiquement, bouton
 * « + Ajouter une tuile » (Indicateur (KPI) ou Graphique, chacun son formulaire ; JSON synchronisé, affiché à côté sur demande),
 * thème, palette et nombre de colonnes. Tout reste dans le navigateur (aucun envoi).
 *   Gardés d'une ouverture à l'autre, dans ce navigateur : les PRÉFÉRENCES D'AFFICHAGE (onglet, colonnes, thème, palette, JSON affiché, jeu A / B / C ;
 *   localStorage « statskit-demo.prefs ») et la CONFIGURATION des jeux A, B et C (tuiles modifiées : détail au clic, types,
 *   mesures… ; sélecteurs ; colonnes dérivées ; « statskit-demo.config », bouton « ↺ Tuiles d'origine » pour l'effacer).
 *   Les JEUX IMPORTÉS (données, tuiles, nom) sont gardés dans IndexedDB (js/stockage.js), jusqu'à leur suppression (menu ⋯).
 * Ce fichier garde l'état de la page (jeux, jeu affiché, onglet, préférences), le menu ⋯ du jeu et le rendu des tuiles ; il installe
 *   les modules, qui lisent et appellent l'état par le contexte `ctx` :
 *   DemoFormulaire (js/formulaire.js), DemoSelecteurs (js/selecteurs.js), DemoDerivees (js/derivees.js : colonnes dérivées),
 *   DemoDictionnaire (js/dictionnaire.js : dictionnaire du jeu, réglages proposés), DemoQualite (js/qualite.js : contrôle de qualité),
 *   DemoColonnes (js/colonnes.js : colonnes retirées), puis, avec ces modules (ctx.modules) : DemoImport (js/importer.js : import
 *   CSV / Excel, export Excel, jeux importés rechargés), DemoTuiles (js/tuiles.js : menu ⋯ d'une tuile, déplacer, dupliquer,
 *   supprimer) et DemoOngletTableau (js/onglet-tableau.js : sous-onglets des tableaux, onglets d'outils).
 * Script CLASSIQUE ; dépend aussi de StatsKit (lib/stats-kit.js), DemoSpec, DemoAuto, DemoDonnees, DemoStockage (js/stockage.js),
 *   DemoCartes (js/fonds.js : fonds de carte chargés à la demande).
 */
/* global StatsKit, DemoSpec, DemoAuto, DemoDonnees, DemoCartes, DemoDerivees, DemoSelecteurs, DemoFormulaire, DemoDictionnaire,
   DemoQualite, DemoColonnes, DemoStockage, DemoImport, DemoTuiles, DemoOngletTableau, DemoFiltreCroise, DemoAudit */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var derivationsValides = DemoDerivees.derivationsValides, appliquerDerivees = DemoDerivees.appliquer;   // js/derivees.js
  // Préférences d'affichage : confort propre à ce navigateur, sans effet si le stockage est refusé (navigation privée, file://…).
  var CLE_PREFS = 'statskit-demo.prefs';
  function lireStockage(cle) { try { var p = JSON.parse(localStorage.getItem(cle) || '{}');
    return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; } catch (_e) { return {}; } }
  function ecrireStockage(cle, o) {
    try { if (Object.keys(o).length) localStorage.setItem(cle, JSON.stringify(o)); else localStorage.removeItem(cle); }
    catch (_e) { /* stockage refusé : rien n'est gardé */ }
  }
  var prefs = lireStockage(CLE_PREFS), jeuVoulu = prefs.jeu;   // jeu voulu : peut être un jeu importé, chargé après coup
  function retenir(cle, val) { prefs[cle] = val; ecrireStockage(CLE_PREFS, prefs); }
  // Configuration des jeux A / B / C (tuiles, KPI compris) : gardée telle que modifiée ; { id: { tuiles, … } }, seulement si elle diffère
  // de l'origine. Relue avec la même validation que l'onglet JSON : un jeu dont une tuile est refusée repart de l'origine.
  // Ancien format (liste « kpis » à part) : converti (DemoSpec.migrer, les KPI deviennent des tuiles en tête).
  var CLE_CONFIG = 'statskit-demo.config';
  // Tuile d'un autre jeu (t.jeu) : colonnes de ce jeu pour la validation (js/spec.js) ; undefined tant que les jeux importés ne
  // sont pas rechargés (le jeu peut être l'un d'eux, js/importer.js), null s'il n'existe pas. Appelée avant que imp et jeux (déclarés
  // plus bas) soient prêts, pendant la lecture des configurations gardées : « imp && … && jeux » rend alors undefined (non vérifié).
  DemoSpec.colonnesJeu = function (id) {
    var j = trouverJeu(id);
    return j ? j.colonnes : imp && imp.charges() && jeux ? null : undefined;
  };
  // Tuile gardée (navigateur) : validée comme à l'onglet JSON, sauf une tuile qui lit un AUTRE jeu (t.jeu) : sa structure seulement.
  // Ses colonnes dépendent de ce jeu, qui a pu changer depuis (colonne retirée…) : l'erreur s'affiche alors sur cette seule tuile,
  // au lieu de refuser toute la configuration du tableau de bord (et de la remplacer par les tuiles d'origine).
  function tuileGardeeValide(t, jeu) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return false;
    if (t.jeu != null && t.jeu !== jeu.id) return typeof t.jeu === 'string' && t.jeu !== ''
      && !DemoSpec.erreurs(Object.assign({}, t, { jeu: undefined })).length;
    return !DemoSpec.erreurs(t, jeu.colonnes).length;
  }
  function trouverJeu(id) { return (jeux || []).concat(masques || []).find(function (j) { return j.id === id; }) || null; }
  var configs = lireStockage(CLE_CONFIG), ORIGINE = {}, ajoutsExemples = [];
  // Titres des tuiles d'origine d'un jeu livré : gardés avec sa configuration (« vues ») ; une tuile d'exemple ajoutée par une
  // version suivante de la démo (titre jamais vu) est ajoutée en fin de tableau de bord au lieu de rester cachée par la configuration.
  // Configurations gardées avant les « vues » : seules les tuiles d'exemple ajoutées depuis (PR #56) sont nouvelles. Toute tuile
  // d'exemple ajoutée à un jeu livré existant s'ajoute ICI (sinon une telle configuration la croirait déjà vue et ne l'afficherait pas).
  var EXEMPLES_RECENTS = ['Distribution des âges', 'Canaux par région', 'Revenu médian par mois', 'Espérance de vie des pays en 2025', 'Charge réalisée',
    'Quatre indicateurs deux à deux (2025)', 'Accès à internet par niveau de revenu (2025)',   // jeu D : matrice (PR #88), radar (PR #93)
    '2025 par rapport à 2024', 'Chômage moyen : repères',   // jeu D : KPI variation et objectif (PR #99) ; jeu C : lignes de référence (PR #100)
    'Sous-continents en 2025 : repères',   // jeu D : mise en forme conditionnelle
    'À retenir : population', 'Chômage : le point du mois'];   // jeux D et C : constat
  function titresOrigine(id) { return JSON.parse(ORIGINE[id]).tuiles.map(function (t) { return t.titre; }).filter(Boolean); }
  var jeux = DemoDonnees.jeux.map(function (j) {
    var jeu = Object.assign({ colonnes: Object.keys(j.lignes[0] || {}) }, DemoSpec.migrer(j));
    ORIGINE[j.id] = JSON.stringify({ tuiles: jeu.tuiles, selecteurs: j.selecteurs || [], derivees: j.derivees || [], champs: j.champs || {},
      retirees: j.retirees || [], source: j.source || null });
    var o = JSON.parse(ORIGINE[j.id]), c = DemoSpec.migrer(configs[j.id]);   // copies : les modifications ne touchent pas DemoDonnees
    // colonnes dérivées d'abord : les tuiles gardées peuvent s'en servir
    var okDer = c && (c.derivees == null || (Array.isArray(c.derivees) && derivationsValides(c.derivees, jeu.colonnes)))
      && (c.retirees == null || (Array.isArray(c.retirees)
        && c.retirees.every(function (x) { return jeu.colonnes.indexOf(x) >= 0 && !(c.derivees || o.derivees)
          .some(function (d) { return d.source === x || d.debut === x; }); })));
    jeu.derivees = okDer && c.derivees ? c.derivees : o.derivees; jeu.retirees = okDer && c.retirees ? c.retirees : o.retirees; appliquerDerivees(jeu);
    var ok = okDer && Array.isArray(c.tuiles)
      && c.tuiles.every(function (t) { return tuileGardeeValide(t, jeu); })
      && (c.selecteurs == null || (Array.isArray(c.selecteurs)
        && c.selecteurs.every(function (s) { return !DemoSpec.erreursSelecteur(s, jeu.colonnes).length; })))
      && !DemoSpec.erreursChamps(c.champs, jeu.colonnesDonnees.concat(jeu.derivesAppliquees)).length;   // dictionnaire : colonnes retirées comprises
    if (c && !ok) { delete configs[j.id]; jeu.derivees = o.derivees; jeu.retirees = o.retirees; appliquerDerivees(jeu); }
    if (ok && c !== configs[j.id]) configs[j.id] = c;   // ancien format converti : réécrit tel quel
    if (ok) {   // tuiles d'exemple apparues depuis la configuration gardée
      // Sans « vues » : configuration d'avant les vues (toutes les tuiles d'origine actuelles sauf les exemples récents), ou copie des
      // tuiles d'origine gardée pour ses seules propositions ignorées (« ignorees ») : vues = ses propres tuiles (ajoutées plus bas).
      var vues = Array.isArray(c.vues) ? c.vues : Array.isArray(c.ignorees) ? [] : o.tuiles.map(function (t) { return t.titre; })
        .filter(function (x) { return EXEMPLES_RECENTS.indexOf(x) < 0; });
      vues = vues.concat(c.tuiles.map(function (t) { return t && t.titre; }));   // déjà présente (même titre) : pas de doublon
      var nouvelles = o.tuiles.filter(function (t) { return t.titre && vues.indexOf(t.titre) < 0; });
      if (nouvelles.length) {
        c.tuiles = c.tuiles.concat(nouvelles); configs[j.id] = c;
        ajoutsExemples.push(j.id + ' : ' + nouvelles.map(function (t) { return '« ' + t.titre + ' »'; }).join(', '));
      }
      if (nouvelles.length || !Array.isArray(c.vues)) c.vues = o.tuiles.map(function (t) { return t.titre; }).filter(Boolean);
    }
    jeu.tuiles = ok ? c.tuiles : o.tuiles; jeu.selecteurs = ok && c.selecteurs ? c.selecteurs : o.selecteurs;
    jeu.champs = ok && c.champs ? c.champs : o.champs; jeu.ignorees = ok && Array.isArray(c.ignorees) ? c.ignorees : [];
    // source et date du jeu : celles gardées (configuration d'avant la source : celles d'origine) ; illisibles → celles d'origine
    jeu.source = ok && c.source !== undefined && !DemoSpec.erreursSourceJeu(c.source, jeu.colonnes).length ? c.source : o.source;
    return jeu;
  });
  ecrireStockage(CLE_CONFIG, configs);   // une configuration refusée est effacée
  function etat(jeu) { return { tuiles: jeu.tuiles, selecteurs: jeu.selecteurs || [], derivees: jeu.derivees || [], champs: jeu.champs || {},
    retirees: jeu.retirees || [], source: jeu.source || null }; }
  // Source et date du jeu → réglages StatsKit { source, date } (pied de tuile, ligne sous le titre du tableau de bord)
  function confSource(s) {
    if (!s) return {};
    var c = {}; if (s.texte) c.source = s.lien ? { texte: s.texte, lien: s.lien } : s.texte;
    if (s.date != null) c.date = s.date;
    return c;
  }
  function modifie(jeu) { return Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id) && JSON.stringify(etat(jeu)) !== ORIGINE[jeu.id]; }
  // À appeler après chaque changement de tuile (ajout, modification, suppression, annulation, tuiles automatiques).
  // Propositions ignorées (« ignorees », js/dictionnaire.js) : gardées avec la configuration, sans compter comme une modification.
  function garderConfig(jeu) {
    if (!Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id)) { imp.garder(jeu, false); return; }   // jeu importé : IndexedDB (js/stockage.js)
    var ign = (jeu.ignorees || []).length ? { ignorees: jeu.ignorees } : {};
    if (modifie(jeu)) configs[jeu.id] = Object.assign(etat(jeu), ign, { vues: titresOrigine(jeu.id) });
    else if (ign.ignorees) configs[jeu.id] = Object.assign(JSON.parse(ORIGINE[jeu.id]), ign, { vues: titresOrigine(jeu.id) });
    else delete configs[jeu.id];
    ecrireStockage(CLE_CONFIG, configs);
  }
  // ── Colonnes dérivées (ex. « annee » d'après « mois ») : calculs dans js/derivees.js ──
  // Noms donnés aux jeux livrés et jeux livrés retirés de la liste : gardés dans les préférences (pas dans la configuration :
  // « Tuiles d'origine » ne les touche pas). Un nom vide, trop long ou en double, ou tout retirer, est ignoré.
  var nomsOrigine = {}, masques = [];
  jeux.forEach(function (j) { nomsOrigine[j.id] = j.nom; });
  if (prefs.noms && typeof prefs.noms === 'object') jeux.forEach(function (j) {
    var n = prefs.noms[j.id];
    if (typeof n === 'string' && n.trim() && n.length <= 80
      && !jeux.some(function (x) { return x !== j && x.nom.toLocaleLowerCase('fr') === n.toLocaleLowerCase('fr'); })) { j.nom = n; j.renomme = true; }
  });
  if (Array.isArray(prefs.masques)) {
    var retires = jeux.filter(function (j) { return prefs.masques.indexOf(j.id) >= 0; });
    if (retires.length < jeux.length) retires.forEach(function (j) { masques.push(j); jeux.splice(jeux.indexOf(j), 1); });
  }
  var courant = jeux[0], onglet = 'graphes', analyse = [];
  var palettePage = '', garderDico = true;   // palette de la page ; garder les couleurs du dictionnaire du jeu
  // Tuile sans ses propres couleurs (détail compris) : la palette de la page les remplace, le dictionnaire du jeu les remet ensuite
  function sansCouleursTuile(t) { var r = StatsKit.sansCouleurs(t);
    if (t.detail && typeof t.detail === 'object') r.detail = StatsKit.sansCouleurs(t.detail); return r; }

  var esc = StatsKit.esc;   // échappement HTML : celui de la bibliothèque (une seule définition)
  // Message sous le bandeau ; action facultative = bouton (ex. « Annuler » après une suppression).
  function message(txt, genre, action) {
    var m = $('message'); m.textContent = txt || ''; m.className = 'message' + (genre ? ' ' + genre : ''); m.hidden = !txt;
    if (action) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lien'; b.textContent = action.libelle;
      // une seule fois : un 2ᵉ clic (double clic, clic répété avant que le message soit remplacé) ne refait pas l'action
      var fait = false;
      b.addEventListener('click', function () { if (fait) return; fait = true; b.disabled = true; action.fn(); focusSiPerdu(); });
      m.appendChild(document.createTextNode(' ')); m.appendChild(b);
    }
  }
  // Focus perdu (l'élément qui l'avait a disparu : tuile supprimée, bouton « Annuler » remplacé par le message suivant) : il va
  // sur le bouton du message (« Annuler »), sinon sur le message lui-même, lu par les lecteurs d'écran ; Tab repart de là.
  function focusSiPerdu() {
    var a = document.activeElement, m = $('message');
    if ((a && a !== document.body && a.isConnected) || m.hidden) return;
    var b = m.querySelector('button'); if (b) b.focus(); else { m.tabIndex = -1; m.focus(); }
  }

  // ── Sélecteur de jeu ─────────────────────────────────────────────────────────
  // Liste des jeux : affichée par ordre alphabétique des noms (accents et nombres compris : « Loyers 2 » avant « Loyers 10 ») ;
  // l'ordre interne (jeux livrés puis importés) ne change pas.
  function parNom(l) { return l.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom, 'fr', { numeric: true, sensitivity: 'base' }); }); }
  DemoSpec.parNom = parNom;
  function majSelecteur() {
    $('selJeu').innerHTML = parNom(jeux).map(function (j) { return '<option value="' + esc(j.id) + '"' + (j === courant ? ' selected' : '') + '>'
      + esc(j.nom) + '</option>'; }).join('');
    fermerMenu(false); fermerNom();
  }
  function importe(jeu) { return !Object.prototype.hasOwnProperty.call(ORIGINE, jeu.id); }
  function garderNomsMasques() {
    var noms = {}; jeux.concat(masques).forEach(function (j) { if (!importe(j) && j.nom !== nomsOrigine[j.id]) noms[j.id] = j.nom; });
    prefs.noms = noms; prefs.masques = masques.map(function (j) { return j.id; }); ecrireStockage(CLE_PREFS, prefs);
  }
  // ── Menu ⋯ du jeu : Renommer, Supprimer, Rétablir les jeux de démonstration (flèches, Échap, clic à côté) ──
  // Menu déroulant (bouton aria-haspopup + liste role="menu") : flèches, Début / Fin, Échap (focus rendu au bouton), Tab, clic à côté.
  // avant() prépare les entrées à l'ouverture. Sert au menu ⋯ du jeu et au bouton « + Ajouter une tuile » (Indicateur ou Graphique).
  // Clic à côté d'un menu ouvert : un seul écouteur sur la page pour tous les menus (MENUS), qui referme ceux dont le clic est sorti.
  var MENUS = [];
  document.addEventListener('click', function (e) {
    MENUS.forEach(function (m) { if (!m.liste.hidden && !m.liste.contains(e.target) && !m.bouton.contains(e.target)) m.fermer(false); });
  });
  function menuDeroulant(bouton, liste, avant) {
    function items() { return Array.prototype.filter.call(liste.querySelectorAll('[role="menuitem"]'), function (b) { return !b.hidden; }); }
    function ouvrir() {
      if (avant) avant();
      liste.style.left = liste.style.right = ''; liste.hidden = false; bouton.setAttribute('aria-expanded', 'true');
      // Gardé dans l'écran : recalé sur l'autre bord du bouton s'il déborde
      var r = liste.getBoundingClientRect(), w = document.documentElement.clientWidth;
      if (r.right > w) { liste.style.left = 'auto'; liste.style.right = '0'; } else if (r.left < 0) { liste.style.left = '0'; liste.style.right = 'auto'; }
      var l = items(); if (l.length) l[0].focus();   // garde : un menu dont toutes les entrées seraient masquées
    }
    function fermer(focus) {
      if (liste.hidden) return;
      liste.hidden = true; bouton.setAttribute('aria-expanded', 'false'); if (focus) bouton.focus();
    }
    bouton.addEventListener('click', function () { if (liste.hidden) ouvrir(); else fermer(true); });
    bouton.addEventListener('keydown', function (e) { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && liste.hidden) { e.preventDefault(); ouvrir(); } });
    liste.addEventListener('keydown', function (e) {
      var l = items(), i = l.indexOf(document.activeElement);
      if (e.key === 'Tab') { fermer(true); return; }   // focus rendu au bouton : la tabulation repart de lui (élément suivant)
      if (!l.length && e.key !== 'Escape') return;      // toutes les entrées masquées : rien à parcourir
      if (e.key === 'Escape') { e.preventDefault(); fermer(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); l[e.key === 'Home' ? 0 : l.length - 1].focus(); }
    });
    // Focus sorti du menu par un autre moyen (clic ailleurs, raccourci du navigateur…) : le menu se referme.
    liste.addEventListener('focusout', function (e) {
      if (!liste.hidden && e.relatedTarget && !liste.contains(e.relatedTarget) && !bouton.contains(e.relatedTarget)) fermer(false);
    });
    MENUS.push({ bouton: bouton, liste: liste, fermer: fermer });
    return { fermer: fermer };
  }
  function preparerMenuJeu() {
    var seul = jeux.length < 2;
    $('mSupprimer').setAttribute('aria-disabled', String(seul));
    $('mSupprimer').title = seul ? 'Il faut garder au moins un jeu de données.' : '';
    $('mOrigine').hidden = !modifie(courant);
    $('mRetablir').hidden = !masques.length;
    $('mRetablir').textContent = '↺ Rétablir les jeux de démonstration (' + masques.length + ')';
  }
  function fermerMenu(focus) { if (menuJeu) menuJeu.fermer(focus); }
  // Suppression (après confirmation) : un jeu livré est seulement retiré de la liste (rétablissable) ; un jeu importé est oublié.
  function demanderSuppressionJeu() {
    if (jeux.length < 2) { message('Il faut garder au moins un jeu de données.', 'alerte'); return; }
    var jeu = courant;
    confirmer('Supprimer le jeu de données ?', importe(jeu)
      ? '« ' + jeu.nom + ' » et ses données importées seront retirés de la page. Pour le retrouver ensuite, il faudra réimporter le fichier.'
      : '« ' + jeu.nom + ' » sera retiré de la liste. Il pourra être rétabli par le menu ⋯ › « Rétablir les jeux de démonstration ».',
    'Supprimer', function () { supprimerJeu(jeu); });
  }
  function supprimerJeu(jeu) {
    var k = jeux.indexOf(jeu); if (k < 0 || jeux.length < 2) return;
    jeux.splice(k, 1); if (!importe(jeu)) { masques.push(jeu); garderNomsMasques(); } else DemoStockage.oublier(jeu.id);
    choisir(jeux[Math.max(0, k - 1)]); $('selJeu').focus();
    message('Jeu « ' + jeu.nom + ' » supprimé.', 'ok', { libelle: 'Annuler', fn: function () {
      if (jeux.indexOf(jeu) >= 0) return;   // déjà rétabli (ex. « Rétablir les jeux de démonstration » entre-temps)
      var m = masques.indexOf(jeu); if (m >= 0) masques.splice(m, 1);
      if (nomPris(jeu.nom, jeu)) jeu.nom = nomUnique(jeu.nom);
      jeux.splice(Math.min(k, jeux.length), 0, jeu); garderNomsMasques(); if (importe(jeu)) imp.garder(jeu, true);
      choisir(jeu); message('Jeu « ' + jeu.nom + ' » rétabli.', 'ok');
    } });
  }
  function retablirJeux() {
    var n = masques.length; if (!n) return;
    masques.splice(0).forEach(function (j) {
      if (nomPris(j.nom, j)) j.nom = nomUnique(j.nom);
      var ordre = DemoDonnees.jeux.map(function (x) { return x.id; }), i = ordre.indexOf(j.id), pos = 0;   // à sa place parmi les jeux livrés
      while (pos < jeux.length && !importe(jeux[pos]) && ordre.indexOf(jeux[pos].id) < i) pos++;
      jeux.splice(pos, 0, j);
    });
    garderNomsMasques(); majSelecteur(); $('selJeu').focus();
    message(n + (n > 1 ? ' jeux de démonstration rétablis.' : ' jeu de démonstration rétabli.'), 'ok');
  }
  // Renommer n'importe quel jeu : nom non vide, unique (casse ignorée) parmi les jeux, retirés compris. Jeu livré : nom gardé
  // dans le navigateur ; tout jeu renommé : nom écrit dans l'export Excel (repris au réimport).
  function nomPris(nom, sauf) { var n = nom.toLocaleLowerCase('fr'); return jeux.concat(masques)
    .some(function (j) { return j !== sauf && j.nom.toLocaleLowerCase('fr') === n; }); }
  function nomUnique(nom) { var n = nom, k = 2; while (nomPris(n)) n = nom + ' (' + (k++) + ')'; return n; }
  function ouvrirNom() {
    $('selJeu').parentNode.hidden = true; $('formNom').hidden = false;
    $('nomJeu').value = courant.nom; $('nomJeu').focus(); $('nomJeu').select();
  }
  function fermerNom() { $('formNom').hidden = true; $('selJeu').parentNode.hidden = false; }
  function renommer(nom) {
    nom = String(nom || '').replace(/\s+/g, ' ').trim();
    if (!nom) { message('Le nom du jeu ne peut pas être vide.', 'alerte'); return false; }
    if (nomPris(nom, courant)) { message('Un autre jeu s’appelle déjà « ' + nom + ' ».', 'alerte'); return false; }
    var avant = courant.nom; courant.nom = nom; courant.renomme = importe(courant) || nom !== nomsOrigine[courant.id];
    if (!importe(courant)) garderNomsMasques(); else imp.garder(courant, false);
    majSelecteur(); $('selJeu').focus();
    if (nom !== avant) message('Jeu renommé : « ' + nom + ' »' + (importe(courant) ? ' (gardé dans l’export Excel).' : '.'), 'ok'); else message('');
    return true;
  }
  function choisir(jeu) { courant = jeu; fondsEchec = {}; tab.oublier(); jeuVoulu = null; retenir('jeu', jeu.id); form.oublier(); sel.replier();
    analyse = DemoAuto.colonnes(jeu.lignes); majSelecteur(); rendu(); }

  // ── Onglets ──────────────────────────────────────────────────────────────────
  function majOnglets() {
    document.querySelectorAll('#ongletsPage [role="tab"]').forEach(function (b) {
      var actif = b.dataset.onglet === onglet; b.setAttribute('aria-selected', actif ? 'true' : 'false'); b.tabIndex = actif ? 0 : -1;
    });
    $('pGraphes').hidden = onglet !== 'graphes'; $('pTableau').hidden = onglet !== 'tableau';
  }

  // ── Onglet Tableau : sous-onglets des tableaux de données, onglets d'outils → js/onglet-tableau.js ──

  // ── Sélecteurs (barre au-dessus des onglets) et hiérarchies (fenêtre « Niveaux ») → js/selecteurs.js ──
  // ── Colonnes dérivées : fenêtre « Créer une colonne dérivée » (onglet Tableau) → js/derivees.js ──

  // ── Rendu ────────────────────────────────────────────────────────────────────
  // Fonds de carte chargés à la demande (js/fonds.js) : une carte dont le fond manque affiche « Chargement… » ; la page est
  // redessinée à son arrivée (un seul rendu pour plusieurs fonds). Échec (connexion) : dit sur les tuiles ; nouvel essai quand on
  // change de jeu ou d'onglet (jamais en boucle).
  var fondsEchec = {}, renduFonds = null;
  function attendreFonds(t) {
    var noms = DemoCartes.manquants(t); if (!noms.length) return null;
    var e = noms.filter(function (n) { return fondsEchec[n]; })[0];
    if (e) return { erreur: true, texte: 'Carte impossible à dessiner : ' + fondsEchec[e] + ' Changer d’onglet ou de jeu pour réessayer.' };
    noms.forEach(function (n) {
      DemoCartes.charger(n).catch(function (err) { fondsEchec[n] = err.message; }).then(function () {
        if (!renduFonds) renduFonds = setTimeout(function () { renduFonds = null; rendu(); }, 0);
      });
    });
    return { texte: 'Chargement du fond de carte…' };
  }
  // Tuiles dessinées, par position : { api, lignes, conf } (menu ⋯ › Données (CSV), js/tuiles.js). La liste est REMPLACÉE à chaque
  // rendu : les modules la relisent par ctx.apis() à chaque usage, sans la garder dans une variable.
  var apis = [];
  function rendu() {
    sel.viderCache();
    var page = sel.lignesPour(null), nf = page.length !== courant.lignes.length || sel.actifs().length;
    $('description').textContent = courant.description || '';
    // source et date du jeu (date d'une colonne : la plus récente de tout le jeu, filtres compris ou non)
    var piedJeu = StatsKit.pied(confSource(courant.source), courant.lignes);
    $('sourceJeu').innerHTML = piedJeu; $('sourceJeu').hidden = !piedJeu;
    $('resume').textContent = (nf ? page.length.toLocaleString('fr-BE') + ' lignes retenues sur ' : '')
      + courant.lignes.length.toLocaleString('fr-BE') + ' lignes · ' + courant.colonnes.length + ' colonnes · '
      + courant.tuiles.length + ' tuile' + (courant.tuiles.length > 1 ? 's' : '');
    croise.valider(); majOnglets(); sel.barre(); croise.pastille(); dico.bandeau();
    var mod = modifie(courant); $('btnOrigine').hidden = !mod; $('origineTableau').hidden = !mod;   // onglets Graphiques et Tableau
    if (onglet === 'tableau') { tab.dessiner(page); return; }   // onglet Tableau : js/onglet-tableau.js
    var grille = $('grille'), bande = null, champsJeu = DemoSpec.champsDuJeu(courant);
    grille.innerHTML = ''; apis = [];
    courant.tuiles.forEach(function (t, k) {
      var carte = document.createElement('section');
      // KPI d'un seul chiffre (sans dimension ni mesures) : les tuiles qui se suivent forment une BANDE sur toute la largeur, où elles se rangent
      // côte à côte, sur une ou plusieurs lignes selon la place ; tout autre tuile ferme la bande.
      var chiffre = t.type === 'kpi' && !t.dimension && !t.mesures;
      if (chiffre && !bande) { bande = document.createElement('div'); bande.className = 'bande-kpi'; grille.appendChild(bande); }
      if (!chiffre) bande = null;
      var nom = esc(t.titre || t.type);
      // KPI : tuile compacte (dans sa bande) ; une liste de chiffres (dimension) prend la place d'un graphique
      carte.className = 'carte' + (t.type === 'kpi' ? ' carte-kpi' + (chiffre ? '' : ' kpi-liste') : '') + (t.large ? ' large' : '')
        + (form.enEdition(k) ? ' en-edition' : '');
      carte.innerHTML = '<div class="bloc"></div>';
      (chiffre ? bande : grille).appendChild(carte);
      if (t.type === 'kpi' && t.couleur) carte.style.setProperty('--sk-kpi', t.couleur);   // liseré du KPI
      var bloc = carte.querySelector('.bloc');
      if (t.largeurLibelles) bloc.style.setProperty('--sk-lbl', t.largeurLibelles + 'px');
      // Données de la tuile : celles du jeu courant, ou d'un autre jeu (t.jeu : tuiles de plusieurs jeux dans un même tableau de bord)
      var src = t.jeu && t.jeu !== courant.id ? trouverJeu(t.jeu) : courant, autre = src !== courant, f = [], pb = '';
      if (!src) pb = imp.charges() ? 'Jeu de données « ' + t.jeu
        + ' » introuvable (supprimé ?). Modifiez la tuile pour choisir un autre jeu, ou supprimez-la.' : 'Chargement du jeu de données…';
      else if (autre) { var ej = DemoSpec.erreurs(t, src.colonnes); if (ej.length) pb = 'Tuile impossible à dessiner avec « ' + src.nom + ' » : ' + ej[0]; }
      var attente = !pb && attendreFonds(t);   // carte dont le fond n'est pas encore là : dessinée à son arrivée
      if (attente) bloc.innerHTML = '<div class="sk-entete"><div class="sk-titre">' + nom + '</div></div><p class="'
        + (attente.erreur ? 'erreur' : 'vide attente-fond') + '">' + esc(attente.texte) + '</p>';
      else if (pb) bloc.innerHTML = '<div class="sk-entete"><div class="sk-titre">' + nom + '</div></div><p class="erreur">' + esc(pb) + '</p>';
      else {
        var baseT = DemoSpec.lignesDe(t, autre ? sel.lignesJeu(src, t) : sel.lignesPour(t)), fc = croise.pour(t, src);
        var lignesT = fc ? fc(baseT) : baseT;   // filtrage croisé : clic dans une autre tuile
        // dictionnaire du jeu (libellés, couleurs, ordre, noms) ; valeurs d'une série sans « valeurs » : celles de tout le jeu (stables quand on filtre)
        // Palette de la page (tuile sans palette propre) : elle remplace les couleurs écrites dans la tuile ; celles du dictionnaire du jeu
        // (« Libellés et couleurs ») sont gardées, sauf si « Couleurs des libellés » est décoché (la palette remplace alors tout).
        var pal = t.palette == null && palettePage, dico = pal && garderDico, base = dico ? sansCouleursTuile(t) : t;
        var conf = DemoSpec.versConfig(DemoSpec.avecChamps(base, autre ? DemoSpec.champsDuJeu(src) : champsJeu, DemoSpec.lignesDe(t, src.lignes)));
        if (pal) { conf.palette = palettePage; conf.imposerPalette = !dico; }
        // Source et date : celles de la tuile (visibles) ; sinon celles de son jeu, dans l'image exportée seulement ; source: false → aucune
        if (t.source == null && t.date == null && src.source) Object.assign(conf, confSource(src.source), { pied: 'image' });
        // Gantt sans « avancement.sur » : échelle (0–1 ou 0–100) lue sur TOUTES les lignes du jeu, pas sur les lignes filtrées
        var av = conf.type === 'gantt' && conf.avancement;
        if (av && av.champ && av.sur !== 1 && av.sur !== 100) {
          conf.avancement = Object.assign({}, av,
            { sur: DemoSpec.lignesDe(t, src.lignes).some(function (r) { var n = DemoSpec.nombre(r[av.champ]); return n != null && n > 1; }) ? 100 : 1 });
        }
        // Sélecteurs qui filtrent cette tuile (valeurs retenues) ; une carte filtrée se cadre sur la sélection (pas sur tout le fond)
        f = autre ? sel.actifsPour(src, t) : sel.actifs().filter(function (s) { return !(t.horsSelecteurs || []).includes(sel.cle(s)); });
        if (f.length && conf.cadrage === 'fond') conf.cadrage = 'donnees';
        if (f.length && conf.cleFond) conf.sansDonnee = false;   // carte de zones filtrée : seulement les zones retenues (ex. les pays du continent)
        // Filtrage croisé : un clic sur un élément filtre les autres tuiles (js/filtre-croise.js) ; tuile source : éléments retenus marqués
        var chC = autre ? [] : croise.champs(conf, t);
        if (chC.length) {
          conf.auClic = function (it, api, e) { return croise.clic(t, chC, conf, it, e, api); };
          var ret = croise.retenus(t); if (ret) conf.retenus = ret;
        }
        conf.auRepli = function (nomSvg) { message('Image enregistrée en SVG (« ' + nomSvg + ' ») : ce navigateur refuse l’export PNG.', 'alerte'); };
        try { apis[k] = { api: StatsKit.bloc(bloc, lignesT, conf), lignes: lignesT, conf: conf, base: baseT, src: src, tuile: t }; }
        catch (e) { bloc.innerHTML = '<p class="erreur">Tuile impossible à dessiner : ' + esc(e.message) + '</p>'; }
      }
      // « ⋯ » en haut à droite : menu des actions (data-sk-hors-image : absent de l'image exportée) ; le ⬇ PNG de StatsKit est masqué (CSS), le menu le
      // déclenche
      var tete = bloc.querySelector('.sk-entete');
      if (!tete) { tete = document.createElement('div'); tete.className = 'sk-entete'; tete.innerHTML = '<div class="sk-titre">' + nom + '</div>';
        bloc.insertBefore(tete, bloc.firstChild); }
      var act = document.createElement('span'); act.className = 'tuile-actions'; act.setAttribute('data-sk-hors-image', '');
      // ⠿ poignée (à gauche du titre) : glisser (souris ou doigt) pour déplacer la tuile, ou flèches du clavier ; ⧉ dupliquer
      carte.dataset.k = k;
      var poi = document.createElement('span'); poi.className = 'tuile-poignee-zone'; poi.setAttribute('data-sk-hors-image', '');
      poi.innerHTML = '<button type="button" class="tuile-ico tuile-poignee" data-deplacer="' + k
        + '" title="Déplacer (glisser, ou flèches ← → du clavier)" aria-label="Déplacer la tuile « ' + nom + ' » (position ' + (k + 1) + ' sur '
          + courant.tuiles.length + ', flèches pour la déplacer)">⠿</button>';
      tete.insertBefore(poi, tete.firstChild);   // poignée à gauche, devant le titre
      // Un seul « ⋯ » pour toutes les tuiles (KPI et graphiques) : Modifier, Dupliquer, Image, Données (CSV), Largeur, Supprimer
      act.innerHTML = '<button type="button" class="tuile-ico tuile-menu-btn" data-menu-tuile="' + k
        + '" aria-haspopup="menu" aria-expanded="false" title="Actions" aria-label="Actions de la tuile « ' + nom + ' »">⋯</button>';
      tete.appendChild(act);
      // Tuile d'un autre jeu : son nom sous le titre (aussi dans l'image exportée)
      if (autre && src) {
        var srcNote = document.createElement('p'); srcNote.className = 'tuile-source'; srcNote.textContent = '📂 ' + src.nom;
          srcNote.title = 'Données du jeu « ' + src.nom + ' »';
        tete.parentNode.insertBefore(srcNote, tete.nextSibling);
      }
      // Sélecteurs qui filtrent cette tuile : rappelés sous le titre (pas dans un KPI d'un chiffre : la barre des sélecteurs suffit)
      if (f.length && !chiffre) {
        var note = document.createElement('p'); note.className = 'tuile-filtre';
        note.textContent = '🔎 ' + f.map(function (s) { return sel.nom(s) + ' : ' + sel.resume(s, 4); }).join(' · ');
        tete.parentNode.insertBefore(note, tete.nextSibling);
      }
      if (apis[k]) noteCroise(carte, apis[k]);
    });
    if (!courant.tuiles.length) grille.innerHTML = '<p class="vide">Aucune tuile. Ajoutez une tuile ou générez les tuiles automatiques.</p>';
    form.maj(); if (audit) audit.maj();
  }

  // Filtre croisé qui touche une tuile : rappelé sous le titre, après les autres rappels (pas dans un KPI d'un chiffre : la pastille des
  // filtres suffit)
  function noteCroise(carte, a) {
    var n = carte.querySelector(':scope > .bloc > .tuile-croise');
    var chiffre = carte.classList.contains('carte-kpi') && !carte.classList.contains('kpi-liste');
    var txt = chiffre ? '' : croise.note(a.tuile, a.src);
    if (!txt) { if (n) n.remove(); return; }
    if (!n) {
      var bloc = carte.querySelector(':scope > .bloc'), avant = bloc.querySelectorAll(':scope > .sk-entete, :scope > .tuile-source, :scope > .tuile-filtre');
      n = document.createElement('p'); n.className = 'tuile-filtre tuile-croise';
      var der = avant[avant.length - 1]; if (der) der.after(n); else bloc.prepend(n);
    }
    n.textContent = txt;
  }
  // Filtre croisé changé (clic dans une tuile, ✕ de la pastille) : chaque tuile reçoit ses lignes (maj : légende, tri, réglages gardés),
  // la tuile source marque ses éléments retenus ; la page n'est pas redessinée.
  function majCroise() {
    croise.valider(); croise.pastille();
    apis.forEach(function (a, k) {
      if (!a || !a.api) return;
      var carte = document.querySelector('#grille .carte[data-k="' + k + '"]'), ret = croise.retenus(a.tuile);
      if (a.conf.auClic) a.api.retenir(ret);
      var fc = croise.pour(a.tuile, a.src), l = fc ? fc(a.base) : a.base;
      if (l !== a.lignes) { a.lignes = l; a.api.maj(l); }   // tuile source : ses lignes entières (inchangées s'il ne l'était pas déjà)
      if (carte) noteCroise(carte, a);
    });
    if (audit) audit.maj();
  }

  // Confirmation (fenêtre modale) : `fn` n'est appelée que sur « Supprimer » (aussitôt, au clic) ; Échap ou « Annuler » ne font
  // rien et rendent le focus au bouton d'origine. Le focus va d'abord sur « Annuler » : Entrée par réflexe ne supprime rien.
  // Après « Supprimer », si le bouton d'origine a disparu et que `fn` n'a pas placé le focus : « Annuler » du message (focusSiPerdu).
  var aConfirmer = null, retourConfirmer = null;
  function confirmer(titre, texte, ok, fn) {
    var d = $('dlgConfirmer'); $('confTitre').textContent = titre; $('confTexte').textContent = texte; $('confOk').textContent = ok;
    aConfirmer = fn; retourConfirmer = document.activeElement; d.returnValue = ''; d.showModal(); $('confNon').focus();
  }
  $('confOk').addEventListener('click',
    function (e) {
      e.preventDefault(); var f = aConfirmer; aConfirmer = null; $('dlgConfirmer').close('oui'); if (f) f();
      // L'action a pu déplacer le focus (ex. sélecteur de jeu) ; sinon retour à l'élément d'origine s'il est encore visible,
      // à défaut sur le message (bouton « Annuler »).
      var a = document.activeElement;
      var r = retourConfirmer, perdu = !a || a === document.body || !a.isConnected;
      if (perdu && r && r.isConnected && r.offsetParent) r.focus();
      focusSiPerdu();
    });
  $('dlgConfirmer').addEventListener('close', function () {
    if (aConfirmer) { aConfirmer = null; if (retourConfirmer && retourConfirmer.isConnected) retourConfirmer.focus(); }
  });


  // Modules de la page (js/formulaire.js, js/selecteurs.js, js/derivees.js) : ce qu'ils lisent et appellent d'app.js passe par ce contexte.
  var ctx = {
    courant: function () { return courant; },
    reanalyser: function (jeu) { if (jeu === courant) analyse = DemoAuto.colonnes(jeu.lignes); },
    analyse: function () { return analyse; }, choisir: function (jeu) { choisir(jeu); },
    jeux: function () { return jeux; }, jeu: function (id) { return trouverJeu(id); },
    garderConfig: garderConfig, rendu: function () { rendu(); }, majCroise: function () { majCroise(); }, message: message,
    libSelecteur: function (s) { return sel.cle(s); },
    appliquerDerivees: appliquerDerivees, voirOutil: function (o, focus) { tab.voirOutil(o, focus); },
    // pour js/importer.js, js/tuiles.js et js/onglet-tableau.js
    prefs: prefs, retenir: retenir, masques: function () { return masques; }, majSelecteur: function () { majSelecteur(); },
    nomPris: function (nom, sauf) { return nomPris(nom, sauf); }, nomUnique: function (nom) { return nomUnique(nom); },
    jeuVoulu: function () { return jeuVoulu; }, tuileGardeeValide: tuileGardeeValide,
    confirmer: function (titre, texte, ok, fn) { confirmer(titre, texte, ok, fn); }, apis: function () { return apis; },
  };
  var form = DemoFormulaire.installer(ctx), sel = DemoSelecteurs.installer(ctx), derivees = DemoDerivees.installer(ctx),
    dico = DemoDictionnaire.installer(ctx), qual = DemoQualite.installer(ctx), cols = DemoColonnes.installer(ctx);
  ctx.retirerColonnes = function (noms) { return cols.retirer(noms); };   // contrôle de qualité : « Retirer la colonne » (vide)
  // Modules qui se servent des précédents : import / export, actions sur les tuiles, onglet Tableau.
  ctx.modules = { form: form, sel: sel, derivees: derivees, dico: dico, qual: qual, cols: cols };
  var imp = DemoImport.installer(ctx), tab = DemoOngletTableau.installer(ctx), croise = DemoFiltreCroise.installer(ctx);
  var tuiles = DemoTuiles.installer(ctx);
  // Audit du tableau de bord (js/audit.js) : « Placer en haut » déplace la tuile (avec « Annuler ») ; « Source et date » ouvre son outil
  ctx.deplacerTuile = function (de, vers) { tuiles.deplacer(de, vers); };
  ctx.voirSource = function () { onglet = 'tableau'; retenir('onglet', onglet); rendu(); tab.voirOutil('source', true); };
  var audit = DemoAudit.installer(ctx);


  // ── Évènements ───────────────────────────────────────────────────────────────
  $('version').textContent = 'v' + StatsKit.version;
  var menuJeu = menuDeroulant($('btnMenuJeu'), $('menuJeu'), preparerMenuJeu);
  // « + Ajouter une tuile » : Indicateur (KPI) ou Graphique, chacun son formulaire ; le menu se ferme en rendant le focus au bouton,
  // que la fenêtre lui rendra à sa fermeture
  var menuAjout = menuDeroulant($('btnAjout'), $('menuAjout'));
  $('mAjoutTuile').addEventListener('click', function () { menuAjout.fermer(true); form.ouvrir('tuile'); });
  $('mAjoutKpi').addEventListener('click', function () { menuAjout.fermer(true); form.ouvrir('kpi'); });
  $('mRenommer').addEventListener('click', function () { fermerMenu(false); ouvrirNom(); });
  $('mSupprimer').addEventListener('click', function () {
    if (this.getAttribute('aria-disabled') === 'true') { fermerMenu(true); message('Il faut garder au moins un jeu de données.', 'alerte'); return; }
    fermerMenu(true); demanderSuppressionJeu();
  });
  $('mRetablir').addEventListener('click', function () { fermerMenu(false); retablirJeux(); });
  $('formNom').addEventListener('submit', function (e) { e.preventDefault(); renommer($('nomJeu').value); });
  $('nomAnnuler').addEventListener('click', function () { fermerNom(); message(''); $('btnMenuJeu').focus(); });
  $('nomJeu').addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); fermerNom(); message(''); $('btnMenuJeu').focus(); } });
  $('selJeu').addEventListener('change', function () { choisir(jeux.find(function (j) { return j.id === $('selJeu').value; })); message(''); });
  // Bouton (et non <label for>) : atteignable au clavier, il ouvre le choix du fichier.
  $('btnAuto').addEventListener('click', function () {
    var p = DemoAuto.proposer(courant.lignes); courant.tuiles = p.tuiles; garderConfig(courant);
      message('Tuiles proposées automatiquement d’après les colonnes.', 'ok'); rendu();
  });
  // Retour aux tuiles d'origine d'un jeu livré, avec « Annuler » : bouton de l'onglet Graphiques, de l'onglet Tableau et menu ⋯ du jeu.
  // Le bouton cliqué disparaît (jeu non modifié) : le focus va sur « Annuler » du message.
  $('btnOrigine').addEventListener('click', origine);
  $('btnOrigineT').addEventListener('click', origine);
  $('mOrigine').addEventListener('click', function () { fermerMenu(false); origine(); });
  function origine() {
    var jeu = courant, avant = { tuiles: jeu.tuiles, selecteurs: jeu.selecteurs, derivees: jeu.derivees, champs: jeu.champs,
      retirees: jeu.retirees, source: jeu.source }, o = JSON.parse(ORIGINE[jeu.id]);
    jeu.tuiles = o.tuiles; jeu.selecteurs = o.selecteurs; jeu.derivees = o.derivees; jeu.champs = o.champs; jeu.retirees = o.retirees;
    jeu.source = o.source;
      appliquerDerivees(jeu); analyse = DemoAuto.colonnes(jeu.lignes); garderConfig(jeu); rendu();
    message('Tuiles d’origine rétablies.', 'ok', { libelle: 'Annuler', fn: function () {
      if (courant !== jeu) choisir(jeu);
      jeu.tuiles = avant.tuiles; jeu.selecteurs = avant.selecteurs; jeu.derivees = avant.derivees; jeu.champs = avant.champs;
        jeu.retirees = avant.retirees; jeu.source = avant.source; appliquerDerivees(jeu);
      if (courant === jeu) analyse = DemoAuto.colonnes(jeu.lignes); garderConfig(jeu); rendu(); message('Modifications rétablies.', 'ok');
    } });
    var a = document.activeElement, b = $('message').querySelector('button');   // bouton cliqué masqué (jeu non modifié) : « Annuler »
    if (b && (!a || a === document.body || a.offsetParent === null)) b.focus();
  }
  form.voirJson(prefs.json === true);
  $('btnJson').addEventListener('click', function () { var oui = $('pJson').hidden; form.voirJson(oui); retenir('json', oui); if (oui) $('fJson').focus(); });
  $('ongletsPage').addEventListener('click', function (e) {
    var b = e.target.closest('[role="tab"]'); if (!b) return; onglet = b.dataset.onglet; retenir('onglet', onglet); fondsEchec = {}; rendu(); b.focus();
  });
  $('ongletsPage').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onglet = onglet === 'graphes' ? 'tableau' : 'graphes'; retenir('onglet', onglet); fondsEchec = {}; rendu();
      document.querySelector('#ongletsPage [role="tab"][aria-selected="true"]').focus();
  });
  // Thème : celui choisi (bouton, gardé) ; sinon celui du système, suivi en direct tant qu'aucun choix n'est gardé.
  var themeSysteme = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function theme(t) {
    var sombre = t === 'dark';
    document.documentElement.setAttribute('data-theme', sombre ? 'dark' : 'light');
    $('btnTheme').setAttribute('aria-pressed', String(sombre));
  }
  $('btnTheme').addEventListener('click', function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; theme(t); retenir('theme', t);
  });
  function colonnes(n) {
    var b = document.querySelector('#choixCols button[data-cols="' + CSS.escape(String(n)) + '"]'); if (!b) return;
    $('grille').setAttribute('data-cols', String(n));
    document.querySelectorAll('#choixCols button').forEach(function (x) {
      x.classList.toggle('actif', x === b);
      x.setAttribute('aria-pressed', String(x === b));
    });
  }
  $('selPalette').innerHTML = form.optionsPalette('Couleurs des tuiles');
  // Palette de la page : seulement un nom de StatsKit.PALETTES (pas « constructor » ou « toString », hérités : préférence abîmée)
  function palette(nom) { palettePage = typeof nom === 'string' && Object.prototype.hasOwnProperty.call(StatsKit.PALETTES, nom) ? nom : ''; $('selPalette').value = palettePage;
    form.apercu($('apercuPalette'), palettePage); $('lblDico').hidden = !palettePage; }
  $('selPalette').addEventListener('change', function () { palette(this.value); retenir('palette', palettePage); rendu(); });
  $('chkDico').addEventListener('change', function () { garderDico = this.checked; retenir('couleursDico', garderDico); rendu(); });
  $('choixCols').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-cols]'); if (!b) return;
    colonnes(b.getAttribute('data-cols')); retenir('cols', b.getAttribute('data-cols'));
  });

  // Reprise des préférences (valeurs inconnues ignorées)
  if (prefs.theme === 'dark' || prefs.theme === 'light') theme(prefs.theme);
  else if (themeSysteme) theme(themeSysteme.matches ? 'dark' : 'light');
  if (themeSysteme && themeSysteme.addEventListener) themeSysteme.addEventListener('change',
    function (e) { if (prefs.theme !== 'dark' && prefs.theme !== 'light') theme(e.matches ? 'dark' : 'light'); });
  if (['1', '2', '3'].indexOf(String(prefs.cols)) >= 0) colonnes(prefs.cols);
  if (typeof prefs.palette === 'string') palette(prefs.palette);
  if (prefs.couleursDico === false) { garderDico = false; $('chkDico').checked = false; }
  if (prefs.onglet === 'graphes' || prefs.onglet === 'tableau') onglet = prefs.onglet;
  courant = jeux.find(function (j) { return j.id === prefs.jeu; }) || courant;

  var voulu = jeuVoulu;
  window.Demo = { jeux: jeux, choisir: choisir, importer: imp.importer, courant: function () { return courant; }, rendu: rendu };   // tests : API non stable
  choisir(courant);
  jeuVoulu = voulu;   // un jeu importé voulu est choisi à son chargement, si l'on n'a pas choisi un autre jeu entre-temps
  window.Demo.charges = imp.recharger();   // promesse : nombre de jeux importés rechargés (tests)
  // Après le premier rendu, exprès : ce message d'information remplace un éventuel message du rendu (moins utile au démarrage).
  if (ajoutsExemples.length) message('Nouvelles tuiles d’exemple ajoutées à vos tableaux de bord (jeu ' + ajoutsExemples.join(' ; jeu ') + ').', 'ok');
})();
