// eslint.config.mjs — règles « prudentes » : attraper de vrais bugs (variables inutilisées, fautes de frappe, code mort), sans imposer de style.
import js from '@eslint/js';
import globals from 'globals';

export default [
  // src/parts/ : fragments de la bibliothèque, pas des scripts autonomes → le lint porte sur src/stats-kit.js assemblé.
  { ignores: ['**/node_modules/**', 'demo/lib/**', 'src/parts/**'] },
  js.configs.recommended,
  {
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-empty': ['warn', { allowEmptyCatch: true }],
      'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true, skipComments: true, skipRegExps: true }],
      // Lignes de 160 caractères au plus ; une longue chaîne (message, gabarit HTML) peut dépasser : la couper changerait le code.
      'max-len': ['warn', { code: 160, ignoreStrings: true, ignoreTemplateLiterals: true, ignoreRegExpLiterals: true, ignoreUrls: true }],
    },
  },
  // La bibliothèque : script CLASSIQUE (navigateur, ou require() sous Node pour les tests).
  {
    files: ['src/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: { ...globals.browser, module: 'readonly' } },
  },
  // La démonstration : scripts classiques du navigateur, dépendances déclarées en /* global */.
  {
    files: ['demo/js/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'script', globals: { ...globals.browser } },
  },
  // Outils et serveurs d'exemple (Node).
  {
    files: ['scripts/**/*.js', 'exemples/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: { ...globals.node } },
  },
  // Tests (Node) : les rappels page.evaluate(() => …) s'exécutent DANS le navigateur → no-undef coupé.
  {
    files: ['tests/**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs', globals: { ...globals.node, ...globals.browser } },
    rules: { 'no-undef': 'off' },
  },
];
