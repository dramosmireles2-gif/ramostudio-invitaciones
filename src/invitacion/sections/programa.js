// Programa de la celebración (evento.itinerario): una línea de tiempo con la
// hora y el momento unidos por un hilo fino del color del tema. El momento con
// "destacado" (p. ej. la entrada de la quinceañera) lleva un punto relleno.
// Con tema.programa "zigzag", los momentos van de un lado y otro del hilo, cada
// uno con su icono dibujado a una línea (momento.icono: iglesia, copas, corona,
// vals, cena, fiesta).
import { horaTexto } from '../../lib/fechas.js';
import { html, crudo } from '../../lib/dom.js';

const ICONOS = {
  iglesia: 'M12 2v4M10 4h4M6 21V10.5L12 6l6 4.5V21M3 21h18M10 21v-3.5a2 2 0 0 1 4 0V21M12 11.5v.01',
  copas: 'M5 3h5l-.4 4.6a2.1 2.1 0 0 1-4.2 0L5 3zM7.5 9.7V18M5 18h5M14.5 3.6l4.8 1.3-1.6 4.4a2.1 2.1 0 0 1-4-1.1l.8-4.6zM15.6 10l-2.1 7.8M11.6 17l4.6 1.3',
  corona: 'M3 17.5 4.5 8l4.2 4L12 5l3.3 7 4.2-4 1.5 9.5zM3.5 20.5h17M12 14.5v.01',
  vals: 'M9 17.5V6l10-2v11.5M9 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM9 9.5l10-2',
  cena: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM3 3.5V8a2 2 0 0 0 2 2v10.5M5 3.5V7.5M21 3.5c-1.6 1-2.2 3-2.2 5.2v2.3H21v9.5',
  fiesta: 'M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7zM18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7zM5.5 2.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z',
};

const icono = (nombre) => (ICONOS[nombre]
  ? `<svg class="programa__icono" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONOS[nombre]}"/></svg>`
  : '');

export function montar(contenedor, { evento }) {
  const momentos = evento.itinerario ?? [];
  if (!momentos.length) return contenedor.remove();
  const zigzag = evento.tema?.programa === 'zigzag';
  contenedor.className = `programa${zigzag ? ' programa--zigzag' : ''}`;
  contenedor.innerHTML = html`
    <p class="ev-etiqueta">${evento.textos?.programaEtiqueta ?? 'La noche'}</p>
    <h2 class="ev-titulo">${evento.textos?.programa ?? 'Programa'}</h2>
    <ol class="programa__lista">
      ${momentos.map((m) => crudo(zigzag
        ? html`<li class="programa__momento${m.destacado ? ' programa__momento--destacado' : ''}">
          <span class="programa__punto" aria-hidden="true"></span>
          <div class="programa__tarjeta">
            ${crudo(icono(m.icono))}
            <span class="programa__hora">${horaTexto(m.hora)}</span>
            <span class="programa__titulo">${m.titulo}</span>
          </div>
        </li>`
        : html`<li class="programa__momento${m.destacado ? ' programa__momento--destacado' : ''}">
          <span class="programa__hora">${horaTexto(m.hora)}</span>
          <span class="programa__punto" aria-hidden="true"></span>
          <span class="programa__titulo">${m.titulo}</span>
        </li>`))}
    </ol>`;
}
