  // ── Alternative textuelle des graphiques dessinés en image ─────────────────────
  // Un SVG role="img" n'expose que son nom (« Diagramme de flux », « Carte proportionnelle ») : ses éléments, même nommés, restent
  // muets pour un lecteur d'écran. Juste après lui, une liste masquée à l'écran (.sk-sr) reprend le texte de chaque infobulle
  // (« Belgique : 130 (59 %) », « Belgique → Hommes : 60 »), soit ce qu'un survol montre ; au plus ALT_MAX éléments. Sans objet :
  // SVG cliquables (role="group" : chaque élément est un bouton nommé), anneau (sa légende donne les valeurs), jauge (valeur dans
  // son nom).
  var ALT_MAX = 100;
  function alternatives(racine, C) {
    // .sk-sr-fixe : résumé écrit par le dessin lui-même (matrice), gardé
    [].forEach.call(racine.querySelectorAll('.sk-sr:not(.sk-sr-fixe)'), function (x) { x.remove(); });
    [].forEach.call(racine.querySelectorAll('svg[role="img"]'), function (svg) {
      if (svg.closest('.sk-donut, .sk-jauge')) return;
      var vus = new Set(), l = [];
      [].forEach.call(svg.querySelectorAll('[data-sk-tip]'), function (e) {
        var t = e.getAttribute('data-sk-tip').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).join(' ; ');
        if (t && !vus.has(t)) { vus.add(t); l.push(t); }
      });
      if (!l.length) return;
      svg.insertAdjacentHTML('afterend', '<div class="sk-sr"><p>' + esc(C.T('altDonnees', { nom: svg.getAttribute('aria-label') || '' })) + '</p><ul>'
        + l.slice(0, ALT_MAX).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('')
        + (l.length > ALT_MAX ? '<li>' + esc(C.T('altPlus', { n: l.length - ALT_MAX })) + '</li>' : '') + '</ul></div>');
    });
  }

