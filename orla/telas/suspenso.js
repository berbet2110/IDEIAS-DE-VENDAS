import { el, tema, vidroDaJanela } from './comum.js';
const main = document.querySelector('main');
const corpo = el('div', { role: 'menu' }); main.append(corpo);
// Texto pequeno: o vidro daqui fica sempre mais fosco, para dar leitura.
vidroDaJanela(main, (c) => ({ ...c, transparencia: Math.min(.6, c.transparencia), desfoque: Math.max(22, c.desfoque), lente: c.lente * .4, brilho: c.brilho * .5 }));
let e, m, mes = 0, sel = -1, mexendo = 0;
const item = (i, n) => i.sep ? el('hr') : el('button', { class: 'it', role: 'menuitem', disabled: !!i.morto, onclick: () => orla.mandar('item', n) }, el('span', {}, i.nome), i.tecla && el('small', {}, i.tecla));
function volume() {
  const v = Math.round((e.volume.mudo ? 0 : e.volume.volume) * 100), o = el('span', {}, v + '%');
  return [el('div', { class: 'vol' }, el('b', {}, 'Volume', o), el('input', { type: 'range', min: 0, max: 100, value: v, 'aria-label': 'Volume', style: { '--v': v, '--a': 0, '--z': 100 }, oninput: (ev) => { const x = Number(ev.target.value); mexendo = Date.now(); ev.target.style.setProperty('--v', x); o.textContent = x + '%'; orla.mandar('volume', x / 100); } })), el('hr')];
}
function calendario() {
  const h = new Date(), p = new Date(h.getFullYear(), h.getMonth() + mes, 1), n = new Date(p.getFullYear(), p.getMonth() + 1, 0).getDate();
  const ir = (q, s, r) => el('button', { 'aria-label': r, onclick: () => { mes = q ? mes + q : 0; pintar(); } }, s);
  return [el('div', { class: 'cal' }, el('header', {}, el('b', {}, p.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })), ir(-1, '‹', 'Mês anterior'), ir(0, '•', 'Hoje'), ir(1, '›', 'Próximo mês')),
    el('div', { class: 'dias' }, ...'DSTQQSS'.split('').map((x) => el('small', {}, x)), ...Array.from({ length: p.getDay() }, () => el('span')), ...Array.from({ length: n }, (_, i) => el('span', { class: !mes && i + 1 === h.getDate() && 'hoje' }, String(i + 1))))), el('hr')];
}
function pintar() {
  if (!e || !m) return; tema(e.config);
  corpo.replaceChildren(...(m.tipo === 'volume' ? volume() : m.tipo === 'calendario' ? calendario() : []), ...m.itens.map(item));
}
addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') return orla.mandar('fecharSuspenso');
  const bs = [...corpo.querySelectorAll('.it:not(:disabled)')], d = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
  if (d && document.activeElement?.type !== 'range') { ev.preventDefault(); sel = (sel + d + bs.length) % bs.length; bs.forEach((b, i) => b.classList.toggle('sel', i === sel)); }
  if (ev.key === 'Enter' && bs[sel]) bs[sel].click();
});
orla.ouvir((t, d) => {
  if (t === 'estado') { const antes = e?.volume; e = d; tema(d.config); if (m?.tipo === 'volume' && Date.now() - mexendo > 800 && JSON.stringify(antes) !== JSON.stringify(d.volume)) pintar(); }
  if (t === 'itens') { m = d; mes = 0; sel = -1; pintar(); }
});
