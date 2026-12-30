// Subvista "Álbum con retos" (Más, solo si evento.album): las fotos que suben
// las mesas, el marcador, los QR de cada mesa para imprimir, y ocultar o
// descargar cada foto.
import { enlaceAlbum, rutaAlbum } from '../../lib/links.js';
import { html, crudo } from '../../lib/dom.js';
import { goldRule, statCard, chips, abrirBottomSheet, toast, plural } from '../../lib/ui.js';
import { subvista } from '../componentes.js';
import { qrSvg, descargarQR } from '../qr.js';

const archivoMesa = (evento, mesa) => `qr-${evento.slug}-${mesa.nombre.toLowerCase().replace(/\s+/g, '-')}`;

// Hoja de tarjetas para imprimir: una por mesa, 2 por fila en carta.
function imprimirTarjetas(evento, mesas, clave) {
  const hoja = document.createElement('div');
  hoja.className = 'tarjetas-qr';
  hoja.innerHTML = mesas.map((m) => html`
    <div class="tarjeta-qr">
      <p class="tarjeta-qr__etiqueta">Retos de fotos</p>
      <p class="tarjeta-qr__mesa">${m.nombre}</p>
      <div class="tarjeta-qr__codigo">${crudo(qrSvg(enlaceAlbum(evento.slug, m.id, clave), { titulo: `QR de la ${m.nombre}` }))}</div>
      <p class="tarjeta-qr__texto">Escanea con la cámara, cumple los retos con tu mesa y suma puntos.</p>
      <p class="tarjeta-qr__nombres">${evento.titulo}</p>
    </div>`).join('');
  document.body.append(hoja);
  document.body.classList.add('imprimiendo-qr');
  const quitar = () => {
    hoja.remove();
    document.body.classList.remove('imprimiendo-qr');
    removeEventListener('afterprint', quitar);
  };
  addEventListener('afterprint', quitar);
  print();
  // Algunos navegadores no avisan afterprint: se limpia al volver.
  setTimeout(() => { if (document.body.contains(hoja)) quitar(); }, 60_000);
}

export async function montar(destino, ctx) {
  const { evento, data } = ctx;
  const el = subvista(destino, ctx);
  const caja = document.createElement('div');
  caja.className = 'album-panel';
  el.append(caja);
  let filtro = 'todas';

  async function pintar() {
    const album = await data.getAlbum(evento.id, { conOcultas: true });
    if (!album.acceso) {
      caja.innerHTML = html`<div class="sheet mas__vacio">${crudo(goldRule({ ornament: true, width: '50%' }))}
        <h3 class="t-h2">Su álbum aún no está activo</h3>
        <p class="t-body">El álbum con retos es parte del paquete Premium. Cuando lo activemos, aquí van a encontrar los códigos QR de sus mesas y todas las fotos.</p></div>`;
      return;
    }
    if (!album.mesas.length) {
      caja.innerHTML = html`<div class="sheet mas__vacio">${crudo(goldRule({ ornament: true, width: '50%' }))}
        <h3 class="t-h2">Primero, sus mesas</h3>
        <p class="t-body">Cada mesa lleva su código QR. Agreguen sus mesas en la pestaña Mesas y aquí aparecerán sus tarjetas para imprimir.</p>
        <a class="btn" href="#mesas">Ir a Mesas</a></div>`;
      return;
    }
    const visibles = album.fotos.filter((f) => !f.oculta);
    const retosCumplidos = album.marcador.reduce((a, m) => a + m.retos.length, 0);
    const mesasConFotos = new Set(album.fotos.map((f) => f.mesaId));
    const opciones = [['todas', 'Todas'], ...album.mesas.filter((m) => mesasConFotos.has(m.id)).map((m) => [m.id, m.nombre])];
    if (!opciones.some(([k]) => k === filtro)) filtro = 'todas';
    const fotos = filtro === 'todas' ? album.fotos : album.fotos.filter((f) => f.mesaId === filtro);
    const max = album.marcador[0]?.puntos || 1;

    caja.innerHTML = html`
      <p class="t-body">Sus invitados escanean el QR de su mesa, cumplen los retos con fotos y suman puntos. Aquí ven todas las fotos y las pueden descargar.</p>
      <div class="album-panel__totales">
        ${crudo(statCard({ value: visibles.length, label: 'Fotos' }))}
        ${crudo(statCard({ value: album.marcador.length, label: 'Mesas jugando', note: `de ${album.mesas.length}` }))}
        ${crudo(statCard({ value: retosCumplidos, label: 'Retos cumplidos' }))}
      </div>

      <section class="sheet album-panel__bloque" aria-labelledby="ap-marcador">
        <h3 class="t-h3" id="ap-marcador">Marcador de mesas</h3>
        ${album.marcador.length ? crudo(html`<ol class="album-panel__marcador">${album.marcador.map((m, i) => crudo(html`
          <li class="album-panel__fila">
            <span class="album-panel__lugar">${i + 1}</span>
            <span class="t-body t-strong album-panel__mesa">${m.mesa}</span>
            <span class="album-panel__barra" aria-hidden="true"><span style="width: ${Math.max(4, (m.puntos / max) * 100)}%"></span></span>
            <span class="t-body album-panel__pts">${m.puntos}</span>
          </li>`))}</ol>`) : crudo(html`<p class="t-meta">Cuando las mesas suban fotos, aquí verán quién va ganando.</p>`)}
      </section>

      <section class="sheet album-panel__bloque" aria-labelledby="ap-qr">
        <h3 class="t-h3" id="ap-qr">Códigos QR de las mesas</h3>
        <p class="t-body">Una tarjeta por mesa, lista para imprimir y poner en el centro de mesa. Cada QR ya sabe de qué mesa es.</p>
        <button class="btn btn--full" type="button" data-imprimir>Imprimir tarjetas (${album.mesas.length} mesas)</button>
        <details class="album-panel__mesas">
          <summary class="t-body t-strong">Ver o descargar el QR de una mesa</summary>
          <div class="album-panel__lista-qr">${album.mesas.map((m) => crudo(html`
            <button class="btn btn--secondary" type="button" data-qr="${m.id}">${m.nombre}</button>`))}</div>
        </details>
        <a class="btn btn--quiet" href="${rutaAlbum(evento.slug, null, album.clave)}" target="_blank" rel="noopener">Ver el álbum como invitado</a>
      </section>

      <section class="album-panel__bloque" aria-labelledby="ap-fotos">
        <h3 class="t-h3" id="ap-fotos">Fotos de la fiesta</h3>
        ${opciones.length > 2 ? crudo(chips(opciones, filtro, 'Filtrar por mesa')) : ''}
        ${fotos.length ? crudo(html`<div class="album-panel__fotos">${fotos.map((f) => crudo(html`
          <button class="album-panel__foto${f.oculta ? ' album-panel__foto--oculta' : ''}" type="button" data-foto="${f.id}">
            <img src="${f.src}" alt="${f.reto ?? 'Foto libre'}, ${f.mesa}" loading="lazy" decoding="async">
            <span class="album-panel__pie">${f.mesa}${f.oculta ? ' · Oculta' : f.puntos ? ` · +${f.puntos}` : ''}</span>
          </button>`))}</div>`) : crudo(html`<div class="sheet mas__vacio">${crudo(goldRule({ ornament: true, width: '50%' }))}
            <p class="t-body">Todavía no hay fotos. El día de su boda van a ir apareciendo aquí.</p></div>`)}
      </section>`;

    caja.querySelector('[data-imprimir]').addEventListener('click', () => imprimirTarjetas(evento, album.mesas, album.clave));
    for (const b of caja.querySelectorAll('[data-qr]')) {
      b.addEventListener('click', () => abrirQRMesa(album.mesas.find((m) => m.id === b.dataset.qr), album.clave));
    }
    for (const b of caja.querySelectorAll('[data-chip]')) {
      b.addEventListener('click', () => { filtro = b.dataset.chip; pintar(); });
    }
    for (const b of caja.querySelectorAll('[data-foto]')) {
      b.addEventListener('click', () => abrirFoto(album.fotos.find((f) => f.id === b.dataset.foto)));
    }
  }

  function abrirQRMesa(mesa, clave) {
    const enlace = enlaceAlbum(evento.slug, mesa.id, clave);
    const cuerpo = document.createElement('div');
    cuerpo.className = 'qr';
    cuerpo.innerHTML = html`
      <div class="qr__marco">${crudo(qrSvg(enlace, { titulo: `QR de la ${mesa.nombre}` }))}</div>
      <p class="t-body">Lleva a los retos de la ${mesa.nombre}: <span class="ficha__url">${enlace}</span></p>
      <button class="btn btn--full" type="button" data-descargar>Descargar QR</button>`;
    cuerpo.querySelector('[data-descargar]').addEventListener('click', async () => {
      await descargarQR(enlace, archivoMesa(evento, mesa));
      toast(`Descargamos el QR de la ${mesa.nombre}.`);
    });
    abrirBottomSheet({ titulo: `QR de la ${mesa.nombre}`, contenido: cuerpo });
  }

  function abrirFoto(f) {
    const cuerpo = document.createElement('div');
    cuerpo.className = 'album-panel__detalle';
    cuerpo.innerHTML = html`
      <img class="album-panel__grande" src="${f.srcGrande}" alt="${f.reto ?? 'Foto libre'}, ${f.mesa}">
      <p class="t-body"><span class="t-strong">${f.mesa}</span> · ${f.reto ?? 'Foto sin reto'}${f.puntos ? ` · +${f.puntos} puntos` : ''}</p>
      ${f.autor ? crudo(html`<p class="t-meta">La subió ${f.autor}</p>`) : ''}
      <a class="btn btn--full" href="${f.srcGrande}" download="${evento.slug}-${f.id}.jpg">Descargar foto</a>
      <button class="btn btn--secondary btn--full" type="button" data-ocultar>${f.oculta ? 'Volver a mostrar en el álbum' : 'Ocultar del álbum'}</button>
      <p class="t-meta">${f.oculta ? 'Sus invitados no la ven y no cuenta puntos.' : 'Si la ocultan, sus invitados dejan de verla y no cuenta puntos. La pueden volver a mostrar.'}</p>`;
    const hoja = abrirBottomSheet({ titulo: 'Foto del álbum', contenido: cuerpo });
    cuerpo.querySelector('[data-ocultar]').addEventListener('click', async () => {
      await data.ocultarFotoAlbum(f.id, !f.oculta);
      hoja.cerrar();
      toast(f.oculta ? 'La foto volvió al álbum.' : 'Ocultamos la foto del álbum.');
      await pintar();
    });
  }

  await pintar();
}
