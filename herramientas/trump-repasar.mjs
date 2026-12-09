// Repasa los cortes de trump.mjs oyéndolos palabra a palabra (09/12/2026).
//
//   node herramientas/trump.mjs && node herramientas/trump-repasar.mjs && node herramientas/trump.mjs
//
// whisper vuelve a escuchar cada corte (_trump/cortes/, con donde.json para
// saber de qué segundo sale) con el tiempo de cada palabra, y lo compara con
// lo que tenía que decir (trump-cortes.mjs):
//   - si antes de la primera palabra oye otra (la cola de la frase anterior:
//     «And it's not even close»), el principio pasa a esa primera palabra;
//   - si falta la primera palabra («are draining the swamp»), empieza 0,35 s antes;
//   - si después de la última oye otra («Made in America is back now»), el
//     final pasa a esa última palabra y la siguiente queda como tope;
//   - si falta la última, acaba 0,3 s después (y sin tope).
// Lo de delante solo se quita si no es parte de la frase (whisper a veces se
// come una palabra y la siguiente se le parece: «is governed by Americans»).
//   --de fuente1,fuente2   solo las frases de esas grabaciones (las ya
//                          repasadas a mano no se vuelven a tocar).
// Lo apunta en trump-tiempos.json; luego hay que volver a cortar con trump.mjs.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const T = path.join(aqui, "_trump"), cortes = path.join(T, "cortes");
const WHISPER = path.join(T, "programa/bin/Release/whisper-cli.exe"), MODELO = path.join(T, "modelo/ggml-base.en.bin");
const { CORTES } = await import(pathToFileURL(path.join(aqui, "trump-cortes.mjs")));
const rutaT = path.join(aqui, "trump-tiempos.json");
const tiempos = JSON.parse(fs.readFileSync(rutaT, "utf8"));
const donde = JSON.parse(fs.readFileSync(path.join(cortes, "donde.json"), "utf8"));
const rutaCache = path.join(T, "palabras.json");
const cache = fs.existsSync(rutaCache) ? JSON.parse(fs.readFileSync(rutaCache, "utf8")) : {};
const ANTES = 0.5;   // el silencio que lleva cada corte delante (trump.mjs)

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9']/g, "");
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const parecida = (x, y) => x === y || (x.length >= 3 && y.length >= 3 && (x.startsWith(y) || y.startsWith(x)))
  || (Math.min(x.length, y.length) >= 4 && lev(x, y) <= 1);

function palabras(wav) {
  const h = crypto.createHash("sha1").update(fs.readFileSync(wav)).digest("hex");
  if (!cache[h]) {
    const sal = wav.replace(/\.wav$/, "");
    spawnSync(WHISPER, ["-m", MODELO, "-f", wav, "-ml", "1", "-sow", "-oj", "-of", sal, "-t", "8", "-np"], { stdio: "ignore" });
    cache[h] = JSON.parse(fs.readFileSync(sal + ".json", "utf8")).transcription
      .map((t) => ({ w: norm(t.text), a: t.offsets.from / 1000, b: t.offsets.to / 1000 }))
      .filter((p) => p.w && !/^\[|^\(/.test(p.w));
    fs.writeFileSync(rutaCache, JSON.stringify(cache));
  }
  return cache[h];
}

let cambios = 0;
const i = process.argv.indexOf("--de"), soloDe = i > 0 ? process.argv[i + 1].split(",") : null;
for (const [archivo, { texto, desde }] of Object.entries(donde)) {
  if (!CORTES[texto] || !tiempos[texto]) continue;
  if (soloDe && !soloDe.includes(CORTES[texto][0])) continue;
  const esperadas = CORTES[texto][1].split(" ");
  const oidas = palabras(path.join(cortes, archivo));
  if (!oidas.length) { console.log(`${texto.padEnd(48)} (no oye nada)`); continue; }
  const abs = (t) => +(desde - ANTES + t).toFixed(2);
  const t = [...tiempos[texto]];
  const notas = [];
  // El principio.
  const k = oidas.findIndex((p) => parecida(p.w, esperadas[0]));
  if (k > 0 && k <= 3 && !oidas.slice(0, k).some((p) => esperadas.some((e) => parecida(p.w, e)))) { t[0] = abs(oidas[k].a) - 0.02; notas.push(`sobra «${oidas.slice(0, k).map((p) => p.w).join(" ")}» delante`); }
  else if (k < 0 && esperadas.length > 2 && oidas.slice(0, 2).some((p) => parecida(p.w, esperadas[1]) || parecida(p.w, esperadas[2]))) {
    t[0] = +(t[0] - 0.35).toFixed(2); notas.push(`falta «${esperadas[0]}»`);
  }
  // El final.
  const ultima = esperadas[esperadas.length - 1];
  let m = -1;
  for (let i = oidas.length - 1; i >= 0; i--) if (parecida(oidas[i].w, ultima)) { m = i; break; }
  if (m >= 0 && m < oidas.length - 1 && oidas.length - 1 - m <= 3) {
    t[1] = abs(oidas[m].b); t[2] = abs(oidas[m + 1].a);
    notas.push(`sobra «${oidas.slice(m + 1).map((p) => p.w).join(" ")}» detrás`);
  } else if (m < 0 && esperadas.length > 1 && parecida(oidas[oidas.length - 1].w, esperadas[esperadas.length - 2])) {
    t[1] = +(t[1] + 0.3).toFixed(2); t.length = 2; notas.push(`falta «${ultima}»`);
  }
  if (notas.length) {
    cambios++;
    tiempos[texto] = t.map((x) => +(+x).toFixed(2));
    console.log(`${texto.padEnd(48)} ${notas.join(", ")}`);
  }
}
fs.writeFileSync(rutaT, JSON.stringify(tiempos, null, 1) + "\n");
console.log(`${cambios} frases cambiadas`);
