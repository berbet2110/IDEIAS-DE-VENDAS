// Vidro líquido: um shader curva e desfoca o papel de parede atrás de cada painel.
// (O Windows não deixa uma janela ler o que está atrás dela, então usamos o papel de parede no lugar exato.)
const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const FS = `precision highp float;
uniform sampler2D nitido, fosco; uniform vec2 tam, pos, tela; uniform float raio, dpr, lente, brilho, transp, nevoa, claro; uniform vec3 cor;
float caixa(vec2 p, vec2 m, float r){ vec2 q = abs(p) - m + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 pega(vec2 s){ vec2 u = clamp(s / tela, .001, .999); return mix(texture2D(nitido, u).rgb, texture2D(fosco, u).rgb, nevoa); }
float luz(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
void main(){
  vec2 q = vec2(gl_FragCoord.x, tam.y * dpr - gl_FragCoord.y) / dpr, m = tam * .5, p = q - m;
  float d = caixa(p, m, raio);
  vec2 n = normalize(vec2(caixa(p + vec2(.5, 0.), m, raio) - caixa(p - vec2(.5, 0.), m, raio), caixa(p + vec2(0., .5), m, raio) - caixa(p - vec2(0., .5), m, raio)) + 1e-5);
  // Perfil de gota: plano no meio, curva cada vez mais forte perto da borda.
  float aba = min(min(m.x, m.y), 10. + 30. * lente), t = clamp(1. + d / aba, 0., 1.), curva = 1. - sqrt(max(0., 1. - t * t));
  vec2 desvio = -n * curva * aba * 2.6 * lente, s = pos + q;
  vec3 c = vec3(pega(s + desvio * .93).r, pega(s + desvio).g, pega(s + desvio * 1.07).b);
  c = mix(vec3(luz(c)), c, 1.25);
  // Garante leitura: segura as áreas claras no tema escuro e levanta as escuras no claro.
  float L = luz(c), lim = claro > .5 ? .7 : .44, miolo = 1. - .75 * t * t * t;
  if (claro < .5 && L > lim) c *= mix(1., (lim + (L - lim) * .12) / L, miolo);
  if (claro > .5 && L < lim) c = mix(c, vec3(1.), (lim - L) / (1. - L) * miolo);
  c = mix(cor, c, transp);
  // Reflexo: linha fina e brilho interno virados para a luz, que vem de cima à esquerda.
  float lado = dot(n, normalize(vec2(-.55, -.85))), linha = smoothstep(-1.8, -.7, d);
  c += brilho * (linha * (.12 + .75 * pow(abs(lado), 2.)) + t * t * t * .2 * max(lado, 0.) + t * t * .07 * max(-lado, 0.));
  float a = clamp(.5 - d * dpr, 0., 1.);
  gl_FragColor = vec4(clamp(c, 0., 1.) * a, a);
}`;

let versao = 0;
let gl, u = {}, img, texturas = new Map(), falhou = false;
const paineis = new Set();
function preparar() {
  if (gl || falhou) return;
  gl = document.createElement('canvas').getContext('webgl', { premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) { falhou = true; return; }
  const pr = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(pr, h); }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
  for (const n of ['nitido', 'fosco', 'tam', 'pos', 'tela', 'raio', 'dpr', 'lente', 'brilho', 'transp', 'nevoa', 'claro', 'cor']) u[n] = gl.getUniformLocation(pr, n);
  gl.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; texturas.clear(); setTimeout(refazer, 300); setTimeout(refazer, 2000); });
}
function textura(fonte) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fonte);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
// O desfoque é calculado uma vez por valor e guardado; arrastar o controle não pesa.
function fosca(px) {
  const k = Math.round(px);
  if (!texturas.has(k)) {
    if (texturas.size > 8) { const [v, t] = [...texturas].find(([x]) => x !== 0); gl.deleteTexture(t); texturas.delete(v); }
    if (!k) texturas.set(0, textura(img));
    else { const c = document.createElement('canvas'), f = 4; c.width = img.naturalWidth / f; c.height = img.naturalHeight / f; const x = c.getContext('2d'), b = k * c.width / 1920; x.filter = `blur(${b}px)`; x.drawImage(img, -b * 2, -b * 2, c.width + b * 4, c.height + b * 4); texturas.set(k, textura(c)); }
  }
  return texturas.get(k);
}
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16) / 255);
export const redesenhar = () => { for (const f of [...paineis]) f(); };
/* Depois de suspender ou de a placa de vídeo reiniciar, os desenhos somem e precisam ser refeitos. */
export const refazer = () => { versao++; falhou = false; redesenhar(); };
export function trocarPapel(url) { const i = new Image(); i.onload = () => { img = i; versao++; if (gl) for (const t of texturas.values()) gl.deleteTexture(t); texturas.clear(); redesenhar(); }; i.src = url; }

/* lugar() devolve { cfg, x, y, w, h }: onde a janela está na tela e o tamanho da tela. */
export function vidro(painel, lugar) {
  const tela = document.createElement('canvas'); tela.className = 'fv'; tela.setAttribute('aria-hidden', 'true');
  let visto = false, feito = '';
  const f = () => {
    if (!painel.isConnected) { if (visto) { paineis.delete(f); obs.disconnect(); } return; }
    visto = true;
    const d = lugar(), on = !!(d && img && d.cfg.material === 'vidro');
    if (on) preparar();
    painel.classList.toggle('vidro', on && !falhou);
    if (!on || falhou) { tela.remove(); feito = ''; return; }
    if (!tela.isConnected) painel.prepend(tela);
    const r = painel.getBoundingClientRect(), k = devicePixelRatio, W = Math.round(r.width * k), H = Math.round(r.height * k), c = d.cfg;
    if (!W || !H) return;
    const canto = getComputedStyle(painel).borderTopLeftRadius, chave = [versao, W, H, r.left, r.top, d.x, d.y, d.w, d.h, canto, c.desfoque, c.lente, c.brilho, c.transparencia, c.tinta, c.cor, c.tema].join();
    if (chave === feito) return;
    feito = chave;
    if (gl.canvas.width < W || gl.canvas.height < H) { gl.canvas.width = Math.max(gl.canvas.width, W); gl.canvas.height = Math.max(gl.canvas.height, H); }
    gl.viewport(0, 0, W, H);
    const nitida = fosca(0), turva = fosca(Math.max(1, c.desfoque));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, nitida); gl.uniform1i(u.nitido, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, turva); gl.uniform1i(u.fosco, 1); gl.activeTexture(gl.TEXTURE0);
    const escala = d.w / screen.width, raio = Math.min(parseFloat(canto) || 0, r.width / 2, r.height / 2);
    gl.uniform2f(u.tam, W / k, H / k); gl.uniform2f(u.pos, d.x + r.left, d.y + r.top); gl.uniform2f(u.tela, d.w, d.h);
    const base = c.tema === 'claro' ? [.98, .99, .99] : [.06, .08, .09], cor = rgb(c.cor);
    for (const [n, v] of [['raio', raio], ['dpr', k], ['lente', c.lente * Math.max(.5, Math.min(1, escala * 1.6))], ['brilho', c.brilho], ['transp', c.transparencia], ['nevoa', c.desfoque ? 1 : 0], ['claro', c.tema === 'claro' ? 1 : 0]]) gl.uniform1f(u[n], v);
    gl.uniform3fv(u.cor, base.map((b, i) => b + (cor[i] - b) * Math.min(1, c.tinta * 1.6)));
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; }
    const x = tela.getContext('2d'); x.clearRect(0, 0, W, H); x.drawImage(gl.canvas, 0, gl.canvas.height - H, W, H, 0, 0, W, H);
  };
  const obs = new ResizeObserver(f); obs.observe(painel); paineis.add(f);
  return f;
}
/* Vidro de uma janela da Orla, que acompanha a posição dela na tela. */
export function vidroDaJanela(painel, ajuste = (c) => c) {
  let e, l;
  const f = vidro(painel, () => e?.tela && l && { cfg: ajuste(e.config), x: l.x - e.tela.x, y: l.y - e.tela.y, w: e.tela.width, h: e.tela.height });
  orla.ouvir((t, d) => { if (t === 'estado') e = d; else if (t === 'lugar') l = d; else return; setTimeout(f); }); // depois que a tela aplicou cantos e tamanho
  return f;
}
orla.ouvir((t, d) => { if (t === 'papel') trocarPapel(d); if (t === 'refazer') refazer(); if (t === 'ping') orla.mandar('pong'); });
