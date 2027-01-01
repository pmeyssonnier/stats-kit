  // ── Graphe de connaissances (type 'graphe') ───────────────────────────────────
  // Une ligne = une relation : source → cible, nommée par la colonne relation (facultative). Les nœuds sont les valeurs de source et
  // de cible (même nom = même nœud) ; leur type (colonnes typeSource / typeCible, facultatives) donne la couleur (couleurs { type:
  // couleur }, sinon la palette) et la légende cliquable (types affichés). Plusieurs lignes identiques (source, relation, cible) font
  // une seule flèche, plus épaisse (nombre de lignes, ou somme de la mesure). Taille d'un nœud : ses relations.
  //   source / cible / relation / typeSource / typeCible : nom de colonne ou { champ } ; maxNoeuds (150 : les plus reliés au-delà) ;
  //   etiquettes : 'auto' (défaut : toutes jusqu'à 40 nœuds, sinon les 20 plus reliés ; moitié moins sur tuile étroite) | 'toutes' |
  //   'aucune' ; centre (nœud de départ)
  //   et sauts (1 ou 2) : voisinage d'un nœud, aussi choisi dans la tuile (« Centrer sur ») ; detail (au clic sur un nœud : ses lignes ;
  //   sur une flèche : les siennes).
  // Disposition par forces (Fruchterman-Reingold), déterministe : mêmes données → même dessin. Clic ou Entrée sur un nœud : lui, ses
  // voisins et leurs relations restent en avant, le reste s'estompe (second clic : tout revient).
  var GRAPHE_MAX = 150, GRAPHE_LISTE = 2000, grapheN = 0;
  function champGr(x) { return x == null ? null : typeof x === 'string' ? x : x.champ || null; }
  function preparerGraphe(lignes, cf, C, vue, filtrer, couleurDefaut) {
    var cS = champGr(cf.source), cC = champGr(cf.cible), cR = champGr(cf.relation);
    var cTS = champGr(cf.typeSource) || (cf.source && cf.source.type) || null, cTC = champGr(cf.typeCible) || (cf.cible && cf.cible.type) || null;
    var m = cf.mesure || { type: 'compte' }, poids = m.type === 'somme' && m.champ ? lecteur(m.champ) : null;
    var noeuds = [], parNom = new Map(), liens = [], parLien = new Map(), types = [], parType = new Map();
    function noeud(nom, type) {
      var n = parNom.get(nom);
      if (!n) {
        n = { cle: 'n' + noeuds.length, nom: nom, libelle: uneLigne(nom) || C.T('vide'), type: type, valeur: 0, lignes: [], voisins: new Set() };
        noeuds.push(n); parNom.set(nom, n);
      } else if (n.type == null && type != null) n.type = type;
      return n;
    }
    (lignes || []).forEach(function (r) {
      var s = r == null ? null : r[cS], c = r == null ? null : r[cC];
      if (estVide(s) || estVide(c)) return;
      var tS = cTS && !estVide(r[cTS]) ? String(r[cTS]) : null, tC = cTC && !estVide(r[cTC]) ? String(r[cTC]) : null;
      var a = noeud(String(s), tS), b = noeud(String(c), tC), rel = cR && !estVide(r[cR]) ? String(r[cR]) : '';
      var w = poids ? num(poids(r)) || 0 : 1, k = a.cle + '\u0001' + rel + '\u0001' + b.cle, l = parLien.get(k);
      if (!l) { l = { cle: 'l' + liens.length, a: a, b: b, relation: rel, valeur: 0, lignes: [] }; liens.push(l); parLien.set(k, l); }
      l.valeur += w; l.lignes.push(r);
      a.valeur += w; a.lignes.push(r);
      if (b !== a) { b.valeur += w; b.lignes.push(r); a.voisins.add(b); b.voisins.add(a); }
    });
    noeuds.forEach(function (n) {
      var t = n.type == null ? '' : n.type;
      if (!parType.has(t)) {
        var coul = cf.couleurs && propre(cf.couleurs, t) ? cf.couleurs[t] : null;
        var T = { cle: t, libelle: uneLigne(t) || C.T('grapheSansType'), couleur: coul || null };
        parType.set(t, T); types.push(T);
      }
    });
    types.forEach(function (T, i) { if (!T.couleur) T.couleur = types.length === 1 && couleurDefaut ? couleurDefaut : C.palette[i % C.palette.length]; });
    noeuds.forEach(function (n) { n.couleur = parType.get(n.type == null ? '' : n.type).couleur; n.degre = n.voisins.size; });
    // types affichés (légende) → nœuds visibles ; puis voisinage du centre ; puis les plus reliés
    var vis = cTS || cTC ? (types.length > 1 && filtrer ? filtrer(types, noeuds, function (n) { return n.type == null ? '' : n.type; }) : noeuds) : noeuds;
    var garde = new Set(vis), choix = vis.slice().sort(function (p, q) { return p.nom.localeCompare(q.nom, C.langue); }).slice(0, GRAPHE_LISTE);
    var nomCentre = vue && vue.centre != null ? vue.centre : cf.centre != null ? String(cf.centre) : '';
    var centre = nomCentre !== '' && parNom.has(nomCentre) && garde.has(parNom.get(nomCentre)) ? parNom.get(nomCentre) : null;
    var sauts = Number(vue && vue.sauts != null ? vue.sauts : cf.sauts) === 2 ? 2 : 1;
    if (centre) {
      var pris = new Set([centre]), front = [centre];
      for (var s = 0; s < sauts; s++) {
        var suiv = [];
        front.forEach(function (n) { n.voisins.forEach(function (v) { if (garde.has(v) && !pris.has(v)) { pris.add(v); suiv.push(v); } }); });
        front = suiv;
      }
      vis = vis.filter(function (n) { return pris.has(n); });
    }
    var total = vis.length, max = Math.max(2, Math.floor(num(cf.maxNoeuds) || GRAPHE_MAX));
    if (vis.length > max) {
      var rang = vis.slice().sort(function (p, q) { return (q === centre) - (p === centre) || q.valeur - p.valeur || q.degre - p.degre; });
      var gardes = new Set(rang.slice(0, max));
      vis = vis.filter(function (n) { return gardes.has(n); });
    }
    garde = new Set(vis);
    var lv = liens.filter(function (l) { return garde.has(l.a) && garde.has(l.b); });
    // relations, voisins et lignes (détail) d'un nœud : recalculés sur les flèches retenues (types masqués, voisinage, limite)
    vis.forEach(function (n) { n.valeur = 0; n.lignes = []; n.voisins = new Set(); });
    lv.forEach(function (l) {
      var ajouter = function (n) { n.valeur += l.valeur; l.lignes.forEach(function (r) { n.lignes.push(r); }); };
      ajouter(l.a);
      if (l.b !== l.a) { ajouter(l.b); l.a.voisins.add(l.b); l.b.voisins.add(l.a); }
    });
    vis.forEach(function (n) { n.degre = n.voisins.size; });
    return { noeuds: vis, liens: lv, types: types, total: total, tous: noeuds.length, centre: centre, sauts: sauts, choix: choix,
      champs: !!(cS && cC), mesure: m };
  }
  // Disposition (à la ForceAtlas2) de chaque morceau connexe : spirale de départ (les plus reliés au centre), puis forces —
  // répulsion entre tous les nœuds, plus forte entre nœuds très reliés (les grands carrefours s'écartent, les feuilles restent près
  // de leur voisin), attraction le long des relations proportionnelle à la distance, léger rappel vers le centre — et
  // refroidissement. Les morceaux sont ensuite rangés en rangées (le plus grand d'abord), puis le tout est cadré dans W × H.
  function forcesGraphe(noeuds, liens) {
    var n = noeuds.length;
    noeuds.slice().sort(function (p, q) { return q.m - p.m || q.valeur - p.valeur; })
      .forEach(function (p, i) { var a = i * 2.39996, r = 6 * Math.sqrt(i); p.x = r * Math.cos(a); p.y = r * Math.sin(a); });
    if (n < 2) return;
    var iter = n < 60 ? 450 : 300, t = 6, kr = 12, kg = 0.6;
    for (var it = 0; it < iter; it++) {
      var i, j, p, q, dx, dy, d2, f;
      for (i = 0; i < n; i++) { noeuds[i].dx = 0; noeuds[i].dy = 0; }
      for (i = 0; i < n; i++) {
        p = noeuds[i];
        for (j = i + 1; j < n; j++) {
          q = noeuds[j]; dx = p.x - q.x; dy = p.y - q.y; d2 = dx * dx + dy * dy || 0.01;
          f = kr * p.m * q.m / d2; p.dx += dx * f; p.dy += dy * f; q.dx -= dx * f; q.dy -= dy * f;
        }
      }
      liens.forEach(function (l) {
        if (l.a === l.b) return;
        var ex = l.a.x - l.b.x, ey = l.a.y - l.b.y;
        l.a.dx -= ex; l.a.dy -= ey; l.b.dx += ex; l.b.dy += ey;
      });
      for (i = 0; i < n; i++) {
        p = noeuds[i];
        var dc = Math.sqrt(p.x * p.x + p.y * p.y) || 1;
        p.dx -= p.x / dc * kg * p.m; p.dy -= p.y / dc * kg * p.m;
        var dd = Math.sqrt(p.dx * p.dx + p.dy * p.dy) || 1, pas = Math.min(dd / p.m, t);
        p.x += p.dx / dd * pas; p.y += p.dy / dd * pas;
      }
      t = Math.max(0.05, t * 0.99);
    }
  }
  function disposerGraphe(noeuds, liens, W, H, marge) {
    var n = noeuds.length;
    if (!n) return;
    // degré parmi les relations dessinées (pas celui du graphe complet : légende, voisinage, limite) ; morceaux connexes
    var morceau = new Map(), voisins = new Map();
    noeuds.forEach(function (p) { p.m = 1; voisins.set(p, []); });
    liens.forEach(function (l) { if (l.a !== l.b) { l.a.m++; l.b.m++; voisins.get(l.a).push(l.b); voisins.get(l.b).push(l.a); } });
    var morceaux = [];
    noeuds.forEach(function (p) {
      if (morceau.has(p)) return;
      var m = { noeuds: [], liens: [] }, pile = [p]; morceau.set(p, m); morceaux.push(m);
      var ajouter = function (v) { if (!morceau.has(v)) { morceau.set(v, m); pile.push(v); } };
      while (pile.length) { var q = pile.pop(); m.noeuds.push(q); voisins.get(q).forEach(ajouter); }
    });
    liens.forEach(function (l) { morceau.get(l.a).liens.push(l); });
    morceaux.forEach(function (m) {
      forcesGraphe(m.noeuds, m.liens);
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      m.noeuds.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
      var bord = 8 + 0.08 * Math.max(x1 - x0, y1 - y0);
      m.x0 = x0 - bord; m.y0 = y0 - bord; m.w = x1 - x0 + 2 * bord; m.h = y1 - y0 + 2 * bord;
    });
    // rangées : largeur visée d'après la surface totale et les proportions de la tuile
    morceaux.sort(function (a, b) { return b.noeuds.length - a.noeuds.length || b.w * b.h - a.w * a.h; });
    var aire = morceaux.reduce(function (s, m) { return s + m.w * m.h; }, 0), large = Math.max(morceaux[0].w, Math.sqrt(aire * W / H));
    var x = 0, y = 0, hr = 0;
    morceaux.forEach(function (m) {
      if (x > 0 && x + m.w > large) { x = 0; y += hr; hr = 0; }
      var dx = x - m.x0, dy = y - m.y0;
      m.noeuds.forEach(function (p) { p.x += dx; p.y += dy; });
      x += m.w; hr = Math.max(hr, m.h);
    });
    var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    noeuds.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
    // échelle propre à chaque axe (le graphe occupe la tuile), l'une au plus 1,8 fois l'autre (formes peu déformées)
    var ex = (W - 2 * marge.x) / Math.max(1e-6, x1 - x0), ey = (H - marge.haut - marge.bas) / Math.max(1e-6, y1 - y0), lim = n < 4 ? 14 : 1e6;
    ex = Math.min(ex, ey * 1.8, lim); ey = Math.min(ey, ex * 1.8, lim);
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, my = marge.haut + (H - marge.haut - marge.bas) / 2;
    noeuds.forEach(function (p) { p.x = W / 2 + (p.x - cx) * ex; p.y = my + (p.y - cy) * ey; });
  }
  function dessinGraphe(x) {
    var cf = x.cf, C = x.C, o = x.o;
    var d = preparerGraphe(x.lignes, cf, C, x.vue, x.filtrer, o.couleur);
    if (!d.champs) return { refus: C.T('grapheChamps') };
    if (!d.tous) return { items: [], html: htmlVide(o) };
    var ctrl = liste(C.T('grapheCentre'), 'centre', [['', C.T('grapheTout')]].concat(d.choix.map(function (n) {
      return [n.nom, n.nom + (n.type ? ' (' + n.type + ')' : '')]; })), d.centre ? d.centre.nom : '')
      + (d.centre ? segment(C.T('grapheSauts'), 'sauts', [['1', C.T('grapheSaut1')], ['2', C.T('grapheSaut2')]], String(d.sauts)) : '');
    var r = htmlGraphe(d, cf, C, o);
    return { items: d.noeuds.concat(d.liens), html: '<div class="sk-res-ctrl sk-gr-ctrl">' + ctrl + '</div>' + r.html,
      apres: function (corps) { var svg = corps.querySelector('svg.sk-graphe'); if (svg) activerGraphe(svg, r.voisins); } };
  }
  // Mise en avant d'un nœud (clic, Entrée ou Espace) ou d'une flèche (clic) : classes sk-gr-focus (SVG), sk-voisin, sk-choisi.
  function activerGraphe(svg, voisins) {
    var choisi = null;
    function poser(cle) {
      choisi = cle === choisi ? null : cle;
      svg.classList.toggle('sk-gr-focus', choisi != null);
      var garde = choisi == null ? {} : voisins[choisi] || {};
      [].forEach.call(svg.querySelectorAll('[data-sk-gr]'), function (e) {
        var k = e.getAttribute('data-sk-gr');
        e.classList.toggle('sk-choisi', k === choisi); e.classList.toggle('sk-voisin', garde[k] === true);
        if (e.hasAttribute('aria-pressed')) e.setAttribute('aria-pressed', k === choisi ? 'true' : 'false');
      });
    }
    svg.addEventListener('click', function (e) { var g = e.target.closest('[data-sk-gr]'); if (g) poser(g.getAttribute('data-sk-gr')); });
    svg.addEventListener('keydown', function (e) {
      var g = e.target.closest('.sk-gr-noeud');
      if (g && (e.key === 'Enter' || e.key === ' ')) { if (!g.hasAttribute('data-sk-cle')) e.preventDefault(); poser(g.getAttribute('data-sk-gr')); }
    });
  }
  function htmlGraphe(d, cf, C, o) {
    var N = d.noeuds, L = d.liens, n = N.length;
    // tuile étroite (téléphone) : cadre en portrait, nœuds plus petits, moins de noms écrits
    var W = Math.max(300, Math.round(o.largeur || 640)), etroit = W < 520;
    var H = o.hauteur || Math.round(n <= 6 ? 300 : Math.max(340, Math.min(620, W * (etroit ? 1.35 : 0.62))));
    var vmax = Math.max.apply(null, N.map(function (p) { return p.valeur; }).concat([1]));
    N.forEach(function (p) { p.r = (etroit ? 5 : 6) + (etroit ? 7 : 12) * Math.sqrt(Math.max(0, p.valeur) / vmax); });
    disposerGraphe(N, L, W, H, { x: etroit ? 40 : 70, haut: 28, bas: 30 });
    var mode = cf.etiquettes === 'toutes' || cf.etiquettes === 'aucune' ? cf.etiquettes : 'auto';
    var nbNoms = etroit ? 10 : 20, vus = new Set(mode === 'toutes' || (mode === 'auto' && n <= 2 * nbNoms) ? N
      : mode === 'auto' ? N.slice().sort(function (p, q) { return q.valeur - p.valeur; }).slice(0, nbNoms) : []);
    if (d.centre && mode !== 'aucune') vus.add(d.centre);
    var relVues = mode === 'toutes' || (mode === 'auto' && L.length <= (etroit ? 15 : 30));
    var wv = L.map(function (l) { return l.valeur; }), wmin = wv.length ? minListe(wv) : 0, wmax = wv.length ? maxListe(wv) : 0;
    var epais = function (v) { return wmax > wmin ? 1 + 3 * (v - wmin) / (wmax - wmin) : 1.2; };
    var txtV = texteMesure({ mesure: d.mesure, decimales: cf.decimales, suffixe: cf.suffixe, format: cf.format }, C);
    var compte = d.mesure.type !== 'somme';
    var nbRel = function (v) { return compte ? C.T(v < 2 ? 'grapheRelation1' : 'grapheRelations', { n: C.fmt(v) }) : txtV(v); };
    var voisins = {}, id = 'skgr' + (++grapheN), f = function (v) { return v.toFixed(1); };
    N.forEach(function (p) { voisins[p.cle] = {}; });
    // flèches : plusieurs entre deux mêmes nœuds → arcs écartés ; une boucle (source = cible) au-dessus du nœud
    var paires = new Map();
    L.forEach(function (l) {
      var pk = l.a.cle < l.b.cle ? l.a.cle + '|' + l.b.cle : l.b.cle + '|' + l.a.cle;
      if (!paires.has(pk)) paires.set(pk, []);
      paires.get(pk).push(l);
    });
    var sL = '';
    L.forEach(function (l) {
      var A = l.a, B = l.b, groupe = paires.get(A.cle < B.cle ? A.cle + '|' + B.cle : B.cle + '|' + A.cle), k = groupe.indexOf(l), trace, lx, ly;
      if (A === B) {
        var dec = k * 10;
        trace = 'M' + f(A.x - A.r * 0.6) + ' ' + f(A.y - A.r * 0.8) + ' C' + f(A.x - A.r - 22 - dec) + ' ' + f(A.y - A.r - 34 - dec) + ' '
          + f(A.x + A.r + 22 + dec) + ' ' + f(A.y - A.r - 34 - dec) + ' ' + f(A.x + A.r * 0.6) + ' ' + f(A.y - A.r * 0.8);
        lx = A.x; ly = A.y - A.r - 30 - dec;
      } else {
        var sens = A.cle < B.cle ? 1 : -1, c = (k - (groupe.length - 1) / 2) * 26 * sens;
        var dx = B.x - A.x, dy = B.y - A.y, lg = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / lg, ny = dx / lg;
        var qx = (A.x + B.x) / 2 + nx * c * 2, qy = (A.y + B.y) / 2 + ny * c * 2;
        var u = function (px, py, tx, ty, r) {
          var ex = tx - px, ey = ty - py, e = Math.sqrt(ex * ex + ey * ey) || 1; return [px + ex / e * r, py + ey / e * r];
        };
        var s0 = u(A.x, A.y, qx, qy, A.r + 1), s1 = u(B.x, B.y, qx, qy, B.r + 3);
        trace = 'M' + f(s0[0]) + ' ' + f(s0[1]) + ' Q' + f(qx) + ' ' + f(qy) + ' ' + f(s1[0]) + ' ' + f(s1[1]);
        lx = 0.25 * s0[0] + 0.5 * qx + 0.25 * s1[0]; ly = 0.25 * s0[1] + 0.5 * qy + 0.25 * s1[1];
      }
      voisins[l.cle] = {}; voisins[l.cle][A.cle] = voisins[l.cle][B.cle] = true;
      if (A !== B) { voisins[A.cle][B.cle] = true; voisins[B.cle][A.cle] = true; }
      voisins[A.cle][l.cle] = voisins[B.cle][l.cle] = true;
      var tip = A.nom + ' — ' + (l.relation || C.T('grapheLien')) + ' → ' + B.nom + (compte && l.valeur === 1 ? '' : ' : ' + nbRel(l.valeur));
      sL += '<g class="sk-gr-lien' + (o.clic ? ' sk-clic' : '') + '" data-sk-gr="' + l.cle + '"' + attrClicSouris(o, l) + attrTip(tip) + '>'
        + '<path d="' + trace + '" class="sk-gr-zone"/>'
        + '<path d="' + trace + '" class="sk-gr-trait" stroke-width="' + epais(l.valeur).toFixed(1) + '" marker-end="url(#' + id + ')"/>'
        + (l.relation && mode !== 'aucune' ? txtX(lx, ly + 3, couper(l.relation, 120), 'middle', 'sk-gr-rel' + (relVues ? '' : ' sk-gr-cache')) : '') + '</g>';
    });
    var sN = N.map(function (p) {
      var info = p.nom + (p.type ? ' (' + p.type + ')' : '') + ' : ' + nbRel(p.valeur) + ' · ' + C.T(p.degre < 2 ? 'grapheVoisin1' : 'grapheVoisins', { n: p.degre });
      return '<g class="sk-gr-noeud' + (p === d.centre ? ' sk-gr-centre' : '') + '" data-sk-gr="' + p.cle + '"'
        + (o.clic ? ' data-sk-cle="' + esc(p.cle) + '"' + (o.detail ? ' aria-expanded="false"' : '') : ' aria-pressed="false"')
        + ' role="button" tabindex="0" aria-label="' + esc(info) + '"' + attrTip(info) + '>'
        + '<circle cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + Math.max(24, p.r).toFixed(1) + '" class="sk-bande"/>'   // cible ≥ 44 px au doigt
        + '<circle cx="' + f(p.x) + '" cy="' + f(p.y) + '" r="' + p.r.toFixed(1) + '" fill="' + cssCouleur(p.couleur) + '" class="sk-gr-pt"/>'
        + (mode === 'aucune' ? '' : txtX(p.x, p.y + p.r + 12, couper(p.nom, 150), 'middle', 'sk-gr-nom' + (vus.has(p) ? '' : ' sk-gr-cache'))) + '</g>';
    }).join('');
    var aria = C.T('ariaGraphe', { n: n, l: L.length });
    var sr = '<div class="sk-sr sk-sr-fixe"><p>' + esc(C.T('grapheListe', { n: L.length })) + '</p><ul>'
      + L.slice(0, ALT_MAX).map(function (l) { return '<li>' + esc(l.a.nom + ' — ' + (l.relation || C.T('grapheLien')) + ' → ' + l.b.nom) + '</li>'; }).join('')
      + (L.length > ALT_MAX ? '<li>' + esc(C.T('altPlus', { n: L.length - ALT_MAX })) + '</li>' : '') + '</ul></div>';
    var note = d.total > n ? '<p class="sk-note sk-gr-note">' + esc(C.T('grapheTronque', { n: n, total: d.total })) + '</p>' : '';
    return { voisins: voisins, html: '<div class="sk-gr">' + svgRacine('sk-svg sk-graphe', W, H, true, aria)
      + '<defs><marker id="' + id + '" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto">'
      + '<path d="M0,0 L10,5 L0,10 z" class="sk-gr-pointe"/></marker></defs>'
      + '<g class="sk-gr-liens">' + sL + '</g><g class="sk-gr-noeuds">' + sN + '</g></svg>' + sr + note + '</div>' };
  }
