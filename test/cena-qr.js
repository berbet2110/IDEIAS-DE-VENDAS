// Pendura o QR code do servidor de teste nas quatro paredes da cena da câmera virtual do emulador.
const fs = require('fs'), path = require('path'), QRCode = require('qrcode');
const { Config } = require('../src/config');
const pasta = process.argv[2];
const { token } = new Config(path.join(__dirname, '..', '.demo')).dados;
const cena = path.join(pasta, 'Toren1BD.posters');
console.log('cena original:\n' + (fs.existsSync(cena) ? fs.readFileSync(cena, 'utf8') : 'não existe, há: ' + fs.readdirSync(pasta).join(' ')));
QRCode.toFile(path.join(pasta, 'palma.png'), `http://10.0.2.2:4750/?k=${token}`, { width: 800, margin: 4 }).then(() => {
  // Cada parede leva um cartaz virado para cada lado, porque o emulador só desenha a frente.
  const paredes = [[0, -2], [0, 2], [2, 0], [-2, 0]].flatMap(([x, z]) => (x ? [90, -90] : [0, 180]).map((giro) => [x, z, giro]));
  fs.writeFileSync(cena, paredes.map(([x, z, giro], i) => `poster palma${i}\nsize 1.2 1.2\nposition ${x} 0 ${z}\nrotation 0 ${giro} 0\ndefault palma.png\n`).join('\n'));
});
