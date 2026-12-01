import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carimbar } from '../scripts/carimbar-versao.mjs';

test('carimbar põe a versão nos imports relativos do JS', () => assert.equal(
  carimbar("import { a } from './api.js';\nimport x from \"../js/b.js\";\nimport { c } from 'https://esm.sh/x@2';\nconst m = await import('./config.js');", 'V1'),
  "import { a } from './api.js?v=V1';\nimport x from \"../js/b.js?v=V1\";\nimport { c } from 'https://esm.sh/x@2';\nconst m = await import('./config.js?v=V1');"));

test('carimbar troca uma versão antiga em vez de acumular', () =>
  assert.equal(carimbar("import { a } from './api.js?v=V1';", 'V2'), "import { a } from './api.js?v=V2';"));

test('carimbar põe a versão nos arquivos locais do HTML', () => assert.equal(
  carimbar('<link rel="stylesheet" href="css/style.css">\n<script type="module" src="js/lista.js?v=V1"></script>\n<a href="catalogo.html">x</a>\n<img src="img/tmdb-logo.svg">', 'V2'),
  '<link rel="stylesheet" href="css/style.css?v=V2">\n<script type="module" src="js/lista.js?v=V2"></script>\n<a href="catalogo.html">x</a>\n<img src="img/tmdb-logo.svg">'));
