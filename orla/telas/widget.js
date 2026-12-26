import { el, tema, vidroDaJanela } from './comum.js';
const tipo = new URLSearchParams(location.search).get('tipo'), main = document.querySelector('main');
main.className = tipo;
const corpo = el('div', { style: { display: 'contents' } }); main.append(corpo);
vidroDaJanela(main);
let e, minuto = '', tempo;
function relogio() {
  const d = new Date();
  corpo.replaceChildren(el('b', {}, d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: e.config.relogioFormato === '12' }).replace(/\s?[AP]M/i, '')), el('span', {}, d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })));
}
function calendario() {
  const h = new Date(), a = h.getFullYear(), m = h.getMonth(), vazios = new Date(a, m, 1).getDay(), n = new Date(a, m + 1, 0).getDate();
  corpo.replaceChildren(el('h2', {}, h.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })), el('div', { class: 'dias' }, ...'DSTQQSS'.split('').map((x) => el('small', {}, x)), ...Array.from({ length: vazios }, () => el('span')), ...Array.from({ length: n }, (_, i) => el('span', { class: i + 1 === h.getDate() && 'hoje' }, String(i + 1)))));
}
function sistema() {
  const s = e.sistema || { cpu: 0, memoria: 0, total: 0, ligadoHa: 0 }, h = Math.floor(s.ligadoHa / 3600), min = Math.floor(s.ligadoHa / 60) % 60;
  if (!corpo.firstChild) corpo.append(...['Processador', 'Memória'].map((n) => el('div', { class: 'm' }, el('span', {}, n), el('span', { class: 'v' }), el('div', { class: 't' }, el('i')))), el('small'));
  corpo.querySelectorAll('.v').forEach((v, i) => (v.textContent = Math.round([s.cpu, s.memoria][i] * 100) + '%'));
  corpo.querySelectorAll('.t i').forEach((v, i) => (v.style.width = [s.cpu, s.memoria][i] * 100 + '%'));
  corpo.querySelector('small').textContent = `PC ligado há ${h ? h + ' h ' : ''}${min} min`;
}
function notas() {
  if (corpo.firstChild) return;
  const t = el('textarea', { placeholder: 'Escreva aqui. Salva sozinho.', spellcheck: 'false', 'aria-label': 'Notas', maxlength: 5000 }); t.value = e.config.notas;
  t.oninput = () => { clearTimeout(tempo); tempo = setTimeout(() => orla.mandar('notas', t.value), 400); };
  t.onblur = () => { clearTimeout(tempo); orla.mandar('notas', t.value); };
  corpo.append(el('b', {}, 'Notas'), t);
}
const pintar = { relogio, calendario, sistema, notas }[tipo];
orla.ouvir((t, d) => { if (t === 'estado') { e = d; tema(d.config); pintar(); } });
setInterval(() => { const m = new Date().toTimeString().slice(0, 5); if (e && m !== minuto && tipo !== 'sistema' && tipo !== 'notas') { minuto = m; pintar(); } }, 1000);
