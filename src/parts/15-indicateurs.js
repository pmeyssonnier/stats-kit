  // ── Tuiles d'indicateurs ─────────────────────────────────────────────────────
  // defs : [{ libelle, mesure: { type, champ, … }, decimales?, suffixe?, couleur?, info?, infobulle?, sousTexte?, tendance?, positionLibelle?,
  //   chiffreEnCouleur?, comparer?, objectif? }] (comparer, objectif : comme pour une tuile « kpi », voir comparaisonKpi)
  // options.positionLibelle : 'dessus' | 'dessous' (défaut) pour tous les indicateurs ; options.chiffreEnCouleur : chiffres en couleur.
  //   info : texte fixe au survol ; infobulle : mesures calculées sur toutes les lignes (comme celle d'un bloc), ajoutées dessous.
  function indicateurs(el, lignes, defs, options) {
    el = elem(el); if (!el) return;
    defs = couleursSures(defs); options = couleursSures(options);   // couleurs illisibles retirées
    var C = contexte(options);
    el.classList.add('sk-kpis');
    el.innerHTML = (defs || []).map(function (d) {
      var Lt = Array.isArray(d.lignes) ? d.lignes : lignes;   // lignes propres à l'indicateur (ex. filtre d'un sélecteur)
      var per = periodeKpi(d.comparer, Lt), L = per ? per.lignes : Lt;   // comparer.periode : le chiffre de la période courante
      var n = calculer(L, d.mesure), m = d.mesure || {};
      var dec = d.decimales != null ? d.decimales : (m.type === 'moyenne' || m.type === 'mediane' ? 1 : 0);
      var fmt = function (v) { return typeof d.format === 'function' ? d.format(v) : C.fmtDec(v, dec) + (d.suffixe || ''); };
      var txt = n == null ? '—' : fmt(n), it = { valeur: n };
      var cmp = comparaisonKpi(it, d, per, fmt, C);
      var info = [d.info, d.infobulle ? lignesInfo(L, d.infobulle, C) : '', it.infoRef].filter(Boolean).join('\n');
      // libellé au-dessus ou en dessous du chiffre (défaut : dessous) : positionLibelle de l'indicateur, sinon des options
      var dessus = (d.positionLibelle || (options || {}).positionLibelle) === 'dessus', lbl = '<div class="sk-kpi-lbl">' + esc(d.libelle) + '</div>';
      var enCouleur = d.chiffreEnCouleur != null ? d.chiffreEnCouleur : (options || {}).chiffreEnCouleur;
      return '<div class="sk-kpi"' + (enCouleur ? ' data-sk-chiffre="couleur"' : '') + (d.couleur ? ' style="--sk-kpi:' + cssCouleur(d.couleur) + '"' : '') + (info ? attrTip(info) : '') + '>'
        + (dessus ? lbl : '') + '<div class="sk-kpi-val">' + esc(txt) + '</div>' + (dessus ? '' : lbl)
        + htmlSousTexte(d, n, L) + cmp + (d.tendance ? htmlTendance(d.tendance, Lt, d.mesure, d.couleur, C) : '') + '</div>';
    }).join('');
    infobulle.attacher(el);
    if (!el.__skTendance) {   // mini-barres (tendance.forme 'barres') : délégation, posée une fois par conteneur
      el.__skTendance = true;
      el.addEventListener('click', activerTendance); el.addEventListener('keydown', activerTendance);
    }
  }

