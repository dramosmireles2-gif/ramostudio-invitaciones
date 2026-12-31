// Modo demo del panel (DEMO_MODE en config.js): el evento demo entra sin login
// y lleva una franja fija arriba con "Quiero la mía", "Reiniciar" y "Salir del
// demo" (para quien ya tiene su propio panel).
import { DEMO_MODE, DEMO_EVENT_SLUG } from '../config.js';
import { enlaceQuieroLaMia } from '../lib/links.js';
import { html } from '../lib/dom.js';
import { abrirConfirmacion } from '../lib/ui.js';
import * as data from '../data/index.js';

// Cierra la sesión del demo y vuelve a su portada. Desde ahí (o con su enlace
// /panel/?e=<slug>) cada pareja entra a su propio panel.
export async function salirDemo() {
  await data.logout();
  location.replace('/demo/');
}

export const esDemo = (evento) => DEMO_MODE && evento.slug === DEMO_EVENT_SLUG;

export function montarFranjaDemo(data) {
  const franja = document.createElement('div');
  franja.className = 'franja-demo';
  franja.innerHTML = html`
    <p class="franja-demo__texto">Estás viendo un demo<span aria-hidden="true"> · </span>
      <a class="franja-demo__whatsapp" href="${enlaceQuieroLaMia()}" target="_blank" rel="noopener">Quiero la mía</a></p>
    <div class="franja-demo__acciones">
      <button class="btn btn--quiet franja-demo__reiniciar" type="button" data-reiniciar>Reiniciar</button>
      <button class="btn franja-demo__salir" type="button" data-salir-demo>Salir del demo</button>
    </div>`;
  franja.querySelector('[data-salir-demo]').addEventListener('click', salirDemo);
  franja.querySelector('[data-reiniciar]').addEventListener('click', () => abrirConfirmacion({
    titulo: '¿Reiniciar el demo?',
    texto: 'Se borran los cambios que hiciste (confirmaciones, mesas, mensajes) y vuelven los datos de ejemplo.',
    confirmar: 'Sí, reiniciar',
    alConfirmar: async () => {
      await data.reiniciarDemo();
      location.hash = 'resumen';
      location.reload();
    },
  }));
  document.body.classList.add('con-franja-demo');
  document.body.prepend(franja);
}
