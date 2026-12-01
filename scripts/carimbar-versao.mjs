// Marca de versão nos endereços dos arquivos do site.
//
// Por quê: o GitHub Pages manda o navegador guardar cada arquivo por 10 minutos.
// Logo depois de uma publicação, alguém poderia receber uma página NOVA junto com
// um código VELHO (ou o contrário) — e aí nada funciona. Com "?v=<versão>" em todos
// os endereços, cada publicação usa endereços novos, e o navegador baixa tudo junto.
//
// Uso (antes de publicar):   npm run versao
// Muda só a marca "?v=..." nos imports de js/*.js e nos src/href de *.html.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Troca (ou acrescenta) "?v=..." nos endereços de arquivos locais:
// - JS:   from './x.js'   |   import('./x.js')      (só caminhos que começam com ./ ou ../)
// - HTML: src="js/x.js"   |   href="css/x.css"
export function carimbar(texto, versao) {
  const marca = `?v=${versao}`;
  return texto
    .replace(/((?:from\s+|import\(\s*)(['"]))(\.{1,2}\/[^'"?]+\.js)(?:\?v=[^'"]*)?\2/g,
      (_, antes, aspas, caminho) => `${antes}${caminho}${marca}${aspas}`)
    .replace(/((?:src|href)=")((?:js|css)\/[^"?]+\.(?:js|css))(?:\?v=[^"]*)?"/g,
      (_, antes, caminho) => `${antes}${caminho}${marca}"`);
}

// Versão = data e hora da publicação, ex.: 202612011530
function novaVersao() {
  return new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
}

// Só roda quando chamado pelo terminal (não quando os testes importam este arquivo).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const raiz = join(fileURLToPath(import.meta.url), '..', '..');
  const versao = process.argv[2] ?? novaVersao();
  const arquivos = [
    ...readdirSync(raiz).filter((f) => f.endsWith('.html')).map((f) => join(raiz, f)),
    ...readdirSync(join(raiz, 'js')).filter((f) => f.endsWith('.js')).map((f) => join(raiz, 'js', f)),
  ];
  let mudados = 0;
  for (const arquivo of arquivos) {
    const antes = readFileSync(arquivo, 'utf8');
    const depois = carimbar(antes, versao);
    if (depois !== antes) {
      writeFileSync(arquivo, depois);
      mudados++;
    }
  }
  console.log(`Versão ${versao}: ${mudados} arquivo(s) atualizado(s).`);
}
