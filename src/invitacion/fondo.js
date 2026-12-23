// Fondo con movimiento (tema.fondo "sombras"): sombras de ramas de mezquite que
// caen sobre la invitación y se mecen despacio, como la luz entre los árboles
// de su sesión. Es un SVG generado aquí (sin imágenes ni video), difuminado y
// casi transparente, que solo se mueve con transform. Sin animación si el
// invitado pidió reducir movimiento (ver invitacion.css).

// Números pseudoaleatorios repetibles: las ramas salen igual en cada visita.
function aleatorio(semilla) {
  let s = semilla;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Una rama: curva suave con hojitas en pares a lo largo (como el mezquite).
function rama(r, x0, y0, largo, angulo) {
  const piezas = [];
  const curva = (r() - 0.5) * 0.9;
  let [x, y, a] = [x0, y0, angulo];
  const puntos = [[x, y]];
  for (let t = 0; t < largo; t += 9) {
    a += curva / 14;
    x += Math.cos(a) * 9;
    y += Math.sin(a) * 9;
    puntos.push([x, y]);
    if (t > 30) {
      for (const lado of [-1, 1]) {
        const ah = a + lado * (0.9 + r() * 0.4);
        const l = 7 + r() * 5;
        const cx = x + Math.cos(ah) * l * 0.6;
        const cy = y + Math.sin(ah) * l * 0.6;
        piezas.push(`<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(l / 2).toFixed(1)}" ry="${(1.6 + r()).toFixed(1)}" transform="rotate(${((ah * 180) / Math.PI).toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})"/>`);
      }
    }
  }
  const d = puntos.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
  return `<path d="${d}" fill="none" stroke-width="${(2 + r() * 2).toFixed(1)}"/>${piezas.join('')}`;
}

// El difuminado va dentro del SVG y el SVG se usa como imagen: el navegador lo
// dibuja una sola vez y luego solo lo mueve (con filter: blur en CSS lo volvía
// a dibujar en cada cuadro y la página bajaba a pocos cuadros por segundo).
function svgSombras(color) {
  const r = aleatorio(1204);
  const ramas = [];
  // Ramas que entran desde las orillas, sobre todo arriba y a los lados.
  for (let i = 0; i < 9; i++) {
    const desdeIzq = i % 2 === 0;
    const x0 = desdeIzq ? -20 : 420;
    const y0 = 40 + r() * 760;
    const ang = (desdeIzq ? 0 : Math.PI) + (r() - 0.5) * 0.9;
    ramas.push(rama(r, x0, y0, 180 + r() * 160, ang));
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 900" width="400" height="900">
    <filter id="d" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="3"/></filter>
    <g fill="${color}" stroke="${color}" filter="url(#d)">${ramas.join('')}</g></svg>`;
}

// Motas de luz (tema.motas): puntitos que suben despacio, como polvo en un rayo
// de sol, en el color de texto secundario y algunas en el acento. Canvas con
// pocas piezas; se detiene con la pestaña oculta y no corre con "reducir
// movimiento".
function montarMotas(tema) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const lienzo = document.createElement('canvas');
  lienzo.className = 'fondo-motas';
  lienzo.setAttribute('aria-hidden', 'true');
  document.body.prepend(lienzo);
  const ctx = lienzo.getContext('2d');
  const colores = [tema.colores?.text2 ?? '#5E6466', tema.colores?.text2 ?? '#5E6466', tema.colores?.accent ?? '#9C1C1C'];
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let ancho = 0;
  let alto = 0;
  const medir = () => {
    ancho = window.innerWidth;
    alto = window.innerHeight;
    lienzo.width = ancho * dpr;
    lienzo.height = alto * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  medir();
  window.addEventListener('resize', medir);
  const nueva = (enCualquierParte) => ({
    x: Math.random() * ancho,
    y: enCualquierParte ? Math.random() * alto : alto + 10,
    r: 0.8 + Math.random() * 1.6,
    color: colores[Math.floor(Math.random() * colores.length)],
    vx: (Math.random() - 0.5) * 0.5,
    vy: -0.24 - Math.random() * 0.5,
    vida: 0,
    duracion: 150 + Math.random() * 150,
    max: 0.18 + Math.random() * 0.25,
  });
  const motas = Array.from({ length: 34 }, () => nueva(true));
  let corriendo = true;
  let par = false;
  const cuadro = () => {
    if (!corriendo) return;
    // Se redibuja un cuadro sí y uno no: a esta lentitud no se nota y cuesta la mitad.
    par = !par;
    if (par) { requestAnimationFrame(cuadro); return; }
    ctx.clearRect(0, 0, ancho, alto);
    for (let i = 0; i < motas.length; i++) {
      const m = motas[i];
      m.vida += 1;
      m.x += m.vx;
      m.y += m.vy;
      const t = m.vida / m.duracion;
      if (t >= 1 || m.y < -10) { motas[i] = nueva(false); continue; }
      ctx.globalAlpha = m.max * Math.sin(Math.PI * t);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(cuadro);
  };
  document.addEventListener('visibilitychange', () => {
    corriendo = !document.hidden;
    if (corriendo) requestAnimationFrame(cuadro);
  });
  requestAnimationFrame(cuadro);
}

// Mariposas (tema.fondo "mariposas"): unas cuantas mariposas de línea fina, en
// el acento y el color de texto del tema, que vuelan despacio por las orillas
// y aletean. Son SVG dibujados aquí (nada de imágenes generadas ni stickers);
// cada ala se mueve sola con transform. Sin vuelo ni aleteo si el invitado
// pidió reducir movimiento (ver invitacion.css).
function svgMariposa(relleno, linea) {
  // Ala derecha (la izquierda es su espejo): ala de arriba grande y redondeada,
  // ala de abajo más chica, con dos venas finas en cada una.
  const ala = `<path d="M50 46 C58 26 74 10 90 12 C99 14 98 30 90 40 C82 49 66 50 50 50 Z"/>
    <path d="M50 52 C62 54 78 58 82 70 C85 80 74 88 64 82 C56 77 52 66 50 56 Z"/>
    <path class="vena" d="M52 47 C64 36 76 26 88 20 M52 49 C66 46 78 42 90 36 M52 55 C60 62 68 70 72 80"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
    <g fill="${relleno}" stroke="${linea}" stroke-width="1.2" stroke-linejoin="round">
      <g class="mariposa__ala mariposa__ala--der">${ala}</g>
      <g class="mariposa__ala mariposa__ala--izq"><g transform="matrix(-1 0 0 1 100 0)">${ala}</g></g>
    </g>
    <path d="M50 40 C52 46 52 62 50 70 C48 62 48 46 50 40 Z" fill="${linea}"/>
    <path d="M50 41 C48 34 45 30 42 28 M50 41 C52 34 55 30 58 28" fill="none" stroke="${linea}" stroke-width="1" stroke-linecap="round"/>
  </svg>`;
}

// Dónde vuela cada una (en % de la pantalla), su tamaño y su ritmo. Pegadas a
// las orillas para no tapar el texto.
const VUELOS = [
  { x: 4, y: 12, tam: 46, dur: 19, giro: -18 },
  { x: 84, y: 27, tam: 36, dur: 23, giro: 22 },
  { x: 3, y: 55, tam: 30, dur: 21, giro: -10 },
  { x: 83, y: 70, tam: 42, dur: 25, giro: 16 },
  { x: 50, y: 94, tam: 26, dur: 17, giro: -24 },
];

function montarMariposas(tema) {
  const c = tema.colores ?? {};
  const acento = c.accent ?? '#8A6FB0';
  const linea = c.text2 ?? c.text ?? '#3B2F4A';
  const capa = document.createElement('div');
  capa.className = 'fondo-mariposas';
  capa.setAttribute('aria-hidden', 'true');
  capa.innerHTML = VUELOS.map((v, i) => {
    // Una de cada dos lleva el ala del acento más clara, para que no se vean iguales.
    const relleno = `color-mix(in srgb, ${acento} ${i % 2 ? 38 : 62}%, transparent)`;
    return `<span class="mariposa" style="left:${v.x}%;top:${v.y}%;width:${v.tam}px;--vuelo:${v.dur}s;--giro:${v.giro}deg;--retraso:${-i * 3.7}s">
      <span class="mariposa__cuerpo">${svgMariposa(relleno, linea)}</span></span>`;
  }).join('');
  document.body.prepend(capa);
}

export function montarFondo(tema) {
  if (tema?.motas) montarMotas(tema);
  if (tema?.fondo === 'mariposas') return montarMariposas(tema);
  if (tema?.fondo !== 'sombras') return;
  const capa = document.createElement('img');
  capa.className = 'fondo-sombras';
  capa.alt = '';
  capa.setAttribute('aria-hidden', 'true');
  capa.decoding = 'async';
  capa.src = `data:image/svg+xml,${encodeURIComponent(svgSombras(tema.colores?.text ?? '#1A1A1C'))}`;
  document.body.prepend(capa);
}
