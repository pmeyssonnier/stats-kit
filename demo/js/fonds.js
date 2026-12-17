/* demo/js/fonds.js — FONDS DE CARTE de la démonstration, chargés à la demande.
 *   window.DemoFonds : catalogue { nom: { libelle, source, cles } } dès l'ouverture (formulaire, validation des tuiles) ;
 *     le tracé (geo) arrive avec le fichier du fond (demo/fonds/<nom>.js, 24 à 126 Ko), qui complète l'entrée.
 *   DemoCartes.manquants(t)  → noms des fonds dont la tuile t (détails compris) a besoin et qui ne sont pas encore chargés.
 *   DemoCartes.charger(nom)  → Promise : fichier du fond ajouté à la page (une seule fois ; un échec permet un nouvel essai).
 *     Adresse (avec son empreinte de version) lue dans <template id="srcFonds"> de la page, comme SheetJS (js/io.js) ;
 *     un <script> ajouté fonctionne aussi en file:// et respecte la CSP (script-src 'self').
 *   Le catalogue doit rester identique à l'en-tête des fichiers de fonds (outils/fabriquer-fonds.py) : vérifié par les tests.
 * Script CLASSIQUE ; expose window.DemoFonds et window.DemoCartes ; sans dépendance.
 */
(function (root) {
  'use strict';
  var CATALOGUE = {
    monde: { libelle: 'Monde (pays)', source: 'Natural Earth, pays 1:110 000 000 (ne_110m_admin_0_countries)',
      cles: { iso3: 'code pays ISO à 3 lettres (BEL, FRA…)', nom: 'nom du pays' } },
    belgique: { libelle: 'Belgique (provinces et régions)', source: 'Natural Earth, provinces 1:10 000 000 (ne_10m_admin_1_states_provinces)',
      cles: { region: 'région (Bruxelles, Flandre, Wallonie)', province: 'province (Anvers, Hainaut…)' } },
  };
  var fonds = root.DemoFonds = root.DemoFonds || {};
  Object.keys(CATALOGUE).forEach(function (k) { if (!fonds[k]) fonds[k] = CATALOGUE[k]; });

  function charge(nom) { return !!(fonds[nom] && fonds[nom].geo); }
  // Fonds nommés par la tuile et ses détails (carte en détail, hiérarchie région → province → commune), pas encore chargés
  function manquants(t) {
    var l = [];
    for (var d = t; d && typeof d === 'object'; d = d.detail) {
      if (typeof d.fond === 'string' && Object.prototype.hasOwnProperty.call(fonds, d.fond) && !charge(d.fond) && l.indexOf(d.fond) < 0) l.push(d.fond);
    }
    return l;
  }
  var enCours = {};
  function charger(nom) {
    if (charge(nom)) return Promise.resolve(fonds[nom]);
    if (enCours[nom]) return enCours[nom];
    var p = enCours[nom] = new Promise(function (ok, ko) {
      var g = document.getElementById('srcFonds'), modele = g && g.content.querySelector('script[data-fond="' + CSS.escape(String(nom)) + '"]');
      if (!modele) { ko(new Error('fond de carte « ' + nom + ' » introuvable dans la page.')); return; }
      var s = document.createElement('script'); s.src = modele.getAttribute('src');
      s.onload = function () { if (charge(nom)) ok(fonds[nom]); else ko(new Error('fond de carte « ' + nom + ' » illisible.')); };
      s.onerror = function () { s.remove(); ko(new Error('fond de carte « ' + nom + ' » non chargé (connexion ?).')); };
      document.head.appendChild(s);
    });
    p.catch(function () { delete enCours[nom]; });   // un nouvel essai recharge
    return p;
  }

  root.DemoCartes = { CATALOGUE: CATALOGUE, manquants: manquants, charger: charger, charge: charge };
})(typeof window !== 'undefined' ? window : globalThis);
