// La llamada a ElevenLabs de MAGA Taco Dash (04/12/2026): las voces en
// castellano del juego (voces.mjs) y la del narrador del tráiler (trailer/).
// Isidro: «usa elevenlabs para añadir voces en castellano del juego».
//
// La clave es la suya, la misma de AlienZ: z-resistance/.env.local, línea
// ELEVENLABS_API_KEY=… (nunca en git ni en el chat). Plan gratis: pocas letras
// al mes y compartidas con AlienZ, así que cada frase se pide UNA vez y se
// guarda; volver a montar no gasta nada.
//
// Solo voces de serie (el plan gratis no deja usar por la API las de la
// biblioteca). Ninguna imita a Trump: él solo suena con sus grabaciones de
// verdad (trump.mjs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));

export function claveEleven() {
  const ruta = path.resolve(aqui, "../../z-resistance/.env.local");
  if (!fs.existsSync(ruta)) return null;
  const l = fs.readFileSync(ruta, "utf8").split(/\r?\n/).find((x) => /^\s*ELEVENLABS_API_KEY\s*=/.test(x));
  return (l && l.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "")) || null;
}

// Adam («dominante, firme»): el presidente del juego. Brian («grave,
// resonante»): el narrador del tráiler.
export const VOCES_ELEVEN = { adam: "pNInz6obpgDQGcFmaJgB", brian: "nPczCjzI2devNBz1zQrb" };
export const MODELO_ELEVEN = "eleven_v3";
export const HZ_ELEVEN = 24000;

// Dice `texto` con la voz `voz` y lo guarda en `salida` (.wav, 24 kHz, mono).
// v3 con estabilidad 0 («creativa»): la que más actúa (en AlienZ, con menos,
// Isidro dijo que les faltaba energía). Devuelve los segundos que dura.
export async function decirEleven(clave, voz, texto, salida, hz = HZ_ELEVEN) {
  for (let intento = 0; ; intento++) {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voz}?output_format=pcm_${hz}`, {
      method: "POST",
      headers: { "xi-api-key": clave, "Content-Type": "application/json", Accept: "audio/pcm" },
      body: JSON.stringify({ text: texto, model_id: MODELO_ELEVEN, voice_settings: { stability: 0 } }),
    });
    // Demasiadas a la vez (el plan gratis deja dos): esperar y repetir.
    if (r.status === 429 && intento < 6) { await new Promise((ok) => setTimeout(ok, 1500 * (intento + 1))); continue; }
    if (!r.ok) {
      const t = (await r.text()).slice(0, 300);
      throw new Error(`ElevenLabs ${r.status}: ${/quota|credits/i.test(t) ? "se acabaron las letras del mes · " : ""}${t}`);
    }
    const pcm = Buffer.from(await r.arrayBuffer());
    const c = Buffer.alloc(44);
    c.write("RIFF", 0); c.writeUInt32LE(36 + pcm.length, 4); c.write("WAVE", 8); c.write("fmt ", 12); c.writeUInt32LE(16, 16);
    c.writeUInt16LE(1, 20); c.writeUInt16LE(1, 22); c.writeUInt32LE(hz, 24); c.writeUInt32LE(hz * 2, 28); c.writeUInt16LE(2, 32);
    c.writeUInt16LE(16, 34); c.write("data", 36); c.writeUInt32LE(pcm.length, 40);
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, Buffer.concat([c, pcm]));
    return pcm.length / 2 / hz;
  }
}
