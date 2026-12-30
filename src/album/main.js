// Álbum con retos por mesa (/album/?e=<slug>&m=<mesa>). El invitado escanea el
// QR de su mesa, cumple los retos con fotos y suma puntos para su mesa; todas
// las fotos quedan en el álbum de la fiesta. Datos solo por src/data.
import * as data from '../data/index.js';
import { DEMO_EVENT_SLUG } from '../config.js';
import { leerParametros, rutaInvitacion } from '../lib/links.js';
import { aplicarTema } from '../lib/theme.js';
import { prepararFoto } from '../lib/foto-subida.js';
import { html, crudo } from '../lib/dom.js';
import { textos } from '../lib/textos.js';

const app = document.getElementById('app');
const claveMesa = (slug) => `ramostudio:album:${slug}:mesa`;
const claveAutor = (slug) => `ramostudio:album:${slug}:autor`;
const claveQR = (slug) => `ramostudio:album:${slug}:clave`;

function leer(clave) {
  try { return localStorage.getItem(clave); } catch { return null; }
}
function escribir(clave, valor) {
  try { localStorage.setItem(clave, valor); } catch { /* modo privado */ }
}

const lugar = (n) => `${n}.${n === 1 || n === 3 ? 'er' : 'º'} lugar`;
const puntosTexto = (n) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

async function iniciar() {
  const { slug, mesa: mesaUrl, clave: claveUrl } = leerParametros();
  const evento = await data.getEvento(slug || DEMO_EVENT_SLUG);
  aplicarTema(evento.tema);
  document.title = `Álbum · ${evento.titulo}`;
  const demo = evento.slug === DEMO_EVENT_SLUG;
  // La clave del QR se recuerda: después pueden volver sin escanear.
  if (claveUrl) escribir(claveQR(evento.slug), claveUrl);
  const clave = claveUrl || leer(claveQR(evento.slug));
  let album = await data.getAlbum(evento.id, { clave });
  const existe = (id) => album.mesas.some((m) => m.id === id);
  if (mesaUrl && existe(mesaUrl)) escribir(claveMesa(evento.slug), mesaUrl);
  let mesaId = [mesaUrl, leer(claveMesa(evento.slug))].find((id) => id && existe(id)) ?? null;
  let eligiendo = !mesaId;
  let pendiente = null; // { retoId, blob, url } mientras se confirma la subida.
  let aviso = null; // Mensaje después de subir.

  const cabeza = html`
    <header class="album__cabeza">
      <span class="pie__sello" aria-hidden="true"><span class="pie__monograma">${evento.tema?.monograma ?? ''}</span></span>
      <p class="ev-etiqueta">Álbum de ${textos(evento).evento}</p>
      <h1 class="album__titulo">${evento.titulo}</h1>
      <p class="album__intro">Cumple los retos con tu mesa, sube las fotos y suma puntos. Todas las fotos se quedan en el álbum de ${evento.titulo}.</p>
      ${demo ? crudo(html`<p class="album__demo">Demo: las fotos que subas se quedan solo en este celular.</p>`) : ''}
    </header>`;

  function vistaMesas() {
    return html`<section class="album__bloque album__elegir" aria-labelledby="album-elegir">
      <h2 class="album__subtitulo" id="album-elegir">¿En qué mesa estás?</h2>
      <p class="album__nota">El código QR de tu mesa ya trae su número. Si llegaste sin él, elígela aquí.</p>
      <div class="album__mesas">${album.mesas.map((m) => crudo(html`
        <button class="album__mesa-boton" type="button" data-mesa="${m.id}"${m.id === mesaId ? crudo(' aria-pressed="true"') : ''}>${m.nombre}</button>`))}</div>
    </section>`;
  }

  function vistaRetos() {
    const mesa = album.mesas.find((m) => m.id === mesaId);
    const fila = album.marcador.find((m) => m.mesaId === mesaId);
    const lugarMesa = fila ? album.marcador.indexOf(fila) + 1 : null;
    const hechos = new Set(fila?.retos ?? []);
    return html`<section class="album__bloque album__retos" aria-labelledby="album-mesa">
      <div class="album__marcador">
        <div>
          <p class="ev-etiqueta">Tu mesa</p>
          <h2 class="album__mesa" id="album-mesa">${mesa.nombre}</h2>
        </div>
        <div class="album__puntos">
          <span class="album__puntos-num">${fila?.puntos ?? 0}</span>
          <span class="album__puntos-texto">${lugarMesa && fila.puntos ? `puntos · ${lugar(lugarMesa)}` : 'puntos'}</span>
        </div>
      </div>
      <div class="album__avance" role="progressbar" aria-label="Retos cumplidos" aria-valuemin="0"
        aria-valuemax="${album.retos.length}" aria-valuenow="${hechos.size}">
        <span style="width: ${(hechos.size / album.retos.length) * 100}%"></span>
      </div>
      <p class="album__nota">${hechos.size} de ${album.retos.length} retos cumplidos</p>
      ${aviso ? crudo(html`<p class="album__aviso" role="status" tabindex="-1">${aviso}</p>`) : ''}
      <ol class="album__lista">${album.retos.map((r) => crudo(html`
        <li class="album__reto${hechos.has(r.id) ? ' album__reto--hecho' : ''}">
          <div class="album__reto-texto">
            <span class="album__reto-titulo">${r.titulo}</span>
            <span class="album__reto-puntos">${hechos.has(r.id) ? `Cumplido · +${r.puntos}` : `+${r.puntos} puntos`}</span>
          </div>
          <label class="btn ${hechos.has(r.id) ? 'btn--secondary' : ''} album__tomar">
            ${hechos.has(r.id) ? 'Otra foto' : 'Tomar foto'}
            <input type="file" accept="image/*" capture="environment" data-reto="${r.id}" aria-label="Tomar foto: ${r.titulo}">
          </label>
        </li>`))}</ol>
      <label class="btn btn--secondary btn--full album__libre">
        Subir una foto sin reto
        <input type="file" accept="image/*" data-reto="">
      </label>
      <button class="btn btn--quiet album__cambiar" type="button" data-cambiar>No es mi mesa</button>
    </section>`;
  }

  function vistaConfirmar() {
    const reto = album.retos.find((r) => r.id === pendiente.retoId);
    return html`<section class="album__bloque album__confirmar" aria-labelledby="album-confirmar">
      <h2 class="album__subtitulo" id="album-confirmar">${reto ? reto.titulo : 'Foto para el álbum'}</h2>
      <img class="album__vista" src="${pendiente.url}" alt="La foto que vas a subir">
      <form class="album__form" novalidate>
        <div class="field">
          <label class="field__label" for="album-autor">Tu nombre (opcional)</label>
          <input class="field__control" id="album-autor" name="autor" maxlength="40" autocomplete="given-name"
            placeholder="Así sale en el álbum" value="${leer(claveAutor(evento.slug)) ?? ''}">
        </div>
        <button class="btn btn--lg btn--full" type="submit">Subir al álbum</button>
        <button class="btn btn--quiet" type="button" data-cancelar>Elegir otra foto</button>
      </form>
    </section>`;
  }

  function vistaGaleria() {
    if (!album.fotos.length) {
      return html`<section class="album__bloque"><h2 class="album__subtitulo">Fotos de la fiesta</h2>
        <p class="album__nota">Todavía no hay fotos. ¡Sube la primera!</p></section>`;
    }
    return html`<section class="album__bloque album__galeria" aria-labelledby="album-galeria">
      <h2 class="album__subtitulo" id="album-galeria">Fotos de la fiesta</h2>
      <p class="album__nota">${album.fotos.length} ${album.fotos.length === 1 ? 'foto' : 'fotos'} de ${album.marcador.length} ${album.marcador.length === 1 ? 'mesa' : 'mesas'}</p>
      <div class="album__fotos">${album.fotos.map((f) => crudo(html`
        <figure class="album__foto">
          <img src="${f.src}" alt="${f.reto ?? 'Foto de la fiesta'}, ${f.mesa}" loading="lazy" decoding="async">
          <figcaption><span class="album__foto-mesa">${f.mesa}</span>${f.reto ? ` · ${f.reto}` : ''}${f.autor ? crudo(html`<span class="album__foto-autor">${f.autor}</span>`) : ''}</figcaption>
        </figure>`))}</div>
    </section>`;
  }

  // Sin la clave del QR (evento de cliente): los retos, sin fotos.
  function vistaSinAcceso() {
    return html`<section class="album__bloque" aria-labelledby="album-sin">
      <h2 class="album__subtitulo" id="album-sin">El día de ${textos(evento).evento}</h2>
      <p class="album__nota">En cada mesa habrá un código QR. Escanéalo con la cámara de tu celular para subir tus fotos y ver el álbum.</p>
      <ol class="album__lista">${album.retos.map((r) => crudo(html`
        <li class="album__reto"><div class="album__reto-texto">
          <span class="album__reto-titulo">${r.titulo}</span>
          <span class="album__reto-puntos">+${r.puntos} puntos</span>
        </div></li>`))}</ol>
    </section>`;
  }

  function pintar({ enfocar = false } = {}) {
    let cuerpo;
    if (!album.acceso) cuerpo = vistaSinAcceso();
    else if (pendiente) cuerpo = vistaConfirmar();
    else if (eligiendo) cuerpo = vistaMesas();
    else cuerpo = vistaRetos() + vistaGaleria();
    app.innerHTML = cabeza + cuerpo + html`
      <p class="album__volver"><a class="ev-enlace" href="${rutaInvitacion(evento.slug)}">Ver la invitación</a></p>`;
    if (enfocar) (app.querySelector('.album__aviso') ?? app.querySelector('h2'))?.focus({ preventScroll: false });
  }

  app.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-mesa]');
    if (boton) {
      mesaId = boton.dataset.mesa;
      escribir(claveMesa(evento.slug), mesaId);
      eligiendo = false;
      aviso = null;
      pintar();
      scrollTo(0, 0);
      return;
    }
    if (e.target.closest('[data-cambiar]')) { eligiendo = true; aviso = null; pintar(); }
    if (e.target.closest('[data-cancelar]')) {
      URL.revokeObjectURL(pendiente.url);
      pendiente = null;
      pintar();
    }
  });

  app.addEventListener('change', async (e) => {
    const input = e.target.closest('input[type="file"]');
    const archivo = input?.files?.[0];
    if (!archivo) return;
    try {
      const { foto, mini } = await prepararFoto(archivo);
      pendiente = { retoId: input.dataset.reto || null, blob: foto, mini, url: URL.createObjectURL(foto) };
      aviso = null;
      pintar();
      scrollTo(0, 0);
    } catch (err) {
      aviso = err.message;
      pintar({ enfocar: true });
    }
  });

  app.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const boton = form.querySelector('[type="submit"]');
    boton.disabled = true;
    boton.textContent = 'Subiendo…';
    const autor = form.autor.value.trim();
    if (autor) escribir(claveAutor(evento.slug), autor);
    try {
      const r = await data.subirFotoAlbum(evento.id, {
        mesaId, retoId: pendiente.retoId, autor, foto: pendiente.blob, mini: pendiente.mini, clave,
      });
      const mesa = album.mesas.find((m) => m.id === mesaId).nombre;
      aviso = r.puntosGanados
        ? `¡+${r.puntosGanados} puntos para la ${mesa}! Ya van ${puntosTexto(r.totalMesa)}.`
        : pendiente.retoId
          ? `Tu foto ya está en el álbum. Ese reto ya lo había cumplido tu mesa: prueben otro para sumar puntos.`
          : 'Tu foto ya está en el álbum.';
      pendiente = null;
      album = await data.getAlbum(evento.id, { clave });
      pintar({ enfocar: true });
    } catch (err) {
      boton.disabled = false;
      boton.textContent = 'Subir al álbum';
      form.insertAdjacentHTML('beforeend', html`<p class="album__error" role="alert">${err.message || 'No pudimos subir tu foto. Intenta de nuevo.'}</p>`);
    }
  });

  pintar();
}

iniciar().catch((err) => {
  app.innerHTML = html`<p class="error">${err.message || 'No pudimos cargar el álbum.'}</p>`;
  console.error(err);
});
