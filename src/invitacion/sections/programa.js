// Programa de la celebración (evento.itinerario): una línea de tiempo vertical
// con la hora a la izquierda y el momento a la derecha, unidos por un hilo fino
// del color del tema. El momento con "destacado" (p. ej. la entrada de la
// quinceañera) lleva un punto relleno; los demás, un punto hueco.
import { horaTexto } from '../../lib/fechas.js';
import { html, crudo } from '../../lib/dom.js';

export function montar(contenedor, { evento }) {
  const momentos = evento.itinerario ?? [];
  if (!momentos.length) return contenedor.remove();
  contenedor.className = 'programa';
  contenedor.innerHTML = html`
    <p class="ev-etiqueta">${evento.textos?.programaEtiqueta ?? 'La noche'}</p>
    <h2 class="ev-titulo">${evento.textos?.programa ?? 'Programa'}</h2>
    <ol class="programa__lista">
      ${momentos.map((m) => crudo(html`<li class="programa__momento${m.destacado ? ' programa__momento--destacado' : ''}">
        <span class="programa__hora">${horaTexto(m.hora)}</span>
        <span class="programa__punto" aria-hidden="true"></span>
        <span class="programa__titulo">${m.titulo}</span>
      </li>`))}
    </ol>`;
}
