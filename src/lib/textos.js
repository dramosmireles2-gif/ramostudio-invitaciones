// Textos que cambian según el tipo de evento (boda, XV, baby shower…). Cada
// evento puede ajustar cualquiera en evento.textos; lo demás sale del tipo.
const POR_TIPO = {
  boda: { etiqueta: 'Nos casamos', sedes: 'Ceremonia y recepción', anfitriones: 'Los novios', evento: 'la boda', archivo: 'boda', panelDe: 'boda', mensaje: 'en nuestra boda', calendario: 'Boda de' },
  xv: { etiqueta: 'Mis XV años', sedes: 'Misa y recepción', anfitriones: 'La quinceañera', evento: 'los XV años', archivo: 'xv', panelDe: 'XV años', mensaje: 'en mis XV años', calendario: 'XV años de' },
  babyshower: { etiqueta: 'Baby shower', sedes: 'Te esperamos en', anfitriones: 'los papás', evento: 'el baby shower', archivo: 'baby-shower', panelDe: 'baby shower', mensaje: 'en el baby shower', calendario: 'Baby shower de' },
};

// Primera letra en mayúscula, para cuando un texto abre la frase.
export const mayuscula = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

// panelDe: "Su panel de …"; mensaje: lo que dice el WhatsApp con el enlace
// ("…que nos acompañen en nuestra boda el 26/12/2026"); calendario: título del
// evento en "Agregar al calendario" ("XV años de Alicia").
// Sin enlace personal, quien confirma escribe su nombre (por familia o por persona).
const RSVP = { rsvpNombre: 'Nombre de su familia', rsvpEjemplo: 'Familia Hernández', rsvpError: 'Escriban el nombre de su familia.' };

export function textos(evento) {
  const base = { ...RSVP, ...POR_TIPO.boda, ...(POR_TIPO[evento?.tipo] ?? {}) };
  const anfitriones = evento?.anfitriones?.length ? evento.anfitriones.join(' y ') : base.anfitriones;
  return { ...base, anfitriones, ...(evento?.textos ?? {}) };
}
