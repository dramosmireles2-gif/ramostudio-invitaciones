---
name: ganchos-captions-ramostudio
description: >-
  Escribe y revisa ganchos, guiones de voz en off y captions de Instagram/TikTok/Facebook
  para RamoStudio (invitaciones digitales para bodas, XV y eventos) en español de México,
  con el tono que ya funcionó en la cuenta y sin frases que suenen a IA. Úsala siempre que
  haya que escribir la primera línea de un reel, el texto en pantalla, la voz de Camila o
  Adrián, la portada de un carrusel, un caption, la pregunta para comentarios o los
  hashtags de @ramostudio.mx, y también cuando David pregunte si un texto «suena a IA» o
  pida revisar un caption antes de publicar. No es para RamosMKT (esa marca usa contenido-rmkt).
---

# Ganchos y captions de RamoStudio

Esta skill junta tres cosas: fórmulas de gancho (adaptadas de `instagram-agent-skill`),
la lista «No AI Tells» (de `marketingskills`) pasada al español, y lo que de verdad funcionó
en @ramostudio.mx. Las dos fuentes son MIT; ver `LICENSES.md`.

## Antes de escribir

1. Lee `references/lo-que-funciono.md`. Ahí están los resultados reales de la cuenta y lo
   que David aprobó o rechazó. Pesa más que cualquier fórmula.
2. Revisa `contenido/plan-contenido.md` (archivos del proyecto) para no repetir ángulo,
   ejemplo ni invitación.
3. Si la idea es delgada, no la rellenes. Pregunta una sola vez: qué pasó, a quién, y qué
   costó o qué resolvió. Un buen gancho necesita una escena concreta y creíble.

## Gancho

El gancho decide los primeros 2 segundos. En la cuenta se pierde casi la mitad de la gente
en 0–2 s (estadísticas del reel «Llegaron siete»), así que va en el cuadro 0, sin intro.

1. Elige **3 fórmulas distintas** de `references/ganchos.md` que le queden a la idea (no tres
   versiones de la misma). Escribe para cada una la **línea hablada** y la **línea en
   pantalla** (6 palabras o menos, se lee antes de oírse).
2. Recomienda una y di por qué en una línea. Si David no ha acordado la idea, entrega solo
   los 3 ganchos y espera: él pidió no producir nada sin acordar la idea primero.
3. La fórmula que más ha funcionado aquí es la **escena con número**: una situación que la
   novia o la mamá reconoce, con un número que se lee sin sonido («Tenías 4 lugares. Llegaron 7»).
   Empieza por ahí y aléjate si la idea no da.

## Guion de voz (reels)

- Forma probada: escena vivida → problema → cómo lo resuelve la invitación (con capturas
  reales) → cierre que promete algo («Sígueme y te enseño a invitar sin sorpresas»).
- 20–30 s. Frases cortas que se puedan decir de corrido; nada que haya que ensayar.
- Una idea por reel. Si hay dos, son dos reels.
- No repetir secuelas con la misma fórmula: «Llegaron 7, parte 2» funcionó en IG pero no en
  TikTok y David pidió variar.
- Texto en pantalla aparte del guion, dentro de la zona segura (x 65–940, y 270–1250 en 1080x1920).
- Corre `python3 scripts/revisar.py guion.txt --guion`.

## Caption

Decide primero qué trabajo hace:

- **A, el reel ya enganchó:** la primera línea es una pregunta fácil de contestar
  («¿Los dejas pasar? Comenta SÍ o NO»). No compitas con el video.
- **B, el caption es el gancho** (carrusel o foto): la primera línea es el gancho, cortado en
  un punto que dé ganas de tocar «más».

Forma de la casa (mira los captions de `lo-que-funciono.md`):

```
Línea 1   gancho o pregunta. Lo que cabe antes de «… más» (~125 caracteres).
Cuerpo    2–4 párrafos cortos. Beneficio antes que función. Habla del problema de la novia.
          Escribe aquí, como frase normal, lo que la gente busca («invitación digital»,
          «lista de invitados», «XV años»): Instagram busca en el texto del caption.
Pedida    una principal (comentar, guardar o mandárselo a alguien) + «Sígueme» si es serie.
CTA fijo  ¿Quieres la tuya? Escríbeme por WhatsApp al 814 807 8309 o mándame DM.
Demo      Prueba el demo en ramostudio.com.mx/demo   (sin https://, no es clicable)
Hashtags  máximo 5, específicos, en su propia línea.
```

Instagram limitó los hashtags a 5 por post o reel desde diciembre de 2025
([Business Today](https://www.businesstoday.in/technology/news/story/no-more-hashtag-stuffing-instagram-limits-hashtag-usage-to-just-5-per-reel-and-post-507444-2025-12-19),
[Social Media Today](https://www.socialmediatoday.com/news/instagrams-implementing-new-limits-on-hashtag-use/808309/)).
Más de 5 ya no entra; `#viral`, `#fyp`, `#parati` no describen nada.

## Reglas que no se negocian

- Nunca inventes números, testimonios, clientes ni resultados. Un dato externo lleva fuente
  con link al final del `caption.txt`; si no la hay, no se usa. Ejemplos de familias y mesas
  se dicen como ejemplo.
- Sin precio en orgánico salvo que David lo pida. Sin ciudad ni estado en la pieza.
- No prometas «tiempo real» del panel.
- Nada de RamosMKT, `inv.ramosmkt.lat` ni su tono.
- Ortografía impecable: acentos y ¿? ¡! siempre.
- De tú, cálido, mexicano del norte sin forzar regionalismos. Humor sí (David lo pide), pero
  que salga de una situación real de boda o fiesta, no de un chiste genérico.
- Emojis: pocos, como puntuación (👇 al final de la pregunta está bien). Nunca como viñetas en
  serie ni como primer carácter.

## Que no suene a IA

Lee `references/no-suena-a-ia.md` antes de entregar. Lo más común:
«No es X, es Y», «Más que una invitación…», «¿El resultado? …», listas de «sin X, sin Y,
sin Z», rayas largas «—», y palabras de folleto (mágico, inolvidable, experiencia única,
descubre, al siguiente nivel). Corrige desde los hechos, no con sinónimos: un sinónimo
de una muletilla sigue siendo muletilla.

## Revisión antes de entregar

```bash
python3 .claude/skills/ganchos-captions-ramostudio/scripts/revisar.py contenido/<carpeta>/caption.txt \
  --buscar "invitación digital,lista de invitados"
```

Lee solo el bloque entre los dos primeros `---` del archivo. Arregla toda FALLA. Cada AVISO se
decide en voz alta (puede quedarse si tiene razón, por ejemplo «Sígueme para la parte 3» en una
serie). Los captions que funcionaron pasan con 0–1 aviso; úsalo como vara.

Entrega el caption listo para pegar y, debajo, un recibo corto:

```
CAPTION LISTO
trabajo:   A (el reel engancha) / B (el caption engancha)
visible:   lo que se lee antes de «… más»
pedida:    comenta SÍ o NO
hashtags:  4
revisar:   LISTO (0 fallas, 0 avisos)
```

Nada se publica desde aquí: David lo programa.
