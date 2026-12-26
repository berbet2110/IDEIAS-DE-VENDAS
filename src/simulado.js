// Finge ser o Windows. Serve para testes e para ver as telas em qualquer sistema.
const { EventEmitter } = require('events');
const nomes = ['Bloco de Notas', 'Brave', 'Calculadora', 'Counter-Strike 2', 'Discord', 'Epic Games Launcher', 'Explorador de Arquivos', 'Google Chrome', 'League of Legends', 'Notion', 'OBS Studio', 'Opera GX', 'Paint', 'Riot Client', 'Roblox Player', 'Spotify', 'Steam', 'Telegram Desktop', 'Twitch Studio', 'VALORANT', 'VLC media player', 'WhatsApp'];
class Simulado extends EventEmitter {
  constructor() { super(); this.pastaIcones = '/nao-existe'; this.v = { volume: 0.62, mudo: false, micMudo: false }; this.feitos = []; }
  iniciar() { this.emit('vivo', this.v); }
  parar() {}
  volume(volume) { this.v.volume = volume; this.emit('vivo', this.v); }
  controle(c) {
    this.feitos.push(c);
    if (c === 'mudo') this.v.mudo = !this.v.mudo;
    if (c === 'mic') this.v.micMudo = !this.v.micMudo;
    this.emit('vivo', this.v);
  }
  async abrir(ref) { this.feitos.push('abrir ' + ref); }
  async janelas() { return [{ processo: 'chrome', titulo: 'YouTube - Google Chrome' }, { processo: 'photoshop', titulo: 'capa.psd' }]; }
  async apps() { return nomes.map((nome) => ({ ref: 'demo.' + nome, nome, icone: 'ui:janela' })); }
}
module.exports = { Simulado };
