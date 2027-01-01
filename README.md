# Palma

O deck do seu PC na palma da mão. Você escolhe os apps no computador e eles viram botões no celular. O deck muda sozinho conforme o jogo ou programa aberto.

## Baixar

| Aparelho | Link |
|---|---|
| **PC (Windows)** | [Palma-Instalador.exe](https://github.com/berbet2110/IDEIAS-DE-VENDAS/releases/latest/download/Palma-Instalador.exe) |
| **Android** | [Palma.apk](https://github.com/berbet2110/IDEIAS-DE-VENDAS/releases/latest/download/Palma.apk) |
| **iPhone** | Não precisa baixar: leia o QR code do PC com a câmera e abra no Safari |

Prefere não instalar no PC? Use a [versão portátil](https://github.com/berbet2110/IDEIAS-DE-VENDAS/releases/latest/download/Palma-Portatil.exe).

## Orla: personalização do Windows

Barra de cima, dock, menu iniciar, volume, widgets e papéis de parede com vidro líquido ajustável. Baixe o [Orla-Instalador.exe](https://github.com/berbet2110/IDEIAS-DE-VENDAS/releases/download/orla-v0.2.0/Orla-Instalador.exe) ou veja a [pasta do projeto](orla).

## Usar o Palma

1. No PC, abra o `Palma-Instalador.exe`.
2. Clique em **Conectar celular** e aponte a câmera para o QR code. Os dois precisam estar no mesmo Wi-Fi.
   No Android, você também pode instalar o `Palma.apk`: ele abre em tela cheia e não deixa a tela apagar.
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
