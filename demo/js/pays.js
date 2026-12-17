/* demo/js/pays.js — RÉFÉRENTIEL DES PAYS de la démo : code ISO 3166 (3 et 2 lettres) → nom français, sous-continent, continent.
 *   Sous-continents : découpage de l'ONU (M49) en français, l'Asie de l'Ouest étant séparée en Proche-Orient, Moyen-Orient et
 *   Caucase (l'Iran passe au Moyen-Orient), et Chypre placée en Europe du Sud. Continents : Afrique, Amériques, Asie, Europe, Océanie (et Antarctique).
 *   Codes du fond de carte Natural Earth reconnus aussi (KOS, SDS, PSX, SAH, CYN, SOL), et ceux d'Eurostat à 2 lettres (UK, EL).
 *   Sources : ISO 3166-1 (codes), ONU M49 (régions) ; noms : fond de carte « monde » (Natural Earth, domaine public), sinon ISO 3166
 *   en français (projet iso-codes). Liste fixe, corrigée à la main au besoin.
 *   API : chercher(valeur, genre?) → { iso3, iso2, nom, sousContinent, continent } ou null (code ISO3 ou ISO2, nom français ou
 *   anglais, sans tenir compte des majuscules ni des accents ; genre 'iso3' | 'iso2' | 'nom' pour n'en essayer qu'un) ;
 *   reconnaitre(valeurs) → 'iso3' | 'iso2' | 'nom' | null (au moins 90 pour cent des valeurs distinctes, et 3 au moins) ;
 *   SOUS_CONTINENTS [{ nom, continent }] et CONTINENTS, dans l'ordre d'affichage.
 * Script CLASSIQUE ; expose window.DemoPays.
 */
(function (root) {
  'use strict';
  var SOUS_CONTINENTS = [
    { nom: "Afrique du Nord", continent: "Afrique" },
    { nom: "Afrique de l'Ouest", continent: "Afrique" },
    { nom: "Afrique centrale", continent: "Afrique" },
    { nom: "Afrique de l'Est", continent: "Afrique" },
    { nom: "Afrique australe", continent: "Afrique" },
    { nom: "Amérique du Nord", continent: "Amériques" },
    { nom: "Amérique centrale", continent: "Amériques" },
    { nom: "Caraïbes", continent: "Amériques" },
    { nom: "Amérique du Sud", continent: "Amériques" },
    { nom: "Asie centrale", continent: "Asie" },
    { nom: "Asie de l'Est", continent: "Asie" },
    { nom: "Asie du Sud-Est", continent: "Asie" },
    { nom: "Asie du Sud", continent: "Asie" },
    { nom: "Proche-Orient", continent: "Asie" },
    { nom: "Moyen-Orient", continent: "Asie" },
    { nom: "Caucase", continent: "Asie" },
    { nom: "Europe du Nord", continent: "Europe" },
    { nom: "Europe de l'Ouest", continent: "Europe" },
    { nom: "Europe du Sud", continent: "Europe" },
    { nom: "Europe de l'Est", continent: "Europe" },
    { nom: "Australie et Nouvelle-Zélande", continent: "Océanie" },
    { nom: "Mélanésie", continent: "Océanie" },
    { nom: "Micronésie", continent: "Océanie" },
    { nom: "Polynésie", continent: "Océanie" },
    { nom: "Antarctique", continent: "Antarctique" },
  ];
  var CONTINENTS = ['Afrique', 'Amériques', 'Asie', 'Europe', 'Océanie', 'Antarctique'];
  // [ISO3, ISO2, nom, n° du sous-continent dans SOUS_CONTINENTS]
  var PAYS = [
    ["ABW", "AW", "Aruba", 7], ["AFG", "AF", "Afghanistan", 12], ["AGO", "AO", "Angola", 2], ["AIA", "AI", "Anguilla", 7],
    ["ALA", "AX", "Îles Åland", 16], ["ALB", "AL", "Albanie", 18], ["AND", "AD", "Andorre", 18], ["ARE", "AE", "Émirats arabes unis", 14],
    ["ARG", "AR", "Argentine", 8], ["ARM", "AM", "Arménie", 15], ["ASM", "AS", "Samoa américaines", 23], ["ATA", "AQ", "Antarctique", 24],
    ["ATF", "TF", "Terres australes et antarctiques françaises", 3], ["ATG", "AG", "Antigua-et-Barbuda", 7], ["AUS", "AU", "Australie", 20],
      ["AUT", "AT", "Autriche", 17],
    ["AZE", "AZ", "Azerbaïdjan", 15], ["BDI", "BI", "Burundi", 3], ["BEL", "BE", "Belgique", 17], ["BEN", "BJ", "Bénin", 1],
    ["BES", "BQ", "Bonaire, Saint-Eustache et Saba", 7], ["BFA", "BF", "Burkina Faso", 1], ["BGD", "BD", "Bangladesh", 12], ["BGR", "BG", "Bulgarie", 19],
    ["BHR", "BH", "Bahreïn", 14], ["BHS", "BS", "Bahamas", 7], ["BIH", "BA", "Bosnie-Herzégovine", 18], ["BLM", "BL", "Saint-Barthélemy", 7],
    ["BLR", "BY", "Biélorussie", 19], ["BLZ", "BZ", "Belize", 6], ["BMU", "BM", "Bermudes", 5], ["BOL", "BO", "Bolivie", 8],
    ["BRA", "BR", "Brésil", 8], ["BRB", "BB", "Barbade", 7], ["BRN", "BN", "Brunei", 11], ["BTN", "BT", "Bhoutan", 12],
    ["BVT", "BV", "Île Bouvet", 8], ["BWA", "BW", "Botswana", 4], ["CAF", "CF", "Centrafrique", 2], ["CAN", "CA", "Canada", 5],
    ["CCK", "CC", "Îles Cocos", 20], ["CHE", "CH", "Suisse", 17], ["CHL", "CL", "Chili", 8], ["CHN", "CN", "Chine", 10],
    ["CIV", "CI", "Côte d'Ivoire", 1], ["CMR", "CM", "Cameroun", 2], ["COD", "CD", "RD Congo", 2], ["COG", "CG", "Congo", 2],
    ["COK", "CK", "Îles Cook", 23], ["COL", "CO", "Colombie", 8], ["COM", "KM", "Comores", 3], ["CPV", "CV", "Cap-Vert", 1],
    ["CRI", "CR", "Costa Rica", 6], ["CUB", "CU", "Cuba", 7], ["CUW", "CW", "Curaçao", 7], ["CXR", "CX", "Île Christmas", 20],
    ["CYM", "KY", "Îles Caïmans", 7], ["CYP", "CY", "Chypre", 18], ["CZE", "CZ", "Tchéquie", 19], ["DEU", "DE", "Allemagne", 17],
    ["DJI", "DJ", "Djibouti", 3], ["DMA", "DM", "Dominique", 7], ["DNK", "DK", "Danemark", 16], ["DOM", "DO", "République dominicaine", 7],
    ["DZA", "DZ", "Algérie", 0], ["ECU", "EC", "Équateur", 8], ["EGY", "EG", "Égypte", 0], ["ERI", "ER", "Érythrée", 3],
    ["ESH", "EH", "Sahara occidental", 0], ["ESP", "ES", "Espagne", 18], ["EST", "EE", "Estonie", 16], ["ETH", "ET", "Éthiopie", 3],
    ["FIN", "FI", "Finlande", 16], ["FJI", "FJ", "Fidji", 21], ["FLK", "FK", "îles Malouines", 8], ["FRA", "FR", "France", 17],
    ["FRO", "FO", "Îles Féroé", 16], ["FSM", "FM", "Micronésie", 22], ["GAB", "GA", "Gabon", 2], ["GBR", "GB", "Royaume-Uni", 16],
    ["GEO", "GE", "Géorgie", 15], ["GGY", "GG", "Guernesey", 16], ["GHA", "GH", "Ghana", 1], ["GIB", "GI", "Gibraltar", 18],
    ["GIN", "GN", "Guinée", 1], ["GLP", "GP", "Guadeloupe", 7], ["GMB", "GM", "Gambie", 1], ["GNB", "GW", "Guinée-Bissau", 1],
    ["GNQ", "GQ", "Guinée équatoriale", 2], ["GRC", "GR", "Grèce", 18], ["GRD", "GD", "Grenade", 7], ["GRL", "GL", "Groenland", 5],
    ["GTM", "GT", "Guatemala", 6], ["GUF", "GF", "Guyane française", 8], ["GUM", "GU", "Guam", 22], ["GUY", "GY", "Guyana", 8],
    ["HKG", "HK", "Hong Kong", 10], ["HMD", "HM", "Îles Heard-et-MacDonald", 20], ["HND", "HN", "Honduras", 6], ["HRV", "HR", "Croatie", 18],
    ["HTI", "HT", "Haïti", 7], ["HUN", "HU", "Hongrie", 19], ["IDN", "ID", "Indonésie", 11], ["IMN", "IM", "Île de Man", 16],
    ["IND", "IN", "Inde", 12], ["IOT", "IO", "Territoire britannique de l'océan Indien", 3], ["IRL", "IE", "Irlande", 16], ["IRN", "IR", "Iran", 14],
    ["IRQ", "IQ", "Irak", 14], ["ISL", "IS", "Islande", 16], ["ISR", "IL", "Israël", 13], ["ITA", "IT", "Italie", 18],
    ["JAM", "JM", "Jamaïque", 7], ["JEY", "JE", "Jersey", 16], ["JOR", "JO", "Jordanie", 13], ["JPN", "JP", "Japon", 10],
    ["KAZ", "KZ", "Kazakhstan", 9], ["KEN", "KE", "Kenya", 3], ["KGZ", "KG", "Kirghizistan", 9], ["KHM", "KH", "Cambodge", 11],
    ["KIR", "KI", "Kiribati", 22], ["KNA", "KN", "Saint-Christophe-et-Niévès", 7], ["KOR", "KR", "Corée du Sud", 10], ["KWT", "KW", "Koweït", 14],
    ["LAO", "LA", "Laos", 11], ["LBN", "LB", "Liban", 13], ["LBR", "LR", "Liberia", 1], ["LBY", "LY", "Libye", 0],
    ["LCA", "LC", "Sainte-Lucie", 7], ["LIE", "LI", "Liechtenstein", 17], ["LKA", "LK", "Sri Lanka", 12], ["LSO", "LS", "Lesotho", 4],
    ["LTU", "LT", "Lituanie", 16], ["LUX", "LU", "Luxembourg", 17], ["LVA", "LV", "Lettonie", 16], ["MAC", "MO", "Macao", 10],
    ["MAF", "MF", "Saint-Martin", 7], ["MAR", "MA", "Maroc", 0], ["MCO", "MC", "Monaco", 17], ["MDA", "MD", "Moldavie", 19],
    ["MDG", "MG", "Madagascar", 3], ["MDV", "MV", "Maldives", 12], ["MEX", "MX", "Mexique", 6], ["MHL", "MH", "Îles Marshall", 22],
    ["MKD", "MK", "Macédoine du Nord", 18], ["MLI", "ML", "Mali", 1], ["MLT", "MT", "Malte", 18], ["MMR", "MM", "Birmanie", 11],
    ["MNE", "ME", "Monténégro", 18], ["MNG", "MN", "Mongolie", 10], ["MNP", "MP", "Îles Mariannes du Nord", 22], ["MOZ", "MZ", "Mozambique", 3],
    ["MRT", "MR", "Mauritanie", 1], ["MSR", "MS", "Montserrat", 7], ["MTQ", "MQ", "Martinique", 7], ["MUS", "MU", "Maurice", 3],
    ["MWI", "MW", "Malawi", 3], ["MYS", "MY", "Malaisie", 11], ["MYT", "YT", "Mayotte", 3], ["NAM", "NA", "Namibie", 4],
    ["NCL", "NC", "Nouvelle-Calédonie", 21], ["NER", "NE", "Niger", 1], ["NFK", "NF", "Île Norfolk", 20], ["NGA", "NG", "Nigeria", 1],
    ["NIC", "NI", "Nicaragua", 6], ["NIU", "NU", "Nioue", 23], ["NLD", "NL", "Pays-Bas", 17], ["NOR", "NO", "Norvège", 16],
    ["NPL", "NP", "Népal", 12], ["NRU", "NR", "Nauru", 23], ["NZL", "NZ", "Nouvelle-Zélande", 20], ["OMN", "OM", "Oman", 14],
    ["PAK", "PK", "Pakistan", 12], ["PAN", "PA", "Panama", 6], ["PCN", "PN", "Îles Pitcairn", 23], ["PER", "PE", "Pérou", 8],
    ["PHL", "PH", "Philippines", 11], ["PLW", "PW", "Palaos", 22], ["PNG", "PG", "Papouasie-Nouvelle-Guinée", 21], ["POL", "PL", "Pologne", 19],
    ["PRI", "PR", "Porto Rico", 7], ["PRK", "KP", "Corée du Nord", 10], ["PRT", "PT", "Portugal", 18], ["PRY", "PY", "Paraguay", 8],
    ["PSE", "PS", "Palestine", 13], ["PYF", "PF", "Polynésie française", 23], ["QAT", "QA", "Qatar", 14], ["REU", "RE", "La Réunion", 3],
    ["ROU", "RO", "Roumanie", 19], ["RUS", "RU", "Russie", 19], ["RWA", "RW", "Rwanda", 3], ["SAU", "SA", "Arabie saoudite", 14],
    ["SDN", "SD", "Soudan", 0], ["SEN", "SN", "Sénégal", 1], ["SGP", "SG", "Singapour", 11], ["SGS", "GS", "Géorgie du Sud et les îles Sandwich du Sud", 8],
    ["SHN", "SH", "Sainte-Hélène", 1], ["SJM", "SJ", "Svalbard et Jan Mayen", 16], ["SLB", "SB", "Îles Salomon", 21], ["SLE", "SL", "Sierra Leone", 1],
    ["SLV", "SV", "Salvador", 6], ["SMR", "SM", "Saint-Marin", 18], ["SOM", "SO", "Somalie", 3], ["SPM", "PM", "Saint-Pierre-et-Miquelon", 5],
    ["SRB", "RS", "Serbie", 18], ["SSD", "SS", "Soudan du Sud", 3], ["STP", "ST", "Sao Tomé-et-Principe", 2], ["SUR", "SR", "Suriname", 8],
    ["SVK", "SK", "Slovaquie", 19], ["SVN", "SI", "Slovénie", 18], ["SWE", "SE", "Suède", 16], ["SWZ", "SZ", "Eswatini", 4],
    ["SXM", "SX", "Sint Maarten", 7], ["SYC", "SC", "Seychelles", 3], ["SYR", "SY", "Syrie", 13], ["TCA", "TC", "Îles Turques-et-Caïques", 7],
    ["TCD", "TD", "Tchad", 2], ["TGO", "TG", "Togo", 1], ["THA", "TH", "Thaïlande", 11], ["TJK", "TJ", "Tadjikistan", 9],
    ["TKL", "TK", "Tokelau", 23], ["TKM", "TM", "Turkménistan", 9], ["TLS", "TL", "Timor oriental", 11], ["TON", "TO", "Tonga", 23],
    ["TTO", "TT", "Trinité-et-Tobago", 7], ["TUN", "TN", "Tunisie", 0], ["TUR", "TR", "Turquie", 13], ["TUV", "TV", "Tuvalu", 23],
    ["TWN", "TW", "Taïwan", 10], ["TZA", "TZ", "Tanzanie", 3], ["UGA", "UG", "Ouganda", 3], ["UKR", "UA", "Ukraine", 19],
    ["UMI", "UM", "Îles mineures éloignées des États-Unis", 22], ["URY", "UY", "Uruguay", 8], ["USA", "US", "États-Unis", 5], ["UZB", "UZ", "Ouzbékistan", 9],
    ["VAT", "VA", "Vatican", 18], ["VCT", "VC", "Saint-Vincent-et-les-Grenadines", 7], ["VEN", "VE", "Venezuela", 8],
      ["VGB", "VG", "Îles Vierges britanniques", 7],
    ["VIR", "VI", "Îles Vierges des États-Unis", 7], ["VNM", "VN", "Viêt Nam", 11], ["VUT", "VU", "Vanuatu", 21], ["WLF", "WF", "Wallis et Futuna", 23],
    ["WSM", "WS", "Samoa", 23], ["XKX", "XK", "Kosovo", 18], ["YEM", "YE", "Yémen", 14], ["ZAF", "ZA", "Afrique du Sud", 4],
    ["ZMB", "ZM", "Zambie", 3], ["ZWE", "ZW", "Zimbabwe", 3], ["CYN", "", "Chypre du Nord", 18], ["SOL", "", "Somaliland", 3],
  ];
  var ALIAS = {"KOS": "XKX", "SDS": "SSD", "PSX": "PSE", "SAH": "ESH"};   // codes du fond de carte Natural Earth → code ISO
  var ALIAS2 = {"UK": "GB", "EL": "GR"};   // codes à 2 lettres d'Eurostat (Royaume-Uni, Grèce) → code ISO
  // noms anglais (reconnus aussi)
  var ANGLAIS = {"Afghanistan": "AFG", "Åland Islands": "ALA", "Albania": "ALB", "Algeria": "DZA", "American Samoa": "ASM", "Andorra": "AND",
    "Angola": "AGO", "Anguilla": "AIA", "Antarctica": "ATA", "Antigua and Barbuda": "ATG", "Argentina": "ARG", "Armenia": "ARM", "Aruba": "ABW",
      "Australia": "AUS", "Austria": "AUT", "Azerbaijan": "AZE", "Bahamas": "BHS", "Bahrain": "BHR", "Bangladesh": "BGD", "Barbados": "BRB",
        "Belarus": "BLR", "Belgium": "BEL", "Belize": "BLZ", "Benin": "BEN", "Bermuda": "BMU", "Bhutan": "BTN", "Bolivia": "BOL",
          "Bonaire, Saint Eustatius and Saba": "BES", "Bosnia and Herzegovina": "BIH", "Botswana": "BWA", "Bouvet Island": "BVT", "Brazil": "BRA",
            "British Indian Ocean Territory": "IOT", "British Virgin Islands": "VGB", "Brunei Darussalam": "BRN", "Bulgaria": "BGR",
              "Burkina Faso": "BFA", "Burundi": "BDI", "Cabo Verde": "CPV", "Cambodia": "KHM", "Cameroon": "CMR", "Canada": "CAN",
                "Cayman Islands": "CYM", "Central African Republic": "CAF", "Chad": "TCD", "Chile": "CHL", "China": "CHN", "Christmas Island": "CXR",
                  "Cocos (Keeling) Islands": "CCK", "Colombia": "COL", "Comoros": "COM", "Congo Republic": "COG", "Cook Islands": "COK",
                    "Costa Rica": "CRI", "Côte d'Ivoire": "CIV", "Croatia": "HRV", "Cuba": "CUB", "Curaçao": "CUW", "Cyprus": "CYP",
                      "Czechia": "CZE", "Denmark": "DNK", "Djibouti": "DJI", "Dominica": "DMA", "Dominican Republic": "DOM", "DR Congo": "COD",
                        "Ecuador": "ECU", "Egypt": "EGY", "El Salvador": "SLV", "Equatorial Guinea": "GNQ", "Eritrea": "ERI", "Estonia": "EST", "Eswatini": "SWZ", "Ethiopia": "ETH", "Faroe Islands": "FRO", "Falkland Islands": "FLK", "Fiji": "FJI", "Finland": "FIN", "France": "FRA", "French Guiana": "GUF", "French Polynesia": "PYF", "French Southern Territories": "ATF", "Gabon": "GAB", "Gambia": "GMB", "Georgia": "GEO", "Germany": "DEU", "Ghana": "GHA", "Gibraltar": "GIB", "Greece": "GRC", "Greenland": "GRL", "Grenada": "GRD", "Guadeloupe": "GLP", "Guam": "GUM", "Guatemala": "GTM", "Guernsey": "GGY", "Guinea": "GIN", "Guinea-Bissau": "GNB", "Guyana": "GUY", "Haiti": "HTI", "Heard and McDonald Islands": "HMD", "Honduras": "HND", "Hong Kong": "HKG", "Hungary": "HUN", "Iceland": "ISL", "India": "IND", "Indonesia": "IDN", "Iran": "IRN", "Iraq": "IRQ", "Ireland": "IRL", "Isle of Man": "IMN", "Israel": "ISR", "Italy": "ITA", "Jamaica": "JAM", "Japan": "JPN", "Jersey": "JEY", "Jordan": "JOR", "Kazakhstan": "KAZ", "Kenya": "KEN", "Kiribati": "KIR", "Kosovo": "XKX", "Kuwait": "KWT", "Kyrgyzstan": "KGZ", "Laos": "LAO", "Latvia": "LVA", "Lebanon": "LBN", "Lesotho": "LSO", "Liberia": "LBR", "Libya": "LBY", "Liechtenstein": "LIE", "Lithuania": "LTU", "Luxembourg": "LUX", "Macau": "MAC", "North Macedonia": "MKD", "Madagascar": "MDG", "Malawi": "MWI", "Malaysia": "MYS", "Maldives": "MDV", "Mali": "MLI", "Malta": "MLT", "Marshall Islands": "MHL", "Martinique": "MTQ", "Mauritania": "MRT", "Mauritius": "MUS", "Mayotte": "MYT", "Mexico": "MEX", "Micronesia, Fed. Sts.": "FSM", "Moldova": "MDA", "Monaco": "MCO", "Mongolia": "MNG", "Montenegro": "MNE", "Montserrat": "MSR", "Morocco": "MAR", "Mozambique": "MOZ", "Myanmar": "MMR", "Namibia": "NAM", "Nauru": "NRU", "Nepal": "NPL", "Netherlands": "NLD", "New Caledonia": "NCL", "New Zealand": "NZL", "Nicaragua": "NIC", "Niger": "NER", "Nigeria": "NGA", "Niue": "NIU", "Norfolk Island": "NFK", "North Korea": "PRK", "Northern Mariana Islands": "MNP", "Norway": "NOR", "Oman": "OMN", "Pakistan": "PAK", "Palau": "PLW", "Palestine": "PSE", "Panama": "PAN", "Papua New Guinea": "PNG", "Paraguay": "PRY", "Peru": "PER", "Philippines": "PHL", "Pitcairn": "PCN", "Poland": "POL", "Portugal": "PRT", "Puerto Rico": "PRI", "Qatar": "QAT", "Réunion": "REU", "Romania": "ROU", "Russia": "RUS", "Rwanda": "RWA", "Saint-Martin": "MAF", "Samoa": "WSM", "San Marino": "SMR", "Sao Tome and Principe": "STP", "Saudi Arabia": "SAU", "Senegal": "SEN", "Serbia": "SRB", "Seychelles": "SYC", "Sierra Leone": "SLE", "Singapore": "SGP", "Sint Maarten": "SXM", "Slovakia": "SVK", "Slovenia": "SVN", "Solomon Islands": "SLB", "Somalia": "SOM", "South Africa": "ZAF", "South Georgia and South Sandwich Is.": "SGS", "South Korea": "KOR", "South Sudan": "SSD", "Spain": "ESP", "Sri Lanka": "LKA", "St. Barths": "BLM", "St. Helena": "SHN", "St. Kitts and Nevis": "KNA", "St. Lucia": "LCA", "St. Pierre and Miquelon": "SPM", "St. Vincent and the Grenadines": "VCT", "Sudan": "SDN", "Suriname": "SUR", "Svalbard and Jan Mayen Islands": "SJM", "Sweden": "SWE", "Switzerland": "CHE", "Syria": "SYR", "Taiwan": "TWN", "Tajikistan": "TJK", "Tanzania": "TZA", "Thailand": "THA", "Timor-Leste": "TLS", "Togo": "TGO", "Tokelau": "TKL", "Tonga": "TON", "Trinidad and Tobago": "TTO", "Tunisia": "TUN", "Türkiye": "TUR", "Turkmenistan": "TKM", "Turks and Caicos Islands": "TCA", "Tuvalu": "TUV", "Uganda": "UGA", "Ukraine": "UKR", "United Arab Emirates": "ARE", "United Kingdom": "GBR", "United States": "USA", "United States Minor Outlying Islands": "UMI", "United States Virgin Islands": "VIR", "Uruguay": "URY", "Uzbekistan": "UZB", "Vanuatu": "VUT", "Vatican": "VAT", "Venezuela": "VEN", "Vietnam": "VNM", "Wallis and Futuna Islands": "WLF", "Western Sahara": "ESH", "Yemen": "YEM", "Zambia": "ZMB", "Zimbabwe": "ZWE"};

  var sansAccent = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var parIso3 = {}, parIso2 = {}, parNom = {};
  PAYS.forEach(function (p) {
    var s = SOUS_CONTINENTS[p[3]], e = { iso3: p[0], iso2: p[1], nom: p[2], sousContinent: s.nom, continent: s.continent };
    parIso3[p[0]] = e; if (p[1]) parIso2[p[1]] = e; parNom[sansAccent(p[2])] = e;
  });
  Object.keys(ALIAS).forEach(function (a) { parIso3[a] = parIso3[ALIAS[a]]; });
  Object.keys(ALIAS2).forEach(function (a) { parIso2[a] = parIso2[ALIAS2[a]]; });
  Object.keys(ANGLAIS).forEach(function (n) { var k = sansAccent(n); if (!parNom[k]) parNom[k] = parIso3[ANGLAIS[n]]; });
  var propre = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };

  function chercher(v, genre) {
    if (v == null || v === '') return null;
    var t = String(v).trim(), u = t.toUpperCase();
    if ((!genre || genre === 'iso3') && /^[A-Z]{3}$/.test(u) && propre(parIso3, u)) return parIso3[u];
    if ((!genre || genre === 'iso2') && /^[A-Z]{2}$/.test(u) && propre(parIso2, u)) return parIso2[u];
    if (!genre || genre === 'nom') { var k = sansAccent(t); if (propre(parNom, k)) return parNom[k]; }
    return null;
  }
  // Genre d'une colonne d'après ses valeurs distinctes : codes ISO3, codes ISO2 ou noms de pays ; null si moins de 90 pour cent
  // sont reconnues (ou moins de 3 valeurs).
  function reconnaitre(valeurs) {
    var d = Array.from(new Set(valeurs.filter(function (v) { return v != null && v !== ''; }).map(String)));
    if (d.length < 3) return null;
    var genres = ['iso3', 'iso2', 'nom'];
    for (var i = 0; i < genres.length; i++) {
      var g = genres[i], n = d.filter(function (v) { return chercher(v, g); }).length;
      if (n >= d.length * 0.9) return g;
    }
    return null;
  }
  root.DemoPays = { SOUS_CONTINENTS: SOUS_CONTINENTS, CONTINENTS: CONTINENTS, chercher: chercher, reconnaitre: reconnaitre, nombre: PAYS.length };
})(typeof window !== 'undefined' ? window : globalThis);
