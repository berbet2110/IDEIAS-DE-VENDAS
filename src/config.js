// Guarda e valida a configuração do usuário (perfis, botões e tema).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const CONTROLES = ['volume', 'mudo', 'mic', 'play', 'proxima', 'anterior', 'clipe', 'print', 'desktop', 'bloquear', 'tarefas'];
const novoId = () => crypto.randomBytes(5).toString('hex');
const ctl = (ref) => ({ id: novoId(), tipo: 'controle', ref });

function padrao() {
  return {
    token: crypto.randomBytes(12).toString('hex'),
    tema: 'escuro',
    semeado: false,
    perfis: [
      { id: 'inicio', nome: 'Início', cor: '#3f8f9b', icone: 'ui:casa', processos: [], botoes: ['volume', 'play', 'proxima', 'mic'].map(ctl) },
      { id: novoId(), nome: 'Valorant', cor: '#FA4454', icone: 'marca:valorant', processos: ['valorant-win64-shipping'], botoes: ['volume', 'mic', 'clipe', 'play', 'proxima'].map(ctl) },
      { id: novoId(), nome: 'OBS', cor: '#8b8fa3', icone: 'marca:obsstudio', processos: ['obs64'], botoes: ['volume', 'mic', 'mudo', 'print'].map(ctl) },
    ],
  };
}

const texto = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const cor = (v, alt) => (/^#[0-9a-f]{6}$/i.test(v) ? v : alt);
const icone = (v) => (/^(ui|marca):[a-z]+$/.test(v) || /^app:[0-9a-f]{40}$/.test(v) ? v : 'ui:janela');

function limparPerfis(lista) {
  if (!Array.isArray(lista) || !lista.length) throw new Error('perfis inválidos');
  const perfis = lista.slice(0, 40).map((p) => ({
    id: texto(p.id, 40) || novoId(),
    nome: texto(p.nome, 40) || 'Sem nome',
    cor: cor(p.cor, '#3f8f9b'),
    icone: icone(p.icone),
    processos: (Array.isArray(p.processos) ? p.processos : []).slice(0, 10).map((x) => texto(x, 120).toLowerCase()).filter(Boolean),
    botoes: (Array.isArray(p.botoes) ? p.botoes : []).slice(0, 60).flatMap((b) => {
      const id = texto(b.id, 40) || novoId();
      if (b.tipo === 'controle') return CONTROLES.includes(b.ref) ? [{ id, tipo: 'controle', ref: b.ref }] : [];
      if (b.tipo !== 'app' || !texto(b.ref, 500)) return [];
      return [{ id, tipo: 'app', ref: texto(b.ref, 500), nome: texto(b.nome, 60) || 'App', cor: cor(b.cor, '#5a6670'), icone: icone(b.icone) }];
    }),
  }));
  if (!perfis.some((p) => p.id === 'inicio')) throw new Error('o perfil Início é obrigatório');
  return perfis;
}

class Config {
  constructor(pasta) {
    fs.mkdirSync(pasta, { recursive: true });
    this.arquivo = path.join(pasta, 'palma.json');
    try {
      const d = JSON.parse(fs.readFileSync(this.arquivo, 'utf8'));
      if (!/^[0-9a-f]{24}$/.test(d.token)) throw new Error('token inválido');
      this.dados = { token: d.token, tema: d.tema === 'claro' ? 'claro' : 'escuro', semeado: !!d.semeado, perfis: limparPerfis(d.perfis) };
    } catch (e) {
      // Arquivo existente mas ilegível: guarda uma cópia em vez de apagar o trabalho do usuário.
      if (e.code !== 'ENOENT') fs.renameSync(this.arquivo, this.arquivo + '.' + Date.now() + '.bak');
      this.dados = padrao();
      this.gravar();
    }
  }
  atualizar({ perfis, tema, semeado }) {
    if (perfis) this.dados.perfis = limparPerfis(perfis);
    if (tema) this.dados.tema = tema === 'claro' ? 'claro' : 'escuro';
    if (semeado) this.dados.semeado = true;
    this.gravar();
  }
  gravar() {
    fs.writeFileSync(this.arquivo + '.tmp', JSON.stringify(this.dados, null, 2));
    fs.renameSync(this.arquivo + '.tmp', this.arquivo);
  }
}

module.exports = { Config, CONTROLES, limparPerfis };
