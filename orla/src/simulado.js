// Finge ser o Windows, para ver as telas em qualquer sistema.
const { EventEmitter } = require('events');
const nomes = ['Bloco de Notas', 'Brave', 'Calculadora', 'Configurações', 'Counter-Strike 2', 'Discord', 'Epic Games Launcher', 'Explorador de Arquivos', 'Google Chrome', 'League of Legends', 'Notion', 'OBS Studio', 'Opera GX', 'Paint', 'Riot Client', 'Roblox Player', 'Spotify', 'Steam', 'Telegram Desktop', 'Twitch Studio', 'VALORANT', 'VLC media player', 'WhatsApp'];
class Simulado extends EventEmitter {
  constructor() { super(); this.v = { volume: 0.62, mudo: false }; this.j = ['Discord', 'Google Chrome', 'Spotify', 'Notion'].map((n, i) => ({ h: i + 1, exe: '', aumid: 'demo.' + n, titulo: n })); }
  iniciar() { setTimeout(() => { this.papel(require('path').join(__dirname, '..', 'telas', 'papeis', (process.env.PAPEL || 'mare') + '.jpg')); this.emit('aparelho', { bateria: 82, carregando: false, rede: 'wifi' }); this.emit('volume', { ...this.v }); this.emit('janelas', this.j); this.focar(2); }, 50); }
  async parar() {}
  mesa() {} tema() {} fundo() {} async temaAtual() { return 'claro'; }
  papel(a) { this.p = a; this.emit('papel', a); }
  arquivoPapel(n) { return n; }
  maximizar() {} atalho() {} lado() {} verMesa() {} lugar() {} conferir() {}
  barra() {} painel() {} energia() {}
  focar(h) { this.emit('foco', { h, ret: { x: 0, y: 0, width: 10, height: 10 }, maximizada: false, mesa: false }); }
  minimizar() { this.focar(0); }
  fechar(h) { this.j = this.j.filter((x) => x.h !== h); this.emit('janelas', this.j); }
  volume(volume) { this.v = { volume, mudo: false }; this.emit('volume', { ...this.v }); }
  mudo() { this.v.mudo = !this.v.mudo; this.emit('volume', { ...this.v }); }
  async abrir(id) { const h = Date.now(); this.j = [...this.j, { h, exe: '', aumid: id, titulo: id }]; this.emit('janelas', this.j); this.focar(h); }
  appsGuardados() { return []; }
  async apps() { return nomes.map((nome) => ({ id: 'demo.' + nome, nome, exe: '', icone: null })); }
}
module.exports = { Simulado };
