/* demo/js/dictionnaire.js — DICTIONNAIRE DU JEU de la démo (libellés, couleurs, ordre et nom affiché de chaque colonne, réglés une
 * fois pour toutes les tuiles) et PROPOSITIONS AUTOMATIQUES d'après les colonnes du jeu.
 *   Calculs (sans état) :
 *     propositions(jeu) → [{ id, texte, appliquer(jeu) }] : ce qui manque au jeu, d'après ses colonnes :
 *       - codes pays (ISO3 / ISO2, js/pays.js) : leurs noms (« BEL » → « Belgique ») dans le dictionnaire, sauf si une autre colonne
 *         donne déjà les noms ;
 *       - colonnes dérivées sous-continent et continent d'un pays (code ou nom), sauf si le jeu en a déjà une ;
 *       - sélecteur hiérarchique continent › sous-continent › pays ;
 *       - sexe (M / F, H / F, 1 / 2, Homme / Femme…) : libellés « Hommes », « Femmes » et couleurs ;
 *       - âge (nombres entiers de 0 à 120) : colonne de tranches d'âge (0 – 14 ans, 15 – 24 ans… 75 ans et +) ;
 *       - time to do (export d'enquête Statbel : « periode_debut » et « date_statut », ou des colonnes de dates semblables) : colonne
 *         dérivée des jours entre le début et la réalisation, tuile KPI (délai moyen et médian) et histogramme des délais, filtrés sur
 *         les réalisés si une colonne « realise » (0 / 1) existe.
 *     Une proposition ignorée (« Ne plus proposer ») ne revient pas : son id est gardé dans jeu.ignorees.
 *   installer(ctx) → { bandeau(), listeChamps() } : bandeau « Réglages proposés » (au-dessus des filtres) et fenêtre « Libellés et
 *     couleurs » (onglet Tableau). ctx (fourni par app.js) : courant(), reanalyser(jeu), garderConfig(jeu), rendu(), message(txt, genre,
 *     action), appliquerDerivees(jeu).
 * Script CLASSIQUE ; expose window.DemoDictionnaire ; dépend de StatsKit (esc), DemoSpec, DemoPays, DemoDerivees.
 */
/* global StatsKit, DemoSpec, DemoPays, DemoDerivees */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;
  var propre = function (o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); };

  // ── Propositions ───────────────────────────────────────────────────────────
  var SEXES = {   // valeur (en minuscules) → Hommes / Femmes
    m: 'H', h: 'H', 1: 'H', homme: 'H', hommes: 'H', masculin: 'H', male: 'H', man: 'H', men: 'H',
    f: 'F', 2: 'F', femme: 'F', femmes: 'F', feminin: 'F', féminin: 'F', female: 'F', woman: 'F', women: 'F',
  };
  var GENRE_SEXE = { H: { libelle: 'Hommes', couleur: '#1a237e' }, F: { libelle: 'Femmes', couleur: '#c2185b' } };
  var NOM_SEXE = /^(sexe|genre|sex|gender)$/i, NOM_AGE = /^(age|âge)(_|$)|(^|_)(age|âge)$/i;
  // Time to do : colonne du début (« periode_debut », « debut_vague », « start_date »…) puis de la réalisation, par ordre de préférence
  var NOM_DEBUT = /(^|_)(d[ée]but|start|begin)(_|$)/i;
  var NOM_FIN = [/r[ée]alis/i, /^date_statut$/i, /^date$/i, /(^|_)date(_|$)(?!.*(d[ée]but|fin|start|end))/i];

  function echantillon(jeu, c) {
    var v = []; jeu.lignes.some(function (r) { var x = r[c]; if (x !== '' && x != null) v.push(x); return v.length >= 2000; }); return v;
  }
  function distinctes(v) { return Array.from(new Set(v.map(String))); }
  // Colonne dont presque toutes les valeurs distinctes sont dans « liste » (ex. les continents) : le jeu l'a déjà.
  function colonneDe(jeu, liste, sauf) {
    var l = liste.map(function (x) { return x.toLowerCase(); });
    return jeu.colonnes.find(function (c) {
      if (c === sauf) return false;
      var d = distinctes(echantillon(jeu, c)); return d.length >= 2 && d.filter(function (x) { return l.indexOf(x.toLowerCase()) >= 0; })
        .length >= d.length * 0.9;
    }) || null;
  }
  function nomLibre(jeu, voulu, autre) { return jeu.colonnes.indexOf(voulu) < 0 ? voulu : jeu.colonnes.indexOf(autre) < 0 ? autre : null; }
  function derivee(jeu, source, calcul) { return (jeu.derivees || []).find(function (d) { return d.source === source && d.calcul === calcul; }) || null; }

  function propositions(jeu) {
    var out = [], ign = jeu.ignorees || [], champs = jeu.champs || {}, base = DemoDerivees.colonnesBase(jeu);
    var ajouter = function (p) { if (ign.indexOf(p.id) < 0) out.push(p); };
    // Colonnes de pays (codes ou noms), dans l'ordre du jeu ; une colonne de noms « jumelle » d'une colonne de codes (pays / iso3) est
    // celle que montre la hiérarchie.
    var genres = {};
    if (root.DemoPays) base.forEach(function (c) { var g = DemoPays.reconnaitre(echantillon(jeu, c)); if (g) genres[c] = g; });
    var codes = Object.keys(genres).filter(function (c) { return genres[c] !== 'nom'; }),
      noms = Object.keys(genres).filter(function (c) { return genres[c] === 'nom'; });
    var P = root.DemoPays, contExistant = colonneDe(jeu, P ? P.CONTINENTS : []),
      scExistant = colonneDe(jeu, P ? P.SOUS_CONTINENTS.map(function (s) { return s.nom; }) : []);
    var source = codes[0] || noms[0];   // UNE colonne de pays donne la géographie (la première : les autres pays du jeu ont la leur à la main)
    codes.forEach(function (c) {
      var E = DemoSpec.entreeChamp(champs, c);
      if ((E && E.libelles && Object.keys(E.libelles).length) || noms.length || derivee(jeu, c, 'pays')) return;
      var n = distinctes(echantillon(jeu, c)).length;
      ajouter({ id: 'pays-noms:' + c, texte: 'Noms des pays de « ' + c + ' » (' + n + ' codes, ex. BEL → Belgique), dans le dictionnaire du jeu',
        appliquer: function (j) {
          var lib = {};
          distinctes(echantillon(j, c)).forEach(function (v) { var p = DemoPays.chercher(v); if (p) lib[v] = p.nom; });
          var e = Object.assign({}, (j.champs || {})[c]); e.libelles = Object.assign(lib, e.libelles);
          if (!e.nom && !/pays|country|iso/i.test(c)) e.nom = c.charAt(0).toUpperCase() + c.slice(1);
          j.champs = Object.assign({}, j.champs); j.champs[c] = e;
        } });
    });
    if (source) {
      var sc = scExistant || (derivee(jeu, source, 'sous_continent') || {}).nom, ct = contExistant || (derivee(jeu, source, 'continent') || {}).nom;
      var nomSc = sc || nomLibre(jeu, 'sous_continent', 'sous_continent_' + source), nomCt = ct || nomLibre(jeu, 'continent', 'continent_' + source);
      var manque = [];
      if (!sc && nomSc) manque.push({ nom: nomSc, source: source, calcul: 'sous_continent' });
      if (!ct && nomCt) manque.push({ nom: nomCt, source: source, calcul: 'continent' });
      var creer = function (j) {
        manque.forEach(function (d) { if (!(j.derivees || []).some(function (x) { return x.nom === d.nom; })) j.derivees = (j.derivees || [])
          .concat([Object.assign({}, d)]); });
      };
      if (manque.length) {
        ajouter({ id: 'pays-regions:' + source, texte: 'Colonne' + (manque.length > 1 ? 's' : '') + ' '
          + manque.map(function (d) { return '« ' + d.nom + ' »'; }).join(' et ')
          + ' d’après « ' + source + ' » (ex. Europe de l’Ouest, Europe)', appliquer: creer });
      }
      var feuille = codes.length && noms.length ? noms[0] : source, niv = [nomCt, nomSc, feuille];
      var deja = (jeu.selecteurs || []).some(function (s) { return Array.isArray(s.niveaux) && s.niveaux.indexOf(feuille) >= 0 && s.niveaux.length >= 3; });
      if (nomCt && nomSc && !deja) {
        ajouter({ id: 'pays-hier:' + source, texte: 'Sélecteur hiérarchique ' + niv.join(' › ') + ' (cocher un continent retient tous ses pays)',
          appliquer: function (j) {
            creer(j);
            // une hiérarchie plus courte sur les mêmes pays (continent › pays) est remplacée, avec ce qui y était retenu
            var vieux = (j.selecteurs || []).filter(function (s) { return Array.isArray(s.niveaux) && s.niveaux.indexOf(feuille) >= 0; });
            j.selecteurs = (j.selecteurs || []).filter(function (s) { return vieux.indexOf(s) < 0; }).concat([{ niveaux: niv.slice(), chemins: [] }]);
          } });
      }
    }
    // Sexe : deux valeurs reconnues (M / F, 1 / 2, Homme / Femme…), sans libellés dans le dictionnaire
    base.filter(function (c) { return NOM_SEXE.test(c); }).forEach(function (c) {
      var d = distinctes(echantillon(jeu, c)), E = DemoSpec.entreeChamp(champs, c);
      if (d.length < 2 || d.length > 3 || (E && E.libelles && Object.keys(E.libelles).length)) return;
      var g = d.map(function (v) { return SEXES[v.toLowerCase()]; });
      if (g.indexOf('H') < 0 || g.indexOf('F') < 0 || g.some(function (x) { return !x; })) return;
      ajouter({ id: 'sexe:' + c, texte: 'Libellés et couleurs de « ' + c + ' » : '
        + d.map(function (v) { return v + ' → ' + GENRE_SEXE[SEXES[v.toLowerCase()]].libelle; }).join(', '),
        appliquer: function (j) {
          var e = Object.assign({}, (j.champs || {})[c]); e.libelles = Object.assign({}, e.libelles); e.couleurs = Object.assign({}, e.couleurs);
          if (!e.nom) e.nom = 'Sexe';
          d.forEach(function (v) { var x = GENRE_SEXE[SEXES[v.toLowerCase()]]; if (!propre(e.libelles, v)) e.libelles[v] = x.libelle;
            if (!propre(e.couleurs, v)) e.couleurs[v] = x.couleur; });
          j.champs = Object.assign({}, j.champs); j.champs[c] = e;
        } });
    });
    // Âge : nombres entiers de 0 à 120, assez de valeurs différentes, pas encore de tranches
    base.filter(function (c) { return NOM_AGE.test(c); }).forEach(function (c) {
      var v = echantillon(jeu, c).map(DemoSpec.nombre).filter(function (x) { return x != null; });
      if (v.length < 10 || !v.every(function (x) { return Number.isInteger(x) && x >= 0 && x <= 120; }) || new Set(v).size < 8
        || derivee(jeu, c, 'tranches')) return;
      var nom = nomLibre(jeu, 'tranche_' + c, 'tranches_' + c); if (!nom) return;
      var classes = DemoSpec.classesDepuisBornes([15, 25, 35, 45, 55, 65, 75], 0, true, 'ans');
      ajouter({ id: 'age:' + c, texte: 'Colonne « ' + nom + ' » : tranches de « ' + c + ' » (' + classes.map(function (k) { return k[2]; }).join(', ') + ')',
        appliquer: function (j) { if (!(j.derivees || []).some(function (x) { return x.nom === nom; })) j.derivees = (j.derivees || [])
          .concat([{ nom: nom, source: c, calcul: 'tranches', classes: classes }]); } });
    });
    // Time to do : une date de début (« periode_debut », « debut »…) et une date de réalisation (« date_statut », « date_realisation »…)
    var jours = function (c) {
      var v = echantillon(jeu, c); return v.length >= 5 && v.filter(function (x) { return DemoSpec.jourDe(x) != null; }).length >= v.length * 0.8;
    };
    var datesJ = base.filter(jours), deb = datesJ.filter(function (c) { return NOM_DEBUT.test(c); })[0];
    var fin = deb && NOM_FIN.map(function (re) { return datesJ.filter(function (c) { return c !== deb && re.test(c); })[0]; }).filter(Boolean)[0];
    if (fin && !(jeu.derivees || []).some(function (d) { return d.calcul === 'jours'; })) {
      var nomT = nomLibre(jeu, 'time_to_do', 'time_to_do_' + fin);
      var real = base.filter(function (c) { return /^r[ée]alis[ée]e?s?$/i.test(c); }).filter(function (c) {
        var d = distinctes(echantillon(jeu, c)); return d.length && d.every(function (x) { return x === '0' || x === '1'; }); })[0];
      if (nomT) {
        ajouter({ id: 'ttd:' + fin, texte: 'Time to do : colonne « ' + nomT + ' » (jours de « ' + deb + ' » à « ' + fin + ' »), tuile KPI'
          + ' (délai moyen et médian) et histogramme des délais' + (real ? ', des seules lignes « ' + real + ' » = 1' : ''),
          appliquer: function (j) {
            if (!(j.derivees || []).some(function (x) { return x.nom === nomT; })) j.derivees = (j.derivees || [])
              .concat([{ nom: nomT, source: fin, calcul: 'jours', debut: deb }]);
            var f = real ? { champ: real, valeur: 1 } : null, avecF = function (t) { if (f) t.filtre = Object.assign({}, f); return t; };
            var jr = { decimales: 1, suffixe: ' j' }, ts = (j.tuiles || []).slice(), k = 0;
            while (k < ts.length && ts[k].type === 'kpi') k++;
            ts.splice(k, 0, avecF({ type: 'kpi', titre: '⏱️ Time to do', mesures: [
              Object.assign({ libelle: 'Délai moyen', mesure: { type: 'moyenne', champ: nomT } }, jr),
              Object.assign({ libelle: 'Délai médian', mesure: { type: 'mediane', champ: nomT }, couleur: '#ef6c00' }, jr)] }));
            ts.push(avecF({ type: 'histogramme', titre: 'Time to do : répartition des délais', sousTitre: 'Jours entre « ' + deb + ' » et « ' + fin
              + ' », par semaine', dimension: { champ: nomT, pas: 7 }, mesure: { type: 'compte' }, couleur: '#ef6c00',
              axes: { x: { titre: 'Jours' }, y: { titre: 'Lignes', decimales: 0 } } }));
            j.tuiles = ts;
          } });
      }
    }
    return out;
  }

  // ── Interface ──────────────────────────────────────────────────────────────
  function installer(ctx) {
    var cache = { jeu: null, cle: '', liste: [] };
    function lesPropositions() {
      var j = ctx.courant(), cle = JSON.stringify([j.colonnes, j.champs, j.derivees, j.selecteurs, j.ignorees]);
      if (cache.jeu !== j || cache.cle !== cle) cache = { jeu: j, cle: cle, liste: propositions(j) };
      return cache.liste;
    }
    // Bandeau replié : « 💡 N réglages proposés » ; déplié : une case par proposition, « Appliquer » et « Ne plus proposer ».
    function bandeau() {
      var p = lesPropositions(), b = $('propositions');
      b.hidden = !p.length;
      if (!p.length) return;
      $('propTitre').textContent = p.length + ' réglage' + (p.length > 1 ? 's proposés' : ' proposé') + ' d’après les colonnes de ce jeu';
      var coches = {}; $('propListe').querySelectorAll('input').forEach(function (i) { coches[i.value] = i.checked; });
      $('propListe').innerHTML = p.map(function (x) {
        return '<li><label><input type="checkbox" value="' + esc(x.id) + '"' + (coches[x.id] === false ? '' : ' checked') + '> ' + esc(x.texte)
          + '</label></li>';
      }).join('');
      majOk();
    }
    function majOk() { $('propOk').disabled = !$('propListe').querySelector('input:checked'); }
    function instantane(j) { return { champs: j.champs, derivees: j.derivees, selecteurs: j.selecteurs, ignorees: j.ignorees, tuiles: j.tuiles }; }
    function retablir(j, a) { j.champs = a.champs; j.derivees = a.derivees; j.selecteurs = a.selecteurs; j.ignorees = a.ignorees; j.tuiles = a.tuiles;
      ctx.appliquerDerivees(j); ctx.reanalyser(j); ctx.garderConfig(j); ctx.rendu(); }
    $('propListe').addEventListener('change', majOk);
    $('propOk').addEventListener('click', function () {
      var j = ctx.courant(), avant = instantane(j), ids = Array.from($('propListe').querySelectorAll('input:checked')).map(function (i) { return i.value; });
      var choisies = lesPropositions().filter(function (x) { return ids.indexOf(x.id) >= 0; });
      if (!choisies.length) return;
      choisies.forEach(function (x) { x.appliquer(j); });
      ctx.appliquerDerivees(j); ctx.reanalyser(j); ctx.garderConfig(j); $('propositions').open = false; ctx.rendu();
      ctx.message(choisies.length + ' réglage' + (choisies.length > 1 ? 's appliqués' : ' appliqué') + ' : '
        + choisies.map(function (x) { return x.texte.replace(/ \(.*$/, ''); }).join(' ; ') + '.', 'ok',
        { libelle: 'Annuler', fn: function () { retablir(j, avant); ctx.message('Réglages retirés.', 'ok'); } });
    });
    $('propIgnorer').addEventListener('click', function () {
      var j = ctx.courant(), avant = instantane(j);
      j.ignorees = (j.ignorees || []).concat(lesPropositions().map(function (x) { return x.id; }));
      ctx.garderConfig(j); ctx.rendu();
      ctx.message('Ces réglages ne seront plus proposés pour ce jeu.', 'ok',
        { libelle: 'Annuler', fn: function () { retablir(j, avant); ctx.message('Réglages proposés de nouveau.', 'ok'); } });
    });

    // ── Fenêtre « Libellés et couleurs » d'une colonne ──
    var MAX_LIGNES = 200, retour = null;
    // Couleurs des enquêtes Statbel (relevées dans l'application d'enquêtes), données aux valeurs les plus fréquentes d'abord
    var STATBEL = ['#1a237e', '#00897b', '#f9a825', '#6a1b9a', '#c62828', '#2e7d32', '#0277bd', '#ef6c00', '#5d4037', '#c2185b', '#9e9d24',
      '#4527a0', '#00838f', '#e64a19', '#283593', '#afb42b'];
    function palettePage() { var s = $('selPalette'), k = (s && s.value) || 'defaut',
        p = Object.prototype.hasOwnProperty.call(StatsKit.PALETTES, k) ? StatsKit.PALETTES[k] : StatsKit.PALETTES.defaut;
      return p.length ? p : STATBEL; }
    function mini(pal) { return pal.slice(0, 6).map(function (c) { return '<b style="background:' + esc(c) + '"></b>'; }).join(''); }
    function valeursDe(c) {   // [valeur, nombre de lignes], les plus fréquentes d'abord
      var n = new Map(); ctx.courant()
        .lignes.forEach(function (r) { var v = r[c]; if (v == null || v === '') return; v = String(v); n.set(v, (n.get(v) || 0) + 1); });
      return Array.from(n.entries()).sort(function (a, b) { return b[1] - a[1]; });
    }
    function ouvrir(c) {
      var cols = ctx.courant().colonnes;
      $('chColonne').innerHTML = cols.map(function (x) {
        var E = (ctx.courant().champs || {})[x];
        return '<option value="' + esc(x) + '">' + esc(x) + (E ? ' — réglée' : '') + '</option>';
      }).join('');
      $('chColonne').value = c && cols.indexOf(c) >= 0 ? c : cols[0];
      $('dlgChamp').querySelector('[data-pal="statbel"] i').innerHTML = mini(STATBEL);
      $('dlgChamp').querySelector('[data-pal="page"] i').innerHTML = mini(palettePage());
      retour = document.activeElement; remplir(); $('dlgChamp').showModal();
    }
    function couleurHex(c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : /^#[0-9a-f]{3}$/i.test(c || '') ? '#'
      + c.slice(1).split('').map(function (x) { return x + x; }).join('') : '#888888'; }
    function remplir() {
      var c = $('chColonne').value, E = DemoSpec.entreeChamp(ctx.courant().champs, c) || {}, lib = E.libelles || {}, cou = E.couleurs || {};
      var vals = valeursDe(c), ordre = Array.isArray(E.ordre) ? E.ordre.map(String) : null, trop = vals.length > MAX_LIGNES;
      vals = vals.slice(0, MAX_LIGNES);
      var rang = function (v) { var i = ordre ? ordre.indexOf(v[0]) : -1; return i < 0 ? 1e9 : i; };
      vals.sort(function (a, b) { return rang(a) - rang(b); });   // ordre imposé, sinon les plus fréquentes d'abord (tri stable)
      $('chNom').value = E.nom || ''; $('chNom').placeholder = c;
      $('chOrdre').checked = !!ordre;
      $('chPays').hidden = !(root.DemoPays && DemoPays.reconnaitre(vals.map(function (v) { return v[0]; }))
        && DemoPays.reconnaitre(vals.map(function (v) { return v[0]; })) !== 'nom');
      // Une ligne par valeur : pastille de couleur (hachurée : pas de couleur imposée), libellé, valeur · effectif, ↑ ↓
      $('chValeurs').innerHTML = vals.map(function (v) {
        var k = v[0], a = esc(k), aCoul = propre(cou, k), hex = couleurHex(cou[k]);
        return '<li class="ch-valeur" data-v="' + a + '" data-n="' + v[1] + '"' + (aCoul ? ' data-coul="' + hex + '"' : '') + '>'
          + '<label class="ch-pastille' + (aCoul ? '' : ' vide') + '"' + (aCoul ? ' style="background:' + hex + '"' : '') + ' title="Couleur de ' + a + '">'
          + '<input type="color" class="ch-coul-v" value="' + hex + '" aria-label="Couleur de ' + a + (aCoul ? '' : ' (aucune imposée)') + '"></label>'
          + '<div class="ch-texte"><input type="text" class="ch-lib" value="' + esc(propre(lib, k) ? lib[k] : '') + '" placeholder="' + a
            + '" aria-label="Libellé de ' + a + '">'
          + '<small>' + a + ' · ' + v[1].toLocaleString('fr-BE') + '</small></div>'
          + '<div class="ch-deplacer"><button type="button" data-monter aria-label="Monter ' + a
            + '">↑</button><button type="button" data-descendre aria-label="Descendre ' + a + '">↓</button></div></li>';
      }).join('');
      apercuCouleurs();
      $('chEtat').textContent = !vals.length ? 'Cette colonne est vide.' : trop ? 'Seules les ' + MAX_LIGNES
        + ' valeurs les plus fréquentes sont listées ; les réglages des autres sont gardés.' : vals.length + ' valeur' + (vals.length > 1 ? 's' : '') + '.';
      $('chEffacer').disabled = !propre(ctx.courant().champs, c);
    }
    $('chColonne').addEventListener('change', remplir);
    // Couleur d'une valeur (null : aucune imposée) ; barre d'aperçu : une part par valeur, à la taille de son effectif, dans l'ordre de la liste
    function couleur(li, c) {
      var p = li.querySelector('.ch-pastille'), i = li.querySelector('.ch-coul-v'), a = li.dataset.v;
      if (c) { li.dataset.coul = c; i.value = c; p.style.background = c; p.classList.remove('vide'); i.setAttribute('aria-label', 'Couleur de ' + a); }
      else { delete li.dataset.coul; p.style.background = ''; p.classList.add('vide'); i.setAttribute('aria-label', 'Couleur de ' + a + ' (aucune imposée)'); }
    }
    function apercuCouleurs() {
      var l = Array.from($('chValeurs').children);
      // Propriétés posées une à une (une couleur illisible est ignorée par le navigateur, rien n'entre dans du HTML)
      $('chApercu').replaceChildren.apply($('chApercu'), l.map(function (li) {
        var i = document.createElement('i'); i.style.flex = String(+li.dataset.n || 1); if (li.dataset.coul) i.style.background = li.dataset.coul; return i;
      }));
      $('chApercu').hidden = !l.length;
    }
    $('chValeurs').addEventListener('input', function (e) {   // choisir une couleur l'impose
      if (e.target.classList.contains('ch-coul-v')) { couleur(e.target.closest('li'), e.target.value); apercuCouleurs(); }
    });
    // Palette en un clic : Statbel ou celle de la page, la 1ʳᵉ couleur à la valeur la plus fréquente ; « Sans couleur » les retire toutes
    $('dlgChamp').querySelector('.ch-palettes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pal]'); if (!b) return;
      var pal = b.dataset.pal === 'statbel' ? STATBEL : b.dataset.pal === 'page' ? palettePage() : null;
      var l = Array.from($('chValeurs').children).sort(function (x, y) { return (+y.dataset.n) - (+x.dataset.n); });
      l.forEach(function (li, i) { couleur(li, pal ? couleurHex(pal[i % pal.length]) : null); });
      apercuCouleurs();
      $('chEtat').textContent = pal ? 'Couleurs « ' + b.textContent.trim() + ' » données aux ' + l.length
        + ' valeurs, de la plus fréquente à la plus rare.' : 'Plus aucune couleur imposée.';
    });
    $('chTri').addEventListener('click', function () {
      var ul = $('chValeurs');
      Array.from(ul.children).sort(function (x, y) { return (+y.dataset.n) - (+x.dataset.n); }).forEach(function (li) { ul.appendChild(li); });
      $('chOrdre').checked = true; apercuCouleurs();
    });
    $('chValeurs').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var tr = b.closest('li'), haut = b.hasAttribute('data-monter'), voisin = haut ? tr.previousElementSibling : tr.nextElementSibling;
      if (!voisin) return;
      if (haut) tr.parentNode.insertBefore(tr, voisin); else tr.parentNode.insertBefore(voisin, tr);
      $('chOrdre').checked = true; b.focus(); apercuCouleurs();
    });
    $('chPays').addEventListener('click', function () {
      $('chValeurs').querySelectorAll('li').forEach(function (tr) {
        var p = DemoPays.chercher(tr.dataset.v), i = tr.querySelector('.ch-lib'); if (p && !i.value) i.value = p.nom;
      });
    });
    // Réglages lus dans la fenêtre → entrée du dictionnaire (null : plus rien) ; les valeurs non listées gardent les leurs.
    function lireEntree(c) {
      var E = DemoSpec.entreeChamp(ctx.courant().champs, c) || {}, lib = Object.assign({}, E.libelles), cou = Object.assign({}, E.couleurs), ordre = [];
      $('chValeurs').querySelectorAll('li').forEach(function (tr) {
        var v = tr.dataset.v, l = tr.querySelector('.ch-lib').value.trim();
        if (l && l !== v) lib[v] = l; else delete lib[v];
        if (tr.dataset.coul) cou[v] = tr.dataset.coul; else delete cou[v];
        ordre.push(v);
      });
      var e = {}, nom = $('chNom').value.trim();
      if (nom && nom !== c) e.nom = nom;
      if (Object.keys(lib).length) e.libelles = lib;
      if (Object.keys(cou).length) e.couleurs = cou;
      if ($('chOrdre').checked && ordre.length) e.ordre = ordre;
      return Object.keys(e).length ? e : null;
    }
    function enregistrer(c, e) {
      var j = ctx.courant(), avant = j.champs;
      j.champs = Object.assign({}, j.champs); if (e) j.champs[c] = e; else delete j.champs[c];
      ctx.garderConfig(j); ctx.rendu(); listeChamps();
      ctx.message(e ? 'Colonne « ' + c
        + ' » : libellés et couleurs enregistrés, utilisés par toutes les tuiles et les sélecteurs.' : 'Réglages de « ' + c + ' » effacés.', 'ok',
        { libelle: 'Annuler', fn: function () { j.champs = avant; ctx.garderConfig(j); ctx.rendu(); listeChamps();
          ctx.message('Réglages de « ' + c + ' » rétablis.', 'ok'); } });
    }
    $('chEffacer').addEventListener('click', function () { var c = $('chColonne').value; $('dlgChamp').close('non'); enregistrer(c, null); });
    $('dlgChamp').addEventListener('close', function () {
      if ($('dlgChamp').returnValue === 'oui') { var c = $('chColonne').value; enregistrer(c, lireEntree(c)); }
      if (retour && retour.isConnected) retour.focus();
    });
    $('btnChamps').addEventListener('click', function () { ouvrir(null); });
    // Pastilles des colonnes (onglet Tableau › Libellés et couleurs) : les colonnes réglées d'abord (●), puis les autres ; un clic ouvre la
    // fenêtre sur la colonne.
    function listeChamps() {
      var ch = ctx.courant().champs || {}, cols = ctx.courant().colonnes, regle = function (c) { return propre(ch, c); };
      var l = cols.filter(regle).concat(cols.filter(function (c) { return !regle(c); }));
      $('listeChamps').innerHTML = l.map(function (c) {
        var r = regle(c);
        return '<li><button type="button" class="ch-ouvrir' + (r ? ' regle' : '') + '" data-champ="' + esc(c) + '" title="'
          + esc(r ? DemoSpec.resumeChamp(c, ch[c]) : c + ' : pas encore réglée') + '">'
          + esc(DemoSpec.nomColonne(ch, c)) + (r ? '<span class="sr-only"> (réglée)</span>' : '') + '</button></li>';
      }).join('');
    }
    $('listeChamps').addEventListener('click', function (e) { var b = e.target.closest('[data-champ]'); if (b) ouvrir(b.dataset.champ); });
    return { bandeau: bandeau, listeChamps: listeChamps, ouvrir: ouvrir };
  }

  root.DemoDictionnaire = { propositions: propositions, installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
