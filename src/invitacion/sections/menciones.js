// Menciones especiales (evento.menciones: [{ titulo, nombres: [] }]), p. ej.
// "Mis papás" y "Mis padrinos". Cada grupo con su etiqueta y los nombres en
// la serif del tema, uno por línea, separados por el filete del acento.
import { html, crudo } from '../../lib/dom.js';

export function montar(contenedor, { evento }) {
  const grupos = (evento.menciones ?? []).filter((g) => g?.nombres?.length);
  if (!grupos.length) return contenedor.remove();
  contenedor.className = 'menciones';
  contenedor.innerHTML = html`
    ${evento.textos?.mencionesIntro ? crudo(html`<p class="menciones__intro">${evento.textos.mencionesIntro}</p>`) : ''}
    ${grupos.map((g, i) => crudo(html`
      ${i ? crudo('<span class="ev-filete" aria-hidden="true"></span>') : ''}
      <div class="menciones__grupo">
        <h2 class="ev-etiqueta">${g.titulo}</h2>
        ${g.nombres.map((n) => crudo(html`<p class="menciones__nombre">${n}</p>`))}
      </div>`))}`;
}
