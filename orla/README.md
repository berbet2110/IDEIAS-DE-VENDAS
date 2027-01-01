# Orla

Deixa o Windows 10 e 11 do seu jeito: barra de cima, dock, menu iniciar, volume, widgets e papéis de parede com vidro líquido ajustável.

A Orla só esconde a barra do Windows enquanto está aberta. Ao fechar, ou se ela travar, a barra volta sozinha.

- `npm install` e `npm start`: abre o app. Fora do Windows, usa um sistema simulado.
- `npm test`: regras da dock. `node test/no-windows.js`: ponte com o Windows real.
- `npm run dist`: gera o instalador.
