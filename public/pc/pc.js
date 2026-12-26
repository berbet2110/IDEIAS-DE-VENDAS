import { desenhar, atualizarVivo, conectar, icone, el, marcaDe, textoSobre, CONTROLES } from '/shared/deck.js';
import { MARCAS } from '/shared/icones.js';

const $ = (id) => document.getElementById(id);
const CORES = ['#e5484d', '#f08c2e', '#f2c94c', '#3fae6a', '#2f9e9e', '#3b82d6', '#5865f2', '#b04fc4', '#e2659b', '#39444a'];
// Jogos conhecidos e o nome do processo de cada um, para o deck trocar sozinho.
const JOGOS = [
  ['Valorant', 'marca:valorant', '#FA4454', ['valorant-win64-shipping']], ['Counter-Strike 2', 'marca:counterstrike', '#e09b2d', ['cs2']],
  ['League of Legends', 'marca:leagueoflegends', '#C28F2C', ['league of legends', 'leagueclientux']], ['Fortnite', 'marca:fortnite', '#6b4fd8', ['fortniteclient-win64-shipping']],
  ['Roblox', 'marca:roblox', '#4a78d0', ['robloxplayerbeta']], ['Minecraft', 'ui:jogo', '#5b9a3c', ['javaw', 'minecraft.windows']],
  ['GTA V', 'marca:rockstargames', '#d99a1c', ['gta5', 'gta5_enhanced', 'fivem']], ['OBS', 'marca:obsstudio', '#8b8fa3', ['obs64']],
];
const id = () => crypto.randomUUID().slice(0, 12);
let estado, apps = [], prontos = false, conexao, editando = 'inicio', escolhida = null, novo = null, levando = null, janelas = null, tempoRecado;

const perfil = () => estado.perfis.find((p) => p.id === editando) || estado.perfis[0];
const recado = (t) => { $('recado').textContent = t; $('recado').classList.add('on'); clearTimeout(tempoRecado); tempoRecado = setTimeout(() => $('recado').classList.remove('on'), 4500); };
const salvar = (mais = {}) => { if (!enviar({ t: 'salvar', perfis: estado.perfis, tema: estado.tema, ...mais })) recado('Sem ligação com o Palma. A última mudança não foi salva.'); };

// Cor do botão: a da marca, ou a cor mais presente no ícone de verdade.
async function visual(app) {
  const m = marcaDe(app.nome);
  if (m) { let cor = MARCAS[m].cor; if (/^#(0|1)\w(0|1)\w(0|1)\w$/i.test(cor)) cor = '#39444a'; return { icone: 'marca:' + m, cor }; }
  if (!app.icone.startsWith('app:')) return { icone: app.icone, cor: '#46545b' };
  try {
    const img = icone(app.icone); await img.decode();
    const c = el('canvas', { width: 24, height: 24 }), x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data, potes = {};
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b, a] = d.slice(i, i + 4), max = Math.max(r, g, b), sat = max - Math.min(r, g, b);
      if (a < 128 || sat < 40) continue;
      const p = (potes[[r >> 5, g >> 5, b >> 5]] ??= [0, 0, 0, 0]); p[0] += r * sat; p[1] += g * sat; p[2] += b * sat; p[3] += sat;
    }
    const maior = Object.values(potes).sort((a, b) => b[3] - a[3])[0];
    if (!maior) return { icone: app.icone, cor: '#46545b' };
    // Escurece a cor para o ícone original se destacar em cima dela.
    return { icone: app.icone, cor: '#' + [0, 1, 2].map((i) => Math.round((maior[i] / maior[3]) * .42 + 14).toString(16).padStart(2, '0')).join('') };
  } catch { return { icone: 'ui:janela', cor: '#46545b' }; }
}
const botaoDe = async (item) => (item.tipo === 'controle' ? { id: id(), tipo: 'controle', ref: item.ref } : { id: id(), tipo: 'app', ref: item.ref, nome: item.nome.slice(0, 60), ...(await visual(item)) });
const jaTem = (item) => perfil().botoes.find((b) => b.tipo === item.tipo && b.ref === item.ref);

async function por(item, antesDe) {
  const p = perfil();
  if (jaTem(item)) return;
  const b = await botaoDe(item);
  if (p.botoes.some((x) => x.tipo === b.tipo && x.ref === b.ref)) return;
  const i = p.botoes.findIndex((x) => x.id === antesDe);
  p.botoes.splice(i < 0 ? p.botoes.length : i, 0, b);
  novo = b.id; escolhida = null; salvar(); pintar();
  $('moldura').querySelector(`[data-id="${b.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function tirar(b) { const p = perfil(); p.botoes = p.botoes.filter((x) => x.id !== b.id); if (escolhida === b.id) escolhida = null; salvar(); pintar(); }
function mover(de, antes) {
  const l = perfil().botoes, i = l.findIndex((x) => x.id === de);
  if (i < 0 || de === antes) return;
  const [b] = l.splice(i, 1), j = l.findIndex((x) => x.id === antes);
  l.splice(j < 0 ? l.length : j, 0, b); salvar(); pintar();
}

function linha(item) {
  const c = item.tipo === 'controle' ? CONTROLES[item.ref] : item, m = item.tipo === 'app' && marcaDe(item.nome);
  const cor = m && (/^#(0|1)\w(0|1)\w(0|1)\w$/i.test(MARCAS[m].cor) ? '#39444a' : MARCAS[m].cor);
  const tem = !!jaTem(item);
  return el('button', { class: 'item', draggable: 'true', 'aria-pressed': String(tem), title: tem ? 'Tirar do celular' : 'Colocar no celular',
    onclick: () => { const b = jaTem(item); b ? tirar(b) : por(item); },
    ondragstart: (e) => { levando = { item }; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', c.nome); }, ondragend: soltar },
    el('span', { class: 'q', style: cor ? { '--cor': cor, '--sobre': textoSobre(cor) } : {} }, icone(m ? 'marca:' + m : c.icone)),
    el('span', { class: 'n' }, el('b', {}, c.nome), c.dica && el('small', {}, c.dica)),
    el('span', { class: 'm' }, icone(tem ? 'ui:check' : 'ui:mais')));
}
const limpo = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function pintarLista() {
  const q = limpo($('busca').value.trim()), topo = $('lista').scrollTop;
  const bate = (n) => limpo(n).includes(q);
  const ctl = Object.keys(CONTROLES).filter((r) => bate(CONTROLES[r].nome)).map((ref) => linha({ tipo: 'controle', ref }));
  const ap = apps.filter((a) => bate(a.nome)).map((a) => linha({ tipo: 'app', ...a }));
  $('lista').replaceChildren(...[
    (ap.length || !prontos) && el('h2', {}, 'Apps do seu PC'), ...ap, !prontos && el('p', {}, 'Procurando os apps instalados. Na primeira vez pode levar um minuto.'),
    ctl.length && el('h2', {}, 'Controles'), ...ctl, prontos && !ap.length && !ctl.length && el('p', {}, 'Nada com esse nome.'),
  ].filter(Boolean));
  $('lista').scrollTop = topo;
}

function soltar() { levando = null; document.querySelectorAll('.alvo, .levada, .recebendo').forEach((x) => x.classList.remove('alvo', 'levada', 'recebendo')); }
const ap = $('aparelho');
ap.addEventListener('dragover', (e) => {
  if (!levando) return; e.preventDefault();
  ap.querySelectorAll('.alvo').forEach((x) => x.classList.remove('alvo'));
  const t = e.target.closest('[data-id]'); t?.classList.add('alvo'); ap.classList.toggle('recebendo', !t);
});
ap.addEventListener('dragleave', (e) => { if (!ap.contains(e.relatedTarget)) ap.querySelectorAll('.alvo').forEach((x) => x.classList.remove('alvo')), ap.classList.remove('recebendo'); });
ap.addEventListener('drop', (e) => { if (!levando) return; e.preventDefault(); const antes = e.target.closest('[data-id]')?.dataset.id, l = levando; soltar(); l.item ? por(l.item, antes) : mover(l.id, antes); });

function escolher(b) { escolhida = escolhida === b.id ? null : b.id; pintarAparelho(); pintarLado(); }
function pintarAparelho() {
  const { grade } = desenhar($('moldura'), { ...estado, atual: editando }, { onTecla: escolher, onPerfil: abrirAba, vazio: 'Clique em um app na lista ao lado e ele aparece aqui.' });
  for (const t of grade.querySelectorAll('[data-id]')) {
    const b = perfil().botoes.find((x) => x.id === t.dataset.id);
    t.draggable = true;
    if (t.classList.contains('barra')) { t.addEventListener('click', () => escolher(b)); t.setAttribute('role', 'button'); }
    t.classList.toggle('escolhida', b.id === escolhida);
    if (b.id === novo) { t.classList.add('nova'); novo = null; }
    t.addEventListener('dragstart', (e) => { levando = { id: b.id }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', b.id); t.classList.add('levada'); });
    t.addEventListener('dragend', soltar);
    t.addEventListener('keydown', (e) => {
      const l = perfil().botoes, i = l.indexOf(b);
      if (e.key === 'Delete') return tirar(b);
      if (t.classList.contains('barra') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); escolher(b); }
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d && l[i + d]) { e.preventDefault(); [l[i], l[i + d]] = [l[i + d], l[i]]; salvar(); pintarAparelho(); $('moldura').querySelector(`[data-id="${b.id}"]`).focus(); }
    });
  }
}
const paleta = (alvo, mudou) => el('div', { class: 'cores' }, ...[...new Set([alvo.cor.toLowerCase(), ...CORES])].slice(0, 10).map((c) => el('button', { style: { '--c': c }, 'aria-label': 'Cor ' + c, 'aria-pressed': String(c === alvo.cor.toLowerCase()), onclick: () => { alvo.cor = c; salvar(); mudou(); } })));
function campoNome(alvo) {
  return el('label', {}, 'Nome', el('input', { value: alvo.nome, maxlength: 40, oninput: (e) => { alvo.nome = e.target.value; pintarAparelho(); }, onchange: (e) => { alvo.nome = e.target.value = e.target.value.trim() || 'Sem nome'; salvar(); pintarAparelho(); pintarTopo(); } }));
}
function pintarLado() {
  const b = perfil().botoes.find((x) => x.id === escolhida), p = perfil();
  let f;
  if (b) {
    f = el('div', { class: 'ficha' });
    if (b.tipo === 'app') f.append(campoNome(b), el('div', { class: 'rotulo' }, 'Cor', paleta(b, () => { pintarAparelho(); pintarLado(); })));
    else f.append(el('p', {}, el('strong', {}, CONTROLES[b.ref].nome), el('br'), CONTROLES[b.ref].dica));
    f.append(el('button', { class: 'acao sai', onclick: () => tirar(b) }, icone('ui:lixo'), 'Tirar do celular'));
  } else if (p.id !== 'inicio') {
    f = el('div', { class: 'ficha' }, campoNome(p), el('div', { class: 'rotulo' }, 'Cor do perfil', paleta(p, pintar)),
      el('p', {}, 'Aparece sozinho quando você abre este programa.'),
      el('button', { class: 'acao sai', onclick: () => { if (!confirm(`Apagar o perfil ${p.nome}?`)) return; estado.perfis = estado.perfis.filter((x) => x !== p); editando = 'inicio'; salvar(); pintar(); } }, icone('ui:lixo'), 'Apagar perfil'));
  } else f = el('p', { class: 'dica' }, 'Clique em um botão do celular para mudar nome e cor. Arraste para trocar de lugar.');
  $('lado').replaceChildren(f);
}
function abrirAba(x) { editando = x; escolhida = null; pintar(); }
function pintarTopo() {
  $('palco').style.setProperty('--p', perfil().cor);
  $('abas').replaceChildren(...estado.perfis.map((p) => el('button', { role: 'tab', 'aria-selected': String(p.id === editando), onclick: () => abrirAba(p.id) }, icone(p.icone), p.nome)),
    el('button', { onclick: abrirNovoPerfil }, icone('ui:mais'), 'Novo perfil'));
  const claro = estado.tema === 'claro', n = conexao?.celulares || 0;
  $('tema').replaceChildren(icone(claro ? 'ui:lua' : 'ui:sol')); $('tema').title = claro ? 'Deixar o celular escuro' : 'Deixar o celular claro'; $('tema').setAttribute('aria-label', $('tema').title);
  $('conectar').replaceChildren(...(n ? [el('i'), n === 1 ? 'Celular conectado' : n + ' celulares conectados'] : [icone('ui:celular'), 'Conectar celular']));
}
function pintar() { if (!estado.perfis.some((p) => p.id === editando)) editando = 'inicio'; pintarTopo(); pintarAparelho(); pintarLado(); pintarLista(); }

const fechar = (d) => el('button', { class: 'fechar', 'aria-label': 'Fechar', onclick: () => d.close() }, icone('ui:fechar'));
function pintarConectar() {
  const d = $('dlg-conectar'); if (!conexao) return;
  const qr = el('div', { class: 'qr' }); qr.innerHTML = conexao.qr; // SVG gerado pelo próprio servidor local
  d.replaceChildren(fechar(d), el('div', { class: 'par' }, qr, el('div', { class: 'texto' },
    el('h2', {}, 'Aponte a câmera do celular'), el('p', {}, 'O celular e o PC precisam estar no mesmo Wi-Fi. Não precisa instalar nada.'),
    el('p', {}, 'Ou digite no navegador: ', el('code', {}, conexao.url)),
    el('details', {}, el('summary', {}, 'Não abriu?'), 'Se o Windows perguntou sobre o firewall, permita o Palma em redes privadas. Wi-Fi de visitantes costuma bloquear a conexão.'))));
}
$('conectar').onclick = () => { enviar({ t: 'conexao' }); pintarConectar(); $('dlg-conectar').showModal(); };
$('tema').onclick = () => { estado.tema = estado.tema === 'claro' ? 'escuro' : 'claro'; salvar(); pintar(); };
$('busca').oninput = pintarLista; $('lupa').append(icone('ui:busca'));
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => e.target === d && d.close());

function criarPerfil(nome, ic, cor, processos) {
  const p = { id: id(), nome: nome.slice(0, 40), icone: ic, cor, processos, botoes: ['volume', 'mic', 'play', 'proxima'].map((ref) => ({ id: id(), tipo: 'controle', ref })) };
  estado.perfis.push(p); $('dlg-perfil').close(); salvar(); abrirAba(p.id);
}
const opcao = (nome, ic, cor, dica, f) => el('button', { class: 'item', onclick: f }, el('span', { class: 'q', style: { '--cor': cor, '--sobre': textoSobre(cor) } }, icone(ic)), el('span', { class: 'n' }, el('b', {}, nome), dica && el('small', {}, dica)));
function pintarNovoPerfil() {
  const d = $('dlg-perfil'), usados = new Set(estado.perfis.flatMap((p) => p.processos));
  const livres = JOGOS.filter((j) => !j[3].some((x) => usados.has(x)));
  const abertas = (janelas || []).filter((j, i, l) => !usados.has(j.processo) && l.findIndex((x) => x.processo === j.processo) === i);
  d.replaceChildren(fechar(d), el('div', { class: 'corpo' }, el('h2', {}, 'Novo perfil'), el('p', {}, 'O celular muda para ele sozinho quando você abre o programa.'),
    livres.length && el('h3', {}, 'Mais usados'), el('div', { class: 'jogos' }, ...livres.map(([n, i, c, p]) => opcao(n, i, c, null, () => criarPerfil(n, i, c, p)))),
    el('h3', {}, 'Abertos agora no PC'),
    janelas && abertas.length ? el('div', { class: 'jogos' }, ...abertas.map((j) => { const n = j.processo[0].toUpperCase() + j.processo.slice(1); return opcao(n, 'ui:janela', '#3b82d6', j.titulo, () => criarPerfil(n, 'ui:janela', '#3b82d6', [j.processo])); }))
      : el('p', {}, janelas ? 'Nenhum outro programa aberto. Abra o jogo e volte aqui.' : 'Procurando programas abertos.')));
}
function abrirNovoPerfil() { janelas = null; enviar({ t: 'janelas' }); pintarNovoPerfil(); $('dlg-perfil').showModal(); }

// Na primeira vez, já coloca os apps mais comuns que a pessoa tem instalados.
async function semear() {
  if (estado.semeado || !prontos || !apps.length) return;
  estado.semeado = true;
  const acha = (s) => apps.find((a) => marcaDe(a.nome) === s);
  const listas = { inicio: ['discord', 'spotify', 'googlechrome', 'steam', 'whatsapp', 'obsstudio'], Valorant: ['discord', 'spotify'], OBS: ['discord', 'twitch', 'spotify'] };
  for (const p of estado.perfis) for (const s of listas[p.id] || listas[p.nome] || []) {
    const a = acha(s); if (a && !p.botoes.some((b) => b.ref === a.ref)) p.botoes.push(await botaoDe({ tipo: 'app', ...a }));
  }
  salvar({ semeado: true }); pintar();
}

const enviar = conectar((m) => {
  if (m.t === 'estado') {
    const igual = estado && JSON.stringify([estado.perfis, estado.tema]) === JSON.stringify([m.perfis, m.tema]);
    const semeado = estado?.semeado; estado = m; estado.semeado = m.semeado || semeado;
    if (!igual) pintar();
  }
  if (m.t === 'vivo' && estado) { estado.vivo = m.vivo; atualizarVivo($('moldura'), m.vivo); }
  if (m.t === 'apps') { apps = m.apps; prontos = m.prontos; pintarLista(); semear(); }
  if (m.t === 'janelas') { janelas = m.janelas; if ($('dlg-perfil').open) pintarNovoPerfil(); }
  if (m.t === 'conexao') {
    const antes = conexao?.celulares || 0; conexao = m; pintarTopo(); pintarConectar();
    if (m.celulares > antes && $('dlg-conectar').open) { $('dlg-conectar').close(); recado('Celular conectado.'); }
  }
  if (m.t === 'erro') recado(m.texto);
}, (s) => { if (s === 'recusado') recado('Esta janela perdeu o acesso. Feche e abra o Palma.'); });
