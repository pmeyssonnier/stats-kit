  // ── Export PNG d'un élément ──────────────────────────────────────────────────
  // Copie des styles CALCULÉS (variables CSS résolues, thème) dans le clone : l'image ne dépend d'aucune feuille.
  // Seulement les propriétés utiles : une valeur égale à celle par défaut du navigateur ET à celle du parent est omise (héritée
  // ou non, le rendu ne change pas). Avant : ~350 propriétés par élément, des dizaines de Mo pour un grand tableau.
  // Hauteurs NON copiées pour les éléments HTML (le SVG garde les siennes) : sans les boutons retirés de l'image, l'en-tête et le
  // bloc reprennent leur hauteur naturelle (sinon un vide reste à la place des boutons, ex. une tuile KPI sur téléphone).
  var SVG_NS = 'http://www.w3.org/2000/svg';
  // Valeurs par défaut du navigateur, sans les feuilles de la page : lues dans un cadre vide, une fois par balise et gardées pour
  // les exports suivants (elles ne dépendent pas de la page). Le cadre n'est créé qu'à la première balise pas encore lue, et retiré
  // par fin(). Cadre illisible : de() ne rend rien, tout est alors copié (comme avant).
  // Cadre de 7 × 7 px : invisible, et assez petit pour que les tailles calculées d'un élément vide (largeur d'un bloc…) ne
  // coïncident pas avec celles des éléments exportés ; elles sont alors copiées, comme il faut.
  var DEFAUTS = dico();
  function stylesParDefaut() {
    var f = null, d, w, svg, illisible = false;
    function cadre() {
      if (f || illisible) return !illisible;
      f = doc.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.setAttribute('style', 'position:absolute;left:-10000px;top:0;width:7px;height:7px;border:0;visibility:hidden');
      doc.body.appendChild(f);
      try { d = f.contentDocument; w = f.contentWindow; } catch (err) { d = null; }
      if (!d || !w || !d.body) { f.remove(); f = null; illisible = true; return false; }
      svg = d.createElementNS(SVG_NS, 'svg'); d.body.appendChild(svg);
      return true;
    }
    return {
      de: function (el) {
        var cle = (el.namespaceURI || '') + '|' + el.localName;
        if (!DEFAUTS[cle] && cadre()) {
          var enSvg = el.namespaceURI === SVG_NS, e = enSvg ? d.createElementNS(SVG_NS, el.localName) : d.createElement(el.localName);
          (enSvg && el.localName !== 'svg' ? svg : d.body).appendChild(e);
          DEFAUTS[cle] = valeurs(w.getComputedStyle(e)); e.remove();
        }
        return DEFAUTS[cle];
      },
      fin: function () { if (f) f.remove(); f = null; },
    };
  }
  function valeurs(cs) { var o = {}; for (var i = 0; i < cs.length; i++) o[cs[i]] = cs.getPropertyValue(cs[i]); return o; }
  function copierStyles(src, dst, defauts, parent) {
    var v = valeurs(root.getComputedStyle(src)), base = defauts ? defauts.de(src) : null, txt = '';
    for (var k in v) {
      if (base && v[k] === base[k] && (parent ? v[k] === parent[k] : true)) continue;
      txt += k + ':' + v[k] + ';';
    }
    dst.setAttribute('style', txt);
    var a = src.children, b = dst.children;
    for (var j = 0; j < a.length && j < b.length; j++) copierStyles(a[j], b[j], defauts, v);
  }
  function telechargerBlob(blob, nom) {
    var a = doc.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    doc.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }
  function nomSur(s) { return String(s || 'bloc').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '')
    .slice(0, 60) || 'bloc'; }
  // cloneNode() ne copie pas le dessin d'un <canvas> (contenu ajouté au bloc par la page) : le clone reçoit une image de ce dessin, à
  // la même place et à la même taille. Canvas illisible (image d'un autre site) ou vide : laissé tel quel. → racine du clone.
  function figerCanvas(el, clone) {
    var a = [el].concat([].slice.call(el.querySelectorAll('*'))), b = [clone].concat([].slice.call(clone.querySelectorAll('*')));
    a.forEach(function (c, i) {
      if (c.localName !== 'canvas' || !c.width || !c.height || c.closest('[data-sk-hors-image]')) return;
      var url; try { url = c.toDataURL('image/png'); } catch (err) { return; }
      var img = doc.createElement('img'), cs = root.getComputedStyle(c);
      [].forEach.call(b[i].attributes, function (t) { img.setAttribute(t.name, t.value); });
      img.style.width = cs.width; img.style.height = cs.height;   // taille d'un canvas par défaut (300 × 150) : absente des styles copiés
      img.alt = ''; img.src = url;
      if (i) b[i].replaceWith(img); else clone = img;
    });
    return clone;
  }
  // options.auRepli(nomSvg) : appelé quand le navigateur refuse le canvas et que le bloc part en SVG.
  function exporterPng(el, nomFichier, options) {
    el = elem(el); if (!el) return;
    options = options || {};
    cacher();
    var w = Math.ceil(el.offsetWidth), h = Math.ceil(el.offsetHeight), nom = nomSur(nomFichier);
    var clone = el.cloneNode(true), defauts = stylesParDefaut();
    try { copierStyles(el, clone, defauts); } finally { if (defauts) defauts.fin(); }
    clone = figerCanvas(el, clone);
    // Boutons : pas dans l'image. Leurs parents (l'en-tête…) et le bloc perdent leur hauteur copiée : sinon la place des boutons reste vide.
    var libres = [clone];
    clone.querySelectorAll('.sk-sr').forEach(function (x) { x.remove(); });   // alternative textuelle : hors de l'image (et hors de la page)
    // source et date réservées à l'image (pied: 'image') : affichées dans le clone ; l'image peut alors dépasser la hauteur du bloc
    var piedImage = clone.querySelectorAll('.sk-pied-image');
    piedImage.forEach(function (x) {   // ses parents perdent leur hauteur copiée (nulle : le pied était caché)
      x.style.display = 'block';
      for (var a = x.parentElement; a && a !== clone; a = a.parentElement) libres.push(a);
    });
    clone.querySelectorAll('.sk-png, .sk-x, [data-sk-hors-image]').forEach(function (x) {
      for (var a = x.parentElement; a && a !== clone; a = a.parentElement) libres.push(a);
      x.remove();
    });
    libres.forEach(function (a) { ['height', 'min-height', 'block-size', 'min-block-size'].forEach(function (k) { a.style.removeProperty(k); }); });
    clone.style.margin = '0';
    // Hauteur de l'image : celle du clone sans les boutons (mesurée hors de l'écran), jamais plus que le bloc
    var hors = doc.createElement('div');
    hors.setAttribute('style', 'position:absolute;left:-100000px;top:0;width:' + w + 'px;height:auto;display:block');
    hors.appendChild(clone); doc.body.appendChild(hors);
    var hc = Math.ceil(clone.offsetHeight); doc.body.removeChild(hors); hors.removeChild(clone);
    if (hc > 0 && (hc < h || piedImage.length)) h = hc;
    var fond = root.getComputedStyle(el).backgroundColor;
    if (!fond || fond === 'rgba(0, 0, 0, 0)' || fond === 'transparent') {   // bloc sans fond propre : celui du premier ancêtre qui en a un
      for (var p = el.parentElement; p; p = p.parentElement) {
        var f = root.getComputedStyle(p).backgroundColor;
        if (f && f !== 'rgba(0, 0, 0, 0)' && f !== 'transparent') { fond = f; break; }
      }
    }
    // Caractères interdits en XML 1.0 retirés : les clés composées (cases d'une heatmap ou d'un croisé, bulles par série, flux
    // du Sankey) sont séparées par \u0001 / \u0002 dans data-sk-cle ; gardés, ils rendaient le SVG illisible, l'image ne se
    // chargeait dans aucun navigateur et l'export retombait sur un fichier SVG qui ne s'ouvrait pas non plus.
    // eslint-disable-next-line no-control-regex -- caractères de contrôle voulus
    var xml = new XMLSerializer().serializeToString(clone).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><foreignObject x="0" y="0" width="100%" height="100%">'
      + xml + '</foreignObject></svg>';
    var replierSvg = function () {
      telechargerBlob(new Blob([svg], { type: 'image/svg+xml' }), nom + '.svg');
      if (typeof options.auRepli === 'function') options.auRepli(nom + '.svg');
    };
    // Adresse data: et non Blob URL : Chromium « teinte » le canvas d'un SVG à foreignObject chargé depuis blob: (plus de PNG).
    var img = new Image();
    img.onload = function () {
      try {
        var k = 2, c = doc.createElement('canvas'); c.width = w * k; c.height = h * k;
        var g = c.getContext('2d'); g.scale(k, k); g.fillStyle = fond || '#fff'; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0);
        c.toBlob(function (b) { if (b) telechargerBlob(b, nom + '.png'); else replierSvg(); }, 'image/png');
      } catch (err) { replierSvg(); }   // canvas « teinté » (certains navigateurs refusent foreignObject)
    };
    img.onerror = replierSvg;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // Histogramme : intervalles automatiques si la dimension n'a pas de classes ; ni « top N » ni autre ordre que celui des intervalles.
  function cfgHistogramme(lignes, cfg, C) {
    var d = Object.assign({}, cfg.dimension || {}), lire = lecteur(d.champ);
    if (!d.classes) d.classes = intervalles((lignes || []).map(lire), { intervalles: d.intervalles, pas: d.pas }, C.langue);
    delete d.top; delete d.ordre;
    return Object.assign({}, cfg, { dimension: d });
  }

