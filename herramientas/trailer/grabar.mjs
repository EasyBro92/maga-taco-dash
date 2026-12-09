// Las tomas del tráiler (04/12/2026), sacadas del juego de verdad.
//
//   node herramientas/trailer/grabar.mjs [toma ...]     (sin nada: todas)
//
// Necesita el juego servido en http://localhost:8099 (o PUERTO=…). Cada toma
// abre un Edge limpio (edge.mjs), la prepara con los ganchos de prueba
// (?prueba, window.__juego) y la graba a 30 fotogramas por segundo en
// _tomas/<toma>/f0000.jpg… con su sonido en _tomas/<toma>.wav. Los rótulos
// se pintan dentro de la página, con la letra del juego.
//
// El sonido: el juego lo hace todo con Web Audio (música, efectos y voces),
// así que se le da un AudioContext «de mentira» que en realidad es un
// OfflineAudioContext: se va calculando a la par que los fotogramas (1/30 s
// cada vez) y al final se baja entero. Queda clavado con la imagen. En las
// tomas la música va callada: suena aparte y seguida (toma «musica»), para
// que no salte en cada corte.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirEdge } from "./edge.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const TOMAS = path.join(aqui, "_tomas");
const WEB = `http://localhost:${process.env.PUERTO || 8099}/index.html?prueba`;
const FPS = 30;

// Lo que dura cada toma, en orden (montar.mjs las pega así).
export const ORDEN = [["salida", 2.8], ["mapa_azul", 2.4], ["tacos", 2.6], ["dragon", 2.8], ["mapa_rojo", 2.2], ["final", 2.8]];
const DURA = Object.fromEntries(ORDEN);

// El AudioContext de mentira (se mete antes que nada en la página).
const AUDIO = `(() => {
  const SR = 44100, LARGO = 90, OAC = window.OfflineAudioContext;
  const A = window.__audio = { ac: null, t: 0, empezado: false, fin: null, desde: 0 };
  function contexto() {
    if (!A.ac) {
      A.ac = new OAC(2, SR * LARGO, SR);
      A.resume = A.ac.resume.bind(A.ac);
      A.ac.resume = () => Promise.resolve();     // el juego no lo mueve: solo avanzar()
      A.ac.suspend = () => Promise.resolve();
    }
    return A.ac;
  }
  window.AudioContext = window.webkitAudioContext = function () { return contexto(); };
  A.avanzar = async (seg) => {
    const ac = contexto(), q = 128 / SR;
    A.t += seg;
    const hasta = Math.ceil(A.t / q - 1e-6) * q;
    if (hasta <= ac.currentTime + 1e-9) return;
    const p = OAC.prototype.suspend.call(ac, hasta);
    if (!A.empezado) { A.empezado = true; A.fin = ac.startRendering(); } else A.resume();
    await p;
  };
  // Desde aquí cuenta la toma (lo de antes es el calentamiento).
  A.marcar = () => { A.desde = A.t; };
  A.terminar = async () => {
    const ac = contexto();
    if (!A.empezado) { A.empezado = true; A.fin = ac.startRendering(); } else A.resume();
    const b = await A.fin;
    const de = Math.round(A.desde * SR), n = Math.min(b.length, Math.round(A.t * SR)) - de;
    const l = b.getChannelData(0), r = b.getChannelData(1), out = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) {
      out[2 * i] = Math.max(-32768, Math.min(32767, l[de + i] * 32767));
      out[2 * i + 1] = Math.max(-32768, Math.min(32767, r[de + i] * 32767));
    }
    const u8 = new Uint8Array(out.buffer);
    let s = "";
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    A.b64 = btoa(s);
    return A.b64.length;
  };
})();`;

// Lo que no pinta nada en un anuncio (los avisos del tutorial) y los rótulos.
const ESTILO = `#avisoGesto{display:none!important}
#rotulo{position:fixed;left:14px;right:14px;z-index:99999;text-align:center;pointer-events:none;font-family:Fredoka,sans-serif;font-weight:700;
  color:#fff;-webkit-text-stroke:8px #17337e;paint-order:stroke fill;text-shadow:0 6px 0 rgba(10,20,60,.35),0 10px 22px rgba(0,0,0,.35);
  transform:rotate(-3deg);animation:rotuloEntra .38s cubic-bezier(.2,1.5,.4,1) both}
#rotulo .grande{font-size:46px;line-height:1.02;letter-spacing:.5px}
#rotulo .peque{font-size:27px;line-height:1.1;margin:6px 0;-webkit-text-stroke:6px #17337e}
#rotulo .rojo{color:#ff3b30}
@keyframes rotuloEntra{from{transform:scale(.3) rotate(-10deg);opacity:0}to{transform:scale(1) rotate(-3deg);opacity:1}}
.paraMapa #mapaInfo{visibility:hidden}
#cartel{position:fixed;inset:0;z-index:99998;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
  background:radial-gradient(ellipse at 50% 42%,rgba(20,40,110,.35),rgba(8,14,40,.82));font-family:Fredoka,sans-serif;color:#fff;text-align:center}
#cartel .logo{transform:scale(1.75) rotate(-3deg);margin-bottom:56px;animation:logoEntra .5s cubic-bezier(.2,1.5,.4,1) both}
#cartel .gratis{font-weight:700;font-size:40px;background:linear-gradient(#ffb020,#f07a10);padding:12px 34px;border-radius:40px;
  box-shadow:0 6px 0 #b85a05,0 14px 26px rgba(0,0,0,.4);-webkit-text-stroke:5px #8a3c00;paint-order:stroke fill;animation:rotuloEntra .4s .35s cubic-bezier(.2,1.5,.4,1) both}
#cartel .donde{font-size:25px;font-weight:600;opacity:.95;animation:rotuloEntra .4s .55s both}
#cartel .url{font-size:19px;font-weight:600;opacity:.8;font-family:Nunito,sans-serif;animation:rotuloEntra .4s .7s both}
@keyframes logoEntra{from{transform:scale(.6) rotate(-12deg);opacity:0}to{transform:scale(1.75) rotate(-3deg);opacity:1}}
body.conCartel #game{filter:blur(5px) brightness(.8)}
body.conCartel > *:not(#cartel){visibility:hidden!important}
body.conCartel #game{visibility:visible!important}
.paraJefe #hud,.paraJefe #misionToast{visibility:hidden!important}`;

function wav(salida, b64) {
  const pcm = Buffer.from(b64, "base64"), c = Buffer.alloc(44), hz = 44100;
  c.write("RIFF", 0); c.writeUInt32LE(36 + pcm.length, 4); c.write("WAVE", 8); c.write("fmt ", 12); c.writeUInt32LE(16, 16);
  c.writeUInt16LE(1, 20); c.writeUInt16LE(2, 22); c.writeUInt32LE(hz, 24); c.writeUInt32LE(hz * 4, 28); c.writeUInt16LE(4, 32);
  c.writeUInt16LE(16, 34); c.write("data", 36); c.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync(salida, Buffer.concat([c, pcm]));
}

// Abre el juego listo para grabar: Edge limpio, reloj y sonido de mentira.
async function abrir() {
  const e = await abrirEdge();
  await e.antesDeCargar(AUDIO);
  await e.ir(WEB);
  for (let i = 0; i < 100 && !(await e.js("!!window.__juego")); i++) await new Promise((ok) => setTimeout(ok, 100));
  await e.js(`(() => { const s = document.createElement("style"); s.textContent = ${JSON.stringify(ESTILO)}; document.head.appendChild(s); })()`);
  await e.js(`import("/src/audio.js").then((a) => { a.setSfxMuted(false); a.setSfxVolume(0.8); a.setMusicMuted(true); window.__sonido = a; })`);
  return e;
}
const callarMusica = (e) => e.js("(window.__sonido.stopMusic(), window.__sonido.setMusicMuted(true))");

// El rótulo de la toma: `arriba` en px de la pantalla (540 × 960).
const rotulo = (e, arriba, html) => e.js(`(() => { const d = document.createElement("div"); d.id = "rotulo"; d.style.top = "${arriba}px"; d.innerHTML = ${JSON.stringify(html)}; document.body.appendChild(d); })()`);

// Graba la toma llamando a cada(i, t) antes de cada fotograma.
// `juego`: si avanza el juego (__juego.paso) o solo el reloj (mapa).
async function grabar(e, nombre, { juego = true, cada = null, segundos = DURA[nombre], fotos = true } = {}) {
  const dir = path.join(TOMAS, nombre);
  fs.rmSync(dir, { recursive: true, force: true });
  if (fotos) fs.mkdirSync(dir, { recursive: true });
  await e.js("window.__audio.marcar()");
  const n = Math.round(segundos * FPS);
  for (let i = 0; i < n; i++) {
    if (cada) await cada(i, i / FPS);
    await e.js(`(${juego ? `window.__juego.paso(1, 1 / ${FPS}), ` : ""}window.__reloj.avanzar(1000 / ${FPS}), window.__audio.avanzar(1 / ${FPS}))`);
    if (fotos) await e.foto(path.join(dir, `f${String(i).padStart(4, "0")}.jpg`));
  }
  // (el sonido, a trozos: de una vez no cabe por el WebSocket)
  const largo = await e.js("window.__audio.terminar()");
  let b64 = "";
  for (let p = 0; p < largo; p += 1 << 20) b64 += await e.js(`window.__audio.b64.slice(${p}, ${p + (1 << 20)})`);
  wav(path.join(TOMAS, nombre + ".wav"), b64);
  if (e.avisos.length) console.log(`  ${nombre}: avisos de la página:`, e.avisos.slice(0, 3));
  console.log(`  ${nombre}: ${n} fotogramas`);
}

// Corre `segundos` sin grabar (para llegar a un buen trozo del nivel).
async function calentar(e, segundos, juego = true) {
  const n = Math.round(segundos * FPS);
  for (let i = 0; i < n; i += 6)
    await e.js(`(${juego ? `window.__juego.paso(6, 1 / ${FPS}), ` : ""}window.__reloj.avanzar(6000 / ${FPS}), window.__audio.avanzar(6 / ${FPS}))`);
}

// El piloto automático: va al carril del siguiente taco, pero nunca a uno con
// un obstáculo cerca (aunque sea inmortal, atravesar gente queda feo); si no
// hay carril libre, salta.
const PILOTO = `(() => {
  const j = window.__juego, w = j.world, ya = j.estado().currentLane;
  const cerca = (L, hasta) => w.obstacles.some((o) => !o.smashed && !o.fuera && o.lane === L && o.type !== "nada" && o.type !== "rampa"
    && o.z + (o.centro || 0) > -hasta && o.z + (o.centro || 0) < 1.5);
  const tacos = w.tacos.filter((t) => !t.collected && t.z < -1 && t.z > -45).sort((a, b) => b.z - a.z);
  let quiero = tacos.length ? tacos[0].lane : ya;
  if (cerca(quiero, 24)) {
    const libres = [ya, ya - 1, ya + 1, ya - 2, ya + 2].filter((L) => L >= 0 && L <= 2 && !cerca(L, 24));
    quiero = libres.length ? libres[0] : ya;
  }
  if (Math.abs(quiero - ya) > 1) quiero = ya + Math.sign(quiero - ya);
  if (quiero !== ya) j.carril(quiero);
  else if (cerca(ya, 5)) j.saltar();
})()`;

// Empieza un nivel, inmortal y con el reloj de mentira; pasa la salida parada.
async function nivel(e, id) {
  await e.js(`window.__juego.nivel("${id}")`);
  await callarMusica(e);
  await e.js(`(window.__juego.inmortal = true, window.__reloj.empezar())`);
  await calentar(e, 3.4);     // (los 3 primeros segundos es la salida, parado)
}
const piloto = (e) => () => e.js(PILOTO);

export const TOMA = {
  // 1. Le llaman TACO: Nueva York, corriendo por la Quinta Avenida.
  async salida() {
    const e = await abrir();
    await nivel(e, "nueva_york");
    await calentar(e, 0.4);
    await rotulo(e, 168, `<div class="grande">LE LLAMAN <span class="rojo">«TACO»</span></div><div class="peque">«Trump siempre se raja»</div>`);
    await grabar(e, "salida", { cada: piloto(e) });
    await e.cerrar();
  },
  // 3. Cada taco es un voto: más adelante, cogiendo filas de tacos.
  async tacos() {
    const e = await abrir();
    await nivel(e, "nueva_york");
    await calentar(e, 5.6);
    await rotulo(e, 168, `<div class="grande">CADA TACO<br>ES UN VOTO</div><div class="peque">Calles de verdad, estado a estado</div>`);
    await grabar(e, "tacos", { cada: piloto(e) });
    await e.cerrar();
  },
  // 4. Vence a sus escándalos: el dragón de China en Des Moines (sale a los 1.580 m).
  async dragon() {
    const e = await abrir();
    await nivel(e, "des_moines");
    await e.js("(window.__juego.saltarA(1582), document.body.classList.add(\"paraJefe\"))");
    await calentar(e, 2.4);
    await rotulo(e, 24, `<div class="grande">VENCE A SUS<br>ESCÁNDALOS</div><div class="peque">China, los aranceles, los papeles…</div>`);
    await grabar(e, "dragon", { cada: piloto(e) });
    await e.cerrar();
  },
  // 2 y 5. El mapa: todo azul, y luego pintándose de rojo estado a estado.
  async mapa() {
    const e = await abrir();
    await e.js(`(document.body.classList.add("paraMapa"), document.getElementById("mapaBtn").click(), window.__reloj.empezar())`);
    await calentar(e, 0.3, false);
    await rotulo(e, 560, `<div class="peque">Su respuesta:</div><div class="grande">¡GANAR LOS<br><span class="rojo">50 ESTADOS</span>!</div>`);
    await grabar(e, "mapa_azul", { juego: false });
    await e.js(`document.getElementById("rotulo").remove()`);
    // Se van ganando en el orden de la gira, cada vez más deprisa, hasta los 538 votos.
    await e.js(`Promise.all([import("/src/save.js"), import("/src/levels.js")]).then(([s, l]) => { window.__save = s; window.__niveles = l.NIVELES; })`);
    const total = await e.js("window.__niveles.length");
    await rotulo(e, 560, `<div class="grande">…Y PINTA<br>EL MAPA DE <span class="rojo">ROJO</span></div>`);
    let hechos = 0;
    await grabar(e, "mapa_rojo", {
      juego: false,
      cada: async (i, t) => {
        const quiero = Math.min(total, Math.round(total * Math.min(1, (t / 1.5) ** 1.5)));
        if (quiero > hechos) {
          await e.js(`(() => { for (const n of window.__niveles.slice(${hechos}, ${quiero})) window.__save.guardarNivel(n.id, { sinChocar: true, chapas: [1, 1, 1] }); document.getElementById("mapaBtn").click(); })()`);
          hechos = quiero;
        }
      },
    });
    await e.cerrar();
  },
  // 6. El cartel del final, con el juego corriendo detrás, borroso.
  async final() {
    const e = await abrir();
    await nivel(e, "nueva_york");
    await calentar(e, 8);
    await e.js(`(() => { document.body.classList.add("conCartel"); const d = document.createElement("div"); d.id = "cartel";
      d.innerHTML = '<div class="logo"><div class="logoMaga">MAGA</div><div class="logoTaco">TACO DASH <span class="logoTacoIcono">🌮</span></div></div>'
        + '<div class="gratis">¡JUEGA GRATIS!</div><div class="donde">Android y navegador</div><div class="url">easybro92.github.io/maga-taco-dash</div>';
      document.body.appendChild(d); })()`);
    await grabar(e, "final", { cada: piloto(e) });
    await e.cerrar();
  },
  // La música de fondo, seguida: la marcha de Washington (solo sonido).
  async musica() {
    const e = await abrir();
    await e.js(`(window.__reloj.empezar(), window.__sonido.setMusicVolume(0.8), window.__sonido.setMusicMuted(false), window.__sonido.startMusic("washington"))`);
    await grabar(e, "musica", { juego: false, fotos: false, segundos: ORDEN.reduce((s, [, d]) => s + d, 0) + 1 });
    await e.cerrar();
  },
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pedidas = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TOMA);
  fs.mkdirSync(TOMAS, { recursive: true });
  for (const t of pedidas) {
    const t0 = Date.now();
    console.log(`toma ${t}…`);
    await TOMA[t]();
    console.log(`  (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  }
}
