import { $, el, ui, tema, vidroDaJanela } from './comum.js';
const topo = $('topo');
// Mais discreto que o vidro da dock: uma barra larga não deve ter borda curva nem brilho forte.
vidroDaJanela(topo, (c) => ({ ...c, lente: 0, brilho: c.brilho * .12, desfoque: Math.max(18, c.desfoque) }));
// O Windows pode fechar o menu já no apertar do botão; sem lembrar disso, o soltar abriria de novo.
let ultimo = null, fechouEm = 0, soFechar = false;
let e, aberto = null, assinatura = '';

function logo() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  for (const d of ['M9.2 9.5H6A3.5 3.5 0 0 0 2.5 13v3A3.5 3.5 0 0 0 6 19.5h12a3.5 3.5 0 0 0 3.5-3.5v-3A3.5 3.5 0 0 0 18 9.5h-3.2', 'M10.9 4.2h2.2a1.7 1.7 0 0 1 1.7 1.7v8.4a1.7 1.7 0 0 1-1.7 1.7h-2.2a1.7 1.7 0 0 1-1.7-1.7V5.9a1.7 1.7 0 0 1 1.7-1.7z']) { const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
}
const abrir = (nome, b, passando) => { const r = b.getBoundingClientRect(); orla.mandar('suspenso', { nome, x: r.left, fim: r.right, passando }); };
// Com um menu aberto, passar o mouse para o lado troca de menu, como no Mac.
const titulo = (nome, rotulo, classe, ...dentro) => { const b = el('button', { class: classe, 'data-n': nome, role: 'menuitem', 'aria-haspopup': 'true', 'aria-label': rotulo, onmousedown: () => { soFechar = aberto === nome || (ultimo === nome && Date.now() - fechouEm < 300); }, onclick: () => { if (soFechar) { soFechar = false; orla.mandar('fecharSuspenso'); } else abrir(nome, b); }, onmouseenter: () => { if (aberto && aberto !== nome) abrir(nome, b, true); } }, ...dentro); return b; };
const marcar = () => topo.querySelectorAll('button').forEach((b) => b.classList.toggle('aberto', !!aberto && b.dataset.n === aberto));
function texto() {
  const c = e.config, d = new Date();
  const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', ...(c.topoSegundos ? { second: '2-digit' } : {}), hour12: c.relogioFormato === '12' });
  return c.topoData ? `${d.toLocaleDateString('pt-BR', { weekday: 'short' })} ${d.getDate()} de ${d.toLocaleDateString('pt-BR', { month: 'short' })}  ${h}` : h;
}
function pintar() {
  const c = e.config, a = e.aparelho, v = e.volume, zero = v.mudo || !v.volume;
  tema(c);
  const nova = JSON.stringify([c, a, zero, e.appAtivo]); if (nova === assinatura) return; assinatura = nova;
  topo.replaceChildren(...[
    titulo('orla', 'Menu da Orla', 'orla ' + (c.topoIcone === 'cor' ? 'cor' : ''), logo()),
    titulo('app', e.appAtivo, 'app', el('span', {}, e.appAtivo)),
    ...(c.topoMenus ? [titulo('editar', 'Editar', '', 'Editar'), titulo('ir', 'Ir', '', 'Ir'), titulo('janela', 'Janela', '', 'Janela')] : []),
    el('span', { class: 'vao' }),
    a.bateria != null && el('button', { 'aria-label': `Bateria em ${a.bateria}%`, onclick: () => orla.mandar('painel', 'rapidos') }, c.topoPct && el('span', { class: 'pct' }, a.bateria + '%'), el('span', { class: 'pilha ' + (a.carregando ? 'carga' : a.bateria <= 20 ? 'fraca' : '') }, el('i', { style: { width: a.bateria + '%' } }), a.carregando && ui('raio'))),
    el('button', { 'aria-label': 'Internet e Bluetooth', onclick: () => orla.mandar('painel', 'rapidos') }, ui({ wifi: 'wifi', cabo: 'cabo' }[a.rede] || 'semrede')),
    titulo('volume', 'Volume', '', ui(zero ? 'mudo' : 'volume')),
    el('button', { 'aria-label': 'Buscar apps', onclick: () => orla.mandar('menu') }, ui('busca')),
    titulo('calendario', 'Calendário', 'hora', el('span', { id: 'hora' }, texto())),
  ].filter(Boolean));
  marcar();
}
setInterval(() => { const h = $('hora'); if (h) { const t = texto(); if (h.textContent !== t) h.textContent = t; } }, 500);
topo.oncontextmenu = (ev) => { ev.preventDefault(); orla.mandar('menuItem', null); };
orla.ouvir((t, d) => { if (t === 'estado') { e = d; pintar(); } if (t === 'aberto') { if (aberto && !d) { ultimo = aberto; fechouEm = Date.now(); } aberto = d; marcar(); } });
