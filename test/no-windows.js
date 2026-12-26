// Teste da ponte com o Windows real (roda no GitHub Actions ou em um PC com Windows).
const fs = require('fs'), os = require('os'), path = require('path');
const { spawn } = require('child_process');
const { Windows } = require('../src/windows');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const falhas = [], ver = (nome, ok, extra = '') => { console.log(ok ? 'ok   ' : 'FALHA', nome, extra); if (!ok) falhas.push(nome); };
  const w = new Windows(fs.mkdtempSync(path.join(os.tmpdir(), 'palma-')));
  const processos = []; let vivo;
  w.on('processo', (p) => processos.push(p)); w.on('vivo', (v) => (vivo = v)); w.on('falha', (t) => ver('ajudante', false, t));
  w.iniciar();
  const apps = await w.apps();
  ver('lista apps', apps.length > 5, apps.length + ' apps');
  const comIcone = apps.filter((a) => a.icone.startsWith('app:'));
  ver('extrai ícones', comIcone.length > apps.length / 2, comIcone.length + ' ícones');
  const png = comIcone[0] && fs.readFileSync(path.join(w.pastaIcones, comIcone[0].icone.slice(4) + '.png'));
  ver('ícone tem transparência', png && png[25] === 6);
  for (let i = 0; i < 40 && !vivo; i++) await dormir(500);
  ver('lê o volume', !!vivo, JSON.stringify(vivo) + ' (0 se a máquina não tem som)');
  if (vivo?.volume > 0) { w.volume(0.3); await dormir(1500); ver('muda o volume', Math.abs(vivo.volume - 0.3) < 0.02, vivo.volume); }
  const charmap = apps.find((a) => /charmap|character map|mapa de caracteres/i.test(a.ref + a.nome)) || apps.find((a) => /wordpad|paint|notepad/i.test(a.ref + a.nome));
  if (charmap) {
    await w.abrir(charmap.ref); await dormir(6000);
    const j = await w.janelas();
    ver('abre app pelo botão', j.length > 0, charmap.nome + ' -> ' + JSON.stringify(j));
    ver('percebe o app em foco', processos.length > 0, processos.join(', '));
    for (const x of j) if (/charmap|wordpad|mspaint|notepad/.test(x.processo)) spawn('taskkill', ['/im', x.processo + '.exe', '/f']);
  } else ver('achou um app para abrir', false, apps.map((a) => a.nome).join(', '));
  w.parar();
  process.exit(falhas.length ? 1 : 0);
})();
