/* demo/js/spec.js — format JSON des TUILES et des INDICATEURS de la démo, et leur conversion en configuration StatsKit.
 * Une tuile s'écrit en JSON pur (aucune fonction) pour pouvoir être EXPORTÉE dans la feuille « configuration » d'un classeur Excel
 * et réimportée telle quelle :
 *   { type, titre, sousTitre?, large?, couleur?, format?: 'euros' | 'entier' | 'decimal',
 *     palette?: 'defaut' | 'daltonisme' | … (StatsKit.PALETTES) | [couleurs], imposerPalette?: false   (une palette choisie remplace
 *       les couleurs fixées dans la tuile, sauf imposerPalette: false)
 *     orientation?: 'horizontale' | 'verticale',                    (barres, barres empilées, barres empilées 100 %, barres en %, histogramme)
 *     dimension: { champ, top?, autres?, classes?: [[min, max|null, libellé]], libelles?: { valeur: libellé }, ordre?: [valeurs], couleurs?: { valeur: couleur
 *     },
 *                  intervalles?: N, pas?: largeur },              (histogramme : intervalles automatiques si ni classes, ni N, ni pas)
 *     series?: { champ, valeurs?: { valeur: { libelle, couleur } } },   (sans valeurs : celles des données et du dictionnaire)
 *     mesure?: { type: 'compte' | 'somme' | 'moyenne' | 'mediane' | 'distinct', champ?, distinct?, unite? },
 *     infobulle?: [{ type, champ, valeur?, distinct?, decimales?, libelle: 'texte {n}' }],
 *     detail?: { type, titre?, dimension, series?, mesure? },
 *     niveaux?: [dimension, …],                                    (Sankey)
 *     x?: { champ, libelle? }, y?: { champ, libelle? },               (nuage : un point par ligne ; dimension facultative = couleur, ou series)
 *     variables?: [{ champ, libelle? } | 'champ', …],                 (matrice : 2 à 6 colonnes numériques, un nuage par paire ; dimension
 *                                                                  facultative = couleur, ou series ; radar : 3 à 12 colonnes, un axe
 *                                                                  chacune, à la place de la dimension)
 *     etiquette?: { champ },                                       (nuage, bulles par ligne : nom de chaque point, ex. le pays ; Gantt : nom de chaque barre)
 *     taille?: { champ, libelle? }, regrouper?: true,              (bulles : surface = taille par ligne, ou une bulle par catégorie ;
 *                                                                  avec series : couleur par série, une bulle par catégorie et par série)
 *     colonnes?: dimension,                                        (heatmap, croise : lignes = dimension, colonnes = cette dimension ;
 *                                                                  croise : totaux?: false, chaleur?: true (cases colorées))
 *     mesures?: [{ libelle, mesure, decimales?, suffixe?, format?, couleur? }],   (table : une colonne par mesure, à la place de mesure ;
 *                                                                  dimension, ou niveaux: [dimension, …] (1 à 4) : une ligne par
 *                                                                  combinaison ; totaux?: false, maxLignes?)
 *     source?: 'texte' | { texte, lien? } | false, date?: 'AAAA-MM-JJ' | { champ, libelle? }, pied?: 'image' | 'visible'
 *                                                                  (source et date sous la tuile, à la place de celles du jeu ;
 *                                                                  false : aucune ; celles du jeu : dans l'image exportée seulement)
 *     miseEnForme?: { barres?, echelle?, icones?, regles? },       (table — par mesure : mesures[i].miseEnForme — et croise : barres de
 *                                                                  données, échelle de couleur, icônes ▲ ● ▼ { seuils?, sens? },
 *                                                                  regles: [{ si: '<'…, valeur, couleur?, fond?, gras? }] ; hors totaux)
 *     min?, max?, cible?, seuils?: [{ valeur, couleur, libelle? }],  (jauge : une mesure, sans dimension ; seuils : à partir de cette
 *                                                                  valeur, cette couleur ; decimales?, suffixe?, info? comme un KPI ;
 *                                                                  max: { type, champ } : maximum calculé ; seuil { pourcent } : part
 *                                                                  de l'échelle ; pourcent?: true | 'texte' : « 83 % » sous la valeur)
 *     min?, max?,                                                  (radar : bornes de l'échelle commune aux axes ; un axe par valeur de la
 *                                                                  dimension, ou par colonne de variables ; series = un polygone par
 *                                                                  valeur ; decimales?, suffixe?)
 *     positionLibelle?: 'dessus' | 'dessous',                      (kpi : libellé au-dessus ou en dessous du chiffre)
 *     chiffreEnCouleur?: boolean,                                   (kpi : chiffre de la couleur du liseré)
 *     tendance?: { dimension, mesure?, cumul?, couleur?, hauteur?, forme?: 'ligne'|'barres', etiquette? }, (kpi à un chiffre : mini-courbe
 *                ou mini-barres sous le chiffre)
 *     references?: [{ valeur: n | 'moyenne'|'mediane'|'min'|'max', libelle?, couleur?, style?, axe? } | { de, a, libelle? }],
 *     annotations?: [{ cle, texte, couleur? }] | nuage : [{ x, y, texte }]   (graphiques à axes, barres : lignes de référence, repères)
 *     comparer?: { periode: 'col' | { champ, courante?, reference? } | valeur: n | lignes, sens?: 'hausse'|'baisse'|'neutre',
 *                affichage?: 'pourcent'|'ecart'|'les-deux'|'points', libelle? }, objectif?: n | { valeur, libelle?, sens? }
 *                                                                  (kpi : variation vs période précédente ou référence ; objectif)
 *     debut?: { champ }, fin?: { champ }, avancement?: { champ }, aujourdhui?: true | 'AAAA-MM-JJ',
 *                                                                  (gantt : une rangée par valeur de la dimension, une barre par ligne ;
 *                                                                  dates « 2026-12-09 », « 09/12/2026 », « 2026-12 »… ; avancement 0–1 ou 0–100)
 *     fond?: 'monde' | 'belgique' (DemoFonds), cleFond?: propriété des zones, lat?: { champ }, lon?: { champ }, cadrage?: 'donnees' | 'fond',
 *                                                                  (carte : zones colorées (cleFond) ou points (lat / lon))
 *     cadrageSans?: [clés]                                         (carte : zones ou points dessinés mais ignorés par le cadrage, ex. ['RUS'])
 *     mesureLigne?, libelleBarres?, libelleLigne?, couleurLigne?, formatLigne?   (combine : barres de « mesure » + ligne de « mesureLigne »)
 *     source?, cible?, relation?, typeSource?, typeCible?, couleurs?, maxNoeuds?, etiquettes?, centre?, sauts?
 *                                                                  (graphe : une ligne par relation source → cible ; voir erreursGraphe)
 *     filtre?: { champ, valeur },                                  (ne garder que ces lignes, ex. les référents)
 *     largeurLibelles?: 110 }                                      (largeur des libellés des barres, en px)
 * KPI (indicateur) : une tuile de type 'kpi' { type: 'kpi', titre, mesure (toute mesure, dont part: { valeur }, min, max),
 *   dimension? (sans : un chiffre ; avec : un chiffre par valeur, top N), filtre?, suffixe?, decimales?, couleur? (liseré), format?,
 *   OU, à la place de mesure (sans dimension), mesures: [{ libelle, mesure, decimales?, suffixe?, format?, couleur? }] (1 à 12
 *   indicateurs côte à côte dans la tuile, chacun son libellé, son format et la couleur de son chiffre),
 *   info? (texte de l'infobulle), infobulle?, detail?,
 *   sousTexte? (texte sous le chiffre ; un seul chiffre : {moyenne}, {mediane}, {min}, {max}, {somme} de la colonne de la mesure, au
 *   format du chiffre, {n} nombre de valeurs de cette colonne, {lignes} nombre de lignes, ex. 'médiane {mediane} · {n} ménages') }.
 *   L'ancien format (liste « kpis » de { libelle, mesure, … }) est converti par migrer() : les KPI deviennent des tuiles « kpi » placées en tête.
 * Tuile : horsSelecteurs?: [champs] — sélecteurs de la page qui NE filtrent PAS cette tuile.
 * Tuile : jeu?: 'id' — elle lit les données d'un AUTRE jeu (son tableau, ses colonnes dérivées, son dictionnaire) : tuiles de
 *   plusieurs jeux dans un même tableau de bord. Colonnes vérifiées d'après ce jeu quand il est connu (DemoSpec.colonnesJeu(id),
 *   fourni par la page ; undefined : jeu pas encore chargé, colonnes non vérifiées). Les sélecteurs de la page la filtrent si ce jeu a
 *   leurs colonnes. Jamais exportée (l'identifiant ne vaut que dans ce navigateur).
 * Sélecteur (barre de la page, choix multiple) : { champ, valeurs?: [valeurs retenues ; vide = toutes], portee?: 'choix' }
 *   ou hiérarchie (arbre) : { niveaux: ['continent', 'pays'], chemins?: [['Europe'], ['Asie', 'Japon']], portee?: 'choix' }
 *   (un chemin retient tout ce qu'il y a en dessous ; portee 'choix' : seulement les tuiles choisies, les autres
 *   ont la clé du sélecteur — « continent » ou « continent › pays » — dans horsSelecteurs).
 * Colonne dérivée (calculée sur chaque ligne, gardée avec la configuration) : { nom, source, calcul, classes? }
 *   calcul : 'annee' (2025), 'trimestre' (« 2025 T1 »), 'semestre' (« 2025 S1 »), 'mois' (numéro 1 à 12), d'après une colonne de
 *   dates ou de mois : « 2025-03 », « 2025-03-15 », « 15/03/2025 », « 2025 T1 », « 2025 S2 », une année seule, ou une date Excel lue
 *   comme date ;
 *   'tranches' (groupes d'une colonne de nombres : classes: [[min, max|null, libellé], …], comme une dimension ; la colonne prend le
 *   libellé de la tranche, et les tranches gardent leur ordre partout) ;
 *   'pays', 'sous_continent', 'continent' (d'après un code pays ISO3 ou ISO2, ou un nom de pays : js/pays.js, DemoPays) ;
 *   'jours' (« time to do » : nombre de jours entre la date de la colonne debut et celle de la source, sur la même ligne, ex.
 *   { nom: 'time_to_do', source: 'date_statut', calcul: 'jours', debut: 'periode_debut' } ; 0 = le jour même ; des dates au jour
 *   près — « 2025-03-15 », « 15/03/2025 », une date Excel — pas un mois ni une année ; fin avant le début → cellule vide).
 *   Valeur illisible → cellule vide.
 * Dictionnaire du jeu (« champs », une entrée par colonne, réglée UNE fois pour toutes les tuiles, les sélecteurs et le tableau) :
 *   { colonne: { nom?: 'Nationalité' (nom affiché au lieu de la colonne), libelles?: { valeur: libellé }, couleurs?: { valeur: couleur },
 *                ordre?: [valeurs] } } ; « valeurs: { valeur: { libelle, couleur } } » est accepté aussi (comme une série).
 *   Une tuile garde la main : ses propres libelles, couleurs, ordre, nom l'emportent. Une série peut alors s'écrire { champ } seul :
 *   ses valeurs viennent des données (12 au plus, les plus fréquentes, le reste dans « Autres »), avec libellés et couleurs du
 *   dictionnaire. Colonnes dérivées : les tranches gardent leur ordre, sous-continents et continents celui du référentiel.
 * Colonnes retirées du jeu (« retirees », gardées avec la configuration) : [colonnes des données] — absentes du tableau, des
 *   formulaires, des sélecteurs et de l'export ; une colonne utilisée (tuile, sélecteur, source d'une colonne dérivée) ne peut l'être.
 * Script CLASSIQUE (ouvrable en file://) ; expose window.DemoSpec.
 */
(function (root) {
  'use strict';

  var FORMATS = {
    euros: function (n) { return Math.round(n).toLocaleString('fr-BE') + ' €'; },
    entier: function (n) { return Math.round(n).toLocaleString('fr-BE'); },
    decimal: function (n) { return (Math.round(n * 10) / 10).toLocaleString('fr-BE'); },
  };
  // Types : ceux du registre de StatsKit (une seule déclaration, dans la bibliothèque).
  var TYPES = root.StatsKit ? Object.keys(root.StatsKit.types) : [];

  // Propriété PROPRE d'un objet : « toString », « constructor » ou « __proto__ » (format saisi, valeur de cellule) ne sont jamais
  // pris pour un format ou un libellé hérité d'Object.prototype.
  function propre(o, k) { return o != null && Object.prototype.hasOwnProperty.call(o, k); }
  function format(nom) { return propre(FORMATS, nom) ? FORMATS[nom] : null; }

  // Dimension JSON → dimension StatsKit (table de libellés → fonction).
  function dimension(d) {
    if (!d) return d;
    var o = {}, k;
    for (k in d) if (k !== 'libelles') o[k] = d[k];
    if (d.libelles) o.libelle = function (v) { return propre(d.libelles, v) && d.libelles[v] != null ? d.libelles[v] : v; };
    return o;
  }

  // Fond de carte embarqué (demo/fonds/*.js → window.DemoFonds) : { libelle, source, cles, geo }.
  function fond(nom) { var f = root.DemoFonds; return f && propre(f, nom) ? f[nom] : null; }

  // Tuile JSON → configuration de StatsKit.bloc.
  function versConfig(t) {
    var c = {}, k;
    for (k in t) if (['large', 'format', 'formatLigne', 'filtre', 'largeurLibelles', 'horsSelecteurs', 'jeu'].indexOf(k) < 0) c[k] = t[k];
    if (t.palette != null) c.imposerPalette = t.imposerPalette !== false;
    if (t.dimension) c.dimension = dimension(t.dimension);
    if (t.niveaux) c.niveaux = t.niveaux.map(dimension);
    if (t.colonnes) c.colonnes = dimension(t.colonnes);
    if (typeof t.fond === 'string') c.fond = fond(t.fond) ? fond(t.fond).geo : null;
    if (format(t.format)) c.format = format(t.format);
    if (format(t.formatLigne)) c.formatLigne = format(t.formatLigne);
    if (Array.isArray(t.mesures)) c.mesures = t.mesures.map(function (d) { var r = Object.assign({}, d);
      if (format(d.format)) r.format = format(d.format); else delete r.format; return r; });
    if (t.detail) c.detail = versDetail(t.detail, t);
    if (t.type === 'kpi' && t.mesure && typeof t.sousTexte === 'string' && /\{\w+\}/.test(t.sousTexte)) c.sousTexte = sousTexteKpi(t);
    return c;
  }
  // Texte sous le chiffre d'un KPI, recalculé sur les lignes de la tuile (filtre et sélecteurs compris) : {mediane}, {n}…
  var CLES_SOUS = ['moyenne', 'mediane', 'min', 'max', 'somme', 'n', 'lignes'];
  function sousTexteKpi(t) {
    var champ = t.mesure.champ, f = format(t.format), dec = t.decimales != null ? t.decimales : 1;
    var chiffre = function (v) { return v == null ? '—' : f ? f(v) : v.toLocaleString('fr-BE', { maximumFractionDigits: dec }) + (t.suffixe || ''); };
    return function (valeur, lignes) {
      return t.sousTexte.replace(/\{(\w+)\}/g, function (tout, k) {
        if (k === 'lignes') return lignes.length.toLocaleString('fr-BE');
        if (k === 'n') return (champ ? lignes.filter(function (r) { return root.StatsKit.nombre(r[champ]) != null; }).length : lignes.length)
          .toLocaleString('fr-BE');
        return CLES_SOUS.indexOf(k) >= 0 && champ ? chiffre(root.StatsKit.calculer(lignes, { type: k, champ: champ })) : tout;
      });
    };
  }
  // Détail JSON → détail StatsKit ; un détail peut avoir le sien (hiérarchie, ex. région → province → commune), MAX_NIVEAUX au plus.
  function versDetail(d, parent) {
    var c = {}, k;
    for (k in d) c[k] = d[k];
    c.dimension = dimension(d.dimension);
    if (d.colonnes) c.colonnes = dimension(d.colonnes);
    if (typeof d.fond === 'string') c.fond = fond(d.fond) ? fond(d.fond).geo : null;   // carte en détail
    if (format(d.format)) c.format = format(d.format);
    else if (format(parent.format) && d.mesure) c.format = format(parent.format);
    if (d.detail) c.detail = versDetail(d.detail, d.format ? d : parent);
    return c;
  }

  // ── Dictionnaire du jeu ──────────────────────────────────────────────────────
  // Entrée d'une colonne, « valeurs » ramenées à libelles / couleurs ; null si la colonne n'a pas de réglage.
  function entreeChamp(champs, c) {
    if (!objet(champs) || typeof c !== 'string' || !propre(champs, c) || !objet(champs[c])) return null;
    var E = champs[c]; if (!objet(E.valeurs)) return E;
    var r = Object.assign({}, E), lib = Object.assign({}, E.libelles), cou = Object.assign({}, E.couleurs);
    Object.keys(E.valeurs).forEach(function (k) {
      var v = objet(E.valeurs[k]) ? E.valeurs[k] : {};
      if (v.libelle != null && !propre(lib, k)) lib[k] = v.libelle;
      if (v.couleur && !propre(cou, k)) cou[k] = v.couleur;
    });
    delete r.valeurs; r.libelles = lib; r.couleurs = cou; return r;
  }
  // Dictionnaire effectif d'un jeu : ordre naturel des colonnes dérivées (tranches, sous-continents, continents), puis les réglages
  // du jeu (« champs »), qui l'emportent.
  function champsDuJeu(jeu) {
    var r = {};
    (jeu.derivees || []).forEach(function (d) { var o = ordreDerivee(d); if (o) r[d.nom] = { ordre: o }; });
    if (objet(jeu.champs)) Object.keys(jeu.champs).forEach(function (c) { var E = entreeChamp(jeu.champs, c); if (E) r[c] = Object.assign({}, r[c], E); });
    return r;
  }
  var MAX_SERIES_AUTO = 12;
  // Tuile + dictionnaire (+ lignes, pour les valeurs d'une série sans « valeurs ») → tuile complète, prête pour versConfig.
  // Ni la tuile ni le dictionnaire ne sont modifiés ; ce qui est écrit dans la tuile l'emporte.
  function avecChamps(t, champs, lignes) {
    if (!objet(t)) return t;
    var c = Object.assign({}, t);
    var dim = function (d) {
      var E = objet(d) ? entreeChamp(champs, d.champ) : null; if (!E) return d;
      var r = Object.assign({}, d);
      if (r.nom == null && E.nom) r.nom = E.nom;
      if (!d.classes) {   // tranches calculées dans la tuile : les valeurs du dictionnaire ne les concernent pas
        if (objet(E.libelles)) r.libelles = Object.assign({}, E.libelles, d.libelles);
        if (objet(E.couleurs)) r.couleurs = Object.assign({}, E.couleurs, d.couleurs);
        if (r.ordre == null && Array.isArray(E.ordre)) r.ordre = E.ordre.slice();
      }
      return r;
    };
    ['dimension', 'colonnes'].forEach(function (k) { if (t[k]) c[k] = dim(t[k]); });
    if (Array.isArray(t.niveaux)) c.niveaux = t.niveaux.map(dim);
    ['x', 'y', 'taille'].forEach(function (k) {
      var E = objet(t[k]) && t[k].libelle == null ? entreeChamp(champs, t[k].champ) : null;
      if (E && E.nom) c[k] = Object.assign({}, t[k], { libelle: E.nom });
    });
    if (Array.isArray(t.variables)) c.variables = t.variables.map(function (v) {   // matrice : nom du dictionnaire à défaut de libellé
      var o = typeof v === 'string' ? { champ: v } : v, E = objet(o) && o.libelle == null ? entreeChamp(champs, o.champ) : null;
      return E && E.nom ? Object.assign({}, o, { libelle: E.nom }) : v;
    });
    if (objet(t.series) && typeof t.series.champ === 'string') c.series = serieAvecChamps(t.series, entreeChamp(champs, t.series.champ) || {}, lignes);
    if (objet(t.detail)) c.detail = avecChamps(t.detail, champs, lignes);
    return c;
  }
  function serieAvecChamps(s, E, lignes) {
    var r = Object.assign({}, s), lib = objet(E.libelles) ? E.libelles : {}, cou = objet(E.couleurs) ? E.couleurs : {};
    if (r.nom == null && E.nom) r.nom = E.nom;
    var val = function (k, v) {
      var x = Object.assign({}, v);
      if (x.libelle == null && propre(lib, k)) x.libelle = lib[k];
      if (x.couleur == null && propre(cou, k)) x.couleur = cou[k];
      return x;
    };
    r.valeurs = {};
    if (objet(s.valeurs)) { Object.keys(s.valeurs).forEach(function (k) { r.valeurs[k] = val(k, objet(s.valeurs[k]) ? s.valeurs[k] : {}); }); return r; }
    // valeurs des données : les plus fréquentes (MAX_SERIES_AUTO au plus, le reste dans « Autres »), rangées selon l'ordre du dictionnaire
    var n = new Map();
    (lignes || []).forEach(function (l) { var v = l[s.champ]; if (v == null || v === '') return; v = String(v); n.set(v, (n.get(v) || 0) + 1); });
    var cles = Array.from(n.keys()).sort(function (a, b) { return n.get(b) - n.get(a); }), garde = cles.slice(0, MAX_SERIES_AUTO);
    var ordre = Array.isArray(E.ordre) ? E.ordre.map(String) : Object.keys(lib).concat(Object.keys(cou));
    var rang = function (k) { var i = ordre.indexOf(k); return i < 0 ? ordre.length + garde.indexOf(k) : i; };
    garde.sort(function (a, b) { return rang(a) - rang(b); }).forEach(function (k) { r.valeurs[k] = val(k, {}); });
    if (cles.length > garde.length && r.autres == null) r.autres = { libelle: 'Autres' };
    return r;
  }
  // Libellé d'une valeur et nom d'une colonne d'après le dictionnaire (sélecteurs, tableau).
  function libelleValeur(champs, c, v) { var E = entreeChamp(champs, c); return E && objet(E.libelles) && propre(E.libelles, String(v))
    && E.libelles[String(v)] != null ? String(E.libelles[String(v)]) : String(v); }
  function nomColonne(champs, c) { var E = entreeChamp(champs, c); return E && texte(E.nom) ? E.nom : c; }
  // Dictionnaire : liste des erreurs (vide = valide). `cols` (facultatif) : chaque entrée doit être une colonne du jeu.
  function erreursChamps(champs, cols) {
    if (champs == null) return [];
    if (!objet(champs)) return ['Dictionnaire (champs) : un objet { colonne: { nom, libelles, couleurs, ordre } }.'];
    var e = [];
    Object.keys(champs).forEach(function (c) {
      var E = champs[c], ou = 'Dictionnaire, « ' + c + ' »';
      if (cols && cols.indexOf(c) < 0) e.push(ou + ' : colonne absente du jeu de données.');
      if (!objet(E)) { e.push(ou + ' : un objet { nom, libelles, couleurs, ordre }.'); return; }
      if (E.nom != null && typeof E.nom !== 'string') e.push(ou + ' : « nom », un texte.');
      if (E.libelles != null && !objet(E.libelles)) e.push(ou + ' : « libelles », un objet { valeur: libellé }.');
      if (E.couleurs != null) {
        if (!objet(E.couleurs)) e.push(ou + ' : « couleurs », un objet { valeur: couleur }.');
        else Object.keys(E.couleurs).forEach(function (k) { if (!couleur(E.couleurs[k])) e.push(ou + ' : couleur illisible pour « ' + k + ' ».'); });
      }
      if (E.valeurs != null) {
        if (!objet(E.valeurs)) e.push(ou + ' : « valeurs », un objet { valeur: { libelle, couleur } }.');
        else Object.keys(E.valeurs).forEach(function (k) { var v = E.valeurs[k];
          if (objet(v) && v.couleur != null && !couleur(v.couleur)) e.push(ou + ' : couleur illisible pour « ' + k + ' ».'); });
      }
      if (E.ordre != null && !Array.isArray(E.ordre)) e.push(ou + ' : « ordre », une liste de valeurs.');
    });
    return e;
  }
  function resumeChamp(c, E) {
    var n = objet(E) ? Object.keys(Object.assign({}, E.libelles, E.couleurs, E.valeurs)).length : 0;
    return c + (objet(E) && texte(E.nom) ? ' « ' + E.nom + ' »' : '') + (n ? ' : ' + n + ' valeur' + (n > 1 ? 's' : '') : '')
      + (objet(E) && Array.isArray(E.ordre) ? ', ordre imposé' : '');
  }

  // Lignes d'une tuile : toutes, ou seulement celles du filtre (ex. un référent par ménage).
  function lignesDe(t, lignes) {
    return t.filtre && t.filtre.champ ? lignes.filter(function (r) { return String(r[t.filtre.champ]) === String(t.filtre.valeur); }) : lignes;
  }


  var MAX_NIVEAUX = 3;   // détails imbriqués : tuile → détail → détail → détail
  var ORIENTABLES = ['barres', 'barres-empilees', 'barres-empilees100', 'barres100', 'histogramme'];
  var MESURES = ['compte', 'somme', 'moyenne', 'mediane', 'distinct', 'part', 'min', 'max'];

  // ── Validation : liste des erreurs, une phrase par problème (vide = valide). Ni schéma complet ni réglage inconnu refusé :
  //    seulement ce qui ferait planter le dessin ou donnerait un résultat faux. ──
  function objet(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function texte(v) { return typeof v === 'string' && v.trim() !== ''; }
  function nombreOuNul(v) { return v == null || (typeof v === 'number' && isFinite(v)); }
  // Même règle que StatsKit (COULEUR_CSS, src/parts/02-utilitaires.js) : pas de « ; » ni de « : » dans rgb() / hsl(), mots-clés
  // CSS (inherit…) refusés, var(--nom) avec une couleur de repli.
  var COULEUR_SIMPLE = '#[0-9a-f]{3,8}|(?!(?:inherit|initial|unset|revert)\\b)[a-z]+|(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\\([\\w\\s.,%+/-]*\\)';
  var COULEUR = new RegExp('^(?:' + COULEUR_SIMPLE + '|var\\(--[\\w-]+(?:\\s*,\\s*(?:' + COULEUR_SIMPLE + '))?\\s*\\))$', 'i');
  function couleur(v) { return typeof v === 'string' && COULEUR.test(v.trim()); }

  // Colonne citée mais absente du jeu de données (faute de frappe, tuile d'un autre fichier) : la tuile serait vide ou fausse.
  // Vérifié seulement si la liste des colonnes est connue (`cols`).
  function colonne(champ, ou, e, cols) {
    if (cols && typeof champ === 'string' && champ.trim() && cols.indexOf(champ) < 0) e.push(ou + ' : colonne « ' + champ + ' » absente du jeu de données.');
  }
  function erreursMesure(m, ou, e, cols) {
    if (m == null) return;
    if (!objet(m) || MESURES.indexOf(m.type) < 0) { e.push(ou + ' : type inconnu (' + MESURES.join(', ') + ').'); return; }
    if (m.type !== 'compte' && !texte(m.champ)) e.push(ou + ' « ' + m.type + ' » : la colonne (champ) manque.');
    colonne(m.champ, ou, e, cols); colonne(m.distinct, ou + ' (une fois par)', e, cols);
    if (m.type === 'part' && m.valeur == null) e.push(ou + ' « part » : la valeur à compter (valeur) manque.');
  }
  // Un indicateur d'une tuile KPI à plusieurs mesures : { libelle, mesure, decimales?, suffixe?, format?, couleur? }.
  var MAX_MESURES = 12;
  function erreursIndicateur(d, ou, e, cols) {
    if (!objet(d)) { e.push(ou + ' : un objet { libelle, mesure }.'); return; }
    if (!texte(d.libelle)) e.push(ou + ' : le libellé manque (libelle).');
    if (d.mesure == null) e.push(ou + ' : la mesure manque (mesure: { type, champ }).'); else erreursMesure(d.mesure, ou, e, cols);
    if (d.decimales != null && !(Number.isInteger(d.decimales) && d.decimales >= 0 && d.decimales <= 6)) e.push(ou + ' : décimales, un entier de 0 à 6.');
    if (d.suffixe != null && typeof d.suffixe !== 'string') e.push(ou + ' : « suffixe », un texte.');
    if (d.format != null && !format(d.format)) e.push(ou + ' : format inconnu « ' + d.format + ' » (' + Object.keys(FORMATS).join(', ') + ').');
    if (d.couleur != null && !couleur(d.couleur)) e.push(ou + ' : couleur illisible « ' + d.couleur + ' ».');
  }
  // Variation d'un KPI : comparer: { periode: 'col' | { champ, courante?, reference? } | valeur: n | lignes: [...], sens?, affichage?, libelle? }.
  // parValeur : un chiffre par valeur de la dimension (pas de référence fixe commune).
  function erreursComparer(cp, ou, e, cols, parValeur) {
    if (!objet(cp)) { e.push(ou + ' : « comparer », { periode: « colonne » } (ou valeur, ou lignes).'); return; }
    var n = ['periode', 'valeur', 'lignes'].filter(function (k) { return cp[k] != null; });
    if (n.length !== 1) e.push(ou + ' : « comparer » : une seule référence — periode (période précédente), valeur (fixe) ou lignes.');
    if (cp.periode != null) {
      var p = typeof cp.periode === 'string' ? { champ: cp.periode } : cp.periode;
      if (!objet(p) || !texte(p.champ)) e.push(ou + ' : « comparer.periode », une colonne (« annee ») ou { champ, courante?, reference? }.');
      else colonne(p.champ, ou + ' (période)', e, cols);
    }
    if (cp.valeur != null && typeof cp.valeur !== 'number') e.push(ou + ' : « comparer.valeur », un nombre (référence fixe).');
    if (cp.valeur != null && parValeur) e.push(ou + ' : un chiffre par valeur se compare à une période (« periode »), pas à une valeur fixe.');
    if (cp.lignes != null && !Array.isArray(cp.lignes)) e.push(ou + ' : « comparer.lignes », une liste de lignes.');
    if (cp.sens != null && ['hausse', 'baisse', 'neutre'].indexOf(cp.sens) < 0) e.push(ou + ' : « comparer.sens », « hausse » (défaut), « baisse » ou « neutre ».');
    if (cp.affichage != null && ['pourcent', 'ecart', 'les-deux', 'points'].indexOf(cp.affichage) < 0) {
      e.push(ou + ' : « comparer.affichage », « pourcent », « ecart », « les-deux » ou « points ».');
    }
    if (cp.libelle != null && typeof cp.libelle !== 'string') e.push(ou + ' : « comparer.libelle », un texte (ex. « vs 2024 »).');
  }
  // Phrases d'un constat : un texte ou une liste de 1 à 8 textes (300 caractères chacun au plus) ; trous {…} connus de StatsKit.
  var TROUS = root.StatsKit && root.StatsKit.trousConstat ? root.StatsKit.trousConstat : [];
  function erreursPhrases(ph, e) {
    if (ph == null) return;
    var l = typeof ph === 'string' ? [ph] : ph;
    if (!Array.isArray(l) || !l.length || l.length > 8 || l.some(function (p) { return typeof p !== 'string' || !p.trim() || p.length > 300; })) {
      e.push('Constat : « phrases », un texte ou une liste de 1 à 8 textes (300 caractères au plus chacun).'); return;
    }
    var inc = [];
    l.forEach(function (p) { (p.match(/\{\w+\}/g) || []).forEach(function (x) { if (TROUS.indexOf(x.slice(1, -1)) < 0 && inc.indexOf(x) < 0) inc.push(x); }); });
    if (inc.length) e.push('Constat : ' + inc.join(', ') + ' inconnu' + (inc.length > 1 ? 's' : '') + ' (trous possibles : '
      + TROUS.map(function (x) { return '{' + x + '}'; }).join(', ') + ').');
  }
  // Objectif d'un KPI : nombre, ou { valeur, libelle?, sens? }
  function erreursObjectif(ob, ou, e) {
    var v = objet(ob) ? ob.valeur : ob;
    if (typeof v !== 'number' || !v) e.push(ou + ' : « objectif », un nombre non nul (ou { valeur, libelle?, sens? }).');
    if (objet(ob) && ob.libelle != null && typeof ob.libelle !== 'string') e.push(ou + ' : « objectif.libelle », un texte (ex. « Plafond »).');
    if (objet(ob) && ob.sens != null && ['hausse', 'baisse', 'neutre'].indexOf(ob.sens) < 0) e.push(ou + ' : « objectif.sens », « hausse », « baisse » ou « neutre ».');
  }
  // Source et date des données. Date : 'AAAA-MM-JJ', 'AAAA-MM' ou un texte (« T1 2026 »), ou { champ, libelle? } (la valeur la plus
  // récente de la colonne). Lien : adresse http(s).
  function erreursDate(d, ou, e, cols) {
    if (d == null) return;
    if (typeof d === 'string') { if (!d.trim() || d.length > 80) e.push(ou + ' : « date », un texte court (2026-03-31, 2026-03, T1 2026).'); return; }
    if (objet(d) && texte(d.champ)) {
      colonne(d.champ, ou + ' (date)', e, cols);
      if (d.libelle != null && typeof d.libelle !== 'string') e.push(ou + ' : « date.libelle », un texte (ex. « Statuts au »).');
      return;
    }
    e.push(ou + ' : « date », un texte (2026-03-31, 2026-03, T1 2026) ou { champ } (la valeur la plus récente de la colonne).');
  }
  function erreursLien(l, ou, e) { if (l != null && !(typeof l === 'string' && /^https?:\/\/\S+$/i.test(l.trim()))) e.push(ou + ' : « lien », une adresse http(s)://….'); }
  // Source du jeu (config.source du jeu, onglet Tableau › Source et date) : { texte?, lien?, date? }, ou null
  function erreursSourceJeu(s, cols) {
    var e = [], ou = 'Source du jeu';
    if (s == null) return e;
    if (!objet(s)) return [ou + ' : un objet { texte, lien, date }.'];
    var inconnues = Object.keys(s).filter(function (k) { return ['texte', 'lien', 'date'].indexOf(k) < 0; });
    if (inconnues.length) e.push(ou + ' : ' + inconnues.join(', ') + ' inconnu (texte, lien, date).');
    if (s.texte != null && (typeof s.texte !== 'string' || s.texte.length > 200)) e.push(ou + ' : « texte », 200 caractères au plus.');
    erreursLien(s.lien, ou, e); erreursDate(s.date, ou, e, cols);
    return e;
  }
  // Source et date propres à une tuile (à la place de celles du jeu) ; source: false → aucune
  function erreursSourceTuile(t, e, cols) {
    var s = t.source;
    if (s != null && s !== false && typeof s !== 'string' && !(objet(s) && typeof s.texte === 'string'))
      e.push('« source » : un texte, { texte, lien? }, ou false (ni source ni date sous cette tuile).');
    if (objet(s)) erreursLien(s.lien, 'Source', e);
    if (s === false && t.date != null) e.push('« source: false » retire aussi la date : retirez « date ».');
    erreursDate(t.date, 'Tuile', e, cols);
    if (t.pied != null && ['image', 'visible'].indexOf(t.pied) < 0) e.push('« pied » : « image » (dans l’image exportée seulement) ou « visible ».');
    if (t.filtreCroise != null && typeof t.filtreCroise !== 'boolean')
      e.push('« filtreCroise » : false (la tuile ne filtre pas les autres au clic et ne suit pas leurs clics) ou true.');
  }
  // Mise en forme conditionnelle (table, croisé) : { barres?, echelle?, icones?, regles? }
  var MEF_SI = ['<', '<=', '>', '>=', '=', '!='];
  function erreursMef(m, ou, e) {
    ou += ' : « miseEnForme »';
    if (!objet(m)) { e.push(ou + ', un objet { barres, echelle, icones, regles }.'); return; }
    var inconnues = Object.keys(m).filter(function (k) { return ['barres', 'echelle', 'icones', 'regles'].indexOf(k) < 0; });
    if (inconnues.length) e.push(ou + ' : ' + inconnues.join(', ') + ' inconnu (barres, echelle, icones, regles).');
    ['barres', 'echelle'].forEach(function (k) {
      var x = m[k]; if (x == null || x === true || x === false) return;
      if (!objet(x)) { e.push(ou + ' : « ' + k + ' », true ou { couleur, couleurNegative }.'); return; }
      ['couleur', 'couleurNegative'].forEach(function (c) { if (x[c] != null && !couleur(x[c])) e.push(ou + ' : ' + k + '.' + c + ' illisible « ' + x[c] + ' ».'); });
    });
    var ic = m.icones;
    if (ic != null && ic !== true && ic !== false) {
      if (!objet(ic)) e.push(ou + ' : « icones », true ou { seuils: [bas, haut], sens }.');
      else {
        if (ic.seuils != null && !(Array.isArray(ic.seuils) && ic.seuils.length === 2 && ic.seuils.every(function (n) { return typeof n === 'number' && isFinite(n); })))
          e.push(ou + ' : « icones.seuils », deux nombres [bas, haut].');
        if (ic.sens != null && ['hausse', 'baisse'].indexOf(ic.sens) < 0) e.push(ou + ' : « icones.sens », « hausse » (le plus haut est le mieux) ou « baisse ».');
      }
    }
    if (m.regles != null) {
      if (!Array.isArray(m.regles)) e.push(ou + ' : « regles », une liste [{ si, valeur, couleur?, fond?, gras? }].');
      else m.regles.forEach(function (r, i) {
        var q = ou + ', règle ' + (i + 1);
        if (!objet(r)) { e.push(q + ' : { si, valeur, couleur?, fond?, gras? }.'); return; }
        if (MEF_SI.indexOf(r.si) < 0) e.push(q + ' : « si », ' + MEF_SI.join(' ') + '.');
        if (typeof r.valeur !== 'number' || !isFinite(r.valeur)) e.push(q + ' : « valeur », un nombre.');
        ['couleur', 'fond'].forEach(function (c) { if (r[c] != null && !couleur(r[c])) e.push(q + ' : ' + c + ' illisible « ' + r[c] + ' ».'); });
        if (r.gras != null && typeof r.gras !== 'boolean') e.push(q + ' : « gras », true ou false.');
        if (r.couleur == null && r.fond == null && !r.gras) e.push(q + ' : donnez au moins couleur, fond ou gras.');
      });
    }
    if (!['barres', 'echelle', 'icones'].some(function (k) { return m[k]; }) && !(Array.isArray(m.regles) && m.regles.length))
      e.push(ou + ' : rien à appliquer (barres, echelle, icones ou regles).');
  }
  // Liste « mesures » d'une tuile (KPI : indicateurs côte à côte ; table : une colonne par mesure), à la place de « mesure ».
  function erreursMesures(t, nom, quoi, e, cols) {
    if (!Array.isArray(t.mesures) || !t.mesures.length || t.mesures.length > MAX_MESURES) e.push(nom + ' : « mesures » est une liste de 1 à '
      + MAX_MESURES + ' ' + quoi + ' { libelle, mesure }.');
    else t.mesures.forEach(function (d, i) {
      var ou = (quoi === 'indicateurs' ? 'Indicateur ' : 'Mesure ') + (i + 1);
      erreursIndicateur(d, ou, e, cols);
      if (quoi === 'indicateurs' && objet(d)) {   // KPI : variation et objectif propres à l'indicateur
        if (d.comparer != null) erreursComparer(d.comparer, ou, e, cols);
        if (d.objectif != null) erreursObjectif(d.objectif, ou, e);
      }
      if (quoi !== 'indicateurs' && objet(d) && d.miseEnForme != null) erreursMef(d.miseEnForme, ou, e);
    });
    if (t.mesure != null) e.push(nom + ' : « mesure » ou « mesures », pas les deux.');
  }
  function erreursDimension(d, ou, e, cols) {
    if (!objet(d) || !texte(d.champ)) { e.push(ou + ' : la colonne (champ) manque.'); return; }
    colonne(d.champ, ou, e, cols);
    if (d.top != null && !(Number.isInteger(d.top) && d.top > 0)) e.push(ou + ' : « top » doit être un entier positif.');
    if (d.libelles != null && !objet(d.libelles)) e.push(ou + ' : « libelles » doit être un objet { valeur: libellé }.');
    if (d.ordre != null && !Array.isArray(d.ordre) && ['valeur', 'cle', 'libelle'].indexOf(d.ordre) < 0) e.push(ou
      + ' : « ordre » : une liste de valeurs, ou « valeur », « cle », « libelle ».');
    if (d.couleurs != null) {
      if (!objet(d.couleurs)) e.push(ou + ' : « couleurs » doit être un objet { valeur: couleur }.');
      else Object.keys(d.couleurs).forEach(function (k) { if (!couleur(d.couleurs[k])) e.push(ou + ' : couleur illisible pour « ' + k + ' ».'); });
    }
    if (d.classes != null) erreursClasses(d.classes, ou, e);
  }
  function erreursClasses(classes, ou, e) {
    if (!Array.isArray(classes) || !classes.length) { e.push(ou + ' : « classes » doit être une liste de [min, max, libellé].'); return; }
    classes.forEach(function (c, i) {
      var mn = Array.isArray(c) ? c[0] : objet(c) ? c.min : undefined, mx = Array.isArray(c) ? c[1] : objet(c) ? c.max : undefined;
      if ((!Array.isArray(c) && !objet(c)) || !nombreOuNul(mn) || !nombreOuNul(mx)) e.push(ou + ' : tranche ' + (i + 1)
        + ' illisible (attendu [min, max, libellé], null = sans borne).');
      else if (mn != null && mx != null && mn > mx) e.push(ou + ' : tranche ' + (i + 1) + ' : min (' + mn + ') plus grand que max (' + mx + ').');
    });
  }
  function erreursSeries(s, e, cols) {
    if (s == null) return;
    if (!objet(s) || !texte(s.champ)) { e.push('Série : la colonne (champ) manque.'); return; }
    colonne(s.champ, 'Série', e, cols);
    if (s.valeurs == null) return;   // valeurs des données (et libellés, couleurs du dictionnaire du jeu)
    if (!objet(s.valeurs) || !Object.keys(s.valeurs)
      .length) e.push('Série : « valeurs » doit lister les valeurs { valeur: { libelle, couleur } } (ou être retiré).');
    else Object.keys(s.valeurs).forEach(function (k) { var v = s.valeurs[k];
      if (objet(v) && v.couleur != null && !couleur(v.couleur)) e.push('Série : couleur illisible pour « ' + k + ' ».'); });
  }
  function erreursInfobulle(l, e, cols) {
    if (l == null) return;
    if (!Array.isArray(l)) { e.push('Infobulle : liste de mesures attendue.'); return; }
    l.forEach(function (m, i) { erreursMesure(m, 'Infobulle, ligne ' + (i + 1), e, cols); });
  }
  // Lignes de référence et annotations (graphiques à axes, barres)
  var AVEC_REFS = ['barres', 'barres-empilees', 'histogramme', 'lignes', 'aires', 'combine', 'nuage'];
  function erreursRefs(t, e) {
    if (t.references != null) {
      if (AVEC_REFS.indexOf(t.type) < 0) e.push('« references » ne vaut que pour ' + AVEC_REFS.join(', ') + '.');
      if (!Array.isArray(t.references)) e.push('Références : une liste [{ valeur, libelle? }] est attendue.');
      else t.references.forEach(function (f, i) {
        var ou = 'Référence ' + (i + 1) + ' : ';
        if (!objet(f)) { e.push(ou + 'un objet { valeur, libelle? } ou { de, a } (zone).'); return; }
        var zone = f.de != null || f.a != null;
        if (zone && !(Number.isFinite(f.de) && Number.isFinite(f.a))) e.push(ou + 'une zone demande « de » et « a », deux nombres.');
        if (zone && f.valeur != null) e.push(ou + '« valeur » ou une zone (« de », « a »), pas les deux.');
        if (!zone && !(Number.isFinite(f.valeur) || ['moyenne', 'mediane', 'min', 'max'].indexOf(f.valeur) >= 0)) {
          e.push(ou + '« valeur » : un nombre, « moyenne », « mediane », « min » ou « max ».');
        }
        if (f.libelle != null && typeof f.libelle !== 'string') e.push(ou + '« libelle », un texte.');
        if (f.couleur != null && !couleur(f.couleur)) e.push(ou + 'couleur illisible « ' + f.couleur + ' ».');
        if (f.style != null && ['tirets', 'plein', 'pointilles'].indexOf(f.style) < 0) e.push(ou + '« style » : « tirets » (défaut), « plein » ou « pointilles ».');
        var axesOk = t.type === 'nuage' ? ['y', 'x'] : t.type === 'combine' ? ['y', 'droite'] : ['y'];
        if (f.axe != null && axesOk.indexOf(f.axe) < 0) e.push(ou + '« axe » : ' + axesOk.join(' ou ') + ' pour ce type.');
      });
    }
    if (t.annotations != null) {
      var avecAnnot = ['barres', 'barres-empilees', 'lignes', 'aires', 'combine', 'nuage'];
      if (avecAnnot.indexOf(t.type) < 0) e.push('« annotations » ne vaut que pour ' + avecAnnot.join(', ') + '.');
      else if ((t.type === 'barres' || t.type === 'barres-empilees') && t.orientation !== 'verticale') {
        e.push('Annotations : des barres verticales (orientation: « verticale »), pas horizontales.');
      }
      if (!Array.isArray(t.annotations)) e.push('Annotations : une liste [{ cle, texte }] est attendue.');
      else t.annotations.forEach(function (a, i) {
        var ou = 'Annotation ' + (i + 1) + ' : ';
        if (!objet(a) || !texte(a.texte)) { e.push(ou + 'le texte manque ({ cle, texte }).'); return; }
        if (t.type === 'nuage' && !(Number.isFinite(a.x) && Number.isFinite(a.y))) e.push(ou + 'sur un nuage, la place du point : { x, y, texte }.');
        if (t.type !== 'nuage' && (a.cle == null || typeof a.cle === 'object')) e.push(ou + '« cle » : la valeur de l’axe horizontal (ex. « 2024-03 »).');
        if (a.couleur != null && !couleur(a.couleur)) e.push(ou + 'couleur illisible « ' + a.couleur + ' ».');
      });
    }
  }
  function erreursAxes(axes, e) {
    if (axes == null) return;
    if (!objet(axes)) { e.push('Axes : un objet est attendu.'); return; }
    ['x', 'y', 'yDroite'].forEach(function (k) {
      var a = axes[k], nom = 'Axe ' + k + ' : ';
      if (a == null) return;
      if (!objet(a)) { e.push(nom + 'un objet est attendu.'); return; }
      ['titre', 'unite'].forEach(function (c) {
        if (a[c] != null && typeof a[c] !== 'string') e.push(nom + '« ' + c + ' » doit être un texte.');
      });
      ['min', 'max'].forEach(function (c) {
        if (a[c] != null && !Number.isFinite(a[c])) e.push(nom + 'la borne « ' + c + ' » doit être un nombre.');
      });
      if (Number.isFinite(a.min) && Number.isFinite(a.max) && (a.min >= a.max || !Number.isFinite(a.max - a.min))) {
        e.push(nom + 'le maximum doit être supérieur au minimum et l’intervalle doit être fini.');
      }
      if (a.decimales != null && (!Number.isInteger(a.decimales) || a.decimales < 0 || a.decimales > 6)) {
        e.push(nom + 'les décimales doivent être comprises entre 0 et 6.');
      }
      if (a.multiplicateur != null && [1, 100].indexOf(a.multiplicateur) < 0) e.push(nom + 'multiplicateur attendu : 1 ou 100.');
      if (a.periode != null && (k !== 'x' || a.periode !== 'mois')) e.push(nom + '« periode: mois » se règle sur l’axe horizontal.');
    });
  }
  // Tuile : liste des erreurs (vide = valide). `cols` (facultatif) : colonnes du jeu de données, chaque colonne citée doit y figurer.
  // `profondeur` (interne) : le détail est vérifié comme une tuile ; il peut avoir son propre détail, sur MAX_NIVEAUX niveaux au plus.
  // Compte de résultat : colonnes du poste et de la période, scénario { champ, reel, budget? } facultatif ; lignes (ou etats: [{ nom,
  // lignes, stock? }]) : un poste (compte), une somme ou un ratio de lignes AU-DESSUS (nommées par leur libellé ou leur compte), ou un
  // intertitre ; options : comparer, cumul, compact.
  var MAX_LIGNES_RESULTAT = 200, MAX_ETATS = 8;
  // Graphe de connaissances : une ligne par relation — source et cible (colonnes, obligatoires), relation, typeSource, typeCible
  // (facultatives) : nom de colonne ou { champ } ; couleurs { type: couleur } ; maxNoeuds (2 à 500) ; etiquettes ; centre ; sauts (1 | 2) ;
  // mesure : compte ou somme (épaisseur des flèches).
  function erreursGraphe(t, e, cols) {
    var ch = function (x) { return typeof x === 'string' ? x : objet(x) ? x.champ : null; };
    [['source', 'Source'], ['cible', 'Cible'], ['relation', 'Relation'], ['typeSource', 'Type de la source'], ['typeCible', 'Type de la cible']]
      .forEach(function (k, i) {
        var v = t[k[0]];
        if (v == null) { if (i < 2) e.push('Graphe : la colonne « ' + k[0] + ' » manque (' + k[0] + ': \'nom de colonne\').'); return; }
        if (!texte(ch(v))) { e.push('Graphe : « ' + k[0] + ' », un nom de colonne ou { champ }.'); return; }
        colonne(ch(v), k[1], e, cols);
      });
    if (texte(ch(t.source)) && ch(t.source) === ch(t.cible)) e.push('Graphe : la source et la cible sont deux colonnes différentes.');
    if (t.couleurs != null) {
      if (!objet(t.couleurs)) e.push('Graphe : couleurs { type: couleur }.');
      else Object.keys(t.couleurs).forEach(function (k) { if (!couleur(t.couleurs[k])) e.push('Graphe : couleur illisible « ' + t.couleurs[k] + ' » (' + k + ').'); });
    }
    if (t.maxNoeuds != null && !(Number.isInteger(t.maxNoeuds) && t.maxNoeuds >= 2 && t.maxNoeuds <= 500)) e.push('Graphe : « maxNoeuds », un entier de 2 à 500.');
    if (t.etiquettes != null && ['auto', 'toutes', 'aucune'].indexOf(t.etiquettes) < 0) e.push('Graphe : « etiquettes » vaut « auto », « toutes » ou « aucune ».');
    if (t.sauts != null && t.sauts !== 1 && t.sauts !== 2) e.push('Graphe : « sauts » vaut 1 ou 2.');
    if (t.centre != null && typeof t.centre !== 'string' && typeof t.centre !== 'number') e.push('Graphe : « centre », le nom d’un nœud.');
  }
  function erreursResultat(t, e, cols) {
    ['compte', 'periode'].forEach(function (k) {
      if (!texte(t[k])) e.push('Compte de résultat : la colonne « ' + k + ' » manque (' + k + ': \'nom de colonne\').');
      else colonne(t[k], k === 'compte' ? 'Poste (compte)' : 'Période', e, cols);
    });
    if (t.scenario != null) {
      if (!objet(t.scenario) || !texte(t.scenario.champ) || t.scenario.reel == null) e.push('Compte de résultat : scenario { champ, reel, budget? }.');
      else colonne(t.scenario.champ, 'Scénario', e, cols);
    }
    if (t.comparer != null && t.comparer !== 'budget' && t.comparer !== 'precedent') e.push('Compte de résultat : « comparer » vaut « budget » ou « precedent ».');
    ['cumul', 'compact'].forEach(function (k) { if (t[k] != null && typeof t[k] !== 'boolean') e.push('« ' + k + ' » : true ou false.'); });
    if (t.etats != null && t.lignes != null) e.push('Compte de résultat : « lignes » (un seul état) ou « etats » (onglets), pas les deux.');
    var etats = t.etats != null ? t.etats : [{ lignes: t.lignes }], plusieurs = t.etats != null;
    if (!Array.isArray(etats) || !etats.length || etats.length > MAX_ETATS) { e.push('Compte de résultat : etats, de 1 à ' + MAX_ETATS + ' onglets.'); return; }
    etats.forEach(function (s, k) {
      var ou = plusieurs ? 'État ' + (k + 1) + ' : ' : 'Compte de résultat : ';
      if (!objet(s)) { e.push(ou + '{ nom, lignes, stock? }.'); return; }
      if (plusieurs && !texte(s.nom)) e.push(ou + 'son nom (onglet) manque.');
      if (s.stock != null && typeof s.stock !== 'boolean') e.push(ou + '« stock » : true ou false.');
      var L = s.lignes;
      if (!Array.isArray(L) || !L.length || L.length > MAX_LIGNES_RESULTAT) { e.push(ou + 'de 1 à ' + MAX_LIGNES_RESULTAT + ' lignes.'); return; }
      var noms = [];
      L.forEach(function (l, i) {
        var ici = ou + 'ligne ' + (i + 1) + ' — ';
        if (!objet(l)) { e.push(ici + 'un objet { compte } | { libelle, somme } | { libelle, ratio } | { titre }.'); return; }
        var genres = ['compte', 'somme', 'ratio', 'titre'].filter(function (g) { return l[g] != null; });
        if (genres.length !== 1) { e.push(ici + 'une seule clé parmi compte, somme, ratio, titre.'); return; }
        if (l.libelle != null && typeof l.libelle !== 'string') e.push(ici + '« libelle » : un texte.');
        if (l.note != null && typeof l.note !== 'string') e.push(ici + '« note » : un texte.');
        ['cout', 'total', 'inverse'].forEach(function (b) { if (l[b] != null && typeof l[b] !== 'boolean') e.push(ici + '« ' + b + ' » : true ou false.'); });
        var g = genres[0], refs;
        if (g === 'titre') { if (!texte(l.titre)) e.push(ici + '« titre » : un texte.'); return; }
        if (g === 'compte') {
          var cs = Array.isArray(l.compte) ? l.compte : [l.compte];
          if (!cs.length || !cs.every(function (c) { return typeof c === 'string' || typeof c === 'number'; })) e.push(ici + '« compte » : un compte ou une liste de comptes.');
          if (!Array.isArray(l.compte)) noms.push(String(l.compte));
        } else {
          if (!texte(l.libelle)) e.push(ici + 'une somme ou un ratio demande un libellé.');
          refs = l[g];
          if (!Array.isArray(refs) || (g === 'ratio' ? refs.length !== 2 : !refs.length)) e.push(ici + (g === 'ratio'
            ? '« ratio » : [numérateur, dénominateur].' : '« somme » : la liste des lignes à additionner.'));
          else refs.forEach(function (r) { if (noms.indexOf(String(r)) < 0) e.push(ici + '« ' + r + ' » n’est pas une ligne au-dessus.'); });
        }
        if (l.libelle != null) noms.push(String(l.libelle));
      });
    });
  }
  function erreurs(t, cols, profondeur) {
    var e = [];
    if (!objet(t)) return ['La tuile doit être un objet JSON { type, dimension, … }.'];
    if (!profondeur && t.jeu != null) {   // données d'un autre jeu : ses colonnes (inconnues tant qu'il n'est pas chargé)
      if (!texte(t.jeu)) return ['« jeu » : l’identifiant d’un jeu de données (texte).'];
      var cj = typeof root.DemoSpec.colonnesJeu === 'function' ? root.DemoSpec.colonnesJeu(t.jeu) : undefined;
      cols = cj === undefined ? null : cj;
      if (cols === null && cj !== undefined) return ['Jeu de données « ' + t.jeu + ' » introuvable.'];
    }
    if (TYPES.indexOf(t.type) < 0) return ['Type inconnu « ' + t.type + ' » (' + TYPES.join(', ') + ').'];
    if (!profondeur) erreursSourceTuile(t, e, cols);
    ['hauteur', 'ratio'].forEach(function (k) {   // dimensions du dessin : un nombre > 0 (jamais un texte, qui entrerait dans le SVG)
      if (t[k] != null && !(typeof t[k] === 'number' && isFinite(t[k]) && t[k] > 0 && t[k] <= 10000)) e.push('« ' + k
        + ' » : un nombre plus grand que 0 (10 000 au plus).');
    });
    ['intervalles', 'pas'].forEach(function (k) {
      var v = (t.dimension || {})[k];
      if (t.type === 'histogramme' && v != null && !(typeof v === 'number' && isFinite(v) && v > 0)) e.push('Histogramme : « ' + k
        + ' » doit être un nombre plus grand que 0.');
    });
    if (t.type === 'sankey') {
      if (!Array.isArray(t.niveaux) || t.niveaux.length < 2) e.push('Sankey : au moins deux niveaux (niveaux: [dimension, dimension]).');
      else t.niveaux.forEach(function (n, i) { erreursDimension(n, 'Niveau ' + (i + 1), e, cols); });
    } else if (t.type === 'nuage') {   // nuage : deux colonnes numériques (x, y) ; la dimension (couleur des points) est facultative
      ['x', 'y'].forEach(function (a) {
        if (!objet(t[a]) || !texte(t[a].champ)) e.push('Nuage : la colonne de l’axe ' + a + ' manque (' + a + ': { champ }).');
        else colonne(t[a].champ, 'Axe ' + a, e, cols);
      });
      if (t.dimension != null) erreursDimension(t.dimension, 'Couleur des points', e, cols);
    } else if (t.type === 'matrice') {   // matrice : 2 à 6 colonnes numériques (chaînes ou { champ, libelle? }), sans doublon
      var vs = Array.isArray(t.variables) ? t.variables : null, vus = [];
      if (!vs || vs.length < 2 || vs.length > 6) e.push('Matrice : de 2 à 6 colonnes numériques (variables: [{ champ }, …]).');
      (vs || []).forEach(function (v, i) {
        var ch = typeof v === 'string' ? v : objet(v) ? v.champ : null;
        if (!texte(ch)) { e.push('Matrice : la variable ' + (i + 1) + ' n’a pas de colonne (champ).'); return; }
        if (objet(v) && v.libelle != null && typeof v.libelle !== 'string') e.push('Matrice : le libellé de « ' + ch + ' » doit être un texte.');
        if (vus.indexOf(ch) >= 0) e.push('Matrice : la colonne « ' + ch + ' » figure deux fois.'); vus.push(ch);
        colonne(ch, 'Variable ' + (i + 1), e, cols);
      });
      if (t.dimension != null) erreursDimension(t.dimension, 'Couleur des points', e, cols);
    } else if (t.type === 'radar') {   // axes : valeurs de la dimension, ou variables (3 à 12 colonnes numériques) ; min, max
      if (t.variables != null) {
        var rv = Array.isArray(t.variables) ? t.variables : null, rvus = [];
        if (!rv || rv.length < 3 || rv.length > 12) e.push('Radar : de 3 à 12 colonnes numériques (variables: [{ champ }, …]).');
        (rv || []).forEach(function (v, i) {
          var ch = typeof v === 'string' ? v : objet(v) ? v.champ : null;
          if (!texte(ch)) { e.push('Radar : la variable ' + (i + 1) + ' n’a pas de colonne (champ).'); return; }
          if (objet(v) && v.libelle != null && typeof v.libelle !== 'string') e.push('Radar : le libellé de « ' + ch + ' » doit être un texte.');
          if (rvus.indexOf(ch) >= 0) e.push('Radar : la colonne « ' + ch + ' » figure deux fois.'); rvus.push(ch);
          colonne(ch, 'Variable ' + (i + 1), e, cols);
        });
        if (t.dimension != null) e.push('Radar : « variables » (un axe par colonne) ou « dimension » (un axe par valeur), pas les deux.');
        var rm = t.mesure;   // mesure de chaque colonne, sans colonne propre
        if (rm != null && (!objet(rm) || ['compte', 'moyenne', 'mediane', 'somme', 'min', 'max', 'part'].indexOf(rm.type) < 0)) e.push('Radar en colonnes :'
          + ' la mesure de chaque colonne est « moyenne », « mediane », « somme », « min », « max » ou « part » (avec valeur).');
        else if (rm != null && rm.type === 'part' && rm.valeur == null) e.push('Radar en colonnes, « part » : la valeur à compter (valeur) manque.');
        if (rm != null && objet(rm)) colonne(rm.distinct, 'Mesure (une fois par)', e, cols);
      } else {
        erreursDimension(t.dimension, 'Axes du radar (dimension)', e, cols);
        // axes : les « top » premières valeurs, plus « Autres » (ajouté par défaut par la bibliothèque, sauf autres: false)
        var rd = objet(t.dimension) ? t.dimension : {}, avecAutres = rd.autres !== false;
        if (typeof rd.top === 'number' && rd.top + (avecAutres ? 1 : 0) > 12) e.push('Radar : 12 axes au plus — « top » ' + (avecAutres
          ? 'de 11 au plus, « Autres » compris (ou autres: false)' : 'de 12 au plus') + '.');
      }
      ['min', 'max'].forEach(function (k) { if (t[k] != null && !(typeof t[k] === 'number' && isFinite(t[k]))) e.push('Radar : « ' + k + ' », un nombre.'); });
      if (typeof t.max === 'number' && t.max <= (typeof t.min === 'number' ? t.min : 0)) e.push('Radar : « max » doit être plus grand que « min » (0 par défaut).');
    } else if (t.type === 'resultat') {
      erreursResultat(t, e, cols);
    } else if (t.type === 'graphe') {
      erreursGraphe(t, e, cols);
    } else if (t.type === 'bulles') {   // bulles : x, y + taille (une bulle par ligne) ou regrouper + dimension (une par catégorie)
      ['x', 'y'].forEach(function (a) {
        if (!objet(t[a]) || !texte(t[a].champ)) e.push('Bulles : la colonne de l’axe ' + a + ' manque (' + a + ': { champ }).');
        else colonne(t[a].champ, 'Axe ' + a, e, cols);
      });
      if (t.regrouper) erreursDimension(t.dimension, 'Bulles regroupées (une par catégorie)', e, cols);
      else {
        if (!objet(t.taille) || !texte(t.taille.champ)) e.push('Bulles : la colonne de la taille manque (taille: { champ }), ou regrouper: true avec une dimension.');
        else colonne(t.taille.champ, 'Taille', e, cols);
        if (t.dimension != null) erreursDimension(t.dimension, 'Couleur des bulles', e, cols);
      }
    } else if (t.type === 'carte') {
      var f = fond(t.fond);
      if (!f) e.push('Carte : fond inconnu « ' + t.fond + ' » (' + Object.keys(root.DemoFonds || {}).join(', ') + ').');
      if (t.lat != null || t.lon != null) {
        ['lat', 'lon'].forEach(function (a) {
          if (!objet(t[a]) || !texte(t[a].champ)) e.push('Carte en points : la colonne ' + a + ' manque (' + a + ': { champ }).');
          else colonne(t[a].champ, a, e, cols);
        });
        if (t.dimension != null) erreursDimension(t.dimension, 'Regroupement des points', e, cols);
      } else {
        erreursDimension(t.dimension, 'Dimension (valeurs des zones)', e, cols);
        if (!texte(t.cleFond)) e.push('Carte : la propriété des zones à relier (cleFond) manque' + (f ? ' (' + Object.keys(f.cles).join(', ') + ').' : '.'));
        else if (f && !propre(f.cles, t.cleFond)) e.push('Carte : « ' + t.cleFond + ' » n’est pas une propriété du fond ('
          + Object.keys(f.cles).join(', ') + ').');
      }
      if (t.cadrage != null && t.cadrage !== 'donnees' && t.cadrage !== 'fond') e.push('« cadrage » : « donnees » ou « fond ».');
      if (t.cadrageSans != null && (!Array.isArray(t.cadrageSans) || t.cadrageSans.some(function (c) { return !texte(c); })))
        e.push('« cadrageSans » : une liste de clés de zones ou de points (ex. ["RUS"]).');
    } else if (t.type === 'gantt') {   // une rangée par valeur de la dimension, une barre par ligne de debut à fin
      erreursDimension(t.dimension, 'Tâches (une rangée par valeur)', e, cols);
      [['debut', 'début'], ['fin', 'fin']].forEach(function (a) {
        if (!objet(t[a[0]]) || !texte(t[a[0]].champ)) e.push('Gantt : la colonne de ' + a[1] + ' manque (' + a[0] + ': { champ }).');
        else colonne(t[a[0]].champ, 'Gantt (' + a[1] + ')', e, cols);
      });
      if (t.avancement != null) {
        if (!objet(t.avancement) || !texte(t.avancement.champ)) e.push('Gantt : avancement: { champ } (part réalisée, 0–1 ou 0–100).');
        else colonne(t.avancement.champ, 'Gantt (avancement)', e, cols);
      }
      if (t.aujourdhui != null && t.aujourdhui !== true && t.aujourdhui !== false && !(root.StatsKit && root.StatsKit.lireDate(t.aujourdhui) != null)) {
        e.push('Gantt : « aujourdhui » : true, false ou une date (« 2026-12-09 »).');
      }
    } else if (t.type === 'kpi') {   // un chiffre (sans dimension), un chiffre par valeur de la dimension, ou plusieurs mesures
      if (t.mesures != null) {
        erreursMesures(t, 'KPI', 'indicateurs', e, cols);
        if (t.dimension != null) e.push('KPI à plusieurs mesures : sans dimension (retirez « dimension » ou gardez une seule mesure).');
      } else if (t.mesure == null) e.push('KPI : la mesure manque (mesure: { type, champ }, ou mesures: [{ libelle, mesure }]).');
      if (t.dimension != null && t.mesures == null) erreursDimension(t.dimension, 'Dimension (un chiffre par valeur)', e, cols);
      if (t.tendance != null) {   // mini-courbe : un chiffre seul ; une colonne existante ; cumul d'une mesure additive
        var td = t.tendance;
        if (!objet(td) || !objet(td.dimension)) e.push('KPI : « tendance », { dimension: { champ }, cumul?: true }.');
        else {
          if (t.mesures != null || t.dimension != null) e.push('KPI : la mini-courbe (« tendance ») ne s’affiche que sous un chiffre seul (sans « mesures » ni « dimension »).');
          erreursDimension(td.dimension, 'Mini-courbe (tendance)', e, cols);
          if (td.cumul != null && typeof td.cumul !== 'boolean') e.push('KPI : « tendance.cumul », true ou false.');
          if (td.forme != null && td.forme !== 'ligne' && td.forme !== 'barres') e.push('KPI : « tendance.forme », « ligne » (défaut) ou « barres ».');
          if (td.etiquette != null && typeof td.etiquette !== 'string') e.push('KPI : « tendance.etiquette », un texte (repère sous les mini-barres).');
        }
      }
      if (t.sousTexte != null) {
        if (typeof t.sousTexte !== 'string') e.push('KPI : « sousTexte », un texte (ex. « médiane {mediane} · {n} ménages »).');
        else {
          var inconnues = (t.sousTexte.match(/\{\w+\}/g) || []).filter(function (x) { return CLES_SOUS.indexOf(x.slice(1, -1)) < 0; });
          if (inconnues.length) e.push('KPI : « sousTexte » : ' + inconnues.join(', ') + ' inconnu (' + CLES_SOUS.map(function (x) { return '{' + x + '}'; })
            .join(', ') + ').');
          else if (/\{(?!n\}|lignes\})\w+\}/.test(t.sousTexte) && !(t.mesure && t.mesure.champ)) {
            e.push('KPI : « sousTexte » : {moyenne}, {mediane}… portent sur la colonne de la mesure (mesure.champ) ; un KPI « compte » n’en a pas.');
          }
        }
      }
      if (t.positionLibelle != null && t.positionLibelle !== 'dessus' && t.positionLibelle !== 'dessous') {
        e.push('KPI : « positionLibelle », « dessus » ou « dessous » (place du libellé par rapport au chiffre).');
      }
      if (t.chiffreEnCouleur != null && typeof t.chiffreEnCouleur !== 'boolean') e.push('KPI : « chiffreEnCouleur », true ou false (chiffre de la couleur du liseré).');
      if (t.comparer != null) erreursComparer(t.comparer, 'KPI', e, cols, t.dimension != null && t.mesures == null);
      if (t.objectif != null) {
        if (t.dimension != null || t.mesures != null) e.push('KPI : « objectif » porte sur un chiffre seul (pour plusieurs mesures : l’objectif de chacune).');
        else erreursObjectif(t.objectif, 'KPI', e);
      }
    } else if (t.type === 'table') {   // une ligne par valeur de la dimension (ou par combinaison des niveaux), une colonne par mesure
      if (t.niveaux != null) {
        if (!Array.isArray(t.niveaux) || !t.niveaux.length || t.niveaux.length > 4) e.push('Table : « niveaux » est une liste de 1 à 4 dimensions.');
        else t.niveaux.forEach(function (n, i) { erreursDimension(n, 'Dimension ' + (i + 1), e, cols); });
        if (t.dimension != null) e.push('Table : « dimension » ou « niveaux », pas les deux.');
      } else erreursDimension(t.dimension, 'Dimension', e, cols);
      if (t.mesures != null) erreursMesures(t, 'Table', 'mesures', e, cols);
      if (t.maxLignes != null && !(Number.isInteger(t.maxLignes) && t.maxLignes > 0
        && t.maxLignes <= 5000)) e.push('Table : « maxLignes », un entier de 1 à 5 000.');
    } else if (t.type === 'jauge') {   // une valeur entre min et max, zones de couleur (seuils), objectif (cible)
      if (t.mesure == null) e.push('Jauge : la mesure manque (mesure: { type, champ }).');
      if (t.dimension != null) e.push('Jauge : une seule valeur, sans dimension.');
      ['min', 'max', 'cible'].forEach(function (k) {
        if (k === 'max' && objet(t.max)) erreursMesure(t.max, 'Jauge, maximum calculé', e, cols);   // ex. somme de l'indemnité potentielle
        else if (t[k] != null && !(typeof t[k] === 'number' && isFinite(t[k]))) e.push('Jauge : « ' + k + ' », un nombre'
          + (k === 'max' ? ' ou une mesure { type, champ }.' : '.'));
      });
      if (t.pourcent != null && typeof t.pourcent !== 'boolean' && typeof t.pourcent !== 'string') e.push('Jauge : « pourcent », true ou un texte.');
      if (typeof t.max === 'number'
        && t.max <= (typeof t.min === 'number' ? t.min : 0)) e.push('Jauge : « max » doit être plus grand que « min » (0 par défaut).');
      if (t.seuils != null) {
        if (!Array.isArray(t.seuils) || !t.seuils.length || t.seuils.length > 8) e.push('Jauge : « seuils » est une liste de 1 à 8 { valeur, couleur }.');
        else t.seuils.forEach(function (x, i) {
          var n = objet(x) ? (x.valeur != null ? x.valeur : x.pourcent) : null;
          if (typeof n !== 'number' || !isFinite(n)) e.push('Jauge : seuil ' + (i + 1) + ', { valeur: nombre, couleur } ou { pourcent: nombre, couleur }.');
          else if (!couleur(x.couleur)) e.push('Jauge : seuil ' + (i + 1) + ', couleur illisible « ' + x.couleur + ' ».');
        });
      }
    } else if (t.type === 'constat') {   // phrases d'après les données : classement (dimension facultative), comparaison, trous {…}
      if (t.dimension != null) erreursDimension(t.dimension, 'Constat (classement)', e, cols);
      if (t.comparer != null) erreursComparer(t.comparer, 'Constat', e, cols, false);
      if (t.sujet != null && (typeof t.sujet !== 'string' || t.sujet.length > 80)) e.push('Constat : « sujet », un texte de 80 caractères au plus (ex. « Le chiffre d’affaires »).');
      erreursPhrases(t.phrases, e);
    } else erreursDimension(t.dimension, 'Dimension', e, cols);
    if (['kpi', 'jauge', 'table', 'radar', 'resultat', 'constat'].indexOf(t.type) >= 0) {   // format des chiffres (comme un KPI)
      if (t.decimales != null && !(Number.isInteger(t.decimales) && t.decimales >= 0 && t.decimales <= 6)) e.push('Décimales : un entier de 0 à 6.');
      ['suffixe', 'info'].forEach(function (k) { if (t[k] != null && typeof t[k] !== 'string') e.push('« ' + k + ' » : un texte.'); });
    }
    if (t.type === 'heatmap' || t.type === 'croise') {
      var nomT = t.type === 'heatmap' ? 'Heatmap' : 'Tableau croisé';
      if (t.colonnes == null) e.push(nomT + ' : la dimension des colonnes manque (colonnes: { champ }).');
      else erreursDimension(t.colonnes, 'Colonnes', e, cols);
    }
    ['totaux', 'chaleur'].forEach(function (k) { if (t[k] != null && typeof t[k] !== 'boolean') e.push('« ' + k + ' » : true ou false.'); });
    if (t.miseEnForme != null) {
      if (t.type !== 'table' && t.type !== 'croise') e.push('« miseEnForme » : pour une table ou un tableau croisé.');
      else if (t.mesures) e.push('Table à plusieurs mesures : « miseEnForme » dans chaque mesure (mesures[i].miseEnForme).');
      else erreursMef(t.miseEnForme, 'Table', e);
    }
    if (t.type === 'combine') {
      if (t.mesureLigne == null) e.push('Barres + ligne : la mesure de la ligne manque (mesureLigne: { type, champ }).');
      else erreursMesure(t.mesureLigne, 'Mesure de la ligne', e, cols);
      if (t.couleurLigne != null && !couleur(t.couleurLigne)) e.push('Couleur de ligne illisible « ' + t.couleurLigne + ' ».');
      if (t.formatLigne != null && !format(t.formatLigne)) e.push('Format de ligne inconnu « ' + t.formatLigne + ' ».');
    }
    if (t.type === 'aires' && t.series != null && t.mesure && objet(t.mesure) && !(root.StatsKit && root.StatsKit.additive(t.mesure))) {
      e.push('Aires empilées : les couches s’additionnent, choisissez « compte » ou « somme » (ou retirez la série).');
    }
    if (t.orientation != null) {
      if (ORIENTABLES.indexOf(t.type) < 0) e.push('« orientation » ne vaut que pour ' + ORIENTABLES.join(', ') + '.');
      else if (t.orientation !== 'horizontale' && t.orientation !== 'verticale') e.push('« orientation » : « horizontale » ou « verticale ».');
    }
    if (t.type === 'histogramme' && objet(t.dimension)) {
      var dh = t.dimension;
      if (dh.intervalles != null && !(Number.isInteger(dh.intervalles) && dh.intervalles >= 1
        && dh.intervalles <= 100)) e.push('Histogramme : « intervalles » doit être un entier de 1 à 100.');
      if (dh.pas != null && !(typeof dh.pas === 'number' && isFinite(dh.pas)
        && dh.pas > 0)) e.push('Histogramme : « pas » (largeur des intervalles) doit être un nombre positif.');
    }
    if ((t.type === 'barres-empilees' || t.type === 'barres-empilees100' || t.type === 'pyramide')
      && t.series == null) e.push('Ce type demande une série (series: { champ, valeurs }).');
    erreursSeries(t.series, e, cols);
    if (!(t.type === 'radar' && t.variables != null)) erreursMesure(t.mesure, 'Mesure', e, cols);   // radar en colonnes : vérifiée plus haut
    if (t.mesure && objet(t.mesure) && MESURES.indexOf(t.mesure.type) >= 0 && root.StatsKit && !root.StatsKit.compatible(t.type, t.mesure, t.series)) {
      e.push('Mesure « ' + t.mesure.type + ' » incompatible avec « ' + t.type + ' » : ses parts s’additionnent, choisissez « compte » ou « somme »'
        + (t.type === 'treemap' ? ' (ou « distinct »).' : '.'));
    }
    erreursInfobulle(t.infobulle, e, cols);
    erreursAxes(t.axes, e);
    erreursRefs(t, e);
    if (t.couleur != null && !couleur(t.couleur)) e.push('Couleur illisible « ' + t.couleur + ' ».');
    if (t.palette != null) {
      var noms = root.StatsKit ? Object.keys(root.StatsKit.PALETTES) : [];
      if (Array.isArray(t.palette)) { if (!t.palette.length
        || !t.palette.every(couleur)) e.push('Palette : une liste de couleurs lisibles (ex. ["#1a237e", "#00897b"]).'); }
      else if (noms.indexOf(t.palette) < 0) e.push('Palette inconnue « ' + t.palette + ' » (' + noms.join(', ') + ').');
    }
    if (t.imposerPalette != null && typeof t.imposerPalette !== 'boolean') e.push('imposerPalette : true ou false.');
    if (t.format != null && !format(t.format)) e.push('Format inconnu « ' + t.format + ' » (' + Object.keys(FORMATS).join(', ') + ').');
    if (t.largeurLibelles != null
      && !(typeof t.largeurLibelles === 'number' && t.largeurLibelles >= 30
        && t.largeurLibelles <= 400)) e.push('largeurLibelles : un nombre de pixels entre 30 et 400.');
    if (t.etiquette != null) { if (!(objet(t.etiquette) && texte(t.etiquette.champ))) e.push('Étiquette : { champ } attendu.');
      else colonne(t.etiquette.champ, 'Étiquette', e, cols); }
    if (t.filtre != null && !(objet(t.filtre) && texte(t.filtre.champ))) e.push('Filtre : { champ, valeur } attendu.');
    else if (t.filtre != null) colonne(t.filtre.champ, 'Filtre', e, cols);
    if (t.detail != null) {
      if ((profondeur || 0) >= MAX_NIVEAUX) e.push('Trop de niveaux de détail : ' + MAX_NIVEAUX + ' au plus (ex. région → province → commune).');
      else erreurs(t.detail, cols, (profondeur || 0) + 1).forEach(function (x) { e.push('Détail — ' + x); });
    }
    if (!profondeur) erreursHors(t.horsSelecteurs, e);
    return e;
  }
  function valide(t, cols) { return !erreurs(t, cols).length; }

  // Ancien KPI { libelle, mesure, … } (liste « kpis » séparée, jusqu'à la 0.6.0) → tuile { type: 'kpi', titre, mesure, … }.
  function depuisKpi(k) {
    if (!objet(k)) return k;
    var t = { type: 'kpi' };
    Object.keys(k).forEach(function (c) { if (c === 'libelle') t.titre = k.libelle; else if (c !== 'type') t[c] = k[c]; });
    return t;
  }
  // Configuration d'un jeu { kpis?, tuiles, … } → { tuiles, … } : les anciens KPI deviennent des tuiles « kpi », EN TÊTE et dans
  // leur ordre (la page garde le même aspect : les chiffres clés d'abord). Une configuration sans « kpis » est rendue telle quelle.
  function migrer(c) {
    if (!objet(c) || !Array.isArray(c.kpis)) return c;
    var r = {};
    Object.keys(c).forEach(function (k) { if (k !== 'kpis') r[k] = c[k]; });
    r.tuiles = c.kpis.map(depuisKpi).concat(Array.isArray(c.tuiles) ? c.tuiles : []);
    return r;
  }
  function erreursHors(h, e) { if (h != null && !(Array.isArray(h) && h.every(texte))) e.push('horsSelecteurs : une liste de noms de colonnes.'); }
  // Sélecteur de la page : une colonne du jeu, des valeurs retenues (liste ; vide = toutes), portée facultative.
  function erreursSelecteur(s, cols) {
    var e = [];
    if (!objet(s)) return ['Le sélecteur doit être un objet JSON { champ, valeurs } ou { niveaux, chemins }.'];
    var absente = function (c) { if (cols && cols.indexOf(c) < 0) e.push('Sélecteur : colonne « ' + c + ' » absente des données.'); };
    if (s.niveaux != null) {   // hiérarchie : continent › pays, région › province › commune
      if (!Array.isArray(s.niveaux) || s.niveaux.length < 2 || !s.niveaux.every(texte)) e.push('Sélecteur : « niveaux » doit lister au moins deux colonnes.');
      else s.niveaux.forEach(absente);
      if (s.chemins != null && (!Array.isArray(s.chemins)
        || !s.chemins.every(function (c) { return Array.isArray(c) && c.length >= 1 && c.length <= (s.niveaux || []).length; })))
        e.push('Sélecteur : « chemins » doit être une liste de chemins, ex. [["Europe"], ["Asie", "Japon"]].');
      if (s.champ != null || s.valeurs != null) e.push('Sélecteur : « niveaux » et « champ » ne vont pas ensemble.');
    } else {
      if (!texte(s.champ)) e.push('Sélecteur : la colonne (champ) manque.');
      else absente(s.champ);
      if (s.valeurs != null && !Array.isArray(s.valeurs)) e.push('Sélecteur : « valeurs » doit être une liste.');
    }
    if (s.portee != null && s.portee !== 'choix') e.push('Sélecteur : portée « choix » ou rien (toute la page).');
    return e;
  }

  // ── Colonnes dérivées ──────────────────────────────────────────────────────
  // famille : 'date' (colonne de dates ou de mois), 'nombre' (tranches d'une colonne de nombres), 'pays' (code ou nom de pays),
  //   'jours' (écart en jours entre deux colonnes de dates au jour près : la source, la fin, et la colonne debut)
  var DERIVATIONS = {
    annee: { libelle: 'Année (2025)', nom: 'annee', famille: 'date' },
    trimestre: { libelle: 'Trimestre (2025 T1)', nom: 'trimestre', famille: 'date' },
    semestre: { libelle: 'Semestre (2025 S1)', nom: 'semestre', famille: 'date' },
    mois: { libelle: 'Mois de l’année (1 à 12)', nom: 'mois_num', famille: 'date' },
    tranches: { libelle: 'Tranches (groupes de valeurs : 0 – 14, 15 – 24…)', nom: 'tranche', famille: 'nombre' },
    pays: { libelle: 'Nom du pays (BEL → Belgique)', nom: 'pays_nom', famille: 'pays' },
    sous_continent: { libelle: 'Sous-continent (Europe de l’Ouest, Proche-Orient…)', nom: 'sous_continent', famille: 'pays' },
    continent: { libelle: 'Continent (Europe, Asie…)', nom: 'continent', famille: 'pays' },
    jours: { libelle: 'Jours depuis une autre date (time to do : début → réalisation)', nom: 'time_to_do', famille: 'jours' },
  };
  // Tranche d'un nombre (même règle que StatsKit : tranches contiguës ; une valeur entre la fin d'une tranche et le début de la
  // suivante va dans la première ; égale au début de la suivante, dans la suivante) → son libellé, '' si hors tranches ou illisible.
  function nombreDe(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    var t = String(v == null ? '' : v).trim().replace(/\s/g, '').replace(',', '.');
    return t !== '' && isFinite(+t) ? +t : null;
  }
  function tranche(v, classes) {
    var n = nombreDe(v); if (n == null || !Array.isArray(classes)) return '';
    for (var i = 0; i < classes.length; i++) {
      var c = classes[i], mn = Array.isArray(c) ? c[0] : c.min, mx = Array.isArray(c) ? c[1] : c.max, lib = Array.isArray(c) ? c[2] : c.libelle;
      var suiv = classes[i + 1], mnS = suiv ? (Array.isArray(suiv) ? suiv[0] : suiv.min) : null;
      if ((mn == null || n >= mn) && (mx == null || n <= mx || (mnS != null && n < mnS))) return lib != null ? String(lib) : (mn != null ? mn : '')
        + ' – ' + (mx != null ? mx : '');
    }
    return '';
  }
  // Date ou période → { a: année, m?: mois, t?: trimestre, s?: semestre } ; null si illisible.
  function partiesDate(v) {
    if (v instanceof Date && !isNaN(v)) return { a: v.getFullYear(), m: v.getMonth() + 1 };
    if (typeof v === 'number') return Number.isInteger(v) && v >= 1000 && v <= 9999 ? { a: v } : null;
    var t = String(v == null ? '' : v).trim(), x, m;
    if ((x = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:[ T].*)?$/.exec(t))) m = +x[2];
    else if ((x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t))) return +x[2] >= 1 && +x[2] <= 12 ? { a: +x[3], m: +x[2] } : null;
    else if ((x = /^(\d{4})[-\s]?[TQ]([1-4])$/i.exec(t))) return { a: +x[1], t: +x[2] };
    else if ((x = /^(\d{4})[-\s]?S([12])$/i.exec(t))) return { a: +x[1], s: +x[2] };
    else if (/^\d{4}$/.test(t)) return { a: +t };
    else return null;
    return m >= 1 && m <= 12 ? { a: +x[1], m: m } : null;
  }
  // Date au jour près → millisecondes UTC à minuit (StatsKit.lireDate) ; null pour un mois (« 2025-03 »), une année ou une valeur illisible.
  function jourDe(v) {
    if (typeof v === 'number' && Number.isInteger(v) && v >= 1000 && v <= 9999) return null;
    if (typeof v === 'string' && /^\s*\d{4}(?:[-/.]\d{1,2})?\s*$/.test(v)) return null;
    var x = root.StatsKit ? root.StatsKit.lireDate(v) : null; return x ? x.getTime() : null;
  }
  // Jours entre deux dates (0 = le même jour) ; '' si l'une est illisible ou si la fin précède le début.
  function ecartJours(debut, fin) {
    var a = jourDe(debut), b = jourDe(fin);
    return a == null || b == null || b < a ? '' : Math.round((b - a) / 864e5);
  }
  // Valeur dérivée d'une cellule ('' si la cellule ne donne pas cette information : « 2025 » n'a pas de trimestre).
  // r : la ligne entière (calcul 'jours' : la date de début est lue dans sa colonne d.debut).
  function deriver(calcul, v, d, r) {
    if (calcul === 'tranches') return tranche(v, d && d.classes);
    if (calcul === 'jours') return d && r ? ecartJours(r[d.debut], v) : jourDe(v) != null ? 0 : '';
    if (calcul === 'pays' || calcul === 'sous_continent' || calcul === 'continent') {
      var pa = root.DemoPays ? root.DemoPays.chercher(v) : null;
      return !pa ? '' : calcul === 'pays' ? pa.nom : calcul === 'continent' ? pa.continent : pa.sousContinent;
    }
    var p = partiesDate(v); if (!p) return '';
    var tr = p.t || (p.m ? Math.ceil(p.m / 3) : null), se = p.s || (tr ? Math.ceil(tr / 2) : null);
    if (calcul === 'annee') return p.a;
    if (calcul === 'trimestre') return tr ? p.a + ' T' + tr : '';
    if (calcul === 'semestre') return se ? p.a + ' S' + se : '';
    if (calcul === 'mois') return p.m || '';
    return '';
  }
  // cols : colonnes existantes SANS la colonne dérivée elle-même (son nom ne doit pas en écraser une autre).
  function erreursDerivee(d, cols) {
    if (!objet(d)) return ['La colonne dérivée doit être un objet JSON { nom, source, calcul }.'];
    var e = [];
    if (!texte(d.nom)) e.push('Colonne dérivée : le nom (nom) manque.');
    else if (cols && cols.indexOf(d.nom.trim()) >= 0) e.push('Colonne dérivée : « ' + d.nom + ' » existe déjà.');
    else if (d.nom !== d.nom.trim()) e.push('Colonne dérivée : nom sans espace au début ni à la fin.');
    if (!texte(d.source)) e.push('Colonne dérivée : la colonne source (source) manque.');
    else if (cols && cols.indexOf(d.source) < 0) e.push('Colonne dérivée : la colonne source « ' + d.source + ' » n’existe pas.');
    if (!propre(DERIVATIONS, d.calcul)) e.push('Colonne dérivée : calcul inconnu (' + Object.keys(DERIVATIONS).join(', ') + ').');
    else if (d.calcul === 'tranches') erreursClasses(d.classes, 'Colonne dérivée (tranches)', e);
    else if (d.calcul === 'jours') {
      if (!texte(d.debut)) e.push('Colonne dérivée (jours) : la colonne de la date de début (debut) manque.');
      else if (d.debut === d.source) e.push('Colonne dérivée (jours) : la date de début doit être une autre colonne que la source.');
      else if (cols && cols.indexOf(d.debut) < 0) e.push('Colonne dérivée (jours) : la colonne de début « ' + d.debut + ' » n’existe pas.');
    }
    return e;
  }
  function resumeDerivee(d) {
    if (d.calcul === 'jours') return d.nom + ' = jours de « ' + d.debut + ' » à « ' + d.source + ' »';
    return d.nom + ' = ' + ((DERIVATIONS[d.calcul] || {}).libelle || d.calcul).replace(/ \(.*\)$/, '').toLowerCase() + ' de « ' + d.source + ' »'
      + (d.calcul === 'tranches' && Array.isArray(d.classes) ? ' (' + d.classes.length + ' tranches)' : '');
  }
  // Ordre naturel des valeurs d'une colonne dérivée : tranches dans leur ordre, sous-continents et continents dans celui du
  // référentiel ; null sinon (ordre des valeurs ou de la mesure, comme toute colonne).
  function ordreDerivee(d) {
    if (!d) return null;
    if (d.calcul === 'tranches' && Array.isArray(d.classes)) return d.classes.map(function (c) { return tranche(Array.isArray(c)
      ? (c[0] != null ? c[0] : c[1]) : (c.min != null ? c.min : c.max), d.classes); });
    if (d.calcul === 'sous_continent' && root.DemoPays) return root.DemoPays.SOUS_CONTINENTS.map(function (x) { return x.nom; });
    if (d.calcul === 'continent' && root.DemoPays) return root.DemoPays.CONTINENTS.slice();
    return null;
  }
  // Tranches d'après des bornes (« 15 ; 25 ; 35 ») : nombres entiers → [0, 14], [15, 24]… ; sinon [a, b] (b va à la suivante).
  // debut : plus petite valeur (libellé de la 1re tranche) ; unite : ajoutée aux libellés (« ans » : « 0 – 14 ans », « 75 ans et + »).
  function classesDepuisBornes(bornes, debut, entiers, unite) {
    var b = bornes.slice().sort(function (x, y) { return x - y; }).filter(function (x, i, l) { return i === 0 || x !== l[i - 1]; });
    var u = unite ? ' ' + String(unite).trim() : '', f = function (n) { return Number(n.toFixed(6)).toLocaleString('fr-BE'); }, out = [];
    var bas = debut != null && (!b.length || debut < b[0]) ? debut : null;
    if (bas != null || !b.length) out.push([null, b.length ? (entiers ? b[0] - 1 : b[0]) : null,
      b.length ? f(bas) + ' – ' + f(entiers ? b[0] - 1 : b[0]) + u : 'Toutes']);
    b.forEach(function (x, i) {
      var fin = b[i + 1];
      out.push(fin == null ? [x, null, f(x) + u + ' et +'] : [x, entiers ? fin - 1 : fin, f(x) + ' – ' + f(entiers ? fin - 1 : fin) + u]);
    });
    return out;
  }

  root.DemoSpec = { entreeChamp: entreeChamp, champsDuJeu: champsDuJeu, avecChamps: avecChamps, libelleValeur: libelleValeur, nomColonne: nomColonne,
    erreursChamps: erreursChamps, erreursSourceJeu: erreursSourceJeu,
    resumeChamp: resumeChamp, DERIVATIONS: DERIVATIONS, partiesDate: partiesDate, deriver: deriver, tranche: tranche,
      jourDe: jourDe, nombre: nombreDe, ordreDerivee: ordreDerivee, classesDepuisBornes: classesDepuisBornes, erreursDerivee: erreursDerivee,
        resumeDerivee: resumeDerivee, TYPES: TYPES, ORIENTABLES: ORIENTABLES, MESURES: MESURES, FORMATS: FORMATS, versConfig: versConfig,
          lignesDe: lignesDe, valide: valide, erreurs: erreurs, depuisKpi: depuisKpi, migrer: migrer, erreursSelecteur: erreursSelecteur,
            format: format, fond: fond };
})(typeof window !== 'undefined' ? window : globalThis);
