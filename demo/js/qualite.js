/* demo/js/qualite.js — contrôle de qualité des données du jeu courant (onglet Tableau).
 *   DemoQualite.analyser(jeu) → { lignes, cellules, problemes: [{ id, gravite, colonne, titre, detail, n, exemples, lignes }] }
 *     gravite : 'erreur' (valeur inutilisable : texte dans une colonne de nombres, date illisible, âge impossible),
 *               'alerte' (à vérifier : doublons, variantes d'écriture, espaces, codes pays inconnus, colonne dérivée non calculée,
 *               valeurs manquantes nombreuses, valeurs extrêmes), 'info' (quelques valeurs manquantes, valeurs sans libellé).
 *     n : nombre de cellules (ou de lignes) concernées ; exemples : 5 valeurs au plus ; lignes : les lignes concernées (objets du jeu).
 *     Contrôles : colonne vide, valeurs manquantes, lignes en double, texte parmi des nombres, dates illisibles, âges impossibles,
 *     valeurs extrêmes (hors de [Q1 − 3 × EI, Q3 + 3 × EI]), espaces en trop, variantes d'écriture d'une même valeur (casse, accents,
 *     espaces), codes ou noms de pays inconnus, colonnes dérivées non calculées, valeurs sans libellé dans le dictionnaire.
 *   DemoQualite.installer(ctx) → { panneau(), filtrer(lignes) } : panneau « 🩺 Qualité des données » (repliable, un bouton
 *     « Voir les lignes » par problème) ; filtrer() réduit le tableau aux lignes du problème choisi.
 * Script CLASSIQUE ; expose window.DemoQualite. Dépend de StatsKit (nombres, échappement), DemoSpec, DemoPays (facultatif).
 */
/* global StatsKit, DemoSpec */
(function (root) {
  'use strict';

  var MAX_EXEMPLES = 5, ORDRE = { erreur: 0, alerte: 1, info: 2 };
  var NOM_AGE = /^(age|âge)(_|$)|(^|_)(age|âge)$/i;
  function vide(v) { return v == null || (typeof v === 'string' && v.trim() === ''); }
  // Nombres lus comme dans les tuiles ; un texte à zéro de tête (« 0470… ») est un code, pas un nombre.
  function nombre(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v === 'string' && /^[-+]?0\d/.test(v.replace(/[\s  ]/g, ''))) return null;
    return root.StatsKit ? root.StatsKit.nombre(v) : null;
  }
  function cle(v) { return String(v).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function pct(n, t) { var p = n / t * 100; return (p < 1 ? p.toLocaleString('fr-BE', { maximumFractionDigits: 1 }) : Math.round(p)) + ' %'; }
  function quantile(tri, q) { var i = (tri.length - 1) * q, b = Math.floor(i); return tri[b] + (tri[Math.min(b + 1, tri.length - 1)] - tri[b]) * (i - b); }
  function exemples(liste) { var r = []; liste.forEach(function (v) { v = String(v); if (r.length < MAX_EXEMPLES && r.indexOf(v) < 0) r.push(v); }); return r; }
  var DATE = /^(\d{4}[-/.]\d{1,2}([-/.]\d{1,2})?([ T].*)?|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{4}[-\s]?[TQS][1-4])$/i;

  function analyser(jeu) {
    var L = jeu.lignes || [], cols = jeu.colonnes || [], out = [], total = L.length;
    var derivees = Object.create(null); (jeu.derivees || []).forEach(function (d) { derivees[d.nom] = d; });
    function ajouter(p) { p.n = p.n != null ? p.n : p.lignes.length; out.push(p); }
    if (!total) return { lignes: 0, cellules: 0, problemes: [] };

    cols.forEach(function (c) {
      var d = derivees[c], vals = [], manq = [];
      L.forEach(function (r) { var v = r[c]; if (vide(v)) manq.push(r); else vals.push([v, r]); });
      // Colonne dérivée : cellules vides alors que la source est remplie (date illisible, nombre hors des tranches, pays inconnu)
      if (d) {
        var nc = manq.filter(function (r) { return !vide(r[d.source]) && (d.calcul !== 'jours' || !vide(r[d.debut])); });
        if (nc.length) {
          ajouter({ id: 'derivee:' + c, gravite: 'alerte', colonne: c, titre: 'Colonne dérivée non calculée',
            detail: nc.length + ' ligne(s) où « ' + d.source + ' » est rempli mais ne donne pas de valeur ('
              + (d.calcul === 'tranches' ? 'nombre illisible ou hors des tranches' : d.calcul === 'pays' || d.calcul === 'sous_continent'
                || d.calcul === 'continent' ? 'pays inconnu' : d.calcul === 'jours' ? 'date illisible, ou avant la date de début « ' + d.debut + ' »'
                : 'date ou période illisible') + ').',
            exemples: exemples(nc.map(function (r) { return r[d.source]; })), lignes: nc });
        }
        return;   // le reste vaut pour la source
      }
      if (!vals.length) { ajouter({ id: 'vide:' + c, gravite: 'alerte', colonne: c, titre: 'Colonne vide',
        detail: 'Aucune valeur sur ' + total.toLocaleString('fr-BE') + ' lignes.', exemples: [], lignes: [], n: total }); return; }
      if (manq.length) {
        ajouter({ id: 'manquant:' + c, gravite: manq.length >= total * 0.05 ? 'alerte' : 'info', colonne: c, titre: 'Valeurs manquantes',
          detail: manq.length.toLocaleString('fr-BE') + ' cellule(s) vide(s), ' + pct(manq.length, total) + ' des lignes.', exemples: [], lignes: manq });
      }
      // Texte parmi des nombres (au moins 80 % de nombres)
      var nums = [], pasNum = [];
      vals.forEach(function (x) { var n = nombre(x[0]); if (n === null) pasNum.push(x); else nums.push([n, x[1]]); });
      var numerique = nums.length >= vals.length * 0.8 && nums.length >= 5;
      if (numerique && pasNum.length) {
        ajouter({ id: 'texte:' + c, gravite: 'erreur', colonne: c, titre: 'Texte dans une colonne de nombres',
          detail: pasNum.length + ' valeur(s) ne sont pas des nombres : ignorées par les sommes et les moyennes.',
            exemples: exemples(pasNum.map(function (x) { return x[0]; })), lignes: pasNum.map(function (x) { return x[1]; }) });
      }
      // Âge impossible
      if (numerique && NOM_AGE.test(c)) {
        var ag = nums.filter(function (x) { return x[0] < 0 || x[0] > 120 || !Number.isInteger(x[0]); });
        if (ag.length) ajouter({ id: 'age:' + c, gravite: 'erreur', colonne: c, titre: 'Âge impossible',
          detail: ag.length + ' âge(s) négatif(s), décimal(aux) ou supérieur(s) à 120 ans.',
            exemples: exemples(ag.map(function (x) { return x[0]; })), lignes: ag.map(function (x) { return x[1]; }) });
      }
      // Valeurs extrêmes : hors de [Q1 − 3 EI, Q3 + 3 EI] (assez de valeurs différentes ; pas les identifiants ni les coordonnées)
      if (numerique && nums.length >= 20 && !/^(lat|lon|lng|latitude|longitude|annee|année|year)$/i.test(c)) {
        var tri = nums.map(function (x) { return x[0]; }).sort(function (a, b) { return a - b; });
        if (new Set(tri).size > 12) {
          var q1 = quantile(tri, 0.25), q3 = quantile(tri, 0.75), ei = q3 - q1, bas = q1 - 3 * ei, haut = q3 + 3 * ei;
          var ext = ei > 0 ? nums.filter(function (x) { return x[0] < bas || x[0] > haut; }) : [];
          if (ext.length && ext.length <= Math.max(2, nums.length * 0.02)) {   // quelques valeurs isolées, pas une distribution à longue traîne
            ext.sort(function (a, b) { return Math.abs(b[0] - (q1 + q3) / 2) - Math.abs(a[0] - (q1 + q3) / 2); });
            ajouter({ id: 'extreme:' + c, gravite: 'alerte', colonne: c, titre: 'Valeurs extrêmes',
              detail: ext.length + ' valeur(s) très éloignée(s) des autres (la moitié des valeurs est entre ' + q1.toLocaleString('fr-BE') + ' et '
                + q3.toLocaleString('fr-BE') + ') : erreur de saisie ou d’unité ?',
              exemples: exemples(ext.map(function (x) { return x[0].toLocaleString('fr-BE'); })), lignes: ext.map(function (x) { return x[1]; }) });
          }
        }
      }
      // Dates illisibles (au moins 80 % de dates ou périodes reconnues)
      var txt = vals.filter(function (x) { return typeof x[0] === 'string'; });
      if (!numerique && txt.length >= 5 && root.DemoSpec) {
        var forme = txt.filter(function (x) { return DATE.test(x[0].trim()); });
        if (forme.length >= vals.length * 0.8) {
          var ill = vals.filter(function (x) { return !(x[0] instanceof Date) && !DemoSpec.partiesDate(typeof x[0] === 'string' ? x[0].trim() : x[0]); });
          if (ill.length) ajouter({ id: 'date:' + c, gravite: 'erreur', colonne: c, titre: 'Dates illisibles',
            detail: ill.length + ' valeur(s) ne sont pas des dates valides (mois 13, 31 avril, texte…).',
              exemples: exemples(ill.map(function (x) { return x[0]; })), lignes: ill.map(function (x) { return x[1]; }) });
        }
      }
      // Espaces en trop (début, fin, doubles)
      var esp = txt.filter(function (x) { return x[0] !== x[0].trim() || /\s{2,}/.test(x[0]); });
      if (esp.length) {
        ajouter({ id: 'espaces:' + c, gravite: 'alerte', colonne: c, titre: 'Espaces en trop',
          detail: esp.length + ' valeur(s) avec des espaces au début, à la fin ou doublés : comptées à part des autres.',
          exemples: exemples(esp.map(function (x) { return '«' + x[0] + '»'; })), lignes: esp.map(function (x) { return x[1]; }) });
      }
      // Variantes d'écriture d'une même valeur (casse, accents, espaces) : « Liège » / « liege »
      if (!numerique) {
        var groupes = new Map();
        vals.forEach(function (x) { var k = cle(x[0]); var g = groupes.get(k); if (!g) groupes.set(k, g = new Map());
          g.set(String(x[0]), (g.get(String(x[0])) || 0) + 1); });
        var multi = Array.from(groupes.values()).filter(function (g) { return g.size > 1; });
        if (multi.length && groupes.size <= Math.max(50, vals.length * 0.5)) {
          var rares = new Set(), ex = [];
          multi.forEach(function (g) {
            var formes = Array.from(g.entries()).sort(function (a, b) { return b[1] - a[1]; });
            formes.slice(1).forEach(function (f) { rares.add(f[0]); });
            if (ex.length < MAX_EXEMPLES) ex.push(formes.map(function (f) { return f[0].trim() === f[0] ? f[0] : '«' + f[0] + '»'; }).join(' / '));
          });
          var lv = vals.filter(function (x) { return rares.has(String(x[0])); }).map(function (x) { return x[1]; });
          ajouter({ id: 'variantes:' + c, gravite: 'alerte', colonne: c, titre: 'Variantes d’écriture',
            detail: multi.length + ' valeur(s) écrite(s) de plusieurs façons (majuscules, accents, espaces) : chaque forme est comptée à part. Lignes : les formes les moins fréquentes.',
            exemples: ex, lignes: lv });
        }
      }
      // Codes ou noms de pays inconnus (colonne reconnue comme pays)
      if (root.DemoPays && !numerique) {
        var genre = root.DemoPays.reconnaitre(vals.map(function (x) { return x[0]; }));
        if (genre) {
          var inc = vals.filter(function (x) { return !root.DemoPays.chercher(x[0], genre); });
          if (inc.length) ajouter({ id: 'pays:' + c, gravite: 'alerte', colonne: c, titre: genre === 'nom' ? 'Pays inconnus' : 'Codes pays inconnus',
            detail: inc.length + ' valeur(s) absente(s) du référentiel des pays (' + (genre === 'nom' ? 'noms' : 'codes ' + genre.toUpperCase())
              + ') : sans sous-continent ni continent.', exemples: exemples(inc.map(function (x) { return x[0]; })),
                lignes: inc.map(function (x) { return x[1]; }) });
        }
      }
      // Valeurs sans libellé alors que la colonne en a dans le dictionnaire
      var E = root.DemoSpec ? DemoSpec.entreeChamp(jeu.champs, c) : null;
      if (E && E.libelles && Object.keys(E.libelles).length) {
        var sans = vals.filter(function (x) { return !Object.prototype.hasOwnProperty.call(E.libelles, String(x[0])); });
        if (sans.length) ajouter({ id: 'libelle:' + c, gravite: 'info', colonne: c, titre: 'Valeurs sans libellé',
          detail: sans.length + ' valeur(s) sans libellé dans le dictionnaire : affichées telles quelles.',
            exemples: exemples(sans.map(function (x) { return x[0]; })), lignes: sans.map(function (x) { return x[1]; }) });
      }
    });

    // Lignes en double (toutes les colonnes de base identiques)
    var base = cols.filter(function (c) { return !derivees[c]; }), vues = new Map(), dbl = [];
    L.forEach(function (r) { var k = JSON.stringify(base.map(function (c) { return r[c] == null ? '' : String(r[c]); }));
      if (vues.has(k)) dbl.push(r); else vues.set(k, r); });
    if (dbl.length) ajouter({ id: 'doublons', gravite: 'alerte', colonne: null, titre: 'Lignes en double',
      detail: dbl.length + ' ligne(s) identique(s) à une ligne précédente, sur toutes les colonnes : comptées deux fois.', exemples: [], lignes: dbl });

    out.sort(function (a, b) { return ORDRE[a.gravite] - ORDRE[b.gravite] || (cols.indexOf(a.colonne) - cols.indexOf(b.colonne)); });
    return { lignes: total, cellules: total * cols.length, problemes: out };
  }

  function resume(q) {
    var n = { erreur: 0, alerte: 0, info: 0 }; q.problemes.forEach(function (p) { n[p.gravite]++; });
    var t = [];
    if (n.erreur) t.push(n.erreur + ' erreur' + (n.erreur > 1 ? 's' : ''));
    if (n.alerte) t.push(n.alerte + ' alerte' + (n.alerte > 1 ? 's' : ''));
    if (n.info) t.push(n.info + ' remarque' + (n.info > 1 ? 's' : ''));
    return { n: n, texte: t.length ? t.join(', ') : 'aucun problème détecté' };
  }

  function installer(ctx) {
    var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;
    var cache = { jeu: null, cle: '', q: null }, filtre = null;   // filtre : { id, titre, lignes: Set }
    var ICONES = { erreur: '⛔', alerte: '⚠️', info: 'ℹ️' };
    function qualite() {
      var j = ctx.courant(), k = j.lignes.length + '|' + JSON.stringify([j.colonnes, j.derivees, j.champs]);
      if (cache.jeu !== j || cache.cle !== k) { cache = { jeu: j, cle: k, q: analyser(j) }; if (filtre && cache.jeu !== j) filtre = null; }
      return cache.q;
    }
    function panneau() {
      var q = qualite(), r = resume(q), b = $('qualite');
      if (filtre && !q.problemes.some(function (p) { return p.id === filtre.id; })) filtre = null;
      $('qualiteTitre').textContent = 'Qualité des données : ' + r.texte;
      b.classList.toggle('q-erreur', r.n.erreur > 0); b.classList.toggle('q-alerte', !r.n.erreur && r.n.alerte > 0);
        b.classList.toggle('q-ok', !r.n.erreur && !r.n.alerte);
      $('qualiteListe').innerHTML = q.problemes.length ? q.problemes.map(function (p) {
        return '<li class="q-' + p.gravite + (filtre && filtre.id === p.id ? ' q-actif' : '') + '"><span class="q-icone" aria-hidden="true">'
          + ICONES[p.gravite] + '</span>'
          + '<div><strong>' + (p.colonne ? '« ' + esc(DemoSpec.nomColonne(ctx.courant().champs, p.colonne)) + ' » — ' : '') + esc(p.titre) + '</strong>'
          + '<span class="sr-only"> (' + p.gravite + ')</span> <span class="q-detail">' + esc(p.detail) + '</span>'
          + (p.exemples.length ? '<span class="q-ex">Ex. : ' + p.exemples.map(function (e) { return '<code>' + esc(e) + '</code>'; }).join(' ')
            + '</span>' : '') + '</div>'
          + (/^vide:/.test(p.id) && ctx.retirerColonnes ? '<button type="button" class="bouton clair q-voir" data-q-retirer="' + esc(p.colonne)
            + '">Retirer la colonne</button>' : '')
          + (p.lignes.length ? '<button type="button" class="bouton clair q-voir" data-q="' + esc(p.id) + '">'
            + (filtre && filtre.id === p.id ? 'Tout afficher' : 'Voir '
              + (p.lignes.length > 1 ? 'les ' + p.lignes.length.toLocaleString('fr-BE') + ' lignes' : 'la ligne')) + '</button>' : '') + '</li>';
      }).join('') : '<li class="q-ok-msg">✓ Aucun problème détecté : valeurs manquantes, doublons, types, dates, valeurs extrêmes, écritures et codes pays contrôlés.</li>';
      $('qualiteFiltre').hidden = !filtre;
      if (filtre) $('qualiteFiltre').innerHTML = '🔎 Lignes concernées par « ' + esc(filtre.titre)
        + ' » uniquement (onglet Qualité). <button type="button" class="lien" data-q-tout>Tout afficher</button>';
    }
    function filtrer(lignes) { return filtre ? lignes.filter(function (r) { return filtre.lignes.has(r); }) : lignes; }
    $('qualiteListe').addEventListener('click', function (e) {
      var rt = e.target.closest('[data-q-retirer]');
      if (rt) { if (ctx.retirerColonnes([rt.dataset.qRetirer])) $('qualite').querySelector('summary').focus(); return; }
      var b = e.target.closest('[data-q]'); if (!b) return;
      var p = qualite().problemes.find(function (x) { return x.id === b.dataset.q; }); if (!p) return;
      filtre = filtre && filtre.id === p.id ? null : { id: p.id, titre: (p.colonne ? p.colonne + ' : ' : '') + p.titre, lignes: new Set(p.lignes) };
      if (filtre && ctx.voirOutil) ctx.voirOutil('donnees');   // les lignes concernées, dans l'onglet Données (bandeau « Tout afficher »)
      ctx.rendu();
      var nb = filtre ? $('qualiteFiltre').querySelector('[data-q-tout]') : $('qualiteListe').querySelector('[data-q="' + CSS.escape(p.id) + '"]');
        if (nb) nb.focus();
    });
    $('qualiteFiltre').addEventListener('click', function (e) {
      if (!e.target.closest('[data-q-tout]')) return;
      filtre = null; if (ctx.voirOutil) ctx.voirOutil('qualite'); ctx.rendu(); $('qualite').querySelector('summary').focus();
    });
    return { panneau: panneau, filtrer: filtrer, analyse: qualite };
  }

  root.DemoQualite = { analyser: analyser, resume: resume, installer: installer };
})(typeof window !== 'undefined' ? window : globalThis);
