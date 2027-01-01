// Gera public/shared/icones.js a partir dos pacotes de ícones (rode só se mudar a lista).
const fs = require('fs'), path = require('path');
const si = require('simple-icons');
const bySlug = {};
for (const k in si) if (si[k] && si[k].slug) bySlug[si[k].slug] = si[k];

// slug: expressão que reconhece o nome do app instalado
const marcas = {
  discord: '^discord', spotify: '^spotify', steam: '^steam$', obsstudio: '^obs( studio)?\\b', valorant: '^valorant',
  twitch: '^twitch', googlechrome: '^google chrome', brave: '^brave', firefoxbrowser: '^(mozilla )?firefox',
  operagx: '^(opera gx|navegador opera gx)', opera: '^(opera|navegador opera)', whatsapp: '^whatsapp', telegram: '^telegram',
  epicgames: '^epic games', riotgames: '^riot client', roblox: '^roblox', ubisoft: '^ubisoft', ea: '^ea( app)?$',
  counterstrike: '^counter-strike', leagueoflegends: '^league of legends', nvidia: '^nvidia|^geforce',
  vlcmediaplayer: '^vlc', notion: '^notion', figma: '^figma', youtubemusic: '^youtube music', youtube: '^youtube',
  tiktok: '^tiktok', netflix: '^netflix', fortnite: '^fortnite', rockstargames: '^rockstar', gogdotcom: '^gog',
  battledotnet: '^battle\\.net', blender: '^blender', davinciresolve: '^davinci', deezer: '^deezer', tidal: '^tidal', zoom: '^zoom',
};
const ph = {
  volume: 'speaker-high', mudo: 'speaker-slash', mic: 'microphone', micmudo: 'microphone-slash', play: 'play-pause',
  proxima: 'skip-forward', anterior: 'skip-back', clipe: 'film-strip', print: 'camera', desktop: 'desktop', bloquear: 'lock-simple',
  tarefas: 'pulse', casa: 'house', jogo: 'game-controller', busca: 'magnifying-glass', mais: 'plus', check: 'check',
  fechar: 'x', celular: 'device-mobile', lixo: 'trash', sol: 'sun', lua: 'moon', janela: 'app-window', auto: 'arrows-clockwise', tela: 'corners-out',
  apps: 'squares-four', ajustes: 'gear-six', desligar: 'power', reiniciar: 'arrow-clockwise', suspender: 'moon-stars', rede: 'sliders-horizontal', pasta: 'folder', gota: 'drop', estilos: 'magic-wand', papel: 'image', widgets: 'layout', dock: 'dots-three-outline', windows: 'windows-logo', relogio: 'clock', calendario: 'calendar-blank', notas: 'note', wifi: 'wifi-high', semrede: 'wifi-slash', cabo: 'network', raio: 'lightning', topo: 'browser',
};
const ui = {};
// Sinais finos ficam melhores em negrito; na versão cheia viram caixinhas.
const negrito = new Set(['mais', 'check', 'fechar', 'busca', 'tela', 'tarefas']);
for (const [k, n] of Object.entries(ph)) {
  const peso = negrito.has(k) ? 'bold' : 'fill';
  const svg = fs.readFileSync(path.join(__dirname, `../node_modules/@phosphor-icons/core/assets/${peso}/${n}-${peso}.svg`), 'utf8');
  ui[k] = [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join(' ');
}
const brands = {};
for (const [slug, re] of Object.entries(marcas)) brands[slug] = { cor: '#' + bySlug[slug].hex, d: bySlug[slug].path, re };
for (const destino of ['../public/shared/icones.js', '../orla/telas/icones.js']) fs.writeFileSync(path.join(__dirname, destino),
  `// Arquivo gerado por scripts/gerar-icones.js. Ícones: Phosphor (MIT) e Simple Icons (CC0).\nexport const UI = ${JSON.stringify(ui)};\nexport const MARCAS = ${JSON.stringify(brands)};\n`);
