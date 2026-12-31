// Plano del salón visto desde arriba (vista "Mesas" del panel).
// Mesas redondas, cuadradas o rectangulares con sus lugares, más la pista,
// los músicos, la mesa de novios, regalos, postres… Se acerca y aleja con los
// botones, la rueda del mouse o pellizcando, y "Ajustar" lo encuadra todo.
//   - Al verlo: tocar una mesa abre su hoja (ahí se sienta a la gente) y
//     tocar un lugar dice quién es (de lejos, el lugar cuenta como su mesa).
//   - "Editar plano" (en el celular, a pantalla completa): arrastrar para
//     mover; tocar algo abre su tarjeta abajo (forma, tamaño, girar, quitar);
//     "Agregar" abre la lista de lo que se puede poner. "Listo" regresa.
//     Cada cambio se guarda (data.guardarPlano).
// Todos los controles van dentro del recuadro del plano, a la mano.
// Las medidas y el acomodo inicial salen de src/lib/plano.js.
import { html, crudo } from '../../lib/dom.js';
import { abrirBottomSheet } from '../../lib/ui.js';
import {
  TIPOS, FORMAS, RADIO_SILLA, ajustarAPaso, medidasMesa, huellaMesa, sillas, limites, lugarLibre, metros,
} from '../../lib/plano.js';
import '../../styles/plano.css';

// Lo que se conserva al repintar la vista: encuadre, modo y selección por evento.
const memoria = new Map();

const MIN_ANCHO = 300; // Lo más cerca: 3 m de ancho en pantalla.
const MAX_ANCHO = 12000;
const TOQUE = 8; // Píxeles que puede moverse el dedo y seguir siendo un toque.
const LEJOS = 1500; // Con más de 15 m a la vista, tocar un lugar abre su mesa.
const PANTALLA_CHICA = '(max-width: 1023px)';

// Iconos de línea (24 × 24), del color del texto.
const icono = (d) => `<svg class="ps-icono__svg" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  mas: icono('<path d="M12 5v14M5 12h14"/>'),
  menos: icono('<path d="M5 12h14"/>'),
  encuadrar: icono('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  ampliar: icono('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
  reducir: icono('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/>'),
  lapiz: icono('<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>'),
  listo: icono('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  cerrar: icono('<path d="M6 6l12 12M18 6L6 18"/>'),
  girar: icono('<path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5"/>'),
  quitar: icono('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'),
  redonda: icono('<circle cx="12" cy="12" r="7"/>'),
  cuadrada: icono('<rect x="5" y="5" width="14" height="14" rx="1.5"/>'),
  rectangular: icono('<rect x="3" y="8" width="18" height="8" rx="1.5"/>'),
  ayuda: icono('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>'),
};

// Guía de la edición: sale la primera vez que entran a editar y con el botón "?".
const GUIA = [
  ['Mover', 'Arrastren con el dedo una mesa, la pista o lo que sea a su nuevo lugar.'],
  ['Cambiar', 'Tóquenlo una vez: abajo sale su tarjeta para cambiar la forma de la mesa, el tamaño de la pista, girarlo o quitarlo.'],
  ['Agregar', 'Con «Agregar» ponen más mesas, DJ, postres, barra, cabina de fotos… y cambian el tamaño del salón.'],
  ['Terminar', 'Toquen «Listo». Todo se guarda solo, sin botón de guardar.'],
];
const guiaVista = new Set(); // Eventos en los que ya vieron la guía (en esta visita).

function iniciales(monograma, anfitriones) {
  const letras = String(monograma ?? '').split(/[^\p{L}]+/u).filter(Boolean);
  if (letras.length >= 2) return letras.slice(0, 2);
  return (anfitriones ?? []).slice(0, 2).map((n) => n[0]);
}

// mesas: [{ id, nombre, capacidad, ocupados, cap, asientos: [{ id?, clase, texto, aria }] }]
export function crearPlanoSalon({ evento, mesas, plano, alTocarMesa, alTocarPersona, alGuardar, alAgregarMesa }) {
  if (!memoria.has(evento.id)) memoria.set(evento.id, { vista: null, editando: false, sel: null, completo: false });
  const est = memoria.get(evento.id);
  const [letraA, letraB] = iniciales(evento.tema?.monograma, evento.anfitriones);
  const monograma = evento.tema?.monograma || [letraA, letraB].filter(Boolean).join('·');

  const raiz = document.createElement('div');
  raiz.className = 'plano-salon';
  raiz.innerHTML = html`
    <div class="plano-salon__marco">
      <svg class="plano-salon__svg" role="group" aria-label="Plano del salón" xmlns="http://www.w3.org/2000/svg"></svg>
      <div class="ps-arriba">
        <p class="ps-ayuda" data-ayuda></p>
        <div class="ps-arriba__botones">
          <button class="ps-icono ps-solo-editando" type="button" data-guia aria-label="Cómo se edita">${crudo(ICONOS.ayuda)}</button>
          <button class="ps-icono" type="button" data-completo></button>
        </div>
      </div>
      <div class="ps-zoom" role="group" aria-label="Acercar y alejar">
        <button class="ps-icono" type="button" data-zoom="1" aria-label="Acercar">${crudo(ICONOS.mas)}</button>
        <button class="ps-icono" type="button" data-zoom="-1" aria-label="Alejar">${crudo(ICONOS.menos)}</button>
        <button class="ps-icono" type="button" data-ajustar aria-label="Ver todo el salón">${crudo(ICONOS.encuadrar)}</button>
      </div>
      <div class="ps-abajo" data-panel></div>
    </div>`;
  const svg = raiz.querySelector('svg');
  const marco = raiz.querySelector('.plano-salon__marco');
  const panel = raiz.querySelector('[data-panel]');

  const mesaPorId = (id) => mesas.find((m) => m.id === id);
  const elPorId = (id) => plano.elementos.find((e) => e.id === id);

  // --- Encuadre (viewBox con la proporción del recuadro, sin franjas) ---------

  function proporcion() {
    const r = svg.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? r.height / r.width : 0.75;
  }

  function aplicarVista() {
    const v = est.vista;
    if (!v) return;
    v.h = v.w * proporcion();
    svg.setAttribute('viewBox', `${v.x.toFixed(1)} ${v.y.toFixed(1)} ${v.w.toFixed(1)} ${v.h.toFixed(1)}`);
  }

  function ajustar() {
    const l = limites(plano, mesas);
    const p = proporcion();
    const margen = Math.max(l.ancho, l.largo) * 0.04;
    const w = Math.min(MAX_ANCHO, Math.max(MIN_ANCHO, l.ancho + margen * 2, (l.largo + margen * 2) / p));
    est.vista = { x: l.x + l.ancho / 2 - w / 2, y: l.y + l.largo / 2 - (w * p) / 2, w };
    aplicarVista();
  }

  // Acerca (f > 1) o aleja alrededor de un punto del plano.
  function zoom(f, centro) {
    const v = est.vista;
    if (!v) return;
    const w = Math.min(MAX_ANCHO, Math.max(MIN_ANCHO, v.w / f));
    const c = centro ?? { x: v.x + v.w / 2, y: v.y + v.w * proporcion() / 2 };
    const k = w / v.w;
    est.vista = { x: c.x - (c.x - v.x) * k, y: c.y - (c.y - v.y) * k, w };
    aplicarVista();
  }

  // Punto del plano bajo un punto de la pantalla.
  function aPlano(clienteX, clienteY) {
    const r = svg.getBoundingClientRect();
    const v = est.vista;
    return { x: v.x + ((clienteX - r.left) / r.width) * v.w, y: v.y + ((clienteY - r.top) / r.width) * v.w };
  }

  // --- Dibujo -------------------------------------------------------------------

  const texto = (x, y, t, clase, tam) => html`<text x="${x}" y="${y}" class="${clase}" font-size="${tam.toFixed(0)}" text-anchor="middle" dominant-baseline="central">${t}</text>`;

  function dibujarMesa(m) {
    const p = plano.mesas[m.id];
    const sel = est.editando && est.sel === `mesa:${m.id}`;
    const med = medidasMesa(p.forma, Math.max(m.capacidad, m.asientos.length));
    const girada = p.forma === 'rectangular' && p.girada;
    const [w, h] = girada ? [med.largo, med.ancho] : [med.ancho, med.largo];
    const cubierta = p.forma === 'redonda'
      ? html`<circle r="${med.radio.toFixed(1)}" class="ps-mesa ps-mesa--${m.cap.estado}"/>`
      : html`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="8" class="ps-mesa ps-mesa--${m.cap.estado}"/>`;
    const puntos = sillas(p.forma, Math.max(m.capacidad, m.asientos.length), girada);
    const lugares = puntos.map((pt, i) => {
      const a = m.asientos[i] ?? { clase: 'libre' };
      const x = pt.x.toFixed(1);
      const y = pt.y.toFixed(1);
      if (!a.id) return html`<circle cx="${x}" cy="${y}" r="${RADIO_SILLA}" class="ps-lugar ps-lugar--${a.clase}"/>`;
      return html`<g class="ps-lugar-g" data-persona="${a.id}" ${crudo(est.editando ? '' : 'role="button" tabindex="0"')} aria-label="${a.aria}">
        <circle cx="${x}" cy="${y}" r="${RADIO_SILLA}" class="ps-lugar ps-lugar--${a.clase}"/>
        ${crudo(texto(x, y, a.texto, `ps-lugar__texto ps-lugar__texto--${a.clase}`, 17))}</g>`;
    }).join('');
    const tamNombre = Math.min(34, Math.max(18, Math.min(w, h) * 0.26));
    const huella = huellaMesa(p.forma, Math.max(m.capacidad, m.asientos.length), girada);
    return html`<g class="ps-obj${sel ? ' ps-obj--sel' : ''}" data-obj="mesa:${m.id}" transform="translate(${p.x} ${p.y})"
      ${crudo(est.editando ? '' : 'role="button" tabindex="0"')} aria-label="${m.nombre}, ${m.ocupados} de ${m.capacidad} lugares">
      ${sel ? crudo(html`<rect x="${-huella.ancho / 2}" y="${-huella.largo / 2}" width="${huella.ancho}" height="${huella.largo}" rx="16" class="ps-marca"/>`) : ''}
      ${crudo(cubierta)}${crudo(lugares)}
      ${crudo(texto(0, -tamNombre * 0.45, m.nombre.replace(/^Mesa\s+/i, 'Mesa '), 'ps-mesa__nombre', tamNombre))}
      ${crudo(texto(0, tamNombre * 0.65, `${m.ocupados}/${m.capacidad}`, `ps-mesa__cupo ps-mesa__cupo--${m.cap.estado}`, tamNombre * 0.72))}
    </g>`;
  }

  function dibujarElemento(e) {
    const sel = est.editando && est.sel === `el:${e.id}`;
    const { ancho: w, largo: h } = e;
    const nombre = e.nombre || TIPOS[e.tipo].nombre;
    const tam = Math.max(16, Math.min(44, (w * 1.25) / Math.max(4, nombre.length), h * 0.4));
    let extra = '';
    let etiqueta = texto(0, 0, nombre, 'ps-el__nombre', tam);
    if (e.tipo === 'pista') {
      const tamMono = Math.min(w, h) * 0.22;
      extra = html`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="url(#ps-parquet)" class="ps-el__dibujo"/>
        ${crudo(texto(0, -tamMono * 0.15, monograma, 'ps-pista__mono', tamMono))}`;
      etiqueta = texto(0, h / 2 - Math.max(22, h * 0.07), `Pista · ${metros(w)} × ${metros(h)}`, 'ps-el__nombre ps-el__nombre--chico', Math.max(16, Math.min(30, w * 0.045)));
    } else if (e.tipo === 'novios') {
      const y = -h / 2 - 32;
      extra = [[-w * 0.15, letraA], [w * 0.15, letraB]].map(([x, l]) => html`<circle cx="${x}" cy="${y}" r="${RADIO_SILLA}" class="ps-lugar ps-lugar--novios"/>
        ${crudo(l ? texto(x, y, l, 'ps-lugar__texto ps-lugar__texto--novios', 18) : '')}`).join('');
    } else if (e.tipo === 'musicos' || e.tipo === 'dj') {
      extra = html`<rect x="${-w / 2 + 14}" y="${-h / 2 + 14}" width="${w - 28}" height="${h - 28}" rx="4" class="ps-el__borde"/>`;
    }
    const forma = e.tipo === 'pastel'
      ? html`<circle r="${Math.min(w, h) / 2}" class="ps-el ps-el--${e.tipo}"/>`
      : html`<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${e.tipo === 'pista' ? 4 : 10}" class="ps-el ps-el--${e.tipo}"/>`;
    return html`<g class="ps-obj${sel ? ' ps-obj--sel' : ''}" data-obj="el:${e.id}" transform="translate(${e.x} ${e.y})" aria-label="${nombre}">
      ${sel ? crudo(html`<rect x="${-w / 2 - 14}" y="${-h / 2 - 14}" width="${w + 28}" height="${h + 28}" rx="16" class="ps-marca"/>`) : ''}
      ${crudo(forma)}${crudo(extra)}${crudo(etiqueta)}</g>`;
  }

  function dibujar() {
    const { ancho, largo } = plano.salon;
    // El orden importa: lo de abajo (pista) primero, mesas y lo elegido al final.
    const orden = ['pista', 'entrada', 'musicos', 'dj', 'barra', 'cabina', 'regalos', 'postres', 'pastel', 'novios'];
    const elementos = [...plano.elementos].sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo));
    svg.innerHTML = html`<defs>
        <pattern id="ps-parquet" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="60" height="60" class="ps-parquet__fondo"/>
          <path d="M0 0H60M0 30H30M30 30V60M30 0V30" class="ps-parquet__linea"/>
        </pattern>
        <pattern id="ps-reticula" width="100" height="100" patternUnits="userSpaceOnUse">
          <path d="M100 0H0V100" class="ps-reticula"/>
        </pattern>
      </defs>
      <rect x="0" y="0" width="${ancho}" height="${largo}" class="ps-suelo"/>
      <rect x="0" y="0" width="${ancho}" height="${largo}" fill="url(#ps-reticula)"/>
      <rect x="0" y="0" width="${ancho}" height="${largo}" class="ps-muro"/>
      ${elementos.map((e) => crudo(dibujarElemento(e)))}
      ${mesas.filter((m) => plano.mesas[m.id]).map((m) => crudo(dibujarMesa(m)))}`;
  }

  // --- Controles de abajo ---------------------------------------------------------

  const paso = (dato, delta, etiqueta) => html`<button class="ps-icono ps-icono--chico" type="button" data-medida-paso="${dato}" data-delta="${delta}" aria-label="${etiqueta}">${crudo(delta > 0 ? ICONOS.mas : ICONOS.menos)}</button>`;
  const medida = (titulo, valor, dato, mas, menos) => html`<div class="ps-medida">
      <span class="ps-medida__titulo">${titulo}</span>
      ${crudo(paso(dato, -50, menos))}<span class="ps-medida__valor">${valor}</span>${crudo(paso(dato, 50, mas))}
    </div>`;
  const pastilla = (dato, icon, texto, principal = false) => html`<button class="ps-pastilla${principal ? ' ps-pastilla--principal' : ''}" type="button" ${crudo(dato)}>${crudo(icon)}<span>${texto}</span></button>`;
  const cabeza = (titulo, detalle) => html`<div class="ps-tarjeta__cabeza">
      <span class="ps-tarjeta__titulo">${titulo}</span><span class="ps-tarjeta__detalle">${detalle}</span>
      <button class="ps-icono ps-icono--chico ps-tarjeta__cerrar" type="button" data-listo aria-label="Cerrar">${crudo(ICONOS.cerrar)}</button>
    </div>`;

  function pintarControles() {
    raiz.classList.toggle('plano-salon--editando', est.editando);
    raiz.classList.toggle('plano-salon--completo', est.completo);
    document.documentElement.classList.toggle('plano-completo', est.completo);
    const completo = raiz.querySelector('[data-completo]');
    completo.innerHTML = est.completo ? ICONOS.reducir : ICONOS.ampliar;
    completo.setAttribute('aria-label', est.completo ? 'Salir de pantalla completa' : 'Pantalla completa');
    const ayuda = raiz.querySelector('[data-ayuda]');
    const [tipo, id] = (est.sel ?? '').split(':');

    if (!est.editando) {
      ayuda.textContent = 'Toquen una mesa para sentar a sus invitados.';
      panel.innerHTML = pastilla('data-editar', ICONOS.lapiz, 'Editar plano', true);
      return;
    }
    if (est.guia) {
      ayuda.textContent = 'Editar el plano';
      panel.innerHTML = html`<div class="ps-tarjeta ps-guia" role="dialog" aria-label="Cómo se edita el plano">
        <span class="ps-tarjeta__titulo">Así se edita su plano</span>
        <ol class="ps-guia__pasos">${GUIA.map(([t, d], i) => crudo(html`<li class="ps-guia__paso">
          <span class="ps-guia__num">${i + 1}</span><span><strong>${t}.</strong> ${d}</span></li>`))}</ol>
        ${crudo(pastilla('data-entendido', ICONOS.listo, 'Entendido', true))}
      </div>`;
      return;
    }
    if (tipo === 'mesa' && mesaPorId(id)) {
      const m = mesaPorId(id);
      const p = plano.mesas[id];
      ayuda.textContent = 'Arrástrenla para moverla.';
      panel.innerHTML = html`<div class="ps-tarjeta">
        ${crudo(cabeza(m.nombre, `${m.capacidad} lugares`))}
        <div class="ps-formas" role="group" aria-label="Forma de la mesa">${FORMAS.map(([k, t]) => crudo(html`
          <button class="ps-forma" type="button" data-forma="${k}" aria-pressed="${p.forma === k}">${crudo(ICONOS[k])}<span>${t}</span></button>`))}
        </div>
        <div class="ps-tarjeta__acciones">
          ${p.forma === 'rectangular' ? crudo(pastilla('data-girar', ICONOS.girar, 'Girar')) : ''}
          ${crudo(pastilla(`data-abrir-mesa="${m.id}"`, ICONOS.lapiz, 'Lugares e invitados'))}
        </div>
      </div>`;
    } else if (tipo === 'el' && elPorId(id)) {
      const e = elPorId(id);
      ayuda.textContent = 'Arrástrenlo para moverlo.';
      panel.innerHTML = html`<div class="ps-tarjeta">
        ${crudo(cabeza(e.nombre || TIPOS[e.tipo].nombre, `${metros(e.ancho)} × ${metros(e.largo)}`))}
        ${crudo(medida('Ancho', metros(e.ancho), 'ancho', 'Más ancho', 'Menos ancho'))}
        ${crudo(medida('Largo', metros(e.largo), 'largo', 'Más largo', 'Menos largo'))}
        <div class="ps-tarjeta__acciones">
          ${crudo(pastilla('data-girar', ICONOS.girar, 'Girar'))}
          ${crudo(pastilla('data-quitar-el', ICONOS.quitar, 'Quitar'))}
        </div>
      </div>`;
    } else {
      est.sel = null;
      ayuda.textContent = 'Arrastren lo que quieran mover. Tóquenlo para cambiarlo.';
      panel.innerHTML = html`${crudo(pastilla('data-agregar', ICONOS.mas, 'Agregar'))}${crudo(pastilla('data-terminar', ICONOS.listo, 'Listo', true))}`;
    }
  }

  // Lista de lo que se puede poner en el plano, y el tamaño del salón.
  function abrirAgregar() {
    const cuerpo = document.createElement('div');
    cuerpo.className = 'ps-agregar';
    const pintar = () => {
      cuerpo.innerHTML = html`<div class="ps-agregar__lista">
          <button class="ps-agregar__opcion" type="button" data-nuevo="mesa">Una mesa más</button>
          ${Object.entries(TIPOS).map(([k, t]) => crudo(html`<button class="ps-agregar__opcion" type="button" data-nuevo="${k}">${t.nombre}</button>`))}
        </div>
        <h3 class="label ps-agregar__titulo">Tamaño del salón</h3>
        ${crudo(medida('Ancho', metros(plano.salon.ancho), 'salon-ancho', 'Salón más ancho', 'Salón menos ancho'))}
        ${crudo(medida('Largo', metros(plano.salon.largo), 'salon-largo', 'Salón más largo', 'Salón menos largo'))}`;
    };
    pintar();
    const hojaAgregar = abrirBottomSheet({ titulo: 'Agregar al plano', contenido: cuerpo });
    cuerpo.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.nuevo) {
        hojaAgregar.cerrar();
        agregar(b.dataset.nuevo);
      } else if (b.dataset.medidaPaso) {
        const k = b.dataset.medidaPaso === 'salon-ancho' ? 'ancho' : 'largo';
        plano.salon[k] = Math.max(500, Math.min(10000, plano.salon[k] + Number(b.dataset.delta) * 2));
        guardar();
        todo();
        pintar();
      }
    });
  }

  function agregar(tipo) {
    if (tipo === 'mesa') { alAgregarMesa(); return; }
    const base = TIPOS[tipo];
    const n = plano.elementos.filter((e) => e.tipo === tipo).length;
    const e = { id: `${tipo}-${Date.now().toString(36)}`, tipo, ancho: base.ancho, largo: base.largo };
    if (n) e.nombre = `${base.nombre} ${n + 1}`;
    Object.assign(e, lugarLibre(plano, mesas, { ancho: base.ancho, largo: base.largo }));
    plano.elementos.push(e);
    est.sel = `el:${e.id}`;
    guardar();
    todo();
    centrarEn(e);
  }

  // Lleva algo al centro de la vista sin cambiar el acercamiento.
  function centrarEn(punto) {
    if (!est.vista) return;
    est.vista.x = punto.x - est.vista.w / 2;
    est.vista.y = punto.y - (est.vista.w * proporcion()) / 2;
    aplicarVista();
  }

  function todo() {
    dibujar();
    pintarControles();
  }

  function guardar() {
    alGuardar(structuredClone(plano));
  }

  // --- Gestos: arrastrar, pellizcar, rueda y toques -------------------------------

  const dedos = new Map(); // pointerId → { x, y }
  let gesto = null;

  function inicioPellizco() {
    const [a, b] = [...dedos.values()];
    const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    gesto = { tipo: 'pellizco', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, w0: est.vista.w, ancla: aPlano(medio.x, medio.y) };
  }

  svg.addEventListener('pointerdown', (ev) => {
    if (ev.button > 0) return;
    svg.setPointerCapture?.(ev.pointerId);
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (dedos.size === 2) { inicioPellizco(); return; }
    if (dedos.size > 2) return;
    const obj = ev.target.closest('[data-obj]');
    const base = { x0: ev.clientX, y0: ev.clientY, movio: false, objetivo: ev.target };
    if (est.editando && obj) {
      const [tipo, id] = obj.dataset.obj.split(':');
      const dato = tipo === 'mesa' ? plano.mesas[id] : elPorId(id);
      gesto = { ...base, tipo: 'mover', obj, dato, ox: dato.x, oy: dato.y };
    } else {
      gesto = { ...base, tipo: 'paneo', vx: est.vista.x, vy: est.vista.y };
    }
  });

  svg.addEventListener('pointermove', (ev) => {
    if (!dedos.has(ev.pointerId)) return;
    dedos.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (!gesto) return;
    if (gesto.tipo === 'pellizco' && dedos.size === 2) {
      const [a, b] = [...dedos.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const w = Math.min(MAX_ANCHO, Math.max(MIN_ANCHO, gesto.w0 * (gesto.d0 / d)));
      const r = svg.getBoundingClientRect();
      const mx = (a.x + b.x) / 2 - r.left;
      const my = (a.y + b.y) / 2 - r.top;
      est.vista = { x: gesto.ancla.x - (mx / r.width) * w, y: gesto.ancla.y - (my / r.width) * w, w };
      aplicarVista();
      return;
    }
    const dx = ev.clientX - gesto.x0;
    const dy = ev.clientY - gesto.y0;
    if (!gesto.movio && Math.hypot(dx, dy) < TOQUE) return;
    gesto.movio = true;
    const escala = est.vista.w / svg.getBoundingClientRect().width;
    if (gesto.tipo === 'paneo') {
      est.vista.x = gesto.vx - dx * escala;
      est.vista.y = gesto.vy - dy * escala;
      aplicarVista();
    } else if (gesto.tipo === 'mover') {
      gesto.dato.x = ajustarAPaso(gesto.ox + dx * escala);
      gesto.dato.y = ajustarAPaso(gesto.oy + dy * escala);
      gesto.obj.setAttribute('transform', `translate(${gesto.dato.x} ${gesto.dato.y})`);
      gesto.obj.classList.add('ps-obj--arrastrando');
    }
  });

  function soltar(ev) {
    if (!dedos.has(ev.pointerId)) return;
    dedos.delete(ev.pointerId);
    const g = gesto;
    if (g?.tipo === 'pellizco') { gesto = null; return; }
    gesto = null;
    if (!g || ev.type === 'pointercancel') return;
    if (g.tipo === 'mover') {
      est.sel = g.obj.dataset.obj;
      est.guia = false;
      if (g.movio) guardar();
      todo();
      return;
    }
    if (g.movio) return;
    // Un toque.
    if (est.editando) {
      if (est.sel) { est.sel = null; todo(); }
      return;
    }
    tocar(g.objetivo);
  }
  svg.addEventListener('pointerup', soltar);
  svg.addEventListener('pointercancel', soltar);

  function tocar(objetivo) {
    const persona = objetivo.closest?.('[data-persona]');
    // De lejos los lugares son muy chicos para atinarle a uno: abre su mesa.
    if (persona && est.vista && est.vista.w <= LEJOS) { alTocarPersona(persona.dataset.persona); return; }
    const obj = objetivo.closest?.('[data-obj^="mesa:"]');
    if (obj) alTocarMesa(obj.dataset.obj.slice(5));
  }

  svg.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (!ev.target.closest('[data-persona], [data-obj]')) return;
    ev.preventDefault();
    tocar(ev.target);
  });

  svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    zoom(Math.exp(-ev.deltaY * 0.0015), aPlano(ev.clientX, ev.clientY));
  }, { passive: false });

  // --- Botones ------------------------------------------------------------------

  function entrarAEditar() {
    est.editando = true;
    est.sel = null;
    est.guia = !guiaVista.has(evento.id);
    guiaVista.add(evento.id);
    // En el celular se edita a pantalla completa, con todo a la mano.
    if (matchMedia(PANTALLA_CHICA).matches && !est.completo) {
      est.completo = true;
      est.completoPorEditar = true;
      todo();
      requestAnimationFrame(ajustar);
      return;
    }
    todo();
  }

  function terminar() {
    est.editando = false;
    est.sel = null;
    est.guia = false;
    if (est.completoPorEditar) {
      est.completo = false;
      est.completoPorEditar = false;
      todo();
      requestAnimationFrame(ajustar);
      return;
    }
    todo();
  }

  raiz.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.closest('svg')) return;
    const id = est.sel?.split(':')[1];
    if (b.dataset.zoom) zoom(Number(b.dataset.zoom) > 0 ? 1.4 : 1 / 1.4);
    else if (b.hasAttribute('data-ajustar')) ajustar();
    else if (b.hasAttribute('data-completo')) {
      est.completo = !est.completo;
      est.completoPorEditar = false;
      pintarControles();
      requestAnimationFrame(ajustar);
    } else if (b.hasAttribute('data-editar')) entrarAEditar();
    else if (b.hasAttribute('data-terminar')) terminar();
    else if (b.hasAttribute('data-agregar')) abrirAgregar();
    else if (b.hasAttribute('data-guia')) {
      est.guia = true;
      est.sel = null;
      todo();
    } else if (b.hasAttribute('data-entendido')) {
      est.guia = false;
      todo();
    }
    else if (b.dataset.forma) {
      plano.mesas[id].forma = b.dataset.forma;
      guardar();
      todo();
    } else if (b.hasAttribute('data-girar')) {
      if (est.sel.startsWith('mesa:')) plano.mesas[id].girada = !plano.mesas[id].girada;
      else {
        const e = elPorId(id);
        [e.ancho, e.largo] = [e.largo, e.ancho];
      }
      guardar();
      todo();
    } else if (b.dataset.medidaPaso) {
      const e = elPorId(id);
      const dato = b.dataset.medidaPaso;
      e[dato] = Math.max(50, Math.min(3000, e[dato] + Number(b.dataset.delta)));
      guardar();
      todo();
    } else if (b.hasAttribute('data-quitar-el')) {
      plano.elementos = plano.elementos.filter((e) => e.id !== id);
      est.sel = null;
      guardar();
      todo();
    } else if (b.hasAttribute('data-listo')) {
      est.sel = null;
      todo();
    } else if (b.dataset.abrirMesa) alTocarMesa(b.dataset.abrirMesa);
  });

  // Al girar el teléfono o cambiar el tamaño de la ventana, se conserva el centro.
  let anchoPrevio = 0;
  const vigia = new ResizeObserver(() => {
    const ancho = svg.getBoundingClientRect().width;
    if (!ancho || ancho === anchoPrevio) { if (est.vista) aplicarVista(); return; }
    anchoPrevio = ancho;
    if (!est.vista) ajustar();
    else aplicarVista();
  });

  todo();
  // El recuadro mide hasta estar en la página: ahí se encuadra (la primera vez).
  if (est.vista) aplicarVista();
  vigia.observe(marco);
  // Al cambiar de pantalla del panel (o con el botón de atrás) se suelta la página.
  const alSalir = () => document.documentElement.classList.remove('plano-completo');
  addEventListener('hashchange', alSalir, { once: true });

  return {
    el: raiz,
    destruir() {
      vigia.disconnect();
      removeEventListener('hashchange', alSalir);
      alSalir();
    },
  };
}
