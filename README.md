# Extração de café

Receitas, despejos e cronômetro, controle do pacote de café, receitas próprias e diário com foto.

Página: https://brucemello.github.io/cafe/

- `index.html`: o app.
- `src/nuvem.js`: login do Google e banco (Firebase). Gera `nuvem.js` com `npx esbuild src/nuvem.js --bundle --minify --format=iife --outfile=nuvem.js` (precisa de `npm i firebase esbuild`). Ao gerar de novo, aumente o `?v=` em `index.html`.
- `firestore.rules`: regras para publicar no console do Firebase, trocando `SEU_EMAIL_AQUI` pelo e-mail de quem administra (só no console, não aqui). Cada pessoa só acessa os próprios dados.
- Aba Admin (`#painel`): pessoas, uso, suspensão e opiniões, só para o e-mail que está nas regras.
- `privacidade.html` e `termos.html`: textos legais. Mudou o que o app guarda, muda a política.
