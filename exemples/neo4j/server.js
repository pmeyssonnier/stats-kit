'use strict';
// Exemple : une tuile StatsKit « graphe » alimentée par Neo4j — serveur Node + Express.
//
//   node server.js           → interroge Neo4j (identifiants dans .env, voir .env.example)
//   node server.js --demo    → sans Neo4j : sert donnees-exemple.json (mêmes données que exemple.cypher)
//
// Le navigateur n'a jamais les identifiants : il appelle /api/graphe, qui renvoie une ligne par relation
// (source, type_source, relation, cible, type_cible) — le format de la tuile.
const path = require('path');
const fs = require('fs');
const express = require('express');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const DEMO = process.argv.includes('--demo');
const PORT = Number(process.env.PORT) || 3000;
const LIMITE_MAX = 5000;
// Fichiers StatsKit : par défaut ceux du dépôt (../../src) ; STATSKIT_DIR pour une copie ailleurs
const LIB = process.env.STATSKIT_DIR ? path.resolve(process.env.STATSKIT_DIR) : path.join(__dirname, '..', '..', 'src');

// Colonnes attendues par la tuile. Nom d'un nœud : sa propriété name (ou nom, title, titre), sinon son identifiant interne ;
// relation : sa propriété libelle, sinon son type (TRAVAILLE_POUR → « travaille pour »)
const NOM = n => `coalesce(${n}.name, ${n}.nom, ${n}.title, ${n}.titre, elementId(${n}))`;
const COLONNES = `${NOM('a')} AS source, head(labels(a)) AS type_source,
  coalesce(r.libelle, toLower(replace(type(r), '_', ' '))) AS relation, ${NOM('b')} AS cible, head(labels(b)) AS type_cible`;

const requeteGraphe = centre => centre
  // Voisinage d'un nœud ; la profondeur ne peut pas être un paramètre Cypher : sauts vaut 1 ou 2 (liste blanche, plus bas)
  // Le centre est cherché avec la même règle que le nom affiché (NOM) : tout nom proposé par /api/noeuds est retrouvé
  ? sauts => `MATCH (c) WHERE ${NOM('c')} = $centre
      MATCH p = (c)-[*1..${sauts}]-()
      UNWIND relationships(p) AS r
      WITH DISTINCT r, startNode(r) AS a, endNode(r) AS b
      RETURN ${COLONNES} LIMIT $limite`
  : () => `MATCH (a)-[r]->(b) RETURN ${COLONNES} LIMIT $limite`;
// Suggestions : les nœuds qui ont un nom (NOM sans l'identifiant interne de repli)
const REQUETE_NOEUDS = `MATCH (n) WITH coalesce(n.name, n.nom, n.title, n.titre) AS nom WHERE nom IS NOT NULL
  RETURN DISTINCT nom ORDER BY nom LIMIT 2000`;

// Lecture des paramètres, bornés
function parametres(q) {
  const centre = String(q.centre || '').trim().slice(0, 200);
  const sauts = q.sauts === '2' ? 2 : 1;
  const limite = Math.max(1, Math.min(Math.floor(Number(q.limite)) || 2000, LIMITE_MAX));
  return { centre, sauts, limite };
}

// ——— Source des données : Neo4j, ou le fichier d'exemple en mode démo ———
let source;
if (DEMO) {
  const lignes = JSON.parse(fs.readFileSync(path.join(__dirname, 'donnees-exemple.json'), 'utf8'));
  // voisinage à 1 ou 2 sauts, sans tenir compte du sens des flèches (comme le motif Cypher -[*1..n]-)
  const voisinage = (centre, sauts) => {
    let atteints = new Set([centre]);
    let gardees = new Set();
    for (let i = 0; i < sauts; i++) {
      const suivants = new Set(atteints);
      lignes.forEach((l, k) => {
        if (atteints.has(l.source) || atteints.has(l.cible)) { gardees.add(k); suivants.add(l.source); suivants.add(l.cible); }
      });
      atteints = suivants;
    }
    return lignes.filter((_, k) => gardees.has(k));
  };
  source = {
    mode: 'demo',
    graphe: async ({ centre, sauts, limite }) => (centre ? voisinage(centre, sauts) : lignes).slice(0, limite),
    noeuds: async () => [...new Set(lignes.flatMap(l => [l.source, l.cible]))].sort((a, b) => a.localeCompare(b, 'fr')),
    fermer: async () => {}
  };
} else {
  const manque = ['NEO4J_URI', 'NEO4J_USER', 'NEO4J_PASSWORD'].filter(k => !process.env[k]);
  if (manque.length) {
    console.error('Variables manquantes : ' + manque.join(', ') + ' — copiez .env.example en .env, ou lancez « node server.js --demo ».');
    process.exit(1);
  }
  const neo4j = require('neo4j-driver');
  const driver = neo4j.driver(process.env.NEO4J_URI, neo4j.auth.basic(process.env.NEO4J_USER, process.env.NEO4J_PASSWORD));
  const options = { database: process.env.NEO4J_DATABASE || 'neo4j', routing: neo4j.routing.READ };
  source = {
    mode: 'neo4j',
    graphe: async ({ centre, sauts, limite }) => {
      const { records } = await driver.executeQuery(requeteGraphe(centre)(sauts), { centre, limite: neo4j.int(limite) }, options);
      return records.map(r => r.toObject());
    },
    noeuds: async () => (await driver.executeQuery(REQUETE_NOEUDS, {}, options)).records.map(r => r.get('nom')),
    fermer: () => driver.close()
  };
}

// ——— Application ———
const app = express();
app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));
app.get('/lib/stats-kit.js', (_q, res) => res.sendFile(path.join(LIB, 'stats-kit.js')));
app.get('/lib/stats-kit.css', (_q, res) => res.sendFile(path.join(LIB, 'stats-kit.css')));

app.get('/api/info', (_q, res) => res.json({ mode: source.mode }));
app.get('/api/graphe', async (req, res) => {
  try { res.json(await source.graphe(parametres(req.query))); } catch (e) {
    console.error(e.message);
    res.status(502).json({ erreur: 'Requête Neo4j impossible (voir la console du serveur).' });
  }
});
app.get('/api/noeuds', async (_q, res) => {
  try { res.json(await source.noeuds()); } catch (e) {
    console.error(e.message);
    res.status(502).json({ erreur: 'Requête Neo4j impossible (voir la console du serveur).' });
  }
});

const serveur = app.listen(PORT, () => console.log(`Graphe de connaissances (${source.mode}) : http://localhost:${PORT}`));
const arreter = async () => { serveur.close(); await source.fermer(); process.exit(0); };
process.on('SIGINT', arreter);
process.on('SIGTERM', arreter);
