# Café na Medida

Do grão à xícara, sem erro.

Receitas, despejos e cronômetro, controle do pacote de café, receitas próprias e diário com foto.

Página: https://brucemello.github.io/cafe/

- `index.html`: o app.
- `src/nuvem.js`: login do Google e banco (Firebase). Gera `nuvem.js` com `npx esbuild src/nuvem.js --bundle --minify --format=iife --outfile=nuvem.js` (precisa de `npm i firebase esbuild`). Ao gerar de novo, aumente o `?v=` em `index.html`.
- `firestore.rules`: regras para publicar no console do Firebase, trocando `SEU_EMAIL_AQUI` pelo e-mail de quem administra (só no console, não aqui). Cada pessoa só acessa os próprios dados.
- Prazo de uso: cada conta tem 7 dias (coleção `acessos`); quem administra amplia ou encerra na aba Admin. O número 7 está em `src/nuvem.js`, em `firestore.rules` e nos textos.
- Segurança: `index.html` tem uma política (CSP) que só deixa rodar o script com o código conferido. Mudou o script, rode `node src/lacre.mjs`, ou o app não abre. Bibliotecas com versão travada em `src/package-lock.json`: use `npm ci --ignore-scripts`.
- `extras/avisos.gs`: Apps Script opcional que avisa por e-mail quando alguém termina o teste ou pede mais tempo.
- Aba Admin (`#painel`): pessoas, uso, suspensão e opiniões, só para o e-mail que está nas regras.
- `privacidade.html` e `termos.html`: textos legais. Mudou o que o app guarda, muda a política.
- `como-usar.mp4` e `como-usar.jpg`: vídeo da ajuda (botão ? no alto) e a capa dele.
