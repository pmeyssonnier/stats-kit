  // ── Utilitaires ──────────────────────────────────────────────────────────────
  // Couleur de la configuration : seulement une forme CSS simple (#hex, nom, rgb() / hsl()… sans « ; » ni « : », var(--nom),
  // var(--nom, couleur simple)). Tout autre texte est refusé : « red; background-image: url(…) » ajouterait ses propres
  // déclarations dans un attribut style (esc() n'échappe que & < > " '), « url(…) » dans fill / stroke ferait charger une adresse.
  var COULEUR_SIMPLE = '#[0-9a-f]{3,8}|(?!(?:inherit|initial|unset|revert)\\b)[a-z]+|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\\([\\w\\s.,%+/-]*\\)';
  var COULEUR_CSS = new RegExp('^(?:' + COULEUR_SIMPLE + '|var\\(--[\\w-]+(?:\\s*,\\s*(?:' + COULEUR_SIMPLE + '))?\\s*\\))$', 'i');
  function couleurSure(c) { return typeof c === 'string' && COULEUR_CSS.test(c.trim()); }
  // Au moment d'écrire une couleur (attribut style, fill, stroke, dégradé) : la couleur si elle est sûre, sinon un gris neutre.
  // Filet de sécurité : bloc() et indicateurs() ont déjà retiré les couleurs illisibles de la configuration (couleursSures), mais
  // dessiner() reçoit des items déjà calculés, avec leurs propres couleurs.
  function cssCouleur(c) { return couleurSure(c) ? esc(c.trim()) : '#999'; }
  // Configuration sans ses couleurs illisibles (couleur, couleurLigne, couleurNegative, entrées de couleurs { clé: couleur },
  // palette [couleurs]), à toute profondeur (dimension, niveaux, séries, seuils, mesures, détail…) : la couleur par défaut ou celle
  // de la palette les remplace. Copie seulement si quelque chose est retiré (sinon le même objet). Fond de carte et textes : non lus.
  var CLES_COULEUR = { couleur: 1, couleurLigne: 1, couleurNegative: 1 }, SANS_COULEURS = { fond: 1, geo: 1, textes: 1, lignes: 1 };
  function couleursSures(x, prof) {
    prof = prof || 0;
    if (!x || typeof x !== 'object' || prof > 16) return x;   // garde contre une configuration cyclique
    if (Array.isArray(x)) {
      var t = null;
      x.forEach(function (v, i) { var n = couleursSures(v, prof + 1); if (n !== v) { t = t || x.slice(); t[i] = n; } });
      return t || x;
    }
    var proto = Object.getPrototypeOf(x);
    if (proto !== Object.prototype && proto !== null) return x;   // Date, Map, élément… : pas une configuration
    var r = x, copie = function () { if (r === x) r = Object.assign({}, x); };
    Object.keys(x).forEach(function (k) {
      var v = x[k], n;
      if (SANS_COULEURS[k] || typeof v === 'function') return;
      if (CLES_COULEUR[k]) { if (v != null && !couleurSure(v)) { copie(); delete r[k]; } return; }
      if (k === 'couleurs' && v && typeof v === 'object' && !Array.isArray(v)) {
        var bad = Object.keys(v).filter(function (c) { return v[c] != null && !couleurSure(v[c]); });
        if (bad.length) { n = Object.assign(Object.create(Object.getPrototypeOf(v)), v); bad.forEach(function (c) { delete n[c]; }); copie(); r[k] = n; }
        return;
      }
      if (k === 'palette' && Array.isArray(v)) {
        n = v.filter(couleurSure);
        if (n.length !== v.length) { copie(); if (n.length) r[k] = n; else delete r[k]; }
        return;
      }
      n = couleursSures(v, prof + 1);
      if (n !== v) { copie(); r[k] = n; }
    });
    return r;
  }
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
