# Changelog

Toutes les évolutions notables de StatsKit. Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/) ;
numéros de version [SemVer](https://semver.org/lang/fr/) (`StatsKit.version`).

## [Non publié]

## [0.17.1] — 2027-01-01

Version corrective, compatible avec la 0.17.0 : deux défauts corrigés, aucune option ajoutée, rien à changer en mettant à jour.

### Corrigé
- **Infobulles** : un libellé venu des données (catégorie, série, nom d'un point, d'une barre de Gantt, d'un nœud, d'une zone de
  carte, nom de colonne) s'affiche sur une seule ligne. Un retour à la ligne, une tabulation ou un caractère de contrôle (cellule
  CSV sur plusieurs lignes) devient une espace, au lieu de passer pour une mesure de plus. Les clés (`cle`) ne changent pas ; les
  textes écrits par la configuration (`info`, `infobulle`, annotations) gardent leurs retours à la ligne.
- **Export PNG** : le dessin d'un `<canvas>` placé dans l'élément exporté figure dans l'image (place vide avant). Un canvas que
  le navigateur interdit de lire (image d'un autre site) reste vide, sans bloquer l'export.

## [0.17.0] — 2027-01-01

Version mineure, compatible avec la 0.16.0 : quatre types de graphique (`radar`, `resultat`, `graphe`, `constat`) et des
options (variation et objectif d'un KPI, lignes de référence et annotations, mise en forme conditionnelle des tableaux, source
et date des données, éléments retenus) s'ajoutent ; rien ne change sans eux. Changement visible sans rien régler : dans les
barres empilées 100 % horizontales, le pourcentage d'un segment s'affiche en entier ou pas du tout, jamais coupé. À vérifier en
mettant à jour : une fonction `auClic` qui rend `false` empêche maintenant l'ouverture du détail (valeur ignorée avant).

### Ajouté
- **Tuile « constat »** (`type: 'constat'`) : des phrases qui disent le chiffre clé, recalculées sur les lignes de la tuile
  (filtres compris). Sans `phrases`, écrites d'après ce qui est calculable : chiffre et évolution par rapport à la période
  précédente (`comparer`, comme un KPI : `periode`, `valeur`, `lignes`, `sens`, `affichage`), premier et dernier d'une
  `dimension` (part du total), plus forte hausse et baisse ; `sujet` en début de phrase. `phrases` : texte, liste ou fonction,
  avec des trous `{valeur}`, `{evolution}`, `{premier}`… (`StatsKit.trousConstat`) ; une phrase au trou incalculable est retirée.
  Liseré vert ou rouge selon que l'évolution est favorable ; 1ʳᵉ phrase mise en avant, les autres en liste. Textes `constat…`.
  Démo : type « Constat » du formulaire (sujet, classement, période, sens, phrases), validation JSON (trous inconnus nommés),
  exemples « À retenir : population » (jeu D) et « Chômage : le point du mois » (jeu C), ajoutés aux tableaux de bord
  enregistrés ; suit les sélecteurs et le filtrage croisé. Nouvelle suite `demo-constat`.
- **Filtrage croisé** : un clic sur un élément d'une tuile filtre toutes les autres tuiles de la démo sur ses valeurs (case
  d'une heatmap ou d'un tableau croisé : ses deux valeurs) ; la tuile cliquée garde ses lignes, sa légende et son tri, marque
  l'élément et ouvre son détail ; Ctrl / ⌘ + clic pour plusieurs éléments ; pastille « 🔗 » dans la barre des filtres (✕),
  rappel sous le titre des tuiles filtrées ; case « Filtrage croisé » par tuile (`filtreCroise: false`). Bibliothèque :
  config `retenus` (éléments marqués, les autres estompés, `aria-pressed`), `api.retenir(cles)` sans redessin,
  `auClic(item, bloc, evenement)` qui peut rendre `false` (pas de détail). Nouvelle suite `demo-filtre-croise`.
- **Source et date des données** : pied de tuile `source` (texte, ou `{ texte, lien }` : seul un lien http(s) est
  cliquable) et `date` (`'AAAA-MM-JJ'`, `'AAAA-MM'`, `Date`, texte libre, ou `{ champ, libelle? }` : la valeur la plus
  récente de la colonne, qui suit les filtres), noms de mois dans la langue de la page ; `pied: 'image'` : seulement dans
  l'image exportée, qui s'allonge d'autant ; `StatsKit.pied(config, lignes)` pour un pied hors d'une tuile. Textes
  `piedSource`, `piedDate`, `piedPeriode`. Démo : onglet Tableau › « Source et date » (source, lien, date fixe ou d'une
  colonne, aperçu, validation), source affichée sous le titre du tableau de bord et en bas de l'image exportée de chaque
  tuile (case dans l'onglet Apparence pour la retirer), source propre d'une tuile en JSON ; gardée avec la configuration,
  rétablie par « Tuiles d'origine », exportée et relue dans le classeur (ligne `source`) ; un fichier importé reçoit son
  nom et sa date d'import ; jeux A à H : source fictive et dernière période (C, D, F, H). Nouvelle suite `demo-source`.
- **Mise en forme conditionnelle des tableaux** (`miseEnForme`) : par colonne de mesure d'une table, ou sur les cases
  d'un tableau croisé — barres de données (depuis un axe, négatifs d'une autre couleur), échelle de couleur, règles
  (`si` `<` `<=` `>` `>=` `=` `!=`, couleur, fond, gras ; la 1ʳᵉ vraie s'applique) et icônes ▲ ● ▼ (seuils ou tiers
  automatiques, `sens: 'baisse'`, forme et couleur, texte pour lecteurs d'écran, légende des seuils). Totaux jamais mis en
  forme ; avec `chaleur`, l'échelle du croisé est gardée. Démo : champs « Mise en forme » (style, sens, règle) de l'onglet
  Apparence, validation JSON, tuile d'exemple « Sous-continents en 2025 : repères » (jeu D, ajoutée aux tableaux de bord
  enregistrés). Textes `mefHaut`, `mefMoyen`, `mefBas`, `mefLegende`.
- **Lignes de référence et annotations.** `references` trace des lignes (valeur fixe, ou moyenne, médiane, minimum,
  maximum calculés sur les valeurs tracées) et des zones (`de`, `a`), avec libellé, couleur et style (tirets, plein,
  pointillés) ; l'échelle s'étend pour les montrer. `annotations` marque une catégorie de l'axe horizontal (trait et texte
  étagés) ou un point d'un nuage. Barres (horizontales : un trait par barre), histogramme, lignes, aires, barres + ligne
  (axe de droite compris), nuage (lignes verticales aussi) ; infobulles reprises par les lecteurs d'écran. Démo : champs
  « Ligne de référence » et « Annotations » (autres réglages du JSON gardés), validation JSON, tuile « Chômage moyen :
  repères » du jeu C.
- **KPI : variation et objectif.** `comparer` compare le chiffre à la période précédente (`periode: 'annee'` : le chiffre porte sur
  la dernière période, la référence sur la précédente), à une valeur fixe ou à des lignes de référence : « ▲ +12,5 % vs 2024 »,
  en % (défaut), en écart, les deux, ou en points (défaut d'une part). `sens` : hausse favorable (défaut, vert), baisse favorable
  (charges, délais, émissions) ou neutre ; signe, flèche et « favorable / défavorable » pour les lecteurs d'écran, la couleur n'est
  jamais seule ; référence dans l'infobulle. `objectif` : « Objectif 90 % · 95 % » et une barre de progression (atteint : vert et
  coché ; plafond dépassé : rouge). Un chiffre seul, chaque mesure d'un KPI à plusieurs mesures, un chiffre par valeur (contre sa
  valeur de la période précédente), et `StatsKit.indicateurs`. Démo : champs du formulaire d'un indicateur, validation JSON, tuile
  « 2025 par rapport à 2024 » du jeu D.
- **Exemple `exemples/neo4j/` : graphe de connaissances Neo4j + StatsKit.** Serveur Node + Express ou Python + FastAPI (même
  API) : identifiants dans `.env`, requêtes Cypher en lecture et paramétrées, une ligne par relation pour la tuile `graphe`,
  voisinage d'un nœud à 1 ou 2 sauts, liste des nœuds ; page avec la tuile graphe et les relations par type ; mode démo sans
  Neo4j ; petit graphe inventé à charger (`exemple.cypher`, rejouable). Vérifié sur Neo4j 5 Community.
- **Type `graphe` : graphe de connaissances** : entités (nœuds) reliées par des relations nommées (flèches), une ligne par relation
  (`source`, `cible`, `relation`, `typeSource`, `typeCible`). Nœuds colorés par type (`couleurs`, légende cliquable), taille selon les
  relations ; lignes répétées regroupées en une flèche plus épaisse (compte ou somme), arcs pour plusieurs relations entre deux
  nœuds, boucle. Disposition par forces déterministe, morceaux séparés rangés côte à côte, cadre en portrait sur tuile étroite. Clic
  ou Entrée sur un nœud : lui, ses voisins et leurs relations en avant ; détail au clic (nœud ou flèche). « Centrer sur » dans la
  tuile : voisinage d'un nœud à 1 ou 2 sauts (`centre`, `sauts`). `maxNoeuds` (150, les plus reliés, avec une note), `etiquettes`.
  Relations, voisins et lignes du détail d'un nœud calculés sur les flèches affichées (types masqués, voisinage, limite). Nœuds
  nommés au clavier, liste des relations pour les lecteurs d'écran.
- **Démo : jeu H « graphe de connaissances (fictif) »** : personnes, organisations, projets, technologies et villes inventés
  (142 relations) ; graphe, KPI, relations par type, technologies les plus maîtrisées ; sélecteur de relation. Formulaire : type
  « Graphe de connaissances » (source, cible, relation, types ; colonnes devinées d'après leur nom) ; validation JSON.
- **Type `resultat` : compte de résultat** (états financiers) : tableau du réel et de sa comparaison (budget ou année précédente),
  réel en cascade (un poste part du cumul, une somme `total` de 0), écart en barres vertes (favorable) ou rouges (défavorable) et en
  %, ratios en % (écart en points), intertitres, commentaires numérotés repris à côté du tableau. Lignes : postes (`compte`), sommes
  de lignes au-dessus (`somme`, une charge `cout: true` compte en moins et inverse le sens de l'écart ; `inverse: true` pour une
  dette), ratios (`ratio`), intertitres (`titre`) ; onglets (`etats`, `stock: true` pour un bilan : mois seul). Sélecteurs dans la
  tuile : onglet, année, mois, mois seul ou cumul depuis janvier, budget ou N-1 (focus gardé, détail refermé). Détail au clic : les
  lignes du poste de janvier au mois choisi (réel et comparaison). Montants compacts (« 13,4 M ») ou entiers (`compact: false`).
- **Démo : jeu G « finances fictives »** : trois entités, réel (jusqu'en octobre 2025) et budget par mois ; tuile « États
  financiers » (compte de résultat, flux de trésorerie, bilan), KPI du chiffre d'affaires réel et budget, courbe du chiffre
  d'affaires, tableau croisé compte × scénario ; sélecteur d'entité. Formulaire : type « Compte de résultat » (colonne des comptes,
  des mois, scénario deviné ; une ligne par compte et un total, le reste dans le JSON) ; validation JSON des lignes et des onglets.
- **Type `radar` : graphique en radar** (en toile d'araignée) : un profil sur 3 à 12 axes, sur une échelle commune ; un polygone par
  valeur de `series` (couleurs, « Autres », légende cliquable), ou un seul sans série, sa valeur écrite sous le nom de chaque axe.
  Axes, au choix : les valeurs de la `dimension` (top N, ordre, classes ; toute mesure ; clic sur un axe : détail de ses lignes), ou
  une colonne numérique par axe, `variables: [{ champ, libelle? } | 'champ', …]` (la mesure, moyenne par défaut, ou médiane,
  somme, minimum, maximum, part `{ valeur }`, porte sur chaque colonne ; clic sur un polygone : détail de ses lignes). `min`, `max` :
  bornes de l'échelle (défaut : de 0, ou de la plus petite valeur si elle est négative, à une valeur ronde ; 100 pour une part) ;
  `decimales`, `suffixe`, `format` comme une jauge. Une moyenne sans donnée n'a pas de point : le contour s'interrompt et le
  polygone n'est pas rempli, jamais un faux 0. Une valeur au-delà d'une borne fixée est posée sur le bord, l'infobulle garde la vraie
  valeur. Refus expliqués : moins de 3 ou plus de 12 axes, maximum sous le minimum. Infobulle sur chaque point et sur chaque axe,
  liste pour les lecteurs d'écran, noms d'axes cliquables d'au moins 44 × 44 px.
- **Démo** : type « Radar » dans le formulaire (axes : valeurs de la dimension ou colonnes cochées ; bornes de l'échelle), validation
  du JSON, et une tuile d'exemple dans le jeu D (« Accès à internet par niveau de revenu (2025) » : un axe par continent, un polygone
  par niveau de revenu, clic sur un continent : ses pays).
- Tests : `demo-graphiques` (profil seul, séries avec une case absente, colonnes, légende, détail, refus, échelle) et
  `demo-formulaire-kpi` (formulaire, validation).

### Corrigé
- **Barres empilées 100 % : pourcentages coupés sur tuile étroite.** Sur un téléphone, le texte d'un segment trop étroit
  (« 13 % ») passait sur deux lignes et s'affichait coupé. Il reste maintenant sur une ligne et n'est affiché que s'il tient en
  entier, à toute largeur (l'infobulle garde la valeur) (`demo-graphiques`).
- Démo : le bouton « Tuiles d'origine » n'existait que dans l'onglet Graphiques ; un jeu modifié depuis l'onglet Tableau
  (colonnes dérivées, libellés, colonnes, source — ex. jeu D) ne pouvait pas y être rétabli. Il est aussi dans l'onglet
  Tableau et dans le menu ⋯ du jeu, affiché dès que le jeu livré est modifié ; le focus va ensuite sur « Annuler ».
- Exemple `exemples/neo4j/` : le centre est cherché avec la même règle que le nom affiché et proposé (`name`, `nom`,
  `title`, `titre`, sinon l'identifiant interne), en Node et en Python : un nœud nommé seulement par `title` ou `titre`
  n'est plus « introuvable ». Page : une nouvelle demande annule la précédente et seule la dernière réponse est affichée
  (une réponse lente ne remplace plus le graphe demandé ensuite) ; graphe marqué `aria-busy` pendant le chargement.
- Démo : la tuile d'exemple « 2025 par rapport à 2024 » (jeu D) n'apparaissait pas dans un tableau de bord gardé par une
  version antérieure aux « vues » : elle manquait à la liste des exemples récents.
- **Compte de résultat : détail d'une somme.** Ventes 100 et charges 60 : le tableau affichait bien 40 pour la marge, mais son
  détail additionnait les montants bruts (160). Les lignes passées au détail d'une somme gardent maintenant le traitement des
  charges : montant d'une charge (`cout`) changé de signe, somme `cout` inversée, sur des copies (données d'origine intactes).
- **Démo : validation JSON du radar, `top: 12` sans `autres`.** La bibliothèque ajoute « Autres » par défaut : `top: 12` donnait
  13 axes, puis un refus au dessin. La validation compte cet axe sauf si `autres: false` est indiqué.
- **Démo : nouvelles tuiles d'exemple absentes d'un jeu où une proposition avait été ignorée.** « Ignorer » une proposition du
  bandeau, sans autre modification, gardait dans le navigateur une copie des tuiles d'origine sans la liste des tuiles déjà vues.
  Une version suivante de la démo n'y ajoutait donc plus ses nouvelles tuiles d'exemple (ex. la matrice du jeu D) : elles
  n'apparaissaient qu'en navigation privée. Cette liste est maintenant gardée, et les configurations déjà enregistrées ainsi reçoivent
  les nouvelles tuiles au prochain chargement (message « Nouvelles tuiles d'exemple ajoutées »).
- **Radar : le détail suit la légende.** Une série choisie dans la légende ne filtrait que les polygones : le détail d'un axe gardait
  les lignes de toutes les séries et leur valeur commune (A = 10, B = 90 → 50 au lieu de 10). Les éléments du détail sont maintenant
  réduits aux séries visibles, leur valeur recalculée sur elles ; en colonnes, seuls les polygones visibles (`demo-graphiques`).
- **Démo : radar sur une dimension de plus de 12 valeurs.** Le formulaire créait 12 valeurs + « Autres », soit 13 axes, que la
  validation acceptait mais que le rendu refusait. Il crée maintenant 11 valeurs + « Autres » (12 axes) ; la validation JSON refuse
  plus de 12 axes (`top` de 11 au plus avec « Autres », 12 sans) (`demo-formulaire-kpi`).
- **Démo : matrice et radar absents d'un tableau de bord modifié avant le 13 décembre** (configuration sans liste des tuiles déjà
  vues, jamais rouverte depuis). Une telle configuration croyait déjà vues toutes les tuiles d'origine actuelles, sauf celles de la
  liste des tuiles d'exemple récentes, où la matrice et le radar du jeu D manquaient. Ils y sont ajoutés (et un commentaire rappelle
  d'y ajouter toute future tuile d'exemple d'un jeu existant) ; test de non-régression (`demo-memoire`).
- Treemap : son SVG porte la classe `sk-treemap` (ses tuiles cliquables, dont la taille est la donnée, sont l'exception
  tactile prévue par l'accessibilité).

## [0.16.0] — 2026-12-24

Version mineure, compatible avec la 0.15.0 : un type de graphique (`matrice`) et une option des barres en % (`echelle`)
s'ajoutent ; rien ne change sans eux. Changements visibles sans rien régler : dans les barres horizontales et divergentes, la
colonne des valeurs a la largeur de la plus longue valeur, sur une ligne, et toutes les pistes ont la même longueur ; l'export
PNG des graphiques à clés composées (heatmap, tableau croisé…) fonctionne.

### Ajouté
- **Barres en % (`barres100`), échelle de la piste** : `echelle: 'total'` (défaut, inchangé) | `'max'` (la plus forte part
  remplit la piste) | `'max-arrondi'` (piste de 0 % à la dizaine au-dessus de la plus forte part, 5 % sous 5 % ; borne
  « 0% … 40% » écrite sous les pistes, hors des lignes `.sk-ligne`, masquée aux lecteurs d'écran). Avec l'échelle au total,
  la plus forte part (souvent un tiers) laissait deux tiers de piste vides. Barres horizontales ; en colonnes, l'axe suit déjà
  le maximum.
- Tests : `demo-graphiques` (trois échelles, valeur inconnue, bornes de 0,4 % à 100 %, colonne des valeurs : parts, grands
  nombres, carte étroite, divergentes).
- **Type `matrice` : matrice de nuages de points** (scatter plot matrix). `variables: [{ champ, libelle? } | 'champ', …]` (2 à 8
  colonnes numériques) : un nuage pour chaque paire de colonnes, et sur la diagonale l'histogramme de la colonne, empilé par
  catégorie. Comme le nuage : couleur par `dimension` ou `series`, légende cliquable qui filtre toutes les cases, `etiquette`
  dans l'infobulle des points. Au-delà de `maxPoints` (800), échantillon régulier signalé. Une ligne sans valeur lisible dans une
  colonne compte dans les histogrammes des autres colonnes et n'est retirée que des nuages qui lisent cette colonne. Infobulles des
  points écrites au survol, quel que soit leur nombre (attribut `data-sk-tipf`, texte calculé par le graphique). Pour les lecteurs
  d'écran, un résumé : chaque colonne (nombre de valeurs, minimum, médiane, maximum) et chaque paire (corrélation de Pearson).
  Cases d'au moins 48 px : sur une tuile étroite (téléphone), la grille défile à l'horizontale dans une zone focusable et nommée.
  Moins de 2 ou plus de 8 colonnes : message à la place du graphique.
  Démo : exemple dans le jeu D (PIB, espérance de vie, internet, population par pays, couleur = continent) ; au formulaire, une
  case à cocher par colonne numérique (2 à 6) ; à la modification, les colonnes gardées conservent leur place et leur libellé.
- **Démo : jeu F — suivi d'enquête (fictif)** : 120 ménages de trois enquêtes, avec les colonnes de la feuille « Détail ménages »
  de statbel-app (période, méthode, statut, `realise`, date du statut, visites). Il montre le KPI « ⏱️ Time to do » sans rien
  importer : délai moyen des ménages réalisés, et dessous la médiane et le nombre de ménages, sur la colonne dérivée
  `time_to_do`. Aussi : statuts (anneau, barres 100 % par enquête), time to do par enquête, répartition des délais par semaine.
- **Démo : time to do** (jours entre le début de la période et la réalisation). Nouveau calcul de colonne dérivée « Jours depuis
  une autre date » : la date de début est lue dans une autre colonne de la même ligne (`{ nom: 'time_to_do', source: 'date_statut',
  calcul: 'jours', debut: 'periode_debut' }`) ; 0 le même jour, cellule vide si une date manque ou si la fin précède le début.
  À l'import d'un export d'enquête Statbel (`periode_debut`, `date_statut`, `realise`), le bandeau propose la colonne et une tuile
  KPI « ⏱️ Time to do » comme dans statbel-app : le délai moyen, et dessous « médiane 4 j · 89 ménages », sur `realise` = 1. La colonne de
  début est protégée comme une source (retrait, configuration gardée, réimport). Onglet Qualité : dates illisibles ou fin avant
  le début signalées.
- **Démo : texte sous le chiffre d'un KPI** (`sousTexte`, champ « Texte sous le chiffre » du formulaire) : texte fixe, ou recalculé
  sur les lignes de la tuile (filtre et sélecteurs compris) avec `{moyenne}`, `{mediane}`, `{min}`, `{max}`, `{somme}` de la colonne
  de la mesure (au format du chiffre), `{n}` (valeurs renseignées) et `{lignes}`.
- **Démo : plein écran d'une tuile** (menu ⋯ › « ⛶ Plein écran », sur ordinateur comme sur téléphone) : le graphique est
  redessiné sur toute la fenêtre, avec son titre, sa note de filtre et son bouton d'image. Une carte ou un nuage plus haut que
  la fenêtre est rétréci pour tenir sans défiler ; il est redessiné quand on tourne le téléphone. Infobulles et clics restent
  actifs (l'infobulle passe au-dessus du calque). Échap, « ✕ Fermer » ou le bouton retour du navigateur (ou du téléphone)
  referment, et le focus revient au « ⋯ » de la tuile. Pas proposé pour un KPI à un seul chiffre.
- **Démo : plein écran en paysage sur Android** : sur un téléphone tenu droit, un graphique nettement plus large que haut
  (courbes, aires, combiné, nuage, bulles, histogramme, carte du monde ; pas une jauge) s'ouvre en vrai plein écran du
  navigateur et passe en paysage. L'infobulle est logée dans la vue pour rester visible. Le retour d'Android, « ✕ Fermer » ou
  le retour du navigateur referment la vue et rendent l'orientation. Si le navigateur refuse le paysage (iPad) ou le plein écran
  (iPhone), la vue reste le calque habituel.

### Modifié
- **Barres horizontales et divergentes, colonne des valeurs** : les lignes forment une grille (`.sk-barres-grille`, `subgrid`) ;
  la colonne des valeurs prend la largeur de la plus longue valeur, sur une ligne, et toutes les pistes ont la même longueur
  (ligne zéro des divergentes alignée). Quand la place manque, le libellé rétrécit d'abord ; la piste garde au moins 32 px.
  « 81 (36%) » passait sur deux lignes dans une carte étroite ou une image exportée, et une valeur plus courte allongeait la
  piste de sa ligne. Navigateur sans `subgrid` : disposition précédente.
- **Démo : liste des jeux par ordre alphabétique** (menu des jeux en haut de page, et liste « Données » du formulaire après le jeu
  courant) : accents et majuscules ignorés, nombres dans l'ordre (« Loyers 2 » avant « Loyers 10 »). Un jeu renommé change de place.
- **Démo : « Pleine largeur » masqué sur téléphone** : la grille n'y a qu'une colonne, l'option n'avait aucun effet.

### Corrigé
- **Infobulle d'un nuage coloré par une dimension, sans série** : la catégorie était écrite deux fois (« région : Flandre » puis
  « : Flandre »). Elle ne l'est plus qu'une fois ; avec une série, la série reste rappelée sous la dimension.
- **Démo, « Annuler » d'une suppression de jeu** : cliqué deux fois de suite, il rétablissait le jeu deux fois (deux entrées du même
  jeu dans la liste). Le bouton d'action d'un message ne s'exécute plus qu'une fois, et la restauration ne remet pas un jeu déjà
  présent. Menus déroulants : un seul écouteur de clic sur la page pour tous les menus.
- **Démo, référentiel des pays** : le Royaume-Uni et la Grèce avaient pour code ISO2 un texte `^GB$|^UK$` / `^GR$|^EL$` au lieu de
  `GB` / `GR` : « GB » et « GR » n'étaient pas reconnus (colonne dérivée pays, contrôle de qualité), et le code ISO2 rendu était
  ce texte. Codes ISO2 corrigés ; « UK » et « EL » (codes d'Eurostat) reconnus comme alias.
- **Démo, import** : une colonne nommée « constructor » ou « toString » garde son nom (elle devenait « constructor (2) ») ; un jeu
  lié de référence « toString » est bien lu. Contrôle de qualité : une telle colonne n'est plus prise pour une colonne dérivée.
- **Démo, palette de la page** : nom de palette lu comme propriété propre de `StatsKit.PALETTES`.
- **Export PNG** : les styles par défaut du navigateur sont gardés d'un export à l'autre (une lecture par balise pour toute la
  page) ; le cadre de lecture n'est créé qu'au besoin. Barres à 100 % : couleur du segment assainie une seule fois.
- **Démo, formulaire** : l'instantané des champs (qui rend la tuile telle quelle quand rien n'a bougé) est une liste JSON au lieu
  de valeurs jointes par `\u0001` : une valeur collée qui contiendrait ce caractère ne peut plus fausser la comparaison.
  Commentaires : les trois cas de fusion de la mesure (`formulaire.js`), l'ordre d'insertion d'un jeu importé et de ses jeux liés
  (`importer.js`), les libellés de la carte du jeu D posés sur la carte par code ISO3, nommée explicitement (`donnees-demo.js`).
- **Démo, styles** : pastilles de couleur des libellés à 44 × 44 px en tactile (38 px avant) ; arrondis de 4, 6, 8 et 10 px
  remplacés par les jetons `--rayon-xs` / `-s` / `-m` / `-l` (contrôle de qualité, colonnes retirées, libellés et couleurs,
  menu de tuile…).
- **Audit de la démo (rédigé sur la 0.14.2, vérifié sur la 0.15.0)** :
  - *Import* : l'avertissement « Ce navigateur n'a pas pu garder le jeu » est ajouté au message sans en retirer le bouton
    (« Afficher toutes les lignes »).
  - *Formulaire KPI* : « Chiffre en couleur » et « … cumulée » sont des cases alignées comme les autres (case puis libellé).
  - *Onglet Tableau* : la colonne triée porte `aria-sort` ; après un tri ou un changement de page, le focus reste sur le bouton
    (il était perdu, le tableau étant redessiné).
  - *JSON des tuiles* : les couleurs sont vérifiées avec la même règle que StatsKit (`rgb(…;…)` refusé ; `hwb`, `lab`, `oklch`,
    `var(--x, repli)` acceptés ; `inherit` refusé).
  - *Menu ⋯ d'une tuile* : Tab rend le focus au « ⋯ » et la tabulation continue depuis la tuile (au lieu de la fin de la page).
  - *Export CSV d'une tuile* : un texte commençant par `=`, `+`, `-` ou `@` est préfixé d'une apostrophe, pour qu'un tableur ne
    l'exécute pas comme une formule.
  - *Colonnes retirées* : la valeur d'un filtre égale au nom d'une colonne ne compte plus comme un usage de cette colonne.
  - *Robustesse* : dictionnaires sans prototype (`auto.js`, `tableau.js`, `selecteurs.js`) pour une colonne ou une valeur nommée
    « constructor » ; échappement toujours actif et aperçu des couleurs construit sans HTML (`dictionnaire.js`) ; `CSS.escape`
    du nom de fond (`fonds.js`).
  - *Styles* : liserés du contrôle de qualité et menu de tuile sur les jetons du thème (lisibles en sombre) ; boutons ↑↓ des
    libellés à 44 px de large en tactile.
- **Inventaire des corrections 0.15.0** :
  - *Couleurs* : les mots-clés CSS `inherit`, `initial`, `unset`, `revert` ne sont plus acceptés comme couleur (retirés comme
    une couleur illisible). Les couleurs illisibles sont retirées jusqu'à 16 niveaux de configuration (8 avant).
  - *Heatmap et tableau en chaleur* : sur une couleur de base claire (jaune…), le texte des cases intenses reste foncé au lieu de
    passer en blanc illisible (même règle `encreSur()` que le treemap).
  - *Treemap* : la couleur de chaque tuile vient de son rang, posé pendant le découpage, au lieu d'une recherche dans la liste
    pour chaque tuile (temps quadratique sur des centaines de tuiles).
  - *Table* : la ligne de total collée en bas passe au-dessus des cellules au défilement (`z-index`).
  - *Démo, menu ⋯ du jeu* : une flèche dans un menu sans entrée visible ne lève plus d'erreur ; Tab referme le menu et la
    tabulation repart du bouton ; le menu se referme aussi quand le focus le quitte autrement.
  - *Démo, confirmation* : après l'action, si le focus est perdu, il revient à l'élément d'origine encore visible, sinon au message.
  - *Démo, propositions de séries* : une valeur « constructor » ou « toString » n'est plus ignorée.
  - README : version documentée en tête, `var(--nom)` (valeur définie par la page hôte), suites `demo-acces` et `demo-graphiques`.
- **Tests plus rapides** : l'aide `tuile()` des tests ouvrait le menu ⋯ pendant un défilement (celui d'un enregistrement,
  ou celui de Playwright amenant le bouton à l'écran) ; l'évènement « scroll », qui arrive une image plus tard, refermait le menu
  et chaque relance coûtait environ 2 s (11 relances sur 15 dans `demo-formulaire-kpi`). Le bouton est maintenant amené à l'écran,
  puis la page attendue immobile, avant le clic. `demo-formulaire-kpi` passe de 43 à 19 s seule, `demo-formulaire` de 35 à 21 s.
  `npm test` lance aussi les suites les plus longues du dernier passage en premier. Sur 4 cœurs : environ 79 s → 65 s.
- **Export PNG des graphiques à clés composées** (heatmap, tableau croisé, bulles par série, et toute case ou bulle cliquable
  qui croise deux valeurs) : il échouait dans tous les navigateurs et retombait sur un fichier SVG qui ne s'ouvrait pas non
  plus. Le séparateur interne de ces clés (`\u0001`, dans `data-sk-cle`) est interdit en XML : l'image intermédiaire était
  refusée. Les caractères interdits en XML sont retirés de l'image (pas de la page). Vérifié dans Chromium, Firefox et
  WebKit (moteur de Safari) : les 119 tuiles des cinq jeux de la démo, thèmes clair et sombre, s'exportent en PNG, aux mêmes
  dimensions et identiques à l'œil d'un navigateur à l'autre (seul le lissage des polices diffère).

## [0.15.0] — 2026-12-16

Version mineure, compatible avec la 0.14.2 : une option de carte (`cadrageSans`) et deux variables CSS (`--sk-carte-fond`,
`--sk-carte-trait`) s'ajoutent ; rien ne change sans elles. Un seul changement visible sans rien régler : un nuage de bulles ou
une carte en points de plus de 40 éléments écrit désormais les noms qui ont la place (avant : aucun).

### Ajouté
- Carte : `cadrageSans: ['RUS']` — zones (valeurs de `cleFond`) ou points (valeurs de la dimension) dessinés mais ignorés par
  le cadrage. Ex. l'Europe filtrée ne s'étire plus jusqu'au Pacifique : la Russie reste colorée, coupée au bord. Si la liste
  exclut tout, elle est ignorée.
- Variables CSS `--sk-carte-fond` (zones sans valeur, pastille « sans donnée » ; défaut : couleur de piste, inchangé) et
  `--sk-carte-trait` (frontières ; défaut : couleur de surface).
- Démo : fond de carte plus soutenu (`#d9e0d6` en thème clair, `#33443c` en sombre), mieux visible sur un écran d'ordinateur ;
  la tuile « Espérance de vie » du jeu D ne cadre pas sur la Russie.

### Corrigé
- Bulles et carte en points : les noms n'étaient écrits qu'à 40 bulles ou moins (Europe : 40 pays, noms écrits ; Asie : 45,
  aucun nom, pas même la Chine ou l'Inde). Le seuil est retiré : les noms sont posés de la plus grande bulle à la plus petite,
  chacun seulement s'il a une place libre (le nom reste dans l'infobulle). Les 5 plus grandes bulles sont toujours nommées
  s'il reste une place sans autre nom, quitte à couvrir une petite bulle voisine (l'Inde au milieu d'un amas). Deux noms
  voisins gardent 3 px d'écart (« Oman » et « Brunei » se lisaient « OmanBrunei »).
- Tableau croisé avec `chaleur` dans un navigateur sans `color-mix()` : les cases foncées gardent un texte de couleur normale
  (il était blanc sur un fond resté clair, donc illisible).
- Démo : une palette « constructor » ou « toString » gardée dans les préférences du navigateur (valeur abîmée) bloquait
  l'ouverture de la page (aucune tuile) ; seules les palettes de StatsKit sont acceptées, les autres sont ignorées.
- Démo : après « Supprimer » dans la confirmation d'une tuile, le focus n'était plus nulle part (le bouton « ⋯ » d'origine a
  disparu) ; il va sur « Annuler » du message. Après un « Annuler » du message, il va sur le message, lu par les lecteurs d'écran.

### Documentation
- README (Styles) : navigateurs où tout s'affiche (Chrome / Edge 111, Firefox 121, Safari 16.2) et ce qui change avant.

## [0.14.2] — 2026-12-15

Version de correctifs, compatible avec la 0.14.1 (aucun changement d'API) : l'export PNG copie beaucoup moins de styles dans
l'image, pour un rendu identique. Utile surtout pour les grands tableaux.

### Modifié
- **Export PNG plus léger** : seuls les styles utiles sont copiés dans l'image (une valeur égale à celle par défaut du navigateur
  et à celle du parent est omise ; les valeurs par défaut sont lues dans un cadre vide, retiré aussitôt). Avant : ~350 propriétés
  par élément. Mesuré dans Chromium : image intermédiaire (adresse `data:` du SVG) 6 à 8 fois plus petite (tableau de
  500 lignes × 10 colonnes : 75 Mo → 11 Mo, 8 à 11 s → 4,2 à 4,6 s ; barres 535 → 83 Ko), PNG identiques au pixel près
  (7 types de graphiques ; 6 blocs de la démo en thème clair et sombre). Si le cadre ne peut être lu, tout est copié comme avant.
- L'image reste chargée par une adresse `data:` et non une Blob URL : Chromium « teinte » le canvas d'un SVG à `foreignObject`
  chargé depuis `blob:`, ce qui ferait retomber chaque export sur le fichier SVG (vérifié).
- Tests : `demo-acces` (styles allégés dans l'image, cadre retiré).

## [0.14.1] — 2026-12-15

Version de correctifs, compatible avec la 0.14.0 (aucun changement d'API) : la bibliothèque vérifie elle-même les couleurs de la
configuration et protège chaque endroit où une couleur est écrite (y compris pour `dessiner()`). Elle corrige aussi trois cas
limites relevés par l'audit technique de la 0.14.0 (top N sur de très nombreux groupes, « une fois par » sur des clés nombre /
texte, type de graphique inconnu). La démo exporte un tableau de bord à plusieurs jeux, et les tests tournent quatre suites à la fois.

Nouveauté de l'API : texte traduisible `typeInconnu`. Une couleur écrite autrement que `#hex`, nom, `rgb()` / `hsl()`…,
`var(--nom)` ou `var(--nom, couleur)` est désormais remplacée par la couleur par défaut ou de la palette (gris pour `dessiner()`).

### Sécurité
- Couleurs de la configuration vérifiées par la bibliothèque (jusqu'ici, seule la démo le faisait) : `#hex`, nom, `rgb()` / `hsl()`…,
  `var(--nom)` ou `var(--nom, couleur)`. Une autre écriture (« `red; background-image: url(…)` ») est retirée — `couleur`, `couleurLigne`,
  `couleurNegative`, entrées de `couleurs`, `palette`, à toute profondeur (dimension, niveaux, séries, seuils, mesures, détail),
  `bloc()` comme `indicateurs()` — et la couleur par défaut ou de la palette la remplace : elle ne peut plus ajouter de déclaration
  CSS dans un attribut `style` (`esc()` n'échappe pas `;`). La configuration reçue n'est pas modifiée.
- Filet de sécurité au moment d'écrire **chaque** couleur (gris neutre si elle n'est pas lisible) : attributs `style`, mais aussi
  `fill` et `stroke` des SVG et dégradé de l'échelle (barres, anneau, carte proportionnelle, Sankey, colonnes, courbes, aires,
  barres + ligne, nuage, heatmap, bulles, carte, Gantt, jauge). Il protège `StatsKit.dessiner()`, qui reçoit des items déjà
  calculés sans passer par la vérification de la configuration : une couleur d'item « `url(…)` » faisait charger cette adresse
  (dans `fill` / `stroke`), et « `red; background-image: url(…)` » ajoutait sa déclaration dans le `style` des barres simples et
  empilées.

### Corrigé
- « Top N » sur des centaines de milliers de groupes (une colonne d'identifiants) : plus de « Maximum call stack size exceeded »
  en réunissant le groupe « Autres ».
- « Une fois par » (`distinct` d'une mesure) compare les clés en texte, comme le type `distinct` : `1` (cellule nombre) et `'1'`
  (cellule texte) sont la même valeur (avant : comptées deux fois).
- Type de graphique absent ou inconnu : message « Type de graphique inconnu « … » : barres, … » au lieu d'un bloc vide (« — »).
  Texte traduisible `typeInconnu`.
- Gantt : options de rendu copiées au lieu d'être modifiées ; largeur des deux SVG défilants passée à `svgRacine` (plus de
  `replace('<svg', …)`). Sans changement visible.
- Mini-courbe ou mini-barres d'un KPI sans couleur : de nouveau à la couleur du KPI (`var(--sk-kpi, currentColor)`), et non grises
  (régression de la vérification des couleurs ci-dessus, avant publication).
- Pas des graduations (`pasRond`) : un écart nul, négatif ou non numérique donne un pas de 1 au lieu de `NaN` (aucun appel actuel
  ne passe un écart négatif ; protection).
- Sankey et carte proportionnelle non cliquable : plus d'`aria-label` sur leurs éléments, muets sous `role="img"`. Les lecteurs
  d'écran lisent les valeurs dans la liste masquée qui suit le graphique, comme avant.
- README : liste complète des textes traduisibles (53 clés, dont `typeInconnu`, `ariaGantt`, `ariaTable`, `ariaJauge`, `cible`…
  21 manquaient) et de leurs paramètres ; `multiplicateur` d'un axe : seul `100` (affichage en %) est pris en compte.
- Tests : `stats-kit` (« une fois par » 1 / '1', top 5 sur 200 000 identifiants, aucune couleur écrite par `esc()` seul),
  `demo-graphiques` (couleurs illisibles retirées partout, configuration d'origine intacte, type inconnu, `dessiner()` avec des
  couleurs d'items illisibles, mini-courbe à la couleur du KPI, nœuds du Sankey).

### Ajouté
- Démo : **export d'un tableau de bord à plusieurs jeux**. Les jeux lus par des tuiles (`jeu`) partent dans le même classeur :
  feuilles `donnees_j2` (données) et `configuration_j2` (nom, tuiles, sélecteurs, colonnes dérivées, dictionnaire) pour chacun,
  ligne `lien` dans `configuration`, et la tuile y lit `j2`. Au réimport, ces jeux sont recréés à la suite du tableau de bord (sans
  fenêtre « Feuilles à importer ») et les tuiles les lisent ; colonnes vérifiées d'après le jeu lié, colonnes dérivées comprises.
  Avant : ces tuiles n'étaient pas exportées. Une tuile d'un jeu supprimé reste non exportée, et le message le dit. Un seul niveau :
  les tuiles d'un jeu lié qui lisent encore un autre jeu ne sont pas exportées. Un classeur ainsi exporté, ouvert par une version
  précédente de la démo, propose ses feuilles `donnees_j2` comme d'autres feuilles de données.
- Tests : `demo-multi` (export, réimport, rechargement, colonne dérivée du jeu lié, lien vers une feuille absente).

### Modifié
- Tests : `npm test` lance plusieurs suites à la fois (autant que de cœurs, 4 au plus) ; `--jobs=N` règle ce nombre, `--jobs=1`
  revient au mode une par une. La sortie de chaque suite reste d'un bloc et dans le même ordre, le bilan donne la durée totale.
  Sur 4 cœurs : environ 2 minutes au lieu de 4 min 20 s (la plus longue suite, `demo-formulaire`, en prend à elle seule 1 min 45 s).
- Tests : `demo-formulaire` découpée en deux suites, `demo-formulaire` (graphiques : champs par type, séries, échelles, détail au
  clic, réglages) et `demo-formulaire-kpi` (aller-retour JSON ↔ formulaire, KPI, titres des axes, unités, jauge), mêmes vérifications.
  Une attente inutile de 30 s retirée (choix de « Un chiffre par », masqué pour un KPI à plusieurs mesures, qui échouait en silence) :
  `npm test` (4 suites à la fois) passe d'environ 2 min 5 s à 1 min 20 s, la plus longue suite durant désormais moins de 50 s.

## [0.14.0] — 2026-12-15

Version des mini-barres, compatible avec la 0.13.0 (seulement des ajouts) : la mini-courbe d'un KPI peut se dessiner en barres
quand ses points sont des catégories comparées, et non une évolution dans le temps.

Nouveautés de l'API : `tendance.forme` et `tendance.etiquette` (KPI à un chiffre, `StatsKit.indicateurs`).

### Ajouté
- KPI, mini-courbe : `tendance.forme: 'barres'` — une barre par clé, depuis zéro (négatives vers le bas), dans l'ordre des clés ;
  la ligne reste le défaut. Une ligne continue entre des groupes de tailles ou de compositions différentes (une enquête par point)
  se lisait comme une tendance.
- `tendance.etiquette` : repère sous les barres (« Par enquête · 6 » ; sans étiquette : « 6 valeurs »).
- Chaque mini-barre est un bouton : toucher, clic ou flèches du clavier la choisissent ; le repère affiche alors sa clé, sa
  valeur et son rang (« 2026-90305 · 58   3 / 6 ») ; re-toucher rend le repère. Un seul arrêt de tabulation par mini-barres ;
  groupe nommé par l'étiquette pour les lecteurs d'écran. Écran tactile : zone des barres d'au moins 44 px de haut.
- Textes traduisibles `ariaTendanceBarres`, `tendanceN`, `tendanceN1`.
- Démo : « … en barres » et « … repère » au formulaire d'un indicateur ; validation de `tendance.forme` et `tendance.etiquette`.
- Tests : `demo-graphiques` (barres, hauteurs, repère, toucher, clavier, négatives, `indicateurs()`), `demo-formulaire`
  (aller-retour du formulaire), `demo-calculs` (validation).

## [0.13.0] — 2026-12-14

Version des barres en %, compatible avec la 0.12.0 (un ajout et un correctif de la démo) : le nombre peut s'écrire avec la part.

Nouveauté de l'API : `affichage` (`barres100`).

### Ajouté
- Barres en % (`barres100`) : `affichage: 'part' | 'nombre' | 'nombre-part'` — texte de chaque barre : la part (« 56% », défaut
  inchangé), le nombre (« 34 ») ou les deux (« 34 (56%) », comme la légende de l'anneau), en barres horizontales comme en colonnes
  (`orientation: 'verticale'`). La longueur de la barre montre toujours la part.
- Tests : `demo-graphiques` (les trois affichages, horizontal et vertical ; défaut et valeur inconnue → la part).

### Corrigé
- Démo, formulaire d'un indicateur : « Compter une fois par » n'est plus proposé avec la mesure « Valeurs distinctes », qui
  compte déjà chaque valeur une fois (StatsKit ignore `distinct` pour cette mesure) ; il n'est plus écrit dans le JSON, et un
  `distinct` déjà présent est retiré dès qu'on modifie la tuile au formulaire.

## [0.12.0] — 2026-12-14

Version des indicateurs, compatible avec la 0.11.0 (seulement des ajouts) : la place du libellé d'un KPI se règle, son chiffre peut prendre la couleur du liseré, et la démo
règle au formulaire la place du libellé et la mini-courbe d'un indicateur.

Nouveautés de l'API : `positionLibelle` et `chiffreEnCouleur` (KPI, `StatsKit.indicateurs`).

### Ajouté
- KPI : `positionLibelle: 'dessus' | 'dessous'` — libellé au-dessus ou en dessous du chiffre. Défaut inchangé (un chiffre seul : titre
  en haut ; plusieurs chiffres : libellés dessous). Un chiffre seul en « dessous » : le titre passe dans la tuile, sous le chiffre
  (avant le texte de détail), l'en-tête ne garde que le bouton PNG. Aussi dans `StatsKit.indicateurs` (par indicateur ou en option).
- KPI : `chiffreEnCouleur: true` — le chiffre prend la couleur du liseré (variable CSS `--sk-kpi`, réglable par l'app ; défaut :
  accent). Défaut inchangé (chiffre à l'encre du texte) ; la couleur propre d'une entrée de `mesures` reste prioritaire. Aussi dans
  `StatsKit.indicateurs` (par indicateur ou en option).
- Démo, formulaire d'un indicateur : « Libellé » (par défaut, au-dessus, en dessous) et « Mini-courbe par [colonne] » avec
  « … cumulée » (un chiffre seul), case « Chiffre en couleur » ; validation (`positionLibelle`, `chiffreEnCouleur`, `tendance` : colonne existante, chiffre seul) ; une modification
  garde les réglages de la mini-courbe écrits dans le JSON (mesure, couleur, hauteur) si la colonne est la même.
- Tests : `demo-graphiques` (place du libellé, tous les cas ; chiffre en couleur), `demo-formulaire` (libellé, mini-courbe cumulée,
  chiffre en couleur, relecture, retrait),
  `demo-calculs` (validation).

## [0.11.0] — 2026-12-13

Version des indicateurs, compatible avec la 0.10.0 (seulement des ajouts à l'API) : un KPI peut afficher une ligne de texte sous
son chiffre et une mini-courbe d'évolution, et les courbes et les aires peuvent montrer une somme courante. Prépare le passage
du Résumé de statbel-app (Interviews) à StatsKit.

Nouveautés de l'API : KPI `sousTexte`, KPI `tendance` (aussi dans `StatsKit.indicateurs`), courbes et aires `cumul`, texte `ariaTendance`.

### Ajouté
- KPI : `sousTexte` (texte ou fonction `(valeur, lignes, item)`) affiché sous le chiffre, par entrée de `mesures` comme par
  chiffre d'un KPI à dimension ; classe `.sk-kpi-sous`.
- KPI à un chiffre et `StatsKit.indicateurs` : `tendance: { dimension, mesure?, lignes?, cumul?, couleur?, hauteur? }`, mini-courbe
  (ligne + aire légère, sans axe) sous le chiffre, résumée pour les lecteurs d'écran ; classes `.sk-tendance*`.
- Courbes et aires : `cumul: true`, somme courante dans l'ordre de l'axe (par série), mesure additive (sinon message) ;
  `item.increment` garde la valeur propre au point.
- Tests (`demo-graphiques`) : texte sous le chiffre (échappé), mini-courbe (ordre, couleur, hauteur, résumé, lignes propres,
  cumul, moyenne cumulée sans courbe), `indicateurs`, courbes et aires cumulées, moyenne cumulée refusée.

### Modifié
- Démo : `formulaire.js` allégé (1 004 → 742 lignes) ; ses parties autonomes vont dans quatre scripts : `form-champs.js`
  (fabriques des champs et seuils de la jauge), `form-lignes.js` (mesures de l'infobulle, indicateurs d'un KPI, autres mesures
  d'une table), `form-axes.js` (réglages des axes), `form-detail.js` (graphique automatique et contrôles du détail au clic).
  Code déplacé tel quel, sans changement de comportement.

## [0.10.0] — 2026-12-13

Version des axes et de la jauge, compatible avec la 0.9.0 (seulement des ajouts à l'API). Les axes se règlent : titre, unité,
décimales, bornes fixes, fraction affichée en %, axe de droite à part pour barres + ligne, et mois absents gardés sur l'axe
du temps. La jauge compare le réalisé au potentiel : son maximum peut être une mesure calculée, ses seuils s'expriment en % de
l'échelle et elle peut afficher « 83 % réalisé ». Dans la démo, le formulaire règle les axes et la jauge sans passer par le JSON,
les jeux de données ont de nouveaux exemples, et ces exemples apparaissent aussi dans un tableau de bord déjà gardé.

Nouveautés de l'API : option `axes` (`x`, `y`, `yDroite`) ; jauge : `max` mesure, seuils `{ pourcent, couleur }`, option `pourcent`.

### Ajouté
- Axes réglables (`axes: { x, y, yDroite }`) : titre, unité, décimales, bornes `min` / `max`, `multiplicateur: 100` (une
  fraction affichée en %) ; barres + ligne : axe de droite réglé à part ; `x: { periode: 'mois' }` (clés `AAAA-MM`) garde une place
  aux mois absents et interrompt les courbes. Démo : « Apparence › Réglages des axes » (#55).
- Nuage de points : palette et mesures ajoutées à l'infobulle prises en compte ; formulaire : une modification ne reporte dans
  le JSON que ce qui a changé (réglages écrits à la main gardés) (#55).
- Démo : une tuile d'exemple ajoutée aux jeux livrés apparaît aussi dans un tableau de bord déjà modifié et gardé dans le
  navigateur (ajoutée une fois en fin de tableau de bord, avec un message ; supprimée ensuite, elle ne revient pas).
- Démo, exemples dans les jeux de données : histogramme des âges (A), barres empilées 100 % des canaux par région (B),
  axes réglés du graphique barres + ligne et revenu médian par mois en € entre deux bornes (C), axe titré de l'espérance de vie
  et histogramme de l'espérance de vie en 2025 (D), jauge « Charge réalisée » réalisé / potentiel avec colonne `charge_faite_j` (E).
- Jauge : `max` peut être une mesure (`{ type, champ }`) calculée sur les mêmes lignes, pour comparer le réalisé au potentiel ;
  seuils en pourcentage de l'échelle (`{ pourcent, couleur }`) ; `pourcent: true` ou un texte affiche « 83 % réalisé » sous la
  valeur et dans l'infobulle.
- Démo, formulaire de la jauge : « … ou maximum calculé (potentiel) » (une colonne, même mesure que la valeur), « Afficher le %
  du maximum » et son texte, seuils en % (« 50 % ; 80 % »).

### Corrigé
- Démo, formulaire de la jauge : « Couleurs des zones » sans seuils saisis n'avait aucun effet (la jauge restait de la couleur
  du graphique) ; le choix « Aucune » est ajouté, et des couleurs choisies sans seuils donnent des zones à 50 % et 80 % de l'échelle.
- Jauge : les bornes entières s'écrivent sans décimales même pour une moyenne (« 0 – 53 » et non « 0,0 – 53,0 »).
- Axes à borne fixe : une graduation ronde trop proche de la borne (19 et 20) n'est plus écrite par-dessus ; barres + ligne
  avec une borne fixée : l'axe de droite a son trait et ses repères (ses graduations ne tombent plus sur la grille).
- Démo : vider tous les réglages d'axes retire la clé `axes` du JSON (plus de `"axes": {}`) ; `formulaire.js` revient à la
  syntaxe du reste du code (sans `?.`, `??`, `...`, `Object.hasOwn`, pour les navigateurs plus anciens).

## [0.9.0] — 2026-12-12

Version d'accessibilité et de confort, compatible avec la 0.8.1 (seulement des ajouts à l'API). Les graphiques dessinés
en image ont une alternative textuelle pour les lecteurs d'écran ; les lignes, cases et rangées cliquables font 44 px de
haut sur écran tactile ; le texte suit une échelle de 5 tailles. Le Gantt reste lisible sur téléphone (calendrier
défilant, gradué par mois) et a une infobulle par barre. L'unité de la mesure (`mesure.unite`) s'écrit désormais après la
valeur dans les infobulles de tous les graphiques. Dans la démo, le formulaire règle les titres des axes, les noms de la
taille, des barres et de la ligne, et l'unité, sans passer par le JSON. En interne : bibliothèque découpée en 17 fragments
(`src/parts/`), recollés en un seul fichier distribué, et plus aucune ligne de code de plus de 160 caractères.

Nouveautés de l'API : options `defilement` et `etiquette` du Gantt ; `mesure.unite` affichée dans les infobulles.

### Correction : cases à cocher du formulaire en modification
- Cocher ou décocher une case (« Trait aujourd’hui » du Gantt) sur une tuile existante était ignoré :
  le formulaire comparait la « valeur » des champs, toujours « on » pour une case, et rendait la tuile d’origine. Il compare
  désormais l’état coché. Test : `demo-jeux`.

### Démo : titres des axes au formulaire
- Nuage et bulles : « Titre de l’axe x », « Titre de l’axe y » et « Nom de la taille (infobulle) », à côté de leur colonne,
  préremplis depuis la tuile (`x.libelle`, `y.libelle`, `taille.libelle`) ; vide = nom de la colonne. Choisir une autre
  colonne remet son titre à vide.
- Barres + ligne : « Nom des barres » et « Nom de la ligne » (légende ; `libelleBarres`, `libelleLigne`).
- Carte à points : « Nom de la taille (infobulle) » (`libelleTaille`) ; bulles regroupées par catégorie : même champ.
- Plus besoin de passer par le JSON pour ces libellés. Tests : `demo-formulaire`.
- Unité de la mesure (`mesure.unite`) : désormais écrite après la valeur dans les infobulles de tous les graphiques
  (« Russie : 72 ans »), plus seulement dans l'en-tête du détail ; jamais sur les axes. Formulaire : champ « Unité (après la
  valeur) » sous la mesure, prérempli, vidé = retirée. Les mesures ajoutées à l'infobulle gardent leur unité dans leur
  libellé (« PIB / hab. moyen : {n} € »).
- Carte à points avec un nom de taille (`libelleTaille`) : l'infobulle affiche le lieu, puis « population (millions) :
  1 449,8 » (l'unité n'est pas répétée si ce nom la contient déjà), et non plus la valeur seule (« Inde : 1448,9 »).

### Gantt : axe du temps lisible sur téléphone
- Sur un écran étroit, l'axe tombait en trimestres (« T4 2026 », « T1 2027 »…), avec le dernier libellé coupé. Désormais,
  sous 48 px par mois, les noms des tâches restent fixes à gauche et le calendrier, gradué par mois, défile à l'horizontale
  (au doigt, à la molette ou au clavier) ; il s'ouvre sur « aujourd'hui ». Option `defilement: false` pour l'ancien rendu tassé.
- Graduations choisies selon la place réelle des libellés : mois avec l'année au premier et en janvier (« janv. 2027 ») ;
  si la place manque, l'année passe sur une ligne au-dessus, puis un mois sur deux (graduations gardées), avant les trimestres.
  Jours et semaines seulement pour une période d'un et quatre mois au plus. Un libellé qui dépasserait le bord droit
  (« avr. » sur PC) n'est plus écrit.
- Tests : `demo-acces` (390 px : défilement, mois, alignement, aujourd'hui visible), `demo-jeux` (1 280 px : mois, rien de coupé).

### Lignes de 160 caractères au plus
- 1 009 lignes de plus de 160 caractères (bibliothèque, scripts de la démo, tests, outils) coupées entre deux éléments de
  code, sans changement de code : pour chaque fichier, l'arbre syntaxique est identique avant et après, et les commentaires
  gardent les mêmes mots. Restent 48 lignes longues à cause d'une longue chaîne (message, gabarit HTML), qu'on ne coupe pas.
- ESLint signale désormais une ligne de plus de 160 caractères (`max-len`, chaînes exclues).
- `.git-blame-ignore-revs` (identifiant corrigé après la fusion de la #50 en un seul commit, e41232f) : ce commit de mise en forme est ignoré par `git blame` et la vue « Blame » de GitHub (en local :
  `git config blame.ignoreRevsFile .git-blame-ignore-revs`).

### Gantt : infobulle par barre, nom de chaque barre
- L'infobulle d'une barre calcule les mesures de `infobulle` sur SA ligne : chaque réunion du comité de pilotage affichait
  « Charge : 7 j », le total des 7 réunions de la rangée ; elle affiche maintenant sa propre charge. Le total de la rangée
  reste dans le détail (clic).
- Nouvelle option `etiquette: { champ }` (comme pour le nuage) : nom de chaque barre dans son infobulle. Démo : le Gantt
  « Planning par responsable » du jeu E montre la tâche de chaque barre ; le formulaire propose « Nom de chaque barre ».
- Nom de fichier très long (sans espace) sur téléphone : déjà sans débordement (la description passe à la ligne, la liste
  des jeux le coupe) ; vérifié désormais par `demo-acces` de 360 à 1 280 px.
- Tests : `demo-jeux` (charge de chaque réunion, tâche de chaque barre, champ du formulaire).

### Bibliothèque découpée en fragments
- `src/stats-kit.js` (2 099 lignes) est découpé en 17 fragments dans `src/parts/`, un par section : en-tête, constantes,
  utilitaires, registre des types, calcul, rendus, axes, heatmap / bulles / carte, Gantt, tableaux, jauge, alternative
  textuelle, infobulle, export PNG, bloc, indicateurs, API. Le plus long fait 287 lignes.
- `src/stats-kit.js` reste le fichier unique distribué (démo, versions publiées). `npm run assembler` le recolle à partir des
  fragments ; `npm run demo` le fait d'abord, `npm run demo:verifier` et la suite `stats-kit` vérifient qu'il est à jour.
  `node scripts/assembler.js --carte` donne le fragment d'un numéro de ligne.
- Sans changement de code : l'assemblage redonne le fichier d'avant à l'octet près, sauf trois lignes de commentaire ajoutées
  en tête. Le lint porte sur le fichier assemblé.

### Accessibilité : cibles tactiles de 44 px
- Écran tactile (`pointer: coarse`) : la bibliothèque porte à 44 px de haut les lignes cliquables (barres, pyramide, légende
  en liste ; 32 px jusqu'ici, réglés par la démo), les cases de heatmap cliquables (35 px) et les rangées de Gantt cliquables
  (26 px). La largeur suit la donnée ; l'épaisseur des barres ne change pas. En-têtes de tri des tables : 44 px de large au moins.
- Démo, panneau d'un sélecteur : recherche, valeurs, boutons de pli de l'arbre, choix de la portée, « Tout effacer »,
  « Niveaux… » et « Retirer le sélecteur » à 44 px (21 à 36 px jusqu'ici) ; contour de focus du pli dessiné dans le bouton.
- Restent à la taille de la donnée, par choix : zones d'une carte, bulles, pavés d'un treemap.
- Tests : la vérification tactile de `demo-acces` parcourt les cinq jeux (jeu A seul jusqu'ici) avec un seuil de 44 px partout.

### Accessibilité : alternative textuelle des graphiques
- Chaque graphique dessiné en image (`svg role="img"`) est suivi d'une liste masquée à l'écran (`.sk-sr`) reprenant le texte
  de ses infobulles : un lecteur d'écran annonçait jusqu'ici le seul nom du graphique. Au plus 100 éléments, puis
  « … et N autres éléments (au survol du graphique) ».
- Exclus : graphiques cliquables (éléments déjà exposés en boutons), anneau (légende) et jauge (valeur dans son nom).
- Régénérée à chaque tracé (`maj`, filtres, `dessiner`), retirée de l'image PNG ; textes `altDonnees` et `altPlus` traduisibles.
- Tests : `demo-acces` (liste après chaque graphique en image de la démo, flux et nœuds du Sankey, plafond, traduction, export PNG).

### Styles : échelle de 5 tailles de texte
- Cinq tailles de texte en variables, rien sous 11 px : `--taille-1` à `--taille-5` (11, 12, 13, 14, 16 px) dans la démo ;
  la bibliothèque les reprend par `--sk-taille-1` à `--sk-taille-5`, avec les mêmes valeurs de repli sur une page qui n'en a
  pas. Les feuilles employaient 16 tailles distinctes (10 ; 10,5 ; 11 ; 11,5 ; 12 ; 12,5 ; 13 ; 14 ; 14,5 ; 15 ; 16 ; 20 px…).
- Changements visibles, faibles : textes des axes, des cases (heatmap) et des segments 10 et 10,5 → 11 px ; titres et libellés
  des indicateurs 11,5 → 11 px ; quelques textes 12,5 → 12 px et 14,5 / 15 → 14 px ; nom « StatsKit » de l'en-tête de la
  démo 20 → 16 px.
- Hors échelle, par choix : chiffres des indicateurs (selon la largeur de la tuile), titre de la page d'accueil, pictogrammes
  des boutons de menu (`--taille-icone`, 20 px), étiquettes dessinées dans le repère d'un graphique (treemap, Sankey, jauge).
- Tests : nouvelle suite `demo-tailles` (feuilles sans taille en dur ; plus de 11 000 éléments relevés sur les jeux, les outils,
  le formulaire et un téléphone, tous à une taille de l'échelle ; la bibliothèque suit l'échelle de la page).

### Interne (démo)
- `demo/js/formulaire.js` : la partie propre à chaque type (libellés « Dimension » / « Série », colonnes lues et écrites,
  niveaux, messages d'un formulaire incomplet, clés retirées au changement de type) est décrite dans une table `FORMES`, une
  entrée par type, au lieu de branches réparties dans `construire()`, `remplir()`, `selonType()` et `fusionner()`. La table
  et les fonctions qui écrivent dimensions et séries sont dans un nouveau script, `demo/js/formes.js` (229 lignes) ;
  `formulaire.js` passe de 942 à 826 lignes, `construire()` de 129 à 39. Ajouter un type au formulaire tient en une
  entrée. Aucun changement visible :
  6 627 états du formulaire (types, colonnes, mesures, détail, tuiles des quatre jeux ouvertes en modification) relevés avant
  et après, identiques (JSON produit, messages, libellés, champs affichés).

## [0.8.1] — 2026-12-11

Version de corrections, sans nouvelle fonction ni changement d'API. Elle corrige deux audits externes de la 0.8.0 :
tableaux de bord qui combinent plusieurs jeux (identifiants d'import uniques, même entre deux onglets), dates Excel au
calendrier 1904, avancement du Gantt, bornes de l'histogramme, filtre repris d'un classeur, « Top N + Autres » sur de gros
volumes, mesures des aires empilées. La démonstration s'ouvre plus légère (fonds de carte chargés à la demande) et
`app.js` est redécoupé en trois modules, sans changement visible.

### Corrections (bibliothèque et démo)
- **Jeu importé supprimé** : son identifiant (`imp1`…) pouvait être redonné au fichier importé suivant après un rechargement ;
  une tuile qui lisait l'ancien jeu (tuile d'un autre tableau de bord) affichait alors les données du nouveau. Le numéro du
  dernier import est gardé dans les préférences et ne redescend plus : la tuile reste « jeu introuvable » jusqu'à ce qu'on lui
  choisisse un jeu.
- **Colonne lue par un autre tableau de bord** : « Colonnes… », le renommage et la suppression d'une colonne dérivée ne
  regardaient que les tuiles du jeu lui-même. Une colonne lue par la tuile d'un autre tableau de bord est maintenant protégée,
  avec l'usage cité (« KPI « … » du tableau de bord « … » »). Au rechargement, une tuile d'un autre jeu dont une colonne manque
  n'efface plus toute la configuration du tableau de bord (remplacée par les tuiles automatiques) : elle seule est en erreur.
- **Dates Excel au calendrier 1904** (classeurs Mac) : lues 4 ans et un jour trop tôt (44592 → 2022-01-31 au lieu de
  2026-02-01) ; le calendrier du classeur est maintenant suivi.
- **Gantt** : sans `avancement.sur`, l'échelle (0–1 ou 0–100) dépendait des lignes dessinées ; une tâche à 1 passait de 1 % à
  100 % quand un filtre ne gardait qu'elle (`bloc.maj`). L'échelle est fixée au premier dessin (dans la démo : sur toutes les
  lignes du jeu).
- **Histogramme automatique** : une valeur juste sous une borne (0,9999999999 avec 1 et 2) tombait hors des intervalles ; le
  premier intervalle couvre toujours le minimum. Les classes imposées gardent leur avertissement.
- **Import d'un classeur en un jeu par feuille** : le filtre repris de la feuille « configuration » n'était pas signalé ; il
  l'est comme pour une seule feuille (lignes affichées sur le total, « Afficher toutes les lignes »).

### Corrections (suivi de l'audit, 0.8.0)
- **Identifiants des jeux importés uniques** : `imp<n>-<suffixe aléatoire>` au lieu de `imp<n>`. Deux onglets ouverts ensemble
  pouvaient donner le même identifiant à deux imports (le second écrasait le premier dans IndexedDB et une tuile lisait le mauvais
  fichier) ; après une mise à jour depuis la 0.7.0, le compteur absent pouvait redonner `imp1` à un nouvel import alors qu'une
  tuile lisait encore l'ancien `imp1` supprimé. Les jeux déjà gardés conservent leur identifiant.
- **Import d'un classeur en un jeu par feuille** : le jeu affiché est celui de la feuille principale (celle de la feuille
  « configuration »), quel que soit l'ordre des feuilles ; le filtre repris est signalé pour ce jeu.

### Tests
- Suite `demo-robustesse` : un scénario par anomalie de l'audit, et les trois du suivi (deux onglets, identifiant d'une version
  précédente, ordre des feuilles).

### Corrections (audit des fichiers de la 0.8.0)
- **« Top N + Autres »** : les lignes du reste étaient réunies par concaténations successives (coût quadratique) ; une seule
  copie maintenant. Top 5 sur 5 000 catégories (100 000 lignes) : 867 → 19 ms.
- **`compatible('aires', mesure, series)`** acceptait une moyenne (ou un compte dédoublonné) pour des aires empilées, que le
  dessin refuse ensuite : le formulaire de la démo laissait la choisir. Elle exige maintenant une mesure additive, comme le dessin.
- Démo : garde sur un menu déroulant sans entrée visible ; test de version de développement retiré (`main` garde le numéro de
  la dernière version publiée).
- Documentation : `sansCouleurs`, `PALETTES` et la signature `exporterPng(el, nom?, options?)` dans l'en-tête de
  `stats-kit.js` ; commentaire de `compatible` (Sankey, aires empilées) ; README : familles `chiffres` et `tableau`, champs
  `kpi`, `jauge`, `table`, `format`, variable `--z-infobulle`, `stockage.js` dans la liste des scripts de la démo.

### Démo : ouverture allégée
- **Fonds de carte à la demande** : `fonds/monde.js` (126 Ko) et `fonds/belgique.js` (24 Ko) ne sont plus chargés à
  l'ouverture, mais à la première carte qui s'en sert (`js/fonds.js`, adresses dans `<template id="srcFonds">` comme SheetJS).
  Ouverture : 778 → 632 Ko pour un jeu sans carte, 758 Ko pour le jeu A (carte du monde). La tuile affiche « Chargement du
  fond de carte… » en gardant sa place ; un échec réseau est dit sur la tuile, avec un nouvel essai au changement de jeu ou
  d'onglet. Le catalogue des fonds reste disponible dès l'ouverture (formulaire, validation des tuiles gardées).
- `donnees-demo.js` (60 Ko, 9 ms d'exécution) reste chargé à l'ouverture : le jeu affiché en a besoin aussitôt.
- Tests : suite `demo-ouverture` ; les autres suites préchargent les fonds (`ouvrirDemo`).

### Interne (démo)
- `demo/js/app.js` redécoupé (770 → 423 lignes), sans changement visible : l'import / export et le rechargement des jeux
  importés passent dans `js/importer.js`, le menu ⋯ des tuiles et leurs actions (déplacer, dupliquer, supprimer, CSV,
  largeur) dans `js/tuiles.js`, les sous-onglets et onglets d'outils du Tableau dans `js/onglet-tableau.js`. Ces modules
  suivent le même modèle que les autres (`installer(ctx)`) ; `ctx.modules` leur donne les modules déjà installés.

## [0.8.0] — 2026-12-11

Les réglages communs d'une colonne se font une fois, au niveau du jeu de données, et plus dans chaque graphique : groupes
(tranches) en colonnes dérivées, libellés et couleurs des valeurs dans un dictionnaire, hiérarchie géographique
pays › sous-continent › continent, le tout proposé automatiquement quand le jeu ne le contient pas. La démonstration gagne
aussi un contrôle de qualité des données, le retrait de colonnes, des tuiles de plusieurs jeux dans un même tableau de
bord, le choix des feuilles d'un classeur, des jeux importés gardés après un rechargement, un menu ⋯ sur chaque tuile et
un onglet Tableau en sous-onglets ; barres en % par série et corrections (histogramme de petites valeurs, dates Excel,
axe droit du barres + ligne, avancement du Gantt, image PNG).

### Corrections (bibliothèque et démo)
- **Histogramme** : avec de très petites valeurs (1e-7…), les bornes étaient arrondies à 0 et des observations disparaissaient
  sans avertissement ; les décimales du pas sont maintenant comptées à toute échelle. Les observations hors des classes
  imposées sont signalées sous le graphique (« N observation(s) hors des intervalles »).
- **Import Excel** : les vraies cellules de date (nombre au format date) arrivaient en nombres, et les colonnes dérivées
  (« mois »…) restaient vides ; elles sont lues « AAAA-MM-JJ » (« AAAA-MM-JJ HH:MM » avec une heure).
- **Barres + ligne** (`combine`) : l'axe de droite prend le format de la ligne (`formatLigne`), comme l'infobulle, et non
  celui des barres (une courbe en % n'est plus graduée en euros).
- **Gantt** : l'échelle de l'avancement vaut pour toute la colonne (une tâche à 1 sur une colonne « sur 100 » vaut 1 %, pas
  100 %) ; `avancement.sur` (1 ou 100) l'impose.
- **Barres en %** (`barres100`) : la série était ignorée (et le formulaire de la démo l'enlevait sans le dire). Chaque barre
  est maintenant découpée par série — segment = part du total, infobulle « catégorie — série : n (x % du total, y % de la
  catégorie) » — avec la légende, en barres comme en colonnes. Le champ Série est masqué pour l'anneau et le treemap, qui
  n'en ont pas. Le formulaire n'écrit plus dans la tuile les libellés et couleurs déjà réglés dans « Libellés et couleurs »
  (les valeurs de la série suivent aussi l'ordre du dictionnaire).
- **Image PNG** : la place des boutons retirés de l'image (⬇, ✏️, ✕…) restait vide ; l'en-tête et le bloc reprennent leur
  hauteur sans eux (un KPI exporté n'a plus de vide entre le titre et le chiffre, ni en dessous).

### Démonstration
- **Menu ⋯ sur toutes les tuiles** (graphiques comme KPI) : Modifier, Dupliquer, Image (PNG), Données (CSV : une ligne par
  catégorie avec les séries et le total, séparateur « ; », virgule décimale), Pleine largeur / Demi-largeur, Supprimer.
  L'en-tête d'une tuile ne garde que ⠿ et ⋯. **KPI centrés** : le chiffre au milieu de la boîte, le titre en petites
  capitales dessous.
- **Onglet Tableau en sous-onglets** : Données (le tableau des lignes, avec le rappel du filtre de qualité), Colonnes dérivées,
  Libellés et couleurs, Colonnes, Qualité — chacun avec son compteur (le nombre de problèmes de qualité en orange). Pastilles
  qui défilent sur mobile et restent en haut ; flèches ← → / Début / Fin ; le sous-onglet ouvert est retenu. « Voir les
  lignes » d'un contrôle de qualité ouvre « Données ».
- **Colonnes dérivées modifiables** : une carte par colonne (nom, aperçu des tranches ou du calcul) avec ✏️ et ✕. ✏️ rouvre la
  fenêtre pré-remplie (source, calcul, bornes, unité, nom) ; « Enregistrer » recalcule la colonne sur chaque ligne (son propre
  nom est accepté ; renommer est refusé tant qu'une tuile ou un sélecteur s'en sert), avec « Annuler ».
- **Libellés et couleurs compacts** : toutes les colonnes en pastilles (les réglées d'abord, marquées ●) ; dans la fenêtre,
  une ligne par valeur — pastille de couleur (hachurée sans couleur imposée), libellé, valeur · effectif, ↑ ↓ —, les plus
  fréquentes d'abord, barre d'aperçu des parts. Couleurs en un clic : **Statbel** (couleurs de l'application d'enquêtes),
  **Palette de la page**, données de la valeur la plus fréquente à la plus rare, ou **Sans couleur** ; « Trier par effectif ».
- **Palette de la page et couleurs des libellés** : une palette choisie en haut de la page remplaçait toutes les couleurs, y
  compris celles réglées dans « Libellés et couleurs » (ex. Femmes en rose devenue bleue). Elle colore maintenant les valeurs
  sans couleur réglée et garde celles du dictionnaire ; la case « Couleurs des libellés » (décochée) rétablit l'ancien
  comportement. Gardé avec les préférences. `StatsKit.sansCouleurs(config)` exposé.
- **Tuiles de plusieurs jeux dans un même tableau de bord** : le champ « Données » en tête de la fenêtre d'une tuile choisit
  un autre jeu (importé ou de démonstration) ; la tuile le calcule sur ses lignes et l'indique sous son titre (« 📂 nom »).
  Les sélecteurs de la page s'appliquent si ce jeu a leurs colonnes. Une source supprimée est signalée sur la tuile. Ces
  tuiles ne sont pas exportées dans le classeur Excel (leurs données n'y sont pas) ; le message d'export le dit. Clé `jeu`
  d'une tuile.
- **Plusieurs tableaux de données, un par onglet** : l'onglet Tableau montre un onglet par tableau du tableau de bord — le
  jeu de la page, les autres feuilles du même classeur importées en un jeu par feuille, et les jeux lus par ses tuiles. Un
  autre tableau s'affiche en lecture (sélecteurs de la page appliqués si ses colonnes y sont) avec « Ouvrir ce jeu » ; les
  outils (colonnes dérivées, libellés, qualité) restent ceux du jeu de la page. Flèches ← → entre les onglets.
- **Choix des feuilles d'un classeur** : un fichier Excel à plusieurs feuilles de données ouvre la fenêtre « Feuilles à importer »
  (lignes et colonnes de chaque feuille, feuilles vides grisées). Une ou plusieurs feuilles : un jeu par feuille, ou réunies en
  un seul jeu (colonnes réunies, colonne `feuille` d'origine). La feuille `configuration` vaut pour la feuille `donnees`, importée
  seule ou en un jeu par feuille (pas réunie à d'autres). `DemoIO.lireFeuilles(fichier, choisir)`.
- **Import d'un classeur filtré** : la sélection des sélecteurs fait partie de l'export ; au réimport, elle filtrait la page sans
  le dire (ex. jeu D exporté avec « Europe » : 400 lignes affichées sur 1 710, comme si des pays manquaient). Le message
  d'import le signale maintenant (« Filtre repris du fichier (…) : 400 lignes affichées sur 1 710 ») avec un bouton
  « Afficher toutes les lignes ».
- **Un seul bouton d'export** : « ↓ Exporter » (classeur Excel : données, tuiles, sélecteurs, colonnes dérivées, libellés et
  couleurs ; réimportable). L'export CSV, qui ne gardait que les données, est retiré.
- **Jeux importés gardés** : un fichier CSV ou Excel importé est retrouvé après un rechargement de la page (données, tuiles,
  sélecteurs, colonnes dérivées ou retirées, dictionnaire, nom ; jeu courant repris), dans IndexedDB (`demo/js/stockage.js`),
  jusqu'à sa suppression par le menu ⋯. Stockage refusé : un message invite à réimporter après un rechargement.
- **KPI sur téléphone** : sur écran tactile, une tuile KPI n'affiche plus que ⠿ et « ⋯ » ; « ⋯ » ouvre un menu (Modifier,
  Dupliquer, Image (PNG), Supprimer ; flèches, Échap). L'en-tête tient sur une ligne : tuile de 167 à 97 px de haut.
- **Retirer des colonnes du jeu** (onglet Tableau, « ☰ Colonnes… ») : cases à cocher, recherche, « Décocher les colonnes
  vides » ; colonnes utilisées (tuiles, sélecteurs, colonnes dérivées) protégées. Retrait gardé (`retirees`), « Annuler »,
  « ↺ » pour remettre une colonne (valeurs et dictionnaire retrouvés) ; colonnes retirées absentes de l'export. Le contrôle de
  qualité propose « Retirer la colonne » pour une colonne vide.
- **Contrôle de qualité des données** (onglet Tableau, « 🩺 ») : erreurs, alertes et remarques par colonne, exemples, « Voir
  les lignes » ; feuille Excel `qualite` à l'export.
- **Colonnes dérivées « tranches »** d'une colonne de nombres : bornes (« 15 ; 25 ; 35 »), unité (« ans »), libellés
  « 0 – 14 ans » … « 75 ans et + » ; bornes d'âge proposées. Les valeurs gardent l'ordre des tranches partout.
- **Colonnes dérivées géographiques** : pays, sous-continent ou continent d'après un code ISO3, ISO2 ou un nom de pays.
- **Référentiel des pays** (`demo/js/pays.js`) : ISO3, ISO2, nom français, 25 sous-continents (ONU adapté : Amérique du
  Nord, centrale, du Sud, Caraïbes ; Proche-Orient, Moyen-Orient, Caucase…), 6 continents.
- **Dictionnaire du jeu** (`champs`) : nom affiché, libellé et couleur par valeur, ordre ; utilisé par toutes les tuiles,
  les sélecteurs (noms, valeurs, recherche) et les infobulles. Fenêtre « 🏷 Libellés et couleurs » (onglet Tableau), avec
  « Remplir avec les noms des pays » pour une colonne de codes ISO. Exporté et réimporté (ligne `champ` de la feuille
  `configuration`). Une série peut omettre `valeurs` : celles des données sont reprises, avec le dictionnaire.
- **Détection automatique** : bandeau « 💡 réglages proposés » (noms des pays, sous-continent et continent, hiérarchie
  continent › sous-continent › pays, sexe, tranches d'âge), à accepter tous ou au choix, « Annuler », « Ne plus proposer ».
- **Jeux A et D allégés** : A cite ses colonnes sans répéter libellés, couleurs ni tranches (tranches d'âge et de taille du
  ménage dérivées, dictionnaire) ; D déduit le sous-continent de l'ISO3 (sélecteur continent › sous-continent › pays).

### Tests
- Nouvelle suite `demo-stockage` (jeux importés gardés).
- `demo-calculs` : référentiel des pays, tranches, dictionnaire, propositions ; nouvelle suite `demo-dictionnaire`.
- Suites `demo-qualite` et `demo-colonnes` ; non-régressions : histogramme de petites valeurs, dates Excel, axe droit du combiné, avancement du Gantt.

## [0.7.0] — 2026-12-09

Le KPI devient une tuile (type `kpi` : un chiffre, un chiffre par valeur d'une dimension, ou plusieurs mesures) avec un
seul bouton « + Ajouter une tuile ▾ » et une bande de KPI ; trois nouveaux types de tuile : table (dimensions et mesures,
total, tri au clic), tableau croisé (lignes × colonnes, totaux, chaleur) et jauge (demi-cercle, seuils, objectif), avec
des exemples dans les jeux A, B et D. Les configurations et classeurs de la 0.6.0 (KPI à part) sont repris.

### Bibliothèque
- **Type `kpi` dans le registre** (`StatsKit.types`, dessiné par `StatsKit.bloc`) : un indicateur est un bloc comme un
  graphique, bâti sur une mesure et, au besoin, une dimension. Trois formes : un chiffre ; un chiffre par valeur d'une
  dimension (top N, ordre, classes) ; ou `mesures: [{ libelle, mesure, decimales?, suffixe?, format?, couleur? }]`
  (1 à 12) pour plusieurs chiffres côte à côte. Détail au clic, `info` / `infobulle`, ⬇ PNG comme tout bloc.
  `StatsKit.indicateurs` reste disponible pour compatibilité.
- **Type `table`** : table agrégée, une ligne par valeur de la dimension (ou par combinaison de `niveaux`, jusqu'à 4), une
  colonne par mesure (`mesure` ou `mesures`, comme un KPI), ligne de total, tri au clic sur un en-tête, en-tête / 1ʳᵉ colonne /
  total figés au défilement, `maxLignes` (500), détail au clic sur une ligne.
- **Type `croise`** (tableau croisé) : lignes × `colonnes`, toute mesure, totaux de ligne, de colonne et général (chacun
  calculé sur ses lignes), `chaleur: true` pour colorer les cases, détail au clic sur une case ou un total.
- **Type `jauge`** (demi-cercle) : une mesure entre `min` et `max` (100 pour une part, sinon arrondi au-dessus), zones
  colorées par `seuils`, trait de la `cible`, format comme un KPI ; message si `max` ≤ `min`.
- Table et tableau croisé sur écran tactile : boutons de tri et cases cliquables d'au moins 44 px. Bornes et objectif d'une
  jauge sans décimales inutiles (« 50 ans », la valeur gardant les siennes). `dimension.nom` / `colonnes.nom` : nom affiché
  dans les en-têtes au lieu du champ.

### Démonstration
- **Un KPI est une tuile** de la grille (⠿ déplacer, ⧉ dupliquer, ⬇ PNG, ✏️, ✕, portée des sélecteurs « tuiles choisies »).
- **Bouton « + Ajouter une tuile ▾ »** : un menu propose « Indicateur (KPI) » ou « Graphique », chacun son formulaire ;
  ✏️ ouvre celui du type de la tuile. Flèches, Début / Fin, Entrée, Échap, clic à côté ; le focus revient au bouton ; le
  menu reste dans l'écran. Le menu ⋯ du jeu et celui-ci partagent le même code (`menuDeroulant`).
- **Bande de KPI** : les KPI d'un chiffre qui se suivent occupent toute la largeur, autant par ligne que la place le
  permet (2 sur téléphone) ; les autres (un chiffre par valeur, plusieurs indicateurs) prennent la place d'un graphique.
- **KPI à plusieurs indicateurs** (« + Ajouter un indicateur » dans le formulaire) : chacun son libellé, sa mesure, ses
  décimales et son suffixe ; exemple « Paniers » dans le jeu B, avec « Chiffre d'affaires par canal » (un chiffre par canal,
  les N plus grands, sans « Autres »).
- **Table, tableau croisé et jauge** dans le formulaire du graphique : 2ᵉ dimension et « + Ajouter une mesure » (table),
  lignes × colonnes (tableau croisé), minimum, maximum, objectif, seuils « 30 ; 45 » et sens des couleurs (jauge) ; mesures
  « part », « minimum », « maximum » proposées. Validation du JSON pour les trois types. Exemples dans le jeu B : « Ventes par
  catégorie », « Chiffre d'affaires : région × canal », « Part des commandes Web ».
  Aussi dans le jeu A (« Profil par nationalité », « Tranche d'âge × état civil », « Part des personnes de nationalité
  belge ») et le jeu D (« Continents en 2025 », « Population en 2025 : continent × niveau de revenu », « Espérance de vie
  moyenne en 2025 »).
- **Reprise de l'ancien format** : configurations gardées dans le navigateur, classeurs Excel aux lignes `kpi` et jeux
  livrés passent en tuiles KPI placées en tête ; l'export n'écrit plus de lignes `kpi`.

### Tests
- KPI en tuile : rendu et validation du type `kpi`, formulaire (un chiffre, un chiffre par, plusieurs indicateurs),
  migration, aller-retour, sélecteurs ; table (tri, niveaux), tableau croisé (totaux, chaleur), jauge (zones, objectif,
  bornes). 374 vérifications, 14 suites.

## [0.6.0] — 2026-12-09

Registre des types (`StatsKit.types`), rendu factorisé et `StatsKit.esc` ; nuage par série et diagramme de Gantt ;
démonstration plus légère (SheetJS chargé à la demande, 0,5 Mo au lieu de 1,4 Mo à l'ouverture), thème du système,
menu ⋯ du jeu, jeu E, `app.js` découpé en quatre scripts, formulaire piloté par une table de champs, jetons de design ;
tests découpés en 14 suites. Plan de l'audit du 9 décembre 2026 réalisé. Pendant le développement, `main` s'identifiait
comme `0.6.0-dev`.

### Graphiques
- **Registre des types** (`StatsKit.types`, lecture seule) : une seule déclaration par type de graphique (libellé, famille,
  parts d'un total, valeurs négatives, pleine largeur conseillée, champs lus). La bibliothèque en dérive ses règles
  (`compatible`, valeurs négatives, graphiques à axes) ; la démo, sa liste de types, ses libellés, la validation et les champs
  affichés par le formulaire (`data-champ` au lieu de listes de types). Comportement inchangé.
- **Rendu factorisé**, sans changement visible (rendu de toutes les tuiles des jeux A à E comparé octet par octet) :
  aiguillage de `bloc()` et de `rendre()` par tables (`DESSINS`, `RENDUS`) au lieu de chaînes de `if` ; racine SVG commune
  (`svgRacine`) ; graduations de l'axe x numérique communes au nuage et aux bulles (`grilleX`).
- **`StatsKit.esc(texte)`** : l'échappement HTML de la bibliothèque, exposé ; la démo l'utilise au lieu de ses deux copies.
- **Nuage par série** (`nuage` + `series`) : la couleur et la légende cliquable suivent la série (« Autres » compris), comme
  pour les bulles par ligne ; la légende filtre avant l'échantillonnage (au-delà de `maxPoints`). La dimension, si elle est
  donnée, reste rappelée dans l'infobulle (nom › dimension › série).
- **Diagramme de Gantt** (`gantt`) : une barre par ligne entre `debut` et `fin`, une rangée par valeur de la dimension
  (plusieurs barres possibles sur une rangée), triée par date de début ou `dimension.ordre` ; couleur et légende cliquable
  par série ; avancement (partie foncée, 0–1 ou 0–100 %) ; trait « aujourd'hui » ; axe du temps adaptatif ; infobulle
  (dates, durée, avancement) ; clic sur une rangée → détail. Lignes aux dates illisibles ou inversées : ignorées et signalées.
- **`StatsKit.lireDate(v, fin?)`** : lecture des dates (`Date`, `AAAA-MM-JJ`, `JJ/MM/AAAA`, `AAAA-MM`, `AAAA`, série Excel).
- `stats-kit.css` : rayons par variables `--sk-rayon-xs`, `--sk-rayon`, `--sk-rayon-m`, `--sk-rayon-l`, qui reprennent les
  jetons `--rayon-*` de la page hôte quand ils existent (valeurs de repli inchangées : 4, 6, 8, 10 px).

### Démonstration
- **SheetJS chargé à la demande** (premier import ou export Excel) : 930 Ko de moins à l'ouverture (0,5 Mo au lieu de
  1,4 Mo). Adresse et empreinte gardées dans `<template id="srcXlsx">` ; échec de chargement signalé, nouvel essai possible ;
  `DemoIO.exporterXlsx` renvoie une promesse, nouvelle fonction `DemoIO.chargerXlsx`.
- **Thème du système** à la première visite (clair ou sombre), suivi en direct tant qu'aucun choix n'est gardé ; le bouton
  de thème garde la priorité.
- Formulaire : champ « Série » pour le nuage ; série = dimension refusée ; avec une série, la dimension s'appelle
  « Catégorie (infobulle) ».
- Formulaire : type « Diagramme de Gantt » (colonnes de début, de fin et d'avancement devinées, case « Trait
  aujourd'hui », série facultative) ; validation de la configuration (`debut`, `fin`, `avancement`, `aujourdhui`).
- Nouveau jeu fictif **E — planning de projet** : 17 tâches et un comité de pilotage mensuel, deux Gantt (par tâche et par
  responsable), charge par responsable et par phase, avancement moyen.
- **Menu ⋯ du jeu de données** (près de la liste des jeux ; flèches, Échap, clic à côté) :
  - **Renommer** n'importe quel jeu (Entrée valide, Échap annule) : nom non vide et unique (casse ignorée), aussitôt dans la
    liste. Il nomme le fichier exporté et, écrit dans la feuille « configuration » (ligne `jeu`), est repris au réimport ;
    deux jeux du même nom sont distingués (« (2) »). Le nom d'un jeu livré est gardé dans le navigateur.
  - **Supprimer** le jeu (après confirmation, puis « Annuler » dans le message) : un jeu importé est oublié ; un jeu livré
    est retiré de la liste (gardé dans le navigateur) et revient par **Rétablir les jeux de démonstration**. Le dernier jeu
    ne peut pas être supprimé.
- **`js/app.js` découpé** en quatre scripts, sans changement visible (rendu des tuiles et champs du formulaire comparés avant /
  après) : `js/formulaire.js` (fenêtre « Ajouter / Modifier », infobulle, KPI, JSON, champs selon le type, palettes),
  `js/selecteurs.js` (barre des sélecteurs, hiérarchies), `js/derivees.js` (colonnes dérivées) et `js/app.js` (jeux, menu ⋯,
  onglets, rendu, actions sur les tuiles, import / export) : 1 492 lignes avant, 453 après. Chaque module reçoit d'`app.js` un
  contexte commun (`courant()`, `analyse()`, `garderConfig`, `rendu`, `message`, `choisir`) et lui renvoie une petite API.
- **Formulaire piloté par une table de champs** (`CHAMPS`, `CHAMPS_KPI` dans `js/formulaire.js`) : chaque réglage (sous-titre,
  top N, filtre, couleur, format, largeur, orientation, palette, cadrage, avancement, colonnes x / y / taille…, et ceux du KPI)
  déclare une fois comment il se vide, s'écrit et se lit ; la remise à zéro, le remplissage, la lecture et la fusion des
  réglages simples en découlent. Ajouter un réglage = une ligne de table. La partie propre à chaque type (dimension, série,
  niveaux, mesure, détail) reste écrite en code. Sans changement visible (champs et JSON comparés avant / après sur toutes
  les tuiles et tous les KPI des jeux A à E, et pour chaque type en ajout).
- **`npm run demo`** (`scripts/demo.js`) : recopie `src/stats-kit.js` et `src/stats-kit.css` dans `demo/lib/` et met à jour
  les empreintes `?v=…`, en une commande ; `npm run demo:verifier` contrôle sans rien modifier.
- **Jetons de design** en tête de `demo/app.css` : rayons (`--rayon-xs` à `--rayon-bandeau`, `--rayon-rond`), espacements
  (`--esp-1` à `--esp-5`), ombres (`--ombre-*`, `--voile-fenetre`) et couleurs du bandeau d'accueil (`--intro-*`) au lieu
  de valeurs en dur (70 usages). Rendu identique au pixel près (40 captures : thèmes clair et sombre, 1280 et 390 px, jeux
  A à E, fenêtre, menu, tableau, sélecteur).

### Tests
- **Suites découpées par thème** : `tests/stats-kit-demo.test.js` (1 392 lignes, un seul scénario) devient 11 suites
  indépendantes (`demo-base`, `demo-tuiles`, `demo-import`, `demo-graphiques`, `demo-cartes`, `demo-selecteurs`,
  `demo-formulaire`, `demo-acces`, `demo-memoire`, `demo-jeux`, `demo-chargement`). Chacune ouvre sa page
  (`tests/_demo.js` : `ouvrirDemo`, `choisirJeu`, `importerCsv`) et pose son état de départ ; les 213 vérifications sont
  toutes conservées.
- **`demo-calculs`** (nouveau, sans navigateur, < 0,1 s) : `DemoSpec` (validation des tuiles, KPI, sélecteurs et colonnes
  dérivées ; conversion ; dates), `DemoAuto` (genre des colonnes, tranches, tuiles proposées valides pour chaque jeu) et
  `StatsKit.lireDate`.
- **`demo-aller-retour`** (nouveau) : chaque tuile et KPI des jeux A à E, ✏️ puis « Enregistrer » sans retouche → JSON
  strictement identique.
- **`tests/lancer.js`** : `npm test` lance les suites une par une et affiche un bilan (vérifications, échecs, durée) ;
  `npm run test:calculs` : seulement les suites sans navigateur ; `node tests/lancer.js <suite>…` : les suites nommées.
- Sans Playwright installé (ou avec un `CHROMIUM_PATH` erroné), un seul message dit quoi faire (`npm ci`, puis
  `npx playwright-core install chromium`) au lieu d'une pile d'erreurs par suite ; les suites sans navigateur tournent.

## [0.5.0] — 2026-12-09

Bulles par série (couleur, légende cliquable, une bulle par catégorie et par série) ; démonstration : colonnes dérivées
(année, trimestre, semestre ou mois d'une colonne de dates). Pendant le développement, `main` s'identifiait comme `0.5.0-dev`.

### Graphiques
- **Bulles par série** (`bulles` + `series`) : couleur et légende cliquable par valeur de la série (« Autres » compris).
  Regroupées (`regrouper: true`), une bulle par catégorie **et** par valeur : x, y = moyennes des lignes du couple, surface =
  mesure, clic = détail du couple (ex. continent × niveau de revenu). Par ligne, la série colore les bulles et la dimension
  reste rappelée dans l'infobulle (nom › dimension › série).

### Démonstration
- Formulaire : champ « Série » pour les bulles. Jeu D : tuile « Continents par niveau de revenu en 2025 ».
- **Colonnes dérivées** (onglet Tableau, « + Colonne dérivée ») : `{ nom, source, calcul }` — année, trimestre (« 2025 T1 »),
  semestre ou numéro du mois d'une colonne de dates ou de mois (« 2025-03 », « 2025-03-15 », « 15/03/2025 », « 2025 T1 »,
  « 2025 S2 », année seule ; illisible → cellule vide). Seules les colonnes de dates sont proposées (des nombres nombreux, comme
  un revenu, ne sont pas des années) ; aperçu et nom refusé s'il existe déjà. La colonne est placée après sa source, signalée
  dans le tableau (« dérivée de mois »), utilisable dans les tuiles, KPI et sélecteurs, gardée avec la configuration
  (`statskit-demo.config`) et exportée dans la feuille « configuration » (genre `colonne`, résumé « annee = année de « mois » ») ;
  au réimport, elle est recalculée (la copie de la feuille de données n'est pas gardée en double). ✕ la retire (avec
  « Annuler »), refusé tant qu'un KPI, une tuile ou un sélecteur s'en sert.

## [0.4.0] — 2026-12-08

Nouveaux graphiques (histogramme, barres empilées 100 %, heatmap, bulles, carte), palettes nommées, orientation des
barres, légende cliquable, séries sur les barres simples et le barres + ligne, corrections de l'audit du 7 décembre ;
démonstration refaite (jeu D, sélecteurs hiérarchiques, export Excel des hiérarchies). Pendant le développement, `main`
s'identifiait comme `0.4.0-dev`.

### Corrections (audit du 7 décembre 2026)
- **Histogramme** : un pas trop fin pour la plage (ex. pas 1 de 0 à 1 000, soit 1 000 intervalles) n'est plus tronqué à
  200 intervalles en perdant silencieusement des observations. Le bloc affiche un message avec le nombre d'intervalles
  nécessaires et un pas conseillé ; `intervalles()` renvoie alors une liste vide avec `trop: { n, pas, conseil }`.
- **Sécurité** : `hauteur` et `ratio` ne sont utilisés que si ce sont des nombres finis > 0 (10 000 au plus). Sinon, ils sont
  ignorés : un texte n'entre plus tel quel dans un attribut SVG. L'éditeur JSON de la démo les refuse, comme un `pas` ou un
  nombre d'`intervalles` qui ne serait pas un nombre > 0.
- **Série « Autres »** dans les courbes, aires et barres + ligne : les valeurs non listées y sont affectées comme dans les
  barres empilées (règle commune `affecteurSeries`). Elle n'affiche plus 0. Une série sans ligne garde sa valeur vide.
- **Tuiles automatiques** de la démo : les lignes dont la série est vide vont dans une série « Non renseigné ». La barre
  et son détail comptent désormais les mêmes lignes.
- Carte en détail : le nom du fond était déjà converti sur `main` depuis l'audit. Un test le vérifie désormais.

### Graphiques
- **Légende cliquable** : avec au moins deux séries (barres, empilées, histogramme, lignes, aires, combine) ou deux
  catégories (nuage, bulles), chaque entrée est un bouton (`aria-pressed`) qui ne garde que les séries choisies, sans
  changer leurs couleurs. Aucune série choisie : toutes s'affichent. Le focus reste sur le bouton ; une nouvelle
  configuration (`maj`) efface la sélection. Le nuage et les bulles filtrent avant l'échantillonnage.
- **Barres simples par série** (`type: 'barres'` + `series`) : barres empilées. Une moyenne ou une médiane y est refusée,
  comme pour les barres empilées : `compatible(type, mesure, series)`.
- **Barres empilées avec valeurs négatives** : chaque série s'empile de son côté de zéro, dans sa couleur, à l'horizontale
  comme à la verticale. Avant, cela donnait le message « valeurs négatives ».
- **Barres + ligne par série** (`combine` + `series`) : barres groupées (axe de gauche) et une courbe par série (axe de
  droite) ; une série absente d'une catégorie ne donne pas de point ; infobulle par série.
- KPI : `infobulle` (liste de mesures, comme pour un bloc) est maintenant affichée au survol, sous `info` ; elle était
  acceptée par la validation de la démo mais jamais dessinée.
- **Histogramme** (`type: 'histogramme'`) : distribution d'une colonne numérique en intervalles contigus de même largeur
  (automatiques — règle de Sturges, bornes rondes —, ou `dimension.intervalles`, `dimension.pas`, `dimension.classes`),
  tous affichés dans l'ordre, vides compris ; barres jointives, axe gradué aux bornes ; histogramme empilé avec `series` ;
  mesure additive (`compte`, `somme`). Nouvelle fonction `StatsKit.intervalles(valeurs, options)`.
- **Barres empilées 100 %** (`type: 'barres-empilees100'`) : chaque barre vaut 100 % et se partage entre les valeurs
  de la série (répartition de la série dans chaque catégorie) ; part écrite dans le segment quand elle tient, infobulle
  « catégorie : total — série A x % (n) / série B y % (n) » ; `series` obligatoire, mesure additive.
- **Palettes nommées** (`StatsKit.PALETTES`, `palette: 'nom'`) : defaut, daltonisme (Okabe & Ito), contrastee, vive,
  pastel, terre, et séquentielles bleus, verts, chaude, viridis, gris. `imposerPalette: true` : la palette remplace toutes
  les couleurs écrites dans la configuration (séries, catégories, couleur unique, ligne), détail compris. Pyramide : avec
  une palette autre que celle par défaut, le 2ᵉ côté prend sa 2ᵉ couleur.
- **Heatmap** (`type: 'heatmap'`) : tableau croisé coloré, lignes = `dimension`, colonnes = `colonnes` ; couleur =
  mesure (toute mesure, moyenne comprise), valeur écrite dans la case quand elle tient (blanche sur les cases foncées),
  libellés de colonnes tournés à 45° s'ils sont trop larges, case sans ligne en gris, clic = détail de la case.
- **Bulles** (`type: 'bulles'`) : nuage dont la surface suit `taille` (une bulle par ligne), ou `regrouper: true` : une
  bulle par catégorie de la dimension (x, y = moyennes, surface = mesure, cliquable). Étiquettes sans chevauchement.
- **Carte** (`type: 'carte'`) : choroplèthe (`fond` GeoJSON + `cleFond` : propriété des zones reliée à la dimension ;
  valeurs sans zone signalées) ou points (`lat`, `lon` : une bulle par catégorie ou par ligne) ; projection de Mercator,
  `cadrage: 'donnees' | 'fond'`. StatsKit n'embarque aucun fond.
- Échelle de couleur commune (heatmap, carte) : du minimum au maximum, divergente avec des négatives ; légende dégradée.
- **Orientation** (`orientation: 'horizontale' | 'verticale'`) pour les barres, barres empilées (et 100 %), barres en % et
  l'histogramme : barres verticales dessinées sur axes (valeurs négatives sous l'axe zéro, valeur au-dessus de chaque
  colonne, détail au clic). Défaut inchangé pour les barres (horizontales) ; histogramme vertical.

- Bulles et carte : étiquettes posées sur 8 positions autour de la bulle (côtés et diagonales), jamais sur une autre
  bulle ni hors du dessin ni sur l'axe y, avec un halo ; au-delà de 8 étiquettes, celle qui ne trouve pas de place est
  omise (son nom reste dans l'infobulle). Rayon des bulles réduit quand elles sont nombreuses ; étiquettes jusqu'à 40 bulles.
- Bulles : axes x / y et infobulle au format neutre (décimales gardées) ; le `format` du bloc ne vaut que pour la taille.
- Carte en points : cadrage minimal (une seule commune n'est plus zoomée sur un point).
- Détail : plus de grand vide entre le graphique et son détail dans une carte étirée.

- Carte : `sansDonnee: false` = ne dessiner que les zones renseignées (ni zones grises, ni « sans donnée » dans la légende).
- Carte : le cadrage sur les données ne tient compte que des contours principaux de chaque zone (≥ 20 % du plus grand) —
  la Guyane, le Svalbard ou la pointe de la Russie passée le 180ᵉ méridien n'étirent plus le cadre au monde entier.
- Nuage et bulles par ligne : `etiquette: { champ }` = nom de chaque point (ex. le pays) ; l'infobulle donne ce nom puis la
  catégorie de couleur (« continent : Europe ») — elle ne montrait que la catégorie ; noms écrits à côté jusqu'à 40 bulles.
- `indicateurs` : `lignes` propres à un indicateur (ex. lignes filtrées par un sélecteur), à la place de celles du bloc.

### Démonstration
- **Refonte visuelle** reprise d'un prototype :
  - palette verte claire et sombre ;
  - bandeau avec marque, « Importer », exports CSV / Excel groupés et bouton de thème à bascule (`aria-pressed`) ;
  - bloc d'introduction « Explorer les données » avec le choix du jeu ;
  - barre « Filtres » pour les sélecteurs ;
  - barre d'outils en deux groupes ;
  - boutons sans émojis.
  Les boutons « Colonnes » indiquent leur état (`aria-pressed`). Les identifiants utilisés par le script sont inchangés.
  La démo reprend aussi le prototype complet (fichiers sources) : formulaire avec une série pour « barres » et
  « barres + ligne », série « Non renseigné » quand la colonne a des cellules vides.
- **Export Excel des sélecteurs** : feuille « hierarchies » (un bloc par sélecteur hiérarchique : ses niveaux en colonnes,
  une ligne par chemin complet — continent, pays —, nombre de lignes de données et « retenu » oui / non selon la sélection) ;
  colonne « resume » en clair dans « configuration » (ex. « continent › pays : Europe, Amériques › Brésil »). Le réimport suit
  la colonne json (sélecteurs, niveaux et choix repris à l'identique) et le message compte les sélecteurs repris.
- **Sélecteurs hiérarchiques** (arbre) : `{ niveaux: ['continent', 'pays'], chemins: [['Europe'], ['Asie', 'Japon']] }`.
  ▸ / ▾ pour déplier ; cocher un parent retient tout ce qu'il contient ; décocher un enfant d'un parent coché garde ses frères
  (Europe moins la France = les autres pays d'Europe) ; parent à moitié coché ; recherche : le nœud trouvé et ses parents.
  Jeu D : continent › pays ; jeu C : région › province › commune. « Ajouter un sélecteur » propose les hiérarchies détectées
  dans les données (chaque valeur n'a qu'un parent ; colonnes jumelles comme pays / iso3 comptées une fois).
  Clé du sélecteur dans `horsSelecteurs` : « continent › pays ». Les sélecteurs d'une colonne (`{ champ, valeurs }`) restent valides.
- **Créer une hiérarchie** (« ➕ Ajouter un sélecteur » › « 🌳 Créer une hiérarchie… ») : une colonne par niveau, ↑ ↓ ✕,
  « Ajouter un niveau » (jusqu'à 5), « Trier du plus large au plus détaillé », hiérarchies détectées proposées en un clic.
  Aperçu (nombre de valeurs par niveau) et avertissements : niveau moins détaillé sous un plus détaillé, valeurs rangées sous
  plusieurs parents (elles apparaissent sous chacun). « 🌳 Niveaux… » dans un sélecteur modifie ses niveaux (ou fait d'un
  sélecteur simple une hiérarchie) ; les choix des niveaux restés en tête sont gardés, `horsSelecteurs` suit le nouveau nom.
- Sélecteurs : un clic dans la liste redessinée (▸, « Tout effacer ») ne ferme plus la fenêtre ; après « Tout effacer »,
  le focus va à la recherche (Échap fonctionne encore).
- Sélecteurs : une carte filtrée se cadre sur la sélection (son cadrage « tout le fond » est ignoré tant que le filtre s'applique) ;
  une carte de zones n'affiche alors que les zones retenues (ex. les pays du continent sélectionné).
- **Empreintes de version** dans `demo/index.html` (`js/app.js?v=3f2a…`) : après une mise à jour, le navigateur ne mélange plus
  la nouvelle page et d'anciens scripts gardés en cache (ex. « Nom de chaque point » vide). `npm run empreintes` les recalcule ;
  les tests échouent si elles sont périmées.
- **Sélecteurs** (barre au-dessus des onglets) : une colonne, choix multiple de valeurs avec recherche (sans accents) et
  nombre de lignes par valeur (compte tenu des autres sélecteurs ; 0 = grisée). Portée : toute la page, ou les tuiles et KPI
  cochés (`horsSelecteurs` pour les autres) ; le tableau suit tous les sélecteurs ; rappel 🔎 sous le titre des tuiles
  filtrées ; « N lignes retenues sur M ». Gardés avec la configuration (navigateur, feuille « configuration » de l'export
  Excel). Jeu D : sélecteur « continent ».
- Formulaire : « Nom de chaque point » (nuage, bulles par ligne) ; le nuage reçoit aussi les réglages communs (sous-titre, filtre…).
  Jeu D : bulles « Richesse et santé » nommées par pays.
- **Formulaire de tuile** : sous-titre, top N (les N premières valeurs, le reste en « Autres » ; vide = toutes), filtre
  (colonne = valeur) dans « Données » ; couleur unique, format des valeurs (entier, 1 décimale, euros) et largeur
  (automatique, pleine, une colonne) dans « Apparence ». Formulaire de KPI : couleur. Une couleur écrite autrement qu'en
  #rrggbb dans le JSON est gardée tant qu'on ne la change pas.
- Suppression d'une tuile ou d'un KPI : confirmation demandée (focus sur « Annuler ») ; poignée ⠿ à gauche du titre.
- **Jeu C : région → province → commune** : les plus grandes villes de chaque province ajoutées (Brabant wallon
  compris) — 31 communes, 744 lignes, nouvelle colonne `province` ; chômage et revenu propres à chaque commune. Tuiles
  hiérarchiques : bulles, barres et carte par région, clic = provinces de la région, puis clic = communes de la province ;
  heatmap province × mois ; cartes des communes et des provinces.
- **Détails imbriqués** dans le JSON des tuiles : un `detail` peut avoir le sien (3 niveaux au plus), format hérité.
- **Déplacer, réorganiser, dupliquer une tuile** : poignée ⠿ à glisser (souris, doigt ou stylet ; un repère montre où la
  tuile s'insère) ou flèches ← → / Début / Fin au clavier ; ⧉ duplique la tuile juste après elle (« (copie) »). Ordre
  gardé dans le navigateur, « Annuler » après chaque action.
- **Onglet « Détail au clic »** : titre du détail et mesure du détail (type et colonne) ; vides = automatiques (« par » +
  la colonne ; la mesure de la tuile, qu'il suit).
- **Infobulle au formulaire** (tuile : onglet Apparence ; KPI) : une ligne par mesure — mesure, colonne, valeur comptée
  (pour une part), libellé (`{n}` = la valeur, automatique s'il est vide), décimales — avec ＋ / ✕ ; synchronisée avec le
  JSON. Elle ne se réglait jusqu'ici que dans le JSON.
- **Jeu D : 171 pays** (tous ceux du fond « monde » sauf les terres australes et 4 territoires sans données propres),
  au lieu de 45 : Finlande, Danemark, Bolivie, Honduras, Guatemala, Nicaragua, Équateur… Détail des bulles par
  continent : 15 pays les plus peuplés.
- **Fenêtre « Ajouter / Modifier » réorganisée** : le formulaire de tuile en onglets **Données · Apparence · Détail au
  clic**, et le **JSON à côté, synchronisé en direct** dans les deux sens (une saisie au formulaire réécrit le JSON et y
  fait défiler la ligne changée ; un JSON valide met le formulaire à jour, réglages avancés gardés ; état « à jour /
  incomplet / invalide »). JSON compact (petits tableaux et objets sur une ligne). Sur écran étroit, le JSON passe sous
  le formulaire. Remplace les onglets « Formulaire » / « JSON (avancé) ».
  Le JSON est **masqué par défaut** (il reste généré par le formulaire et enregistré) ; le bouton « { } JSON » l'affiche
  pour les réglages avancés, choix gardé dans les préférences.
- **Palette** au choix pour toute la page (🎨, gardée dans les préférences, avec aperçu) et par tuile (formulaire,
  prioritaire sur celle de la page) ; une palette choisie remplace les couleurs fixées dans les tuiles.
- Types « Histogramme » et « Barres empilées 100 % », choix de l'orientation dans le formulaire ; tuiles automatiques et détail automatique : histogramme
  pour une colonne numérique (au lieu de barres par tranche).
- **Heatmap, bulles et cartes** dans le formulaire (« Colonnes » de la heatmap ; taille des bulles ou une bulle par
  catégorie ; fond de carte, propriété des zones ou latitude / longitude détectées) et en exemples : jeu A (heatmap âge ×
  état civil, carte du monde des nationalités), jeu C (heatmap chômage commune × mois, bulles par commune, naissances
  placées sur la Belgique, chômage par région). Jeu A : nationalités en codes ISO3 ; jeu C : vraies communes belges, avec
  `lat` / `lon`.
- **Jeu D — indicateurs par pays** (fictifs, ordres de grandeur plausibles) : 45 pays × 10 années (2016 – 2025),
  codes ISO3, continent, capitale (latitude / longitude), population, PIB / habitant, espérance de vie, accès à internet,
  urbanisation, CO₂ / habitant, niveau de revenu ; 8 tuiles : carte de l'espérance de vie, bulles « richesse et santé »
  (un pays par bulle) et par continent, heatmaps internet (continent × année), CO₂ (15 premiers pays × année) et
  continent × niveau de revenu, carte des capitales, courbes par continent.
- Heatmap : un « top N » garde les plus fortes valeurs de la mesure, triées par valeur. Bulles : axe sans valeurs
  négatives quand toutes les données sont positives ; étiquettes qui évitent aussi les bulles voisines.
- **Fonds de carte embarqués** (`demo/fonds/monde.js`, `demo/fonds/belgique.js`) : Natural Earth (domaine public),
  simplifiés par `outils/fabriquer-fonds.py` (Douglas-Peucker) ; la démo reste utilisable hors ligne.
- **Configuration gardée** : les KPI et tuiles modifiés des jeux A, B et C (détail au clic, type, mesure…) sont gardés
  dans le navigateur (`statskit-demo.config`) et repris à la prochaine ouverture ; relus avec la validation de l'onglet
  JSON (configuration refusée → origine). Bouton « ↺ Tuiles d'origine » (avec « Annuler ») pour revenir à l'origine.

## [0.3.1] — 2026-12-07

Première version publiée dans ce dépôt. StatsKit est né dans une application d'enquêtes (versions 0.1 → 0.3.1),
d'où il a été extrait tel quel : le **code est identique** à sa dernière version là-bas, seuls les commentaires
d'en-tête et les chemins (`src/`, `demo/`) ont changé.

### Graphiques
- Barres (simples, empilées, en %), anneau, pyramide, treemap, Sankey ; indicateurs (KPI).
- **Barres divergentes** : des barres simples avec des valeurs négatives s'affichent de part et d'autre d'un axe zéro
  (`couleurNegative`, `--sk-negatif`).
- **Graphiques à axes** : `lignes` (une courbe par série), `aires` (seule, ou empilées par série), `combine`
  (barres + ligne, axe de droite pour la ligne), `nuage` (x / y numériques, couleur par catégorie, échantillon régulier
  signalé au-delà de 4 000 points). Graduations rondes, valeurs négatives sous l'axe zéro, valeur absente = trou dans
  la courbe, libellés de l'axe x sans chevauchement.
- **Détail au clic** sur toute catégorie ; sans mesure propre, il reprend celle du bloc (la valeur cliquée se répartit).

### Exactitude
- Lecture **stricte** des nombres (`nombre`) : « 12abc » → ignoré ; « 1.234,56 », « 1,234.56 », « 1 234,5 » reconnus.
- Minimum / maximum par boucle (aucun plantage sur de gros volumes) ; tranches contiguës, sans trou ni double compte.
- **Additivité** : anneau, barres en %, barres empilées, pyramide, treemap et aires empilées n'acceptent que des mesures
  qui s'additionnent (`compatible`, `additive`) ; sinon un message remplace un dessin faux.
- **Comptages dédoublonnés** (« une fois par ménage », valeurs distinctes) : additifs seulement si aucune clé ne tombe
  dans deux catégories, vérifié sur les données (`agreger(...).doublons`).
- **Sankey** : nombre de lignes ou somme (flux et total pondérés) ; toute autre mesure est refusée, jamais ignorée.
- **Valeur absente ≠ 0** : une moyenne sans donnée vaut `null`, affichée « — ».
- Valeurs de cellule « constructor », « __proto__ » traitées comme des catégories ordinaires.

### Accessibilité
- Éléments cliquables utilisables au clavier (Entrée / Espace), `aria-expanded` sur ceux qui ouvrent un détail ;
  anneau à un arrêt de tabulation par part ; treemap cliquable exposé aux lecteurs d'écran ; infobulle au survol,
  au toucher et au focus.

### Démonstration (`demo/`)
- Jeux fictifs A (population), B (ventes) et C (indicateurs mensuels : soldes négatifs, séries dans le temps).
- Onglets Graphiques / Tableau (paginé), import / export CSV (anti-formule) et Excel (feuille « configuration »),
  tuiles automatiques, ajout / modification au formulaire ou en JSON avec validation, graphique du détail au choix ou
  automatique d'après les données, préférences d'affichage gardées dans le navigateur, cibles tactiles de 44 px.
