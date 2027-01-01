  // ── Calcul ───────────────────────────────────────────────────────────────────
  // Mesure d'un ensemble de lignes. `distinct` (hors type 'distinct') : chaque valeur de ce champ ne compte qu'UNE fois
  // (ex. taille moyenne des ménages sur des lignes « personnes » : distinct = n° de ménage).
  function calculer(lignes, m) {
    m = m || { type: 'compte' };
    var type = m.type || 'compte', lire = lecteur(m.champ), src = lignes || [];
    if (m.distinct != null && type !== 'distinct') {
      var cle = lecteur(m.distinct), vus = new Set();
      // clé en texte, comme pour le type 'distinct' : 1 (cellule nombre) et '1' (cellule texte) sont la même valeur
      src = src.filter(function (r) { var k = cle(r); if (estVide(k)) return true; k = String(k); if (vus.has(k)) return false; vus.add(k); return true; });
    }
    if (type === 'compte') return src.length;
    if (type === 'distinct') { var s = new Set(); src.forEach(function (r) { var v = lire(r); if (!estVide(v)) s.add(String(v)); }); return s.size; }
    if (type === 'part') {
      var base = src.filter(function (r) { return !estVide(lire(r)); });
      if (!base.length) return null;
      var test = typeof m.valeur === 'function' ? m.valeur
        : Array.isArray(m.valeur) ? function (v) { return m.valeur.map(String).indexOf(String(v)) >= 0; }
          : function (v) { return String(v) === String(m.valeur); };
      return base.filter(function (r) { return test(lire(r), r); }).length / base.length * 100;
    }
    var vals = [];
    src.forEach(function (r) { var n = num(lire(r)); if (n != null) vals.push(n); });
    if (type === 'somme') return vals.reduce(function (a, b) { return a + b; }, 0);
    if (!vals.length) return null;
    if (type === 'moyenne') return vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
    if (type === 'min') return minListe(vals);
    if (type === 'max') return maxListe(vals);
    if (type === 'mediane') { vals.sort(function (a, b) { return a - b; }); var k = vals.length >> 1;
      return vals.length % 2 ? vals[k] : (vals[k - 1] + vals[k]) / 2; }
    return null;
  }

  // Lignes d'infobulle d'une sous-population (une mesure par ligne ; une mesure sans donnée est omise).
  function lignesInfo(lignes, defs, C) {
    return (defs || []).map(function (d) {
      var n = calculer(lignes, d);
      if (n == null) return '';
      var dec = d.decimales != null ? d.decimales : (d.type === 'moyenne' || d.type === 'mediane' ? 1 : 0);
      var txt = C.fmtDec(n, dec);
      return typeof d.libelle === 'function' ? d.libelle(n, txt) : String(d.libelle || '{n}').replace('{n}', txt);
    }).filter(Boolean).join('\n');
  }

  function normClasses(classes) {
    var l = classes.map(function (c) {
      var o = Array.isArray(c) ? { min: c[0], max: c[1], libelle: c[2] } : c;
      var min = o.min == null ? -Infinity : o.min, max = o.max == null ? Infinity : o.max;
      return { min: min, max: max, cle: min + '_' + max,
        libelle: o.libelle != null ? uneLigne(o.libelle) : (max === Infinity ? min + '+' : min === max ? String(min) : min + '–' + max) };
    });
    // Tranches contiguës, sans trou ni double compte : quand la suivante commence à la fin de celle-ci ou plus loin, la tranche va
    // jusqu'au début de la suivante, EXCLU — [0, 49] puis [50, 99] : 49,5 → 1re ; [0, 2.5] puis [2.5, 5] : 2,5 → 2e. La dernière
    // garde sa fin incluse ; des tranches qui se chevauchent : la première qui contient la valeur l'emporte.
    l.forEach(function (c, i) { var s = l[i + 1]; c.avant = s && s.min >= c.max ? s.min : null; });
    return l;
  }
  function dansClasse(n, c) { return n >= c.min && (c.avant != null ? n < c.avant : n <= c.max); }
  // Intervalles d'un histogramme : même largeur, « ronde » (1, 2, 2,5, 5 × 10ⁿ), du multiple du pas sous le minimum jusqu'au maximum
  // compris. Nombre visé : opts.intervalles, sinon règle de Sturges (1 + log₂ n), entre 5 et 20 ; ou largeur imposée : opts.pas.
  // Libellés en notation d'intervalle : [a ; b[ (b dans l'intervalle suivant), le dernier fermé [a ; b].
  var MAX_INTERVALLES = 200;
  function intervalles(valeurs, opts, langue) {
    opts = opts || {};
    var v = (valeurs || []).map(num).filter(function (x) { return x != null; });
    if (!v.length) return [];
    var min = minListe(v), max = maxListe(v);
    var k = opts.intervalles > 0 ? Math.round(opts.intervalles) : Math.max(5, Math.min(20, Math.ceil(Math.log2(v.length)) + 1));
    var pas = opts.pas > 0 ? opts.pas : pasRond((max - min) / k || 1);
    // Décimales du pas, sans passer par son écriture (1e-7 s'écrit « 1e-7 » : 0 décimale, bornes arrondies à 0 et observations perdues).
    var dec = 0, xd; while (dec < 20 && ((xd = pas * Math.pow(10, dec)) < 0.5 || Math.abs(Math.round(xd) - xd) > xd * 1e-9)) dec++;
    var rond = function (x) { return Number(x.toFixed(Math.min(20, dec + 2))); };
    var f = function (x) { try { return x.toLocaleString(langue || 'fr', { maximumFractionDigits: dec }); } catch (e) { return String(x); } };
    var debut = Math.floor(min / pas + 1e-9) * pas, out = [], fini = false;
    // La tolérance (1e-9) évite qu'un minimum « rond » (0,3 avec un pas de 0,1) ouvre un intervalle vide ; mais une valeur juste
    // sous une borne (0,9999999999) la ferait passer au-dessus du minimum : on recule alors d'un pas, pour tout couvrir.
    if (rond(debut) > min) debut -= pas;
    // Pas trop fin pour la plage (ex. pas 1 de 0 à 1 000) : aucun intervalle plutôt qu'un histogramme tronqué qui perdrait des
    // observations ; out.trop dit combien il en faudrait et propose un pas (le bloc l'affiche en message).
    var besoin = Math.max(1, Math.ceil((max - debut) / pas - 1e-9));
    if (besoin > MAX_INTERVALLES) {
      var nk = opts.intervalles > 0 ? Math.min(MAX_INTERVALLES, k) : Math.max(5, Math.min(20, Math.ceil(Math.log2(v.length)) + 1));
      var conseil = pasRond((max - min) / nk);
      while (Math.ceil((max - Math.floor(min / conseil + 1e-9) * conseil) / conseil - 1e-9) > MAX_INTERVALLES) conseil = pasRond(conseil * 2.01);
      out.trop = { n: besoin, pas: pas, conseil: conseil };
      return out;
    }
    for (var i = 0; i <= MAX_INTERVALLES && !fini; i++) {
      var a = rond(debut + i * pas), b = rond(debut + (i + 1) * pas);
      out.push({ min: a, max: b });
      fini = b > max || (b === max && i > 0) || (b >= max && min === max);
    }
    out.forEach(function (c, j) { c.libelle = '[' + f(c.min) + ' ; ' + f(c.max) + (j === out.length - 1 ? ']' : '[') ; });
    return out;
  }
  function listeSeries(series) {
    if (!series || !series.valeurs) return null;
    var l = Object.keys(series.valeurs).map(function (k) {
      var d = propre(series.valeurs, k) ? series.valeurs[k] || {} : {};
      return { cle: k, libelle: uneLigne(d.libelle != null ? d.libelle : k), couleur: d.couleur, unite: d.unite, entete: d.entete };
    });
    if (series.autres) l.push({ cle: CLE_AUTRES, libelle: series.autres.libelle || TEXTES.autres, couleur: series.autres.couleur });
    return l;
  }

  // Groupement des lignes selon une dimension → [{ cle, libelle, lignes }] (classes : toutes présentes, même vides).
  function grouper(lignes, dim, C) {
    var lire = lecteur(dim.champ), classes = dim.classes ? normClasses(dim.classes) : null, map = new Map();
    if (classes) classes.forEach(function (c) { map.set(c.cle, { cle: c.cle, libelle: c.libelle, lignes: [], classe: c }); });
    (lignes || []).forEach(function (r) {
      var v = lire(r), cle, vide = false;
      if (classes) {
        var n = num(v); if (n == null) return;
        var c = classes.find(function (x) { return dansClasse(n, x); }); if (!c) return;
        cle = c.cle;
      } else {
        vide = estVide(v);
        if (vide && dim.ignorerVides) return;
        cle = vide ? '' : String(v);
      }
      var g = map.get(cle);
      if (!g) {
        var lib = vide ? C.T('vide') : (typeof dim.libelle === 'function' ? dim.libelle(v, r) : null);
        g = { cle: cle, libelle: uneLigne(estVide(lib) ? v : lib) || C.T('vide'), lignes: [] };
        map.set(cle, g);
      }
      g.lignes.push(r);
    });
    return Array.from(map.values());
  }

  // Série d'une ligne — règle commune aux barres et aux graphiques à axes (courbes, aires, combine) : sa valeur si elle est listée,
  // sinon « Autres » quand la configuration en prévoit une, sinon aucune (null : ligne hors séries).
  function affecteurSeries(series, S) {
    var lire = lecteur(series.champ), connues = S.map(function (s) { return s.cle; });
    return function (r) {
      var k = String(lire(r));
      if (connues.indexOf(k) < 0 || k === CLE_AUTRES) k = series.autres ? CLE_AUTRES : null;
      return k;
    };
  }
  // Lignes de plusieurs groupes réunies (groupe « Autres » d'un top N), une seule copie. Boucle et non [].concat.apply : avec des
  // centaines de milliers de groupes (top N sur une colonne d'identifiants), apply dépasse la pile d'appels.
  function lignesDe(groupes) {
    var n = 0, i, j, k = 0;
    for (i = 0; i < groupes.length; i++) n += groupes[i].lignes.length;
    var r = new Array(n);
    for (i = 0; i < groupes.length; i++) { var l = groupes[i].lignes; for (j = 0; j < l.length; j++) r[k++] = l[j]; }
    return r;
  }
  // Agrégation complète d'un bloc : groupement, mesure (par série le cas échéant), tri, « top N + Autres », infobulle.
  function agreger(lignes, cfg, C) {
    cfg = cfg || {}; C = C || contexte(cfg);
    var dim = cfg.dimension || {}, mesure = cfg.mesure || { type: 'compte' };
    var S = listeSeries(cfg.series), serieDe = S ? affecteurSeries(cfg.series, S) : null;
    function finir(g) {
      if (S) {
        var par = dico(); S.forEach(function (s) { par[s.cle] = []; });
        g.lignes.forEach(function (r) { var k = serieDe(r); if (k != null) par[k].push(r); });
        g.series = dico(); g.valeur = 0;
        S.forEach(function (s) { var v = calculer(par[s.cle], mesure) || 0; g.series[s.cle] = v; g.valeur += v; });
      } else {
        // null = valeur ABSENTE (moyenne, médiane, min, max ou part d'un groupe sans donnée) : gardée null, affichée « — » et
        // classée en dernier ; jamais transformée en 0, qui serait une vraie valeur.
        g.valeur = calculer(g.lignes, mesure);
      }
      if (cfg.infobulle) g.info = lignesInfo(g.lignes, cfg.infobulle, C);
      if (propre(dim.couleurs, g.cle) && dim.couleurs[g.cle]) g.couleur = dim.couleurs[g.cle];
      return g;
    }
    var items = grouper(lignes, dim, C).map(finir);
    if (!dim.classes) items = items.filter(function (i) { return i.valeur !== 0 || i.lignes.length; });
    var parValeur = function (a, b) { return (a.valeur == null) - (b.valeur == null) || (b.valeur || 0) - (a.valeur || 0); };   // absentes en dernier
    var ordre = dim.ordre || (dim.classes ? 'classes' : 'valeur');
    if (typeof ordre === 'function') items.sort(ordre);
    else if (Array.isArray(ordre)) {
      var rang = function (i) { var k = ordre.map(String).indexOf(i.cle); return k < 0 ? ordre.length : k; };
      items.sort(function (a, b) { return rang(a) - rang(b) || parValeur(a, b); });
    } else if (ordre === 'valeur') items.sort(parValeur);
    else if (ordre === 'cle') items.sort(function (a, b) { return a.cle.localeCompare(b.cle, undefined, { numeric: true }); });
    else if (ordre === 'libelle') items.sort(function (a, b) { return a.libelle.localeCompare(b.libelle, undefined, { numeric: true }); });
    // « Top N » : les N plus fortes valeurs restent (dans l'ordre d'affichage), le reste est regroupé en dernier (ou écarté : autres = false).
    if (dim.top > 0 && items.length > dim.top) {
      var garde = new Set(items.slice().sort(parValeur).slice(0, dim.top));
      var reste = items.filter(function (i) { return !garde.has(i); });
      items = items.filter(function (i) { return garde.has(i); });
      if (dim.autres !== false && reste.length) {
        items.push(finir({ cle: CLE_AUTRES, estAutres: true, libelle: typeof dim.autres === 'string' ? dim.autres : C.T('autres'),
          lignes: lignesDe(reste) }));
      }
    }
    // Mesure dédoublonnée : nombre de clés (ménages…) présentes dans PLUSIEURS cases (catégorie × série). 0 → les valeurs
    // s'additionnent (ex. ménages par taille de ménage) ; > 0 → un même ménage compte dans plusieurs barres ou segments (ex. ménages
    // par nationalité de leurs membres), le total et les parts seraient faux.
    var cu = cleUnique(mesure);
    if (cu != null) {
      var lireK = lecteur(cu), ou = new Map(), n = 0;
      items.forEach(function (it) {
        it.lignes.forEach(function (r) {
          var k = lireK(r); if (estVide(k)) return;
          var sk = S ? serieDe(r) : ''; if (sk == null) return;
          var cel = it.cle + SEP + sk, deja = ou.get(k = String(k));
          if (deja === undefined) ou.set(k, cel); else if (deja !== true && deja !== cel) { ou.set(k, true); n++; }
        });
      });
      items.doublons = n;
    }
    return items;
  }

  // Sankey : une colonne par dimension ; une ligne ne compte que si elle a une valeur retenue à CHAQUE niveau.
  function preparerSankey(lignes, cfg, C) {
    // Poids d'une ligne dans les flux : 1 (nombre de lignes) ou la valeur de la colonne (somme, cellule vide ou illisible = 0).
    // Toute autre mesure est REFUSÉE en amont (bloc : message « sankeyMesure ») : elle ne serait pas appliquée aux flux.
    var m = cfg.mesure || { type: 'compte' }, lireM = lecteur(m.champ);
    var poids = m.type === 'somme' ? function (r) { return num(lireM(r)) || 0; } : function () { return 1; };
    var niv = (cfg.niveaux || []).map(function (dim) {
      var items = agreger(lignes, { dimension: dim }, C), idx = new Map();
      items.forEach(function (it) { it.lignes.forEach(function (r) { idx.set(r, it.cle); }); });
      return { dim: dim, items: items, idx: idx };
    });
    var gardees = (lignes || []).filter(function (r) { return niv.every(function (n) { return n.idx.has(r); }); });
    var colonnes = niv.map(function (n) {
      var comptes = dico();
      gardees.forEach(function (r) { var k = n.idx.get(r); comptes[k] = (comptes[k] || 0) + poids(r); });
      var libelles = dico(), couleurs = dico();
      n.items.forEach(function (it) { libelles[it.cle] = it.libelle; if (it.couleur) couleurs[it.cle] = it.couleur; });
      var ordre = n.items.map(function (it) { return it.cle; }).filter(function (k) { return comptes[k] > 0; });
      // ordre par défaut (valeur décroissante) : celui des lignes RETENUES, « Autres » restant en dernier
      if (!n.dim.ordre && !n.dim.classes) ordre.sort(function (a, b) { return (a === CLE_AUTRES) - (b === CLE_AUTRES) || comptes[b] - comptes[a]; });
      return { ordre: ordre,
        comptes: comptes, libelles: libelles, couleurs: couleurs, couleur: n.dim.couleur };
    });
    var flux = [];
    for (var i = 0; i + 1 < niv.length; i++) {
      var f = dico();
      for (var j = 0; j < gardees.length; j++) {
        var r = gardees[j], k = niv[i].idx.get(r) + SEP + niv[i + 1].idx.get(r);
        f[k] = (f[k] || 0) + poids(r);
      }
      flux.push(f);
    }
    return { colonnes: colonnes, flux: flux, total: gardees.reduce(function (t, r) { return t + poids(r); }, 0),
      negatif: gardees.some(function (r) { return poids(r) < 0; }) };
  }

