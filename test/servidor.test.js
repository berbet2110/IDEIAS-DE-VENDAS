const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const WebSocket = require('ws');
const { Config } = require('../src/config');
const { Simulado } = require('../src/simulado');
const { criarServidor } = require('../src/servidor');

async function montar(t) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'palma-'));
  const config = new Config(pasta), plataforma = new Simulado();
  const s = await criarServidor({ config, plataforma, porta: 0 });
  t.after(() => s.fechar());
  const ligar = (k) => {
    const ws = new WebSocket(`ws://127.0.0.1:${s.porta}/?k=${k}`), fila = [], espera = [];
    ws.on('message', (d) => { const m = JSON.parse(d); const i = espera.findIndex((e) => e.f(m)); i < 0 ? fila.push(m) : espera.splice(i, 1)[0].ok(m); });
    ws.pegar = (f) => { const i = fila.findIndex(f); return i >= 0 ? Promise.resolve(fila.splice(i, 1)[0]) : new Promise((ok) => espera.push({ f, ok })); };
    ws.mandar = (m) => ws.send(JSON.stringify(m));
    return ws;
  };
  return { s, config, plataforma, ligar, pasta, admin: new URL(s.urlPc).searchParams.get('k') };
}
const e = (m) => m.t === 'estado';

test('recusa quem não leu o QR code', async (t) => {
  const { ligar } = await montar(t);
  assert.equal(await new Promise((ok) => ligar('errado').on('close', ok)), 4401);
});
test('celular aperta botões, mas não edita nem executa outra coisa', async (t) => {
  const { ligar, config, plataforma } = await montar(t);
  const c = ligar(config.dados.token), est = await c.pegar(e);
  const antes = JSON.stringify(config.dados);
  c.mandar({ t: 'salvar', perfis: [{ id: 'inicio', botoes: [] }] });
  c.mandar({ t: 'apertar', id: 'calc.exe', ref: 'calc.exe' });
  const mic = est.perfis[0].botoes.find((b) => b.ref === 'mic');
  c.mandar({ t: 'apertar', id: mic.id });
  await c.pegar((m) => m.t === 'feito');
  assert.deepEqual(plataforma.feitos, ['mic']);
  assert.equal(JSON.stringify(config.dados), antes);
});
test('troca de perfil sozinho e respeita a escolha manual', async (t) => {
  const { ligar, config, plataforma } = await montar(t);
  const c = ligar(config.dados.token), est = await c.pegar(e);
  const val = est.perfis[1].id, obs = est.perfis[2].id;
  plataforma.emit('processo', 'valorant-win64-shipping');
  assert.equal((await c.pegar(e)).ativo, val);
  c.mandar({ t: 'perfil', id: obs });
  assert.equal((await c.pegar(e)).ativo, obs);
  plataforma.emit('processo', 'explorer');
  assert.equal((await c.pegar(e)).ativo, 'inicio');
});
test('o que o PC salva chega no celular e fica gravado', async (t) => {
  const { ligar, config, admin, pasta } = await montar(t);
  const c = ligar(config.dados.token), pc = ligar(admin);
  await c.pegar(e); const est = await pc.pegar(e);
  est.perfis[0].botoes.push({ id: 'novo', tipo: 'app', ref: 'demo.Discord', nome: 'Discord', cor: '#5865F2', icone: 'marca:discord' });
  pc.mandar({ t: 'salvar', perfis: est.perfis });
  assert.equal((await c.pegar(e)).perfis[0].botoes.at(-1).nome, 'Discord');
  assert.equal(new Config(pasta).dados.perfis[0].botoes.at(-1).ref, 'demo.Discord');
});
test('não entrega arquivos fora da pasta pública', async (t) => {
  const { s } = await montar(t);
  const r = await fetch(`http://127.0.0.1:${s.porta}/..%2f..%2fpackage.json`);
  assert.notEqual(r.status, 200);
});
test('config estragada vira cópia de segurança', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'palma-'));
  fs.writeFileSync(path.join(pasta, 'palma.json'), '{estragado');
  assert.equal(new Config(pasta).dados.perfis[0].id, 'inicio');
  assert.ok(fs.readdirSync(pasta).some((f) => f.endsWith('.bak')));
});
