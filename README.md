# Palma

O deck do seu PC na palma da mão. Você escolhe os apps no computador e eles viram botões no celular. O deck muda sozinho conforme o jogo ou programa aberto.

## Usar

1. Baixe o `Palma-Windows` em **Actions → Windows → última execução → Artifacts** e abra o `Palma-Instalador.exe`.
2. Clique em **Conectar celular** e aponte a câmera para o QR code. Os dois precisam estar no mesmo Wi-Fi.
   No Android, você também pode instalar o `Palma.apk` (**Actions → Android → Artifacts → Palma-Android**): ele abre em tela cheia e não deixa a tela apagar.
3. Clique nos apps da lista para colocar no celular. Arraste para trocar de lugar.

## Desenvolver

- `npm install` e `npm start`: abre o app no Windows.
- `npm run demo`: abre as telas no navegador, com um Windows de mentira.
- `npm test`: testes do servidor. `node test/no-windows.js`: testes no Windows real.
- `npm run dist`: gera o instalador.

| Pasta | O que é |
|---|---|
| `src/servidor.js` | Conversa com o celular e com a janela do PC |
| `src/windows.js`, `src/win/` | Volume, microfone, teclas, apps e ícones do Windows |
| `public/pc`, `public/celular` | As duas telas |
| `android` | O aplicativo Android |
| `public/shared` | O deck, igual nas duas telas |

O celular só aperta botões criados no PC: ele não consegue mandar abrir outra coisa. O endereço do QR code tem uma chave secreta, então não compartilhe.
