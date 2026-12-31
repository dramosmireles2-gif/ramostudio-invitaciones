// Álbum con retos (evento.album): presenta el juego de fotos por mesa y lleva
// a /album/. El día del evento cada mesa tiene su QR con el enlace directo.
import { rutaAlbum } from '../../lib/links.js';
import { html, crudo } from '../../lib/dom.js';
import { textos } from '../../lib/textos.js';

export function montar(contenedor, { evento }) {
  const retos = evento.album?.retos ?? [];
  if (!retos.length) return contenedor.remove();
  contenedor.className = 'album-inv';
  contenedor.innerHTML = html`
    <p class="ev-etiqueta">El día de ${textos(evento).evento}</p>
    <h2 class="ev-titulo">Retos de fotos por mesa</h2>
    <p class="album-inv__texto">En tu mesa habrá un código QR. Escanéalo, cumple los retos con tu mesa y suma puntos. Todas las fotos se quedan en el álbum de ${evento.titulo}.</p>
    <ul class="album-inv__retos">${retos.slice(0, 3).map((r) => crudo(html`<li>${r.titulo}<span>+${r.puntos}</span></li>`))}</ul>
    <a class="btn btn--full" href="${rutaAlbum(evento.slug)}">Ver los retos y el álbum</a>`;
}
