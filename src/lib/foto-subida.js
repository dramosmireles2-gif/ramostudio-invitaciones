// Reduce una foto del celular antes de subirla al álbum: lado mayor de 1600 px
// en JPEG (unos 300 KB en vez de 3 a 6 MB). Respeta la orientación de la foto.
const LADO = 1600;
const CALIDAD = 0.82;

export async function reducirFoto(archivo) {
  if (!archivo?.type?.startsWith('image/')) throw new Error('Elige una foto.');
  let imagen;
  try {
    imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    // Safari viejo: por medio de <img>.
    imagen = await new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => mal(new Error('No pudimos abrir esa foto. Prueba con otra.'));
      img.src = URL.createObjectURL(archivo);
    });
  }
  const escala = Math.min(1, LADO / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close?.();
  const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', CALIDAD));
  if (!blob) throw new Error('No pudimos preparar esa foto. Prueba con otra.');
  return blob;
}
