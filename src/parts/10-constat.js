  // ── Constat : des phrases qui disent le chiffre clé, recalculées sur les lignes (filtres compris) ──
  // { type: 'constat', mesure, decimales?, suffixe?, format?, sujet?, dimension?, comparer?, phrases? }
  //   sujet : ce que mesure la tuile, en début de phrase (« Le chiffre d'affaires » ; défaut : texte constatSujet, « Le total ») ;
  //   comparer : comme pour un KPI (periode, valeur fixe ou lignes ; sens ; affichage 'points' ou 'ecart') → variation et évolution
  //   (« en hausse de 12,3 % », « en baisse de 0,4 pt ») ;
  //   dimension : classement des valeurs → premier, dernier et, avec comparer.periode ou comparer.lignes, plus forte hausse et baisse ;
  //   phrases : texte (ou liste de textes, ou fonction(valeurs, lignes) → texte | liste) avec des trous {nom} ; sans phrases, des
  //   phrases écrites d'après ce qui est calculable. Une phrase dont un trou n'est pas calculable (pas de période, une seule valeur…)
  //   est retirée ; un nom inconnu reste écrit tel quel (faute de frappe visible). La 1ʳᵉ phrase est mise en avant, les autres en liste.
  // Trous : valeur, sujet, periode, reference, valeurRef, variation, ecart, evolution, premier, premierValeur, premierPart, dernier,
  //   dernierValeur, dernierPart, nombre (valeurs de la dimension), hausse, hausseVariation, baisse, baisseVariation, lignes.
  var CONSTAT_TROUS = ['valeur', 'sujet', 'periode', 'reference', 'valeurRef', 'variation', 'ecart', 'evolution', 'premier', 'premierValeur',
    'premierPart', 'dernier', 'dernierValeur', 'dernierPart', 'nombre', 'hausse', 'hausseVariation', 'baisse', 'baisseVariation', 'lignes'];
  // Écart entre une valeur et sa référence : en % (en points pour une part), signé → { e, pct, txt } ; null sans les deux valeurs.
  // affichage (comme comparer.affichage d'un KPI) : 'points' → écart en points ; 'ecart' → écart dans l'unité de la mesure (t)
  function ecartConstat(v, ref, m, C, aff, t) {
    if (v == null || ref == null) return null;
    var e = v - ref, signe = e > 0 ? '+' : e < 0 ? '−' : '';
    if (aff === 'ecart') return { e: e, pct: e, txt: signe + t(Math.abs(e)) };
    if (m.type === 'part' || aff === 'points') return { e: e, pct: e, txt: signe + C.T('kpiPoints', { n: C.fmtDec(Math.abs(e), 1) }) };
    if (!ref) return null;
    var p = e / Math.abs(ref) * 100;
    return { e: e, pct: p, txt: signe + C.fmtDec(Math.abs(p), Math.abs(p) < 100 ? 1 : 0) + ' %' };
  }
  // Valeurs d'un constat : { nom: { txt, ton? } } (ton : 'bon' | 'mauvais', pour l'évolution) ; un trou absent n'est pas calculable.
  function valeursConstat(x) {
    var cf = x.cf, C = x.C, m = cf.mesure || { type: 'compte' }, t = texteMesure(cf, C), V = dico();
    var per = periodeKpi(cf.comparer, x.lignes), L = per ? per.lignes : x.lignes, cp = cf.comparer && typeof cf.comparer === 'object' ? cf.comparer : null;
    var met = function (k, txt, ton) { if (txt != null && txt !== '') V[k] = { txt: String(txt), ton: ton }; };
    var sujet = cf.sujet != null && String(cf.sujet).trim() ? String(cf.sujet).trim() : C.T('constatSujet');
    met('sujet', sujet); met('lignes', C.fmtDec(L.length, 0));
    var v = L.length ? calculer(L, m) : null;
    if (v != null) met('valeur', t(v));
    if (per && per.courante != null) met('periode', per.courante);
    // référence : période précédente, lignes de référence ou valeur fixe
    var ref = null, libRef = null;
    if (cp) {
      if (per) { if (per.ref) ref = calculer(per.ref, m); libRef = per.reference; }
      else if (Array.isArray(cp.lignes)) { ref = calculer(cp.lignes, m); libRef = cp.libelle != null ? String(cp.libelle) : C.T('constatRef'); }
      else if (num(cp.valeur) != null) ref = num(cp.valeur);
    }
    var aff = cp && cp.affichage, ec = ecartConstat(v, ref, m, C, aff, t);
    if (ec) {
      var s = cp.sens === 'baisse' || cp.sens === 'neutre' ? cp.sens : 'hausse';
      var bon = ec.e === 0 || s === 'neutre' ? null : s === 'baisse' ? ec.e < 0 : ec.e > 0, ton = bon === true ? 'bon' : bon === false ? 'mauvais' : null;
      met('valeurRef', t(ref)); met('reference', libRef != null ? libRef : t(ref));
      met('variation', ec.txt, ton); met('ecart', (ec.e > 0 ? '+' : ec.e < 0 ? '−' : '') + t(Math.abs(ec.e)), ton);
      var abs = ec.txt.replace(/^[+−]/, '');
      met('evolution', ec.e > 0 ? C.T('constatEnHausse', { v: abs }) : ec.e < 0 ? C.T('constatEnBaisse', { v: abs }) : C.T('constatStable'), ton);
      V.favorable = bon; V.signe = ec.e;
    }
    // classement : toutes les valeurs de la dimension (ni top N ni « Autres »), valeurs absentes écartées
    if (cf.dimension && L.length) {
      var dimT = Object.assign({}, cf, { dimension: Object.assign({}, cf.dimension, { top: null, autres: false }), series: null });
      var its = agreger(L, dimT, C).filter(function (i) { return !i.estAutres && i.valeur != null; })
        .sort(function (a, b) { return b.valeur - a.valeur; });
      var tot = additive(m) ? v : null, part = function (i) { return tot ? pctTxt(i.valeur, tot) : null; };
      met('nombre', C.fmtDec(its.length, 0)); V.n = its.length;
      if (its.length) { met('premier', its[0].libelle); met('premierValeur', t(its[0].valeur)); met('premierPart', part(its[0])); }
      if (its.length > 1) { var d = its[its.length - 1]; met('dernier', d.libelle); met('dernierValeur', t(d.valeur)); met('dernierPart', part(d)); }
      // plus forte hausse et plus forte baisse d'une valeur entre la référence et la période courante
      var lRef = per ? per.ref : cp && Array.isArray(cp.lignes) ? cp.lignes : null;
      if (lRef) {
        var refs = dico(), h = null, b = null;
        agreger(lRef, dimT, C).forEach(function (i) { refs[i.cle] = i.valeur; });
        its.forEach(function (i) {
          var e = ecartConstat(i.valeur, refs[i.cle] != null ? refs[i.cle] : null, m, C, aff, t);
          if (!e) return;
          if (e.pct > 0 && (!h || e.pct > h.e.pct)) h = { i: i, e: e };
          if (e.pct < 0 && (!b || e.pct < b.e.pct)) b = { i: i, e: e };
        });
        if (h) { met('hausse', h.i.libelle); met('hausseVariation', h.e.txt); }
        if (b) { met('baisse', b.i.libelle); met('baisseVariation', b.e.txt); }
      }
    }
    return V;
  }
  // Phrases écrites d'après ce qui est calculable (sans « phrases ») : chiffre et évolution ; avec au moins deux valeurs classées,
  // premier, dernier (trois valeurs ou plus), plus forte hausse, plus forte baisse.
  function phrasesAuto(V, C) {
    var l = [];
    var quand = V.periode ? C.T('constatQuand', { periode: '{periode}' }) : '';
    var cmp = V.evolution ? C.T('constatCompare', { evolution: '{evolution}', reference: V.periode || V.reference.txt !== V.valeurRef.txt
      ? '{reference} ({valeurRef})' : '{reference}' }) : '';
    l.push(C.T('constatValeur', { quand: quand, compare: cmp }));
    if (!(V.n >= 2)) return l;   // classement : au moins deux valeurs (une seule « en tête » avec 100 % ne dit rien)
    if (V.premier) l.push(C.T('constatPremier', { part: V.premierPart ? C.T('constatPart', { p: '{premierPart}' }) : '' }));
    if (V.dernier && V.n >= 3) l.push(C.T('constatDernier'));
    if (V.hausse) l.push(C.T('constatHausse'));
    if (V.baisse) l.push(C.T('constatBaisse'));
    return l;
  }
  function dessinConstat(x) {
    var cf = x.cf, C = x.C, V = valeursConstat(x);
    if (!V.valeur) return { items: [], html: htmlVide(x.o) };
    var ph = typeof cf.phrases === 'function' ? cf.phrases(valeursPubliques(V), x.lignes) : cf.phrases;
    var liste = (Array.isArray(ph) ? ph : ph != null && String(ph).trim() ? [ph] : phrasesAuto(V, C))
      .map(function (p) { return p == null ? '' : String(p).trim(); }).filter(Boolean);
    // trous → valeurs en gras (évolution colorée selon le sens) ; phrase retirée si un trou connu n'est pas calculable
    var rendues = liste.map(function (p) {
      var manque = false;
      var h = esc(p).replace(/\{(\w+)\}/g, function (tout, k) {
        if (CONSTAT_TROUS.indexOf(k) < 0) return tout;
        var e = V[k]; if (!e) { manque = true; return ''; }
        if (k === 'sujet' || k === 'periode' || k === 'reference' || k === 'lignes') return esc(e.txt);
        return '<strong class="sk-constat-v' + (e.ton ? ' sk-' + e.ton : '') + '">' + esc(e.txt) + '</strong>';
      });
      return manque ? null : h.charAt(0) === '<' || !h ? h : h.charAt(0).toUpperCase() + h.slice(1);
    }).filter(function (h) { return h; });
    if (!rendues.length) return { items: [], html: htmlVide(x.o) };
    var ton = V.favorable === true ? ' sk-bon' : V.favorable === false ? ' sk-mauvais' : '';
    // flèche selon le sens de l'écart (▲ hausse, ▼ baisse) ; sa couleur, selon qu'il est favorable ou non (ton du bloc)
    var fleche = V.signe ? '<span class="sk-constat-fleche" aria-hidden="true">' + (V.signe > 0 ? '▲' : '▼') + '</span>' : '';
    return { items: [], html: '<div class="sk-constat' + ton + '"' + (cf.couleur ? ' style="--sk-constat:' + cssCouleur(cf.couleur) + '"' : '') + '>'
      + '<p class="sk-constat-tete">' + fleche + rendues[0] + '</p>'
      + (rendues.length > 1 ? '<ul class="sk-constat-liste">' + rendues.slice(1).map(function (h) { return '<li>' + h + '</li>'; }).join('') + '</ul>' : '')
      + '</div>' };
  }
  // valeurs passées à phrases(valeurs, lignes) : { nom: texte } et favorable (true, false ou null)
  function valeursPubliques(V) {
    var o = {}; CONSTAT_TROUS.forEach(function (k) { if (V[k]) o[k] = V[k].txt; });
    o.favorable = V.favorable === undefined ? null : V.favorable; return o;
  }
