  // ── Heatmap, bulles, carte ───────────────────────────────────────────────────────────────────────────────────────────
  // Échelle de couleur d'une valeur : intensité (opacité) de la couleur de base, de 0 au maximum ; valeurs de part et d'autre de 0
  // → divergente (négatives dans couleurNegative). Valeur absente : null (case ou zone neutre).
  function echelleCouleur(vals, o) {
    // Valeurs toutes positives : échelle du minimum au maximum (contraste maximal, ex. un chômage de 4 à 15 %) ; avec des négatives :
    // divergente autour de zéro (négatif → couleurNegative, positif → couleur de base).
    var v = vals.filter(function (x) { return x != null && isFinite(x); }), mn = v.length ? minListe(v) : 0, mx = v.length ? Math.max(0, maxListe(v)) : 0;
    var base = o.couleur || o.palette[0], neg = o.couleurNegative || 'var(--sk-negatif)', lo = mn > 0 && mn < mx ? mn : 0;
    mn = Math.min(mn, lo);
    // Texte clair (sk-fonce) sur une case assez foncée : intensité forte ET couleur foncée (encreSur, comme le treemap) — une
    // couleur de base claire (jaune…) garde le texte foncé. Couleur non hexadécimale (var(--…)) : supposée foncée.
    var claire = function (c) { return encreSur(cssCouleur(c)) !== '#fff'; }, baseClaire = claire(base), negClaire = claire(neg);
    var f = function (x) {
      if (x == null || !isFinite(x)) return null;
      var t = x < 0 ? (mn ? x / mn : 0) : (mx > lo ? (x - lo) / (mx - lo) : 1);
      return { fill: x < 0 ? neg : base, op: 0.12 + 0.88 * t, fonce: t > 0.42 && !(x < 0 ? negClaire : baseClaire) };
    };
    f.min = mn; f.max = mx; f.base = base; f.neg = neg; f.vide = !v.length;
    return f;
  }
  function htmlEchelle(ech, o, extra) {
    if (ech.vide) return '';
    var deg = (ech.min < 0 ? cssCouleur(ech.neg) + ' 0%, transparent 50%, ' : 'transparent 0%, ') + cssCouleur(ech.base) + ' 100%';
    return '<div class="sk-echelle"><span>' + esc(o.fmt(ech.min)) + '</span><i style="background:linear-gradient(90deg,' + deg + ')"></i><span>'
      + esc(o.fmt(ech.max)) + '</span>'
      + (extra || '') + '</div>';
  }
  function couper(t, px) { t = String(t); var n = Math.max(3, Math.floor(px / 6.4)); return t.length > n ? t.slice(0, n - 1) + '…' : t; }

  // Écran tactile (doigt) : true quand le pointeur principal est le doigt (pointer: coarse).
  function tactile() { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; }
  // Taille minimale d'une cible au doigt (WCAG 2.5.5) : hauteur d'une case de heatmap ou d'une rangée de Gantt cliquables.
  var CIBLE = 44;
  // Étiquettes de bulles posées APRÈS les bulles (jamais recouvertes) : à droite, à gauche, au-dessus ou au-dessous de la bulle,
  // ou en diagonale, à la première place qui ne touche ni une autre étiquette ni une autre bulle ; sans place libre, l'étiquette
  // est omise (le nom reste dans l'infobulle) plutôt que d'être écrite sur une bulle voisine.
  function etiquettes(W, H, xMin) {   // W, H : l'étiquette reste dans le dessin (jamais coupée au bord) ; xMin : ne pas couvrir l'axe y
    var bulles = [], demandes = [], dedans = function (b) { return !W || (b.x0 >= (xMin || 2) && b.x1 <= W - 2 && b.y0 >= 0 && b.y1 <= H); };
    // 3 px entre deux étiquettes : deux noms voisins ne se lisent pas comme un seul (« OmanBrunei »)
    var separees = function (b, a) { return b.x1 + 3 <= a.x0 || b.x0 >= a.x1 + 3 || b.y1 <= a.y0 || b.y0 >= a.y1; };
    // une bulle gêne si le rectangle coupe son cercle élargi (point du rectangle le plus proche du centre à moins du rayon + 4)
    // 4 px d'écart : une étiquette ne colle pas à la bulle voisine
    var horsBulle = function (b, c) { var dx = Math.max(b.x0 - c.x, 0, c.x - b.x1), dy = Math.max(b.y0 - c.y, 0, c.y - b.y1);
      return dx * dx + dy * dy >= (c.r + 4) * (c.r + 4); };
    return {
      ajouter: function (cx, cy, rr, txt) { bulles.push({ x: cx, y: cy, r: rr }); if (txt) demandes.push({ x: cx, y: cy, r: rr, t: txt }); },
      svg: function () {
        var poses = [], s = '';
        demandes.forEach(function (d, i) {
          var w = String(d.t).length * 6.6, h = 12, places = [[d.x + d.r + 3, d.y - h / 2, 'start'], [d.x - d.r - 3 - w, d.y - h / 2, 'end'],
            [d.x - w / 2, d.y - d.r - 2 - h, 'middle'], [d.x - w / 2, d.y + d.r + 2, 'middle'],
            [d.x + d.r * 0.7 + 2, d.y - d.r * 0.7 - h, 'start'], [d.x + d.r * 0.7 + 2, d.y + d.r * 0.7, 'start'],
            [d.x - d.r * 0.7 - 2 - w, d.y - d.r * 0.7 - h, 'end'],
              [d.x - d.r * 0.7 - 2 - w, d.y + d.r * 0.7, 'end']].map(function (p) { return { x0: p[0], y0: p[1], x1: p[0] + w, y1: p[1] + h, a: p[2] }; });
          var libre = function (b) { return dedans(b) && poses.every(function (a) { return separees(b, a); }); };
          var b = places.filter(function (p) { return libre(p) && bulles.every(function (c) { return (c.x === d.x && c.y === d.y) || horsBulle(p, c); }); })[0];
          // peu d'étiquettes (≤ 8), ou l'une des 5 plus grandes bulles (demandes rangées de la plus grande à la plus petite :
          // l'Inde au milieu d'un amas) : chacune compte, on accepte alors de couvrir une bulle voisine plutôt que de la taire
          if (!b && (demandes.length <= 8 || i < 5)) b = places.filter(libre)[0];
          if (!b) return;
          poses.push(b);
          s += txtX(b.a === 'start' ? b.x0 : b.a === 'end' ? b.x1 : d.x, b.y1 - 2.5, d.t, b.a, 'sk-axe-txt sk-bulle-txt');
        });
        return s;
      },
    };
  }
  // Heatmap : lignes = dimension, colonnes = config.colonnes (une dimension) ; une case par couple, colorée selon la mesure (toute
  // mesure : la couleur ne s'additionne pas). Ordre par défaut : par clé (mois, codes…) ou par tranches.
  function preparerHeatmap(lignes, cfg, C) {
    // Ordre par défaut : tranches, sinon clé (mois, années…) ; avec un « top N », les plus fortes valeurs de la MESURE d'abord.
    var mesure = cfg.mesure || { type: 'compte' };
    var dimDe = function (d) { d = d || {}; return Object.assign({ ordre: d.classes ? 'classes' : d.top ? 'valeur' : 'cle' }, d); };
    var L = agreger(lignes, { dimension: dimDe(cfg.dimension), mesure: mesure }, C), K = agreger(lignes, { dimension: dimDe(cfg.colonnes), mesure: mesure }, C);
    var idx = new Map(), cases = [];
    K.forEach(function (k) { k.lignes.forEach(function (r) { idx.set(r, k.cle); }); });
    L.forEach(function (l, i) {
      var par = dico(); K.forEach(function (k) { par[k.cle] = []; });
      l.lignes.forEach(function (r) { var k = idx.get(r); if (k != null) par[k].push(r); });
      K.forEach(function (k, j) {
        var ls = par[k.cle];
        cases.push({ cle: l.cle + SEP + k.cle, i: i, j: j, libelle: l.libelle + ' × ' + k.libelle, lignes: ls, valeur: calculer(ls, mesure),
          info: cfg.infobulle && ls.length ? lignesInfo(ls, cfg.infobulle, C) : '' });
      });
    });
    cases.rangs = L; cases.cols = K;
    return cases;
  }
  function htmlHeatmap(cases, o) {
    var L = cases.rangs, K = cases.cols;
    if (!L.length || !K.length) return htmlVide(o);
    var W = Math.max(240, Math.round(o.largeur || 520)), ech = echelleCouleur(cases.map(function (c) { return c.valeur; }), o);
    var lg = Math.min(W * 0.3, maxListe(L.map(function (l) { return String(l.libelle).length; })) * 6.4 + 10);
    // Libellés de colonnes trop larges : tournés de 45° (vers la droite : une marge à droite pour le dernier).
    var lk = maxListe(K.map(function (k) { return String(k.libelle).length; })) * 6.8, tourne = lk > (W - lg - 4) / K.length - 8;
    var cw = (W - lg - 4 - (tourne ? Math.min(110, lk) * 0.7 : 0)) / K.length;
    var ht = tourne ? Math.min(120, lk * 0.72 + 12) : 20,
      ch = Math.max(o.clic && tactile() ? CIBLE + 1.5 : tactile() ? 36 : 18, Math.min(34, cw * 0.62)), H = Math.round(ht + L.length * ch + 4);
    var s = '';
    K.forEach(function (k, j) {
      var x = lg + cw * (j + 0.5);
      s += tourne ? '<text x="' + x.toFixed(1) + '" y="' + (ht - 6) + '" transform="rotate(-45 ' + x.toFixed(1) + ' ' + (ht - 6)
        + ')" class="sk-axe-txt">' + esc(couper(k.libelle, 110 / 0.72)) + '</text>'
        : txtX(x, ht - 6, couper(k.libelle, cw), 'middle');
    });
    L.forEach(function (l, i) { s += txtX(lg - 6, ht + ch * (i + 0.5) + 3.5, couper(l.libelle, lg - 8), 'end'); });
    cases.forEach(function (c) {
      var x = lg + c.j * cw, y = ht + c.i * ch, e = ech(c.valeur), tip = c.libelle + ' : ' + o.fmtV(c.valeur) + (c.info ? '\n' + c.info : '');
      s += '<rect x="' + (x + 0.75).toFixed(1) + '" y="' + (y + 0.75).toFixed(1) + '" width="' + Math.max(1, cw - 1.5).toFixed(1) + '" height="'
        + (ch - 1.5).toFixed(1) + '" rx="2"'
        + ' class="sk-case' + (o.clic && c.lignes.length ? ' sk-clic' : '') + '"'
          + (e ? ' fill="' + cssCouleur(e.fill) + '" fill-opacity="' + e.op.toFixed(2) + '"' : '')
        + (c.lignes.length ? attrClic(o, c) : '') + attrTip(tip) + '/>';
      var t = c.valeur == null ? '' : String(o.fmt(c.valeur));
      if (t && t.length * 6.2 + 4 <= cw && ch >= 16) s += '<text x="' + (x + cw / 2).toFixed(1) + '" y="' + (y + ch / 2 + 3.5).toFixed(1)
        + '" text-anchor="middle" class="sk-case-txt' + (e && e.fonce ? ' sk-fonce' : '') + '">' + esc(t) + '</text>';
    });
    return svgRacine('sk-svg sk-heatmap', W, H, o.clic, o.T('ariaHeatmap')) + s + '</svg>' + htmlEchelle(ech, o);
  }

  // Bulles : nuage de points dont la SURFACE suit une 3ᵉ valeur. Une bulle par ligne (taille: { champ }) ou, avec regrouper: true,
  // une par catégorie de la dimension (x, y = moyennes ; taille = mesure du bloc ; cliquable pour le détail).
  // Avec des séries (S) : couleur et légende (cliquable) par série ; regroupées, une bulle par catégorie ET par série.
  function preparerBulles(lignes, cfg, C, filtrer, S) {
    if (cfg.regrouper && cfg.dimension && S) return bullesParSerie(lignes, cfg, C, filtrer, S);
    if (cfg.regrouper && cfg.dimension) {
      var items = agreger(lignes, { dimension: cfg.dimension, mesure: cfg.mesure, infobulle: cfg.infobulle }, C), pts = [];
      items.forEach(function (it, k) {
        var x = calculer(it.lignes, { type: 'moyenne', champ: (cfg.x || {}).champ }), y = calculer(it.lignes, { type: 'moyenne', champ: (cfg.y || {}).champ });
        if (x == null || y == null || it.valeur == null) return;
        pts.push({ x: x, y: y, t: it.valeur, item: it, libelle: it.libelle, couleur: it.couleur || C.palette[k % C.palette.length] });
      });
      return { points: pts, total: pts.length, groupes: [], items: items, regroupe: true };
    }
    var d = preparerNuage(lignes, cfg, C, filtrer, S), coul = dico();
    d.groupes.forEach(function (g) { coul[g.cle] = g; });
    if (S) {
      // couleur = série ; nom = etiquette, sinon la catégorie de la dimension ; l'infobulle rappelle la catégorie et la série
      d.points = d.points.map(function (p) {
        var dl = p.d !== '' ? d.libDim(p.d) : '';
        return { x: p.x, y: p.y, t: p.t, libelle: p.nom || dl, groupe: p.nom ? dl : '', serie: coul[p.g].libelle, couleur: coul[p.g].couleur };
      });
      d.noms = !!(cfg.etiquette && cfg.etiquette.champ);
      d.items = [];
      return d;
    }
    // libelle = nom du point (etiquette), sinon sa catégorie ; groupe = la catégorie (couleur), rappelée dans l'infobulle sous le nom
    d.points = d.points.map(function (p) {
      var g = p.g !== '' ? coul[p.g].libelle : '';
      return { x: p.x, y: p.y, t: p.t, libelle: p.nom || g, groupe: p.nom ? g : '', couleur: coul[p.g].couleur };
    });
    d.noms = !!(cfg.etiquette && cfg.etiquette.champ);
    d.items = [];
    return d;
  }
  function bullesParSerie(lignes, cfg, C, filtrer, S) {
    var serieDe = affecteurSeries(cfg.series, S), mesure = cfg.mesure || { type: 'compte' };
    var groupes = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; });
    var items = agreger(lignes, { dimension: cfg.dimension, mesure: mesure }, C), pts = [], sub = [], vues = new Set();
    var moy = function (ls, champ) { return calculer(ls, { type: 'moyenne', champ: champ }); };
    items.forEach(function (it) {
      var par = dico(); groupes.forEach(function (g) { par[g.cle] = []; });
      it.lignes.forEach(function (r) { var k = serieDe(r); if (k != null) par[k].push(r); });
      groupes.forEach(function (g) {
        var ls = par[g.cle]; if (!ls.length) return;
        var x = moy(ls, (cfg.x || {}).champ), y = moy(ls, (cfg.y || {}).champ), t = calculer(ls, mesure);
        if (x == null || y == null || t == null) return;
        var item = { cle: it.cle + SEP + g.cle, libelle: it.libelle + ' × ' + g.libelle, valeur: t, lignes: ls, couleur: g.couleur };
        if (cfg.infobulle) item.info = lignesInfo(ls, cfg.infobulle, C);
        vues.add(g.cle);
        sub.push(item);
        pts.push({ x: x, y: y, t: t, item: item, libelle: it.libelle, serie: g.libelle, couleur: g.couleur, g: g.cle });
      });
    });
    groupes = groupes.filter(function (g) { return vues.has(g.cle); });
    if (filtrer) pts = filtrer(groupes, pts, function (p) { return p.g; });
    return { points: pts, total: pts.length, groupes: groupes, items: sub, regroupe: true };
  }
  function htmlBulles(d, o) {
    var pts = d.points; if (!pts.length) return htmlVide(o);
    var mt = maxListe(pts.map(function (p) { return Math.abs(p.t); })) || 1;
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    // Marge de 8 % autour des valeurs, sans passer sous zéro quand elles sont toutes positives (un PIB n'est jamais négatif).
    var pad = function (l) { var a = minListe(l), b = maxListe(l), m = (b - a || Math.abs(a) || 1) * 0.08;
      return [a >= 0 ? Math.max(0, a - m) : a - m, b + m]; };
    var axes = o.axes || {}, px = pad(xs), py = pad(ys);
    var ex = echelleY(px[0], px[1], false, 6, axes.x), eY = echelleY(py[0], py[1], false, 5, axes.y);
    var fmtX = formatAxe(o, axes.x, o.fmtNum), fmtY = formatAxe(o, axes.y, o.fmtNum);
    var libX = uneLigne((axes.x || {}).titre || o.libX), libY = uneLigne((axes.y || {}).titre || o.libY);
    // Axes x / y : moyennes de colonnes (chômage, revenu…) ; le format du bloc (format: 'entier', 'euros'…) ne vaut que pour la taille.
    var r = cadre(Object.assign({}, o, { fmt: o.fmtNum }), eY, null, { h: 22, b: 40, titresY: false }),
      X = function (v) { return r.x0 + (v - ex.min) / (ex.max - ex.min) * (r.x1 - r.x0); };
    // rayon de la plus grande bulle : plus petit quand les bulles sont nombreuses (moins de recouvrements)
    var nb = d.points.length, R = nb > 40 ? Math.max(6, Math.min(16, (r.x1 - r.x0) / 30)) : nb > 10
      ? Math.max(8, Math.min(26, (r.x1 - r.x0) / 20)) : Math.max(10, Math.min(36, (r.x1 - r.x0) / 14)),
        rayon = function (t) { return Math.max(2, Math.sqrt(Math.abs(t) / mt) * R); };
    var s = grilleX(ex, X, r, axes.x ? fmtX : null);
    // noms écrits quel que soit le nombre de bulles : posés de la plus grande à la plus petite, chacun seulement s'il a une place libre
    var etiq = d.regroupe || d.noms, eti = etiquettes(r.W, r.H, r.x0 + 2);
    pts.slice().sort(function (a, b) { return Math.abs(b.t) - Math.abs(a.t); }).forEach(function (p) {
      if (!dansEchelle(p.x, ex) || !dansEchelle(p.y, eY)) return;
      var cx = X(p.x), cy = r.y(p.y), rr = rayon(p.t), coul = p.t < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : p.couleur;
      var tip = (p.libelle ? p.libelle + '\n' : '') + (p.groupe ? o.libDim + ' : ' + p.groupe + '\n' : '')
        + (p.serie ? o.libSerie + ' : ' + p.serie + '\n' : '') + libX + ' : ' + fmtX(p.x) + '\n' + libY + ' : ' + fmtY(p.y) + '\n'
          + o.libT + ' : ' + o.fmt(p.t) + (p.item && p.item.info ? '\n' + p.item.info : '');
      s += '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="' + rr.toFixed(1) + '" fill="' + cssCouleur(coul)
        + '" fill-opacity="0.55" stroke="' + cssCouleur(coul) + '" stroke-width="1"'
        + (p.item && o.clic ? ' class="sk-clic"' + attrClic(o, p.item) : '') + (pts.length <= 1500 ? attrTip(tip) : '') + '/>';
      eti.ajouter(cx, cy, rr, etiq ? couper(p.libelle, 120) : '');
    });
    s += eti.svg();
    s += txtX(r.x1, r.y0 + 33, libX + ' →', 'end', 'sk-axe-titre') + txtX(r.x0, r.y1 - 9, '↑ ' + libY, 'start', 'sk-axe-titre');
    return (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + svgAxes(r, s, { clic: d.regroupe && o.clic, label: o.T('ariaBulles') })
      + '<p class="sk-note">' + esc(o.T('tailleBulles').replace('{t}', o.libT).replace('{max}', o.fmt(mt))) + '</p>'
      + (d.total > pts.length && !d.regroupe ? '<p class="sk-note">'
        + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total))) + '</p>' : '');
  }

  // Carte : fond = GeoJSON (FeatureCollection de polygones, projection de Mercator). Deux modes :
  //   choroplèthe — dimension dont les valeurs sont celles de la propriété `cleFond` des zones (ex. iso3 : BEL, FRA…) ; plusieurs
  //                 zones peuvent partager une valeur (provinces d'une même région) ; zone sans donnée en gris ;
  //   points      — lat / lon (colonnes) : une bulle par catégorie de la dimension (position moyenne) ou par ligne, surface = mesure.
  // cadrage : 'donnees' (zones renseignées ou points ; défaut) ou 'fond' (tout le fond) ; cadrageSans : clés des zones (cleFond) ou
  // des points (dimension) dessinées mais ignorées par le cadre (ex. ['RUS'] : l'Europe sans s'étirer jusqu'au Pacifique).
  function merc(lon, lat) { lat = Math.max(-85, Math.min(85, lat)); return [lon, Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI]; }
  function anneaux(g) { return !g ? [] : g.type === 'Polygon' ? g.coordinates : g.type === 'MultiPolygon' ? [].concat.apply([], g.coordinates) : []; }
  // Contours PRINCIPAUX d'une zone, pour le cadrage : les polygones d'au moins 20 % de la surface du plus grand. Les îles et
  // territoires éloignés (Guyane pour la France, Svalbard, pointe de la Tchoukotka passée le 180ᵉ méridien…) n'étirent plus
  // le cadre jusqu'à l'autre bout du monde ; ils restent dessinés s'ils y tombent.
  function contoursPrincipaux(g) {
    var polys = !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    var aire = function (a) { var s = 0;
      for (var i = 0, j = a.length - 1; i < a.length; j = i++) { var p = merc(a[i][0], a[i][1]), q = merc(a[j][0], a[j][1]);
        s += (q[0] + p[0]) * (q[1] - p[1]); } return Math.abs(s / 2); };
    var aires = polys.map(function (p) { return p[0] ? aire(p[0]) : 0; }), max = maxListe(aires) || 0;
    return polys.filter(function (p, k) { return aires[k] >= max * 0.2; }).map(function (p) { return p[0]; });
  }
  function preparerCarte(lignes, cfg, C) {
    var feats = (cfg.fond && cfg.fond.features) || [], mesure = cfg.mesure || { type: 'compte' };
    if (cfg.lat && cfg.lon) {
      var la = lecteur(cfg.lat.champ), lo = lecteur(cfg.lon.champ), pts = [], items;
      var pos = function (ls) { var a = calculer(ls, { type: 'moyenne', champ: la }), b = calculer(ls, { type: 'moyenne', champ: lo });
        return a == null || b == null ? null : [b, a]; };
      if (cfg.dimension) {
        items = agreger(lignes, { dimension: cfg.dimension, mesure: mesure, infobulle: cfg.infobulle }, C);
        items.forEach(function (it, k) { var p = pos(it.lignes);
          if (p && it.valeur != null) pts.push({ p: p, item: it, couleur: it.couleur || C.palette[k % C.palette.length] }); });
      } else {
        items = [];
        (lignes || []).forEach(function (r, k) { var p = pos([r]), v = calculer([r], mesure);
          if (p && v != null) pts.push({ p: p, item: { cle: String(k), libelle: '', valeur: v, lignes: [r] } }); });
      }
      return { feats: feats, points: pts, items: items, mode: 'points' };
    }
    var cle = cfg.cleFond || 'id', its = agreger(lignes, { dimension: cfg.dimension, mesure: mesure, infobulle: cfg.infobulle }, C), par = dico(),
      connues = dico();
    its.forEach(function (it) { par[it.cle] = it; });
    feats.forEach(function (f) { var v = f.properties && f.properties[cle]; if (v != null) connues[String(v)] = 1; });
    return { feats: feats, items: its, par: par, cle: cle, mode: 'zones', horsCarte: its.filter(function (it) { return !connues[it.cle]; }) };
  }
  function htmlCarte(d, o) {
    var choro = d.mode === 'zones', W = Math.max(240, Math.round(o.largeur || 520));
    // infobulle d'une zone ou d'une bulle : « Russie : 72 ans » (valeur suivie de mesure.unite) ; nom de la taille donné
    // (libelleTaille, taille.libelle) : « Inde », puis « Population (millions) : 1 449,8 » (unité omise si ce nom la contient)
    var valT = function (nom, v) {
      var u = o.unite && !(o.libTx && String(o.libT).indexOf(o.unite) >= 0) ? ' ' + o.unite : '';
      return o.libTx ? (nom ? nom + '\n' : '') + o.libT + ' : ' + o.fmt(v) + u : (nom ? nom + ' : ' : '') + o.fmt(v) + u;
    };
    var cleDe = function (f) { var v = f.properties && f.properties[d.cle]; return v == null ? null : String(v); };
    // Cadrage : étendue (en Mercator) des zones renseignées, des points, ou de tout le fond.
    var b = [Infinity, Infinity, -Infinity, -Infinity],
      etendre = function (p) { var m = merc(p[0], p[1]); b[0] = Math.min(b[0], m[0]); b[1] = Math.min(b[1], m[1]); b[2] = Math.max(b[2], m[0]);
        b[3] = Math.max(b[3], m[1]); };
    var parFond = o.cadrage === 'fond' || (!choro && !d.points.length), sans = dico(),
      cleZone = function (f) { var v = f.properties && f.properties[d.cle || o.cleFond || 'id']; return v == null ? null : String(v); };
    (o.cadrageSans || []).forEach(function (c) { sans[c] = 1; });
    var cadrer = function (exclure) {
      d.feats.forEach(function (f) {
        if (exclure && sans[cleZone(f)]) return;
        if (parFond) anneaux(f.geometry).forEach(function (a) { a.forEach(etendre); });
        else if (choro && d.par[cleDe(f)]) contoursPrincipaux(f.geometry).forEach(function (a) { a.forEach(etendre); });
      });
      if (!choro) d.points.forEach(function (p) { if (!(exclure && sans[p.item.cle])) etendre(p.p); });
    };
    cadrer(true);
    if (!isFinite(b[0])) cadrer(false);   // toutes les zones exclues du cadre : cadre ordinaire plutôt que rien
    if (!isFinite(b[0])) return htmlVide(o);
    // Points seuls (une commune, quelques villes proches) : au moins ~1,5° de longitude autour d'eux, pour voir le fond autour.
    if (!choro && !parFond) {
      var mini = merc(1.5, 0)[0] - merc(0, 0)[0], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
      if (b[2] - b[0] < mini) { b[0] = cx - mini / 2; b[2] = cx + mini / 2; }
      if (b[3] - b[1] < mini * 0.6) { b[1] = cy - mini * 0.3; b[3] = cy + mini * 0.3; }
    }
    var bw = b[2] - b[0] || 1, bh = b[3] - b[1] || 1; b[0] -= bw * 0.04; b[2] += bw * 0.04; b[1] -= bh * 0.04; b[3] += bh * 0.04; bw = b[2] - b[0];
      bh = b[3] - b[1];
    var H = Math.round(Math.max(W * 0.45, Math.min(W * 1.05, W * bh / bw))), k = Math.min(W / bw, H / bh), ox = (W - bw * k) / 2, oy = (H - bh * k) / 2;
    var P = function (p) { var m = merc(p[0], p[1]); return [ox + (m[0] - b[0]) * k, oy + (b[3] - m[1]) * k]; };
    var chemin = function (g) { return anneaux(g)
      .map(function (a) { return 'M' + a.map(function (p) { var q = P(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z'; }).join(''); };
    var ech = choro ? echelleCouleur(d.items.map(function (i) { return i.valeur; }), o) : null, vus = dico(), s = '';
    d.feats.forEach(function (f) {
      var c = cleDe(f), it = choro && c != null ? d.par[c] : null;
      if (choro && !it && o.sansDonnee === false) return;   // seulement les zones renseignées (ex. les pays du continent sélectionné)
      var e = it ? ech(it.valeur) : null, chm = chemin(f.geometry); if (!chm) return;
      var nom = uneLigne((f.properties && (f.properties.nom || f.properties.name)) || c || '');
      s += '<path d="' + chm + '" class="sk-zone' + (it ? ' sk-zone-ok' + (o.clic ? ' sk-clic' : '') : '') + '"'
        + (e ? ' fill="' + cssCouleur(e.fill) + '" fill-opacity="' + e.op.toFixed(2) + '"' : '')
        + (it ? (vus[c] ? attrClicSouris(o, it) : attrClic(o, it))
          + attrTip(valT(it.libelle, it.valeur) + (it.info ? '\n' + it.info : '')) : (choro && nom
            ? attrTip(nom + ' : ' + o.T('sansDonnee')) : '')) + '/>';
      if (it) vus[c] = 1;
    });
    if (!choro) {
      var mt = maxListe(d.points.map(function (p) { return Math.abs(p.item.valeur); })) || 1,
        R = d.points.length > 10 ? Math.max(6, Math.min(22, W / 26)) : Math.max(8, Math.min(30, W / 18)),
          etiq = d.items.length, eti = etiquettes(W, H);   // comme les bulles : tous les points, selon la place libre
      d.points.slice().sort(function (a, z) { return Math.abs(z.item.valeur) - Math.abs(a.item.valeur); }).forEach(function (p) {
        var q = P(p.p), it = p.item, rr = Math.max(2.5, Math.sqrt(Math.abs(it.valeur) / mt) * R),
          coul = it.valeur < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : (o.couleur || p.couleur || o.palette[0]);
        s += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="' + rr.toFixed(1) + '" fill="' + cssCouleur(coul)
          + '" fill-opacity="0.6" stroke="' + cssCouleur(coul) + '"'
          + (d.items.length && o.clic ? ' class="sk-clic"' + attrClic(o, it) : '')
            + attrTip(valT(it.libelle, it.valeur) + (it.info ? '\n' + it.info : '')) + '/>';
        eti.ajouter(q[0], q[1], rr, etiq ? couper(it.libelle, 110) : '');
      });
      s += eti.svg();
    }
    var hors = choro && d.horsCarte.length ? '<p class="sk-note">'
      + esc(o.T('horsCarte').replace('{n}', d.horsCarte.length)
        .replace('{liste}', d.horsCarte.slice(0, 5).map(function (i) { return i.libelle; }).join(', ') + (d.horsCarte.length > 5 ? '…' : ''))) + '</p>' : '';
    return svgRacine('sk-svg sk-carte', W, H, o.clic, o.T('ariaCarte')) + s + '</svg>'
      + (choro ? htmlEchelle(ech, o, o.sansDonnee === false ? '' : '<span class="sk-sans"><i></i>' + esc(o.T('sansDonnee'))
        + '</span>') : '<p class="sk-note">'
          + esc(o.T('tailleBulles').replace('{t}', o.libT)
            .replace('{max}', o.fmt(maxListe(d.points.map(function (p) { return Math.abs(p.item.valeur); })) || 0))) + '</p>') + hors;
  }

  var MODES_BARRES = { 'barres': 'simple', 'barres-empilees': 'empilees', 'barres-empilees100': 'empilees100', 'barres100': 'cent' };
