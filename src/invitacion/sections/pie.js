// Pie: nombres, fecha en números y crédito de las fotos.
import { fechaNumerica } from '../../lib/fechas.js';
import { html, crudo } from '../../lib/dom.js';
import { rutaAdorno, nombreEnSuLetra } from '../adornos.js';

export function montar(contenedor, { evento }) {
  contenedor.className = 'pie';
  contenedor.innerHTML = html`
    <span class="pie__sello" aria-hidden="true">${evento.tema?.monograma ?? ''}</span>
    <p class="pie__nombres">${nombreEnSuLetra(evento) ? crudo(nombreEnSuLetra(evento)) : evento.titulo}</p>
    <p class="pie__fecha">${fechaNumerica(evento.fecha, { zona: evento.zonaHoraria }).replaceAll('/', ' · ')}</p>
    ${evento.creditoFotos ? crudo(html`<p class="pie__credito">Fotos: ${evento.creditoFotos}</p>`) : ''}
    <p class="pie__credito">Invitación: RamoStudio</p>
    ${evento.adornos?.pradera ? crudo(html`<img class="pie__pradera" src="${rutaAdorno(evento.slug, evento.adornos.pradera)}" alt="" aria-hidden="true" loading="lazy">`) : ''}`;
}
