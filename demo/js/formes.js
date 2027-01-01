/* demo/js/formes.js — FORMES du formulaire de la démo : ce qui est propre à chaque type de graphique dans la fenêtre « Ajouter /
 * Modifier » (libellés des champs Dimension et Série, colonnes lues et écrites, niveaux, messages d'un formulaire incomplet, clés
 * propres retirées au changement de type). Le reste du formulaire (réglages communs, mesure, détail, JSON) est dans formulaire.js.
 *   creer(h) → { forme(type), libelle(x, e, defaut), colonnesDe(tuile), dimPour(champ, top), CLES_COLONNES, CLES_REGLAGES }
 *     h (fourni par formulaire.js) : $(id), src() (jeu dont la tuile lit les données), ana() (ses colonnes analysées),
 *     lireGroupe(t, type, groupe) (réglages de la table des champs), lireIndics(boite), libelleAuto(mesure).
 *     forme(type) : l'entrée de la table pour ce type (description plus bas) ; colonnesDe : tuile → { dim, serie, detail, dim2 }.
 * Script CLASSIQUE ; expose window.DemoFormes ; dépend de DemoSpec (dictionnaire du jeu), DemoAuto (tranches d'une colonne numérique).
 */
/* global DemoSpec, DemoAuto */
(function (root) {
  'use strict';

  function creer(h) {
    var $ = h.$, src = h.src, ana = h.ana, lireGroupe = h.lireGroupe, lireIndics = h.lireIndics, libelleAuto = h.libelleAuto;
    var COULEURS = ['#1a237e', '#c2185b', '#00897b', '#f9a825', '#6a1b9a', '#2e7d32'];
    // Valeurs d'une série (les plus fréquentes, rangées selon l'ordre du dictionnaire du jeu) : libellé et couleur écrits dans la tuile
    // seulement s'ils ne sont pas réglés dans « Libellés et couleurs » (sinon la tuile les figerait, ex. « M » au lieu de « Hommes »).
    function valeursSerie(champ, max) {
      var n = Object.create(null); src().lignes.forEach(function (r) { var v = r[champ]; if (v !== '' && v != null) n[v] = (n[v] || 0) + 1; });
      var E = DemoSpec.entreeChamp(DemoSpec.champsDuJeu(src()), champ) || {}, lib = E.libelles || {}, cou = E.couleurs || {};
      var ordre = Array.isArray(E.ordre) ? E.ordre.map(String) : [];
      var garde = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; }).slice(0, max);
      var rang = function (v) { var i = ordre.indexOf(v); return i < 0 ? ordre.length + garde.indexOf(v) : i; };
      var o = Object.create(null);
      garde.slice().sort(function (a, b) { return rang(a) - rang(b); }).forEach(function (v, k) {
        var x = {};
        if (!Object.prototype.hasOwnProperty.call(lib, v)) x.libelle = v;
        if (!Object.prototype.hasOwnProperty.call(cou, v)) x.couleur = COULEURS[k % COULEURS.length];
        o[v] = x;
      });
      return o;
    }
    // valeurs d'une colonne dans l'ordre de leur première apparition (comptes d'un compte de résultat, scénarios)
    function valeursColonne(champ) {
      var vu = Object.create(null), l = [];
      src().lignes.forEach(function (r) { var v = r[champ]; if (v !== '' && v != null && !vu[v]) { vu[v] = true; l.push(String(v)); } });
      return l;
    }
    function toutesSeries(champ) {
      var series = { champ: champ, valeurs: valeursSerie(champ, Infinity) };
      if (src().lignes.some(function (r) { return r[champ] == null || r[champ] === ''; })) series.autres = { libelle: 'Non renseigné' };
      return series;
    }
    function dimPour(champ, top) {
      var c = ana().find(function (x) { return x.nom === champ; }) || {}, d = { champ: champ };
      if (c.genre === 'nombre') d.classes = DemoAuto.classesNombre(c.min, c.max);
      else if (c.distincts > top) { d.top = top; d.autres = 'Autres'; }
      return d;
    }
    // ── Formes : ce qui est propre à chaque type (dimension, série, niveaux, colonnes, mesure) ──────────────────────────────
    // Une entrée par type du formulaire :
    //   dim, serie : libellés des champs « Dimension » et « Série » (texte, ou fonction de l'état e = { parLigne, points, serie }) ;
    //   lire(t, v) : champs propres → tuile t ; v = { dim, serie, det, mes, titre (saisi) }, que lire peut changer (pas de détail, mesure
    //     imposée) ; renvoie le message d'un formulaire incomplet ;
    //   apres(t, v) : après la mesure (titre de la jauge, mesures de la table) ; renvoie un message s'il y a lieu ;
    //   ecrire(t) : tuile → { dim, serie, detail, dim2 } : colonnes à montrer dans ces champs (défaut : dimension, séries, détail) ;
    //   points : un point par ligne (nuage) : ni mesure, ni détail, ni apparence ; sansDim : pas de champ « Dimension » (jauge) ;
    //   niveauDetail : le champ « Détail » est un niveau du graphique (Sankey), pas un détail au clic ;
    //   colonnes / reglages : clés propres au type, colonnes { champ } (gardées à la modification si la colonne ne change pas) ou
    //     valeurs simples (celles du formulaire) ; les clés des autres types sont retirées de la tuile.
    function autreQue(nom, v) { return v.serie && v.serie === v.dim ? nom + ' : la série doit être une autre colonne que la dimension (« ' + v.dim
      + ' »).' : ''; }
    function sansTitre(v) { return !v.titre; }
    function axes(extra) {   // axe horizontal : toutes les valeurs (pas de « top N »), triées ; série = une courbe / couche par valeur
      return { dim: 'Axe horizontal',
        lire: function (t, v) {
          t.dimension = dimPour(v.dim, 1000); t.large = true;
          if (v.serie) t.series = t.type === 'combine' ? toutesSeries(v.serie) : { champ: v.serie, valeurs: valeursSerie(v.serie, 8) };
          return extra ? extra(t, v) : '';
        } };
    }
    // Catégories : une valeur par catégorie (top N) ; serie : 'toutes' (toutes ses valeurs) ou N (les N plus fréquentes), requise ou non.
    function categories(top, serie, requise) {
      return { lire: function (t, v) {
        t.dimension = dimPour(v.dim, top);
        if (!serie) return '';
        if (!v.serie) return requise ? 'Ce type de tuile demande une série (colonne qui partage chaque barre, ex. sexe).' : '';
        t.series = serie === 'toutes' ? toutesSeries(v.serie) : { champ: v.serie, valeurs: valeursSerie(v.serie, serie) };
        return '';
      } };
    }
    function croise(nom) {   // tableau croisé (coloré ou non) : dimension en lignes, « Colonnes » en colonnes
      return { dim: 'Lignes', serie: 'Colonnes', colonnes: ['colonnes'],
        lire: function (t, v) {
          if (!v.serie) return nom + ' : choisissez la colonne des colonnes (champ « Colonnes »).';
          if (v.serie === v.dim) return nom + ' : les lignes et les colonnes doivent être deux colonnes différentes.';
          t.dimension = dimPour(v.dim, 20); t.colonnes = dimPour(v.serie, 24); t.large = true;
          if (sansTitre(v)) t.titre = v.dim + ' × ' + v.serie;
          return '';
        },
        ecrire: function (t) { return { dim: (t.dimension || {}).champ, serie: (t.colonnes || {}).champ, detail: detailDeTuile(t) }; } };
    }
    // colonne choisie (fX…) et son titre (fXLib…) : { champ, libelle? } ; titre vide = nom de la colonne
    function axe(id) { var o = { champ: $(id).value }, l = $(id + 'Lib').value.trim(); if (l) o.libelle = l; return o; }
    var FORMES = {
      nuage: { points: true, colonnes: ['x', 'y'],   // un point par ligne : deux colonnes numériques ; la dimension colore les points
        dim: function (e) { return e.serie ? 'Catégorie (infobulle)' : 'Couleur des points'; },
        lire: function (t, v) {
          var x = $('fX').value, y = $('fY').value;
          if (!x || !y) return 'Nuage : choisissez deux colonnes numériques (axes x et y).';
          t.x = axe('fX'); t.y = axe('fY'); if (sansTitre(v)) t.titre = y + ' selon ' + x;
          if (v.dim) t.dimension = { champ: v.dim };
          // série : couleur et légende (cliquable) des points ; la dimension reste dans l'infobulle
          var pb = autreQue('Nuage', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          return '';
        } },
      matrice: { points: true, reglages: ['variables'],   // un nuage par paire de colonnes cochées, histogramme sur la diagonale
        dim: function (e) { return e.serie ? 'Catégorie (infobulle)' : 'Couleur des points'; },
        lire: function (t, v) {
          var vars = [].map.call(document.querySelectorAll('#fVars input:checked'), function (c) { return { champ: c.value }; });
          if (vars.length < 2 || vars.length > 6) return 'Matrice : cochez de 2 à 6 colonnes numériques.';
          t.variables = vars; t.large = true;
          if (sansTitre(v)) t.titre = vars.map(function (c) { return c.champ; }).join(' × ');
          if (v.dim) t.dimension = { champ: v.dim };
          var pb = autreQue('Matrice', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          return '';
        } },
      // radar : axes = valeurs de la dimension (12 au plus) ou colonnes numériques cochées (3 à 12) ; série = un polygone par valeur
      radar: { reglages: ['variables'],
        dim: 'Axes (une valeur par axe)', serie: 'Polygones (un par valeur)',
        lire: function (t, v) {
          if ($('fRAxes').value === 'colonnes') {
            var vars = [].map.call(document.querySelectorAll('#fVars input:checked'), function (c) { return { champ: c.value }; });
            if (vars.length < 3 || vars.length > 12) return 'Radar : cochez de 3 à 12 colonnes numériques (une par axe).';
            t.variables = vars;
            if (sansTitre(v)) t.titre = vars.map(function (c) { return c.champ; }).join(' · ');
            // mesure de chaque colonne : moyenne (défaut), médiane, somme, minimum ou maximum — sans colonne (chaque axe a la sienne)
            var mt = v.mes;
            if (mt === 'part') return 'Radar en colonnes : choisissez la moyenne, la médiane, la somme, le minimum ou le maximum de chaque colonne.';
            if (['moyenne', 'mediane', 'somme', 'min', 'max'].indexOf(mt) >= 0) t.mesure = { type: mt };   // « Nombre de lignes » : moyenne
            v.mes = 'compte';
          } else {
            t.dimension = dimPour(v.dim, 12);
            if (t.dimension.top) t.dimension.top = 11;   // plus de 12 valeurs : 11 axes + « Autres » (12 axes au plus)
            var pb = autreQue('Radar', v); if (pb) return pb;
          }
          if (v.serie) t.series = { champ: v.serie, valeurs: valeursSerie(v.serie, 6) };
          lireGroupe(t, t.type, 'radar');   // minimum, maximum de l'échelle
          if (t.max != null && t.max <= (t.min != null ? t.min : 0)) return 'Radar : le maximum doit être plus grand que le minimum (0 par défaut).';
          return '';
        } },
      // compte de résultat : une ligne par compte (dimension) + un total ; la période et le scénario dans leurs champs ; charges,
      // sous-totaux, ratios et onglets : dans le JSON (lignes, etats). Une tuile modifiée garde ses lignes.
      resultat: { dim: 'Postes (colonne des comptes)', reglages: ['compte', 'periode', 'cumul'], colonnes: ['scenario'],
        lire: function (t, v) {
          if (!v.dim) return 'Compte de résultat : choisissez la colonne des comptes (« Postes »).';
          var per = $('fRPeriode').value; if (!per) return 'Compte de résultat : choisissez la colonne des mois (« 2025-03 », dates).';
          if (v.mes !== 'somme') return 'Compte de résultat : choisissez la « Somme » d’une colonne de montants.';
          t.compte = v.dim; t.periode = per; t.large = true;
          if (!$('fRCumul').checked) t.cumul = false;
          var sc = $('fRScenario').value;
          if (sc) {
            var vals = valeursColonne(sc), trouve = function (re, sauf) { return vals.find(function (x) { return re.test(x) && x !== sauf; }); };
            var reel = $('fRReel').value.trim() || trouve(/r[ée]el|actual|^ac$/i) || vals[0];
            var bud = $('fRBudget').value.trim() || trouve(/budget|plan|pr[ée]vu|^pl$|objectif/i, reel) || vals.find(function (x) { return x !== reel; });
            if (!reel) return 'Compte de résultat : la colonne du scénario est vide.';
            t.scenario = { champ: sc, reel: reel }; if (bud != null) t.scenario.budget = bud;
          }
          var comptes = valeursColonne(v.dim).slice(0, 60);
          t.lignes = comptes.map(function (c) { return { compte: c }; }).concat(comptes.length ? [{ libelle: 'Total', somme: comptes, total: true }] : []);
          if (sansTitre(v)) t.titre = 'Compte de résultat';
          return '';
        },
        ecrire: function (t) { return { dim: t.compte, serie: '', detail: detailDeTuile(t) }; } },
      // graphe de connaissances : une ligne = une relation ; source (champ Dimension), cible, relation et types des nœuds (facultatifs)
      // dans leurs champs ; couleurs des types, centre, limite de nœuds : dans le JSON (gardés à la modification)
      graphe: { dim: 'Source (colonne des entités de départ)', reglages: ['source', 'cible', 'relation', 'typeSource', 'typeCible'],
        lire: function (t, v) {
          var ci = $('fGCible').value;
          if (!v.dim || !ci) return 'Graphe : choisissez la colonne de la source (« Source ») et celle de la cible.';
          if (ci === v.dim) return 'Graphe : la source et la cible sont deux colonnes différentes.';
          if (v.mes !== 'compte' && v.mes !== 'somme') return 'Graphe : l’épaisseur des flèches est un nombre de lignes ou une « Somme ».';
          t.source = v.dim; t.cible = ci; t.large = true;
          [['fGRelation', 'relation'], ['fGTypeS', 'typeSource'], ['fGTypeC', 'typeCible']].forEach(function (x) { if ($(x[0]).value) t[x[1]] = $(x[0]).value; });
          if (sansTitre(v)) t.titre = 'Graphe : ' + v.dim + ' → ' + ci;
          return '';
        },
        ecrire: function (t) { return { dim: typeof t.source === 'string' ? t.source : (t.source || {}).champ, serie: '', detail: detailDeTuile(t) }; } },
      bulles: { colonnes: ['x', 'y', 'taille'], reglages: ['regrouper'],
        // surface = une 3ᵉ colonne (une bulle par ligne) ou la mesure (une bulle par catégorie de la dimension)
        dim: function (e) { return e.parLigne ? (e.serie ? 'Catégorie (infobulle)' : 'Couleur des bulles') : 'Une bulle par'; },
        lire: function (t, v) {
          var x = $('fX').value, y = $('fY').value, ta = $('fTaille').value;
          if (!x || !y) return 'Bulles : choisissez deux colonnes numériques (axes x et y).';
          t.x = axe('fX'); t.y = axe('fY'); if (sansTitre(v)) t.titre = y + ' selon ' + x;
          if (ta) { t.taille = axe('fTaille'); if (v.dim) t.dimension = { champ: v.dim }; v.det = ''; v.mes = 'compte'; }
          else {   // une bulle par catégorie : taille = la mesure, nommée par libelleTaille
            t.regrouper = true; t.dimension = dimPour(v.dim, 30);
            var lt = $('fTailleLib').value.trim(); if (lt) t.libelleTaille = lt;
          }
          // série : couleur et légende (cliquable) ; regroupées, une bulle par catégorie ET par valeur de la série
          var pb = autreQue('Bulles', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          return '';
        } },
      gantt: { dim: 'Une rangée par (tâche)', colonnes: ['debut', 'fin', 'avancement'], reglages: ['aujourdhui'],
        // une rangée par valeur de la dimension (la tâche), une barre par ligne de début à fin
        lire: function (t, v) {
          var de = $('fDebut').value, fi = $('fFin').value;
          if (!de || !fi) return 'Gantt : choisissez les colonnes de début et de fin (dates : « 2026-12-09 », « 09/12/2026 »…).';
          t.dimension = { champ: v.dim }; t.debut = { champ: de }; t.fin = { champ: fi }; t.large = true;
          lireGroupe(t, t.type, 'gantt');   // avancement, trait « aujourd'hui »
          var pb = autreQue('Gantt', v); if (pb) return pb;
          if (v.serie) t.series = toutesSeries(v.serie);
          if (sansTitre(v)) t.titre = 'Planning par ' + v.dim;
          v.mes = 'compte';
          return '';
        } },
      carte: { colonnes: ['lat', 'lon'], reglages: ['fond', 'cleFond', 'cadrage'],
        // zones reliées par une propriété du fond, ou points placés par latitude / longitude
        dim: function (e) { return e.points ? 'Un point par' : 'Codes des zones'; },
        lire: function (t, v) {
          var cf = $('fCleFond').value;
          t.fond = $('fFond').value; t.large = true;
          if (cf) { t.cleFond = cf; t.dimension = { champ: v.dim }; }
          else {
            if (!$('fLat').value || !$('fLon').value) return 'Carte en points : choisissez les colonnes de latitude et de longitude.';
            t.lat = { champ: $('fLat').value }; t.lon = { champ: $('fLon').value }; t.dimension = { champ: v.dim };
          }
          lireGroupe(t, t.type, 'carte');   // cadrage
          return '';
        } },
      jauge: { sansDim: true,   // une valeur : la mesure sur toutes les lignes, entre un minimum et un maximum
        lire: function (t) {
          lireGroupe(t, t.type, 'jauge');   // min, max, objectif, seuils
          if (t.max != null && t.max <= (t.min != null ? t.min : 0)) return 'Jauge : le maximum doit être plus grand que le minimum (0 par défaut).';
          delete t.titre;   // titre par défaut : la mesure (après)
          return '';
        },
        apres: function (t, v) {   // titre : celui saisi ou la mesure, en 2ᵉ position du JSON
          t.mesure = t.mesure || { type: 'compte' };
          var titre = v.titre || libelleAuto(t.mesure), reste = {}, mt = t.mesure.type;
          // maximum calculé : la même mesure que la valeur (somme → somme du potentiel, moyenne → moyenne…), une somme sinon
          if (t.max && typeof t.max === 'object') t.max.type = ['somme', 'moyenne', 'mediane', 'min', 'max'].indexOf(mt) >= 0 ? mt : 'somme';
          Object.keys(t).forEach(function (k) { if (k !== 'type' && k !== 'titre') reste[k] = t[k]; delete t[k]; });
          Object.assign(t, { type: 'jauge', titre: titre }, reste);
          return '';
        } },
      // constat : phrases d'après les données ; classement (fCDim) et comparaison dans la table des champs (groupe 'constat')
      constat: { sansDim: true, reglages: ['sujet', 'phrases', 'comparer'],
        lire: function (t, v) { lireGroupe(t, t.type, 'constat'); t.titre = v.titre || 'À retenir'; v.det = ''; return ''; },
        ecrire: function () { return { dim: '', serie: '', detail: '' }; } },
      table: { dim: 'Une ligne par',   // une ligne par valeur de la dimension (et de la 2ᵉ), une colonne par mesure
        lire: function (t, v) {
          var d2 = $('fDim2').value;
          if (d2 && d2 === v.dim) return 'Table : la 2ᵉ dimension doit être une autre colonne que la 1ʳᵉ (« ' + v.dim + ' »).';
          if (d2) t.niveaux = [dimPour(v.dim, 200), dimPour(d2, 200)]; else t.dimension = dimPour(v.dim, 200);
          if (d2 && sansTitre(v)) t.titre = v.dim + ' × ' + d2;
          return '';
        },
        apres: function (t) {   // autres mesures : une colonne chacune ; la 1ʳᵉ est celle des champs principaux (avec décimales, suffixe, format)
          var autres = lireIndics('fAutres'); if (autres.erreur) return autres.erreur;
          if (autres.length) {
            var m0 = t.mesure || { type: 'compte' }, premier = { libelle: libelleAuto(m0), mesure: m0 };
            ['decimales', 'suffixe', 'format'].forEach(function (c) { if (t[c] != null) { premier[c] = t[c]; delete t[c]; } });
            delete t.mesure; t.mesures = [premier].concat(autres);
          }
          return '';
        },
        ecrire: function (t) {
          var niv = t.niveaux || [];
          return { dim: niv.length ? (niv[0] || {}).champ : (t.dimension || {}).champ, dim2: niv[1] ? niv[1].champ : '',
            serie: t.series ? t.series.champ : '', detail: detailDeTuile(t) };
        } },
      heatmap: croise('Heatmap'),
      croise: croise('Tableau croisé'),
      lignes: axes(),
      aires: axes(function (t, v) {
        if (t.series && v.mes !== 'compte'
          && v.mes !== 'somme') return 'Aires empilées : les couches s’additionnent — choisissez « Nombre de lignes » ou « Somme », ou retirez la série.';
        return '';
      }),
      combine: axes(function (t) {
        var mL = $('fMesureL').value, cL = $('fChampL').value;
        if (mL !== 'compte' && !cL) return 'Barres + ligne : la mesure de la ligne porte sur une colonne, choisissez-la.';
        t.mesureLigne = mL === 'compte' ? { type: 'compte' } : { type: mL, champ: cL };
        lireGroupe(t, t.type, 'ligne');   // noms des barres et de la ligne (légende)
        return '';
      }),
      histogramme: {   // distribution d'une colonne numérique : intervalles automatiques (StatsKit), série = empilement
        lire: function (t, v) {
          var cn = ana().find(function (c) { return c.nom === v.dim; }) || {};
          if (cn.genre !== 'nombre') return 'Histogramme : choisissez une colonne numérique (âge, montant…) comme dimension ; pour des catégories, choisissez « Barres ».';
          t.dimension = { champ: v.dim }; if (sansTitre(v)) t.titre = v.dim + ' (distribution)';
          if (v.serie) t.series = { champ: v.serie, valeurs: valeursSerie(v.serie, 6) };
          return '';
        } },
      sankey: { niveauDetail: true,   // niveaux : dimension → série → détail
        lire: function (t, v) {
          var niv = [v.dim, v.serie, v.det].filter(Boolean).filter(function (c, k, a) { return a.indexOf(c) === k; });
          if (niv.length < 2) return 'Sankey : choisissez au moins deux colonnes différentes (dimension, série ou détail).';
          t.niveaux = niv.map(function (c) { return dimPour(c, 8); }); t.large = true;
          v.det = '';   // le détail est le 3ᵉ niveau, pas un détail au clic
          return '';
        },
        ecrire: function (t) { var niv = t.niveaux || [];
          return { dim: (niv[0] || {}).champ, serie: (niv[1] || {}).champ || '', detail: (niv[2] || {}).champ || '' }; } },
      barres: categories(12, 'toutes'),
      'barres-empilees': categories(12, 'toutes', true),
      barres100: categories(12, 'toutes'),   // barres en % : chaque barre se partage entre les valeurs de la série
      'barres-empilees100': categories(12, 6, true),
      pyramide: categories(12, 2, true),
      donut: categories(12),
      treemap: categories(15),
    };
    function detailDeTuile(t) { return t.detail && t.detail.dimension ? t.detail.dimension.champ : ''; }
    // Colonnes à montrer dans Dimension, Série, Détail (et 2ᵉ dimension) pour une tuile : selon son type.
    function colonnesDe(t) { var F = forme(t.type);
      return F.ecrire ? F.ecrire(t) : { dim: (t.dimension || {}).champ, serie: t.series ? t.series.champ : '', detail: detailDeTuile(t) }; }
    function forme(type) { return Object.prototype.hasOwnProperty.call(FORMES, type) ? FORMES[type] : categories(12); }
    function libelle(x, e, defaut) { return typeof x === 'function' ? x(e) : x || defaut; }
    // Clés propres à un type (union de toutes les formes) : retirées d'une tuile dont le nouveau type ne les écrit pas.
    var CLES_COLONNES = [], CLES_REGLAGES = [];
    Object.keys(FORMES).forEach(function (k) {
      (FORMES[k].colonnes || []).forEach(function (c) { if (CLES_COLONNES.indexOf(c) < 0) CLES_COLONNES.push(c); });
      (FORMES[k].reglages || []).forEach(function (c) { if (CLES_REGLAGES.indexOf(c) < 0) CLES_REGLAGES.push(c); });
    });

    return { forme: forme, libelle: libelle, colonnesDe: colonnesDe, dimPour: dimPour, CLES_COLONNES: CLES_COLONNES, CLES_REGLAGES: CLES_REGLAGES };
  }

  root.DemoFormes = { creer: creer };
})(window);
