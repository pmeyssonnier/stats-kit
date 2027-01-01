"""Exemple : une tuile StatsKit « graphe » alimentée par Neo4j — serveur Python + FastAPI.

    python app.py           → interroge Neo4j (identifiants dans .env, voir .env.example)
    python app.py --demo    → sans Neo4j : sert donnees-exemple.json (mêmes données que exemple.cypher)

Même API et même page (public/index.html) que server.js.
"""
import json
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

ICI = Path(__file__).resolve().parent
load_dotenv(ICI / ".env")
DEMO = "--demo" in sys.argv or os.getenv("STATSKIT_DEMO") == "1"
PORT = int(os.getenv("PORT", "3000"))
LIMITE_MAX = 5000
LIB = Path(os.getenv("STATSKIT_DIR") or ICI.parent.parent / "src").resolve()


def nom(n):
    return f"coalesce({n}.name, {n}.nom, {n}.title, {n}.titre, elementId({n}))"


COLONNES = f"""{nom('a')} AS source, head(labels(a)) AS type_source,
  coalesce(r.libelle, toLower(replace(type(r), '_', ' '))) AS relation, {nom('b')} AS cible, head(labels(b)) AS type_cible"""
REQUETE_NOEUDS = """MATCH (n) WITH coalesce(n.name, n.nom, n.title, n.titre) AS nom WHERE nom IS NOT NULL
  RETURN DISTINCT nom ORDER BY nom LIMIT 2000"""


def requete_graphe(centre, sauts):
    if centre:
        # la profondeur ne peut pas être un paramètre Cypher : sauts vaut 1 ou 2 (liste blanche)
        # centre cherché avec la même règle que le nom affiché (nom) : tout nom proposé par /api/noeuds est retrouvé
        return f"""MATCH (c) WHERE {nom('c')} = $centre
          MATCH p = (c)-[*1..{sauts}]-()
          UNWIND relationships(p) AS r
          WITH DISTINCT r, startNode(r) AS a, endNode(r) AS b
          RETURN {COLONNES} LIMIT $limite"""
    return f"MATCH (a)-[r]->(b) RETURN {COLONNES} LIMIT $limite"


def parametres(centre, sauts, limite):
    return centre.strip()[:200], 2 if sauts == 2 else 1, max(1, min(limite, LIMITE_MAX))


if DEMO:
    LIGNES = json.loads((ICI / "donnees-exemple.json").read_text(encoding="utf-8"))
    MODE = "demo"

    def voisinage(centre, sauts):
        # sans tenir compte du sens des flèches, comme le motif Cypher -[*1..n]-
        atteints, gardees = {centre}, set()
        for _ in range(sauts):
            suivants = set(atteints)
            for k, l in enumerate(LIGNES):
                if l["source"] in atteints or l["cible"] in atteints:
                    gardees.add(k)
                    suivants.update((l["source"], l["cible"]))
            atteints = suivants
        return [l for k, l in enumerate(LIGNES) if k in gardees]

    def lire_graphe(centre, sauts, limite):
        return (voisinage(centre, sauts) if centre else LIGNES)[:limite]

    def lire_noeuds():
        return sorted({x for l in LIGNES for x in (l["source"], l["cible"])})

    def fermer():
        pass
else:
    from neo4j import GraphDatabase, RoutingControl

    manque = [k for k in ("NEO4J_URI", "NEO4J_USER", "NEO4J_PASSWORD") if not os.getenv(k)]
    if manque:
        sys.exit("Variables manquantes : " + ", ".join(manque)
                 + " — copiez .env.example en .env, ou lancez « python app.py --demo ».")
    DRIVER = GraphDatabase.driver(os.environ["NEO4J_URI"], auth=(os.environ["NEO4J_USER"], os.environ["NEO4J_PASSWORD"]))
    BASE = os.getenv("NEO4J_DATABASE", "neo4j")
    MODE = "neo4j"

    def lire_graphe(centre, sauts, limite):
        records, _, _ = DRIVER.execute_query(requete_graphe(centre, sauts), centre=centre, limite=limite,
                                             database_=BASE, routing_=RoutingControl.READ)
        return [r.data() for r in records]

    def lire_noeuds():
        records, _, _ = DRIVER.execute_query(REQUETE_NOEUDS, database_=BASE, routing_=RoutingControl.READ)
        return [r["nom"] for r in records]

    def fermer():
        DRIVER.close()


@asynccontextmanager
async def cycle(_app):
    yield
    fermer()  # à l'arrêt du serveur : ferme la connexion Neo4j


app = FastAPI(title="Graphe de connaissances — StatsKit + Neo4j", lifespan=cycle)


@app.get("/api/info")
def info():
    return {"mode": MODE}


@app.get("/api/graphe")
def graphe(centre: str = "", sauts: int = 1, limite: int = 2000):
    try:
        return lire_graphe(*parametres(centre, sauts, limite))
    except Exception as e:  # erreur Neo4j : détail dans la console, message simple au navigateur
        print(e, file=sys.stderr)
        raise HTTPException(502, "Requête Neo4j impossible (voir la console du serveur).")


@app.get("/api/noeuds")
def noeuds():
    try:
        return lire_noeuds()
    except Exception as e:
        print(e, file=sys.stderr)
        raise HTTPException(502, "Requête Neo4j impossible (voir la console du serveur).")


@app.get("/lib/stats-kit.js")
def lib_js():
    return FileResponse(LIB / "stats-kit.js", media_type="text/javascript")


@app.get("/lib/stats-kit.css")
def lib_css():
    return FileResponse(LIB / "stats-kit.css", media_type="text/css")


app.mount("/", StaticFiles(directory=ICI / "public", html=True), name="public")

if __name__ == "__main__":
    import uvicorn

    print(f"Graphe de connaissances ({MODE}) : http://localhost:{PORT}")
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
