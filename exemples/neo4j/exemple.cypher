// exemple.cypher — petit graphe de connaissances INVENTÉ, pour essayer l'exemple sur une base Neo4j vide.
// À coller dans Neo4j Browser (ou : cypher-shell -f exemple.cypher). Rejouable : MERGE ne crée pas de doublon.
// Mêmes données que donnees-exemple.json (mode démo, sans Neo4j).
// libelle : nom lisible de la relation (un type Neo4j ne prend ni accent ni espace) ; facultatif, sinon le type est repris.

CREATE CONSTRAINT nom_personne IF NOT EXISTS FOR (n:Personne) REQUIRE n.name IS UNIQUE;
CREATE CONSTRAINT nom_organisation IF NOT EXISTS FOR (n:Organisation) REQUIRE n.name IS UNIQUE;
CREATE CONSTRAINT nom_projet IF NOT EXISTS FOR (n:Projet) REQUIRE n.name IS UNIQUE;
CREATE CONSTRAINT nom_technologie IF NOT EXISTS FOR (n:Technologie) REQUIRE n.name IS UNIQUE;
CREATE CONSTRAINT nom_ville IF NOT EXISTS FOR (n:Ville) REQUIRE n.name IS UNIQUE;

MERGE (a:Organisation {name: 'Brumevent'}) MERGE (b:Ville {name: 'Liège'}) MERGE (a)-[r:SITUEE_A]->(b) SET r.libelle = 'située à';
MERGE (a:Organisation {name: 'Céladon Analytique'}) MERGE (b:Ville {name: 'Namur'}) MERGE (a)-[r:SITUEE_A]->(b) SET r.libelle = 'située à';
MERGE (a:Organisation {name: 'Atelier Quartz'}) MERGE (b:Ville {name: 'Mons'}) MERGE (a)-[r:SITUEE_A]->(b) SET r.libelle = 'située à';
MERGE (a:Organisation {name: 'Nébuline'}) MERGE (b:Ville {name: 'Liège'}) MERGE (a)-[r:SITUEE_A]->(b) SET r.libelle = 'située à';
MERGE (a:Personne {name: 'Alice Moreau'}) MERGE (b:Organisation {name: 'Brumevent'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Alice Moreau'}) MERGE (b:Technologie {name: 'Python'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Alice Moreau'}) MERGE (b:Technologie {name: 'Neo4j'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Bruno Lefèvre'}) MERGE (b:Organisation {name: 'Brumevent'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Bruno Lefèvre'}) MERGE (b:Technologie {name: 'JavaScript'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Chloé Martin'}) MERGE (b:Organisation {name: 'Céladon Analytique'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Chloé Martin'}) MERGE (b:Technologie {name: 'Python'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Chloé Martin'}) MERGE (b:Technologie {name: 'SQL'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'David Lambert'}) MERGE (b:Organisation {name: 'Céladon Analytique'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'David Lambert'}) MERGE (b:Technologie {name: 'SQL'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'David Lambert'}) MERGE (b:Technologie {name: 'Qlik Sense'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Emma Dubois'}) MERGE (b:Organisation {name: 'Atelier Quartz'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Emma Dubois'}) MERGE (b:Technologie {name: 'JavaScript'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Emma Dubois'}) MERGE (b:Technologie {name: 'Neo4j'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Félix Renard'}) MERGE (b:Organisation {name: 'Atelier Quartz'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Félix Renard'}) MERGE (b:Technologie {name: 'PL/SQL'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Félix Renard'}) MERGE (b:Technologie {name: 'SQL'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Gaëlle Simon'}) MERGE (b:Organisation {name: 'Nébuline'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Gaëlle Simon'}) MERGE (b:Technologie {name: 'Python'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Hugo Petit'}) MERGE (b:Organisation {name: 'Nébuline'}) MERGE (a)-[r:TRAVAILLE_POUR]->(b) SET r.libelle = 'travaille pour';
MERGE (a:Personne {name: 'Hugo Petit'}) MERGE (b:Technologie {name: 'Qlik Sense'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Hugo Petit'}) MERGE (b:Technologie {name: 'JavaScript'}) MERGE (a)-[r:MAITRISE]->(b) SET r.libelle = 'maîtrise';
MERGE (a:Personne {name: 'Alice Moreau'}) MERGE (b:Projet {name: 'Projet Héron'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Bruno Lefèvre'}) MERGE (b:Projet {name: 'Projet Héron'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Emma Dubois'}) MERGE (b:Projet {name: 'Projet Héron'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Chloé Martin'}) MERGE (b:Projet {name: 'Projet Lynx'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'David Lambert'}) MERGE (b:Projet {name: 'Projet Lynx'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Gaëlle Simon'}) MERGE (b:Projet {name: 'Projet Lynx'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Félix Renard'}) MERGE (b:Projet {name: 'Projet Orque'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Hugo Petit'}) MERGE (b:Projet {name: 'Projet Orque'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Personne {name: 'Alice Moreau'}) MERGE (b:Projet {name: 'Projet Orque'}) MERGE (a)-[r:PARTICIPE_A]->(b) SET r.libelle = 'participe à';
MERGE (a:Projet {name: 'Projet Héron'}) MERGE (b:Technologie {name: 'Neo4j'}) MERGE (a)-[r:UTILISE]->(b) SET r.libelle = 'utilise';
MERGE (a:Projet {name: 'Projet Héron'}) MERGE (b:Technologie {name: 'JavaScript'}) MERGE (a)-[r:UTILISE]->(b) SET r.libelle = 'utilise';
MERGE (a:Projet {name: 'Projet Lynx'}) MERGE (b:Technologie {name: 'Python'}) MERGE (a)-[r:UTILISE]->(b) SET r.libelle = 'utilise';
MERGE (a:Projet {name: 'Projet Lynx'}) MERGE (b:Technologie {name: 'SQL'}) MERGE (a)-[r:UTILISE]->(b) SET r.libelle = 'utilise';
MERGE (a:Projet {name: 'Projet Orque'}) MERGE (b:Technologie {name: 'PL/SQL'}) MERGE (a)-[r:UTILISE]->(b) SET r.libelle = 'utilise';
MERGE (a:Projet {name: 'Projet Orque'}) MERGE (b:Technologie {name: 'Qlik Sense'}) MERGE (a)-[r:UTILISE]->(b) SET r.libelle = 'utilise';
MERGE (a:Organisation {name: 'Brumevent'}) MERGE (b:Projet {name: 'Projet Héron'}) MERGE (a)-[r:FINANCE]->(b) SET r.libelle = 'finance';
MERGE (a:Organisation {name: 'Céladon Analytique'}) MERGE (b:Projet {name: 'Projet Lynx'}) MERGE (a)-[r:FINANCE]->(b) SET r.libelle = 'finance';
MERGE (a:Organisation {name: 'Nébuline'}) MERGE (b:Projet {name: 'Projet Orque'}) MERGE (a)-[r:FINANCE]->(b) SET r.libelle = 'finance';
MERGE (a:Personne {name: 'Alice Moreau'}) MERGE (b:Personne {name: 'Chloé Martin'}) MERGE (a)-[r:CONNAIT]->(b) SET r.libelle = 'connaît';
MERGE (a:Personne {name: 'Bruno Lefèvre'}) MERGE (b:Personne {name: 'Emma Dubois'}) MERGE (a)-[r:CONNAIT]->(b) SET r.libelle = 'connaît';
MERGE (a:Personne {name: 'Félix Renard'}) MERGE (b:Personne {name: 'David Lambert'}) MERGE (a)-[r:CONNAIT]->(b) SET r.libelle = 'connaît';
