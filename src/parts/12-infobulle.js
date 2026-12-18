  // ── Infobulle (souris : près du pointeur ; toucher : lue 4 s ; focus clavier) ─
  var bulle = null, minuteur = 0, zones = [], ecoute = false;
  function laBulle() {
    if (!bulle) {
      bulle = doc.createElement('div');
      bulle.id = 'skTip'; bulle.setAttribute('role', 'status'); bulle.setAttribute('aria-live', 'polite');
      doc.documentElement.appendChild(bulle);   // hors d'un <body> éventuellement zoomé : positions = celles du pointeur
    }
    return bulle;
  }
  // Porteur d'une infobulle : data-sk-tip (texte écrit), ou data-sk-tipf (texte calculé au survol par la fonction skTipf de son SVG :
  // matrice de nuages, des milliers de points sans texte dans la page).
  function porteur(cible) {
    if (!cible || !cible.closest || cible.closest('button')) return null;
    var p = cible.closest('[data-sk-tip], [data-sk-tipf]');
    return p && zones.some(function (z) { return z.isConnected && z.contains(p); }) && texteBulle(p) ? p : null;
  }
  function texteBulle(p) {
    if (p.hasAttribute('data-sk-tip')) return p.getAttribute('data-sk-tip');
    var s = p.closest('svg'); return s && typeof s.skTipf === 'function' ? s.skTipf(p) : '';
  }
  function montrer(texte, x, y, annoncer) {
    var b = laBulle();
    b.setAttribute('aria-hidden', annoncer ? 'false' : 'true');   // survol de souris : pas d'annonce à chaque mouvement
    b.textContent = texte; b.classList.add('sk-montre');
    var r = b.getBoundingClientRect(), m = 8, gx = x + 14, gy = y + 18;
    if (gx + r.width > root.innerWidth - m) gx = Math.max(m, x - r.width - 14);
    if (gy + r.height > root.innerHeight - m) gy = Math.max(m, y - r.height - 14);
    b.style.left = Math.round(gx) + 'px'; b.style.top = Math.round(gy) + 'px';
  }
  function cacher() { clearTimeout(minuteur); if (bulle) bulle.classList.remove('sk-montre'); }
  function ecouter() {
    if (ecoute || !doc) return;
    ecoute = true;
    doc.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var p = porteur(e.target);
      if (p) montrer(texteBulle(p), e.clientX, e.clientY, false); else cacher();
    }, { passive: true });
    doc.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse') return;   // doigt / stylet : pas de survol → lecture au toucher
      var p = porteur(e.target);
      if (!p) { cacher(); return; }
      montrer(texteBulle(p), e.clientX, e.clientY, true);
      clearTimeout(minuteur); minuteur = setTimeout(cacher, 4000);
    });
    doc.addEventListener('focusin', function (e) {
      var p = porteur(e.target);
      if (!p) return;   // un focus ailleurs (ex. celui qui suit un toucher) ne referme pas la bulle qu'on vient d'ouvrir
      var r = p.getBoundingClientRect(); montrer(texteBulle(p), r.left + Math.min(r.width, 40), r.top, true);
    });
    ['scroll', 'resize'].forEach(function (ev) { root.addEventListener(ev, cacher, { passive: true }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') cacher(); });
  }
  var infobulle = {
    attacher: function (conteneur) {
      conteneur = elem(conteneur); if (!conteneur) return;
      zones = zones.filter(function (z) { return z.isConnected; });
      if (zones.indexOf(conteneur) < 0) zones.push(conteneur);
      ecouter();
    },
    detacher: function (conteneur) { conteneur = elem(conteneur); zones = zones.filter(function (z) { return z !== conteneur; }); },
    cacher: cacher,
  };

