  // ── Tableaux : table agrégée, tableau croisé ─────────────────────────────────────────────────────────────────────────
  // Texte d'une mesure : format(n), sinon décimales (1 pour une moyenne ou une médiane, 0 sinon) + suffixe ; absente → « — ».
  function texteMesure(d, C) {
    var m = d.mesure || { type: 'compte' }, dec = d.decimales != null ? d.decimales : (m.type === 'moyenne' || m.type === 'mediane' ? 1 : 0);
    return function (n) { return n == null ? C.T('vide') : typeof d.format === 'function' ? d.format(n) : C.fmtDec(n, dec) + (d.suffixe || ''); };
  }
  function nomMesure(m, C) { return !m.type || m.type === 'compte' ? C.T('lignesMesure') : libMesure(m); }
  function nomDim(dim, i) { return (dim && dim.nom) || (dim && typeof dim.champ === 'string' ? dim.champ : '') || '#' + (i + 1); }
  // Colonnes de mesures d'une table : mesures: [{ libelle, mesure, decimales?, suffixe?, format?, couleur? }], ou la mesure du bloc
  // (avec ses decimales, suffixe, format et libelleMesure).
  function colonnesMesures(cf, C) {
    var l = Array.isArray(cf.mesures) && cf.mesures.length ? cf.mesures
      : [{ libelle: cf.libelleMesure, mesure: cf.mesure, decimales: cf.decimales, suffixe: cf.suffixe, format: cf.format }];
    return l.map(function (d) {
      var m = d.mesure || { type: 'compte' };
      return { libelle: d.libelle || nomMesure(m, C), mesure: m, txt: texteMesure(Object.assign({}, d, { mesure: m }), C), couleur: d.couleur };
    });
  }
  var MAX_LIGNES_TABLE = 500;
  // Table : une ligne par valeur de la dimension (ou par combinaison des dimensions de `niveaux`), une colonne par mesure. Chaque
  // niveau garde ses réglages (classes, top N + « Autres », ordre) ; ordre des lignes : celui des dimensions, niveau par niveau, ou
  // tri choisi (clic sur un en-tête : { col, desc }). Total : chaque mesure calculée sur toutes les lignes retenues (une moyenne
  // reste une moyenne, pas une somme de moyennes).
  function preparerTable(lignes, cf, C, tri) {
    var dims = Array.isArray(cf.niveaux) && cf.niveaux.length ? cf.niveaux : [cf.dimension || {}], M = colonnesMesures(cf, C);
    var niv = dims.map(function (dim) {
      var idx = new Map();
      agreger(lignes, { dimension: dim, mesure: M[0].mesure }, C)
        .forEach(function (it, i) { it.rang = i; it.lignes.forEach(function (r) { idx.set(r, it); }); });
      return idx;
    });
    var map = new Map(), rangs = [], toutes = [];
    (lignes || []).forEach(function (r) {
      var parts = [];
      for (var i = 0; i < niv.length; i++) { var p = niv[i].get(r); if (!p) return; parts.push(p); }
      var k = parts.map(function (q) { return q.cle; }).join(SEP), g = map.get(k);
      if (!g) {
        var libs = parts.map(function (q) { return q.libelle; });
        g = { cle: k, cellules: libs, rangs: parts.map(function (q) { return q.rang; }), libelle: libs.join(' · '), lignes: [] };
        map.set(k, g); rangs.push(g);
      }
      g.lignes.push(r); toutes.push(r);
    });
    rangs.forEach(function (g) {
      g.valeurs = M.map(function (m) { return calculer(g.lignes, m.mesure); }); g.valeur = g.valeurs[0];
      if (cf.infobulle) g.info = lignesInfo(g.lignes, cf.infobulle, C);
    });
    var nd = dims.length;
    rangs.sort(function (a, b) { for (var i = 0; i < nd; i++) if (a.rangs[i] !== b.rangs[i]) return a.rangs[i] - b.rangs[i]; return 0; });
    if (tri && tri.col != null && tri.col < nd + M.length) {   // tri stable : à égalité, l'ordre des dimensions reste
      var c = tri.col, s = tri.desc ? -1 : 1;
      rangs.sort(function (a, b) {
        if (c < nd) return s * String(a.cellules[c]).localeCompare(String(b.cellules[c]), undefined, { numeric: true });
        var x = a.valeurs[c - nd], y = b.valeurs[c - nd];
        return (x == null) - (y == null) || s * ((x || 0) - (y || 0));
      });
    }
    return { rangs: rangs, mesures: M, dims: dims, total: M.map(function (m) { return calculer(toutes, m.mesure); }) };
  }
  // En-tête triable : un bouton (clic, Entrée) ; aria-sort dit le tri en cours.
  function enteteTri(lib, i, tri, o, num) {
    var actif = !!tri && tri.col === i;
    return '<th scope="col" aria-sort="' + (actif ? (tri.desc ? 'descending' : 'ascending') : 'none') + '"' + (num ? ' class="sk-num"' : '') + '>'
      + '<button type="button" class="sk-tri" data-sk-tri="' + i + '" title="' + esc(o.T('trier', { c: lib })) + '">' + esc(lib)
      + '<span aria-hidden="true">' + (actif ? (tri.desc ? ' ▾' : ' ▴') : '') + '</span></button></th>';
  }
  function zoneTable(o, aria, html) { return '<div class="sk-table-zone" tabindex="0" role="region" aria-label="' + esc(aria)
    + '"><table class="sk-table">' + html + '</table></div>'; }
  function htmlTable(d, o, tri) {
    if (!d.rangs.length) return htmlVide(o);
    var nd = d.dims.length, max = o.maxLignes || MAX_LIGNES_TABLE, parDefaut = !tri || tri.col == null, prec = null;
    var tete = '<thead><tr>' + d.dims.map(function (dim, i) { return enteteTri(nomDim(dim, i), i, tri, o); }).join('')
      + d.mesures.map(function (m, j) { return enteteTri(m.libelle, nd + j, tri, o, true); }).join('') + '</tr></thead>';
    var nombre = function (v, j) { var m = d.mesures[j]; return '<td class="sk-num"' + (m.couleur ? ' style="color:' + cssCouleur(m.couleur) + '"' : '')
      + '>' + esc(m.txt(v)) + '</td>'; };
    var corps = d.rangs.slice(0, max).map(function (g) {
      var cel = g.cellules.map(function (c, i) {
        // dans l'ordre des dimensions, une valeur qui répète celle de la ligne du dessus (même groupe) est estompée
        var rep = parDefaut && prec && i < nd - 1 && g.cellules.slice(0, i + 1).every(function (x, k) { return x === prec.cellules[k]; });
        var txt = i === 0 && o.clic ? '<span class="sk-table-cle"' + attrClic(o, g) + '>' + esc(c) + '</span>' : esc(c);
        return (i === 0 ? '<th scope="row"' : '<td') + (rep ? ' class="sk-repete"' : '') + '>' + txt + (i === 0 ? '</th>' : '</td>');
      }).join('');
      prec = g;
      return '<tr' + (o.clic ? ' class="sk-clic"' + attrClicSouris(o, g) : '') + (g.info ? attrTip(g.libelle + '\n' + g.info) : '') + '>' + cel
        + g.valeurs.map(nombre).join('') + '</tr>';
    }).join('');
    var pied = o.totaux === false ? '' : '<tfoot><tr><th scope="row"' + (nd > 1 ? ' colspan="' + nd + '"' : '') + '>' + esc(o.T('totalTable')) + '</th>'
      + d.total.map(nombre).join('') + '</tr></tfoot>';
    return zoneTable(o, o.T('ariaTable'), tete + '<tbody>' + corps + '</tbody>' + pied)
      + (d.rangs.length > max ? '<p class="sk-note">' + esc(o.T('tableTronquee', { n: o.fmtNum(max), total: o.fmtNum(d.rangs.length) })) + '</p>' : '');
  }
  // Tableau croisé : lignes = dimension, colonnes = config.colonnes (comme la heatmap), mesure dans chaque case ; totaux de ligne,
  // de colonne et général, chacun calculé sur ses lignes (toute mesure). Cases et totaux cliquables (détail sur leurs lignes).
  var SEP_TOT = '\u0002';
  function preparerCroise(lignes, cf, C) {
    var cases = preparerHeatmap(lignes, cf, C), L = cases.rangs, K = cases.cols, m = cf.mesure || { type: 'compte' };
    var parL = L.map(function () { return []; }), parK = K.map(function () { return []; }), toutes = [];
    cases.forEach(function (c) { for (var q = 0; q < c.lignes.length; q++) { var r = c.lignes[q]; parL[c.i].push(r); parK[c.j].push(r); toutes.push(r); } });
    var tot = function (cle, lib, ls) {
      var it = { cle: SEP_TOT + cle, libelle: lib, lignes: ls, valeur: calculer(ls, m) };
      if (cf.infobulle && ls.length) it.info = lignesInfo(ls, cf.infobulle, C);
      return it;
    };
    var T = C.T('totalTable');
    cases.totL = L.map(function (l, i) { return tot('L' + l.cle, l.libelle + ' — ' + T, parL[i]); });
    cases.totK = K.map(function (k, j) { return tot('K' + k.cle, k.libelle + ' — ' + T, parK[j]); });
    cases.total = tot('T', T, toutes);
    return cases;
  }
  function htmlCroise(cases, o) {
    var L = cases.rangs, K = cases.cols, tot = o.totaux !== false;
    if (!L.length || !K.length) return htmlVide(o);
    var ech = o.chaleur ? echelleCouleur(cases.map(function (c) { return c.valeur; }), o) : null;
    var cellule = function (it, cls) {
      var vide = !it.lignes.length, e = ech && !vide && !cls ? ech(it.valeur) : null;
      var style = e ? ' style="background:color-mix(in srgb, ' + cssCouleur(e.fill) + ' ' + Math.round(e.op * 100) + '%, transparent)"' : '';
      var tip = it.libelle + ' : ' + o.fmtV(it.valeur) + (it.info ? '\n' + it.info : '');
      return '<td class="sk-num' + (cls ? ' ' + cls : '') + (e && e.fonce ? ' sk-fonce' : '') + (vide ? ' sk-case-vide' : (o.clic ? ' sk-clic' : ''))
        + '"' + style
        + (vide ? '' : attrClicSouris(o, it) + attrTip(tip)) + '>'
        + (vide ? '' : o.clic ? '<span class="sk-table-cle"' + attrClic(o, it) + '>' + esc(o.fmt(it.valeur)) + '</span>' : esc(o.fmt(it.valeur))) + '</td>';
    };
    var T = esc(o.T('totalTable'));
    var tete = '<thead><tr><th scope="col" class="sk-coin">' + esc([o.libDim, o.libCol].filter(Boolean).join(' × ')) + '</th>'
      + K.map(function (k) { return '<th scope="col" class="sk-num">' + esc(k.libelle) + '</th>'; }).join('')
        + (tot ? '<th scope="col" class="sk-num sk-total">' + T + '</th>' : '') + '</tr></thead>';
    var n = K.length, corps = L.map(function (l, i) {
      return '<tr><th scope="row">' + esc(l.libelle) + '</th>' + cases.slice(i * n, i * n + n).map(function (c) { return cellule(c); }).join('')
        + (tot ? cellule(cases.totL[i], 'sk-total') : '') + '</tr>';
    }).join('');
    var pied = tot ? '<tfoot><tr><th scope="row">' + T + '</th>' + cases.totK.map(function (c) { return cellule(c, 'sk-total'); }).join('')
      + cellule(cases.total, 'sk-total') + '</tr></tfoot>' : '';
    return zoneTable(o, o.T('ariaCroise'), tete + '<tbody>' + corps + '</tbody>' + pied) + (ech ? htmlEchelle(ech, o) : '');
  }

