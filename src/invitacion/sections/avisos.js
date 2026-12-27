// Avisos de los anfitriones (evento.avisos: [{ titulo, texto, icono?, cierre? }]),
// como puntualidad o niños. Cada uno es una tarjeta de papelería con su icono
// dibujado a una línea (icono: reloj, ninos, copa, regalo) y el texto de los
// anfitriones, tal cual. El texto puede traer varios párrafos (saltos de línea
// dobles); "cierre" es la frase de agradecimiento, que va aparte en cursiva.
import { html, crudo } from '../../lib/dom.js';

const ICONOS = {
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.2 2M9.5 1.8h5',
  ninos: 'M8 7.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6zM4.5 13.5 8 10.5l3.5 3M8 10.5v5.5M5.8 21 8 16l2.2 5M17.5 4.5a4 4 0 0 1 0 8 4 4 0 0 1 0-8zM17.5 12.5c-.6 1.6.6 2.6 0 4.2s.6 2.8 0 4.3',
  copa: 'M8 3h8l-.6 6a3.4 3.4 0 0 1-6.8 0L8 3zM12 12.4V20M8.5 20h7',
  regalo: 'M4 10h16v11H4zM3 6.5h18V10H3zM12 6.5V21M12 6.5C10.5 3 7 3 7 5s3 1.5 5 1.5c2 0 5 .5 5-1.5s-3.5-2-5 1.5',
};

const parrafos = (texto) => String(texto ?? '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

export function montar(contenedor, { evento }) {
  const avisos = evento.avisos ?? [];
  if (!avisos.length) return contenedor.remove();
  contenedor.className = 'avisos';
  contenedor.innerHTML = avisos.map((a) => html`
    <article class="aviso">
      <header class="aviso__cabeza">
        ${ICONOS[a.icono] ? crudo(`<span class="aviso__icono" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${ICONOS[a.icono]}"/></svg></span>`) : ''}
        <h2 class="aviso__titulo">${a.titulo}</h2>
      </header>
      ${parrafos(a.texto).map((p) => crudo(html`<p class="aviso__texto">${p}</p>`))}
      ${a.cierre ? crudo(html`<p class="aviso__cierre">${a.cierre}</p>`) : ''}
    </article>`).join('');
}
