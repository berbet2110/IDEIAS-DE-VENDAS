import { UI, MARCAS } from './icones.js';
export { UI };
const REGRAS = Object.entries(MARCAS).map(([s, m]) => [s, new RegExp(m.re, 'i')]);
export const $ = (id) => document.getElementById(id);
export function el(tag, attrs = {}, ...f) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...f.filter((x) => x != null && x !== false)); return e;
}
function svg(d, caixa) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', `0 0 ${caixa} ${caixa}`); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s;
}
export const ui = (n) => svg(UI[n], 256);
const luz = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
export const sobre = (h) => (luz(h) > .38 ? '#12181b' : '#ffffff');
const generico = (nome) => (/explorador|explorer|pasta/i.test(nome) ? 'pasta' : /configura|settings/i.test(nome) ? 'ajustes' : 'janela');
export function iconeApp({ nome, icone }, estilo) {
  const slug = REGRAS.find(([, re]) => re.test(nome))?.[0], m = MARCAS[slug];
  const img = () => el('img', { src: icone, alt: '', draggable: 'false' });
  if (estilo === 'original' && icone) return el('span', { class: 'ic' }, img());
  const dentro = m ? svg(m.d, 24) : icone ? img() : ui(generico(nome));
  if (estilo === 'mono') return el('span', { class: 'ic mono' }, dentro);
  const c = m ? (luz(m.cor) < .012 ? '#39444a' : m.cor) : '#46545b';
  return el('span', { class: 'ic placa', style: { '--c': c, '--s': sobre(c) } }, dentro);
}
export function tema(c, alvo = document.documentElement) {
  const p = (k, v) => alvo.style.setProperty(k, v), v = c.material === 'vidro';
  alvo.classList.toggle('claro', c.tema === 'claro'); alvo.classList.toggle('v', v);
  for (const f of ['windows', 'mono']) alvo.classList.toggle('f-' + f, c.fonte === f);
  p('--cor', c.cor); p('--sobre', sobre(c.cor)); p('--canto', c.cantos);
}
export { vidro, vidroDaJanela, redesenhar } from './vidro.js';
