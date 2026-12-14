// Iconos de RamoStudio (pestaña del navegador, Android e iPhone) a partir de los
// SVG oficiales del logo v1 (29 nov 2026) en public/marca/, con las letras ya
// convertidas a trazos:
//   - ramostudio-sello-chico.svg  → favicon.ico (16, 32, 48) e icono-32.png:
//     abajo de 48 px el filete dorado se pierde, así que va sin filete.
//   - ramostudio-sello.svg        → icono-192.png e icono-512.png (Android).
//   - ramostudio-icono-cuadrado.svg → apple-touch-icon.png (180, iOS redondea).
//
//   npm run iconos
//
// Se rasteriza en Chromium (igual que scripts/og.mjs) y se reduce con sharp.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const raiz = resolve(import.meta.dirname, '..');
const svg = (nombre) => readFileSync(join(raiz, 'public', 'marca', `${nombre}.svg`), 'utf8');
const salida = (nombre) => join(raiz, 'public', nombre);

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1080, height: 1080 } });
const dibujar = async (nombre) => {
  await pagina.setContent(`<!doctype html><style>*{margin:0}body{background:transparent}
    svg{display:block;width:1080px;height:1080px}</style>${svg(nombre)}`);
  return pagina.screenshot({ omitBackground: true });
};
const chico = await dibujar('ramostudio-sello-chico');
const sello = await dibujar('ramostudio-sello');
const cuadrado = await dibujar('ramostudio-icono-cuadrado');
await navegador.close();

const png = (img, t) => sharp(img).resize(t, t, { kernel: 'lanczos3' }).png({ compressionLevel: 9 }).toBuffer();
writeFileSync(salida('icono-32.png'), await png(chico, 32));
for (const t of [192, 512]) writeFileSync(salida(`icono-${t}.png`), await png(sello, t));
writeFileSync(salida('apple-touch-icon.png'), await sharp(cuadrado).resize(180, 180).flatten({ background: '#3E5266' }).png({ compressionLevel: 9 }).toBuffer());

// favicon.ico con PNG adentro (formato válido desde Windows Vista y en todos los navegadores).
const tamanos = [16, 32, 48];
const imagenes = await Promise.all(tamanos.map((t) => png(chico, t)));
const cabeza = Buffer.alloc(6 + 16 * tamanos.length);
cabeza.writeUInt16LE(0, 0); cabeza.writeUInt16LE(1, 2); cabeza.writeUInt16LE(tamanos.length, 4);
let desplazamiento = cabeza.length;
tamanos.forEach((t, i) => {
  const o = 6 + 16 * i;
  cabeza.writeUInt8(t, o); cabeza.writeUInt8(t, o + 1); cabeza.writeUInt8(0, o + 2); cabeza.writeUInt8(0, o + 3);
  cabeza.writeUInt16LE(1, o + 4); cabeza.writeUInt16LE(32, o + 6);
  cabeza.writeUInt32LE(imagenes[i].length, o + 8); cabeza.writeUInt32LE(desplazamiento, o + 12);
  desplazamiento += imagenes[i].length;
});
writeFileSync(salida('favicon.ico'), Buffer.concat([cabeza, ...imagenes]));
console.log('public/: favicon.ico, icono-32.png, icono-192.png, icono-512.png, apple-touch-icon.png');
