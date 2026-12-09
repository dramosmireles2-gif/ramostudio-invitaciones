// Pie: sello, despedida, nombres, fecha en números, crédito de las fotos y la
// firma de RamoStudio (el logo enlaza a la web, con la invitación como origen).
import { fechaNumerica } from '../../lib/fechas.js';
import { html, crudo } from '../../lib/dom.js';
import { textos } from '../../lib/textos.js';
import { SITIO_URL } from '../../config.js';
import { rutaAdorno, nombreEnSuLetra } from '../adornos.js';

export function montar(contenedor, { evento }) {
  const { despedida } = textos(evento);
  const abeja = evento.adornos?.abejas?.[0];
  const sitio = `${SITIO_URL}/?utm_source=invitacion&utm_medium=pie&utm_campaign=${encodeURIComponent(evento.slug)}`;
  contenedor.className = 'pie';
  contenedor.innerHTML = html`
    <div class="pie__sello-caja" aria-hidden="true">
      <span class="pie__sello"><span class="pie__monograma">${evento.tema?.monograma ?? ''}</span></span>
      ${abeja ? crudo(html`<img class="pie__abeja" src="${rutaAdorno(evento.slug, abeja)}" alt="" loading="lazy">`) : ''}
    </div>
    ${despedida ? crudo(html`<p class="pie__despedida">${despedida}</p>`) : ''}
    <p class="pie__nombres">${nombreEnSuLetra(evento) ? crudo(nombreEnSuLetra(evento)) : evento.titulo}</p>
    <p class="pie__fecha">${fechaNumerica(evento.fecha, { zona: evento.zonaHoraria }).replaceAll('/', ' · ')}</p>
    ${evento.creditoFotos ? crudo(html`<p class="pie__credito">Fotos: ${evento.creditoFotos}</p>`) : ''}
    <a class="pie__firma" href="${sitio}" target="_blank" rel="noopener">
      <span class="pie__firma-etiqueta">Invitación digital por</span>
      <span class="pie__logo" role="img" aria-label="RamoStudio"></span>
      <span class="pie__firma-cta">¿Quieres una así? Conócenos</span>
    </a>
    ${evento.adornos?.pradera ? crudo(html`<img class="pie__pradera" src="${rutaAdorno(evento.slug, evento.adornos.pradera)}" alt="" aria-hidden="true" loading="lazy">`) : ''}`;
}
