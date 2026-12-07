# Composants tiers

| Composant | Version | Licence | Où | Usage |
|---|---|---|---|---|
| SheetJS Community Edition (`xlsx.full.min.js`) | 0.20.3 | Apache-2.0 | `demo/lib/xlsx.full.min.js` | import / export Excel de la **démonstration** seulement ; StatsKit (`src/`) n'en dépend pas |
| Natural Earth — pays 1:110m (`ne_110m_admin_0_countries`), provinces 1:10m (`ne_10m_admin_1_states_provinces`) | dépôt `nvkelso/natural-earth-vector` (décembre 2026) | domaine public | `demo/fonds/monde.js`, `demo/fonds/belgique.js` | fonds des cartes de la **démonstration** (simplifiés, propriétés renommées) ; StatsKit n'embarque aucun fond |

Le fichier est distribué tel que publié par SheetJS (en-tête `/*! xlsx.js (C) 2013-present SheetJS -- http://sheetjs.com */`
conservé) ; son empreinte sha256 est vérifiée par `tests/stats-kit-demo.test.js`. Texte de la licence Apache-2.0 :
https://www.apache.org/licenses/LICENSE-2.0

Natural Earth (https://www.naturalearthdata.com/) est dans le domaine public (« Made with Natural Earth ») ; les fonds de
la démonstration en sont dérivés par `outils/fabriquer-fonds.py` (simplification Douglas-Peucker, Antarctique retiré,
noms français, propriétés `iso3`, `nom`, `province`, `region`). Les frontières sont celles de Natural Earth et ne
prennent position sur aucun différend territorial.
