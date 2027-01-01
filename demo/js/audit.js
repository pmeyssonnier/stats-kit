/* demo/js/audit.js — AUDIT DU TABLEAU DE BORD de la démo : bouton « Vérifier » de l'onglet Graphiques → panneau des points à
 * corriger, à revoir et des conseils (liste de contrôle d'un bon tableau de bord), recalculé à chaque changement (tuile modifiée,
 * sélecteur, filtre croisé) tant qu'il est ouvert. Chaque point renvoie à sa tuile (« Voir », « Modifier ») ou à son réglage.
 *   controler(e) → [{ niveau: 'corriger' | 'revoir' | 'conseil', code, k?, titre?, texte, action? }] : fonction PURE (sans page),
 *     e = { tuiles, rendus: [{ lignes, total, erreur, vide, couleurs, barres, lignesTable }] (par position ; null : non dessinée),
 *     source (celle du jeu), lignesJeu, aujourdhui (Date) }. Codes : erreur, vide, titre, kpiBas, doublon, couleurs, trop,
 *     kpiNombre, titreLong, barres, table, source, date, ancien. Seuils : SEUILS.
 *   installer(ctx) → { maj() } : maj() à appeler après chaque rendu de la grille et chaque filtre croisé (ne fait rien panneau fermé).
 *   ctx (app.js) : courant(), apis(), modules.form, deplacerTuile(de, vers), voirSource(), message().
 * Script CLASSIQUE ; expose window.DemoAudit ; dépend de StatsKit (esc) et DemoSpec (lignesDe).
 */
/* global StatsKit, DemoSpec */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var SEUILS = { graphiques: 10, kpis: 6, couleurs: 8, barres: 15, lignesTable: 50, titre: 60, moisAnciens: 18 };
  // types dont chaque élément a sa couleur (parts d'un tout) ; barres d'une seule couleur (sans série) : leur nombre
  var PARTS = ['donut', 'treemap'], BARRES = ['barres', 'barres100'];

  function nomDe(t) { return (t.titre && String(t.titre).trim()) || (StatsKit.types[t.type] || {}).libelle || t.type; }
  function chiffre(t) { return t.type === 'kpi' && !t.dimension && !t.mesures; }
  // Empreinte d'une tuile sans sa présentation (titre, largeur, couleur…) : deux tuiles de même empreinte montrent la même chose
  var PRESENTATION = { titre: 1, sousTitre: 1, large: 1, couleur: 1, largeurLibelles: 1, hauteur: 1, palette: 1 };
  function empreinte(v, racine) {
    if (Array.isArray(v)) return '[' + v.map(function (x) { return empreinte(x); }).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).filter(function (c) { return !(racine && PRESENTATION[c]) && v[c] !== undefined; }).sort()
        .map(function (c) { return JSON.stringify(c) + ':' + empreinte(v[c]); }).join(',') + '}';
    }
    return JSON.stringify(v);
  }

  // Fin de la période d'une valeur de date (2025 → 31/12/2025, '2025-03' → 31/03/2025, '2025-03-14' → ce jour) ; illisible → null
  function finPeriode(v) {
    var m;
    if (v instanceof Date) return isNaN(v) ? null : { d: v, precision: 'jour' };
    if (typeof v === 'number' && Math.floor(v) === v && v >= 1900 && v <= 2200) return { d: new Date(v, 11, 31), precision: 'an' };
    var s = String(v == null ? '' : v).trim();
    if ((m = /^(\d{4})$/.exec(s))) return { d: new Date(+m[1], 11, 31), precision: 'an' };
    if ((m = /^(\d{4})-(\d{2})$/.exec(s)) && +m[2] >= 1 && +m[2] <= 12) return { d: new Date(+m[1], +m[2], 0), precision: 'mois' };
    if ((m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(s))) return { d: new Date(+m[1], +m[2] - 1, +m[3]), precision: 'jour' };
    return null;
  }
  function texteFin(f) {
    if (f.precision === 'an') return String(f.d.getFullYear());
    return f.d.toLocaleDateString('fr-BE', f.precision === 'mois' ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long', year: 'numeric' });
  }
  // Date la plus récente des données : date fixe du jeu, ou plus grande valeur lisible de sa colonne ({ champ })
  function derniereDate(source, lignes) {
    var d = source && source.date;
    if (d == null || d === false || d === '') return null;
    if (typeof d !== 'object' || d instanceof Date) return finPeriode(d);
    var best = null;
    (lignes || []).forEach(function (r) { var f = finPeriode(r[d.champ]); if (f && (!best || f.d > best.d)) best = f; });
    return best;
  }

  function controler(e) {
    var tuiles = e.tuiles || [], rendus = e.rendus || [], out = [], vus = {};
    var add = function (niveau, code, texte, k, action) {
      var c = { niveau: niveau, code: code, texte: texte }; if (k != null) { c.k = k; c.titre = nomDe(tuiles[k]); }
      if (action) c.action = action; out.push(c);
    };
    var premierGraphique = -1, nG = 0, nK = 0;
    tuiles.forEach(function (t, k) {
      var r = rendus[k], nom = '« ' + nomDe(t) + ' »';
      if (chiffre(t)) nK++; else { nG++; if (premierGraphique < 0) premierGraphique = k; }
      if (r && r.erreur) add('corriger', 'erreur', nom + ' ne s’affiche pas : ' + r.erreur, k);
      else if (r && r.vide) {
        add('revoir', 'vide', r.total > 0 && r.lignes < r.total
          ? nom + ' est vide avec les filtres actuels (sélecteurs ou filtre croisé) : aucune ligne ne correspond.'
          : nom + ' n’affiche aucune valeur, même sans filtre : vérifier son filtre « ne garder que » ou sa mesure.', k);
      }
      if (!t.titre || !String(t.titre).trim()) add('revoir', 'titre', 'Une tuile (' + ((StatsKit.types[t.type] || {}).libelle || t.type)
        + ', position ' + (k + 1) + ') n’a pas de titre : le lecteur ne sait pas ce qu’elle montre.', k);
      else if (String(t.titre).trim().length > SEUILS.titre) {
        add('conseil', 'titreLong', 'Le titre ' + nom + ' fait ' + String(t.titre).trim().length + ' caractères : un titre court (moins de '
          + SEUILS.titre + ') se lit d’un coup d’œil ; le détail peut aller dans le sous-titre.', k);
      }
      if (chiffre(t) && premierGraphique >= 0) {
        add('revoir', 'kpiBas', 'L’indicateur ' + nom + ' est placé après des graphiques : les chiffres clés se lisent en premier, en haut.',
          k, { code: 'monter', libelle: 'Placer en haut', vers: premierGraphique });
      }
      var emp = empreinte(t, true);
      if (Object.prototype.hasOwnProperty.call(vus, emp)) {
        add('revoir', 'doublon', nom + ' montre les mêmes données que « ' + nomDe(tuiles[vus[emp]]) + ' » (même type, même mesure, mêmes filtres).', k);
      } else vus[emp] = k;
      if (!r || r.erreur || r.vide) return;
      if (r.couleurs > SEUILS.couleurs) {
        add('revoir', 'couleurs', nom + ' utilise ' + r.couleurs + ' couleurs : au-delà de ' + SEUILS.couleurs
          + ', elles ne se distinguent plus. Garder les principales (« top N » + « Autres ») ou filtrer.', k);
      }
      if (r.barres > SEUILS.barres) {
        add('conseil', 'barres', nom + ' compte ' + r.barres + ' barres : un « top 10 » (avec « Autres ») se lit plus vite.', k);
      }
      if (r.lignesTable > SEUILS.lignesTable) {
        add('conseil', 'table', nom + ' compte ' + r.lignesTable + ' lignes : limiter (« top N »), trier, ou montrer l’essentiel dans un graphique.', k);
      }
    });
    if (nG > SEUILS.graphiques) {
      add('revoir', 'trop', nG + ' tuiles en plus des chiffres clés : au-delà de 8 à 10 graphiques, le lecteur se perd. Garder ceux qui répondent à la question '
        + 'du tableau de bord ; les autres peuvent devenir le détail au clic d’une tuile.');
    }
    if (nK > SEUILS.kpis) add('conseil', 'kpiNombre', nK + ' indicateurs (KPI) : 4 à 6 chiffres clés suffisent ; les autres se lisent mieux dans une table.');
    var s = e.source || {}, txt = typeof s.texte === 'string' && s.texte.trim();
    var sansDate = s.date == null || s.date === false || s.date === '';
    if (!txt) {
      add('conseil', 'source', 'Le jeu n’indique pas sa source' + (sansDate ? ' ni la date de ses données' : '')
        + ' : le lecteur ne sait pas d’où viennent les chiffres.', null, { code: 'source', libelle: 'Source et date' });
    } else if (sansDate) {
      add('conseil', 'date', 'Le jeu n’indique pas la date de ses données : une date (fixe ou « dernière période » d’une colonne) dit si elles sont à jour.',
        null, { code: 'source', libelle: 'Source et date' });
    }
    var fin = derniereDate(s, e.lignesJeu), auj = e.aujourdhui instanceof Date ? e.aujourdhui : new Date();
    if (fin) {
      var mois = (auj.getFullYear() - fin.d.getFullYear()) * 12 + auj.getMonth() - fin.d.getMonth();
      if (mois > SEUILS.moisAnciens) {
        add('conseil', 'ancien', 'Les données s’arrêtent en ' + texteFin(fin) + ' (il y a ' + (mois >= 24 ? Math.floor(mois / 12) + ' ans' : mois + ' mois')
          + ') : vérifier qu’il n’en existe pas de plus récentes.', null, { code: 'source', libelle: 'Source et date' });
      }
    }
    var ordre = { corriger: 0, revoir: 1, conseil: 2 };
    return out.map(function (c, i) { return { c: c, i: i }; })
      .sort(function (a, b) { return ordre[a.c.niveau] - ordre[b.c.niveau] || a.i - b.i; }).map(function (x) { return x.c; });
  }

  // ── Panneau de la page ──
  var NIVEAUX = [
    { id: 'corriger', titre: 'À corriger', icone: '⛔' },
    { id: 'revoir', titre: 'À revoir', icone: '⚠️' },
    { id: 'conseil', titre: 'Conseils', icone: '💡' },
  ];
  function pluriel(n, un, plus) { return n + ' ' + (n > 1 ? plus : un); }

  function installer(ctx) {
    var esc = StatsKit.esc, panneau = $('audit'), btn = $('btnAudit'), dernier = [];
    // Ce que la page affiche de chaque tuile : erreur, vide, nombre de couleurs, de barres (classement), de lignes de table
    function mesurer() {
      var jeu = ctx.courant(), apis = ctx.apis();
      return jeu.tuiles.map(function (t, k) {
        var carte = document.querySelector('#grille .carte[data-k="' + k + '"]'); if (!carte) return null;
        var bloc = carte.querySelector(':scope > .bloc'), horsDetail = function (el) { return !el.closest('.sk-detail'); };
        var err = [].filter.call(bloc.querySelectorAll('p.erreur, .sk-erreur'), horsDetail)[0];
        if (err) return { erreur: err.textContent.trim() };
        var a = apis[k]; if (!a || !a.api) return null;
        var total = DemoSpec.lignesDe(t, a.src.lignes).length;
        var vide = !a.lignes.length || [].some.call(bloc.querySelectorAll('.sk-vide'), horsDetail);
        var leg = [].filter.call(bloc.querySelectorAll('.sk-legende > span, .sk-legende > .sk-serie'), horsDetail).length;
        var items = (a.api.items || []).length, type = a.conf.type, series = a.conf.series && a.conf.series.champ, dim = a.conf.dimension;
        return { lignes: a.lignes.length, total: total, vide: vide,
          couleurs: Math.max(leg, PARTS.indexOf(type) >= 0 ? items : 0),
          // barres dans un ordre naturel (mois, tranches, ordre imposé) : leur nombre est celui de la période, pas un classement à couper
          barres: BARRES.indexOf(type) >= 0 && !series && !(dim && (dim.ordre || dim.tranches)) ? items : 0,
          lignesTable: type === 'table' ? [].filter.call(bloc.querySelectorAll('table tbody tr'), horsDetail).length : 0 };
      });
    }
    function dessiner() {
      var jeu = ctx.courant();
      dernier = controler({ tuiles: jeu.tuiles, rendus: mesurer(), source: jeu.source, lignesJeu: jeu.lignes, aujourdhui: new Date() });
      var n = {}; NIVEAUX.forEach(function (v) { n[v.id] = dernier.filter(function (c) { return c.niveau === v.id; }).length; });
      var res = n.corriger + n.revoir === 0
        ? '✓ Aucun point à corriger ni à revoir' + (n.conseil ? ' — ' + pluriel(n.conseil, 'conseil', 'conseils') + '.' : '.')
        : [n.corriger && pluriel(n.corriger, 'point à corriger', 'points à corriger'), n.revoir && pluriel(n.revoir, 'point à revoir', 'points à revoir'),
          n.conseil && pluriel(n.conseil, 'conseil', 'conseils')].filter(Boolean).join(', ') + '.';
      $('auditResume').textContent = res;
      $('auditResume').className = 'audit-resume' + (n.corriger ? ' a-corriger' : n.revoir ? ' a-revoir' : ' ok');
      var i = 0;
      $('auditListe').innerHTML = NIVEAUX.filter(function (v) { return n[v.id]; }).map(function (v) {
        return '<h3 class="audit-niveau audit-' + v.id + '"><span aria-hidden="true">' + v.icone + '</span> ' + v.titre + ' (' + n[v.id] + ')</h3><ul>'
          + dernier.filter(function (c) { return c.niveau === v.id; }).map(function (c) {
            var j = dernier.indexOf(c), b = [];
            if (c.k != null) {
              b.push('<button type="button" class="bouton clair petit" data-audit-voir="' + j + '">Voir</button>');
              b.push('<button type="button" class="bouton clair petit" data-audit-modifier="' + j + '">Modifier</button>');
            }
            if (c.action) b.push('<button type="button" class="bouton clair petit" data-audit-action="' + j + '">' + esc(c.action.libelle) + '</button>');
            i++;
            return '<li data-code="' + c.code + '"><span class="audit-texte">' + esc(c.texte) + '</span>'
              + (b.length ? ' <span class="audit-actions">' + b.join('') + '</span>' : '') + '</li>';
          }).join('') + '</ul>';
      }).join('');
      return i;
    }
    function maj() { if (!panneau.hidden) dessiner(); }
    function ouvrir(oui) {
      panneau.hidden = !oui; btn.setAttribute('aria-expanded', String(oui)); btn.classList.toggle('actif', oui);
      if (oui) { dessiner(); panneau.focus({ preventScroll: true }); panneau.scrollIntoView({ block: 'nearest' }); }
    }
    function voir(k) {
      var carte = document.querySelector('#grille .carte[data-k="' + k + '"]'); if (!carte) return;
      carte.scrollIntoView({ behavior: 'smooth', block: 'center' });
      carte.classList.remove('signalee'); void carte.offsetWidth; carte.classList.add('signalee');
      setTimeout(function () { carte.classList.remove('signalee'); }, 2400);
      var b = carte.querySelector('[data-menu-tuile]'); if (b) b.focus({ preventScroll: true });
    }
    btn.addEventListener('click', function () { ouvrir(panneau.hidden); });
    $('auditFermer').addEventListener('click', function () { ouvrir(false); btn.focus(); });
    panneau.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); ouvrir(false); btn.focus(); } });
    $('auditListe').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var c = dernier[+(b.dataset.auditVoir || b.dataset.auditModifier || b.dataset.auditAction)]; if (!c) return;
      var form = ctx.modules.form;
      if (b.dataset.auditVoir != null) voir(c.k);
      else if (b.dataset.auditModifier != null) form.ouvrir(form.genreDe(ctx.courant().tuiles[c.k]), c.k);
      else if (c.action.code === 'monter') ctx.deplacerTuile(c.k, c.action.vers);
      else if (c.action.code === 'source') ctx.voirSource();
    });
    return { maj: maj, ouvrir: ouvrir };
  }

  root.DemoAudit = { controler: controler, installer: installer, SEUILS: SEUILS };
})(typeof window !== 'undefined' ? window : this);
