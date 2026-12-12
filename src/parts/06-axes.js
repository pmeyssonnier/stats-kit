  // ── Graphiques à AXES : lignes, aires, barres + ligne (« combine »), nuage de points ───────────────────────────────────
  // Repère en pixels (viewBox = largeur réelle du bloc) : texte net et lisible quelle que soit la taille. Axe des y « arrondi »
  // (pas de 1, 2 ou 5 × 10ⁿ) qui contient toujours 0 pour des barres ou des aires ; valeurs négatives sous l'axe zéro.
  function pasRond(brut) {
    var p = Math.pow(10, Math.floor(Math.log10(brut || 1)));
    return [1, 2, 2.5, 5, 10].map(function (m) { return m * p; }).find(function (x) { return x >= brut; }) || 10 * p;
  }
  function echelleY(min, max, avecZero, n) {
    if (avecZero) { min = Math.min(0, min); max = Math.max(0, max); }
    if (min === max) { min -= 1; max += 1; }
    var pas = pasRond((max - min) / (n || 5)), lo = Math.floor(min / pas) * pas, hi = Math.ceil(max / pas) * pas, ticks = [];
    for (var v = lo, k = 0; v <= hi + pas / 2 && k < 50; k++, v = lo + k * pas) ticks.push(Number(v.toFixed(10)));
    return { min: lo, max: hi, ticks: ticks };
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
    return items;
  }
  // S (facultatif, nuage et bulles) : séries de la configuration ; la couleur suit alors la série, la dimension reste rappelée (p.d).
  function preparerNuage(lignes, cfg, C, filtrer, S) {
    var lx = lecteur((cfg.x || {}).champ), ly = lecteur((cfg.y || {}).champ), dim = cfg.dimension, lg = dim ? lecteur(dim.champ) : null;
    var serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var ln = cfg.etiquette && cfg.etiquette.champ ? lecteur(cfg.etiquette.champ) : null;   // nom de chaque point (ex. le pays)
    var lt = cfg.type === 'bulles' ? lecteur((cfg.taille || {}).champ) : null;
    var pts = [];
    (lignes || []).forEach(function (r) {
      var x = num(lx(r)), y = num(ly(r)); if (x == null || y == null) return;
      var g = lg ? lg(r) : '', n = ln ? ln(r) : null;
      var t = lt ? num(lt(r)) : null; if (lt && t == null) return;
      var d = estVide(g) ? '' : String(g);
      if (serieDe) { var k = serieDe(r); if (k == null) return; pts.push({ x: x, y: y, t: t, g: k, d: d, nom: estVide(n) ? '' : String(n) }); return; }
      pts.push({ x: x, y: y, t: t, g: d, nom: estVide(n) ? '' : String(n) });
    });
    var lib = function (g) { var l = dim && typeof dim.libelle === 'function' ? dim.libelle(g) : null;
      return estVide(l) ? (g === '' ? C.T('vide') : g) : String(l); };
    if (S) {
      var presentes = new Set(pts.map(function (p) { return p.g; }));
      var gs = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; })
        .filter(function (s) { return presentes.has(s.cle); });
      return finirNuage(pts, gs, cfg, filtrer, lib);
    }
    var cles = Array.from(new Set(pts.map(function (p) { return p.g; })));
    cles.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    var groupes = cles.map(function (g, k) {
      return { cle: g, libelle: lib(g), couleur: dim && propre(dim.couleurs, g) ? dim.couleurs[g] : C.palette[k % C.palette.length] };
    });
    return finirNuage(pts, groupes, cfg, filtrer, lib);
  }
  function finirNuage(pts, groupes, cfg, filtrer, lib) {
    // Filtrer avant d'échantillonner, pour qu'une série rare reste sélectionnable et garde sa couleur.
    if (filtrer) pts = filtrer(groupes, pts, function (p) { return p.g; });
    var total = pts.length, max = cfg.maxPoints || 4000;
    if (total > max) { var pas = total / max, ech = []; for (var i = 0; i < max; i++) ech.push(pts[Math.floor(i * pas)]); pts = ech; }
    return { points: pts, total: total, groupes: groupes, libDim: lib };
  }
  function txtX(x, y, t, ancre, cls) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + ancre + '" class="'
    + (cls || 'sk-axe-txt') + '">' + esc(t) + '</text>'; }
  // Cadre commun : marges, grille horizontale et graduations de l'axe des y (gauche ; droite pour la ligne d'un combine).
  function cadre(o, eG, eD, marges) {
    var W = Math.max(240, Math.round(o.largeur || 520)), H = o.hauteur || Math.round(Math.max(190, Math.min(320, W * 0.55)));
    var fmtA = function (v) { var s = o.fmt(v); return s.length > 9 ? String(Math.round(v)) : s; };
    // Axe de droite (ligne d'un combine) : au format de la ligne (pourcentage…), pas à celui des barres (euros…).
    var fmtD = o.fmtLigne ? function (v) { var s = o.fmtLigne(v); return s.length > 9 ? String(Math.round(v)) : s; } : fmtA;
    var lg = Math.max.apply(null, eG.ticks.map(function (t) { return fmtA(t).length; })),
      ld = eD ? Math.max.apply(null, eD.ticks.map(function (t) { return fmtD(t).length; })) : 0;
    var m = { g: 10 + lg * 6.5, d: eD ? 10 + ld * 6.5 : 12, h: (marges || {}).h || 10, b: (marges || {}).b || 26 };
    var r = { W: W, H: H, x0: m.g, x1: W - m.d, y0: H - m.b, y1: m.h, fmtA: fmtA };
    r.y = function (v) { return r.y0 - (v - eG.min) / (eG.max - eG.min) * (r.y0 - r.y1); };
    r.yD = eD ? function (v) { return r.y0 - (v - eD.min) / (eD.max - eD.min) * (r.y0 - r.y1); } : null;
    var s = '';
    eG.ticks.forEach(function (t) { var y = r.y(t); s += '<line x1="' + r.x0 + '" x2="' + r.x1 + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1)
      + '" class="' + (t === 0 ? 'sk-axe-zero' : 'sk-grille') + '"/>'
      + txtX(r.x0 - 5, y + 3.5, fmtA(t), 'end'); });
    if (eD) eD.ticks.forEach(function (t) { s += txtX(r.x1 + 5, r.yD(t) + 3.5, fmtD(t), 'start', 'sk-axe-txt sk-axe-droit'); });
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
      return '<rect x="' + (xc(i) - larg / 2).toFixed(1) + '" y="' + r.y1 + '" width="' + larg.toFixed(1) + '" height="' + (r.y0 - r.y1).toFixed(1)
        + '" class="sk-bande' + (o.clic ? ' sk-clic' : '') + '"'
        + attrClic(o, it) + attrTip(tip(it)) + (o.clic ? ' aria-label="' + esc(tip(it).split('\n')[0]) + '"' : '') + '/>';
    }).join('');
  }
  function chemin(pts) { var d = '', ouvert = false;
    pts.forEach(function (p) { if (!p) { ouvert = false; return; } d += (ouvert ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1);
      ouvert = true; }); return d; }
  // Racine SVG commune : classes, repère en pixels, rôle (« group » si des éléments sont cliquables, sinon « img ») et nom accessible.
  function svgRacine(classes, W, H, clic, aria) { return '<svg class="' + classes + '" viewBox="0 0 ' + W + ' ' + H + '" role="'
    + (clic ? 'group' : 'img') + '" aria-label="' + esc(aria) + '">'; }
  function svgAxes(r, corps, aria) { return svgRacine('sk-svg sk-axes', r.W, r.H, aria.clic, aria.label) + r.svg + corps + '</svg>'; }
  // Graduations verticales d'un axe x numérique (nuage, bulles) : grille, trait du zéro, valeur sous l'axe.
  function grilleX(ex, X, r) {
    return ex.ticks.map(function (t) { return '<line x1="' + X(t).toFixed(1) + '" x2="' + X(t).toFixed(1) + '" y1="' + r.y1 + '" y2="' + r.y0
      + '" class="' + (t === 0 ? 'sk-axe-zero' : 'sk-grille') + '"/>'
      + txtX(X(t), r.y0 + 16, r.fmtA(t), 'middle'); }).join('');
  }

  // Lignes (une courbe par série) et aires (une couche ; empilées avec des séries).
  function htmlCourbes(items, o, aires) {
    if (!items.length) return htmlVide(o);
    var S = o.series, empile = aires && S;
    var val = function (it, s) { return s ? it.series[s.cle] : it.valeur; };
    var cumul = items.map(function () { return 0; }), couches = (S || [null]).map(function (s) {
      return items.map(function (it, i) { var v = val(it, s); if (v == null) return empile ? [cumul[i], cumul[i]] : null;
        var b = empile ? cumul[i] : 0; if (empile) cumul[i] += v; return [b, empile ? cumul[i] : v]; });
    });
    // Bornes de l'axe : les valeurs tracées ; la base (0 ou couche du dessous) ne compte que pour des aires — des lignes de 11 à 15 %
    // gardent un axe resserré au lieu d'être écrasées en haut d'un axe 0 – 15.
    var tout = []; couches.forEach(function (c) { c.forEach(function (p) { if (p) { tout.push(p[1]); if (aires) tout.push(p[0]); } }); });
    if (!tout.length) return htmlVide(o);
    var eG = echelleY(minListe(tout), maxListe(tout), aires, 5), r = cadre(o, eG, null);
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
          corps += '<path d="' + d + '" fill="' + esc(coul(k)) + '" fill-opacity="' + (empile ? 0.85 : 0.3) + '" stroke="none"/>';
        });
      }
      corps += '<path d="' + chemin(haut) + '" fill="none" stroke="' + esc(coul(k)) + '" stroke-width="2" stroke-linejoin="round"/>';
      if (!aires || n <= 40) haut.forEach(function (p) { if (p) corps += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="'
        + (n > 40 ? 1.5 : 2.8) + '" fill="' + esc(coul(k)) + '"/>'; });
    });
    var tip = function (it) {
      var s = it.libelle + (S ? '' : ' : ' + o.fmtV(it.valeur));
      if (S) s += S.map(function (se) { return '\n' + se.libelle + ' : ' + o.fmtV(it.series[se.cle]); }).join('')
        + (empile ? '\n' + o.T('total') + ' : ' + o.fmtV(S.reduce(function (t, se) { return t + (it.series[se.cle] || 0); }, 0)) : '');
      return it.info ? s + '\n' + it.info : s;
    };
    return (S && o.legende !== false ? htmlLegende(S, o) : '')
      + svgAxes(r, corps + axeX(items, r, xc) + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T(aires ? 'ariaAires' : 'ariaLignes') });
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
    var r = cadre(oA, echelleY(minListe(vals), maxListe(vals), true, 5), null, { h: 16, b: 26 });
    var n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var bw = contigu ? larg : Math.max(2, Math.min(larg * 0.7, 64)), z = r.y(0), corps = '';
    var rect = function (x, y, h, coul) {
      return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(0.5, h).toFixed(1) + '"'
        + (contigu ? ' class="sk-col-contigu"' : (S ? '' : ' rx="2"')) + ' fill="' + esc(coul) + '"/>';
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
            + '" text-anchor="middle" class="sk-seg-txt" fill="' + encreSur(coul) + '">' + Math.round(w) + ' %</text>';
          cum += w;
        });
      } else {
        var y = r.y(v), coul = v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : cent ? couleurDe(it, i, o) : (it.couleur || o.couleur || o.palette[0]);
        corps += rect(x, Math.min(y, z), Math.abs(z - y), coul);
      }
      var bord = piles ? (v < 0 ? piles[i].min : piles[i].max) : v;
      if (etiquettes && !c100) corps += txtX(xc(i), r.y(bord) + (v < 0 ? 12 : -4), cent ? Math.round(v) + ' %' : o.fmt(it.valeur), 'middle',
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
      + svgAxes(r, corps + axe + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T(contigu ? 'ariaHistogramme' : 'ariaColonnes') });
  }

  // Barres groupées (axe de gauche) et une courbe par série (axe de droite).
  function htmlCombine(items, o) {
    if (!items.length) return htmlVide(o);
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
    var eG = echelleY(minListe(vb), maxListe(vb), true, 5), eD = vl.length ? echelleY(minListe(vl), maxListe(vl), false, eG.ticks.length - 1) : null;
    var r = cadre(o, eG, eD), n = items.length, larg = (r.x1 - r.x0) / n, xc = function (i) { return r.x0 + larg * (i + 0.5); };
    var z = r.y(0), corps = '', pas = larg * 0.82 / Math.max(1, traces.length), bw = S ? pas * 0.9 : Math.max(2, larg * 0.62);
    traces.forEach(function (t, j) {
      t.barres.forEach(function (v, i) {
        if (v == null || (S && v === 0)) return;
        var y = r.y(v), x = xc(i) + (j - (traces.length - 1) / 2) * pas - bw / 2;
        var coul = S ? t.couleur : v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : cb;
        corps += '<rect x="' + x.toFixed(1) + '" y="' + Math.min(y, z).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="'
          + Math.max(0.5, Math.abs(z - y)).toFixed(1) + '" rx="2" fill="'
          + esc(coul) + '"' + (S ? ' fill-opacity="0.55"' : '') + '/>';
      });
    });
    if (eD) traces.forEach(function (t) {
      var pts = t.ligne.map(function (v, i) { return v == null ? null : [xc(i), r.yD(v)]; });
      if (!pts.some(Boolean)) return;
      corps += '<path d="' + chemin(pts) + '" fill="none" stroke="' + esc(t.couleur) + '" stroke-width="2.2" stroke-linejoin="round"/>';
      pts.forEach(function (p) { if (p) corps += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="'
        + (S && n * S.length > 120 ? 1.5 : 2.8) + '" fill="' + esc(t.couleur) + '"/>'; });
    });
    var fL = function (v) { return v == null || !o.fmtLigne ? o.fmt(v) : o.fmtLigne(v); };
    var tip = function (it) {
      var mesures = S ? o.libBarres + ' / ' + o.libLigne + '\n' + S.map(function (s) {
        return s.libelle + ' : ' + o.fmtV(it.series && it.series[s.cle]) + ' / ' + fL(it.series2 && it.series2[s.cle]);
      }).join('\n') : o.libBarres + ' : ' + o.fmtV(it.valeur) + '\n' + o.libLigne + ' : ' + fL(it.valeur2);
      return it.libelle + '\n' + mesures + (it.info ? '\n' + it.info : '');
    };
    var legende = o.legende === false ? '' : htmlLegende(S || [{ libelle: o.libBarres, couleur: cb }, { libelle: o.libLigne, couleur: cl }], o);
    return legende + (S ? '<p class="sk-note">← ' + esc(o.libBarres) + ' · ' + esc(o.libLigne) + ' →</p>' : '')
      + svgAxes(r, corps + axeX(items, r, xc) + bandes(items, r, xc, larg, o, tip), { clic: o.clic, label: o.T('ariaCombine') });
  }

  // Nuage de points : x et y numériques ligne par ligne, couleur par catégorie (dimension, facultative) ; au-delà de maxPoints,
  // échantillon régulier, signalé sous le graphique.
  function htmlNuage(d, o) {
    var pts = d.points; if (!pts.length) return htmlVide(o);
    var ex = echelleY(minListe(pts.map(function (p) { return p.x; })), maxListe(pts.map(function (p) { return p.x; })), false, 6);
    var eY = echelleY(minListe(pts.map(function (p) { return p.y; })), maxListe(pts.map(function (p) { return p.y; })), false, 5);
    var r = cadre(o, eY, null, { h: 22, b: 40 }), X = function (v) { return r.x0 + (v - ex.min) / (ex.max - ex.min) * (r.x1 - r.x0); };
    var coul = dico(); d.groupes.forEach(function (g) { coul[g.cle] = g.couleur; });
    var lib = dico(); d.groupes.forEach(function (g) { lib[g.cle] = g.libelle; });
    var s = grilleX(ex, X, r);
    var rp = pts.length > 1500 ? 1.8 : 3;
    // infobulle : nom du point, puis sa catégorie (couleur) ; avec une série, la couleur suit la série et la dimension reste rappelée
    var entete = function (p) {
      if (p.d === undefined) return (p.nom ? p.nom + '\n' : '') + (p.g !== '' ? (p.nom ? o.libDim + ' : ' : '') + lib[p.g] + '\n' : '');
      var dl = p.d !== '' ? d.libDim(p.d) : '';
      return (p.nom || dl ? (p.nom || dl) + '\n' : '') + (p.nom && dl ? o.libDim + ' : ' + dl + '\n' : '') + o.libSerie + ' : ' + lib[p.g] + '\n';
    };
    pts.forEach(function (p) {
      s += '<circle cx="' + X(p.x).toFixed(1) + '" cy="' + r.y(p.y).toFixed(1) + '" r="' + rp + '" fill="' + esc(coul[p.g]) + '" fill-opacity="0.75"'
        + (pts.length <= 1500 ? attrTip(entete(p) + o.libX + ' : ' + o.fmt(p.x) + '\n' + o.libY + ' : ' + o.fmt(p.y)) : '') + '/>';
    });
    // titres hors de la zone des points
    s += txtX(r.x1, r.y0 + 33, o.libX + ' →', 'end', 'sk-axe-titre') + txtX(r.x0, r.y1 - 9, '↑ ' + o.libY, 'start', 'sk-axe-titre');
    return (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + svgAxes(r, s, { clic: false, label: o.T('ariaNuage') })
      + (d.total > pts.length ? '<p class="sk-note">' + esc(o.T('echantillon').replace('{n}', o.fmt(pts.length)).replace('{total}', o.fmt(d.total)))
        + '</p>' : '');
  }

