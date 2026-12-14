#!/usr/bin/env node
// Instala componentes de remocn en un proyecto de Remotion sin pasar por remocn.dev
// ni ui.shadcn.com (bloqueados desde la nube). Lee el registro desde GitHub
// (raw.githubusercontent.com), con el commit fijo, resuelve sus dependencias
// @remocn/* y escribe los archivos en <carpeta del alias @/>/<target>.
//
// Uso:
//   node instalar.mjs <proyecto-remotion> <componente> [<componente> ...]
//   node instalar.mjs contenido/reel10/remotion hook-punch page-turn
//
// Opciones:
//   --alias <carpeta>   carpeta a la que apunta "@/" (por defecto: src)
//   --commit <sha>      commit de Remocn/remocn (por defecto: el fijado abajo)
//   --sobrescribir      reemplaza archivos que ya existan (por defecto los deja)
//
// Al final imprime el `npm i` con los paquetes que piden los componentes.

import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";

const COMMIT_FIJO = "dcb684f238c6217c7e6e6e96195d1b25def9a998";

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  if (i === -1) return def;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (name) => {
  const i = args.indexOf(name);
  if (i === -1) return false;
  args.splice(i, 1);
  return true;
};

const alias = opt("--alias", "src");
const commit = opt("--commit", COMMIT_FIJO);
const sobrescribir = flag("--sobrescribir");
const [proyecto, ...nombres] = args;

if (!proyecto || nombres.length === 0) {
  console.error("Uso: node instalar.mjs <proyecto-remotion> <componente> [...] [--alias src]");
  process.exit(1);
}

const base = `https://raw.githubusercontent.com/Remocn/remocn/${commit}/registry-artifacts`;
const vistos = new Set();
const paquetes = new Set();
const escritos = [];
const saltados = [];

const limpiar = (n) => n.replace(/^@remocn\//, "").replace(/\.json$/, "");

async function traer(nombre) {
  const url = `${base}/${nombre}.json`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No existe "${nombre}" en remocn (${r.status}): ${url}`);
  return r.json();
}

async function instalar(nombre) {
  nombre = limpiar(nombre);
  if (vistos.has(nombre)) return;
  vistos.add(nombre);
  const item = await traer(nombre);
  for (const dep of item.registryDependencies ?? []) {
    if (!dep.startsWith("@remocn/")) {
      console.warn(`Aviso: ${nombre} pide ${dep}, que no es de remocn; instálalo aparte.`);
      continue;
    }
    await instalar(dep);
  }
  for (const p of item.dependencies ?? []) paquetes.add(p);
  for (const f of item.files ?? []) {
    if (typeof f.content !== "string") continue;
    const destino = path.join(proyecto, alias, f.target ?? f.path);
    let existe = false;
    try {
      await access(destino);
      existe = true;
    } catch {}
    if (existe && !sobrescribir) {
      saltados.push(destino);
      continue;
    }
    await mkdir(path.dirname(destino), { recursive: true });
    await writeFile(destino, f.content);
    escritos.push(destino);
  }
}

for (const n of nombres) await instalar(n);

console.log(`Componentes resueltos (${vistos.size}): ${[...vistos].join(", ")}`);
console.log(`Archivos escritos: ${escritos.length}`);
if (saltados.length) console.log(`Ya existían (sin tocar, usa --sobrescribir): ${saltados.length}`);
if (paquetes.size) console.log(`\nInstala sus paquetes:\n  cd ${proyecto} && npm i ${[...paquetes].join(" ")}`);
console.log(`\nRevisa que tsconfig.json tenga "paths": { "@/*": ["./${alias}/*"] }.`);
