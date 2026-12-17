/* demo/js/selecteurs.js — SÉLECTEURS de la démo (barre au-dessus des onglets) et fenêtre « Niveaux » des hiérarchies.
 *   installer(ctx) → { lignesPour(o), actifs(), cle(s), nom(s), resume(s, n), barre(), viderCache(), replier() }
 *     lignesPour : lignes d'une tuile (null : la page) ; cle : colonnes (« continent › pays », clé de horsSelecteurs) ; nom : la même,
 *     avec les noms du dictionnaire du jeu ; barre : redessine la barre ; viderCache : à chaque rendu ;
 *     replier : nœuds de l'arbre refermés (changement de jeu).
 *     ctx (fourni par app.js) : courant(), analyse(), garderConfig(jeu), rendu(), message(txt, genre, action), choisir(jeu).
 *   Valeurs affichées avec les libellés du dictionnaire du jeu (« Belgique » pour « BEL ») ; recherche sur le libellé et sur la valeur ;
 *   ordre du dictionnaire s'il en impose un, sinon ordre alphabétique des libellés.
 * Script CLASSIQUE ; expose window.DemoSelecteurs ; dépend de StatsKit (esc), DemoSpec (dictionnaire).
 */
/* global StatsKit, DemoSpec */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, esc = StatsKit.esc;

  function installer(ctx) {
    // ── Sélecteurs (barre au-dessus des onglets) ─────────────────────────────────
    // Un sélecteur = une colonne + les valeurs retenues (choix multiple ; aucune = toutes) : { champ, valeurs }, ou une HIÉRARCHIE de
    // colonnes (continent › pays, région › province › commune) : { niveaux: [colonnes], chemins: [[continent], [continent, pays]…] },
    // affichée en arbre. Un chemin retient toutes les lignes en dessous de lui (cocher « Europe » = tous ses pays) ; les chemins
    // s'additionnent (Europe + Brésil). Il filtre toute la page (portée par défaut), ou seulement les tuiles choisies (portee
    // 'choix' : les autres ont sa clé — « continent › pays » — dans horsSelecteurs). Le tableau suit toujours tous les sélecteurs.
    var cacheFiltre = {}, MAX_VALEURS = 500, SEP = '\u0001', deplies = {}, aOuvrir = null;   // deplies[i] : nœuds ouverts de l'arbre du sélecteur i
    function niveaux(s) { return s.niveaux || [s.champ]; }
    function cleSel(s) { return niveaux(s).join(' › '); }
    function champs() { return DemoSpec.champsDuJeu(ctx.courant()); }
    function nomSel(s) { var ch = champs(); return niveaux(s).map(function (c) { return DemoSpec.nomColonne(ch, c); }).join(' › '); }
    function libVal(ch, col, v) { return v === '' ? '(vide)' : DemoSpec.libelleValeur(ch, col, v); }
    function cleValeur(v) { return v == null ? '' : String(v); }
    function chemins(s) { return s.niveaux ? (s.chemins || []) : (s.valeurs || []).map(function (v) { return [cleValeur(v)]; }); }
    function fixerChemins(s, l) {
      if (s.niveaux) { s.chemins = l; return; }
      s.valeurs = l.map(function (c) {   // une colonne : la valeur d'origine (nombre gardé en nombre, ex. une année)
        var r = ctx.courant().lignes.find(function (x) { return cleValeur(x[s.champ]) === c[0]; }); return r ? r[s.champ] : c[0];
      });
    }
    function actifs() { return (ctx.courant().selecteurs || []).filter(function (s) { return chemins(s).length; }); }
    function filtrer(lignes, sels) {
      var ens = sels.map(function (s) { return { n: niveaux(s), c: new Set(chemins(s).map(function (c) { return c.join(SEP); })) }; });
      return lignes.filter(function (r) {
        return ens.every(function (x) {   // la ligne passe si l'un des débuts de son chemin (continent, continent + pays…) est retenu
          var k = ''; for (var i = 0; i < x.n.length; i++) { k += (i ? SEP : '') + cleValeur(r[x.n[i]]); if (x.c.has(k)) return true; }
          return false;
        });
      });
    }
    // Lignes d'une tuile (null : la page, tous les sélecteurs) ; mémorisées par combinaison de sélecteurs.
    function lignesPour(o) {
      var hors = (o && o.horsSelecteurs) || [], a = actifs().filter(function (s) { return hors.indexOf(cleSel(s)) < 0; });
      if (!a.length) return ctx.courant().lignes;
      var cle = a.map(cleSel).join(SEP);
      return cacheFiltre[cle] || (cacheFiltre[cle] = filtrer(ctx.courant().lignes, a));
    }
    // Tuile qui lit un AUTRE jeu (t.jeu) : sélecteurs actifs dont ce jeu a toutes les colonnes (hors horsSelecteurs), et ses lignes filtrées.
    function actifsPour(jeu, o) {
      var hors = (o && o.horsSelecteurs) || [];
      return actifs().filter(function (s) { return hors.indexOf(cleSel(s)) < 0 && niveaux(s).every(function (c) { return jeu.colonnes.indexOf(c) >= 0; }); });
    }
    function lignesJeu(jeu, o) {
      var a = actifsPour(jeu, o);
      if (!a.length) return jeu.lignes;
      var cle = '\u0002' + jeu.id + SEP + a.map(cleSel).join(SEP);
      return cacheFiltre[cle] || (cacheFiltre[cle] = filtrer(jeu.lignes, a));
    }
    function resumeValeurs(v, n) { return !v || !v.length ? 'toutes' : v.length <= n ? v.join(', ') : v.slice(0, n - 1).join(', ') + ' + '
      + (v.length - n + 1) + ' autres'; }
    function resumeSel(s, n) { var ch = champs(), nv = niveaux(s);
      return resumeValeurs(chemins(s).map(function (c) { return libVal(ch, nv[c.length - 1], c[c.length - 1]); }), n); }
    // Arbre des valeurs (toutes les lignes) ; n = nombre de lignes une fois appliqués les AUTRES sélecteurs (0 : grisée).
    function trier(a, b) { return a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'fr', { numeric: true }); }
    function arbre(s) {
      var nv = niveaux(s), autres = actifs().filter(function (x) { return x !== s; }),
        base = autres.length ? filtrer(ctx.courant().lignes, autres) : ctx.courant().lignes;
      var racine = { enfants: new Map() }, compter = function (r, plus) {
        var nd = racine; nv.forEach(function (c) {
          var v = cleValeur(r[c]), e = nd.enfants.get(v); if (!e) { e = { v: v, n: 0, enfants: new Map() }; nd.enfants.set(v, e); }
          e.n += plus; nd = e;
        });
      };
      ctx.courant().lignes.forEach(function (r) { compter(r, 0); }); base.forEach(function (r) { compter(r, 1); });
      return racine;
    }
    // Enfants d'un nœud : ordre du dictionnaire (tranches, continents…) s'il y en a un pour ce niveau, sinon alphabétique des libellés.
    function enfantsTries(nd, col) {
      var ch = col ? champs() : null, E = col ? DemoSpec.entreeChamp(ch, col) : null, ordre = E && Array.isArray(E.ordre) ? E.ordre.map(String) : null;
      var lib = function (v) { return col ? DemoSpec.libelleValeur(ch, col, v) : v; };
      return Array.from(nd.enfants.values()).sort(function (a, b) {
        if (ordre) { var ia = ordre.indexOf(a.v), ib = ordre.indexOf(b.v); if (ia !== ib && (ia >= 0 || ib >= 0)) return ia < 0 ? 1 : ib < 0 ? -1 : ia - ib; }
        return a.v === '' ? 1 : b.v === '' ? -1 : trier(lib(a.v), lib(b.v));
      });
    }
    // Liste (arbre) d'un sélecteur : nœuds dépliés seulement ; avec une recherche, les nœuds qui y répondent et leurs parents.
    function htmlListe(s, i, q) {
      var nv = niveaux(s), choisis = new Set(chemins(s).map(function (c) { return c.join(SEP); })), ouverts = deplies[i] || new Set(), html = [],
        nb = 0, ch = champs();
      var sans = function (t) { return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
      var repond = function (nd, prof) {
        return sans(nd.v).indexOf(q) >= 0 || sans(libVal(ch, nv[prof], nd.v)).indexOf(q) >= 0
          || Array.from(nd.enfants.values()).some(function (e) { return repond(e, prof + 1); });
      };
      var noeud = function (nd, chemin, prof, couvert) {
        if (nb >= MAX_VALEURS * 2 || (q && !repond(nd, prof))) return;
        nb++;
        var cle = chemin.join(SEP), sel = choisis.has(cle), coche = sel || couvert, feuille = prof === nv.length - 1;
        var mixte = !coche && Array.from(choisis).some(function (k) { return k.indexOf(cle + SEP) === 0; });
        var ouvert = !feuille && (ouverts.has(cle) || (!!q && Array.from(nd.enfants.values()).some(function (e) { return repond(e, prof + 1); })));
        html.push('<div class="sel-noeud" style="--niv:' + prof + '">'
          + (feuille ? '<span class="sel-pli"></span>' : '<button type="button" class="sel-pli" data-pli="' + esc(cle) + '" aria-expanded="' + ouvert
            + '" aria-label="' + (ouvert ? 'Replier' : 'Déplier') + ' ' + esc(libVal(ch, nv[prof], nd.v)) + '">' + (ouvert ? '▾' : '▸') + '</button>')
          + '<label class="sel-v' + (nd.n ? '' : ' sel-zero') + '"><input type="checkbox" data-v="' + esc(nd.v) + '" data-chemin="'
            + esc(JSON.stringify(chemin)) + '"' + (coche ? ' checked' : '') + (mixte ? ' data-mixte' : '') + '> <span>'
          + esc(libVal(ch, nv[prof], nd.v)) + '</span> <small>' + nd.n.toLocaleString('fr-BE') + '</small></label></div>');
        if (ouvert) enfantsTries(nd, nv[prof + 1]).forEach(function (e) { noeud(e, chemin.concat([e.v]), prof + 1, coche); });
      };
      q = sans(q || '');
      enfantsTries(arbre(s), nv[0]).forEach(function (e) { noeud(e, [e.v], 0, false); });
      return html.join('') || '<p class="sel-rien">Aucune valeur.</p>';
    }
    // Cocher / décocher un nœud. Cocher retient le nœud (et remplace ses descendants retenus). Décocher un nœud couvert par un parent
    // retenu : le parent est remplacé par ses autres enfants, à chaque niveau (Europe moins la France = les autres pays d'Europe).
    function basculer(s, chemin, oui) {
      var l = chemins(s).map(function (c) { return c.join(SEP); }), cle = chemin.join(SEP);
      l = l.filter(function (k) { return k !== cle && k.indexOf(cle + SEP) !== 0; });
      if (oui) l.push(cle);
      else {
        var anc = l.find(function (k) { return cle.indexOf(k + SEP) === 0; });
        if (anc) {
          l = l.filter(function (k) { return k !== anc; });
          var nd = arbre(s), p = anc.split(SEP).length;
          chemin.slice(0, p).forEach(function (v) { nd = nd.enfants.get(v); });
          for (var i = p; i < chemin.length; i++) {   // frères du chemin, du parent retenu jusqu'au nœud décoché
            enfantsTries(nd).forEach(function (e) { if (e.v !== chemin[i]) l.push(chemin.slice(0, i).concat([e.v]).join(SEP)); });
            nd = nd.enfants.get(chemin[i]);
          }
        }
      }
      fixerChemins(s, l.map(function (k) { return k.split(SEP); }));
    }
    // Colonnes proposées : catégories, textes et petites listes de nombres (années…) ; hiérarchies : chaînes de colonnes où chaque
    // valeur d'un niveau n'a qu'un parent (pays → un seul continent), du moins détaillé au plus détaillé ; colonnes « jumelles »
    // (pays / iso3 / capitale : une valeur de l'une = une de l'autre) comptées une fois.
    function colonnesSel() {
      var pris = (ctx.courant().selecteurs || []).map(cleSel);
      return ctx.analyse().filter(function (c) { return pris.indexOf(c.nom) < 0 && c.genre !== 'vide' && c.distincts <= MAX_VALEURS
        && (c.genre !== 'nombre' || c.distincts <= 60); });
    }
    var cacheHier = new WeakMap();
    function hierarchies() {
      var h = hierarchiesBrutes(), canon = function (l) { return l.map(function (c) { return h.jumelle[c] || c; }).join(SEP); };
      var pris = (ctx.courant().selecteurs || []).map(function (s) { return canon(niveaux(s)); });
      return h.chaines.filter(function (c) { return pris.indexOf(canon(c)) < 0; });
    }
    function hierarchiesBrutes() {
      var res;
      if (cacheHier.has(ctx.courant().lignes)) return cacheHier.get(ctx.courant().lignes);
      var cols = ctx.analyse().filter(function (c) { return c.genre !== 'vide' && c.genre !== 'nombre' && c.distincts >= 2 && c.distincts <= MAX_VALEURS; });
      var L = ctx.courant().lignes.length > 50000 ? ctx.courant().lignes.slice(0, 50000) : ctx.courant().lignes;
      var depend = function (enf, par) {   // chaque valeur de « enf » a une seule valeur de « par »
        var m = new Map();
        return L.every(function (r) { var e = cleValeur(r[enf]), p = cleValeur(r[par]), v = m.get(e);
          if (v === undefined) { m.set(e, p); return true; } return v === p; });
      };
      var jumelle = Object.create(null);
      var long = function (c) { var t = 0; L.slice(0, 200).forEach(function (r) { t += cleValeur(r[c.nom]).length; }); return t; };
      cols.forEach(function (a, i) { cols.slice(0, i).forEach(function (b) {
        if (jumelle[a.nom] || jumelle[b.nom] || a.distincts !== b.distincts || !depend(a.nom, b.nom) || !depend(b.nom, a.nom)) return;
        if (long(a) > long(b)) jumelle[b.nom] = a.nom; else jumelle[a.nom] = b.nom;   // garder la plus lisible : « pays » plutôt que « iso3 »
      }); });
      res = { jumelle: jumelle };
      cols = cols.filter(function (c) { return !jumelle[c.nom]; });
      var parent = Object.create(null);
      cols.forEach(function (c) {
        var ps = cols.filter(function (p) { return p.distincts < c.distincts && depend(c.nom, p.nom); });
        if (ps.length) parent[c.nom] = ps.sort(function (a, b) { return b.distincts - a.distincts; })[0].nom;   // le parent le plus proche
      });
      var aEnfant = Object.create(null); Object.keys(parent).forEach(function (c) { aEnfant[parent[c]] = true; });
      res.chaines = cols.filter(function (c) { return parent[c.nom] && !aEnfant[c.nom]; }).map(function (c) {
        var ch = [c.nom]; while (parent[ch[0]]) ch.unshift(parent[ch[0]]); return ch;
      }).sort(function (a, b) { return b.length - a.length; });
      cacheHier.set(ctx.courant().lignes, res);
      return res;
    }
    function barreSelecteurs() {
      var b = $('selecteurs'), sels = ctx.courant().selecteurs || [];
      // état à garder d'un rendu à l'autre : sélecteur ouvert, recherche, défilement de la liste, élément sous le focus
      var ouv = b.querySelector('details[open]'), io = ouv ? ouv.dataset.i : null, rech = ouv ? ouv.querySelector('.sel-cherche').value : '';
      var defil = ouv ? ouv.querySelector('.sel-liste').scrollTop : 0, ae = document.activeElement, foc = null;
      if (ae && b.contains(ae)) foc = ae.dataset.chemin != null ? '[data-chemin="' + CSS.escape(ae.dataset.chemin) + '"]' : ae.dataset.pli != null
        ? '[data-pli="' + CSS.escape(ae.dataset.pli) + '"]'
        : ae.dataset.cible ? '[data-cible="' + ae.dataset.cible + '"]'
        : ae.name ? '[name="' + ae.name + '"][value="' + ae.value + '"]' : ae.id ? '#' + ae.id : ae.matches('summary') ? 'summary' : ae.className
          ? '.' + ae.className.split(' ').join('.') : null;
      if (aOuvrir != null) { io = String(aOuvrir); rech = ''; defil = 0; foc = '.sel-cherche'; aOuvrir = null; }   // sélecteur qu'on vient d'ajouter
      var html = sels.map(function (s, i) {
        var nom = nomSel(s), n = chemins(s).length, choix = s.portee === 'choix', ici = String(i) === io;
        var cibles = function (genre, liste) {
          return liste.map(function (o, k) {
            var dedans = !(o.horsSelecteurs || []).includes(cleSel(s));
            return '<label><input type="checkbox" data-cible="' + genre + ':' + k + '"' + (dedans ? ' checked' : '') + '> '
              + (o.type === 'kpi' ? 'KPI ' : '') + esc(o.titre || o.type) + '</label>';
          }).join('');
        };
        return '<details class="sel' + (n ? ' sel-actif' : '') + (s.niveaux ? ' sel-hier' : '') + '" data-i="' + i + '"' + (ici ? ' open' : '') + '>'
          + '<summary aria-label="Sélecteur ' + esc(nom) + ' : ' + esc(resumeSel(s, 3)) + (choix ? ' (tuiles choisies)' : '')
            + '"><span class="sel-nom">' + esc(nom) + '</span> <span class="sel-val">'
          + esc(n ? resumeSel(s, 2) : 'Toutes') + '</span>'
            + (choix ? ' <span class="sel-portee" title="S’applique aux tuiles choisies">◧</span>' : '') + ' <span aria-hidden="true">▾</span></summary>'
          + '<div class="sel-pop" role="group" aria-label="Valeurs de ' + esc(nom) + '">'
          + '<div class="sel-outils"><input type="search" class="sel-cherche" placeholder="Rechercher…" aria-label="Rechercher une valeur de '
            + esc(nom) + '" value="' + (ici ? esc(rech) : '') + '">'
          + '<button type="button" class="lien sel-effacer" data-sel-effacer' + (n ? '' : ' disabled') + '>Tout effacer</button></div>'
          + '<div class="sel-liste">' + (ici ? htmlListe(s, i, rech) : '') + '</div>'
          + '<fieldset class="sel-portee-choix"><legend>S’applique à</legend>'
          + '<label><input type="radio" name="portee' + i + '" value="page"' + (choix ? '' : ' checked') + '> toute la page</label>'
          + '<label><input type="radio" name="portee' + i + '" value="choix"' + (choix ? ' checked' : '') + '> des tuiles choisies</label>'
          + (choix ? '<div class="sel-cibles">' + cibles('tuile', ctx.courant().tuiles) + '</div>' : '') + '</fieldset>'
          + '<div class="sel-pied"><button type="button" class="lien" data-sel-niveaux>' + (s.niveaux ? '🌳 Niveaux…' : '🌳 En faire une hiérarchie…')
            + '</button>'
          + '<button type="button" class="lien sel-retirer" data-sel-retirer>✕ Retirer le sélecteur</button></div></div></details>';
      }).join('');
      var cols = colonnesSel(), hier = hierarchies();
      html += '<select id="selAjout" class="sel-ajout" aria-label="Ajouter un sélecteur"><option value="">Ajouter un sélecteur…</option><option value="__hier">Créer une hiérarchie…</option>'
        + (hier.length ? '<optgroup label="Hiérarchies">'
          + hier.map(function (h) { return '<option value="' + esc(JSON.stringify(h)) + '">' + esc(h.join(' › ')) + '</option>'; }).join('')
            + '</optgroup>' : '')
        + (cols.length ? '<optgroup label="Colonnes">'
          + cols.map(function (c) { return '<option value="' + esc(c.nom) + '">' + esc(c.nom) + ' (' + c.distincts + ' valeurs)</option>'; })
            .join('') + '</optgroup>' : '') + '</select>';
      b.innerHTML = html;
      marquerMixtes(b);
      var nouv = io != null ? b.querySelector('details[data-i="' + io + '"]') : null;
      if (nouv) nouv.querySelector('.sel-liste').scrollTop = defil;
      if (foc) {   // élément redessiné ; devenu inactif (« Tout effacer ») : focus sur la recherche, pour garder Échap et le clavier
        var el = (nouv || b).querySelector(foc); if (el && el.disabled && nouv) el = nouv.querySelector('.sel-cherche');
        if (el) el.focus();
      }
    }
    function marquerMixtes(el) { el.querySelectorAll('input[data-mixte]').forEach(function (c) { c.indeterminate = true; }); }
    function majListe(d) {   // liste d'un sélecteur ouvert, redessinée (dépliage, recherche) sans toucher au reste de la page
      var i = +d.dataset.i, l = d.querySelector('.sel-liste');
      l.innerHTML = htmlListe(ctx.courant().selecteurs[i], i, d.querySelector('.sel-cherche').value); marquerMixtes(l);
    }
    function selDe(el) { var d = el.closest('details.sel'); return d ? ctx.courant().selecteurs[+d.dataset.i] : null; }
    function apresSel() { ctx.garderConfig(ctx.courant()); ctx.rendu(); }
    $('selecteurs').addEventListener('change', function (e) {
      var el = e.target, s = selDe(el);
      if (el.id === 'selAjout') {
        if (!el.value) return;
        if (el.value === '__hier') { el.value = ''; ouvrirHier(null); return; }
        var nouveau = el.value.charAt(0) === '[' ? { niveaux: JSON.parse(el.value), chemins: [] } : { champ: el.value, valeurs: [] };
        ctx.courant().selecteurs = (ctx.courant().selecteurs || []).concat([nouveau]); ctx.garderConfig(ctx.courant());
        aOuvrir = ctx.courant().selecteurs.length - 1; ctx.rendu();
          majListe($('selecteurs').querySelector('details[data-i="' + (ctx.courant().selecteurs.length - 1) + '"]')); return;
      }
      if (!s) return;
      var nom = cleSel(s);
      if (el.dataset.chemin != null) { basculer(s, JSON.parse(el.dataset.chemin), el.checked); apresSel(); }
      else if (el.name && el.name.indexOf('portee') === 0) {
        if (el.value === 'choix') s.portee = 'choix';
        else { delete s.portee; ctx.courant().tuiles.forEach(function (o) { retirerHors(o, nom); }); }
        apresSel();
      } else if (el.dataset.cible) {
        var p = el.dataset.cible.split(':'), o = ctx.courant().tuiles[+p[1]];
        if (el.checked) retirerHors(o, nom); else o.horsSelecteurs = (o.horsSelecteurs || []).concat([nom]);
        apresSel();
      }
    });
    function retirerHors(o, champ) { if (!o.horsSelecteurs) return; o.horsSelecteurs = o.horsSelecteurs.filter(function (c) { return c !== champ; });
      if (!o.horsSelecteurs.length) delete o.horsSelecteurs; }
    $('selecteurs').addEventListener('input', function (e) { if (e.target.classList.contains('sel-cherche')) majListe(e.target.closest('details')); });
    $('selecteurs').addEventListener('click', function (e) {
      var el = e.target.closest('button'), s = el && selDe(el); if (!s) return;
      if (el.dataset.pli != null) {   // ▸ / ▾ : déplier ou replier un nœud de l'arbre
        var d = el.closest('details'), i = +d.dataset.i, o = deplies[i] || (deplies[i] = new Set()), k = el.dataset.pli;
        if (el.getAttribute('aria-expanded') === 'true') { o.delete(k); Array.from(o)
          .forEach(function (x) { if (x.indexOf(k + SEP) === 0) o.delete(x); }); } else o.add(k);
        majListe(d); var b2 = d.querySelector('[data-pli="' + CSS.escape(k) + '"]'); if (b2) b2.focus();
      } else if (el.hasAttribute('data-sel-niveaux')) ouvrirHier(s);
      else if (el.hasAttribute('data-sel-effacer')) { fixerChemins(s, []); apresSel(); }
      else if (el.hasAttribute('data-sel-retirer')) {
        var i2 = ctx.courant().selecteurs.indexOf(s), jeu = ctx.courant(), nom = cleSel(s);
        ctx.courant().selecteurs.splice(i2, 1); deplies = {}; ctx.courant().tuiles.forEach(function (o2) { retirerHors(o2, nom); }); apresSel();
        ctx.message('Sélecteur « ' + nom + ' » retiré.', 'ok', { libelle: 'Annuler', fn: function () {
          if (ctx.courant() !== jeu) ctx.choisir(jeu); jeu.selecteurs.splice(i2, 0, s); ctx.garderConfig(jeu); ctx.rendu();
            ctx.message('Sélecteur rétabli.', 'ok');
        } });
      }
    });
    // Un seul sélecteur ouvert ; sa liste est dessinée à l'ouverture ; il se ferme au clic ailleurs ou par Échap (focus ctx.rendu à son titre).
    $('selecteurs').addEventListener('toggle', function (e) {
      if (!e.target.open) return;
      $('selecteurs').querySelectorAll('details[open]').forEach(function (d) { if (d !== e.target) d.open = false; });
      if (!e.target.querySelector('.sel-liste').children.length) majListe(e.target);
    }, true);
    document.addEventListener('click',
      function (e) { if (e.target.isConnected && !e.target.closest('#selecteurs, #dlgHier')) $('selecteurs').querySelectorAll('details[open]')
        .forEach(function (d) { d.open = false; }); });
    $('selecteurs').addEventListener('keydown', function (e) {
      var d = e.target.closest('details[open]'); if (e.key !== 'Escape' || !d) return;
      e.preventDefault(); d.open = false; d.querySelector('summary').focus();
    });

    // ── Créer / modifier une hiérarchie (fenêtre « Niveaux ») ────────────────────
    // On choisit les colonnes niveau par niveau, du plus large au plus détaillé (continent › pays) ; ↑ ↓ pour l'ordre, ✕ pour retirer.
    // Aperçu et avertissements : niveau plus détaillé au-dessus d'un plus large ; valeurs rangées sous plusieurs parents (permis :
    // elles apparaissent sous chacun). Modifier garde les choix des niveaux inchangés en tête ; un seul niveau = sélecteur simple.
    var hierEdite = null, hierNiv = [], retourHier = null;
    function colonnesHier() { return ctx.analyse()
      .filter(function (c) { return c.genre !== 'vide' && c.distincts <= MAX_VALEURS && (c.genre !== 'nombre' || c.distincts <= 60); }); }
    function ouvrirHier(s) {
      hierEdite = s || null; hierNiv = s ? niveaux(s).slice() : ['', ''];
      if (s && hierNiv.length < 2) hierNiv.push('');   // sélecteur d'une colonne : on lui propose un niveau en dessous
      $('hierTitre').textContent = s ? 'Niveaux du sélecteur' : 'Créer une hiérarchie'; $('hierOk').textContent = s ? 'Appliquer' : 'Créer';
      retourHier = document.activeElement; dessinerHier(); $('dlgHier').showModal();
      var vide = $('hierNiveaux').querySelector('select:not([data-plein])');
        ($('hierNiveaux').querySelector('select') && (vide || $('hierNiveaux').querySelector('select'))).focus();
    }
    function minNiveaux() { return hierEdite ? 1 : 2; }
    function verifierHier() {
      var nv = hierNiv, info = Object.create(null), avert = [];
      ctx.analyse().forEach(function (c) { info[c.nom] = c; });
      if (nv.some(function (n) { return !n; })) return { ok: false, texte: 'Choisissez une colonne pour chaque niveau (ou retirez-le avec ✕).' };
      if (nv.length < minNiveaux()) return { ok: false, texte: 'Une hiérarchie a au moins deux niveaux.' };
      var cle = nv.join(' › ');
      if ((ctx.courant().selecteurs || []).some(function (s) { return s !== hierEdite && cleSel(s) === cle; })) return { ok: false,
        texte: 'Ce sélecteur existe déjà.' };
      var L = ctx.courant().lignes.length > 50000 ? ctx.courant().lignes.slice(0, 50000) : ctx.courant().lignes;
      for (var k = 1; k < nv.length; k++) {
        if (info[nv[k]].distincts < info[nv[k - 1]].distincts) avert.push('« ' + nv[k] + ' » (' + info[nv[k]].distincts
          + ' valeurs) est moins détaillé que « ' + nv[k - 1] + ' » (' + info[nv[k - 1]].distincts + ') : à mettre au-dessus ?');
        var m = new Map(), multi = new Set();
        L.forEach(function (r) {   // parent = chemin complet au-dessus (continent + niveau…), pas seulement le niveau juste au-dessus
          var e = cleValeur(r[nv[k]]), p = nv.slice(0, k).map(function (c) { return cleValeur(r[c]); }).join(SEP), v = m.get(e);
          if (v === undefined) m.set(e, p); else if (v !== p) multi.add(e);
        });
        if (multi.size) avert.push(multi.size + ' valeur' + (multi.size > 1 ? 's' : '') + ' de « ' + nv[k] + ' » (ex. '
          + Array.from(multi).slice(0, 2).join(', ') + ') sous plusieurs « ' + nv[k - 1] + ' » : elles apparaîtront sous chacun.');
      }
      return { ok: true, texte: 'Aperçu : ' + nv.map(function (n) { return n + ' (' + info[n].distincts + ')'; }).join(' › '), avert: avert };
    }
    function dessinerHier() {
      var cols = colonnesHier(), n = hierNiv.length;
      $('hierNiveaux').innerHTML = hierNiv.map(function (v, k) {
        return '<li class="hier-niv"><label><span class="hier-num">Niveau ' + (k + 1) + '</span><select data-k="' + k + '"'
          + (v ? ' data-plein' : '') + ' aria-label="Colonne du niveau ' + (k + 1) + '"><option value="">— colonne —</option>'
          + cols.map(function (c) { return '<option value="' + esc(c.nom) + '"' + (c.nom === v ? ' selected' : '')
            + (c.nom !== v && hierNiv.indexOf(c.nom) >= 0 ? ' disabled' : '') + '>' + esc(c.nom) + ' (' + c.distincts + ')</option>'; }).join('')
              + '</select></label>'
          + '<button type="button" class="hier-b" data-haut="' + k + '" aria-label="Monter le niveau ' + (k + 1) + '"' + (k ? '' : ' disabled') + '>↑</button>'
          + '<button type="button" class="hier-b" data-bas="' + k + '" aria-label="Descendre le niveau ' + (k + 1) + '"'
            + (k < n - 1 ? '' : ' disabled') + '>↓</button>'
          + '<button type="button" class="hier-b" data-suppr="' + k + '" aria-label="Retirer le niveau ' + (k + 1) + '"'
            + (n > minNiveaux() ? '' : ' disabled') + '>✕</button></li>';
      }).join('');
      $('hierPlus').disabled = n >= 5;
      var sugg = hierEdite ? [] : hierarchies();
      $('hierSugg').innerHTML = sugg.length ? 'Détectées dans les données : '
        + sugg.map(function (h) { return '<button type="button" class="puce" data-sugg="' + esc(JSON.stringify(h)) + '">' + esc(h.join(' › '))
          + '</button>'; }).join(' ') : '';
      $('hierSugg').hidden = !sugg.length;
      var v = verifierHier();
      $('hierEtat').innerHTML = esc(v.texte)
        + (v.avert && v.avert.length ? '<ul class="hier-avert">' + v.avert.map(function (a) { return '<li>⚠ ' + esc(a) + '</li>'; }).join('') + '</ul>' : '');
      $('hierEtat').classList.toggle('erreur', !v.ok); $('hierOk').disabled = !v.ok;
    }
    function focusHier(sel) { var el = $('dlgHier').querySelector(sel); if (el && !el.disabled) el.focus(); }
    $('hierNiveaux').addEventListener('change',
      function (e) { var k = +e.target.dataset.k; hierNiv[k] = e.target.value; dessinerHier(); focusHier('select[data-k="' + k + '"]'); });
    $('dlgHier').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var d = b.dataset, k, t;
      if (d.haut != null || d.bas != null) {
        k = +(d.haut != null ? d.haut : d.bas); var j = d.haut != null ? k - 1 : k + 1;
        t = hierNiv[k]; hierNiv[k] = hierNiv[j]; hierNiv[j] = t; dessinerHier(); focusHier('select[data-k="' + j + '"]');
      } else if (d.suppr != null) { hierNiv.splice(+d.suppr, 1); dessinerHier(); focusHier('select[data-k="' + Math.max(0, +d.suppr - 1) + '"]'); }
      else if (d.sugg) { hierNiv = JSON.parse(d.sugg); dessinerHier(); focusHier('#hierOk'); }
      else if (b.id === 'hierPlus') { hierNiv.push(''); dessinerHier(); focusHier('select[data-k="' + (hierNiv.length - 1) + '"]'); }
      else if (b.id === 'hierTrier') {   // du moins au plus détaillé (nombre de valeurs), colonnes vides à la fin
        var nb = {}; ctx.analyse().forEach(function (c) { nb[c.nom] = c.distincts; });
        hierNiv.sort(function (a, c) { return (a ? nb[a] : 1e9) - (c ? nb[c] : 1e9); }); dessinerHier(); focusHier('#hierTrier');
      } else if (b.id === 'hierOk') { e.preventDefault(); appliquerHier(); }
    });
    function appliquerHier() {
      if (!verifierHier().ok) return;
      var nv = hierNiv.slice(), s = hierEdite, i;
      if (s) {
        var ancien = niveaux(s), vieux = cleSel(s), k = 0;
        while (k < nv.length && k < ancien.length && nv[k] === ancien[k]) k++;
        var garde = chemins(s).filter(function (c) { return c.length <= k; });   // choix des niveaux restés en tête
        delete s.champ; delete s.valeurs; delete s.niveaux; delete s.chemins;
        if (nv.length === 1) { s.champ = nv[0]; fixerChemins(s, garde); } else { s.niveaux = nv; s.chemins = garde; }
        var cle = cleSel(s);
        ctx.courant().tuiles.forEach(function (o) { if (o.horsSelecteurs) o.horsSelecteurs = o.horsSelecteurs.map(function (h) { return h === vieux
          ? cle : h; }); });
        i = ctx.courant().selecteurs.indexOf(s); deplies[i] = new Set(); aOuvrir = i;
      } else {
        ctx.courant().selecteurs = (ctx.courant().selecteurs || []).concat([{ niveaux: nv, chemins: [] }]); i = ctx.courant().selecteurs.length - 1;
          aOuvrir = i;
      }
      $('dlgHier').close('oui'); ctx.garderConfig(ctx.courant()); ctx.rendu();
      majListe($('selecteurs').querySelector('details[data-i="' + i + '"]'));
      ctx.message((s ? 'Niveaux modifiés : « ' : 'Hiérarchie créée : « ') + nv.join(' › ') + ' ».', 'ok');
    }
    $('dlgHier').addEventListener('close', function () {
      if ($('dlgHier').returnValue === 'oui') return;
      if (retourHier && retourHier.isConnected) retourHier.focus();
    });


    return {
      lignesPour: lignesPour, lignesJeu: lignesJeu, actifsPour: actifsPour, actifs: actifs, cle: cleSel, nom: nomSel, resume: resumeSel, barre: barreSelecteurs,
      viderCache: function () { cacheFiltre = {}; }, replier: function () { deplies = {}; },
      // Tous les sélecteurs vidés (ils restent, sans choix) : toutes les lignes (ex. « Afficher toutes les lignes » après un import filtré)
      toutAfficher: function () { (ctx.courant().selecteurs || []).forEach(function (s) { fixerChemins(s, []); }); cacheFiltre = {}; apresSel(); },
    };
  }

  root.DemoSelecteurs = { installer: installer };
})(window);
