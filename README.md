# CineStream

Catálogo de filmes disponíveis agora em streaming por assinatura no Brasil, usando a API do TMDB.
Feito com HTML, CSS e JavaScript puro — sem frameworks e sem etapa de build.

## Como rodar

1. Crie uma conta em https://www.themoviedb.org e vá em **Configurações → API**.
   Copie a **Chave da API** (API Key v3).
2. Copie `js/config.example.js` para `js/config.js` e cole sua chave no lugar de `COLE_SUA_CHAVE_AQUI`.
   O arquivo `js/config.js` está no `.gitignore` e não vai para o Git.
3. No VS Code, instale a extensão **Live Server**, clique com o botão direito em `index.html`
   e escolha **Open with Live Server**. (Abrir o arquivo com dois cliques não funciona, porque
   o navegador bloqueia `import`/`export` em arquivos locais.)

## Testes

As funções que não dependem da página (montar URLs, ler filtros da URL, formatar textos)
têm testes automáticos, usando o test runner que já vem com o Node:

```
npm test
```

## Créditos

Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB.
Dados de streaming fornecidos por JustWatch.
