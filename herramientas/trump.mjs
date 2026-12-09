// Las frases del presidente con su voz de verdad (31/10/2026).
//
//   node herramientas/trump.mjs
//
// Isidro pidió su voz de verdad. Se cortan de grabaciones de dominio público
// de Wikimedia Commons (vídeos de Voice of America y de la Casa Blanca, obras
// del gobierno de EE. UU.), bajadas con su permiso a herramientas/_trump/
// (fuera de git):
//   fake_news_rusia     «Trump Calls Russia 'Fake News'» (VOA, 16/02/2017)
//   fake_news_cpac      «Trump on 'fake news' and information leaks» (VOA, CPAC 2017)
//   very_sad_manafort   «Trump 'very sad' about Manafort conviction» (VOA, 21/08/2018)
//   tremendous_trade    «We signed a tremendous trade deal» (la Casa Blanca, 2025)
//   investidura_2017    discurso de investidura, 20/01/2017 (copia MP3 de Commons)
//   cien_dias           «President Trump's First 100 Days» (VOA, 2017)
//   cena_estado         «President Trump and the President of China Deliver Remarks
//                       at a State Dinner» (la Casa Blanca, 2026; versión de 240p, 03/11/2026)
//   y desde el 04/12/2026 (la lista entera, con sus fechas, en trump-cortes.mjs):
//   sotu_2020, made_in_america, edad_dorada, liberacion_*, congreso_2025.
// Los pasos:
//   1. Blender las pasa a WAV (herramientas/a_wav.py): a _trump/wav16 para
//      whisper y a _trump/wav44 para cortar (hasta el 04/12/2026, wav22).
//   2. whisper.cpp dice en qué momento va cada palabra (_trump/texto/*.json).
//   3. trump-afinar.mjs afina el principio y el final de cada frase
//      (herramientas/trump-tiempos.json, repasado luego a mano).
//   4. Este: corta, iguala el volumen, junta todo en www/voces/trump.<huella>.mp3
//      con su índice www/voces/trump.json (audio.js lo junta con indice.json) y
//      vuelve a pasar whisper por cada corte para comprobar que se entiende.
//   5. (09/12) trump-repasar.mjs vuelve a oír cada corte palabra a palabra y
//      quita lo que sobra delante o detrás (o añade lo que falta); se repite
//      4 y 5 hasta que no cambie nada. Lo que no se arregla así, a mano.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "..");
const T = path.join(aqui, "_trump");
const zr = path.resolve(raiz, "../z-resistance/herramientas/voces");
const { igualar, aMp3, silencio, juntar, afinar, filtrar } = await import(pathToFileURL(path.join(zr, "sonido.mjs")));
const { CORTES, guardarWav } = await import(pathToFileURL(path.join(aqui, "trump-cortes.mjs")));

// Que no falte ninguna de las que usa el juego. (Node lee los .js del juego
// como CommonJS: se copia como .mjs para importarlo.)
const copia = path.join(T, "frases.mjs");
fs.copyFileSync(path.join(raiz, "www/src/frases.js"), copia);
const { TRUMP } = await import(pathToFileURL(copia));
for (const t of Object.keys(TRUMP)) if (!CORTES[t]) throw new Error("Sin corte: " + t);
// Los tiempos de cada frase: los saca trump-afinar.mjs y luego se repasaron a
// mano oyendo cada corte con whisper (ver la salida «oye:»). Están en git.
const tiempos = JSON.parse(fs.readFileSync(path.join(aqui, "trump-tiempos.json"), "utf8"));
// Ajustes a mano (en segundos) donde whisper no afina solo: [principio, final].
const AJUSTES = fs.existsSync(path.join(T, "ajustes.json")) ? JSON.parse(fs.readFileSync(path.join(T, "ajustes.json"), "utf8")) : {};

// 04/12/2026: Isidro, «mejor grabadas, que no acaben cortadas». Antes se
// cortaba a 22 kHz, se quitaba todo lo que no llegaba al 6 % del pico y solo
// quedaban 0,05 s de cola con un fundido de 15 ms: las eses y el final de la
// voz se perdían. Ahora se corta del original a 44,1 kHz (_trump/wav44) y el
// final se busca de verdad: desde donde whisper dice que acaba la última
// palabra se sigue hasta que la voz se apaga (80 ms seguidos por debajo del
// 3 % del pico), sin pasar de la palabra siguiente (el tercer número de
// trump-tiempos.json) ni de 0,6 s; luego 0,1 s de aire y un fundido de 80 ms.
// Si no se apaga antes (aplausos, o la siguiente palabra va pegada), se corta
// en el punto más bajo de ese tramo. Un filtro quita el retumbar de la sala.
const HZ = 44100;
// Solo el trozo [a, b] s de un WAV de 16 bits (las grabaciones largas pesan cientos de MB).
function trozoWav(ruta, a, b) {
  const fd = fs.openSync(ruta, "r");
  const cab = Buffer.alloc(4096);
  fs.readSync(fd, cab, 0, 4096, 0);
  let p = 12, datos = -1, hz = 0, canales = 1;
  while (p < 4088) {
    const id = cab.toString("ascii", p, p + 4), n = cab.readUInt32LE(p + 4);
    if (id === "fmt ") { canales = cab.readUInt16LE(p + 10); hz = cab.readUInt32LE(p + 12); }
    if (id === "data") { datos = p + 8; break; }
    p += 8 + n + (n & 1);
  }
  if (datos < 0 || hz !== HZ) throw new Error(`WAV raro (${hz} Hz): ${ruta}`);
  const i0 = Math.max(0, Math.floor(a * hz)), i1 = Math.ceil(b * hz);
  const buf = Buffer.alloc((i1 - i0) * 2 * canales);
  const leidos = fs.readSync(fd, buf, 0, buf.length, datos + i0 * 2 * canales);
  fs.closeSync(fd);
  const n = Math.floor(leidos / 2 / canales), d = new Float32Array(n);
  for (let i = 0; i < n; i++) d[i] = buf.readInt16LE(i * 2 * canales) / 32768;
  return { d, ini: i0 / hz };
}
function cortar(fuente, a, b, sig) {
  const { d, ini } = trozoWav(path.join(T, "wav44", fuente + ".wav"), Math.max(0, a - 0.3), b + 0.9);
  const s = (t) => Math.max(0, Math.min(d.length - 1, Math.round((t - ini) * HZ)));   // segundo → muestra del trozo
  const v = Math.round(0.01 * HZ), paso = 220;                                        // ventanas de 10 ms, de medio en medio (en muestras enteras: con decimales salía NaN)
  const fuerza = (i) => { let q = 0; for (let k = i; k < i + v && k < d.length; k++) q += d[k] * d[k]; return Math.sqrt(q / v); };
  let pico = 0;
  for (let i = s(a); i < s(b); i += v) pico = Math.max(pico, fuerza(i));
  // «Callado» según cada grabación: por debajo del 5 % del pico o cerca del
  // ruido de fondo de esa sala (el público, el aire acondicionado...).
  const todas = [];
  for (let i = 0; i + v < d.length; i += v) todas.push(fuerza(i));
  todas.sort((x, y) => x - y);
  const callado = Math.max(pico * 0.05, todas[Math.floor(todas.length * 0.15)] * 1.8);
  // El principio: el último momento callado justo antes de la primera palabra;
  // si va pegada a la de antes, el punto más bajo entre las dos.
  let i0 = -1;
  for (let i = s(a + 0.02); i >= s(a - 0.12); i -= paso) if (fuerza(i) < callado) { i0 = i; break; }
  if (i0 < 0) { let menos = Infinity; for (let i = s(a - 0.12); i <= s(a + 0.02); i += paso) { const f = fuerza(i); if (f < menos) { menos = f; i0 = i; } } }
  i0 = Math.max(0, i0 - Math.round(0.02 * HZ));
  // El final: 70 ms seguidos callado, sin pasar de la palabra siguiente.
  const tope = Math.min(s(b + 0.6), sig ? s(sig - 0.02) : Infinity);
  let i1 = s(b - 0.03), seguido = 0, apagada = false;
  for (; i1 < tope; i1 += paso) {
    if (fuerza(i1) < callado) { seguido += paso; if (seguido >= 0.07 * HZ) { apagada = true; break; } } else seguido = 0;
  }
  if (apagada) i1 = i1 - seguido + Math.round(0.1 * HZ);
  else {
    let menos = Infinity, m = tope;
    for (let i = s(b - 0.03); i <= Math.min(tope, s(b + 0.3)); i += paso) { const f = fuerza(i); if (f < menos) { menos = f; m = i; } }
    i1 = m + Math.round(0.01 * HZ);
  }
  i1 = Math.min(d.length, i1);
  const t = Float32Array.from(filtrar(d.slice(i0, i1), HZ, "paso-alto", 70));
  const fe = Math.round(0.015 * HZ), fsal = Math.min(Math.round((apagada ? 0.08 : 0.05) * HZ), t.length >> 2);
  for (let k = 0; k < fe; k++) t[k] *= 0.5 - 0.5 * Math.cos((Math.PI * k) / fe);
  for (let k = 0; k < fsal; k++) t[t.length - 1 - k] *= 0.5 - 0.5 * Math.cos((Math.PI * k) / fsal);
  return { audio: igualar(t, 0.16), apagada, desde: ini + i0 / HZ, hasta: ini + i1 / HZ };
}

const cortes = path.join(T, "cortes");
fs.mkdirSync(cortes, { recursive: true });
for (const v of fs.readdirSync(cortes)) fs.rmSync(path.join(cortes, v));
// Lo que oyó whisper de cada corte (si se vuelve a montar sin cambiarlo, no se repite).
const rutaOidas = path.join(T, "oidas.json"), oidas = fs.existsSync(rutaOidas) ? JSON.parse(fs.readFileSync(rutaOidas, "utf8")) : {};
const WHISPER = path.join(T, "programa/bin/Release/whisper-cli.exe"), MODELO = path.join(T, "modelo/ggml-base.en.bin");
const trozos = [], sitio = {}, donde = {};
let p = 0;
for (const [texto, [fuente]] of Object.entries(CORTES)) {
  if (!tiempos[texto]) throw new Error("Sin tiempos (falta trump-afinar.mjs): " + texto);
  const [da, db] = AJUSTES[texto] || [0, 0];
  const a = tiempos[texto][0] + da, b = tiempos[texto][1] + db, sig = tiempos[texto][2];
  const c = cortar(fuente, a, b, sig);
  // (silencio de sobra al final: cada frase es un MP3 suelto y así no se come el final)
  const d = juntar([silencio(HZ, 0.05), c.audio, silencio(HZ, 0.15)]);
  const mp3 = aMp3(d, HZ, 80);
  trozos.push(mp3);
  sitio[texto] = [p, mp3.length];
  p += mp3.length;
  // Comprobar: lo que entiende whisper de este corte (con medio segundo de silencio a cada lado:
  // si la voz empieza enseguida, whisper se come las primeras palabras aunque estén).
  const wav = path.join(cortes, texto.replace(/[^A-Z]+/g, "_").replace(/^_|_$/g, "") + ".wav");
  guardarWav(wav, afinar(juntar([silencio(HZ, 0.5), c.audio, silencio(HZ, 0.5)]), HZ, 16000), 16000);
  const huellaCorte = crypto.createHash("sha1").update(fs.readFileSync(wav)).digest("hex");
  const oye = (oidas[huellaCorte] ??= spawnSync(WHISPER, ["-m", MODELO, "-f", wav, "-nt", "-np", "-t", "4"], { encoding: "utf8" }).stdout.replace(/\s+/g, " ").trim());
  fs.writeFileSync(rutaOidas, JSON.stringify(oidas));
  // (para trump-repasar.mjs: de dónde sale cada corte; delante lleva 0,5 s de silencio)
  donde[path.basename(wav)] = { texto, desde: +c.desde.toFixed(3), hasta: +c.hasta.toFixed(3) };
  fs.writeFileSync(path.join(cortes, "donde.json"), JSON.stringify(donde, null, 1));
  // (~: no se apagaba antes de la palabra siguiente; cortada en el punto más bajo)
  console.log(`${texto.padEnd(48)} ${(d.length / HZ).toFixed(2)} s${c.apagada ? "  " : " ~"} oye: ${oye}`);
}
const todo = Buffer.concat(trozos);
const destino = path.join(raiz, "www/voces");
const archivo = `trump.${crypto.createHash("sha1").update(todo).digest("hex").slice(0, 8)}.mp3`;
for (const f of fs.readdirSync(destino)) if (/^trump\..*\.mp3$/.test(f)) fs.rmSync(path.join(destino, f));
fs.writeFileSync(path.join(destino, archivo), todo);
const indice = {};
for (const [texto, [desde, n]] of Object.entries(sitio)) indice[texto] = [archivo, desde, n];
fs.writeFileSync(path.join(destino, "trump.json"), JSON.stringify(indice) + "\n");
console.log(`${Object.keys(indice).length} frases, ${(todo.length / 1024).toFixed(0)} KB en www/voces/${archivo}`);
