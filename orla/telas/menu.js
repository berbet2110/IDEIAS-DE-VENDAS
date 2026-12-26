import { $, el, ui, iconeApp, tema, vidroDaJanela } from './comum.js';
vidroDaJanela(document.querySelector('main'));
let e, sel = 0, visiveis = [], certeza = null, tempo;
const limpo = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function pintar() {
  tema(e.config); document.body.style.setProperty('--cols', e.config.menuColunas); document.body.classList.toggle('semnomes', !e.config.menuNomes);
  const q = limpo($('busca').value.trim());
  // Quem começa com o texto vem primeiro.
  visiveis = e.apps.filter((a) => limpo(a.nome).includes(q)).sort((a, b) => q && limpo(b.nome).startsWith(q) - limpo(a.nome).startsWith(q));
  if (!q) { const f = e.config.fixos || []; visiveis = [...f.map((id) => e.apps.find((a) => a.id === id)).filter(Boolean), ...visiveis.filter((a) => !f.includes(a.id))]; }
  sel = Math.min(sel, Math.max(0, visiveis.length - 1));
  $('lista').replaceChildren(visiveis.length ? el('div', { class: 'grade' }, ...visiveis.map((a) => el('button', { class: 'app', tabindex: '-1', title: a.nome, onclick: () => orla.mandar('abrir', a.id) }, iconeApp(a, e.config.icones), el('span', {}, a.nome))))
    : el('p', {}, e.prontos ? 'Nenhum app com esse nome.' : 'Procurando seus apps. Na primeira vez pode levar um minuto.'));
  marcar(q !== '');
}
function marcar(mostrar = true) { document.querySelectorAll('.app').forEach((a, i) => { a.classList.toggle('sel', mostrar && i === sel); if (mostrar && i === sel) a.scrollIntoView({ block: 'nearest' }); }); }
function pe() {
  const b = (n, rotulo, q) => el('button', { class: certeza === q && 'certeza', onclick: () => {
    // Desligar e reiniciar pedem um segundo clique.
    if (['desligar', 'reiniciar'].includes(q) && certeza !== q) { certeza = q; clearTimeout(tempo); tempo = setTimeout(() => { certeza = null; pe(); }, 4000); return pe(); }
    certeza = null; orla.mandar('energia', q);
  } }, ui(n), certeza === q ? 'Clique de novo para ' + q : rotulo);
  $('pe').replaceChildren(el('button', { onclick: () => orla.mandar('ajustes') }, ui('ajustes'), 'Personalizar'), el('span', { class: 'vao' }), b('bloquear', 'Bloquear', 'bloquear'), b('suspender', 'Suspender', 'suspender'), b('reiniciar', 'Reiniciar', 'reiniciar'), b('desligar', 'Desligar', 'desligar'));
}
$('lupa').append(ui('busca')); pe();
$('busca').oninput = () => { sel = 0; pintar(); };
addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') return orla.mandar('fecharMenu');
  if (ev.key === 'Enter' && document.activeElement === $('busca') && visiveis[sel]) return orla.mandar('abrir', visiveis[sel].id);
  const d = { ArrowDown: e.config.menuColunas, ArrowUp: -e.config.menuColunas, ArrowRight: 1, ArrowLeft: -1 }[ev.key];
  if (d && !(Math.abs(d) === 1 && $('busca').value)) { ev.preventDefault(); sel = Math.min(visiveis.length - 1, Math.max(0, sel + d)); marcar(); }
});
let antes = '';
orla.ouvir((t, d) => {
  if (t === 'estado') { e = d; const s = JSON.stringify([d.apps, d.config, d.prontos]); if (s !== antes) { antes = s; pintar(); } }
  if (t === 'abriu') { $('busca').value = ''; sel = 0; certeza = null; pe(); if (e) pintar(); $('lista').scrollTop = 0; $('busca').focus(); }
});
