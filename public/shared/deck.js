// Desenha o deck. Usado pelo celular e pela prévia no PC, para os dois serem sempre idênticos.
import { UI, MARCAS } from './icones.js';

export const CONTROLES = {
  volume: { nome: 'Volume', icone: 'ui:volume', dica: 'Barra para arrastar' },
  mic: { nome: 'Microfone', icone: 'ui:mic', dica: 'Liga e desliga em qualquer app' },
  mudo: { nome: 'Silenciar', icone: 'ui:volume', dica: 'Corta todo o som do PC' },
  play: { nome: 'Tocar e pausar', icone: 'ui:play', dica: 'Spotify, YouTube e outros' },
  anterior: { nome: 'Anterior', icone: 'ui:anterior', dica: 'Volta a música' },
  proxima: { nome: 'Próxima', icone: 'ui:proxima', dica: 'Pula a música' },
  clipe: { nome: 'Salvar clipe', icone: 'ui:clipe', dica: 'Usa a gravação da Xbox Game Bar' },
  print: { nome: 'Print', icone: 'ui:print', dica: 'Salva a tela em Imagens' },
  desktop: { nome: 'Área de trabalho', icone: 'ui:desktop', dica: 'Esconde todas as janelas' },
  tarefas: { nome: 'Gerenciador', icone: 'ui:tarefas', dica: 'Abre o Gerenciador de Tarefas' },
  bloquear: { nome: 'Bloquear PC', icone: 'ui:bloquear', dica: 'Volta para a tela de senha' },
};
const REGRAS = Object.entries(MARCAS).map(([slug, m]) => [slug, new RegExp(m.re, 'i')]);
export const marcaDe = (nome) => REGRAS.find(([, re]) => re.test(nome))?.[0];

export function el(tag, attrs = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.filter((f) => f != null && f !== false));
  return e;
}
export function icone(ref) {
  const [tipo, nome] = ref.split(':');
  if (tipo === 'app') return el('img', { src: `/icone/${nome}.png`, alt: '', draggable: 'false' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', tipo === 'marca' ? '0 0 24 24' : '0 0 256 256');
  svg.setAttribute('class', 'i'); svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(svg.namespaceURI, 'path');
  p.setAttribute('d', tipo === 'marca' ? MARCAS[nome]?.d || '' : UI[nome] || UI.janela);
  svg.append(p);
  return svg;
}
const claridade = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.substr(i, 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const textoSobre = (hex) => (claridade(hex) > .38 ? '#12181b' : '#ffffff');

const ligada = (ref, vivo) => (ref === 'mic' && vivo.micMudo) || (ref === 'mudo' && vivo.mudo);
function barra(b, vivo, onVolume) {
  const rot = (c) => el('div', { class: 'rot ' + c }, icone(vivo.mudo ? 'ui:mudo' : 'ui:volume'), el('span', { class: 'pct' }));
  const e = el('div', { class: 'barra', 'data-id': b.id, role: 'slider', tabindex: '0', 'aria-label': 'Volume', 'aria-valuemin': '0', 'aria-valuemax': '100' }, el('div', { class: 'cheio' }), rot('fora'), rot('dentro'));
  e.nivel = (v, mudo) => {
    e.style.setProperty('--v', v); e.classList.toggle('muda', mudo);
    e.setAttribute('aria-valuenow', Math.round(v * 100));
    e.querySelectorAll('.pct').forEach((p) => (p.textContent = mudo ? 'Mudo' : Math.round(v * 100) + '%'));
    if (e.mudo !== mudo) { e.mudo = mudo; e.querySelectorAll('.rot svg').forEach((s) => s.replaceWith(icone(mudo ? 'ui:mudo' : 'ui:volume'))); }
  };
  e.nivel(vivo.volume, vivo.mudo);
  if (!onVolume) return e;
  let inicio = null, ultimo = 0, pendente;
  const mandar = (v) => {
    e.nivel(v, false); clearTimeout(pendente);
    const falta = 40 - (performance.now() - ultimo);
    const f = () => { ultimo = performance.now(); onVolume(v); };
    falta <= 0 ? f() : (pendente = setTimeout(f, falta));
  };
  // Arrasto relativo: encostar o dedo não faz o volume pular.
  e.addEventListener('pointerdown', (ev) => { e.setPointerCapture(ev.pointerId); inicio = { x: ev.clientX, v: Number(e.style.getPropertyValue('--v')) }; e.classList.add('arrastando'); });
  e.addEventListener('pointermove', (ev) => { if (inicio && Math.abs(ev.clientX - inicio.x) > 2) mandar(Math.min(1, Math.max(0, inicio.v + (ev.clientX - inicio.x) / e.clientWidth))); });
  const fim = () => { inicio = null; setTimeout(() => { if (!inicio) e.classList.remove('arrastando'); }, 500); };
  e.addEventListener('pointerup', fim); e.addEventListener('pointercancel', fim);
  e.addEventListener('keydown', (ev) => { const d = { ArrowRight: .02, ArrowUp: .02, ArrowLeft: -.02, ArrowDown: -.02 }[ev.key]; if (d) { ev.preventDefault(); mandar(Math.min(1, Math.max(0, Number(e.style.getPropertyValue('--v')) + d))); } });
  return e;
}
export function tecla(b, vivo) {
  const c = b.tipo === 'controle' ? CONTROLES[b.ref] : b;
  const on = b.tipo === 'controle' && ligada(b.ref, vivo);
  const cor = b.tipo === 'app' && { '--cor': b.cor, '--sobre': textoSobre(b.cor) };
  return el('button', { class: 'tecla' + (on ? ' ligada' : ''), 'data-id': b.id, 'data-ctl': b.tipo === 'controle' && b.ref, style: cor || {} },
    icone(on ? (b.ref === 'mic' ? 'ui:micmudo' : 'ui:mudo') : c.icone), el('span', {}, on ? 'Mudo' : c.nome));
}
// acoes: { onTecla, onVolume, onPerfil, extra, vazio }
export function desenhar(moldura, { perfis, tema, vivo, atual }, acoes = {}) {
  const p = perfis.find((x) => x.id === atual) || perfis[0];
  const rolagem = moldura.querySelector('.grade')?.scrollTop || 0;
  let deck = moldura.querySelector('.deck');
  if (!deck) moldura.append((deck = el('div')));
  deck.className = 'deck ' + tema;
  deck.style.setProperty('--perfil', p.cor);
  const grade = el('div', { class: 'grade' }, ...p.botoes.map((b) => {
    if (b.tipo === 'controle' && b.ref === 'volume') return barra(b, vivo, acoes.onVolume);
    const t = tecla(b, vivo);
    if (acoes.onTecla) t.addEventListener('click', () => acoes.onTecla(b, t));
    return t;
  }), !p.botoes.length && el('p', { class: 'vazio' }, acoes.vazio || 'Este perfil ainda não tem botões. Escolha os apps no computador.'));
  deck.replaceChildren(
    el('header', {}, el('h1', {}, p.nome), acoes.extra), grade,
    el('nav', { 'aria-label': 'Perfis' }, ...perfis.map((x) => el('button', { 'aria-current': String(x.id === p.id), 'aria-label': x.nome, onclick: () => acoes.onPerfil?.(x.id) }, icone(x.icone), x.id === p.id && el('span', {}, x.nome)))));
  grade.scrollTop = rolagem;
  return { deck, grade, perfil: p };
}
// Atualiza volume e microfone sem redesenhar a tela inteira.
export function atualizarVivo(moldura, vivo) {
  moldura.querySelectorAll('.barra:not(.arrastando)').forEach((b) => b.nivel(vivo.volume, vivo.mudo));
  moldura.querySelectorAll('.tecla[data-ctl=mic], .tecla[data-ctl=mudo]').forEach((t) => {
    const ref = t.dataset.ctl, on = ligada(ref, vivo);
    if (t.classList.contains('ligada') === on) return;
    t.classList.toggle('ligada', on);
    t.querySelector('svg').replaceWith(icone(on ? (ref === 'mic' ? 'ui:micmudo' : 'ui:mudo') : CONTROLES[ref].icone));
    t.querySelector('span').textContent = on ? 'Mudo' : CONTROLES[ref].nome;
  });
}
export function conectar(aoReceber, aoMudar) {
  let ws, espera = 500;
  const k = new URLSearchParams(location.search).get('k') || '';
  const abrir = () => {
    ws = new WebSocket(`ws://${location.host}/?k=${encodeURIComponent(k)}`);
    ws.onopen = () => { espera = 500; aoMudar?.('ligado'); };
    ws.onmessage = (e) => aoReceber(JSON.parse(e.data));
    ws.onclose = (e) => { if (e.code === 4401) return aoMudar?.('recusado'); aoMudar?.('caiu'); setTimeout(abrir, espera); espera = Math.min(espera * 1.6, 4000); };
  };
  abrir();
  return (m) => ws.readyState === 1 && (ws.send(JSON.stringify(m)), true);
}
