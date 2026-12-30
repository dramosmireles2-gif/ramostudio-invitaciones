// Plano del salón (panel de novios): medidas y acomodo, sin DOM.
// Todo va en centímetros: el salón, las mesas y los elementos (pista, músicos…).
//
// evento.plano = {
//   salon: { ancho, largo },
//   elementos: [{ id, tipo, x, y, ancho, largo, nombre? }],   // x, y = centro
//   mesas: { [mesaId]: { x, y, forma: 'redonda'|'cuadrada'|'rectangular', girada? } },
// }
// Sin evento.plano (o con mesas nuevas sin lugar) se arma un acomodo inicial.

export const PASO = 25; // Al mover, todo cae en múltiplos de 25 cm.
const SILLA = 60; // Espacio por silla alrededor de la mesa.
const FUERA = 32; // Distancia del borde de la mesa al centro de la silla.
export const RADIO_SILLA = 22;

export const FORMAS = [['redonda', 'Redonda'], ['cuadrada', 'Cuadrada'], ['rectangular', 'Rectangular']];

// Elementos que se pueden poner en el plano, con su tamaño inicial.
export const TIPOS = {
  pista: { nombre: 'Pista de baile', ancho: 600, largo: 600 },
  novios: { nombre: 'Mesa de novios', ancho: 400, largo: 100 },
  musicos: { nombre: 'Músicos', ancho: 500, largo: 300 },
  dj: { nombre: 'DJ', ancho: 300, largo: 200 },
  regalos: { nombre: 'Mesa de regalos', ancho: 200, largo: 80 },
  postres: { nombre: 'Mesa de postres', ancho: 240, largo: 90 },
  pastel: { nombre: 'Pastel', ancho: 120, largo: 120 },
  barra: { nombre: 'Barra', ancho: 400, largo: 80 },
  cabina: { nombre: 'Cabina de fotos', ancho: 250, largo: 250 },
  entrada: { nombre: 'Entrada', ancho: 300, largo: 40 },
};

const redondear = (v, paso = PASO) => Math.round(v / paso) * paso;
export const ajustarAPaso = (v) => redondear(v);

// Medidas de una mesa según su forma y sus lugares: { ancho, largo, radio? }.
export function medidasMesa(forma, lugares) {
  const n = Math.max(1, lugares);
  if (forma === 'cuadrada') {
    const lado = Math.max(110, Math.ceil(n / 4) * SILLA);
    return { ancho: lado, largo: lado };
  }
  if (forma === 'rectangular') {
    const lado = Math.max(120, Math.ceil(n / 2) * SILLA);
    return { ancho: lado, largo: 90 };
  }
  // Redonda: las sillas, a FUERA del borde, caben con su espacio.
  const radio = Math.max(60, (n * SILLA) / (2 * Math.PI) - FUERA);
  return { ancho: radio * 2, largo: radio * 2, radio };
}

// Tamaño que ocupa la mesa con sus sillas (para acomodar y para "Ajustar").
export function huellaMesa(forma, lugares, girada = false) {
  const m = medidasMesa(forma, lugares);
  const ancho = m.ancho + 2 * (FUERA + RADIO_SILLA);
  const largo = m.largo + 2 * (FUERA + RADIO_SILLA);
  return girada ? { ancho: largo, largo: ancho } : { ancho, largo };
}

// Centro de cada silla, relativo al centro de la mesa: [{ x, y }].
export function sillas(forma, lugares, girada = false) {
  const n = Math.max(1, lugares);
  const m = medidasMesa(forma, n);
  let puntos;
  if (forma === 'redonda') {
    const orbita = m.radio + FUERA;
    puntos = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(a) * orbita, y: Math.sin(a) * orbita };
    });
  } else if (forma === 'cuadrada') {
    // Se reparten por lados (arriba, derecha, abajo, izquierda) en el sentido del reloj.
    const porLado = [0, 0, 0, 0];
    for (let k = 0; k < n; k++) porLado[k % 4] += 1;
    const l = m.ancho / 2;
    const d = l + FUERA;
    puntos = [];
    porLado.forEach((c, lado) => {
      for (let i = 0; i < c; i++) {
        const t = -l + ((i + 0.5) * (2 * l)) / c;
        puntos.push([{ x: t, y: -d }, { x: d, y: t }, { x: -t, y: d }, { x: -d, y: -t }][lado]);
      }
    });
  } else {
    // Rectangular: la mitad de un lado largo y la mitad del otro.
    const arriba = Math.ceil(n / 2);
    const abajo = n - arriba;
    const l = m.ancho / 2;
    const d = m.largo / 2 + FUERA;
    const fila = (c, y, sentido) => Array.from({ length: c }, (_, i) => ({ x: sentido * (-l + ((i + 0.5) * (2 * l)) / c), y }));
    puntos = [...fila(arriba, -d, 1), ...fila(abajo, d, -1)];
  }
  return girada ? puntos.map((p) => ({ x: -p.y, y: p.x })) : puntos;
}

// Acomodo inicial: mesa de novios arriba, la pista frente a ella con los
// músicos a un lado, las mesas alrededor y regalos y postres junto a la entrada.
export function planoInicial(mesas) {
  const n = mesas.length;
  const huella = Math.max(260, ...mesas.map((m) => huellaMesa('redonda', m.capacidad).ancho)) + 60;
  const columnas = Math.max(4, Math.min(6, Math.ceil(Math.sqrt(n * 1.6))));
  const ancho = Math.max(2000, redondear(columnas * huella + 200, 100));
  const cx = redondear(ancho / 2, 50);
  const elementos = [
    { id: 'novios', tipo: 'novios', x: cx, y: 200 },
    { id: 'pista', tipo: 'pista', x: cx, y: 650 },
    { id: 'musicos', tipo: 'musicos', x: redondear(cx + 300 + 60 + 250, 50), y: 500 },
  ];
  // Las mesas van en filas, dejando libre el rectángulo de la pista y los músicos.
  const libres = [];
  const ocupado = { x1: cx - 360, x2: cx + 920, y1: 0, y2: 1000 };
  for (let fila = 0; libres.length < n; fila++) {
    const y = 300 + fila * huella;
    for (let c = 0; c < columnas; c++) {
      const x = 100 + huella / 2 + c * huella + (ancho - 200 - columnas * huella) / 2;
      if (x > ocupado.x1 - huella / 2 && x < ocupado.x2 + huella / 2 && y < ocupado.y2 + huella / 2) continue;
      libres.push({ x: redondear(x), y: redondear(y) });
      if (libres.length >= n) break;
    }
    if (fila > 50) break;
  }
  const lugares = Object.fromEntries(mesas.map((m, i) => [m.id, { ...libres[i], forma: 'redonda' }]));
  const ultimo = Math.max(1100, ...libres.map((p) => p.y)) + huella / 2 + 100;
  const largo = redondear(ultimo + 250, 100);
  elementos.push(
    { id: 'regalos', tipo: 'regalos', x: 300, y: largo - 150 },
    { id: 'postres', tipo: 'postres', x: ancho - 300, y: largo - 150 },
    { id: 'entrada', tipo: 'entrada', x: cx, y: largo - 20 },
  );
  return {
    salon: { ancho, largo },
    elementos: elementos.map((e) => ({ ...e, ancho: TIPOS[e.tipo].ancho, largo: TIPOS[e.tipo].largo })),
    mesas: lugares,
  };
}

// Completa un plano guardado: quita mesas que ya no existen y da lugar a las
// nuevas (abajo de todo, sin encimarse con nada).
export function completarPlano(guardado, mesas) {
  if (!guardado?.salon) return planoInicial(mesas);
  const plano = structuredClone(guardado);
  plano.elementos = (plano.elementos ?? []).filter((e) => TIPOS[e.tipo]);
  const ids = new Set(mesas.map((m) => m.id));
  plano.mesas = Object.fromEntries(Object.entries(plano.mesas ?? {}).filter(([id]) => ids.has(id)));
  for (const m of mesas) {
    if (plano.mesas[m.id]) continue;
    plano.mesas[m.id] = { ...lugarLibre(plano, mesas, huellaMesa('redonda', m.capacidad)), forma: 'redonda' };
  }
  return plano;
}

// Cajas (centro y tamaño) de todo lo que hay en el plano.
export function cajas(plano, mesas) {
  const deMesas = mesas.filter((m) => plano.mesas[m.id]).map((m) => {
    const p = plano.mesas[m.id];
    return { id: m.id, x: p.x, y: p.y, ...huellaMesa(p.forma, m.capacidad, p.girada) };
  });
  return [...deMesas, ...plano.elementos.map((e) => ({ id: e.id, x: e.x, y: e.y, ancho: e.ancho, largo: e.largo }))];
}

const choca = (a, b, margen = 20) => Math.abs(a.x - b.x) * 2 < a.ancho + b.ancho + margen * 2
  && Math.abs(a.y - b.y) * 2 < a.largo + b.largo + margen * 2;

// Primer lugar libre del salón para algo de este tamaño, de arriba abajo; si
// no hay, debajo de todo (y el salón crece).
export function lugarLibre(plano, mesas, tam) {
  const ocupadas = cajas(plano, mesas);
  const { ancho, largo } = plano.salon;
  for (let y = tam.largo / 2 + 50; y <= largo - tam.largo / 2; y += 50) {
    for (let x = tam.ancho / 2 + 50; x <= ancho - tam.ancho / 2; x += 50) {
      const c = { x, y, ...tam };
      if (!ocupadas.some((o) => choca(o, c))) return { x: redondear(x), y: redondear(y) };
    }
  }
  const fondo = Math.max(largo, ...ocupadas.map((o) => o.y + o.largo / 2));
  plano.salon.largo = redondear(fondo + tam.largo + 100, 100);
  return { x: redondear(tam.ancho / 2 + 100), y: redondear(fondo + tam.largo / 2 + 50) };
}

// Rectángulo que abarca el salón y todo lo que tiene (aunque algo quede fuera).
export function limites(plano, mesas) {
  const todo = [{ x: plano.salon.ancho / 2, y: plano.salon.largo / 2, ancho: plano.salon.ancho, largo: plano.salon.largo }, ...cajas(plano, mesas)];
  const x1 = Math.min(...todo.map((c) => c.x - c.ancho / 2));
  const y1 = Math.min(...todo.map((c) => c.y - c.largo / 2));
  const x2 = Math.max(...todo.map((c) => c.x + c.ancho / 2));
  const y2 = Math.max(...todo.map((c) => c.y + c.largo / 2));
  return { x: x1, y: y1, ancho: x2 - x1, largo: y2 - y1 };
}

// "18 × 24 m"
export const metros = (cm) => `${(cm / 100).toLocaleString('es-MX', { maximumFractionDigits: 1 })} m`;
