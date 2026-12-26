import { $, ui, tema, vidroDaJanela } from './comum.js';
vidroDaJanela($('caixa'));
orla.ouvir((t, d) => {
  if (t === 'estado') {
    tema(d.config); const v = d.volume, zero = v.mudo || !v.volume;
    $('ic').replaceChildren(ui(zero ? 'mudo' : 'volume')); $('nivel').style.width = v.volume * 100 + '%'; $('pct').textContent = Math.round(v.volume * 100); document.body.classList.toggle('mudo', v.mudo);
  }
  if (t === 'mostrar') document.body.classList.add('on');
  if (t === 'sumir') document.body.classList.remove('on');
});
