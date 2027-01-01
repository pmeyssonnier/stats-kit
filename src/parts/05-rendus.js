  // ── Rendus (items préparés → HTML / SVG) ─────────────────────────────────────
  function htmlVide(o) { return '<div class="sk-vide">' + esc(o.T('aucun')) + '</div>'; }
  // Élément cliquable : bouton au clavier (Tab, Entrée / Espace) ; avec un détail, aria-expanded dit s'il est ouvert (cf. marquer()).
  function attrClic(o, it) { return o.clic ? ' data-sk-cle="' + esc(it.cle) + '" role="button" tabindex="0"'
    + (o.detail ? ' aria-expanded="false"' : '') : ''; }
  // Même clé, cliquable à la souris seulement (le clavier passe par la légende : un seul arrêt de tabulation par élément).
  function attrClicSouris(o, it) { return o.clic ? ' data-sk-cle="' + esc(it.cle) + '"' : ''; }
  function attrTip(txt) { return ' data-sk-tip="' + esc(txt) + '"'; }
  function couleurDe(it, i, o) { return it.couleur || o.palette[i % o.palette.length]; }
  // Texte d'infobulle d'un élément : « libellé : valeur (part) — série A n / série B n » + lignes de mesures.
  function texteTip(it, total, o) {
    var s = it.libelle + ' : ' + o.fmtV(it.valeur) + (o.additif && total && !o.negatifs ? ' (' + pctTxt(it.valeur, total) + ')' : '');
    if (o.series && it.series) s += ' — ' + o.series.map(function (S) { return S.libelle + ' ' + o.fmtV(it.series[S.cle] || 0); }).join(' / ');
    return it.info ? s + '\n' + it.info : s;
  }
  function sommeItems(items) { return items.reduce(function (s, i) { return s + (i.valeur || 0); }, 0); }
  function htmlLegende(series, o, selection) {
    return '<div class="sk-legende' + (selection && selection.size ? ' sk-legende-filtree' : '') + '">' + series.map(function (S, k) {
      var lib = '<i aria-hidden="true" style="background:' + cssCouleur(S.couleur || o.palette[k % o.palette.length]) + '"></i>' + esc(S.libelle);
      return selection
        ? '<button type="button" class="sk-serie" data-sk-serie="' + k + '" aria-pressed="' + selection.has(S.cle) + '">' + lib + '</button>'
        : '<span>' + lib + '</span>';
    }).join('') + '</div>';
  }

  // Barres empilées à 100 % : part de chaque série dans le total de la catégorie (0 si la catégorie est vide).
  function partSerie(it, S) { return it.valeur ? (it.series[S.cle] || 0) / it.valeur * 100 : 0; }
  function pct1(p) { return (Math.round(p * 10) / 10).toString().replace('.', ',') + ' %'; }
  function texteTip100(it, o) {
    return it.libelle + ' : ' + o.fmtV(it.valeur) + ' — '
      + o.series.map(function (S) { return S.libelle + ' ' + pct1(partSerie(it, S)) + ' (' + o.fmtV(it.series[S.cle] || 0) + ')'; }).join(' / ')
      + (it.info ? '\n' + it.info : '');
  }
  function tipSegment(it, S, o) { return it.libelle + ' — ' + S.libelle + ' : ' + pct1(partSerie(it, S)) + ' (' + o.fmtV(it.series[S.cle] || 0)
    + ' sur ' + o.fmtV(it.valeur) + ')'; }
  function pileSignee(it, series) {
    var min = 0, max = 0;
    var segments = series.map(function (s) {
      var v = it.series[s.cle] || 0, base = v < 0 ? min : max, fin = base + v;
      if (v < 0) min = fin; else max = fin;
      return { debut: Math.min(base, fin), fin: Math.max(base, fin), valeur: v };
    });
    return { min: min, max: max, segments: segments };
  }
  function empilementNegatif(items, series) {
    return items.some(function (it) { return series.some(function (s) { return it.series[s.cle] < 0; }); });
  }

  // Barres horizontales — mode : 'simple' (une couleur), 'empilees' (une portion par série), 'empilees100' (portions en % de la
  // barre, qui vaut 100 %), 'cent' (part du total, en %).
  // Texte d'une barre en % selon o.affichage : 'part' → « 56% », 'nombre' → « 34 », 'nombre-part' → « 34 (56%) » (comme la
  // légende de l'anneau). La longueur de la barre montre toujours la part.
  function texteCent(it, part, o) {
    return o.affichage === 'nombre' ? o.fmt(it.valeur) : o.affichage === 'nombre-part' ? o.fmt(it.valeur) + ' (' + part + ')' : part;
  }
  // Échelle des barres en % (o.echelleBarres, option echelle) : 'total' (défaut, la piste vaut 100 % du total), 'max' (la plus forte part remplit la
  // piste) ou 'max-arrondi' (la piste va de 0 à la dizaine au-dessus de la plus forte part — 5 % sous 5 % —, borne écrite dessous).
  function borneCent(o, pmax) {
    if (o.echelleBarres === 'max') return pmax || 100;
    if (o.echelleBarres === 'max-arrondi') return !pmax ? 100 : pmax <= 5 ? 5 : Math.min(100, Math.ceil(pmax / 10 - 1e-9) * 10);
    return 100;
  }
  function htmlBarres(items, o, mode) {
    if (!items.length) return htmlVide(o);
    if (mode === 'simple' && items.some(function (i) { return i.valeur < 0; })) return htmlDivergentes(items, o);
    if (mode === 'empilees' && empilementNegatif(items, o.series)) return htmlDivergentes(items, o, o.series);
    var tot = sommeItems(items), max = maxListe(items.map(function (i) { return i.valeur || 0; })) || 1;
    var borne = mode === 'cent' ? borneCent(o, tot ? max / tot * 100 : 0) : 100, ech = 100 / borne;
    // lignes de référence (barres simples ou empilées) : l'échelle s'étend jusqu'à elles ; un trait vertical par piste
    var refs = mode === 'simple' || mode === 'empilees' ? resoudreRefs(o, 'y', items.map(function (i) { return i.valeur; }))
      .filter(function (f) { return (f.v != null ? f.v : f.a) >= 0; }) : [];
    if (refs.length) max = Math.max(max, maxListe(bornesRefs(refs)));
    var traitsRef = refs.map(function (f) {
      var pos = function (v) { return (Math.max(0, v) / max * 100).toFixed(2) + '%'; };
      return f.v != null ? '<span class="sk-ref-trait" style="left:' + pos(f.v) + (f.couleur ? ';border-color:' + cssCouleur(f.couleur) : '')
        + (f.style === 'plein' ? ';border-left-style:solid' : f.style === 'pointilles' ? ';border-left-style:dotted' : '') + '"></span>'
        : '<span class="sk-ref-bande" style="left:' + pos(f.de) + ';width:' + ((Math.max(0, f.a) - Math.max(0, f.de)) / max * 100).toFixed(2) + '%'
          + (f.couleur ? ';background:' + cssCouleur(f.couleur) : '') + '"></span>';
    }).join('');
    var rows = items.map(function (it, k) {
      var segs, val, tip = texteTip(it, tot, o);
      if (mode === 'empilees100') {
        segs = o.series.map(function (S, j) {
          var p = partSerie(it, S), coul = cssCouleur(S.couleur || o.palette[j % o.palette.length]); if (!p) return '';
          return '<div class="sk-barre sk-seg100" style="width:' + p.toFixed(2) + '%;background:' + coul + ';color:' + encreSur(coul) + ';border-radius:0"'
            + attrTip(tipSegment(it, S, o)) + '>' + (p >= 12 ? '<i class="sk-seg-cale"></i><span>' + Math.round(p) + ' %</span>' : '') + '</div>';
        }).join('');
        val = o.fmt(it.valeur); tip = texteTip100(it, o);
      } else if (mode === 'empilees') {
        segs = o.series.map(function (S, j) {
          return '<div class="sk-barre" style="width:' + ((it.series[S.cle] || 0) / max * 100).toFixed(1) + '%;background:'
            + cssCouleur(S.couleur || o.palette[j % o.palette.length]) + ';border-radius:0"></div>';
        }).join('');
        val = o.fmt(it.valeur);
      } else if (mode === 'cent') {
        var pct = tot ? it.valeur / tot * 100 : 0;
        // avec une série : la barre (part de la catégorie dans le total) se partage entre ses valeurs, chacune en % du total
        segs = o.series && it.series ? o.series.map(function (S, j) {
          var w = tot ? (it.series[S.cle] || 0) / tot * 100 : 0; if (!w) return '';
          return '<div class="sk-barre" style="width:' + (w * ech).toFixed(2) + '%;background:' + cssCouleur(S.couleur || o.palette[j % o.palette.length])
            + ';border-radius:0"'
            + attrTip(it.libelle + ' — ' + S.libelle + ' : ' + o.fmt(it.series[S.cle] || 0) + ' (' + pct1(w) + ' du total, ' + pct1(partSerie(it, S))
              + ' de « ' + it.libelle + ' »)') + '></div>';
        }).join('') : '<div class="sk-barre" style="width:' + (pct * ech).toFixed(1) + '%;background:' + cssCouleur(couleurDe(it, k, o)) + '"></div>';
        val = texteCent(it, pct.toFixed(0) + '%', o);
        tip = it.libelle + ' : ' + o.fmtV(it.valeur) + ' (' + pct.toFixed(1) + '%)' + (it.info ? '\n' + it.info : '');
      } else {
        segs = it.valeur == null ? '' : '<div class="sk-barre" style="width:' + (Math.max(0, it.valeur) / max * 100).toFixed(1) + '%;background:'
          + cssCouleur(it.couleur || o.couleur || o.palette[0]) + '"></div>';
        val = o.fmt(it.valeur);   // null → « — »
      }
      return '<div class="sk-ligne' + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, it) + attrTip(tip) + '>'
        + '<div class="sk-lbl">' + esc(it.libelle) + '</div><div class="sk-piste' + (refs.length ? ' sk-piste-ref' : '') + '">' + segs + traitsRef + '</div>'
        + '<div class="sk-val">' + esc(val) + '</div></div>';
    }).join('');
    // libellés des références au-dessus des pistes (texte lu une fois par les lecteurs d'écran)
    // (une rangée par libellé : ils ne se chevauchent jamais)
    if (refs.length) rows = '<div class="sk-ligne sk-ref-entete"><div class="sk-lbl"></div><div class="sk-ref-libs" style="height:' + (refs.length * 1.35).toFixed(2)
      + 'em">' + refs.map(function (f, k) {
        var v = f.v != null ? f.v : f.de, p = Math.max(0, v) / max * 100;
        return '<span class="sk-ref-lib" style="top:' + (k * 1.35).toFixed(2) + 'em;' + (p > 60 ? 'right:' + (100 - p).toFixed(2) : 'left:' + p.toFixed(2))
          + '%' + (f.couleur ? ';color:' + cssCouleur(f.couleur) : '') + '"' + attrTip(f.tip) + '>' + esc(f.lib) + '</span>';
      }).join('') + '</div><div class="sk-val"></div></div>' + rows;
    if (mode === 'cent' && o.echelleBarres === 'max-arrondi') rows += '<div class="sk-axe-barres" aria-hidden="true"><div class="sk-lbl"></div>'
      + '<div class="sk-axe-piste"><span>0%</span><span>' + borne + '%</span></div><div class="sk-val"></div></div>';
    // Grille (sk-barres-grille, CSS) : colonne des valeurs commune, à la largeur de la plus longue → toutes les pistes ont la même longueur.
    return ((mode === 'empilees' || mode === 'empilees100' || (mode === 'cent' && o.series)) && o.legende !== false ? htmlLegende(o.series, o) : '')
      + '<div class="sk-barres-grille">' + rows + '</div>';
  }

  // Les séries gardent leur couleur et s'empilent séparément de chaque côté de zéro.
  function htmlDivergentes(items, o, series) {
    var neg = 0, pos = 0;
    var piles = series ? items.map(function (it) { return pileSignee(it, series); }) : null;
    if (piles) piles.forEach(function (p) { neg = Math.min(neg, p.min); pos = Math.max(pos, p.max); });
    else items.forEach(function (i) { var v = i.valeur; if (v != null && v < neg) neg = v; if (v != null && v > pos) pos = v; });
    var etendue = (pos - neg) || 1, zero = -neg / etendue * 100;
    var oN = Object.assign({}, o, { negatifs: true });
    function segment(gauche, largeur, couleur, tip) {
      return '<div class="sk-barre" style="left:' + gauche.toFixed(1) + '%;width:' + largeur.toFixed(1) + '%;background:' + cssCouleur(couleur) + '"'
        + (tip ? attrTip(tip) : '') + '></div>';
    }
    return (series && o.legende !== false ? htmlLegende(series, o) : '') + '<div class="sk-divergentes">' + items.map(function (it, k) {
      var v = it.valeur, l = v == null ? 0 : Math.abs(v) / etendue * 100;
      var coul = v < 0 ? (o.couleurNegative || 'var(--sk-negatif)') : (it.couleur || o.couleur || o.palette[0]);
      var barres = piles ? piles[k].segments.map(function (s, j) {
        return s.valeur ? segment((s.debut - neg) / etendue * 100, (s.fin - s.debut) / etendue * 100, series[j].couleur || o.palette[j % o.palette.length],
          it.libelle + ' — ' + series[j].libelle + ' : ' + o.fmt(s.valeur)) : '';
      }).join('') : v == null ? '' : segment(v < 0 ? zero - l : zero, l, coul);
      return '<div class="sk-ligne' + (v < 0 ? ' sk-neg' : '') + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, it) + attrTip(texteTip(it, 0, oN)) + '>'
        + '<div class="sk-lbl">' + esc(it.libelle) + '</div><div class="sk-piste sk-piste-div">'
        + '<div class="sk-zero" style="left:' + zero.toFixed(1) + '%"></div>'
        + barres + '</div>'
        + '<div class="sk-val">' + esc(o.fmt(v)) + '</div></div>';
    }).join('') + '</div>';
  }

  // Pyramide : deux séries dos à dos (1re à gauche, 2e à droite), de la dernière classe (haut) à la première (bas).
  function htmlPyramide(items, o) {
    var S = o.series || [];
    if (S.length < 2 || !items.length) return htmlVide(o);
    var G = S[0], D = S[1], cg = G.couleur || o.palette[0], cd = D.couleur || o.palette[(o.palette === PALETTE ? 4 : 1) % o.palette.length];
    var v = function (it, s) { return (it.series && it.series[s.cle]) || 0; };
    var max = maxListe(items.map(function (d) { return Math.max(v(d, G), v(d, D)); })) || 1;
    var totG = items.reduce(function (s, d) { return s + v(d, G); }, 0), totD = items.reduce(function (s, d) { return s + v(d, D); }, 0);
    var mot = function (s, n) { return typeof s.unite === 'function' ? s.unite(n) : s.libelle; };
    var tete = function (s, n) { return typeof s.entete === 'function' ? s.entete(n, o.fmt(n)) : s.libelle + ' : ' + o.fmt(n); };
    var rows = items.slice().reverse().map(function (d) {
      var g = v(d, G), dr = v(d, D);
      // 2ᵉ côté : 5ᵉ couleur de la palette par défaut (rouge, contraste avec le bleu) ; 2ᵉ couleur d'une autre palette (la plus distincte).
    // Infobulle de la LIGNE (toucher hors des barres, focus clavier) : les chiffres de la tranche, puis l'indice (« Cliquer : … »).
      var tipLigne = d.libelle + ' : ' + o.fmt(g) + ' ' + mot(G, g) + ' · ' + o.fmt(dr) + ' ' + mot(D, dr) + ' (' + pctTxt(g + dr, totG + totD) + ')'
        + (d.info ? '\n' + d.info : '') + '\n' + o.indice;
      return '<div class="sk-pyr-ligne' + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, d) + (o.indice ? attrTip(tipLigne) : '') + '>'
        + '<div class="sk-pyr-g"><span class="sk-pyr-n" style="text-align:right">' + (g ? esc(o.fmt(g)) : '') + '</span>'
        + '<div class="sk-pyr-barre" style="width:' + (g / max * 100).toFixed(1) + '%;background:' + cssCouleur(cg) + '"'
        + attrTip(d.libelle + ' : ' + o.fmt(g) + ' ' + mot(G, g) + ' (' + pctTxt(g, totG + totD) + ')') + '></div></div>'
        + '<div class="sk-pyr-lbl"' + (o.indice ? '' : attrTip(texteTip(d, totG + totD, o))) + '>' + esc(d.libelle) + '</div>'
        + '<div class="sk-pyr-d"><div class="sk-pyr-barre" style="width:' + (dr / max * 100).toFixed(1) + '%;background:' + cssCouleur(cd) + '"'
        + attrTip(d.libelle + ' : ' + o.fmt(dr) + ' ' + mot(D, dr) + ' (' + pctTxt(dr, totG + totD) + ')') + '></div>'
        + '<span class="sk-pyr-n">' + (dr ? esc(o.fmt(dr)) : '') + '</span></div></div>';
    }).join('');
    return '<div class="sk-pyramide"><div class="sk-pyr-tete"><span style="color:' + cssCouleur(cg) + '">' + esc(tete(G, totG)) + '</span>'
      + '<span style="color:' + cssCouleur(cd) + '">' + esc(tete(D, totD)) + '</span></div>' + rows + '</div>';
  }

  // Anneau SVG : total au centre + légende (un clic sur un segment ou sa ligne de légende ouvre le détail).
  function htmlDonut(items, o) {
    var data = items.filter(function (i) { return i.valeur > 0; }), total = sommeItems(data);
    if (!total) return htmlVide(o);
    var cum = 0, segs = '', leg = '';
    data.forEach(function (it, k) {
      var pct = it.valeur / total * 100, col = couleurDe(it, k, o);
      var tip = it.libelle + ' : ' + o.fmtV(it.valeur) + ' (' + pct.toFixed(0) + '%)' + (it.info ? '\n' + it.info : '');
      segs += '<circle cx="21" cy="21" r="15.915" fill="none" stroke="' + cssCouleur(col) + '" stroke-width="6"' + (o.clic ? ' class="sk-clic"' : '')
        + ' stroke-dasharray="' + pct.toFixed(2) + ' ' + (100 - pct).toFixed(2) + '" stroke-dashoffset="' + (25 - cum).toFixed(2) + '"'
        + attrClicSouris(o, it) + attrTip(tip) + '></circle>';
      leg += '<div class="sk-leg-ligne' + (o.clic ? ' sk-clic' : '') + '"' + attrClic(o, it) + attrTip(tip) + '>'
        + '<i style="background:' + cssCouleur(col) + '"></i>' + esc(it.libelle) + ' — <b>' + esc(o.fmt(it.valeur)) + '</b> (' + pct.toFixed(0) + '%)</div>';
      cum += pct;
    });
    return '<div class="sk-donut"><svg viewBox="0 0 42 42" role="img" aria-label="' + esc(o.T('ariaDonut', { n: o.fmt(total) })) + '">' + segs
      + '<text x="21" y="20" text-anchor="middle" font-size="' + (String(o.fmt(total)).length > 5 ? 4.2 : 6)
        + '" font-weight="bold" fill="currentColor">' + esc(o.fmt(total)) + '</text>'
      + '<text x="21" y="26" text-anchor="middle" font-size="2.6" class="sk-svg-2">' + esc(o.unite || o.T('total')) + '</text></svg>'
      + '<div class="sk-leg">' + leg + '</div></div>';
  }

  // Treemap « squarified » (algorithme d'origine) : rectangles {x, y, w, h, d} dans un cadre W × H.
  function squarify(data, W, H) {
    var somme = data.reduce(function (s, d) { return s + d.valeur; }, 0);
    var rects = [], x = 0, y = 0, w = W, h = H, i = 0;
    var aire = function (v) { return v / somme * (W * H); };
    while (i < data.length) {
      var libre = Math.min(w, h), row = [], best = Infinity, rowSum = 0, j = i;
      while (j < data.length) {
        var test = row.concat(data[j]), ts = rowSum + data[j].valeur;
        var areas = test.map(function (d) { return aire(d.valeur); });
        var max = maxListe(areas), min = minListe(areas);
        var s2 = ts ? aire(ts) : 0;
        var ratio = Math.max((libre * libre * max) / (s2 * s2 || 1), (s2 * s2) / (libre * libre * min || 1));
        if (ratio <= best) { best = ratio; row = test; rowSum = ts; j++; } else break;
      }
      var cote = aire(rowSum) / libre, off = 0, horizontal = (w >= h);
      for (var k = 0; k < row.length; k++) {
        var len = aire(row[k].valeur) / cote;
        if (horizontal) rects.push({ x: x, y: y + off, w: cote, h: len, d: row[k], n: i + k });
        else rects.push({ x: x + off, y: y, w: len, h: cote, d: row[k], n: i + k });
        off += len;
      }
      if (horizontal) { x += cote; w -= cote; } else { y += cote; h -= cote; }
      i = j;
    }
    return rects;
  }
  function htmlTreemap(items, o) {
    var data = items.filter(function (i) { return i.valeur > 0; }).sort(function (a, b) { return b.valeur - a.valeur; });
    if (!data.length) return htmlVide(o);
    var e = o.echelle || 1, W = 100, H = (o.ratio || 56) * e, total = sommeItems(data);
    var svg = squarify(data, W, H).map(function (r) {
      var col = couleurDe(r.d, r.n, o),   // r.n : rang dans data (posé par squarify, sans recherche)
          ink = encreSur(cssCouleur(col));
      var inkStroke = ink === '#fff' ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.5)';
      var cx = (r.x + r.w / 2).toFixed(2), cy = r.y + r.h / 2;
      var name = String(r.d.libelle), num2 = String(o.fmt(r.d.valeur)), txt;
      // police adaptée à la tuile ; largeur de texte estimée ≈ 0,5·fs·nbCar
      var fs = Math.max(1.1 * e, Math.min(2.1 * e, Math.min(r.h * 0.3, r.w * 1.4 / Math.max(name.length, 4))));
      if ((name.length * fs * 0.5) <= r.w * 0.92 && r.h >= fs * 2.3) {   // nom + valeur (2 lignes)
        txt = '<text x="' + cx + '" y="' + (cy - fs * 0.45).toFixed(2) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink
          + '" font-size="' + fs.toFixed(2) + '">' + esc(name) + '</text>'
          + '<text x="' + cx + '" y="' + (cy + fs * 0.75).toFixed(2) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink
            + '" font-size="' + (fs * 0.85).toFixed(2) + '" opacity="0.9">(' + esc(num2) + ')</text>';
      } else {   // tuile trop petite : au moins la valeur (léger débordement accepté)
        var fsv = Math.max(1, Math.min(fs, r.w * 1.7 / num2.length));
        txt = '<text x="' + cx + '" y="' + cy.toFixed(2) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink + '" font-size="'
          + fsv.toFixed(2) + '" style="paint-order:stroke" stroke="' + inkStroke + '" stroke-width="0.15">' + esc(num2) + '</text>';
      }
      var tip = texteTip(r.d, total, o);
      return '<g' + (o.clic ? ' class="sk-clic"' : '') + attrClic(o, r.d) + attrTip(tip) + (o.clic ? ' aria-label="' + esc(tip) + '"' : '') + '>'
        + '<rect x="' + r.x.toFixed(2) + '" y="' + r.y.toFixed(2) + '" width="' + r.w.toFixed(2) + '" height="' + r.h.toFixed(2) + '" fill="'
          + cssCouleur(col) + '" class="sk-tuile"/>' + txt + '</g>';
    }).join('');
    // Tuiles cliquables : role="group" (sous role="img", les boutons seraient invisibles des lecteurs d'écran).
    return svgRacine('sk-svg sk-treemap', W, H, o.clic, o.T('ariaTreemap')) + svg + '</svg>';
  }

  // Sankey à N colonnes : nœuds empilés proportionnels, rubans de Bézier qui
  // consomment la hauteur de chaque nœud au fur et à mesure ; un ruban prend la couleur de son nœud de départ.
  function htmlSankey(d, o) {
    var cols = (d && d.colonnes) || [];
    if (cols.length < 2 || !cols[0].ordre.length) return htmlVide(o);
    var e = o.echelle || 1, f = Math.min(1, e), W = 100, H = (o.hauteur || 55) * e, GAP = 1.4 * f, NW = 3.2 * f, n = cols.length, FS = 2.1 * e;
    var colX = cols.map(function (c, i) { return 2 + i * (W - 4 - NW) / (n - 1); });
    var pos = cols.map(function (c) {
      var tot = c.ordre.reduce(function (s, k) { return s + c.comptes[k]; }, 0) || 1;
      var usable = H - (c.ordre.length - 1) * GAP, y = 0, p = dico();
      c.ordre.forEach(function (k) { var hh = c.comptes[k] / tot * usable; p[k] = { y: y, h: hh, count: c.comptes[k] }; y += hh + GAP; });
      return { p: p, tot: tot };
    });
    var coul = function (c, k, i) { return c.couleurs[k] || c.couleur || o.palette[i % o.palette.length]; };
    var flows = '';
    for (var i = 0; i + 1 < n; i++) {
      var A = cols[i], B = cols[i + 1], pa = pos[i].p, pb = pos[i + 1].p, usedA = dico(), usedB = dico();
      for (var a = 0; a < A.ordre.length; a++) {
        for (var b = 0; b < B.ordre.length; b++) {
          var ka = A.ordre[a], kb = B.ordre[b], v = d.flux[i][ka + SEP + kb];
          if (!v) continue;
          var ht = v / (pa[ka].count || 1) * pa[ka].h, y1 = pa[ka].y + (usedA[ka] || 0); usedA[ka] = (usedA[ka] || 0) + ht;
          var ht2 = v / (pb[kb].count || 1) * pb[kb].h, y2 = pb[kb].y + (usedB[kb] || 0); usedB[kb] = (usedB[kb] || 0) + ht2;
          var x1 = colX[i] + NW, x2 = colX[i + 1], xm = (x1 + x2) / 2;
          flows += '<path d="M' + x1 + ',' + y1 + ' C' + xm + ',' + y1 + ' ' + xm + ',' + y2 + ' ' + x2 + ',' + y2 + ' L' + x2 + ',' + (y2 + ht)
            + ' C' + xm + ',' + (y2 + ht) + ' ' + xm + ',' + (y1 + ht) + ' ' + x1 + ',' + (y1 + ht) + ' Z" fill="' + cssCouleur(coul(A, ka, a))
              + '" fill-opacity="0.35"'
            + (o.infobulleRubans === false
              ? '' : attrTip(A.libelles[ka] + ' → ' + B.libelles[kb] + ' : ' + o.fmtV(v) + ' (' + pctTxt(v, pos[i].tot) + ')')) + '/>';
        }
      }
    }
    var noeuds = cols.map(function (c, i) {
      // libellé à droite du nœud (dernière colonne : à gauche), avec un halo ; libelles: 'classique' = colonnes centrales centrées sur le nœud, sans halo
      var classique = o.libelles === 'classique';
      var ancre = i === n - 1 ? 'end' : (i === 0 || !classique ? 'start' : 'middle'), x = colX[i];
      var tx = ancre === 'end' ? x - 0.6 : (ancre === 'start' ? x + NW + 0.6 : x + NW / 2);
      return c.ordre.map(function (k, j) {
        var p = pos[i].p[k], tip = c.libelles[k] + ' : ' + o.fmt(p.count) + ' (' + pctTxt(p.count, pos[i].tot) + ')';
        return '<rect x="' + x.toFixed(2) + '" y="' + p.y.toFixed(2) + '" width="' + NW + '" height="' + Math.max(0.4, p.h).toFixed(2) + '" fill="'
          + cssCouleur(coul(c, k, j)) + '"'
          + attrTip(tip) + '></rect>'   // pas d'aria-label : muet sous role="img", la liste .sk-sr reprend l'infobulle
          + '<text x="' + tx.toFixed(2) + '" y="' + (p.y + p.h / 2).toFixed(2) + '" text-anchor="' + ancre
            + '" dominant-baseline="middle" font-size="' + FS.toFixed(2) + '" fill="currentColor"' + (classique ? '' : ' class="sk-sankey-txt"')
          + attrTip(tip) + '>' + esc(c.libelles[k]) + '</text>';
      }).join('');
    }).join('');
    return svgRacine('sk-svg', W, H, false, o.T('ariaSankey')) + flows + noeuds + '</svg>';
  }

