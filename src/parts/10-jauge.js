  // ── Jauge : une valeur entre un minimum et un maximum (demi-cercle) ──────────────────────────────────────────────────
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
      couleurLigne: cfg.couleurLigne, fmtLigne: typeof cfg.formatLigne === 'function' ? cfg.formatLigne : null,
      libBarres: cfg.libelleBarres || libMesure(m), libLigne: cfg.libelleLigne || libMesure(cfg.mesureLigne || {}),
      libDim: (cfg.dimension || {}).nom || (cfg.dimension || {}).champ || '', libCol: (cfg.colonnes || {}).nom || (cfg.colonnes || {}).champ || '',
      totaux: cfg.totaux, chaleur: !!cfg.chaleur, maxLignes: positif(cfg.maxLignes),   // table, tableau croisé
      // nom de la catégorie (couleur) d'un nuage / de bulles
      libSerie: (cfg.series || {}).nom || (typeof (cfg.series || {}).champ === 'string' ? cfg.series.champ : '') || '',
      libX: (cfg.x || {}).libelle || (cfg.x || {}).champ || 'x', libY: (cfg.y || {}).libelle || (cfg.y || {}).champ || 'y',
      // bulles et carte : libellé de la taille ; cadrage de la carte
      libTx: !!((cfg.taille || {}).libelle || cfg.libelleTaille),
      libT: (cfg.taille || {}).libelle || (cfg.taille || {}).champ || cfg.libelleTaille || libMesure(m),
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

