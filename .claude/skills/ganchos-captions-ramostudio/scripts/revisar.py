#!/usr/bin/env python3
"""Revisa un caption o un guion de RamoStudio antes de entregarlo.

Adaptado al español de México a partir de ig-caption/caption.py e ig-human/detect.py de
Jakeschincariol/instagram-agent-skill (MIT) y de la lista «No AI Tells» de
coreyhaines31/marketingskills (MIT). Ver LICENSES.md.

Uso:
  python3 revisar.py caption.txt
  python3 revisar.py caption.txt --buscar "invitación digital,lista de invitados"
  python3 revisar.py guion.txt --guion          # voz en off: sin hashtags ni CTA fijo
  echo "texto" | python3 revisar.py -

Si el archivo trae la estructura de nuestras carpetas (encabezado, ---, caption, ---, notas),
revisa solo el bloque entre los dos primeros «---».

Resultado: LISTO (sin FALLA), REVISAR (solo avisos) o NO LISTO (hay FALLA).
"""
import argparse
import re
import sys
import unicodedata

VISIBLE = 125  # caracteres antes del «... más» en el feed

INVISIBLES = re.compile(
    "[​‌‍⁠﻿­᠎؜‎‏⁣\U000e0000-\U000e007f]"
)
ESPACIOS_RAROS = re.compile("[      ]")

# Muletillas que delatan texto de plantilla o de IA en español. (patrón, sugerencia)
MULETILLAS = [
    (r"\ben el mundo (actual|de hoy)\b", "bórralo y entra directo al problema"),
    (r"\bhoy en d[ií]a\b", "bórralo"),
    (r"\bdescubre\b", "di qué va a ver o hacer"),
    (r"\bsum[eé]rgete\b", "bórralo"),
    (r"\beleva(r)? (tu|tus|la|el)\b", "di el cambio concreto"),
    (r"\bal siguiente nivel\b", "di el cambio concreto"),
    (r"\bsin (lugar a )?duda(s)?\b", "bórralo"),
    (r"\bexperiencia [uú]nica\b", "di qué pasa de verdad"),
    (r"\binolvidable\b", "cámbialo por lo que se ve o se siente"),
    (r"\bm[aá]gic[oa]\b|\bmagia\b", "cámbialo por lo que se ve"),
    (r"\bmomento (tan )?especial\b", "nombra el momento: la entrada, el brindis, la lista"),
    (r"\bel d[ií]a m[aá]s (especial|importante) de tu vida\b", "cliché de boda: bórralo"),
    (r"\bdile adi[oó]s\b|\bdi adi[oó]s\b", "di lo que sí pasa"),
    (r"\bol?v[ií]date de\b", "di lo que sí pasa"),
    (r"\brevoluciona\b|\btransforma\b", "verbo inflado: di el resultado"),
    (r"\ben un solo lugar\b", "di qué lugar y qué ves ahí"),
    (r"\bf[aá]cil y r[aá]pido\b|\br[aá]pido y f[aá]cil\b", "muéstralo con un ejemplo"),
    (r"\bperfect[oa] para\b", "di para quién y por qué"),
    (r"\bimagina\b", "pon la escena directo, sin «imagina»"),
    (r"\baqu[ií] te va\b|\bspoiler\b", "bórralo y dilo"),
    (r"\bel secreto\b", "di el dato"),
    (r"\bgame ?changer\b|\bnext level\b", "anglicismo de plantilla"),
    (r"\bsigue para m[aá]s\b|\bs[ií]gueme para m[aá]s\b", "promete algo concreto: «Sígueme para la parte 2»"),
    (r"\bdale like\b|\betiqueta a\b|\bdoble tap\b", "carnada genérica"),
    (r"\bno te lo pierdas\b|\bcorre\b.{0,10}\bno camines\b", "urgencia falsa"),
    (r"\bsoluci[oó]n (integral|completa|perfecta)\b", "lenguaje de folleto"),
    (r"\bde ensue[nñ]o\b|\bde cuento\b", "cliché de boda"),
]

ESTRUCTURAS = [
    (r"\bno es (solo |sólo |s[oó]lamente )?[^.,;!?\n]{1,40}[,;] ?es\b", "«No es X, es Y»: di Y directo, con su razón"),
    (r"\bno (solo|sólo) [^.!?\n]{1,40}\bsino( tambi[eé]n)?\b", "«No solo X sino Y»: di las dos cosas en orden"),
    (r"\bm[aá]s que (un|una) [^.!?\n]{1,30}[,;]? (es|una|un)\b", "«Más que una invitación, es…»: cliché de IA"),
    (r"¿(y )?(el|la|lo) (resultado|truco|secreto|problema|clave|diferencia|mejor( parte)?|soluci[oó]n|verdad|motivo)\?", "Pregunta que se contesta sola («¿El resultado? …»): dilo directo"),
    (r"(^|[.!?]\s)(sin [^,.!?\n]{2,25}, ){2,}sin\b", "Lista de «sin X, sin Y, sin Z»: di lo que sí pasa"),
    (r"(^|[.!?]\s)(no [^,.!?\n]{2,25}, ){2,}no\b", "Lista de «no X, no Y, no Z»: di lo que sí pasa"),
]

# Palabras que siempre llevan acento (sin ambigüedad) y salen mal al teclear rápido.
SIN_ACENTO = {
    "invitacion": "invitación", "invitaciones": None, "confirmacion": "confirmación",
    "ubicacion": "ubicación", "aqui": "aquí", "tambien": "también", "facil": "fácil",
    "rapido": "rápido", "musica": "música", "numero": "número", "telefono": "teléfono",
    "despues": "después", "dias": "días", "ultimo": "último", "ultima": "última",
    "pagina": "página", "anos": "años (¡ojo!)", "xv anos": "XV años", "organizacion": "organización",
    "informacion": "información", "proximo": "próximo", "proxima": "próxima", "envialo": "envíalo",
    "mandaselo": "mándaselo", "guardalo": "guárdalo", "comparteselo": "compártelo", "escribeme": "escríbeme",
    "sigueme": "sígueme", "mandame": "mándame", "quien": None, "cuantos": None,
}

CIUDADES = r"\b(reynosa|monterrey|matamoros|r[ií]o bravo|tampico|mante|san nicol[aá]s|tamaulipas|nuevo le[oó]n|saltillo|guadalupe|apodaca)\b"

PEDIDAS = [
    (r"\bcomenta\b", "comentar"),
    (r"\bgu[aá]rd(a|alo|ala)\b", "guardar"),
    (r"\bm[aá]nd(a|ale|ase)l[oa]s?\b|\bcomp[aá]rt(e|elo|ela)\b|\benv[ií]a(lo|selo)\b", "compartir"),
    (r"\bs[ií]gueme\b|\bs[ií]guenos\b", "seguir"),
]

EMOJI = re.compile(
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F000-\U0001F2FF\U0001F900-\U0001F9FF]"
)


def bloque_caption(texto: str) -> str:
    partes = re.split(r"\n-{3,}\s*\n", "\n" + texto + "\n")
    if len(partes) >= 3:
        return partes[1].strip()
    return texto.strip()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("archivo")
    ap.add_argument("--buscar", default="", help="frases que la gente busca, separadas por coma")
    ap.add_argument("--guion", action="store_true", help="es voz en off, no caption")
    a = ap.parse_args()

    crudo = sys.stdin.read() if a.archivo == "-" else open(a.archivo, encoding="utf-8").read()
    t = bloque_caption(crudo)
    bajo = t.lower()
    fallas, avisos = [], []

    # 1. Huella de máquina
    n_inv = len(INVISIBLES.findall(t))
    if n_inv:
        fallas.append(f"{n_inv} caracteres invisibles (bórralos: ningún teclado los escribe)")
    if ESPACIOS_RAROS.search(t):
        avisos.append("Espacios raros (no separables o finos): cámbialos por espacios normales")
    n_raya = t.count("—") + t.count("–")
    if n_raya:
        fallas.append(f"{n_raya} raya(s) larga(s) «—/–»: en captions y guiones usa coma, punto o dos puntos")
    for ch in t:
        if unicodedata.category(ch) == "Cf" and not INVISIBLES.match(ch) and ch != "‍":
            fallas.append(f"Carácter de formato invisible U+{ord(ch):04X}")
            break

    # 2. Muletillas y estructuras de IA
    for pat, sug in MULETILLAS:
        for m in re.finditer(pat, bajo):
            avisos.append(f"Muletilla «{t[m.start():m.end()]}»: {sug}")
    for pat, sug in ESTRUCTURAS:
        for m in re.finditer(pat, bajo):
            frag = t[m.start():m.end()].strip()
            fallas.append(f"{sug}\n        → «{frag[:70]}»")

    # 3. Ortografía de marca
    if t.count("?") > t.count("¿"):
        fallas.append(f"Falta «¿»: {t.count('?')} cierres y {t.count('¿')} aperturas")
    if t.count("!") > t.count("¡"):
        fallas.append(f"Falta «¡»: {t.count('!')} cierres y {t.count('¡')} aperturas")
    for palabra, bien in SIN_ACENTO.items():
        if bien and re.search(r"\b" + palabra + r"\b", bajo):
            fallas.append(f"Acento: «{palabra}» → «{bien}»")

    # 4. Reglas de RamoStudio
    if re.search(r"ramosmkt|inv\.ramosmkt\.lat", bajo):
        fallas.append("Aparece RamosMKT o inv.ramosmkt.lat: es otra marca, quítalo")
    if re.search(r"\btiempo real\b", bajo):
        avisos.append("«tiempo real»: no prometerlo del panel (ver web-ramostudio)")
    if "$" in t:
        avisos.append("Hay un precio: en orgánico va sin precio salvo que David lo pida")
    if re.search(CIUDADES, bajo):
        avisos.append("Se menciona una ciudad o estado: en piezas no se nombra la ciudad (excluye a novias de otros lados)")
    if re.search(r"\d+\s?%|\bestudio\b|\bencuesta\b|\bseg[uú]n\b", bajo) and "fuente" not in crudo.lower():
        avisos.append("Parece haber un dato o estadística: pon la fuente con link al final del archivo o quítalo")

    if not a.guion:
        # 5. Forma del caption
        if len(t) > 2200:
            fallas.append(f"{len(t)} caracteres: el máximo de Instagram es 2,200")
        primera = t[:VISIBLE]
        if t[:1] == "#" or EMOJI.match(t[:2] or " "):
            fallas.append("Empieza con hashtag o emoji: la primera línea es el gancho o la pregunta")
        if re.match(r"\s*(hola|hey|holi|buen(os|as) (d[ií]as|tardes|noches))\b", bajo):
            fallas.append("Empieza con saludo: entra directo")
        hashtags = re.findall(r"#\w+", t)
        if len(hashtags) > 5:
            fallas.append(f"{len(hashtags)} hashtags: Instagram ya solo acepta 5 por post o reel (dic 2025)")
        for h in hashtags:
            if h.lower() in ("#viral", "#fyp", "#parati", "#explore", "#explorepage", "#foryou", "#tendencia"):
                avisos.append(f"{h} no describe nada: quítalo")
        if not re.search(r"814\s?807\s?8309|\bdm\b|mensaje directo", bajo):
            avisos.append("Falta el CTA fijo: «Escríbeme por WhatsApp al 814 807 8309 o por DM»")
        if re.search(r"https?://", bajo):
            avisos.append("Link con https:// en el caption: no es clicable; deja solo ramostudio.com.mx/… o mándalo a la bio")
        pedidas = sorted({nombre for pat, nombre in PEDIDAS if re.search(pat, bajo)})
        if len(pedidas) > 2:
            avisos.append(f"{len(pedidas)} pedidas ({', '.join(pedidas)}) además de «Escríbeme»: decide cuál es la principal")
        n_emoji = len(EMOJI.findall(t))
        if t and n_emoji * 100 / len(t) > 4:
            avisos.append(f"{n_emoji} emojis en {len(t)} caracteres: se ve a plantilla")
        for frase in [f.strip() for f in a.buscar.split(",") if f.strip()]:
            if frase.lower() not in bajo:
                avisos.append(f"No aparece «{frase}» escrito en el texto (IG busca en el caption, no en hashtags)")
    else:
        hashtags = []
        largas = [o for o in re.split(r"(?<=[.!?…])\s+", t) if len(o.split()) > 18]
        for o in largas:
            avisos.append(f"Frase de {len(o.split())} palabras: en voz se oye leída. Pártela → «{o[:60]}…»")

    # Salida
    print("=" * 64)
    if not a.guion:
        print("LO QUE SE VE ANTES DE «… más» (125 caracteres):")
        print("  " + t[:VISIBLE].replace("\n", " / "))
        print("=" * 64)
    for f in fallas:
        print("FALLA  " + f)
    for w in avisos:
        print("AVISO  " + w)
    if not fallas and not avisos:
        print("Sin observaciones.")
    estado = "NO LISTO" if fallas else ("REVISAR" if avisos else "LISTO")
    print("-" * 64)
    extra = "" if a.guion else f" · {len(t)} caracteres · {len(hashtags)} hashtags"
    print(f"{estado}: {len(fallas)} fallas, {len(avisos)} avisos{extra}")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
