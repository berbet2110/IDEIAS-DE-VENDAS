// Pendura o QR code do servidor de teste nas quatro paredes da cena da câmera virtual do emulador.
const fs = require('fs'), path = require('path'), QRCode = require('qrcode');
const { Config } = require('../src/config');
const pasta = process.argv[2];
const { token } = new Config(path.join(__dirname, '..', '.demo')).dados;
const cena = path.join(pasta, 'Toren1BD.posters');
console.log('cena original:\n' + (fs.existsSync(cena) ? fs.readFileSync(cena, 'utf8') : 'não existe, há: ' + fs.readdirSync(pasta).join(' ')));
QRCode.toFile(path.join(pasta, 'palma.png'), `http://10.0.2.2:4750/?k=${token}`, { width: 800, margin: 4 }).then(() => {
  fs.writeFileSync(cena, [[0, -1.5, 0], [0, 1.5, 180], [1.5, 0, -90], [-1.5, 0, 90]]
    .map(([x, z, giro], i) => `poster palma${i}\nsize 1 1\nposition ${x} 0 ${z}\nrotation 0 ${giro} 0\ndefault palma.png\n`).join('\n'));
});
