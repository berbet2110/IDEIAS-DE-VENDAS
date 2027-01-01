import { $, el, ui, iconeApp, tema, vidro, redesenhar } from './comum.js';
const CORES = ['#3f8f9b', '#3b82d6', '#5865f2', '#9a54c9', '#d9588f', '#d9484d', '#e08a2e', '#d9b437', '#3f9e63', '#5d6b72'];
// Cada estilo muda só a aparência: apps fixados, widgets e notas ficam como estão.
const ESTILOS = {
  'Vidro líquido': { material: 'vidro', tema: 'escuro', transparencia: .78, desfoque: 10, lente: .75, brilho: .7, tinta: .08, cantos: .7, forma: 'solta', icones: 'original', marcador: 'ponto', espaco: 8 },
  'Vidro fosco': { material: 'vidro', tema: 'claro', transparencia: .5, desfoque: 30, lente: .3, brilho: .5, tinta: .06, cantos: .55, forma: 'solta', icones: 'original', marcador: 'ponto', espaco: 8 },
  'Cristal': { material: 'vidro', tema: 'escuro', transparencia: .96, desfoque: 2, lente: 1, brilho: 1, tinta: 0, cantos: 1, forma: 'solta', icones: 'mono', marcador: 'nenhum', espaco: 12 },
  'Noite': { material: 'solido', tema: 'escuro', cantos: .4, forma: 'solta', icones: 'colorido', marcador: 'traco', espaco: 8 },
  'Papel': { material: 'solido', tema: 'claro', cantos: .5, forma: 'solta', icones: 'colorido', marcador: 'ponto', espaco: 10 },
  'Barra inteira': { material: 'vidro', tema: 'escuro', transparencia: .55, desfoque: 24, lente: .1, brilho: .3, tinta: .15, cantos: .3, forma: 'colada', icones: 'original', marcador: 'traco', espaco: 6 },
};
const ABAS = [['estilos', 'Estilos', 'estilos'], ['vidro', 'Vidro e cores', 'gota'], ['dock', 'Dock', 'dock'], ['topo', 'Barra de cima', 'topo'], ['menu', 'Menu e volume', 'apps'], ['papel', 'Papel de parede', 'papel'], ['widgets', 'Widgets', 'widgets'], ['windows', 'Windows', 'windows']];
let e, aba = 'estilos', antes = '', arrastando = false, c;
let papel;
const mudar = (m) => { e.config = { ...e.config, ...m }; c = e.config; previa(); orla.mandar('config', m); };

const chave = (titulo, dica, on, f) => el('button', { class: 'linha', role: 'switch', 'aria-checked': String(on), onclick: f }, el('span', {}, el('b', {}, titulo), dica && el('small', {}, dica)), el('span', { class: 'chave' }));
const liga = (titulo, dica, campo) => chave(titulo, dica, c[campo], () => mudar({ [campo]: !c[campo] }));
const pct = (v) => Math.round(v * 100) + '%', px = (v) => v + ' px';
function faixa(titulo, campo, min, max, passo, texto) {
  const o = el('output', {}, texto(c[campo]));
  return el('label', {}, el('h2', {}, titulo, o), el('input', { type: 'range', min, max, step: passo, value: c[campo], style: { '--v': c[campo], '--a': min, '--z': max },
    oninput: (ev) => { arrastando = true; const v = Number(ev.target.value); o.textContent = texto(v); ev.target.style.setProperty('--v', v); mudar({ [campo]: v }); }, onchange: () => { arrastando = false; } }));
}
const opcoes = (titulo, campo, lista) => el('div', {}, el('h2', {}, titulo), el('div', { class: 'par' }, ...lista.map(([k, n]) => el('button', { 'aria-pressed': String(c[campo] === k), onclick: () => mudar({ [campo]: k }) }, n))));
const titulo = (t, d) => [el('h1', {}, t), el('p', {}, d)];

function amostra() {
  const l = ['discord', 'spotify', 'chrome', 'steam', 'whatsapp', 'edge', 'explor'].map((n) => e.apps.find((a) => a.nome.toLowerCase().includes(n))).filter(Boolean);
  return l.length > 2 ? l : [{ nome: 'Discord' }, { nome: 'Spotify' }, { nome: 'Steam' }, { nome: 'Twitch' }];
}
// Painel de vidro dentro da prévia: usa o papel de parede da própria prévia como fundo.
function mini(classe, cfg, dono, ...filhos) {
  const p = el('div', { class: 'mini ' + classe }, ...filhos); tema(cfg, p);
  vidro(p, () => { const r = dono.getBoundingClientRect(), k = Math.max(r.width / e.tela.width, r.height / e.tela.height), w = e.tela.width * k, h = e.tela.height * k; return { cfg, x: -r.left + (w - r.width) / 2, y: -r.top + (h - r.height) / 2, w, h }; });
  return p;
}
const vidrar = redesenhar;
function previa() {
  const p = $('previa'); if (!e.tela) return;
  tema(c); document.body.classList.toggle('desligada', !c.ligada);
  p.style.backgroundImage = papel ? `url("${papel}")` : '';
  const d = mini(`mdock ${c.forma === 'colada' ? 'colada' : ''} m-${c.marcador}`, c, p, ...amostra().slice(0, 6).map((a, i) => el('span', { class: i % 2 ? '' : 'on' }, iconeApp(a, c.icones))));
  d.style.setProperty('--t', c.tamanho * .86 + 'px'); d.style.setProperty('--esp', c.espaco + 'px');
  const h = new Date();
  p.classList.toggle('comtopo', c.topo);
  p.replaceChildren(...(c.topo ? [mini('mtopo', { ...c, lente: 0, brilho: c.brilho * .12 }, p, el('b', {}, 'Discord'), ...['Editar', 'Ir', 'Janela'].map((x) => el('i', {}, x)), el('span'), ui('wifi'), ui('volume'), h.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))] : []), mini('mhora', c, p, h.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), el('small', {}, h.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric' }))),
    mini('mvol', c, p, ui('volume'), el('i', { class: 'n' })), d);
  vidrar();
}
const paginas = {
  estilos: () => [...titulo('Escolha um estilo', 'Um clique muda tudo. Depois ajuste o que quiser nas outras abas.'),
    el('div', { class: 'g3' }, ...Object.entries(ESTILOS).map(([n, m]) => {
      const cfg = { ...c, ...m }, b = el('button', { class: 'estilo', 'aria-label': n, 'aria-pressed': String(Object.entries(m).every(([k, v]) => c[k] === v)), onclick: () => mudar(m) });
      if (papel) b.style.backgroundImage = `url("${papel}")`;
      const d = mini('', cfg, b, ...amostra().slice(0, 4).map((a) => iconeApp(a, cfg.icones))); d.style.borderRadius = 22 * cfg.cantos + 'px';
      b.append(d, el('b', {}, n)); return b;
    }))],
  vidro: () => [...titulo('Vidro e cores', 'Valem para a dock, o menu, o volume e os widgets.'),
    el('div', { class: 'g2 bloco' }, opcoes('Material', 'material', [['vidro', 'Vidro líquido'], ['solido', 'Cor sólida']]), opcoes('Tema', 'tema', [['escuro', 'Escuro'], ['claro', 'Claro']]),
      ...(c.material === 'vidro' ? [faixa('Transparência', 'transparencia', 0, 1, .02, pct), faixa('Desfoque', 'desfoque', 0, 40, 1, px), faixa('Curva da borda', 'lente', 0, 1, .05, pct), faixa('Brilho', 'brilho', 0, 1, .05, pct), faixa('Cor no vidro', 'tinta', 0, .6, .02, (v) => pct(v / .6))] : []),
      faixa('Cantos arredondados', 'cantos', 0, 1, .05, pct)),
    el('div', { class: 'bloco' }, el('h2', {}, 'Cor principal'), el('div', { class: 'cores' }, ...CORES.map((x) => el('button', { style: { '--c': x }, 'aria-label': 'Cor ' + x, 'aria-pressed': String(x === c.cor), onclick: () => mudar({ cor: x }) })),
      el('label', { title: 'Escolher outra cor', 'aria-pressed': String(!CORES.includes(c.cor)) }, el('input', { type: 'color', value: c.cor, 'aria-label': 'Escolher outra cor', onchange: (ev) => mudar({ cor: ev.target.value }) })))),
    opcoes('Letra', 'fonte', [['moderna', 'Moderna'], ['windows', 'Do Windows'], ['mono', 'Código']])],
  dock: () => [...titulo('Dock', 'Arraste os ícones na própria dock para mudar a ordem. Botão direito fixa ou tira um app.'),
    liga('Esconder a dock ao abrir um app', 'O app usa a tela inteira. Encoste o mouse embaixo da tela e a dock aparece.', 'esconder'),
    el('div', { class: 'bloco' }, el('h2', {}, 'Ícones'), el('div', { class: 'g3' }, ...[['original', 'Originais'], ['colorido', 'Coloridos'], ['mono', 'Uma cor só']].map(([k, n]) => el('button', { class: 'cartao', 'aria-pressed': String(c.icones === k), onclick: () => mudar({ icones: k }) }, el('div', {}, ...amostra().slice(0, 3).map((a) => iconeApp(a, k))), n)))),
    el('div', { class: 'g2 bloco' }, faixa('Tamanho', 'tamanho', 36, 72, 2, px), faixa('Ampliar ao passar o mouse', 'zoom', 1, 2, .1, (v) => (v === 1 ? 'Não' : v.toFixed(1).replace('.', ',') + 'x')), faixa('Espaço entre ícones', 'espaco', 2, 20, 1, px),
      opcoes('Forma', 'forma', [['solta', 'Flutuante'], ['colada', 'Barra inteira']]), opcoes('Marca de app aberto', 'marcador', [['ponto', 'Ponto'], ['traco', 'Traço'], ['nenhum', 'Nenhuma']])),
    ...(c.topo ? [] : [liga('Mostrar relógio', null, 'relogio'), liga('Mostrar botão de Wi-Fi, som e bateria', null, 'rapidos')])],
  topo: () => [...titulo('Barra de cima', 'Como no Mac: menus do app à esquerda, relógio e ícones à direita.'),
    liga('Mostrar a barra de cima', 'O relógio e o Wi-Fi saem da dock e vão para ela.', 'topo'),
    ...(c.topo ? [liga('Esconder ao abrir um app', 'Encoste o mouse no alto da tela e ela aparece.', 'topoEsconder'), liga('Mostrar os menus Editar, Ir e Janela', null, 'topoMenus'), liga('Mostrar o dia e o mês', null, 'topoData'), liga('Mostrar os segundos', null, 'topoSegundos'), liga('Mostrar a porcentagem da bateria', 'Só aparece em notebook.', 'topoPct')] : []),
    el('div', { class: 'g2 bloco', style: { 'margin-top': '18px' } }, ...(c.topo ? [opcoes('Ícone da Orla', 'topoIcone', [['neutro', 'Neutro'], ['cor', 'Cor principal']])] : []), opcoes('Relógio', 'relogioFormato', [['24', '24 horas'], ['12', '12 horas']]))],
  menu: () => [...titulo('Menu e volume', 'Abra o menu pelo primeiro botão da dock ou com Alt + Espaço.'),
    el('div', { class: 'g2 bloco' }, faixa('Apps por linha no menu', 'menuColunas', 4, 8, 1, String), opcoes('Onde o volume aparece', 'volumeLugar', [['topo', 'Em cima'], ['centro', 'No meio'], ['baixo', 'Embaixo']])),
    liga('Mostrar o nome dos apps no menu', null, 'menuNomes'), liga('Usar o volume novo', 'Troca o aviso do Windows quando você usa as teclas de volume.', 'volume')],
  papel: () => [...titulo('Papel de parede', 'O vidro usa as cores dele, então trocar aqui muda tudo.'),
    el('div', { class: 'g3' }, ...e.papeis.map((n) => { const b = el('button', { class: 'foto', 'aria-label': 'Papel ' + n, onclick: () => orla.mandar('papelPronto', n) }); b.style.backgroundImage = `url("papeis/${n}.jpg")`; return b; }),
      el('button', { class: 'foto txt', onclick: () => orla.mandar('papelMeu') }, ui('mais'), 'Usar minha imagem')),
    e.papelMudou && el('button', { class: 'acao', onclick: () => orla.mandar('papelAnterior') }, 'Voltar ao papel que eu tinha')],
  widgets: () => [...titulo('Widgets', 'Ficam na área de trabalho, atrás das janelas. Arraste para onde quiser.'),
    ...[['relogio', 'Relógio', 'Hora grande e a data.'], ['calendario', 'Calendário', 'O mês atual.'], ['sistema', 'Desempenho', 'Uso de processador e memória.'], ['notas', 'Notas', 'Um bloquinho que salva sozinho.']].map(([n, t, d]) => chave(t, d, c.widgets[n].on, () => orla.mandar('widget', [n, !c.widgets[n].on])))],
  windows: () => [...titulo('Windows', 'Tudo aqui pode ser desfeito. Ao fechar a Orla, a barra original volta.'),
    liga('Esconder os ícones da área de trabalho', 'Os arquivos continuam na pasta. Só saem da vista.', 'mesaLimpa'), liga('Combinar o tema do Windows', 'Janelas e Configurações acompanham o tema escuro ou claro da Orla.', 'temaWindows'),
    chave('Abrir junto com o Windows', null, e.login, () => orla.mandar('login', !e.login)),
    el('button', { class: 'acao', onclick: () => orla.mandar('sair') }, 'Fechar a Orla e voltar ao Windows normal')],
};
function abas() {
  $('abas').replaceChildren(...ABAS.map(([k, n, i]) => el('button', { role: 'tab', 'aria-selected': String(k === aba), onclick: () => { aba = k; abas(); pagina(true); } }, ui(i), n)), el('span', { class: 'vao' }),
    el('button', { class: 'geral', role: 'switch', 'aria-checked': String(c.ligada), onclick: () => mudar({ ligada: !c.ligada }) }, c.ligada ? 'Orla ligada' : 'Orla desligada', el('span', { class: 'chave' })));
}
function pagina(nova) {
  const p = $('pagina'), y = p.scrollTop, f = document.activeElement, i = p.contains(f) ? [...p.querySelectorAll('button, input')].indexOf(f) : -1;
  p.replaceChildren(...paginas[aba]().filter(Boolean)); p.scrollTop = nova ? 0 : y; if (i >= 0) p.querySelectorAll('button, input')[i]?.focus({ focusVisible: false });
  vidrar();
}
orla.ouvir((t, d) => {
  if (t === 'papel') { papel = d; if (e) { previa(); pagina(); } return; }
  if (t !== 'estado' || !d.tela) return;
  if (arrastando) return; // não redesenha a barra enquanto a pessoa arrasta
  e = d; c = d.config;
  const s = JSON.stringify([d.config, d.login, d.apps.length, d.papelMudou]); if (s === antes) return; antes = s;
  abas(); previa(); pagina();
});
document.addEventListener('scroll', vidrar, true); addEventListener('resize', vidrar);
