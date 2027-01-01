  // ── Jauge : une valeur entre un minimum et un maximum (demi-cercle) ; radar (plus bas) ───────────────────────────────
  // min (0 par défaut), max (100 pour une part ; sinon, s'il manque, la valeur arrondie au-dessus : 734 → 1 000), seuils :
  // [{ valeur, couleur, libelle? }] — à partir de cette valeur, cette couleur (zones dessinées en bordure ; l'arc de la valeur prend
  // la couleur de sa zone), cible (trait de l'objectif) ; decimales, suffixe, format comme un KPI.
  // max peut être une mesure ({ type, champ } : ex. la somme de l'indemnité potentielle) calculée sur les mêmes lignes ; un seuil peut
  // s'écrire en pourcentage de l'échelle ({ pourcent: 80, couleur }) ; pourcent: true | 'texte' affiche « 83 % » (+ texte) sous la valeur.
  function dessinJauge(x) {
    var cf = x.cf, C = x.C, m = cf.mesure || { type: 'compte' }, v = calculer(x.lignes, m);
    var min = num(cf.min), max = cf.max && typeof cf.max === 'object' ? calculer(x.lignes, cf.max) : num(cf.max);
    if (min == null) min = 0;
    if (max == null) max = m.type === 'part' && min < 100 ? 100 : v != null && v > min ? min + pasRond(v - min) : min + 1;
    if (!(max > min)) return { refus: C.T('jaugeBornes') };
    var seuils = (Array.isArray(cf.seuils) ? cf.seuils : [])
      .map(function (s) {
        var p = num(s && s.pourcent), val = num(s && s.valeur);
        return { valeur: val != null ? val : p != null ? min + p / 100 * (max - min) : null, couleur: s && s.couleur, libelle: s && s.libelle };
      })
      .filter(function (s) { return s.valeur != null && s.couleur; }).sort(function (a, b) { return a.valeur - b.valeur; });
    var it = { cle: 'jauge', libelle: cf.titre || nomMesure(m, C), valeur: v, lignes: x.lignes };
    if (cf.infobulle) it.info = lignesInfo(x.lignes, cf.infobulle, C);
    return { items: [it], html: htmlJauge(it,
      { min: min, max: max, seuils: seuils, cible: num(cf.cible), txt: texteMesure(cf, C), txtB: texteBorne(cf, C), info: cf.info,
        pct: cf.pourcent && v != null ? C.fmtDec((v - min) / (max - min) * 100, 0) + ' %' + (typeof cf.pourcent === 'string' ? ' ' + cf.pourcent : '') : '' },
      x.o) };
  }
  // Bornes et objectif d'une jauge : un entier s'écrit sans décimales (« 50 ans » et non « 50,0 ans »), la valeur garde les siennes.
  function texteBorne(cf, C) {
    var txt = texteMesure(cf, C), entier = texteMesure(Object.assign({}, cf, { decimales: 0 }), C);   // décimales réglées ou par défaut (moyenne)
    return function (v) { return Math.round(v) === v ? entier(v) : txt(v); };
  }
  function htmlJauge(it, j, o) {
    var W = 220, H = 132, cx = 110, cy = 108, R = 84, ep = 20;
    var u = function (v) { return Math.max(0, Math.min(1, (v - j.min) / (j.max - j.min))); };
    var xy = function (t, r) { var a = Math.PI * (1 - t); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    var pt = function (t, r) { var p = xy(t, r); return p[0].toFixed(2) + ' ' + p[1].toFixed(2); };
    var arc = function (t0, t1, r) { return 'M' + pt(t0, r) + ' A' + r + ' ' + r + ' 0 0 1 ' + pt(t1, r); };
    var v = it.valeur, zone = null;
    j.seuils.forEach(function (s) { if (v != null && v >= s.valeur) zone = s; });
    var coul = (zone && zone.couleur) || o.couleur || o.palette[0], tv = v == null ? 0 : u(v);
    var s = '<path d="' + arc(0, 1, R) + '" class="sk-jauge-piste" stroke-width="' + ep + '" fill="none"/>';
    j.seuils.forEach(function (z, k) {
      var fin = k + 1 < j.seuils.length ? j.seuils[k + 1].valeur : j.max, t0 = u(z.valeur), t1 = u(fin);
      if (t1 > t0) s += '<path d="' + arc(t0, t1, R + ep / 2 + 5) + '" stroke="' + cssCouleur(z.couleur) + '" stroke-width="5" fill="none"/>';
    });
    if (tv > 0) s += '<path d="' + arc(0, tv, R) + '" stroke="' + cssCouleur(coul) + '" stroke-width="' + ep + '" fill="none"/>';
    if (j.cible != null) {
      var a = xy(u(j.cible), R - ep / 2 - 4), b = xy(u(j.cible), R + ep / 2 + 4);
      s += '<line x1="' + a[0].toFixed(2) + '" y1="' + a[1].toFixed(2) + '" x2="' + b[0].toFixed(2) + '" y2="' + b[1].toFixed(2) + '" class="sk-jauge-cible"/>';
    }
    var t = String(j.txt(v)), fs = Math.min(30, 150 / Math.max(1, t.length * 0.58));
    s += '<text x="' + cx + '" y="' + (cy - (j.pct ? 30 : 12)) + '" text-anchor="middle" font-size="' + fs.toFixed(1) + '" class="sk-jauge-val">'
      + esc(t) + '</text>' + (j.pct ? '<text x="' + cx + '" y="' + (cy - 8) + '" text-anchor="middle" font-size="13" class="sk-jauge-pct">' + esc(j.pct) + '</text>' : '')
      + txtX(cx - R, cy + 16, j.txtB(j.min), 'middle') + txtX(cx + R, cy + 16, j.txtB(j.max), 'middle');
    var tip = [it.libelle + ' : ' + t + ' (' + j.txtB(j.min) + ' – ' + j.txtB(j.max) + ')', j.pct, zone && zone.libelle ? zone.libelle : '',
      j.cible != null ? o.T('cible', { v: j.txtB(j.cible) }) : '', j.info, it.info].filter(Boolean).join('\n');
    var corps = '<g' + (o.clic ? ' class="sk-clic"' + attrClic(o, it) : '') + attrTip(tip) + '><rect x="0" y="0" width="' + W + '" height="' + H
      + '" class="sk-bande"/>' + s + '</g>';
    return '<div class="sk-jauge">' + svgRacine('sk-svg', W, H, o.clic, o.T('ariaJauge', { v: t + (j.pct ? ', ' + j.pct : ''), min: j.txtB(j.min), max: j.txtB(j.max) })) + corps
      + '</svg></div>';
  }


  var RENDUS = {
    histogramme: function (items, o) {
      var m = o.series ? 'empilees' : 'simple';
      return o.orientation === 'horizontale' ? '<div class="sk-contigu">' + htmlBarres(items, o, m) + '</div>' : htmlColonnes(items, o, m, true);
    },
    donut: htmlDonut, pyramide: htmlPyramide, treemap: htmlTreemap, sankey: htmlSankey, combine: htmlCombine,
    lignes: function (items, o) { return htmlCourbes(items, o, false); },
    aires: function (items, o) { return htmlCourbes(items, o, true); },
  };
  function rendre(type, items, o) {
    if (MODES_BARRES[type]) {
      var mode = type === 'barres' && o.series ? 'empilees' : MODES_BARRES[type];
      return o.orientation === 'verticale' ? htmlColonnes(items, o, mode, false) : htmlBarres(items, o, mode);
    }
    return Object.prototype.hasOwnProperty.call(RENDUS, type) ? RENDUS[type](items, o) : htmlVide(o);
  }
  // Options de rendu à partir d'une configuration (bloc) ou d'options directes (dessiner).
  function libMesure(m) { return (m.type || 'compte') + (typeof m.champ === 'string' ? ' ' + m.champ : ''); }
  // Dimension réglable (hauteur, ratio) : un nombre fini > 0 (au plus 10 000), sinon ignorée (valeur par défaut). Jamais une chaîne :
  // la valeur entre telle quelle dans un attribut SVG.
  function positif(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(v, 10000) : undefined; }
  function optionsRendu(cfg, C, el) {
    var m = cfg.mesure || {}, l = el ? el.clientWidth : 0;
    // Treemap et Sankey sont dessinés dans un repère de 100 de large : à l'échelle 1, texte et hauteur sont réglés pour un bloc
    // d'environ 520 px. Bloc plus étroit (téléphone) → plus haut, texte plus grand ; bloc plus large → plus plat. adaptatif: false = échelle 1.
    var echelle = cfg.adaptatif !== false && l > 0 ? Math.max(0.45, Math.min(1.45, 520 / l)) : 1;
    // fmtV : valeur de la mesure suivie de son unité (« 72 ans »), pour les infobulles ; fmt seul pour les axes
    var uM = typeof m.unite === 'string' && m.unite ? ' ' + m.unite : '';
    return { T: C.T, fmt: C.fmt, fmtV: function (v) { return C.fmt(v) + (v == null ? '' : uM); }, fmtNum: C.fmtNum, palette: C.palette, couleur: cfg.couleur, couleurNegative: cfg.couleurNegative,
      legende: cfg.legende, // barres en % : texte de chaque barre — 'part' (défaut), 'nombre' ou 'nombre-part' ; toute autre valeur → 'part'
      affichage: cfg.affichage === 'nombre' || cfg.affichage === 'nombre-part' ? cfg.affichage : 'part',
      // barres en % horizontales : échelle de la piste — 'total' (défaut), 'max' ou 'max-arrondi' ; toute autre valeur → 'total'
      echelleBarres: cfg.echelle === 'max' || cfg.echelle === 'max-arrondi' ? cfg.echelle : 'total',
      ratio: positif(cfg.ratio), hauteur: positif(cfg.hauteur), indice: cfg.indice, libelles: cfg.libelles,
        infobulleRubans: cfg.infobulleRubans,
      series: listeSeries(cfg.series), additif: additive(m),
      unite: typeof m.unite === 'string' ? m.unite : '', clic: !!(cfg.detail || cfg.auClic || cfg.clic), detail: !!cfg.detail,
      echelle: echelle, largeur: l,
      orientation: cfg.orientation === 'verticale' || cfg.orientation === 'horizontale'
        ? cfg.orientation : (cfg.type === 'histogramme' ? 'verticale' : 'horizontale'),
      // graphiques à axes : couleur et libellé de la ligne d'un « combine », libellés des axes d'un nuage
      axes: cfg.axes || {}, fmtDec: C.fmtDec,
      miseEnForme: cfg.miseEnForme && typeof cfg.miseEnForme === 'object' ? cfg.miseEnForme : null,
      libMesure: cfg.libelleMesure || (m.type && m.type !== 'compte' ? libMesure(m) : C.T('lignesMesure')),
      references: Array.isArray(cfg.references) ? cfg.references : [], annotations: Array.isArray(cfg.annotations) ? cfg.annotations : [],
      couleurLigne: cfg.couleurLigne, fmtLigne: typeof cfg.formatLigne === 'function' ? cfg.formatLigne : null,
      libBarres: uneLigne(cfg.libelleBarres || libMesure(m)), libLigne: uneLigne(cfg.libelleLigne || libMesure(cfg.mesureLigne || {})),
      libDim: uneLigne((cfg.dimension || {}).nom || (cfg.dimension || {}).champ || ''), libCol: (cfg.colonnes || {}).nom || (cfg.colonnes || {}).champ || '',
      totaux: cfg.totaux, chaleur: !!cfg.chaleur, maxLignes: positif(cfg.maxLignes),   // table, tableau croisé
      // nom de la catégorie (couleur) d'un nuage / de bulles
      libSerie: uneLigne((cfg.series || {}).nom || (typeof (cfg.series || {}).champ === 'string' ? cfg.series.champ : '')),
      libX: uneLigne((cfg.x || {}).libelle || (cfg.x || {}).champ || 'x'), libY: uneLigne((cfg.y || {}).libelle || (cfg.y || {}).champ || 'y'),
      // bulles et carte : libellé de la taille ; cadrage de la carte
      libTx: !!((cfg.taille || {}).libelle || cfg.libelleTaille),
      libT: uneLigne((cfg.taille || {}).libelle || (cfg.taille || {}).champ || cfg.libelleTaille || libMesure(m)),
      cadrage: cfg.cadrage, sansDonnee: cfg.sansDonnee, cleFond: cfg.cleFond,
      cadrageSans: Array.isArray(cfg.cadrageSans) ? cfg.cadrageSans.filter(function (c) { return typeof c === 'string' || typeof c === 'number'; })
        .map(String) : [] };
  }
  function elem(el) { return typeof el === 'string' ? (doc && doc.getElementById(el)) : el; }

  // Primitive : items déjà préparés (le calcul reste chez l'appelant) → graphique dans `el`.
  function dessiner(el, type, items, options) {
    el = elem(el); if (!el) return;
    options = options || {};
    el.classList.add('sk-bloc');
    var C = contexte(options);
    el.innerHTML = rendre(type, items, optionsRendu(options, C, el));
    alternatives(el, C);
    infobulle.attacher(el);
  }

  // ── Radar : un profil sur plusieurs axes (3 à 12), un polygone par série ─────────────────────────────────────────────
  // Axes, au choix :
  //   variables: [{ champ, libelle? } | 'champ', …] → un axe par colonne numérique ; la mesure (type moyenne par défaut : moyenne,
  //     mediane, somme, min, max ou part { valeur }) est calculée sur chaque colonne ; « une fois par » (distinct) s'applique ;
  //   sinon, dimension → un axe par valeur (top N, ordre, classes : comme des barres), mesure du bloc (toute mesure).
  // series : un polygone par valeur (couleurs, « Autres », légende cliquable) ; sans série, un seul polygone, sa valeur écrite sous
  // chaque axe. Échelle commune aux axes : min (0 par défaut, ou plus bas si une valeur est négative), max (valeur ronde au-dessus de
  // la plus forte ; 100 pour une part) ; une valeur hors des bornes fixées est posée sur la borne, l'infobulle garde la vraie valeur.
  // Valeur absente (moyenne sans donnée) : pas de point, le contour s'interrompt et le polygone n'est pas rempli.
  // Clic (détail) : sur le nom d'un axe (dimension), ou sur un polygone (variables : ses lignes).
  var RADAR_MIN = 3, RADAR_MAX = 12;
  function mesureRadar(cf) {
    var m = cf.mesure || {}, t = m.type;
    return Object.assign({}, m, { type: !t || t === 'compte' || t === 'distinct' ? 'moyenne' : t });
  }
  function preparerRadar(lignes, cf, C, S) {
    var vars = variablesMatrice(cf), axes, polys, items;
    if (vars.length) {   // un axe par colonne, un polygone par série (ou un seul : toutes les lignes)
      var m = mesureRadar(cf), serieDe = S ? affecteurSeries(cf.series, S) : null;
      axes = vars.map(function (v, i) { return { cle: 'v' + i, libelle: v.libelle || '#' + (i + 1) }; });
      var groupes = S ? S.map(function (s) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur, lignes: [] }; })
        : [{ cle: 'radar', libelle: '', lignes: lignes || [] }];
      if (S) {
        var par = dico(); groupes.forEach(function (g) { par[g.cle] = g; });
        (lignes || []).forEach(function (r) { var k = serieDe(r); if (k != null) par[k].lignes.push(r); });
      }
      polys = groupes.map(function (g) {
        g.valeurs = vars.map(function (v) { return calculer(g.lignes, Object.assign({}, m, { champ: v.champ })); });
        if (cf.infobulle) g.info = lignesInfo(g.lignes, cf.infobulle, C);
        g.sansValeur = true;   // un polygone n'a pas UNE valeur : en-tête du détail sans « — valeur »
        return g;
      });
      items = polys;
      return { axes: axes, polys: polys, items: items, mesure: m, parPoly: true };
    }
    items = agreger(lignes, cf, C);
    axes = items;
    // par série, la mesure recalculée sur les lignes de la case : une moyenne, médiane, part… sans ligne reste ABSENTE, jamais 0
    // (agreger compte 0 pour empiler des barres) ; un nombre de lignes ou une somme sans ligne vaut bien 0
    var mS = cf.mesure || { type: 'compte' }, serieS = S ? affecteurSeries(cf.series, S) : null;
    // valeur d'un axe (en-tête du détail) : la mesure sur toutes ses lignes (une moyenne reste une moyenne, pas la somme des séries)
    if (S) items.forEach(function (it) { it.valeur = calculer(it.lignes, mS); });
    polys = S ? S.map(function (s) {
      return { cle: s.cle, libelle: s.libelle, couleur: s.couleur, valeurs: items.map(function (it) {
        var l = it.lignes.filter(function (r) { return serieS(r) === s.cle; });
        return l.length ? calculer(l, mS) : mS.type === 'compte' || mS.type === 'somme' || mS.type === 'distinct' ? 0 : null;
      }) };
    }) : [{ cle: 'radar', libelle: '', valeurs: items.map(function (it) { return it.valeur; }) }];
    return { axes: axes, polys: polys, items: items, mesure: cf.mesure || { type: 'compte' }, parPoly: false };
  }
  function dessinRadar(x) {
    var cf = x.cf, C = x.C, o = x.o, n0 = variablesMatrice(cf).length;
    if (Array.isArray(cf.variables) && (n0 < RADAR_MIN || n0 > RADAR_MAX)) return { refus: C.T('radarVariables', { n: n0, min: RADAR_MIN, max: RADAR_MAX }) };
    var min = num(cf.min), max = num(cf.max);
    if (min != null && max != null && !(max > min)) return { refus: C.T('radarBornes') };
    var d = preparerRadar(x.lignes, cf, C, x.S);
    if (!d.axes.length) return { items: [], html: htmlVide(o) };
    if (d.axes.length < RADAR_MIN || d.axes.length > RADAR_MAX) return { refus: C.T('radarAxes', { n: d.axes.length, min: RADAR_MIN, max: RADAR_MAX }) };
    d.polys.forEach(function (p, i) { p.couleur = p.couleur || (d.polys.length === 1 && o.couleur) || o.palette[i % o.palette.length]; });
    var vis = d.polys.length > 1 && x.filtrer ? x.filtrer(d.polys, d.polys, function (p) { return p.cle; }) : d.polys;
    return { items: vis === d.polys ? d.items : itemsVisibles(d, vis, cf, x.S), html: htmlRadar(d, vis, cf, C, o, min, max) };
  }
  // Séries choisies dans la légende : le détail suit le graphique. En colonnes, les polygones visibles ; par dimension, chaque axe
  // réduit aux lignes des séries visibles, sa valeur recalculée sur elles (même règle qu'une case : sans ligne, 0 ou absente).
  function itemsVisibles(d, vis, cf, S) {
    if (d.parPoly) return vis;
    var garde = dico(), serieS = affecteurSeries(cf.series, S), m = d.mesure;
    vis.forEach(function (p) { garde[p.cle] = true; });
    return d.items.map(function (it) {
      var l = it.lignes.filter(function (r) { return garde[serieS(r)] === true; });
      return Object.assign({}, it, { lignes: l, valeur: l.length ? calculer(l, m) : m.type === 'compte' || m.type === 'somme' || m.type === 'distinct' ? 0 : null });
    });
  }
  function htmlRadar(d, vis, cf, C, o, min, max) {
    var vals = []; vis.forEach(function (p) { p.valeurs.forEach(function (v) { if (v != null) vals.push(v); }); });
    var part = d.mesure.type === 'part', lo = vals.length ? minListe(vals) : 0, hi = vals.length ? maxListe(vals) : 1;
    // échelle arrondie depuis 0 (ou la plus petite valeur, si elle est négative) ; bornes fixées : min, max, 100 pour une part
    var fMax = max != null ? max : part && hi <= 100 ? 100 : undefined;
    var e = echelleY(min != null ? min : Math.min(0, lo), fMax != null ? fMax : hi, false, 5,
      min != null || fMax != null ? { min: min != null ? min : undefined, max: fMax } : null);
    var txt = texteMesure(Object.assign({}, cf, { mesure: d.mesure }), C), txtB = texteBorne(Object.assign({}, cf, { mesure: d.mesure }), C);
    var uM = typeof d.mesure.unite === 'string' && d.mesure.unite ? ' ' + d.mesure.unite : '';
    var val = function (v) { return txt(v) + (v == null ? '' : uM); };
    var n = d.axes.length, seul = vis.length === 1, libs = d.axes.map(function (a) { return String(a.libelle); });
    var W = Math.max(260, Math.round(o.largeur || 420)), lmax = Math.max.apply(null, libs.map(function (l) { return l.length; }));
    var lw = Math.min(W * 0.26, lmax * 6.4 + 6), R = Math.max(50, Math.min(190, W / 2 - lw - 12));
    var marge = seul ? 100 : 76, H = o.hauteur || Math.round(2 * R + marge);
    R = Math.max(30, Math.min(R, (H - marge) / 2));
    var cx = W / 2, cy = H / 2 + (seul ? 4 : 0);
    var ang = function (k) { return -Math.PI / 2 + 2 * Math.PI * k / n; };
    var ray = function (v) { return (Math.max(e.min, Math.min(e.max, v)) - e.min) / (e.max - e.min) * R; };
    var xy = function (k, r) { return [cx + r * Math.cos(ang(k)), cy + r * Math.sin(ang(k))]; };
    var pt = function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); };
    var s = '';
    // grille : un contour par graduation, un rayon par axe ; graduations écrites le long du premier axe (en haut)
    e.ticks.forEach(function (t, i) {
      if (ray(t) <= 0) return;
      s += '<polygon points="' + d.axes.map(function (a, k) { return pt(xy(k, ray(t))); }).join(' ') + '" class="'
        + (i === e.ticks.length - 1 ? 'sk-radar-bord' : 'sk-grille') + '" fill="none"/>';
    });
    d.axes.forEach(function (a, k) { var p = xy(k, R); s += '<line x1="' + cx + '" y1="' + cy.toFixed(1) + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1)
      + '" class="sk-grille"/>'; });
    e.ticks.forEach(function (t) { if (t !== 0 || e.min !== 0) s += txtX(cx + 4, cy - ray(t) - 3, txtB(t), 'start', 'sk-axe-txt sk-radar-grad'); });
    // polygones : contour (interrompu sur une valeur absente) et surface (s'il est complet), un point par valeur avec son infobulle
    vis.forEach(function (p) {
      var coul = cssCouleur(p.couleur), complet = p.valeurs.every(function (v) { return v != null; });
      var xs = p.valeurs.map(function (v, k) { return v == null ? null : xy(k, ray(v)); });
      var trace = complet ? 'M' + xs.map(pt).join(' L') + ' Z' : chemin(xs.concat([xs[0]]));
      var nom = p.libelle ? p.libelle + ' — ' : '';
      var clic = d.parPoly && o.clic;
      s += '<path d="' + trace + '" class="sk-radar-forme' + (clic ? ' sk-clic' : '') + '" stroke="' + coul + '" fill="' + (complet ? coul : 'none') + '"'
        + (clic ? attrClic(o, p) + ' aria-label="' + esc(p.libelle || cf.titre || '') + '"' : '') + '/>';
      xs.forEach(function (q, k) {
        if (!q) return;
        var tip = nom + d.axes[k].libelle + ' : ' + val(p.valeurs[k]) + (p.info ? '\n' + p.info : '');
        s += '<g' + attrTip(tip) + (clic ? attrClicSouris(o, p) : '') + '><circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="10" class="sk-bande"/>'
          + '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.5" fill="' + coul + '" class="sk-radar-pt"/></g>';
      });
    });
    // noms des axes (avec la valeur sous le nom quand un seul polygone est dessiné) ; dimension : cliquables (détail)
    d.axes.forEach(function (a, k) {
      var c = Math.cos(ang(k)), si = Math.sin(ang(k)), p = xy(k, R + 10);
      var ancre = c > 0.3 ? 'start' : c < -0.3 ? 'end' : 'middle', lignesT = [couper(a.libelle, ancre === 'middle' ? lw * 2 : lw)];
      if (seul) lignesT.push(val(vis[0].valeurs[k]));
      var y = si < -0.3 ? p[1] - 8 - (lignesT.length - 1) * 14 : si > 0.3 ? p[1] + 11 : p[1] + 4 - (lignesT.length - 1) * 7;
      var tip = a.libelle + (vis.length ? ' — ' + vis.map(function (q) { return (q.libelle ? q.libelle + ' ' : '') + val(q.valeurs[k]); }).join(' / ') : '')
        + (a.info ? '\n' + a.info : '');
      var clic = !d.parPoly && o.clic;
      // zone de clic d'au moins 44 × 44 px autour du nom (doigt), invisible
      var lt = Math.max.apply(null, lignesT.map(function (l) { return String(l).length; })) * 6.6;
      var hz = Math.max(44, lignesT.length * 14 + 8), lz = Math.max(44, lt + 8);
      var x0 = ancre === 'start' ? p[0] - 4 : ancre === 'end' ? p[0] - lt - 4 : p[0] - lt / 2 - 4, yc = y - 4 + (lignesT.length - 1) * 7;
      if (lz > lt + 8) x0 -= (lz - lt - 8) / 2;
      s += '<g class="sk-radar-axe' + (clic ? ' sk-clic' : '') + '"' + (clic ? attrClic(o, a) + ' aria-label="' + esc(tip.split('\n')[0]) + '"' + attrTip(tip) : '') + '>'
        + (clic ? '<rect x="' + x0.toFixed(1) + '" y="' + (yc - hz / 2).toFixed(1) + '" width="' + lz.toFixed(1) + '" height="' + hz + '" class="sk-bande"/>' : '')
        + lignesT.map(function (l, i) { return txtX(p[0], y + i * 14, l, ancre, i ? 'sk-radar-val' : 'sk-radar-lbl'); }).join('') + '</g>';
    });
    var clicable = o.clic, aria = C.T('ariaRadar', { axes: libs.join(', ') });
    return '<div class="sk-radar">' + svgRacine('sk-svg sk-radar-svg', W, H, clicable, aria) + s + '</svg></div>';
  }
