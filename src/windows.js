// Ponte com o Windows, através de um PowerShell que fica aberto em segundo plano.
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const PS = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const ARGS = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File'];
const IGNORAR = /uninstall|desinstalar|readme|leia-me|release notes|\b(help|ajuda|manual|website|documentation)\b/i;
// O próprio Palma em foco não deve trocar o perfil.
const PROPRIOS = new Set(['palma', 'electron', 'palma-portatil']);

class Windows extends EventEmitter {
  constructor(pasta) {
    super();
    this.pastaIcones = path.join(pasta, 'icones');
    this.pasta = pasta;
    fs.mkdirSync(this.pastaIcones, { recursive: true });
    this.esperandoJanelas = [];
    this.quedas = 0;
  }
  iniciar() {
    const p = (this.ps = spawn(PS, [...ARGS, path.join(__dirname, 'win', 'ajudante.ps1')], { windowsHide: true }));
    let resto = '';
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      const linhas = (resto + d).split(/\r?\n/);
      resto = linhas.pop();
      for (const l of linhas) if (l) this.linha(l);
    });
    let erro = '';
    p.stderr.on('data', (d) => (erro = (erro + d).slice(-600)));
    p.stdin.on('error', () => {});
    p.on('error', (e) => (erro = e.message));
    p.on('close', () => {
      if (this.parado) return;
      if (this.quedas++ < 3) setTimeout(() => !this.parado && this.iniciar(), 1500);
      else this.emit('falha', 'A ligação com o Windows parou. Feche e abra o Palma. ' + erro);
    });
  }
  linha(l) {
    const [tipo, ...v] = l.split('\t');
    if (tipo === 'processo') { const n = v[0].toLowerCase(); if (!PROPRIOS.has(n)) this.emit('processo', n); }
    if (tipo === 'vivo') this.emit('vivo', { volume: Number(v[0]), mudo: v[1] === '1', micMudo: v[2] === '1' });
    if (tipo === 'janelas') {
      const lista = v.filter(Boolean).map((x) => { const i = x.indexOf('|'); return { processo: x.slice(0, i).toLowerCase(), titulo: x.slice(i + 1) }; });
      this.esperandoJanelas.splice(0).forEach((f) => f(lista.filter((j) => !PROPRIOS.has(j.processo))));
    }
  }
  mandar(l) { if (this.ps?.stdin.writable) this.ps.stdin.write(l + '\n'); }
  volume(v) { this.mandar('volume ' + v.toFixed(3)); }
  controle(c) { this.mandar(c); }
  janelas() {
    return new Promise((ok) => {
      const t = setTimeout(() => ok([]), 5000);
      this.esperandoJanelas.push((l) => { clearTimeout(t); ok(l); });
      this.mandar('janelas');
    });
  }
  abrir(appId) {
    return new Promise((ok, falha) => {
      const p = spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'explorer.exe'), ['shell:AppsFolder\\' + appId], { detached: true, stdio: 'ignore' });
      p.on('error', falha);
      p.on('spawn', () => { p.unref(); ok(); });
    });
  }
  apps() {
    const saida = path.join(this.pasta, 'apps.json');
    return new Promise((ok, falha) => {
      execFile(PS, [...ARGS, path.join(__dirname, 'win', 'apps.ps1'), '-Saida', saida, '-Icones', this.pastaIcones], { windowsHide: true, timeout: 180000 }, (e) => {
        if (e) return falha(e);
        try {
          const lista = JSON.parse(fs.readFileSync(saida, 'utf8').replace(/^\uFEFF/, ''));
          ok(lista.filter((a) => a.nome && a.id && !/^https?:/i.test(a.id) && !IGNORAR.test(a.nome)).map((a) => {
            const h = crypto.createHash('sha1').update(a.id).digest('hex');
            return { ref: a.id, nome: a.nome, icone: fs.existsSync(path.join(this.pastaIcones, h + '.png')) ? 'app:' + h : 'ui:janela' };
          }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
        } catch (x) { falha(x); }
      });
    });
  }
  parar() { this.parado = true; this.ps?.kill(); }
}
module.exports = { Windows };
