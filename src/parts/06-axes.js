  // ── Graphiques à AXES : lignes, aires, barres + ligne (« combine »), nuage de points ───────────────────────────────────
  // Repère en pixels (viewBox = largeur réelle du bloc) : texte net et lisible quelle que soit la taille. Axe des y « arrondi »
  // (pas de 1, 2 ou 5 × 10ⁿ) qui contient toujours 0 pour des barres ou des aires ; valeurs négatives sous l'axe zéro.
  function pasRond(brut) {
    brut = Math.abs(brut) || 1;   // écart attendu > 0 ; 0, NaN ou négatif ne cassent pas l'échelle
    var p = Math.pow(10, Math.floor(Math.log10(brut)));
    return [1, 2, 2.5, 5, 10].map(function (m) { return m * p; }).find(function (x) { return x >= brut; }) || 10 * p;
  }
  function echelleY(min, max, avecZero, n, axe) {
    if (avecZero) { min = Math.min(0, min); max = Math.max(0, max); }
    if (min === max) { min -= 1; max += 1; }
    var pas = pasRond((max - min) / (n || 5)), lo = Math.floor(min / pas) * pas, hi = Math.ceil(max / pas) * pas, ticks = [];
    for (var v = lo, k = 0; v <= hi + pas / 2 && k < 50; k++, v = lo + k * pas) ticks.push(Number(v.toFixed(10)));
    var auto = { min: lo, max: hi, ticks: ticks };
    var fixeMin = axe && Number.isFinite(axe.min), fixeMax = axe && Number.isFinite(axe.max);
    if (!fixeMin && !fixeMax) return auto;
    var bas = fixeMin ? axe.min : Math.min(lo, axe.max - pas), haut = fixeMax ? axe.max : Math.max(hi, axe.min + pas);
    if (!(haut > bas) || !Number.isFinite(haut - bas)) return auto;
    var pasFixe = pasRond((haut - bas) / Math.max(1, n || 5));
    var graduations = [bas], debut = Math.ceil(bas / pasFixe) * pasFixe, eps = pasFixe * 0.000001;
    for (var i = 0; i < 50 && debut + i * pasFixe < haut - eps; i++) {
      // graduation ronde trop près d'une borne fixe (19 et 20) : sautée, les deux textes se chevaucheraient
      var x = debut + i * pasFixe; if (x - bas > pasFixe * 0.4 && haut - x > pasFixe * 0.4) graduations.push(Number(x.toPrecision(14)));
    }
    graduations.push(haut);
    return { min: bas, max: haut, ticks: graduations, fixe: true };
  }

  function formatAxe(o, a, defaut) {
    if (!a || (a.unite == null && a.decimales == null && a.multiplicateur == null)) return defaut;
    return function (v) {
      if (v == null) return defaut(v);
      var n = v * (a.multiplicateur === 100 ? 100 : 1), d = a.decimales;
      return (Number.isInteger(d) && d >= 0 && d <= 6 ? o.fmtDec(n, d) : o.fmtNum(n)) + (a.unite ? ' ' + a.unite : '');
    };
  }

  // Axe temporel mensuel : réserver une place aux mois absents sans ajouter de données aux agrégats ni au détail.
  function moisAxes(items, axe) {
    if (!axe || axe.periode !== 'mois' || items.length < 2) return items;
    var mois = function (it) {
      var m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(it.cle);
      return m ? +m[1] * 12 + +m[2] - 1 : NaN;
    };
    var parMois = new Map(items.map(function (it) { return [mois(it), it]; }));
    if (parMois.has(NaN)) return items;
    var dates = Array.from(parMois.keys()).sort(function (a, b) { return a - b; }), n = dates[dates.length - 1] - dates[0] + 1;
    if (n > 2400) return items;   // périodes extrêmes : conserver le dessin catégoriel
    return Array.from({ length: n }, function (_, i) {
      var d = dates[0] + i, cle = String(Math.floor(d / 12)).padStart(4, '0') + '-' + String(d % 12 + 1).padStart(2, '0');
      return parMois.get(d) || { cle: cle, libelle: cle, lacune: true, valeur: null };
    });
  }

  // Données des graphiques à axes : catégories de l'axe x (dimension, triées par clé : mois, années, tranches…) et, par catégorie,
  // la mesure — par série (une courbe ou une couche par valeur de série ; valeur absente = trou, jamais 0) et la mesure de la ligne
  // d'un « combine ». Le nuage, lui, garde les lignes : un point par ligne (x, y numériques).
  function preparerAxes(lignes, cfg, C) {
    var dim = Object.assign({ ordre: cfg.dimension && cfg.dimension.classes ? 'classes' : 'cle' }, cfg.dimension || {});
    var items = agreger(lignes, { dimension: dim, mesure: cfg.mesure, infobulle: cfg.infobulle }, C);
    var S = listeSeries(cfg.series), serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var ligne = cfg.type === 'combine' ? cfg.mesureLigne || { type: 'compte' } : null;
    items.forEach(function (it) {
      if (S) {   // même affectation que les barres (« Autres » compris) ; une série sans ligne garde la valeur de calculer([]) (vide d'une courbe)
        var par = dico(); S.forEach(function (s) { par[s.cle] = []; });
        it.lignes.forEach(function (r) { var k = serieDe(r); if (k != null) par[k].push(r); });
        it.series = dico();
        S.forEach(function (s) { it.series[s.cle] = calculer(par[s.cle], cfg.mesure); });
        if (ligne) {
          it.series2 = dico();
          S.forEach(function (s) {
            var lignesSerie = par[s.cle];
            it.series2[s.cle] = lignesSerie.length ? calculer(lignesSerie, ligne) : null;
          });
        }
      }
      if (ligne) it.valeur2 = calculer(it.lignes, ligne);
    });
    // cumul (lignes, aires ; mesure additive, vérifiée par le bloc) : somme courante dans l'ordre de l'axe ; une valeur absente
    // compte pour 0 (la courbe reste au niveau atteint). La valeur propre au point reste dans it.increment (et it.seriesIncrement).
    if (cfg.cumul && (cfg.type === 'lignes' || cfg.type === 'aires')) {
      var s = 0, sS = dico();
      items.forEach(function (it) {
        it.increment = it.valeur; s += it.valeur == null ? 0 : it.valeur; it.valeur = s;
        if (it.series) {
          it.seriesIncrement = it.series; it.series = dico();
          Object.keys(it.seriesIncrement).forEach(function (k) {
            var v = it.seriesIncrement[k]; sS[k] = (sS[k] || 0) + (v == null ? 0 : v); it.series[k] = sS[k];
          });
        }
      });
    }
    return items;
  }
  // S (facultatif, nuage et bulles) : séries de la configuration ; la couleur suit alors la série, la dimension reste rappelée (p.d).
  function preparerNuage(lignes, cfg, C, filtrer, S) {
    var lx = lecteur((cfg.x || {}).champ), ly = lecteur((cfg.y || {}).champ), dim = cfg.dimension, lg = dim ? lecteur(dim.champ) : null;
    var serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var ln = cfg.etiquette && cfg.etiquette.champ ? lecteur(cfg.etiquette.champ) : null;   // nom de chaque point (ex. le pays)
    var lt = cfg.type === 'bulles' ? lecteur((cfg.taille || {}).champ) : null;
    var infos = cfg.type === 'nuage' && cfg.infobulle, pts = [];
    (lignes || []).forEach(function (r) {
      var x = num(lx(r)), y = num(ly(r)); if (x == null || y == null) return;
      var g = lg ? lg(r) : '', n = ln ? ln(r) : null;
      var t = lt ? num(lt(r)) : null; if (lt && t == null) return;
      var d = estVide(g) ? '' : String(g);
      var k = serieDe ? serieDe(r) : d; if (k == null) return;
      var p = { x: x, y: y, t: t, g: k, d: d, nom: estVide(n) ? '' : uneLigne(n) };
      if (infos) p.ligne = r;
      pts.push(p);
    });
    var lib = function (g) { var l = dim && typeof dim.libelle === 'function' ? dim.libelle(g) : null;
      return uneLigne(estVide(l) ? g : l) || C.T('vide'); };
    if (S) {
      var presentes = new Set(pts.map(function (p) { return p.g; }));
      var gs = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; })
        .filter(function (s) { return presentes.has(s.cle); });
      return finirNuage(pts, gs, cfg, filtrer, lib, C, true);
    }
    var cles = Array.from(new Set(pts.map(function (p) { return p.g; })));
    cles.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    var groupes = cles.map(function (g, k) {
      return { cle: g, libelle: lib(g), couleur: dim && propre(dim.couleurs, g) ? dim.couleurs[g] : C.palette[k % C.palette.length] };
    });
    return finirNuage(pts, groupes, cfg, filtrer, lib, C);
  }
  function finirNuage(pts, groupes, cfg, filtrer, lib, C, serie) {
    // Filtrer avant d'échantillonner, pour qu'une série rare reste sélectionnable et garde sa couleur.
    if (filtrer) pts = filtrer(groupes, pts, function (p) { return p.g; });
    var total = pts.length, max = cfg.maxPoints || 4000;
    if (total > max) { var pas = total / max, ech = []; for (var i = 0; i < max; i++) ech.push(pts[Math.floor(i * pas)]); pts = ech; }
    if (cfg.type === 'nuage' && cfg.infobulle && pts.length <= 1500) pts.forEach(function (p) {
      p.info = lignesInfo([p.ligne], cfg.infobulle, C); delete p.ligne;
    });
    return { points: pts, total: total, groupes: groupes, libDim: lib, serie: !!serie };
  }
  function txtX(x, y, t, ancre, cls) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + ancre + '" class="'
    + (cls || 'sk-axe-txt') + '">' + esc(t) + '</text>'; }
  // Cadre commun : marges, grille horizontale et graduations de l'axe des y (gauche ; droite pour la ligne d'un combine).
  function cadre(o, eG, eD, marges) {
    var W = Math.max(240, Math.round(o.largeur || 520)), H = o.hauteur || Math.round(Math.max(190, Math.min(320, W * 0.55)));
    var axes = o.axes || {}, titreG = (!marges || marges.titresY !== false) && (axes.y || {}).titre || '', titreD = eD ? (axes.yDroite || {}).titre || '' : '';
    var titreX = marges && marges.titreX && (axes.x || {}).titre || '';
    var fmtA = formatAxe(o, axes.y, function (v) { var s = o.fmt(v); return s.length > 9 ? String(Math.round(v)) : s; });
    // Axe de droite (ligne d'un combine) : au format de la ligne (pourcentage…), pas à celui des barres (euros…).
    var fmtD = formatAxe(o, axes.yDroite,
      o.fmtLigne ? function (v) { var s = o.fmtLigne(v); return s.length > 9 ? String(Math.round(v)) : s; }
        : function (v) { var s = o.fmt(v); return s.length > 9 ? String(Math.round(v)) : s; });
    var lg = Math.max.apply(null, eG.ticks.map(function (t) { return fmtA(t).length; })),
      ld = eD ? Math.max.apply(null, eD.ticks.map(function (t) { return fmtD(t).length; })) : 0;
    var m = { g: 10 + lg * 6.5, d: eD ? 10 + ld * 6.5 : 12,
      h: Math.max(titreG || titreD ? 24 : 10, (marges || {}).h || 10), b: ((marges || {}).b || 26) + (titreX ? 17 : 0) };
    m.g = Math.min(m.g, W / 3); m.d = Math.min(m.d, W / 3);
    var r = { W: W, H: H, x0: m.g, x1: W - m.d, y0: H - m.b, y1: m.h, fmtA: fmtA };
    r.y = function (v) { return r.y0 - (v - eG.min) / (eG.max - eG.min) * (r.y0 - r.y1); };
    r.yD = eD ? function (v) { return r.y0 - (v - eD.min) / (eD.max - eD.min) * (r.y0 - r.y1); } : null;
    var s = '';
    eG.ticks.forEach(function (t) { var y = r.y(t); s += '<line x1="' + r.x0 + '" x2="' + r.x1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1)
      + '" class="' + (t === 0 ? 'sk-axe-zero' : 'sk-grille') + '"/>'
      + txtX(r.x0 - 5, y + 3.5, fmtA(t), 'end'); });
    // axe de droite : si une borne est fixée, ses graduations ne tombent plus sur la grille de gauche → trait d'axe et repères
    var reperes = eD && (eG.fixe || eD.fixe);
    if (reperes) s += '<line x1="' + r.x1.toFixed(1) + '" x2="' + r.x1.toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0 + '" class="sk-axe-cote"/>';
    if (eD) eD.ticks.forEach(function (t) {
      if (reperes) s += '<line x1="' + r.x1.toFixed(1) + '" x2="' + (r.x1 + 4).toFixed(1) + '" y1="' + r.yD(t).toFixed(1) + '" y2="'
        + r.yD(t).toFixed(1) + '" class="sk-axe-cote"/>';
      s += txtX(r.x1 + (reperes ? 7 : 5), r.yD(t) + 3.5, fmtD(t), 'start', 'sk-axe-txt sk-axe-droit');
    });
    var limite = (r.x1 - r.x0) / (titreG && titreD ? 2 : 1);
    if (titreG) s += txtX(r.x0, 13, couper(titreG, limite), 'start', 'sk-axe-titre');
    if (titreD) s += txtX(r.x1, 13, couper(titreD, limite), 'end', 'sk-axe-titre');
    if (titreX) s += txtX((r.x0 + r.x1) / 2, H - 5, couper(titreX, limite), 'middle', 'sk-axe-titre');
    r.svg = s;
    return r;
  }
  // Libellés de l'axe x : un sur k pour qu'ils ne se chevauchent pas (≈ 7 px par caractère).
  function axeX(items, r, xc) {
    var larg = (r.x1 - r.x0) / Math.max(1, items.length), lmax = Math.max.apply(null, items.map(function (i) { return String(i.libelle).length; })) * 6.2 + 8;
    var k = Math.max(1, Math.ceil(lmax / larg)), s = '';
    items.forEach(function (it, i) { if (i % k === 0) s += txtX(xc(i), r.y0 + 16, it.libelle, 'middle'); });
    return s;
  }
  // Colonnes cliquables (détail au clic) et infobulle d'une catégorie : une bande invisible par catégorie, sur toute la hauteur.
  function bandes(items, r, xc, larg, o, tip) {
    return items.map(function (it, i) {
      if (it.lacune) return '';
      return '<rect x="' + (xc(i) - larg / 2).toFixed(1) + '" y="' + r.y1 + '" width="' + larg.toFixed(1) + '" height="' + (r.y0 - r.y1).toFixed(1)
        + '" class="sk-bande' + (o.clic ? ' sk-clic' : '') + '"'
        + attrClic(o, it) + attrTip(tip(it)) + (o.clic ? ' aria-label="' + esc(tip(it).split('\n')[0]) + '"' : '') + '/>';
    }).join('');
  }
  function chemin(pts) { var d = '', ouvert = false;
    pts.forEach(function (p) { if (!p) { ouvert = false; return; } d += (ouvert ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      ouvert = true; }); return d; }
  // Racine SVG commune : classes, repère en pixels, rôle (« group » si des éléments sont cliquables, sinon « img ») et nom accessible.
  // attrs (facultatif) : attributs ajoutés à la balise (ex. largeur et hauteur fixées du Gantt défilant), commençant par une espace.
  function svgRacine(classes, W, H, clic, aria, attrs) { return '<svg' + (attrs || '') + ' class="' + classes + '" viewBox="0 0 ' + W + ' ' + H + '" role="'
    + (clic ? 'group' : 'img') + '" aria-label="' + esc(aria) + '">'; }
  function svgAxes(r, corps, aria) { return svgRacine('sk-svg sk-axes', r.W, r.H, aria.clic, aria.label) + r.svg + corps + '</svg>'; }
  // Graduations verticales d'un axe x numérique (nuage, bulles) : grille, trait du zéro, valeur sous l'axe.
  function rognerTrace(trace, r, fixe) {
    if (!fixe) return trace;
    var w = r.x1 - r.x0, h = r.y0 - r.y1;
    return '<svg x="' + r.x0 + '" y="' + r.y1 + '" width="' + w + '" height="' + h + '" overflow="hidden"'
      + ' viewBox="' + [r.x0, r.y1, w, h].join(' ') + '">' + trace + '</svg>';
  }

  function dansEchelle(v, e) { return !e.fixe || (v >= e.min && v <= e.max); }
  function grilleX(ex, X, r, fmt) {
    return ex.ticks.map(function (t) { return '<line x1="' + X(t).toFixed(1) + '" x2="' + X(t).toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0
      + '" class="' + (t === 0 ? 'sk-axe-zero' : 'sk-grille') + '"/>'
      + txtX(X(t), r.y0 + 16, (fmt || r.fmtA)(t), 'middle'); }).join('');
  }

  // ── Lignes de référence et annotations ──
  // references: [{ valeur: n | 'moyenne' | 'mediane' | 'min' | 'max', libelle?, couleur?, style?: 'tirets' | 'plein' | 'pointilles',
  //   axe?: 'y' (défaut) | 'x' (nuage) | 'droite' (ligne d'un combine) } | { de, a, libelle?, couleur?, axe? } (zone)]
  // valeurs : celles que le graphique trace sur cet axe (moyenne, médiane… calculées sur elles). → [{ v | de, a, lib, tip, couleur, style }]
  var REF_CALCULS = { moyenne: 'refMoyenne', mediane: 'refMediane', min: 'refMin', max: 'refMax' };
  function resoudreRefs(o, axe, valeurs, fmt) {
    var l = Array.isArray(o.references) ? o.references : [], vs = valeurs.filter(function (v) { return typeof v === 'number' && isFinite(v); });
    fmt = fmt || o.fmt;
    return l.map(function (r) {
      if (!r || typeof r !== 'object' || (r.axe || 'y') !== axe) return null;
      var lib = typeof r.libelle === 'string' ? r.libelle : '', base = { couleur: r.couleur, style: r.style };
      if (num(r.de) != null && num(r.a) != null) {
        var de = Math.min(num(r.de), num(r.a)), a = Math.max(num(r.de), num(r.a)), txt = fmt(de) + ' – ' + fmt(a);
        return Object.assign(base, { de: de, a: a, lib: lib || txt, tip: o.T('refZone', { lib: lib || o.T('refZoneNom'), de: fmt(de), a: fmt(a) }) });
      }
      var v = num(r.valeur), cle = REF_CALCULS[r.valeur];
      if (cle) {
        if (!vs.length) return null;
        var t = vs.slice().sort(function (x, y) { return x - y; }), n = t.length;
        v = r.valeur === 'moyenne' ? t.reduce(function (s, x) { return s + x; }, 0) / n : r.valeur === 'min' ? t[0] : r.valeur === 'max' ? t[n - 1]
          : (n % 2 ? t[(n - 1) / 2] : (t[n / 2 - 1] + t[n / 2]) / 2);
        lib = lib || o.T(cle);
      }
      if (v == null) return null;
      var txt2 = lib ? lib + ' : ' + fmt(v) : fmt(v);
      return Object.assign(base, { v: v, lib: txt2, tip: o.T('refTip', { lib: txt2 }) });
    }).filter(Boolean);
  }
  // nombres à faire entrer dans l'échelle (ligne ou zone visibles)
  function bornesRefs(refs) { return refs.reduce(function (l, r) { return l.concat(r.v != null ? [r.v] : [r.de, r.a]); }, []); }
  var REF_TIRETS = { plein: '', pointilles: '1.5 3', tirets: '6 4' };
  // libellé d'une référence, de sa couleur s'il en a une
  function txtRef(f, x, y, ancre) {
    var t = txtX(x, y, f.lib, ancre, 'sk-ref-txt');
    return f.couleur ? t.replace('<text ', '<text style="fill:' + cssCouleur(f.couleur) + '" ') : t;
  }
  function attrsRef(r) {
    var d = REF_TIRETS[r.style] != null ? REF_TIRETS[r.style] : REF_TIRETS.tirets;
    // couleur en style : la règle .sk-ref l'emporterait sur un attribut stroke
    return (r.couleur ? ' style="stroke:' + cssCouleur(r.couleur) + '"' : '') + ' stroke-dasharray="' + (d || 'none') + '"';
  }
  // Lignes horizontales (Y : valeur → y en pixels ; e : échelle, pour les bornes fixées) ; libellé au bout, au-dessus de la ligne.
  function svgRefsY(refs, r, Y, e, droite) {
    var s = '', dans = function (v) { return !e.fixe || (v >= e.min && v <= e.max); }, pris = [];
    // deux libellés à moins de 12 px l'un de l'autre : le second est décalé (au-dessus, sinon en dessous)
    var place = function (ty) {
      for (var k = 0; k < 6 && pris.some(function (p) { return Math.abs(p - ty) < 12; }); k++) ty = ty - 12 < r.y1 + 9 ? ty + 24 : ty - 12;
      pris.push(ty); return ty;
    };
    refs.forEach(function (f) {
      if (f.v == null) {   // zone
        var a = Math.max(Math.min(f.a, e.max), e.min), de = Math.max(Math.min(f.de, e.max), e.min), y1 = Y(a), y2 = Y(de);
        if (y2 - y1 < 0.5) return;
        s += '<rect x="' + r.x0.toFixed(1) + '" y="' + y1.toFixed(1) + '" width="' + (r.x1 - r.x0).toFixed(1) + '" height="' + (y2 - y1).toFixed(1)
          + '" class="sk-ref-zone"' + (f.couleur ? ' style="fill:' + cssCouleur(f.couleur) + '"' : '') + attrTip(f.tip) + '/>'
          + txtRef(f, droite ? r.x0 + 4 : r.x1 - 4, place(y2 - y1 >= 16 ? y2 - 4 : y1 - 4), droite ? 'start' : 'end');
        return;
      }
      if (!dans(f.v)) return;
      var y = Y(f.v), ty = place(y - 4 < r.y1 + 9 ? y + 12 : y - 4);
      s += '<line x1="' + r.x0.toFixed(1) + '" x2="' + r.x1.toFixed(1) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="sk-ref"' + attrsRef(f)
        + attrTip(f.tip) + '/>' + txtRef(f, droite ? r.x0 + 4 : r.x1 - 4, ty, droite ? 'start' : 'end');
    });
    return s;
  }
  // Lignes verticales (axe x numérique d'un nuage)
  function svgRefsX(refs, r, X, e) {
    var s = '';
    refs.forEach(function (f) {
      if (f.v == null) {
        var de = X(Math.max(f.de, e.min)), a = X(Math.min(f.a, e.max));
        if (a - de < 0.5) return;
        s += '<rect x="' + de.toFixed(1) + '" y="' + r.y1 + '" width="' + (a - de).toFixed(1) + '" height="' + (r.y0 - r.y1).toFixed(1) + '" class="sk-ref-zone"'
          + (f.couleur ? ' style="fill:' + cssCouleur(f.couleur) + '"' : '') + attrTip(f.tip) + '/>' + txtRef(f, de + 4, r.y1 + 12, 'start');
        return;
      }
      if (f.v < e.min || f.v > e.max) return;
      var x = X(f.v), droite = x > (r.x0 + r.x1) / 2;
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0 + '" class="sk-ref"' + attrsRef(f) + attrTip(f.tip) + '/>'
        + txtRef(f, x + (droite ? -4 : 4), r.y1 + 12, droite ? 'end' : 'start');
    });
    return s;
  }
  // Annotations d'un axe de catégories : [{ cle, texte, couleur? }] → trait vertical sur la catégorie, texte en haut (décalé d'un
  // cran quand deux textes se suivent de près).
  function svgAnnotations(items, o, r, xc) {
    var l = Array.isArray(o.annotations) ? o.annotations : [], s = '', fins = [-Infinity, -Infinity, -Infinity];
    l.map(function (a) {
      if (!a || typeof a.texte !== 'string' || !a.texte || a.cle == null) return null;
      var i = items.findIndex(function (it) { return String(it.cle) === String(a.cle); });
      return i < 0 ? null : { a: a, i: i };
    }).filter(Boolean).sort(function (p, q) { return p.i - q.i; }).forEach(function (p) {
      var x = xc(p.i), droite = x > r.x0 + (r.x1 - r.x0) * 0.6, larg = Math.min(String(p.a.texte).length * 6.6, (r.x1 - r.x0) * 0.6);
      // étage (0 à 2) dont le texte précédent finit avant celui-ci ; sinon le moins encombré
      var deb = droite ? x - 3 - larg : x + 3, cran = fins.findIndex(function (f) { return f + 6 <= deb; });
      if (cran < 0) cran = fins.indexOf(minListe(fins));
      fins[cran] = droite ? x : x + 3 + larg;
      var y = r.y1 + 10 + cran * 13, coul = p.a.couleur ? ' style="stroke:' + cssCouleur(p.a.couleur) + '"' : '';
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (y + 3).toFixed(1) + '" y2="' + r.y0 + '" class="sk-annot"' + coul
        + attrTip(o.T('annotationTip', { cle: items[p.i].libelle, texte: p.a.texte })) + '/>'
        + txtX(x + (droite ? -3 : 3), y, couper(p.a.texte, (r.x1 - r.x0) * 0.6), droite ? 'end' : 'start', 'sk-annot-txt');
    });
    return s;
  }
  // Annotations d'un nuage : [{ x, y, texte }] → cercle autour du point, texte à côté
  function svgAnnotationsXY(o, r, X, Y, ex, ey) {
    var l = Array.isArray(o.annotations) ? o.annotations : [], s = '';
    l.forEach(function (a) {
      var x = a && num(a.x), y = a && num(a.y);
      if (x == null || y == null || typeof a.texte !== 'string' || !a.texte || x < ex.min || x > ex.max || y < ey.min || y > ey.max) return;
      var px = X(x), py = Y(y), droite = px > (r.x0 + r.x1) / 2;
      s += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="7" class="sk-annot-point"' + (a.couleur ? ' style="stroke:' + cssCouleur(a.couleur) + '"' : '')
        + attrTip(a.texte + ' (' + o.fmt(x) + ' ; ' + o.fmt(y) + ')') + '/>'
        + txtX(px + (droite ? -10 : 10), py + 4, couper(a.texte, (r.x1 - r.x0) * 0.45), droite ? 'end' : 'start', 'sk-annot-txt');
    });
    return s;
  }

  // Lignes (une courbe par série) et aires (une couche ; empilées avec des séries).
  function htmlCourbes(items, o, aires) {
    if (!items.length) return htmlVide(o);
    var axes = o.axes || {};
    items = moisAxes(items, axes.x);
    var S = o.series, empile = aires && S;
    var val = function (it, s) { return s ? it.series && it.series[s.cle] : it.valeur; };
    var cumul = items.map(function () { return 0; }), couches = (S || [null]).map(function (s) {
      return items.map(function (it, i) { if (it.lacune) return null; var v = val(it, s); if (v == null) return empile ? [cumul[i], cumul[i]] : null;
        var b = empile ? cumul[i] : 0; if (empile) cumul[i] += v; return [b, empile ? cumul[i] : v]; });
    });
    // Bornes de l'axe : les valeurs tracées ; la base (0 ou couche du dessous) ne compte que pour des aires — des lignes de 11 à 15 %
    // gardent un axe resserré au lieu d'être écrasées en haut d'un axe 0 – 15.
    var tout = []; couches.forEach(function (c) { c.forEach(function (p) { if (p) { tout.push(p[1]); if (aires) tout.push(p[0]); } }); });
    if (!tout.length) return htmlVide(o);
    var traces = []; couches.forEach(function (c) { c.forEach(function (p) { if (p) traces.push(p[1]); }); });
    var refs = resoudreRefs(o, 'y', empile ? cumul : traces, formatAxe(o, axes.y, o.fmt)), tb = tout.concat(bornesRefs(refs));
    var eG = echelleY(minListe(tb), maxListe(tb), aires, 5, axes.y), r = cadre(o, eG, null, { titreX: true });
    var n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var coul = function (k) { return S ? (S[k].couleur || o.palette[k % o.palette.length]) : (o.couleur || o.palette[0]); };
    var corps = '';
    couches.forEach(function (c, k) {
      var haut = c.map(function (p, i) { return p ? [xc(i), r.y(p[1])] : null; });
      if (aires) {   // aire : bord haut puis bord bas (axe zéro ou couche du dessous) en sens inverse, par tronçon sans trou
        var tron = [], cour = [];
        c.forEach(function (p, i) { if (p) cour.push(i); else if (cour.length) { tron.push(cour); cour = []; } }); if (cour.length) tron.push(cour);
        tron.forEach(function (t) {
          var d = chemin(t.map(function (i) { return [xc(i), r.y(c[i][1])]; }))
            + t.slice().reverse().map(function (i) { return 'L' + xc(i).toFixed(1) + ' ' + r.y(empile ? c[i][0] : 0).toFixed(1); }).join('') + 'Z';
          corps += '<path d="' + d + '" fill="' + cssCouleur(coul(k)) + '" fill-opacity="' + (empile ? 0.85 : 0.3) + '" stroke="none"/>';
        });
      }
      corps += '<path d="' + chemin(haut) + '" fill="none" stroke="' + cssCouleur(coul(k)) + '" stroke-width="2" stroke-linejoin="round"/>';
      if (!aires || n <= 40) haut.forEach(function (p) { if (p) corps += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="'
        + (n > 40 ? 1.5 : 2.8) + '" fill="' + cssCouleur(coul(k)) + '"/>'; });
    });
    var tip = function (it) {
      var s = it.libelle + (S ? '' : ' : ' + o.fmtV(it.valeur));
      if (S) s += S.map(function (se) { return '\n' + se.libelle + ' : ' + o.fmtV(it.series[se.cle]); }).join('')
        + (empile ? '\n' + o.T('total') + ' : ' + o.fmtV(S.reduce(function (t, se) { return t + (it.series[se.cle] || 0); }, 0)) : '');
      return it.info ? s + '\n' + it.info : s;
    };
    return (S && o.legende !== false ? htmlLegende(S, o) : '')
      + svgAxes(r, rognerTrace(corps, r, eG.fixe) + svgRefsY(refs, r, r.y, eG) + svgAnnotations(items, o, r, xc) + axeX(items, r, xc)
        + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T(aires ? 'ariaAires' : 'ariaLignes') });
  }

  // Barres VERTICALES (colonnes) — mêmes modes que htmlBarres : 'simple' (négatives sous l'axe zéro), 'empilees', 'cent' ; contigu :
  // histogramme (barres jointives ; axe x gradué aux BORNES des intervalles quand elles sont finies).
  function htmlColonnes(items, o, mode, contigu) {
    if (!items.length) return htmlVide(o);
    var tot = sommeItems(items), cent = mode === 'cent', c100 = mode === 'empilees100', S = mode === 'empilees' || c100 || (cent && !contigu) ? o.series : null;
    var haut = function (it) { return c100 ? (it.valeur ? 100 : 0) : cent ? (tot ? it.valeur / tot * 100 : 0) : it.valeur; };
    var part = function (it, s) { return c100 ? partSerie(it, s) : cent ? (tot ? (it.series[s.cle] || 0) / tot * 100 : 0) : (it.series[s.cle] || 0); };
    var piles = S && !c100 && !cent && empilementNegatif(items, S) ? items.map(function (it) { return pileSignee(it, S); }) : null;
    var vals = piles ? piles.flatMap(function (p) { return [p.min, p.max]; }) : items.map(haut).filter(function (v) { return v != null; }).concat([0]);
    var neg = !cent && minListe(vals) < 0, oN = neg ? Object.assign({}, o, { negatifs: true }) : o;
    var oA = cent || c100 ? Object.assign({}, o, { fmt: function (v) { return Math.round(v) + ' %'; } }) : o;
    var bornes = contigu && items.every(function (it) { return it.classe && isFinite(it.classe.min) && isFinite(it.classe.max); });
    // références : sur les valeurs des barres (hauteur totale d'une barre empilée) ; pas sur des barres en %
    var refs = cent || c100 ? [] : resoudreRefs(o, 'y', items.map(function (it) { return it.valeur; }), formatAxe(o, (o.axes || {}).y, o.fmt));
    vals = vals.concat(bornesRefs(refs));
    var eG = echelleY(minListe(vals), maxListe(vals), true, 5, (o.axes || {}).y);
    var r = cadre(oA, eG, null, { h: 16, b: 26 });
    var n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var bw = contigu ? larg : Math.max(2, Math.min(larg * 0.7, 64)), z = r.y(0), corps = '';
    var rect = function (x, y, h, coul) {
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.5, h).toFixed(1) + '"'
        + (contigu ? ' class="sk-col-contigu"' : (S ? '' : ' rx="2"')) + ' fill="' + cssCouleur(coul) + '"/>';
    };
    var etiquettes = items.every(function (it) { return String(o.fmt(it.valeur)).length * 6.2 + 4 <= larg; });
    items.forEach(function (it, i) {
      var x = xc(i) - bw / 2, v = haut(it);
      if (v == null) return;
      if (piles) {
        piles[i].segments.forEach(function (s, j) {
          if (s.valeur) corps += rect(x, r.y(s.fin), r.y(s.debut) - r.y(s.fin), S[j].couleur || o.palette[j % o.palette.length]);
        });
      } else if (S) {
        var cum = 0;
        S.forEach(function (s, j) {
          var w = part(it, s); if (!w) return;
          var y1 = r.y(cum + w), h = r.y(cum) - y1, coul = s.couleur || o.palette[j % o.palette.length];
          corps += rect(x, y1, h, coul);
          if (c100 && h >= 14 && bw >= 30) corps += '<text x="' + xc(i).toFixed(1) + '" y="' + (y1 + h / 2 + 3.5).toFixed(1)
            + '" text-anchor="middle" class="sk-seg-txt" fill="' + encreSur(cssCouleur(coul)) + '">' + Math.round(w) + ' %</text>';
          cum += w;
        });
      } else {
        var y = r.y(v), coul = v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : cent ? couleurDe(it, i, o) : (it.couleur || o.couleur || o.palette[0]);
        corps += rect(x, Math.min(y, z), Math.abs(z - y), coul);
      }
      var bord = piles ? (v < 0 ? piles[i].min : piles[i].max) : v;
      if (etiquettes && !c100) corps += txtX(xc(i), r.y(bord) + (v < 0 ? 12 : -4), cent ? texteCent(it, Math.round(v) + ' %', o) : o.fmt(it.valeur), 'middle',
        'sk-axe-txt sk-col-val');
    });
    var axe = '';
    if (bornes) {   // graduations aux bornes : 0, 10, 20… (un libellé sur k pour qu'ils ne se chevauchent pas)
      var f = function (x) { try { return x.toLocaleString(o.langue || 'fr', { maximumFractionDigits: 6 }); } catch (e) { return String(x); } };
      var ed = items.map(function (it) { return it.classe.min; }).concat([items[n - 1].classe.max]);
      var lmax = maxListe(ed.map(function (x) { return f(x).length; })) * 6.2 + 8, k = Math.max(1, Math.ceil(lmax / larg));
      ed.forEach(function (x, i) { if (i % k === 0 || i === n) axe += '<line x1="' + (r.x0 + larg * i).toFixed(1) + '" x2="'
        + (r.x0 + larg * i).toFixed(1) + '" y1="' + r.y0 + '" y2="' + (r.y0 + 4) + '" class="sk-axe-zero"/>'
        + (i % k === 0 ? txtX(r.x0 + larg * i, r.y0 + 16, f(x), 'middle') : ''); });
    } else axe = axeX(items, r, xc);
    var tip = function (it) {
      if (c100) return texteTip100(it, o);
      if (cent) { var p = tot ? it.valeur / tot * 100 : 0; return it.libelle + ' : ' + o.fmtV(it.valeur) + ' (' + p.toFixed(1) + '%)'
        + (it.info ? '\n' + it.info : ''); }
      return texteTip(it, tot, oN);
    };
    return (S && o.legende !== false ? htmlLegende(S, o) : '')
      + svgAxes(r, rognerTrace(corps, r, eG.fixe) + svgRefsY(refs, r, r.y, eG) + (contigu ? '' : svgAnnotations(items, o, r, xc)) + axe
        + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T(contigu ? 'ariaHistogramme' : 'ariaColonnes') });
  }

  // Barres groupées (axe de gauche) et une courbe par série (axe de droite).
  function htmlCombine(items, o) {
    if (!items.length) return htmlVide(o);
    var axes = o.axes || {};
    items = moisAxes(items, axes.x);
    var S = o.series, cb = o.couleur || o.palette[0], cl = o.couleurLigne || o.palette[2 % o.palette.length];
    var traces = (S || [null]).map(function (s, j) {
      return {
        couleur: s ? s.couleur || o.palette[j % o.palette.length] : cl,
        barres: items.map(function (it) { return s ? it.series && it.series[s.cle] : it.valeur; }),
        ligne: items.map(function (it) { return s ? it.series2 && it.series2[s.cle] : it.valeur2; }),
      };
    });
    var vb = traces.flatMap(function (t) { return t.barres; }).filter(function (v) { return v != null; }).concat([0]);
    var vl = traces.flatMap(function (t) { return t.ligne; }).filter(function (v) { return v != null; });
    var fB0 = formatAxe(o, axes.y, o.fmt), fL0 = formatAxe(o, axes.yDroite, o.fmtLigne || o.fmt);
    var refsG = resoudreRefs(o, 'y', vb.slice(0, -1), fB0), refsD = vl.length ? resoudreRefs(Object.assign({}, o, { fmt: fL0 }), 'droite', vl, fL0) : [];
    vb = vb.concat(bornesRefs(refsG)); vl = vl.length ? vl.concat(bornesRefs(refsD)) : vl;
    var eG = echelleY(minListe(vb), maxListe(vb), true, 5, axes.y);
    var eD = vl.length ? echelleY(minListe(vl), maxListe(vl), false, eG.ticks.length - 1, axes.yDroite) : null;
    var r = cadre(o, eG, eD, { titreX: true }), n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var z = r.y(0), corps = '', pas = larg * 0.82 / Math.max(1, traces.length), bw = S ? pas * 0.9 : Math.max(2, larg * 0.62);
    traces.forEach(function (t, j) {
      t.barres.forEach(function (v, i) {
        if (v == null || (S && v === 0)) return;
        var y = r.y(v), x = xc(i) + (j - (traces.length - 1) / 2) * pas - bw / 2;
        var coul = S ? t.couleur : v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : cb;
        corps += '<rect x="' + x.toFixed(1) + '" y="' + Math.min(y, z).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="'
          + Math.max(0.5, Math.abs(z - y)).toFixed(1) + '" rx="2" fill="'
          + cssCouleur(coul) + '"' + (S ? ' fill-opacity="0.55"' : '') + '/>';
      });
    });
    if (eD) traces.forEach(function (t) {
      var pts = t.ligne.map(function (v, i) { return v == null ? null : [xc(i), r.yD(v)]; });
      if (!pts.some(Boolean)) return;
      corps += '<path d="' + chemin(pts) + '" fill="none" stroke="' + cssCouleur(t.couleur) + '" stroke-width="2.2" stroke-linejoin="round"/>';
      pts.forEach(function (p) { if (p) corps += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="'
        + (S && n * S.length > 120 ? 1.5 : 2.8) + '" fill="' + cssCouleur(t.couleur) + '"/>'; });
    });
    var fB = formatAxe(o, axes.y, o.fmtV);
    var fL = formatAxe(o, axes.yDroite, function (v) { return v == null || !o.fmtLigne ? o.fmt(v) : o.fmtLigne(v); });
    var tip = function (it) {
      var mesures = S ? o.libBarres + ' / ' + o.libLigne + '\n' + S.map(function (s) {
        return s.libelle + ' : ' + fB(it.series && it.series[s.cle]) + ' / ' + fL(it.series2 && it.series2[s.cle]);
      }).join('\n') : o.libBarres + ' : ' + fB(it.valeur) + '\n' + o.libLigne + ' : ' + fL(it.valeur2);
      return it.libelle + '\n' + mesures + (it.info ? '\n' + it.info : '');
    };
    var legende = o.legende === false ? '' : htmlLegende(S || [{ libelle: o.libBarres, couleur: cb }, { libelle: o.libLigne, couleur: cl }], o);
    return legende + (S ? '<p class="sk-note">← ' + esc(o.libBarres) + ' · ' + esc(o.libLigne) + ' →</p>' : '')
      + svgAxes(r, rognerTrace(corps, r, eG.fixe || (eD && eD.fixe)) + svgRefsY(refsG, r, r.y, eG) + (eD ? svgRefsY(refsD, r, r.yD, eD, true) : '')
        + svgAnnotations(items, o, r, xc) + axeX(items, r, xc) + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T('ariaCombine') });
  }

  // En-tête de l'infobulle d'un point (nuage, matrice) : son nom, puis sa catégorie (couleur) ; avec une série, la couleur suit la
  // série et la dimension reste rappelée.
  function entetePoint(p, d, o, lib) {
    if (!d.serie) return (p.nom ? p.nom + '\n' : '') + (p.g !== '' ? (p.nom ? o.libDim + ' : ' : '') + lib[p.g] + '\n' : '');
    var dl = p.d !== '' ? d.libDim(p.d) : '';
    return (p.nom || dl ? (p.nom || dl) + '\n' : '') + (p.nom && dl ? o.libDim + ' : ' + dl + '\n' : '') + o.libSerie + ' : ' + lib[p.g] + '\n';
  }
  // Nuage de points : x et y numériques ligne par ligne, couleur par catégorie (dimension, facultative) ; au-delà de maxPoints,
  // échantillon régulier, signalé sous le graphique.
  function htmlNuage(d, o) {
    var pts = d.points; if (!pts.length) return htmlVide(o);
    var axes = o.axes || {};
    var fmtX = formatAxe(o, axes.x, o.fmt), fmtY = formatAxe(o, axes.y, o.fmt);
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var refsX = resoudreRefs(o, 'x', xs, fmtX), refsY = resoudreRefs(o, 'y', ys, fmtY);
    xs = xs.concat(bornesRefs(refsX)); ys = ys.concat(bornesRefs(refsY));
    var ex = echelleY(minListe(xs), maxListe(xs), false, 6, axes.x);
    var eY = echelleY(minListe(ys), maxListe(ys), false, 5, axes.y);
    var libX = uneLigne((axes.x || {}).titre || o.libX), libY = uneLigne((axes.y || {}).titre || o.libY);
    var r = cadre(o, eY, null, { h: 22, b: 40, titresY: false }), X = function (v) { return r.x0 + (v - ex.min) / (ex.max - ex.min) * (r.x1 - r.x0); };
    var coul = dico(); d.groupes.forEach(function (g) { coul[g.cle] = g.couleur; });
    var lib = dico(); d.groupes.forEach(function (g) { lib[g.cle] = g.libelle; });
    var s = grilleX(ex, X, r, axes.x ? fmtX : null);
    var rp = pts.length > 1500 ? 1.8 : 3;
    // infobulle : nom du point, puis sa catégorie (couleur) ; avec une série, la couleur suit la série et la dimension reste rappelée
    var entete = function (p) { return entetePoint(p, d, o, lib); };
    pts.forEach(function (p) {
      if (!dansEchelle(p.x, ex) || !dansEchelle(p.y, eY)) return;
      var tip = entete(p) + libX + ' : ' + fmtX(p.x) + '\n' + libY + ' : ' + fmtY(p.y);
      if (p.info) tip += '\n' + p.info;
      s += '<circle cx="' + X(p.x).toFixed(1) + '" cy="' + r.y(p.y).toFixed(1) + '" r="' + rp + '" fill="' + cssCouleur(coul[p.g]) + '" fill-opacity="0.75"'
        + (pts.length <= 1500 ? attrTip(tip) : '') + '/>';
    });
    s += svgRefsY(refsY, r, r.y, eY) + svgRefsX(refsX, r, X, ex) + svgAnnotationsXY(o, r, X, r.y, ex, eY);
    // titres hors de la zone des points
    s += txtX(r.x1, r.y0 + 33, libX + ' →', 'end', 'sk-axe-titre') + txtX(r.x0, r.y1 - 9, '↑ ' + libY, 'start', 'sk-axe-titre');
    return (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + svgAxes(r, s, { clic: false, label: o.T('ariaNuage') })
      + (d.total > pts.length ? '<p class="sk-note">' + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total)))
        + '</p>' : '');
  }


  // Matrice de nuages (scatter plot matrix) : variables: [{ champ, libelle? } | 'champ', …] (2 à 8 colonnes numériques). Hors
  // diagonale, le nuage de chaque paire (ligne i → axe y, colonne j → axe x) ; sur la diagonale, l'histogramme de la colonne (empilé
  // par catégorie). Couleur par dimension ou par série, comme le nuage ; légende cliquable ; au-delà de maxPoints (800), échantillon.
  var MATRICE_MAX = 8;
  function variablesMatrice(cfg) {
    return (Array.isArray(cfg.variables) ? cfg.variables : []).map(function (v) {
      var c = typeof v === 'string' ? { champ: v } : v;
      return c && (typeof c.champ === 'string' || typeof c.champ === 'function')
        ? { champ: c.champ, libelle: uneLigne(c.libelle || (typeof c.champ === 'string' ? c.champ : '')) } : null;
    }).filter(Boolean);
  }
  function preparerMatrice(lignes, cfg, C, filtrer, S) {
    var vars = variablesMatrice(cfg), lv = vars.map(function (v) { return lecteur(v.champ); });
    // Réutilise la préparation du nuage (groupes, couleurs, séries) : x = numéro de la ligne, d'où ses valeurs (null si illisible)
    var vals = [], gardees = (lignes || []).filter(function (r) {
      var v = lv.map(function (l) { return num(l(r)); });
      // une seule valeur lisible suffit pour l'histogramme de sa colonne ; chaque nuage n'en place que les lignes qui ont ses deux valeurs
      if (!v.some(function (x) { return x != null; })) return false;
      vals.push(v); return true;
    }), rang = new Map(gardees.map(function (r, i) { return [r, i]; }));
    var base = Object.assign({}, cfg, { type: 'matrice', x: { champ: function (r) { return rang.get(r); } }, y: { champ: function () { return 0; } },
      infobulle: null, maxPoints: Infinity });
    var d = preparerNuage(gardees, base, C, null, S);
    d.points.forEach(function (p) { p.v = vals[p.x]; });
    var pts = filtrer ? filtrer(d.groupes, d.points, function (p) { return p.g; }) : d.points;
    var echelles = vars.map(function (v, j) {
      var l = pts.map(function (p) { return p.v[j]; }).filter(function (x) { return x != null; });
      return l.length ? echelleY(minListe(l), maxListe(l), false, 3) : null;
    });
    // histogrammes sur TOUS les points (avant l'échantillon) : ~12 intervalles ronds par colonne, comptés par catégorie
    var histos = echelles.map(function (e, j) {
      if (!e) return null;
      var pas = pasRond((e.max - e.min) / 12), lo = Math.floor(e.min / pas) * pas, n = Math.max(1, Math.ceil((e.max - lo) / pas - 1e-9));
      var bins = []; for (var b = 0; b < n; b++) bins.push({ a: lo + b * pas, b: lo + (b + 1) * pas, n: 0, g: dico() });
      pts.forEach(function (p) {
        var x = p.v[j]; if (x == null) return;
        var i = Math.min(n - 1, Math.max(0, Math.floor((x - lo) / pas + 1e-9))), c = bins[i]; c.n++; c.g[p.g] = (c.g[p.g] || 0) + 1;
      });
      return bins;
    });
    // résumé accessible (indépendant des infobulles) : chaque colonne (n, min, médiane, max), chaque paire (corrélation de Pearson)
    var stats = vars.map(function (v, j) {
      var l = pts.map(function (p) { return p.v[j]; }).filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
      var m = l.length, med = m ? (m % 2 ? l[(m - 1) / 2] : (l[m / 2 - 1] + l[m / 2]) / 2) : null;
      return { n: m, min: m ? l[0] : null, max: m ? l[m - 1] : null, med: med };
    }), paires = [];
    for (var a = 0; a < vars.length; a++) for (var b2 = a + 1; b2 < vars.length; b2++) paires.push(correlation(pts, a, b2));
    var total = pts.length, max = cfg.maxPoints || 800;
    if (total > max) { var pasE = total / max, ech = []; for (var i = 0; i < max; i++) ech.push(pts[Math.floor(i * pasE)]); pts = ech; }
    return { vars: vars, points: pts, total: total, groupes: d.groupes, libDim: d.libDim, serie: d.serie, echelles: echelles, histos: histos,
      stats: stats, paires: paires };
  }
  // Corrélation de Pearson des colonnes a et b sur les points qui ont les deux valeurs (null : moins de 3 paires ou colonne constante)
  function correlation(pts, a, b) {
    var xs = [], ys = [];
    pts.forEach(function (p) { if (p.v[a] != null && p.v[b] != null) { xs.push(p.v[a]); ys.push(p.v[b]); } });
    var n = xs.length, mx = 0, my = 0, sxy = 0, sxx = 0, syy = 0, k;
    if (n < 3) return { a: a, b: b, n: n, r: null };
    for (k = 0; k < n; k++) { mx += xs[k]; my += ys[k]; } mx /= n; my /= n;
    for (k = 0; k < n; k++) { var dx = xs[k] - mx, dy = ys[k] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return { a: a, b: b, n: n, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : null };
  }
  // → { html, tip(el) } : les infobulles des points sont écrites au survol (data-sk-tipf = « point,rangée,colonne »), quel que soit
  // leur nombre ; au-dessous d'une largeur minimale de case, la grille défile à l'horizontale dans la tuile.
  function htmlMatrice(d, o) {
    var n = d.vars.length, pts = d.points;
    if (!pts.length) return { html: htmlVide(o) };
    var W = Math.max(240, Math.round(o.largeur || 520)), ecart = n > 4 ? 6 : 10, CMIN = 48;
    // graduations courtes : 150 k, 2 M (cases étroites)
    var fmt = function (v) { var a = Math.abs(v); return a >= 1e6 ? o.fmtNum(v / 1e6) + ' M' : a >= 1e4 ? o.fmtNum(v / 1e3) + ' k' : o.fmtNum(v); };
    var lgT = Math.max.apply(null, d.echelles.map(function (e) { return e ? Math.max.apply(null, e.ticks.map(function (t) { return fmt(t).length; })) : 1; }));
    var mG = 20 + 8 + lgT * 6.2, mD = 10, mH = 6, mB = 16 + 18;
    // écran étroit : cases d'au moins CMIN px, la grille (plus large que la tuile) défile à l'horizontale
    var c = (W - mG - mD - ecart * (n - 1)) / n, defile = c < CMIN;
    if (defile) { c = CMIN; W = Math.ceil(mG + mD + n * c + ecart * (n - 1)); }
    var ch = o.hauteur ? Math.max(CMIN, (o.hauteur - mH - mB - ecart * (n - 1)) / n) : Math.min(c, 170);
    var H = Math.round(mH + mB + n * ch + ecart * (n - 1));
    var X0 = function (j) { return mG + j * (c + ecart); }, Y0 = function (i) { return mH + i * (ch + ecart); };
    var coul = dico(), lib = dico(); d.groupes.forEach(function (g) { coul[g.cle] = g.couleur; lib[g.cle] = g.libelle; });
    var rp = pts.length > 400 ? 1.6 : 2.3, s = '';
    var tip = function (el) {
      var k = String(el.getAttribute('data-sk-tipf') || '').split(',').map(Number), p = pts[k[0]];
      if (!p || !d.vars[k[1]] || !d.vars[k[2]]) return '';
      return entetePoint(p, d, o, lib) + d.vars[k[2]].libelle + ' : ' + fmt(p.v[k[2]]) + '\n' + d.vars[k[1]].libelle + ' : ' + fmt(p.v[k[1]]);
    };
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var x0 = X0(j), y0 = Y0(i), ex = d.echelles[j], ey = d.echelles[i];
      s += '<rect x="' + x0.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + c.toFixed(1) + '" height="' + ch.toFixed(1) + '" class="sk-mat-case"/>';
      if (!ex || !ey) continue;
      var X = function (v) { return x0 + (v - ex.min) / (ex.max - ex.min) * c; };
      var Y = function (v) { return y0 + ch - (v - ey.min) / (ey.max - ey.min) * ch; };
      ex.ticks.forEach(function (t) { s += '<line x1="' + X(t).toFixed(1) + '" x2="' + X(t).toFixed(1) + '" y1="' + y0.toFixed(1) + '" y2="'
        + (y0 + ch).toFixed(1) + '" class="sk-grille"/>'; });
      if (i !== j) ey.ticks.forEach(function (t) { s += '<line x1="' + x0.toFixed(1) + '" x2="' + (x0 + c).toFixed(1) + '" y1="' + Y(t).toFixed(1)
        + '" y2="' + Y(t).toFixed(1) + '" class="sk-grille"/>'; });
      if (i === j) {   // diagonale : histogramme de la colonne, barres empilées par catégorie (ordre de la légende)
        var bins = d.histos[j], hmax = Math.max.apply(null, bins.map(function (b) { return b.n; })) || 1, lv = d.vars[j].libelle;
        bins.forEach(function (b) {
          var xa = X(Math.max(b.a, ex.min)), xb = X(Math.min(b.b, ex.max)), w = Math.max(0.5, xb - xa - 1), haut = y0 + ch;
          var tip = lv + ' : ' + fmt(b.a) + ' – ' + fmt(b.b) + ' : ' + o.fmtNum(b.n);
          if (d.groupes.length > 1) d.groupes.forEach(function (g) { if (b.g[g.cle]) tip += '\n' + g.libelle + ' : ' + o.fmtNum(b.g[g.cle]); });
          d.groupes.forEach(function (g) {
            var k = b.g[g.cle] || 0; if (!k) return;
            var h = k / hmax * (ch - 6);
            s += '<rect x="' + xa.toFixed(1) + '" y="' + (haut - h).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1)
              + '" fill="' + cssCouleur(coul[g.cle]) + '" fill-opacity="0.8"/>';
            haut -= h;
          });
          if (b.n) s += '<rect x="' + xa.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + ch.toFixed(1)
            + '" class="sk-bande"' + attrTip(tip) + '/>';
        });
      } else {
        pts.forEach(function (p, k) {
          var vx = p.v[j], vy = p.v[i]; if (vx == null || vy == null) return;
          s += '<circle cx="' + X(vx).toFixed(1) + '" cy="' + Y(vy).toFixed(1) + '" r="' + rp + '" fill="' + cssCouleur(coul[p.g])
            + '" fill-opacity="0.7" data-sk-tipf="' + k + ',' + i + ',' + j + '"/>';
        });
      }
      // graduations : y à gauche de la 1ʳᵉ colonne (la diagonale garde l'échelle de sa rangée), x sous la dernière rangée
      // (la plus basse sautée hors dernière rangée : elle toucherait la plus haute de la rangée suivante)
      if (j === 0) ey.ticks.forEach(function (t, k) { if (k || i === n - 1) s += txtX(x0 - 4, Y(t) + 3.5, fmt(t), 'end'); });
      if (i === n - 1) {   // x : bords alignés sur la case ; une graduation qui toucherait la précédente est sautée
        var fin = -Infinity, dern = ex.ticks.length - 1;
        ex.ticks.forEach(function (t, k) {
          var txt = fmt(t), l = txt.length * 6.2, ancre = k === 0 ? 'start' : k === dern ? 'end' : 'middle';
          var g = ancre === 'start' ? X(t) : ancre === 'end' ? X(t) - l : X(t) - l / 2;
          if (g < fin + 5) return;
          s += txtX(X(t), y0 + ch + 13, txt, ancre); fin = g + l;
        });
      }
    }
    // noms des variables : sous les colonnes, et à gauche des rangées (texte vertical)
    d.vars.forEach(function (v, k) {
      s += txtX(X0(k) + c / 2, H - 4, couper(v.libelle, c), 'middle', 'sk-axe-titre');
      var yc = Y0(k) + ch / 2;
      s += '<text x="12" y="' + yc.toFixed(1) + '" transform="rotate(-90 12 ' + yc.toFixed(1) + ')" text-anchor="middle" class="sk-axe-titre">'
        + esc(couper(v.libelle, ch)) + '</text>';
    });
    var aria = o.T('ariaMatrice', { vars: d.vars.map(function (v) { return v.libelle; }).join(', ') });
    var svg = svgRacine('sk-svg sk-matrice', W, H, false, aria, defile ? ' width="' + W + '" height="' + H + '"' : '') + s + '</svg>';
    // résumé pour les lecteurs d'écran (sk-sr-fixe : gardé par alternatives()), sur toutes les lignes, échantillon ou non
    var fr = function (r) { return r == null ? '—' : o.fmtDec(r, 2); };
    var resume = '<div class="sk-sr sk-sr-fixe"><p>' + esc(o.T('matriceResume', { n: o.fmtNum(d.total) })) + '</p><ul>'
      + d.vars.map(function (v, j) { var st = d.stats[j]; return '<li>' + esc(o.T('matriceVariable', { v: v.libelle, n: o.fmtNum(st.n),
        min: st.n ? o.fmtNum(st.min) : '—', max: st.n ? o.fmtNum(st.max) : '—', med: st.n ? o.fmtNum(st.med) : '—' })) + '</li>'; }).join('')
      + d.paires.map(function (q) { return '<li>' + esc(o.T('matricePaire', { x: d.vars[q.a].libelle, y: d.vars[q.b].libelle, r: fr(q.r),
        n: o.fmtNum(q.n) })) + '</li>'; }).join('') + '</ul></div>';
    return { tip: tip, html: (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + (defile ? '<div class="sk-mat-fen" tabindex="0" role="region" aria-label="' + esc(o.T('matriceDefil')) + '">' + svg + '</div>' : svg)
      + resume
      + (d.total > pts.length ? '<p class="sk-note">' + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total)))
        + '</p>' : '') };
  }
