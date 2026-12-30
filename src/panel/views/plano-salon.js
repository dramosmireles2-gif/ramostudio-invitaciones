// Plano del salón visto desde arriba (vista "Mesas" del panel).
// Mesas redondas, cuadradas o rectangulares con sus lugares, más la pista,
// los músicos, la mesa de novios, regalos, postres… Se acerca y aleja con los
// botones, la rueda del mouse o pellizcando, y "Ajustar" lo encuadra todo.
//   - Acomodar invitados: tocar una mesa abre su hoja (ahí se sienta a la
//     gente) y tocar un lugar dice quién es.
//   - Editar plano: arrastrar para mover; tocar algo para cambiar su forma,
//     su tamaño o quitarlo. Cada cambio se guarda (data.guardarPlano).
// Las medidas y el acomodo inicial salen de src/lib/plano.js.
import { html, crudo } from '../../lib/dom.js';
import { segmented } from '../../lib/ui.js';
import {
  TIPOS, FORMAS, RADIO_SILLA, ajustarAPaso, medidasMesa, huellaMesa, sillas, limites, lugarLibre, metros,
} from '../../lib/plano.js';
import '../../styles/plano.css';

// Lo que se conserva al repintar la vista: encuadre, modo y selección por evento.
const memoria = new Map();

const MIN_ANCHO = 300; // Lo más cerca: 3 m de ancho en pantalla.
const MAX_ANCHO = 12000;
const TOQUE = 8; // Píxeles que puede moverse el dedo y seguir siendo un toque.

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
      <div class="plano-salon__zoom" role="group" aria-label="Acercar y alejar">
        <button class="plano-salon__boton" type="button" data-zoom="-1" aria-label="Alejar">−</button>
        <button class="plano-salon__boton" type="button" data-zoom="1" aria-label="Acercar">+</button>
        <button class="plano-salon__boton plano-salon__boton--texto" type="button" data-ajustar>Ajustar</button>
        <button class="plano-salon__boton plano-salon__boton--texto" type="button" data-completo></button>
      </div>
      <p class="plano-salon__medida" data-medida></p>
    </div>
    <div class="plano-salon__modo"></div>
    <div class="plano-salon__panel" data-panel></div>`;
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
    raiz.querySelector('[data-medida]').textContent = `Salón de ${metros(ancho)} × ${metros(largo)} · cada cuadro, 1 m`;
  }

  // --- Controles de abajo ---------------------------------------------------------

  const paso = (dato, delta, etiqueta) => html`<button class="btn btn--secondary stepper__boton" type="button" data-medida-paso="${dato}" data-delta="${delta}" aria-label="${etiqueta}">${delta > 0 ? '+' : '−'}</button>`;
  const fila = (titulo, valor, dato, mas, menos) => html`<div class="plano-salon__fila">
      <span class="label">${titulo}</span>
      <div class="stepper">${crudo(paso(dato, -50, menos))}<span class="plano-salon__valor">${valor}</span>${crudo(paso(dato, 50, mas))}</div>
    </div>`;

  function pintarControles() {
    raiz.classList.toggle('plano-salon--editando', est.editando);
    raiz.classList.toggle('plano-salon--completo', est.completo);
    document.documentElement.classList.toggle('plano-completo', est.completo);
    raiz.querySelector('[data-completo]').textContent = est.completo ? 'Cerrar' : 'Ampliar';
    raiz.querySelector('.plano-salon__modo').innerHTML = segmented('plano-modo',
      [['acomodar', 'Acomodar invitados'], ['editar', 'Editar plano']], est.editando ? 'editar' : 'acomodar', 'Qué hacer en el plano');
    if (!est.editando) {
      panel.innerHTML = html`<p class="t-meta">Toquen una mesa para sentar a sus invitados, o un lugar para ver quién es. Para mover el plano, arrástrenlo; para acercarse, pellizquen o usen + y −.</p>`;
      return;
    }
    const [tipo, id] = (est.sel ?? '').split(':');
    if (tipo === 'mesa' && mesaPorId(id)) {
      const m = mesaPorId(id);
      const p = plano.mesas[id];
      panel.innerHTML = html`<div class="plano-salon__titulo"><h3 class="t-h3">${m.nombre}</h3><span class="t-meta">${m.capacidad} lugares</span></div>
        ${crudo(segmented('plano-forma', FORMAS, p.forma, 'Forma de la mesa'))}
        <div class="plano-salon__acciones">
          ${p.forma === 'rectangular' ? crudo(html`<button class="btn btn--secondary" type="button" data-girar>Girar</button>`) : ''}
          <button class="btn btn--secondary" type="button" data-abrir-mesa="${m.id}">Lugares e invitados</button>
          <button class="btn btn--quiet" type="button" data-listo>Listo</button>
        </div>`;
    } else if (tipo === 'el' && elPorId(id)) {
      const e = elPorId(id);
      panel.innerHTML = html`<div class="plano-salon__titulo"><h3 class="t-h3">${e.nombre || TIPOS[e.tipo].nombre}</h3><span class="t-meta">${metros(e.ancho)} × ${metros(e.largo)}</span></div>
        ${crudo(fila('Ancho', metros(e.ancho), 'ancho', 'Más ancho', 'Menos ancho'))}
        ${crudo(fila('Largo', metros(e.largo), 'largo', 'Más largo', 'Menos largo'))}
        <div class="plano-salon__acciones">
          <button class="btn btn--secondary" type="button" data-girar>Girar</button>
          <button class="btn btn--quiet btn--quitar" type="button" data-quitar-el>Quitar</button>
          <button class="btn btn--quiet" type="button" data-listo>Listo</button>
        </div>`;
    } else {
      est.sel = null;
      panel.innerHTML = html`<p class="t-meta">Arrastren cualquier cosa para moverla. Tóquenla para cambiar su forma o su tamaño.</p>
        <div class="field">
          <label class="field__label" for="plano-agregar">Agregar al plano</label>
          <select class="field__control" id="plano-agregar" data-agregar>
            <option value="">Elijan qué agregar…</option>
            <option value="mesa">Una mesa más</option>
            ${Object.entries(TIPOS).map(([k, t]) => crudo(html`<option value="${k}">${t.nombre}</option>`))}
          </select>
        </div>
        ${crudo(fila('Ancho del salón', metros(plano.salon.ancho), 'salon-ancho', 'Salón más ancho', 'Salón menos ancho'))}
        ${crudo(fila('Largo del salón', metros(plano.salon.largo), 'salon-largo', 'Salón más largo', 'Salón menos largo'))}`;
    }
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
    if (persona) { alTocarPersona(persona.dataset.persona); return; }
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

  raiz.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.closest('svg')) return;
    if (b.dataset.zoom) zoom(Number(b.dataset.zoom) > 0 ? 1.4 : 1 / 1.4);
    else if (b.hasAttribute('data-ajustar')) ajustar();
    else if (b.hasAttribute('data-completo')) {
      est.completo = !est.completo;
      pintarControles();
      requestAnimationFrame(ajustar);
    } else if (b.dataset.valor) {
      const grupo = b.closest('[data-segmented]').dataset.segmented;
      if (grupo === 'plano-modo') {
        est.editando = b.dataset.valor === 'editar';
        est.sel = null;
        todo();
      } else if (grupo === 'plano-forma') {
        const id = est.sel.split(':')[1];
        plano.mesas[id].forma = b.dataset.valor;
        guardar();
        todo();
      }
    } else if (b.hasAttribute('data-girar')) {
      const [tipo, id] = est.sel.split(':');
      if (tipo === 'mesa') plano.mesas[id].girada = !plano.mesas[id].girada;
      else {
        const e = elPorId(id);
        [e.ancho, e.largo] = [e.largo, e.ancho];
      }
      guardar();
      todo();
    } else if (b.dataset.medidaPaso) {
      const delta = Number(b.dataset.delta);
      const dato = b.dataset.medidaPaso;
      if (dato.startsWith('salon-')) {
        const k = dato === 'salon-ancho' ? 'ancho' : 'largo';
        plano.salon[k] = Math.max(500, Math.min(10000, plano.salon[k] + delta * 2));
      } else {
        const e = elPorId(est.sel.split(':')[1]);
        e[dato] = Math.max(50, Math.min(3000, e[dato] + delta));
      }
      guardar();
      todo();
    } else if (b.hasAttribute('data-quitar-el')) {
      plano.elementos = plano.elementos.filter((e) => e.id !== est.sel.split(':')[1]);
      est.sel = null;
      guardar();
      todo();
    } else if (b.hasAttribute('data-listo')) {
      est.sel = null;
      todo();
    } else if (b.dataset.abrirMesa) alTocarMesa(b.dataset.abrirMesa);
  });

  raiz.addEventListener('change', (ev) => {
    const t = ev.target;
    if (!('agregar' in t.dataset) || !t.value) return;
    const tipo = t.value;
    t.value = '';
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
