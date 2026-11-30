// 16/11/2026: el esquí de Denver visto de lado.
//
// Isidro: «quiero cambiar la forma en la que se corre … que se vea en 2D
// esquiando con saltos». Bajada por la ladera vista de lado: tocar es
// saltar, mantener el dedo en el aire da volteretas y hay que aterrizar con
// los esquís rectos sobre la nieve. Detrás baja rodando la bola de nieve
// gigante de Denver: si te pilla, se acaba.
//
// 16/11 (2): «el juego se tiene que ver vertical … mejora la animación y la
// jugabilidad». En vertical la ladera es mucho más empinada y baja en
// diagonal (de arriba a la izquierda hacia abajo a la derecha): así cabe lo
// que viene y los saltos caen pantalla abajo. Nieve que salta de los esquís,
// polvo al aterrizar, tacos que estallan, la sombra de donde vas a caer, los
// esquís en VERDE cuando es buen momento de soltar, combos y avisos para
// aprender en la primera bajada.
//
// 24/11/2026: «bien, mételo». Ya es el nivel 29 de la gira (Denver) dentro
// del juego (main.js lo monta con montarEsqui): la misma ladera en cada
// intento, 2.400 m hasta la plaza del Capitolio de Colorado, los diez esquís
// de Denver en los vuelos de los trampolines, las tres chapas en los sitios
// difíciles y el punto de control a la mitad. Los premios, el voto del
// estado y la pantalla de choque son los del juego. Sin nivel (esqui.html)
// sigue siendo la bajada sin fin de prueba.
//
// 25/11/2026 (2): «Denver está bien; el nivel al estilo Ski Safari, prefiero
// que quede en el contenido desbloqueable» (el modo Esquí del menú) y luego
// «igualmente mejoremos ese nivel». Lo recomendado: la moto de nieve (tres en
// la bajada: más rápida, rompe montones, rocas y trineos y, si aterrizas mal,
// se rompe ella en vez de darte el tortazo), las piruetas con nombre (con su
// voz de verdad en las grandes) y tres estrellas por bajada.
//
// 29/11/2026: «la estética me gusta, pero muy poco detallado, sobre todo el
// fondo y la nieve; la jugabilidad no acaba de gustarme; pon un bot que lo
// pruebe». Lo que vio el bot (herramientas/bot-esqui.js) y se cambió: un
// toque ya no hace girar, ayuda al aterrizar, vuelos más cortos, saltos más
// vivos, nada de caer encima de un montón sin tiempo de verlo (y si caes
// encima, lo aplastas) y la bola a tu paso. Y lo visual: la nieve con textura
// y capas, lomas nevadas, pinos con pisos, una sierra, el sol, la telesilla,
// balizas, banderines y animales.
//
// Nada que maree (ver la memoria «juegos sin mareo»): la cámara nunca gira,
// solo se desliza suave detrás del esquiador; nada parpadea.

import * as THREE from "../vendor/three.module.min.js";
import { cargarPersonaje, cargarCarpeta, modeloConContorno, hayModelo } from "./models.js";
import { createCharacter } from "./character.js";
import { lienzo, urlPegatina } from "./pegatinas.js";
import { sndJump, sndHit, sndPoint, sndFanfarria, sndPum, unlockAudio, decir, precargarVoces } from "./audio.js";
import { traduccion } from "./frases.js";
import { crearHorizonte } from "./horizonte.js";

// ---------------------------------------------------------------- ajustes
// (16/11: «se siente pesado»: gravedad baja, volteretas rápidas y
// aterrizajes algo perdonados.)
const G = 16;              // gravedad
const V_MIN = 10, V_MAX = 30;
const IMPULSO = 7.6;       // el salto, hacia fuera de la ladera (29/11: 9,2 → 7,6, salto más corto y vivo)
const GIRO = 7.4;          // volteretas: radianes por segundo con el dedo puesto (29/11: 8,6 → 7,4)
const TOLERANCIA = 0.85;   // aterrizaje bueno si los esquís no se desvían más (rad)
const PERFECTO = 0.22;
// 29/11/2026: Isidro: «la jugabilidad no acaba de gustarme». El bot que juega
// como una persona lo vio: un toque de verdad dura 70-200 ms y con el dedo
// puesto ya se giraba; al caer, ¡tortazo! (uno de cada tres saltos de un
// jugador normal; casi todos los de uno torpe). Ahora un toque solo salta: la
// voltereta empieza al mantener el dedo más de UMBRAL y arranca suave. Y al
// soltar cerca de la buena postura (AYUDA), los esquís se colocan solos, como
// en los juegos de este tipo: no hace falta soltar en una décima justa.
const UMBRAL = 0.14, ARRANQUE = 0.1;   // (s) mantener antes de girar y lo que tarda en ir a toda vuelta
const AYUDA = 1.3, AYUDA_ATRAS = 1.6, AYUDA_V = 7;   // (rad, rad/s) se coloca solo si le falta menos de AYUDA o se ha pasado menos de AYUDA_ATRAS
const BOLA_R = 3.6;
const ESCALA = 1.8;        // el esquiador, más grande para que se vea bien en vertical
const ANCHO_VISTO = 23;    // metros que se ven de lado a lado
// 16/11 (4): Isidro: «parece que no hay forma de perder» (sin tocar nada se
// aguantaban más de 2 minutos). La bola, en 50 s, llega a tu paso (18 m/s);
// luego sigue acelerando despacio hasta 21, y nunca se queda más de 35 m
// atrás: cada tortazo se nota.
const BOLA_V0 = 12, BOLA_HUECO = 24;   // (29/11: 35 → 24, el bot normal casi no la veía nunca)
// 29/11: con tope de 18-21 m/s y el esquiador a 22-23 de media (contando
// los vuelos), la bola nunca alcanzaba a nadie: ahora sube hasta 22-24 y, sobre
// todo, va a tu paso (BOLA_PASO): lo que la aleja son las volteretas.
const velBola = (t) => Math.min(24, BOLA_V0 + 10 * Math.min(1, t / 40) + 0.02 * Math.max(0, t - 40));
const TR_ALTO = [1.5, 0.8, 0.7], TR_CAIDA = [2, 3, 2];   // trampolines: base + azar + lo que crecen hacia el final
const BOLA_PASO = 0.97;   // la bola va a este tanto de tu paso de los últimos segundos (sin contar los tortazos)
const BOLA_VUELTA = 6;    // metros que la echa atrás cada voltereta (era 8)
const V_TACOS = 25;        // la velocidad de un salto bueno (lo normal al llegar al trampolín)
const OBJETOS = 10;        // los esquís de Denver (como el objeto de cada ciudad del juego)
const CHAPAS_EN = [0.27, 0.55, 0.8];
// La moto de nieve: lo que dura, su velocidad y dónde está (en la bajada al
// Capitolio, tres sitios fijos; sin fin, una cada 550 m).
// (no corre más que lo más rápido esquiando: con más, los saltos caían tan
// lejos que se pasaba volando por encima de todo)
const MOTO_T = 15, MOTO_VMIN = 22, MOTO_VMAX = 30;
const MOTO_EN = [430, 1180, 1880];
const ESTRELLA_PREMIO = 100;   // tacos por cada estrella conseguida la primera vez

// ---------------------------------------------------------------- textos
const TEXTOS = {
  es: {
    tortazo: "¡TORTAZO!", sueltaVerde: "Suelta cuando los esquís estén VERDES", tocaSaltar: "TOCA para saltar",
    voltereta: "¡VOLTERETA!", volteretas: "¡{n} VOLTERETAS!", combo: "COMBO x{n}", masTacos: "+{n} tacos",
    bolaAtras: "la bola, {n} m atrás", perfecto: "¡ATERRIZAJE PERFECTO!",
    ayudaSalto: "¡TOCA para saltar!", ayudaSaltoSub: "salta los montones, las rocas y los trineos",
    ayudaVuelta: "¡MANTÉN el dedo!", ayudaVueltaSub: "das la vuelta: suelta cuando los esquís estén VERDES",
    laBola: "⚪ ¡La bola! {n} m", record: "récord {n} m", meta: "¡AL CAPITOLIO!", metaSub: "la bola se ha quedado atrás",
    falta: "Faltan {n} m para {m}", pillado: "¡Te pilló la bola!",
    titulo: "Esquí en Denver", empezar: "TOCA PARA EMPEZAR", seguir: "TOCA PARA SEGUIR", otraVez: "OTRA VEZ",
    instr: ["Toca para <b>saltar</b> los montones, las rocas y los trineos.",
      "Los trampolines te lanzan solos: la fila de tacos es el camino de un buen salto.",
      "En el aire, <b>mantén el dedo</b> para dar volteretas y <b>suelta</b> cuando los esquís se pongan <b class=\"esqVerde\">VERDES</b>.",
      "¡Que no te pille la bola de nieve gigante!"],
    instrNivel: "Baja de las Rocosas hasta {m}. Por el camino, los 10 esquís de Denver y las 3 chapas.",
    finTexto: "Has bajado <b>{d} m</b><br>{t} tacos · {v} volteretas · combo x{c}<br>Récord: {r} m",
    pausa: "Pausa",
    salir: "SALIR",
    trucos: ["", "¡VOLTERETA!", "¡DOBLE TRUMP!", "¡TRIPLE MAGA!", "¡CUÁDRUPLE CASA BLANCA!"], trucoMas: "¡DESPACHO OVAL x{n}!",
    clavado: "¡y clavado!", porLosPelos: "¡por los pelos!",
    moto: "¡MOTO DE NIEVE!", motoSub: "rompe montones, rocas y trineos", motoHud: "MOTO DE NIEVE · {n} s",
    motoFin: "SE ACABÓ LA GASOLINA", motoFinSub: "a esquiar otra vez", motoRota: "¡ADIÓS, MOTO!", motoRotaSub: "se ha llevado ella el golpe",
    pum: "¡PUM!",
    est: ["Al Capitolio", "Los 10 esquís", "Las 3 chapas"], estNueva: "¡Estrella nueva! +{n} tacos", estTuyas: "Tus estrellas:",
    instrExtra: "Baja de las Rocosas hasta {m}. Por el camino, los 10 esquís y las 3 chapas; los tacos que cojas van a tu hucha.",
    finExtra: "Has bajado <b>{d} de {l} m</b><br>{t} tacos para la hucha · {v} volteretas · combo x{c}",
    finExtraMeta: "<b>{t} tacos</b> para la hucha<br>{v} volteretas · combo x{c}",
    premiosExtra: "Esquís: {o}/10 · chapas: {c}/3",
    recordExtra: "Récord: {r} m",
    recordExtraMeta: "Llegadas al Capitolio: {n} · lo mejor: {o}/10 esquís y {c}/3 chapas",
  },
  en: {
    tortazo: "WIPEOUT!", sueltaVerde: "Let go when the skis turn GREEN", tocaSaltar: "TAP to jump",
    voltereta: "FLIP!", volteretas: "{n} FLIPS!", combo: "COMBO x{n}", masTacos: "+{n} tacos",
    bolaAtras: "the snowball, {n} m back", perfecto: "PERFECT LANDING!",
    ayudaSalto: "TAP to jump!", ayudaSaltoSub: "jump the snow piles, rocks and sleds",
    ayudaVuelta: "HOLD your finger!", ayudaVueltaSub: "you flip: let go when the skis turn GREEN",
    laBola: "⚪ Snowball! {n} m", record: "best {n} m", meta: "TO THE CAPITOL!", metaSub: "the snowball is left behind",
    falta: "{n} m to {m}", pillado: "The snowball got you!",
    titulo: "Skiing in Denver", empezar: "TAP TO START", seguir: "TAP TO GO ON", otraVez: "AGAIN",
    instr: ["Tap to <b>jump</b> the snow piles, rocks and sleds.",
      "Ramps launch you on their own: the line of tacos is the path of a good jump.",
      "In the air, <b>hold your finger</b> to flip and <b>let go</b> when the skis turn <b class=\"esqVerde\">GREEN</b>.",
      "Don't let the giant snowball catch you!"],
    instrNivel: "Ski down the Rockies to {m}. On the way: Denver's 10 skis and the 3 badges.",
    finTexto: "You skied <b>{d} m</b><br>{t} tacos · {v} flips · combo x{c}<br>Best: {r} m",
    pausa: "Pause",
    salir: "EXIT",
    trucos: ["", "FLIP!", "DOUBLE TRUMP!", "TRIPLE MAGA!", "QUADRUPLE WHITE HOUSE!"], trucoMas: "OVAL OFFICE x{n}!",
    clavado: "and nailed it!", porLosPelos: "close call!",
    moto: "SNOWMOBILE!", motoSub: "smash snow piles, rocks and sleds", motoHud: "SNOWMOBILE · {n} s",
    motoFin: "OUT OF GAS", motoFinSub: "back to skiing", motoRota: "BYE, SNOWMOBILE!", motoRotaSub: "it took the hit for you",
    pum: "BOOM!",
    est: ["To the Capitol", "All 10 skis", "All 3 badges"], estNueva: "New star! +{n} tacos", estTuyas: "Your stars:",
    instrExtra: "Ski down the Rockies to {m}. On the way: the 10 skis and the 3 badges; the tacos you grab go to your piggy bank.",
    finExtra: "You skied <b>{d} of {l} m</b><br>{t} tacos to your piggy bank · {v} flips · combo x{c}",
    finExtraMeta: "<b>{t} tacos</b> to your piggy bank<br>{v} flips · combo x{c}",
    premiosExtra: "Skis: {o}/10 · badges: {c}/3",
    recordExtra: "Best: {r} m",
    recordExtraMeta: "Capitol finishes: {n} · best: {o}/10 skis and {c}/3 badges",
  },
};
const tx = (k, vars = {}) => {
  const L = (NIV && TEXTOS[NIV.lang]) || TEXTOS.es;
  let s = L[k] !== undefined ? L[k] : TEXTOS.es[k];
  if (typeof s === "string") for (const [a, b] of Object.entries(vars)) s = s.replace("{" + a + "}", b);
  return s;
};

// ---------------------------------------------------------------- el nivel
// NIV: lo que manda main.js (largo, semilla, punto de control, objeto, textos
// y los avisos de vuelta: alObjeto, alChapa, alControl, alChocar, alMeta,
// alPillado, alPausa). Sin NIV, la bajada sin fin de prueba.
// 25/11/2026: con NIV.extra es el modo Esquí del menú (contenido que se
// desbloquea): la misma bajada al Capitolio, pero los premios son de cada
// bajada, el final lo pone esto mismo (OTRA VEZ / SALIR, con su récord) y a
// main.js solo se le avisa: alTerminar (los tacos), alOtraVez y alSalir.
let NIV = null;
const esExtra = () => !!(NIV && NIV.extra);
const tengoObjeto = (i) => (esExtra() ? E.objs.has(i) : !!(NIV && NIV.yaObjeto && NIV.yaObjeto(i)));
const tengoChapa = (i) => (esExtra() ? E.chps.has(i) : !!(NIV && ((NIV.yaChapa && NIV.yaChapa(i)) || (NIV.chapasAntes && NIV.chapasAntes[i]))));

// ---------------------------------------------------------------- la ladera
// La altura del suelo en cada x: una bajada empinada (tramos más y menos
// pendientes, lomas) y, cada 110-170 m, un trampolín que acaba en un
// cortado: ahí se vuela. En el nivel, al final, la ladera se allana en la
// plaza del Capitolio.
let semilla = 7;
const azar = () => { semilla = (semilla * 16807) % 2147483647; return (semilla - 1) / 2147483646; };
// (lo de cada trozo, con su propia semilla: el mismo nivel pone lo mismo en
// el mismo sitio, empiece donde empiece)
function rngDe(s) { let q = (Math.abs(Math.floor(s)) % 2147483646) + 1; return () => { q = (q * 16807) % 2147483647; return (q - 1) / 2147483646; }; }
let rnd = Math.random, semillaCosas = 1;
let rasgos = [], rasgosHasta = 60, objSig = 0, chapaSig = 0, FIN = null;
const objetivoObjeto = (i) => 100 + (NIV.largo - 350) * (i + 0.2) / OBJETOS;
function prepararRasgos(hasta) {
  while (rasgosHasta < hasta) {
    const x0 = rasgosHasta + 110 + azar() * 60;
    if (NIV && x0 > NIV.largo - 220) { rasgosHasta = Infinity; break; }   // (los últimos metros, sin trampolines)
    const mas = Math.min(1.2, x0 / 2500);    // (cada vez más grandes)
    // (29/11: el bot medía vuelos de casi 4 s, y más de la mitad de la bajada
    // en el aire sin nada que hacer; ahora 2-3 s, más largos hacia el final)
    const f = { x0, alto: TR_ALTO[0] + azar() * TR_ALTO[1] + mas * TR_ALTO[2], largo: 5.5 + azar() * 1.5, caida: TR_CAIDA[0] + azar() * TR_CAIDA[1] + mas * TR_CAIDA[2] };
    if (NIV) {
      if (objSig < OBJETOS && x0 >= objetivoObjeto(objSig)) f.objeto = objSig++;
      if (chapaSig < CHAPAS_EN.length && x0 >= NIV.largo * CHAPAS_EN[chapaSig]) f.chapa = chapaSig++;
    }
    rasgos.push(f);
    rasgosHasta = x0;
  }
}
function base0(x) { return -0.85 * x - 16 * (1 - Math.cos(x / 80)) + 3 * Math.sin(x / 23) + 1.1 * Math.sin(x / 8.7 + 1.3); }
function base(x) {
  if (!FIN || x <= FIN.x0) return base0(x);
  const d = Math.min(x - FIN.x0, FIN.L);
  return FIN.h0 + FIN.p0 * (d - d * d / (2 * FIN.L));   // (la cuesta se va allanando hasta la plaza)
}
function rasgo(f, x) {
  const a = f.x0 - f.largo;
  if (x <= a) return 0;
  if (x <= f.x0) { const u = (x - a) / f.largo; return f.alto * u * u; }
  const u = Math.min(1, (x - f.x0) / 0.8);
  return f.alto * (1 - u) - f.caida * u;
}
function suelo(x) {
  prepararRasgos(x + 400);
  let h = base(x);
  for (const f of rasgos) { if (f.x0 - f.largo > x) break; h += rasgo(f, x); }
  return h;
}
function pendiente(x) { return (suelo(x + 0.05) - suelo(x - 0.05)) / 0.1; }
const envolver = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------------------------------------------------------------- la pantalla
// Todo va dentro de su propia caja (en el juego, encima del lienzo de la
// calle y por debajo de las pantallas de fin, choque y pausa).
const ESTILO = `
.esqJuego { position: absolute; inset: 0; overflow: hidden; background: #8ec8ec; z-index: 5; touch-action: none; user-select: none; -webkit-user-select: none;
  font-family: Fredoka, "Arial Rounded MT Bold", Arial, sans-serif; display: none; -webkit-tap-highlight-color: transparent; }
.esqJuego canvas { display: block; }
.esqHud { position: absolute; color: #fff; text-shadow: 0 2px 0 #1c2a4a, 0 0 6px #1c2a4a; pointer-events: none; }
.esqDist { left: 14px; top: calc(10px + env(safe-area-inset-top)); font-size: 26px; font-weight: 700; }
.esqDist small { font-size: 15px; opacity: 0.9; display: block; }
.esqTacos { right: 14px; top: calc(10px + env(safe-area-inset-top)); font-size: 26px; font-weight: 700; display: flex; align-items: center; gap: 6px; }
.esqTacos img { width: 34px; height: 34px; }
.esqBola { left: 50%; top: calc(64px + env(safe-area-inset-top)); transform: translateX(-50%); white-space: nowrap; font-size: 18px; font-weight: 700; color: #fff;
  background: rgba(200,48,42,0.85); padding: 6px 12px; border-radius: 14px; text-shadow: none; display: none; }
/* (01/12: salían al 30 % de la altura, justo donde va el esquiador: lo
   tapaban el 73 % del tiempo. Ahora van abajo a la izquierda, dentro de la
   nieve, por debajo de la pista: la cámara nunca pone ahí al esquiador y la
   pista que viene baja por la derecha. Crecen hacia arriba si son largos.) */
.esqMsg { left: 10px; width: min(64%, 320px); bottom: calc(78px + env(safe-area-inset-bottom)); text-align: center; font-size: 25px; line-height: 1.1; font-weight: 700;
  color: #ffd84a; opacity: 0; transition: opacity 0.25s; text-shadow: 0 3px 0 #1c2a4a, 0 0 10px #1c2a4a, 0 0 18px rgba(28,42,74,0.8); }
.esqMsg small { display: block; font-size: 16px; color: #fff; margin-top: 3px; }
.esqCapa { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
  background: rgba(20,40,80,0.55); color: #fff; padding: 20px; }
.esqCapa h1 { margin: 0 0 6px; font-size: 34px; color: #ffd84a; text-shadow: 0 3px 0 #1c2a4a; }
.esqCapa p { margin: 7px 0; font-size: 18px; line-height: 1.35; }
.esqBoton { margin-top: 14px; background: #c8302a; border-radius: 18px; padding: 10px 26px; font-size: 23px; font-weight: 700; box-shadow: 0 4px 0 #7a1a16; }
.esqSalir { background: rgba(255,255,255,0.92); color: #1c2a4a; box-shadow: 0 4px 0 rgba(28,42,74,0.4); font-size: 19px; padding: 8px 22px; }
.esqVerde { color: #5af07a; }
.esqOculto { display: none !important; }
.esqPausa { position: absolute; right: 12px; top: calc(8px + env(safe-area-inset-top)); width: 42px; height: 42px; border-radius: 50%; border: 0;
  background: rgba(255,255,255,0.9); color: #1c2a4a; font-size: 15px; font-weight: 800; box-shadow: 0 3px 0 rgba(28,42,74,0.35); z-index: 2; padding: 0; }
.esqArriba { left: 12px; right: 64px; top: calc(8px + env(safe-area-inset-top)); }
.esqNivel { font-size: 13px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.esqBarra { position: relative; height: 12px; margin: 8px 8px 0 4px; border-radius: 8px; background: rgba(28,42,74,0.45); box-shadow: inset 0 0 0 2px rgba(255,255,255,0.75); }
.esqLleno { position: absolute; inset: 0; transform-origin: left center; transform: scaleX(0); border-radius: 8px; background: linear-gradient(90deg, #ffd84a, #ff9a3a); }
.esqYo { position: absolute; top: 50%; left: 0; width: 26px; height: 26px; transform: translate(-50%, -50%); }
.esqMetaIco { position: absolute; right: -10px; top: 50%; transform: translateY(-50%); font-size: 18px; }
.esqFalta { font-size: 14px; font-weight: 700; margin-top: 8px; }
.esqConNivel .esqTacos { top: calc(70px + env(safe-area-inset-top)); }
.esqPremios { left: 12px; top: calc(74px + env(safe-area-inset-top)); display: flex; align-items: center; gap: 3px; font-size: 17px; font-weight: 700; }
.esqPremios img { width: 26px; height: 26px; opacity: 0.35; }
.esqPremios img.si { opacity: 1; }
.esqPremios b { margin-left: 8px; display: flex; align-items: center; gap: 3px; }
.esqConNivel .esqBola { top: calc(116px + env(safe-area-inset-top)); }
.esqMoto { left: 50%; top: calc(104px + env(safe-area-inset-top)); transform: translateX(-50%); white-space: nowrap; font-size: 16px; font-weight: 700;
  background: rgba(28,42,74,0.75); padding: 5px 12px 7px; border-radius: 14px; text-shadow: none; display: none; text-align: center; }
.esqMoto i { display: block; height: 5px; margin-top: 4px; border-radius: 3px; background: #ffd84a; transform-origin: left center; }
.esqConNivel .esqMoto { top: calc(156px + env(safe-area-inset-top)); }
.esqVoz { left: 16px; right: 16px; bottom: calc(22px + env(safe-area-inset-bottom)); text-align: center; font-size: 19px; font-weight: 700; color: #fff;
  opacity: 0; transition: opacity 0.25s; }
.esqVoz small { display: block; font-size: 15px; color: #ffd84a; margin-top: 2px; }
.esqEstrellas { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; margin: 8px 0 2px; }
.esqEstrellas span { background: rgba(255,255,255,0.14); border-radius: 12px; padding: 4px 9px; font-size: 15px; color: #c8d2e4; }
.esqEstrellas span b { color: #7d8aa3; margin-right: 3px; }
.esqEstrellas span.si { background: rgba(255,216,74,0.22); color: #fff; }
.esqEstrellas span.si b { color: #ffd84a; }
`;
const cont = document.createElement("div");
cont.className = "esqJuego";
cont.innerHTML = `
  <div class="esqHud esqDist"></div>
  <div class="esqHud esqArriba"><div class="esqNivel"></div>
    <div class="esqBarra"><div class="esqLleno"></div><img class="esqYo" alt=""><span class="esqMetaIco">🏁</span></div>
    <div class="esqFalta"></div></div>
  <div class="esqHud esqTacos"><img alt=""><span>0</span></div>
  <div class="esqHud esqPremios"></div>
  <div class="esqHud esqBola"></div>
  <div class="esqHud esqMsg"></div>
  <div class="esqHud esqMoto"><span></span><i></i></div>
  <div class="esqHud esqVoz"></div>
  <button class="esqPausa" type="button" aria-label="Pausa">❚❚</button>
  <div class="esqCapa esqOculto"><h1></h1><div class="esqTexto"></div><div class="esqBoton"></div><div class="esqBoton esqSalir esqOculto"></div></div>`;
const $ = (c) => cont.querySelector("." + c);

const renderer = new THREE.WebGLRenderer({ antialias: (window.devicePixelRatio || 1) < 2, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));   // (más ligero en el móvil)
renderer.outputColorSpace = THREE.SRGBColorSpace;
cont.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd4e6f4, 110, 340);
const camera = new THREE.PerspectiveCamera(55, 0.5, 0.5, 700);
scene.add(camera);
renderer.autoClear = false;
// 16/11 (3): Isidro: «le falta calidad visual, el fondo». El fondo es el
// mismo horizonte de Denver que pinta el juego (las Rocosas con nieve, los
// edificios y las nubes), en su propia escena con su camara quieta, sobre un
// cielo degradado. Al bajar, gira muy despacio: de las montañas a la ciudad.
const fondo = new THREE.Scene();
fondo.background = (() => {
  const c = document.createElement("canvas"); c.width = 4; c.height = 256;
  const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#3a80d2"); g.addColorStop(0.5, "#8ec8ec"); g.addColorStop(1, "#e6f1fa");
  x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const camFondo = new THREE.PerspectiveCamera(55, 0.5, 1, 1200);
camFondo.position.set(0, 7, 10);
camFondo.rotation.order = "YXZ";
// 29/11: el sol de la mañana, arriba a la izquierda, con su halo.
fondo.add(camFondo);
const sol2d = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,244,1)"); g.addColorStop(0.16, "rgba(255,250,222,1)"); g.addColorStop(0.22, "rgba(255,244,200,0.55)");
  g.addColorStop(0.5, "rgba(255,240,210,0.18)"); g.addColorStop(1, "rgba(255,240,220,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
  s.scale.setScalar(190);
  s.position.set(-70, 205, -600);
  camFondo.add(s);
  return s;
})();
const horizonte = crearHorizonte(fondo);
horizonte.pintar("denver", 0x8ec8ec, 0xd4e6f4);
// (en vertical las nubes del juego salian enormes y tapaban las montañas)
fondo.traverse((o) => { if (o.isSprite) { o.scale.multiplyScalar(0.5); o.position.y += 14; } });
scene.add(new THREE.HemisphereLight(0xeaf4ff, 0x8a9ab0, 1.6));
const sol = new THREE.DirectionalLight(0xfff4e0, 1.6);
sol.position.set(-20, 40, 30);
scene.add(sol);

// En vertical, como el juego: lo que mida su caja.
function medir() {
  const W = cont.clientWidth || window.innerWidth, H = cont.clientHeight || window.innerHeight;
  renderer.setSize(W, H);
  camera.aspect = camFondo.aspect = W / H;
  camera.updateProjectionMatrix(); camFondo.updateProjectionMatrix();
}
window.addEventListener("resize", () => { if (cont.style.display === "block") medir(); });

// Dos filas de bosque delante de las montañas (mas azuladas cuanto mas
// lejos): la loma y sus pinos con la punta nevada.
// 29/11: las lomas eran verdes (parecía verano) y los pinos, un triángulo.
// Ahora las lomas son de nieve (más claras arriba, azuladas abajo) y los
// pinos tienen tres pisos con nieve encima, su tronco y cada uno su tono; van
// en grupos, con claros de nieve entre medias, como un bosque de verdad.
function crearBosque(P, z, colLoma, colLomaBajo, colPino, nPinos, armonicos, f, dy, relleno = 0, hondo = 0, alto = 1) {
  const pos = [], col = [];
  const cL = new THREE.Color(colLoma), cLb = new THREE.Color(colLomaBajo), cP = new THREE.Color(colPino);
  const cN = new THREE.Color(0xf4f8fc).lerp(cL, 0.2), cT = new THREE.Color(0x5a4a3e).lerp(cL, 0.35);
  const y = (x) => armonicos.reduce((s, [k, a, fa]) => s + a * Math.sin(2 * Math.PI * k * x / P + fa), 0);
  const tri = (a, b, c, ca, cb = ca, cc = ca) => { pos.push(...a, ...b, ...c); for (const q of [ca, cb, cc]) col.push(q.r, q.g, q.b); };
  const N = 240, HONDO = 34;
  for (let i = 0; i < N; i++) {
    const xa = -P + (2 * P * i) / N, xb = -P + (2 * P * (i + 1)) / N, ya = y(xa), yb = y(xb);
    // (la nieve de la loma: clara arriba y azulada al bajar)
    tri([xa, ya - HONDO, 0], [xb, yb - HONDO, 0], [xb, yb, 0], cLb, cLb, cL);
    tri([xa, ya - HONDO, 0], [xb, yb, 0], [xa, ya, 0], cLb, cL, cL);
    tri([xa, -220, 0], [xb, -220, 0], [xb, yb - HONDO, 0], cLb);
    tri([xa, -220, 0], [xb, yb - HONDO, 0], [xa, ya - HONDO, 0], cLb);
  }
  let q = 99;
  const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  // (en grupos: unos cuantos centros y los pinos alrededor)
  const centros = [];
  for (let i = 0; i < Math.max(6, Math.round((nPinos + relleno) / 14)); i++) centros.push(r() * P);
  const sitio = () => { const c = centros[Math.floor(r() * centros.length)]; return (((c + (r() - 0.5) * (r() - 0.5) * P * 0.18) % P) + P) % P; };
  const sitios = [];
  for (let i = 0; i < nPinos; i++) sitios.push([sitio(), 1 + r() * 3]);
  for (let i = 0; i < relleno; i++) sitios.push([sitio(), 4 + r() * hondo]);
  sitios.sort((a, b) => a[1] - b[1]);   // (los de más abajo, delante)
  for (const [x0, baja] of sitios) {
    const h = (5 + r() * 6) * alto, w = h * 0.3, tono = cP.clone().lerp(new THREE.Color(r() < 0.5 ? 0x1e3a30 : 0x5a8a74), r() * 0.35);
    for (const off of [-P, 0]) {
      const x = x0 + off, b = y(x) - baja, zz = 0.1 + baja * 0.002;
      tri([x - w * 0.09, b, zz], [x + w * 0.09, b, zz], [x + w * 0.09, b + h * 0.16, zz], cT);
      tri([x - w * 0.09, b, zz], [x + w * 0.09, b + h * 0.16, zz], [x - w * 0.09, b + h * 0.16, zz], cT);
      for (let t = 0; t < 3; t++) {
        const y0 = b + h * (0.12 + t * 0.25), y1 = y0 + h * (0.44 - t * 0.05), ww = w * (1 - t * 0.26);
        tri([x - ww, y0, zz], [x + ww, y0, zz], [x, y1, zz], tono);
        // la nieve encima de cada piso y su borde de abajo
        const ym = y0 + (y1 - y0) * 0.5;
        tri([x - ww * 0.5, ym, zz + 0.01], [x + ww * 0.5, ym, zz + 0.01], [x, y1, zz + 0.01], cN);
        tri([x - ww, y0, zz + 0.01], [x + ww, y0, zz + 0.01], [x, y0 + (y1 - y0) * 0.16, zz + 0.01], cN);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  m.position.z = z;
  Object.assign(m.userData, { P, f, dy });
  scene.add(m);
  return m;
}
// Una sierra entre los bosques y las Rocosas del fondo: cumbres nevadas con
// canales de roca, más azulada (está lejos).
function crearSierra(P, z, f, dy) {
  const pos = [], col = [];
  const nieve = new THREE.Color(0xeaf1f9), roca = new THREE.Color(0x8fa3bc), bajo = new THREE.Color(0xb3c5da), sombra = new THREE.Color(0xc5d3e4);
  const arm = [[2, 22, 0.4], [5, 11, 1.9], [11, 5, 0.7], [23, 2.2, 2.6]];
  const y = (x) => arm.reduce((s, [k, a, fa]) => s + a * Math.sin(2 * Math.PI * k * x / P + fa), 0);
  const tri = (a, b, c, ca, cb = ca, cc = ca) => { pos.push(...a, ...b, ...c); for (const q of [ca, cb, cc]) col.push(q.r, q.g, q.b); };
  const N = 300;
  for (let i = 0; i < N; i++) {
    const xa = -P + (2 * P * i) / N, xb = -P + (2 * P * (i + 1)) / N, ya = y(xa), yb = y(xb);
    // (la cara que mira al sol, más clara; la otra, en sombra)
    const cara = yb > ya ? sombra : nieve;
    tri([xa, ya - 16, 0], [xb, yb - 16, 0], [xb, yb, 0], bajo, bajo, cara);
    tri([xa, ya - 16, 0], [xb, yb, 0], [xa, ya, 0], bajo, cara, cara);
    tri([xa, -260, 0], [xb, -260, 0], [xb, yb - 16, 0], bajo);
    tri([xa, -260, 0], [xb, yb - 16, 0], [xa, ya - 16, 0], bajo);
  }
  // canales de roca que bajan de las cumbres
  let q = 31;
  const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let i = 0; i < 70; i++) {
    const x0 = r() * P, largo = 6 + r() * 14, ancho = 0.8 + r() * 1.8;
    for (const off of [-P, 0]) {
      const x = x0 + off, yt = y(x) - 1.5 - r() * 3;
      tri([x - ancho, yt, 0.05], [x + ancho * 0.4, yt, 0.05], [x + (r() - 0.5) * 3, yt - largo, 0.05], roca, roca, bajo);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  m.position.z = z;
  Object.assign(m.userData, { P, f, dy });
  scene.add(m);
  return m;
}
const bosques = [
  crearSierra(1600, -420, 0.06, 70),
  crearBosque(700, -210, 0xd3e0ee, 0xa9bdd4, 0x5f7f86, 170, [[3, 5, 0], [8, 2.5, 1], [17, 1.2, 2]], 0.16, 22, 150, 22, 0.9),
  crearBosque(400, -125, 0xe8f0f8, 0xbccde0, 0x2f5a4c, 120, [[4, 4, 0.3], [9, 2, 1.7], [19, 1, 0.9]], 0.3, 6, 280, 45),
];

// 29/11: la telesilla, detrás de la pista: postes cada 46 m, dos cables y las
// sillas subiendo y bajando despacio (se mueven siempre igual: no marea).
const TELE_Z = -24, TELE_ALTO = 12, TELE_CADA = 46, SILLA_CADA = 13, SILLA_V = 2.2;
const matPoste = new THREE.MeshLambertMaterial({ color: 0x5c6676 });
const geoPoste = new THREE.CylinderGeometry(0.22, 0.34, TELE_ALTO, 8); geoPoste.translate(0, TELE_ALTO / 2, 0);
const geoBrazo = new THREE.BoxGeometry(0.34, 0.34, 4.4);
const postes = [], sillas = [];
const cablePos = new Float32Array(2 * 3 * 4 * 2 * 3);   // (2 cables × 3 tramos × 4 trozos × 2 puntos)
const cableGeo = new THREE.BufferGeometry();
cableGeo.setAttribute("position", new THREE.BufferAttribute(cablePos, 3));
const cable = new THREE.LineSegments(cableGeo, new THREE.LineBasicMaterial({ color: 0x3c4352 }));
cable.frustumCulled = false;
scene.add(cable);
const cimaX = (k) => k * TELE_CADA + 20;
const cimaY = (k) => suelo(cimaX(k)) + TELE_ALTO;
// (cada cable, recto entre poste y poste, con algo de comba)
function cableY(x) {
  const k = Math.floor((x - 20) / TELE_CADA), u = (x - cimaX(k)) / TELE_CADA;
  return cimaY(k) + (cimaY(k + 1) - cimaY(k)) * u - 0.8 * Math.sin(Math.PI * u);
}
function hacerSilla() {
  const g = new THREE.Group();
  const m = hayModelo("obstaculos/telesilla") ? plantar("obstaculos/telesilla", 2.3, 0, 0, Math.PI / 2, 2.4, 0) : null;
  if (m) { const caja = new THREE.Box3().setFromObject(m); m.position.y -= caja.max.y; g.add(m); }
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.9), matPoste); b.position.y = -2; g.add(b); }
  scene.add(g);
  return g;
}
let teleT = 0;
function moverTelesilla(dt, camX) {
  if (NIV && camX > NIV.largo - 40) { cable.visible = false; for (const p of postes) p.visible = false; for (const si of sillas) si.visible = false; return; }
  cable.visible = true;
  teleT += dt;
  if (!postes.length) for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geoPoste, matPoste));
    const b = new THREE.Mesh(geoBrazo, matPoste); b.position.y = TELE_ALTO; g.add(b);
    scene.add(g); postes.push(g);
  }
  if (!sillas.length) for (let i = 0; i < 20; i++) sillas.push(hacerSilla());
  const k0 = Math.floor((camX - 70 - 20) / TELE_CADA);
  postes.forEach((p, i) => { const k = k0 + i; p.visible = true; p.position.set(cimaX(k), suelo(cimaX(k)), TELE_Z); });
  // los dos cables (a cada lado del poste)
  let v = 0;
  for (const dz of [-2, 2]) for (let k = k0; k < k0 + 3; k++) for (let j = 0; j < 4; j++) {
    const xa = cimaX(k) + (TELE_CADA * j) / 4, xb = cimaX(k) + (TELE_CADA * (j + 1)) / 4;
    cablePos.set([xa, cableY(xa), TELE_Z + dz, xb, cableY(xb), TELE_Z + dz], v * 3); v += 2;
  }
  cableGeo.setDrawRange(0, v);
  cableGeo.attributes.position.needsUpdate = true;
  // las sillas: las de un lado suben (hacia atrás) y las del otro bajan
  const desde = camX - 70, fase = (teleT * SILLA_V) % SILLA_CADA;
  sillas.forEach((si, i) => {
    const sube = i % 2 === 0, j = i >> 1;
    let x = Math.floor(desde / SILLA_CADA) * SILLA_CADA + j * SILLA_CADA + (sube ? SILLA_CADA - fase : fase) + (sube ? 0 : SILLA_CADA / 2);
    si.visible = true;
    si.position.set(x, cableY(x), TELE_Z + (sube ? -2 : 2));
  });
}

// Un modelo del juego puesto a su altura (en metros), con la base en el suelo.
function plantar(clave, alto, x, z, giroY = 0, anchoMax = Infinity, y = null) {
  if (!hayModelo(clave)) return null;
  const m = modeloConContorno(clave);
  m.rotation.y = giroY;
  let caja = new THREE.Box3().setFromObject(m);
  const tam = new THREE.Vector3(); caja.getSize(tam);
  m.scale.multiplyScalar(Math.min(alto / Math.max(tam.y, 0.01), anchoMax / Math.max(tam.x, 0.01)));
  caja = new THREE.Box3().setFromObject(m);
  m.position.set(x - (caja.min.x + caja.max.x) / 2, (y === null ? suelo(x) : y) - caja.min.y, z - (caja.min.z + caja.max.z) / 2);
  return m;
}

// La nieve: trozos de 50 m con la cara de delante (azulada, más oscura
// abajo), la parte de arriba (blanca) y un filo para que se lea bien.
const TROZO = 50, PASO = 0.5;
// 29/11/2026: Isidro: «muy poco detallado, sobre todo el fondo y la nieve».
// La nieve lleva ahora una textura (manchas suaves, grano y algún brillo
// quieto, que se repite sin costuras), el borde de arriba con volumen (un
// filo blanco y su sombrita azul debajo) y capas en la pared, como la nieve
// que se va acumulando, ondulando un poco.
const texNieve = (() => {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d"), img = x.createImageData(N, N), d = img.data;
  let q = 12345;
  const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  // (ondas con frecuencias enteras: la textura empalma consigo misma)
  const ondas = [];
  for (let i = 0; i < 14; i++) ondas.push([1 + Math.floor(r() * 3), Math.floor(r() * 5) - 2, r() * 6.28, 1 / (1 + i * 0.5)]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let v = 0;
    for (const [a, b, f, amp] of ondas) v += amp * Math.sin((2 * Math.PI * (a * i + b * j)) / N + f);
    const k = 0.955 + v * 0.011 + (r() - 0.5) * 0.022;
    const o = (j * N + i) * 4;
    d[o] = 255 * Math.min(1, k * 0.975); d[o + 1] = 255 * Math.min(1, k * 0.99); d[o + 2] = 255 * Math.min(1, k * 1.02); d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  // brillos quietos (no parpadean)
  for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,255,255,${0.6 + r() * 0.4})`; x.fillRect(r() * N, r() * N, 1.3, 1.3); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
})();
const matNieve = new THREE.MeshBasicMaterial({ vertexColors: true, map: texNieve });
const geoRocaCara = new THREE.DodecahedronGeometry(1, 0);
const matRocaCara = new THREE.MeshLambertMaterial({ color: 0x8a99ae, flatShading: true });
const matNieveCap = new THREE.MeshBasicMaterial({ color: 0xf6f9fd });
const matFilo = new THREE.MeshBasicMaterial({ color: 0x96b0d4 });
// La pared de nieve por capas: a cuántos metros por debajo del borde y de qué
// color (el filo blanco, su sombra, la cara iluminada y las capas azuladas).
const CAPAS = [[0, 0xffffff], [0.14, 0xf7fafd], [0.9, 0xcbdcee], [1.8, 0xedf3fa], [3.6, 0xe6eef8], [4.3, 0xc3d5ea], [5.3, 0xe3ecf7],
  [8.8, 0xdbe6f3], [9.9, 0xb9cde5], [11.2, 0xd6e2f0], [16, 0xcbd9ea], [18.5, 0xaec4de], [60, 0x9bb4d3]].map(([h, c]) => [h, new THREE.Color(c)]);
const ola = (x) => 0.45 * Math.sin(x / 9.3) + 0.3 * Math.sin(x / 3.9 + 1.1) + 0.2 * Math.sin(x / 1.7 + 2.3);
// 29/11: lo que da vida a la pista (con su propio azar, para no mover los
// montones y los tacos de sitio): las balizas naranjas del borde, banderines
// a la entrada de los trampolines, animales de las Rocosas en la nieve de
// atrás (ciervo, alce, oso) y algún niño con su fuerte de nieve.
const texBaliza = (() => {
  const c = document.createElement("canvas"); c.width = 4; c.height = 64;
  const x = c.getContext("2d");
  for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? "#1c2330" : "#ff7a1a"; x.fillRect(0, k * 8, 4, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const geoBaliza = new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6); geoBaliza.translate(0, 0.95, 0);
const matBaliza = new THREE.MeshLambertMaterial({ map: texBaliza });
const geoBandera = new THREE.BufferGeometry();
geoBandera.setAttribute("position", new THREE.Float32BufferAttribute([0, 1.95, 0, 0, 1.35, 0, 0.85, 1.7, 0], 3));
const matBanderaR = new THREE.MeshBasicMaterial({ color: 0xd8342c, side: THREE.DoubleSide });
const matBanderaA = new THREE.MeshBasicMaterial({ color: 0x2a5ad8, side: THREE.DoubleSide });
const matPalo = new THREE.MeshLambertMaterial({ color: 0xe8ecf2 });
const ANIMALES = [["obstaculos/ciervo", 1.9], ["obstaculos/alce", 2.3], ["obstaculos/oso_pardo", 1.6], ["obstaculos/ciervo", 1.8]];
function decorar(grupo, x0, hasta) {
  const rd = rngDe(semillaCosas * 3571 + x0 * 7 + 5);
  // balizas cada 24-34 m, al borde de la pista
  for (let x = x0 + rd() * 24; x < hasta; x += 24 + rd() * 10) {
    const b = new THREE.Mesh(geoBaliza, matBaliza);
    b.position.set(x, suelo(x) - 0.05, -2.6);
    grupo.add(b);
  }
  // banderines a la entrada y en el labio de cada trampolín
  for (const f of rasgos) {
    if (f.x0 < x0 || f.x0 >= x0 + TROZO) continue;
    for (const [x, mat] of [[f.x0 - f.largo - 1.5, matBanderaR], [f.x0 - 0.3, matBanderaA]]) {
      const palo = new THREE.Mesh(geoBaliza, matPalo);
      palo.position.set(x, suelo(x) - 0.05, -2.2);
      grupo.add(palo);
      const ban = new THREE.Mesh(geoBandera, mat);
      ban.position.set(x, suelo(x) - 0.05, -2.2);
      grupo.add(ban);
    }
  }
  // un animal de vez en cuando en la nieve de atrás, de lado
  if (rd() < 0.38) {
    const [clave, alto] = ANIMALES[Math.floor(rd() * ANIMALES.length)];
    const x = x0 + 8 + rd() * (TROZO - 16);
    if (x < hasta) { const m = plantar(clave, alto, x, -12 - rd() * 5, rd() < 0.5 ? Math.PI / 2 : -Math.PI / 2, 4); if (m) grupo.add(m); }
  }
  // un niño con su fuerte de nieve, más de tarde en tarde
  if (rd() < 0.14) {
    const x = x0 + 10 + rd() * (TROZO - 20);
    if (x < hasta) {
      const f = plantar("obstaculos/fuerte_nieve", 1.3, x, -8.5, 0, 3.2); if (f) grupo.add(f);
      const k = plantar("obstaculos/nino_nieve", 1.25, x + 2.2, -8, -0.5, 1.2); if (k) grupo.add(k);
    }
  }
}
const trozos = new Map();
function crearTrozo(i) {
  rnd = rngDe(semillaCosas * 7919 + i * 104729 + 13);
  const x0 = i * TROZO, pos = [], col = [], uv = [], filo = [];
  const n = TROZO / PASO;
  const U = 1 / 13;   // (la textura se repite cada 13 m)
  const quad = (a, b, c, d, ca, cb, cc, cd, ua, ub, uc, ud) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (const q of [ca, cb, cc, ca, cc, cd]) col.push(q.r, q.g, q.b);
    for (const q of [ua, ub, uc, ua, uc, ud]) uv.push(q[0], q[1]);
  };
  // La parte de arriba, de delante (blanca) al fondo (azulada), hasta 16 m atrás.
  const FONDO = [[2, new THREE.Color(0xfbfdff)], [-2.5, new THREE.Color(0xf2f7fc)], [-8, new THREE.Color(0xe0eaf5)], [-16, new THREE.Color(0xd5e2f0)], [-34, new THREE.Color(0xc6d6e8)]];
  let ya = suelo(x0);
  for (let k = 0; k < n; k++) {
    const xa = x0 + k * PASO, xb = xa + PASO, yb = suelo(xb);
    // la pared de delante, por capas (las de abajo ondulan un poco)
    const oa = ola(xa), ob = ola(xb);
    for (let c = 0; c < CAPAS.length - 1; c++) {
      const [h1, c1] = CAPAS[c], [h2, c2] = CAPAS[c + 1];
      const w1 = h1 >= 3 ? 1 : 0, w2 = h2 >= 3 ? 1 : 0;
      const a1 = ya - h1 - oa * w1, a2 = ya - h2 - oa * w2, b1 = yb - h1 - ob * w1, b2 = yb - h2 - ob * w2;
      quad([xa, a1, 2], [xa, a2, 2], [xb, b2, 2], [xb, b1, 2], c1, c2, c2, c1,
        [xa * U, a1 * U], [xa * U, a2 * U], [xb * U, b2 * U], [xb * U, b1 * U]);
    }
    // la parte de arriba
    for (let c = 0; c < FONDO.length - 1; c++) {
      const [z1, c1] = FONDO[c], [z2, c2] = FONDO[c + 1];
      quad([xa, ya, z1], [xb, yb, z1], [xb, yb, z2], [xa, ya, z2], c1, c1, c2, c2,
        [xa * U, z1 * U], [xb * U, z1 * U], [xb * U, z2 * U], [xa * U, z2 * U]);
    }
    filo.push(xa, ya - 0.1, 2.02, xa, ya - 0.24, 2.02, xb, yb - 0.24, 2.02, xa, ya - 0.1, 2.02, xb, yb - 0.24, 2.02, xb, yb - 0.1, 2.02);   // (bajo el filo blanco: que se lea bien por dónde va la pista)
    ya = yb;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const gf = new THREE.BufferGeometry();
  gf.setAttribute("position", new THREE.Float32BufferAttribute(filo, 3));
  const grupo = new THREE.Group();
  grupo.add(new THREE.Mesh(g, matNieve));
  grupo.add(new THREE.Mesh(gf, matFilo));
  // Rocas asomando en la cara de la nieve y en los cortados de los trampolines.
  const roca = (x, y, r) => {
    const m = new THREE.Mesh(geoRocaCara, matRocaCara);
    m.position.set(x, y, 2.15); m.scale.set(r * (1 + rnd() * 0.6), r, 0.35); m.rotation.z = rnd() * 3;
    grupo.add(m);
    const cap = new THREE.Mesh(geoRocaCara, matNieveCap);
    cap.position.set(x, y + r * 0.62, 2.3); cap.scale.set(r * 1.1, r * 0.25, 0.3);
    grupo.add(cap);
  };
  for (let k = 0; k < 4; k++) { const x = x0 + rnd() * TROZO, y = suelo(x) - 3 - rnd() * 14, rr = 0.7 + rnd() * 1.1; if (k < 2) roca(x, y - 4, rr * 0.55); else { rnd(); rnd(); } }   // (29/11: menos, más pequeñas y más abajo; los rnd() de más, para no mover de sitio lo demás)
  for (const f of rasgos) if (f.x0 >= x0 && f.x0 < x0 + TROZO) {
    const alto = f.alto + f.caida;
    for (let k = 0; k < 4; k++) roca(f.x0 + 0.4 + rnd() * 0.6, suelo(f.x0 + 1) + alto * (0.15 + 0.22 * k), 0.8 + rnd() * 0.6);
  }
  // Pinos, algún muñeco de nieve y los carteles de COLORADO detrás de la pista
  // (en la plaza del final, nada: ahí está la ciudad).
  const hasta = NIV ? Math.min(x0 + TROZO, NIV.largo - 30) : x0 + TROZO;
  let x = x0 + 3 + rnd() * 6;
  while (x < hasta) {
    const r = rnd();
    const nombre = r < 0.06 ? "obstaculos/cartel_colorado" : r < 0.85 ? "obstaculos/pino_nevado" : "obstaculos/munieco_nieve";
    if (nombre.includes("cartel")) {
      const m = plantar(nombre, 3.4, x, -3.4, 0, 5);
      if (m) grupo.add(m);
    } else if (hayModelo(nombre)) {
      const p = modeloConContorno(nombre);
      p.scale.setScalar(nombre.includes("pino") ? 1.0 + rnd() * 0.7 : 1.2);
      p.position.set(x, suelo(x) - 0.2, -4 - rnd() * 5);
      grupo.add(p);
    }
    x += 4 + rnd() * 8;
  }
  decorar(grupo, x0, hasta);
  scene.add(grupo);
  trozos.set(i, grupo);
  ponerCosas(x0);
}
function quitarTrozo(i) {
  const g = trozos.get(i);
  g.traverse((o) => { if (o.isMesh && o.geometry && (o.material === matNieve || o.material === matFilo)) o.geometry.dispose(); });
  scene.remove(g);
  trozos.delete(i);
}

// ---------------------------------------------------------------- tacos, montones y rocas
const texTaco = new THREE.CanvasTexture(lienzo("taco"));
texTaco.colorSpace = THREE.SRGBColorSpace;
const matTaco = new THREE.SpriteMaterial({ map: texTaco });
let tacos = [], obstaculos = [], motos = [];
// ---- la moto de nieve (piezas sencillas: se ve pequeña, de lado) ----
const matMotoRojo = new THREE.MeshLambertMaterial({ color: 0xc8302a });
const matMotoBlanco = new THREE.MeshLambertMaterial({ color: 0xf4f6fa });
const matMotoNegro = new THREE.MeshLambertMaterial({ color: 0x23262e });
const matMotoMetal = new THREE.MeshLambertMaterial({ color: 0xb8c0cc });
const matMotoCristal = new THREE.MeshLambertMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.75 });
const matMotoLuz = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
// (patines: el material de los patines de delante; montada, son los esquís
// que se ponen en VERDE cuando conviene soltar)
function hacerMoto(patines = matMotoMetal) {
  const g = new THREE.Group();
  const caja = (w, h, d, mat, x, y, z = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z); m.rotation.z = rz; g.add(m); return m;
  };
  caja(1.25, 0.28, 0.52, matMotoNegro, -0.4, 0.2);                 // la oruga
  for (const xr of [-0.9, -0.4, 0.1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 12), matMotoMetal); r.rotation.x = Math.PI / 2; r.position.set(xr, 0.2, 0); g.add(r); }
  for (const z of [-0.3, 0.3]) {                                    // los patines de delante
    caja(1.0, 0.06, 0.12, patines, 0.75, 0.03, z);
    caja(0.28, 0.06, 0.12, patines, 1.33, 0.1, z, 0.55);
    caja(0.06, 0.36, 0.06, matMotoMetal, 0.7, 0.2, z);
  }
  caja(1.75, 0.34, 0.64, matMotoRojo, 0.1, 0.48);                   // la carrocería
  caja(0.62, 0.3, 0.6, matMotoRojo, 0.86, 0.42, 0, -0.42);           // el morro
  caja(1.78, 0.07, 0.66, matMotoBlanco, 0.1, 0.36);                 // la franja blanca
  caja(0.95, 0.14, 0.5, matMotoNegro, -0.36, 0.71);                 // el asiento
  caja(0.07, 0.36, 0.5, matMotoCristal, 0.56, 0.84, 0, -0.5);       // el parabrisas
  caja(0.06, 0.06, 0.74, matMotoMetal, 0.42, 0.86);                 // el manillar
  caja(0.05, 0.12, 0.22, matMotoLuz, 1.1, 0.5, 0, -0.42);           // el faro
  return g;
}
const motoMontada = hacerMoto(null);   // (los patines se ponen al montar el esquiador)
motoMontada.visible = false;
// Dónde están: lejos de los trampolines y de su vuelo.
let motoSitios = [];
function sitioMoto(k) {
  if (motoSitios[k] !== undefined) return motoSitios[k];
  let x = NIV ? (k < MOTO_EN.length ? MOTO_EN[k] : Infinity) : 350 + 550 * k;
  if (NIV && x > NIV.largo - 160) x = Infinity;
  // (en la nieve, nunca donde se pasa volando: en el primer tramo largo entre
  // donde cae un salto y el trampolín siguiente, 16 m antes de este; los
  // vuelos miden 75-95 m, y yendo muy rápido se cae algo más lejos)
  // (se mira solo hasta 500 m más allá: si no hay un tramo de 45 m, el más
  // largo que haya)
  if (x !== Infinity) {
    const base = x;
    prepararRasgos(base + 900);
    let mejor = null;
    const n = rasgos.length;
    for (let i = 0; i < n && rasgos[i].x0 < base + 500; i++) {
      const sig = rasgos[i + 1], desde = finVuelo(rasgos[i]);
      const hasta = sig ? sig.x0 - sig.largo : NIV ? NIV.largo - 160 : desde + 200;
      if (hasta - 16 < base) continue;
      if (hasta - desde >= 45) { mejor = hasta; break; }
      if (!mejor || hasta - desde > mejor.hueco) mejor = { hasta, hueco: hasta - desde };
    }
    x = mejor === null ? (NIV ? Infinity : base) : typeof mejor === "number" ? mejor - 16 : mejor.hasta - 16;
  }
  return (motoSitios[k] = x);
}
// (lo que viene detrás de cada moto, hasta donde dura, es suyo: ahí no van
// los montones de siempre sino cosas para romper)
// (y en los 40 m de antes, nada que obligue a saltar: se pasaría por encima)
const MOTO_TRAMO = 380;
function cercaDeMoto(x) {
  for (let k = 0; ; k++) { const m = sitioMoto(k); if (m === Infinity || m > x + 40) return false; if (x > m - 40 && x < m + MOTO_TRAMO) return true; }
}
// Dónde cae un trampolín yendo a v (lo más rápido, para la moto).
function finVueloV(f, v) {
  const k = "fin" + v;
  if (f[k] === undefined) {
    const a = Math.atan(pendiente(f.x0 - 0.12));
    const pts = arco(f.x0, suelo(f.x0), v * Math.cos(a), v * Math.sin(a), f.x0 + 250);
    f[k] = pts.length ? pts[pts.length - 1].x : f.x0 + 40;
  }
  return f[k];
}
// Dónde van las cosas para romper: en la nieve entre los saltos (pasado de
// donde se cae yendo en moto a todo lo que da), cada 10-14 m.
let rompibles = [];
function sitiosRompibles(k) {
  if (rompibles[k]) return rompibles[k];
  const m = sitioMoto(k), xs = [];
  if (m !== Infinity) {
    const tramos = [];
    // (solo los trampolines de su tramo: sin fin, la lista crece al mirarla)
    const n = rasgos.length;
    for (let i = 0; i < n && rasgos[i].x0 < m + MOTO_TRAMO; i++) {
      const sig = rasgos[i + 1];
      const a = finVueloV(rasgos[i], MOTO_VMAX) + 6, b = sig ? sig.x0 - sig.largo - 4 : NIV ? NIV.largo - 120 : a + 120;
      if (b > m + 6 && a < m + MOTO_TRAMO) tramos.push([Math.max(a, m + 30), Math.min(b, m + MOTO_TRAMO)]);
    }
    const r = rngDe(semillaCosas * 31 + k * 977);
    for (const [a, b] of tramos) for (let x = a + 2 + r() * 4; x < b; x += 10 + r() * 4) xs.push(x);
  }
  return (rompibles[k] = xs);
}
function ponerMoto(x) {
  const m = hacerMoto();
  m.scale.setScalar(ESCALA);
  m.position.set(x, suelo(x), 0);
  m.rotation.z = Math.atan(pendiente(x));
  scene.add(m);
  motos.push({ x, m, cogida: false });
}
function ponerTaco(x, y, de = "") {
  const s = new THREE.Sprite(matTaco);
  s.scale.setScalar(1.3);
  s.position.set(x, y, 0.4);
  scene.add(s);
  tacos.push({ x, y, s, cogido: false, pop: 0, de, tam: 1.3 });
}
// Los premios del nivel: los esquís de Denver (el objeto de la ciudad) y las
// chapas de campaña. Quietos, como los tacos, y algo más grandes.
const matPremio = {};
function ponerPremio(x, y, tipo, i) {
  const nombre = tipo === "chapa" ? "chapa" : NIV.objeto || "esquis";
  if (!matPremio[nombre]) {
    const t = new THREE.CanvasTexture(lienzo(nombre)); t.colorSpace = THREE.SRGBColorSpace;
    matPremio[nombre] = new THREE.SpriteMaterial({ map: t });
  }
  const s = new THREE.Sprite(matPremio[nombre]);
  const tam = tipo === "chapa" ? 2.0 : 1.8;
  s.scale.setScalar(tam);
  s.position.set(x, y, 0.45);
  scene.add(s);
  tacos.push({ x, y, s, cogido: false, pop: 0, de: tipo, premio: tipo, i, tam });
}
// 16/11 (4): Isidro: «los tacos se alinean y se mueven según el salto que he
// hecho; tienen que estar fijos, pero acordes con el salto». Ya no se mueven
// nunca: cada arco se dibuja de antemano con el vuelo de un salto bueno (a
// V_TACOS). Si vas lento o muy rápido, o saltas a destiempo, se te escapan.
function arco(x, y, vx, vy, hastaX) {
  const pts = [];
  for (let k = 1; k < 600; k++) {
    vy -= G / 120; x += vx / 120; y += vy / 120;
    if (y <= suelo(x) || x > hastaX) break;
    pts.push({ x, y });
  }
  return pts;
}
function alturaEn(pts, x) {
  let m = null;
  for (const p of pts) if (!m || Math.abs(p.x - x) < Math.abs(m.x - x)) m = p;
  return m && Math.abs(m.x - x) < 0.5 ? m.y : null;
}
const matRoca = new THREE.MeshLambertMaterial({ color: 0x7a7a84, flatShading: true });
const matRocaNieve = new THREE.MeshLambertMaterial({ color: 0xf4f8fc, flatShading: true });
function hacerRoca() {
  const g = new THREE.Group();
  const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), matRoca);
  r.scale.set(1.3, 0.95, 1); r.position.y = 0.55; r.rotation.set(rnd(), rnd(), rnd());
  g.add(r);
  const n = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), matRocaNieve);
  n.scale.set(1.6, 0.4, 1.2); n.position.y = 1.15;
  g.add(n);
  return g;
}
// (nada de montones en los 40 m antes de un trampolín, que saltarlos te haría
// pasar el trampolín por encima, ni debajo de su vuelo, donde no se tocan)
function finVuelo(f) {
  if (f.fin === undefined) {
    const a = Math.atan(pendiente(f.x0 - 0.12));
    const pts = arco(f.x0, suelo(f.x0), V_TACOS * Math.cos(a), V_TACOS * Math.sin(a), f.x0 + 200);
    f.fin = pts.length ? pts[pts.length - 1].x : f.x0 + 30;
  }
  return f.fin;
}
// (29/11: el bot caía de un trampolín más rápido de lo normal y se encontraba
// un montón a 5 m: ni tiempo de verlo. Ahora nada hasta 14 m pasado donde se
// cae yendo lo más rápido posible; si se cae antes, hay más sitio. Lo que
// queda debajo del vuelo no molesta: se pasa por encima o, al caer, se aplasta.)
function cercaDeTrampolin(x) { return rasgos.some((f) => x > f.x0 - f.largo - 30 && x < finVueloV(f, V_MAX) + 14); }
let sigueDesde = 0;   // (donde puede ir lo siguiente: un montón cerca del final de un trozo aparta el primero del siguiente)
function ponerCosas(x0) {
  if (x0 < 40) return;
  // Un arco de tacos por el vuelo de cada trampolín (en el nivel, con un
  // esquí de Denver al principio del vuelo o una chapa al final, donde solo
  // se llega con buena velocidad) y, por la nieve, filas de tacos, montones,
  // rocas y trineos (con tacos encima: el premio por saltarlos).
  for (const f of rasgos) {
    if (f.x0 < x0 || f.x0 >= x0 + TROZO) continue;
    // (el vuelo del trampolín sin tocar nada: te lanza él)
    // (el primer segundo y medio del vuelo: más allá, cada velocidad cae en un sitio)
    const a = Math.atan(pendiente(f.x0 - 0.12));
    const pts = arco(f.x0, suelo(f.x0), V_TACOS * Math.cos(a), V_TACOS * Math.sin(a), f.x0 + 60);
    const sitios = [];
    for (let i = 12; i < Math.min(pts.length, 190); i += 20) if (pts[i].y > suelo(pts[i].x) + 1.6) sitios.push(pts[i]);
    sitios.forEach((p, k) => {
      if (NIV && f.objeto !== undefined && k === Math.min(2, sitios.length - 1) && !tengoObjeto(f.objeto)) ponerPremio(p.x, p.y + 1.4, "objeto", f.objeto);
      // (la chapa, a casi un segundo de vuelo: solo llega quien va a buena velocidad)
      else if (NIV && f.chapa !== undefined && k === Math.min(4, sitios.length - 1) && k > 2) ponerPremio(p.x, p.y + 1.4, "chapa", f.chapa);
      else ponerTaco(p.x, p.y + 1.4, "trampolin");
    });
  }
  // La moto de nieve, si toca en este trozo.
  for (let k = 0; ; k++) {
    const m = sitioMoto(k);
    if (m === Infinity || m >= x0 + TROZO) break;
    if (m >= x0) ponerMoto(m);
  }
  const hasta = NIV ? Math.min(x0 + TROZO, NIV.largo - 110) : x0 + TROZO;
  let x = Math.max(x0 + 6 + rnd() * 8, sigueDesde), pareja = false;
  while (x < hasta) {
    if (!cercaDeTrampolin(x) && !cercaDeMoto(x)) {
      const r = rnd();
      if (r < 0.85) {   // (29/11: 0,7 → 0,85: había pocas cosas que saltar, unas 11 en toda la bajada)
        // (lo de la calle de Denver: el montón de nieve, el trineo y la roca)
        const tipo = r < 0.2 ? "roca" : r < 0.34 ? "trineo" : "monton";
        if (ponerObstaculo(x, tipo)) {
          // (el vuelo de un salto dado 0,3 s antes del montón)
          const xj = x - 0.3 * V_TACOS * Math.cos(Math.atan(pendiente(x))), aj = Math.atan(pendiente(xj));
          const pts = arco(xj, suelo(xj), V_TACOS * Math.cos(aj) - IMPULSO * Math.sin(aj), V_TACOS * Math.sin(aj) + IMPULSO * Math.cos(aj), x + 6);
          for (let k = -1; k <= 3; k += 2) { const y = alturaEn(pts, x + k); if (y !== null) ponerTaco(x + k, y + 1.4, "monton"); }
          // 29/11: o una pareja muy junta (un salto pasa las dos) o el
          // siguiente donde da tiempo a caer del salto y verlo venir.
          if (rnd() < 0.22 && !pareja) { pareja = true; x += 5 + rnd() * 2; continue; }
          pareja = false;
          x += 30 + rnd() * 16;
          continue;
        }
      } else {
        for (let k = 0; k < 4; k++) ponerTaco(x + k * 2.2, suelo(x + k * 2.2) + 1.3);
      }
    }
    x += 11 + rnd() * 13;
  }
  sigueDesde = x;
  // Detrás de cada moto, cosas para romper (si la has perdido, se saltan).
  for (let k = 0; ; k++) {
    const m = sitioMoto(k);
    if (m === Infinity || m > x0 + TROZO) break;
    for (const xr of sitiosRompibles(k)) {
      if (xr < x0 || xr >= x0 + TROZO || (NIV && xr > NIV.largo - 110)) continue;
      const r = rnd();
      ponerObstaculo(xr, r < 0.3 ? "roca" : r < 0.55 ? "trineo" : "monton");
    }
  }
}
function ponerObstaculo(x, tipo) {
  let m = null;
  if (tipo === "roca") m = hacerRoca();
  else if (tipo === "trineo") m = plantar("obstaculos/trineo", 1.0, 0, 0, 0, 2.0, 0);
  if (!m && hayModelo("obstaculos/monton_nieve")) { m = modeloConContorno("obstaculos/monton_nieve"); m.scale.setScalar(1.3); tipo = "monton"; }
  if (!m) return null;
  if (tipo === "trineo") { m.position.x += x; m.position.y += suelo(x) - 0.05; }
  else m.position.set(x, suelo(x) - 0.05, 0);
  m.rotation.z = Math.atan(pendiente(x));
  scene.add(m);
  const ob = { x, alto: tipo === "roca" ? 1.2 : tipo === "trineo" ? 1.0 : 1.05, m, tocado: false };
  obstaculos.push(ob);
  return ob;
}

// ---------------------------------------------------------------- la meta
// La plaza del Capitolio de Colorado al pie de la ladera: el Capitolio de la
// cúpula de oro al fondo, el arco de Denver y la bandera de cuadros en la
// meta, el oso azul asomado y, más lejos, la torre del reloj y la Union
// Station (los mismos modelos de la calle de Denver).
let metaGrupo = null;
function ponerMeta() {
  if (metaGrupo) { scene.remove(metaGrupo); metaGrupo = null; }
  if (!NIV) return;
  const L = NIV.largo, yP = suelo(L);
  metaGrupo = new THREE.Group();
  // el suelo de la plaza y del valle, detrás de la pista
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(520, 110), new THREE.MeshBasicMaterial({ color: 0xe8f0f8 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(L + 120, yP - 0.03, -65);
  metaGrupo.add(plaza);
  const poner = (m) => { if (m) metaGrupo.add(m); };
  poner(plantar("denver/capitolio_colorado", 40, L + 34, -44, 0, 70, yP));
  poner(plantar("denver/arco_denver", 9, L + 2, -7, 0, 16, yP));
  poner(plantar("obstaculos/bandera_cuadros", 4.5, L, -1.6, 0, 6, yP));
  poner(plantar("denver/oso_azul", 9, L + 19, -12, 0, 10, yP));
  poner(plantar("denver/union_station_den", 18, L + 112, -72, 0, 60, yP));
  poner(plantar("denver/torre_daniels", 46, L - 36, -78, 0, 14, yP));
  scene.add(metaGrupo);
}

// ---------------------------------------------------------------- la nieve que salta (partículas)
// Bolitas de nieve que salen, suben un poco y se deshacen poco a poco (nada
// parpadea: solo se van aclarando).
const texCopo = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d");
  const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.6, "rgba(240,246,252,0.8)"); gr.addColorStop(1, "rgba(230,240,250,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const particulas = [];
for (let i = 0; i < 150; i++) {   // (29/11: 90 → 150: más nieve al girar y al caer)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texCopo, transparent: true, depthWrite: false }));
  s.visible = false;
  scene.add(s);
  particulas.push({ s, vida: 0, t: 1, vx: 0, vy: 0, tam: 1 });
}
let siguiente = 0;
function soltarNieve(x, y, vx, vy, vida, tam) {
  const p = particulas[siguiente];
  siguiente = (siguiente + 1) % particulas.length;
  p.s.visible = true; p.s.position.set(x, y, 0.8);
  Object.assign(p, { vida, t: 0, vx, vy, tam });
}
function nubeNieve(x, y, n, fuerza, tam) {
  for (let i = 0; i < n; i++) soltarNieve(x, y, (Math.random() - 0.5) * fuerza * 2, 1.5 + Math.random() * fuerza, 0.5 + Math.random() * 0.35, tam * (0.7 + Math.random() * 0.6));
}
function moverNieve(dt) {
  for (const p of particulas) {
    if (!p.s.visible) continue;
    p.t += dt;
    if (p.t >= p.vida) { p.s.visible = false; continue; }
    p.vy -= 6 * dt;
    p.s.position.x += p.vx * dt; p.s.position.y += p.vy * dt;
    const u = p.t / p.vida;
    p.s.material.opacity = 0.85 * (1 - u);
    p.s.scale.setScalar(p.tam * (0.6 + 0.8 * u));
  }
}

// ---------------------------------------------------------------- el esquiador
const esquiador = new THREE.Group();    // gira con la ladera y con las volteretas
esquiador.scale.setScalar(ESCALA);
scene.add(esquiador);
let personaje = null;
const matEsqui = new THREE.MeshLambertMaterial({ color: 0xc8302a });
const ROJO = new THREE.Color(0xc8302a), VERDE = new THREE.Color(0x2ac84a), NARANJA = new THREE.Color(0xe88a2a);
const esquis = [];
for (const z of [-0.17, 0.17]) {
  const e = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.13), matEsqui);
  e.position.set(0.1, 0.035, z);
  esquiador.add(e);
  const punta = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.13), matEsqui);
  punta.position.set(1.1, 0.1, z); punta.rotation.z = 0.5;
  esquiador.add(punta);
  esquis.push(e, punta);
}
// La moto montada, bajo el esquiador (sus patines, con el color de los esquís).
motoMontada.traverse((o) => { if (o.isMesh && !o.material) o.material = matEsqui; });
esquiador.add(motoMontada);
function ponerEnMoto(si) {
  motoMontada.visible = si;
  for (const e of esquis) e.visible = !si;
  if (personaje) personaje.object3D.position.set(si ? -0.3 : 0, si ? 0.34 : 0, 0);
}
// La que se suelta al acabarse (sigue sola un momento) o al romperse (da vueltas).
const motoSuelta = hacerMoto();
motoSuelta.scale.setScalar(ESCALA);
motoSuelta.visible = false;
scene.add(motoSuelta);
// (en el juego, el muñeco que lleves: el líder y la ropa de la tienda)
function vestir(crear) {
  if (personaje) esquiador.remove(personaje.object3D);
  personaje = crear ? crear() : createCharacter(null);
  // Postura fija de esquiar (Isidro: sin animar). Se pone con el muñeco sin
  // girar y ya no se toca.
  if (personaje.setEsquiPose) personaje.setEsquiPose(); else if (personaje.setJumpPose) personaje.setJumpPose(0.5);
  personaje.object3D.rotation.y = -Math.PI / 2;    // mira hacia donde baja (+x)
  esquiador.add(personaje.object3D);
}
// La sombra de donde vas a caer (en el aire).
const sombra = new THREE.Group();
const sombraM = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0x2a4a8a, transparent: true, opacity: 0.32, depthWrite: false }));
sombraM.rotation.x = -Math.PI / 2; sombraM.scale.set(1.6, 0.6, 1); sombraM.position.y = 0.06;
sombra.add(sombraM);
sombra.visible = false;
scene.add(sombra);

// Las huellas de los esquis (dos rayitas que se quedan en la nieve).
const MAXH = 260;
const huellaPos = new Float32Array(MAXH * 4 * 3);
const huellaGeo = new THREE.BufferGeometry();
huellaGeo.setAttribute("position", new THREE.BufferAttribute(huellaPos, 3));
huellaGeo.setDrawRange(0, 0);
scene.add(new THREE.LineSegments(huellaGeo, new THREE.LineBasicMaterial({ color: 0xa6bad6 })));
let huellaPts = [], huellaCorte = true;
// Copos que caen (pegados a la camara, por delante de todo).
const copos = [];
for (let i = 0; i < 85; i++) {   // (29/11: 55 → 85, y algunos más grandes y más claros)
  const grande = i % 6 === 0;
  const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: texCopo, transparent: true, depthWrite: false, opacity: grande ? 0.45 : 0.75, fog: false }));
  const t = grande ? 0.38 + Math.random() * 0.2 : 0.1 + Math.random() * 0.22;
  c.scale.set(t, t, 1);
  c.position.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 52, -20);
  c.userData.v = 1.2 + Math.random() * 1.8; c.userData.f = Math.random() * 6;
  camera.add(c);
  copos.push(c);
}

// La bola de nieve gigante que baja detrás.
const bola = new THREE.Group();
scene.add(bola);
function hacerBola() {
  let m;
  if (hayModelo("obstaculos/bola_nieve")) {
    m = modeloConContorno("obstaculos/bola_nieve");
    const caja = new THREE.Box3().setFromObject(m), tam = new THREE.Vector3();
    caja.getSize(tam);
    const k = (2 * BOLA_R) / Math.max(tam.x, tam.y, tam.z);
    m.scale.setScalar(k);
    const centro = new THREE.Vector3(); caja.getCenter(centro);
    m.position.set(-centro.x * k, -centro.y * k, -centro.z * k);
  } else {
    m = new THREE.Mesh(new THREE.IcosahedronGeometry(BOLA_R, 2), new THREE.MeshLambertMaterial({ color: 0xf4f8fc, flatShading: true }));
  }
  const giro = new THREE.Group();
  giro.add(m);
  bola.add(giro);
  bola.userData.giro = giro;
}

// ---------------------------------------------------------------- estado
const E = { fase: "nada", x: 0, y: 0, tacos: 0 };
let record = 0;
try { record = +localStorage.getItem("esqui_record") || 0; } catch (e) { /* sin guardar */ }
// (desde: para seguir desde el punto de control, con los tacos que llevabas)
function reiniciar(desde = 0, tacosIni = 0) {
  for (const t of tacos) scene.remove(t.s);
  for (const m of obstaculos) scene.remove(m.m);
  tacos = []; obstaculos = [];
  for (const i of [...trozos.keys()]) quitarTrozo(i);
  for (const p of particulas) p.s.visible = false;
  huellaPts = []; huellaCorte = true;
  semilla = NIV ? NIV.semilla : 7 + Math.floor(Math.random() * 100000);
  semillaCosas = NIV ? NIV.semilla : semilla;
  rasgos = []; rasgosHasta = 60; objSig = 0; chapaSig = 0; sigueDesde = 0;
  FIN = null;
  if (NIV) {
    const x0 = NIV.largo - 70;
    FIN = { x0, L: 55, h0: base0(x0), p0: (base0(x0 + 0.05) - base0(x0 - 0.05)) / 0.1 };
  }
  ponerMeta();
  bola.visible = true;
  esquiador.visible = true;
  const x0 = desde;
  Object.assign(E, {
    fase: "espera", x: x0, y: suelo(x0), s: desde ? 18 : 14, vx: 14, vy: 0, ang: Math.atan(pendiente(x0)), suelo: true,
    dedo: false, dedoT: 0, aL: 0, aLt: 0, giroAcum: 0, tumbo: 0, intocable: 0, salto: 0, buffer: 0, desdeTrampolin: false,
    tacos: tacosIni, vueltasTot: 0, choques: 0, perfectos: 0, combo: 0, comboMax: 0, t: desde ? 60 : 0,
    bx: x0 - BOLA_HUECO, bv: BOLA_V0, vRef: 14, camX: x0 + 7.5, camY: suelo(x0) - 11, camD: 0, rastro: 0, rastroBola: 0, aterriza: null,
    ayudaSalto: !!desde, ayudaVuelta: !!desde, controlHecho: !!desde, finT: 0, avisado: false,
    objs: new Set(), chps: new Set(), moto: 0, suelta: null,
  });
  for (const m of motos) scene.remove(m.m);
  motos = []; motoSitios = []; rompibles = [];
  ponerEnMoto(false);
  motoSuelta.visible = false;
  premiosPintados = "";
}

// ---------------------------------------------------------------- avisos en pantalla
const elMsg = $("esqMsg");
let msgHasta = 0;
function aviso(texto, sub = "", ms = 1100) { elMsg.innerHTML = texto + (sub ? `<small>${sub}</small>` : ""); elMsg.style.opacity = 1; msgHasta = performance.now() + ms; }
// Su voz de verdad (las frases de frases.js, de grabaciones de dominio
// público) con el texto abajo; con otro líder, solo el texto. Las de ánimo
// (prioridad 0) se quedan sin decir si ya está hablando.
const elVoz = $("esqVoz");
let vozHasta = 0;
function voz(frase, prio = 0) {
  decir(frase, prio, (dura) => {
    const sub = traduccion(frase, (NIV && NIV.lang) || "es");
    elVoz.innerHTML = `«${frase}»` + (sub ? `<small>${sub}</small>` : "");
    elVoz.style.opacity = 1;
    vozHasta = performance.now() + dura * 1000;
  }, 1600);
}
const capa = $("esqCapa");
function mostrarCapa(titulo, lineas, boton) {
  capa.querySelector("h1").textContent = titulo;
  $("esqTexto").innerHTML = lineas.map((l) => `<p>${l}</p>`).join("");
  $("esqBoton").textContent = boton;
  $("esqSalir").classList.add("esqOculto");
  capa.classList.remove("esqOculto");
}
const ocultarCapa = () => capa.classList.add("esqOculto");

// ---------------------------------------------------------------- física
function saltar() {
  if (!E.suelo || E.tumbo > 0) return false;
  // En el trampolín no se salta: te lanza él (y el vuelo sigue la línea de
  // tacos). El dedo puesto sirve para empezar la voltereta al despegar.
  if (rasgos.some((f) => E.x > f.x0 - f.largo - 1 && E.x < f.x0 + 0.5)) return false;
  const a = Math.atan(pendiente(E.x));
  E.vx = E.s * Math.cos(a) - IMPULSO * Math.sin(a);
  E.vy = E.s * Math.sin(a) + IMPULSO * Math.cos(a);
  E.suelo = false; E.giroAcum = 0; E.salto = 0; E.desdeTrampolin = false; E.dedoT = 0; E.aLt = 0;
  sndJump();
  return true;
}
function chocar(texto) {
  E.tumbo = 0.7; E.intocable = 1.0; E.choques++; E.combo = 0;
  E.s = Math.max(V_MIN + 1, E.s * 0.55);
  nubeNieve(E.x, E.y + 0.6, 18, 4, 1.4);
  sndHit();
  aviso(texto);
  if (NIV && NIV.alChocar) NIV.alChocar();
}
// Dónde vas a caer, siguiendo el vuelo desde ahora (para la sombra y para
// saber si los esquís van bien).
function caida() {
  let x = E.x, y = E.y, vx = E.vx, vy = E.vy;
  for (let k = 0; k < 480; k++) {
    vy -= G / 120; x += vx / 120; y += vy / 120;
    if (y <= suelo(x)) return { x, t: k / 120 };
  }
  return null;
}
function aterrizar() {
  const a = Math.atan(pendiente(E.x));
  const desvio = Math.abs(envolver(E.ang - a));
  const vueltas = Math.round(E.giroAcum / (Math.PI * 2));
  const rapidez = Math.hypot(E.vx, E.vy), aLo = E.vx * Math.cos(a) + E.vy * Math.sin(a);
  E.s = Math.min(vMax(), Math.max(V_MIN, 0.6 * rapidez + 0.4 * aLo));
  E.suelo = true; E.y = suelo(E.x); E.ang = a;
  nubeNieve(E.x, E.y + 0.2, E.salto > 0.6 ? 20 : 8, 3.4, 1.15);   // (29/11: más polvo al caer)
  if (desvio > TOLERANCIA) {
    // (en moto, se rompe ella y sigues esquiando)
    if (E.moto > 0) { bajarMoto(true); E.s = Math.max(V_MIN, E.s * 0.8); E.intocable = 1; E.combo = 0; aviso(tx("motoRota"), tx("motoRotaSub"), 1400); return; }
    chocar(vueltas > 0 ? `${tx("tortazo")}<small>${tx("sueltaVerde")}</small>` : tx("tortazo")); return;
  }
  if (vueltas > 0) {
    E.combo++; E.comboMax = Math.max(E.comboMax, E.combo);
    const clavado = desvio < PERFECTO;
    const n = 5 * vueltas * E.combo + (clavado ? 3 : 0);
    E.tacos += n; E.vueltasTot += vueltas;
    if (clavado) E.perfectos++;
    E.s = Math.min(vMax(), E.s + 4 * vueltas);
    // (y la bola se queda atrás: las volteretas son la forma de escaparse)
    const cerca = E.x - E.bx < 9;
    const atras = Math.min(BOLA_VUELTA * vueltas, BOLA_HUECO - (E.x - E.bx));
    if (atras > 0) E.bx -= atras;
    const T = tx("trucos");
    const titulo = (vueltas < T.length ? T[vueltas] : tx("trucoMas", { n: vueltas })) + (clavado ? `<br>${tx("clavado")}` : "");
    aviso(E.combo > 1 ? `${titulo}<br>${tx("combo", { n: E.combo })}` : titulo,
      tx("masTacos", { n }) + (cerca ? " · " + tx("porLosPelos") : atras >= 1 ? " · " + tx("bolaAtras", { n: Math.round(atras) }) : ""), 1300);
    sndFanfarria(true);
    // (las grandes, con su voz)
    if (vueltas >= 2 || E.combo >= 3) voz(["TREMENDOUS!", "IT'S INCREDIBLE!", "WINNING LIKE NEVER BEFORE!"][Math.floor(Math.random() * 3)], 0);
  } else if (desvio < PERFECTO && E.salto > 0.5) {
    E.tacos += 2; E.perfectos++; E.s = Math.min(V_MAX, E.s + 1.5);
    aviso(tx("perfecto"), tx("masTacos", { n: 2 }));
    sndPoint();
  }
  if (E.buffer > 0) { E.buffer = 0; saltar(); }
}
const vMax = () => (E.moto > 0 ? MOTO_VMAX : V_MAX);
function montarMoto(mo) {
  mo.cogida = true; mo.m.visible = false;
  E.moto = MOTO_T;
  E.s = Math.max(E.s, MOTO_VMIN);
  ponerEnMoto(true);
  nubeNieve(E.x, E.y + 0.6, 14, 3, 1.2);
  aviso(tx("moto"), tx("motoSub"), 1600);
  sndFanfarria(true);
  voz("AMERICA FIRST!", 1);
}
// Se acaba la gasolina (sigue sola un poco y se va) o se rompe (da vueltas).
function bajarMoto(rota) {
  E.moto = 0;
  ponerEnMoto(false);
  motoSuelta.visible = true;
  E.suelta = { x: E.x + (rota ? 0 : 0.6), y: E.y, v: rota ? E.s * 0.6 : E.s + 5, t: 0, rota, giro: E.ang };
  if (rota) { sndHit(); nubeNieve(E.x, E.y + 0.6, 22, 5, 1.8); }
  else { nubeNieve(E.x, E.y + 0.3, 10, 3, 1.1); aviso(tx("motoFin"), tx("motoFinSub"), 1300); }
}
function pasoSuelta(dt) {
  const u = E.suelta;
  if (!u) return;
  u.t += dt; u.x += u.v * dt;
  u.y = u.rota ? Math.max(suelo(u.x), u.y + (3 - 12 * u.t) * dt) : suelo(u.x);
  u.giro = u.rota ? u.giro - 7 * dt : Math.atan(pendiente(u.x));
  if (u.t > (u.rota ? 0.9 : 1.4)) { nubeNieve(u.x, u.y + 0.5, 16, 4, 1.5); motoSuelta.visible = false; E.suelta = null; }
}
// En moto, los montones, las rocas y los trineos saltan por los aires.
function romper(m) {
  m.m.visible = false;
  nubeNieve(m.x, suelo(m.x) + 0.8, 20, 5, 1.6);
  E.tacos += 3;
  aviso(tx("pum"), tx("masTacos", { n: 3 }), 600);
  sndPum();
}
function paso(dt) {
  E.t += dt;
  if (E.moto > 0) { E.moto -= dt; if (E.moto <= 0) bajarMoto(false); }
  pasoSuelta(dt);
  E.intocable = Math.max(0, E.intocable - dt);
  E.buffer = Math.max(0, E.buffer - dt);
  if (E.suelo) {
    // (en el borde de un cortado manda la cuesta de detrás: así se sale
    // volando y no se «esquía» por el cortado abajo)
    const pA = (suelo(E.x) - suelo(E.x - 0.1)) / 0.1, pD = (suelo(E.x + 0.1) - suelo(E.x)) / 0.1;
    const p = pD < pA - 1.5 ? pA : (pA + pD) / 2, n = Math.hypot(1, p);
    const tx_ = 1 / n, ty = p / n;
    if (E.tumbo > 0) { E.tumbo -= dt; E.s = Math.max(V_MIN * 0.7, E.s - 4 * dt); }
    else E.s += (G * 0.75 * (-ty) - 0.4 - 0.014 * E.s * E.s) * dt;
    // (la moto tira: nunca baja de su velocidad y sube algo más)
    if (E.moto > 0 && E.tumbo <= 0) E.s = Math.max(MOTO_VMIN, E.s + 6 * dt);
    E.s = Math.min(vMax(), Math.max(E.tumbo > 0 ? 4 : V_MIN, E.s));
    const nx = E.x + E.s * tx_ * dt, yBal = E.y + E.s * ty * dt, yS = suelo(nx);
    E.x = nx;
    if (yBal - yS > 0.09 && E.tumbo <= 0) {
      // El suelo se va (un trampolín o un cortado): a volar.
      E.suelo = false; E.vx = E.s * tx_; E.vy = E.s * ty; E.y = yBal; E.giroAcum = 0; E.salto = 0; E.dedoT = 0; E.aLt = 0;
      E.desdeTrampolin = rasgos.some((f) => Math.abs(f.x0 - E.x) < 3);
    } else {
      E.y = yS;
      E.ang += (Math.atan(p) - E.ang) * Math.min(1, dt * 14);
    }
  } else {
    E.salto += dt;
    E.vy -= G * dt;
    E.x += E.vx * dt; E.y += E.vy * dt;
    // (la cuesta de donde vas a caer, 30 veces por segundo)
    E.aLt -= dt;
    if (E.aLt <= 0) { E.aLt = 1 / 30; const c = caida(); E.aL = Math.atan(pendiente(c ? c.x : E.x)); }
    E.dedoT = E.dedo ? E.dedoT + dt : 0;
    const w = E.dedo && E.dedoT > UMBRAL ? GIRO * Math.min(1, (E.dedoT - UMBRAL) / ARRANQUE) : 0;
    if (w > 0) { E.ang += w * dt; E.giroAcum += w * dt; }
    else {
      // (soltado: si va cerca de la buena postura, se coloca solo; si le
      // faltaba un poco para acabar la vuelta, la acaba)
      const d = envolver(E.aL - E.ang);
      if (d < AYUDA && d > -AYUDA_ATRAS) { const k = Math.sign(d) * Math.min(Math.abs(d), AYUDA_V * dt); E.ang += k; if (k > 0 && E.giroAcum > 0.5) E.giroAcum += k; }
    }
    if (E.y <= suelo(E.x)) aterrizar();
  }
  // Montones, rocas y trineos: por el suelo, tortazo (saltándolos, nada).
  if (E.intocable <= 0 || E.moto > 0) for (const m of obstaculos) {
    if (m.tocado || Math.abs(m.x - E.x) > 0.9) continue;
    if (E.y - suelo(m.x) < m.alto * 0.8) {
      m.tocado = true;
      // 29/11: el bot caía encima de un montón tras un bache de la ladera que
      // le lanzaba sin tocar nada (en el aire no se puede hacer nada). Caer
      // encima lo aplasta; el tortazo es ir por el suelo o saltar tarde.
      const cayendo = !E.suelo && E.vy - pendiente(E.x) * E.vx < -1;
      if (E.moto > 0) romper(m);
      else if (cayendo) { romper(m); E.s = Math.max(V_MIN, E.s * 0.92); }
      else chocar(`${tx("tortazo")}<small>${tx("tocaSaltar")}</small>`);
    }
  }
  // La moto de nieve: se monta pasando por ella (por encima, en un salto alto, no).
  for (const mo of motos) {
    if (mo.cogida || Math.abs(mo.x - E.x) > 1.4) continue;
    if (E.y - suelo(mo.x) < 2.2) montarMoto(mo);
  }
  // Los tacos y los premios (quietos: hay que pasar por ellos).
  for (const t of tacos) {
    // (un círculo alrededor del cuerpo: con la cuesta, una caja dejaba coger
    // tacos altos sin saltar)
    if (t.cogido || Math.abs(t.x - E.x) > 1.6) continue;
    if (Math.hypot(t.x - E.x, t.y - (E.y + 1.4)) < (t.premio ? 1.5 : 1.3)) {
      t.cogido = true; t.pop = 0.001;
      if (!t.premio) { E.tacos++; sndPoint(); }
      else if (t.premio === "objeto") { if (esExtra()) E.objs.add(t.i); if (NIV.alObjeto) NIV.alObjeto(t.i); }
      else { if (esExtra()) E.chps.add(t.i); if (NIV.alChapa) NIV.alChapa(t.i); }
    }
  }
  // El punto de control, a la mitad.
  if (NIV && !E.controlHecho && NIV.control && E.x >= NIV.control) {
    E.controlHecho = true;
    if (NIV.alControl) NIV.alControl({ tacos: E.tacos });
  }
  // La bola: va cogiendo velocidad; si te alcanza, se acabó.
  // 29/11: la bola iba siempre a la misma velocidad y en los tramos suaves
  // corría tanto como tú: tras un tortazo ya no te la quitabas. Ahora va a
  // poco menos de tu paso de los últimos segundos (sin contar los tortazos):
  // un tortazo la acerca; bajando limpio, se queda atrás poco a poco.
  if (E.tumbo <= 0 && E.intocable <= 0) { const vh = E.suelo ? E.s * Math.cos(E.ang) : E.vx; E.vRef += (vh - E.vRef) * Math.min(1, dt / 3); }
  // (y ya encima, pierde algo de empuje: un tortazo da un buen susto, pero se
  // puede escapar; dos seguidos, no)
  E.bv = Math.min(velBola(E.t), BOLA_PASO * E.vRef) * (0.82 + 0.18 * Math.min(1, Math.max(0, E.x - E.bx) / 12));
  E.bx += E.bv * dt;
  if (E.bx < E.x - BOLA_HUECO) E.bx = E.x - BOLA_HUECO;   // (no se queda atrás: siempre aprieta)
  if (E.bx + BOLA_R * 0.7 >= E.x) { pillar(); return; }
  // La meta.
  if (NIV && E.x >= NIV.largo) llegar();
}
// En la plaza: frena, la bola se para antes de llegar y se deshace.
function llegar() {
  E.fase = "meta"; E.metaT = 0; E.dedo = false;
  if (E.moto > 0) bajarMoto(false);
  aviso(tx("meta"), tx("metaSub"), 2600);
  sndFanfarria();
  voz("GOD BLESS AMERICA!", 3);
}
function pasoMeta(dt) {
  E.metaT += dt;
  if (!E.suelo) {
    E.vy -= G * dt; E.x += E.vx * dt; E.y += E.vy * dt;
    E.ang += envolver(Math.atan(pendiente(E.x)) - E.ang) * Math.min(1, dt * 3);
    if (E.y <= suelo(E.x)) { E.suelo = true; E.y = suelo(E.x); E.s = Math.min(V_MAX, Math.hypot(E.vx, E.vy) * 0.7); nubeNieve(E.x, E.y + 0.2, 10, 3, 1); }
  } else {
    E.s = Math.max(0, E.s - 10 * dt);
    E.x += E.s * dt; E.y = suelo(E.x);
    E.ang += (Math.atan(pendiente(E.x)) - E.ang) * Math.min(1, dt * 8);
    E.rastro -= dt;
    if (E.s > 3 && E.rastro <= 0) { E.rastro = 0.04; soltarNieve(E.x + 0.9, E.y + 0.2, E.s * 0.25, 2 + Math.random() * 2, 0.5, 0.9); }
  }
  if (bola.visible) {
    E.bv = Math.max(0, E.bv - 14 * dt);
    E.bx = Math.min(E.bx + E.bv * dt, E.x - 8);
    if (E.bv <= 0) { bola.visible = false; nubeNieve(E.bx, suelo(E.bx) + BOLA_R, 30, 6, 2.4); sndHit(); }
  }
  pasoSuelta(dt);
  if (E.metaT > 3 && !E.avisado) {
    E.avisado = true;
    if (esExtra()) acabarExtra(true);
    else if (NIV && NIV.alMeta) NIV.alMeta({ x: E.x, tacos: E.tacos });
  }
}
// Te pilla la bola: en la prueba, la pantalla de fin; en el nivel, la del juego.
function pillar() {
  if (E.fase !== "juego") return;
  E.dedo = false;
  if (E.moto > 0) { E.moto = 0; ponerEnMoto(false); }
  nubeNieve(E.x, E.y + 1, 24, 5, 2);
  sndHit();
  voz("IT'S A VERY SAD THING.", 2);
  if (!NIV) { acabarLibre(); return; }
  E.fase = "pillado"; E.finT = 0;
}
function pasoPillado(dt) {
  E.finT += dt;
  E.bx += E.bv * dt;   // (la bola sigue y se lo lleva)
  if (E.finT > 0.15) esquiador.visible = false;
  if (E.finT > 1.1 && !E.avisado) {
    E.avisado = true;
    if (esExtra()) { acabarExtra(false); return; }
    activo = false;
    if (NIV.alPillado) NIV.alPillado({ x: E.x, tacos: E.tacos });
  }
}

// ---------------------------------------------------------------- dibujo
const elDist = $("esqDist"), elTacos = $("esqTacos").querySelector("span"), elBola = $("esqBola");
let reloj = 0, premiosPintados = "", faltaPintada = -1;
function pintarPremios() {
  if (!NIV) return;
  const chapas = CHAPAS_EN.map((_, i) => tengoChapa(i));
  let n = 0;
  for (let i = 0; i < OBJETOS; i++) if (tengoObjeto(i)) n++;
  const clave = chapas.join() + "/" + n;
  if (clave === premiosPintados) return;
  premiosPintados = clave;
  $("esqPremios").innerHTML = chapas.map((si) => `<img class="${si ? "si" : ""}" src="${urlPegatina("chapa")}" alt="">`).join("")
    + `<b><img class="si" src="${urlPegatina(NIV.objeto || "esquis")}" alt="">${n}/${OBJETOS}</b>`;
}
function dibujar(dt) {
  reloj += dt;
  // Trozos de nieve alrededor de la cámara.
  const i0 = Math.floor((E.x - 60) / TROZO), i1 = Math.floor((E.x + 120) / TROZO);
  for (let i = i0; i <= i1; i++) if (!trozos.has(i)) crearTrozo(i);
  for (const i of [...trozos.keys()]) if (i < i0 - 1) quitarTrozo(i);
  tacos = tacos.filter((t) => { if (t.x < E.x - 60) { scene.remove(t.s); return false; } return true; });
  obstaculos = obstaculos.filter((m) => { if (m.x < E.x - 60) { scene.remove(m.m); return false; } return true; });
  motos = motos.filter((m) => { if (m.x < E.x - 60) { scene.remove(m.m); return false; } return true; });
  if (E.suelta) { motoSuelta.position.set(E.suelta.x, E.suelta.y, 0); motoSuelta.rotation.z = E.suelta.giro; }
  // Los tacos están quietos (16/11: nada de moverse sin motivo); los cogidos
  // crecen y se deshacen.
  for (const t of tacos) {
    if (!t.pop) continue;
    t.pop += dt;
    if (!t.clonado) { t.clonado = true; t.s.material = t.s.material.clone(); }
    const u = Math.min(1, t.pop / 0.28);
    t.s.scale.setScalar(t.tam * (1 + u * 0.9));
    t.s.material.opacity = 1 - u;
    if (u >= 1) { t.s.visible = false; t.pop = 0; }
  }
  // El esquiador.
  esquiador.position.set(E.x, E.y, 0);
  esquiador.rotation.z = E.tumbo > 0 ? E.ang + (0.7 - E.tumbo) * 9 : E.ang;
  // Nieve que salta de los esquís al bajar (más cuanto más rápido).
  E.rastro -= dt;
  if (E.fase === "juego" && E.suelo && E.tumbo <= 0 && E.rastro <= 0) {
    E.rastro = 0.045 - Math.min(0.025, E.s * 0.001);
    const a = E.ang;
    soltarNieve(E.x - 0.9 * Math.cos(a), E.y + 0.15, -E.s * 0.12 + (Math.random() - 0.5), 1.5 + Math.random() * 2, 0.45, 0.7);
  }
  // En el aire: la sombra de donde caes y los esquís en VERDE si ahora
  // aterrizarías bien.
  const c = E.suelo || E.fase !== "juego" ? null : caida();
  E.aterriza = c;
  if (c) {
    const aL = Math.atan(pendiente(c.x));
    sombra.visible = true;
    sombra.position.set(c.x, suelo(c.x), 0);
    sombra.rotation.z = aL;
    const dd = envolver(aL - E.ang), dv = Math.abs(dd);
    const bien = dv < TOLERANCIA - 0.1 || (dd < AYUDA - 0.1 && dd > -AYUDA_ATRAS + 0.1 && c.t > dv / AYUDA_V + 0.05);
    matEsqui.color.copy(bien ? VERDE : E.giroAcum > 0.5 ? NARANJA : ROJO);
    sombraM.scale.set(1.6, 0.6, 1);
  } else {
    // en el suelo, una sombrita bajo los esquis
    sombra.visible = esquiador.visible;
    sombra.position.set(E.x, E.y, 0); sombra.rotation.z = E.ang;
    sombraM.scale.set(1.3, 0.42, 1);
    matEsqui.color.copy(ROJO);
  }
  // Las huellas de los esquis en la nieve.
  if (E.fase === "juego" || E.fase === "meta") {
    const ult = huellaPts[huellaPts.length - 1];
    if (E.suelo && E.tumbo <= 0 && E.s > 0.5) {
      if (!ult || E.x - ult.x > 0.6) { huellaPts.push({ x: E.x, y: E.y, corte: !ult || huellaCorte }); huellaCorte = false; }
    } else huellaCorte = true;
  }
  if (huellaPts.length > MAXH) huellaPts.splice(0, huellaPts.length - MAXH);
  let v = 0;
  for (let i = 1; i < huellaPts.length; i++) {
    const a = huellaPts[i - 1], b = huellaPts[i];
    if (b.corte) continue;
    for (const z of [-0.3, 0.3]) { huellaPos.set([a.x, a.y + 0.04, z, b.x, b.y + 0.04, z], v * 3); v += 2; }
  }
  huellaGeo.setDrawRange(0, v);
  huellaGeo.attributes.position.needsUpdate = true;
  moverNieve(dt);
  // La bola (y la nieve que levanta).
  const yb = suelo(E.bx) + BOLA_R * 0.92;
  bola.position.set(E.bx, yb, 0.5);
  bola.userData.giro.rotation.z -= (E.bv * dt) / BOLA_R;
  E.rastroBola -= dt;
  if ((E.fase === "juego" || E.fase === "pillado") && E.rastroBola <= 0 && E.x - E.bx < 40) { E.rastroBola = 0.07; soltarNieve(E.bx - BOLA_R * 0.6, yb - BOLA_R * 0.8, -2 - Math.random() * 2, 2 + Math.random() * 2, 0.6, 1.6); }
  // Avisos para aprender (la primera vez en cada bajada).
  if (E.fase === "juego") {
    if (!E.ayudaSalto) { const m = obstaculos.find((o) => !o.tocado && o.x > E.x && o.x - E.x < E.s * 1.6); if (m) { E.ayudaSalto = true; aviso(tx("ayudaSalto"), tx("ayudaSaltoSub"), 1600); } }
    if (!E.ayudaVuelta && !E.suelo && E.desdeTrampolin) { E.ayudaVuelta = true; aviso(tx("ayudaVuelta"), tx("ayudaVueltaSub"), 2000); }
  }
  // La cámara: solo se desliza (nunca gira). En vertical, el esquiador
  // arriba a la izquierda y la ladera bajando hacia abajo a la derecha; en
  // el aire mira hacia donde vas a caer y se aleja un poco.
  // (en el aire, que se vean a la vez el esquiador y la sombra de donde cae;
  // si la caída es muy larga, la cámara se aleja)
  let objX = E.x + 7.5, objY = E.y - 11, dObj = 0;
  if (c) {
    const yL = suelo(c.x), caidaM = E.y - yL;
    objY = Math.min(E.y - 9, Math.max(E.y - 15, (E.y + yL) / 2 - 2));
    dObj = Math.min(30, Math.max(0, caidaM - 18) * 1.1);
  }
  // (en la plaza, la cámara sube, se aleja un poco y mira al Capitolio)
  if (E.fase === "meta") { objX = E.x + 12; objY = E.y + 8; dObj = 20; }
  E.camX += (objX - E.camX) * Math.min(1, dt * 6);
  E.camY += (objY - E.camY) * Math.min(1, dt * 3);
  E.camD += (dObj - E.camD) * Math.min(1, dt * 1.2);
  const d = ANCHO_VISTO / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) + E.camD;
  camera.position.set(E.camX, E.camY + 2, d);
  camera.lookAt(E.camX, E.camY, 0);
  for (const m of bosques) {
    const { P, f, dy } = m.userData;
    m.position.x = E.camX - (((E.camX * f) % P) + P) % P;
    m.position.y = E.camY + dy;
  }
  moverTelesilla(dt, E.camX);
  // (mirando un poco hacia abajo: el horizonte queda en el tercio de arriba,
  // con las montañas por encima de los bosques)
  const recorrido = NIV ? NIV.largo : 2500;
  camFondo.rotation.set(-0.12, 0.32 - Math.min(1, Math.max(0, E.x) / recorrido) * 0.64, 0);
  horizonte.animar(dt);
  // Copos que caen despacio por delante (van con la camara: no marean).
  for (const k of copos) {
    k.position.y -= k.userData.v * dt;
    k.position.x += Math.sin(reloj * 0.8 + k.userData.f) * 0.3 * dt;
    if (k.position.y < -26) { k.position.y += 52; k.position.x = (Math.random() - 0.5) * 22; }
  }
  // Marcadores.
  const dm = Math.max(0, Math.floor(E.x));
  if (NIV) {
    const k = Math.max(0, Math.min(1, E.x / NIV.largo));
    $("esqLleno").style.transform = `scaleX(${k.toFixed(4)})`;
    $("esqYo").style.left = `${(k * 100).toFixed(2)}%`;
    const falta = Math.max(0, Math.round((NIV.largo - E.x) / 10) * 10);
    if (falta !== faltaPintada) { faltaPintada = falta; $("esqFalta").textContent = tx("falta", { n: falta.toLocaleString(NIV.lang === "en" ? "en" : "es"), m: NIV.metaNombre || "" }); }
    pintarPremios();
  } else elDist.innerHTML = `${dm} m<small>${tx("record", { n: Math.max(record, dm) })}</small>`;
  elTacos.textContent = E.tacos;
  // (lo que le queda a la moto)
  const elMoto = $("esqMoto");
  if (E.moto > 0 && E.fase === "juego") {
    elMoto.style.display = "block";
    const n = Math.ceil(E.moto);
    if (elMoto.dataset.n !== String(n)) { elMoto.dataset.n = String(n); elMoto.firstChild.textContent = tx("motoHud", { n }); }
    elMoto.lastChild.style.transform = `scaleX(${(E.moto / MOTO_T).toFixed(3)})`;
  } else elMoto.style.display = "none";
  if (vozHasta && performance.now() > vozHasta) { elVoz.style.opacity = 0; vozHasta = 0; }
  const hueco = E.x - E.bx;
  // (29/11: salía siempre, también con la bola lejos; ahora solo si se acerca)
  if (hueco < 20 && hueco > 3 && E.fase === "juego") { elBola.style.display = "block"; elBola.textContent = tx("laBola", { n: Math.floor(hueco) }); }
  else elBola.style.display = "none";
  if (msgHasta && performance.now() > msgHasta) { elMsg.style.opacity = 0; msgHasta = 0; }
  renderer.clear();
  renderer.render(fondo, camFondo);
  renderer.clearDepth();
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- partida
let finDesde = 0;
function acabarLibre() {
  E.fase = "fin"; finDesde = performance.now();
  const d = Math.floor(E.x);
  if (d > record) { record = d; try { localStorage.setItem("esqui_record", String(d)); } catch (e) { /* sin guardar */ } }
  mostrarCapa(tx("pillado"), [tx("finTexto", { d, t: E.tacos, v: E.vueltasTot, c: E.comboMax, r: record })], tx("otraVez"));
}
// El final del modo Esquí: el récord (en este móvil), los tacos a la hucha
// y OTRA VEZ / SALIR.
const recordExtra = { m: 0, llegadas: 0, o: 0, c: 0, est: [false, false, false] };
try { Object.assign(recordExtra, JSON.parse(localStorage.getItem("esqui_extra") || "{}")); } catch (e) { /* sin guardar */ }
function acabarExtra(meta) {
  E.fase = "fin"; finDesde = performance.now();
  const d = Math.min(NIV.largo, Math.floor(E.x)), o = E.objs.size, c = E.chps.size;
  const r = recordExtra;
  r.m = Math.max(r.m, d);
  // Tres estrellas: llegar, los 10 esquís y las 3 chapas (cada una, la
  // primera vez, con premio).
  const est = [meta, o >= OBJETOS, c >= CHAPAS_EN.length];
  if (!Array.isArray(r.est)) r.est = [false, false, false];
  const nuevas = est.filter((si, i) => si && !r.est[i]).length;
  r.est = r.est.map((si, i) => si || est[i]);
  if (nuevas) E.tacos += nuevas * ESTRELLA_PREMIO;
  if (meta) { r.llegadas++; if (o + c > r.o + r.c || (o + c === r.o + r.c && c > r.c)) { r.o = o; r.c = c; } }
  try { localStorage.setItem("esqui_extra", JSON.stringify(r)); } catch (e) { /* sin guardar */ }
  const v = { d, l: NIV.largo, t: E.tacos, v: E.vueltasTot, c: E.comboMax };
  const lineas = [estrellas(est), meta ? tx("finExtraMeta", v) : tx("finExtra", v), tx("premiosExtra", { o, c }),
    r.llegadas ? tx("recordExtraMeta", { n: r.llegadas, o: r.o, c: r.c }) : tx("recordExtra", { r: r.m })];
  if (nuevas) lineas.splice(1, 0, `<b class="esqVerde">${tx("estNueva", { n: nuevas * ESTRELLA_PREMIO })}</b>`);
  mostrarCapa(meta ? tx("meta") : tx("pillado"), lineas, tx("otraVez"));
  $("esqSalir").textContent = tx("salir");
  $("esqSalir").classList.remove("esqOculto");
  if (NIV.alTerminar) NIV.alTerminar({ x: d, tacos: E.tacos, meta, objetos: o, chapas: c });
}
function estrellas(est) {
  return `<span class="esqEstrellas">${tx("est").map((t, i) => `<span class="${est[i] ? "si" : ""}"><b>${est[i] ? "★" : "☆"}</b>${t}</span>`).join("")}</span>`;
}
function instrucciones() {
  const l = [...tx("instr")];
  if (esExtra()) l.unshift(tx("instrExtra", { m: NIV.metaNombre || "" }), tx("estTuyas") + estrellas(recordExtra.est || []));
  else if (NIV) l.unshift(tx("instrNivel", { m: NIV.metaNombre || "" }));
  return l;
}
function dedoAbajo(e) {
  if (cont.style.display !== "block") return;
  if (e && e.target && e.target.closest && e.target.closest(".esqPausa, .esqSalir")) return;
  if (e && e.cancelable) e.preventDefault();
  unlockAudio();
  if (E.fase === "espera") { E.fase = "juego"; ocultarCapa(); antes = performance.now(); return; }
  if (E.fase === "fin") {
    if (performance.now() - finDesde < 700) return;
    if (esExtra()) { if (NIV.alOtraVez) NIV.alOtraVez(); }
    else { reiniciar(); E.fase = "juego"; ocultarCapa(); }
    return;
  }
  if (E.fase !== "juego") return;
  E.dedo = true;
  if (!saltar() && !E.suelo && E.y - suelo(E.x) < 1.2 && E.vy < 0) E.buffer = 0.18;
}
function dedoArriba() { E.dedo = false; }
cont.addEventListener("pointerdown", dedoAbajo, { passive: false });
window.addEventListener("pointerup", dedoArriba);
window.addEventListener("pointercancel", dedoArriba);
window.addEventListener("keydown", (e) => { if (e.code === "Space" && !e.repeat && cont.style.display === "block") dedoAbajo(e); });
window.addEventListener("keyup", (e) => { if (e.code === "Space") dedoArriba(); });
$("esqPausa").addEventListener("click", () => { if (NIV && NIV.alPausa && E.fase === "juego") NIV.alPausa(); });
$("esqSalir").addEventListener("click", () => { if (esExtra() && E.fase === "fin" && NIV.alSalir) NIV.alSalir(); });

let activo = false, antes = 0, sinDibujar = false;
function arrancarBucle() {
  if (activo) return;
  activo = true;
  antes = performance.now();
  requestAnimationFrame(bucle);
}
function bucle(ahora) {
  if (!activo) return;
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  if (E.fase === "juego") {
    let resto = dt;
    while (resto > 1e-6) { const h = Math.min(1 / 120, resto); paso(h); resto -= h; if (E.fase !== "juego") break; }
  } else if (E.fase === "meta") pasoMeta(dt);
  else if (E.fase === "pillado") pasoPillado(dt);
  if (!sinDibujar) dibujar(dt);
  if (activo) requestAnimationFrame(bucle);
}

// ---------------------------------------------------------------- montar
// La primera vez baja lo que hace falta (el muñeco, los pinos, la bola...);
// cada vez, se pone en su caja con el nivel que toque.
let cargado = null;
function cargar(conNivel) {
  if (!cargado) cargado = Promise.all([cargarPersonaje(),
    cargarCarpeta("obstaculos", ["pino_nevado", "munieco_nieve", "monton_nieve", "bola_nieve", "trineo", "cartel_colorado", "bandera_cuadros",
      "ciervo", "alce", "oso_pardo", "fuerte_nieve", "nino_nieve", "telesilla"])])
    .then(() => hacerBola());
  const extra = conNivel ? cargarCarpeta("denver", ["capitolio_colorado", "arco_denver", "oso_azul", "union_station_den", "torre_daniels"]).catch(() => null) : null;
  return Promise.all([cargado, extra]);
}
// opciones: { nivel: {...} | null, crearPersonaje: () => personaje }
export async function montarEsqui(padre, opciones = {}) {
  if (!document.getElementById("esqEstilo")) {
    const st = document.createElement("style"); st.id = "esqEstilo"; st.textContent = ESTILO;
    document.head.appendChild(st);
  }
  await cargar(!!opciones.nivel);
  if (cont.parentNode !== padre) padre.appendChild(cont);
  NIV = opciones.nivel || null;
  cont.classList.toggle("esqConNivel", !!NIV);
  for (const c of ["esqArriba", "esqPremios", "esqPausa"]) $(c).classList.toggle("esqOculto", !NIV);
  $("esqDist").classList.toggle("esqOculto", !!NIV);
  $("esqTacos").querySelector("img").src = urlPegatina("taco");
  if (NIV) { $("esqNivel").textContent = NIV.titulo || ""; $("esqYo").src = urlPegatina("taco"); $("esqPausa").setAttribute("aria-label", tx("pausa")); }
  vestir(opciones.crearPersonaje);
  ponerEnMoto(false);
  precargarVoces().catch(() => {});
  return controlador;
}
const controlador = {
  // Empieza (o vuelve a empezar desde el punto de control) y espera un toque.
  // (breve: sin las instrucciones, para OTRA VEZ)
  empezar(desde = 0, tacosIni = 0, breve = false) {
    cont.style.display = "block";
    medir();
    reiniciar(desde, tacosIni);
    faltaPintada = -1;
    elMsg.style.opacity = 0; msgHasta = 0;
    if (desde) mostrarCapa(tx("titulo"), [], tx("seguir"));
    else mostrarCapa(tx("titulo"), breve ? (esExtra() ? [tx("estTuyas") + estrellas(recordExtra.est || [])] : []) : instrucciones(), tx("empezar"));
    arrancarBucle();
  },
  // Pagado «seguir aquí»: la bola atrás, de pie y a esperar un toque.
  seguir(tacosAhora) {
    Object.assign(E, { fase: "espera", tacos: tacosAhora, bx: E.x - BOLA_HUECO, tumbo: 0, intocable: 2, dedo: false, avisado: false, moto: 0,
      suelo: true, y: suelo(E.x), ang: Math.atan(pendiente(E.x)), s: Math.max(E.s, 16) });
    esquiador.visible = true;
    mostrarCapa(tx("titulo"), [], tx("seguir"));
    arrancarBucle();
  },
  // La pausa del juego: se para todo; al quitarla, a esperar un toque.
  pausa(si) {
    if (si) { if (E.fase === "juego") E.fase = "espera"; E.dedo = false; activo = false; }
    else { if (E.fase === "espera") mostrarCapa(tx("titulo"), [], tx("seguir")); arrancarBucle(); }
  },
  parar() { activo = false; cont.style.display = "none"; ocultarCapa(); },
  visible: () => cont.style.display === "block",
  estado: () => ({ x: E.x, tacos: E.tacos, fase: E.fase }),
};

// Para las pruebas automáticas (desde la consola del navegador).
window.__esqui = {
  estado: () => ({ fase: E.fase, x: Math.round(E.x * 10) / 10, y: Math.round(E.y * 10) / 10, s: Math.round(E.s * 10) / 10, suelo: E.suelo,
    ang: Math.round(E.ang * 100) / 100, tacos: E.tacos, vueltas: E.vueltasTot, choques: E.choques, perfectos: E.perfectos, comboMax: E.comboMax, hueco: Math.round(E.x - E.bx),
    giro: E.giroAcum, tumbo: E.tumbo, intocable: E.intocable, trampolin: E.desdeTrampolin, aire: E.salto, moto: E.moto, vx: E.vx, vy: E.vy, t: E.t,
    objs: E.objs ? E.objs.size : 0, chps: E.chps ? E.chps.size : 0 }),
  empezar: () => { controlador.empezar(); E.fase = "juego"; ocultarCapa(); },
  dedo: (on) => (on ? dedoAbajo() : dedoArriba()),
  avanzar: (seg, cada) => {
    for (let k = 0; k < seg * 120; k++) {
      if (cada) cada();
      if (E.fase === "juego") paso(1 / 120); else if (E.fase === "meta") pasoMeta(1 / 120); else if (E.fase === "pillado") pasoPillado(1 / 120); else break;
    }
    return window.__esqui.estado();
  },
  sinDibujar: (v) => { sinDibujar = v; }, dibujar: (dt = 1 / 60) => dibujar(dt), suelo, pendiente, rasgos: () => rasgos, montones: () => obstaculos,
  verde: () => matEsqui.color.getHex() === VERDE.getHex(),
  tacos: () => tacos, nivel: () => NIV, camara: () => camera, esquiador: () => esquiador,
  moto: () => E.moto, motos: () => motos.map((m) => ({ x: Math.round(m.x), cogida: m.cogida })), sitiosMoto: () => [0, 1, 2, 3].map(sitioMoto),
  irA: (x) => { Object.assign(E, { x, y: suelo(x), suelo: true, ang: Math.atan(pendiente(x)), bx: x - BOLA_HUECO, camX: x + 7.5, camY: suelo(x) - 11 }); },
};
