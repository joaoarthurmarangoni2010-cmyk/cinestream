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

test('todos os arquivos do site estão com a marca de versão', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const raiz = new URL('../', import.meta.url);
  const semMarca = [];
  const html = readdirSync(raiz).filter((f) => f.endsWith('.html'));
  const js = readdirSync(new URL('js/', raiz)).filter((f) => f.endsWith('.js')).map((f) => `js/${f}`);
  for (const arquivo of [...html, ...js]) {
    const texto = readFileSync(new URL(arquivo, raiz), 'utf8');
    if (carimbar(texto, 'TESTE') !== carimbar(carimbar(texto, 'X'), 'TESTE')) semMarca.push(arquivo);
    // um endereço sem "?v=" muda ao ser carimbado; um com marca só troca a versão
    const semVersao = texto.match(/(?:from\s+|import\(\s*)['"]\.{1,2}\/[^'"?]+\.js['"]|(?:src|href)="(?:js|css)\/[^"?]+\.(?:js|css)"/g);
    if (semVersao) semMarca.push(`${arquivo}: ${semVersao.join(', ')}`);
  }
  assert.deepStrictEqual(semMarca, [], 'rode "npm run versao"');
});
