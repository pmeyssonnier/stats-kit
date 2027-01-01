# StatsKit

**▶ Démonstration en ligne : https://pmeyssonnier.github.io/stats-kit/demo/** · [Changelog](CHANGELOG.md) · licence MIT · documente la **version 0.15.0** (`StatsKit.version`)

Blocs statistiques **pilotés par une configuration** — barres (divergentes si négatives), barres empilées, barres en %, anneau,
pyramide, histogramme, treemap, Sankey, lignes, aires, barres + ligne, nuage de points, matrice de nuages, radar, bulles, heatmap, carte (zones ou points),
diagramme de Gantt, indicateurs (KPI), jauge, table, tableau croisé, compte de résultat (écarts au budget ou à N-1, en cascade), graphe de connaissances — avec détail au clic, légende cliquable, infobulle et export en image. **Sans dépendance**, en un seul script classique
(ouvrable en `file://`), compatible avec une CSP stricte (aucun gestionnaire inline, tout texte injecté est échappé).

Aucun nom de colonne, aucun texte, aucune couleur n'est écrit en dur : tout vient de la configuration.

**Démonstration** : [en ligne](https://pmeyssonnier.github.io/stats-kit/demo/) (GitHub Pages, republiée à chaque envoi sur
`main`) ou `demo/index.html` en double-clic — huit jeux de données fictifs (dont F, un suivi d'enquête avec le KPI « ⏱️ Time to do », G, des états financiers avec réel et budget, et H, un graphe de connaissances), toutes les sortes de graphiques, filtres simples ou
hiérarchiques, import CSV ou Excel, export Excel, tuiles ajoutées au formulaire ou en JSON. Tout reste dans le navigateur : aucune donnée n'est envoyée.

| Fichier | Rôle |
|---|---|
| `src/stats-kit.js` | la bibliothèque, en un seul fichier (`window.StatsKit`, ou `require('./src/stats-kit.js').StatsKit` sous Node) |
| `src/parts/` | ses fragments, un par section (calcul, rendus, axes, Gantt, tableaux, bloc…) : on les modifie, `npm run assembler` (ou `npm run demo`) les recolle dans `src/stats-kit.js` |
| `src/stats-kit.css` | ses styles (classes `.sk-*`, variables `--sk-*`) |
| `demo/` | l'application de démonstration, autonome (`demo/lib/` = copies de `src/` + SheetJS pour l'Excel de la démo seulement) |
| `tests/` | calculs (sans navigateur) et démonstration (Playwright) |

## Versions et copies

Ce dépôt est la **référence** de StatsKit. Chaque version est publiée (étiquette `vX.Y.Z`, *release* GitHub avec
`stats-kit.js`, `stats-kit.css` et leurs empreintes sha256) ; un projet qui embarque StatsKit en **copie une version
publiée sans la modifier** et vérifie l'empreinte par un test (« non-dérive »). Une évolution se fait ici, puis se recopie.
`StatsKit.version` donne la version chargée. Pas de version de développement : `main` garde le numéro de la dernière
version publiée ; les évolutions s'inscrivent sous « Non publié » dans `CHANGELOG.md`, et le numéro ne change qu'au moment
de publier (`VERSION` dans `src/parts/01-constantes.js`, `package.json`, `package-lock.json`, puis `npm run demo`). Seuls les fichiers de la
*release*, vérifiés par leur empreinte, font foi : une copie prise sur `main` entre deux versions peut porter le même numéro
qu'eux sans leur être identique.

## Démarrage

```html
<link rel="stylesheet" href="src/stats-kit.css">
<div id="chiffres"></div>
<div id="parPays"></div>
<script src="src/stats-kit.js"></script>
<script>
  var lignes = [
    { menage: 1, sexe: 'F', age: 34, pays: 'BE', revenu: '2 450,50' },
    { menage: 1, sexe: 'M', age: 36, pays: 'FR', revenu: 3100 },
    { menage: 2, sexe: 'F', age: 71, pays: 'BE', revenu: '' },
  ];
  StatsKit.bloc('chiffres', lignes, {   // un bloc « kpi » : plusieurs chiffres côte à côte
    type: 'kpi', titre: 'En bref', mesures: [
      { libelle: 'Personnes', mesure: { type: 'compte' } },
      { libelle: 'Ménages', mesure: { type: 'compte', distinct: 'menage' } },
      { libelle: 'Âge moyen', mesure: { type: 'moyenne', champ: 'age' }, decimales: 0, suffixe: ' ans' },
    ] });
  StatsKit.bloc('parPays', lignes, {
    type: 'barres', titre: 'Personnes par pays',
    dimension: { champ: 'pays', libelle: function (v) { return { BE: 'Belgique', FR: 'France' }[v] || v; } },
    detail: { type: 'treemap', titre: 'par sexe', dimension: { champ: 'sexe' } },
  });
</script>
```

Les **lignes** sont un tableau d'objets (une ligne = un enregistrement). Une colonne se désigne par son **nom** ou par une
**fonction** `(ligne) => valeur`.

## API (`window.StatsKit`)

| Fonction | Rôle | Renvoie |
|---|---|---|
| `bloc(el, lignes, config)` | dessine un bloc complet : agrégation, graphique, détail au clic, infobulle, bouton PNG | l'objet bloc (ci-dessous) |
| `indicateurs(el, lignes, defs, options?)` | rangée d'indicateurs (KPI) ; gardée pour compatibilité, un bloc de type `kpi` fait la même chose avec en plus le détail au clic et l'export PNG | — |
| `dessiner(el, type, items, options?)` | primitive : dessine des items **déjà calculés** | — |
| `intervalles(valeurs, { intervalles?, pas? })` | intervalles contigus d'un histogramme, de largeur « ronde » | `[{ min, max, libelle }]` |
| `agreger(lignes, config)` | calcul pur : groupement, mesure, séries, tri, « top N + Autres », tranches | `items` (+ `items.doublons`, voir *Additivité*) |
| `calculer(lignes, mesure)` | une mesure sur un ensemble de lignes | nombre, ou `null` si aucune donnée |
| `preparerSankey(lignes, config)` | colonnes et flux d'un Sankey | `{ colonnes, flux, total, negatif }` |
| `infoLignes(lignes, defs, config?)` | texte d'infobulle (une ligne par mesure) | texte |
| `lireDate(valeur, fin?)` | lecture d'une date : objet `Date`, `AAAA-MM-JJ`, `JJ/MM/AAAA`, `AAAA-MM`, `AAAA`, numéro de série Excel ; `fin: true` lit `AAAA-MM` et `AAAA` comme le **dernier** jour de la période | `Date` (minuit UTC) ou `null` |
| `nombre(valeur)` | lecture **stricte** d'un nombre (voir *Nombres*) | nombre ou `null` |
| `additive(mesure)` | la mesure s'additionne-t-elle toujours entre sous-groupes ? | booléen |
| `compatible(type, mesure, series?)` | le couple graphique / mesure est-il possible ? (contrôle de la configuration ; des barres avec `series` se lisent comme des parts) | booléen |
| `infobulle.attacher(conteneur)` | active l'infobulle (souris, toucher, focus clavier) sur tout `[data-sk-tip]` | — |
| `exporterPng(el, nom?, options?)` | image PNG d'un élément ; `options.auRepli(nomSvg)` appelé si le navigateur impose un SVG | — |
| `types` | **registre des types** de graphique, en lecture seule : `{ barres: { libelle, famille, parts?, negatif?, large?, champs }, … }`. Familles : `categories`, `axes`, `points`, `flux`, `grille`, `carte`, `temps`, `chiffres` (KPI, jauge), `tableau` (table) ; `champs` : réglages lus par le type (`serie`, `mesure`, `top`, `orientation`, `detail`, `xy`, `taille`, `etiquette`, `ligne`, `dates`, `carte`, `kpi`, `jauge`, `table`, `format`). Sert à construire un formulaire ou valider une configuration | objet gelé |
| `esc(texte)` | échappement HTML / SVG (`& < > " '`), celui qu'utilise la bibliothèque pour tout texte injecté | texte |
| `sansCouleurs(config)` | copie de la configuration sans ses couleurs écrites (`couleur`, `couleurLigne`, `couleurs` d'une dimension ou d'un niveau, couleurs des séries) : ce que retire `imposerPalette` | objet |
| `PALETTE`, `PALETTES`, `TEXTES`, `version` | palette par défaut, palettes nommées, textes par défaut, numéro de version | |
| `encreSur(couleur)`, `pctTxt(n, total)` | encre lisible sur un fond, pourcentage arrondi (« <1 % ») | texte |

`el` est un élément ou son `id`.

### L'objet bloc

| Propriété | Rôle |
|---|---|
| `el`, `config`, `items` | conteneur, configuration courante, items dessinés |
| `maj(lignes, retouche?)` | redessine avec de nouvelles lignes (et, facultatif, des réglages modifiés : la sélection de la légende est alors effacée) |
| `ouvrirDetail(cle)`, `fermerDetail()` | ouvre / ferme le détail d'un élément (un second clic sur le même le referme) |
| `retenir(cles)` | marque des éléments comme retenus (les autres estompés), sans redessin ; `null` : plus aucun (voir *Filtrage croisé*) |
| `exporterPng(nom?)` | exporte le bloc en image |

## Configuration d'un bloc

| Clé | Valeur |
|---|---|
| `type` | `'barres'`, `'barres-empilees'`, `'barres-empilees100'`, `'barres100'`, `'histogramme'`, `'donut'`, `'pyramide'`, `'treemap'`, `'sankey'`, `'lignes'`, `'aires'`, `'combine'`, `'nuage'`, `'matrice'`, `'radar'`, `'bulles'`, `'heatmap'`, `'carte'`, `'gantt'`, `'kpi'` (indicateur : voir *Indicateurs (KPI)*), `'jauge'`, `'table'`, `'croise'` (voir *Table, tableau croisé, jauge*), `'resultat'` (voir *Compte de résultat*), `'graphe'` (voir *Graphe de connaissances*), `'constat'` (voir *Constat*) |
| `orientation` | `'horizontale'` ou `'verticale'` : barres, barres empilées, barres empilées 100 %, barres en %, histogramme (voir *Barres ou histogramme*) |
| `titre`, `sousTitre` | textes de l'en-tête |
| `exportPng`, `nomFichier` | bouton ⬇ PNG (oui par défaut s'il y a un titre), nom du fichier |
| `source`, `date`, `pied` | pied de tuile « Source : … · Données au … » (voir *Source et date des données*) |
| `dimension` | ce qui forme les catégories (voir ci-dessous) |
| `series` | partage de chaque barre (barres, barres empilées, barres empilées 100 %, pyramide, histogramme), une courbe / une couche par valeur (lignes, aires), barres groupées et une courbe par valeur (combine), couleur et légende des points d'un nuage et des bulles (regroupées : une bulle par catégorie et par valeur) : `{ champ, valeurs: { M: { libelle, couleur }, F: {…} }, autres? }`. Des valeurs négatives s'empilent de part et d'autre de zéro. |
| `mesure` | ce qu'on compte (voir *Mesures*) ; par défaut le nombre de lignes |
| `detail` | configuration d'un bloc dessiné sous le graphique au clic, sur les lignes de l'élément cliqué ; sans `mesure` propre, il reprend celle du bloc (la valeur cliquée se répartit) ; il peut avoir son propre `detail` (hiérarchie, ex. région → province → commune) |
| `infobulle` | `[{ type, champ, valeur?, distinct?, decimales?, libelle: 'Âge moyen : {n}' }]` : mesures ajoutées à l'infobulle |
| `niveaux` | Sankey : `[dimension, dimension, …]`, une colonne par dimension |
| `colonnes` | heatmap : la dimension des colonnes (les lignes sont `dimension`) |
| `x`, `y`, `taille`, `regrouper` | nuage et bulles : `{ champ, libelle? }` ; bulles : `taille` (surface) par ligne, ou `regrouper: true` (une bulle par catégorie) |
| `axes` | axes numériques : `{ x, y, yDroite }`, chacun `{ titre?, unite?, decimales?, min?, max?, multiplicateur? }` (`multiplicateur` : `100` pour afficher une part en %, toute autre valeur est ignorée) ; `x: { periode: 'mois' }` (courbes, aires, barres + ligne) ; voir *Graphiques à axes* |
| `debut`, `fin`, `avancement`, `aujourdhui` | Gantt : colonnes de dates `{ champ }` (voir `lireDate`), avancement `{ champ, sur? }` (0–1 ou 0–100 % pour toute la colonne : 100 dès qu’une valeur dépasse 1, ou `sur: 1 | 100` ; échelle fixée au premier dessin, `maj` la garde), trait du jour (`true` ou une date). Axe du temps : jours, semaines ou mois selon la période, l’année au-dessus des mois si la place manque ; sous 48 px par mois (téléphone), noms fixes et calendrier qui défile, ouvert sur aujourd’hui (`defilement: false` pour tout tasser) |
| `fond`, `cleFond`, `lat`, `lon`, `cadrage`, `cadrageSans` | carte : GeoJSON du fond, propriété des zones reliée à la dimension, ou colonnes de position ; `'donnees'` / `'fond'` ; clés des zones ou points que le cadrage ignore (ex. `['RUS']`) |
| `couleur`, `couleurNegative` | couleur des barres simples, couleur des barres négatives |
| `palette` | couleurs des catégories : une liste, ou le nom d'une palette de `PALETTES` (sinon `PALETTE`) |
| (toute couleur) | `#hex`, nom (`red`), `rgb()` / `hsl()` (et `rgba`, `hsla`, `hwb`, `lab`, `lch`, `oklab`, `oklch`) ou `var(--nom)` ; une autre écriture (« `red; background: url(…)` ») est retirée de la configuration — la couleur par défaut ou de la palette la remplace — pour que rien d'autre n'entre dans un attribut `style` ; les mots-clés `inherit`, `initial`, `unset`, `revert` ne sont pas des couleurs (retirés aussi). La valeur d'une variable `var(--nom)` est celle que définit la page hôte : StatsKit ne la contrôle pas |
| `imposerPalette: true` | la palette remplace **toutes** les couleurs écrites (`couleur`, `couleurLigne`, `couleurs` d'une dimension, couleurs des séries), détail compris ; `couleurNegative` est gardée |
| `legende: false` | sans légende. Avec au moins deux séries (ou deux catégories de nuage / bulles), la légende est **cliquable** : chaque entrée est un bouton (`aria-pressed`) qui ne garde que les séries choisies ; aucune choisie = toutes |
| `ratio`, `hauteur`, `adaptatif: false` | proportions du treemap / Sankey (adaptées à la largeur par défaut), hauteur en pixels ; un nombre > 0 (au plus 10 000), toute autre valeur est ignorée |
| `indice` (pyramide), `libelles: 'classique'`, `infobulleRubans: false` (Sankey) | réglages propres à un type |
| `format(n)`, `langue` | mise en forme des nombres (jamais appelée sur une valeur absente : « — ») |
| `textes`, `traduire(cle, defaut)` | remplacer les textes de `TEXTES` (traduction) |
| `auClic(item, bloc, evenement)`, `preparer(lignes, bloc)` | réagir au clic (rendre `false` : pas de détail) ; fournir soi-même les items |
| `retenus` | clés d'éléments marqués (classe `sk-retenu`, `aria-pressed`), les autres estompés ; colonne d'un graphique à axes : bande teintée |

### Dimension

```js
{ champ: 'age',
  classes: [[0, 14, '0–14'], [15, 64, '15–64'], [65, null, '65 +']],   // tranches (null : sans borne)
  libelle: function (valeur, ligne) { … },                             // libellé affiché
  ordre: 'valeur' | 'cle' | 'libelle' | ['BE', 'FR'] | function (a, b) { … },
  top: 8, autres: 'Autres' | false,                                    // 8 premières + « Autres »
  couleurs: { BE: '#1a237e' }, ignorerVides: true,
  nom: 'Âge' }                                                        // nom affiché (en-têtes de table, infobulles) au lieu du champ
```

**Tranches** : contiguës, sans trou ni double compte. Une valeur entre la fin d'une tranche et le début de la suivante
(49,5 entre `[0, 49]` et `[50, 99]`) va dans la première ; une valeur égale au début de la suivante (`[0, 2.5]` puis
`[2.5, 5]`) va dans la suivante. Si des tranches se chevauchent, la première qui contient la valeur l'emporte.

### Mesures

| `type` | Résultat |
|---|---|
| `compte` | nombre de lignes |
| `somme` | somme de `champ` (cellules vides ou illisibles ignorées) |
| `moyenne`, `mediane`, `min`, `max` | sur les valeurs numériques de `champ` ; `null` s'il n'y en a aucune |
| `distinct` | nombre de valeurs différentes de `champ` |
| `part` | % des lignes renseignées dont `champ` vaut `valeur` (texte, liste ou fonction) |

`distinct: 'menage'` (sur toute mesure sauf `distinct`) : chaque ménage n'est compté **qu'une fois** — par exemple le
nombre de ménages (`{ type: 'compte', distinct: 'menage' }`) ou la taille moyenne des ménages sur des lignes « personnes ».
`unite` : texte ajouté après la valeur de la mesure dans les infobulles (« Russie : 72 ans ») et l'en-tête du détail ; pas sur les axes. Les mesures ajoutées par `infobulle` placent leur unité dans leur libellé (`'PIB / hab. : {n} €'`).

**Valeur absente** : une moyenne, une médiane, un minimum, un maximum ou une part sans aucune donnée vaut `null` ; elle
s'affiche « — », sans barre, en fin de liste — jamais 0.

### Nombres

`StatsKit.nombre` (utilisé par toutes les mesures) lit strictement : `12`, `-12,5`, `12.5`, `1 234,56` (espaces, y compris
insécables), `1.234,56`, `1,234.56`. Un texte non numérique (`12abc`) donne `null` (cellule ignorée). Ambigu : `1.234` et
`1,234` sont lus comme des décimaux (1,234).

## Barres ou histogramme

| | Barres (`barres`, `barres-empilees`, `barres-empilees100`, `barres100`) | Histogramme (`histogramme`) |
|---|---|---|
| Ce qu'il montre | une **valeur par catégorie** : comparer des catégories (nationalités, communes…) | la **distribution** d'une colonne **numérique** (âge, revenu…) |
| Axe des catégories | catégories distinctes (ou tranches choisies), **triées par valeur** par défaut | intervalles **contigus de même largeur**, **dans l'ordre**, vides compris |
| Barres | séparées | **jointives** (l'axe est continu) ; graduations aux bornes (0, 10, 20…) |
| Mesure | toute mesure (moyenne, médiane… en barres simples) | effectif (`compte`) ou `somme` : la hauteur s'additionne |
| Orientation par défaut | horizontale (libellés longs lisibles) | verticale |

Trois façons de lire des barres avec une série ou des parts :

| Type | Chaque barre | Exemple |
|---|---|---|
| `barres-empilees` | la valeur de la catégorie, partagée entre les séries (longueurs comparables d'une barre à l'autre) | personnes par état civil, hommes / femmes |
| `barres-empilees100` | **100 %**, partagée entre les séries : la **répartition de la série dans la catégorie** (part écrite dans chaque segment quand elle tient) | part de femmes par état civil |
| `barres100` | la **part de la catégorie dans le total** (une couleur par catégorie) ; avec une `series`, cette part est découpée par série (chaque segment = part du total, légende) | part de chaque état civil dans la population, hommes / femmes |

Texte de chaque barre de `barres100` (0.13.0) : **`affichage: 'part'`** (défaut, « 56% »), **`'nombre'`** (« 34 ») ou
**`'nombre-part'`** (« 34 (56%) », comme la légende de l'anneau), en barres comme en colonnes. La longueur de la barre montre
toujours la part ; avec `'nombre'`, la part reste dans l'infobulle. Toute autre valeur : la part.

Échelle des barres horizontales de `barres100` : **`echelle: 'total'`** (défaut : la piste vaut 100 % du total, une part de 36 %
remplit 36 % de la piste), **`'max'`** (la plus forte part remplit la piste, les autres en proportion) ou **`'max-arrondi'`** (la
piste va de 0 % à la dizaine au-dessus de la plus forte part — 40 % pour 36 %, 5 % sous 5 % —, borne « 0% … 40% » écrite sous
les pistes). Les textes et les infobulles ne changent pas. Toute autre valeur : `'total'`. En colonnes, l'axe des valeurs suit
déjà la plus forte part. Dans les barres horizontales et divergentes, la colonne des valeurs a la largeur de la plus longue valeur,
sur une ligne : toutes les pistes ont la même longueur. Quand la place manque, le libellé rétrécit d'abord (points de suspension) ;
la piste garde au moins 32 px. Navigateur sans `subgrid` (CSS) : disposition en ligne précédente.

Intervalles de l'histogramme : automatiques (règle de Sturges, 5 à 20 intervalles de largeur 1, 2, 2,5 ou 5 × 10ⁿ), ou
`dimension.intervalles: N`, `dimension.pas: largeur`, ou `dimension.classes`. Chaque intervalle est `[a ; b[` (b va au
suivant), le dernier `[a ; b]`. Une `series` empile l'histogramme (ex. âge par sexe). Au plus **200 intervalles** : un `pas`
trop fin pour l'étendue des valeurs n'est pas tronqué en silence, un message donne le nombre nécessaire et un pas conseillé
(`intervalles(…).trop = { n, pas, conseil }`).

`orientation: 'verticale'` dessine les barres en colonnes (axe des valeurs à gauche, valeur au-dessus de chaque colonne si
elle tient) ; `orientation: 'horizontale'` dessine l'histogramme en lignes jointives.

## Palettes

`palette: 'daltonisme'` (ou une liste `['#…', …]`) ; `StatsKit.PALETTES` les contient toutes :

| Nom | Genre | Usage |
|---|---|---|
| `defaut` | catégorielle, 15 couleurs | palette de StatsKit |
| `daltonisme` | catégorielle, 8 couleurs (Okabe & Ito) | distinguable par les daltoniens |
| `contrastee`, `vive`, `pastel`, `terre` | catégorielles | catégories sans ordre |
| `bleus`, `verts`, `chaude`, `viridis`, `gris` | séquentielles (du foncé au clair) | catégories **ordonnées** : tranches, intervalles, mois |

Sans `imposerPalette`, les couleurs écrites dans la configuration (ex. Hommes en bleu, Femmes en rose) gardent la main et la
palette colore le reste. Le détail hérite de la palette du bloc.

Démonstration : la palette choisie en haut de la page remplace les couleurs écrites dans les tuiles, mais garde celles du
dictionnaire du jeu (« Libellés et couleurs ») ; décocher « Couleurs des libellés » lui fait tout remplacer.

## Additivité : quels graphiques pour quelles mesures

Un anneau, des barres en %, des barres empilées, une pyramide ou un treemap montrent des **parts d'un total** ou des
segments **mis bout à bout** : leurs valeurs doivent s'additionner. StatsKit refuse de dessiner un résultat faux et affiche
un message à la place.

| Mesure | Barres simples | Anneau, barres %, empilées (et 100 %), histogramme, pyramide, treemap | Sankey |
|---|---|---|---|
| `compte`, `somme` | ✓ | ✓ (sans valeur négative) | ✓ |
| `compte` / `somme` avec `distinct`, ou `distinct` | ✓ (sans %) | ✓ **si** aucune clé n'est dans deux catégories, sinon message | ✗ message |
| `moyenne`, `mediane`, `min`, `max`, `part` | ✓ | ✗ message | ✗ message |

Graphiques à axes : **lignes**, **aire seule** et **barres + ligne** acceptent toute mesure et les valeurs négatives (sous l'axe
zéro) ; des **aires empilées** (avec série) demandent une mesure additive, comme des barres empilées ; le **nuage** n'agrège pas
(un point par ligne).

- **Clés dans plusieurs catégories** : un ménage dont les membres ont deux nationalités compte une fois dans chacune ; la
  somme des parts dépasserait le nombre de ménages. `agreger(…).doublons` donne le nombre de clés concernées (0 = additif :
  ex. ménages par taille de ménage).
- **Valeurs négatives** : des barres simples s'affichent de part et d'autre d'un **axe zéro** (barres divergentes, sans
  pourcentage) ; les graphiques de parts affichent un message.
- **Sankey** : les flux sont pondérés par 1 (`compte`) ou par la colonne (`somme`), total compris.
- `compatible(type, mesure)` dit si un couple est possible d'après la seule configuration ; les mesures dédoublonnées sont
  vérifiées au dessin, sur les données.

## Graphiques à axes

```js
// Courbes : une par valeur de série ; l'axe horizontal est la dimension, triée par clé (mois « 2025-01 »…, années, tranches).
StatsKit.bloc('chomage', lignes, { type: 'lignes', titre: 'Chômage moyen', dimension: { champ: 'mois' },
  series: { champ: 'region', valeurs: { BXL: { libelle: 'Bruxelles', couleur: '#f9a825' }, VL: { libelle: 'Flandre' } } },
  mesure: { type: 'moyenne', champ: 'chomage_pct' } });
// Aires : sans série, une aire jusqu'à l'axe zéro (négatifs dessous) ; avec série, couches EMPILÉES (compte ou somme).
StatsKit.bloc('naiss', lignes, { type: 'aires', dimension: { champ: 'mois' }, series: { … }, mesure: { type: 'somme', champ: 'naissances' } });
// Barres + ligne : deux mesures, deux axes (barres à gauche, ligne à droite) ; avec une série : barres groupées et une ligne par valeur.
StatsKit.bloc('combi', lignes, { type: 'combine', dimension: { champ: 'mois' }, mesure: { type: 'somme', champ: 'naissances' },
  mesureLigne: { type: 'moyenne', champ: 'chomage_pct' }, libelleBarres: 'Naissances', libelleLigne: 'Chômage (%)', couleurLigne: '#c62828' });
// Nuage : un point par ligne (x, y numériques), couleur par catégorie ; au-delà de maxPoints (4 000), échantillon régulier signalé.
// Avec series, la couleur (et la légende cliquable) suit la série ; la dimension reste rappelée dans l'infobulle.
StatsKit.bloc('nuage', lignes, { type: 'nuage', x: { champ: 'revenu', libelle: 'Revenu (€)' }, y: { champ: 'chomage_pct', libelle: 'Chômage (%)' },
  dimension: { champ: 'region' } });
// Matrice de nuages : un nuage par paire de colonnes (2 à 8), l'histogramme de chaque colonne sur la diagonale (empilé par catégorie).
// Même couleur (dimension ou series), légende cliquable et etiquette que le nuage ; au-delà de maxPoints (800), échantillon signalé.
// Graduations abrégées (150 k, 2 M) ; une ligne sans valeur lisible dans une colonne compte dans les autres histogrammes et n'est
// absente que des nuages qui lisent cette colonne. Infobulles des points écrites au survol (aucune limite de nombre) ; résumé pour
// les lecteurs d'écran (chaque colonne : n, min, médiane, max ; chaque paire : corrélation) ; cases d'au moins 48 px : sur une tuile
// étroite, la grille défile à l'horizontale (zone focusable, nommée).
StatsKit.bloc('paires', lignes, { type: 'matrice', variables: [{ champ: 'pib_hab', libelle: 'PIB / hab.' }, 'esperance_vie', 'internet_pct'],
  dimension: { champ: 'continent' }, etiquette: { champ: 'pays' } });
// Radar : un profil sur 3 à 12 axes, sur une échelle commune ; un polygone par valeur de series (sans série : un seul, sa valeur
// écrite sous le nom de chaque axe). Axes = valeurs de la dimension (top N, ordre, classes ; toute mesure ; clic sur un axe : détail)…
StatsKit.bloc('profil', lignes, { type: 'radar', dimension: { champ: 'style' }, mesure: { type: 'moyenne', champ: 'score' },
  max: 100, suffixe: ' %', series: { champ: 'equipe' } });
// … ou une colonne numérique par axe (variables) : la mesure (moyenne par défaut ; mediane, somme, min, max, part { valeur })
// porte sur chaque colonne ; clic sur un polygone : détail de ses lignes. min / max : bornes de l'échelle (défaut : de 0, ou de la
// plus petite valeur négative, à une valeur ronde ; 100 pour une part). Une moyenne sans donnée n'a pas de point (contour ouvert,
// non rempli), jamais un faux 0 ; une valeur au-delà d'une borne fixée est posée sur le bord, l'infobulle garde la vraie valeur.
StatsKit.bloc('styles', lignes, { type: 'radar', variables: [{ champ: 'delegatif', libelle: 'Délégatif' }, 'autocratique', 'democratique',
  'formateur'], series: { champ: 'equipe' }, min: 0, max: 100 });
```

- `cumul: true` (courbes, aires ; 0.11.0) : somme courante dans l'ordre de l'axe, par série (« ménages réalisés cumulés ») ;
  mesure additive (compte, somme), sinon message à la place du graphique ; une valeur absente compte pour 0 ; `item.increment`
  (et `item.seriesIncrement`) garde la valeur propre au point.
- Axe des y aux graduations rondes (1, 2, 2,5 ou 5 × 10ⁿ), qui contient zéro pour les barres et les aires.
- Valeur absente (moyenne d'un mois sans donnée) : la courbe s'interrompt, jamais un faux 0.
- Libellés de l'axe horizontal espacés pour ne pas se chevaucher (un sur deux, un sur cinq… selon la largeur).
- Infobulle et détail au clic par catégorie de l'axe horizontal (une bande invisible par mois, sur toute la hauteur).
- Dessin dans un repère à la taille réelle du bloc (texte net) ; `hauteur` fixe la hauteur en pixels.
- Légende cliquable (deux séries ou plus) : un clic ne garde que les séries choisies, axes recalculés ; le nuage et les bulles
  filtrent leurs catégories **avant** l'échantillonnage.

Dans la démo, **Apparence → Réglages des axes** règle le format et les bornes des axes numériques. Le combiné sépare
l’axe des barres (`y`) de l’axe de la ligne (`yDroite`). Pour un nuage ou des bulles, le format et les bornes de `x` et
`y` se règlent indépendamment, et leurs titres se règlent avec les colonnes. Une borne omise reste automatique.

```js
axes: {
  x: { titre: 'Mois', periode: 'mois' },
  y: { titre: 'Naissances', min: 0, decimales: 0 },
  yDroite: { titre: 'Chômage', unite: '%', decimales: 1, min: 0, max: 0.2, multiplicateur: 100 },
}
```

Le multiplicateur change l’affichage des valeurs. Les bornes se saisissent dans l’unité des données. Dans cet exemple,
`0.2` s’affiche `20,0 %`. Pour une courbe, une aire ou un combiné, `periode: 'mois'` utilise les clés `AAAA-MM` et
laisse une place vide pour chaque mois absent entre les observations. Les mois absents ne créent ni valeurs ni lignes
de détail. Le mode « Catégories » reste le réglage par défaut.

### Lignes de référence et annotations

```js
StatsKit.bloc('chomage', lignes, { type: 'lignes', titre: 'Chômage moyen', dimension: { champ: 'mois' },
  mesure: { type: 'moyenne', champ: 'chomage_pct' },
  references: [
    { valeur: 'moyenne' },                                                     // « Moyenne : 8,6 % », calculée sur la courbe
    { valeur: 8, libelle: 'Objectif', couleur: '#2e7d32', style: 'plein' },    // valeur fixe
    { de: 9.5, a: 11, libelle: 'Vigilance', couleur: '#ef6c00' }],             // zone
  annotations: [{ cle: '2025-03', texte: 'Plan emploi' }, { cle: '2026-01', texte: 'Nouvelle mesure' }] });
```

- `references` — lignes lisibles sur toute la largeur, libellé au bout (décalé si deux libellés se touchent) :
  - `valeur` : un nombre, ou `'moyenne'`, `'mediane'`, `'min'`, `'max'` calculés sur les valeurs **tracées** (total d'une
    barre ou d'une aire empilée) ; `libelle` (sinon « Moyenne », « Médiane »… ou la valeur seule), `couleur`, `style` :
    `'tirets'` (défaut), `'plein'`, `'pointilles'` ;
  - ou une zone `{ de, a, libelle?, couleur? }` (bande colorée légère) ;
  - `axe` : `'y'` (défaut), `'x'` pour un nuage (ligne verticale), `'droite'` pour la ligne d'un combiné ;
  - l'échelle s'étend pour montrer la ligne (sauf borne d'axe fixée : hors de l'axe, pas de ligne).
- Types : barres (simples ou empilées, horizontales : un trait par barre, libellés au-dessus ; verticales), histogramme,
  lignes, aires, barres + ligne, nuage. Pas sur des barres en % (valeurs en parts).
- `annotations` : `[{ cle, texte, couleur? }]` → trait vertical sur la catégorie `cle` de l'axe horizontal (un mois, une
  année…), texte en haut (étagé quand deux textes se suivent de près) ; lignes, aires, combiné, barres verticales. Nuage :
  `[{ x, y, texte }]` entoure le point. Une clé absente de l'axe est ignorée.
- Accessibilité : chaque ligne, zone ou annotation a son infobulle (« Référence — Objectif : 8,0 % », « 2025-03 — Plan
  emploi »), reprise dans la liste lue par les lecteurs d'écran ; le libellé est écrit, jamais la couleur seule.
- Dans la démo : **Apparence → Ligne de référence** (moyenne, médiane ou valeur fixe, libellé) et **Annotations** (une par
  ligne, « 2024-03 : Lancement », ou « x ; y : texte » pour un nuage) ; les autres références du JSON (zones, 2ᵉ ligne,
  couleurs) sont gardées. Exemple : « Chômage moyen : repères » (jeu C).

## Heatmap, bulles et carte

```js
// Heatmap : un tableau croisé coloré — lignes = dimension, colonnes = « colonnes » ; couleur = mesure (toute mesure,
// moyenne comprise : rien ne s'additionne). Valeur écrite dans la case quand elle tient, en blanc sur une case intense d'une
// couleur foncée (en foncé sur une couleur claire : jaune…, comme encreSur) ; case sans ligne grise.
StatsKit.bloc('heat', lignes, { type: 'heatmap', dimension: { champ: 'commune' }, colonnes: { champ: 'mois' },
  mesure: { type: 'moyenne', champ: 'chomage_pct' }, palette: 'chaude' });
// Bulles : un nuage dont la SURFACE suit une 3ᵉ colonne (une bulle par ligne) ; etiquette = nom de chaque bulle (infobulle,
// et écrit à côté quand il a la place), la dimension (couleur) étant rappelée dessous (« region : Flandre ») — de même pour un nuage.
StatsKit.bloc('bul', lignes, { type: 'bulles', x: { champ: 'chomage_pct' }, y: { champ: 'revenu_median' }, taille: { champ: 'population' },
  dimension: { champ: 'region' }, etiquette: { champ: 'commune' } });
// … ou une bulle par catégorie : x, y = moyennes, surface = mesure, cliquable (détail).
StatsKit.bloc('bul2', lignes, { type: 'bulles', regrouper: true, dimension: { champ: 'commune' }, x: { champ: 'chomage_pct' },
  y: { champ: 'revenu_median' }, mesure: { type: 'somme', champ: 'naissances' } });
// … avec une série : couleur et légende cliquable par valeur ; regroupées, une bulle par catégorie ET par valeur
// (ex. un continent × un niveau de revenu ; x, y = moyennes des lignes du couple, surface = mesure, clic = détail du couple).
// Par ligne, la série colore les bulles et la dimension reste rappelée dans l'infobulle.
StatsKit.bloc('bul3', lignes, { type: 'bulles', regrouper: true, dimension: { champ: 'continent' }, x: { champ: 'pib_hab' },
  y: { champ: 'esperance_vie' }, mesure: { type: 'somme', champ: 'population_m' },
  series: { champ: 'niveau_revenu', valeurs: { faible: { libelle: 'Revenu faible' }, eleve: { libelle: 'Revenu élevé' } }, autres: { libelle: 'Autres' } } });
// Carte choroplèthe : les valeurs de la dimension sont celles d'une propriété des zones du fond (GeoJSON, lon / lat WGS84) ;
// sansDonnee: false = ne dessiner que les zones renseignées (ex. les pays d'un continent filtré), sans les autres en gris.
StatsKit.bloc('monde', lignes, { type: 'carte', fond: geojsonMonde, cleFond: 'iso3', dimension: { champ: 'nationalite' } });
// Carte en points : une bulle par catégorie (position moyenne) ou par ligne, surface = mesure ; fond facultatif.
StatsKit.bloc('be', lignes, { type: 'carte', fond: geojsonBelgique, lat: { champ: 'lat' }, lon: { champ: 'lon' },
  dimension: { champ: 'commune' }, mesure: { type: 'somme', champ: 'naissances' }, cadrage: 'fond' });
// L'Europe sans s'étirer jusqu'au Pacifique : la Russie reste dessinée et colorée, mais le cadrage ne la suit pas.
StatsKit.bloc('europe', lignesEurope, { type: 'carte', fond: geojsonMonde, cleFond: 'iso3', dimension: { champ: 'pays' },
  cadrageSans: ['RUS'] });
```

- Échelle de couleur : intensité de `couleur` (ou de la 1ʳᵉ couleur de la palette), du minimum au maximum quand toutes les
  valeurs sont positives (contraste maximal) ; divergente autour de zéro avec des négatives (`couleurNegative`). Légende
  dégradée « min ▭ max » (et « sans donnée » sur une carte).
- Carte : projection de Mercator ; cadrage sur les zones qui ont une donnée (`'donnees'`, défaut) ou sur tout le fond
  (`'fond'`). `cadrageSans: ['RUS']` exclut des zones (valeurs de `cleFond`) ou des points (valeurs de la dimension) du
  cadrage : ils restent dessinés, coupés au bord si besoin ; si la liste exclut tout, elle est ignorée. Une valeur de la
  dimension absente du fond est signalée sous la carte (« 1 valeur(s) sans zone… »).
- StatsKit n'embarque **aucun fond** : `fond` est un objet GeoJSON (`FeatureCollection` de `Polygon` / `MultiPolygon`).
  La démonstration en fournit deux, simplifiés depuis Natural Earth (domaine public) : `demo/fonds/monde.js` (pays :
  `iso3`, `nom`) et `demo/fonds/belgique.js` (`province`, `region`), produits par `outils/fabriquer-fonds.py` et chargés à la
  demande (`demo/js/fonds.js`, dont le catalogue reprend leur en-tête : à mettre à jour avec un nouveau fond).
- Bulles et points : étiquettes posées de la plus grande bulle à la plus petite, quel que soit leur nombre, sans chevauchement ni sur une autre bulle,
  sinon omises (le nom reste dans l'infobulle) — sauf jusqu'à 8 étiquettes, et pour les 5 plus grandes bulles, qui peuvent couvrir une bulle voisine ;
  note « Surface des bulles : … (la plus grande : …) ».

## Diagramme de Gantt

```js
// Une barre par ligne, de « debut » à « fin » ; une rangée par valeur de la dimension (la tâche). Couleur et légende
// cliquable par série ; partie foncée = avancement ; trait pointillé « aujourd'hui ».
StatsKit.bloc('plan', lignes, { type: 'gantt', dimension: { champ: 'tache' }, debut: { champ: 'debut' }, fin: { champ: 'fin' },
  series: { champ: 'phase' }, avancement: { champ: 'avancement' }, aujourdhui: true,
  detail: { dimension: { champ: 'responsable' }, mesure: { type: 'somme', champ: 'charge_j' }, type: 'barres' } });
```

- Plusieurs lignes pour une même valeur (un comité mensuel, ou `dimension: { champ: 'responsable' }` pour le plan de charge
  de chacun) se suivent sur la même rangée. `etiquette: { champ: 'tache' }` donne le nom de chaque barre dans son infobulle
  (la tâche d'un responsable).
- Rangées triées par date de début, ou selon `dimension.ordre` (liste, `'libelle'`, `'cle'`, fonction).
- Axe du temps adapté à la durée (jours, semaines, mois, trimestres, années). Infobulle d'une barre : son étiquette, la série, les dates, la
  durée en jours, l'avancement, puis les mesures de `infobulle` calculées sur SA ligne (une réunion du comité : sa charge, pas
  celle de la rangée). Clic sur une rangée → détail sur toutes ses lignes.
- Lignes sans dates lisibles, ou finissant avant de commencer : ignorées et signalées sous le graphique.

## Table, tableau croisé, jauge

```js
// Table agrégée : une ligne par valeur de la dimension (ou par combinaison des dimensions de « niveaux »), une colonne par mesure,
// ligne de total (chaque total est la mesure calculée sur toutes les lignes retenues : une moyenne reste une moyenne).
StatsKit.bloc('ventes', lignes, { type: 'table', titre: 'Ventes par catégorie', dimension: { champ: 'categorie' }, mesures: [
  { libelle: 'Commandes', mesure: { type: 'compte' } },
  { libelle: 'CA', mesure: { type: 'somme', champ: 'montant' }, decimales: 0, suffixe: ' €' },
  { libelle: 'Panier moyen', mesure: { type: 'moyenne', champ: 'montant' }, decimales: 2, suffixe: ' €', couleur: '#6a1b9a' },
], detail: { type: 'barres', dimension: { champ: 'region' } } });
// Tableau croisé : lignes = dimension, colonnes = « colonnes » ; totaux de ligne, de colonne et général ; chaleur: true colore les cases
StatsKit.bloc('croise', lignes, { type: 'croise', dimension: { champ: 'region' }, colonnes: { champ: 'canal' },
  mesure: { type: 'somme', champ: 'montant' }, chaleur: true });
// Jauge (demi-cercle) : la mesure entre min et max ; zones colorées à partir de chaque seuil, trait de l'objectif
StatsKit.bloc('web', lignes, { type: 'jauge', titre: 'Part des commandes Web', mesure: { type: 'part', champ: 'canal', valeur: 'Web' },
  decimales: 0, suffixe: ' %', cible: 50, seuils: [
    { valeur: 0, couleur: '#c62828', libelle: 'Faible' }, { valeur: 30, couleur: '#f9a825' }, { valeur: 45, couleur: '#2e7d32', libelle: 'Bon' } ] });
// Réalisé / potentiel : maximum calculé sur les mêmes lignes, seuils en % de l'échelle, « 83 % réalisé » sous la valeur
StatsKit.bloc('indemnite', lignes, { type: 'jauge', titre: 'Indemnité nette', mesure: { type: 'somme', champ: 'indemnite_nette' },
  max: { type: 'somme', champ: 'indemnite_potentielle' }, pourcent: 'réalisé', seuils: [
    { pourcent: 0, couleur: '#c62828' }, { pourcent: 50, couleur: '#f9a825' }, { pourcent: 80, couleur: '#2e7d32' } ] });
```

- **Table** : `dimension`, ou `niveaux: [dimension, …]` (jusqu'à 4 colonnes de dimension, valeurs répétées grisées) ;
  `mesure` ou `mesures` (comme un KPI : `libelle`, `decimales`, `suffixe`, `format`, `couleur`) ; `top`, `ordre`, `classes`
  comme des barres. Clic sur un en-tête : tri (une mesure d'abord décroissante, une dimension croissante ; un 2ᵉ clic
  inverse). En-tête, 1ʳᵉ colonne et total restent visibles au défilement ; `maxLignes` (500 par défaut), au-delà une note le
  signale ; `totaux: false` retire le total. Clic sur une ligne → détail.
- **Tableau croisé** : toute mesure (moyenne comprise) ; totaux de ligne, de colonne et général calculés chacun sur ses
  lignes (`totaux: false` pour les retirer) ; case sans ligne grisée ; `chaleur: true` colore les cases (légende de couleur,
  `palette` ; texte des cases intenses en blanc, sauf sur une couleur claire). Clic sur une case ou un total → détail sur ses lignes.
- **Jauge** : `min` (0 par défaut), `max` (100 pour une part, sinon la valeur arrondie au-dessus : 734 → 1 000), ou une
  mesure `max: { type, champ }` calculée sur les mêmes lignes (ex. le potentiel) ;
  `seuils: [{ valeur, couleur, libelle? }]` (la valeur prend la couleur de sa zone ; `{ pourcent: 80, couleur }` : à 80 % de
  l'échelle) ; `pourcent: true` ou un texte : « 83 % » (+ texte) sous la valeur et dans l'infobulle ; `cible` ; `decimales`, `suffixe`,
  `format` comme un KPI ; infobulle et détail au clic. `max` ≤ `min` : message à la place de la jauge.

### Mise en forme conditionnelle

Une table (par colonne de mesure) ou un tableau croisé (ses cases) peut recevoir `miseEnForme` : **barres de données** derrière
le chiffre, **échelle de couleur**, **règles** (couleur, fond, gras selon un seuil) et **icônes** ▲ ● ▼. Les totaux ne sont jamais
mis en forme ; les réglages se combinent (barres + règle, icônes + règle…).

```js
StatsKit.bloc('regions', lignes, { type: 'table', dimension: { champ: 'sous_continent' }, mesures: [
  { libelle: 'Population', mesure: { type: 'somme', champ: 'population_m' }, suffixe: ' M', miseEnForme: { barres: true } },
  { libelle: 'Espérance de vie', mesure: { type: 'moyenne', champ: 'esperance_vie' },
    miseEnForme: { icones: { seuils: [70, 78] } } },                       // ▼ sous 70, ● de 70 à 78, ▲ dès 78
  { libelle: 'Internet', mesure: { type: 'moyenne', champ: 'internet_pct' }, suffixe: ' %',
    miseEnForme: { regles: [{ si: '<', valeur: 80, couleur: 'var(--sk-negatif)', gras: true }, { si: '>=', valeur: 95, fond: '#dcedc8' }] } },
  { libelle: 'CO₂ / hab.', mesure: { type: 'moyenne', champ: 'co2_hab' }, miseEnForme: { echelle: { couleur: '#6d4c41' } } }] });
// Tableau croisé : miseEnForme au niveau de la tuile, appliquée à toutes les cases
StatsKit.bloc('croise', lignes, { type: 'croise', dimension: { champ: 'region' }, colonnes: { champ: 'canal' },
  mesure: { type: 'somme', champ: 'marge' }, miseEnForme: { icones: true, regles: [{ si: '<', valeur: 0, couleur: '#c62828' }] } });
```

- **`barres: true`** (ou `{ couleur, couleurNegative }`) : longueur proportionnelle à la valeur, depuis un axe (à gauche si tout
  est positif ; valeurs négatives vers la gauche, en `couleurNegative`). Couleur par défaut : l'accent du thème (`--sk-accent`).
- **`echelle: true`** (ou `{ couleur, couleurNegative }`) : fond de plus en plus intense, comme la heatmap (du minimum au maximum,
  divergente autour de 0 avec des négatifs ; texte clair sur les cases foncées). Sur un croisé `chaleur: true`, l'échelle du croisé reste.
- **`regles: [{ si, valeur, couleur?, fond?, gras? }]`** : `si` vaut `<`, `<=`, `>`, `>=`, `=` ou `!=` ; la **première** règle vraie
  s'applique. Un `fond` sans `couleur` choisit un texte lisible ; il remplace l'échelle dans sa case.
- **`icones: true`** (ou `{ seuils: [bas, haut], sens }`) : ▲ dès `haut`, ● entre les deux, ▼ sous `bas` ; sans seuils, les tiers
  des valeurs. `sens: 'baisse'` : le plus bas est le mieux (▼ en vert, ▲ en rouge). Forme **et** couleur, texte « (élevé) »,
  « (moyen) », « (faible) » pour les lecteurs d'écran et légende des seuils sous le tableau.
- Calculée sur **toutes** les lignes de la table (pas seulement celles affichées), et recalculée à chaque filtre.

## Compte de résultat

Type `'resultat'` : un état financier (compte de résultat, flux de trésorerie, bilan…) en tableau, avec le réel en **cascade**,
l'écart au budget ou à l'année précédente en **barres** (vert favorable, rouge défavorable), l'écart en %, et des **commentaires**
numérotés. Des **sélecteurs dans la tuile** choisissent l'onglet (plusieurs états), l'année, le mois, le mois seul ou le **cumul
depuis janvier**, et la comparaison (budget ou N-1).

```js
StatsKit.bloc('cr', lignes, { type: 'resultat', titre: 'Compte de résultat',
  compte: 'compte',                       // colonne du poste (une ligne de données par mois, scénario et compte)
  periode: 'mois',                        // « 2025-03 », « 2025-03-15 » ou Date
  scenario: { champ: 'scenario', reel: 'Réel', budget: 'Budget' },   // sans scénario : tout est du réel, comparé à N-1
  mesure: { type: 'somme', champ: 'montant' },
  lignes: [
    { compte: 'Ventes' }, { compte: 'Services', note: 'Nouvelles offres de conseil.' },
    { libelle: 'Chiffre d’affaires', somme: ['Ventes', 'Services'], total: true },
    { compte: 'Achats', cout: true },
    { libelle: 'Marge brute', somme: ['Chiffre d’affaires', 'Achats'], total: true },
    { libelle: 'Marge brute %', ratio: ['Marge brute', 'Chiffre d’affaires'] }],
  detail: { type: 'lignes', dimension: { champ: 'mois' }, series: { champ: 'scenario' } } });
```

- **Lignes** : `{ compte }` (un compte ou une liste, lu dans la colonne `compte` ; `libelle` facultatif) ; `{ libelle, somme: [...] }`
  additionne les lignes nommées **plus haut** (par libellé ou compte) ; `{ libelle, ratio: [numérateur, dénominateur] }` en % (écart
  en points) ; `{ titre }` : intertitre (la cascade repart de 0).
- **Montants positifs**, charges comprises : `cout: true` retranche la ligne dans les sommes et inverse le sens de l'écart (une
  charge plus haute que prévu est défavorable) ; `inverse: true` inverse seulement ce sens (dettes d'un bilan) ; `note` : commentaire
  numéroté, repris à côté du tableau avec la valeur et l'écart.
- **Cascade** : un poste part du cumul courant (une charge descend) ; une somme `total: true` part de 0 (marge, résultat) ; une
  somme sans `total` couvre ses lignes (« Coût des ventes »).
- **Onglets** : `etats: [{ nom, lignes, stock? }]` à la place de `lignes` ; `stock: true` (bilan) prend le seul mois choisi.
- `comparer: 'budget' | 'precedent'` (défaut : le budget s'il existe), `cumul: false` (mois seul par défaut), `compact: false`
  (montants entiers au lieu de « 13,4 M »), `decimales`, `format`.
- **Détail au clic** sur un poste ou une somme : ses lignes de janvier au mois choisi, réel et comparaison (graphique par mois).
- Infobulle de chaque ligne (réel, comparaison, écart) ; tableau HTML (en-têtes, lignes nommées), boutons et listes au clavier,
  cibles de 44 px sur écran tactile.

## Graphe de connaissances

Type `'graphe'` : des entités (nœuds) reliées par des relations nommées (flèches), comme dans une base orientée graphe (Neo4j…).
**Une ligne = une relation** : la source, la cible et, au choix, le nom de la relation et le type de chaque entité.

```js
// source              type_source    relation          cible            type_cible
// 'Alice Moreau'      'Personne'     'travaille pour'  'Aurora Labs'    'Organisation'
// 'Aurora Labs'       'Organisation' 'située à'        'Liège'          'Ville'
StatsKit.bloc('kg', lignes, { type: 'graphe', titre: 'Graphe de connaissances',
  source: 'source', cible: 'cible', relation: 'relation',          // colonnes : nom, ou { champ }
  typeSource: 'type_source', typeCible: 'type_cible',               // facultatifs : couleur et légende des types
  couleurs: { Personne: '#1f6f8b', Organisation: '#c0392b' },       // sinon la palette
  detail: { type: 'barres', dimension: { champ: 'relation' } } });
```

- **Nœuds** : les valeurs de `source` et de `cible` (même nom = même nœud), colorés par leur type ; taille selon leurs relations.
  **Flèches** : une par (source, relation, cible) ; des lignes répétées font une flèche plus épaisse (nombre de lignes, ou
  `mesure: { type: 'somme', champ }`) ; plusieurs relations entre deux nœuds sont écartées en arcs ; une boucle pour source = cible.
- **Disposition automatique** par forces (à la ForceAtlas2), **déterministe** (mêmes données → même dessin) ; chaque morceau séparé
  est disposé à part, puis rangé à côté des autres ; sur une tuile étroite (téléphone), cadre en portrait.
- **Clic** (ou Entrée) sur un nœud : lui, ses voisins et leurs relations restent en avant, le reste s'estompe (second clic : tout
  revient) ; avec `detail`, ses lignes s'affichent dessous (sur une flèche : les siennes). **Légende** cliquable : types affichés.
- **« Centrer sur »** (liste dans la tuile) : le voisinage d'un nœud, à **1 ou 2 sauts** ; `centre` et `sauts` : le réglage de départ.
- `maxNoeuds` (150) : au-delà, les nœuds les plus reliés, avec une note ; `etiquettes` : `'auto'` (noms de tous les nœuds jusqu'à 40,
  sinon des 20 plus reliés ; noms des relations jusqu'à 30 flèches — les autres au survol ou à la mise en avant), `'toutes'`, `'aucune'`.
- Mesure : nombre de lignes ou somme (une moyenne est refusée). Accessibilité : nœuds au clavier (Tab, Entrée), nommés (« Alice
  Moreau (Personne) : 3 relations · 3 voisins »), liste des relations pour les lecteurs d'écran, infobulles.

**Application d'exemple avec Neo4j** : [`exemples/neo4j/`](exemples/neo4j/) — un serveur (Node + Express, ou Python + FastAPI)
lit le graphe dans Neo4j (identifiants côté serveur, requêtes paramétrées, voisinage d'un nœud) et la page le dessine avec
cette tuile ; mode démo sans Neo4j, petit graphe inventé à charger (`exemple.cypher`).

## Indicateurs (KPI)

Un indicateur est un **bloc de type `kpi`**, bâti comme un graphique sur une mesure et, au besoin, une dimension :

```js
// un chiffre : la mesure sur toutes les lignes
StatsKit.bloc('femmes', lignes, { type: 'kpi', titre: 'Part des femmes', mesure: { type: 'part', champ: 'sexe', valeur: 'F' },
  decimales: 0, suffixe: ' %', couleur: '#ad1457' });
// un chiffre par valeur de la dimension (top N, ordre, classes : comme des barres) ; cliquable avec un détail
StatsKit.bloc('parPays', lignes, { type: 'kpi', titre: 'Revenu par pays', mesure: { type: 'somme', champ: 'revenu' },
  dimension: { champ: 'pays', top: 3, autres: false }, detail: { type: 'donut', dimension: { champ: 'sexe' } } });
// plusieurs mesures dans le même bloc (sans dimension) : chacune son libellé, son format et la couleur de son chiffre
StatsKit.bloc('ages', lignes, { type: 'kpi', titre: 'Âges', mesures: [
  { libelle: 'Minimum', mesure: { type: 'min', champ: 'age' }, suffixe: ' ans' },
  { libelle: 'Médiane', mesure: { type: 'mediane', champ: 'age' }, decimales: 0, suffixe: ' ans', couleur: '#00897b' },
  { libelle: 'Maximum', mesure: { type: 'max', champ: 'age' }, suffixe: ' ans' },
] });
```

Toute mesure (dont `part`, `min`, `max`) ; `decimales`, `suffixe` ou `format(n)` ; `couleur` (liseré du bloc) ; `info` (texte au
survol) et `infobulle` (mesures calculées sur les lignes) ; `detail` (clic sur un chiffre) ; bouton ⬇ PNG comme tout bloc.

**Place du libellé** (0.12.0) : `positionLibelle: 'dessus' | 'dessous'`. Par défaut, un KPI à un chiffre a son libellé en titre du
bloc (au-dessus) et un KPI à plusieurs chiffres (mesures, dimension) a ses libellés sous les chiffres. `'dessous'` place le titre
d'un chiffre seul dans la tuile, sous le chiffre (l'en-tête ne garde que le bouton ⬇ PNG) ; `'dessus'` place les libellés de
plusieurs chiffres au-dessus d'eux. Aussi pour `StatsKit.indicateurs` (par indicateur, ou `options.positionLibelle` pour tous).
Dans la démo : « Libellé : au-dessus / en dessous du chiffre » au formulaire d'un indicateur.

**Chiffre en couleur** (0.12.0) : `chiffreEnCouleur: true` donne au chiffre la couleur du liseré (`couleur`, sinon l'accent). Une
seule couleur par tuile ; elle passe par la variable CSS `--sk-kpi`, qu'une app peut ajuster (thème sombre). La couleur propre d'une
entrée de `mesures` reste prioritaire. Aussi pour `StatsKit.indicateurs` (par indicateur, ou `options.chiffreEnCouleur`). Dans la
démo : case « Chiffre en couleur ».

**Variation et objectif** : `comparer` compare le chiffre à une référence, `objectif` le rapporte à une cible.

```js
// chiffre de la dernière année (2025) comparé à la précédente (2024) ; le CO₂ : une baisse est favorable
StatsKit.bloc('k', pays, { type: 'kpi', titre: '2025 par rapport à 2024', comparer: { periode: 'annee' }, mesures: [
  { libelle: 'Espérance de vie', mesure: { type: 'moyenne', champ: 'esperance_vie' }, suffixe: ' ans', comparer: { periode: 'annee', affichage: 'ecart' } },
  { libelle: 'Accès à internet', mesure: { type: 'moyenne', champ: 'internet_pct' }, suffixe: ' %', objectif: 90 },
  { libelle: 'CO₂ par habitant', mesure: { type: 'moyenne', champ: 'co2_hab' }, suffixe: ' t', comparer: { periode: 'annee', sens: 'baisse' } }] });
// → 72,8 ans  ▲ +0,2 ans vs 2024   ·   85 %  ▲ +2,1 % vs 2024  ▬▬▬▬▬▭ Objectif 90 % · 95 %   ·   4,3 t  ▲ +0,1 % vs 2024 (en rouge)
```

- `comparer` — **une** référence :
  - `periode: 'annee'` (ou `{ champ, courante?, reference? }`) : le chiffre porte sur la **période courante** (la dernière valeur de la
    colonne, dans l'ordre numérique ou alphabétique : 2025, « 2025-12 »), la référence sur la **précédente** ; sans période
    précédente, pas de variation. La mini-courbe (`tendance`) garde toutes les périodes ;
  - `valeur: 2500` : référence fixe (le chiffre porte sur toutes les lignes) ; `lignes: [...]` : lignes de référence chargées à part.
- `sens` : `'hausse'` (défaut : une hausse est favorable, en vert), `'baisse'` (charges, délais, émissions : une baisse est
  favorable), `'neutre'` (sans couleur). La couleur n'est jamais seule : signe, flèche ▲ ▼ et, pour les lecteurs d'écran,
  « favorable » / « défavorable ».
- `affichage` : `'pourcent'` (défaut, « +12,5 % »), `'ecart'` (« +25 », au format du chiffre), `'les-deux'` (« +12,5 % (+25) »),
  `'points'` (défaut d'une mesure `part` : « +2,1 pts »). `libelle` : texte après la variation (défaut « vs 2024 », « vs 2 500 »,
  « vs référence »). La référence s'ajoute à l'infobulle (« Référence (2024) : 200 »).
- `objectif: 90` (ou `{ valeur, libelle?, sens? }`) : « Objectif 90 % · 95 % » et une barre de progression ; atteint (≥, ou ≤
  avec `sens: 'baisse'` : un plafond) : vert et coché ; plafond dépassé : rouge. Un chiffre seul ou chaque entrée de `mesures`.
- Plusieurs mesures : le `comparer` d'une mesure, sinon celui de la tuile. Un chiffre par valeur (`dimension`) : chacun contre
  **sa** valeur de la période précédente (ou de `comparer.lignes`). Les items (`api.items`) portent `reference`, `ecart`,
  `variation` (%), `favorable`, `objectif`, `tauxObjectif`, `atteint`. Aussi pour `StatsKit.indicateurs`.
- Dans la démo : « Comparer à la période précédente de », « Objectif », « … une hausse est » (favorable / défavorable / ni l'un ni
  l'autre) et « … variation en » au formulaire d'un indicateur ; tuile « 2025 par rapport à 2024 » du jeu D.

**Texte sous le chiffre et mini-courbe** (0.11.0) :

```js
// « sur 207 à interroger » sous le chiffre ; mini-courbe des personnes interrogées par jour (somme courante possible)
StatsKit.bloc('interroges', menages, { type: 'kpi', titre: 'Personnes interrogées', mesure: { type: 'somme', champ: 'cibles_realisees' },
  couleur: '#00838f', sousTexte: (n, lignes) => 'sur ' + lignes.reduce((t, r) => t + r.cibles, 0) + ' à interroger',
  tendance: { lignes: evenements, dimension: { champ: 'jour' }, mesure: { type: 'somme', champ: 'cibles' } } });
```

- `sousTexte` : texte, ou fonction `(valeur, lignes, item)` → texte, affiché sous le chiffre (échappé) ; aussi pour chaque
  entrée de `mesures`, pour un KPI à dimension (une fois par chiffre) et pour `StatsKit.indicateurs`.
- `tendance` (KPI à un chiffre et `StatsKit.indicateurs`) : `dimension` (une valeur par clé, dans l'ordre des clés : des jours
  `AAAA-MM-JJ` donnent l'ordre chronologique), `mesure` (sinon celle du KPI), `lignes` (sinon celles du KPI : ex. des événements
  datés pour un KPI calculé sur des ménages), `cumul: true` (somme courante, mesure additive ; sinon pas de courbe),
  `couleur` (sinon celle du KPI), `hauteur` (30 px). Sans axe ; un résumé « Évolution : 1 (2026-01-01) → 5 (2026-01-03) » pour
  les lecteurs d'écran (texte `ariaTendance`). Mini-courbe facultative : sans `tendance`, pas de courbe. Dans la démo (0.12.0) : « Mini-courbe par
  [colonne] » et « … cumulée » au formulaire d'un indicateur à un chiffre.
  Dans la démo, `sousTexte` est un texte du JSON (champ « Texte sous le chiffre ») ; il peut citer des statistiques recalculées
  sur les lignes de la tuile, filtre et sélecteurs compris : `{moyenne}`, `{mediane}`, `{min}`, `{max}`, `{somme}` de la colonne de
  la mesure (au format du chiffre), `{n}` (valeurs renseignées), `{lignes}`. Ex. `sousTexte: 'médiane {mediane} · {n} ménages'`.
- **Mini-barres** (0.14.0) : `tendance.forme: 'barres'` dessine une barre par clé, depuis zéro (négatives vers le bas), au lieu de
  la ligne. À préférer quand les clés sont des **catégories comparées** (une enquête, un site, un lot…) et non des instants : une
  ligne continue suggérerait une évolution. `tendance.etiquette` écrit un repère sous les barres (« Par enquête » →
  « Par enquête · 6 » ; sans étiquette : « 6 valeurs »). Chaque barre est un bouton : un toucher, un clic ou les flèches du
  clavier la choisissent et le repère affiche alors sa clé, sa valeur et son rang (« **2026-90305** · 58   3 / 6 ») ; re-toucher
  la barre rend le repère. Un seul arrêt de tabulation par mini-barres (flèches, Début, Fin pour se déplacer). Dans la démo :
  « … en barres » et « … repère » au formulaire.

```js
// une barre par enquête (ordre chronologique des clés) : on compare des groupes, ce n'est pas une évolution
StatsKit.bloc('menages', lignes, { type: 'kpi', titre: 'Ménages', mesure: { type: 'compte' },
  tendance: { dimension: { champ: 'enq', libelle: k => noms[k] }, forme: 'barres', etiquette: 'Par enquête' } });
```

`StatsKit.indicateurs` (rangée de KPI, sans détail ni PNG) reste disponible :

```js
StatsKit.indicateurs('kpis', lignes, [
  { libelle: 'Part des femmes', mesure: { type: 'part', champ: 'sexe', valeur: 'F' }, decimales: 0, suffixe: ' %', couleur: '#ad1457' },
  { libelle: 'Revenu total', mesure: { type: 'somme', champ: 'revenu' }, format: function (n) { return Math.round(n) + ' €'; } },
], { langue: 'fr-BE' });
```

`info` (texte) ajoute une infobulle à l'indicateur ; `infobulle` (liste de mesures, comme pour un bloc) y ajoute des valeurs calculées sur toutes les lignes.
`lignes` (tableau, facultatif) : lignes propres à cet indicateur, à la place de celles passées à `indicateurs` (ex. lignes filtrées par un sélecteur qui ne concerne que certains KPI).

## Constat

Une tuile de texte qui dit le chiffre clé en une ou quelques phrases, **recalculées sur les lignes de la tuile** : elles suivent
les filtres (`maj()`), comme un graphique.

```js
// phrases écrites d'après ce qui est calculable : chiffre, évolution, premier, dernier, plus forte hausse et baisse
StatsKit.bloc('retenir', lignes, { type: 'constat', titre: 'À retenir', sujet: 'Le chiffre d’affaires',
  mesure: { type: 'somme', champ: 'montant' }, suffixe: ' €', dimension: { champ: 'categorie' }, comparer: { periode: 'annee' } });
// → ▲ Le chiffre d’affaires : 215 € en 2025, en hausse de 19,4 % par rapport à 2024 (180 €).
//   • Vélos arrive en tête avec 130 € (60 % du total).   • Casques ferme la marche avec 40 €.
//   • Plus forte hausse : Gants (+50,0 %).               • Plus forte baisse : Casques (−20,0 %).

// phrases à trous : {…} remplis d'après les données ; une baisse du chômage est favorable (liseré vert)
StatsKit.bloc('chomage', lignes, { type: 'constat', titre: 'Chômage : le point du mois',
  mesure: { type: 'moyenne', champ: 'chomage_pct' }, decimales: 1, suffixe: ' %', dimension: { champ: 'province' },
  comparer: { periode: 'mois', sens: 'baisse', affichage: 'points' },
  phrases: ['Chômage moyen en {periode} : {valeur}, {evolution} par rapport à {reference} ({valeurRef}).',
    'Le plus élevé : {premier} ({premierValeur}) ; le plus bas : {dernier} ({dernierValeur}).'] });
```

- **`mesure`**, `decimales`, `suffixe`, `format` : comme un KPI ; **`sujet`** : début de la 1ʳᵉ phrase automatique (défaut « Le total »).
- **`comparer`** : comme un KPI — `periode` (la dernière valeur de la colonne comparée à la précédente), `valeur` (fixe) ou `lignes` ;
  `sens` (`'hausse'` favorable par défaut, `'baisse'`, `'neutre'`) colore le liseré et l'évolution ; `affichage: 'points'` ou `'ecart'`.
- **`dimension`** : classement de ses valeurs (toutes, sans top N) → premier, dernier ; avec `comparer.periode` (ou `lignes`), plus
  forte hausse et plus forte baisse d'une valeur. Les phrases automatiques de classement demandent au moins deux valeurs.
- **`phrases`** : un texte, une liste, ou `function (valeurs, lignes)` qui rend l'un ou l'autre (`valeurs` : les textes ci-dessous et
  `favorable`). Trous (`StatsKit.trousConstat`) : `{valeur}`, `{sujet}`, `{periode}`, `{reference}`, `{valeurRef}`, `{variation}`
  (« +12,3 % »), `{ecart}`, `{evolution}` (« en hausse de 12,3 % »), `{premier}`, `{premierValeur}`, `{premierPart}`, `{dernier}`,
  `{dernierValeur}`, `{dernierPart}`, `{nombre}`, `{hausse}`, `{hausseVariation}`, `{baisse}`, `{baisseVariation}`, `{lignes}`.
  Une phrase dont un trou n'est pas calculable (pas de période, pas de classement, aucune hausse) est retirée ; un nom inconnu reste
  écrit tel quel. La 1ʳᵉ phrase est mise en avant (flèche ▲ ▼ avec une comparaison), les suivantes en liste ; valeurs en gras.
- `couleur` : liseré (défaut : vert si l'évolution est favorable, rouge sinon, l'accent sans comparaison). Textes : `constat…`
  (voir *Textes et langues*). Classes CSS : `.sk-constat`, `.sk-constat-tete`, `.sk-constat-liste`, `.sk-constat-v`.

## Source et date des données

Un pied sous la tuile dit d'où viennent les chiffres et de quand ils datent ; il est aussi dans l'image exportée (⬇ PNG).

```js
StatsKit.bloc('chomage', lignes, { type: 'lignes', titre: 'Taux de chômage', dimension: { champ: 'mois' },
  mesure: { type: 'moyenne', champ: 'chomage_pct' },
  source: { texte: 'Statbel, enquête sur les forces de travail', lien: 'https://statbel.fgov.be' },
  date: { champ: 'mois' } });                   // → « Source : Statbel, … · Dernière période : mars 2026 »
StatsKit.bloc('ventes', lignes, { type: 'barres', dimension: { champ: 'region' },
  source: 'Extraction ERP', date: '2026-06-30' });   // → « Source : Extraction ERP · Données au 30 juin 2026 »
// Pied d'un tableau de bord entier (hors d'une tuile) : même texte, à placer où l'on veut
document.getElementById('pied').innerHTML = StatsKit.pied({ source: 'Statbel', date: { champ: 'mois' } }, lignes);
```

- **`source`** : un texte, ou `{ texte, lien }` (lien ouvert dans un nouvel onglet ; seules les adresses `http(s)://` deviennent
  un lien, toute autre est ignorée).
- **`date`** : `'AAAA-MM-JJ'` (« Données au 30 juin 2026 »), `'AAAA-MM'` (« Données au juin 2026 »), une `Date`, ou un texte
  libre (« T1 2026 ») ; `{ champ, libelle? }` : la valeur **la plus récente** de la colonne dans les lignes de la tuile
  (« Dernière période : mars 2026 »), recalculée à chaque `maj()` (filtres). Noms de mois dans la `langue` de la page.
- **`pied: 'image'`** : le pied n'apparaît que dans l'image exportée (pas à l'écran) — utile quand la page affiche déjà la source
  une fois pour toutes ses tuiles.
- Textes : `piedSource`, `piedDate`, `piedPeriode` (voir *Textes et langues*). Classe CSS : `.sk-pied`.

## Filtrage croisé

StatsKit dessine une tuile ; la page relie les tuiles. Un clic sur un élément (barre, part, zone, case, ligne de table) appelle
`auClic(item, bloc, evenement)` : `item.lignes` sont ses lignes, `item.cle` sa clé. La page filtre alors ses autres blocs (`maj`) et
marque l'élément dans la tuile cliquée (`retenir`), sans la redessiner : sa légende, son tri et son détail restent.

```js
const blocs = [];
function filtrer(source, item) {   // item null : plus de filtre
  const garde = item ? new Set(item.lignes.map(r => r.region)) : null;
  blocs.forEach(b => {
    if (b === source) b.api.retenir(item ? [item.cle] : null);
    else b.api.maj(garde ? lignes.filter(r => garde.has(r.region)) : lignes);
  });
}
let retenu = null;
const auClic = (item, api) => {   // second clic sur le même élément : filtre retiré
  const b = blocs.find(x => x.api === api);
  retenu = retenu === item.cle ? null : item.cle;
  filtrer(b, retenu ? item : null);
};
blocs.push({ api: StatsKit.bloc('regions', lignes, { type: 'barres', dimension: { champ: 'region' }, auClic }) });
blocs.push({ api: StatsKit.bloc('mois', lignes, { type: 'lignes', dimension: { champ: 'mois' } }) });
```

La démo fait de même pour toutes ses tuiles (voir *Application de démonstration*).

## Textes et langues

Tous les textes visibles viennent de `TEXTES` et se remplacent par `config.textes` (objet) ou `config.traduire(cle, defaut)`.
Clés : `total`, `autres`, `vide`, `aucun`, `exporter`, `fermer`, `ariaDonut`, `ariaTreemap`, `ariaSankey`, `nonAdditif`,
`cleUnique`, `doublons`, `sankeyMesure`, `negatif`, `ariaColonnes`, `ariaHistogramme`, `ariaHeatmap`, `ariaBulles`,
`ariaCarte`, `tailleBulles`, `sansDonnee`, `horsCarte`, `ariaLignes`, `ariaAires`, `ariaCombine`, `ariaNuage`, `ariaMatrice`, `matriceVariables`, `matriceResume`, `matriceVariable`, `matricePaire`, `matriceDefil`, `ariaRadar`, `radarAxes`, `radarVariables`, `radarBornes`, `ariaResultat`, `resPoste`, `resReel`, `resBudget`, `resPrecedent`, `resEcart`, `resEcartPct`, `resEtat`, `resAnnee`, `resMois`, `resPeriode`, `resPeriodeMois`, `resCumul`, `resComparer`, `resNotes`, `resNoteN`, `resPoints`, `resMilliers`, `resMillions`, `resMilliards`, `ariaGraphe`, `grapheChamps`, `grapheCentre`, `grapheTout`, `grapheSauts`, `grapheSaut1`, `grapheSaut2`, `grapheRelation1`, `grapheRelations`, `grapheVoisin1`, `grapheVoisins`, `grapheLien`, `grapheSansType`, `grapheListe`, `grapheTronque`, `echantillon`,
`horsIntervalles`, `tropIntervalles`, `ariaGantt`, `ariaGanttNoms`, `ganttDefil`, `ganttIgnorees`, `ganttIgnoreesN`, `jours`,
`avancement`, `aujourdhui`, `lignesMesure`, `totalTable`, `ariaTable`, `ariaCroise`, `trier`, `tableTronquee`, `altDonnees`,
`altPlus`, `ariaTendance`, `ariaTendanceBarres`, `tendanceN`, `tendanceN1`, `kpiVs`, `kpiVsRef`, `kpiReference`, `kpiReference1`,
`kpiPoints`, `kpiFavorable`, `kpiDefavorable`, `kpiObjectif`, `kpiAtteint`, `refMoyenne`, `refMediane`, `refMin`, `refMax`, `refTip`,
`refZone`, `refZoneNom`, `annotationTip`, `piedSource`, `piedDate`, `piedPeriode`, `mefHaut`, `mefMoyen`, `mefBas`, `mefLegende`, `ariaJauge`, `cible`, `jaugeBornes`,
`typeInconnu`.
`{n}`, `{m}`, `{cle}`, `{total}`, `{t}`, `{pas}`, `{max}`, `{conseil}`, `{liste}`, `{c}`, `{nom}`, `{min}`, `{v0}`, `{v1}`, `{debut}`, `{fin}`, `{v}`, `{types}`, `{col}`, `{haut}`, `{bas}`, `{s}`, `{d}` y sont remplacés.

## Styles

`stats-kit.css` reprend les jetons de la page hôte quand ils existent (`--c-texte`, `--c-surface`, `--c-accent`,
`--c-danger`…) et propose sinon ses propres valeurs ; thème sombre sous `:root[data-theme="dark"]`. Variables utiles :
`--sk-lbl` (largeur des libellés des barres), `--sk-negatif` (barres négatives), `--sk-kpi` (liseré d'un indicateur) ;
`--sk-carte-fond` (zones d'une carte sans valeur, et la pastille « sans donnée » ; par défaut la couleur de piste) et
`--sk-carte-trait` (frontières ; par défaut la couleur de surface) ;
`--z-infobulle` (plan de l'infobulle, 400 par défaut : à placer au-dessus des fenêtres et menus de la page hôte).
Rayons : `--sk-rayon-xs`, `--sk-rayon`, `--sk-rayon-m`, `--sk-rayon-l` reprennent les jetons de forme de la page
(`--rayon-xs` 4 px, `--rayon-s` 6 px, `--rayon-m` 8 px, `--rayon-l` 10 px par défaut) : une page aux angles plus ronds ou plus
vifs les redéfinit une fois, les blocs suivent.
Tailles de texte : `--sk-taille-1` à `--sk-taille-5` reprennent l'échelle de la page (`--taille-1` à `--taille-5` : 11, 12, 13,
14, 16 px par défaut ; 1 : axes, légendes, notes ; 2 : texte des blocs ; 5 : titres) ; rien sous 11 px. Hors échelle : les chiffres
des indicateurs et les étiquettes dessinées dans le repère d'un graphique (treemap, Sankey, jauge), proportionnés à leur place.

Navigateurs : tout s'affiche avec Chrome / Edge 111, Firefox 121 et Safari 16.2 ou plus récents. Plus anciens, deux détails
seulement changent : sans `color-mix()`, les cases d'un tableau croisé avec `chaleur` n'ont pas de couleur de fond (les nombres
restent lisibles, en couleur de texte normale) ; sans `:has()`, l'espacement des légendes et des cellules agrandies au toucher
reprend sa valeur par défaut.

Jetons de la démo (`demo/app.css`, en tête) : couleurs `--c-*` (deux thèmes), rayons `--rayon-*`, espacements `--esp-1` à
`--esp-5` (4, 6, 8, 12, 16 px), tailles de texte `--taille-1` à `--taille-5` (11, 12, 13, 14, 16 px) et `--taille-icone`
(20 px, pictogrammes des boutons de menu), ombres `--ombre-*`, couleurs du bandeau d'accueil `--intro-*` (toujours foncé). Les rares
valeurs hors échelle (pictogramme du logo, pastilles de palette) sont des réglages optiques laissés en clair.

Après une modification de `src/`, **`npm run demo`** assemble `src/stats-kit.js` à partir de `src/parts/`, recopie la bibliothèque dans `demo/lib/` et met à jour les empreintes
`?v=…` de `demo/index.html` ; `npm run demo:verifier` signale une copie ou une empreinte périmée sans rien modifier.

## Accessibilité

- Élément cliquable = bouton au clavier (Tab, Entrée / Espace) ; avec un détail, `aria-expanded` indique s'il est ouvert.
- Légende cliquable : chaque entrée est un bouton dont `aria-pressed` dit si la série est retenue.
- Anneau : un seul arrêt de tabulation par part (la légende) ; treemap cliquable exposé en `role="group"`.
- Infobulle au survol, au toucher (lue quelques secondes) et au focus clavier ; Échap la ferme.
- Mini-barres d'un KPI (`tendance.forme: 'barres'`) : un groupe nommé par l'étiquette (`role="group"`), une barre-bouton par clé
  (« clé : valeur », `aria-pressed`), un seul arrêt de tabulation (flèches, Début, Fin) ; la barre choisie est décrite en clair
  dans le repère.
- **Alternative textuelle** : chaque graphique dessiné en image (`role="img"`) est suivi d'une liste masquée à l'écran
  (classe `.sk-sr`) des valeurs de ses infobulles, lue par les lecteurs d'écran : « Données du graphique « Diagramme de flux » :
  Belgique → Hommes : 1 234 (12 %) ; … ». Au plus 100 éléments, puis « … et N autres éléments ». Pas de liste pour un graphique
  cliquable (ses éléments sont déjà des boutons), l'anneau (sa légende donne les valeurs) ni la jauge (valeur dans son nom).
  Régénérée à chaque tracé, retirée de l'export PNG ; textes `altDonnees` et `altPlus` traduisibles par `textes`.
- Écran tactile (`pointer: coarse`) : cibles d'au moins 44 px de haut pour les éléments cliquables des graphiques (entrées de
  légende, lignes de barres, de pyramide et de légende en liste, en-têtes de tri et clés des tables, cases de heatmap, rangées
  de Gantt) ; la largeur suit la donnée. Zones d'une carte, bulles et pavés d'un treemap gardent la taille de la donnée
  (exception « essentielle » de WCAG 2.5.8). Les autres contrôles sont laissés à la page hôte (la démo les met à 44 px).

## Application de démonstration

`demo/index.html` (en ligne ou en double-clic, sans serveur) :

- **Jeux fictifs** : A (population : tranches d'âge et de taille du ménage dérivées, libellés dans le dictionnaire du jeu ; heatmap âge × état civil, carte du monde des nationalités, table par nationalité, tableau croisé, jauge, histogramme des âges), B (ventes : dont une table, un tableau croisé région × canal, une jauge et des barres empilées 100 % canal par région), C (indicateurs
  mensuels de 31 communes belges : soldes négatifs, séries dans le temps, hiérarchie région → province → commune en bulles,
  barres et cartes de Belgique ; axes réglés : barres + ligne à deux axes titrés, revenu médian en € entre deux bornes) et D (171 pays × 10 années, sous-continent déduit du code ISO3, sélecteur continent › sous-continent › pays : carte du monde, capitales, bulles PIB / espérance de vie /
  population, heatmaps continent × année, table des continents, tableau croisé continent × revenu, jauge de l'espérance de vie, histogramme de l'espérance de vie en 2025) et E (planning de projet : deux diagrammes de Gantt, par tâche et par
  responsable, charge par phase, jauge de la charge réalisée sur la charge totale) et F (suivi d'enquête, une ligne par ménage
  comme l'export « Détail ménages » de statbel-app : statuts par enquête, KPI « ⏱️ Time to do » — délai moyen, et dessous
  « médiane 9 j · 90 ménages » — sur la colonne dérivée `time_to_do`, time to do par enquête, répartition des délais) et G (états
  financiers de trois entités, réel et budget par mois : compte de résultat, flux de trésorerie et bilan en onglets, sélecteurs
  année, mois, mois seul / cumul, budget / N-1, commentaires ; chiffre d'affaires par mois, tableau croisé compte × scénario ;
  sélecteur d'entité) et H (graphe de connaissances inventé : personnes, organisations, projets, technologies et villes, une ligne
  par relation ; graphe coloré par type, « Centrer sur », relations par type, technologies les plus maîtrisées ; sélecteur de relation).
- **Filtres** : sélecteurs à choix multiple avec recherche, ou **hiérarchiques** (arbre, ex. continent › pays : cocher un nœud
  retient tout ce qu'il y a dessous). Les hiérarchies évidentes sont proposées d'office ; « Créer une hiérarchie… » (menu « Ajouter un sélecteur »)
  en compose une (niveaux dans l'ordre, modifiable ensuite). Portée : toute la page ou seulement les tuiles choisies.
- **Onglet Tableau** : sous-onglets Données, Colonnes dérivées, Libellés et couleurs, Colonnes, Qualité et Source et date
  (compteur sur chacun, sous-onglet retenu).
- **Filtrage croisé** : un clic sur un élément d'une tuile (barre, part d'anneau, zone de carte, case, ligne de table, colonne d'un
  graphique à axes) filtre toutes les autres tuiles sur ses valeurs (la case d'une heatmap ou d'un tableau croisé : ses deux
  valeurs). La tuile cliquée garde toutes ses lignes, sa légende et son tri ; l'élément y est marqué, les autres estompés, et son
  détail s'ouvre. **Ctrl / ⌘ + clic** ajoute ou retire un élément ; un second clic sur l'élément, le ✕ de la pastille « 🔗 » de la
  barre des filtres ou un changement de jeu retirent le filtre. Il s'ajoute aux sélecteurs et se rappelle sous le titre des tuiles
  filtrées (🔗). Case « Filtrage croisé » de l'onglet Apparence (`filtreCroise: false`) : la tuile ne filtre pas les autres et ne
  suit pas leurs clics (ex. un total qui doit rester entier). Pas en plein écran ni dans l'onglet Tableau ; pas gardé au rechargement.
- **Constat** (type « Constat » du formulaire Graphique) : sujet, classement, comparaison à la période précédente (sens favorable),
  phrases à trous (une par ligne ; vide : automatiques) ; exemples « À retenir : population » (jeu D) et « Chômage : le point du
  mois » (jeu C). Il suit les sélecteurs et le filtrage croisé, sans en être la source.
- **Vérifier** (onglet Graphiques) : audit du tableau de bord, recalculé à chaque changement (tuile, sélecteur, filtre croisé) tant
  que le panneau est ouvert. À corriger : tuile qui ne s'affiche pas. À revoir : tuile vide (avec les filtres actuels ou même sans),
  sans titre, indicateur placé sous les graphiques (« Placer en haut », avec « Annuler »), doublon d'une autre tuile, plus de
  8 couleurs dans un graphique, plus de 10 tuiles en plus des chiffres clés. Conseils : titre de plus de 60 caractères, plus de
  15 barres dans un classement (pas une suite de mois ou de tranches), table de plus de 50 lignes, plus de 6 indicateurs, source
  ou date des données absente, données arrêtées depuis plus de 18 mois. « Voir » souligne la tuile, « Modifier » ouvre son
  formulaire, « Source et date » l'outil de l'onglet Tableau. Contrôles dans `demo/js/audit.js` (`DemoAudit.controler`, sans page).
- **Source et date des données** (onglet Tableau › Source et date) : source, lien, date fixe ou la plus récente d'une colonne.
  Affichées sous le titre du tableau de bord et en bas de l'image exportée de chaque tuile (case « Source et date du jeu dans
  l'image exportée » de l'onglet Apparence pour la retirer ; `source` / `date` en JSON pour une source propre, visible sous la
  tuile). Gardées avec la configuration, exportées dans le classeur (ligne `source`) ; un fichier importé reçoit son nom et la
  date d'import. **Menu ⋯** de chaque tuile : plein écran, modifier, dupliquer, image PNG, données CSV (un texte qui commence par `=`, `+`, `-` ou `@` y est précédé d'une
  apostrophe, pour qu'un tableur ne l'exécute pas comme formule), pleine / demi-largeur (pas sur téléphone, où
  la grille n'a qu'une colonne), supprimer. **Plein écran** redessine le graphique sur toute la fenêtre (une carte ou un nuage est
  rétréci pour tenir sans défiler) ; infobulles, clics et export PNG restent actifs ; Échap, « ✕ Fermer » ou le retour du navigateur referment.
  Sur un téléphone Android tenu droit, un graphique nettement plus large que haut (courbes, aires, nuage, bulles, histogramme,
  carte du monde) passe en vrai plein écran et en paysage ; l'orientation est rendue à la fermeture. iPhone et iPad gardent le calque
  (le navigateur ne permet pas de forcer le paysage) : il suffit de tourner l'appareil, le graphique est redessiné.
- **Colonnes dérivées** (onglet Tableau › Colonnes dérivées, « + Ajouter », ✏️ pour modifier) : année, trimestre (« 2025 T1 »), semestre ou numéro du mois
  calculés d'après une colonne de dates ou de mois (« 2025-03 », « 15/03/2025 », « 2025 T1 »…) ; **tranches** d'une colonne de
  nombres (bornes « 15 ; 25 ; 35 », unité « ans » : « 0 – 14 ans » … « 75 ans et + », bornes d'âge proposées) ; **pays**,
  **sous-continent** ou **continent** d'après un code ISO3 / ISO2 ou un nom de pays ; **jours depuis une autre date** (« time to do » :
  jours entre la date de début, prise dans une autre colonne de la même ligne, et la date de la source ; 0 le même jour ; vide si
  une date manque ou si la fin précède le début ; dates au jour près, une date Excel comprise). Avec aperçu. La colonne sert
  ensuite comme les autres (tuiles, sélecteurs), ses valeurs dans leur ordre naturel (tranches, sous-continents) ; elle est gardée avec la configuration et exportée dans la feuille
  `configuration` (ligne `colonne`), puis recalculée au réimport. ✕ la retire, sauf si une tuile ou un sélecteur s'en sert.
- **Dictionnaire du jeu** (onglet Tableau › Libellés et couleurs, une pastille par colonne) : pour une colonne, un nom affiché (« Sexe »), un libellé
  et une couleur par valeur (M → Hommes, BEL → Belgique) et un ordre (↑ ↓). Couleurs en un clic : Statbel, palette de la page
  (de la valeur la plus fréquente à la plus rare) ou sans couleur. Réglé une fois, il sert à toutes les tuiles
  (dimension, séries, axes, infobulles), aux sélecteurs (noms, valeurs, recherche) ; une tuile peut encore remplacer un
  libellé ou une couleur. Une série sans `valeurs` prend celles des données (12 plus fréquentes au plus), avec les libellés et
  couleurs du dictionnaire. Gardé avec la configuration, exporté (ligne `champ` de la feuille `configuration`).
  Format : `champs: { sexe: { nom: 'Sexe', valeurs: { M: { libelle: 'Hommes', couleur: '#1a237e' } }, ordre: ['M', 'F'] } }`
  (ou `libelles` / `couleurs` à part) ; les tuiles ne citent plus que la colonne : `dimension: { champ: 'sexe' }`.
- **Détection automatique** : un bandeau « 💡 N réglages proposés » liste ce qui manque au jeu, d'après ses colonnes : noms des
  pays pour des codes ISO, colonnes sous-continent et continent, sélecteur hiérarchique continent › sous-continent › pays,
  libellés et couleurs d'une colonne sexe (M / F, H / F…), tranches d'âge, et le **time to do** d'un export d'enquête (colonnes
  `periode_debut` et `date_statut`, ou une date de début et une de réalisation semblables) : colonne `time_to_do` et tuile KPI
  « ⏱️ Time to do » : le délai moyen en jours, et dessous « médiane 4 j · 89 ménages » (`sousTexte`), limités aux lignes
  `realise` = 1 quand cette colonne existe. À accepter tous ou au choix (« Appliquer », puis
  « Annuler » si besoin), ou « Ne plus proposer » (gardé pour le jeu). Rien n'est proposé quand le jeu le contient déjà.
- **Colonnes du jeu** (onglet Tableau › Colonnes, « ☰ Choisir les colonnes… ») : décocher les colonnes inutiles pour les retirer du jeu (tableau,
  formulaires, sélecteurs, analyse, export) ; recherche, « Décocher les colonnes vides ». Une colonne utilisée par une tuile,
  un sélecteur ou une colonne dérivée reste protégée (l'usage est cité). Retrait gardé avec la configuration (`retirees`),
  « Annuler » ; les puces « 🚫 colonne ↺ » la remettent avec ses valeurs et son dictionnaire. Le contrôle de qualité propose
  « Retirer la colonne » pour une colonne vide.
- **Qualité des données** (onglet Tableau › Qualité, panneau « 🩺 Qualité des données », liseré vert, orange ou rouge) : erreurs (texte
  parmi des nombres, dates illisibles, âges impossibles), alertes (lignes en double, variantes d'écriture d'une même valeur
  — « Liège » / « liege » —, espaces en trop, codes pays inconnus, valeurs extrêmes, colonnes dérivées non calculées, colonne
  vide, valeurs manquantes nombreuses) et remarques (quelques valeurs manquantes, valeurs sans libellé dans le dictionnaire).
  Exemples cités ; « Voir les lignes » réduit le tableau aux lignes concernées. L'export Excel ajoute une feuille `qualite`
  (un problème par ligne, ignorée au réimport).
- **Référentiel des pays** (`demo/js/pays.js`, `DemoPays`) : environ 250 pays et territoires, ISO3, ISO2, nom français (noms
  anglais reconnus aussi) et 25 sous-continents de la classification de l'ONU, adaptée : Amérique du Nord, Amérique centrale,
  Caraïbes, Amérique du Sud ; l'Asie de l'Ouest partagée en Proche-Orient, Moyen-Orient (Iran compris) et Caucase ; Afrique du
  Nord, de l'Ouest, centrale, de l'Est, australe ; Europe du Nord, de l'Ouest, du Sud, de l'Est ; Asie centrale, de l'Est, du
  Sud-Est, du Sud ; Australie et Nouvelle-Zélande, Mélanésie, Micronésie, Polynésie ; Antarctique. Codes reconnus aussi : ceux
  du fond de carte Natural Earth (KOS, SDS, PSX, SAH…) et ceux d'Eurostat à 2 lettres (UK → Royaume-Uni, EL → Grèce).
- **Graphiques / Tableau** (500 lignes par page ; clic sur un en-tête : tri, indiqué par `aria-sort`, le focus restant sur l'en-tête), tuiles déplaçables, nombre de colonnes, orientation des barres, palette pour
  toute la page (🎨) ou par tuile, thème clair / sombre (au départ celui du système, suivi tant qu'on n'a pas choisi).
- **SheetJS à la demande** : le module Excel (930 Ko) n'est chargé qu'au premier import ou export Excel. En cas d'échec
  (hors ligne), un message le dit et un nouveau clic réessaie.
- **Fonds de carte à la demande** (`demo/js/fonds.js`) : le monde (126 Ko) et la Belgique (24 Ko) ne sont chargés qu'à la
  première carte qui s'en sert ; la tuile affiche « Chargement du fond de carte… » en attendant. Leur catalogue (nom, propriétés)
  est là dès l'ouverture, pour le formulaire et la validation. La page s'ouvre avec 0,74 Mo (jeux B et E, sans carte), 0,76 Mo (jeu C,
  Belgique) ou 0,87 Mo (jeux A et D, carte du monde), au lieu de 1,8 Mo avec tout chargé.
- **Tuiles** : un indicateur (KPI) ou un graphique. Bouton « + Ajouter une tuile » : **Indicateur (KPI)** ou **Graphique**,
  chacun son formulaire ; ✏️ ouvre celui de la tuile. Un KPI est une tuile comme les autres (⠿ déplacer, ⧉ dupliquer, ⬇ PNG,
  ✏️, ✕ ; sur écran tactile, ⠿ et un menu « ⋯ » pour garder la tuile compacte) : un chiffre, un chiffre par valeur d'une colonne (« Un chiffre par », les N plus grands) ou plusieurs indicateurs
  (« + Ajouter un indicateur »). Les KPI d'un chiffre qui se suivent forment une **bande** sur toute la largeur, autant par
  ligne que la place le permet (2 sur téléphone) ; les autres prennent la place d'un graphique. **Table**, **tableau croisé** et **jauge** sont des types de graphique : 2ᵉ dimension et « + Ajouter une mesure » pour la table,
  lignes × colonnes pour le tableau croisé, minimum, maximum (un nombre, ou calculé sur une colonne : le potentiel), objectif,
  pourcentage du maximum et seuils (« 30 ; 45 » ou « 50 % ; 80 % » ; couleurs choisies sans seuils : zones à 50 % et 80 %) pour la jauge.
  Formulaire du graphique : onglets Données,
  Apparence, Détail au clic ; le JSON généré s'affiche à côté sur demande (« { } JSON »), synchronisé en direct et validé
  (colonnes existantes, tranches, couleurs, formats, couple graphique / mesure, hauteur, pas d'histogramme). Tuiles proposées automatiquement pour un jeu importé.
- **Tuiles de plusieurs jeux** dans un même tableau de bord : champ « Données » de la fenêtre d'une tuile (clé `jeu`), source
  indiquée sous le titre (« 📂 nom »), sélecteurs appliqués si le jeu a leurs colonnes ; **exportées avec les jeux qu'elles lisent** (feuilles
  `donnees_j2` et `configuration_j2`…, ligne `lien` dans `configuration`) : réimporté, le classeur recrée ces jeux et relie les tuiles. Onglet Tableau : **un onglet par tableau de données**
  (jeu de la page, autres feuilles du même classeur, jeux lus par les tuiles), « Ouvrir ce jeu ».
- **Import** CSV ou Excel ; classeur à plusieurs feuilles de données : fenêtre « Feuilles à importer » (une ou plusieurs feuilles,
  un jeu par feuille ou réunies en un seul jeu avec une colonne `feuille`) ; **export** (bouton « ↓ Exporter ») en classeur Excel, réimportable : feuille `donnees`, feuille `configuration` (une ligne JSON
  par tuile — KPI compris —, sélecteur ou colonne dérivée ; un classeur d'une version précédente, aux lignes `kpi` à part, est
  repris : ses KPI deviennent des tuiles en tête, avec une colonne `resume` lisible) et feuille `hierarchies` (l'arbre de chaque sélecteur
  hiérarchique et ce qui est retenu, en lecture seule). La sélection des sélecteurs est exportée : au réimport, un message
  dit combien de lignes elle affiche sur le total, avec « Afficher toutes les lignes ».
- **Liste des jeux** : par ordre alphabétique des noms (accents et majuscules ignorés, « Loyers 2 » avant « Loyers 10 »).
- **Menu ⋯ du jeu** (à côté de la liste des jeux) : **Renommer** tout jeu (nom non vide et unique, aussitôt dans la liste ;
  il nomme le fichier exporté et, écrit dans la feuille `configuration`, ligne `jeu`, est repris au réimport) ; **Supprimer**
  (après confirmation, « Annuler » ensuite, qui ne joue qu'une fois ; au moins un jeu reste) ; **Tuiles d'origine** (jeu livré modifié) ;
  **Rétablir les jeux de démonstration** retirés.
  Noms et retraits des jeux livrés sont gardés dans le navigateur (`statskit-demo.prefs`) ; un jeu importé supprimé est oublié.
- **Mémoire du navigateur** : préférences d'affichage (`statskit-demo.prefs`) et tuiles modifiées des jeux livrés
  (`statskit-demo.config` ; bouton « Tuiles d'origine » dans l'onglet Graphiques, l'onglet Tableau et le menu ⋯ du jeu,
  affiché dès qu'un jeu livré est modifié : tuiles, sélecteurs, colonnes, libellés, source) ; **jeux importés** (CSV, Excel) gardés avec leurs données, tuiles,
  sélecteurs, colonnes dérivées ou retirées et leur nom (IndexedDB `statskit-demo`, `demo/js/stockage.js`), jusqu'à leur
  suppression (menu ⋯ › Supprimer). Si le navigateur refuse (navigation privée, place), un message le dit : il faudra
  réimporter le fichier. Aucune donnée n'est envoyée.

Format JSON d'une tuile (graphique ou KPI), d'un sélecteur, d'une colonne dérivée et du dictionnaire : en tête de `demo/js/spec.js`.

Scripts de la démo (`demo/js/`, scripts classiques) : `spec.js` (format JSON, validation), `auto.js`, `io.js`, `tableau.js`,
`donnees-demo.js`, ainsi que `formulaire.js` (fenêtre « Ajouter / Modifier »), `formes.js` (ce qui est propre à chaque type dans ce formulaire : table `FORMES`), `form-champs.js`, `form-lignes.js`, `form-axes.js`, `form-detail.js` (parties de ce formulaire : fabriques des champs, lignes de l'infobulle et indicateurs ajoutés, réglages des axes, détail au clic), `selecteurs.js` (sélecteurs, hiérarchies),
`derivees.js` (colonnes dérivées), `stockage.js` (jeux importés gardés dans le navigateur), `dictionnaire.js` (libellés et couleurs, propositions), `qualite.js` (contrôle de qualité), `colonnes.js` (colonnes retirées), `pays.js` (référentiel des pays),
`importer.js` (import CSV / Excel, export Excel, jeux importés rechargés), `tuiles.js` (menu ⋯ d'une tuile, déplacer, dupliquer, supprimer),
`onglet-tableau.js` (sous-onglets des tableaux, onglets d'outils), `fonds.js` (fonds de carte à la demande) et `app.js` (état de la page, menu du jeu, rendu des tuiles ; installe les modules précédents).

## Tests

```sh
npm install
npm run lint                     # ESLint, 0 erreur / 0 avertissement (lignes de 160 caractères au plus, chaînes exclues)
npm test                         # toutes les suites, 4 à la fois au plus (selon les cœurs), les plus longues du dernier passage d'abord
                                 # (tests/.durees.json, non suivi), avec un bilan (vérifications, échecs, durée)
node tests/lancer.js --jobs=1    # une suite à la fois (débogage) ; --jobs=N : N suites à la fois
npm run test:calculs             # seulement les calculs, sans navigateur (moins d'une seconde)
node tests/lancer.js demo-jeux   # une ou plusieurs suites nommées ; ou directement : node tests/demo-jeux.test.js
npm run demo                     # après une modification de src/ ou de la démo : assemblage de src/parts/, copie dans demo/lib/ + empreintes ?v=…
npm run assembler                # seulement l'assemblage : src/parts/*.js → src/stats-kit.js
node scripts/assembler.js --carte  # lignes de src/stats-kit.js de chaque fragment (retrouver le fragment d'une erreur)
```

Pour que `git blame` ignore les commits de pure mise en forme (listés dans `.git-blame-ignore-revs`, déjà lu par la vue
« Blame » de GitHub) : `git config blame.ignoreRevsFile .git-blame-ignore-revs`, une fois par copie du dépôt.

Chromium : `npx playwright-core install chromium`, ou un Chromium existant via `CHROMIUM_PATH=/chemin/vers/chromium npm test`.

| Suite (`tests/`) | Contenu |
|---|---|
| `stats-kit` | bibliothèque, sans navigateur : mesures, agrégation, top N, Sankey, registre des types (table, tableau croisé, jauge compris), `compatible`, échappement |
| `demo-calculs` | démo, sans navigateur : validation (tuiles dont KPI à plusieurs indicateurs, migration de l'ancien format, sélecteurs, colonnes dérivées dont tranches, pays et jours entre deux dates), conversion, dates, tuiles proposées, référentiel des pays, dictionnaire, propositions |
| `demo-base` | copies de `demo/lib/`, empreintes, page autonome ; démarrage, jeux A / B, tableau (tri, `aria-sort`, focus) ; couleurs du JSON, usages d'une colonne, export CSV sans formule, colonnes « constructor » à l'import, codes pays UK / EL |
| `demo-tuiles` | ✏️ modifier, ✕ supprimer, ⧉ dupliquer, ⠿ déplacer, tuiles KPI et bande de KPI |
| `demo-import` | import CSV, tuile ajoutée, export Excel → réimport, classeur filtré, choix des feuilles |
| `demo-multi` | tuiles d'un autre jeu : champ « Données », sélecteurs, rechargement, export avec les jeux lus et réimport (colonne dérivée du jeu lié comprise), source supprimée ; un onglet par tableau |
| `demo-graphiques` | légende cliquable, orientation, palettes, valeurs négatives, table (tri, niveaux), tableau croisé (totaux, chaleur), jauge (zones, objectif, bornes), validation, bouton « Exporter » seul, tableau paginé, couleurs illisibles retirées à toute profondeur (configuration d'origine intacte), type inconnu, nœuds du Sankey, matrice de nuages (cases, légende, infobulles au survol, valeurs manquantes, résumé accessible, défilement sur tuile étroite, refus, échantillon), radar (profil seul, séries avec case absente, colonnes, légende, détail d’un axe ou d’un polygone, refus, échelle : négatifs, borne dépassée, part), compte de résultat (cumul et mois seul, budget et N-1, charges, ratio, cascade, commentaires, sélecteurs, détail, onglet stock, sans scénario), graphe de connaissances (nœuds, flèches regroupées, boucle, mise en avant des voisins, clavier, détail, « Centrer sur », légende, limite de nœuds, refus), infobulle du nuage coloré, mini-courbe à la couleur du KPI, mots-clés CSS (`inherit`) refusés, texte d'une heatmap sur couleur claire, treemap coloré par rang, KPI : variation et objectif (période précédente, valeur fixe, lignes de référence, sens, affichage, plafond, un chiffre par valeur, plusieurs mesures), lignes de référence et annotations (calculs, zone, couleur, axes, barres horizontales, nuage), mise en forme conditionnelle des tableaux (barres de données, règles, icônes et seuils, échelle, croisé avec chaleur, totaux intacts) |
| `demo-cartes` | jeux C et D : axes, heatmap, bulles, cartes, détail par niveaux |
| `demo-selecteurs` | sélecteurs, hiérarchies, portée, export Excel |
| `demo-formulaire` | formulaire des graphiques : champs selon le type, séries, échelles, détail au clic, réglages |
| `demo-formulaire-kpi` | JSON ↔ formulaire (réglages avancés gardés), KPI (une fois par, valeurs distinctes, libellé, mini-courbe et mini-barres, un chiffre par, plusieurs mesures), titres des axes, unités, jauge, matrice (colonnes cochées, ordre et libellés gardés, validation), radar (axes de la dimension ou colonnes cochées, bornes, refus, validation), compte de résultat (tuile gardée, ajout, validation), graphe (tuile gardée, colonnes devinées, refus, validation), KPI : variation et objectif (formulaire, réglages gardés, validation) |
| `demo-reglages-axes` | réglages des axes au formulaire (axes indépendants, bornes fixes, mois absents, graduation près d'une borne, axe de droite), réglage JSON avancé gardé à la modification du titre, clé `axes` retirée quand tout est vidé, lignes de référence et annotations (formulaire, réglages gardés, validation), mise en forme conditionnelle (tuile d’exemple, 1ʳᵉ colonne d’une table, réglages du JSON gardés, validation) |
| `demo-aller-retour` | chaque tuile (KPI compris) des jeux A à H : ✏️ puis Enregistrer sans retouche = JSON identique |
| `demo-acces` | clavier, lecteurs d'écran (alternative textuelle des graphiques), tactile (44 px, jeux A à H), performances (10 000 → 200 000 lignes), écrans 360 → 1280 px, image PNG (styles allégés, cadre de lecture retiré), Tab dans le menu ⋯ d'une tuile |
| `demo-dictionnaire` | bandeau de propositions (appliquer, annuler, ne plus proposer), « Libellés et couleurs » (pastilles, palettes Statbel / sans couleur), tranches et leur modification (✏️), time to do (proposition, KPI avec médiane et nombre de ménages, création à la main), export Excel du dictionnaire |
| `demo-qualite` | contrôle de qualité : défauts connus d'un CSV (erreurs, alertes, remarques), « Voir les lignes », feuille Excel `qualite` |
| `demo-colonnes` | colonnes retirées : fenêtre, colonnes protégées, annuler, rechargement, export, ↺, colonne vide |
| `demo-memoire` | préférences, palette de la page (couleurs des libellés gardées ou non), configuration gardée, colonnes dérivées, nouvelles tuiles d’exemple après des propositions ignorées ou dans une configuration d’avant les « vues », tuiles d’exemple récentes ajoutées aux configurations d’avant les « vues » (KPI du jeu D), « Tuiles d’origine » dans l’onglet Tableau et le menu ⋯ du jeu (jeu D) |
| `demo-stockage` | jeux importés gardés après rechargement (données, tuiles, nom, colonne retirée, ordre, suppression) |
| `demo-constat` | constat : phrases automatiques (évolution, premier, dernier, hausse, baisse), phrases à trous, phrase retirée, nom inconnu, fonction, liseré selon le sens, points, écart, échappement, `maj()` ; démo : exemples des jeux C et D, filtrage croisé, formulaire (ajout, modification, réglages gardés), validation |
| `demo-audit` | audit du tableau de bord : chaque contrôle (erreur, vide avec ou sans filtre, titre, titre long, KPI sous les graphiques, doublon, couleurs, barres, lignes de table, trop de tuiles, de KPI, source, date, données anciennes), tri par niveau ; démo : panneau (Échap, ✕), mis à jour au rendu, « Placer en haut », « Voir », « Modifier », « Source et date » |
| `demo-filtre-croise` | filtrage croisé : éléments retenus (marqués, estompés, aria-pressed), `retenir` sans redessin, `auClic` qui empêche le détail ; démo : clic, Ctrl + clic, second clic, tri de la tuile source gardé, autre tuile qui remplace le filtre, case d’un tableau croisé, ✕ de la pastille, clavier, sélecteurs en plus, plein écran, tuile exclue, changement de jeu, validation |
| `demo-source` | source et date des données : pied de tuile (lien sûr, date fixe ou la plus récente d’une colonne, filtres, textes et langue, pied réservé à l’image, export PNG), source du jeu sous le titre, onglet Tableau › Source et date (validation, gardée, « Tuiles d’origine »), case d’une tuile, source propre d’une tuile, export / import du classeur, fichier importé |
| `demo-jeux` | diagramme de Gantt, menu ⋯ du jeu (renommer, supprimer, rétablir, clavier : flèches, Tab, Échap), « Annuler » cliqué deux fois, liste des jeux par ordre alphabétique |
| `demo-chargement` | SheetJS chargé à la demande, thème du système, registre des types |
| `demo-ouverture` | fonds de carte à la demande : catalogue identique aux fichiers, seul le fond utile chargé, échec réseau (sans boucle) puis nouvel essai |
| `demo-tailles` | échelle des tailles de texte : feuilles sans taille en dur, tout texte affiché (jeux, outils, formulaire, téléphone, axes et cases des graphiques) à 11, 12, 13, 14 ou 16 px, bibliothèque qui suit l'échelle de la page |
| `demo-robustesse` | non-régressions de l'audit du 11 décembre : identifiant d'un jeu supprimé non réattribué, colonne lue par un autre tableau de bord, dates Excel 1904, Gantt après `maj`, histogramme, filtre d'un classeur à plusieurs feuilles (quel que soit l'ordre des feuilles) ; identifiants d'import uniques entre deux onglets et après une version précédente |

Chaque suite de la démo ouvre sa propre page (`tests/_demo.js`) et pose son état de départ (jeu choisi, CSV importé…) : elles
sont indépendantes et peuvent être lancées seules.

## Licence

MIT (`LICENSE`). La démonstration embarque SheetJS Community Edition (Apache-2.0) : voir `THIRD_PARTY.md`.
