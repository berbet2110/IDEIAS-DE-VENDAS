// Regras puras da Orla: configuração e montagem da dock. Sem Electron, para poder testar.
const PADRAO = {
  ligada: true, tema: 'escuro', cor: '#3f8f9b', icones: 'original', fonte: 'moderna',
  material: 'vidro', transparencia: 0.78, desfoque: 10, lente: 0.75, brilho: 0.7, tinta: 0.08,
  tamanho: 52, zoom: 1.5, cantos: 0.7, espaco: 8, forma: 'solta', marcador: 'ponto', esconder: true, rapidos: true, relogio: true, relogioFormato: '24',
  topo: true, topoEsconder: false, topoMenus: true, topoData: true, topoSegundos: false, topoPct: true, topoIcone: 'neutro',
  volume: true, volumeLugar: 'topo', menuColunas: 6, menuNomes: true,
  mesaLimpa: false, temaWindows: false, fixos: null, notas: '',
  widgets: { relogio: { on: false }, calendario: { on: false }, sistema: { on: false }, notas: { on: false } },
};
const LIMITES = { transparencia: [0, 1], desfoque: [0, 40], lente: [0, 1], brilho: [0, 1], tinta: [0, 0.6], tamanho: [36, 72], zoom: [1, 2], cantos: [0, 1], espaco: [2, 20], menuColunas: [4, 8] };
const OPCOES = { tema: ['escuro', 'claro'], icones: ['original', 'colorido', 'mono'], fonte: ['moderna', 'windows', 'mono'], material: ['vidro', 'solido'], forma: ['solta', 'colada'], marcador: ['ponto', 'traco', 'nenhum'], relogioFormato: ['24', '12'], topoIcone: ['neutro', 'cor'], volumeLugar: ['topo', 'centro', 'baixo'] };

function limparConfig(c) {
  c = c && typeof c === 'object' ? c : {};
  const r = {};
  for (const [k, d] of Object.entries(PADRAO)) {
    const v = c[k];
    if (LIMITES[k]) r[k] = Number.isFinite(v) ? Math.min(LIMITES[k][1], Math.max(LIMITES[k][0], v)) : d;
    else if (OPCOES[k]) r[k] = OPCOES[k].includes(v) ? v : d;
    else if (typeof d === 'boolean') r[k] = typeof v === 'boolean' ? v : d;
  }
  r.cor = /^#[0-9a-f]{6}$/i.test(c.cor) ? c.cor : PADRAO.cor;
  r.notas = typeof c.notas === 'string' ? c.notas.slice(0, 5000) : '';
  r.fixos = Array.isArray(c.fixos) ? [...new Set(c.fixos.filter((x) => typeof x === 'string' && x.length < 500))].slice(0, 40) : null;
  r.widgets = {};
  for (const n of Object.keys(PADRAO.widgets)) {
    const w = c.widgets?.[n] || {};
    r.widgets[n] = { on: !!w.on, ...(Number.isFinite(w.x) && Number.isFinite(w.y) ? { x: Math.round(w.x), y: Math.round(w.y) } : {}) };
  }
  return r;
}

const base = (p) => (p || '').split(/[\\/]/).pop().toLowerCase();
// Programas que só abrem outros: o nome do arquivo não identifica o app.
const LANCADORES = new Set(['', 'update.exe', 'explorer.exe', 'cmd.exe', 'powershell.exe', 'rundll32.exe', 'msiexec.exe', 'mmc.exe', 'applicationframehost.exe', 'javaw.exe', 'chrome_proxy.exe']);

function acharApp(j, apps) {
  const aumid = (j.aumid || '').toLowerCase(), exe = (j.exe || '').toLowerCase(), nome = base(j.exe);
  if (nome === 'explorer.exe') return apps.find((a) => a.id.toLowerCase() === 'microsoft.windows.explorer');
  return (aumid && apps.find((a) => a.id.toLowerCase() === aumid))
    || (exe && apps.find((a) => (a.exe || '').toLowerCase() === exe))
    || (!LANCADORES.has(nome) && apps.find((a) => base(a.exe) === nome || (/\.exe$/i.test(a.id) && base(a.id) === nome)))
    || undefined;
}

// Junta os apps fixados com as janelas abertas, na ordem em que aparecem.
function montarDock(fixos, apps, janelas, ativa) {
  const itens = [], porChave = new Map();
  const por = (chave, dados) => { const i = { chave, janelas: [], fixo: false, ativa: false, ...dados }; itens.push(i); porChave.set(chave, i); return i; };
  for (const id of fixos || []) { const a = apps.find((x) => x.id === id); if (a) por(a.id, { id: a.id, nome: a.nome, icone: a.icone, fixo: true }); }
  // Ordena pela identidade da janela para os ícones não trocarem de lugar ao mudar o foco.
  for (const j of [...janelas].sort((a, b) => a.h - b.h)) {
    const a = acharApp(j, apps), chave = a ? a.id : 'exe:' + (j.exe || j.h).toString().toLowerCase();
    const i = porChave.get(chave) || por(chave, a ? { id: a.id, nome: a.nome, icone: a.icone } : { nome: base(j.exe).replace(/\.exe$/, '') || j.titulo, icone: null, exe: j.exe });
    i.janelas.push({ h: j.h, titulo: j.titulo });
    if (j.h === ativa) i.ativa = true;
  }
  return itens;
}

// O que um clique faz: abre, traz para frente, passa para a próxima janela ou minimiza.
function acaoDoClique(item, ativa) {
  if (!item.janelas.length) return { t: 'abrir', id: item.id };
  const i = item.janelas.findIndex((j) => j.h === ativa);
  if (i < 0) return { t: 'focar', h: item.janelas.at(-1).h };
  if (item.janelas.length === 1) return { t: 'minimizar', h: ativa };
  return { t: 'focar', h: item.janelas[(i + 1) % item.janelas.length].h };
}

const COMUNS = [/^(explorador de arquivos|file explorer)$/i, /^google chrome$/i, /^microsoft edge$/i, /^(mozilla )?firefox$/i, /^brave$/i, /^opera/i, /^discord$/i, /^whatsapp/i, /^spotify$/i, /^steam$/i, /^valorant$/i, /^obs studio/i, /^(configurações|settings)$/i];
const sugerirFixos = (apps) => COMUNS.map((re) => apps.find((a) => re.test(a.nome))?.id).filter(Boolean).slice(0, 10);

const cobre = (r, d) => r.x < d.x + d.width && r.x + r.width > d.x && r.y < d.y + d.height && r.y + r.height > d.y;
const cobreTudo = (r, t) => r.x <= t.x + 1 && r.y <= t.y + 1 && r.x + r.width >= t.x + t.width - 1 && r.y + r.height >= t.y + t.height - 1;
// Jogos e vídeos em tela cheia sempre escondem a dock. Janela maximizada não conta como tela cheia.
function deveEsconder({ foco, tela, dock, esconder }) {
  if (!foco) return false;
  // cheia: há um jogo em tela cheia, mesmo que o foco esteja em outro monitor.
  if (foco.cheia) return 'total';
  // atras: há uma janela maximizada na tela, mesmo que o foco esteja em outra.
  if (foco.mesa) return esconder && foco.atras ? 'auto' : false;
  if (!foco.maximizada && cobreTudo(foco.ret, tela)) return 'total';
  return esconder && (foco.atras || cobre(foco.ret, dock)) ? 'auto' : false;
}
module.exports = { limparConfig, montarDock, acharApp, acaoDoClique, sugerirFixos, deveEsconder };
