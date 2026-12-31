  // ── Bloc complet ─────────────────────────────────────────────────────────────
  var HERITE = ['palette', 'imposerPalette', 'textes', 'traduire', 'format', 'langue', 'adaptatif'];
  // Dessin des types à préparation propre : x = { lignes, cf, C, o, filtrer, S (séries ou null) } → { items, html } ou { refus }.
  var DESSINS = {
    nuage: function (x) { return { items: [], html: htmlNuage(preparerNuage(x.lignes, x.cf, x.C, x.filtrer, x.S), x.o) }; },
    matrice: function (x) {
      var n = variablesMatrice(x.cf).length;
      if (n < 2 || n > MATRICE_MAX) return { refus: x.C.T('matriceVariables', { n: n, max: MATRICE_MAX }) };
      var r = htmlMatrice(preparerMatrice(x.lignes, x.cf, x.C, x.filtrer, x.S), x.o);
      // infobulles des points écrites au survol (infobulle : data-sk-tipf + fonction tipf du SVG)
      return { items: [], html: r.html, apres: function (corps) { var s = corps.querySelector('svg.sk-matrice'); if (s && r.tip) s.skTipf = r.tip; } };
    },
    radar: dessinRadar,
    bulles: function (x) { var d = preparerBulles(x.lignes, x.cf, x.C, x.filtrer, x.S); return { items: d.items, html: htmlBulles(d, x.o) }; },
    gantt: function (x) {
      var d = preparerGantt(x.lignes, x.cf, x.C, x.filtrer, x.S);
      // Infobulle de chaque barre : ses propres mesures (une réunion d'un comité : sa charge, pas celle des 7) ; la rangée garde
      // le total de ses lignes (détail, lecteurs d'écran par la bande cliquable).
      if (x.cf.infobulle) d.items.forEach(function (it) {
        it.info = lignesInfo(it.lignes, x.cf.infobulle, x.C);
        it.barres.forEach(function (b) { b.info = it.barres.length > 1 ? lignesInfo([b.r], x.cf.infobulle, x.C) : it.info; });
      });
      return { items: d.items, html: htmlGantt(d, Object.assign({}, x.o, { langue: x.C.langue, aujourdhui: x.cf.aujourdhui,
        defilement: x.cf.defilement })) };
    },
    heatmap: function (x) { var it = preparerHeatmap(x.lignes, x.cf, x.C); return { items: it, html: htmlHeatmap(it, x.o) }; },
    carte: function (x) { var d = preparerCarte(x.lignes, x.cf, x.C); return { items: d.items, html: htmlCarte(d, x.o) }; },
    sankey: function (x) { var d = preparerSankey(x.lignes, x.cf, x.C); return d.negatif
      ? { refus: x.C.T('negatif') } : { items: [], html: htmlSankey(d, x.o) }; },
    kpi: dessinKpi, jauge: dessinJauge,
    table: function (x) { var d = preparerTable(x.lignes, x.cf, x.C, x.tri); return { items: d.rangs, html: htmlTable(d, x.o, x.tri) }; },
    resultat: dessinResultat, graphe: dessinGraphe,
    croise: function (x) { var c = preparerCroise(x.lignes, x.cf, x.C); return { items: c.concat(c.totL, c.totK, [c.total]), html: htmlCroise(c, x.o) }; },
  };
  // Indicateur (type 'kpi') : sans dimension, UN chiffre (la mesure sur toutes les lignes) ; avec une dimension, un chiffre par
  // valeur (top N, ordre, classes : comme des barres) ; ou PLUSIEURS mesures (mesures: [{ libelle, mesure, decimales?, suffixe?,
  // format?, couleur? }], sans dimension) rangées côte à côte, chacune avec son libellé, son format et la couleur de son chiffre.
  // Toute mesure (part d'une valeur, min, max compris) ; decimales, suffixe ou format(n), couleur (liseré ; aussi le chiffre avec
  // chiffreEnCouleur: true), info (texte) et
  // infobulle (mesures). Avec un détail, le chiffre (ou chaque chiffre) est cliquable.
  function dessinKpi(x) {
    var cf = x.cf, C = x.C, o = x.o;
    var texteDe = function (d) { return texteMesure(d, C); };
    var txt = texteDe(cf);
    // chiffreEnCouleur : le chiffre prend aussi la couleur du liseré (--sk-kpi ; défaut : encre du texte)
    var style = (cf.chiffreEnCouleur ? ' data-sk-chiffre="couleur"' : '') + (cf.couleur ? ' style="--sk-kpi:' + cssCouleur(cf.couleur) + '"' : '');
    // positionLibelle : 'dessus' | 'dessous' — place du libellé par rapport au chiffre. Défaut : un chiffre seul garde son libellé
    // en titre du bloc (au-dessus) ; plusieurs chiffres (mesures, dimension), chacun son libellé dessous. Un chiffre seul en 'dessous' :
    // le titre quitte l'en-tête et passe sous le chiffre (dans la tuile).
    var pos = cf.positionLibelle === 'dessus' || cf.positionLibelle === 'dessous' ? cf.positionLibelle : null;
    // sous : définition qui porte sousTexte (le bloc, ou une entrée de « mesures ») ; tendance : mini-courbe (un seul chiffre)
    var chiffre = function (it, lib, t, sous, tendance) {
      t = t || txt;
      var tip = [lib ? it.libelle + ' : ' + t(it.valeur) : '', lib && it.cle !== 'kpi' ? '' : cf.info, it.info].filter(Boolean).join('\n');
      var lbl = lib ? '<div class="sk-kpi-lbl">' + esc(it.libelle) + '</div>' : '', dessus = lib && pos === 'dessus';
      return '<div class="sk-kpi-item' + (o.clic ? ' sk-clic' : '') + (dessus ? ' sk-lbl-dessus' : '') + '"' + attrClic(o, it) + (tip ? attrTip(tip) : '') + '>'
        + (dessus ? lbl : '')
        + '<div class="sk-kpi-val"' + (it.couleur ? ' style="color:' + cssCouleur(it.couleur) + '"' : '') + '>' + esc(t(it.valeur)) + '</div>'
        + (dessus ? '' : lbl) + htmlSousTexte(sous || cf, it.valeur, it.lignes, it)
        + (tendance || '') + '</div>';
    };
    if (Array.isArray(cf.mesures) && cf.mesures.length) {
      var its = cf.mesures.map(function (d, i) {
        var it = { cle: 'm' + i, libelle: d.libelle || '', valeur: calculer(x.lignes, d.mesure || { type: 'compte' }), lignes: x.lignes, couleur: d.couleur };
        if (cf.infobulle) it.info = lignesInfo(x.lignes, cf.infobulle, C);
        return it;
      });
      return { items: its, html: '<div class="sk-kpi-bloc sk-kpi-liste sk-kpi-multi"' + style + '>'
        + its.map(function (it, i) { return chiffre(it, true, texteDe(cf.mesures[i]), cf.mesures[i]); }).join('') + '</div>' };
    }
    if (!cf.dimension) {
      var it = { cle: 'kpi', libelle: cf.titre || '', valeur: calculer(x.lignes, cf.mesure || { type: 'compte' }), lignes: x.lignes };
      if (cf.infobulle) it.info = lignesInfo(x.lignes, cf.infobulle, C);
      return { items: [it], html: '<div class="sk-kpi-bloc"' + style + '>'
        + chiffre(it, pos === 'dessous' && !!it.libelle, null, cf, cf.tendance ? htmlTendance(cf.tendance, x.lignes, cf.mesure, cf.couleur, C) : '')
        + '</div>' };
    }
    var items = agreger(x.lignes, cf, C);
    if (!items.length) return { items: [], html: htmlVide(o) };
    return { items: items, html: '<div class="sk-kpi-bloc sk-kpi-liste"' + style + '>'
      + items.map(function (i) { return chiffre(i, true); }).join('') + '</div>' };
  }

  // Texte visible sous le chiffre d'un KPI : sousTexte = texte, ou fonction(valeur, lignes, item) → texte (rien si vide).
  function htmlSousTexte(d, valeur, lignes, it) {
    var st = d && d.sousTexte, txt = typeof st === 'function' ? st(valeur, lignes || [], it) : st;
    return txt == null || txt === '' ? '' : '<div class="sk-kpi-sous">' + esc(String(txt)) + '</div>';
  }
  // Points d'une TENDANCE (pure) : la mesure par valeur de tendance.dimension, dans l'ordre des clés (des jours AAAA-MM-JJ : l'ordre
  // chronologique), sur tendance.lignes ou, à défaut, les lignes du KPI ; mesure : tendance.mesure, à défaut celle du KPI ;
  // cumul: true → somme courante (mesure additive). → [{ cle, libelle, valeur }] (valeur null = aucune donnée, comptée 0 en cumul).
  function pointsTendance(td, lignes, mesureKpi, C) {
    var L = Array.isArray(td.lignes) ? td.lignes : lignes || [], m = td.mesure || mesureKpi || { type: 'compte' };
    if (!td.dimension || (td.cumul && !additive(m))) return [];
    var items = agreger(L, { dimension: Object.assign({ ordre: 'cle' }, td.dimension, { top: null, autres: false }), mesure: m }, C), s = 0;
    return items.map(function (it) {
      var v = it.valeur;
      if (td.cumul) { s += v == null ? 0 : v; v = s; }
      return { cle: it.cle, libelle: it.libelle, valeur: v };
    });
  }
  // Mini-courbe sous un KPI : ligne + aire légère, sans axe (hauteur td.hauteur, 30 px) ; décorative pour la souris, résumée pour
  // les lecteurs d'écran (« Évolution : de … à … »). Un seul point : trait plat.
  // forme: 'barres' → une barre par clé (catégories comparées, pas une évolution) : voir htmlTendanceBarres.
  function htmlTendance(td, lignes, mesureKpi, couleurKpi, C) {
    var pts = pointsTendance(td, lignes, mesureKpi, C).filter(function (p) { return p.valeur != null; });
    if (!pts.length) return '';
    var vs = pts.map(function (p) { return p.valeur; }), min = Math.min(0, minListe(vs)), max = maxListe(vs);
    var coul = td.couleur || couleurKpi || 'var(--sk-kpi, currentColor)';
    var fmt = texteMesure({ mesure: td.mesure || mesureKpi, decimales: td.decimales, suffixe: td.suffixe, format: td.format }, C);
    if (td.forme === 'barres') return htmlTendanceBarres(pts, td, min, Math.max(0, max), coul, fmt, C);
    if (max === min) max = min + 1;
    if (pts.length === 1) pts = [pts[0], pts[0]];
    var W = 100, H = num(td.hauteur) || 30, n = pts.length;
    var xy = pts.map(function (p, i) { return [i / (n - 1) * W, H - 1 - (p.valeur - min) / (max - min) * (H - 2)]; });
    var ligne = xy.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' ');
    var y0 = (H - 1 - (0 - min) / (max - min) * (H - 2)).toFixed(2);
    var aria = C.T('ariaTendance').replace('{debut}', pts[0].libelle).replace('{fin}', pts[n - 1].libelle)
      .replace('{v0}', fmt(pts[0].valeur)).replace('{v1}', fmt(pts[n - 1].valeur));
    return '<svg class="sk-tendance" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(aria) + '"'
      + ' style="height:' + H + 'px;--sk-tendance:' + cssCouleur(coul) + '">'
      + '<polygon class="sk-tendance-aire" points="0,' + y0 + ' ' + ligne + ' ' + W + ',' + y0 + '"/>'
      + '<polyline class="sk-tendance-ligne" points="' + ligne + '"/></svg>';
  }
  // Mini-barres (tendance.forme 'barres') : une barre par clé, depuis zéro (négatives vers le bas), dans l'ordre des clés. Chaque barre
  // est un bouton : toucher, clic ou flèches du clavier la sélectionnent, et le repère sous les barres affiche alors sa clé, sa valeur
  // et sa position (« 2026-90305 · 58   3 / 6 ») ; re-toucher la barre rend le repère. Repère : tendance.etiquette (« Par enquête »)
  // suivie du nombre de barres, sinon « n valeurs ». Un seul arrêt de tabulation par mini-barres (tabindex mobile).
  function htmlTendanceBarres(pts, td, min, max, coul, fmt, C) {
    if (max === min) max = min + 1;   // toutes les valeurs à 0 : barres plates
    var n = pts.length, H = num(td.hauteur) || 30, etiq = td.etiquette != null ? String(td.etiquette) : '';
    var repere = etiq ? etiq + ' · ' + n : C.T(n === 1 ? 'tendanceN1' : 'tendanceN', { n: n });
    var pct = function (x) { return (x * 100).toFixed(2) + '%'; };
    return '<div class="sk-tendance sk-tendance-barres" role="group" aria-label="' + esc(etiq || C.T('ariaTendanceBarres')) + '"'
      + ' data-sk-repere="' + esc(repere) + '" style="--sk-tendance:' + cssCouleur(coul) + '">'
      + '<div class="sk-tb-zone" style="height:' + H + 'px">'
      + pts.map(function (p, i) {
        var v = fmt(p.valeur), haut = (max - Math.max(p.valeur, 0)) / (max - min), bas = (Math.min(p.valeur, 0) - min) / (max - min);
        return '<button type="button" class="sk-tb" data-sk-tb="' + i + '" data-sk-lib="' + esc(p.libelle) + '" data-sk-val="' + esc(v) + '"'
          + ' aria-pressed="false" tabindex="' + (i === 0 ? 0 : -1) + '" aria-label="' + esc(p.libelle + ' : ' + v) + '">'
          + '<span style="top:' + pct(haut) + ';bottom:' + pct(bas) + '"></span></button>';
      }).join('')
      + '</div><div class="sk-tb-pied"><span class="sk-tb-txt">' + esc(repere) + '</span><span class="sk-tb-pos"></span></div></div>';
  }
  // Toucher / clic / clavier sur une mini-barre (délégué : bloc et indicateurs). → true si l'événement visait une mini-barre.
  function activerTendance(e) {
    var b = e.target && e.target.closest && e.target.closest('[data-sk-tb]');
    if (!b) return false;
    var g = b.closest('.sk-tendance-barres'), bs = g.querySelectorAll('[data-sk-tb]'), i = Number(b.getAttribute('data-sk-tb')), j = i;
    if (e.type === 'keydown') {
      var k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowDown') j = Math.min(bs.length - 1, i + 1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') j = Math.max(0, i - 1);
      else if (k === 'Home') j = 0;
      else if (k === 'End') j = bs.length - 1;
      else return true;   // Entrée / Espace : le bouton émet lui-même un clic
      e.preventDefault();
    } else if (b.getAttribute('aria-pressed') === 'true') j = -1;   // re-toucher la barre choisie : retour au repère
    for (var x = 0; x < bs.length; x++) {
      bs[x].setAttribute('aria-pressed', x === j ? 'true' : 'false'); bs[x].classList.toggle('sk-actif', x === j);
      bs[x].tabIndex = x === (j < 0 ? i : j) ? 0 : -1;
    }
    var txt = g.querySelector('.sk-tb-txt'), pos = g.querySelector('.sk-tb-pos');
    g.classList.toggle('sk-tb-choisi', j >= 0);
    if (j < 0) { txt.textContent = g.getAttribute('data-sk-repere'); pos.textContent = ''; return true; }
    var c = bs[j], lib = document.createElement('b');
    lib.textContent = c.getAttribute('data-sk-lib');
    txt.textContent = ''; txt.appendChild(lib); txt.appendChild(document.createTextNode(' · ' + c.getAttribute('data-sk-val')));
    pos.textContent = (j + 1) + ' / ' + bs.length;
    if (e.type === 'keydown') c.focus({ preventScroll: true });
    return true;
  }

  // Types dont la légende des séries filtre les lignes avant l'agrégation (les autres : légende simple ou pas de légende).
  var LEGENDE_FILTRE = { lignes: 1, aires: 1, combine: 1, barres: 1, 'barres-empilees': 1, 'barres-empilees100': 1, barres100: 1, histogramme: 1 };
  function bloc(el, lignes, config) {
    el = elem(el); if (!el) return null;
    var cfg = couleursSures(config || {}), C, corps, zoneDetail, actif = null, sous = null;   // couleurs illisibles retirées
    var selection = new Set(), seriesLegende = [], tri = null;   // tri : colonne triée d'une table { col, desc }
    var vue = {};   // réglages choisis dans la tuile (compte de résultat : onglet, année, mois, cumul, comparaison ; graphe : centre, sauts)
    var api = { el: el, items: [], config: cfg };

    function monter() {
      // Gantt sans avancement.sur : échelle fixée sur les lignes reçues ici (toutes, en général) ; les mises à jour (maj, lignes
      // filtrées) la gardent, sans quoi la même tâche à 1 passerait de 1 % à 100 % selon les autres lignes visibles.
      var av = cfg.type === 'gantt' && cfg.avancement;
      if (av && av.champ && av.sur !== 1 && av.sur !== 100) cfg = api.config = Object.assign({}, cfg,
        { avancement: Object.assign({}, av, { sur: echelleAvancement(lignes, av.champ) }) });
      C = contexte(cfg);
      var png = cfg.exportPng != null ? cfg.exportPng : !!cfg.titre;
      el.classList.add('sk-bloc');
      // KPI à un chiffre, libellé « dessous » : le titre est dans la tuile, sous le chiffre (dessinKpi) — pas dans l'en-tête
      var titreDansKpi = cfg.type === 'kpi' && cfg.positionLibelle === 'dessous' && !cfg.dimension && !(Array.isArray(cfg.mesures) && cfg.mesures.length);
      var titre = titreDansKpi ? '' : cfg.titre;
      el.innerHTML = (titre || png ? '<div class="sk-entete"><div class="sk-titre">' + esc(titre || '') + '</div>'
          + (png ? '<button type="button" class="sk-png" title="' + esc(C.T('exporter')) + '" aria-label="' + esc(C.T('exporter'))
            + '">⬇</button>' : '') + '</div>' : '')
        + (cfg.sousTitre ? '<div class="sk-sous-titre">' + esc(cfg.sousTitre) + '</div>' : '')
        + '<div class="sk-corps"></div><div class="sk-detail"></div>';
      corps = el.querySelector('.sk-corps'); zoneDetail = el.querySelector('.sk-detail');
      var b = el.querySelector('.sk-png');
      if (b) b.addEventListener('click', function () { api.exporterPng(); });
      var activer = function (e) {
        if (activerTendance(e)) return;   // mini-barres d'un KPI (tendance.forme 'barres')
        var serie = e.type === 'click' && e.target.closest && e.target.closest('[data-sk-serie]');
        if (serie && corps.contains(serie)) {
          var i = Number(serie.getAttribute('data-sk-serie')), cle = seriesLegende[i].cle;
          if (selection.has(cle)) selection.delete(cle); else selection.add(cle);
          api.fermerDetail();
          tracer();
          var bouton = corps.querySelector('[data-sk-serie="' + i + '"]');
          if (bouton) bouton.focus({ preventScroll: true });
          return;
        }
        var rv = e.type === 'click' && e.target.closest && e.target.closest('button[data-sk-vue]');
        if (rv && corps.contains(rv)) { changerVue(rv.getAttribute('data-sk-vue'), rv.getAttribute('data-sk-val')); return; }
        var bt = e.type === 'click' && e.target.closest && e.target.closest('[data-sk-tri]');
        if (bt && corps.contains(bt)) {   // table : 1er clic → décroissant pour une mesure, croissant pour une dimension ; 2ᵉ → inverse
          var col = Number(bt.getAttribute('data-sk-tri')), mesureCol = col >= (Array.isArray(cfg.niveaux) && cfg.niveaux.length ? cfg.niveaux.length : 1);
          tri = tri && tri.col === col ? { col: col, desc: !tri.desc } : { col: col, desc: mesureCol };
          api.fermerDetail(); tracer();
          var b2 = corps.querySelector('[data-sk-tri="' + col + '"]'); if (b2) b2.focus({ preventScroll: true });
          return;
        }
        var p = e.target.closest && e.target.closest('[data-sk-cle]');
        if (!p || !corps.contains(p)) return;
        if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); }
        var it = trouver(p.getAttribute('data-sk-cle'));
        if (!it) return;
        if (typeof cfg.auClic === 'function') cfg.auClic(it, api);
        if (cfg.detail) api.ouvrirDetail(it.cle);
      };
      corps.addEventListener('click', activer);
      corps.addEventListener('change', function (e) {
        var s = e.target; if (s && s.matches && s.matches('select[data-sk-vue]')) changerVue(s.getAttribute('data-sk-vue'), s.value);
      });
      corps.addEventListener('keydown', activer);
      infobulle.attacher(el);
    }
    // Réglage choisi dans la tuile (bouton ou liste data-sk-vue) : redessin, détail refermé, focus rendu au même réglage
    function changerVue(cle, val) {
      vue[cle] = val;
      api.fermerDetail(); tracer();
      var sel = corps.querySelector('button[data-sk-vue="' + cle + '"][data-sk-val="' + String(val).replace(/["\\]/g, '') + '"], select[data-sk-vue="' + cle + '"]');
      if (sel) sel.focus({ preventScroll: true });
    }
    function trouver(cle) { for (var i = 0; i < api.items.length; i++) if (api.items[i].cle === String(cle)) return api.items[i]; return null; }
    function marquer() {
      corps.querySelectorAll('[data-sk-cle]').forEach(function (n) {
        var oui = actif != null && n.getAttribute('data-sk-cle') === actif;
        n.classList.toggle('sk-actif', oui);
        if (n.hasAttribute('aria-expanded')) n.setAttribute('aria-expanded', oui ? 'true' : 'false');
      });
    }
    function tracer() { dessin(); alternatives(corps, C); }
    function dessin() {
      var cf = cfg.imposerPalette ? sansCouleurs(cfg) : cfg;   // configuration dessinée
      var o = optionsRendu(cf, C, corps), legende = '', ls = lignes;
      seriesLegende = [];
      function filtrer(series, donnees, lire) {
        if (o.legende === false || series.length < 2) { selection.clear(); return donnees; }
        var cles = new Set(series.map(function (s) { return s.cle; }));
        selection.forEach(function (k) { if (!cles.has(k)) selection.delete(k); });
        seriesLegende = series;
        legende = htmlLegende(series, o, selection);
        o.legende = false;   // la légende complète reste visible au-dessus du graphique filtré
        return selection.size ? (donnees || []).filter(function (d) { return selection.has(lire(d)); }) : donnees;
      }
      // Couple graphique / mesure impossible, ou valeurs négatives dans un graphique de parts : message à la place du graphique,
      // rien de faux n'est dessiné (cf. compatible()).
      var refus = function (txt) { api.items = []; corps.innerHTML = legende + '<p class="sk-erreur">' + esc(txt) + '</p>'; };
      // Type absent ou mal écrit : dit, au lieu d'un bloc vide (« — ») sans explication
      if (!typeDe(cf.type)) { refus(C.T('typeInconnu').replace('{t}', cf.type == null ? '' : String(cf.type))
        .replace('{types}', Object.keys(TYPES).join(', '))); return; }
      if (!compatible(cf.type, cf.mesure || {}, o.series)) { refus(C.T(cf.type === 'sankey' ? 'sankeyMesure' : 'nonAdditif')
        .replace('{m}', (cf.mesure || {}).type)); return; }
      // Types qui ont leur propre préparation (nuage, bulles, Gantt, heatmap, carte, Sankey) : DESSINS ; les autres passent par
      // agreger / preparerAxes puis rendre().
      if (Object.prototype.hasOwnProperty.call(DESSINS, cf.type)) {
        var d = DESSINS[cf.type]({ lignes: lignes, cf: cf, C: C, o: o, filtrer: filtrer, S: o.series && o.series.length ? o.series : null, tri: tri,
          vue: vue });
        if (d.refus) { api.items = []; refus(d.refus); return; }
        api.items = d.items; corps.innerHTML = legende + d.html;
        if (d.apres) d.apres(corps);
        // Gantt défilant : fenêtre placée d'abord sur aujourd'hui
        [].forEach.call(corps.querySelectorAll('.sk-gantt-fen[data-sk-debut]'), function (f) { f.scrollLeft = +f.getAttribute('data-sk-debut'); });
        return;
      }
      // couches empilées
      if (cf.type === 'aires' && cf.series && !additive(cf.mesure)) { refus(C.T('nonAdditif').replace('{m}', (cf.mesure || {}).type)); return; }
      // cumul (lignes, aires) : une somme courante n'a de sens que pour une mesure additive
      if ((cf.type === 'lignes' || cf.type === 'aires') && cf.cumul && !additive(cf.mesure)) { refus(C.T('nonAdditif').replace('{m}', (cf.mesure || {}).type)); return; }
      var hi = cf.type === 'histogramme' && !cf.preparer ? cfgHistogramme(lignes, cf, C) : null, trop = hi && hi.dimension.classes.trop;
      if (trop) {
        var nb = function (x) { try { return x.toLocaleString(C.langue || 'fr', { maximumFractionDigits: 10 }); } catch (e) { return String(x); } };
        refus(C.T('tropIntervalles').replace('{pas}', nb(trop.pas)).replace('{n}', nb(trop.n)).replace('{max}', MAX_INTERVALLES)
          .replace('{conseil}', nb(trop.conseil))); return;
      }
      cf = hi || cf;
      if (o.series && !cf.preparer && LEGENDE_FILTRE[cf.type]) {
        ls = filtrer(o.series, lignes, affecteurSeries(cf.series, o.series));
        if (selection.size) {
          var valeurs = dico(), autres = null;
          o.series = o.series.map(function (s, i) {
            return Object.assign({}, s, { couleur: s.couleur || o.palette[i % o.palette.length] });
          }).filter(function (s) { return selection.has(s.cle); });
          o.series.forEach(function (s) { if (s.cle === CLE_AUTRES) autres = s; else valeurs[s.cle] = s; });
          cf = Object.assign({}, cf, { series: Object.assign({}, cf.series, { valeurs: valeurs, autres: autres }) });
        }
      }
      api.items = typeof cf.preparer === 'function' ? (cf.preparer(ls, api) || []) : AXES[cf.type] ? preparerAxes(ls, cf, C)
        : agreger(ls, cf, C);
      // Mesure dédoublonnée : additive seulement sans clé partagée entre catégories ; sinon parts refusées, barres sans pourcentage.
      if (api.items.doublons === 0) o.additif = true;
      if (api.items.doublons > 0 && partsDe(cf.type, o.series)) {
        var cu = cleUnique(cf.mesure);
        refus(C.T('doublons').replace('{n}', api.items.doublons).replace('{cle}', typeof cu === 'string' ? cu : C.T('cleUnique'))); return;
      }
      // Les barres simples ou empilées, les lignes, le combiné et l'aire seule acceptent les négatifs.
      var neg = (typeDe(cf.type) || {}).negatif, negOk = neg === true || (neg === 'sans-serie' && !cf.series);
      if (!negOk && api.items.some(function (i) { return i.valeur < 0
        || (i.series && Object.keys(i.series).some(function (k) { return i.series[k] < 0; })); })) {
        refus(C.T('negatif')); return;
      }
      corps.innerHTML = legende + rendre(cf.type, api.items, o);
      // Histogramme : observations numériques hors de tous les intervalles (classes ou pas imposés) → dites, jamais perdues en silence
      if (cf.type === 'histogramme' && cf.dimension && cf.dimension.classes) {
        var clH = normClasses(cf.dimension.classes), lireH = lecteur(cf.dimension.champ), hors = 0;
        (ls || []).forEach(function (r) { var n = num(lireH(r)); if (n != null && !clH.some(function (c) { return dansClasse(n, c); })) hors++; });
        if (hors) corps.insertAdjacentHTML('beforeend', '<p class="sk-note sk-hors">' + esc(C.T('horsIntervalles').replace('{n}', C.fmt(hors))) + '</p>');
      }
    }

    // Détail : bloc dessiné sous le graphique, sur les lignes de l'élément cliqué (un second clic sur le même élément le referme).
    api.ouvrirDetail = function (cle) {
      var it = trouver(cle);
      if (!it || !cfg.detail) return null;
      if (actif === it.cle) { api.fermerDetail(); return null; }
      actif = it.cle; marquer();
      var d = cfg.detail, m = cfg.mesure || {};
      var unite = typeof m.unite === 'function' ? m.unite(it.valeur) : (m.unite || (cfg.type === 'gantt' ? C.T('jours').replace('{n} ', '') : ''));
      var titre = typeof d.titre === 'function' ? d.titre(it) : (d.titre || '');
      zoneDetail.innerHTML = '<div class="sk-detail-tete"><span><b>' + esc(it.libelle) + '</b>'
        + (it.sansValeur ? '' : ' — ' + esc(C.fmt(it.valeur)) + (unite ? ' ' + esc(unite) : ''))
        + (titre ? ' · ' + esc(titre) : '') + '</span><button type="button" class="sk-x" title="' + esc(C.T('fermer')) + '" aria-label="'
          + esc(C.T('fermer')) + '">✕</button></div>'
        + '<div class="sk-detail-corps"></div>';
      zoneDetail.querySelector('.sk-x').addEventListener('click', api.fermerDetail);
      var herite = {}; HERITE.forEach(function (k) { if (cfg[k] != null) herite[k] = cfg[k]; });
      // Sans mesure propre, le détail reprend celle du bloc : la valeur de l'élément cliqué (ex. un solde du mois) se répartit
      // (par commune…) au lieu d'un simple nombre de lignes.
      if (d.mesure === undefined && cfg.mesure) herite.mesure = cfg.mesure;
      sous = bloc(zoneDetail.querySelector('.sk-detail-corps'), it.lignes || [], Object.assign(herite, d, { titre: '', exportPng: false }));
      return sous;
    };
    api.fermerDetail = function () { actif = null; sous = null; zoneDetail.innerHTML = ''; marquer(); };
    // Nouvelles lignes (filtre, autre fichier) et / ou retouche de configuration : le bloc se redessine, détail refermé.
    api.maj = function (nouvellesLignes, retouche) {
      if (nouvellesLignes) lignes = nouvellesLignes;
      if (retouche) { selection.clear(); tri = null; vue = {}; cfg = api.config = couleursSures(Object.assign({}, cfg, retouche)); monter(); }
      actif = null; sous = null; zoneDetail.innerHTML = '';
      tracer();
      return api;
    };
    api.exporterPng = function (nom) { exporterPng(el, nom || cfg.nomFichier || cfg.titre, cfg); };

    monter(); tracer();
    return api;
  }

