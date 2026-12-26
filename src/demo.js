// npm run demo: abre as telas no navegador sem precisar do Windows.
const path = require('path');
const { Config } = require('./config');
const { Simulado } = require('./simulado');
const { criarServidor } = require('./servidor');
criarServidor({ config: new Config(path.join(__dirname, '..', '.demo')), plataforma: new Simulado() }).then((s) => console.log(s.urlPc));
