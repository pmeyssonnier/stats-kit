  // ── Diagramme de Gantt ─────────────────────────────────────────────────────────────────────────────────────────────
  // Une barre par ligne (tâche) de debut à fin, sur un axe du temps ; une rangée par valeur de la dimension (une tâche peut avoir
  // plusieurs périodes). series : couleur et légende cliquable ; avancement : part réalisée (0–1 ou 0–100), plus foncée ;
  // aujourdhui : true ou une date → trait vertical. Lignes sans dates lisibles (ou fin avant début) : ignorées et signalées.
  var JOUR = 86400000;
  // Date d'une cellule → millisecondes UTC à minuit, ou null. fin = true : une période (« 2025-03 », « 2025 ») va jusqu'à son
  // dernier jour. Lu : « 2025-03-15 » (heure ignorée), « 15/03/2025 » (ou - .), « 2025-03 », une année seule, un objet Date,
  // un numéro de série Excel (20 000 à 100 000 : 1954 à 2173).
  function lireDate(v, fin) {
    var jour = function (a, m, d) { var t = Date.UTC(a, m - 1, d), x = new Date(t);
      return x.getUTCFullYear() === a && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? t : null; };
    if (v instanceof Date) return isNaN(v) ? null : Date.UTC(v.getFullYear(), v.getMonth(), v.getDate());
    if (typeof v === 'number') {
      if (!isFinite(v)) return null;
      if (Number.isInteger(v) && v >= 1000 && v <= 9999) return fin ? Date.UTC(v, 11, 31) : Date.UTC(v, 0, 1);
      if (v > 20000 && v < 100000) return Date.UTC(1899, 11, 30) + Math.floor(v) * JOUR;
      return null;
    }
    var t = String(v == null ? '' : v).trim(), x;
    if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(t))) return jour(+x[1], +x[2], +x[3]);
    if ((x = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) return jour(+x[3], +x[2], +x[1]);
    if ((x = /^(\d{4})-(\d{1,2})$/.exec(t))) return +x[2] >= 1 && +x[2] <= 12 ? (fin ? Date.UTC(+x[1], +x[2], 0) : Date.UTC(+x[1], +x[2] - 1, 1)) : null;
    if (/^\d{4}$/.test(t)) return lireDate(+t, fin);
    return null;
  }
  // Échelle de l'avancement d'une colonne : 100 dès qu'une valeur dépasse 1, sinon 1.
  function echelleAvancement(lignes, champ) {
    var la = lecteur(champ);
    return (lignes || []).some(function (r) { var n = num(la(r)); return n != null && n > 1; }) ? 100 : 1;
  }
  function preparerGantt(lignes, cfg, C, filtrer, S) {
    var dim = cfg.dimension || {}, lg = lecteur(dim.champ), ld = lecteur((cfg.debut || {}).champ), lf = lecteur((cfg.fin || {}).champ);
    var la = cfg.avancement && cfg.avancement.champ ? lecteur(cfg.avancement.champ) : null, serieDe = S ? affecteurSeries(cfg.series, S) : null;
    var le = cfg.etiquette && cfg.etiquette.champ ? lecteur(cfg.etiquette.champ) : null;   // nom de chaque barre (ex. la tâche d'un responsable)
    var barres = [], ignorees = 0;
    // Échelle de l'avancement, pour TOUTE la colonne : avancement.sur (1 ou 100), sinon 100 dès qu'une valeur dépasse 1
    // (une tâche à 1 sur une colonne « sur 100 » vaut 1 %, pas 100 %). Dans un bloc, elle est fixée sur les lignes du premier
    // dessin (voir bloc) : un filtre (maj) ne la change pas.
    var sur = la ? (cfg.avancement.sur === 100 || cfg.avancement.sur === 1 ? cfg.avancement.sur : echelleAvancement(lignes, cfg.avancement.champ)) : 1;
    (lignes || []).forEach(function (r) {
      var a = lireDate(ld(r)), b = lireDate(lf(r), true);
      if (a == null || b == null || b < a) { ignorees++; return; }
      var k = serieDe ? serieDe(r) : ''; if (k == null) return;   // hors des séries : règle commune (« Autres » si prévu)
      var g = lg(r), av = la ? num(la(r)) : null;
      if (av != null) av = Math.max(0, Math.min(1, av / sur));
      var e = le ? le(r) : null;
      barres.push({ r: r, a: a, b: b, s: k, cle: estVide(g) ? '' : String(g), av: av, e: estVide(e) ? '' : String(e) });
    });
    var groupes = [];
    if (S) {
      var vues = new Set(barres.map(function (x) { return x.s; }));
      groupes = S.map(function (s, i) { return { cle: s.cle, libelle: s.libelle, couleur: s.couleur || C.palette[i % C.palette.length] }; })
        .filter(function (g) { return vues.has(g.cle); });
      if (filtrer) barres = filtrer(groupes, barres, function (x) { return x.s; });
    }
    var lib = function (g) { var l = typeof dim.libelle === 'function' ? dim.libelle(g) : null; return estVide(l) ? (g === '' ? C.T('vide') : g) : String(l); };
    var rangs = new Map();
    barres.forEach(function (x) { var g = rangs.get(x.cle); if (!g) rangs.set(x.cle, g = []); g.push(x); });
    var items = Array.from(rangs.keys()).map(function (cle) {
      var bs = rangs.get(cle), a = minListe(bs.map(function (x) { return x.a; })), b = maxListe(bs.map(function (x) { return x.b; }));
      return { cle: cle, libelle: lib(cle), lignes: bs.map(function (x) { return x.r; }), barres: bs, debut: a, fin: b,
        valeur: Math.round((b - a) / JOUR) + 1 };
    });
    var o = dim.ordre;
    items.sort(Array.isArray(o) ? function (x, y) { var i = o.indexOf(x.cle), j = o.indexOf(y.cle); return (i < 0 ? 1e9 : i) - (j < 0 ? 1e9 : j); }
      : o === 'libelle' || o === 'cle' ? function (x, y) { return String(x[o]).localeCompare(String(y[o]), undefined, { numeric: true }); }
      : typeof o === 'function' ? o
      : function (x, y) { return x.debut - y.debut || x.fin - y.fin || x.libelle.localeCompare(y.libelle); });   // défaut : par date de début
    return { items: items, groupes: groupes, ignorees: ignorees };
  }
  // Graduations de l'axe du temps : jours, semaines (lundis), mois, trimestres, semestres ou années, la plus fine qui tient
  // dans la largeur (≈ 64 px par libellé).
  function ticksTemps(t0, t1, px, langue) {
    var jours = (t1 - t0) / JOUR, place = Math.max(2, Math.floor(px / 64));
    var d = function (t, opt) { try { return new Date(t).toLocaleDateString(langue, Object.assign({ timeZone: 'UTC' }, opt));
      } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
    var pas = [{ j: 1 }, { j: 7 }, { m: 1 }, { m: 3 }, { m: 6 }, { m: 12 }, { m: 24 },
      { m: 60 }].find(function (p) { return jours / (p.j || p.m * 30.4) <= place; }) || { m: 120 };
    var out = [], t;
    if (pas.j) {
      t = t0; if (pas.j === 7) while (new Date(t).getUTCDay() !== 1) t += JOUR;
      for (; t <= t1; t += pas.j * JOUR) out.push({ t: t, lib: d(t, { day: 'numeric', month: 'short' }) });
      return out;
    }
    var x = new Date(t0), a = x.getUTCFullYear(), m = x.getUTCMonth();
    m = Math.ceil((m + (x.getUTCDate() > 1 ? 1 : 0)) / pas.m) * pas.m;   // premier début de période dans l'intervalle
    for (var n = 0; n < 400; n++, m += pas.m) {
      t = Date.UTC(a, m, 1); if (t > t1) break;
      var mm = new Date(t).getUTCMonth(), aa = new Date(t).getUTCFullYear();
      out.push({ t: t, lib: pas.m >= 12 ? String(aa) : pas.m === 3 ? 'T' + (mm / 3 + 1) + ' ' + aa : pas.m === 6 ? 'S' + (mm / 6 + 1) + ' ' + aa
        : d(t, { month: 'short' }) + (mm === 0 || !out.length ? ' ' + aa : '') });
    }
    return out;
  }
  function htmlGantt(d, o) {
    var its = d.items, note = d.ignorees ? '<p class="sk-note">'
      + esc(o.T(d.ignorees > 1 ? 'ganttIgnoreesN' : 'ganttIgnorees').replace('{n}', o.fmtNum(d.ignorees))) + '</p>' : '';
    if (!its.length) return htmlVide(o) + note;
    var W = Math.max(300, Math.round(o.largeur || 640)), lmax = Math.max.apply(null, its.map(function (i) { return String(i.libelle).length; }));
    var lw = Math.round(Math.min(W * 0.35, 180, Math.max(56, lmax * 6.4 + 12))), x0 = lw + 8, x1 = W - 12, haut = 26,
      rang = o.clic && tactile() ? CIBLE : 26, bh = 14;
    var H = haut + its.length * rang + 6;
    var t0 = minListe(its.map(function (i) { return i.debut; })), t1 = maxListe(its.map(function (i) { return i.fin; })) + JOUR;
    var auj = o.aujourdhui === true
      ? (function () { var n = new Date(); return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()); })() : o.aujourdhui ? lireDate(o.aujourdhui) : null;
    var X = function (t) { return x0 + (t - t0) / (t1 - t0) * (x1 - x0); };
    var fmtD = function (t) { try { return new Date(t)
      .toLocaleDateString(o.langue, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
        } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
    var coul = dico(); (d.groupes || []).forEach(function (g) { coul[g.cle] = g; });
    var base = o.couleur || o.palette[0], s = '';
    // graduations en haut, lignes verticales sur toute la hauteur
    var ticks = ticksTemps(t0, t1, x1 - x0, o.langue);
    ticks.forEach(function (k) { var x = X(k.t); s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (haut - 4) + '" y2="'
      + (H - 6) + '" class="sk-grille"/>' + txtX(x + 3, haut - 9, k.lib, 'start'); });
    its.forEach(function (it, i) {
      var y = haut + i * rang, cy = y + rang / 2;
      if (i % 2) s += '<rect x="0" y="' + y + '" width="' + W + '" height="' + rang + '" class="sk-gantt-fond"/>';
      if (o.clic) s += '<rect x="0" y="' + y + '" width="' + W + '" height="' + rang + '" class="sk-bande sk-clic"' + attrClic(o, it)
        + ' aria-label="' + esc(it.libelle + ' : ' + fmtD(it.debut) + ' – ' + fmtD(it.fin)) + '"/>';
      s += txtX(lw, cy + 4, couper(it.libelle, lw - 4), 'end', 'sk-gantt-lib');
      it.barres.forEach(function (b) {
        var info = b.info != null ? b.info : it.info, g = coul[b.s], c = g ? g.couleur : base;
        var xa = X(b.a), w = Math.max(3, X(b.b + JOUR) - xa), jours = Math.round((b.b - b.a) / JOUR) + 1;
        var tip = it.libelle + (b.e && b.e !== it.libelle ? '\n' + b.e : '') + (g ? '\n' + o.libSerie + ' : ' + g.libelle : '') + '\n' + fmtD(b.a)
          + ' – ' + fmtD(b.b) + ' (' + o.T('jours').replace('{n}', o.fmtNum(jours)) + ')'
          + (b.av != null ? '\n' + o.T('avancement').replace('{n}', Math.round(b.av * 100)) : '') + (info ? '\n' + info : '');
        s += '<g' + attrTip(tip) + attrClicSouris(o, it) + (o.clic ? ' class="sk-clic"' : '') + '>'
          + '<rect x="' + xa.toFixed(1) + '" y="' + (cy - bh / 2) + '" width="' + w.toFixed(1) + '" height="' + bh + '" rx="3" fill="' + esc(c) + '"'
            + (b.av != null ? ' fill-opacity="0.35"' : '') + '/>'
          + (b.av ? '<rect x="' + xa.toFixed(1) + '" y="' + (cy - bh / 2) + '" width="' + (w * b.av).toFixed(1) + '" height="' + bh
            + '" rx="3" fill="' + esc(c) + '"/>' : '')
          + '</g>';
      });
    });
    if (auj != null && auj >= t0 && auj <= t1) {
      var xa = X(auj);
      s += '<line x1="' + xa.toFixed(1) + '" x2="' + xa.toFixed(1) + '" y1="' + (haut - 4) + '" y2="' + (H - 6) + '" class="sk-gantt-auj"/>'
        + txtX(xa + 3, H - 1, o.T('aujourdhui'), 'start', 'sk-axe-txt sk-gantt-auj-txt');
    }
    return (d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '')
      + svgRacine('sk-svg sk-axes sk-gantt', W, H + (auj != null ? 8 : 0), o.clic, o.T('ariaGantt')) + s + '</svg>' + note;
  }

