// Módulo de datos: lee eventos/<slug>/evento.json y guarda los cambios en
// localStorage. Los eventos de clientes además se guardan en Supabase
// (supabase.js; ver "Eventos en Supabase" abajo); el demo es solo local.
// No importar este archivo desde las pantallas: usar src/data/index.js.
import { DEMO_EVENT_SLUG, DEMO_LOGIN_CODE } from '../config.js';
import { generarCodigo, normalizarCodigo } from './codigos.js';
import { personasDe } from './reglas.js';
import * as remoto from './supabase.js';
import { rsvpCerrado } from '../lib/fechas.js';
import * as album from './album.local.js';

const STORAGE_KEY = 'ramostudio:demo:v7'; // Subir la versión cuando cambie la forma del seed.
// Versiones anteriores: v3–v5 traen la mesa por familia (familia.mesaId) y a
// v3–v6 les falta la familia demo (código DEMO). Se migran.
const KEYS_ANTERIORES = ['ramostudio:demo:v6', 'ramostudio:demo:v5', 'ramostudio:demo:v4', 'ramostudio:demo:v3'];
// Familia del recorrido invitado → panel (?f=demo). Único código no aleatorio.
const CODIGO_DEMO = 'DEMO';
const SESION_KEY = 'ramostudio:demo:sesion';
const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;

export class DataError extends Error {
  constructor(codigo, mensaje) {
    super(mensaje);
    this.name = 'DataError';
    this.codigo = codigo;
  }
}

// ---------------------------------------------------------------------------
// Eventos (uno por carpeta)
// ---------------------------------------------------------------------------

// Cada evento es un chunk aparte: solo se descarga el que se abre.
const ARCHIVOS = Object.fromEntries(
  Object.entries(import.meta.glob('/eventos/*/evento.json', { import: 'default' }))
    .map(([ruta, cargar]) => [ruta.split('/')[2], cargar]),
);
const COLECCIONES = ['eventos', 'familias', 'mesas', 'mensajes', 'regalos', 'actividad', 'fotosAlbum'];

// ---------------------------------------------------------------------------
// Persistencia
// ---------------------------------------------------------------------------

let memoria = null; // Respaldo si localStorage no está disponible.
let viejo = null; // Datos de una versión anterior del demo, por migrar al cargar su evento.

function leerStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function escribirStorage(key, valor) {
  try {
    if (valor === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(valor));
  } catch {
    // Modo privado o almacenamiento bloqueado: la demo sigue en memoria.
  }
}

// "Y-M-D" de hoy en la zona del evento.
function hoyEnZona(zona) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

// Diferencia (en minutos) entre la zona y UTC en este momento, p. ej. -360 en CDMX.
function desfaseMinutos(zona) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zona, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date()).map((p) => [p.type, p.value]));
  const comoUtc = Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour, partes.minute);
  return Math.round((comoUtc - Date.now()) / 60000 / 15) * 15; // Las zonas van de 15 en 15 minutos.
}

// Convierte los tiempos del seed ({ dias, hora } en la zona del evento) en
// fechas reales, para que la actividad de la demo tenga horas creíbles (de
// 8:00 a. m. a 11:00 p. m.) a cualquier hora que se abra.
function hidratarSeed(seed) {
  const s = structuredClone(seed);
  delete s._nota;
  for (const k of COLECCIONES) s[k] ??= [];
  const zona = s.eventos[0].zonaHoraria;
  const [a, m, d] = hoyEnZona(zona).split('-').map(Number);
  const desfase = desfaseMinutos(zona);
  const ahora = Date.now();
  const minutosHoy = (ahora / 60000 + desfase) % 1440;
  // Antes de las 8:30 nada de "hoy" sería creíble: toda la demo se recorre un día.
  const extra = minutosHoy < 8 * 60 + 30 ? 1 : 0;
  const aMs = (c) => {
    const [h, min] = c.hora.split(':').map(Number);
    return Date.UTC(a, m - 1, d - c.dias - extra, h, min) - desfase * 60000;
  };

  const tiempos = []; // [objeto, campo, cuando]
  for (const f of s.familias) {
    tiempos.push([f.rsvp, 'fecha', f.rsvp.cuando], [f, 'abrioFecha', f.abrioCuando]);
    delete f.rsvp.cuando;
    delete f.abrioCuando;
  }
  for (const item of [...s.mensajes, ...s.actividad, ...s.fotosAlbum]) {
    tiempos.push([item, 'fecha', item.cuando]);
    delete item.cuando;
  }
  // Lo de hoy que aún no ha pasado se acomoda justo antes de ahora, en el
  // mismo orden (lo mismo de una familia comparte la misma hora).
  const futuras = [...new Set(tiempos.filter(([, , c]) => c && aMs(c) > ahora).map(([, , c]) => aMs(c)))]
    .sort((x, y) => y - x);
  const ajuste = new Map(futuras.map((t, i) => [t, ahora - (i + 1) * 7 * 60000]));
  for (const [obj, campo, c] of tiempos) {
    if (!c) { obj[campo] = null; continue; }
    const t = aMs(c);
    obj[campo] = new Date(ajuste.get(t) ?? t).toISOString();
  }
  return s;
}

// Los textos de actividad del seed llevan {familia}: se pone el nombre actual
// de la familia al leer, para que siempre coincida con su ficha.
function conNombre(item) {
  const f = item.familiaId && estado().familias.find((x) => x.id === item.familiaId);
  const nombre = f?.nombre ?? item.nombre ?? 'Una familia';
  return { ...item, texto: item.texto.replaceAll('{familia}', nombre) };
}

// Migración del formato viejo (una mesa por familia, familia.mesaId) al nuevo
// (familia.personas[], cada persona con su mesaId) sin perder asignaciones:
// cada persona hereda la mesa de su familia. Los nombres salen del seed si la
// familia existe ahí con los mismos pases; si no, "Invitado 1", "Invitado 2"…
function migrarDatos(viejo, seed) {
  const delSeed = new Map(seed.familias.map((f) => [f.id, f]));
  for (const f of viejo.familias ?? []) {
    if (Array.isArray(f.personas)) continue;
    const base = delSeed.get(f.id);
    const nombres = base && base.personas.length === f.pasesAsignados ? base.personas : null;
    f.personas = Array.from({ length: f.pasesAsignados }, (_, i) => ({
      id: nombres?.[i].id ?? `${f.id}_p${i + 1}`,
      nombre: nombres?.[i].nombre ?? `Invitado ${i + 1}`,
      mesaId: f.mesaId ?? null,
    }));
    delete f.mesaId;
  }
  // La familia demo llega sin abrir y sin responder; su mesa solo si aún existe.
  if (!viejo.familias.some((f) => f.codigo === CODIGO_DEMO)) {
    const { abrioCuando, rsvp: { cuando, ...rsvp }, ...demo } = structuredClone(seed.familias.find((f) => f.codigo === CODIGO_DEMO));
    const mesas = new Set(viejo.mesas.map((m) => m.id));
    for (const p of demo.personas) if (!mesas.has(p.mesaId)) p.mesaId = null;
    viejo.familias.push({ ...demo, abrioFecha: null, rsvp: { ...rsvp, fecha: null } });
  }
  return viejo;
}

// Todos los eventos abiertos en este navegador comparten un solo estado; cada
// uno entra la primera vez que se pide (cargarEvento).
function estado() {
  if (!memoria) {
    memoria = leerStorage(STORAGE_KEY);
    if (!memoria) {
      const key = KEYS_ANTERIORES.find((k) => leerStorage(k));
      if (key) viejo = { key, datos: leerStorage(key) };
      memoria = {};
    }
    for (const k of COLECCIONES) memoria[k] ??= [];
  }
  return memoria;
}

// Lo que en la demo no se edita desde el panel y siempre sale del evento.json.
const CAMPOS_DISENO = ['tema', 'fotos', 'secciones', 'frase', 'fraseSobres', 'creditoFotos', 'rsvp', 'album'];

// La familia del recorrido (código DEMO) se llamaba "Familia Herrera Luna" y la
// Familia Ramos de antes ahora es "Familia Rangel". Solo cambia los nombres que
// siguen como venían del seed; lo que la pareja haya editado se respeta.
const NOMBRES_ANTERIORES = { fam_demo: 'Familia Herrera Luna', fam_02: 'Familia Ramos' };
function renombrarFamiliasDemo(s, seed) {
  for (const [id, anterior] of Object.entries(NOMBRES_ANTERIORES)) {
    const f = s.familias.find((x) => x.id === id);
    const nueva = seed.familias.find((x) => x.id === id);
    if (!f || !nueva || f.nombre !== anterior) continue;
    f.nombre = nueva.nombre;
    for (const p of f.personas ?? []) {
      const base = nueva.personas.find((x) => x.id === p.id);
      if (base) p.nombre = base.nombre;
    }
  }
}

// Eventos reales: cuando evento.json cambia (una corrección publicada), los
// datos del evento y sus regalos se vuelven a tomar de ahí, para que llegue a
// quien ya abrió la invitación. Mientras no cambie, se respeta lo editado en
// el panel. Sus familias, mesas, mensajes y actividad quedan en este navegador.
const refrescados = new Set();

// Huella corta del evento.json (para saber si cambió).
function huellaSeed(seed) {
  const texto = JSON.stringify([seed.eventos[0], seed.regalos ?? []]);
  let h = 0;
  for (let i = 0; i < texto.length; i++) h = (Math.imul(31, h) + texto.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

async function cargarEvento(slug) {
  if (remoto.activo(slug)) return cargarRemoto(slug);
  const s = estado();
  const presente = s.eventos.find((x) => x.slug === slug);
  if (presente && refrescados.has(slug)) return presente;
  // null: el evento es del otro sitio (demo o clientes) y no se publicó aquí.
  const seed = await ARCHIVOS[slug]?.();
  if (!seed) throw new DataError('evento_no_encontrado', 'No encontramos este evento.');
  // Otra llamada pudo cargarlo mientras se descargaba.
  const ya = s.eventos.find((x) => x.slug === slug);
  if (ya) {
    if (slug !== DEMO_EVENT_SLUG && !refrescados.has(slug)) {
      // Solo si evento.json cambió desde la última vez: así lo que la pareja
      // edita en el panel no se pierde al recargar.
      const huella = huellaSeed(seed);
      if (ya._semilla !== huella) {
        s.eventos[s.eventos.indexOf(ya)] = { ...structuredClone(seed.eventos[0]), _semilla: huella };
        s.regalos = [...s.regalos.filter((r) => r.eventoId !== ya.id), ...structuredClone(seed.regalos ?? [])];
      }
      refrescados.add(slug);
      guardarLocal();
    } else if (slug === DEMO_EVENT_SLUG && !refrescados.has(slug)) {
      // En la demo los datos se pueden editar desde el panel, pero el diseño
      // no: se trae del evento.json para que una corrección de diseño llegue.
      for (const k of CAMPOS_DISENO) {
        if (k in seed.eventos[0]) ya[k] = structuredClone(seed.eventos[0][k]);
      }
      renombrarFamiliasDemo(s, seed);
      sembrarAlbum(s, seed, ya.id);
      refrescados.add(slug);
      guardarLocal();
    }
    return s.eventos.find((x) => x.slug === slug);
  }
  refrescados.add(slug);
  let datos;
  if (slug === DEMO_EVENT_SLUG && viejo) {
    datos = migrarDatos(viejo.datos, seed);
    renombrarFamiliasDemo(datos, seed);
    const demo = datos.eventos?.find((x) => x.slug === slug);
    for (const k of CAMPOS_DISENO) {
      if (demo && k in seed.eventos[0]) demo[k] = structuredClone(seed.eventos[0][k]);
    }
    escribirStorage(viejo.key, null);
    viejo = null;
  } else datos = hidratarSeed(seed);
  for (const k of COLECCIONES) s[k].push(...(datos[k] ?? []));
  const nuevo = s.eventos.find((x) => x.slug === slug);
  if (nuevo && slug === DEMO_EVENT_SLUG) sembrarAlbum(s, seed, nuevo.id);
  if (nuevo && slug !== DEMO_EVENT_SLUG) nuevo._semilla = huellaSeed(seed);
  guardarLocal();
  return nuevo;
}

// El panel solo conoce el id (lo guarda la sesión): si aún no está, se cargan
// todos los eventos para encontrarlo (o solo el de la sesión de Supabase).
async function cargarEventoPorId(eventoId) {
  const ya = estado().eventos.find((x) => x.id === eventoId);
  // Un evento de Supabase guardado en este navegador se vuelve a leer de allá.
  if (ya && remoto.activo(ya.slug) && !remotos.has(eventoId)) await cargarEvento(ya.slug);
  else if (!ya) {
    const sesion = await remoto.sesion();
    if (sesion?.eventoId === eventoId && sesion.slug) await cargarEvento(sesion.slug);
    else await Promise.allSettled(Object.keys(ARCHIVOS).map(cargarEvento));
  }
  return eventoPorId(eventoId);
}

function guardarLocal() {
  escribirStorage(STORAGE_KEY, memoria);
}

// Guarda en este navegador y, en los eventos de Supabase, sube lo que cambió.
async function guardar() {
  guardarLocal();
  for (const [eventoId, info] of remotos) await sincronizar(eventoId, info);
}

// ---------------------------------------------------------------------------
// Eventos en Supabase (clientes)
// ---------------------------------------------------------------------------

// El diseño sale del evento.json; de Supabase llega lo que la pareja edita y
// las familias, mesas, mensajes, actividad y regalos. Este navegador guarda una
// copia y, al cambiar algo, sube solo las filas distintas a la última versión
// subida. La pareja escribe en sus tablas; un invitado solo su respuesta,
// su apertura y sus mensajes (funciones invitado_*).
// eventoId → { slug, pareja, leido }
const remotos = new Map();
// "eventoId|tabla|id" → JSON de la última versión subida (o leída) de la fila.
const subido = new Map();
const PAREJA_AL_DIA_MS = 15_000;

const editables = (e) => Object.fromEntries([...CAMPOS_EVENTO, 'fecha'].filter((k) => k in e).map((k) => [k, e[k]]));

function errorRemoto(e) {
  if (e instanceof DataError) return e;
  if (!e?.status) return new DataError('sin_conexion', 'No pudimos conectarnos. Revisen su internet e intenten de nuevo.');
  if (e.status === 401 || e.status === 403) return new DataError('sesion_vencida', 'Su sesión venció. Vuelvan a entrar a su panel.');
  return new DataError('error_remoto', 'No pudimos guardar el cambio. Intenten de nuevo en un momento.');
}

async function cargarRemoto(slug, { forzar = false } = {}) {
  const s = estado();
  const presente = s.eventos.find((x) => x.slug === slug);
  if (presente && remotos.has(presente.id) && !forzar) return presente;
  const seed = await ARCHIVOS[slug]?.();
  if (!seed) throw new DataError('evento_no_encontrado', 'No encontramos este evento.');
  const base = structuredClone(seed.eventos[0]);
  const sesion = await remoto.sesion();
  const pareja = sesion?.eventoId === base.id;
  let leido;
  try {
    if (pareja) {
      const r = await remoto.cargarEvento(base.id, sesion.token);
      leido = { ...r, regalos: r.regalos.length ? r.regalos : null };
    } else {
      // Invitación: lo público del evento; la familia del enlace llega aparte.
      // Si Supabase no responde, la invitación igual se ve (con el evento.json).
      const r = await remoto.eventoPublico(slug).catch(() => null);
      leido = { evento: r?.datos ?? {}, familias: [], mesas: [], mensajes: [], actividad: [], regalos: r?.regalos?.length ? r.regalos : null };
    }
  } catch (e) {
    throw errorRemoto(e);
  }

  const evento = { ...base, ...leido.evento };
  s.eventos = [...s.eventos.filter((x) => x.id !== base.id && x.slug !== slug), evento];
  for (const k of [...subido.keys()]) if (k.startsWith(`${base.id}|`)) subido.delete(k);
  subido.set(`${base.id}|eventos|${base.id}`, JSON.stringify(editables(evento)));
  for (const t of remoto.TABLAS) {
    // Sin regalos en Supabase, los del evento.json (la pareja los sube al guardar).
    const filas = leido[t] ?? (t === 'regalos' ? structuredClone(seed.regalos ?? []) : []);
    s[t] = [...s[t].filter((x) => x.eventoId !== base.id), ...filas];
    if (leido[t]) for (const f of filas) subido.set(`${base.id}|${t}|${f.id}`, JSON.stringify(f));
  }
  remotos.set(base.id, { slug, pareja, leido: Date.now() });
  refrescados.add(slug);
  guardarLocal();
  return evento;
}

// La pareja ve lo que los invitados respondieron desde sus teléfonos: si la
// última lectura tiene más de unos segundos, se vuelve a leer (antes se sube
// lo pendiente; si no se puede, se queda con lo que tiene).
async function alDia(eventoId) {
  const info = remotos.get(eventoId);
  if (!info?.pareja || Date.now() - info.leido < PAREJA_AL_DIA_MS) return;
  try {
    await sincronizar(eventoId, info);
    await cargarRemoto(info.slug, { forzar: true });
  } catch { /* sin conexión: se queda con lo que ya tiene */ }
}

// Invitación: trae de Supabase solo la familia de este enlace.
async function asegurarFamilia(eventoId, codigo) {
  const info = remotos.get(eventoId);
  const c = normalizarCodigo(codigo);
  if (!info || !c || estado().familias.some((x) => x.eventoId === eventoId && x.codigo === c)) return;
  let f;
  try { f = await remoto.familiaInvitado(info.slug, c); } catch (e) { throw errorRemoto(e); }
  if (!f) return;
  estado().familias.push(f);
  subido.set(`${eventoId}|familias|${f.id}`, JSON.stringify(f));
}

async function sincronizar(eventoId, info) {
  const s = estado();
  const clave = (t, id) => `${eventoId}|${t}|${id}`;
  const cambios = {};
  const hechos = []; // [clave, json o null si se borró]
  const ev = s.eventos.find((x) => x.id === eventoId);
  if (info.pareja && ev) {
    const j = JSON.stringify(editables(ev));
    if (subido.get(clave('eventos', eventoId)) !== j) {
      cambios.eventoDatos = editables(ev);
      hechos.push([clave('eventos', eventoId), j]);
    }
  }
  // Un invitado solo puede guardar su familia, su actividad y sus mensajes.
  const tablas = info.pareja ? remoto.TABLAS : ['familias', 'actividad', 'mensajes'];
  for (const t of tablas) {
    const filas = s[t].filter((x) => x.eventoId === eventoId);
    const ids = new Set(filas.map((x) => x.id));
    const guardarFilas = [];
    for (const f of filas) {
      const j = JSON.stringify(f);
      if (subido.get(clave(t, f.id)) !== j) { guardarFilas.push(f); hechos.push([clave(t, f.id), j]); }
    }
    const borrar = [];
    if (info.pareja) {
      for (const k of subido.keys()) {
        const [e, tt, id] = k.split('|');
        if (e === eventoId && tt === t && !ids.has(id)) { borrar.push(id); hechos.push([k, null]); }
      }
    }
    if (guardarFilas.length || borrar.length) cambios[t] = { guardar: guardarFilas, borrar };
  }
  if (!hechos.length) return;
  try {
    if (info.pareja) {
      const sesion = await remoto.sesion();
      if (!sesion) throw new DataError('sesion_vencida', 'Su sesión venció. Vuelvan a entrar a su panel.');
      await remoto.subir(eventoId, cambios, sesion.token);
    } else {
      await subirInvitado(info.slug, cambios);
    }
  } catch (e) {
    throw errorRemoto(e);
  }
  for (const [k, j] of hechos) {
    if (j === null) subido.delete(k);
    else subido.set(k, j);
  }
}

// Cada familia sube con su código, junto con su actividad y sus mensajes; los
// mensajes sin familia (invitados sin enlace) van aparte.
async function subirInvitado(slug, cambios) {
  const familias = cambios.familias?.guardar ?? [];
  const actividad = cambios.actividad?.guardar ?? [];
  const mensajes = cambios.mensajes?.guardar ?? [];
  const grupos = new Map(); // familiaId (o null) → { familia, actividad, mensajes }
  const grupo = (id) => grupos.get(id) ?? grupos.set(id, { familia: null, actividad: [], mensajes: [] }).get(id);
  for (const f of familias) grupo(f.id).familia = f;
  for (const a of actividad) grupo(a.familiaId ?? null).actividad.push(a);
  for (const m of mensajes) grupo(m.familiaId ?? null).mensajes.push(m);
  for (const [familiaId, g] of grupos) {
    const codigo = g.familia?.codigo ?? estado().familias.find((f) => f.id === familiaId)?.codigo ?? null;
    await remoto.invitadoGuardar(slug, codigo, g.familia, g.actividad, g.mensajes);
  }
}

const copia = (v) => structuredClone(v);
const nuevoId = (prefijo) =>
  `${prefijo}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// La fecha del evento demo se recalcula en cada lectura (hoy + N días) para que
// la demo siempre muestre la misma distancia al evento.
function conFechas(evento) {
  const e = copia(evento);
  if (e.fechaRelativaDias != null) {
    const [h, m] = e.hora.split(':').map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    d.setDate(d.getDate() + e.fechaRelativaDias);
    e.fecha = d.toISOString();
  }
  e.fechaLimiteRsvp = e.fechaLimiteRsvpDiasAntes != null && e.fecha
    ? new Date(new Date(e.fecha).getTime() - e.fechaLimiteRsvpDiasAntes * DIA).toISOString()
    : null;
  return e;
}

function eventoPorId(eventoId) {
  const e = estado().eventos.find((x) => x.id === eventoId);
  if (!e) throw new DataError('evento_no_encontrado', 'No encontramos este evento.');
  return e;
}

function familiaPorId(familiaId) {
  const f = estado().familias.find((x) => x.id === familiaId);
  if (!f) throw new DataError('familia_no_encontrada', 'No encontramos a esta familia.');
  return f;
}

function mesaPorId(mesaId) {
  const m = estado().mesas.find((x) => x.id === mesaId);
  if (!m) throw new DataError('mesa_no_encontrada', 'No encontramos esta mesa.');
  return m;
}

// En el texto, {familia} se cambia por el nombre actual de la familia al leer
// (se guarda también el nombre de ese momento por si después la quitan).
function registrarActividad(eventoId, tipo, texto, familiaId = null) {
  const f = familiaId && estado().familias.find((x) => x.id === familiaId);
  estado().actividad.push({
    id: nuevoId('act'),
    eventoId,
    tipo,
    familiaId,
    nombre: f?.nombre ?? null,
    texto,
    fecha: new Date().toISOString(),
  });
}

// Días de calendario entre hoy y la fecha (no horas / 24), para que "faltan 58
// días" no cambie según la hora del día.
function diasDeCalendario(iso) {
  const inicio = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((inicio(new Date(iso)) - inicio(new Date())) / DIA));
}

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// ---------------------------------------------------------------------------
// Eventos
// ---------------------------------------------------------------------------

export async function getEvento(slug) {
  return conFechas(await cargarEvento(slug));
}

export async function getEventoPorId(eventoId) {
  return conFechas(await cargarEventoPorId(eventoId));
}

const CAMPOS_EVENTO = [
  'titulo', 'anfitriones', 'ciudad', 'hora', 'frase', 'padres', 'padrinos', 'sedes',
  'itinerario', 'vestimenta', 'musica', 'tema', 'fechaLimiteRsvpDiasAntes', 'lluviaDeSobres',
  'plano',
];

export async function actualizarEvento(eventoId, cambios) {
  const e = eventoPorId(eventoId);
  for (const k of CAMPOS_EVENTO) if (k in cambios) e[k] = copia(cambios[k]);
  if ('fecha' in cambios) {
    e.fecha = cambios.fecha;
    delete e.fechaRelativaDias;
  }
  registrarActividad(eventoId, 'evento', 'Se actualizaron los datos del evento');
  await guardar();
  return conFechas(e);
}

// ---------------------------------------------------------------------------
// Familias y confirmaciones
// ---------------------------------------------------------------------------

export async function getFamilias(eventoId) {
  await alDia(eventoId);
  return copia(estado().familias.filter((f) => f.eventoId === eventoId));
}

export async function getFamiliaPorCodigo(eventoId, codigo) {
  await asegurarFamilia(eventoId, codigo);
  const c = normalizarCodigo(codigo);
  const f = estado().familias.find((x) => x.eventoId === eventoId && x.codigo === c);
  if (!f) throw new DataError('codigo_invalido', 'Este enlace no corresponde a ninguna invitación.');
  return copia(f);
}

function codigosExistentes() {
  return new Set(estado().familias.map((f) => f.codigo));
}

export async function crearFamilia(eventoId, { nombre, pasesAsignados = 1, telefono = '', grupo = '' }) {
  eventoPorId(eventoId);
  if (!String(nombre ?? '').trim()) throw new DataError('nombre_requerido', 'Escribe el nombre de la familia.');
  const f = {
    id: nuevoId('fam'),
    eventoId,
    nombre: nombre.trim(),
    grupo,
    telefono,
    codigo: generarCodigo(codigosExistentes()),
    pasesAsignados: Math.max(1, Number(pasesAsignados) || 1),
    personas: [],
    abrioFecha: null,
    rsvp: { estado: 'pendiente', pasesConfirmados: 0, nota: '', fecha: null },
  };
  ajustarPersonas(f);
  estado().familias.push(f);
  registrarActividad(eventoId, 'familia', 'Se agregó a {familia}', f.id);
  await guardar();
  return copia(f);
}

// Una persona por pase. Si suben los pases, las nuevas se sientan donde está
// la familia (si toda está en una sola mesa); si bajan, salen las últimas.
function ajustarPersonas(f) {
  f.personas ??= [];
  const mesas = new Set(f.personas.map((p) => p.mesaId));
  const mesa = mesas.size === 1 ? [...mesas][0] : null;
  while (f.personas.length < f.pasesAsignados) {
    f.personas.push({ id: nuevoId('per'), nombre: `Invitado ${f.personas.length + 1}`, mesaId: mesa });
  }
  f.personas.length = f.pasesAsignados;
}

export async function actualizarFamilia(familiaId, cambios) {
  const f = familiaPorId(familiaId);
  if ('nombre' in cambios) f.nombre = String(cambios.nombre).trim() || f.nombre;
  if ('telefono' in cambios) f.telefono = cambios.telefono;
  if ('grupo' in cambios) f.grupo = cambios.grupo;
  if ('pasesAsignados' in cambios) {
    f.pasesAsignados = Math.max(1, Number(cambios.pasesAsignados) || 1);
    f.rsvp.pasesConfirmados = Math.min(f.rsvp.pasesConfirmados, f.pasesAsignados);
    ajustarPersonas(f);
  }
  await guardar();
  return copia(f);
}

export async function eliminarFamilia(familiaId) {
  const s = estado();
  const f = familiaPorId(familiaId);
  s.familias = s.familias.filter((x) => x.id !== familiaId);
  registrarActividad(f.eventoId, 'familia', `Se eliminó a ${f.nombre}`);
  await guardar();
}

// Invalida el enlace anterior de la familia y le da uno nuevo.
export async function regenerarCodigo(familiaId) {
  const f = familiaPorId(familiaId);
  f.codigo = generarCodigo(codigosExistentes());
  await guardar();
  return copia(f);
}

export async function confirmarAsistencia(eventoId, codigo, { asiste, pasesConfirmados = 0, nota = '', asistentes = [] }) {
  await asegurarFamilia(eventoId, codigo);
  const c = normalizarCodigo(codigo);
  const f = estado().familias.find((x) => x.eventoId === eventoId && x.codigo === c);
  if (!f) throw new DataError('codigo_invalido', 'Este enlace no corresponde a ninguna invitación.');
  // Pasada la fecha límite (evento.rsvp.cerrarEnLimite), la respuesta ya no cambia.
  if (rsvpCerrado(conFechas(eventoPorId(eventoId)))) {
    throw new DataError('rsvp_cerrado', 'La fecha para confirmar ya pasó.');
  }

  const pases = asiste ? Number(pasesConfirmados) : 0;
  if (asiste && (!Number.isInteger(pases) || pases < 1 || pases > f.pasesAsignados)) {
    throw new DataError('pases_invalidos', `Puedes confirmar de 1 a ${f.pasesAsignados} pases.`);
  }

  f.rsvp = {
    estado: asiste ? 'confirmado' : 'no_asiste',
    pasesConfirmados: pases,
    nota: String(nota ?? '').trim(),
    fecha: new Date().toISOString(),
  };
  // Nombres completos de quienes asisten (evento.rsvp.pedirNombres).
  const nombres = asiste ? (asistentes ?? []).map((n) => String(n ?? '').trim().slice(0, 120)).filter(Boolean).slice(0, pases) : [];
  if (nombres.length) f.rsvp.asistentes = nombres;
  // Quien no asiste deja libre su lugar.
  for (const p of personasDe(f)) if (!p.ocupa) f.personas.find((x) => x.id === p.id).mesaId = null;

  f.abrioFecha ??= f.rsvp.fecha;

  const texto = asiste
    ? pases === f.pasesAsignados
      ? `{familia} confirmó ${plural(pases, 'persona', 'personas')}.`
      : `{familia} confirmó ${pases} de ${plural(f.pasesAsignados, 'pase', 'pases')}.`
    : '{familia} respondió que no podrá ir.';
  registrarActividad(eventoId, asiste ? 'confirmacion' : 'no_asiste', texto, f.id);
  await guardar();
  return copia(f);
}

// La familia del enlace personal (?f= y &d= con nombre y pases). En local, si
// este navegador no la conoce (otro teléfono), se registra aquí para que su
// confirmación se guarde. Con Supabase solo se busca por código.
export async function familiaDeEnlace(eventoId, { codigo, nombre, pasesAsignados }) {
  await asegurarFamilia(eventoId, codigo);
  const c = normalizarCodigo(codigo);
  const existente = estado().familias.find((x) => x.eventoId === eventoId && x.codigo === c);
  if (existente) return copia(existente);
  if (remotos.has(eventoId)) throw new DataError('codigo_invalido', 'Este enlace no corresponde a ninguna invitación.');
  eventoPorId(eventoId);
  const f = {
    id: nuevoId('fam'), eventoId, nombre, grupo: '', telefono: '', codigo: c,
    pasesAsignados, personas: [], abrioFecha: null,
    rsvp: { estado: 'pendiente', pasesConfirmados: 0, nota: '', fecha: null },
  };
  ajustarPersonas(f);
  estado().familias.push(f);
  await guardar();
  return copia(f);
}

// Invitados que confirman sin enlace personal: escriben su nombre y cuántos
// van, y entran a la lista de los novios como una familia nueva.
export async function confirmarSinEnlace(eventoId, { nombre, asiste, pasesConfirmados = 1 }) {
  const limpio = String(nombre ?? '').trim();
  if (!limpio) throw new DataError('nombre_requerido', 'Escriban el nombre de su familia.');
  const pases = asiste ? Math.max(1, Number(pasesConfirmados) || 1) : 1;
  const f = await crearFamilia(eventoId, { nombre: limpio, pasesAsignados: pases, grupo: 'Confirmó sin enlace' });
  return confirmarAsistencia(eventoId, f.codigo, { asiste, pasesConfirmados: pases });
}

// Se llama cuando un invitado abre su invitación (para la vista de actividad).
export async function registrarApertura(eventoId, codigo) {
  await asegurarFamilia(eventoId, codigo);
  const c = normalizarCodigo(codigo);
  const f = estado().familias.find((x) => x.eventoId === eventoId && x.codigo === c);
  if (!f || f.abrioFecha) return; // Solo cuenta la primera vez.
  f.abrioFecha = new Date().toISOString();
  registrarActividad(eventoId, 'apertura', '{familia} abrió su invitación.', f.id);
  await guardar();
}

// ---------------------------------------------------------------------------
// Mesas
// ---------------------------------------------------------------------------

// En Supabase, cada persona es una fila de la tabla personas:
//   personas (id uuid pk, familia_id uuid -> familias.id on delete cascade,
//             nombre text, orden int, mesa_id uuid null -> mesas.id on delete set null)
// getMesas cuenta las personas por mesa_id (una vista o un select con count),
// y asignarPersonasMesa es una función RPC que, en una transacción, revisa el
// cupo de la mesa y hace update personas set mesa_id = $mesa where id = any($ids).
// Las políticas RLS dejan ver y cambiar solo las personas de las familias del
// evento de la pareja.

export async function getMesas(eventoId) {
  await alDia(eventoId);
  const personas = estado().familias.filter((f) => f.eventoId === eventoId).flatMap(personasDe);
  return estado().mesas
    .filter((m) => m.eventoId === eventoId)
    .map((m) => {
      const sentadas = personas.filter((p) => p.mesaId === m.id);
      return {
        ...copia(m),
        personaIds: sentadas.map((p) => p.id),
        familiaIds: [...new Set(sentadas.map((p) => p.familiaId))],
        ocupados: sentadas.filter((p) => p.ocupa).length,
      };
    });
}

export async function crearMesa(eventoId, { nombre, capacidad = 10 }) {
  eventoPorId(eventoId);
  const m = {
    id: nuevoId('mesa'),
    eventoId,
    nombre: String(nombre ?? '').trim() || `Mesa ${estado().mesas.filter((x) => x.eventoId === eventoId).length + 1}`,
    capacidad: Math.max(1, Number(capacidad) || 10),
  };
  estado().mesas.push(m);
  await guardar();
  return copia(m);
}

export async function actualizarMesa(mesaId, cambios) {
  const m = mesaPorId(mesaId);
  if ('nombre' in cambios) m.nombre = String(cambios.nombre).trim() || m.nombre;
  if ('capacidad' in cambios) m.capacidad = Math.max(1, Number(cambios.capacidad) || m.capacidad);
  await guardar();
  return copia(m);
}

export async function eliminarMesa(mesaId) {
  const s = estado();
  mesaPorId(mesaId);
  for (const f of s.familias) for (const p of f.personas) if (p.mesaId === mesaId) p.mesaId = null;
  s.mesas = s.mesas.filter((x) => x.id !== mesaId);
  await guardar();
}

// Plano del salón (src/lib/plano.js): dónde va cada mesa, su forma y los
// elementos (pista, músicos, regalos…). Se guarda en evento.plano, que en
// Supabase viaja con los datos del evento; no se anota en la actividad.
export async function guardarPlano(eventoId, plano) {
  const e = eventoPorId(eventoId);
  e.plano = copia(plano);
  await guardar();
  return copia(e.plano);
}

// Sienta a varias personas en una mesa (mesaId = null las deja sin mesa). Es
// todo o nada: si no caben, no mueve a nadie. Quien no asiste no se puede sentar.
export async function asignarPersonasMesa(personaIds, mesaId) {
  const ids = new Set(personaIds);
  const familias = estado().familias;
  const elegidas = familias.flatMap((f) => personasDe(f).filter((p) => ids.has(p.id)));
  if (elegidas.length !== ids.size) throw new DataError('persona_no_encontrada', 'No encontramos a una de las personas.');
  const real = (p) => familias.find((f) => f.id === p.familiaId).personas.find((x) => x.id === p.id);

  if (mesaId != null) {
    const m = mesaPorId(mesaId);
    const noVan = elegidas.filter((p) => !p.ocupa);
    if (noVan.length) {
      throw new DataError('persona_no_asiste', `${noVan.map((p) => p.nombre).join(' y ')} no ${noVan.length === 1 ? 'asistirá' : 'asistirán'}.`);
    }
    const yaSentados = familias.flatMap(personasDe).filter((p) => p.mesaId === m.id && p.ocupa && !ids.has(p.id)).length;
    const libres = m.capacidad - yaSentados;
    if (elegidas.length > libres) {
      throw new DataError('mesa_llena', libres > 0
        ? `En ${m.nombre} solo ${libres === 1 ? 'queda 1 lugar libre' : `quedan ${libres} lugares libres`}.`
        : `${m.nombre} ya no tiene lugares libres.`);
    }
  }
  for (const p of elegidas) real(p).mesaId = mesaId ?? null;
  await guardar();
}

export async function asignarPersonaMesa(personaId, mesaId) {
  return asignarPersonasMesa([personaId], mesaId);
}

// Atajo: mueve a toda la familia (a quienes asisten o siguen pendientes).
export async function asignarMesa(familiaId, mesaId) {
  const f = familiaPorId(familiaId);
  if (mesaId != null && f.rsvp.estado === 'no_asiste') {
    throw new DataError('familia_no_asiste', `${f.nombre} indicó que no asistirá.`);
  }
  const ids = personasDe(f).filter((p) => p.ocupa || mesaId == null).map((p) => p.id);
  await asignarPersonasMesa(ids, mesaId);
  return copia(f);
}

// ---------------------------------------------------------------------------
// Mensajes, regalos y actividad
// ---------------------------------------------------------------------------

export async function getMensajes(eventoId) {
  await alDia(eventoId);
  const familias = estado().familias;
  // El autor es el nombre actual de la familia, igual que en su ficha.
  return copia(estado().mensajes.filter((m) => m.eventoId === eventoId))
    .map((m) => ({ ...m, autor: familias.find((f) => f.id === m.familiaId)?.nombre ?? m.autor }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function enviarMensaje(eventoId, { codigo = null, autor, texto }) {
  eventoPorId(eventoId);
  if (codigo) await asegurarFamilia(eventoId, codigo);
  const limpio = String(texto ?? '').trim();
  if (!limpio) throw new DataError('mensaje_vacio', 'Escribe tu mensaje.');
  const familia = codigo
    ? estado().familias.find((x) => x.eventoId === eventoId && x.codigo === normalizarCodigo(codigo))
    : null;
  const m = {
    id: nuevoId('msg'),
    eventoId,
    familiaId: familia?.id ?? null,
    autor: String(autor ?? '').trim() || familia?.nombre || 'Invitado',
    texto: limpio.slice(0, 500),
    fecha: new Date().toISOString(),
  };
  estado().mensajes.push(m);
  registrarActividad(eventoId, 'mensaje', `${familia ? '{familia}' : m.autor} les dejó un mensaje.`, m.familiaId);
  await guardar();
  return copia(m);
}

export async function getRegalos(eventoId) {
  return copia(estado().regalos.filter((r) => r.eventoId === eventoId));
}

const TIPOS_REGALO = ['mesa', 'lista', 'transferencia'];

// Crea la opción si no trae id; si lo trae, la actualiza.
export async function guardarRegalo(eventoId, { id = null, tipo, titulo, detalle = '', url = null }) {
  eventoPorId(eventoId);
  if (!String(titulo ?? '').trim()) throw new DataError('titulo_requerido', 'Escriban el nombre de la tienda o del banco.');
  const datos = {
    tipo: TIPOS_REGALO.includes(tipo) ? tipo : 'mesa',
    titulo: titulo.trim(),
    detalle: String(detalle ?? '').trim(),
    url: tipo === 'transferencia' ? null : String(url ?? '').trim() || null,
  };
  let r = id && estado().regalos.find((x) => x.id === id && x.eventoId === eventoId);
  if (r) Object.assign(r, datos);
  else {
    r = { id: nuevoId('reg'), eventoId, ...datos };
    estado().regalos.push(r);
  }
  await guardar();
  return copia(r);
}

export async function eliminarRegalo(regaloId) {
  const s = estado();
  s.regalos = s.regalos.filter((x) => x.id !== regaloId);
  await guardar();
}

export async function getActividad(eventoId, { limite = 50 } = {}) {
  await alDia(eventoId);
  return copia(estado().actividad.filter((a) => a.eventoId === eventoId))
    .map(conNombre)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, limite);
}

// Familias que no han respondido, para los recordatorios por WhatsApp.
// Primero las que ya abrieron su invitación, luego las que no la han abierto.
export async function getFamiliasPendientes(eventoId) {
  await alDia(eventoId);
  const pendientes = estado().familias.filter((f) => f.eventoId === eventoId && f.rsvp.estado === 'pendiente');
  return copia([...pendientes.filter((f) => f.abrioFecha), ...pendientes.filter((f) => !f.abrioFecha)]);
}

// ---------------------------------------------------------------------------
// Resumen para el panel
// ---------------------------------------------------------------------------

export async function getResumen(eventoId) {
  await alDia(eventoId);
  const evento = conFechas(eventoPorId(eventoId));
  const familias = estado().familias.filter((f) => f.eventoId === eventoId);
  const por = (estadoRsvp) => familias.filter((f) => f.rsvp.estado === estadoRsvp);
  const confirmadas = por('confirmado');
  const pendientes = por('pendiente');
  const noAsisten = por('no_asiste');
  const suma = (lista, fn) => lista.reduce((n, f) => n + fn(f), 0);

  return {
    diasRestantes: diasDeCalendario(evento.fecha),
    diasParaFechaLimite: evento.fechaLimiteRsvp ? diasDeCalendario(evento.fechaLimiteRsvp) : null,
    familias: {
      total: familias.length,
      confirmadas: confirmadas.length,
      noAsisten: noAsisten.length,
      pendientes: pendientes.length,
      sinAbrir: pendientes.filter((f) => !f.abrioFecha).length,
    },
    // En el panel, "personas" son pases: confirmados, por responder y liberados.
    pases: {
      asignados: suma(familias, (f) => f.pasesAsignados),
      confirmados: suma(confirmadas, (f) => f.rsvp.pasesConfirmados),
      pendientes: suma(pendientes, (f) => f.pasesAsignados),
      noAsisten: suma(noAsisten, (f) => f.pasesAsignados),
    },
    mesas: {
      familiasSinMesa: familias.filter((f) => personasDe(f).some((p) => p.ocupa && !p.mesaId)).length,
      personasSinMesa: familias.flatMap(personasDe).filter((p) => p.ocupa && !p.mesaId).length,
      personasConMesa: familias.flatMap(personasDe).filter((p) => p.ocupa && p.mesaId).length,
    },
    mensajes: estado().mensajes.filter((m) => m.eventoId === eventoId).length,
  };
}

// ---------------------------------------------------------------------------
// Sesión del panel: contraseña de la boda (Supabase) en los eventos de
// clientes; simulada (correo + código de config.js) en el demo y en las pruebas.
// La sesión se queda en ese teléfono o computadora hasta "Cerrar sesión".
// ---------------------------------------------------------------------------

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ¿Este evento entra con la contraseña de la boda (Supabase)?
export function entraConContrasena(eventoId) {
  return remotos.has(eventoId);
}

export async function entrarConContrasena(eventoId, contrasena) {
  const info = remotos.get(eventoId);
  const limpia = String(contrasena ?? '').trim();
  if (!info) throw new DataError('evento_no_encontrado', 'No encontramos este evento.');
  if (!limpia) throw new DataError('contrasena_requerida', 'Escriban la contraseña de su panel.');
  try {
    await remoto.entrar(limpia, { eventoId, slug: info.slug });
  } catch (e) {
    if (e.status === 400) throw new DataError('contrasena_incorrecta', 'Esa no es la contraseña de su panel. Revisen mayúsculas y guiones.');
    if (e.status === 429) throw new DataError('muchos_intentos', 'Demasiados intentos seguidos. Esperen unos minutos y vuelvan a probar.');
    throw errorRemoto(e);
  }
  // La próxima lectura ya es de la pareja (con todas sus familias).
  remotos.delete(eventoId);
  return { eventoId };
}

export async function login(correo, codigo, eventoId) {
  if (!CORREO_VALIDO.test(String(correo ?? '').trim())) {
    throw new DataError('correo_invalido', 'Escribe un correo válido.');
  }
  if (String(codigo ?? '').trim() !== DEMO_LOGIN_CODE) {
    throw new DataError('codigo_incorrecto', 'El código no es correcto.');
  }
  // Login simulado: la sesión administra el evento desde el que se entró.
  const sesion = { correo: correo.trim(), eventoId: (await cargarEventoPorId(eventoId)).id };
  escribirStorage(SESION_KEY, sesion);
  return copia(sesion);
}

// Modo demo: abre el panel del evento demo sin pedir correo ni código.
export async function entrarDemo(eventoId) {
  const sesion = { correo: null, eventoId: eventoPorId(eventoId).id, demo: true };
  escribirStorage(SESION_KEY, sesion);
  return copia(sesion);
}

export async function getSesion() {
  const s = await remoto.sesion();
  if (s) return { correo: s.correo, eventoId: s.eventoId };
  return leerStorage(SESION_KEY);
}

// Al salir, la lista de invitados de Supabase no se queda en este navegador.
export async function logout() {
  await remoto.salir();
  escribirStorage(SESION_KEY, null);
  const s = estado();
  for (const [eventoId, info] of remotos) {
    if (!info.pareja) continue;
    for (const t of remoto.TABLAS) s[t] = s[t].filter((x) => x.eventoId !== eventoId);
    remotos.delete(eventoId);
    refrescados.delete(info.slug);
  }
  guardarLocal();
}

// Borra los cambios hechos en el evento demo (también los de versiones viejas,
// para que no se vuelvan a migrar); los demás eventos no se tocan. Sus datos
// de prueba vuelven la próxima vez que se pida el evento.
export async function reiniciarDemo() {
  for (const key of KEYS_ANTERIORES) escribirStorage(key, null);
  viejo = null;
  const s = estado();
  const demo = s.eventos.find((x) => x.slug === DEMO_EVENT_SLUG);
  if (!demo) return;
  s.eventos = s.eventos.filter((x) => x !== demo);
  for (const k of COLECCIONES.slice(1)) s[k] = s[k].filter((x) => x.eventoId !== demo.id);
  guardarLocal();
  await album.borrarTodo();
}

// ---------------------------------------------------------------------------
// Álbum con retos por mesa (evento.album, paquete Premium)
// ---------------------------------------------------------------------------
// Cada mesa tiene su QR (/album/?e=<slug>&m=<mesa>&k=<clave>). Los invitados
// suben fotos de los retos de evento.album.retos y cada reto da sus puntos una
// sola vez por mesa (la primera foto visible); las demás fotos entran al álbum
// sin puntos. Los novios pueden ocultar una foto desde su panel: deja de verse
// en el álbum y deja de contar.
// - Demo: las fotos se guardan en el navegador (album.local.js), sin clave.
// - Eventos de Supabase: las fotos van al bucket "album" y sus datos a la tabla
//   fotos_album; sin la clave del QR no se ven ni se suben (ver supabase.js).

const MAX_AUTOR = 40;
// id → { eventoId, datos } de las fotos de Supabase leídas por la pareja (para ocultarlas).
const fotosRemotas = new Map();

// Fotos del evento.json del demo, si este navegador aún no tiene ninguna.
function sembrarAlbum(s, seed, eventoId) {
  if (!seed.fotosAlbum?.length || s.fotosAlbum.some((x) => x.eventoId === eventoId)) return;
  s.fotosAlbum.push(...hidratarSeed(seed).fotosAlbum);
}

function eventoConAlbum(eventoId) {
  const e = eventoPorId(eventoId);
  if (!e.album?.retos?.length) throw new DataError('sin_album', 'Este evento no tiene álbum de fotos.');
  return e;
}

const normalizarClave = (clave) => String(clave ?? '').trim().toUpperCase() || null;
const ordenMesas = (a, b) => a.nombre.localeCompare(b.nombre, 'es-MX', { numeric: true });

// Puntos de cada foto: el primer reto cumplido por mesa cuenta, lo demás no.
function puntuar(e, fotos) {
  const valor = new Map(e.album.retos.map((r) => [r.id, r.puntos]));
  const cumplidos = new Set();
  const puntos = new Map();
  for (const f of [...fotos].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const clave = `${f.mesaId}|${f.retoId}`;
    const cuenta = !f.oculta && f.retoId && valor.has(f.retoId) && !cumplidos.has(clave);
    if (cuenta) cumplidos.add(clave);
    puntos.set(f.id, cuenta ? valor.get(f.retoId) : 0);
  }
  return puntos;
}

// Fotos crudas, mesas y clave de un evento: { acceso, clave, mesas, fotos:
// [{ ...datos, src, srcMini }] }. acceso = false: invitado sin la clave del QR.
async function leerAlbum(e, clave) {
  const info = remotos.get(e.id);
  if (!info) {
    const fotos = await Promise.all(estado().fotosAlbum.filter((f) => f.eventoId === e.id).map(async (f) => {
      const base = f.foto ? `/eventos/${e.slug}/fotos/${f.foto}` : null;
      const url = base ? `${base}-1280.jpg` : await album.urlArchivo(f.id);
      return { ...f, src: url, srcMini: base ? `${base}-640.jpg` : url };
    }));
    const mesas = estado().mesas.filter((m) => m.eventoId === e.id).map((m) => ({ id: m.id, nombre: m.nombre }));
    return { acceso: true, clave: null, mesas, fotos: fotos.filter((f) => f.src) };
  }
  const conUrls = (filas) => filas.map((f) => ({
    ...f, src: remoto.urlFotoAlbum(f.ruta), srcMini: remoto.urlFotoAlbum(f.ruta.replace(/\.jpg$/, '-mini.jpg')),
  }));
  try {
    if (info.pareja) {
      const sesion = await remoto.sesion();
      if (!sesion) throw new DataError('sesion_vencida', 'Su sesión venció. Vuelvan a entrar a su panel.');
      const [claveEv, filas] = await Promise.all([
        remoto.claveAlbum(e.id, sesion.token), remoto.fotosAlbumPareja(e.id, sesion.token),
      ]);
      for (const f of filas) fotosRemotas.set(f.id, { eventoId: e.id, datos: f });
      const mesas = estado().mesas.filter((m) => m.eventoId === e.id).map((m) => ({ id: m.id, nombre: m.nombre }));
      return { acceso: !!claveEv, clave: claveEv, mesas, fotos: conUrls(filas) };
    }
    const c = normalizarClave(clave);
    const r = c ? await remoto.albumPublico(info.slug, c) : null;
    if (!r) return { acceso: false, clave: null, mesas: [], fotos: [] };
    return { acceso: true, clave: c, mesas: r.mesas, fotos: conUrls(r.fotos) };
  } catch (err) {
    throw errorRemoto(err);
  }
}

// { acceso, clave, retos, mesas, fotos (de la más nueva a la más vieja),
// marcador (mesas con puntos, de más a menos) }. conOcultas: el panel también
// ve las ocultas. clave: la del QR (solo eventos de Supabase; la pareja no la
// necesita). Sin acceso, solo los retos.
export async function getAlbum(eventoId, { conOcultas = false, clave = null } = {}) {
  const e = eventoConAlbum(eventoId);
  const leido = await leerAlbum(e, clave);
  const mesas = new Map(leido.mesas.map((m) => [m.id, m]));
  const puntos = puntuar(e, leido.fotos);
  const retos = new Map(e.album.retos.map((r) => [r.id, r]));
  const fotos = leido.fotos
    .filter((f) => conOcultas || !f.oculta)
    .map((f) => ({
      id: f.id, mesaId: f.mesaId, mesa: mesas.get(f.mesaId)?.nombre ?? 'Sin mesa',
      retoId: f.retoId ?? null, reto: retos.get(f.retoId)?.titulo ?? null, puntos: puntos.get(f.id) ?? 0,
      autor: f.autor || null, fecha: f.fecha, oculta: !!f.oculta, src: f.srcMini, srcGrande: f.src,
    }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const marcador = leido.mesas.map((m) => {
    const suyas = leido.fotos.filter((f) => f.mesaId === m.id && !f.oculta);
    return {
      mesaId: m.id, mesa: m.nombre, fotos: suyas.length,
      puntos: suyas.reduce((a, f) => a + (puntos.get(f.id) ?? 0), 0),
      retos: [...new Set(suyas.filter((f) => puntos.get(f.id) > 0).map((f) => f.retoId))],
    };
  }).filter((m) => m.fotos).sort((a, b) => b.puntos - a.puntos || a.mesa.localeCompare(b.mesa, 'es-MX', { numeric: true }));
  return {
    acceso: leido.acceso, clave: leido.clave, retos: copia(e.album.retos),
    mesas: [...leido.mesas].sort(ordenMesas), fotos, marcador,
  };
}

// foto y mini: Blob ya reducidas (src/lib/foto-subida.js). Devuelve la foto,
// los puntos que ganó y el total de su mesa.
export async function subirFotoAlbum(eventoId, { mesaId, retoId = null, autor = '', foto, mini = null, clave = null }) {
  const e = eventoConAlbum(eventoId);
  if (!(foto instanceof Blob) || !foto.size) throw new DataError('foto_requerida', 'Elige una foto.');
  if (retoId && !e.album.retos.some((r) => r.id === retoId)) retoId = null;
  const antes = await getAlbum(eventoId, { clave });
  if (!antes.acceso) throw new DataError('album_cerrado', 'Escanea el código QR de tu mesa para subir fotos.');
  const mesa = antes.mesas.find((m) => m.id === mesaId);
  if (!mesa) throw new DataError('mesa_no_encontrada', 'No encontramos esta mesa.');
  const f = {
    id: nuevoId('alb'), eventoId, mesaId, retoId,
    autor: String(autor ?? '').trim().slice(0, MAX_AUTOR),
  };
  const info = remotos.get(eventoId);
  if (info) {
    f.ruta = `${eventoId}/${antes.clave}/${f.id}.jpg`;
    try {
      const token = info.pareja ? (await remoto.sesion())?.token ?? null : null;
      await Promise.all([
        remoto.subirArchivoAlbum(f.ruta, foto, token),
        remoto.subirArchivoAlbum(f.ruta.replace(/\.jpg$/, '-mini.jpg'), mini ?? foto, token),
      ]);
      await remoto.invitadoFotoAlbum(info.slug, antes.clave, f, token);
    } catch (err) {
      throw errorRemoto(err);
    }
  } else {
    f.fecha = new Date().toISOString();
    await album.guardarArchivo(f.id, foto);
    estado().fotosAlbum.push(f);
    registrarActividad(eventoId, 'album', `${mesa.nombre} subió una foto al álbum.`);
    await guardar();
  }
  const { fotos, marcador } = await getAlbum(eventoId, { clave: antes.clave });
  const nueva = fotos.find((x) => x.id === f.id);
  return {
    foto: nueva ?? null,
    puntosGanados: nueva?.puntos ?? 0,
    totalMesa: marcador.find((m) => m.mesaId === mesaId)?.puntos ?? 0,
  };
}

// Los novios ocultan (o vuelven a mostrar) una foto del álbum.
export async function ocultarFotoAlbum(fotoId, oculta = true) {
  const remota = fotosRemotas.get(fotoId);
  if (remota) {
    const sesion = await remoto.sesion();
    if (!sesion) throw new DataError('sesion_vencida', 'Su sesión venció. Vuelvan a entrar a su panel.');
    const datos = { ...remota.datos, oculta: !!oculta };
    try { await remoto.guardarFotoAlbum(datos, sesion.token); } catch (err) { throw errorRemoto(err); }
    remota.datos = datos;
    return;
  }
  const f = estado().fotosAlbum.find((x) => x.id === fotoId);
  if (!f) throw new DataError('foto_no_encontrada', 'No encontramos esta foto.');
  eventoConAlbum(f.eventoId);
  f.oculta = !!oculta;
  await guardar();
}
