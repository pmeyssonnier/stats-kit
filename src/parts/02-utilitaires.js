  // ── Utilitaires ──────────────────────────────────────────────────────────────
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Nombre d'une cellule : nombre tel quel, sinon texte STRICTEMENT numérique ; null si vide ou illisible (« 12abc » → null).
  // Acceptés : « 12 », « -12,5 », « 12.5 », « 1 234,56 » (espaces, y compris insécables), « 1.234,56 » (point des milliers, virgule décimale),
  // « 1,234.56 » (virgule des milliers, point décimal). Ambigu « 1.234 » / « 1,234 » : lu comme décimal (1,234).
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (v == null) return null;
    var s = String(v).replace(/[\s\u00a0\u202f]/g, '');
    if (s === '') return null;
    if (/^[-+]?\d+([.,]\d+)?$/.test(s)) return parseFloat(s.replace(',', '.'));
    if (/^[-+]?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    if (/^[-+]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) return parseFloat(s.replace(/,/g, ''));
    return null;
  }
  // Minimum / maximum d'une liste SANS étaler la liste en arguments (Math.max.apply plante au-delà de ~100 000 valeurs).
  function minListe(l) { var m = Infinity; for (var i = 0; i < l.length; i++) if (l[i] < m) m = l[i]; return m; }
  function maxListe(l) { var m = -Infinity; for (var i = 0; i < l.length; i++) if (l[i] > m) m = l[i]; return m; }
  // Mesures dont les valeurs de sous-groupes s'additionnent TOUJOURS (barres empilées, pyramide, parts du total) : nombre de lignes
  // ou somme, SANS dédoublonnage. Avec `distinct` (une fois par ménage…) ou une mesure « distinct », c'est vrai seulement si chaque
  // clé tombe dans une seule catégorie : vérifié sur les données (agreger → items.doublons), cf. cleUnique().
  function additive(m) { return (!m || !m.type || m.type === 'compte' || m.type === 'somme') && (!m || m.distinct == null); }
  // Clé comptée une seule fois par la mesure : `distinct` d'un compte / d'une somme, la colonne d'une mesure « distinct » ; sinon null.
  function cleUnique(m) {
    if (!m) return null;
    if (m.type === 'distinct') return m.champ;
    return (!m.type || m.type === 'compte' || m.type === 'somme') && m.distinct != null ? m.distinct : null;
  }
  // Couple graphique / mesure (contrôle de la CONFIGURATION). Anneau, barres en %, barres empilées, pyramide, treemap : des PARTS d'un
  // total, des segments mis bout à bout ou des surfaces → mesure additive (une moyenne de 10 et une de 20 ne font pas 30), ou mesure
  // dédoublonnée dont l'additivité est vérifiée au dessin. Aires empilées (avec séries) : mesure additive (couches mises bout à
  // bout, comme au dessin). Sankey : nombre de lignes ou somme, sans dédoublonnage. Barres simples, lignes, aire seule : toute mesure.
  // Histogramme : la hauteur d'une barre est l'effectif (ou la somme) de l'intervalle ; une moyenne par tranche, ce sont des barres.
