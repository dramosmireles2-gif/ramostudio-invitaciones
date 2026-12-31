// Vista "Más" del panel (diseño de Claude Design, PanelMas.jsx): menú de las
// demás secciones, "Ver mi invitación" y "Cerrar sesión".
import { rutaInvitacion } from '../../lib/links.js';
import { html, crudo } from '../../lib/dom.js';
import { wordmark, plural } from '../../lib/ui.js';
import { salir } from '../auth.js';
import { salirDemo } from '../demo.js';

export async function montar(destino, { evento, data, demo }) {
  const [familias, mensajes] = await Promise.all([data.getFamilias(evento.id), data.getMensajes(evento.id)]);
  // Solo lo que su invitación tiene: sin sección de regalos, no hay mesa de
  // regalos que ajustar; sin mensajes, no hay mensajes que leer.
  const tiene = (s) => !evento.secciones || evento.secciones.includes(s);
  const extras = [
    tiene('frase') && 'su frase',
    tiene('vestimenta') && 'vestimenta',
    tiene('cancion') && 'canción',
  ].filter(Boolean);
  const opciones = [
    evento.album?.retos?.length && ['album', 'Álbum con retos', 'Las fotos de cada mesa y sus códigos QR'],
    tiene('mensajes') && ['mensajes', 'Mensajes de sus invitados', mensajes.length ? plural(mensajes.length, 'mensaje', 'mensajes') : 'Aún no hay mensajes'],
    ['actividad', 'Actividad reciente', familias.length ? 'Quién abrió y quién confirmó' : 'Aquí verán quién abre su invitación'],
    tiene('regalos') && ['regalos', 'Mesa de regalos', 'Tiendas y cuentas en su invitación'],
    ['datos-evento', 'Datos de su invitación', `Fecha, lugares y fecha límite${extras.length ? `; ${new Intl.ListFormat('es-MX').format(extras)}` : ''}`],
    ['exportar', 'Exportar lista a Excel', 'Para el salón o su coordinadora'],
  ].filter(Boolean);
  const el = document.createElement('div');
  el.className = 'mas';
  el.innerHTML = html`
    <nav class="sheet mas__menu" aria-label="Más secciones">${opciones.map(([id, titulo, sub]) => crudo(html`
      <a class="mas__opcion" href="#${id}"><span class="mas__opcion-titulo">${titulo}</span><span class="t-meta">${sub}</span></a>`))}</nav>
    <a class="btn btn--secondary btn--full" href="${rutaInvitacion(evento.slug)}" target="_blank" rel="noopener">Ver mi invitación</a>
    <button class="btn btn--quiet mas__salir" type="button" data-salir>${demo ? 'Salir del demo' : 'Cerrar sesión'}</button>
    <div class="mas__marca">${crudo(wordmark({ width: 130, tone: 'tema', tagline: false }))}</div>`;
  el.querySelector('[data-salir]').addEventListener('click', () => (demo ? salirDemo() : salir(evento.slug)));
  destino.append(el);
}
