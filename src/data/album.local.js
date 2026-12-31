// Fotos del álbum de la fiesta guardadas en este navegador (IndexedDB: los
// archivos no caben en localStorage). Solo lo usa store.local.js; en el demo
// las fotos que sube el invitado se quedan en su propio celular.
const BASE = 'ramostudio-album';
const TIENDA = 'fotos';
let abierta = null;
const memoria = new Map(); // Respaldo si IndexedDB no está disponible.
const urls = new Map(); // id → object URL ya creada.

function abrir() {
  abierta ??= new Promise((ok, mal) => {
    const pedido = indexedDB.open(BASE, 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore(TIENDA);
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => mal(pedido.error);
  }).catch(() => null);
  return abierta;
}

async function transaccion(modo, accion) {
  const db = typeof indexedDB === 'undefined' ? null : await abrir();
  if (!db) return accion(null);
  return new Promise((ok, mal) => {
    const tx = db.transaction(TIENDA, modo);
    const pedido = accion(tx.objectStore(TIENDA));
    tx.oncomplete = () => ok(pedido?.result);
    tx.onerror = () => mal(tx.error);
  });
}

export async function guardarArchivo(id, blob) {
  memoria.set(id, blob);
  try { await transaccion('readwrite', (t) => t?.put(blob, id)); } catch { /* se queda en memoria */ }
}

// URL para mostrar la foto (object URL), o null si este navegador no la tiene.
export async function urlArchivo(id) {
  if (urls.has(id)) return urls.get(id);
  let blob = memoria.get(id);
  if (!blob) {
    try { blob = await transaccion('readonly', (t) => t?.get(id)); } catch { blob = null; }
  }
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urls.set(id, url);
  return url;
}

export async function borrarTodo() {
  memoria.clear();
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  try { await transaccion('readwrite', (t) => t?.clear()); } catch { /* nada que borrar */ }
}
