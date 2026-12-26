// Teste do ajudante no Windows real.
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { Windows } = require('../src/windows');
const L = require('../src/logica');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const olhar = () => JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'espiao.ps1')], { encoding: 'utf8' }));
(async () => {
  const falhas = [], ver = (n, ok, x = '') => { console.log(ok ? 'ok   ' : 'FALHA', n, typeof x === 'string' ? x : JSON.stringify(x)); if (!ok) falhas.push(n); };
  const w = new Windows(fs.mkdtempSync(path.join(os.tmpdir(), 'orla-')));
  let janelas = [], foco, papel;
  w.on('janelas', (j) => (janelas = j)); w.on('foco', (f) => (foco = f)); w.on('papel', (p) => (papel = p)); w.on('falha', (t) => ver('ajudante', false, t));
  const linha = w.linha.bind(w); w.linha = (l) => { if (l.startsWith('erro')) ver('comando', false, l); linha(l); };
  const antes = olhar(); console.log('antes', antes);
  w.iniciar();
  const apps = await w.apps();
  ver('lista apps com ícone', apps.length > 5 && apps.filter((a) => a.icone).length > apps.length / 2, `${apps.length} apps`);
  ver('sabe o programa de cada app', apps.filter((a) => /\.exe$/i.test(a.exe)).length > 5);
  for (let i = 0; i < 20 && papel === undefined; i++) await dormir(500);
  ver('lê o papel de parede', papel !== undefined, papel);
  w.barra(false, 86); await dormir(4000);
  const d = olhar(); ver('esconde a barra e reserva o espaço da dock', !d.visivel && d.area !== antes.area, d);
  const abrir = async (re) => { const a = apps.find((x) => re.test(x.id + x.nome)); if (!a) return ver('achar ' + re, false); await w.abrir(a.id); for (let i = 0; i < 20; i++) { await dormir(500); const j = janelas.find((x) => L.acharApp(x, apps)?.id === a.id); if (j) return j; } ver('ligar a janela ao app ' + a.nome, false, janelas); };
  const a = await abrir(/charmap|character map/i), b = await abrir(/dfrgui|defragment|cleanmgr|msinfo|system information/i);
  if (a && b) {
    ver('liga cada janela ao seu app', true, [a.titulo, b.titulo].join(' / '));
    w.focar(a.h); await dormir(1200); ver('traz para frente', foco?.h === a.h, foco);
    w.focar(b.h); await dormir(1200); ver('troca de janela', foco?.h === b.h);
    w.minimizar(b.h); await dormir(1200); w.focar(b.h); await dormir(1200); ver('minimiza e volta', foco?.h === b.h);
    w.fechar(a.h); w.fechar(b.h); await dormir(1500); ver('fecha', !janelas.some((j) => j.h === a.h));
  }
  const img = path.join(w.pasta, 'papel teste.jpg'); fs.copyFileSync(path.join(__dirname, '..', 'telas', 'papeis', 'mare.jpg'), img);
  const original = papel; w.papel(img); await dormir(2500); ver('troca o papel de parede', papel === img, papel); w.papel(original); await dormir(1000);
  w.mesa(true); await dormir(500); w.mesa(false);
  const t = await w.temaAtual(); w.tema('escuro'); await dormir(800); const t2 = await w.temaAtual(); w.tema('claro'); await dormir(800); const t3 = await w.temaAtual(); ver('muda o tema do Windows', t2 === 'escuro' && t3 === 'claro', [t, t2, t3]); w.tema(t); await dormir(500);
  process.kill(w.pid); await dormir(7000);
  const m = olhar(); ver('se recupera quando o ajudante morre', !m.visivel && m.area === d.area && w.ps.exitCode === null, m);
  await w.parar(); await dormir(800);
  const f = olhar(); ver('devolve a barra ao sair', f.visivel === antes.visivel && f.area === antes.area, f);
  process.exit(falhas.length ? 1 : 0);
})().catch((e) => { console.log('FALHA', e); process.exit(1); });
