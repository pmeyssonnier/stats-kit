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
      : [{ libelle: cf.libelleMesure, mesure: cf.mesure, decimales: cf.decimales, suffixe: cf.suffixe, format: cf.format, miseEnForme: cf.miseEnForme }];
    return l.map(function (d) {
      var m = d.mesure || { type: 'compte' };
      return { libelle: d.libelle || nomMesure(m, C), mesure: m, txt: texteMesure(Object.assign({}, d, { mesure: m }), C), couleur: d.couleur,
        mef: d.miseEnForme && typeof d.miseEnForme === 'object' ? d.miseEnForme : null };
    });
  }
  // ── Mise en forme conditionnelle d'une colonne (cases du corps, jamais les totaux) ──
  // miseEnForme: { barres?: true | { couleur?, couleurNegative? }, echelle?: true | { couleur?, couleurNegative? },
  //   regles?: [{ si: '<' | '<=' | '>' | '>=' | '=' | '!=', valeur, couleur?, fond?, gras? }] (la 1ʳᵉ vraie s'applique),
  //   icones?: true | { seuils: [bas, haut], sens?: 'hausse' | 'baisse' } }   ; vals : valeurs de la colonne (toutes les lignes)
  // → function(v) → { cls, style, avant, apres } ; f.note : légende des icônes (texte), ou ''
  var MEF_OPS = {
    '<': function (a, b) { return a < b; }, '<=': function (a, b) { return a <= b; }, '>': function (a, b) { return a > b; },
    '>=': function (a, b) { return a >= b; }, '=': function (a, b) { return a === b; }, '!=': function (a, b) { return a !== b; } };
  function quantile(t, p) { var i = (t.length - 1) * p, a = Math.floor(i); return t[a] + (t[Math.min(a + 1, t.length - 1)] - t[a]) * (i - a); }
  function miseEnForme(mef, vals, o, fmt, nom) {
    var v = vals.filter(function (x) { return x != null && isFinite(x); }), rien = function () { return { cls: '', style: '', avant: '', apres: '' }; };
    var actif = mef && (mef.barres || mef.echelle || mef.icones || (Array.isArray(mef.regles) && mef.regles.length));
    if (!actif || !v.length) { rien.note = ''; return rien; }
    var reg = typeof mef.barres === 'object' && mef.barres ? mef.barres : {};
    // barres : depuis un axe (0 ; à gauche si tout est positif), longueur ∝ |valeur| / étendue
    var bMin = Math.min(0, minListe(v)), bMax = Math.max(0, maxListe(v)), et = (bMax - bMin) || 1, axe = -bMin / et * 100;
    // barres : couleur d'accent par défaut (lisible en thème clair ET sombre, derrière un chiffre)
    var bCoul = reg.couleur || o.couleur || 'var(--sk-accent)', bNeg = reg.couleurNegative || o.couleurNegative || 'var(--sk-negatif)';
    var ech = mef.echelle ? echelleCouleur(v, Object.assign({}, o, typeof mef.echelle === 'object' ? { couleur: mef.echelle.couleur || o.couleur,
      couleurNegative: mef.echelle.couleurNegative || o.couleurNegative } : {})) : null;
    var regles = Array.isArray(mef.regles) ? mef.regles.filter(function (r) { return r && MEF_OPS[r.si] && num(r.valeur) != null; }) : [];
    var ic = mef.icones ? (typeof mef.icones === 'object' ? mef.icones : {}) : null, sB, sH, baisse;
    if (ic) {
      var s = Array.isArray(ic.seuils) ? ic.seuils.map(num) : [];
      if (s.length === 2 && s[0] != null && s[1] != null) { sB = Math.min(s[0], s[1]); sH = Math.max(s[0], s[1]); }
      else { var t = v.slice().sort(function (a, b) { return a - b; }); sB = quantile(t, 1 / 3); sH = quantile(t, 2 / 3); }
      baisse = ic.sens === 'baisse';
    }
    var f = function (x) {
      var r = rien(); if (x == null || !isFinite(x)) return r;
      var st = [], cls = ['sk-mef'];
      if (mef.barres) {
        var g = x < 0 ? axe - (-x / et * 100) : axe, w = Math.abs(x) / et * 100;
        r.avant = '<span class="sk-mef-barre" aria-hidden="true" style="left:' + g.toFixed(2) + '%;width:' + w.toFixed(2) + '%;background:'
          + cssCouleur(x < 0 ? bNeg : bCoul) + '"></span>';
      }
      if (ech) { var e = ech(x); if (e) { st.push('background:color-mix(in srgb, ' + cssCouleur(e.fill) + ' ' + Math.round(e.op * 100) + '%, transparent)');
        if (e.fonce) cls.push('sk-fonce'); } }
      var regle = regles.find(function (q) { return MEF_OPS[q.si](x, num(q.valeur)); });
      if (regle) {
        if (regle.fond) { st = st.filter(function (y) { return y.indexOf('background') !== 0; }); st.push('background:' + cssCouleur(regle.fond));
          cls = cls.filter(function (c) { return c !== 'sk-fonce'; }); if (!regle.couleur) st.push('color:' + encreSur(cssCouleur(regle.fond))); }
        if (regle.couleur) st.push('color:' + cssCouleur(regle.couleur));
        if (regle.gras) cls.push('sk-mef-gras');
      }
      if (ic) {
        var niv = x >= sH ? 'haut' : x >= sB ? 'moyen' : 'bas', bon = niv === 'moyen' ? null : (niv === 'haut') !== baisse;
        r.avant += '<span class="sk-mef-ic sk-mef-' + (bon == null ? 'moyen' : bon ? 'bon' : 'mauvais') + '" aria-hidden="true">'
          + (niv === 'haut' ? '▲' : niv === 'bas' ? '▼' : '●') + '</span>';
        r.apres = '<span class="sk-sr sk-sr-fixe"> (' + esc(o.T('mef' + niv.charAt(0).toUpperCase() + niv.slice(1))) + ')</span>';
      }
      r.cls = ' ' + cls.join(' '); r.style = st.length ? ' style="' + st.join(';') + '"' : '';
      return r;
    };
    f.note = ic ? o.T('mefLegende', { col: nom, haut: fmt(sH), bas: fmt(sB) }) : '';
    return f;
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
    // mise en forme conditionnelle : sur toutes les lignes (pas seulement les affichées), jamais sur le total
    var mefs = d.mesures.map(function (m, j) {
      return m.mef ? miseEnForme(m.mef, d.rangs.map(function (g) { return g.valeurs[j]; }), o, m.txt, m.libelle) : null;
    });
    var cellule = function (v, j) {
      if (!mefs[j]) return nombre(v, j);
      var m = d.mesures[j], r = mefs[j](v), coul = m.couleur && r.style.indexOf('color:') < 0 ? 'color:' + cssCouleur(m.couleur) : '';
      var style = r.style ? (coul ? r.style.replace('"', '"' + coul + ';') : r.style) : (coul ? ' style="' + coul + '"' : '');
      return '<td class="sk-num' + r.cls + '"' + style + '>' + r.avant + '<span class="sk-mef-v">' + esc(m.txt(v)) + '</span>' + r.apres + '</td>';
    };
    var corps = d.rangs.slice(0, max).map(function (g) {
      var cel = g.cellules.map(function (c, i) {
        // dans l'ordre des dimensions, une valeur qui répète celle de la ligne du dessus (même groupe) est estompée
        var rep = parDefaut && prec && i < nd - 1 && g.cellules.slice(0, i + 1).every(function (x, k) { return x === prec.cellules[k]; });
        var txt = i === 0 && o.clic ? '<span class="sk-table-cle"' + attrClic(o, g) + '>' + esc(c) + '</span>' : esc(c);
        return (i === 0 ? '<th scope="row"' : '<td') + (rep ? ' class="sk-repete"' : '') + '>' + txt + (i === 0 ? '</th>' : '</td>');
      }).join('');
      prec = g;
      return '<tr' + (o.clic ? ' class="sk-clic"' + attrClicSouris(o, g) : '') + (g.info ? attrTip(g.libelle + '\n' + g.info) : '') + '>' + cel
        + g.valeurs.map(cellule).join('') + '</tr>';
    }).join('');
    var pied = o.totaux === false ? '' : '<tfoot><tr><th scope="row"' + (nd > 1 ? ' colspan="' + nd + '"' : '') + '>' + esc(o.T('totalTable')) + '</th>'
      + d.total.map(nombre).join('') + '</tr></tfoot>';
    var notes = mefs.filter(function (f) { return f && f.note; }).map(function (f) { return '<p class="sk-note sk-mef-note">' + esc(f.note) + '</p>'; }).join('');
    return zoneTable(o, o.T('ariaTable'), tete + '<tbody>' + corps + '</tbody>' + pied) + notes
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
    // mise en forme conditionnelle des cases (chaleur : l'échelle du tableau croisé, gardée) ; jamais sur les totaux
    var mefC = o.miseEnForme ? miseEnForme(o.chaleur ? Object.assign({}, o.miseEnForme, { echelle: false }) : o.miseEnForme,
      cases.filter(function (c) { return c.lignes.length; }).map(function (c) { return c.valeur; }), o, o.fmt, o.libMesure || '') : null;
    var cellule = function (it, cls) {
      var vide = !it.lignes.length, e = ech && !vide && !cls ? ech(it.valeur) : null, r = mefC && !vide && !cls ? mefC(it.valeur) : null;
      var style = e ? ' style="background:color-mix(in srgb, ' + cssCouleur(e.fill) + ' ' + Math.round(e.op * 100) + '%, transparent)"' : '';
      if (r && r.style) style = style ? (/background/.test(r.style) ? r.style : r.style.replace('"', style.slice(8, -1) + ';')) : r.style;
      var tip = it.libelle + ' : ' + o.fmtV(it.valeur) + (it.info ? '\n' + it.info : '');
      var txt = (r ? r.avant + '<span class="sk-mef-v">' : '') + esc(o.fmt(it.valeur)) + (r ? '</span>' + r.apres : '');
      return '<td class="sk-num' + (cls ? ' ' + cls : '') + (e && e.fonce && !(r && /background/.test(r.style)) ? ' sk-fonce' : '') + (r ? r.cls : '')
        + (vide ? ' sk-case-vide' : (o.clic ? ' sk-clic' : ''))
        + '"' + style
        + (vide ? '' : attrClicSouris(o, it) + attrTip(tip)) + '>'
        + (vide ? '' : o.clic ? '<span class="sk-table-cle"' + attrClic(o, it) + '>' + txt + '</span>' : txt) + '</td>';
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
    return zoneTable(o, o.T('ariaCroise'), tete + '<tbody>' + corps + '</tbody>' + pied) + (ech ? htmlEchelle(ech, o) : '')
      + (mefC && mefC.note ? '<p class="sk-note sk-mef-note">' + esc(mefC.note) + '</p>' : '');
  }

  // ── Compte de résultat (type 'resultat') : écarts au budget ou à l'année précédente, en tableau et en cascade ──────────────────
  // Lignes du compte (config.lignes, ou config.etats: [{ nom, lignes, stock? }] = onglets) :
  //   { compte: 'Ventes' | ['Ventes', …], libelle?, cout?, inverse?, note? }  poste lu dans les données (colonne config.compte) ;
  //   { libelle, somme: ['Ventes', 'Coût des ventes', …], total?, cout?, note? }  somme des EFFETS des lignes nommées plus haut (un
  //      coût compte en moins) ; total: true → barre depuis 0 (marge, résultat), sinon barre « flottante » sur ses lignes (charges) ;
  //   { libelle, ratio: ['Marge brute', 'Chiffre d’affaires'] }  rapport en % (écart en points) ;  { titre: 'Passif' }  intertitre.
  // Montants positifs pour les produits comme pour les charges : cout: true les retranche et inverse le sens d'un écart (une
  // charge plus haute que prévu est un écart défavorable, en rouge) ; inverse: true inverse seulement ce sens (dettes).
  // Période : config.periode (colonne « AAAA-MM », date) ; réel et budget : config.scenario { champ, reel, budget? } (sans
  // scénario : toutes les lignes sont du réel, comparées à l'année d'avant).
  // Sélecteurs dans la tuile (vue) : onglet, année, mois, mois seul ou cumul depuis janvier, budget ou N-1. Un état « stock »
  // (bilan) prend le seul mois choisi.
  function periodeDe(v) {
    if (v instanceof Date) return isNaN(v) ? null : { a: v.getFullYear(), m: v.getMonth() + 1 };
    var s = /^(\d{4})-(\d{1,2})(?!\d)/.exec(String(v == null ? '' : v).trim());
    return s && +s[2] >= 1 && +s[2] <= 12 ? { a: +s[1], m: +s[2] } : null;
  }
  function etatsResultat(cf) {
    return Array.isArray(cf.etats) && cf.etats.length ? cf.etats : [{ nom: '', lignes: Array.isArray(cf.lignes) ? cf.lignes : [] }];
  }
  function nomMois(m, C, court) {
    var t; try { t = new Date(2000, m - 1, 1).toLocaleString(C.langue, { month: court ? 'short' : 'long' }); } catch (e) { t = String(m); }
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function preparerResultat(lignes, cf, C, vue) {
    vue = vue || {};
    var etats = etatsResultat(cf), io = Math.max(0, Math.min(etats.length - 1, Number(vue.onglet) || 0)), etat = etats[io] || {};
    var sc = cf.scenario && cf.scenario.champ != null ? cf.scenario : null, lireS = sc ? lecteur(sc.champ) : null;
    var REEL = sc ? String(sc.reel) : null, BUD = sc && sc.budget != null ? String(sc.budget) : null;
    var lireC = lecteur(cf.compte), lireP = lecteur(cf.periode), m = cf.mesure || { type: 'somme' };
    var L = [], moisReels = dico(), budgetVu = false;
    (lignes || []).forEach(function (r) {
      var p = periodeDe(lireP(r)); if (!p) return;
      var s = lireS ? String(lireS(r)) : REEL, reel = !lireS || s === REEL, bud = BUD != null && s === BUD;
      if (!reel && !bud) return;
      if (reel) moisReels[p.a * 100 + p.m] = true; else budgetVu = true;
      L.push({ r: r, p: p, reel: reel, c: String(lireC(r)) });
    });
    var cles = Object.keys(moisReels).map(Number).sort(function (a, b) { return a - b; });
    var annees = cles.map(function (k) { return Math.floor(k / 100); }).filter(function (a, i, t) { return t.indexOf(a) === i; });
    var d = { etats: etats, onglet: io, etat: etat, annees: annees, rangs: [] };
    if (!annees.length) return d;
    var a = annees.indexOf(Number(vue.annee)) >= 0 ? Number(vue.annee) : annees[annees.length - 1];
    var mois = cles.filter(function (k) { return Math.floor(k / 100) === a; }).map(function (k) { return k % 100; });
    var mo = mois.indexOf(Number(vue.mois)) >= 0 ? Number(vue.mois) : mois[mois.length - 1];
    var stock = !!etat.stock, cumul = !stock && (vue.cumul != null ? vue.cumul === '1' || vue.cumul === true : cf.cumul !== false);
    var refs = [];
    if (budgetVu) refs.push('budget');
    if (annees.indexOf(a - 1) >= 0) refs.push('precedent');
    var ref = refs.indexOf(vue.ref) >= 0 ? vue.ref : refs.indexOf(cf.comparer) >= 0 ? cf.comparer : refs[0] || null;
    var dans = function (p, an) { return p.a === an && (cumul ? p.m <= mo : p.m === mo); };
    var parC = dico();
    var poser = function (x, k) { (parC[x.c] || (parC[x.c] = { ac: [], ref: [], hist: [] }))[k].push(x.r); };
    // hist : lignes du détail (graphique au clic) — de janvier au mois choisi, réel et comparaison, même pour un seul mois
    var depuisJanvier = function (p, an) { return p.a === an && p.m <= mo; };
    L.forEach(function (x) {
      if (x.reel && dans(x.p, a)) poser(x, 'ac');
      if (ref === 'budget' ? !x.reel && dans(x.p, a) : ref === 'precedent' && x.reel && dans(x.p, a - 1)) poser(x, 'ref');
      if (x.reel && depuisJanvier(x.p, a) || (ref === 'budget' ? !x.reel && depuisJanvier(x.p, a) : ref === 'precedent' && x.reel && depuisJanvier(x.p, a - 1))) {
        poser(x, 'hist');
      }
    });
    Object.assign(d, { annee: a, mois: mois, moisChoisi: mo, cumul: cumul, stock: stock, refs: refs, ref: ref });
    var vals = dico(), mesurer = function (ls) { return ls.length ? calculer(ls, m) : null; };
    var effet = function (v, cout) { return v == null ? null : cout ? -v : v; };
    // lignes du détail d'une somme : celles de ses parties, le montant d'une charge (cout) changé de signe — copies, données intactes —
    // pour que le détail additionne comme le tableau (ventes 100, charges 60 → marge 40, pas 160)
    var champM = typeof m.champ === 'string' ? m.champ : null;
    var signer = function (ls, neg) {
      if (!neg || !champM) return ls;
      return ls.map(function (r) { var c = Object.assign({}, r), v = num(r[champM]); if (v != null) c[champM] = -v; return c; });
    };
    var somme = function (l, k) {
      var t = null; l.forEach(function (x) { if (x && x[k] != null) t = (t || 0) + effet(x[k], x.cout); }); return t;
    };
    d.rangs = (Array.isArray(etat.lignes) ? etat.lignes : []).map(function (l, i) {
      if (!l || typeof l !== 'object') return null;
      if (l.titre != null) return { genre: 'titre', libelle: String(l.titre), cle: 'r' + i };
      var g = { cle: 'r' + i, cout: !!l.cout, inverse: !!l.inverse, note: typeof l.note === 'string' && l.note ? l.note : null, total: !!l.total }, h = [];
      if (l.compte != null) {
        g.genre = 'compte'; g.libelle = String(l.libelle != null ? l.libelle : [].concat(l.compte).join(' + '));
        var ac = [], rf = [];
        [].concat(l.compte).forEach(function (c) { var q = parC[String(c)]; if (q) { ac = ac.concat(q.ac); rf = rf.concat(q.ref); h = h.concat(q.hist); } });
        g.ac = mesurer(ac); g.ref = mesurer(rf);
      } else if (Array.isArray(l.somme) || Array.isArray(l.ratio)) {
        var nomme = function (n) { return vals[String(n)] || null; };
        g.libelle = String(l.libelle != null ? l.libelle : '#' + (i + 1));
        if (Array.isArray(l.somme)) {
          g.genre = 'somme'; var parts = l.somme.map(nomme);
          g.ac = effet(somme(parts, 'ac'), g.cout); g.ref = effet(somme(parts, 'ref'), g.cout);
          parts.forEach(function (x) { if (x && x.lignes) h = h.concat(signer(x.lignes, x.cout)); });
          h = signer(h, g.cout);
        } else {
          g.genre = 'ratio'; var u = nomme(l.ratio[0]), v = nomme(l.ratio[1]);
          var rap = function (k) { return u && v && u[k] != null && v[k] ? u[k] / v[k] * 100 : null; };
          g.ac = rap('ac'); g.ref = rap('ref');
        }
      } else return null;
      g.lignes = h; g.valeur = g.ac;
      g.ecart = g.ac != null && g.ref != null ? g.ac - g.ref : null;
      g.ecartPct = g.ecart != null && g.ref ? g.ecart / Math.abs(g.ref) * 100 : null;
      // écart favorable : hausse d'un produit, baisse d'une charge ; inverse: true retourne le sens sans retrancher (dettes d'un bilan)
      g.bon = g.ecart == null || g.ecart === 0 ? null : (g.cout !== g.inverse) ? g.ecart < 0 : g.ecart > 0;
      vals[g.libelle] = g; if (l.compte != null && !Array.isArray(l.compte)) vals[String(l.compte)] = g;
      return g;
    }).filter(Boolean);
    // cascade du réel : un poste part du cumul courant, un total part de 0 (et devient le cumul), une somme non totale couvre ses
    // lignes (de son début à son arrivée) ; un intertitre repart de 0
    var cur = 0, bornes = [0];
    d.rangs.forEach(function (g) {
      if (g.genre === 'titre') { cur = 0; return; }
      if (g.genre === 'ratio' || g.ac == null) return;
      var e = effet(g.ac, g.cout);
      if (g.genre === 'compte') { g.de = cur; g.a = cur + e; cur = g.a; }
      else if (g.total) { g.de = 0; g.a = e; cur = e; }
      else { g.de = cur - e; g.a = cur; }
      bornes.push(g.de, g.a);
    });
    d.min = minListe(bornes); d.max = maxListe(bornes);
    d.maxEcart = maxListe(d.rangs.filter(function (g) { return g.genre !== 'ratio' && g.ecart != null; }).map(function (g) { return Math.abs(g.ecart); }).concat([0]));
    var n = 0; d.rangs.forEach(function (g) { if (g.note) g.numNote = ++n; });
    return d;
  }
  // Texte des montants : compact (« 13,4 M », « 563,4 k ») par défaut, sinon décimales / suffixe / format de la tuile
  function texteResultat(cf, C) {
    var plein = texteMesure(Object.assign({ decimales: 0 }, cf), C), dec = cf.decimales != null ? cf.decimales : 1;
    var compact = function (v) {
      var x = Math.abs(v), u = x >= 1e9 ? [1e9, C.T('resMilliards')] : x >= 1e6 ? [1e6, C.T('resMillions')] : x >= 1e3 ? [1e3, C.T('resMilliers')] : null;
      return u ? C.fmtDec(v / u[0], dec) + ' ' + u[1] : C.fmtDec(v, 0);
    };
    var txt = function (v) { return v == null ? C.T('vide') : cf.compact === false || typeof cf.format === 'function' ? plein(v) : compact(v); };
    return {
      val: txt,
      pct: function (v, signe) { return v == null ? C.T('vide') : (signe && v > 0 ? '+' : '') + C.fmtDec(v, 1) + ' %'; },
      ecart: function (v) { return v == null ? C.T('vide') : (v > 0 ? '+' : '') + txt(v); },
      pt: function (v) { return v == null ? C.T('vide') : (v > 0 ? '+' : '') + C.fmtDec(v, 1) + ' ' + C.T('resPoints'); },
    };
  }
  function libRef(ref, cf, C) {
    var sc = cf.scenario || {};
    return ref === 'budget' ? String(sc.libelleBudget || C.T('resBudget')) : ref === 'precedent' ? C.T('resPrecedent') : '';
  }
  // Bouton d'un groupe (onglets, mois / cumul, budget / N-1) : data-sk-vue = réglage, data-sk-val = valeur (cf. bloc)
  function segment(aria, cle, choix, actif) {
    return '<div class="sk-seg" role="group" aria-label="' + esc(aria) + '">' + choix.map(function (c) {
      return '<button type="button" data-sk-vue="' + cle + '" data-sk-val="' + esc(c[0]) + '" aria-pressed="' + (String(c[0]) === String(actif))
        + '">' + esc(c[1]) + '</button>';
    }).join('') + '</div>';
  }
  function liste(lib, cle, choix, actif) {
    return '<label class="sk-res-liste"><span>' + esc(lib) + '</span><select data-sk-vue="' + cle + '">' + choix.map(function (c) {
      return '<option value="' + esc(c[0]) + '"' + (String(c[0]) === String(actif) ? ' selected' : '') + '>' + esc(c[1]) + '</option>';
    }).join('') + '</select></label>';
  }
  function dessinResultat(x) {
    var cf = x.cf, C = x.C, o = x.o, d = preparerResultat(x.lignes, cf, C, x.vue);
    var ctrl = d.etats.length > 1 ? segment(C.T('resEtat'), 'onglet', d.etats.map(function (e, i) { return [i, e.nom || '#' + (i + 1)]; }), d.onglet) : '';
    if (!d.annees.length || !d.rangs.length) return { items: [], html: (ctrl ? '<div class="sk-res-ctrl">' + ctrl + '</div>' : '') + htmlVide(o) };
    ctrl += liste(C.T('resAnnee'), 'annee', d.annees.slice().reverse().map(function (a) { return [a, a]; }), d.annee)
      + liste(C.T('resMois'), 'mois', d.mois.map(function (mo) { return [mo, nomMois(mo, C)]; }), d.moisChoisi)
      + (d.stock ? '' : segment(C.T('resPeriode'), 'cumul', [['0', C.T('resPeriodeMois')], ['1', C.T('resCumul')]], d.cumul ? '1' : '0'))
      + (d.refs.length > 1 ? segment(C.T('resComparer'), 'ref', d.refs.map(function (r) { return [r, libRef(r, cf, C)]; }), d.ref) : '');
    var items = d.rangs.filter(function (g) { return g.genre === 'compte' || g.genre === 'somme'; });
    return { items: items, html: '<div class="sk-res-ctrl">' + ctrl + '</div>' + htmlResultat(d, cf, C, o) };
  }
  function htmlResultat(d, cf, C, o) {
    var t = texteResultat(cf, C), sc = cf.scenario || {}, lr = libRef(d.ref, cf, C), lac = String(sc.libelleReel || C.T('resReel'));
    var periode = (d.cumul && d.moisChoisi > 1 ? nomMois(1, C, true) + ' – ' : '') + nomMois(d.moisChoisi, C) + ' ' + d.annee;
    var span = d.max - d.min || 1, pos = function (v) { return (v - d.min) / span * 78; };
    var demi = d.maxEcart || 1;
    var tete = '<thead><tr><th scope="col">' + esc(C.T('resPoste')) + '</th>' + (d.ref ? '<th scope="col" class="sk-num">' + esc(lr) + '</th>' : '')
      + '<th scope="col">' + esc(lac) + '</th>'
      + (d.ref ? '<th scope="col" class="sk-res-centre">' + esc(C.T('resEcart', { ref: lr })) + '</th><th scope="col" class="sk-num">'
        + esc(C.T('resEcartPct', { ref: lr })) + '</th>' : '') + '</tr></thead>';
    var nbCol = d.ref ? 5 : 2;
    var corps = d.rangs.map(function (g) {
      if (g.genre === 'titre') return '<tr class="sk-res-titre"><th scope="rowgroup" colspan="' + nbCol + '">' + esc(g.libelle) + '</th></tr>';
      var pct = g.genre === 'ratio', fort = g.genre === 'somme', clic = o.clic && !pct && g.lignes.length;
      var v = pct ? t.pct : t.val, signe = g.genre === 'somme' && g.total ? '= ' : g.cout ? '− ' : '';
      var note = g.numNote ? ' <span class="sk-res-n" aria-label="' + esc(C.T('resNoteN', { n: g.numNote })) + '">' + g.numNote + '</span>' : '';
      var lib = clic ? '<span class="sk-table-cle"' + attrClic(o, g) + '>' + esc(g.libelle) + '</span>' : esc(g.libelle);
      var tip = g.libelle + '\n' + lac + ' : ' + v(g.ac) + (d.ref ? '\n' + lr + ' : ' + v(g.ref) + '\n' + C.T('resEcart', { ref: lr }) + ' : '
        + (pct ? t.pt(g.ecart) : t.ecart(g.ecart) + (g.ecartPct != null ? ' (' + t.pct(g.ecartPct, true) + ')' : '')) : '');
      var cas;
      if (pct || g.de == null) cas = '<td class="sk-res-cas"><span class="sk-res-v sk-res-seul">' + esc(v(g.ac)) + '</span></td>';
      else {
        var x0 = pos(Math.min(g.de, g.a)), x1 = pos(Math.max(g.de, g.a));
        cas = '<td class="sk-res-cas"><span class="sk-res-b' + (g.total ? ' sk-res-b-total' : '') + '" aria-hidden="true" style="left:' + x0.toFixed(2)
          + '%;width:' + Math.max(0.4, x1 - x0).toFixed(2) + '%"></span><span class="sk-res-v" style="left:calc(' + x1.toFixed(2) + '% + 4px)">'
          + esc(v(g.ac)) + '</span></td>';
      }
      var cls = g.bon == null ? '' : g.bon ? ' sk-res-bon' : ' sk-res-mauvais', ec = '', ep = '';
      if (d.ref) {
        if (pct || g.ecart == null) ec = '<td class="sk-res-ecart"><span class="sk-res-axe" aria-hidden="true"></span><span class="sk-res-v sk-res-pt' + cls
          + '">' + esc(pct ? t.pt(g.ecart) : t.ecart(g.ecart)) + '</span></td>';
        else {
          var w = Math.abs(g.ecart) / demi * 30, droite = g.ecart >= 0;
          ec = '<td class="sk-res-ecart"><span class="sk-res-axe" aria-hidden="true"></span><span class="sk-res-e' + cls + '" aria-hidden="true" style="'
            + (droite ? 'left:50%' : 'right:50%') + ';width:' + Math.max(0.6, w).toFixed(2) + '%"></span><span class="sk-res-v' + cls + '" style="'
            + (droite ? 'left:calc(' + (50 + w).toFixed(2) + '% + 4px)' : 'right:calc(' + (50 + w).toFixed(2) + '% + 4px)') + '">'
            + esc(t.ecart(g.ecart)) + '</span></td>';
        }
        ep = '<td class="sk-num' + cls + '">' + esc(t.pct(g.ecartPct, true)) + '</td>';
      }
      return '<tr class="' + (fort ? 'sk-res-somme' : pct ? 'sk-res-ratio' : 'sk-res-poste') + (clic ? ' sk-clic' : '') + '"' + (clic ? attrClicSouris(o, g) : '')
        + attrTip(tip) + '><th scope="row">' + esc(signe) + lib + note + '</th>' + (d.ref ? '<td class="sk-num">' + esc(v(g.ref)) + '</td>' : '')
        + cas + ec + ep + '</tr>';
    }).join('');
    var notes = d.rangs.filter(function (g) { return g.numNote; }).map(function (g) {
      var ecart = d.ref && g.ecartPct != null ? ' <span class="' + (g.bon == null ? '' : g.bon ? 'sk-res-bon' : 'sk-res-mauvais') + '">'
        + (g.ecart > 0 ? '▲' : g.ecart < 0 ? '▼' : '=') + ' '
        + esc(t.pct(g.ecartPct, true)) + '</span>' : '';
      return '<li><span class="sk-res-n" aria-hidden="true">' + g.numNote + '</span><div><b>' + esc(g.libelle) + ' ' + esc((g.genre === 'ratio' ? t.pct : t.val)(g.ac))
        + '</b>' + ecart + '<br>' + esc(g.note) + '</div></li>';
    }).join('');
    var aria = C.T('ariaResultat', { periode: periode, ref: lr || '—' });
    return '<p class="sk-res-periode">' + esc(periode) + (d.ref ? ' · ' + esc(lac) + ' / ' + esc(lr) + (d.ref === 'precedent' ? ' (' + (d.annee - 1) + ')' : '') : '')
      + '</p><div class="sk-res">' + '<div class="sk-table-zone sk-res-zone" tabindex="0" role="region" aria-label="' + esc(aria) + '"><table class="sk-table sk-res-table">'
      + tete + '<tbody>' + corps + '</tbody></table></div>'
      + (notes ? '<aside class="sk-res-notes" aria-label="' + esc(C.T('resNotes')) + '"><ol>' + notes + '</ol></aside>' : '') + '</div>';
  }
