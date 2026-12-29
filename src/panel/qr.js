// QR del panel: el SVG para la pantalla y su descarga como PNG (para imprimir
// o mandar). Sin librerías: el QR sale de src/lib/qr.js.
import { qrSvg } from '../lib/qr.js';

export { qrSvg };

export async function descargarQR(texto, nombreArchivo, lado = 1024) {
  const svg = qrSvg(texto);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = mal;
      i.src = url;
    });
    const lienzo = document.createElement('canvas');
    lienzo.width = lienzo.height = lado;
    const ctx = lienzo.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, lado, lado);
    const png = await new Promise((ok) => lienzo.toBlob(ok, 'image/png'));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(png);
    a.download = `${nombreArchivo}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
