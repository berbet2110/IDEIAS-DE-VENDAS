const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/logica');
const apps = [
  { id: 'com.squirrel.Discord.Discord', nome: 'Discord', exe: 'C:\\D\\Update.exe' }, { id: 'Chrome', nome: 'Google Chrome', exe: 'C:\\G\\chrome.exe' },
  { id: 'com.squirrel.Slack.slack', nome: 'Slack', exe: 'C:\\S\\Update.exe' }, { id: 'Microsoft.Windows.Explorer', nome: 'Explorador', exe: '' },
];
test('liga janelas aos apps certos', () => {
  assert.equal(L.acharApp({ aumid: 'com.squirrel.Discord.Discord', exe: 'C:\\D\\app\\Discord.exe' }, apps).nome, 'Discord');
  assert.equal(L.acharApp({ aumid: '', exe: 'c:\\g\\CHROME.exe' }, apps).nome, 'Google Chrome');
  assert.equal(L.acharApp({ aumid: '', exe: 'C:\\Windows\\explorer.exe' }, apps).nome, 'Explorador');
  assert.equal(L.acharApp({ aumid: '', exe: 'C:\\X\\Update.exe' }, apps), undefined);
});
test('dock junta fixados e abertos sem repetir', () => {
  const d = L.montarDock(['Chrome'], apps, [{ h: 9, exe: 'C:\\X\\jogo.exe', titulo: 'Jogo' }, { h: 5, aumid: 'Chrome', titulo: 'b' }, { h: 2, aumid: 'Chrome', titulo: 'a' }], 5);
  assert.deepEqual(d.map((i) => [i.nome, i.fixo, i.ativa, i.janelas.map((j) => j.h)]), [['Google Chrome', true, true, [2, 5]], ['jogo', false, false, [9]]]);
});
test('clique abre, foca, alterna e minimiza', () => {
  const j = (...h) => ({ id: 'x', janelas: h.map((n) => ({ h: n })) });
  assert.deepEqual(L.acaoDoClique(j(), 0), { t: 'abrir', id: 'x' });
  assert.deepEqual(L.acaoDoClique(j(1), 9), { t: 'focar', h: 1 });
  assert.deepEqual(L.acaoDoClique(j(1), 1), { t: 'minimizar', h: 1 });
  assert.deepEqual(L.acaoDoClique(j(1, 2), 2), { t: 'focar', h: 1 });
});
test('some em tela cheia, mas não com janela maximizada', () => {
  const tela = { x: 0, y: 0, width: 1920, height: 1080 }, dock = { x: 600, y: 990, width: 700, height: 90 };
  const r = (f, esconder = false) => L.deveEsconder({ foco: f, tela, dock, esconder });
  assert.equal(r({ ret: tela, maximizada: false }), 'total');
  assert.equal(r({ ret: tela, maximizada: false, mesa: true }), false);
  assert.equal(r({ ret: tela, maximizada: true }), false);
  assert.equal(r({ ret: tela, maximizada: true }, true), 'auto');
  const pequena = { x: 0, y: 0, width: 800, height: 600 };
  assert.equal(r({ ret: pequena }, true), false);
  assert.equal(r({ ret: pequena, atras: true }, true), 'auto');
  assert.equal(r({ ret: tela, mesa: true, atras: true }, true), 'auto');
  assert.equal(r({ ret: pequena, atras: true }), false);
  assert.equal(r({ ret: pequena, cheia: true }), 'total');
  assert.equal(L.limparConfig({ autoEsconder: false }).esconder, true);
});
test('configuração inválida volta ao padrão', () => {
  const c = L.limparConfig({ cor: 'red', tamanho: 999, icones: '?', fixos: ['a', 'a', 3] });
  assert.deepEqual([c.cor, c.tamanho, c.icones, c.fixos, c.widgets.notas], ['#3f8f9b', 72, 'original', ['a'], { on: false }]);
});
