  root.StatsKit = {
    version: VERSION, PALETTE: PALETTE, PALETTES: PALETTES, TEXTES: TEXTES, types: TYPES,
    trousConstat: Object.freeze(CONSTAT_TROUS.slice()), esc: esc, sansCouleurs: sansCouleurs,
    bloc: bloc, indicateurs: indicateurs, dessiner: dessiner,
    intervalles: function (valeurs, opts, langue) { return intervalles(valeurs, opts, langue); },
    agreger: function (lignes, cfg) { return agreger(lignes, cfg); },
    // pied (source, date) d'un ensemble de tuiles, hors d'un bloc : HTML « Source : … · Données au … » (vide sans source ni date)
    pied: function (cfg, lignes) { cfg = cfg || {}; return htmlPied(Object.assign({}, cfg, { pied: null }), lignes, contexte(cfg)); },
    calculer: calculer, nombre: num, additive: additive, compatible: compatible,
    preparerSankey: function (lignes, cfg) { return preparerSankey(lignes, cfg || {}, contexte(cfg)); },
    infoLignes: function (lignes, defs, cfg) { return lignesInfo(lignes, defs, contexte(cfg)); },
    infobulle: infobulle, exporterPng: exporterPng, encreSur: encreSur, pctTxt: pctTxt,
    lireDate: function (v, fin) { var t = lireDate(v, !!fin); return t == null ? null : new Date(t); },
  };
})(typeof window !== 'undefined' ? window : this);
