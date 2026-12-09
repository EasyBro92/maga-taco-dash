// Monta el tráiler de 15 segundos (09/12/2026):  node herramientas/trailer/montar.mjs
//
// Antes hay que grabar las tomas (grabar.mjs). Esto saca de www/voces las
// frases de Trump que van encima (cada frase es un MP3 suelto dentro del
// grande; trump.json dice dónde) y le pasa el plan a Blender (montar.py), que
// lo pega todo y deja promo/trailer-15s.mp4.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ORDEN } from "./grabar.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "../..");
const TOMAS = path.join(aqui, "_tomas");
const BLENDER = process.env.BLENDER || "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe";

// Cuándo empieza cada toma (en segundos).
const empieza = {};
let t = 0;
for (const [n, d] of ORDEN) { empieza[n] = t; t += d; }

// Las frases de Trump encima: [frase, toma, segundos desde que empieza la toma, volumen].
const VOCES = [
  ["AMERICA IS BACK!", "salida", 0.5, 1.0],
  ["THE BEST IS YET TO COME!", "mapa_rojo", 0.9, 1.0],
];
const indice = JSON.parse(fs.readFileSync(path.join(raiz, "www/voces/trump.json"), "utf8"));
const voces = VOCES.map(([frase, toma, s, vol], i) => {
  const [archivo, desde, n] = indice[frase];
  const mp3 = fs.readFileSync(path.join(raiz, "www/voces", archivo)).subarray(desde, desde + n);
  const sale = path.join(TOMAS, `voz${i}.mp3`);
  fs.writeFileSync(sale, mp3);
  return [sale, empieza[toma] + s, vol];
});

fs.mkdirSync(path.join(raiz, "promo"), { recursive: true });
const destino = path.join(raiz, "promo/trailer-15s.mp4");
const plan = { tomas: TOMAS, destino, fps: 30, orden: ORDEN, voces, volTomas: 0.9, volMusica: 0.55 };
const rutaPlan = path.join(TOMAS, "montaje.json");
fs.writeFileSync(rutaPlan, JSON.stringify(plan, null, 1));
const r = spawnSync(BLENDER, ["-b", "--factory-startup", "-P", path.join(aqui, "montar.py"), "--", rutaPlan], { encoding: "utf8" });
const hecho = (r.stdout || "").split("\n").find((l) => l.startsWith("HECHO"));
if (!hecho) { console.log((r.stdout || "").slice(-2000), (r.stderr || "").slice(-2000)); process.exit(1); }
console.log(hecho, (fs.statSync(destino).size / 1e6).toFixed(1) + " MB");
