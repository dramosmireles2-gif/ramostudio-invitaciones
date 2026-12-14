---
name: remocn-ramostudio
description: >-
  Usa los componentes de remocn (MIT, ~820 animaciones listas para Remotion: textos,
  transiciones, contadores, cuentas regresivas, capturas en teléfono, subtítulos) en los
  reels de RamoStudio, instalándolos desde GitHub porque remocn.dev y ui.shadcn.com están
  bloqueados desde la nube. Úsala siempre que armes o retoques un reel o video en Remotion,
  busques una transición, un gancho animado, subtítulos por palabra o un contador, aunque
  no se nombre remocn. Las preguntas de la API de Remotion (interpolate, spring, Sequence,
  render) van con las skills remotion-*.
---

# remocn para los reels de RamoStudio

remocn es un registro de componentes de Remotion con licencia MIT (Remocn/remocn,
ver `LICENSE-remocn.txt`). Se copian al proyecto: el código queda nuestro y se puede editar.
Esta skill es una adaptación de su skill oficial (`plugins/remocn/skills/remocn`) a cómo
trabajamos aquí.

## Por qué no se usa como dice su README

Desde la nube, `remocn.dev` (catálogo, MCP y registro) y `ui.shadcn.com` (lo que pide
`npx shadcn add`) están bloqueados. Lo que sí abre es GitHub. Por eso:

- **Catálogo:** `references/catalogo.md`, generado del repo (commit `dcb684f`). Una fila por
  componente con su duración natural en cuadros y qué hace. Búscalo con grep, no lo leas entero:
  `grep -i "countdown\|calendar" references/catalogo.md`.
- **Ficha completa de un componente** (props, cuándo sí y cuándo no):
  `https://raw.githubusercontent.com/Remocn/remocn/dcb684f238c6217c7e6e6e96195d1b25def9a998/content/docs/<sección>/<componente>.mdx`
  (la sección es el `##` del catálogo). Léela antes de usarlo: no inventes props ni duraciones.
- **Instalar:** `node .claude/skills/remocn-ramostudio/scripts/instalar.mjs <proyecto-remotion> <comp> [<comp> ...]`
  Baja el componente y sus dependencias `@remocn/*` del mismo commit, los escribe en
  `<proyecto>/src/components/remocn/…` y `src/lib/remocn/…`, y al final imprime el `npm i`
  que falta. El proyecto necesita el alias `@/` → `src/` en `tsconfig.json` **y** en
  `remotion.config.ts` (webpack):

  ```ts
  Config.overrideWebpackConfig((c) => ({ ...c, resolve: { ...c.resolve,
    alias: { ...(c.resolve?.alias ?? {}), "@": path.resolve(process.cwd(), "src") } } }));
  ```

Probado el 14 dic 2026: `hook-punch` + `page-turn` se instalaron (73 archivos) y renderizaron
en 1080x1920 con `--browser-executable=/opt/pw-browsers/chromium`.

## Reglas de RamoStudio encima de remocn

1. **Formato vertical.** Casi todos los componentes están pensados para 1920x1080. En 1080x1920
   el texto grande se sale por los lados (pasó con el «Llegaron 7» de `hook-punch`). Baja
   `scale`/`fontSize` y revisa cuadros fijos (`npx remotion still … --frame=N`) antes de
   renderizar todo. Zona segura del reel: x 65–940, y 270–1250 (abajo va el caption de IG).
2. **Marca en cada escena:** pasa `fontFamily`, `ink`, `background`, `accent` y `logo` en todas
   las escenas para que combinen. Paleta: pizarra #3E5266, azul polvo #8CA3B0, champán #B79A6B,
   crema #F4EFE9, tinta #2B2A28 (o la paleta de la invitación que se muestra). Nada de degradados
   morados o azules: los `ground` de gradiente (`gsh`) casi siempre se ven «de IA»; usa
   `background` sólido o una foto real con grano.
3. **Fuentes:** varios componentes cargan Bricolage o Instrument Serif con
   `@remotion/google-fonts`. Para piezas de marca usa las nuestras (Playfair Display,
   Montserrat, Bodoni Moda, Cormorant: están en `public/fonts/` del repo) con `@remotion/fonts`
   y `staticFile`, y pásalas en `fontFamily`.
4. **Textos en español** con acentos y ¿? ¡!. Los textos por defecto de remocn son copy de
   lanzamiento en inglés («This video took 1 day»): reemplázalos todos.
5. **Imágenes por defecto** apuntan a archivos que solo existen en el repo de remocn. Pasa
   siempre capturas reales (demo Mariana & Diego, portafolio) o fotos con licencia.
6. **Sin IA:** nada de componentes que simulen chats de IA o agentes en piezas de RamoStudio
   (sección `ai`, `agent-run`, prompt boxes): no es nuestro mundo ni nuestro público.
7. **Sin cortes a negro duros** (pedido de David). Prefiere transiciones suaves.
8. **WebGL:** shaders y `ground` necesitan `--gl=angle` al renderizar; sin eso salen negros.

## Lista corta que sí le queda a RamoStudio

Empieza por aquí antes de buscar en las 820. Todas están en el catálogo.

| Para | Componentes |
|---|---|
| Gancho de 1–2 s | `pov-setup` (POV + remate en serif itálica), `crash-zoom` (tease en serif que golpea), `hook-punch` (dos palabras que golpean) |
| Texto tipo historia de IG | `story-text` |
| Fechas y cuentas regresivas | `countdown`, `launch-date` (calendario que marca el día), `calendar-pick`, `t-minus` |
| Contar (pases, invitados, confirmados) | `tally-marks` (palitos a mano), `row-count`, sección `numbers` |
| Mostrar la invitación o el panel | `screenshot-tour` (zoom por zonas de una captura), `up-close`, `device-morph`, `before-after` (papel vs. digital), `grid-montage` |
| Subtítulos por palabra (voz de Runway) | `caption-marker`, `caption-handwrite`, `caption-karaoke`, `caption-dim-progress` |
| Transiciones con look de papelería | `page-turn`, `paper-tear`, `light-leak`, `focus-pull`, `grain-dissolve`, `iris-wipe` |
| Textura impresa | `halftone-print`, `riso-print`, `paper-wobble`, `ink-arrow` |
| Cierre con logo | sección `logo-stings` (`title-converge`, `spell-out`, `accordion-unfold`); siempre con el logo oficial (`public/ramostudio-wordmark.svg` o la carpeta `marca/logo-ramostudio-2026-11-29/` de los archivos del proyecto) |

## Cómo se arma un reel con esto

1. Primero el guion y el gancho (skill `ganchos-captions-ramostudio`). remocn no decide la idea.
2. Por cada escena, elige 1 componente de la lista corta o del catálogo y lee su ficha `.mdx`.
3. Instala todos de una vez con `instalar.mjs` y corre el `npm i` que imprime.
4. Compón con `TransitionSeries` (las transiciones son fábricas: `pageTurn(props)` →
   `presentation`). Componentes de animación aceptan `speed`; los primitivos de UI no.
5. Revisa 3–4 cuadros fijos en 1080x1920 antes del render completo.

## Actualizar

Para otra versión de remocn, cambia `COMMIT_FIJO` en `scripts/instalar.mjs`, regenera el
catálogo desde `content/docs` del repo nuevo y vuelve a probar un componente.
