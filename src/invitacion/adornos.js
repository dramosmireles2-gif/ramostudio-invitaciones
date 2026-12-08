// Adornos de acuarela (tema.portada "acuarela"): el arte de la propia invitación
// del cliente (ramos, pradera de flores, abejas, panal y el nombre en su letra),
// que vive en eventos/<slug>/fotos/ y se declara en evento.adornos. Aquí solo
// se acomoda; ningún archivo de un evento va escrito en el código.
import { html, crudo } from '../lib/dom.js';

export const rutaAdorno = (slug, archivo) => `/eventos/${slug}/fotos/${archivo}`;

const img = (slug, archivo, clase, extra = '') =>
  html`<img class="${clase}" src="${rutaAdorno(slug, archivo)}" alt="" aria-hidden="true" decoding="async" ${crudo(extra)}>`;

// Panal: hexágonos de línea, como el de la invitación impresa.
function panal(clase, columnas, filas) {
  const r = 26;
  const w = Math.sqrt(3) * r;
  const celdas = [];
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      // Panal "roto": algunas celdas faltan, como en el diseño.
      if ((f * 7 + c * 3) % 5 === 0 && f > 0) continue;
      const cx = w / 2 + c * w + (f % 2 ? w / 2 : 0) + 2;
      const cy = r + f * r * 1.5 + 2;
      const pts = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 180) * (60 * i - 30);
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
      celdas.push(`<polygon points="${pts}"/>`);
    }
  }
  const ancho = w * columnas + w / 2 + 4;
  const alto = r * 1.5 * (filas - 1) + r * 2 + 4;
  return `<svg class="${clase}" viewBox="0 0 ${ancho.toFixed(0)} ${alto.toFixed(0)}" aria-hidden="true">${celdas.join('')}</svg>`;
}

// Capa de adornos de la portada, detrás del texto.
export function adornosPortada(evento) {
  const a = evento.adornos ?? {};
  const s = evento.slug;
  const abejas = a.abejas ?? [];
  return html`<div class="acuarela" aria-hidden="true">
    ${a.panal ? crudo(panal('acuarela__panal acuarela__panal--izq', 2, 6) + panal('acuarela__panal acuarela__panal--der', 2, 9)) : ''}
    ${a.ramo ? crudo(img(s, a.ramo, 'acuarela__ramo acuarela__ramo--izq', 'fetchpriority="high"') + img(s, a.ramo, 'acuarela__ramo acuarela__ramo--der')
      + img(s, a.ramo, 'acuarela__ramo acuarela__ramo--medio-izq') + img(s, a.ramo, 'acuarela__ramo acuarela__ramo--medio-der')) : ''}
    ${abejas.map((archivo, i) => crudo(html`<span class="acuarela__abeja acuarela__abeja--${i + 1}">${crudo(img(s, archivo, ''))}</span>`))}
    ${a.pradera ? crudo(img(s, a.pradera, 'acuarela__pradera')) : ''}
  </div>`;
}

// El nombre en la letra de su invitación (imagen); el texto va para lectores.
export function nombreEnSuLetra(evento) {
  const n = evento.adornos?.nombre;
  if (!n) return '';
  return html`<img class="acuarela__nombre" src="${rutaAdorno(evento.slug, n.src)}" width="${n.ancho}" height="${n.alto}" alt="" aria-hidden="true">`;
}

// Papel con textura (adornos.papel) debajo del color de la invitación, y la
// pradera de flores al final de la página.
export function montarPapel(evento) {
  const a = evento.adornos ?? {};
  if (a.papel) {
    document.documentElement.style.setProperty('--ev-papel', `url("${rutaAdorno(evento.slug, a.papel)}")`);
    document.body.classList.add('con-papel');
  }
}
