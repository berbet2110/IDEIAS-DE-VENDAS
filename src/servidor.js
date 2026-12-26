// Servidor local: entrega as telas e conversa com o celular e com a janela do PC.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const dgram = require('dgram');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const { CONTROLES } = require('./config');

const PUBLICO = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png' };

// Descobre o IP da rede que o PC usa de verdade (ignora placas virtuais). Não envia nenhum pacote.
function ipLocal() {
  return new Promise((ok) => {
    const reserva = () => Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address || '127.0.0.1';
    const s = dgram.createSocket('udp4');
    s.on('error', () => { s.close(); ok(reserva()); });
    s.connect(53, '1.1.1.1', () => { const { address } = s.address(); s.close(); ok(address); });
  });
}

async function criarServidor({ config, plataforma, porta = 4750 }) {
  const adminToken = crypto.randomBytes(16).toString('hex');
  const vivo = { volume: 0.5, mudo: false, micMudo: false };
  let apps = [], appsProntos = false, perfilAuto = 'inicio', perfilManual = null, ultimoProcesso = '';

  const servidor = http.createServer((req, res) => {
    let rota;
    try { rota = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    if (rota === '/') rota = '/celular/index.html';
    if (rota === '/pc') rota = '/pc/index.html';
    const icone = rota.match(/^\/icone\/([0-9a-f]{40})\.png$/);
    const arquivo = icone ? path.join(plataforma.pastaIcones, icone[1] + '.png') : path.join(PUBLICO, path.normalize(rota));
    if (!icone && !arquivo.startsWith(PUBLICO + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(arquivo, (erro, dados) => {
      if (erro) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': icone ? 'max-age=86400' : 'no-cache', 'Referrer-Policy': 'no-referrer' });
      res.end(dados);
    });
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: 512 * 1024 });
  servidor.on('upgrade', (req, socket, head) => {
    const k = new URL(req.url, 'http://x').searchParams.get('k');
    const papel = k === adminToken ? 'pc' : k === config.dados.token ? 'celular' : null;
    // Aceita e fecha com código próprio, para o celular saber que precisa ler o QR code de novo.
    wss.handleUpgrade(req, socket, head, (ws) => (papel ? aoConectar(ws, papel) : ws.close(4401)));
  });

  const enviar = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  const difundir = (m, papel) => { for (const ws of wss.clients) if (!papel || ws.papel === papel) enviar(ws, m); };
  const ativo = () => {
    const id = perfilManual || perfilAuto;
    return config.dados.perfis.some((p) => p.id === id) ? id : 'inicio';
  };
  const estado = () => ({ t: 'estado', perfis: config.dados.perfis, tema: config.dados.tema, semeado: config.dados.semeado, ativo: ativo(), manual: !!perfilManual, vivo });
  const celulares = () => [...wss.clients].filter((w) => w.papel === 'celular' && w.readyState === 1).length;
  let portaAtiva;
  async function conexao() {
    const url = `http://${await ipLocal()}:${portaAtiva}/?k=${config.dados.token}`;
    return { t: 'conexao', url, qr: await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' }), celulares: celulares() };
  }
  const avisarConexao = async () => difundir(await conexao(), 'pc');

  async function aoConectar(ws, papel) {
    ws.papel = papel;
    ws.vivo = true;
    ws.on('pong', () => (ws.vivo = true));
    ws.on('error', () => {});
    ws.on('message', async (bruto) => {
      try { await tratar(ws, JSON.parse(bruto)); } catch (e) { enviar(ws, { t: 'erro', texto: String(e.message || e) }); }
    });
    enviar(ws, estado());
    if (papel === 'pc') {
      enviar(ws, { t: 'apps', apps, prontos: appsProntos });
      enviar(ws, await conexao());
    } else {
      ws.on('close', avisarConexao);
      avisarConexao();
    }
  }

  async function tratar(ws, m) {
    if (m.t === 'volume') {
      const v = Math.min(1, Math.max(0, Number(m.v)));
      if (Number.isFinite(v)) plataforma.volume(v);
      return;
    }
    if (m.t === 'apertar') {
      // O celular só manda o id: ele nunca escolhe o que executar, só aperta botões criados no PC.
      const b = config.dados.perfis.flatMap((p) => p.botoes).find((x) => x.id === m.id);
      if (!b) return;
      if (b.tipo === 'app') await plataforma.abrir(b.ref);
      else if (CONTROLES.includes(b.ref)) await plataforma.controle(b.ref);
      enviar(ws, { t: 'feito', id: b.id });
      return;
    }
    if (m.t === 'perfil') {
      perfilManual = m.id && config.dados.perfis.some((p) => p.id === m.id) ? m.id : null;
      difundir(estado());
      return;
    }
    if (ws.papel !== 'pc') return;
    if (m.t === 'salvar') { config.atualizar({ perfis: m.perfis, tema: m.tema, semeado: m.semeado }); recalcular(); difundir(estado()); }
    if (m.t === 'janelas') enviar(ws, { t: 'janelas', janelas: await plataforma.janelas() });
    if (m.t === 'conexao') enviar(ws, await conexao());
  }

  function recalcular() {
    perfilAuto = config.dados.perfis.find((p) => p.processos.includes(ultimoProcesso))?.id || 'inicio';
  }
  plataforma.on('processo', (nome) => {
    if (nome === ultimoProcesso) return;
    ultimoProcesso = nome;
    const antes = perfilAuto;
    recalcular();
    if (perfilAuto !== antes) { perfilManual = null; difundir(estado()); }
  });
  plataforma.on('vivo', (v) => { Object.assign(vivo, v); difundir({ t: 'vivo', vivo }); });
  plataforma.on('falha', (texto) => difundir({ t: 'erro', texto }, 'pc'));

  const batimento = setInterval(() => {
    for (const ws of wss.clients) { if (!ws.vivo) { ws.terminate(); continue; } ws.vivo = false; ws.ping(); }
  }, 10000);

  // A porta preferida pode estar ocupada por outro programa.
  await new Promise((ok, falha) => {
    let tentativa = 0;
    servidor.on('error', (e) => (e.code === 'EADDRINUSE' && porta && tentativa++ < 10 ? servidor.listen(porta + tentativa, '0.0.0.0') : falha(e)));
    servidor.on('listening', ok);
    servidor.listen(porta, '0.0.0.0');
  });
  portaAtiva = servidor.address().port;
  plataforma.iniciar();
  plataforma.apps().then((l) => { apps = l; }, (e) => difundir({ t: 'erro', texto: 'Não consegui listar os apps: ' + e.message }, 'pc'))
    .finally(() => { appsProntos = true; difundir({ t: 'apps', apps, prontos: true }, 'pc'); });

  return {
    porta: portaAtiva,
    urlPc: `http://127.0.0.1:${portaAtiva}/pc?k=${adminToken}`,
    async fechar() { clearInterval(batimento); plataforma.parar(); for (const w of wss.clients) w.terminate(); await new Promise((r) => servidor.close(r)); },
  };
}

module.exports = { criarServidor };
