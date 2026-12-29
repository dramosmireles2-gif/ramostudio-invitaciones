// Código QR sin librerías (modo byte, corrección de errores M, versiones 1 a
// 10: hasta 213 bytes, de sobra para un enlace). Sigue el algoritmo de la norma
// ISO/IEC 18004 como lo explica el generador de Project Nayuki (MIT).
// qrSvg(texto) devuelve el SVG listo para meter en la página o descargar.

// Corrección M, por versión (índice 0 sin usar).
const ECC_POR_BLOQUE = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOQUES = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const FORMATO_M = 0; // Bits de formato de la corrección M.

const bit = (x, i) => ((x >>> i) & 1) !== 0;

function modulosDeDatos(ver) {
  let n = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const alin = Math.floor(ver / 7) + 2;
    n -= (25 * alin - 10) * alin - 55;
    if (ver >= 7) n -= 36;
  }
  return n;
}

const palabrasDeDatos = (ver) => Math.floor(modulosDeDatos(ver) / 8) - ECC_POR_BLOQUE[ver] * BLOQUES[ver];

// Multiplicación en GF(2^8) módulo x^8 + x^4 + x^3 + x^2 + 1.
function mult(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function divisorRS(grado) {
  const r = Array(grado - 1).fill(0).concat([1]);
  let raiz = 1;
  for (let i = 0; i < grado; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = mult(r[j], raiz);
      if (j + 1 < r.length) r[j] ^= r[j + 1];
    }
    raiz = mult(raiz, 0x02);
  }
  return r;
}

function restoRS(datos, divisor) {
  const r = divisor.map(() => 0);
  for (const b of datos) {
    const factor = b ^ r.shift();
    r.push(0);
    divisor.forEach((c, i) => { r[i] ^= mult(c, factor); });
  }
  return r;
}

function conCorreccion(datos, ver) {
  const nBloques = BLOQUES[ver];
  const largoEcc = ECC_POR_BLOQUE[ver];
  const total = Math.floor(modulosDeDatos(ver) / 8);
  const cortos = nBloques - (total % nBloques);
  const largoCorto = Math.floor(total / nBloques);
  const divisor = divisorRS(largoEcc);
  const bloques = [];
  for (let i = 0, k = 0; i < nBloques; i++) {
    const dat = datos.slice(k, k + largoCorto - largoEcc + (i < cortos ? 0 : 1));
    k += dat.length;
    const ecc = restoRS(dat, divisor);
    if (i < cortos) dat.push(0);
    bloques.push(dat.concat(ecc));
  }
  const out = [];
  for (let i = 0; i < bloques[0].length; i++) {
    bloques.forEach((b, j) => {
      if (i !== largoCorto - largoEcc || j >= cortos) out.push(b[i]);
    });
  }
  return out;
}

function posicionesAlineacion(ver, tam) {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2;
  const paso = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let p = tam - 7; r.length < n; p -= paso) r.splice(1, 0, p);
  return r;
}

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

// Matriz del QR: true = módulo oscuro.
export function qrMatriz(texto) {
  const bytes = [...new TextEncoder().encode(texto)];
  let ver = 1;
  while (ver <= 10 && 4 + (ver < 10 ? 8 : 16) + bytes.length * 8 > palabrasDeDatos(ver) * 8) ver++;
  if (ver > 10) throw new Error('El texto es demasiado largo para el código QR.');

  // Bits: modo byte (0100), longitud, datos, terminador y relleno.
  const bits = [];
  const poner = (valor, n) => { for (let i = n - 1; i >= 0; i--) bits.push((valor >>> i) & 1); };
  poner(0b0100, 4);
  poner(bytes.length, ver < 10 ? 8 : 16);
  for (const b of bytes) poner(b, 8);
  const capacidad = palabrasDeDatos(ver) * 8;
  poner(0, Math.min(4, capacidad - bits.length));
  poner(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < capacidad; p ^= 0xec ^ 0x11) poner(p, 8);
  const datos = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const palabras = conCorreccion(datos, ver);

  const tam = ver * 4 + 17;
  const m = Array.from({ length: tam }, () => Array(tam).fill(false));
  const fija = Array.from({ length: tam }, () => Array(tam).fill(false));
  const fijar = (x, y, oscuro) => { m[y][x] = oscuro; fija[y][x] = true; };

  // Patrones fijos: temporización, buscadores, alineación, formato y versión.
  for (let i = 0; i < tam; i++) { fijar(6, i, i % 2 === 0); fijar(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [tam - 4, 3], [3, tam - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < tam && y >= 0 && y < tam) fijar(x, y, d !== 2 && d !== 4);
      }
    }
  }
  const alin = posicionesAlineacion(ver, tam);
  alin.forEach((ax, i) => alin.forEach((ay, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === alin.length - 1) || (i === alin.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) fijar(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }));

  const formato = (mascara) => {
    const dato = (FORMATO_M << 3) | mascara;
    let r = dato;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((dato << 10) | r) ^ 0x5412;
    for (let i = 0; i <= 5; i++) fijar(8, i, bit(b, i));
    fijar(8, 7, bit(b, 6));
    fijar(8, 8, bit(b, 7));
    fijar(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i++) fijar(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i++) fijar(tam - 1 - i, 8, bit(b, i));
    for (let i = 8; i < 15; i++) fijar(8, tam - 15 + i, bit(b, i));
    fijar(8, tam - 8, true);
  };
  formato(0);
  if (ver >= 7) {
    let r = ver;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (ver << 12) | r;
    for (let i = 0; i < 18; i++) {
      const a = tam - 11 + (i % 3);
      const c = Math.floor(i / 3);
      fijar(a, c, bit(b, i));
      fijar(c, a, bit(b, i));
    }
  }

  // Datos en zigzag, de dos columnas en dos, de abajo hacia arriba y de regreso.
  let i = 0;
  for (let der = tam - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5;
    for (let v = 0; v < tam; v++) {
      for (let j = 0; j < 2; j++) {
        const x = der - j;
        const y = ((der + 1) & 2) === 0 ? tam - 1 - v : v;
        if (!fija[y][x] && i < palabras.length * 8) {
          m[y][x] = bit(palabras[i >>> 3], 7 - (i & 7));
          i++;
        }
      }
    }
  }

  const aplicar = (k) => {
    for (let y = 0; y < tam; y++) for (let x = 0; x < tam; x++) if (!fija[y][x] && MASCARAS[k](x, y)) m[y][x] = !m[y][x];
  };
  let mejor = 0;
  let menor = Infinity;
  for (let k = 0; k < 8; k++) {
    aplicar(k);
    formato(k);
    const p = penalizacion(m);
    if (p < menor) { menor = p; mejor = k; }
    aplicar(k);
  }
  aplicar(mejor);
  formato(mejor);
  return m;
}

// Penalización de la norma: tiras del mismo color, bloques de 2x2, patrones
// parecidos a los buscadores y equilibrio entre claros y oscuros.
function penalizacion(m) {
  const tam = m.length;
  let p = 0;
  const lineas = [];
  for (let a = 0; a < tam; a++) {
    lineas.push(m[a]);
    lineas.push(m.map((fila) => fila[a]));
  }
  const buscador = [true, false, true, true, true, false, true];
  for (const l of lineas) {
    for (let i = 0, corrida = 1; i < tam; i++) {
      if (i > 0 && l[i] === l[i - 1]) corrida++;
      else corrida = 1;
      if (corrida === 5) p += 3;
      else if (corrida > 5) p += 1;
    }
    for (let i = 0; i + 7 <= tam; i++) {
      if (!buscador.every((v, k) => l[i + k] === v)) continue;
      const antes = i >= 4 && [1, 2, 3, 4].every((k) => !l[i - k]);
      const despues = i + 11 <= tam && [7, 8, 9, 10].every((k) => !l[i + k]);
      if (antes || despues) p += 40;
    }
  }
  for (let y = 0; y < tam - 1; y++) {
    for (let x = 0; x < tam - 1; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
    }
  }
  const oscuros = m.flat().filter(Boolean).length;
  const total = tam * tam;
  p += (Math.ceil(Math.abs(oscuros * 20 - total * 10) / total) - 1) * 10;
  return p;
}

// SVG con margen de 4 módulos (lo que piden los lectores).
export function qrSvg(texto, { color = '#2B2A28', fondo = '#FFFFFF', titulo = 'Código QR' } = {}) {
  const m = qrMatriz(texto);
  const t = m.length + 8;
  let d = '';
  m.forEach((fila, y) => fila.forEach((v, x) => { if (v) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  const seguro = String(titulo).replace(/[&<>"]/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges" role="img" aria-label="${seguro}">`
    + `<rect width="${t}" height="${t}" fill="${fondo}"/><path d="${d}" fill="${color}"/></svg>`;
}
