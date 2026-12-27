// Portada: foto de la pareja, nombres (y evento.nombreCompleto, si lo hay, en
// etiqueta bajo el nombre), fecha, hora y ciudad. Con la cuenta
// regresiva, cabe en los dos primeros pantallazos (quién, cuándo, dónde).
// Con tema.portada "hoja", el texto va en una hoja de papel con pespunte que se
// monta sobre la orilla de abajo de la foto (sin recortarla).
// Con tema.portada "acuarela", es la invitación del cliente hecha página: su
// arte alrededor (ver adornos.js), la fecha en números y los botones
// "Ubicación" y "Confirma aquí", como en su diseño impreso.
import { fechaInvitacion, fechaNumerica, horaTexto } from '../../lib/fechas.js';
import { imagen } from '../../lib/imagenes.js';
import { html, crudo } from '../../lib/dom.js';
import { textos } from '../../lib/textos.js';
import { adornosPortada, nombreEnSuLetra } from '../adornos.js';

function acuarela(contenedor, evento) {
  const t = textos(evento);
  const sede = evento.sedes?.[0];
  // 26/12/2026 → 26.12.26
  const [d, m, a] = fechaNumerica(evento.fecha, { zona: evento.zonaHoraria }).split('/');
  const nombre = nombreEnSuLetra(evento);
  contenedor.className = 'portada portada--acuarela';
  contenedor.innerHTML = html`
    ${crudo(adornosPortada(evento))}
    <div class="portada__texto">
      <p class="portada__tipo">${t.etiqueta}</p>
      ${t.intro ? crudo(html`<p class="portada__intro">${t.intro}</p>`) : ''}
      <h1 class="portada__nombres${nombre ? ' portada__nombres--imagen' : ''}" tabindex="-1">${nombre ? crudo(nombre) : ''}<span class="${nombre ? 'sr-only' : ''}">${evento.titulo}</span></h1>
      <p class="portada__fecha" aria-label="${fechaInvitacion(evento.fecha, evento.zonaHoraria)}">${d}.${m}.${a.slice(-2)}</p>
      <p class="portada__hora">${horaTexto(evento.hora)}</p>
      ${sede ? crudo(html`<p class="portada__sede">${sede.nombre}</p>`) : ''}
      <div class="portada__botones">
        ${sede ? crudo(html`<a class="pildora" href="#donde">Ubicación</a>`) : ''}
        <a class="pildora" href="#confirmar">Confirma aquí</a>
      </div>
    </div>`;
}

export function montar(contenedor, { evento }) {
  if (evento.tema?.portada === 'acuarela') return acuarela(contenedor, evento);
  const foto = evento.fotos?.portada;
  contenedor.className = `portada${foto && evento.tema?.portada === 'hoja' ? ' portada--hoja' : ''}`;
  contenedor.innerHTML = html`
    ${foto ? crudo(imagen(evento.slug, foto, { clase: 'portada__foto', prioridad: true })) : ''}
    <div class="portada__texto">
      <p class="ev-etiqueta">${textos(evento).etiqueta}</p>
      <h1 class="portada__nombres" tabindex="-1">${evento.titulo}</h1>
      ${evento.nombreCompleto ? crudo(html`<p class="portada__nombre-completo">${evento.nombreCompleto}</p>`) : ''}
      <p class="portada__fecha">${fechaInvitacion(evento.fecha, evento.zonaHoraria)}</p>
      <span class="ev-filete" aria-hidden="true"></span>
      <p class="portada__lugar">${horaTexto(evento.hora)}${evento.ciudad ? ` · ${evento.ciudad}` : ''}</p>
      ${evento.textos?.portadaBoton ? crudo(html`<a class="btn btn--secondary portada__boton" href="#confirmar">${evento.textos.portadaBoton}</a>`) : ''}
    </div>`;
}
