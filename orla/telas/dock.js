import { $, el, ui, iconeApp, tema, vidroDaJanela } from './comum.js';
const dock = $('dock'), nome = $('nome');
const vidrar = vidroDaJanela(dock);
let e, ponteiro = null, viva = 0, quadro, atual = 0, levando = null, assinatura = '';

const botao = (rotulo, icone, clique, extra = {}) => el('button', { class: 'b', 'aria-label': rotulo, onclick: clique, ...extra }, icone);
const sistema = (n) => el('span', { class: 'ic sis' }, ui(n));
function pintar() {
  const c = e.config;
  const comRede = c.rapidos && !c.topo, comHora = c.relogio && !c.topo;
  tema(c);
  const nova = JSON.stringify([e.itens, c, e.config.material]);
  if (nova === assinatura || levando) return;
  assinatura = nova;
  dock.style.setProperty('--base', c.tamanho + 'px'); dock.style.setProperty('--esp', c.espaco + 'px');
  document.body.className = [document.body.classList.contains('oculta') && 'oculta', c.forma === 'colada' && 'colada', 'm-' + c.marcador].filter(Boolean).join(' ');
  dock.replaceChildren(
    botao('Menu', sistema('apps'), () => orla.mandar('menu')),
    ...e.itens.map((i) => {
      const b = botao(i.nome, iconeApp(i, c.icones), () => { if (!i.janelas.length) { b.classList.add('abrindo'); setTimeout(() => b.classList.remove('abrindo'), 1600); } orla.mandar('clicar', i.chave); },
        { oncontextmenu: (ev) => { ev.preventDefault(); ev.stopPropagation(); orla.mandar('menuItem', i.chave); }, draggable: i.fixo ? 'true' : null });
      b.classList.toggle('ponto', i.janelas.length > 0); b.classList.toggle('ativa', i.ativa);
      if (i.fixo) {
        b.ondragstart = (ev) => { levando = i.id; orla.mandar('arrastando', true); ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', i.nome); ponteiro = null; animar(); };
        b.ondragover = (ev) => { if (levando) { ev.preventDefault(); b.classList.add('alvo'); } };
        b.ondragleave = () => b.classList.remove('alvo');
        b.ondrop = (ev) => { ev.preventDefault(); const f = c.fixos.filter((x) => x !== levando); if (levando !== i.id) f.splice(f.indexOf(i.id), 0, levando); levando = null; orla.mandar('arrastando', false); orla.mandar('ordem', f); };
        b.ondragend = () => { levando = null; orla.mandar('arrastando', false); assinatura = ''; pintar(); };
      }
      return b;
    }),
    comRede || comHora ? el('div', { class: 'div' }) : '', ...(comRede ? [botao('Wi-Fi, som e bateria', sistema('rede'), () => orla.mandar('painel', 'rapidos'))] : []),
    ...(comHora ? [el('button', { id: 'hora', 'aria-label': 'Calendário e avisos', onclick: () => orla.mandar('painel', 'avisos') })] : []));
  vidrar(); hora(); animar(true); orla.mandar('largura', dock.offsetWidth);
}
function hora() { const h = $('hora'); if (!h) return; const d = new Date(); h.replaceChildren(d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: e.config.relogioFormato === '12' }), el('small', {}, d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace('.', ''))); }
setInterval(hora, 1000);

// Ampliação: calcula tudo pela posição de repouso, para o ícone sob o mouse não fugir.
function animar(ja) { if (ja) passo(); else quadro ??= requestAnimationFrame(passo); }
function passo() {
  quadro = null; if (!e) return;
  const base = e.config.tamanho, zoom = e.config.zoom, alvo = ponteiro && !levando ? 1 : 0;
  atual += (alvo - atual) * .3; if (Math.abs(alvo - atual) < .01) atual = alvo;
  const bs = [...dock.querySelectorAll('.b')], larg = base + e.config.espaco, raio = larg * 2.6;
  if (passo.x == null || ponteiro) passo.x = ponteiro?.x ?? 0;
  const fixo = (dock.querySelector('.div') ? 17 : 0) + ($('hora')?.offsetWidth || 0), repouso = bs.length * larg + fixo + 12, x0 = innerWidth / 2 - repouso / 2 + 6;
  bs.forEach((b, i) => {
    const centro = x0 + i * larg + larg / 2 + (e.config.rapidos && !e.config.topo && i === bs.length - 1 ? 17 : 0), d = Math.min(1, Math.abs(passo.x - centro) / raio);
    b.style.setProperty('--t', base * (1 + (zoom - 1) * atual * (Math.cos(d * Math.PI) + 1) / 2) + 'px');
  });
  vidrar();
  if (dock.offsetWidth !== viva) orla.mandar('larguraViva', viva = dock.offsetWidth);
  const b = ponteiro && !levando && document.elementFromPoint(ponteiro.x, ponteiro.y)?.closest('.b');
  nome.classList.toggle('on', !!b);
  if (b) { nome.textContent = b.getAttribute('aria-label'); const r = b.querySelector('.ic').getBoundingClientRect(); nome.style.left = Math.max(4, r.left + r.width / 2 - nome.offsetWidth / 2) + 'px'; nome.style.bottom = innerHeight - r.top + 9 + 'px'; }
  if (atual !== alvo) animar();
}
addEventListener('mousemove', (ev) => {
  const d = !!ev.target.closest?.('#dock');
  ponteiro = d ? { x: ev.clientX, y: ev.clientY } : null; animar();
});
document.addEventListener('mouseleave', () => { if (levando) return; ponteiro = null; animar(); });
dock.oncontextmenu = (ev) => { ev.preventDefault(); orla.mandar('menuItem', null); };
orla.ouvir((t, d) => { if (t === 'estado') { e = d; pintar(); } if (t === 'oculta') { document.body.classList.toggle('oculta', d); ponteiro = null; animar(); }
  if (t === 'fora') { ponteiro = null; animar(); } });
