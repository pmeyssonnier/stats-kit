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
  // Graduations de l'axe du temps : jours, semaines (lundis), mois, trimestres, semestres ou années. On garde la plus fine
  // dont les libellés tiennent (largeur estimée de chacun) : tous, sinon un sur deux (graduations gardées) ; pour les mois,
  // l'année dans le libellé (« janv. 2027 »), sinon sur une ligne au-dessus (an). Un libellé qui dépasserait le bord droit
  // est retiré (la graduation reste). Rendu : [{ t, lib, an? }] (lib vide : graduation sans libellé).
  function ticksTemps(t0, t1, px, langue) {
    var d = function (t, opt) { try { return new Date(t).toLocaleDateString(langue, Object.assign({ timeZone: 'UTC' }, opt));
      } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
    var X = function (t) { return (t - t0) / (t1 - t0) * px; }, larg = function (s) { return String(s).length * 6.2 + 8; };
    function dates(p) {   // débuts de période dans [t0, t1]
      var l = [], t;
      if (p.j) {
        t = t0; if (p.j === 7) while (new Date(t).getUTCDay() !== 1) t += JOUR;
        for (; t <= t1 && l.length < 2000; t += p.j * JOUR) l.push(t);
        return l;
      }
      var x = new Date(t0), a = x.getUTCFullYear(), m = Math.ceil((x.getUTCMonth() + (x.getUTCDate() > 1 ? 1 : 0)) / p.m) * p.m;
      for (; l.length < 2000; m += p.m) { t = Date.UTC(a, m, 1); if (t > t1) break; l.push(t); }
      return l;
    }
    function libelle(p, t, ligne, annee) {   // annee : écrire l'année (1er libellé, ou changement d'année) ; ligne : année au-dessus
      var mm = new Date(t).getUTCMonth(), aa = new Date(t).getUTCFullYear();
      if (p.j) return d(t, { day: 'numeric', month: 'short' });
      if (p.m >= 12) return String(aa);
      var per = p.m === 3 ? 'T' + (mm / 3 + 1) : p.m === 6 ? 'S' + (mm / 6 + 1) : d(t, { month: 'short' });
      return per + (annee && !ligne ? ' ' + aa : '');
    }
    function essai(p, k, ligne) {
      var l = dates(p); if (!l.length || (l.length > 1 && X(l[1]) - X(l[0]) < 10)) return null;   // graduations trop serrées
      var an0 = null, out = [], dernier = null;
      for (var i = 0; i < l.length; i++) {
        var aa = new Date(l[i]).getUTCFullYear(), r = { t: l[i], lib: '' };
        if (ligne && aa !== an0) { r.an = String(aa); an0 = aa; }
        if (i % k === 0) {
          r.lib = libelle(p, l[i], ligne, !dernier || new Date(dernier.t).getUTCFullYear() !== aa);
          if (dernier && X(dernier.t) + larg(dernier.lib) > X(l[i])) return null;
          dernier = r;
        }
        out.push(r);
      }
      if (dernier && X(dernier.t) + 3 + larg(dernier.lib) - 8 > px + 8) dernier.lib = '';   // ne pas déborder à droite
      // années au-dessus : la première est retirée si elle touche la suivante
      var ans = out.filter(function (r) { return r.an; });
      if (ans.length > 1 && X(ans[0].t) + larg(ans[0].an) > X(ans[1].t)) delete ans[0].an;
      return out;
    }
    var essais = [[{ j: 1 }, 1], [{ j: 1 }, 2], [{ j: 7 }, 1], [{ j: 7 }, 2], [{ m: 1 }, 1], [{ m: 1 }, 1, true], [{ m: 1 }, 2, true],
      [{ m: 3 }, 1], [{ m: 3 }, 1, true], [{ m: 3 }, 2, true], [{ m: 6 }, 1, true], [{ m: 12 }, 1], [{ m: 12 }, 2], [{ m: 24 }, 1],
      [{ m: 60 }, 1], [{ m: 120 }, 1]];
    var jours = (t1 - t0) / JOUR;   // jours jusqu'à un mois de période, semaines jusqu'à quatre ; au-delà, les mois
    for (var e = 0; e < essais.length; e++) {
      var p = essais[e][0]; if ((p.j === 1 && jours > 31) || (p.j === 7 && jours > 122)) continue;
      var r = essai(p, essais[e][1], essais[e][2]); if (r) return r;
    }
    return dates({ m: 120 }).map(function (t) { return { t: t, lib: String(new Date(t).getUTCFullYear()) }; });
  }
  // Fenêtre défilante : sous PX_MOIS pixels par mois, la colonne des noms reste fixe et le calendrier (au moins PX_MOIS par mois)
  // défile à l'horizontale, placé d'abord sur « aujourd'hui » s'il est dans la période. cfg.defilement: false l'empêche.
  var PX_MOIS = 48;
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
    // défilement : le calendrier a son propre repère (xa0 → xa1) dans un second SVG de largeur Wd
    var mois = (t1 - t0) / (30.44 * JOUR), defil = o.defilement !== false && mois > 1 && (x1 - x0) / mois < PX_MOIS;
    var xa0 = defil ? 6 : x0, xa1 = defil ? 6 + Math.ceil(mois * PX_MOIS) : x1, Wd = defil ? xa1 + 12 : W;
    var X = function (t) { return xa0 + (t - t0) / (t1 - t0) * (xa1 - xa0); };
    var ticks = ticksTemps(t0, t1, xa1 - xa0, o.langue);
    if (ticks.some(function (k) { return k.an; })) { haut += 12; H += 12; }   // années sur une ligne au-dessus des mois
    var fmtD = function (t) { try { return new Date(t)
      .toLocaleDateString(o.langue, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
        } catch (e) { return new Date(t).toISOString().slice(0, 10); } };
    var coul = dico(); (d.groupes || []).forEach(function (g) { coul[g.cle] = g; });
    var base = o.couleur || o.palette[0], sN = '', s = '';   // sN : colonne des noms ; s : calendrier
    // graduations en haut, lignes verticales sur toute la hauteur
    ticks.forEach(function (k) { var x = X(k.t); s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + (haut - 4) + '" y2="'
      + (H - 6) + '" class="sk-grille"/>' + (k.lib ? txtX(x + 3, haut - 9, k.lib, 'start') : '')
      + (k.an ? txtX(x + 3, haut - 21, k.an, 'start', 'sk-axe-txt sk-gantt-an') : ''); });
    its.forEach(function (it, i) {
      var y = haut + i * rang, cy = y + rang / 2;
      if (i % 2) {
        var fond = function (w) { return '<rect x="0" y="' + y + '" width="' + w + '" height="' + rang + '" class="sk-gantt-fond"/>'; };
        if (defil) { sN += fond(x0); s += fond(Wd); } else s += fond(W);
      }
      if (o.clic) sN += '<rect x="0" y="' + y + '" width="' + (defil ? x0 : W) + '" height="' + rang + '" class="sk-bande sk-clic"' + attrClic(o, it)
        + ' aria-label="' + esc(it.libelle + ' : ' + fmtD(it.debut) + ' – ' + fmtD(it.fin)) + '"/>';
      sN += txtX(lw, cy + 4, couper(it.libelle, lw - 4), 'end', 'sk-gantt-lib');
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
    var Ht = H + (auj != null ? 8 : 0), debut = 0;
    if (auj != null && auj >= t0 && auj <= t1) {
      var xj = X(auj); debut = Math.max(0, Math.round(xj - (W - x0) * 0.3));
      s += '<line x1="' + xj.toFixed(1) + '" x2="' + xj.toFixed(1) + '" y1="' + (haut - 4) + '" y2="' + (H - 6) + '" class="sk-gantt-auj"/>'
        + txtX(xj + 3, H - 1, o.T('aujourdhui'), 'start', 'sk-axe-txt sk-gantt-auj-txt');
    }
    var leg = d.groupes.length > 1 && o.legende !== false ? htmlLegende(d.groupes, o) : '';
    if (!defil) return leg + svgRacine('sk-svg sk-axes sk-gantt', W, Ht, o.clic, o.T('ariaGantt')) + sN + s + '</svg>' + note;
    // colonne des noms (taille fixe, en pixels) + fenêtre qui défile ; mêmes hauteurs, donc rangées alignées
    var px = function (w) { return ' width="' + w + '" height="' + Ht + '" style="width:' + w + 'px;height:' + Ht + 'px"'; };
    return leg + '<div class="sk-gantt-defil">'
      + svgRacine('sk-svg sk-gantt-noms', x0, Ht, o.clic, o.T('ariaGanttNoms')).replace('<svg', '<svg' + px(x0)) + sN + '</svg>'
      + '<div class="sk-gantt-fen" tabindex="0" role="region" aria-label="' + esc(o.T('ganttDefil')) + '" data-sk-debut="' + debut + '">'
      + svgRacine('sk-svg sk-axes sk-gantt', Wd, Ht, o.clic, o.T('ariaGantt')).replace('<svg', '<svg' + px(Wd)) + s + '</svg></div></div>' + note;
  }


