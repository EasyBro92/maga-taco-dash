// La voz del narrador del tráiler (04/12/2026), con ElevenLabs (Brian, voz de
// serie: grave y de anuncio). Cada frase se pide una vez y se guarda en
// herramientas/_voces/eleven/: volver a montar el tráiler no gasta letras.
//
//   node herramientas/trailer/narrar.mjs            pide las que falten
//   node herramientas/trailer/narrar.mjs --cuenta   solo dice cuántas letras gastaría
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { claveEleven, decirEleven, VOCES_ELEVEN, MODELO_ELEVEN } from "../eleven.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.resolve(aqui, "../_voces/eleven");

// Lo que dice, toma a toma (el texto de pantalla va en montar.mjs).
export const NARRACION = {
  salida: "Le llaman Taco: «Trump siempre se raja».",
  mapa_azul: "Su respuesta: ganar los cincuenta estados.",
  tacos: "Corre por calles de verdad. Cada taco es un voto.",
  dragon: "Vence a sus escándalos...",
  mapa_rojo: "...y pinta el mapa de rojo.",
  final: "MAGA Taco Dash. ¡Juega gratis!",
};

const dice = (texto) => texto.replace(/[«»]/g, "");
export const wavNarracion = (toma) =>
  path.join(CACHE, "narrador-" + crypto.createHash("sha1").update([VOCES_ELEVEN.brian, MODELO_ELEVEN, dice(NARRACION[toma])].join("|")).digest("hex").slice(0, 14) + ".wav");

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const faltan = Object.keys(NARRACION).filter((t) => !fs.existsSync(wavNarracion(t)));
  const letras = faltan.reduce((n, t) => n + dice(NARRACION[t]).length, 0);
  console.log(`narrador: ${Object.keys(NARRACION).length} frases, faltan ${faltan.length} (${letras} letras)`);
  if (!process.argv.includes("--cuenta")) {
    const clave = claveEleven();
    if (!clave && faltan.length) throw new Error("Falta la clave de ElevenLabs (z-resistance/.env.local)");
    for (const t of faltan) {
      const s = await decirEleven(clave, VOCES_ELEVEN.brian, dice(NARRACION[t]), wavNarracion(t));
      console.log(`  ${t}: ${s.toFixed(2)} s  ${NARRACION[t]}`);
    }
  }
}
