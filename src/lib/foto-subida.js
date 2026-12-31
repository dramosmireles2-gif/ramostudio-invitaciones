// Reduce una foto del celular antes de subirla al álbum: la foto (lado mayor
// de 1600 px, ~300 KB en vez de 3 a 6 MB) y su miniatura para la galería (480
// px, ~40 KB), las dos en JPEG. Respeta la orientación de la foto.
async function abrir(archivo) {
  try {
    return await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  } catch {
    // Safari viejo: por medio de <img>.
    return new Promise((ok, mal) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => mal(new Error('No pudimos abrir esa foto. Prueba con otra.'));
      img.src = URL.createObjectURL(archivo);
    });
  }
}

async function aJpeg(imagen, lado, calidad) {
  const escala = Math.min(1, lado / Math.max(imagen.width, imagen.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(imagen.width * escala));
  lienzo.height = Math.max(1, Math.round(imagen.height * escala));
  lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', calidad));
  if (!blob) throw new Error('No pudimos preparar esa foto. Prueba con otra.');
  return blob;
}

// { foto, mini }
export async function prepararFoto(archivo) {
  if (!archivo?.type?.startsWith('image/')) throw new Error('Elige una foto.');
  const imagen = await abrir(archivo);
  try {
    return { foto: await aJpeg(imagen, 1600, 0.82), mini: await aJpeg(imagen, 480, 0.75) };
  } finally {
    imagen.close?.();
  }
}
