// Confirmación de asistencia por familia.
// - evento.rsvp.modo "panel" (o sin modo, como el demo): la respuesta se guarda
//   con data y la ven los novios en su panel.
//   · Con enlace personal: "Familia X · 4 lugares", el contador no pasa de sus
//     pases y, si ya respondieron, se muestra su respuesta y la pueden cambiar.
//   · Sin enlace: escriben el nombre de su familia y cuántos van; entran a la
//     lista de los novios como una familia nueva. Con evento.rsvp.soloConEnlace
//     (cupo limitado) no hay formulario: se les pide su enlace personal.
// - evento.rsvp.modo "whatsapp" (respaldo si no hay backend): abre WhatsApp de
//   los novios con el mensaje ya escrito ("Confirmamos 3 personas de la
//   familia Hernández."). El invitado solo lo envía.
// - evento.rsvp.pedirNombres: con enlace personal, un campo por persona para
//   el nombre completo de quien asiste (se guarda en rsvp.asistentes y lo ven
//   los anfitriones en su panel y en el Excel).
// - evento.rsvp.avisoPases: frase bajo los lugares reservados (p. ej. "No se
//   admitirán personas adicionales").
import { fechaInvitacion } from '../../lib/fechas.js';
import { enlaceWhatsApp, rutaAvisoPrivacidad } from '../../lib/links.js';
import { html, crudo } from '../../lib/dom.js';
import { textos, mayuscula } from '../../lib/textos.js';

const MAX_SIN_FAMILIA = 10;
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// "Familia Hernández" → "de la familia Hernández"; "Ana y Luis López" → "de parte de Ana y Luis López".
function deQuien(nombre) {
  const m = /^familia\s+(.+)$/i.exec(nombre.trim());
  return m ? `de la familia ${m[1]}` : `de parte de ${nombre.trim()}`;
}

export function mensajeConfirmacion(nombre, personas, asistentes = []) {
  const quienes = asistentes.length ? `: ${asistentes.join(', ')}` : '';
  return `Confirmamos ${plural(personas, 'persona', 'personas')} ${deQuien(nombre)}${quienes}.`;
}

export function mensajeNoAsiste(nombre) {
  return `Les avisamos con cariño que no podremos asistir (${nombre.trim()}). ¡Muchas felicidades!`;
}

// Lo que ya respondió la familia, en una frase.
function respuestaPrevia(familia) {
  const r = familia?.rsvp;
  if (!r || r.estado === 'pendiente') return '';
  return r.estado === 'confirmado'
    ? `Ya nos confirmaron ${plural(r.pasesConfirmados, 'persona', 'personas')}. Si algo cambió, pueden actualizarlo aquí.`
    : 'Nos avisaron que no podrán asistir. Si algo cambió, pueden actualizarlo aquí.';
}

export function montar(contenedor, { evento, familia, data }) {
  contenedor.className = 'rsvp';
  contenedor.id = 'confirmar';
  const porWhatsApp = evento.rsvp?.modo === 'whatsapp';
  const t = textos(evento);
  const novios = mayuscula(t.anfitriones);
  const maximo = familia?.pasesAsignados ?? MAX_SIN_FAMILIA;
  let personas = familia?.rsvp?.estado === 'confirmado' ? familia.rsvp.pasesConfirmados : (familia?.pasesAsignados ?? 1);
  const limite = evento.fechaLimiteRsvp
    ? crudo(html`<p class="rsvp__limite">Les pedimos confirmar antes del <strong>${fechaInvitacion(evento.fechaLimiteRsvp, evento.zonaHoraria).replace(/^./, (c) => c.toLowerCase())}</strong>.</p>`)
    : '';
  const previa = respuestaPrevia(familia);
  const pedirNombres = !!(familia && evento.rsvp?.pedirNombres);
  const nombresPrevios = familia?.rsvp?.asistentes ?? [];
  // Un campo por persona, sin etiqueta repetida: el título del grupo ya dice
  // qué escribir y cada campo lleva su número.
  const campoNombre = (i) => html`<div class="rsvp__asistente">
    <span class="rsvp__asistente-num" aria-hidden="true">${i + 1}</span>
    <input class="field__control" id="rsvp-asistente-${i}" name="asistente" autocomplete="off" autocapitalize="words"
      aria-label="${`Nombre completo · persona ${i + 1}`}" placeholder="Nombre y apellidos" value="${nombresPrevios[i] ?? ''}">
  </div>`;

  if (!familia && !porWhatsApp && evento.rsvp?.soloConEnlace) {
    contenedor.innerHTML = html`
      <h2 class="ev-titulo">Confirmar asistencia</h2>
      ${limite}
      <p class="rsvp__solo-enlace">Para confirmar, abre el enlace personal que te mandaron por WhatsApp. Si no lo encuentras, pídeselo a ${t.anfitriones}.</p>`;
    return;
  }

  contenedor.innerHTML = html`
    <h2 class="ev-titulo">Confirmar asistencia</h2>
    ${limite}
    <form class="rsvp__form" novalidate>
      ${familia
        ? crudo(html`<p class="rsvp__familia">${familia.nombre}</p>
          <p class="rsvp__pases">${familia.pasesAsignados === 1 ? 'Tenemos 1 lugar reservado para ustedes.' : `Tenemos ${familia.pasesAsignados} lugares reservados para ustedes.`}</p>
          ${evento.rsvp?.avisoPases ? crudo(html`<p class="rsvp__aviso-pases">${evento.rsvp.avisoPases}</p>`) : ''}
          ${previa ? crudo(html`<p class="rsvp__previa">${previa}</p>`) : ''}`)
        : crudo(html`<div class="field">
            <label class="field__label" for="rsvp-nombre">${t.rsvpNombre}</label>
            <input class="field__control" id="rsvp-nombre" name="nombre" autocomplete="${t.rsvpEjemplo.startsWith('Familia') ? 'family-name' : 'name'}" placeholder="${t.rsvpEjemplo}" required>
            <p class="rsvp__error" id="rsvp-error" hidden>${t.rsvpError}</p>
          </div>`)}
      <div class="rsvp__contador">
        <p class="field__label" id="rsvp-cuantos">¿Cuántas personas asistirán?</p>
        <div class="rsvp__stepper" role="group" aria-labelledby="rsvp-cuantos">
          <button type="button" class="rsvp__paso" data-paso="-1" aria-label="Una persona menos">−</button>
          <output class="rsvp__numero" aria-live="polite">${personas}</output>
          <button type="button" class="rsvp__paso" data-paso="1" aria-label="Una persona más">+</button>
        </div>
      </div>
      ${pedirNombres ? crudo(html`<fieldset class="rsvp__asistentes">
        <legend class="field__label">¿Quiénes asistirán?</legend>
        <div data-asistentes></div>
        <p class="rsvp__error" id="rsvp-error-nombres" hidden>Escriban el nombre completo de cada persona que asistirá.</p>
      </fieldset>`) : ''}
      <button type="submit" class="btn btn--lg btn--full">${porWhatsApp ? 'Confirmar por WhatsApp' : 'Confirmar asistencia'}</button>
      <button type="button" class="btn btn--quiet btn--full" data-no-asiste>No podremos asistir</button>
      ${porWhatsApp ? crudo('<p class="rsvp__nota">Se abre WhatsApp con el mensaje listo. Solo tienen que enviarlo.</p>') : ''}
      <p class="rsvp__gracias" role="status" tabindex="-1" hidden></p>
      <p class="rsvp__privacidad">Al confirmar, sus respuestas se comparten con los anfitriones de este evento. <a href="${rutaAvisoPrivacidad(evento.slug)}" target="_blank" rel="noopener">Aviso de privacidad</a></p>
    </form>`;

  const form = contenedor.querySelector('form');
  const numero = form.querySelector('.rsvp__numero');
  const gracias = form.querySelector('.rsvp__gracias');
  const cajaNombres = form.querySelector('[data-asistentes]');
  const pintarNombres = () => {
    if (!cajaNombres) return;
    // Se conserva lo ya escrito al subir o bajar el número.
    const escritos = [...cajaNombres.querySelectorAll('input')].map((x) => x.value);
    cajaNombres.innerHTML = Array.from({ length: personas }, (_, i) => campoNombre(i)).join('');
    cajaNombres.querySelectorAll('input').forEach((x, i) => { if (escritos[i] !== undefined) x.value = escritos[i]; });
  };
  const leerNombres = () => {
    if (!cajaNombres) return [];
    const campos = [...cajaNombres.querySelectorAll('input')];
    const vacio = campos.find((x) => x.value.trim().split(/\s+/).filter(Boolean).length < 2);
    form.querySelector('#rsvp-error-nombres').hidden = !vacio;
    campos.forEach((x) => x.toggleAttribute('aria-invalid', x.value.trim().split(/\s+/).filter(Boolean).length < 2));
    if (vacio) { vacio.focus(); return null; }
    return campos.map((x) => x.value.trim().replace(/\s+/g, ' '));
  };
  const pintar = () => {
    numero.textContent = personas;
    pintarNombres();
    form.querySelector('[data-paso="-1"]').disabled = personas <= 1;
    form.querySelector('[data-paso="1"]').disabled = personas >= maximo;
  };
  pintar();
  form.addEventListener('click', (e) => {
    const paso = e.target.closest('[data-paso]');
    if (!paso) return;
    personas = Math.min(maximo, Math.max(1, personas + Number(paso.dataset.paso)));
    pintar();
  });

  const nombreFamilia = () => {
    if (familia) return familia.nombre;
    const campo = form.nombre;
    const valor = campo.value.trim();
    form.querySelector('#rsvp-error').hidden = !!valor;
    campo.toggleAttribute('aria-invalid', !valor);
    if (!valor) campo.focus();
    return valor;
  };
  form.nombre?.addEventListener('input', () => { form.querySelector('#rsvp-error').hidden = true; form.nombre.removeAttribute('aria-invalid'); });

  async function responder(asiste) {
    const nombre = nombreFamilia();
    if (!nombre) return;
    const asistentes = asiste ? leerNombres() : [];
    if (!asistentes) return;
    if (porWhatsApp) {
      const texto = asiste ? mensajeConfirmacion(nombre, personas, asistentes) : mensajeNoAsiste(nombre);
      window.open(enlaceWhatsApp(texto, evento.rsvp.telefono ?? ''), '_blank', 'noopener');
      return;
    }
    try {
      if (familia) await data.confirmarAsistencia(evento.id, familia.codigo, { asiste, pasesConfirmados: personas, asistentes });
      else await data.confirmarSinEnlace(evento.id, { nombre, asiste, pasesConfirmados: personas });
      gracias.textContent = asiste
        ? `¡Gracias! ${novios} ya saben que van ${plural(personas, 'persona', 'personas')}.`
        : `Gracias por avisarnos. ${novios} ya lo saben.`;
      for (const n of form.children) n.hidden = n !== gracias;
      gracias.hidden = false;
      gracias.focus({ preventScroll: true });
    } catch (err) {
      gracias.textContent = err.message || 'No pudimos guardar su respuesta. Intenten de nuevo.';
      gracias.hidden = false;
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); responder(true); });
  form.querySelector('[data-no-asiste]').addEventListener('click', () => responder(false));
}
