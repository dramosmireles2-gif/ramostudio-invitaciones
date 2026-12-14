---
name: reel-ramostudio
description: >-
  Receta completa para hacer un reel o video corto de RamoStudio (@ramostudio.mx) de la idea
  al archivo final: acordar la idea, gancho y guion, voz y música, animación en Remotion con
  remocn, subtítulos, portada y caption revisado. Úsala SIEMPRE que David pida un reel, un
  video, un TikTok, una historia animada o una «parte 2», aunque no nombre ninguna skill:
  esta dice qué skill usar en cada paso y en qué orden.
---

# Reel de RamoStudio, de la idea al archivo

Esta skill no repite lo que ya dicen las otras: dice **cuál usar en cada paso**. Sigue el
orden; cada paso tiene una salida concreta que se guarda en la carpeta del reel.

Carpeta: `contenido/reelN-<tema>-AAAA-MM-DD/` en los archivos del proyecto
(`/mnt/project-files/ramostudio.mx/contenido/`). Toma N del último reel de
`contenido/plan-contenido.md`.

## 1. Acordar la idea (antes de producir nada)

- Lee `ganchos-captions-ramostudio/references/lo-que-funciono.md` y `plan-contenido.md`
  para no repetir ángulo, invitación de ejemplo ni secuela.
- Propón **3 ideas**, cada una con su gancho hablado + gancho en pantalla (skill
  `ganchos-captions-ramostudio`, `references/ganchos.md`, fórmulas distintas). Recomienda una.
- **Para aquí y espera a David.** Él pidió no producir nada sin acordar la idea.

Salida: la idea elegida.

## 2. Guion

- Skill `ganchos-captions-ramostudio`: escena → problema → la invitación lo resuelve
  (capturas reales) → «Sígueme» con promesa. 20–30 s, una idea.
- Escribe `GUION.md`: tabla por escena con tiempo, voz, pantalla, efecto y sonido (como en
  `post13-2026-11-13/DIRECCION.md`). Texto en pantalla de 6 palabras o menos.
- `python3 .claude/skills/ganchos-captions-ramostudio/scripts/revisar.py GUION-voz.txt --guion`
  sobre el texto de la voz.

Salida: `GUION.md` aprobado o ajustado.

## 3. Voz y música (Runway)

- Voces que David ya eligió: Camila (mujer, la de la serie de reels) y Adrián (hombre,
  reel 3D de la posada). Pregunta cuál si no está claro.
- Voz y música se bajan directo de Runway desde la nube. Música sin letra de Runway o de
  un banco con licencia; nunca música con derechos.
- Mide la voz con `silencedetect` y ajusta los tiempos del guion a la toma real.

Salida: `audio/voz.wav`, `audio/musica.mp3`.

## 4. Material visual (solo real)

- Capturas de la invitación y el panel: demo Mariana & Diego o invitaciones del portafolio,
  rotando (no sobreexplotar una). Sin ciudad, direcciones ni datos reales de invitados.
- Video o fotos de banco: Mixkit, Coverr, Pexels, Unsplash con licencia anotada.
- Nada generado con IA (ni imágenes, ni video, ni stickers).

Salida: `_fuente/capturas/`, `_fuente/video/` y las licencias anotadas en el GUION.

## 5. Animación (Remotion + remocn)

- Base: skills `remotion-*` (`remotion-best-practices` es el índice).
- Antes de animar algo a mano, busca en `remocn-ramostudio` (lista corta y catálogo) y en
  `hyperframes-registry`: gancho, contador, teléfono, transición, subtítulos por palabra.
  Instala con `node .claude/skills/remocn-ramostudio/scripts/instalar.mjs <proyecto> <comp>`.
- Look distinto en cada reel (paleta, fuente, motivo), misma voz. Sin cortes a negro duros.
- Gancho en el cuadro 0. Zona segura x 65–940, y 270–1250 en 1080x1920.
- Subtítulos quemados (la mayoría ve sin sonido): `remotion-captions` o un `caption-*` de remocn.
- Revisa 4–5 cuadros fijos antes del render completo.
- Render desde la nube: `--browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --concurrency=1`
  (o `/opt/pw-browsers/chromium`). Después `loudnorm` a -14 LUFS.

Salida: `reel.mp4` 1080x1920 y el proyecto en `_fuente/remotion/` (sin node_modules).

## 6. Portada

- Cuadro con texto grande que se entienda en miniatura y en el recorte 3:4 del perfil.
- Prueba en 9:16, 3:4 y miniatura.

Salida: `portada.jpg`.

## 7. Caption

- Skill `ganchos-captions-ramostudio`: trabajo A (el reel ya enganchó: pregunta fácil),
  CTA fijo de WhatsApp/DM, máximo 5 hashtags, fuentes al final si hay datos.
- `python3 .claude/skills/ganchos-captions-ramostudio/scripts/revisar.py caption.txt` hasta LISTO
  o con los avisos decididos.

Salida: `caption.txt` (encabezado, `---`, caption, `---`, comentario fijado y notas).

## 8. Entrega

- Registra la fila en `contenido/plan-contenido.md` (pendiente de aprobación) y deja una nota
  breve en la memoria del proyecto.
- Entrega a David: `reel.mp4`, `portada.jpg` y el caption para pegar, con una línea de
  horario sugerido (suele publicar a las 7–8 pm).
- No se publica ni se programa nada sin su OK.
- Si David pasa números después (vistas, retención, guardados), agrégalos a
  `ganchos-captions-ramostudio/references/lo-que-funciono.md`.
