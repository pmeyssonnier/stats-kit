#!/usr/bin/env python3
"""outils/fabriquer-fonds.py — fabrique les FONDS DE CARTE de la démonstration (demo/fonds/*.js) à partir de Natural Earth
(https://www.naturalearthdata.com, domaine public), sans dépendance : simplification de Douglas-Peucker, coordonnées arrondies.

    python3 outils/fabriquer-fonds.py ne_110m_admin_0_countries.geojson ne_10m_admin_1_states_provinces.geojson

Sources (dépôt nvkelso/natural-earth-vector, dossier geojson/) :
  - ne_110m_admin_0_countries.geojson         → demo/fonds/monde.js     (pays : iso3, nom ; sans l'Antarctique)
  - ne_10m_admin_1_states_provinces.geojson   → demo/fonds/belgique.js  (11 provinces belges : province, region)
"""
import json, math, os, sys

ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'demo', 'fonds')


def dp(pts, tol):
    """Douglas-Peucker itératif sur une liste de [x, y]."""
    if len(pts) < 3:
        return pts
    garde = [False] * len(pts); garde[0] = garde[-1] = True
    pile = [(0, len(pts) - 1)]
    while pile:
        a, b = pile.pop()
        (x1, y1), (x2, y2) = pts[a], pts[b]
        dx, dy = x2 - x1, y2 - y1; n = math.hypot(dx, dy) or 1e-12
        dmax, k = -1, -1
        for i in range(a + 1, b):
            d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / n
            if d > dmax:
                dmax, k = d, i
        if dmax > tol:
            garde[k] = True; pile += [(a, k), (k, b)]
    return [p for p, g in zip(pts, garde) if g]


def anneau(r, tol, dec):
    # anneau fermé (premier point = dernier) : simplifié en deux moitiés, sinon la corde serait de longueur nulle
    m = len(r) // 2
    s = dp(r[:m + 1], tol)[:-1] + dp(r[m:], tol)
    s = [[round(x, dec), round(y, dec)] for x, y in s]
    out = [p for i, p in enumerate(s) if i == 0 or p != s[i - 1]]
    if out[0] != out[-1]:
        out.append(out[0])
    return out if len(out) >= 4 else None


def polygones(g, tol, dec, aire_min):
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    res = []
    for p in polys:
        ext = anneau(p[0], tol, dec)
        if not ext:
            continue
        xs = [q[0] for q in ext]; ys = [q[1] for q in ext]
        if (max(xs) - min(xs)) * (max(ys) - min(ys)) < aire_min:   # îlots minuscules : invisibles à cette échelle
            continue
        res.append([ext] + [h for h in (anneau(t, tol, dec) for t in p[1:]) if h])
    if not res:
        return None
    return {'type': 'Polygon', 'coordinates': res[0]} if len(res) == 1 else {'type': 'MultiPolygon', 'coordinates': res}


def ecrire(nom, libelle, cles, feats, source):
    geo = {'type': 'FeatureCollection', 'features': feats}
    js = ('/* demo/fonds/%s.js — fond de carte de la démonstration : %s.\n * Source : %s — domaine public.\n'
          ' * Fabriqué par outils/fabriquer-fonds.py (simplifié, coordonnées arrondies) ; ne pas modifier à la main.\n */\n'
          '(function (root) {\n  root.DemoFonds = root.DemoFonds || {};\n  root.DemoFonds[%s] = { libelle: %s, source: %s, cles: %s,\n    geo: %s };\n'
          '})(typeof window !== \'undefined\' ? window : globalThis);\n') % (
        nom, libelle, source, json.dumps(nom), json.dumps(libelle, ensure_ascii=False), json.dumps(source, ensure_ascii=False),
        json.dumps(cles, ensure_ascii=False), json.dumps(geo, ensure_ascii=False, separators=(',', ':')))
    chemin = os.path.join(SORTIE, nom + '.js')
    open(chemin, 'w', encoding='utf-8').write(js)
    print(chemin, len(feats), 'zones,', len(js) // 1024, 'Ko')


def main(monde, adm1):
    m = json.load(open(monde, encoding='utf-8'))
    feats = []
    for f in m['features']:
        p = f['properties']
        if p['ADM0_A3'] == 'ATA':
            continue
        g = polygones(f['geometry'], 0.12, 2, 0.02)
        if g:
            feats.append({'type': 'Feature', 'properties': {'iso3': p['ADM0_A3'], 'nom': p.get('NAME_FR') or p['NAME']}, 'geometry': g})
    feats.sort(key=lambda f: f['properties']['iso3'])
    ecrire('monde', 'Monde (pays)', {'iso3': 'code pays ISO à 3 lettres (BEL, FRA…)', 'nom': 'nom du pays'}, feats,
           'Natural Earth, pays 1:110 000 000 (ne_110m_admin_0_countries)')

    a = json.load(open(adm1, encoding='utf-8'))
    REG = {'Flemish': 'Flandre', 'Walloon': 'Wallonie', 'Capital Region': 'Bruxelles'}
    NOMS = {"d'Anvers": 'Anvers'}
    feats = []
    for f in a['features']:
        p = f['properties']
        if p.get('adm0_a3') != 'BEL':
            continue
        g = polygones(f['geometry'], 0.004, 4, 0)
        nom = NOMS.get(p['name_fr'], p['name_fr'])
        feats.append({'type': 'Feature', 'properties': {'province': nom, 'region': REG[p['region']]}, 'geometry': g})
    feats.sort(key=lambda f: f['properties']['province'])
    ecrire('belgique', 'Belgique (provinces et régions)', {'region': 'région (Bruxelles, Flandre, Wallonie)', 'province': 'province (Anvers, Hainaut…)'}, feats,
           'Natural Earth, provinces 1:10 000 000 (ne_10m_admin_1_states_provinces)')


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
