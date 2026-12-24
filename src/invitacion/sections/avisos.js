// Avisos de los anfitriones (evento.avisos: [{ titulo, texto }]), como
// puntualidad o niños. Van como notas de papelería, una debajo de otra,
// separadas por un filete; el texto es el de los anfitriones, tal cual.
// Un aviso puede traer varios párrafos (texto con saltos de línea dobles).
import { html, crudo } from '../../lib/dom.js';

const parrafos = (texto) => String(texto ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

export function montar(contenedor, { evento }) {
  const avisos = evento.avisos ?? [];
  if (!avisos.length) return contenedor.remove();
  contenedor.className = 'avisos';
  contenedor.innerHTML = avisos.map((a, i) => html`
    ${i ? crudo('<span class="ev-filete" aria-hidden="true"></span>') : ''}
    <article class="aviso">
      <h2 class="aviso__titulo">${a.titulo}</h2>
      ${parrafos(a.texto).map((p) => crudo(html`<p class="aviso__texto">${p}</p>`))}
    </article>`).join('');
}
