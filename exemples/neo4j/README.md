# Exemple : graphe de connaissances Neo4j + StatsKit

Une petite application qui lit un graphe dans **Neo4j** et le dessine avec la tuile StatsKit **`graphe`**
(voir *Graphe de connaissances* dans le [README principal](../../README.md)).

```
Neo4j  ──Cypher──>  serveur (Node ou Python)  ──JSON──>  page web + StatsKit
       identifiants         /api/graphe?centre=…&sauts=2
       côté serveur
```

Le navigateur n'a **jamais** les identifiants Neo4j : il appelle l'API du serveur, qui renvoie **une ligne par relation** —
`source`, `type_source`, `relation`, `cible`, `type_cible` — le format de la tuile.

| Fichier | Rôle |
|---|---|
| `server.js` + `package.json` | serveur **Node + Express** |
| `app.py` + `requirements.txt` | le même serveur en **Python + FastAPI** (même API, même page) |
| `public/index.html` | la page : formulaire (centre, voisinage, limite), tuile graphe et barres « Relations par type » |
| `exemple.cypher` | petit graphe **inventé** (24 nœuds, 47 relations) à charger dans une base vide ; rejouable (`MERGE`) |
| `donnees-exemple.json` | les mêmes données, pour le **mode démo** (sans Neo4j) |
| `.env.example` | modèle du fichier `.env` (identifiants ; jamais committé) |

## Essayer sans Neo4j (mode démo)

```bash
cd exemples/neo4j
npm install
npm run demo                 # ou : node server.js --demo
# → http://localhost:3000
```

En Python : `pip install -r requirements.txt` puis `python app.py --demo`.

## Avec Neo4j

1. **Une base** : [Neo4j Aura](https://neo4j.com/cloud/aura/) (offre gratuite), Neo4j Desktop, ou Docker :
   ```bash
   docker run -d --name neo4j -p 7474:7474 -p 7687:7687 -e NEO4J_AUTH=neo4j/un-mot-de-passe neo4j:5-community
   ```
2. **Des données** : vos propres nœuds et relations, ou l'exemple — collez `exemple.cypher` dans Neo4j Browser
   (http://localhost:7474), ou :
   ```bash
   docker cp exemple.cypher neo4j:/tmp/ && docker exec neo4j cypher-shell -u neo4j -p un-mot-de-passe -f /tmp/exemple.cypher
   ```
3. **Les identifiants** : `cp .env.example .env`, puis remplissez `NEO4J_URI`, `NEO4J_USER`, `NEO4J_PASSWORD`
   (de préférence un utilisateur en lecture seule).
4. **Le serveur** : `npm start` (Node) ou `python app.py` (Python) → http://localhost:3000

Avec Python, `uvicorn app:app --port 3000` marche aussi (mode démo : `STATSKIT_DEMO=1 uvicorn app:app --port 3000`).

## API

| Route | Réponse |
|---|---|
| `GET /api/graphe` | tout le graphe : `[{ source, type_source, relation, cible, type_cible }, …]` |
| `GET /api/graphe?centre=Alice%20Moreau&sauts=2` | le voisinage d'un nœud (1 ou 2 sauts, sans tenir compte du sens des flèches) |
| `GET /api/graphe?limite=500` | au plus 500 relations (2000 par défaut, 5000 au plus) |
| `GET /api/noeuds` | les noms des nœuds (autocomplétion du champ « Centrer la requête sur ») |
| `GET /api/info` | `{ mode: 'neo4j' | 'demo' }` |
| `GET /lib/stats-kit.js`, `/lib/stats-kit.css` | la bibliothèque (par défaut `../../src` ; ailleurs : `STATSKIT_DIR`) |

## Adapter à votre modèle

- **Nom d'un nœud** : propriété `name`, sinon `nom`, `title`, `titre`, sinon son identifiant interne — modifiez `NOM` (Node)
  ou `nom()` (Python). La recherche du centre porte sur `name` et `nom`.
- **Type d'un nœud** : son premier label (`head(labels(n))`) → couleur et légende ; couleurs dans `GRAPHE.couleurs`
  (`public/index.html`).
- **Nom d'une relation** : sa propriété `libelle` si elle existe (« située à »), sinon son type (`TRAVAILLE_POUR` →
  « travaille pour » — un type Neo4j ne prend ni accent ni espace).
- **Filtrer** : ajoutez par exemple `WHERE type(r) IN ['TRAVAILLE_POUR', 'PARTICIPE_A']` ou un label (`MATCH (a:Personne)-[r]->(b)`).
- **Pondérer** : renvoyez une colonne `poids` (`count(*)`, `sum(r.montant)`…) et ajoutez
  `mesure: { type: 'somme', champ: 'poids' }` à la tuile : flèches plus épaisses.
- **Homonymes** : la tuile regroupe les nœuds **par nom** ; pour garder distincts deux nœuds de même nom, rendez le nom unique
  (`n.name + ' (' + head(labels(n)) + ')'`).

## Bonnes pratiques

- **Sécurité** : identifiants dans `.env` (ignoré par git) ou dans les variables de l'hébergeur ; utilisateur en **lecture
  seule** ; requêtes en lecture (`routing: READ`) ; valeurs saisies passées en **paramètres** (`$centre`, `$limite`), jamais
  collées dans la requête. La profondeur `[*1..n]` ne pouvant pas être un paramètre Cypher, `sauts` est limité à 1 ou 2.
- **Performance** : un index sur le nom (`CREATE INDEX FOR (n:Personne) ON (n.name)`, ou les contraintes d'unicité
  d'`exemple.cypher`) ; une limite de relations (au-delà de 150 nœuds, la tuile garde les plus reliés et le signale).
- **Version de StatsKit** : en production, copiez `src/stats-kit.js` et `src/stats-kit.css` dans votre application
  (`STATSKIT_DIR`) plutôt que de les lire sur GitHub Pages, qui change à chaque publication.
- **Sans serveur** : si le graphe change peu, exportez le résultat de la requête en JSON (ou CSV) et servez ce fichier
  statique ; la page lit alors ce fichier au lieu de `/api/graphe`.
- **Hébergement** : Render, Railway, Fly.io, une VM… avec les variables de `.env` déclarées dans le service.
