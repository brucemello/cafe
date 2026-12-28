# Extração de café

Receitas, despejos e cronômetro, controle do pacote de café, receitas próprias e diário com foto.

Página: https://brucemello.github.io/cafe/

- `index.html`: o app.
- `src/nuvem.js`: login do Google e banco (Firebase). Gera `nuvem.js` com `npx esbuild src/nuvem.js --bundle --minify --format=iife --outfile=nuvem.js` (precisa de `npm i firebase esbuild`). Ao gerar de novo, aumente o `?v=` em `index.html`.
- `firestore.rules`: regras publicadas no console do Firebase. Cada pessoa só acessa os próprios dados.
