# Que no suene a IA (en español)

Base: «No AI Tells» de `coreyhaines31/marketingskills` (copywriting y copy-editing, MIT) y el
humanizador `ig-human` de `instagram-agent-skill` (MIT), pasados al español de México y a
captions de invitaciones. `scripts/revisar.py` detecta casi todo esto; lo demás es criterio.

Por qué importa: un caption es corto y un guion se dice en voz alta. Una sola frase de
folleto pesa mucho en 600 caracteres, y la novia que la detecta deja de creerle al resto.

## Nunca

1. **Revelación por contraste.** «No es solo una invitación, es una experiencia.» «No porque
   X, sino porque Y.» → Di lo segundo directo y con su razón: «Cada familia ve cuántos lugares tiene.»
2. **Listas de negación.** «Sin papel, sin estrés, sin filas.» → Di lo que sí pasa. Una sola
   ausencia real, cerca del CTA, está bien.
3. **Pregunta que se contesta sola.** «¿El resultado? Invitados felices.» «Lo mejor: …» → Dilo.
   Una pregunta de la novia («¿Los dejas pasar?») sí sirve: es para que conteste ella.
4. **Remates de frase pegados con comas.** «…ves quién va, sin llamadas, sin listas, sin
   perseguir a nadie.» → Termina la frase en lo importante.
5. **Arranques y frases de plantilla.** «En el mundo de hoy», «Hoy en día», «Descubre»,
   «Sumérgete», «Lleva tu boda al siguiente nivel», «Dile adiós a», «Olvídate de»,
   «Imagina…», «Más que una invitación…».
6. **Raya larga «—»** en captions, portadas, guiones y anuncios. Usa coma, punto o dos puntos.
7. **Caracteres invisibles** pegados al copiar (espacios de ancho cero, etc.). `revisar.py` los encuentra.

## Clichés de boda (cámbialos por lo que se ve)

mágico, magia, inolvidable, de ensueño, de cuento, el día más especial de tu vida,
experiencia única, momento especial, detalle que enamora, elegancia y estilo.
→ Nombra la cosa: el sobre que se abre con el sello, la tía que confirma con un toque,
el «4 de 4» en la pantalla.

## Con medida

- Máximo una frase suelta (fragmento) y una lista de tres por pieza.
- Palabras infladas (perfecta, increíble, revoluciona, transforma, solución integral):
  cámbialas por el hecho que querían decir.
- Prueba del cambio: si la frase le sirve igual a otra marca de invitaciones, reescríbela.
  Si falta el dato para diferenciarla, márcalo `[FALTA: dato]` y pregúntale a David; no lo inventes.

## Señales de voz humana (lo que sí hacer)

- Largo de frase disparejo: una corta. Otra un poco más larga que explica el porqué.
- Concreto: nombres de ejemplo («Familia López»), números («4 de 4»), escenas («el grupo de la familia»).
- De tú, como se habla en una nota de voz, sin forzar regionalismos.
- Leerlo en voz alta: si te trabas, se reescribe.

## Cómo corregir

Corrige desde los hechos, no con sinónimos: cambiar «mágico» por «encantador» crea otra
muletilla. Pregunta qué pasa de verdad en pantalla o en la fiesta y escribe eso.

Después de quitar muletillas el texto puede quedar plano. Para reescribir completo, piensa
quién escribe: David, que hace las invitaciones él mismo, habla con novias por WhatsApp
todos los días y sabe qué les preocupa. ¿Qué diría él en una nota de voz?
