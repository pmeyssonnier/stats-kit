  // ── Tuiles d'indicateurs ─────────────────────────────────────────────────────
  // defs : [{ libelle, mesure: { type, champ, … }, decimales?, suffixe?, couleur?, info?, infobulle?, sousTexte?, tendance? }]
  //   info : texte fixe au survol ; infobulle : mesures calculées sur toutes les lignes (comme celle d'un bloc), ajoutées dessous.
  function indicateurs(el, lignes, defs, options) {
    el = elem(el); if (!el) return;
    var C = contexte(options);
    el.classList.add('sk-kpis');
    el.innerHTML = (defs || []).map(function (d) {
      var L = Array.isArray(d.lignes) ? d.lignes : lignes;   // lignes propres à l'indicateur (ex. filtre d'un sélecteur)
      var n = calculer(L, d.mesure), m = d.mesure || {};
      var dec = d.decimales != null ? d.decimales : (m.type === 'moyenne' || m.type === 'mediane' ? 1 : 0);
      var txt = n == null ? '—' : (typeof d.format === 'function' ? d.format(n) : C.fmtDec(n, dec) + (d.suffixe || ''));
      var info = [d.info, d.infobulle ? lignesInfo(L, d.infobulle, C) : ''].filter(Boolean).join('\n');
      return '<div class="sk-kpi"' + (d.couleur ? ' style="--sk-kpi:' + esc(d.couleur) + '"' : '') + (info ? attrTip(info) : '') + '>'
        + '<div class="sk-kpi-val">' + esc(txt) + '</div><div class="sk-kpi-lbl">' + esc(d.libelle) + '</div>'
        + htmlSousTexte(d, n, L) + (d.tendance ? htmlTendance(d.tendance, L, d.mesure, d.couleur, C) : '') + '</div>';
    }).join('');
    infobulle.attacher(el);
  }

