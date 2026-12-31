# RamoStudio — Invitaciones digitales

## Qué es

RamoStudio hace invitaciones digitales para bodas, XV años y eventos similares. Cada
evento tiene dos caras:

- **Invitación** (la ven los invitados): sobre que se abre con un sello, portada, cuenta
  regresiva, ceremonia y recepción, itinerario, código de vestimenta, mesa de regalos,
  confirmación de asistencia (RSVP) por familia con número de pases, mensajes para los
  novios y música.
- **Panel de novios** (lo ven los anfitriones): resumen de confirmaciones, familias y
  pases, mesas, mensajes, regalos, actividad reciente, datos del evento, exportación a
  Excel/CSV y enlaces personalizados por familia para compartir.

RamoStudio es una **marca separada de RamosMKT**. No mezclar logotipos, colores, tono ni
copy de RamosMKT en este proyecto. El único punto de contacto es el subdominio donde se
publica.

## Dominio

- **Un solo sitio: `ramostudio.com.mx`** (comprado en Namecheap el 31/10/2026), publicado
  desde este repo con GitHub Pages (`npm run build` → `dist/`): en la raíz la página web
  de RamoStudio (hoy provisional, `index.html`; el sitio completo se hará aquí mismo), la
  portada del demo en `/demo/` (`demo/index.html`), su invitación en `/mariana-diego/` y
  cada boda en `/<slug>/` (Iris & Alex en `ramostudio.com.mx/iris-alex/`).
  `INVITE_BASE_URL` y `CLIENTES_BASE_URL` son el mismo dominio.
  - Si algún día los clientes van en otro dominio, cambiar `CLIENTES_BASE_URL`: los sitios
    se separan solos (`npm run build:clientes` → `dist-clientes/`, sin los datos del demo)
    y falta crear el destino de Pages de ese sitio.
  - `demo.ramosmkt.lat` era el sitio anterior; ya no se publica desde aquí.
- **Nunca usar `inv.ramosmkt.lat`**: pertenece a otro repositorio con invitaciones en vivo
  de clientes reales.

## Etapa actual: DEMO + primer cliente

- **Supabase** (proyecto `ramostudio`, ver `supabase/README.md`): un solo proyecto para todas
  las bodas de clientes, cada una aislada por RLS (la pareja solo ve su evento; los invitados
  solo su familia, por código, con las funciones `invitado_*`). El demo no usa Supabase.
- **El demo usa solo datos ficticios.** El evento demo es la boda de **Mariana & Diego**
  (`eventos/mariana-diego/`). Su fecha se calcula al cargar como *hoy + 58 días*
  (`fechaRelativaDias`), para que la demo siempre diga "faltan 58 días". En el demo nunca
  usar nombres, teléfonos, correos ni direcciones reales.
- **Eventos de clientes** (primero: Iris & Alex, `eventos/iris-alex/`) llevan sus datos
  reales y una `fecha` fija. Solo lo que la pareja aprobó para la invitación pública; nada
  de datos de invitados en el repo (los captura la pareja desde el panel).
- Los eventos de `inv.ramosmkt.lat` (ivan-gemima, eunice-edher, …) viven en otro repo y no
  se tocan desde aquí.
- **Login del panel:** en el demo, simulado (cualquier correo + `123456`). En los eventos de
  clientes, **solo la contraseña de la boda** (un usuario de Supabase Auth por evento, ver
  `supabase/README.md`); la sesión se queda en el aparato hasta "Cerrar sesión". Nunca
  subir contraseñas ni la llave `service_role` al repo.

## Stack

- **Vite** + HTML, CSS y JavaScript plano (ES modules). **Sin React** ni otros frameworks
  de UI.
- Despliegue en **GitHub Pages** (sitio estático). Pages no reescribe rutas: usar páginas
  reales (multi-page de Vite) y parámetros en la URL, no rutas dinámicas.
- Dependencias mínimas. Antes de agregar una librería, preguntar.

## Reglas de arquitectura

1. **Un solo módulo de datos** (`src/data/`). Las pantallas nunca leen JSON,
   `localStorage` ni (en el futuro) Supabase directamente; siempre importan de
   `src/data/index.js` (`getEvento`, `getFamilias`, `confirmarAsistencia`, `getMesas`,
   `enviarMensaje`, `getRegalos`, `getActividad`, …).
   - `store.local.js` carga `eventos/<slug>/evento.json` por slug (un chunk por evento, con
     `import.meta.glob`) y guarda en `localStorage`. En los eventos de clientes además
     sube a Supabase solo lo que cambió (`supabase.js`, con fetch, sin librerías); el
     diseño sigue en `evento.json` y en Supabase va lo que la pareja edita y sus listas.
   - Pruebas: `npm test` usa `VITE_DATOS=local` y nunca toca Supabase.
   - Todas las funciones son `async` desde ya, para que el cambio no altere su firma.
2. **Modelo pensado para varias bodas.** Cada evento tiene `id`, `slug`, sus familias,
   pases, mesas, mensajes, regalos y su **tema** (colores, fuentes, monograma). Nada del
   evento demo va escrito a mano en el HTML o el CSS; todo sale de los datos.
3. **El tema se aplica con variables CSS** (`src/lib/theme.js`) generadas desde el `tema`
   del evento, encima de los tokens del design system de RamoStudio.
4. **Dominios solo en `src/config.js`.** `INVITE_BASE_URL` (demo) y `CLIENTES_BASE_URL`
   (clientes); `baseUrlEvento(slug)` elige el de cada evento. Ningún otro archivo escribe
   un dominio.
5. **Enlaces por familia:** `<dominio del evento>/<slug>/?f=<codigo>`. Cada evento tiene su
   página real en `/<slug>/` (la genera `scripts/vite-eventos.js` con el título y las metas
   Open Graph del evento, porque WhatsApp no ejecuta JS); `/invitacion/?e=<slug>&f=<codigo>`
   sigue funcionando como respaldo. El código
   de familia es **aleatorio, de 6 a 8 caracteres**, sin caracteres ambiguos (0/O, 1/I/L),
   y **nunca se deriva del apellido**, para que no se pueda adivinar el enlace de otra
   familia. Los textos y ejemplos del panel muestran este formato. Los enlaces se arman
   solo con `src/lib/links.js`.
6. **Música de la invitación:** solo arranca cuando el invitado toca el sello del sobre
   (nunca en autoplay). Si el invitado la silencia, esa elección se guarda y se respeta
   en visitas siguientes.
7. **Una carpeta por evento** (ver Estructura). Agregar un evento = crear su carpeta; la
   invitación y el panel no llevan código por evento. Al entregar uno, agregar su fila en
   `registro-eventos-ramostudio.md`.

## Marca y diseño

- Usar el **design system de RamoStudio** que llega desde Claude Design (tokens,
  tipografía, componentes). No inventar paleta ni tipografías propias si el design
  system ya las define. Los tokens van en `src/styles/tokens.css`.
- Antes de diseñar o revisar una pantalla, usar la skill `direccion-arte-ramostudio`.
- Las pantallas se implementan una por una a partir del diseño enviado desde Claude Design.
- La invitación se diseña primero para celular (la mayoría la abre desde WhatsApp).
- **El panel se viste con la paleta de su invitación** (`tema.colores` y fuentes, vía
  `aplicarTemaPanel` → variables `--pn-*`); sin paleta propia queda la marca. Sus ajustes
  siguen `evento.secciones`: sin `regalos` no hay mesa de regalos; frase, vestimenta y
  canción se editan en "Datos de su invitación" solo si la invitación las tiene.
- **Plano del salón** (vista Mesas del panel, solo en la demo y con `"paquete": "premium"` en el
  `evento.json`; los demás eventos conservan el plano sencillo): el salón visto desde arriba con pista, músicos,
  mesa de novios, regalos, postres… y cada mesa (redonda, cuadrada o rectangular) con sus lugares;
  zoom, pellizco y "Ajustar". Se guarda en `evento.plano` (en cm; `src/lib/plano.js` y
  `src/panel/views/plano-salon.js`). Sin plano guardado se arma uno inicial que no se guarda
  hasta que lo editan.
- Textos en español de México.
- **Cada evento arma su invitación desde `evento.json`:** `secciones` (cuáles y en qué
  orden), `tema` (colores, fuentes, `variables` → `--ev-*`, `portada: "hoja"`, `frase: "cita"`, `vestimenta: "sombrero"`, `fondo: "sombras"` o `"destellos"`, `sede: "lugar-primero"` o `"compacta"`, `apertura: "puertas"`, `programa: "zigzag"` con `itinerario[].icono`), `fotos` (portada,
  intermedia), `rsvp.modo: "whatsapp"` (respaldo sin backend), `rsvp.soloConEnlace` (cupo limitado: sin enlace personal no se confirma), `rsvp.pedirNombres` (nombre completo de cada persona que asiste, en `rsvp.asistentes`), `rsvp.avisoPases`, `rsvp.cerrarEnLimite` (pasado el día límite ya no se confirma ni edita; en Supabase poner `eventos.rsvp_cierre`), `itinerario` (sección `programa`), `menciones` (papás, padrinos), `nombreCompleto` (bajo el nombre en la portada), `textos.portadaBoton` (botón a confirmar en la portada), `avisos` (sección `avisos`: puntualidad, niños…; cada uno con `icono` reloj/ninos/copa/regalo y `cierre` opcional), `album.retos` (sección `album`, paquete Premium: retos de fotos por mesa en `/album/?e=<slug>&m=<mesa>`, cada reto da sus puntos una vez por mesa; en el demo las fotos se quedan en el navegador y en los clientes van a Supabase Storage con la `album_clave` del evento, ver `supabase/README.md`) y `creditoFotos`. Las
  secciones de `src/invitacion/sections/` son las mismas para todos.
- **Otros tipos de evento** (`tipo`: `boda`, `xv`, `babyshower`): los textos que cambian
  ("Nos casamos", "Ceremonia y recepción", "los novios", el WhatsApp del panel…) salen de
  `src/lib/textos.js` y cada evento los ajusta en `evento.textos` (`despedida`: frase opcional del pie). Un evento con un solo lugar
  (sede `ceremonia` o `recepcion`) se edita en el panel como "Lugar".
- **Portada "acuarela"** (`tema.portada: "acuarela"` + `evento.adornos`): cuando el cliente
  trae su propia invitación (p. ej. de Canva), su arte (ramo, pradera, abejas, panal, el nombre
  en su letra, papel) va en `fotos/` y `src/invitacion/adornos.js` lo acomoda como su diseño.
- **Música sin derechos no se sube** (repo y sitio públicos): `evento.musica` puede ser
  `{ src }` (audio propio o con licencia) o `{ youtube: <id del video oficial> }` (sección
  "cancion" con el reproductor de YouTube a la vista). `eventos/*/musica/` está en .gitignore.
- **Pie de cada invitación:** sello, despedida, nombres, fecha y la firma de RamoStudio (logo `public/ramostudio-wordmark.svg` en el color del pie, enlazado a `SITIO_URL` con `utm_campaign=<slug>`).
- **Fuentes autoalojadas** en `public/fonts/` (Playfair Display, Montserrat, Great Vibes, Bodoni Moda, Cormorant Garamond;
  licencia OFL) y declaradas con `@font-face` en `src/styles/base.css`. No cargar fuentes
  desde Google Fonts ni otros CDN.

## Estructura

```
registro-eventos-ramostudio.md  Registro de eventos (fuentes, color, apertura) para no repetir
eventos/<slug>/            Una carpeta por evento:
  evento.json              Datos y tema (misma forma que el demo: eventos, familias, mesas…)
  docs/                    BRIEF-EVENTO.md, REFERENCIAS.md, DESIGN.md, REVISION.md
  fotos/                   Solo optimizadas (AVIF/WebP + JPG); se publican en /eventos/<slug>/fotos/
  og.jpg                   Vista previa de WhatsApp, 1200x630, menos de 300 KB
  _originales/             Fotos pesadas; en .gitignore, nunca se suben
scripts/vite-eventos.js    Página /<slug>/ por evento y copia de fotos/ y og.jpg a dist/
scripts/fotos.mjs          _originales/ → fotos/ (npm run fotos -- <slug>)
scripts/og.mjs             og.jpg con el diseño del evento (npm run og -- <slug>)
scripts/vite-sitio.js      sitemap.xml y robots.txt (solo páginas de marca)
scripts/portafolio.mjs     Material del portafolio (npm run portafolio)
portafolio/<slug>/         Capturas, video del sobre e info.json de cada invitación del portafolio
docs/web/                  Plan de la web de marca (plan-web.md) y su contenido
index.html                 Web de RamoStudio (se arma por fases, ver docs/web/plan-web.md)
terminos/, aviso-de-privacidad/  Legales de la web
src/site/                  Web de marca: main.js, ajustes.js, site.css (solo tokens y fuentes)
demo/index.html            Portada del demo (enlaces a invitación y panel)
album/index.html           Álbum con retos por mesa (QR de cada mesa → ?e=<slug>&m=<mesa>)
invitacion/index.html      Invitación (plantilla de /<slug>/; respaldo ?e=<slug>&f=<codigo>;
                           ?muestra=1 = portafolio: sin RSVP, mensajes ni familia)
panel/index.html           Login simulado
panel/app.html             Panel de novios
public/fonts/              Fuentes autoalojadas
public/CNAME               ramostudio.com.mx (GitHub Pages)
src/config.js              Dominios (demo y clientes) y constantes de la demo
src/data/                  ÚNICO acceso a datos (index.js = API, store.local.js)
src/styles/                tokens.css, base.css, components.css
src/lib/                   theme, links, fechas, dom, qr (códigos QR sin librerías)
src/invitacion/sections/   sobre, musica, portada, cuenta, evento, programa, avisos, rsvp, regalos, mensajes, album
src/panel/views/           resumen, familias, mesas, mensajes, regalos, actividad,
                           datos-evento, exportar, mas, album
```

## Comandos

- `npm run dev`: servidor local
- `npm run build`: compila el sitio demo a `dist/` (lo que se publica en GitHub Pages)
- `npm run build:clientes`: compila el sitio de clientes a `dist-clientes/`
- `npm run fotos -- <slug>`: optimiza `eventos/<slug>/_originales/` a `fotos/`
- `npm run og -- <slug> [--foto <nombre>]`: arma `og.jpg` (vista previa de WhatsApp) con
  la foto, el sello, los nombres, la fecha y la ciudad del evento
- `npm run portafolio [-- <slug>]`: capturas (390x844 a 3x) y video del sobre de cada
  invitación del portafolio de la web en `portafolio/<slug>/` (nunca confirma ni escribe)
- `npm run og:marca`: arma `public/og-ramostudio.jpg` (vista previa de la web de marca)
- `npm test`: pruebas de Playwright (`tests/`) en Android, iPhone y el panel en
  computadora, más la seguridad entre familias (`tests/rls.spec.js`: las migraciones de
  `supabase/migrations/` en PGlite, en memoria, sin tocar Supabase). Correrlas antes de
  mostrar o publicar una invitación. El deploy (`.github/workflows/deploy.yml`) no
  publica si fallan.

## Skills de video (`.claude/skills/`)

- **Remotion** (`remotion-*`, de `remotion-dev/skills`) e **HyperFrames** (`hyperframes`, `reverse-any-video`,
  `style-sampling`, … de `heygen-com/hyperframes`), instaladas con `npx skills add` (versiones en
  `skills-lock.json`). Actualizar con el mismo comando.
- Para reels: Remotion sigue siendo la base; HyperFrames para HTML→video o para rearmar el ritmo de un reel.
- Regla de marca: **no usar sus funciones de IA** (generar imagen o video con HeyGen/Gemini). Solo fotos y
  video reales o de bancos con licencia. HyperFrames manda telemetría (PostHog): desactivarla si se usa su CLI.
- **remocn** (`remocn-ramostudio`, adaptada de `Remocn/remocn`, MIT): ~820 componentes de Remotion
  (ganchos, transiciones, contadores, subtítulos). Se instalan desde GitHub con
  `node .claude/skills/remocn-ramostudio/scripts/instalar.mjs <proyecto> <componente>`, porque
  remocn.dev y ui.shadcn.com no abren desde la nube. Catálogo en `references/catalogo.md`.

## Skill de copy (`.claude/skills/ganchos-captions-ramostudio/`)

- Ganchos, guiones de voz y captions de @ramostudio.mx en español de México, sin frases de IA.
  Adapta `instagram-agent-skill` y la lista «No AI Tells» de `marketingskills` (MIT, ver
  `LICENSES.md`) y se basa en lo que funcionó en la cuenta (`references/lo-que-funciono.md`).
- Antes de entregar un caption: `python3 .claude/skills/ganchos-captions-ramostudio/scripts/revisar.py <caption.txt>`.

## Receta de reel (`.claude/skills/reel-ramostudio/`)

- Para cualquier reel o video de @ramostudio.mx: idea (3 opciones, esperar OK de David) → guion →
  voz y música → material real → Remotion + remocn → portada → caption revisado → entrega. Dice qué
  skill usar en cada paso.
