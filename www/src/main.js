import * as THREE from "../vendor/three.module.min.js";
import { createCharacter } from "./character.js";
import { createWorld, LANE_X, CIELO_Y, RAMPA_LARGO, RAMPA_ALTO, SALTO_VY, SALTO_G } from "./world.js";
import { initControls, setSwipeThreshold } from "./controls.js";
import {
  sndTaco, sndJump, sndSlide, sndLaneSwitch, sndHit, sndPoint, unlockAudio, vibrate, startMusic, stopMusic,
  sndFanfarria, sndChapa, sndNota, sndGalope, sndPapeleta, sndUrna, sndBarajar, sndRebufo, sndFreno, sndTrompo, sndSwing, sndBirdie, sndBogey, sndOla, sndPlatillo, sndQuemador, sndPuerta, sndRodar, sndLazo, sndMugido, sndRugido, sndCoz, sndQuema, sndHachazo, sndTronco, sndCambio, sndEspejismo, sndPez, sndCogerPez, sndDesinfla, sndRemo, sndRonquido, sndClaqueta, sndCarbon, sndClank, sndBip, sndTambor, sndPinza, sndPum, sndCacareo, sndBola, sndTorreCae, sndRodillo, sndAnilla, sndHojas, sndFoto, pausarMusica, hablar, decir, precargarVoces, callarVoces, sndCaida, sirena, sndTropiezo, sndTic,
  setSfxVolume, setSfxMuted, setMusicVolume, setMusicMuted, setSoloTexto, setVibracion,
} from "./audio.js";
import { getSave, addTacos, spendTacos, reportRunScore, getSettings, updateSettings, resetProgress, getNiveles, guardarNivel, estrellasDe, persistSave } from "./save.js";
import { FORMAS, CENTROS } from "./mapa-eeuu.js";
import { ACTOS, PROLOGO, TOTAL_VOTOS, PARA_GANAR, nombreEstado, votosGanados, postDe } from "./historia.js";
import { NIVELES, piezasDeNivel, nivelAbierto, sinFinAbierto, esquiAbierto, ESQUI, usaKit, hitosDeNivel, salidaControl, OBJETOS_POR_NIVEL, PREMIO_OBJETOS } from "./levels.js";
import { icono, pintarIconos } from "./iconos.js";
import { lienzo as lienzoPegatina, urlPegatina } from "./pegatinas.js";
import { abrirTienda, aplicarTienda } from "./tienda.js";
import { PIEZAS_KIT } from "./edificios.js";
import { applyI18n, toggleLang, setLang, t, getLang } from "./i18n.js";
import { initErrorReporting, reportError } from "./errors.js";
import { makePool } from "./pool.js";
import { loadZoneModels, modelo, cargarCarpeta, cargarPersonaje, cargarLider } from "./models.js";
import { liderPuesto, liderDe, nombreLider, tituloLider } from "./lideres.js";
import { valorMejora } from "./mejoras.js";
import { estadoPase, pendientesPase, sumarPuntos, puntosCarrera, cobrar as cobrarPase, contar as contarReto, retosSemana, premioEscalon, ESCALONES, PUNTOS_ESCALON, PUNTOS_RETO, LIDER_PASE } from "./pase.js";
import { darLider, tengoLider, fotoLider } from "./lideres.js";
import * as misiones from "./missions.js";
import { FRASES, TRUMP, traduccion } from "./frases.js";
import { abrirCaja, cajasPendientes, guardarCaja, premioDiario } from "./cajas.js";
import { alCambiarCuenta, arrancarCuenta, entrar as entrarCuenta, crear as crearCuenta, salir as salirCuenta, nubeFalla, cuentaActual, subirRecord, leerRanking } from "./cuenta.js";
import { modoInstalar, alCambiarInstalar, instalar } from "./instalar.js";

initErrorReporting();

// 24/10: arranque mas lento y subida mas suave (le mareaba ir tan rapido):
// de 13 a 25 en unos 100 s, en vez de 17 a 29 en 50 s.
const BASE_SPEED = 13;
const MAX_SPEED = 25;
const ACCEL = 0.12;
const ACELERA_MAS = 0.15;   // 27/11: al final de la subida, un 15 % mas rapido
const JUMP_DURATION = 0.62;   // 26/10: mas rato en el aire (habia que estar muy encima para saltar)
const JUMP_HEIGHT = 1.7;
const SLIDE_DURATION = 0.5;
const STREAK_RESET_GAP = 4;   // 05/11: antes 2,2 (con menos tacos, entre tira y tira hay mas hueco)
// (11/11: las duraciones salen de las mejoras de la tienda, ver aplicarMejoras)
let MAGNET_DURATION = 6;
let BOOST_DURATION = 4;
const BOOST_MULT = 1.5;
// Fisica vertical de verdad (22/10/2026): hace falta para subir por la rampa
// del autobus, correr por el techo y caer al acabarse. Gravedad y velocidad
// de salto salen de la altura y la duracion de siempre, asi que el salto en
// el suelo se siente exactamente igual que antes.
const GRAVEDAD = 8 * JUMP_HEIGHT / (JUMP_DURATION * JUMP_DURATION);
const V_SALTO = 4 * JUMP_HEIGHT / JUMP_DURATION;
// Modo gigante (gorra roja): el personaje crece y aplasta lo que toca.
let MEGA_DURATION = 7;
const MEGA_SCALE = 1.7;
// Rayo congelador, cohete y jefe (22/10/2026, mas Minion Rush).
const FREEZE_DURATION = 6;
let ROCKET_DURATION = 6.5;
const JEFE_PRIMERO = 1200;   // metros hasta el primer Burrito-Bot
const JEFE_CADA = 2000;      // y luego cada tantos
// 27/10: en los niveles la velocidad va con lo recorrido, no con el tiempo:
// de 13 al empezar a `velMax` del nivel (20-23) al llegar, y un poco mas en
// el sprint final. Un nivel dura asi unos 3 minutos (antes 2 y medio).
const SPRINT_EXTRA = 1.08;
// Seguir tras chocar: cuesta tacos, cada vez el doble.
const PRECIO_SEGUIR = 100; // 14/11: de 300 a 100, ahora que solo valen los tacos de la partida
const PREMIO_BASE = 500, PREMIO_ESTRELLA = 250;   // 05/11: el premio de cada victoria (750 a 1250 tacos)
const INVULNERABLE = 2.2;    // segundos de parpadeo al seguir: lo de delante no cuenta
// ---- 28/10/2026: ideas de Subway Surfers ----
let BOTAS_DURATION = 10;    // botas de vaquero: saltos altos (las «súper zapatillas»)
const BOTAS_ALTURA = 2.9;     // con ellas se salta por encima de los coches
const V_SALTO_BOTAS = Math.sqrt(2 * GRAVEDAD * BOTAS_ALTURA);
const RECUERDA_GESTO = 0.22;  // un salto pulsado justo antes de tocar suelo no se pierde
const COYOTE = 0.12;          // al caer del techo del autobus aun se puede saltar un instante
const CAIDA_RAPIDA = -16;     // deslizar en el aire: baja de golpe y rueda al tocar suelo
const PERSIGUE = 7;           // segundos que te sigue la policia tras un tropezon

// ---------- Soporte WebGL ----------
function hasWebGL() {
  try {
    const test = document.createElement("canvas");
    return !!(window.WebGLRenderingContext && (test.getContext("webgl") || test.getContext("experimental-webgl")));
  } catch (e) {
    return false;
  }
}

function showWebglError() {
  document.getElementById("loadingScreen").classList.add("hidden");
  document.getElementById("webglError").classList.remove("hidden");
}

if (!hasWebGL()) {
  showWebglError();
  throw new Error("WebGL no soportado en este dispositivo.");
}

// ---------- Calidad grafica ----------
// antialias solo puede fijarse al crear el WebGLRenderer, por eso la
// calidad se lee de guardado ANTES de crearlo; cambiarla desde Ajustes
// recarga la pagina para aplicarse limpiamente.
const QUALITY_PRESETS = {
  low: { antialias: false, pixelRatioCap: 1 },
  medium: { antialias: false, pixelRatioCap: 1.5 },
  high: { antialias: true, pixelRatioCap: 2 },
};
const quality = QUALITY_PRESETS[getSettings().graphicsQuality] || QUALITY_PRESETS.high;
const shadowsEnabled = getSettings().graphicsQuality !== "low";

// ---------- Render setup ----------
const canvas = document.getElementById("game");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: quality.antialias });
  renderer.localClippingEnabled = true;   // 08/11: el corte de la calle en los interiores (world.js)
} catch (e) {
  reportError("No se pudo crear el WebGLRenderer", { stack: e.stack });
  showWebglError();
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatioCap));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
if (shadowsEnabled) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

let contextLost = false;
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  contextLost = true;
  reportError("Contexto WebGL perdido");
  document.getElementById("webglError").classList.remove("hidden");
}, false);
canvas.addEventListener("webglcontextrestored", () => {
  // Three.js no puede re-subir texturas/geometrias de forma fiable sin
  // volver a construir toda la escena: recargar es la recuperacion mas
  // simple y robusta tras perder el contexto (comun en moviles con poca RAM).
  window.location.reload();
});

const scene = new THREE.Scene();
// 25/10: far de 150 a 320 (ver SPAWN_Z en world.js). 02/11: near de 0.1 a 0.5:
// la cámara nunca tiene nada a menos de medio metro, y así el buffer de
// profundidad es 5 veces más preciso de lejos (el suelo, el asfalto y lo que
// va pintado encima ya no se pisan entre sí a distancia).
const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 320);

// Camara elevada y alejada tipo Minion Rush: el personaje se ve pequeno,
// se ve mucho tramo de pista por delante para reaccionar con tiempo.
// 24/10: mas alta y mas lejos (lo pidio contra el mareo): el suelo pasa mas
// despacio por la pantalla y se ve mas pista por delante.
const RACE_CAM = { pos: new THREE.Vector3(0, 7.2, 9.8), look: new THREE.Vector3(0, 0.4, -18) };
// Camara de menu por delante y a un lado: el personaje corre alejandose, asi
// que con la posicion antigua (z positivo) el menu solo enseñaba su espalda y
// la mochila. Ahora se le ve la cara y el traje, que es lo que da personalidad
// a la pantalla de inicio.
// Apunta por debajo del pecho (y=0.45) para que el personaje quede en la
// mitad ALTA del encuadre y se le vea la cara y el traje por encima de la
// tarjeta del menu, que ocupa el centro de la pantalla.
// 24/10: algo mas lejos para el presidente de Meshy, que es mas alto que el muñeco.
// 27/10: la camara del menu, al otro lado: el presidente se da la vuelta hacia
// ella y detras se ve la calle con sus edificios (antes, una carretera gris vacia).
const MENU_CAM = { pos: new THREE.Vector3(2.3, 1.9, 6.2), look: new THREE.Vector3(0, 0.05, 0) };
function setCameraMode(mode) {
  const c = mode === "menu" ? MENU_CAM : RACE_CAM;
  camera.position.copy(c.pos);
  camera.lookAt(c.look);
}
setCameraMode("menu");

// Iluminacion brillante y pareja tipo "juguete" (referencia: Subway
// Surfers) -- ambiente alto + relleno frontal suave para que no haya
// lados oscuros marcados, y el sol solo aporta el brillo especular del
// MeshPhongMaterial y la sombra proyectada.
const hemi = new THREE.HemisphereLight(0xcfeeff, 0x8a7a5a, 0.95);
const sun = new THREE.DirectionalLight(0xfff6e0, 1.05);
sun.position.set(4, 8, 4);
if (shadowsEnabled) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const cam = sun.shadow.camera;
  cam.left = -6; cam.right = 6; cam.top = 4; cam.bottom = -6;
  cam.near = 1; cam.far = 20;
  sun.shadow.bias = -0.004;
  sun.target.position.set(0, 0, 0);
  scene.add(sun.target);
}
const fill = new THREE.DirectionalLight(0xffffff, 0.35);
fill.position.set(-3, 4, -6);
scene.add(hemi, sun, fill);

// Destello de sol: sprite radial (textura generada en canvas) anclado a la
// escena, no al grupo que hace scroll, para que nunca se quede atras.
function makeGlowTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,250,220,0.9)");
  grad.addColorStop(0.4, "rgba(255,240,190,0.45)");
  grad.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
const sunGlare = new THREE.Sprite(new THREE.SpriteMaterial({
  map: makeGlowTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
}));
sunGlare.scale.set(16, 16, 1);
sunGlare.position.set(9, 16, -35);
sunGlare.renderOrder = -1;
scene.add(sunGlare);

// Las piezas de Blender tienen que estar antes de crear el mundo (los pools
// de decorado se llenan al crearlo). Si alguna falla, world.js usa la antigua.
{
  const barra = document.querySelector(".loadingBarFill");
  try {
    await Promise.all([cargarPersonaje(), cargarLider(liderPuesto()), loadZoneModels((n, total) => {
      if (barra) barra.style.width = `${Math.round(20 + 80 * n / total)}%`;
    })]);
  } catch (e) {
    console.warn("Modelos de Blender no cargados", e);
  }
}
const world = createWorld(scene);

// 10/11: el lider elegido en la tienda (o el presidente de siempre)
const lider = liderDe(liderPuesto());
const character = createCharacter(getSave().equipped, lider);
setSoloTexto(!!lider);   // los demas no tienen la voz de Trump: solo el globo
character.object3D.position.set(0, 0, 0);
scene.add(character.object3D);

// El cohete en el que se monta (oculto hasta coger el potenciador). Viene con
// la punta hacia +z y el personaje corre hacia -z: se gira media vuelta, y se
// baja para que el personaje quede sentado encima.
const monturaCohete = modelo("obstaculos/cohete");
if (monturaCohete) {
  monturaCohete.rotation.y = Math.PI;
  monturaCohete.position.set(0, -0.92, 0.2);
  monturaCohete.visible = false;
  character.object3D.add(monturaCohete);
}
// 08/11: Chicago: el paraguas que te lleva volando (vuela como el cohete,
// colgado del paraguas, con el tupe al viento).
const monturaParaguas = modelo("obstaculos/paraguas_vuelo");
let enParaguas = false;
const _mano = new THREE.Vector3();
if (monturaParaguas) {
  monturaParaguas.scale.setScalar(1.25);
  monturaParaguas.position.set(0.35, 2.0, 0);
  monturaParaguas.visible = false;
  character.object3D.add(monturaParaguas);
}
function quitarParaguas() {
  enParaguas = false;
  if (monturaParaguas) monturaParaguas.visible = false;
}

// ---- Misiones: lista en el menu y al acabar, y aviso al cumplir una ----
// La pegatina del taco, para la interfaz (en vez del emoji).
const TACO_IMG = () => `<img class="peg" src="${urlPegatina("taco")}" alt="">`;
function pintarPegatinas() {
  document.querySelectorAll("img[data-peg]").forEach((im) => { im.src = urlPegatina(im.dataset.peg); });
  const hudIcono = document.getElementById("hudTacoIcono");
  if (hudIcono) hudIcono.src = urlPegatina("taco");
  const logo = document.querySelector(".logoTacoIcono");
  if (logo) logo.innerHTML = `<img class="pegLogo" src="${urlPegatina("taco")}" alt="">`;
}

// Misiones posibles con lo que hay abierto (27/10): antes de pasar Nueva York
// solo las basicas; despues ya se puede todo (en Findlay o en el Sin fin hay
// autobuses, jefe y gorra gigante, y el cohete y el hielo en el Sin fin).
function misionPosible(tipo) {
  if (["tacos", "distancia", "saltos", "deslizar"].includes(tipo)) return true;
  return sinFinAbierto(getNiveles());
}
misiones.fijarDisponibles(misionPosible);

function pintarMisiones(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = `<div class="zoneLabel">${t("misiones")}</div>` + misiones.activas().map((m) => {
    const meta = Math.round(misiones.metaDe(m));
    const hecho = Math.min(meta, Math.floor(m.hecho));
    return `<div class="mision"><div class="misionFila"><span>${t("mis_" + m.tipo).replace("{n}", meta)}</span>`
      + `<span class="misionPremio">+${misiones.premioDe(m)} ${TACO_IMG()}</span></div>`
      + `<div class="misionBarra"><div style="width:${(100 * hecho / meta).toFixed(0)}%"></div></div></div>`;
  }).join("");
}
const colaAvisos = [];
let avisoVisible = false, avisoEnPantalla = null;
function avisarMisiones(cumplidas) {
  for (const c of cumplidas) colaAvisos.push(`${t("misionCumplida")} +${c.premio} ${TACO_IMG()}`);
  if (!avisoVisible) siguienteAviso();
}
// Otros avisos en la misma cola (chapas, punto de control...).
function avisoVerde(html) {
  colaAvisos.push(html);
  if (!avisoVisible) siguienteAviso();
}
function siguienteAviso() {
  const el = document.getElementById("misionToast");
  // (01/12: en plena bajada de esquí salía justo encima del esquiador; los
  // que quedan en la cola esperan a que termine la bajada)
  if (colaAvisos.length && gameState === "esqui" && esqui && esqui.estado().fase === "juego") {
    avisoVisible = true; avisoEnPantalla = null; el.classList.add("hidden"); setTimeout(siguienteAviso, 500); return;
  }
  const texto = colaAvisos.shift();
  avisoEnPantalla = texto || null;
  if (!texto) { avisoVisible = false; el.classList.add("hidden"); return; }
  avisoVisible = true;
  el.innerHTML = texto;
  el.classList.remove("hidden");
  el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  sndPoint();
  setTimeout(siguienteAviso, 2400);
}
pintarMisiones("misionesMenu");

// ================================================================
// ---- La gira hasta la Casa Blanca (24/10/2026) ----
// Niveles con calle real y final. `nivelActual` = null es el modo sin fin.
// ================================================================
let nivelActual = null;
let fin = null;

// Luz del nivel. El atardecer: sol bajo, dorado y de lado; cielo calido.
const LUZ_NORMAL = { sun: sun.color.getHex(), sunI: sun.intensity, sunPos: sun.position.clone(), hemi: hemi.color.getHex(), suelo: hemi.groundColor.getHex() };
// 07/11: la luz de la estacion del metro (calida y fija). Se mezcla poco a
// poco con la del nivel al entrar y al salir (world.factorMetro).
let luzBase = null, metroAntes = 0;
// La luz de cada interior: el metro, calida y algo oscura; el casino, dorada y
// roja; el Capitolio, blanca y calida, la mas clara.
const LUZ_INTERIOR = {
  // 13/11: la mina de Little Rock: la luz calida de los farolillos, poca.
  // 14/11: el bano dorado de Mar-a-Lago: luz calida que rebota en el oro.
  bano: { hemi: new THREE.Color(0xffe8c0), suelo: new THREE.Color(0x8a6a3a), hemiI: 1.2, fill: new THREE.Color(0xfff0d0), fillI: 1.0, sunI: 0.25 },
  // 14/11: el pabellon del recuento de Atlanta: los focos blancos del techo.
  recuento: { hemi: new THREE.Color(0xfff0dc), suelo: new THREE.Color(0x6a5a48), hemiI: 1.2, fill: new THREE.Color(0xfff4e0), fillI: 1.0, sunI: 0.25 },
  // 14/11: el Grand Ole Opry de Nashville: la luz calida de los focos del escenario.
  opry: { hemi: new THREE.Color(0xffe2b8), suelo: new THREE.Color(0x6a3a2a), hemiI: 1.15, fill: new THREE.Color(0xfff0d0), fillI: 1.0, sunI: 0.2 },
  fundicion: { hemi: new THREE.Color(0xffb878), suelo: new THREE.Color(0x4a2a18), hemiI: 1.0, fill: new THREE.Color(0xff9040), fillI: 0.9, sunI: 0.15 },
  mina: { hemi: new THREE.Color(0xffc890), suelo: new THREE.Color(0x5a4030), hemiI: 0.85, fill: new THREE.Color(0xffb070), fillI: 0.75, sunI: 0.12 },
  // 12/11: el hangar de la Luna: luz blanca y fria de los focos.
  luna: { hemi: new THREE.Color(0xdfe8ff), suelo: new THREE.Color(0x7a7a78), hemiI: 1.25, fill: new THREE.Color(0xffffff), fillI: 0.9, sunI: 0.5 },
  metro: { hemi: new THREE.Color(0xffd6a0), suelo: new THREE.Color(0x7a5a3c), hemiI: 1.05, fill: new THREE.Color(0xffc890), fillI: 0.7, sunI: 0.2 },
  casino: { hemi: new THREE.Color(0xffd8b8), suelo: new THREE.Color(0xa04060), hemiI: 1.45, fill: new THREE.Color(0xfff0d0), fillI: 1.3, sunI: 0.3 },
  capitolio: { hemi: new THREE.Color(0xfff2dc), suelo: new THREE.Color(0xb39c7a), hemiI: 1.2, fill: new THREE.Color(0xfff4e4), fillI: 0.85, sunI: 0.35 },
  super: { hemi: new THREE.Color(0xf4f8ff), suelo: new THREE.Color(0xb0b8c2), hemiI: 1.3, fill: new THREE.Color(0xffffff), fillI: 1.0, sunI: 0.3 },
};
function guardarLuzBase() {
  luzBase = { sunI: sun.intensity, hemiC: hemi.color.clone(), hemiG: hemi.groundColor.clone(), hemiI: hemi.intensity,
    fillI: fill.intensity, fillC: fill.color.clone(), fillP: fill.position.clone() };
}
function luzMetro() {
  const f = world.factorMetro(), li = LUZ_INTERIOR[world.tipoInterior()];
  if (!luzBase || !li || (f === 0 && metroAntes === 0)) return;
  metroAntes = f;
  sun.intensity = luzBase.sunI + (li.sunI - luzBase.sunI) * f;
  hemi.color.copy(luzBase.hemiC).lerp(li.hemi, f);
  hemi.groundColor.copy(luzBase.hemiG).lerp(li.suelo, f);
  hemi.intensity = luzBase.hemiI + (li.hemiI - luzBase.hemiI) * f;
  fill.color.copy(luzBase.fillC).lerp(li.fill, f);
  fill.intensity = luzBase.fillI + (li.fillI - luzBase.fillI) * f;
  fill.position.copy(luzBase.fillP).lerp(_fillMetro, f);
  sunGlare.visible = f < 0.3;
}
const _fillMetro = new THREE.Vector3(0, 6, 10);
function aplicarLuz(luz) {
  metroAntes = 0;
  aplicarLuzNivel(luz);
  guardarLuzBase();
}
function aplicarLuzNivel(luz) {
  sunGlare.visible = true;
  fill.color.set(0xffffff); fill.intensity = 0.35; fill.position.set(-3, 4, -6);
  if (camera.far !== 320) { camera.far = 320; camera.updateProjectionMatrix(); }
  if (luz === "manana") {
    // Mañana: sol claro y algo bajo, de frente a la derecha; cielo limpio.
    sun.color.set(0xfff1d8); sun.intensity = 1.15; sun.position.set(6, 9, -5);
    hemi.color.set(0xe6f1ff); hemi.groundColor.set(0x8a8070);
  } else if (luz === "mediodia") {
    // Mediodia (Findlay): sol alto y blanco, sombras cortas, cielo azul fuerte.
    sun.color.set(0xfffaf0); sun.intensity = 1.3; sun.position.set(2.5, 12, -2);
    hemi.color.set(0xe8f3ff); hemi.groundColor.set(0x8c8270);
  } else if (luz === "tarde") {
    // Tarde dorada (Phoenix): sol bajo, naranja, desde el oeste (a la izquierda).
    sun.color.set(0xffc98a); sun.intensity = 1.3; sun.position.set(-8, 6, -1);
    hemi.color.set(0xffe4c4); hemi.groundColor.set(0x8a6a4e);
  } else if (luz === "anochecer") {
    // Anochecer (Las Vegas): el sol ya casi no esta, luz rosada y baja desde
    // el oeste; el cielo morado da la luz de relleno. Lo demas lo ponen los neones.
    // 06/11 (4): Isidro: «el mapa de Las Vegas es algo oscuro, cuesta ver los
    // obstaculos». El sol venia de delante y lo que se ve de cada obstaculo (la
    // cara que mira al jugador) quedaba a oscuras. Ahora una luz suave por
    // detras de la camara, como la de las farolas y los neones, ilumina esa
    // cara, y el relleno del cielo es mas claro. El cielo sigue de noche.
    sun.color.set(0xffaaa0); sun.intensity = 1.0; sun.position.set(-8, 4, -1);
    hemi.color.set(0xd0c4f6); hemi.groundColor.set(0x6a5878);
    fill.color.set(0xfff0e8); fill.intensity = 1.15; fill.position.set(1.5, 6, 10);
  } else if (luz === "lluvia") {
    // 15/11: Seattle: dia de lluvia: luz gris y suave, con la de relleno por
    // detras para que los obstaculos se vean bien.
    sun.color.set(0xdde4ec); sun.intensity = 0.8; sun.position.set(-3, 10, -4);
    hemi.color.set(0xc8d2dc); hemi.groundColor.set(0x5a6068);
    fill.color.set(0xf0f4f8); fill.intensity = 0.9; fill.position.set(1.5, 6, 10);
  } else if (luz === "tornado") {
    // 08/11: Wichita, cielo de tornado: luz verdosa y apagada, con la de
    // relleno por detras para que los obstaculos se vean bien (lo de Las Vegas).
    sun.color.set(0xe0e8c0); sun.intensity = 0.85; sun.position.set(-4, 9, -6);
    hemi.color.set(0xc4d0b0); hemi.groundColor.set(0x5e5e48);
    fill.color.set(0xf0f4e0); fill.intensity = 0.85; fill.position.set(1.5, 6, 10);
  } else if (luz === "pradera") {
    // 08/11: Omaha, atardecer en la pradera: sol bajo y naranja por el oeste.
    sun.color.set(0xffa868); sun.intensity = 1.25; sun.position.set(-8, 4.5, -3);
    hemi.color.set(0xffd8bc); hemi.groundColor.set(0x8a6248);
    fill.intensity = 0.55; fill.position.set(1, 5, 9);
  } else if (luz === "invierno") {
    // Mañana de invierno (Des Moines): sol bajo y blanco por delante a la
    // derecha; la nieve rebota la luz, asi que el relleno de abajo es claro.
    sun.color.set(0xfff4e8); sun.intensity = 1.15; sun.position.set(6, 6, -7);
    hemi.color.set(0xe2ecff); hemi.groundColor.set(0xb4bfcc);
  } else if (luz === "helada") {
    // 09/11: Minneapolis, sol de invierno bajo y blanco por la izquierda; la
    // nieve rebota mucha luz, asi que el relleno de abajo es claro.
    sun.color.set(0xfff6ec); sun.intensity = 1.3; sun.position.set(-6, 7, 5);
    hemi.color.set(0xe6f0ff); hemi.groundColor.set(0xc4ccd8);
  } else if (luz === "dorada") {
    // 09/11: Milwaukee, tarde dorada: el sol bajo por detras y a la derecha
    // (el oeste), que pinta de oro las fachadas y el museo del fondo.
    sun.color.set(0xffd9a0); sun.intensity = 1.25; sun.position.set(5, 6, 7);
    hemi.color.set(0xffe8cc); hemi.groundColor.set(0x86705a);
  } else if (luz === "otono") {
    // 08/11: Chicago, mañana de otoño: sol claro y bajo por el este (a la izquierda).
    sun.color.set(0xfff0d8); sun.intensity = 1.2; sun.position.set(-6, 8, -5);
    hemi.color.set(0xe0ecff); hemi.groundColor.set(0x857c6c);
  } else if (luz === "atardecer") {
    sun.color.set(0xffc690); sun.intensity = 1.25; sun.position.set(-7, 5, 2);
    hemi.color.set(0xffe2c4); hemi.groundColor.set(0x7a6656);
  } else {
    sun.color.set(LUZ_NORMAL.sun); sun.intensity = LUZ_NORMAL.sunI; sun.position.copy(LUZ_NORMAL.sunPos);
    hemi.color.set(LUZ_NORMAL.hemi); hemi.groundColor.set(LUZ_NORMAL.suelo);
  }
}

function mostrarBanner(n) {
  const el = document.getElementById("bannerNivel");
  el.querySelector(".bnNumero").textContent = `${t("nivel")} ${n.numero}`;
  el.querySelector(".bnNombre").textContent = n.nombre;
  el.querySelector(".bnLugar").textContent = n.lugar;
  el.classList.remove("hidden");
  el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  clearTimeout(mostrarBanner.t);
  mostrarBanner.t = setTimeout(() => el.classList.add("hidden"), 2800);
}

// ---- El mapa de la gira (02/11/2026: el mapa electoral de verdad) ----
// Los estados con su forma real y sus votos electorales, como en los mapas de
// las elecciones: los que faltan, azules; al ganarlo se pinta de rojo (más
// intenso con más estrellas). Los estados pequeños del noreste llevan una
// etiqueta aparte para poder tocarlos. Debajo, la barra de los 270 votos.
let nivelElegido = null;
// Etiquetas aparte de los estados pequeños: [x, y] de la caja (72x32).
const CAJA_W = 72, CAJA_H = 32;
const ETIQUETA_APARTE = {
  VT: [742, 58], NH: [818, 58],
  MA: [906, 200], RI: [906, 236], CT: [906, 272], NJ: [906, 308], DE: [906, 344], MD: [906, 380], DC: [906, 416],
};
// Dónde va el número cuando el centro calculado no queda bien. El de Hawái va
// fuera, al lado de las islas (en blanco), porque dentro no cabe.
const NUMERO_FUERA = { HI: [346, 566] };
const CENTRO_AJUSTE = { FL: [797, 552], ID: [200, 162], LA: [562, 470], MI: [690, 192], CA: [80, 282], KY: [692, 324] };
function centroEstado(e) {
  const a = ETIQUETA_APARTE[e];
  return a ? [a[0] + CAJA_W / 2, a[1] + CAJA_H / 2] : CENTRO_AJUSTE[e] || CENTROS[e];
}
// El que toca jugar: el primero abierto sin pasar (o el último ganado).
function nivelEnCurso(hechos) {
  return NIVELES.find((n) => nivelAbierto(n, hechos) && !hechos[n.id])
    || [...NIVELES].reverse().find((n) => hechos[n.id]) || NIVELES[0];
}
// 08/11/2026: al ganar, el siguiente que toca (el primero abierto sin pasar
// despues de este; si ya estan todos pasados, el siguiente abierto).
function siguienteAbierto(n, hechos) {
  const resto = NIVELES.slice(NIVELES.indexOf(n) + 1);
  return resto.find((x) => nivelAbierto(x, hechos) && !hechos[x.id])
    || NIVELES.find((x) => x !== n && nivelAbierto(x, hechos) && !hechos[x.id])
    || resto.find((x) => nivelAbierto(x, hechos)) || null;
}
function abrirMapa() {
  const svg = document.getElementById("mapaSvg");
  const hechos = getNiveles();
  const actual = nivelEnCurso(hechos);
  svg.setAttribute("viewBox", "0 14 980 594");
  let estados = "", textos = "";
  for (const n of NIVELES) {
    const e = n.estado;
    if (!FORMAS[e]) continue;
    const r = hechos[n.id];
    const clase = r ? `ganado e${Math.max(1, estrellasDe(r))}` : nivelAbierto(n, hechos) ? "abierto" : n.listo ? "cerrado" : "futuro";
    const a = ETIQUETA_APARTE[e];
    let extra = "";
    if (a) {
      // Raya desde la caja hasta el estado, y la caja con el nombre y los votos.
      const [cx, cy] = CENTROS[e];
      const arriba = a[1] < 120;
      const [lx, ly] = arriba ? [a[0] + CAJA_W / 2, a[1] + CAJA_H] : [a[0], a[1] + CAJA_H / 2];
      extra = `<line class="raya" x1="${lx}" y1="${ly}" x2="${cx}" y2="${cy}"/>`
        + `<rect class="caja" x="${a[0]}" y="${a[1]}" width="${CAJA_W}" height="${CAJA_H}" rx="6"/>`;
      textos += `<text class="enCaja" x="${a[0] + CAJA_W / 2}" y="${a[1] + 23.5}">${e} ${n.votos}</text>`;
    } else if (NUMERO_FUERA[e]) {
      const [x, y] = NUMERO_FUERA[e];
      textos += `<text class="fuera" x="${x}" y="${y + 10.5}">${n.votos}</text>`;
    } else {
      const [x, y] = centroEstado(e);
      textos += `<text x="${x}" y="${y + 10.5}">${n.votos}</text>`;
    }
    if (n.esJefe) {
      // La misma carita de jefe que sale en la ficha del nivel: a la derecha
      // del número, o en la esquina de la caja de los estados pequeños.
      const [x, y] = NUMERO_FUERA[e] || centroEstado(e);
      const [jx, jy, jl] = a ? [a[0] - 14, a[1] - 12, 24] : [x + String(n.votos).length * 9 + 3, y - 15, 28];
      textos += icono("jefe").replace("<svg class=\"ico\"", `<svg class="marcaJefe" x="${jx}" y="${jy}" width="${jl}" height="${jl}"`);
    }
    estados += `<g class="estado ${clase}" data-id="${n.id}"><path d="${FORMAS[e]}"/>${extra}</g>`;
  }
  const [ax, ay] = centroEstado(actual.estado);
  const leyenda = `<g class="leyenda"><rect class="lRojo" x="836" y="478" width="20" height="20" rx="4"/><text x="864" y="495">${t("mapaGanados")}</text>`
    + `<rect class="lAzul" x="836" y="508" width="20" height="20" rx="4"/><text x="864" y="525">${t("mapaPorGanar")}</text></g>`;
  svg.innerHTML = `<g class="capaEstados">${estados}</g><g class="capaTextos">${textos}</g>`
    + `<circle class="actual" cx="${ax}" cy="${ay}" r="24"/>${leyenda}`;
  // Los que se pueden jugar, encima, para que su borde dorado se vea entero.
  const capa = svg.querySelector(".capaEstados");
  capa.querySelectorAll(".estado.abierto").forEach((g) => capa.appendChild(g));
  svg.querySelectorAll(".estado").forEach((g) => g.addEventListener("click", () => elegirNivel(g.dataset.id)));
  pintarVotos(hechos);
  elegirNivel(nivelElegido || actual.id);
  document.getElementById("startScreen").classList.add("hidden");
  document.getElementById("mapaGira").classList.remove("hidden");
  if (!getSave().prologo && !PRUEBA) mostrarPrologo();
}
function pintarVotos(hechos) {
  const v = votosGanados(NIVELES, hechos);
  document.getElementById("votos").innerHTML =
    `<div class="votosFila"><span>${t("votosElectorales")}</span><b>${v} / ${TOTAL_VOTOS}</b></div>`
    + `<div class="votosBarra"><div class="votosLleno" style="width:${(100 * v) / TOTAL_VOTOS}%"></div>`
    + `<div class="votosMarca" style="left:${(100 * PARA_GANAR) / TOTAL_VOTOS}%"></div></div>`
    + `<div class="votosNota">${v >= PARA_GANAR ? t("yaPresidente") : t("paraGanar")}</div>`;
}
// Las tres estrellas de un nivel, cada una con su objetivo.
function filaObjetivos(n, r) {
  const chapas = r && r.chapas ? r.chapas.filter(Boolean).length : 0;
  const obj = [
    [r && (r.meta || r.superado), t("objMeta")],
    [r && r.sinChocar, t("objSinChocar")],
    [chapas === 3, `${t("objChapas")} (${chapas}/3)`],
  ];
  return obj.map(([ok, txt]) => `<li>${icono(ok ? "estrella" : "estrellaVacia")}<span>${txt}</span></li>`).join("");
}
function elegirNivel(id) {
  const n = NIVELES.find((x) => x.id === id);
  nivelElegido = id;
  const hechos = getNiveles();
  const r = hechos[id];
  const abierto = nivelAbierto(n, hechos);
  const i = NIVELES.indexOf(n);
  const L = getLang();
  document.querySelectorAll("#mapaSvg .estado").forEach((g) => {
    const si = g.dataset.id === id;
    g.classList.toggle("elegido", si);
    if (si) g.parentNode.appendChild(g); // encima de los vecinos, para que se vea el borde
  });
  // Para abrirlo: el nivel hecho anterior que falta por pasar.
  const falta = [...NIVELES.slice(0, i)].reverse().find((x) => x.listo && !hechos[x.id]);
  const cierre = !n.listo ? t("proximamente") : t("superaAntes").replace("{n}", falta ? falta.nombre : "");
  const acto = ACTOS[n.acto];
  const cabecera = n.acto < 6 ? `${t("actoN")} ${n.acto} · ${acto[L] || acto.es}` : `${t("finalActo")} · ${acto[L] || acto.es}`;
  const jefe = n.esJefe ? `<div class="miJefe">${icono("jefe")} ${t("jefeNivel").replace("{j}", acto.jefe[L] || acto.jefe.es)}</div>` : "";
  const atajo = n.id === "washington" && !NIVELES.slice(0, i).every((x) => x.listo) ? `<div class="miAtajo">${t("atajoDc")}</div>` : "";
  document.getElementById("mapaInfo").innerHTML =
    `<div class="miActo">${cabecera}</div>`
    + `<div class="miNombre">${r ? `<img class="peg" src="${urlPegatina("voto")}" alt="">` : ""} ${t("nivel")} ${n.numero} · ${n.nombre}</div>`
    + `<div class="miLugar">${n.lugar} · ${t("votosN").replace("{n}", n.votos)}</div>`
    + `<div class="miHistoria">${n.historia[L] || n.historia.es}</div>`
    + jefe + atajo
    + (abierto ? `<ul class="objetivos">${filaObjetivos(n, r)}</ul><button id="mapaJugar" class="bigBtn">${t("jugarNivel")}</button>`
      : `<div class="proximamente">${icono("candado")} ${cierre}</div>`);
  const b = document.getElementById("mapaJugar");
  if (b) b.addEventListener("click", () => empezarNivel(n));
}
// ---- El prólogo (28/10/2026): la primera vez que se abre el mapa ----
function mostrarPrologo() {
  const ov = document.getElementById("prologo");
  let i = 0;
  const pintar = () => {
    const p = PROLOGO[i];
    const [titulo, texto] = p[getLang()] || p.es;
    document.getElementById("prologoImg").innerHTML = p.peg ? `<img src="${urlPegatina(p.peg)}" alt="">` : icono(p.icono);
    document.getElementById("prologoTitulo").textContent = titulo;
    document.getElementById("prologoTexto").textContent = texto;
    document.getElementById("prologoPuntos").innerHTML = PROLOGO.map((_, k) => `<span class="${k === i ? "on" : ""}"></span>`).join("");
    document.getElementById("prologoSigue").textContent = i < PROLOGO.length - 1 ? t("prologoSigue") : t("prologoFin");
  };
  // 28/11 (prueba con jugadores): a un jugador nuevo le salia antes el premio
  // del dia que la historia; ahora el premio espera a que acabe el prologo.
  const primera = !getSave().prologo;
  const cerrar = () => { ov.classList.add("hidden"); getSave().prologo = true; persistSave(); if (primera) setTimeout(mostrarDiario, 400); };
  document.getElementById("prologoSigue").onclick = () => { if (i < PROLOGO.length - 1) { i++; pintar(); } else cerrar(); };
  document.getElementById("prologoSalta").onclick = cerrar;
  pintar();
  ov.classList.remove("hidden");
}
document.getElementById("mapaHistoria").addEventListener("click", mostrarPrologo);
let cargaNivel = 0;
async function empezarNivel(n, boton = document.getElementById("mapaJugar")) {
  if (!nivelAbierto(n, getNiveles()) && !PRUEBA) return;
  if (n.modo === "esqui") {
    const yo = ++cargaNivel;
    document.body.classList.add("cargandoNivel");
    if (boton) boton.textContent = "…";
    try {
      nivelActual = n;
      unlockAudio();
      intento = nuevoIntento();
      await empezarEsqui(n);
      startMusic(n.id);
    } finally { if (yo === cargaNivel) document.body.classList.remove("cargandoNivel"); }
    return;
  }
  // Bajar los edificios del nivel la primera vez (se quedan para la siguiente).
  // 13/11 (auditoria): mientras baja, el menu y el mapa no responden, y si se
  // pide otro nivel a la vez solo arranca el ultimo.
  const yo = ++cargaNivel;
  const piezas = piezasDeNivel(n);
  document.body.classList.add("cargandoNivel");
  try {
    await cargarCarpeta(n.carpeta, piezas, (h, total) => { if (boton) boton.textContent = `${Math.round((100 * h) / total)}%`; });
    if (usaKit(n)) await cargarCarpeta("kit", PIEZAS_KIT);
    for (const k of n.acera || []) { const [c, p] = k.split("/"); await cargarCarpeta(c, [p]); }
  } finally { if (yo === cargaNivel) document.body.classList.remove("cargandoNivel"); }
  if (yo !== cargaNivel) return;
  nivelActual = n;
  unlockAudio();
  startMusic(n.id);
  intento = nuevoIntento();
  resetRun();
  arrancar();
}
// ---- 24/11/2026: niveles que se juegan esquiando, de lado (esqui2d.js) ----
// Un nivel con `modo: "esqui"` es la bajada con su propio lienzo encima del
// de la calle (que mientras no se dibuja), con los premios, el voto, las
// estrellas, las chapas, el punto de control, la pausa y la pantalla de
// choque de siempre. (Denver lo fue en la v77; el 25/11 Isidro prefirio que
// el esqui fuera contenido desbloqueable: ahora es el modo Esqui del menu,
// empezarEsquiExtra, mas abajo, y ningun nivel lleva ya ese modo.)
let esqui = null, esquiExtra = false;
const enEsqui = () => !!(nivelActual && nivelActual.modo === "esqui");
async function empezarEsqui(n, desde = 0) {
  const { montarEsqui } = await import("./esqui2d.js");
  esqui = await montarEsqui(document.getElementById("stage"), {
    nivel: {
      largo: n.largo, control: n.control, semilla: n.semilla, objeto: n.objeto, lang: getLang(),
      titulo: `${t("nivelN").replace("{n}", n.numero)} · ${n.nombre} · ${n.lugar}`,
      metaNombre: n.metaNombre ? (n.metaNombre[getLang()] || n.metaNombre.es) : "",
      chapasAntes: (getNiveles()[n.id] || {}).chapas || [],
      yaObjeto: (i) => !!(intento && intento.objetos[i]),
      yaChapa: (i) => !!(intento && intento.chapas[i]),
      alObjeto: (i) => cogerObjeto(i),
      alChapa: (i) => {
        if (!intento || intento.chapas[i]) return;
        intento.chapas[i] = true;
        pintarChapas(); sndChapa(); vibrate([20, 30, 20]);
      },
      alControl: (r) => {
        if (!intento || intento.control) return;
        intento.control = { tacos: Math.floor(r.tacos) };
        avisoVerde(`${icono("control")} ${t("controlGuardado")}`);
        vibrate(20);
      },
      alChocar: () => { if (intento) intento.chocado = true; vibrate([60, 30, 60]); },
      alMeta: (r) => { tacosThisRun = r.tacos; distance = n.largo; completarNivel(); },
      alPillado: (r) => {
        tacosThisRun = r.tacos; distance = r.x;
        if (intento) intento.chocado = true;
        gameState = "gameover";
        vibrate([80, 40, 80]);
        mostrarChoqueNivel();
      },
      alPausa: () => pausar(),
    },
    crearPersonaje: () => { const c = createCharacter(getSave().equipped, lider); aplicarTienda(c); return c; },
  });
  esquiExtra = false;
  prepararEsqui(desde, desde && intento && intento.control ? intento.control.tacos : 0);
  esqui.empezar(desde, Math.floor(tacosThisRun));
}
// (lo de cada carrera, como en resetRun, y fuera los menus)
function prepararEsqui(desde, tacos) {
  callarVoces();
  distance = desde;
  tacosThisRun = tacos;
  lastTacoShown = Math.floor(tacosThisRun);
  jefesCarrera = 0; paseContado = false; pausado = false; cuenta = 0;
  if (!desde) misiones.empezarPartida();
  gameState = "esqui";
  // (01/12: el aviso verde que siguiera en pantalla, p. ej. al darle a OTRA
  // VEZ, se guarda para el final: si no, tapa al esquiador al arrancar)
  if (avisoEnPantalla) { colaAvisos.unshift(avisoEnPantalla); avisoEnPantalla = null; document.getElementById("misionToast").classList.add("hidden"); }
  for (const id of ["mapaGira", "startScreen", "choqueNivel", "gameOverScreen", "nivelFin", "pausaOverlay", "hud", "cuentaAtras",
    "shopOverlay", "paseOverlay", "leaderboardOverlay", "sinFinOverlay", "settingsOverlay", "cuentaOverlay", "bannerNivel", "tramoBanner"]) {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  }
}

// ---- 25/11/2026: el modo Esqui, contenido desbloqueable ----
// Isidro: «Denver esta bien; el nivel al estilo Ski Safari, prefiero que
// quede en el contenido desbloqueable». Boton «Esqui» en el menu, con
// candado hasta superar Denver (como el Sin fin con el nivel 1). Es la misma
// bajada de 2.400 m de las Rocosas al Capitolio, sin punto de control ni
// «seguir aqui»: los esquis y las chapas son de cada bajada, los tacos van a
// la hucha (con el finde x2) y cuenta para el pase y las misiones, pero no
// para el ranking del Sin fin. El final (OTRA VEZ / SALIR) lo pone esqui2d.js.
async function empezarEsquiExtra(otraVez = false) {
  const { montarEsqui } = await import("./esqui2d.js");
  esqui = await montarEsqui(document.getElementById("stage"), {
    nivel: {
      extra: true, largo: ESQUI.largo, semilla: ESQUI.semilla, objeto: ESQUI.objeto, lang: getLang(),
      titulo: t("esquiTitulo"), metaNombre: ESQUI.metaNombre[getLang()] || ESQUI.metaNombre.es,
      alObjeto: () => { sndChapa(); vibrate(15); },
      alChapa: () => { sndChapa(); vibrate([20, 30, 20]); },
      alChocar: () => vibrate([60, 30, 60]),
      alTerminar: (r) => { vibrate(r.meta ? [20, 30, 20] : [80, 40, 80]); cerrarEsquiExtra(r); },
      alOtraVez: () => empezarEsquiExtra(true),
      alSalir: () => volverAlMenu(),
      alPausa: () => pausar(),
    },
    crearPersonaje: () => { const c = createCharacter(getSave().equipped, lider); aplicarTienda(c); return c; },
  });
  nivelActual = null; intento = null; esquiExtra = true;
  prepararEsqui(0, 0);
  esqui.empezar(0, 0, otraVez);
}
// Los tacos a la hucha, el pase y las misiones (como cerrarCarrera, sin el ranking).
function cerrarEsquiExtra(r) {
  if (gameState !== "esqui") return;
  tacosThisRun = r.tacos; distance = r.x;
  addTacos(conBonus(tacosThisRun));
  finCarreraPase(!!r.meta);
  avisarMisiones([...misiones.evento("tacos", tacosThisRun), ...misiones.evento("distancia", distance)]);
  gameState = "cerrada";
}

// Lo que dura todo un intento de un nivel (aunque se siga desde el punto de
// control): si se ha chocado alguna vez, las chapas y cuantas veces se ha
// pagado por seguir.
let intento = null;
function nuevoIntento() {
  return { chocado: false, chapas: [false, false, false], control: null, pagos: 0, objetos: [] };
}
function arrancar() {
  gameState = "playing";
  pausado = false;
  for (const id of ["mapaGira", "startScreen", "choqueNivel", "gameOverScreen", "nivelFin", "pausaOverlay",
    "shopOverlay", "paseOverlay", "leaderboardOverlay", "sinFinOverlay", "settingsOverlay", "cuentaOverlay"]) document.getElementById(id).classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  prepararBarra();
  regaloLider();
}

// 10/11/2026: cada lider empieza la carrera con su ventaja (lideres.js) y la anuncia.
function fraseLider() {
  const f = lider.frases[getLang()] || lider.frases.es;
  return f[Math.floor(Math.random() * f.length)];
}
function activarCohete() {
  rocketTimeLeft = ROCKET_DURATION;
  if (monturaCohete) monturaCohete.visible = true;
  world.setCielo(true, speed * (boostTimeLeft > 0 ? BOOST_MULT : 1), ROCKET_DURATION);
  isSliding = false; character.setSlidePose(false);
  triggerCameraShake(0.04);
}
function regaloLider() {
  if (!lider) return;
  const v = lider.ventaja;
  if (v === "shield") { shieldActive = true; character.setShieldActive(true); }
  else if (v === "magnet") magnetTimeLeft = MAGNET_DURATION * 2;
  else if (v === "boost") boostTimeLeft = BOOST_DURATION * 1.5;
  else if (v === "botas") botasTimeLeft = BOTAS_DURATION * 1.5;
  else if (v === "doble") dobleLeft = DOBLE_DURATION * 2.5;
  else if (v === "mega") { megaTimeLeft = MEGA_DURATION * 1.4; character.setMega(MEGA_SCALE); }
  // Boris: a los dos segundos y medio, sale volando en cohete.
  else if (v === "cohete") coheteLider = 2.5;
  updatePowerupBadge();
  avisoVerde(`<b>${nombreLider(lider)}</b> · ${tituloLider(lider)}`);
  fraseLiderT = 1.6;
}
// 13/11 (auditoria): el cohete de Boris y la frase cuentan con el reloj de la
// carrera (con setTimeout, una pausa en ese momento dejaba a Boris sin cohete).
let coheteLider = 0, fraseLiderT = 0;
function relojLider(dt) {
  if (coheteLider > 0 && (coheteLider -= dt) <= 0 && rocketTimeLeft === 0 && !world.jefeActivo()) activarCohete();
  if (fraseLiderT > 0 && (fraseLiderT -= dt) <= 0 && lider) showBubble(fraseLider(), 2400);
}

// ---- Barra de progreso del nivel (27/10/2026) ----
// Isidro: «los niveles no se cuando acaban». Arriba, la calle entera: los
// edificios famosos, el punto de control, la meta y por donde vas.
// 27/10 (2): no la veia («pon una barra arriba»): iba fina y apretada entre
// los tacos y la pausa. Ahora va en su propia fila, a todo lo ancho, con
// «Faltan X m para el Flatiron», el porcentaje y la bandera de cuadros; y al
// pasar cada edificio famoso sale su nombre debajo.
const NOMBRE_HITO = {
  es: { rockefeller: "Rockefeller Center", catedral: "Catedral de San Patricio", biblioteca: "Biblioteca Pública", empire: "Empire State",
    madison: "Madison Square", courier: "The Courier", heladeria: "Heladería Dietsch", deposito_agua: "El depósito de agua",
    davis: "Edificio Davis", archivos_portico: "Archivos Nacionales", fbi: "Edificio del FBI", irs: "Edificio de Hacienda",
    correos_torre: "La antigua Oficina de Correos", willard: "Hotel Willard", tesoro: "Departamento del Tesoro",
    san_carlos: "Hotel San Carlos", westward_ho: "Westward Ho", biblioteca_barr: "Biblioteca Burton Barr", museo_arte: "Museo de Arte de Phoenix",
    museo_heard: "Museo Heard",
    piramide: "La pirámide", castillo: "El castillo", torre_eiffel: "La torre Eiffel", fuentes: "Las fuentes",
    cesar: "El palacio romano", noria: "La noria gigante", campanile: "El campanario de Venecia",
    parque_esculturas: "Parque de esculturas", hotel_fort: "Hotel Fort Des Moines", biblioteca_dm: "Biblioteca central",
    ruan: "La torre de acero", torre_801: "801 Grand, la torre más alta de Iowa", world_food: "Salón del Premio Mundial de la Alimentación",
    rio: "El río Des Moines",
    first_national: "First National, la torre más alta de Nebraska", woodmen: "La torre Woodmen", old_market: "El Old Market",
    orpheum: "El teatro Orpheum",
    epic_center: "Epic Center, la torre más alta de Kansas", museo_aviacion: "Museo de la aviación", century_ii: "Century II",
    old_courthouse: "El antiguo juzgado", busch_stadium: "El estadio de los Cardinals", union_station_stl: "Union Station",
    soldiers_monument: "El Monumento a los Soldados y Marineros", statehouse_in: "El Capitolio de Indiana",
    lucas_oil: "El estadio de los Colts", jw_marriott: "El hotel de cristal azul",
    spirit_detroit: "El Espíritu de Detroit", fox_theatre: "El teatro Fox",
    puno_joe_louis: "El puño de Joe Louis", guardian_building: "El Guardian Building",
    hancock: "El John Hancock", water_tower: "La Water Tower, la que aguantó el gran incendio",
    tribune_tower: "La Tribune Tower", wrigley_building: "El Wrigley Building", trump_chicago: "La torre Trump",
    gesu_church: "La iglesia del Gesu", germania: "El Germania, el de los cascos de cobre",
    pfister_hotel: "El hotel Pfister", city_hall_mke: "El Ayuntamiento de Milwaukee", us_bank_center: "El U.S. Bank Center, el más alto de Wisconsin",
    city_hall_mpls: "El Ayuntamiento de Minneapolis", ids_center: "El IDS Center, el más alto de Minnesota",
    foshay_tower: "La Foshay Tower, el obelisco", wells_fargo_mpls: "El Wells Fargo Center", basilica_mary: "La basílica de Santa María",
    hotel_alex_johnson: "El hotel Alex Johnson", dino_park: "El dinosaurio del Dinosaur Park", wall_drug: "El cartel de Wall Drug",
    avenida_banderas: "La Avenida de las Banderas",
    hotel_donaldson: "El hotel Donaldson", np_depot: "La estación del Northern Pacific", black_building: "El Black Building",
    radisson_fargo: "La torre Radisson, la más alta de Fargo",
    bank_of_america_hou: "El Bank of America Center", jpmorgan_hou: "La JPMorgan Chase Tower, la más alta de Texas",
    city_hall_hou: "El Ayuntamiento de Houston", saturno_v: "El Saturno V, el cohete de la Luna",
    bricktown: "Los almacenes de Bricktown", devon_tower: "La Devon Tower, la más alta de Oklahoma", cristal_bridge: "El Crystal Bridge",
    river_market: "El River Market", clinton_library: "La biblioteca de Clinton", old_state_house: "El viejo Capitolio de Arkansas",
    old_capitol_ms: "El viejo Capitolio de Misisipi", casa_blues: "Un bar de blues de Farish Street",
    casa_criolla: "Una casa criolla del Barrio Francés", cafe_du_monde: "El Café du Monde", superdome: "El Superdome",
    alabama_theatre: "El teatro Alabama", sloss_hornos: "Los hornos Sloss",
    honky_tonk: "Un honky-tonk de Broadway", ryman: "El auditorio Ryman", batman_building: "El «edificio Batman»",
    slugger_museum: "El museo del bate Louisville Slugger", destileria: "Una destilería de bourbon", pollo_frito: "El pollo frito de Kentucky",
    mural_ficha: "El mural de la ficha policial", capitolio_georgia: "El Capitolio de Georgia", torre_piramide: "La torre de la pirámide dorada",
    westin_cilindro: "El hotel del cilindro de cristal",
    torre_corona: "La torre de la corona", garaje_carreras: "Un taller de carreras", iglesia_presbiteriana: "La iglesia presbiteriana",
    torre_led: "La torre de las luces",
    rainbow_row: "Rainbow Row, las casas de colores", san_miguel: "La iglesia de San Miguel", mercado_charleston: "El Market Hall",
    casa_battery: "Una mansión de la Battery", hotel_deco_rosa: "Un hotel art déco de Ocean Drive",
    hotel_deco_azul: "Un hotel art déco de Ocean Drive", playa_socorrista: "La playa de Miami Beach",
    kimo_theatre: "El teatro KiMo", casa_adobe: "Una casa de adobe", motel_66: "Un motel de la Ruta 66",
    torre_daniels: "La torre del reloj", union_station_den: "La Union Station", oso_azul: "El oso azul",
    cheyenne_depot: "La estación de la Union Pacific", plains_hotel: "El hotel Plains", big_boy: "La locomotora Big Boy",
    billings_depot: "La estación del Northern Pacific", first_interstate: "La torre más alta de Montana", moss_mansion: "La mansión Moss",
    boise_depot: "La estación de Boise", egyptian_theatre: "El teatro egipcio", casa_vasca: "El barrio vasco",
    city_county_slc: "El ayuntamiento", depot_slc: "La estación de la Union Pacific", beehive_house: "La casa de la colmena",
    mercado_pike: "El mercado de Pike Place", smith_tower: "La Smith Tower", biblioteca_seattle: "La biblioteca de cristal",
    powells: "La librería más grande del mundo", portland_building: "Portlandia", union_station_pdx: "La estación: GO BY TRAIN",
    teatro_4th: "El teatro de la 4th Avenue", cabana_troncos: "La cabaña de troncos", hotel_captain_cook: "El hotel Captain Cook",
    aloha_tower: "La torre Aloha", royal_hawaiian: "El palacio rosa", capitolio_hawaii: "El Capitolio de Hawái",
    capitol_records: "La torre de los discos", el_capitan: "El teatro El Capitan", hotel_roosevelt: "El hotel Roosevelt",
    daniel_boone_hotel: "El hotel Daniel Boone", panaderia_pepperoni: "La panadería de los pepperoni rolls", tipple_carbon: "El cargadero de carbón",
    estacion_main_st: "La estación de Main Street", departamento_guerra: "El Departamento de Guerra", teatro_byrd: "El teatro Byrd",
    torre_reloj_bal: "La torre del reloj", casas_formstone: "Las casas de los escalones de mármol", acuario: "El acuario",
    opera_wilmington: "El teatro de la ópera", heladeria: "La heladería", casa_mecedoras: "La casa de las mecedoras",
    ayuntamiento_philly: "El ayuntamiento de William Penn", museo_arte: "El museo de las escaleras", freiduria: "La freiduría",
    boardwalk_hall: "El gran salón del Boardwalk", steel_pier: "El muelle de la noria", lucy_elefanta: "Lucy, la elefanta",
    torre_seguros: "La torre de los seguros", casa_mark_twain: "La casa de Mark Twain", old_state_house: "El antiguo Capitolio",
    catedral_san_jose: "La catedral de San José", aetna: "La sede de Aetna",
    g_fox: "Los almacenes G. Fox", cheney_building: "El Cheney Building", center_church: "Center Church", cementerio_antiguo: "El cementerio de 1640",
    atheneum: "El museo Wadsworth Atheneum", ayuntamiento_hfd: "El ayuntamiento de Hartford", biblioteca_hfd: "La biblioteca de Hartford",
    butler_mccook: "La casa Butler-McCook", bushnell_teatro: "El teatro Bushnell", parque_bushnell: "El parque Bushnell",
    ayuntamiento_btv: "El ayuntamiento de Burlington", heladeria_vaca: "La heladería de las vacas", granero_rojo: "El granero rojo",
    observatorio_portland: "El observatorio de 1807", almacen_old_port: "Los almacenes del Old Port", casa_langostas: "La casa de las langostas",
    teatro_palace: "El teatro Palace", city_hall_mht: "El ayuntamiento de Manchester", diner_flecha: "El diner de las primarias",
    bicho_azul_edificio: "El bicho azul gigante", arcade_ri: "La galería más antigua del país", torre_superman: "El rascacielos de Superman" },
  en: { catedral: "St. Patrick's Cathedral", biblioteca: "Public Library", deposito_agua: "The water tower", davis: "Davis Building",
    archivos_portico: "National Archives", fbi: "FBI Building", irs: "IRS Building", correos_torre: "Old Post Office",
    tesoro: "Treasury Department", biblioteca_barr: "Burton Barr Library", museo_arte: "Phoenix Art Museum", museo_heard: "Heard Museum",
    heladeria: "Dietsch Brothers",
    piramide: "The pyramid", castillo: "The castle", torre_eiffel: "The Eiffel Tower", fuentes: "The fountains",
    cesar: "The Roman palace", noria: "The giant wheel", campanile: "The Venice bell tower",
    parque_esculturas: "Sculpture Park", biblioteca_dm: "Central Library", ruan: "The steel tower",
    torre_801: "801 Grand, Iowa's tallest tower", world_food: "World Food Prize Hall", rio: "The Des Moines River",
    first_national: "First National, Nebraska's tallest tower", woodmen: "Woodmen Tower", old_market: "The Old Market",
    orpheum: "The Orpheum Theater",
    epic_center: "Epic Center, Kansas's tallest tower", museo_aviacion: "Aviation museum", century_ii: "Century II",
    old_courthouse: "The Old Courthouse", busch_stadium: "The Cardinals ballpark", union_station_stl: "Union Station",
    soldiers_monument: "The Soldiers' and Sailors' Monument", statehouse_in: "The Indiana Statehouse",
    lucas_oil: "The Colts' stadium", jw_marriott: "The blue glass hotel",
    spirit_detroit: "The Spirit of Detroit", fox_theatre: "The Fox Theatre",
    puno_joe_louis: "The Joe Louis Fist", guardian_building: "The Guardian Building",
    hancock: "The John Hancock Center", water_tower: "The Water Tower, which survived the Great Fire",
    tribune_tower: "The Tribune Tower", wrigley_building: "The Wrigley Building", trump_chicago: "Trump Tower",
    gesu_church: "Gesu Church", germania: "The Germania Building, with its copper helmets",
    pfister_hotel: "The Pfister Hotel", city_hall_mke: "Milwaukee City Hall", us_bank_center: "The U.S. Bank Center, the tallest in Wisconsin",
    city_hall_mpls: "Minneapolis City Hall", ids_center: "The IDS Center, the tallest in Minnesota",
    foshay_tower: "The Foshay Tower, the obelisk", wells_fargo_mpls: "The Wells Fargo Center", basilica_mary: "The Basilica of Saint Mary",
    hotel_alex_johnson: "The Hotel Alex Johnson", dino_park: "The Dinosaur Park dinosaur", wall_drug: "The Wall Drug sign",
    avenida_banderas: "The Avenue of Flags",
    hotel_donaldson: "The Hotel Donaldson", np_depot: "The Northern Pacific Depot", black_building: "The Black Building",
    radisson_fargo: "The Radisson tower, the tallest in Fargo",
    bank_of_america_hou: "The Bank of America Center", jpmorgan_hou: "The JPMorgan Chase Tower, the tallest in Texas",
    city_hall_hou: "Houston City Hall", saturno_v: "The Saturn V, the Moon rocket",
    bricktown: "The Bricktown warehouses", devon_tower: "The Devon Tower, the tallest in Oklahoma", cristal_bridge: "The Crystal Bridge",
    river_market: "The River Market", clinton_library: "The Clinton Library", old_state_house: "The Old State House",
    old_capitol_ms: "The Old Mississippi Capitol", casa_blues: "A Farish Street blues bar",
    casa_criolla: "A French Quarter Creole townhouse", cafe_du_monde: "Café du Monde", superdome: "The Superdome",
    alabama_theatre: "The Alabama Theatre", sloss_hornos: "Sloss Furnaces",
    honky_tonk: "A Broadway honky-tonk", ryman: "The Ryman Auditorium", batman_building: "The “Batman Building”",
    slugger_museum: "The Louisville Slugger Museum", destileria: "A bourbon distillery", pollo_frito: "Kentucky fried chicken",
    mural_ficha: "The mugshot mural", capitolio_georgia: "The Georgia State Capitol", torre_piramide: "The golden pyramid tower",
    westin_cilindro: "The glass cylinder hotel",
    torre_corona: "The crown tower", garaje_carreras: "A race shop", iglesia_presbiteriana: "The Presbyterian church",
    torre_led: "The tower of lights",
    rainbow_row: "Rainbow Row, the colorful houses", san_miguel: "St. Michael's Church", mercado_charleston: "The Market Hall",
    casa_battery: "A Battery mansion", hotel_deco_rosa: "An Ocean Drive Art Deco hotel",
    hotel_deco_azul: "An Ocean Drive Art Deco hotel", playa_socorrista: "Miami Beach",
    kimo_theatre: "The KiMo Theatre", casa_adobe: "An adobe house", motel_66: "A Route 66 motel",
    torre_daniels: "The clock tower", union_station_den: "Union Station", oso_azul: "The big blue bear",
    cheyenne_depot: "The Union Pacific depot", plains_hotel: "The Plains Hotel", big_boy: "The Big Boy locomotive",
    billings_depot: "The Northern Pacific depot", first_interstate: "Montana's tallest tower", moss_mansion: "The Moss Mansion",
    boise_depot: "The Boise Depot", egyptian_theatre: "The Egyptian Theatre", casa_vasca: "The Basque Block",
    city_county_slc: "City and County Building", depot_slc: "The Union Pacific depot", beehive_house: "The Beehive House",
    mercado_pike: "Pike Place Market", smith_tower: "The Smith Tower", biblioteca_seattle: "The glass library",
    powells: "Powell's City of Books", portland_building: "Portlandia", union_station_pdx: "Union Station: GO BY TRAIN",
    teatro_4th: "The 4th Avenue Theatre", cabana_troncos: "The log cabin", hotel_captain_cook: "The Hotel Captain Cook",
    aloha_tower: "Aloha Tower", royal_hawaiian: "The Pink Palace", capitolio_hawaii: "The Hawaii State Capitol",
    capitol_records: "The Capitol Records tower", el_capitan: "The El Capitan Theatre", hotel_roosevelt: "The Roosevelt Hotel",
    daniel_boone_hotel: "The Daniel Boone Hotel", panaderia_pepperoni: "The pepperoni roll bakery", tipple_carbon: "The coal tipple",
    estacion_main_st: "Main Street Station", departamento_guerra: "The Department of War", teatro_byrd: "The Byrd Theatre",
    torre_reloj_bal: "The clock tower", casas_formstone: "The marble-step rowhouses", acuario: "The aquarium",
    opera_wilmington: "The Grand Opera House", heladeria: "The ice cream parlor", casa_mecedoras: "The rocking chair house",
    ayuntamiento_philly: "City Hall and William Penn", museo_arte: "The art museum steps", freiduria: "The fry shop",
    boardwalk_hall: "Boardwalk Hall", steel_pier: "The Steel Pier", lucy_elefanta: "Lucy the Elephant",
    torre_seguros: "The insurance tower", casa_mark_twain: "Mark Twain's house", old_state_house: "The Old State House",
    catedral_san_jose: "St. Joseph Cathedral", aetna: "Aetna headquarters",
    g_fox: "G. Fox & Co.", cheney_building: "The Cheney Building", center_church: "Center Church", cementerio_antiguo: "The 1640 burying ground",
    atheneum: "The Wadsworth Atheneum", ayuntamiento_hfd: "Hartford City Hall", biblioteca_hfd: "Hartford Public Library",
    butler_mccook: "The Butler-McCook House", bushnell_teatro: "The Bushnell theater", parque_bushnell: "Bushnell Park",
    ayuntamiento_btv: "Burlington City Hall", heladeria_vaca: "The cow ice cream shop", granero_rojo: "The red barn",
    observatorio_portland: "The 1807 Observatory", almacen_old_port: "The Old Port warehouses", casa_langostas: "The lobster shack",
    teatro_palace: "The Palace Theatre", city_hall_mht: "Manchester City Hall", diner_flecha: "The primary diner",
    bicho_azul_edificio: "The Big Blue Bug", arcade_ri: "The oldest mall in America", torre_superman: "The Superman Building" },
};
let hitosBarra = [], hitoAvisado = 0, mitadAvisada = false;
const barras = [...document.querySelectorAll(".pgPista")];
function prepararBarra() {
  const n = nivelActual;
  document.getElementById("hudProgreso").classList.toggle("hidden", !n);
  document.getElementById("hudScore").classList.toggle("hidden", !!n);
  document.getElementById("hudChapas").classList.toggle("hidden", !n || !n.chapas);
  if (!n) return;
  // 12/11: arriba del todo, en que nivel se esta
  document.querySelector("#hudProgreso .pgNivel").textContent = `${t("nivelN").replace("{n}", n.numero)} · ${n.nombre} · ${n.lugar}`;
  hitosBarra = hitosDeNivel(n);
  hitoAvisado = hitosBarra.filter((h) => h.d < distance).length;
  mitadAvisada = distance > n.largo / 2;
  hudFaltaPintada = -1;
  document.querySelector("#hudProgreso .pgHitoNombre").classList.add("hidden");
  const marcas = hitosBarra.map((h) => `<i class="pgHito" style="left:${(100 * h.d / n.largo).toFixed(1)}%"></i>`).join("")
    + (n.control ? `<i class="pgControl" style="left:${(100 * n.control / n.largo).toFixed(1)}%">${icono("control")}</i>` : "")
    + `<i class="pgMeta">${icono("meta")}</i>`;
  for (const b of barras) {
    b.querySelector(".pgMarcas").innerHTML = marcas;
    b.querySelector(".pgYo").innerHTML = `<img src="${urlPegatina("taco")}" alt="">`;
  }
  pintarChapas();
}
function pintarBarra(el, d) {
  const n = nivelActual;
  const k = Math.max(0, Math.min(1, d / n.largo));
  el.querySelector(".pgLleno").style.transform = `scaleX(${k})`;
  el.querySelector(".pgYo").style.left = `${(k * 100).toFixed(2)}%`;
}
function pintarChapas() {
  const el = document.getElementById("hudChapas");
  if (!nivelActual || !nivelActual.chapas) return;
  const antes = (getNiveles()[nivelActual.id] || {}).chapas || [];
  el.innerHTML = [0, 1, 2].map((i) => {
    const clase = intento && intento.chapas[i] ? "cogida" : antes[i] ? "antes" : "falta";
    return `<span class="chapaHud ${clase}"><img src="${urlPegatina("chapa")}" alt=""></span>`;
  }).join("")
    + (nivelActual.objeto ? `<span class="objHud"><img src="${urlPegatina(nivelActual.objeto)}" alt="">${intento ? intento.objetos.filter(Boolean).length : 0}/${OBJETOS_POR_NIVEL}</span>` : "");
}
// ---- Llegada a la Casa Blanca: unos 10 segundos ----
// 0 frena y anda hasta la escalinata · 1 sube al portico y llega a la puerta
// · 2 se da la vuelta y saluda · 3 se gira y entra · 4 se cierran las puertas.
function iniciarFinal() {
  quitarReto();
  gameState = "final";
  apagarSirenas();
  fin = { fase: 0, t: 0, v: speed, look: new THREE.Vector3(0, 0.4, -18) };
  currentLane = 1;
  py = 0; vy = 0; enSuelo = true;
  persigueLeft = 0; world.perseguir(false, true);
  isSliding = false; character.setSlidePose(false);
  rocketTimeLeft = 0; freezeTimeLeft = 0; megaTimeLeft = 0; character.setMega(1);
  if (monturaCohete) monturaCohete.visible = false;
  quitarParaguas(); if (character.setViento) character.setViento(0);
  world.setCielo(false);
  document.getElementById("hud").classList.add("hidden");
  document.getElementById("powerupBadge").classList.add("hidden");
  speedLinesEl.style.opacity = "0";
}
function frameFinal(dt) {
  fin.t += dt;
  animarPremio(dt);
  const cb = world.getCasaBlanca();
  if (!cb) { completarNivel(); return; }
  if (nivelActual.final === "camion") { finalCamion(dt, cb); return; }
  if (nivelActual.final === "mitin") { finalMitin(dt, cb); return; }
  if (nivelActual.final === "parada") { finalCamion(dt, cb, cb.position.z + (nivelActual.parada || 3)); return; }
  const zPasos = cb.position.z + 8.8;     // pie de la escalinata del portico norte
  const zPuerta = cb.position.z + 0.06;
  // Por el camino de coches: en el jardin la fuente queda en medio, asi que
  // entre 31 y 9 de la fachada se rodea por la curva de la derecha (radio 11).
  const u = -cb.position.z;
  const xCamino = u > 9 && u < 31 ? 11 * Math.sin(((u - 9) / 22) * Math.PI) : 0;
  playerX += (xCamino - playerX) * Math.min(1, dt * 6);
  // 08/11: Isidro: «al llegar a la Casa Blanca el personaje gira de forma poco
  // natural». Rodeaba la fuente de lado, mirando siempre al frente. Ahora mira
  // hacia donde va por la curva (la pendiente del camino).
  if (fin.fase <= 1) {
    const pendiente = u > 9 && u < 31 ? -11 * Math.cos(((u - 9) / 22) * Math.PI) * (Math.PI / 22) : 0;
    const rumbo = -Math.atan(pendiente);
    character.object3D.rotation.y += (rumbo - character.object3D.rotation.y) * Math.min(1, dt * 6);
  }
  let dz = 0;
  if (fin.fase === 0) {
    fin.v = Math.max(7, Math.min(fin.v - dt * 5, -zPasos * 1.6 + 6));
    dz = fin.v * dt;
    character.updateRun(dt, Math.max(0.45, fin.v / BASE_SPEED));
    if (zPasos + dz >= 0) fin.fase = 1;
  } else if (fin.fase === 1) {
    dz = 2.6 * dt;
    py = Math.min(1, Math.max(0, zPasos / 1.8));
    character.updateRun(dt, 0.45);
    if (zPuerta + dz >= -1.4) { fin.fase = 2; fin.t = 0; showBubble(t("finCasaBlanca"), 1300, 3); vibrate([30, 40, 30]); mostrarPremio("taco_perfecto"); spawnConfetti(30); }
  } else if (fin.fase === 2) {
    character.object3D.rotation.y += (Math.PI - character.object3D.rotation.y) * Math.min(1, dt * 5);
    character.setIdlePose(fin.t + 1);
    if (fin.t > 2.6) { fin.fase = 3; fin.t = 0; }
  } else if (fin.fase === 3) {
    character.object3D.rotation.y += (0 - character.object3D.rotation.y) * Math.min(1, dt * 6);
    if (fin.t > 0.45) { dz = 2.2 * dt; character.updateRun(dt, 0.4); if (mazorca) mazorca.visible = false; }
    if (zPuerta + dz > 0.9) { fin.fase = 4; fin.t = 0; character.object3D.visible = false; }
  } else if (fin.fase === 4) {
    const k = Math.min(1, fin.t / 0.9);
    const suave = k * k * (3 - 2 * k);
    for (const h of cb.userData.puertas || []) h.rotation.y = Math.PI / 2 + (h.userData.cerrada - Math.PI / 2) * suave;
    if (fin.t > 1.7) { fin.fase = 5; completarNivel(); }
  }
  if (dz) world.update(dz);
  character.object3D.position.set(playerX, py, 0);
  shadowBlob.position.set(playerX, py + 0.06, 0);
  // Camara de cine: baja y se acerca a medida que llega al portico.
  const cerca = fin.fase >= 2;
  const objetivo = cerca ? new THREE.Vector3(1.2, 3.4 + py, 12.5) : new THREE.Vector3(playerX * 0.6, 4.4 + py, 11);
  const mira = cerca ? new THREE.Vector3(0, 3.6 + py, -3) : new THREE.Vector3(playerX * 0.8, 2.6 + py, -6);
  camera.position.lerp(objetivo, Math.min(1, dt * 1.6));
  fin.look.lerp(mira, Math.min(1, dt * 1.6));
  camera.lookAt(fin.look);
}
// Llegada al camion de tacos (Nueva York): frena, se planta delante, se da la
// vuelta y saluda con la tortilla recuperada.
// (27/10: tambien el del diner de Phoenix, con `zParada` propia.)
function finalCamion(dt, flat, zParadaDada) {
  const zParada = zParadaDada !== undefined ? zParadaDada : flat.position.z + 21.6 + 1.6;   // delante del morro del camion
  playerX += (0 - playerX) * Math.min(1, dt * 4);
  let dz = 0;
  if (fin.fase === 0) {
    fin.v = Math.max(5, Math.min(fin.v - dt * 6, -zParada * 1.5 + 4));
    dz = fin.v * dt;
    character.updateRun(dt, Math.max(0.45, fin.v / BASE_SPEED));
    if (zParada + dz >= 0) { dz = Math.max(0, -zParada); fin.fase = 2; fin.t = 0; showBubble(finTexto(nivelActual), 1300, 3); if (!lider) showBubble(dicho((FRASES[getLang()] || FRASES.es).meta), 2600, 2); vibrate([30, 40, 30]); mostrarPremio(premioDe(nivelActual)); spawnConfetti(30); }
  } else if (fin.fase === 2) {
    character.object3D.rotation.y += (Math.PI - character.object3D.rotation.y) * Math.min(1, dt * 5);
    // 14/11: Nashville: en la meta baila el YMCA (5,3 s en vez de 2,8).
    const ymca = nivelActual.baileFinal === "ymca" && !!character.setYMCA;
    if (ymca) bailarYMCA(fin.t); else character.setIdlePose(fin.t + 1);
    if (fin.t > (ymca ? YMCA_T0 + 8 * YMCA_PASO + 0.25 : 2.8)) { fin.fase = 5; quitarYMCA(); completarNivel(); }
  }
  // 26/11/2026 (2): tambien parado: si no, mientras celebra se congelaba todo
  // (el publico, las banderas, los coches).
  world.update(dz);
  py = 0;
  character.object3D.position.set(playerX, 0, 0);
  shadowBlob.position.set(playerX, 0.06, 0);
  const cerca = fin.fase >= 2;
  // En el diner, mas lejos y mas alto: que se vea el chile gigante del tejado.
  // 29/10: el nivel puede traer su propia camara (Las Vegas, mirando la torre).
  const lejos = zParadaDada !== undefined;
  const cf = nivelActual && nivelActual.camaraFinal;
  // 01/11: mirando hacia arriba, el destello del sol (se pinta encima de todo)
  // caia sobre el edificio del final: fuera mientras dura.
  // Y la camara, mas atras que en la carrera, dejaba fuera el fondo del cielo
  // (se veia un gris en pico): que vea mas lejos mientras dura.
  if (cerca && cf) {
    sunGlare.visible = false;
    if (camera.far !== 420) { camera.far = 420; camera.updateProjectionMatrix(); }
  }
  const objetivo = cerca ? (cf ? new THREE.Vector3(...cf.pos) : lejos ? new THREE.Vector3(2.6, 4.6, 16) : new THREE.Vector3(2.0, 3.2, 9.5)) : new THREE.Vector3(0, 4.6, 11);
  const mira = cerca ? (cf ? new THREE.Vector3(...cf.mira) : lejos ? new THREE.Vector3(0, 4.4, -6) : new THREE.Vector3(0, 2.2, -3)) : new THREE.Vector3(0, 2.4, -8);
  camera.position.lerp(objetivo, Math.min(1, dt * 1.6));
  fin.look.lerp(mira, Math.min(1, dt * 1.6));
  camera.lookAt(fin.look);
}

// Mitin en el juzgado (Findlay): frena, sube los escalones del escenario, se
// planta en medio, se da la vuelta y saluda; el maiz aparece por encima.
// 27/10: el ingrediente recuperado es una pegatina como el taco (antes el
// emoji, que en cada movil sale distinto), y sale en los tres finales.
let mazorca = null;
const texPremio = {};
// 28/10: ya no hay ingredientes: al ganar un estado sale la urna (en la Casa
// Blanca, el taco bowl que se pide al llegar).
function premioDe(n) { return n && n.id === "washington" ? "taco_perfecto" : "voto"; }
function finTexto(n) { return t("votaRojo").replace("{e}", nombreEstado(n.estado, getLang())); }
function mostrarPremio(nombre) {
  if (!texPremio[nombre]) {
    texPremio[nombre] = new THREE.CanvasTexture(lienzoPegatina(nombre));
    texPremio[nombre].colorSpace = THREE.SRGBColorSpace;
  }
  if (!mazorca) {
    mazorca = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    mazorca.renderOrder = 10;
    scene.add(mazorca);
  }
  mazorca.material.map = texPremio[nombre];
  mazorca.material.needsUpdate = true;
  mazorca.scale.setScalar(0.01);
  mazorca.visible = true;
  mazorca.userData.t = 0;
}
// Encima de la cabeza: crece con un saltito y flota.
function animarPremio(dt) {
  if (!mazorca || !mazorca.visible) return;
  mazorca.userData.t += dt;
  const k = Math.min(1, mazorca.userData.t / 0.6);
  mazorca.scale.setScalar(1.6 * k * (2 - k));
  mazorca.position.set(character.object3D.position.x, py + 3.0 + 0.5 * k + Math.sin(mazorca.userData.t * 3) * 0.08, character.object3D.position.z);
}
function finalMitin(dt, cb) {
  const zPie = cb.position.z + 18.4;      // pie de los escalones del escenario
  const zParada = cb.position.z + 12.8;   // en medio del escenario
  playerX += (0 - playerX) * Math.min(1, dt * 4);
  let dz = 0;
  if (fin.fase === 0) {
    fin.v = Math.max(6, Math.min(fin.v - dt * 5, -zPie * 1.5 + 5));
    dz = fin.v * dt;
    character.updateRun(dt, Math.max(0.45, fin.v / BASE_SPEED));
    if (zPie + dz >= 0) fin.fase = 1;
  } else if (fin.fase === 1) {
    dz = Math.min(2.8 * dt, Math.max(0, -zParada));
    character.updateRun(dt, 0.45);
    if (zParada + dz >= -0.02) {
      fin.fase = 2; fin.t = 0;
      showBubble(finTexto(nivelActual), 1300, 3);
      if (!lider) showBubble(dicho((FRASES[getLang()] || FRASES.es).meta), 2600, 2);
      vibrate([30, 40, 30]);
      mostrarPremio(premioDe(nivelActual));
      spawnConfetti(30);
    }
  } else if (fin.fase === 2) {
    character.object3D.rotation.y += (Math.PI - character.object3D.rotation.y) * Math.min(1, dt * 5);
    character.setIdlePose(fin.t + 1);
    if (fin.t > 3.2) { fin.fase = 5; completarNivel(); }
  }
  if (dz) world.update(dz);
  // Los escalones: suben 1 en los 2,4 que hay entre el pie y el escenario.
  const subido = zPie + dz > 0 ? Math.min(1, (zPie + dz) / 2.4) : 0;
  if (fin.fase <= 1) py = subido;
  character.object3D.position.set(playerX, py, 0);
  shadowBlob.position.set(playerX, py + 0.06, 0);
  const cerca = fin.fase >= 2;
  const objetivo = cerca ? new THREE.Vector3(1.6, 3.6 + py, 10.5) : new THREE.Vector3(0, 4.6 + py, 11);
  const mira = cerca ? new THREE.Vector3(0, 2.6 + py, -3) : new THREE.Vector3(0, 2.4 + py, -8);
  camera.position.lerp(objetivo, Math.min(1, dt * 1.6));
  fin.look.lerp(mira, Math.min(1, dt * 1.6));
  camera.lookAt(fin.look);
}

function completarNivel() {
  gameState = "completado";
  const n = nivelActual;
  const tacos = Math.floor(tacosThisRun);
  const antes = getNiveles();
  const abiertosAntes = NIVELES.filter((x) => nivelAbierto(x, antes)).map((x) => x.id);
  const sinFinAntes = sinFinAbierto(antes);
  const esquiAntes = esquiAbierto(antes);
  const votosAntes = votosGanados(NIVELES, antes);
  const estadoNuevo = !antes[n.id];   // (antes es el mismo objeto que se guarda: mirarlo ya)
  const cobrados = conBonus(tacos);   // (13/11: con la Recaudacion y el finde x2)
  addTacos(cobrados);
  finCarreraPase(true);
  const r = guardarNivel(n.id, { sinChocar: !intento.chocado, chapas: intento.chapas });
  misiones.fijarDisponibles(misionPosible);
  avisarMisiones([...misiones.evento("tacos", tacosThisRun), ...misiones.evento("distancia", distance)]);
  document.getElementById("nivelFinTitulo").textContent = n.id === "washington" ? t("llegadaCasaBlanca") : finTexto(n);
  document.getElementById("nivelFinPremio").src = urlPegatina(premioDe(n));
  pintarSinFin();
  const est = estrellasDe(r);
  // 05/11: con muchos menos tacos por la calle, cada victoria trae un premio
  // en tacos segun las estrellas, para que la tienda siga a mano.
  const premio = PREMIO_BASE + PREMIO_ESTRELLA * Math.max(1, est);
  addTacos(premio);
  const yaHechos = getNiveles();
  const votosAhora = votosGanados(NIVELES, yaHechos);
  const todoRojo = NIVELES.every((x) => x.id === "washington" || yaHechos[x.id]);
  document.getElementById("nivelFinVictoria").innerHTML = `<b>${t("victoria" + Math.max(1, est))}</b>`
    + (estadoNuevo ? ` · ${t("masVotos").replace("{n}", n.votos)}` : "")
    + `<div>${t("llevasVotos").replace("{n}", votosAhora)}</div>`;
  document.getElementById("nivelFinPost").innerHTML = `<div class="postCabeza"><img src="${urlPegatina("chapa")}" alt=""><div><b>${t("candidato")}</b><small>@ElCandidato</small></div></div>`
    + `<p>${postDe(n, getLang(), votosAntes, votosAhora, todoRojo)}</p>`;
  document.getElementById("nivelFinEstrellas").innerHTML = [0, 1, 2].map((i) => icono(i < est ? "estrella" : "estrellaVacia")).join("");
  // Los tres objetivos: lo de este intento, y las chapas que ya tenias.
  const chapasYa = r.chapas.filter(Boolean).length;
  const objetivos = [
    [true, t("objMeta")],
    [!intento.chocado || r.sinChocar, t("objSinChocar")],
    [chapasYa === 3, `${t("objChapas")} (${chapasYa}/3)`],
  ];
  // 05/11: el objeto de la ciudad (no cuenta para las estrellas: da tacos).
  if (n.objeto) {
    const cogidos = intento.objetos.filter(Boolean).length;
    objetivos.push([cogidos === OBJETOS_POR_NIVEL, `${t("objObjetos").replace("{o}", nombreObjetos(n))} (${cogidos}/${OBJETOS_POR_NIVEL})`]);
  }
  document.getElementById("nivelFinObjetivos").innerHTML = objetivos.map(([ok, txt]) => `<li>${icono(ok ? "check" : "cruz")}<span>${txt}</span></li>`).join("");
  document.getElementById("nivelFinTacos").textContent = cobrados + premio;
  document.getElementById("nivelFinBonus").textContent = t("premioVictoria").replace("{n}", premio);
  // ¿Se ha abierto algo nuevo?
  const ahora = getNiveles();
  const nuevos = NIVELES.filter((x) => nivelAbierto(x, ahora) && !abiertosAntes.includes(x.id));
  const avisos = nuevos.map((x) => t("nivelDesbloqueado").replace("{n}", x.nombre));
  if (!sinFinAntes && sinFinAbierto(ahora)) avisos.push(t("sinFinDesbloqueado"));
  if (!esquiAntes && esquiAbierto(ahora)) avisos.push(t("esquiDesbloqueado"));
  const des = document.getElementById("nivelFinDesbloqueo");
  des.innerHTML = avisos.map((a) => `<div>${icono("candado").replace("#9aa4b8", "#2fa84f").replace("#9aa4b8", "#2fa84f")} ${a}</div>`).join("");
  des.classList.toggle("hidden", !avisos.length);
  pintarMisiones("misionesNivel");
  // 08/11/2026: el boton grande lleva al siguiente nivel, y el mapa ya lo
  // trae elegido (antes volvia a salir el mismo).
  const sig = siguienteAbierto(n, ahora);
  const bSig = document.getElementById("nivelFinSiguiente");
  bSig.classList.toggle("hidden", !sig);
  document.getElementById("nivelFinMapa").className = sig ? "smallBtn" : "bigBtn";
  // (La calle debajo, en pequeño: en un movil de 360 px partia el boton.)
  if (sig) { bSig.textContent = t("siguienteNivel"); const sm = document.createElement("small"); sm.textContent = sig.nombre; bSig.appendChild(sm); }
  nivelElegido = sig ? sig.id : null;
  document.getElementById("nivelFin").classList.remove("hidden");
  spawnConfetti(45);
  sndFanfarria();
  abrirCajasLuego(1800);
}
// ---- Jefe: barra de vida y premio ----
// 28/10: en Washington el Burrito-Bot viene mandado por la Liga del Pantano.
// 29/10: en Las Vegas es un debate.
// 03/11: y el dragon de China (Des Moines y el sin fin).
function textoJefe(clave) {
  const id = nivelActual && nivelActual.id;
  if (world.tipoJefe() === "dragon") return t(clave + "Dragon");
  // 09/11: los jefes nuevos (pinguino, papeles, toro, cerebro, pantano).
  const tj = world.tipoJefe();
  if (tj && tj !== "robot") return t(clave + "_" + tj);
  return t(id === "washington" ? clave + "Dc" : id === "vegas" ? clave + "Vegas" : clave);
}
// La barra del jefe. En el debate es la encuesta: tú en rojo contra el robot
// en amarillo; empieza 50-50 y cada frase que le da te sube un 10 %.
function pintarBarraJefe(vida) {
  const debate = !!(nivelActual && nivelActual.debate);
  const barra = document.getElementById("bossBar");
  barra.classList.toggle("debate", debate);
  if (!debate) {
    const tj = world.tipoJefe();
    barra.querySelector(".bossName").textContent = tj === "dragon" ? t("dragonNombre") : tj && tj !== "robot" ? t("jefeNombre_" + tj) : "BURRITO-BOT";
    document.getElementById("bossFill").style.width = `${(vida / world.vidaJefe()) * 100}%`;
    return;
  }
  const yo = Math.round(50 + ((world.vidaJefe() - vida) / world.vidaJefe()) * 50);
  barra.querySelector(".bossName").innerHTML = `<span class="yo">${t("encuestaYo")} ${yo} %</span> ${t("encuesta")} <span class="el">${100 - yo} % BOT</span>`;
  document.getElementById("bossFill").style.width = `${yo}%`;
}
// 31/10: llega el helicoptero de la tele de las Fake News.
world.onHelicoptero(() => {
  setTimeout(() => { if (gameState === "playing") showBubble(dicho((FRASES[getLang()] || FRASES.es).furgoneta), 1600); }, 1200);
});
// 08/11/2026 (2): el desvio (levels.js, aplicarGiros). 27/11: Isidro: «no
// quiero que salga un cartel en grande, puede salir arriba en pequeño; solo
// quiero que el personaje gire por ellas». Se gira de verdad por la calle
// (world.js, doblarMundo) y arriba sale, pequeña, la placa de la calle nueva.
let giroReloj = 0;
world.onGiro((lado, calle) => {
  const el = document.getElementById("giroCalle");
  el.querySelector("small").textContent = t("ahoraPor");
  el.querySelector(".placa").textContent = lado > 0 ? `${calle} →` : `← ${calle}`;
  el.classList.remove("hidden");
  el.classList.remove("fuera");
  clearTimeout(giroReloj);
  giroReloj = setTimeout(() => { el.classList.add("fuera"); giroReloj = setTimeout(() => el.classList.add("hidden"), 400); }, 3200);
});
world.onJefe((evento, vida) => {
  const barra = document.getElementById("bossBar");
  if (evento === "golpe") {
    pintarBarraJefe(vida);
    flashExpression("happy", 0.5);
  } else if (evento === "derrotado") {
    if (nivelActual && nivelActual.debate) pintarBarraJefe(0);
    else document.getElementById("bossFill").style.width = "0%";
    tacosThisRun += 150;
    showBubble(textoJefe("jefeVencido"), 1300, 3);
    avisoVerde(`+150 ${TACO_IMG()}`);
    spawnConfetti(30);
    triggerCameraShake(0.06);
    vibrate([40, 30, 80]);
    avisarMisiones(misiones.evento("jefe"));
    jefesCarrera++;
    avisarRetos(contarReto("jefes"));
    setTimeout(() => barra.classList.add("hidden"), 1500);
  } else if (evento === "combo") {
    textoFlotante(t("jefeCombo"));
    vibrate([20, 20, 40]);
  } else if (evento === "furia") {
    showBubble(t("jefeFuria"), 1400, 3);
    vibrate([30, 30, 30]);
  } else if (evento === "escudo") {
    showBubble(t("jefeEscudo"), 1000, 1);
  } else if (evento === "bloquea") {
    showBubble(t("jefeBloquea"), 900, 1);
  } else if (evento === "pasa") {
    showBubble(t("jefePasaVa"), 1300, 2);
  } else if (evento === "escapa") {
    showBubble(textoJefe("jefeEscapa"), 1300, 3);
    setTimeout(() => barra.classList.add("hidden"), 1000);
  }
});

const shadowBlob = new THREE.Mesh(
  new THREE.CircleGeometry(0.4, 16),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })
);
shadowBlob.rotation.x = -Math.PI / 2;
shadowBlob.position.y = 0.06;
shadowBlob.visible = !shadowsEnabled; // con sombras reales activas, el blob 2D sobra
scene.add(shadowBlob);

// ---------- Camara dinamica (FOV punch en boost, temblor al chocar, inclinacion en giros) ----------
const BASE_FOV = 55;
const SHAKE_DURATION = 0.3;
let camBaseX = camera.position.x;
let shakeTimeLeft = 0, shakeMag = 0;
function triggerCameraShake(magnitude) {
  shakeTimeLeft = SHAKE_DURATION;
  shakeMag = magnitude;
}

// ---------- Lineas de velocidad (overlay CSS reactivo a la velocidad) ----------
const speedLinesEl = document.getElementById("speedLines");

// ---------- Polvo bajo los pies al correr rapido ----------
const dustGeo = new THREE.CircleGeometry(0.13, 8);
const dustMatBase = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0.5, depthWrite: false });
const dustPool = makePool(() => {
  const m = new THREE.Mesh(dustGeo, dustMatBase.clone());
  m.rotation.x = -Math.PI / 2;
  return m;
});
const activeDust = [];
let dustSpawnTimer = 0;
function spawnDust(x, z, y = 0) {
  const m = dustPool.acquire();
  m.visible = true;
  m.position.set(x + (Math.random() - 0.5) * 0.2, y + 0.03, z + 0.3 + Math.random() * 0.15);
  m.scale.setScalar(0.6 + Math.random() * 0.3);
  m.material.opacity = 0.5;
  if (!m.parent) scene.add(m);
  activeDust.push({ mesh: m, life: 0.4, maxLife: 0.4, vx: (Math.random() - 0.5) * 0.6 });
}
function updateDust(dt) {
  for (let i = activeDust.length - 1; i >= 0; i--) {
    const d = activeDust[i];
    d.life -= dt;
    if (d.life <= 0) { dustPool.release(d.mesh); activeDust.splice(i, 1); continue; }
    d.mesh.position.x += d.vx * dt;
    const k = d.life / d.maxLife;
    d.mesh.material.opacity = 0.5 * k;
    d.mesh.scale.setScalar((0.6 + (1 - k) * 0.5));
  }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
let resizeTimer = null;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(resize, 150);
});
resize();

// ---------- Estado de juego ----------
let gameState = "menu"; // menu | playing | gameover
let currentLane = 1;
let playerX = 0;
let elapsed = 0, speed = BASE_SPEED, distance = 0, tacosThisRun = 0;
let isJumping = false, jumpElapsed = 0;   // isJumping = en el aire (salto o caida)
let py = 0, vy = 0, enSuelo = true, camY = 0;
let megaTimeLeft = 0, freezeTimeLeft = 0, rocketTimeLeft = 0;
let nextJefeAt = JEFE_PRIMERO, misionesReloj = 0;
// Frases (25/10): cargas de microfono, hasta 3.
let frasesCargas = 0, microVisto = false, fraseDebate = 0;
const MAX_FRASES = 3;
// Lo que suelta segun lo que tenga delante (la pieza del obstaculo).
// (Las frases estan en frases.js.)
let frasesPintadas = "";
function pintarFrases() {
  // Solo toca la pagina si algo ha cambiado (se llama en cada fotograma).
  const clave = gameState + frasesCargas + microVisto;
  if (clave === frasesPintadas) return;
  frasesPintadas = clave;
  const el = document.getElementById("hudFrases");
  el.innerHTML = Array.from({ length: MAX_FRASES }, (_, i) => `<span class="${i < frasesCargas ? "lleno" : "vacio"}">${icono(i < frasesCargas ? "micro" : "microVacio")}</span>`).join("");
  el.classList.toggle("hidden", gameState !== "playing" || (frasesCargas === 0 && !microVisto));
}
function lanzarFrase() {
  if (frasesCargas <= 0) return;
  const f = FRASES[getLang()] || FRASES.es;
  const o = world.primerObstaculo(currentLane, 60);
  let texto, objetivo;
  if (o) { texto = f[o.pool] ? dicho(f[o.pool], f.nada) : sinRepetir(f.nada); objetivo = o; }
  else if (world.jefeActivo()) { texto = dicho(f[world.tipoJefe()] || f.jefe, f.nada); objetivo = "jefe"; }
  else { texto = lider && Math.random() < 0.6 ? fraseLider() : sinRepetir(f.nada); objetivo = null; }
  frasesCargas--;
  world.lanzarFrase(currentLane, texto, objetivo);
  hablar(texto);
  if (objetivo && objetivo !== "jefe") tacosThisRun += 3 * multiplier;
  flashExpression("determined", 0.6);
  triggerCameraShake(0.02);
  vibrate(25);
  sndPoint();
  pintarFrases();
}
let isSliding = false, slideElapsed = 0;
let idlePhase = 0;

let streak = 0, multiplier = 1, lastTacoTime = 0;
let shieldActive = false;
let magnetTimeLeft = 0;
let boostTimeLeft = 0;
// 28/10: botas, gesto recordado, tropezon y el coche que te persigue.
let botasTimeLeft = 0;
let gestoGuardado = null, gestoReloj = 0, coyote = 0;
let carrilAntes = 1, tropiezo = 0, persigueLeft = 0;
// 27/10: pausa, caida al chocar, parpadeo al seguir, el tramo que se ha
// anunciado y el jefe de los niveles.
let pausado = false, cuenta = 0, cayendo = 0, invulnerable = 0;
let tramoMostrado = null, jefeLanzado = false;
// 03/11: con el dragon delante, el presidente grita «¡China!» de vez en cuando.
// En el sin fin los jefes se turnan: primero el dragon y luego el robot.
let gritoChina = 0, jefeSinFin = "dragon";
let mostrarTutorial = false;

// `desde`: metros desde los que se empieza (el punto de control); 0 = desde el principio.
function resetRun(desde = 0) {
  callarVoces(); precargarVoces();
  if (mazorca) mazorca.visible = false;
  currentLane = 1;
  playerX = 0;
  elapsed = 0; speed = BASE_SPEED; distance = desde;
  tacosThisRun = desde && intento && intento.control ? intento.control.tacos : 0;
  isJumping = false; jumpElapsed = 0;
  py = 0; vy = 0; enSuelo = true; camY = 0;
  megaTimeLeft = 0; character.setMega(1);
  freezeTimeLeft = 0; rocketTimeLeft = 0; nextJefeAt = JEFE_PRIMERO; misionesReloj = 0;
  coheteLider = 0; fraseLiderT = 0;
  frasesCargas = 1;   // empieza con una para que se pruebe enseguida
  aplicarMejoras();
  municion = 0; municionPintada = "";
  avisoHielo = false; rafaga.avisada = false; rafaga.t = 3;
  document.getElementById("rafagaAviso").classList.add("hidden");
  jefesCarrera = 0; paseContado = false;
  if (monturaCohete) monturaCohete.visible = false;
  quitarParaguas(); if (character.setViento) character.setViento(0);
  if (character.setChaleco) character.setChaleco(false);
  world.setCielo(false);
  document.getElementById("bossBar").classList.add("hidden");
  if (!desde) misiones.empezarPartida();
  isSliding = false; slideElapsed = 0;
  streak = 0; multiplier = 1; lastTacoTime = 0;
  shieldActive = false; magnetTimeLeft = 0; boostTimeLeft = 0;
  botasTimeLeft = 0; gestoGuardado = null; gestoReloj = 0; coyote = 0;
  carrilAntes = 1; tropiezo = 0; persigueLeft = 0; world.perseguir(false, true);
  montado = false; superSalto = false; persigueMomento = false; dobleLeft = 0; reto = null;
  document.getElementById("retoBar").classList.add("hidden");
  quitarRodeo(); quitarPatata(); quitarHacha(); quitarRecord(); quitarLluvia(); quitarPesca(); quitarRegata();
  quitarCheque(); quitarVuelo(); quitarLei(); quitarSurf();
  quitarSiesta(); quitarRodaje(); quitarCarbon();
  quitarMinas(); quitarDesfile(); quitarPinza(); quitarSenales();
  quitarTorre(); quitarBlackjack(); quitarValla(); quitarCarrusel();
  quitarChamp(); quitarMedida(); hojasCombo = 0;
  quitarPromesas(); quitarExamen(true); miniF = 0;
  lastTacoShown = Math.floor(tacosThisRun);
  shakeTimeLeft = 0;
  pausado = false; cuenta = 0; cayendo = 0; invulnerable = 0;
  tramoMostrado = null; jefeLanzado = false; gritoChina = 0; jefeSinFin = "dragon";
  ponerAlReves(false);
  rachaNotas = 0; ultimaNota = -9; quitarYMCA();
  if (!desde) { votosMision = 0; votosHecha = false; }
  ponerVotos();
  rebufoT = 0; ponerRebufo();
  rachaGolf = 0; rachaPuertas = 0;
  if (typeof apagarSirenas === "function") apagarSirenas();
  mostrarTutorial = !!nivelActual && nivelActual.numero === 1 && !getNiveles()[nivelActual.id];
  character.object3D.position.set(0, 0, 0);
  character.object3D.rotation.set(0, 0, 0);
  character.object3D.scale.set(1, 1, 1);
  character.setSlidePose(false);
  character.setShieldActive(false);
  character.setExpression("normal");
  appliedExpression = "normal";
  expressionFlashLeft = 0;
  const zoneChoice = getSettings().selectedZone || "auto";
  // En un nivel manda el nivel (su zona, su luz y su calle); en el sin fin, la zona elegida.
  world.setNivel(nivelActual);
  world.setLuz(nivelActual ? nivelActual.luz : null);
  aplicarLuz(nivelActual ? nivelActual.luz : null);
  // 25/10: cada mapa por separado. En «Auto» se sortea UNA zona al empezar y
  // no cambia en toda la partida (antes rotaba cada pocos cientos de metros y
  // el fondo cambiaba de golpe de un sitio a otro).
  const zonas = ["city", "desert", "town", "dc"];
  const zonaSinFin = zoneChoice === "auto" ? zonas[Math.floor(Math.random() * zonas.length)] : zoneChoice;
  world.setForcedZone(nivelActual ? nivelActual.zona : zonaSinFin);
  world.reset(desde, { cajaHecha: !!(desde && intento && intento.caja),
    objetosHechos: desde && intento ? intento.objetos.map((v, i) => (v ? i : -1)).filter((i) => i >= 0) : [] });
  character.object3D.visible = true;
  fin = null;
  if (nivelActual && !desde) mostrarBanner(nivelActual);
  // 09/12: al salir, una frase suya de arranque (si corre él, no un líder de la caja).
  if (nivelActual && !desde && !lider && !nivelActual.cameoJefe) {
    setTimeout(() => { if (gameState === "playing") showBubble(dicho((FRASES[getLang()] || FRASES.es).salida), 2600, 1); }, 2900);
  }
  if (nivelActual && nivelActual.cameoJefe && !desde) {
    world.cameoJefe();
    setTimeout(() => { if (gameState === "playing") showBubble(t("robaTortilla"), 2600); }, 700);
  }
  setCameraMode("race");
  camBaseX = camera.position.x;
  camera.fov = BASE_FOV;
  camera.rotation.z = 0;
  camera.updateProjectionMatrix();
  updateHud();
  updatePowerupBadge();
}

// Expresion = una capa de fondo continua (segun como va la carrera) mas
// destellos puntuales que la pisan durante unos instantes. Antes solo habia
// destellos con setTimeout que reseteaban a "normal" a ciegas, asi que la
// cara no reflejaba nada del estado del juego: corriendo a tope o recien
// arrancando ponia exactamente la misma expresion.
let expressionFlashLeft = 0;
let appliedExpression = "normal";
function flashExpression(name, durationSec) {
  character.setExpression(name);
  appliedExpression = name;
  expressionFlashLeft = durationSec;
}

// Distancia a la que un obstaculo del carril actual empieza a preocupar.
const WORRY_DIST = 11;
function updateExpression(dt) {
  if (expressionFlashLeft > 0) {
    expressionFlashLeft -= dt;
    return; // un destello (golpe, taco) manda sobre la expresion de fondo
  }
  // Obstaculo cerca en mi carril y sin escudo -> apuro.
  let worry = false;
  for (const o of world.obstacles) {
    if (o.lane !== currentLane) continue;
    if (o.z < -WORRY_DIST || o.z > 0) continue;
    worry = true;
    break;
  }
  const speedFrac = (speed - BASE_SPEED) / (MAX_SPEED - BASE_SPEED);
  let base = "normal";
  if (worry && !shieldActive) base = "worried";
  // Umbral bajo (0.18) a proposito: con ACCEL=0.24 la velocidad sube despacio,
  // y con el 0.45 inicial hacian falta ~22 s de carrera para verlo -- mas de lo
  // que dura la mayoria de partidas, asi que la cara de concentracion no
  // aparecia practicamente nunca. Comprobado espiando la expresion en partida
  // real: con 0.45 solo salian "normal" y "worried".
  else if (speedFrac > 0.18 || boostTimeLeft > 0) base = "determined";
  if (base !== appliedExpression) {
    character.setExpression(base);
    appliedExpression = base;
  }
}

function pulse(el) {
  el.classList.remove("pulse");
  void el.offsetWidth; // fuerza reflow para poder reiniciar la animacion
  el.classList.add("pulse");
}

function popupScore(delta) {
  const host = document.getElementById("hudTacos");
  const span = document.createElement("div");
  span.className = "scorePopup";
  span.textContent = "+" + delta;
  host.appendChild(span);
  setTimeout(() => span.remove(), 700);
}

let lastTacoShown = 0;
let hudFaltaPintada = -1;
let hudTacosPintados = -1;
function updateHud() {
  const tacoFloor = Math.floor(tacosThisRun);
  if (tacoFloor !== lastTacoShown) {
    const delta = tacoFloor - lastTacoShown;
    if (delta > 0) popupScore(delta);
    lastTacoShown = tacoFloor;
    pulse(document.getElementById("hudTacos"));
  }
  if (tacoFloor !== hudTacosPintados) { hudTacosPintados = tacoFloor; document.getElementById("hudTacoCount").textContent = tacoFloor; }
  if (nivelActual) {
    // La barra: por donde vas y cuanto falta para la meta.
    pintarBarra(barras[0], distance);
    const falta = Math.max(0, Math.ceil((nivelActual.largo - distance) / 10) * 10);
    if (falta !== hudFaltaPintada) {
      hudFaltaPintada = falta;
      const meta = nivelActual.metaNombre ? (nivelActual.metaNombre[getLang()] || nivelActual.metaNombre.es) : "";
      document.querySelector("#hudProgreso .pgTexto").textContent = (meta ? t("faltanPara").replace("{m}", meta) : t("faltanM"))
        .replace("{n}", falta.toLocaleString(getLang() === "en" ? "en" : "es"));
      document.querySelector("#hudProgreso .pgPorcentaje").textContent = `${Math.min(100, Math.floor((100 * distance) / nivelActual.largo))} %`;
    }
    // El nombre de cada edificio famoso al pasarlo, y el aviso de la mitad.
    if (hitoAvisado < hitosBarra.length && distance >= hitosBarra[hitoAvisado].d - 25) {
      const hito = hitosBarra[hitoAvisado++];
      const el = document.querySelector("#hudProgreso .pgHitoNombre");
      el.textContent = (NOMBRE_HITO[getLang()] || {})[hito.pieza] || NOMBRE_HITO.es[hito.pieza] || "";
      el.classList.toggle("hidden", !el.textContent);
      el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
      clearTimeout(updateHud.tHito);
      updateHud.tHito = setTimeout(() => el.classList.add("hidden"), 2600);
      document.querySelectorAll("#hudProgreso .pgHito")[hitoAvisado - 1]?.classList.add("pasado");
    }
    // La mitad del camino: la barra late (el aviso es el del punto de control, que esta ahi mismo).
    if (!mitadAvisada && distance >= nivelActual.largo / 2) {
      mitadAvisada = true;
      if (!nivelActual.control) avisoVerde(t("mitadCamino"));
      const p = document.getElementById("hudProgreso");
      p.classList.remove("late"); void p.offsetWidth; p.classList.add("late");
    }
  } else document.getElementById("hudScoreValue").textContent = Math.floor(distance);
  const streakEl = document.getElementById("hudStreak");
  const mult = multiplier * (dobleLeft > 0 ? 2 : 1);
  if (mult > 1) { streakEl.textContent = "x" + mult; streakEl.classList.remove("hidden"); }
  else { streakEl.classList.add("hidden"); }
}

// 27/10: cada potenciador con su icono y una barrita que se vacia (antes un
// emoji y los segundos con decimales, que no se leian corriendo).
let badgePintado = "";
function updatePowerupBadge() {
  const badge = document.getElementById("powerupBadge");
  let p = null;
  if (rocketTimeLeft > 0) p = enParaguas ? ["paraguas", rocketTimeLeft / ROCKET_DURATION, t("powerupParaguas")] : ["cohete", rocketTimeLeft / ROCKET_DURATION, t("powerupRocket")];
  else if (megaTimeLeft > 0) p = ["gorra", megaTimeLeft / MEGA_DURATION, t("powerupMega")];
  else if (dobleLeft > 0) p = ["gorra", dobleLeft / DOBLE_DURATION, t("dobleTacos")];
  else if (freezeTimeLeft > 0) p = ["hielo", freezeTimeLeft / FREEZE_DURATION, t("powerupFreeze")];
  else if (botasTimeLeft > 0) p = ["botas", botasTimeLeft / BOTAS_DURATION, t("powerupBotas")];
  else if (shieldActive) p = ["escudo", 1, t("powerupShield")];
  else if (magnetTimeLeft > 0) p = ["iman", magnetTimeLeft / MAGNET_DURATION, t("powerupMagnet")];
  else if (boostTimeLeft > 0) p = ["boost", boostTimeLeft / BOOST_DURATION, t("powerupBoost")];
  if (!p) { badge.classList.add("hidden"); badgePintado = ""; return; }
  const [tipo, quedan, nombre] = p;
  if (badgePintado !== tipo + getLang()) {
    badge.innerHTML = `${icono(tipo)}<span>${nombre}</span><i class="pbBarra"><b></b></i>`;
    badgePintado = tipo + getLang();
  }
  badge.querySelector(".pbBarra b").style.transform = `scaleX(${Math.min(1, quedan).toFixed(3)})`;
  badge.classList.remove("hidden");
}

// ---------- Globo de frases ----------
let bubbleTimeout = null;
// 31/10: sus frases de verdad (en ingles) llevan la traduccion debajo en
// castellano, y se quedan mas rato: son mas largas.
// 05/11: el globo sale cuando empieza a sonar la voz (audio.js: decir) y
// dura lo que ella; si hay otra frase sonando, espera su turno o no sale.
function showBubble(text, ms = 1300, prioridad = 1) {
  return decir(text, prioridad, (dura) => pintarGlobo(text, Math.max(ms, dura * 1000)), ms);
}
// 05/11: las frases al azar no se repiten: ninguna de las tres ultimas.
const dichasHace = [];
function sinRepetir(lista) {
  const vale = lista.filter((x) => !dichasHace.includes(x));
  const de = vale.length ? vale : lista;
  const f = de[Math.floor(Math.random() * de.length)];
  dichasHace.push(f);
  if (dichasHace.length > 3) dichasHace.shift();
  return f;
}
// 09/12: cada obstáculo, jefe o momento puede tener varias frases (una lista);
// se elige una que no se haya oído hace poco. Si es una sola y es la última
// que se dijo, se cambia por una de «otra».
function dicho(x, otra) {
  if (Array.isArray(x)) return sinRepetir(x);
  if (x && x !== dichasHace[dichasHace.length - 1]) {
    dichasHace.push(x);
    if (dichasHace.length > 3) dichasHace.shift();
    return x;
  }
  return otra ? sinRepetir(otra) : x;
}
function pintarGlobo(text, ms) {
  const el = document.getElementById("speechBubble");
  const trad = traduccion(text, getLang());
  if (trad) {
    el.textContent = text;
    const s = document.createElement("small");
    s.textContent = trad;
    el.appendChild(s);
  } else el.textContent = text;
  if (TRUMP[text]) ms = Math.max(ms, 2600);
  el.classList.add("show");
  if (bubbleTimeout) clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => el.classList.remove("show"), ms);
}

// ---- Cartel de cada tramo y avisos del tutorial (27/10/2026) ----
function mostrarTramo(texto, claro = false) {
  const el = document.getElementById("tramoBanner");
  el.textContent = texto;
  el.classList.toggle("sprint", claro);
  el.classList.remove("hidden");
  el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  clearTimeout(mostrarTramo.t);
  mostrarTramo.t = setTimeout(() => el.classList.add("hidden"), 2400);
}
const GESTOS = { carril: "lados", saltar: "arriba", agachar: "abajo", frase: "toque" };
function mostrarGesto(tipo) {
  const el = document.getElementById("avisoGesto");
  el.dataset.gesto = GESTOS[tipo] || "toque";
  el.querySelector(".gestoTexto").textContent = t("av_" + tipo);
  el.classList.remove("hidden");
  clearTimeout(mostrarGesto.t);
  mostrarGesto.t = setTimeout(() => el.classList.add("hidden"), 2300);
}

// ---------- Confeti ----------
const CONFETTI_COLORS = ["#d4af37", "#c81e1e", "#1f4fb0", "#ffffff"];
function spawnConfetti(count) {
  const layer = document.getElementById("confettiLayer");
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("div");
    piece.className = "confetti-piece";
    piece.style.left = Math.random() * 100 + "%";
    piece.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    const dur = 1.4 + Math.random() * 1.2;
    piece.style.animationDuration = dur + "s";
    piece.style.animationDelay = (Math.random() * 0.3) + "s";
    layer.appendChild(piece);
    setTimeout(() => piece.remove(), (dur + 0.4) * 1000);
  }
}

// 14/11: Atlanta: la mision «encuentrame 11.780 votos»: el contador arriba;
// al llegar, premio (150 tacos) y fanfarria.
var votosMision = 0, votosHecha = false;
function miles(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, getLang() === "en" ? "," : "."); }
function ponerVotos() {
  const meta = nivelActual && nivelActual.mision ? nivelActual.mision.votos : 0;
  let el = document.getElementById("votosMision");
  if (!meta) { if (el) el.classList.add("hidden"); return; }
  if (!el) { el = document.createElement("div"); el.id = "votosMision"; document.getElementById("hud").appendChild(el); }
  el.classList.remove("hidden");
  el.classList.toggle("hecha", votosHecha);
  el.textContent = `${t("votosMision")} ${miles(Math.min(votosMision, meta))} / ${miles(meta)}${votosHecha ? " ✓" : ""}`;
}
function sumarVotos(n) {
  const meta = nivelActual && nivelActual.mision ? nivelActual.mision.votos : 0;
  if (!meta) return;
  votosMision += n;
  if (!votosHecha && votosMision >= meta) {
    votosHecha = true;
    tacosThisRun += 150 * multiplier;
    setTimeout(() => textoFlotante(`${t("votosHecha")} +${150 * multiplier}`), 700);
    sndFanfarria(true);
  }
  ponerVotos();
}
// 14/11: Charlotte: el rebufo. Pegado detras de un coche de carreras (a menos
// de 17 m, en su carril) se carga; al salirte de su carril con mas de 0,8 s
// cargado, te lanza (un turbo corto) y da tacos. Si el coche frena y no te
// sales, choca (como siempre). La barra, fija (sin parpadeos).
var rebufoT = 0, rebufoCarril = -1;
function actualizarRebufo(dt) {
  const pegado = world.enRebufo(currentLane);
  if (pegado) { rebufoT = Math.min(3, rebufoT + dt); rebufoCarril = currentLane; }
  else if (rebufoT > 0) {
    if (rebufoT >= 0.8 && currentLane !== rebufoCarril) {
      const premio = Math.round(4 + rebufoT * 6) * multiplier;
      tacosThisRun += premio;
      boostTimeLeft = Math.max(boostTimeLeft, 1.4);
      textoFlotante(`${t("rebufo")} +${premio}`);
      sndRebufo(); vibrate(15);
    }
    rebufoT = 0;
  }
  ponerRebufo();
}
function ponerRebufo() {
  let el = document.getElementById("rebufo");
  if (!el) {
    if (!rebufoT) return;
    el = document.createElement("div"); el.id = "rebufo";
    el.innerHTML = `<span class="rbTexto"></span><span class="rbBarra"><i></i></span>`;
    document.getElementById("hud").appendChild(el);
  }
  el.classList.toggle("hidden", !rebufoT);
  if (rebufoT) {
    el.querySelector(".rbTexto").textContent = t("rebufoBarra");
    el.querySelector("i").style.width = `${Math.round(Math.min(1, rebufoT / 3) * 100)}%`;
    el.classList.toggle("listo", rebufoT >= 0.8);
  }
}
// 14/11: Charleston: las bolas de golf cogidas seguidas.
var rachaGolf = 0, rachaPuertas = 0;
// 14/11: Nashville: las notas del mastil pisadas seguidas (ver el fotograma).
var rachaNotas = 0, ultimaNota = -9;
// 14/11: Nashville: al llegar a la meta baila el YMCA: cuatro posturas de
// brazos (Y, M, C, A), dos veces, con las letras en pantalla (se enciende la
// que toca) y una nota por letra (melodia propia, no la de la cancion).
const YMCA_T0 = 0.7, YMCA_PASO = 0.55;
var ymcaLetra = -1;   // (var: resetRun puede llamar antes de llegar aqui)
function bailarYMCA(tt) {
  const n = Math.floor((tt - YMCA_T0) / YMCA_PASO);
  const letra = tt < YMCA_T0 || n >= 8 ? -1 : n % 4;
  if (letra < 0 && tt < YMCA_T0) character.setIdlePose(tt + 1); else character.setYMCA(letra < 0 ? 0 : letra, tt);
  let el = document.getElementById("ymca");
  if (!el) {
    el = document.createElement("div"); el.id = "ymca";
    el.innerHTML = "YMCA".split("").map((c) => `<span>${c}</span>`).join("");
    document.body.appendChild(el);
  }
  el.classList.toggle("hidden", tt < YMCA_T0);
  if (letra !== ymcaLetra) {
    ymcaLetra = letra;
    [...el.children].forEach((sp, i) => sp.classList.toggle("on", i === letra));
    if (letra >= 0) { sndNota([0, 2, 4, 7][letra] + (n >= 4 ? 4 : 0)); vibrate(10); }
  }
}
function quitarYMCA() { ymcaLetra = -1; const el = document.getElementById("ymca"); if (el) el.classList.add("hidden"); }
// ---------- Controles ----------
// 13/11: Nueva Orleans, el golfo de America: los mapas se vuelven locos y
// izquierda y derecha van al reves (con un cartel fijo mientras dura).
var alReves = false;   // (var: resetRun puede llamar antes de llegar aqui)
function ponerAlReves(on) {
  alReves = on;
  let el = document.getElementById("alReves");
  if (!el) { el = document.createElement("div"); el.id = "alReves"; document.getElementById("hud").appendChild(el); }
  el.textContent = `⇄ ${t("alReves")}`;
  el.classList.toggle("hidden", !on);
}
// 14/11: Cheyenne: la monta del toro del rodeo. Hay que aguantar 8 s: el
// toro da coces hacia un lado y el jinete se va cayendo hacia donde ya
// esta; se desliza hacia el lado CONTRARIO para enderezarse (en el toro no
// se cambia de carril). Si la aguja llega al borde, al suelo.
var rodeo = null;   // (var: resetRun puede llamar antes de llegar aqui)
const RODEO_T = 8, RODEO_PREMIO = 25;
function barraRodeo() {
  let el = document.getElementById("rodeoBar");
  if (!el) {
    el = document.createElement("div"); el.id = "rodeoBar"; el.className = "hidden";
    el.innerHTML = '<div class="rodeoTit"></div><div class="rodeoPista"><div class="rodeoAguja"></div></div><div class="rodeoPie"></div>';
    document.getElementById("hud").appendChild(el);
  }
  return el;
}
function empezarRodeo() {
  rodeo = { e: 0, t: RODEO_T, coz: 0.9, pintado: "" };
  const el = barraRodeo();
  el.querySelector(".rodeoPie").textContent = t("rodeoPista");
  el.classList.remove("hidden");
  pintarRodeo();
}
function quitarRodeo() {
  rodeo = null;
  const el = document.getElementById("rodeoBar");
  if (el) el.classList.add("hidden");
  if (world.setToroEquilibrio) world.setToroEquilibrio(0);
}
function pintarRodeo() {
  const el = barraRodeo();
  const texto = t("aguanta").replace("{s}", Math.max(0, Math.ceil(rodeo.t)));
  if (texto !== rodeo.pintado) { el.querySelector(".rodeoTit").textContent = texto; rodeo.pintado = texto; }
  el.querySelector(".rodeoAguja").style.left = `${50 + Math.max(-1, Math.min(1, rodeo.e)) * 50}%`;
}
function actualizarRodeo(dt) {
  if (!rodeo) return;
  if (!montado) { quitarRodeo(); return; }
  rodeo.t -= dt;
  rodeo.e += rodeo.e * 0.9 * dt;
  rodeo.coz -= dt;
  if (rodeo.coz <= 0) {
    rodeo.e += (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.12);
    rodeo.coz = 0.75 + Math.random() * 0.3;
    sndCoz(); vibrate(12);
  }
  world.setToroEquilibrio(rodeo.e);
  pintarRodeo();
  if (Math.abs(rodeo.e) >= 1) {
    // Al suelo: cae hacia el carril de ese lado y el toro se va.
    const lado = Math.sign(rodeo.e);
    quitarRodeo();
    montado = false; world.bajarVehiculo();
    const nl = Math.max(0, Math.min(2, currentLane + lado));
    if (nl !== currentLane) { carrilAntes = currentLane; currentLane = nl; }
    saltar();
    textoFlotante(t("alSuelo")); sndBogey(); vibrate([40, 40, 40]);
  } else if (rodeo.t <= 0) {
    quitarRodeo();
    tacosThisRun += RODEO_PREMIO * multiplier;
    textoFlotante(`${t("ochoSegundos")} +${RODEO_PREMIO * multiplier}`);
    spawnConfetti(24); sndFanfarria(); vibrate([30, 30, 60]);
    montado = false; world.bajarVehiculo();
    saltar();
  }
}
// Cuando el toro de antes se ha ido, sale otro del cajon (si queda ruedo
// para una monta entera: 75 m hasta el toro y unos 190 encima).
// (14/11: y en el salar de Bonneville, otro bolido si no te subiste al primero.)
function otroToro() {
  if (!tramoMostrado || montado || rodeo || !world.vehiculoLibre) return;
  const nombre = tramoMostrado.tipo === "rodeo" ? "toro_rodeo" : tramoMostrado.tipo === "record" ? "bolido_sal" :
    tramoMostrado.tipo === "regata" ? "barco_dragon" : tramoMostrado.tipo === "vuelo" ? "hidroavion" :
    tramoMostrado.tipo === "surf" ? "tabla_surf" : tramoMostrado.tipo === "vias" ? "vagoneta_carbon" :
    tramoMostrado.tipo === "carrusel" ? "caballito" : null;
  if (!nombre || tramoMostrado.hasta - distance < 260 || !world.vehiculoLibre()) return;
  world.aparcarVehiculo(nombre, 1, -75);
}
// 14/11: Cheyenne: en la estampida, tocar la pantalla es echar el lazo al
// bisonte de tu carril.
function lazoEstampida() {
  if (!world.hayEstampida || !world.hayEstampida()) return false;
  if (world.echarLazo(playerX)) {
    tacosThisRun += 5 * multiplier;
    textoFlotante(`${t("lazado")} +${5 * multiplier}`);
    sndLazo(); vibrate(20);
  }
  return true;
}
// Las barras de los momentos nuevos (14/11): titulo, la barra y una linea de pista.
function barraJuego(id, aguja) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("div"); el.id = id; el.className = "barraJuego hidden";
    el.innerHTML = '<div class="rodeoTit"></div><div class="barraPista"><div class="barraLleno"></div>' +
      (aguja ? '<div class="rodeoAguja"></div>' : '') + '</div><div class="rodeoPie"></div>';
    document.getElementById("hud").appendChild(el);
  }
  return el;
}
// 14/11: Boise: la patata caliente. En su tramo te dan una patata que quema:
// hay que pasarsela a un periodista (chocar con el: viene por un carril)
// antes de que se acabe la cuenta. Si te quema, pierdes tacos de la partida.
var patata = null;
const PATATA_T = 4.5, PATATA_PREMIO = 8, PATATA_MULTA = 10;
function quitarPatata() {
  patata = null;
  const el = document.getElementById("patataBar");
  if (el) el.classList.add("hidden");
  if (world.setPatata) world.setPatata(false, 0, 0, 0);
}
function actualizarPatata(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "patata" && world.setPatata;
  if (!en) { if (patata) quitarPatata(); return; }
  if (!patata) patata = { tiene: false, t: 0, espera: 1.0, pintado: "" };
  const el = barraJuego("patataBar");
  if (!patata.tiene) {
    patata.espera -= dt;
    if (patata.espera <= 0 && world.hayPeriodista()) {
      patata.tiene = true; patata.t = PATATA_T;
      el.querySelector(".rodeoPie").textContent = t("patataPista");
      textoFlotante(t("patataTuya")); sndQuema(); vibrate(15);
    }
  } else {
    patata.t -= dt;
    if (patata.t <= 0) {
      patata.tiene = false; patata.espera = 1.4;
      const multa = Math.min(tacosThisRun, PATATA_MULTA);
      tacosThisRun -= multa;
      textoFlotante(`${t("teQuemas")} -${multa}`); sndBogey(); vibrate([40, 40, 40]); flashExpression("surprised", 1);
    }
  }
  el.classList.toggle("hidden", !patata.tiene);
  if (patata.tiene) {
    const texto = t("patataHud").replace("{s}", Math.max(0, Math.ceil(patata.t)));
    if (texto !== patata.pintado) { el.querySelector(".rodeoTit").textContent = texto; patata.pintado = texto; }
    el.querySelector(".barraLleno").style.width = `${Math.max(0, patata.t / PATATA_T) * 100}%`;
  }
  world.setPatata(patata.tiene, playerX, py, patata.tiene ? 1 - patata.t / PATATA_T : 0);
}
function pasarPatata() {
  if (!patata || !patata.tiene || gameState !== "playing") return;
  patata.tiene = false; patata.espera = 0.9;
  world.darPatata();
  const n = PATATA_PREMIO * multiplier;
  tacosThisRun += n;
  textoFlotante(`${t("paraTi")} +${n}`); sndPoint(); vibrate(15);
  if (PRUEBA && window.__juego) window.__juego.patatas = (window.__juego.patatas || 0) + 1;
}
// 14/11: Boise: los aizkolaris. Cuando viene una fila de troncos (tapan los
// tres carriles), tocar muy deprisa llena el hacha; llena, el tronco de tu
// carril se parte al llegar. Si no la llenas a tiempo, te lo comes.
var hacha = null;
const HACHA_TOQUE = 0.2, HACHA_BAJA = 0.2, HACHA_PREMIO = 10;
function quitarHacha() {
  hacha = null;
  const el = document.getElementById("hachaBar");
  if (el) el.classList.add("hidden");
  if (world.setHacha) world.setHacha(false, 0);
}
function actualizarHacha(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "aizkolari" && world.troncoCerca;
  const z = en ? world.troncoCerca() : null;
  if (z === null || z < -60) { if (hacha) quitarHacha(); return; }
  if (!hacha) hacha = { e: 0, pintado: "" };
  if (hacha.e < 1) hacha.e = Math.max(0, hacha.e - dt * HACHA_BAJA);
  const el = barraJuego("hachaBar");
  el.classList.remove("hidden");
  const texto = t(hacha.e >= 1 ? "hachaLista" : "hachaHud");
  if (texto !== hacha.pintado) {
    el.querySelector(".rodeoTit").textContent = texto; el.querySelector(".rodeoPie").textContent = t("hachaPista");
    hacha.pintado = texto;
  }
  el.querySelector(".barraLleno").style.width = `${hacha.e * 100}%`;
  el.classList.toggle("lleno", hacha.e >= 1);
  world.setHacha(hacha.e >= 1, playerX);
}
function hachazo() {
  if (!hacha) return false;
  if (hacha.e < 1) {
    hacha.e = Math.min(1, hacha.e + HACHA_TOQUE);
    if (hacha.e >= 1) { sndPoint(); vibrate(20); } else { sndHachazo(); vibrate(8); }
  }
  return true;
}
function troncoCortado() {
  if (gameState !== "playing") return;
  if (hacha) hacha.e = 0;
  world.setHacha(false, playerX);
  const n = HACHA_PREMIO * multiplier;
  tacosThisRun += n;
  textoFlotante(`${t("aupa")} +${n}`); sndTronco(); vibrate([20, 20, 30]);
  if (PRUEBA && window.__juego) window.__juego.troncos = (window.__juego.troncos || 0) + 1;
}
// 14/11: Salt Lake City: el record de Bonneville. Encima del bolido la aguja
// de las vueltas sube sola: tocar cuando esta en lo verde mete la marcha
// siguiente (mas velocidad y tacos); antes de tiempo, la aguja cae; si llega
// al rojo, se pasa de vueltas. Con la quinta, record del mundo.
var record = null;
const MARCHAS = 5, VERDE = [0.68, 0.9], RECORD_PREMIO = 30;
function empezarRecord() {
  record = { marcha: 1, aguja: 0, pintado: "" };
  const el = barraJuego("recordBar", true);
  el.querySelector(".rodeoPie").textContent = t("recordPista");
  el.classList.remove("hidden");
}
function quitarRecord() {
  record = null;
  const el = document.getElementById("recordBar");
  if (el) el.classList.add("hidden");
}
function actualizarRecord(dt) {
  if (!record) return;
  if (!montado || gameState !== "playing") { quitarRecord(); return; }
  if (record.marcha < MARCHAS) {
    record.aguja += dt * (0.6 + record.marcha * 0.07);
    if (record.aguja >= 1) { record.aguja = 0.3; textoFlotante(t("pasadoVueltas")); sndBogey(); vibrate(20); }
  } else record.aguja = 0.79;
  const el = barraJuego("recordBar", true);
  const texto = record.marcha >= MARCHAS ? t("recordMundo") : t("recordHud").replace("{n}", record.marcha);
  if (texto !== record.pintado) { el.querySelector(".rodeoTit").textContent = texto; record.pintado = texto; }
  el.querySelector(".rodeoAguja").style.left = `${record.aguja * 100}%`;
}
function cambiarMarcha() {
  if (!record || !montado) return false;
  if (record.marcha >= MARCHAS) return true;
  const a = record.aguja;
  if (a >= VERDE[0] && a <= VERDE[1]) {
    record.marcha++; record.aguja = 0.12;
    const n = 5 * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("marcha").replace("{n}", record.marcha)} +${n}`); sndCambio(); vibrate(15);
    if (record.marcha >= MARCHAS) {
      tacosThisRun += RECORD_PREMIO * multiplier;
      showBubble(t("recordMundo"), 1600, 2);
      avisoVerde(`+${RECORD_PREMIO * multiplier} ${TACO_IMG()}`);
      spawnConfetti(24); sndFanfarria(); vibrate([30, 30, 60]);
      if (PRUEBA && window.__juego) window.__juego.records = (window.__juego.records || 0) + 1;
    }
  } else { record.aguja = Math.max(0, a - 0.22); textoFlotante(t("muyPronto")); sndBogey(); vibrate(10); }
  return true;
}
// 15/11: Seattle: el chaparron. En su tramo el tupe se va mojando (la barra
// sube) y debajo de las marquesinas de cristal se seca; si se llena, se
// empapa y cuesta tacos de la partida.
var lluvia = null;
const LLUVIA_SUBE = 0.32, LLUVIA_BAJA = 0.55, LLUVIA_MULTA = 10;
function quitarLluvia() {
  lluvia = null;
  const el = document.getElementById("lluviaBar");
  if (el) el.classList.add("hidden");
}
function actualizarLluvia(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "chaparron" && world.bajoMarquesina;
  if (!en) { if (lluvia) quitarLluvia(); return; }
  if (!lluvia) lluvia = { h: 0, pintado: "" };
  const techo = world.bajoMarquesina();
  lluvia.h = Math.min(1, Math.max(0, lluvia.h + (techo ? -LLUVIA_BAJA : LLUVIA_SUBE) * dt));
  if (lluvia.h >= 1) {
    lluvia.h = 0.3;
    const multa = Math.min(tacosThisRun, LLUVIA_MULTA);
    tacosThisRun -= multa;
    textoFlotante(`${t("tupeMojado")} -${multa}`); sndBogey(); vibrate([30, 30, 30]); flashExpression("surprised", 1);
    if (PRUEBA && window.__juego) window.__juego.mojados = (window.__juego.mojados || 0) + 1;
  }
  const el = barraJuego("lluviaBar");
  el.classList.remove("hidden");
  const texto = t(techo ? "bajoTecho" : "teMojas");
  if (texto !== lluvia.pintado) {
    el.querySelector(".rodeoTit").textContent = texto; el.querySelector(".rodeoPie").textContent = t("lluviaPista");
    lluvia.pintado = texto;
  }
  el.querySelector(".barraLleno").style.width = `${lluvia.h * 100}%`;
}
// 15/11: Seattle: los pescaderos de Pike Place lanzan salmones. Un aro se
// va cerrando sobre el fijo: hay que tocar cuando se juntan (el salmon
// llega a las manos). Antes de tiempo, «¡aun no!»; si no se toca, ¡plaf!
var pesca = null;
const PEZ_PREMIO = 8;
function aroPez() {
  let el = document.getElementById("pezAro");
  if (!el) {
    el = document.createElement("div"); el.id = "pezAro"; el.className = "hidden";
    el.innerHTML = '<div class="aroFijo"></div><div class="aroCae"></div><div class="aroPie"></div>';
    document.getElementById("hud").appendChild(el);
  }
  return el;
}
function quitarPesca() {
  if (pesca && pesca.volando && world.fallarPez) world.fallarPez();
  pesca = null;
  const el = document.getElementById("pezAro");
  if (el) el.classList.add("hidden");
}
function actualizarPesca(dt) {
  if (world.moverPez) world.moverPez(dt, playerX, py);
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "pescado" && world.lanzarPez;
  if (!en) { if (pesca) quitarPesca(); return; }
  if (!pesca) pesca = { espera: 1.4, t: 0, dur: 0, volando: false, bloqueo: 0, pie: false };
  pesca.bloqueo = Math.max(0, pesca.bloqueo - dt);
  if (!pesca.volando) {
    pesca.espera -= dt;
    if (pesca.espera <= 0) {
      const dur = world.lanzarPez();
      if (dur) { pesca.volando = true; pesca.t = 0; pesca.dur = dur; sndPez(); } else pesca.espera = 1;
    }
  } else {
    pesca.t += dt;
    if (pesca.t > pesca.dur + 0.14) {
      pesca.volando = false; pesca.espera = 1.0; world.fallarPez();
      textoFlotante(t("plaf")); sndBogey(); vibrate([25, 30, 25]); flashExpression("surprised", 0.8);
      streak = 0; multiplier = 1;
    }
  }
  const el = aroPez();
  el.classList.toggle("hidden", !pesca.volando);
  if (pesca.volando) {
    const falta = pesca.dur - pesca.t;
    el.querySelector(".aroCae").style.transform = `translate(-50%, -50%) scale(${(1 + 2.4 * Math.max(0, falta / pesca.dur)).toFixed(3)})`;
    el.classList.toggle("ya", falta <= 0.22);
    if (!pesca.pie) { el.querySelector(".aroPie").textContent = t("pezPista"); pesca.pie = true; }
  }
}
function pescaToque() {
  if (!pesca) return false;
  if (!pesca.volando || pesca.bloqueo > 0) return true;
  const falta = pesca.dur - pesca.t;
  if (falta <= 0.22 && falta >= -0.14) {
    pesca.volando = false; pesca.espera = 0.8; world.cogerPez();
    const n = PEZ_PREMIO * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("pescado")} +${n}`); sndCogerPez(); vibrate(20);
    if (PRUEBA && window.__juego) window.__juego.peces = (window.__juego.peces || 0) + 1;
  } else { pesca.bloqueo = 0.35; textoFlotante(t("aunNo")); }
  return true;
}
// 15/11: Portland: las ranas hinchables se deshinchan tocandolas en la pantalla.
function tocarRanaToque(pos) {
  if (!tramoMostrado || tramoMostrado.tipo !== "ranas" || !world.tocarRana) return false;
  return world.tocarRana(pos ? pos.x : null, pos ? pos.y : null, camera, window.innerWidth, window.innerHeight);
}
// 15/11: Portland: la regata de barcos dragon. Encima del barco se rema
// deslizando a izquierda y derecha, alternando (dos veces al mismo lado no
// cuenta): cuanto mas deprisa, mas se quedan atras los rivales. Al acabar el
// rio, premio por el puesto.
var regata = null;
const REGATA_PREMIOS = [40, 15, 0];
function empezarRegata() {
  if (!world.empezarRegata || !world.empezarRegata()) return;
  regata = { c: 0.5, ultimo: "", pintado: "" };
  const el = barraJuego("regataBar");
  el.querySelector(".rodeoPie").textContent = t("regataPista");
  el.classList.remove("hidden");
}
function quitarRegata() {
  if (regata && world.acabarRegata) world.acabarRegata();
  regata = null;
  const el = document.getElementById("regataBar");
  if (el) el.classList.add("hidden");
}
function actualizarRegata(dt) {
  if (!regata) return;
  if (!montado || gameState !== "playing") {
    const puesto = world.acabarRegata();
    if (gameState === "playing") {
      const premio = REGATA_PREMIOS[puesto - 1] * multiplier;
      if (premio) { tacosThisRun += premio; avisoVerde(`+${premio} ${TACO_IMG()}`); spawnConfetti(puesto === 1 ? 24 : 10); sndFanfarria(); }
      showBubble(t("regataPuesto" + puesto), 1700, 2);
    }
    if (PRUEBA && window.__juego) window.__juego.puestoRegata = puesto;
    regata = null;
    document.getElementById("regataBar").classList.add("hidden");
    return;
  }
  regata.c = Math.max(0, regata.c - 0.25 * dt);
  world.moverRegata(dt, (regata.c - 0.5) * 9);
  const el = barraJuego("regataBar");
  const texto = t("regataHud").replace("{p}", world.puestoRegata());
  if (texto !== regata.pintado) { el.querySelector(".rodeoTit").textContent = texto; regata.pintado = texto; }
  el.querySelector(".barraLleno").style.width = `${regata.c * 100}%`;
}
function remar(action) {
  if (action !== regata.ultimo) { regata.c = Math.min(1, regata.c + 0.16); sndRemo(); vibrate(6); }
  else regata.c = Math.max(0, regata.c - 0.04);
  regata.ultimo = action;
}
// 15/11: Anchorage: el cheque gigante de 7,2 millones (lo que costo Alaska).
// Va al lado del jugador y ocupa el carril de al lado: si alli hay algo que
// no se pasa por debajo, se rompe (y cuesta tacos). Tocando se cambia de
// lado. Al acabar el tramo, premio si ha llegado entero.
var cheque = null;
const CHEQUE_MULTA = 10, CHEQUE_PREMIO = 30;
function quitarCheque() {
  cheque = null;
  if (world.setCheque) world.setCheque(false);
  const el = document.getElementById("chequeBar");
  if (el) el.classList.add("hidden");
}
function actualizarCheque(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "cheque" && world.setCheque;
  if (!en) {
    if (cheque) {
      if (gameState === "playing") {
        const premio = Math.max(0, CHEQUE_PREMIO - 10 * cheque.roturas) * multiplier;
        if (premio) { tacosThisRun += premio; avisoVerde(`+${premio} ${TACO_IMG()}`); sndFanfarria(); }
        showBubble(t(cheque.clave === "alaska" ? "yaEsTuya" : "puesGroenlandia"), 1900, 2);
      }
      quitarCheque();
    }
    return;
  }
  if (!cheque) {
    cheque = { lado: currentLane === 2 ? -1 : 1, roto: 0, roturas: 0, clave: tramoMostrado.titulo === "cheque2" ? "groenlandia" : "alaska" };
    const el = barraJuego("chequeBar");
    el.querySelector(".rodeoTit").textContent = t(cheque.clave === "alaska" ? "chequeTitA" : "chequeTitG");
    el.querySelector(".rodeoPie").textContent = t("chequePista");
    el.classList.remove("hidden");
  }
  if (cheque.roto > 0) {
    cheque.roto -= dt;
    if (cheque.roto <= 0) textoFlotante(t("otroCheque"));
  } else {
    const L = currentLane + cheque.lado;
    if (L >= 0 && L <= 2) for (const o of world.obstacles) {
      if (o.smashed || o.fuera || o.lane !== L || o.type === "nada" || o.type === "rampa" || o.type === "low" || o.type === "bus") continue;
      const zc = o.z + (o.centro || 0), medio = o.medio || 0.7;
      if (zc < -medio - 0.3 || zc > medio + 0.3) continue;
      cheque.roto = 1.2; cheque.roturas++;
      const multa = Math.min(tacosThisRun, CHEQUE_MULTA);
      tacosThisRun -= multa;
      textoFlotante(`${t("chequeRoto")} -${multa}`); sndBogey(); vibrate([30, 30, 30]);
      world.romperCheque();
      if (PRUEBA && window.__juego) window.__juego.cheques = (window.__juego.cheques || 0) + 1;
      break;
    }
  }
  world.setCheque(cheque.roto <= 0, playerX, py, cheque.lado, cheque.clave);
  if (PRUEBA && window.__juego) window.__juego.ladoCheque = cheque.lado;
  const el = document.getElementById("chequeBar");
  if (el) el.querySelector(".barraLleno").style.width = `${Math.max(0, 3 - cheque.roturas) / 3 * 100}%`;
}
function voltearCheque() {
  if (!cheque) return false;
  if (cheque.roto <= 0) { cheque.lado = -cheque.lado; sndLaneSwitch(); vibrate(8); }
  return true;
}
// 15/11: Anchorage: el hidroavion. Encima, tocar (o deslizar arriba) le da
// impulso hacia arriba; si no, va bajando. Las puertas: por encima de las
// crestas, por debajo de las nubes. La camara no sube ni baja con el avion
// (marearia): se queda a una altura fija.
var vuelo = null;
const VUELO_ALETEO = 4.4, VUELO_G = 8, VUELO_TECHO = 6.2, VUELO_MULTA = 10;
function empezarVuelo() {
  vuelo = { y: 0, vy: 4.5 };
  const el = barraJuego("vueloBar");
  el.querySelector(".rodeoTit").textContent = t("vueloHud");
  el.querySelector(".rodeoPie").textContent = t("vueloPista");
  el.classList.remove("hidden");
}
function quitarVuelo() {
  vuelo = null;
  if (world.setVuelo) world.setVuelo(0);
  const el = document.getElementById("vueloBar");
  if (el) el.classList.add("hidden");
}
function actualizarVuelo(dt) {
  if (!vuelo) return;
  if (!montado || gameState !== "playing") { quitarVuelo(); return; }
  vuelo.vy -= VUELO_G * dt;
  vuelo.y += vuelo.vy * dt;
  if (vuelo.y < 0) { vuelo.y = 0; vuelo.vy = Math.max(0, vuelo.vy); }
  if (vuelo.y > VUELO_TECHO) { vuelo.y = VUELO_TECHO; vuelo.vy = Math.min(0, vuelo.vy); }
  world.setVuelo(vuelo.y);
  if (PRUEBA && window.__juego) { window.__juego.alturaVuelo = vuelo.y; window.__juego.vyVuelo = vuelo.vy; }
  for (const o of world.obstacles) {
    if (!o.vuelo || o.vuelo.pasado || o.z < -0.6) continue;
    o.vuelo.pasado = true;
    const mal = (o.vuelo.min !== undefined && vuelo.y < o.vuelo.min - 0.1) || (o.vuelo.max !== undefined && vuelo.y > o.vuelo.max + 0.1);
    if (mal) {
      const multa = Math.min(tacosThisRun, VUELO_MULTA);
      tacosThisRun -= multa;
      textoFlotante(`${t("turbulencias")} -${multa}`); sndBogey(); vibrate([30, 40, 30]); flashExpression("surprised", 0.8);
      if (PRUEBA && window.__juego) window.__juego.golpesVuelo = (window.__juego.golpesVuelo || 0) + 1;
    } else if (o.vuelo.premio) {
      tacosThisRun += 4 * multiplier;
      textoFlotante(`${t("bienPilotado")} +${4 * multiplier}`); sndPoint();
      if (PRUEBA && window.__juego) window.__juego.puertasVuelo = (window.__juego.puertasVuelo || 0) + 1;
    }
  }
  const el = document.getElementById("vueloBar");
  if (el) el.querySelector(".barraLleno").style.width = `${vuelo.y / VUELO_TECHO * 100}%`;
}
function aletear() {
  if (!vuelo || !montado) return false;
  vuelo.vy = VUELO_ALETEO;
  sndQuemador(); vibrate(6);
  return true;
}
// 15/11: Honolulu: el collar de flores. Arriba salen cinco colores en orden;
// hay que coger las flores en ese orden (la de cada fila esta en un carril).
// Si coges otro color, el collar se deshace y vuelta a empezar.
var lei = null;
const LEI_N = 5, LEI_PREMIO = 25, LEI_CSS = ["#e8203a", "#f2c21a", "#9a4ad8"];
function nuevoLei() { return Array.from({ length: LEI_N }, () => Math.floor(Math.random() * 3)); }
function pintarLei() {
  let el = document.getElementById("leiBar");
  if (!el) {
    el = document.createElement("div"); el.id = "leiBar"; el.className = "barraJuego hidden";
    el.innerHTML = '<div class="rodeoTit"></div><div class="leiFlores"></div><div class="rodeoPie"></div>';
    document.getElementById("hud").appendChild(el);
  }
  el.querySelector(".rodeoTit").textContent = t("leiHud").replace("{n}", lei.i);
  el.querySelector(".rodeoPie").textContent = t("leiPista");
  el.querySelector(".leiFlores").innerHTML = lei.orden.map((c, i) =>
    `<span class="${i < lei.i ? "hecha" : i === lei.i ? "toca" : ""}" style="background:${LEI_CSS[c]}"></span>`).join("");
  el.classList.remove("hidden");
  if (PRUEBA && window.__juego) window.__juego.leiToca = lei.orden[lei.i];
}
function quitarLei() {
  lei = null;
  const el = document.getElementById("leiBar");
  if (el) el.classList.add("hidden");
}
function actualizarLei() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "leis";
  if (!en) { if (lei) quitarLei(); return; }
  if (!lei) { lei = { orden: nuevoLei(), i: 0 }; pintarLei(); }
}
function florCogida() {
  if (!lei || gameState !== "playing") return;
  const c = world.florCogida();
  if (c === lei.orden[lei.i]) {
    lei.i++;
    tacosThisRun += 2 * multiplier;
    textoFlotante(`${t("florBien")} +${2 * multiplier}`); sndPoint(); vibrate(10);
    if (lei.i >= LEI_N) {
      const n = LEI_PREMIO * multiplier;
      tacosThisRun += n;
      showBubble(t("leiCompleto"), 1600, 2); avisoVerde(`+${n} ${TACO_IMG()}`); spawnConfetti(20); sndFanfarria();
      if (PRUEBA && window.__juego) window.__juego.collares = (window.__juego.collares || 0) + 1;
      lei.orden = nuevoLei(); lei.i = 0;
    }
  } else {
    lei.i = 0;
    textoFlotante(t("florMal")); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.floresMal = (window.__juego.floresMal || 0) + 1;
  }
  pintarLei();
}
// 15/11: Honolulu: el surf. Encima de la tabla, cada poco la ola te levanta;
// en el aire, deslizar hace una pirueta (izquierda o derecha, un giro;
// arriba o abajo, una voltereta). Si aterrizas a mitad de pirueta, al agua.
var surf = null;
const SURF_OLA = 2.1, SURF_SALTO = 14, SURF_GIRO = 0.32, SURF_MULTA = 10;
function empezarSurf() {
  surf = { ola: 1.0, trucos: 0, giro: 0, dir: 1, eje: "y", enAire: false };
  const el = barraJuego("surfBar");
  el.querySelector(".rodeoTit").textContent = t("surfHud");
  el.querySelector(".rodeoPie").textContent = t("surfPista");
  el.classList.remove("hidden");
}
function quitarSurf() {
  if (surf) character.object3D.rotation.set(0, 0, 0);
  surf = null;
  const el = document.getElementById("surfBar");
  if (el) el.classList.add("hidden");
}
function actualizarSurf(dt) {
  if (!surf) return;
  if (!montado || gameState !== "playing") { quitarSurf(); return; }
  if (surf.giro > 0) {
    surf.giro = Math.max(0, surf.giro - dt);
    const a = surf.dir * (1 - surf.giro / SURF_GIRO) * Math.PI * 2;
    if (surf.eje === "y") character.object3D.rotation.y = a; else character.object3D.rotation.x = a;
    if (surf.giro === 0) character.object3D.rotation.set(0, 0, 0);
  }
  if (enSuelo) {
    if (surf.enAire) {
      surf.enAire = false;
      if (surf.giro > 0) {
        surf.giro = 0; character.object3D.rotation.set(0, 0, 0);
        const multa = Math.min(tacosThisRun, SURF_MULTA);
        tacosThisRun -= multa;
        textoFlotante(`${t("alAgua")} -${multa}`); sndOla(); vibrate([30, 30, 30]); flashExpression("surprised", 1);
        if (PRUEBA && window.__juego) window.__juego.wipeouts = (window.__juego.wipeouts || 0) + 1;
      } else if (surf.trucos > 0) {
        const n = 5 * surf.trucos * multiplier;
        tacosThisRun += n;
        textoFlotante(`${t("pirueta").replace("{n}", surf.trucos)} +${n}`); sndBirdie(); vibrate(15);
        if (PRUEBA && window.__juego) window.__juego.trucos = (window.__juego.trucos || 0) + surf.trucos;
      }
      surf.trucos = 0;
    }
    surf.ola -= dt;
    if (surf.ola <= 0) {
      surf.ola = SURF_OLA;
      vy = SURF_SALTO; enSuelo = false; isJumping = true; jumpElapsed = 0; surf.enAire = true;
      sndOla();
    }
  }
}
function truco(action) {
  if (!surf || !montado) return false;
  if (enSuelo || surf.giro > 0) return true;
  surf.giro = SURF_GIRO;
  surf.eje = action === "left" || action === "right" ? "y" : "x";
  surf.dir = action === "left" || action === "jump" ? -1 : 1;
  surf.trucos++;
  sndLaneSwitch();
  return true;
}
// 15/11: Los Angeles: la siesta. La calle esta llena de gente durmiendo; la
// barra del ruido sube al saltar (mucho), al cambiar de carril (algo) y al
// agacharse (casi nada), y baja sola. Si se llena, se despiertan: ¡chanclazo!
// Si no se despierta nadie en todo el tramo, premio.
var siesta = null;
const RUIDO = { jump: 0.3, left: 0.1, right: 0.1, slide: 0.03 }, RUIDO_BAJA = 0.12, SIESTA_MULTA = 10, SIESTA_PREMIO = 30;
function quitarSiesta() {
  siesta = null;
  const el = document.getElementById("siestaBar");
  if (el) el.classList.add("hidden");
}
function actualizarSiesta(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "siesta";
  if (!en) {
    if (siesta) {
      if (gameState === "playing" && !siesta.despertados) {
        const n = SIESTA_PREMIO * multiplier;
        tacosThisRun += n;
        showBubble(t("siestaBuena"), 1600, 2); avisoVerde(`+${n} ${TACO_IMG()}`); sndPoint();
      }
      quitarSiesta();
    }
    return;
  }
  if (!siesta) {
    siesta = { r: 0, despertados: 0 };
    const el = barraJuego("siestaBar");
    el.querySelector(".rodeoTit").textContent = t("siestaHud");
    el.querySelector(".rodeoPie").textContent = t("siestaPista");
    el.classList.remove("hidden");
  }
  siesta.r = Math.max(0, siesta.r - RUIDO_BAJA * dt);
  document.getElementById("siestaBar").querySelector(".barraLleno").style.width = `${Math.min(1, siesta.r) * 100}%`;
}
function ruido(action) {
  if (!siesta || !RUIDO[action]) return;
  siesta.r += RUIDO[action];
  if (siesta.r >= 1) {
    siesta.r = 0.3; siesta.despertados++;
    const multa = Math.min(tacosThisRun, SIESTA_MULTA);
    tacosThisRun -= multa;
    textoFlotante(`${t("chanclazo")} -${multa}`); sndBogey(); vibrate([30, 30, 30]); flashExpression("surprised", 1);
    if (PRUEBA && window.__juego) window.__juego.despertados = (window.__juego.despertados || 0) + 1;
  } else if (action === "jump") sndRonquido();
}
// 15/11: Los Angeles: el rodaje en el plato. El director grita una orden
// (¡salta!, ¡agachate!, ¡a la izquierda!, ¡a la derecha!) y hay que hacerla
// antes de que se acabe la barra: ¡toma buena! Cinco seguidas: ¡un Oscar!
var rodaje = null;
const RODAJE_T = 1.5, RODAJE_PREMIO = 6, OSCAR = 30;
const ORDEN_DE = { left: "izq", right: "der", jump: "salta", slide: "agacha" };
function quitarRodaje() {
  rodaje = null;
  const el = document.getElementById("rodajeBar");
  if (el) el.classList.add("hidden");
}
function actualizarRodaje(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "rodaje";
  if (!en) { if (rodaje) quitarRodaje(); return; }
  if (!rodaje) rodaje = { espera: 1.5, orden: null, t: 0, racha: 0 };
  const el = barraJuego("rodajeBar");
  if (!rodaje.orden) {
    rodaje.espera -= dt;
    el.classList.add("hidden");
    if (rodaje.espera <= 0) {
      const ops = ["salta", "agacha"];
      if (currentLane > 0) ops.push("izq");
      if (currentLane < 2) ops.push("der");
      rodaje.orden = ops[Math.floor(Math.random() * ops.length)];
      rodaje.t = RODAJE_T;
      el.querySelector(".rodeoTit").textContent = t("orden_" + rodaje.orden);
      el.querySelector(".rodeoPie").textContent = t("rodajePista");
      el.classList.remove("hidden");
      sndClaqueta();
      if (PRUEBA && window.__juego) window.__juego.ordenRodaje = rodaje.orden;
    }
    return;
  }
  rodaje.t -= dt;
  el.querySelector(".barraLleno").style.width = `${Math.max(0, rodaje.t / RODAJE_T) * 100}%`;
  if (rodaje.t <= 0) cortarToma(false);
}
function cortarToma(bien) {
  if (bien) {
    rodaje.racha++;
    const n = RODAJE_PREMIO * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("tomaBuena")} +${n}`); sndPoint(); vibrate(12);
    if (rodaje.racha % 5 === 0) {
      const o = OSCAR * multiplier;
      tacosThisRun += o;
      showBubble(t("oscar"), 1600, 2); avisoVerde(`+${o} ${TACO_IMG()}`); spawnConfetti(24); sndFanfarria();
    }
    if (PRUEBA && window.__juego) window.__juego.tomas = (window.__juego.tomas || 0) + 1;
  } else {
    rodaje.racha = 0;
    textoFlotante(t("corten")); sndBogey();
    if (PRUEBA && window.__juego) window.__juego.cortes = (window.__juego.cortes || 0) + 1;
  }
  rodaje.orden = null; rodaje.espera = 1.0;
  if (PRUEBA && window.__juego) window.__juego.ordenRodaje = null;
  const el = document.getElementById("rodajeBar");
  if (el) el.classList.add("hidden");
}
function ordenRodaje(action) {
  if (!rodaje || !rodaje.orden || !ORDEN_DE[action]) return;
  cortarToma(ORDEN_DE[action] === rodaje.orden);
}
// 15/11: Charleston WV: el saco de carbon. Cada trozo que coges pesa (vas mas
// lento de un carril a otro y saltas algo menos); en las vagonetas se vacia
// y da tacos por trozo.
var carbon = null;
const CARBON_MAX = 6, CARBON_PREMIO = 4;
function quitarCarbon() {
  carbon = null;
  if (world.setSaco) world.setSaco(0, 0, 0);
  const el = document.getElementById("carbonBar");
  if (el) el.classList.add("hidden");
}
function pesoCarbon() { return carbon ? carbon.n : 0; }
function actualizarCarbon() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "carbon";
  if (!en) { if (carbon) quitarCarbon(); return; }
  if (!carbon) {
    carbon = { n: 0 };
    const el = barraJuego("carbonBar");
    el.querySelector(".rodeoPie").textContent = t("carbonPista");
    el.classList.remove("hidden");
  }
  const el = document.getElementById("carbonBar");
  el.querySelector(".rodeoTit").textContent = t("carbonHud").replace("{n}", carbon.n).replace("{m}", CARBON_MAX);
  el.querySelector(".barraLleno").style.width = `${carbon.n / CARBON_MAX * 100}%`;
  world.setSaco(carbon.n, playerX, py);
}
function cogerCarbon() {
  if (!carbon || gameState !== "playing") return;
  if (carbon.n >= CARBON_MAX) { textoFlotante(t("sacoLleno")); return; }
  carbon.n++;
  textoFlotante(t("carbonLimpio")); sndCarbon(); vibrate(8);
  if (PRUEBA && window.__juego) window.__juego.trozos = (window.__juego.trozos || 0) + 1;
}
function vaciarCarbon() {
  if (!carbon || gameState !== "playing" || !carbon.n) return;
  const n = CARBON_PREMIO * carbon.n * multiplier;
  tacosThisRun += n;
  textoFlotante(`${t("vaciado").replace("{n}", carbon.n)} +${n}`); sndBirdie(); vibrate([15, 20, 15]);
  if (PRUEBA && window.__juego) window.__juego.vaciados = (window.__juego.vaciados || 0) + carbon.n;
  carbon.n = 0;
}
// 15/11: Charleston WV: la vagoneta del patio. Solo se cambia de via en las
// agujas; las vias cortadas no las rompe la vagoneta: cuestan tacos.
var avisoAguja = 0;
function enVias() { return montado && tramoMostrado && tramoMostrado.tipo === "vias"; }
function actualizarVias() {
  if (!enVias()) return;
  for (const o of world.obstacles) {
    if (!o.via || o.via.pasado || o.smashed) continue;
    const zc = o.z + (o.centro || 0);
    if (zc < -0.7 || zc > 0.7) continue;
    if (Math.abs(playerX - LANE_X[o.lane]) > 1.1) continue;
    o.via.pasado = true;
    world.smash(o);
    const multa = Math.min(tacosThisRun, 10);
    tacosThisRun -= multa;
    textoFlotante(`${t("viaCortada")} -${multa}`); sndClank(); vibrate([30, 30, 30]); triggerCameraShake(0.02);
    if (PRUEBA && window.__juego) window.__juego.descarriles = (window.__juego.descarriles || 0) + 1;
  }
}
// 15/11: Richmond: las minas de confeti. Estan escondidas; el detector
// (la barra y los pitidos, mas seguidos cuanto mas cerca) avisa cuando hay
// una en tu carril. Al pisarla: confeti y menos tacos. Saltando no se pisa.
var minas = null;
const MINA_MULTA = 8;
function quitarMinas() {
  minas = null;
  const el = document.getElementById("minaBar");
  if (el) el.classList.add("hidden");
}
function actualizarMinas(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "minas" && world.detectorMina;
  if (!en) { if (minas) quitarMinas(); return; }
  if (!minas) {
    minas = { bip: 0 };
    const el = barraJuego("minaBar");
    el.querySelector(".rodeoTit").textContent = t("detectorHud");
    el.querySelector(".rodeoPie").textContent = t("detectorPista");
    el.classList.remove("hidden");
  }
  const p = world.detectorMina();
  document.getElementById("minaBar").querySelector(".barraLleno").style.width = `${p * 100}%`;
  minas.bip -= dt;
  if (p > 0 && minas.bip <= 0) { sndBip(p); minas.bip = 0.55 - p * 0.45; }
}
function minaPisada() {
  if (gameState !== "playing") return;
  const multa = Math.min(tacosThisRun, MINA_MULTA);
  tacosThisRun -= multa;
  textoFlotante(`${t("pumConfeti")} -${multa}`); sndPum(); spawnConfetti(30); vibrate([30, 30, 30]); flashExpression("surprised", 1);
  tropiezo = 0.5;
  if (PRUEBA && window.__juego) window.__juego.minas = (window.__juego.minas || 0) + 1;
}
// 15/11: Richmond: el desfile al paso. Suena el tambor; el aro se cierra en
// cada golpe: tocar a la vez. Ocho seguidos: ¡desfile perfecto!
var desfile = null;
const BEAT = 0.6, DESFILE_PREMIO = 20;
function quitarDesfile() {
  desfile = null;
  const el = document.getElementById("desfileAro");
  if (el) el.classList.add("hidden");
}
function aroDesfile() {
  let el = document.getElementById("desfileAro");
  if (!el) {
    el = document.createElement("div"); el.id = "desfileAro"; el.className = "hidden";
    el.innerHTML = '<div class="aroFijo"></div><div class="aroCae"></div><div class="aroPie"></div>';
    document.getElementById("hud").appendChild(el);
  }
  return el;
}
function actualizarDesfile(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "desfile";
  if (!en) { if (desfile) quitarDesfile(); return; }
  if (!desfile) {
    desfile = { t: 0, combo: 0, ultimo: -1 };
    const el = aroDesfile();
    el.querySelector(".aroPie").textContent = t("desfilePista");
    el.classList.remove("hidden");
  }
  const antes = Math.floor(desfile.t / BEAT);
  desfile.t += dt;
  if (Math.floor(desfile.t / BEAT) !== antes) sndTambor();
  const fase = (desfile.t % BEAT) / BEAT;
  const el = aroDesfile();
  el.querySelector(".aroCae").style.transform = `translate(-50%, -50%) scale(${(1 + 1.6 * (1 - fase)).toFixed(3)})`;
  el.classList.toggle("ya", fase > 0.8 || fase < 0.1);
  if (PRUEBA && window.__juego) window.__juego.faseDesfile = fase;
}
function pasoDesfile() {
  if (!desfile) return false;
  const golpe = Math.round(desfile.t / BEAT);
  if (golpe === desfile.ultimo) return true;
  desfile.ultimo = golpe;
  const fuera = Math.abs(desfile.t - golpe * BEAT);
  if (fuera < 0.13) {
    desfile.combo++;
    tacosThisRun += 2 * multiplier;
    textoFlotante(`${t("paso")} +${2 * multiplier}`); vibrate(8);
    if (desfile.combo % 8 === 0) {
      const n = DESFILE_PREMIO * multiplier;
      tacosThisRun += n;
      showBubble(t("desfilePerfecto"), 1500, 2); avisoVerde(`+${n} ${TACO_IMG()}`); sndFanfarria();
    }
    if (PRUEBA && window.__juego) window.__juego.pasos = (window.__juego.pasos || 0) + 1;
  } else {
    desfile.combo = 0;
    textoFlotante(t("pasoCambiado")); sndBogey();
    if (PRUEBA && window.__juego) window.__juego.pasosMal = (window.__juego.pasosMal || 0) + 1;
  }
  return true;
}
// 15/11: Baltimore: el cangrejo que se agarra al tobillo. Mientras lo
// llevas no puedes saltar y pierdes tacos; para soltarlo, tres cambios de
// carril. (Saltando por encima no te pilla.)
var pinza = null;
function quitarPinza() {
  pinza = null;
  const el = document.getElementById("pinzaBar");
  if (el) el.classList.add("hidden");
}
function agarrarCangrejo() {
  if (gameState !== "playing") return;
  if (!pinza) pinza = { n: 0, sacudidas: 0, gasto: 0 };
  pinza.n++;
  textoFlotante(t("pinzaTxt")); sndPinza(); vibrate([20, 20, 20]); flashExpression("surprised", 0.8);
  if (PRUEBA && window.__juego) window.__juego.pinzas = (window.__juego.pinzas || 0) + 1;
}
function actualizarPinza(dt) {
  if (!pinza) return;
  if (gameState !== "playing" || pinza.n <= 0) { quitarPinza(); return; }
  pinza.gasto += dt * 2;
  if (pinza.gasto >= 1) { const q = Math.min(tacosThisRun, Math.floor(pinza.gasto)); tacosThisRun -= q; pinza.gasto -= Math.floor(pinza.gasto); }
  const el = barraJuego("pinzaBar");
  el.querySelector(".rodeoTit").textContent = t("pinzaHud").replace("{n}", pinza.n);
  el.querySelector(".rodeoPie").textContent = t("pinzaPista");
  el.querySelector(".barraLleno").style.width = `${pinza.sacudidas / 3 * 100}%`;
  el.classList.remove("hidden");
}
function sacudir() {
  if (!pinza || pinza.n <= 0) return;
  pinza.sacudidas++;
  if (pinza.sacudidas >= 3) {
    pinza.sacudidas = 0; pinza.n--;
    textoFlotante(t("fueraCangrejo")); sndPoint();
    if (PRUEBA && window.__juego) window.__juego.sueltos = (window.__juego.sueltos || 0) + 1;
  }
}
// 15/11: Baltimore: las banderas de señales. Arriba se ven cuatro colores un
// momento: hay que memorizarlos y pasar por las banderas en ese orden (en
// cada fila hay una de cada color). Un fallo y vuelta a empezar con otros.
var senales = null;
const SENAL_N = 4, SENAL_VER = 2.6, SENAL_PREMIO = 20, SENAL_CSS = ["#c8202a", "#f2c21a", "#2a5ad8"];
function quitarSenales() {
  senales = null;
  const el = document.getElementById("senalBar");
  if (el) el.classList.add("hidden");
}
function nuevaRonda() { senales.orden = Array.from({ length: SENAL_N }, () => Math.floor(Math.random() * 3)); senales.i = 0; senales.ver = SENAL_VER; pintarSenales(); }
function pintarSenales() {
  let el = document.getElementById("senalBar");
  if (!el) {
    el = document.createElement("div"); el.id = "senalBar"; el.className = "barraJuego hidden";
    el.innerHTML = '<div class="rodeoTit"></div><div class="leiFlores"></div><div class="rodeoPie"></div>';
    document.getElementById("hud").appendChild(el);
  }
  const ver = senales.ver > 0;
  el.querySelector(".rodeoTit").textContent = t(ver ? "memoriza" : "enOrden");
  el.querySelector(".rodeoPie").textContent = t("senalPista");
  el.querySelector(".leiFlores").innerHTML = senales.orden.map((c, i) =>
    `<span class="${i < senales.i ? "hecha" : i === senales.i && !ver ? "toca" : ""}" style="background:${ver || i < senales.i ? SENAL_CSS[c] : "#8a9098"}"></span>`).join("");
  el.classList.remove("hidden");
  if (PRUEBA && window.__juego) window.__juego.senalToca = ver ? -1 : senales.orden[senales.i];
}
function actualizarSenales(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "banderas";
  if (!en) { if (senales) quitarSenales(); return; }
  if (!senales) { senales = {}; nuevaRonda(); }
  if (senales.ver > 0) { senales.ver -= dt; if (senales.ver <= 0) pintarSenales(); }
}
function banderaCogida() {
  if (!senales || gameState !== "playing") return;
  if (senales.ver > 0) { textoFlotante(t("aunMemoriza")); return; }
  const c = world.banderaCogida();
  if (c === senales.orden[senales.i]) {
    senales.i++;
    tacosThisRun += 3 * multiplier;
    textoFlotante(`${t("senalBien")} +${3 * multiplier}`); sndPoint(); vibrate(10);
    if (senales.i >= SENAL_N) {
      const n = SENAL_PREMIO * multiplier;
      tacosThisRun += n;
      showBubble(t("senalesBien"), 1500, 2); avisoVerde(`+${n} ${TACO_IMG()}`); spawnConfetti(20); sndFanfarria();
      if (PRUEBA && window.__juego) window.__juego.rondas = (window.__juego.rondas || 0) + 1;
      nuevaRonda();
      return;
    }
  } else {
    textoFlotante(t("senalMal")); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.senalesMal = (window.__juego.senalesMal || 0) + 1;
    nuevaRonda();
    return;
  }
  pintarSenales();
}
// 15/11: Wilmington: la torre de helado del paseo de Rehoboth. Cada bola se
// apila en el cucurucho; la torre se tambalea al cambiar de carril y al
// saltar (mas cuanto mas alta) y se calma sola. Si se tambalea demasiado,
// se cae. Al acabar el paseo, tacos por cada bola.
var torreH = null;
const TORRE_BAJA = 0.55, TORRE_PREMIO = 5;
function quitarTorre() {
  torreH = null;
  if (world.setTorre) world.setTorre(0, 0, 0, 0);
  const el = document.getElementById("torreBar");
  if (el) el.classList.add("hidden");
}
function actualizarTorre(dt) {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "helados" && world.setTorre;
  if (!en) {
    if (torreH) {
      if (gameState === "playing" && torreH.n > 0) {
        const n = TORRE_PREMIO * torreH.n * multiplier;
        tacosThisRun += n;
        showBubble(t("torreFin").replace("{n}", torreH.n), 1600, 2); avisoVerde(`+${n} ${TACO_IMG()}`); sndFanfarria();
        if (PRUEBA && window.__juego) window.__juego.bolasFinal = torreH.n;
      }
      quitarTorre();
    }
    return;
  }
  if (!torreH) torreH = { n: 0, w: 0, lado: 1 };
  torreH.w = Math.max(0, torreH.w - TORRE_BAJA * dt);
  const el = barraJuego("torreBar");
  el.querySelector(".rodeoTit").textContent = t("torreHud").replace("{n}", torreH.n);
  el.querySelector(".rodeoPie").textContent = t("torrePista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, torreH.w) * 100}%`;
  el.classList.remove("hidden");
  world.setTorre(torreH.n, playerX, py, torreH.w * torreH.lado);
}
function tambalear(action) {
  if (!torreH || !torreH.n) return;
  const k = 1 + 0.12 * torreH.n;
  if (action === "left" || action === "right") { torreH.w += 0.3 * k; torreH.lado = action === "left" ? 1 : -1; }
  else if (action === "jump") torreH.w += 0.2 * k;
  if (torreH.w >= 1) {
    textoFlotante(t("torreCae").replace("{n}", torreH.n)); sndTorreCae(); vibrate([30, 30, 30]); flashExpression("surprised", 1);
    if (PRUEBA && window.__juego) window.__juego.torresCaidas = (window.__juego.torresCaidas || 0) + 1;
    torreH.n = 0; torreH.w = 0;
  }
}
function cogerBola() {
  if (!torreH || gameState !== "playing") return;
  torreH.n = Math.min(12, torreH.n + 1);
  textoFlotante(t("bolaMas")); sndBola(); vibrate(8);
}
// 15/11: Filadelfia: la cesta de la freidora que coges, segun este.
function cestaCogida() {
  if (gameState !== "playing") return;
  const k = world.cestaCogida();
  if (k >= 0.45 && k <= 0.8) {
    tacosThisRun += 6 * multiplier;
    textoFlotante(`${t("doradas")} +${6 * multiplier}`); sndBirdie(); vibrate(10);
    if (PRUEBA && window.__juego) window.__juego.doradas = (window.__juego.doradas || 0) + 1;
  } else if (k < 0.45) {
    textoFlotante(t("crudas")); sndBogey();
    if (PRUEBA && window.__juego) window.__juego.crudas = (window.__juego.crudas || 0) + 1;
  } else {
    const multa = Math.min(tacosThisRun, 5);
    tacosThisRun -= multa;
    textoFlotante(`${t("quemadas")} -${multa}`); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.quemadas = (window.__juego.quemadas || 0) + 1;
  }
}
// 15/11: Atlantic City: el blackjack del casino. Cada carta que coges suma;
// tocar es plantarse (y la banca, como siempre con el, se pasa: cobras
// segun tu mano). A 21, ¡blackjack!; si te pasas, pierdes la mano.
var bj = null;
function quitarBlackjack() {
  bj = null;
  const el = document.getElementById("bjBar");
  if (el) el.classList.add("hidden");
}
function pintarBJ() {
  const el = barraJuego("bjBar");
  el.querySelector(".rodeoTit").textContent = t("bjHud").replace("{s}", bj.suma);
  el.querySelector(".rodeoPie").textContent = t("bjPista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, bj.suma / 21) * 100}%`;
  el.classList.remove("hidden");
  if (PRUEBA && window.__juego) window.__juego.sumaBJ = bj.suma;
}
function actualizarBlackjack() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "blackjack";
  if (!en) { if (bj) quitarBlackjack(); return; }
  if (!bj) { bj = { suma: 0, ases: 0 }; pintarBJ(); }
}
function cartaBJ() {
  if (!bj || gameState !== "playing") return;
  const v = world.cartaCogida();
  bj.suma += v; if (v === 11) bj.ases++;
  while (bj.suma > 21 && bj.ases > 0) { bj.suma -= 10; bj.ases--; }
  if (bj.suma > 21) {
    textoFlotante(t("tePasas").replace("{s}", bj.suma)); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.pasados = (window.__juego.pasados || 0) + 1;
    bj.suma = 0; bj.ases = 0;
  } else if (bj.suma === 21) {
    const n = 30 * multiplier;
    tacosThisRun += n;
    showBubble(t("blackjack"), 1500, 2); avisoVerde(`+${n} ${TACO_IMG()}`); spawnConfetti(20); sndFanfarria();
    if (PRUEBA && window.__juego) window.__juego.blackjacks = (window.__juego.blackjacks || 0) + 1;
    bj.suma = 0; bj.ases = 0;
  } else { textoFlotante(`+${v}`); sndPoint(); }
  pintarBJ();
}
function plantarse() {
  if (!bj) return false;
  if (bj.suma < 12) { textoFlotante(t("bjPoco")); return true; }
  const n = Math.max(0, (bj.suma - 14) * 3) * multiplier;
  tacosThisRun += n;
  textoFlotante(`${t("mePlanto").replace("{s}", bj.suma)} +${n}`); sndBirdie(); vibrate(12);
  if (PRUEBA && window.__juego) window.__juego.plantes = (window.__juego.plantes || 0) + 1;
  bj.suma = 0; bj.ases = 0;
  pintarBJ();
  return true;
}
// 15/11: Hartford: la valla de Tom Sawyer: cuanto mas pintes, mas tacos al final.
var vallaH = null;
function quitarValla() {
  vallaH = null;
  const el = document.getElementById("vallaBar");
  if (el) el.classList.add("hidden");
}
function actualizarValla() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "valla" && world.vallaCuenta;
  if (!en) {
    if (vallaH) {
      const c = world.vallaCuenta();
      const pct = c.total ? c.pintado / c.total : 0;
      if (gameState === "playing") {
        const n = Math.round(40 * pct) * multiplier;
        if (n) { tacosThisRun += n; avisoVerde(`+${n} ${TACO_IMG()}`); }
        showBubble(t("vallaFin").replace("{p}", Math.round(pct * 100)), 1600, 2);
      }
      if (PRUEBA && window.__juego) window.__juego.vallaPct = Math.round(pct * 100);
      quitarValla();
    }
    return;
  }
  if (!vallaH) vallaH = {};
  const c = world.vallaCuenta();
  const pct = c.total ? c.pintado / c.total : 0;
  const el = barraJuego("vallaBar");
  el.querySelector(".rodeoTit").textContent = t("vallaHud").replace("{p}", Math.round(pct * 100));
  el.querySelector(".rodeoPie").textContent = t("vallaPista");
  el.querySelector(".barraLleno").style.width = `${pct * 100}%`;
  el.classList.remove("hidden");
}
// 15/11: Hartford: el tiovivo del parque Bushnell. 27/11: Isidro aprobo
// hacerlo mas sencillo: ya no hay que tocar justo a tiempo. Las anillas
// normales se cogen solo con ponerse en su carril; la de oro, que esta mas
// alta, saltando (el caballito da un brinco; tambien al tocar). La camara no
// sube ni baja.
var carrusel = null;
const CARRUSEL_SALTO = 0.9;
function empezarCarrusel() {
  carrusel = { t: 0, salto: 0, anillas: 0 };
  const el = barraJuego("carruselBar");
  el.querySelector(".rodeoTit").textContent = t("carruselHud");
  el.querySelector(".rodeoPie").textContent = t("carruselPista");
  el.classList.remove("hidden");
}
function quitarCarrusel() {
  carrusel = null;
  if (world.setVuelo) world.setVuelo(0);
  const el = document.getElementById("carruselBar");
  if (el) el.classList.add("hidden");
}
function saltoCarrusel() {
  if (!carrusel || !montado) return false;
  if (carrusel.salto <= 0.15) { carrusel.salto = CARRUSEL_SALTO; sndJump(); vibrate(10); }
  return true;
}
function actualizarCarrusel(dt) {
  if (!carrusel) return;
  if (!montado || gameState !== "playing") { quitarCarrusel(); return; }
  carrusel.t += dt;
  carrusel.salto = Math.max(0, carrusel.salto - dt);
  const brinco = carrusel.salto > 0 ? Math.sin(Math.PI * (1 - carrusel.salto / CARRUSEL_SALTO)) * 1.3 : 0;
  const y = 0.6 + 0.06 * Math.sin(carrusel.t * 2.5) + brinco;
  world.setVuelo(y);
  const el = document.getElementById("carruselBar");
  if (el) el.querySelector(".barraLleno").style.width = `${Math.min(1, carrusel.anillas / 12) * 100}%`;
  if (PRUEBA && window.__juego) window.__juego.saltoCarrusel = carrusel.salto;
}
function anillaPasa() {
  if (!carrusel || gameState !== "playing") return;
  const a = world.anillaUltima();
  if (!a || a.cogida) return;
  if (a.oro && carrusel.salto <= 0.1) { textoFlotante(t("casiAnilla")); return; }
  a.cogida = true;
  carrusel.anillas++;
  const n = (a.oro ? 15 : 5) * multiplier;
  tacosThisRun += n;
  textoFlotante(`${t(a.oro ? "anillaOro" : "anilla")} +${n}`); sndAnilla(); vibrate(15);
  if (PRUEBA && window.__juego) window.__juego.anillas = (window.__juego.anillas || 0) + 1;
}
// 27/11: Hartford: los momentos de verdad (aprobados por Isidro).
// La Carta del Roble (31/10/1687): en la casa de reuniones (donde hoy esta el
// antiguo Capitolio) los soldados del rey venian a llevarse la Carta de
// Connecticut; se la llevaron y la escondieron en un roble. Por Main Street
// se lleva en la mano esquivando a los soldados; llegar con ella da premio.
var cartaH = null;
function actualizarCartaRoble() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "carta_roble";
  if (en && !cartaH) cartaH = { t: 0 };
  if (!en && cartaH) {
    if (gameState === "playing") {
      const n = 50 * multiplier;
      tacosThisRun += n;
      showBubble(t("cartaFin"), 1800, 2);
      avisoVerde(`+${n} ${TACO_IMG()}`);
      spawnConfetti(24); sndPoint(); vibrate([20, 30, 40]);
      if (PRUEBA && window.__juego) window.__juego.cartaSalvada = (window.__juego.cartaSalvada || 0) + 1;
    }
    cartaH = null;
  }
  if (world.setCarta) world.setCarta(!!cartaH, playerX, py);
}
// El maraton de Hartford (octubre, llega al parque Bushnell): cada corredor
// adelantado, un taco; al acabar, otro tanto de premio.
var maratonH = null;
function actualizarMaraton() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "maraton" && world.maratonCuenta;
  if (en && !maratonH) { maratonH = {}; world.maratonCuenta().pasados = 0; }
  if (!en) {
    if (maratonH) {
      const n = world.maratonCuenta().pasados;
      if (gameState === "playing" && n > 0) {
        tacosThisRun += n * multiplier;
        showBubble(t("maratonFin").replace("{n}", n), 1800, 2);
        avisoVerde(`+${n * multiplier} ${TACO_IMG()}`);
        spawnConfetti(20); sndPoint();
      }
      if (PRUEBA && window.__juego) window.__juego.maraton = n;
      maratonH = null;
      const el = document.getElementById("maratonBar");
      if (el) el.classList.add("hidden");
    }
    return;
  }
  const n = world.maratonCuenta().pasados;
  const el = barraJuego("maratonBar");
  el.querySelector(".rodeoTit").textContent = t("maratonHud").replace("{n}", n);
  el.querySelector(".rodeoPie").textContent = t("maratonPista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, n / 20) * 100}%`;
  el.classList.remove("hidden");
}
// 16/11: Burlington: los montones de hojas. Al caer encima de uno se rebota
// (y en cadena: cada rebote seguido sin tocar la calle vale mas).
var hojasCombo = 0;
function rebotaEnHojas() {
  if (!world.montonBajo || superSalto || montado || gameState !== "playing") return false;
  if (!world.montonBajo(playerX)) return false;
  hojasCombo++;
  vy = V_SALTO * 1.15; enSuelo = false; isJumping = true; jumpElapsed = 0;
  const n = Math.min(10, 2 * hojasCombo) * multiplier;
  tacosThisRun += n;
  textoFlotante(hojasCombo > 1 ? t("reboteCombo").replace("{c}", hojasCombo).replace("{n}", n) : t("rebote").replace("{n}", n));
  sndHojas(); vibrate(12);
  if (PRUEBA && window.__juego) { window.__juego.rebotes = (window.__juego.rebotes || 0) + 1; window.__juego.comboMax = Math.max(window.__juego.comboMax || 0, hojasCombo); }
  return true;
}
// 16/11: Burlington: las fotos a Champ en el lago Champlain. Tocar hace la
// foto: sale mejor desde el carril de su orilla.
var champH = null;
function quitarChamp() {
  champH = null;
  const el = document.getElementById("champBar");
  if (el) el.classList.add("hidden");
}
function pintarChamp() {
  const el = barraJuego("champBar");
  el.querySelector(".rodeoTit").textContent = t("champHud").replace("{n}", champH.fotos);
  el.querySelector(".rodeoPie").textContent = t("champPista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, champH.fotos / 6) * 100}%`;
  el.classList.remove("hidden");
}
function actualizarChamp() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "champ";
  if (!en) { if (champH) quitarChamp(); return; }
  if (!champH) { champH = { fotos: 0, ultima: -9 }; pintarChamp(); }
}
function hacerFoto() {
  if (!champH || !world.fotoChamp) return false;
  if (elapsed - champH.ultima < 0.6) return true;
  champH.ultima = elapsed;
  const c = world.fotoChamp();
  sndFoto(); vibrate(8);
  if (c === null) { textoFlotante(t("soloAgua")); return true; }
  const n = [2, 5, 12][c] * multiplier;
  tacosThisRun += n; champH.fotos++;
  textoFlotante(`${t(["fotoPeque", "fotoLejos", "foton"][c])} +${n}`);
  if (c === 2) { spawnConfetti(12); sndBirdie(); }
  if (PRUEBA && window.__juego) { window.__juego.fotos = (window.__juego.fotos || 0) + 1; if (c === 2) window.__juego.fotones = (window.__juego.fotones || 0) + 1; }
  pintarChamp();
  return true;
}
// 16/11: Portland (Maine): la medida de la langosta. Solo valen las de ley
// (las medianas) y la azul; las pequeñas y las gigantes, multa.
var medidaH = null;
function quitarMedida() {
  medidaH = null;
  const el = document.getElementById("medidaBar");
  if (el) el.classList.add("hidden");
}
function pintarMedida() {
  const el = barraJuego("medidaBar");
  el.querySelector(".rodeoTit").textContent = t("medidaHud").replace("{n}", medidaH.n);
  el.querySelector(".rodeoPie").textContent = t("medidaPista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, medidaH.n / 12) * 100}%`;
  el.classList.remove("hidden");
}
function actualizarMedida() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "medida";
  if (!en) { if (medidaH) quitarMedida(); return; }
  if (!medidaH) { medidaH = { n: 0 }; pintarMedida(); }
}
function langostaCogida() {
  const l = world.langostaUltima && world.langostaUltima();
  if (!l || gameState !== "playing") return;
  if (l.azul || l.talla === 1) {
    const n = (l.azul ? 20 : 5) * multiplier;
    tacosThisRun += n;
    if (l.azul) { showBubble(t("langostaAzul"), 1400, 2); avisoVerde(`+${n} ${TACO_IMG()}`); spawnConfetti(16); sndFanfarria(); }
    else { textoFlotante(`${t("langostaBien")} +${n}`); sndPoint(); }
    if (medidaH) { medidaH.n++; pintarMedida(); }
    if (PRUEBA && window.__juego) window.__juego.langostas = (window.__juego.langostas || 0) + 1;
  } else {
    tacosThisRun = Math.max(0, tacosThisRun - 3);
    textoFlotante(`${t(l.talla === 0 ? "multaPeque" : "multaGrande")} -3`); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.multas = (window.__juego.multas || 0) + 1;
  }
}
// 16/11: Manchester: el debate de las primarias. El otro candidato lanza
// promesas; tocar justo cuando llega la de tu carril la devuelve (¡FAKE NEWS!).
var promesasH = null;
function quitarPromesas() {
  promesasH = null;
  if (world.setDebate) world.setDebate(false);
  const el = document.getElementById("promesasBar");
  if (el) el.classList.add("hidden");
}
function pintarPromesas() {
  const el = barraJuego("promesasBar");
  el.querySelector(".rodeoTit").textContent = t("promesasHud").replace("{n}", promesasH.n);
  el.querySelector(".rodeoPie").textContent = t("promesasPista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, promesasH.n / 10) * 100}%`;
  el.classList.remove("hidden");
}
function actualizarPromesas() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "promesas";
  if (!en) { if (promesasH) quitarPromesas(); return; }
  if (!promesasH) { promesasH = { n: 0, toque: -9 }; world.setDebate(true); pintarPromesas(); }
}
function promesaLlega() {
  const p = world.promesaUltima && world.promesaUltima();
  if (!promesasH || !p || gameState !== "playing" || p.lane !== currentLane) return;
  if (elapsed - promesasH.toque < 0.3) {
    world.devolverPromesa(p);
    promesasH.n++;
    const n = 5 * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("fakeNews")} +${n}`); sndSwing(); vibrate(12);
    if (PRUEBA && window.__juego) window.__juego.devueltas = (window.__juego.devueltas || 0) + 1;
    pintarPromesas();
  } else {
    tacosThisRun = Math.max(0, tacosThisRun - 2);
    textoFlotante(`${t("teLia")} -2`); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.liado = (window.__juego.liado || 0) + 1;
  }
}
// 16/11: Providence: encogido (el estado mas pequeño). Por debajo de las
// pancartas se pasa solo, y deslizandote, por debajo de los coches.
var miniF = 0;
function actualizarMini(dt) {
  const objetivo = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "mini" ? 1 : 0;
  if (objetivo === 0 && miniF === 0) return;
  miniF = objetivo ? Math.min(1, miniF + dt * 2) : Math.max(0, miniF - dt * 2);
  character.object3D.scale.setScalar(1 - 0.5 * miniF);
  if (PRUEBA && window.__juego) window.__juego.mini = miniF;
}
function pasaDebajo() {
  const n = 2 * multiplier;
  tacosThisRun += n;
  textoFlotante(`${t("porDebajo")} +${n}`); sndPoint();
  if (PRUEBA && window.__juego) window.__juego.debajos = (window.__juego.debajos || 0) + 1;
}
// 16/11: Providence: el examen de Brown. La pregunta, arriba; se contesta
// pasando bajo la pizarra de la respuesta (izquierda A, derecha B).
var examenH = null;
function quitarExamen(sinNota) {
  if (examenH && !sinNota && gameState === "playing" && examenH.total) showBubble(t("notaExamen").replace("{n}", examenH.ok).replace("{t}", examenH.total), 1800, 2);
  examenH = null;
  const el = document.getElementById("examenBar");
  if (el) el.classList.add("hidden");
}
function actualizarExamen() {
  const en = gameState === "playing" && tramoMostrado && tramoMostrado.tipo === "examen";
  if (!en) { if (examenH) quitarExamen(); return; }
  if (!examenH) examenH = { ok: 0, total: 0, q: -2 };
  const q = world.preguntaActual ? world.preguntaActual() : -1;
  if (q === examenH.q) return;
  examenH.q = q;
  const el = barraJuego("examenBar");
  el.querySelector(".rodeoTit").textContent = q >= 0 ? t(`ex${q + 1}`) : t("examenHud");
  el.querySelector(".rodeoPie").textContent = t("examenPista");
  el.querySelector(".barraLleno").style.width = `${Math.min(1, examenH.ok / 10) * 100}%`;
  el.classList.remove("hidden");
}
function respuestaDada() {
  const r = world.respuestaUltima && world.respuestaUltima();
  if (!r || !examenH || gameState !== "playing") return;
  examenH.total++;
  examenH.q = -2;
  if (r.carril === 1) { textoFlotante(t("sinContestar")); sndBogey(); return; }
  const buena = world.examenBuena(r.q);
  if ((r.carril === 0 ? 0 : 1) === buena) {
    examenH.ok++;
    const n = 6 * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("correcto")} +${n}`); sndBirdie(); vibrate(10);
    if (PRUEBA && window.__juego) window.__juego.aciertos = (window.__juego.aciertos || 0) + 1;
  } else {
    tacosThisRun = Math.max(0, tacosThisRun - 2);
    textoFlotante(`${t("incorrecto")} ${t(`ex${r.q + 1}${buena ? "b" : "a"}`)}`); sndBogey(); vibrate(15);
    if (PRUEBA && window.__juego) window.__juego.fallos = (window.__juego.fallos || 0) + 1;
  }
}
function accionJugador(action, pos) {
  if (action === "pausa") { if (pausado) reanudar(); else pausar(); return; }
  if (gameState !== "playing" || pausado) return;
  if (alReves && (action === "left" || action === "right")) action = action === "left" ? "right" : "left";
  if (regata && montado && (action === "left" || action === "right")) { remar(action); return; }   // (15/11: Portland)
  if (enVias() && (action === "left" || action === "right") && !world.enAguja()) {   // (15/11: Charleston WV)
    const ahora = performance.now();
    if (ahora - avisoAguja > 900) { avisoAguja = ahora; textoFlotante(t("soloAgujas")); sndClank(); }
    return;
  }
  ruido(action);          // (15/11: Los Angeles: la siesta)
  tambalear(action);      // (15/11: Wilmington: la torre de helado)
  if (pinza && pinza.n > 0) {   // (15/11: Baltimore: con el cangrejo agarrado no se salta)
    if (action === "jump") { textoFlotante(t("noSaltas")); return; }
    if (action === "left" || action === "right") sacudir();
  }
  ordenRodaje(action);    // (15/11: Los Angeles: el rodaje)
  if (surf && montado && ["left", "right", "jump", "slide"].includes(action)) { truco(action); return; }   // (15/11: Honolulu)
  if (vuelo && montado && ["jump", "frase", "lanzar"].includes(action)) { aletear(); return; }   // (15/11: Anchorage)
  if (rodeo && montado && (action === "left" || action === "right")) {
    rodeo.e += action === "left" ? -0.42 : 0.42;
    sndLaneSwitch(); vibrate(8);
    return;
  }
  if ((action === "frase" || action === "lanzar") && lazoEstampida()) return;
  if ((action === "frase" || action === "lanzar") && (hachazo() || cambiarMarcha())) return;
  if ((action === "frase" || action === "lanzar") && (pescaToque() || tocarRanaToque(pos))) return;   // (15/11: Seattle y Portland)
  if ((action === "frase" || action === "lanzar") && voltearCheque()) return;   // (15/11: Anchorage)
  if ((action === "frase" || action === "lanzar") && pasoDesfile()) return;   // (15/11: Richmond)
  if ((action === "frase" || action === "lanzar") && world.hayTragaperras && world.hayTragaperras()) { if (world.pararRodillo()) { sndRodillo(); vibrate(8); } return; }   // (15/11: Atlantic City)
  if ((action === "frase" || action === "lanzar") && plantarse()) return;
  if ((action === "jump" || action === "frase" || action === "lanzar") && saltoCarrusel()) return;   // (15/11 y 27/11: Hartford, el tiovivo)
  if ((action === "frase" || action === "lanzar") && hacerFoto()) return;   // (16/11: Burlington: la foto a Champ)
  if ((action === "frase" || action === "lanzar") && promesasH) { promesasH.toque = elapsed; return; }   // (16/11: Manchester: devolver la promesa)
  if ((action === "frase" || action === "lanzar") && world.darNino && tramoMostrado && tramoMostrado.tipo === "guerra" && world.darNino()) { sndSwing(); return; }   // (16/11: Manchester)
  if (action === "left" && currentLane > 0) { carrilAntes = currentLane; currentLane--; sndLaneSwitch(); cambioCarril(); }
  else if (action === "right" && currentLane < 2) { carrilAntes = currentLane; currentLane++; sndLaneSwitch(); cambioCarril(); }
  else if (action === "frase") { if (!lanzarAlJefe(pos)) lanzarFrase(); }
  else if (action === "lanzar") { if (!lanzarAlJefe(null, true)) lanzarFrase(); }
  else if (action === "jump") {
    // 28/10: se puede saltar agachado (se levanta saltando), un instante
    // despues de caer de un techo, y si se pulsa en el aire justo antes de
    // tocar suelo, salta al aterrizar (antes ese toque se perdia).
    if (rocketTimeLeft > 0 || montado || superSalto) return;
    if (enSuelo || coyote > 0) saltar();
    else { gestoGuardado = "jump"; gestoReloj = RECUERDA_GESTO; }
  }
  // Deslizarse otra vez mientras ya te deslizas REINICIA el cronometro en vez
  // de ignorarse: con dos vallas seguidas el jugador da al boton por segunda
  // vez y antes se levantaba igual en medio de la segunda valla.
  else if (action === "slide") {
    if (rocketTimeLeft > 0 || montado || superSalto) return;
    if (!enSuelo) {
      // 28/10, como en Subway Surfers: en el aire baja de golpe y rueda al tocar suelo.
      vy = Math.min(vy, CAIDA_RAPIDA);
      gestoGuardado = "slide"; gestoReloj = 1;
    } else if (isSliding) { slideElapsed = 0; }
    else { isSliding = true; slideElapsed = 0; sndSlide(); }
  }
}
function saltar() {
  vy = (botasTimeLeft > 0 ? V_SALTO_BOTAS : V_SALTO) * (enLuna ? LUNA_V : 1) * (1 - 0.04 * pesoCarbon());
  enSuelo = false; isJumping = true; jumpElapsed = 0; coyote = 0;
  gestoGuardado = null; gestoReloj = 0;
  if (isSliding) { isSliding = false; character.setSlidePose(false); }
  sndJump(); vibrate(15);
}
initControls(document.getElementById("touchControls"), accionJugador);

// ---------- Colisiones ----------
const HIT_LANE_TOLERANCE = 0.85; // menos que medio ancho de carril (1.1): rozar el borde durante un cambio de carril no cuenta como choque
// Tropezon (28/10/2026, como en Subway Surfers): darse DE LADO contra algo al
// cambiar de carril ya no acaba la carrera. Rebota al carril de antes, pierde
// la racha y le sigue un coche de policia unos segundos; si vuelve a tropezar
// mientras, le pillan. Chocar de frente sigue siendo chocar.
function esDeLado(o, paso) {
  if (carrilAntes === currentLane || Math.abs(playerX - LANE_X[currentLane]) < 0.15) return false;
  if (o.type === "bus") return true;
  const zc = o.z + (o.centro || 0), medio = o.medio || 0.7;
  // Ya lo tenia al lado (no le ha llegado de frente este fotograma).
  return zc > -medio + 0.35 + paso * 2;
}
function tropezar(o) {
  o.rozado = true;
  world.asustarPublico();
  const vuelta = carrilAntes;
  carrilAntes = currentLane;
  currentLane = vuelta;
  pelos.t = -9;   // (13/11: al volver de un tropezon no hay «por los pelos»)
  streak = 0; multiplier = 1;
  tropiezo = 0.5;
  sndTropiezo();
  vibrate([25, 40, 25]);
  triggerCameraShake(0.03);
  flashExpression("surprised", 0.9);
  if (PRUEBA && window.__juego) window.__juego.tropiezos++;
  if (persigueLeft > 0) {
    // Segundo tropezon con la policia detras: te pillan.
    showBubble(t("tePillaron"), 1600);
    triggerGameOver();
    return;
  }
  persigueLeft = PERSIGUE;
  world.perseguir(true);
  ponerSirenas();
  // 09/11: la mitad de las veces suelta una excusa (Isidro: «más gamberro»).
  showBubble(Math.random() < 0.5 ? sinRepetir(t("excusas").split("|")) : t("tePersiguen"), 1600);
}
// Luces y sirena: en el tramo de persecucion y mientras te sigue el coche.
function ponerSirenas() {
  const policia = !persigueMomento || /patrulla|suv/.test((tramoMostrado && tramoMostrado.perseguidor) || "");
  const on = gameState === "playing" && !pausado && ((tramoMostrado && tramoMostrado.tipo === "persecucion") || (persigueLeft > 0 && policia));
  document.getElementById("sirenas").classList.toggle("hidden", !on);
  sirena(on);
}

// 11/11: «¡Por los pelos!»: esquivar en el ultimo momento algo que venia
// por tu carril da tacos (como en Subway Surfers). Medio segundo de margen.
let pelos = { carril: -1, t: -9, ultimo: -9 };
function cambioCarril() { pelos.carril = carrilAntes; pelos.t = performance.now() / 1000; }
function porLosPelos() {
  const ahora = performance.now() / 1000;
  if (ahora - pelos.t > 0.5 || ahora - pelos.ultimo < 1.2 || rocketTimeLeft > 0 || montado || pelos.carril === currentLane) return;
  for (const o of world.obstacles) {
    if (o.smashed || o.pelos || o.lane !== pelos.carril || o.type === "nada" || o.type === "rampa" || o.escondido || o.fuera) continue;
    const zc = o.z + (o.centro || 0);
    if (zc < -(o.medio || 0.7) - 0.4 || zc > 0.2) continue;
    if (o.type === "low" && py > 0.6) continue;
    o.pelos = true;
    pelos.ultimo = ahora;
    const n = 5 * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("porLosPelos")} +${n}`);
    avisarRetos(contarReto("pelos"));
    sndPoint();
    vibrate(12);
    return;
  }
}
function textoFlotante(texto) {
  const el = document.createElement("div");
  el.className = "textoFlotante";
  el.textContent = texto;
  document.getElementById("hud").appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function checkCollisions(paso = 0) {
  if (rocketTimeLeft > 0 || superSalto) return;          // en el cohete (y en el salto de la rampa) se vuela por encima de todo
  if (montado) {
    // 06/11 (3): en el vehiculo, todo lo que pilla sale volando.
    for (const o of world.obstacles) {
      if (o.smashed || o.type === "nada" || o.type === "rampa" || o.fuera || o.via || Math.abs(playerX - LANE_X[o.lane]) > 1.2) continue;
      const zc = o.type === "bus" ? o.z - 1 : o.z + (o.centro || 0), medio = o.type === "bus" ? 1.2 : (o.medio || 0.7);
      if (zc < -medio - 1.6 || zc > medio) continue;
      world.smash(o);
      sndHit(); vibrate(20); triggerCameraShake(0.02);
      tacosThisRun += 3 * multiplier;
    }
    return;
  }
  for (const o of world.obstacles) {
    // Usa la posicion X real del personaje, no el carril logico (que cambia
    // instantaneo al pulsar) -- asi solo choca si de verdad esta centrado
    // en ese carril, no si solo lo esta rozando de lado al cambiar.
    if (o.smashed || o.rozado || o.abierta || o.fuera || o.escondido) continue;   // (abierta: la barrera, con el brazo arriba; fuera: se quedo en la acera; escondido: el perrito de la pradera)
    if (o.type === "nada" || o.type === "rampa") continue;       // la alfombra, los arcos y la rampa se pisan
    if (Math.abs(playerX - LANE_X[o.lane]) > HIT_LANE_TOLERANCE) continue;
    if (o.type === "bus") {
      // Autobus: solo choca si te lo encuentras de lado o de frente a ras de
      // suelo (por la rampa se sube sin mas). `o.z` es lo que llevas metido
      // desde el pie de la rampa; la rampa mide 2.2 y el autobus entero 10.2.
      // (07/11: cada uno con su largo, su rampa y su techo; el coche del metro no tiene rampa.)
      const largo = o.largo || 10.2, rampa = o.rampa ?? 2.2, techo = o.techo || 1.55;
      if (o.z < (rampa ? 0.3 : -0.2) || o.z > largo) continue;
      const suelo = o.z < rampa ? techo * o.z / rampa : techo;
      if (py > suelo - 0.45) {
        if (o.z > 2.2 && !o.contado) { o.contado = true; avisarMisiones(misiones.evento("autobus")); }
        continue;
      }
    } else {
      const zc = o.z + (o.centro || 0);
      const medio = o.medio || 0.7;
      if (zc < -medio || zc > medio) continue;
      // 07/11: lo que va encima del techo del tren (`base`): desde abajo no se toca.
      const base = o.base || 0;
      if (base && py + 1.6 < base) continue;
      if (o.type === "low" && py > base + 0.55) {
        if (!o.contado) { o.contado = true; avisarMisiones(misiones.evento("saltos")); }
        continue;
      }
      if (o.type === "high" && isSliding) {
        if (!o.contado) { o.contado = true; avisarMisiones(misiones.evento("deslizar")); }
        continue;
      }
      // 16/11: Providence: encogido, por debajo de las pancartas se pasa solo y,
      // deslizandote, por debajo de los coches (del bicho azul, no).
      if (o.type === "high" && miniF > 0.5) continue;
      if (o.type === "full" && (isSliding || o.debajo) && miniF > 0.5 && /^(pickup|taxi|furgoneta|descapotable)$/.test(o.pool)) {
        if (!o.debajo) { o.debajo = true; pasaDebajo(); }
        continue;
      }
      if (o.alto !== undefined && py > base + o.alto - 0.1) continue;   // le pasas por encima
      // Con las botas se salta por encima de los coches y de todo lo que se esquiva.
      // (12/11: y con la gravedad de la Luna, en el hangar de Houston.)
      if ((botasTimeLeft > 0 || enLuna) && o.type === "full" && py > (o.alto !== undefined ? o.alto : 1.8) - 0.1) continue;
    }
    if (invulnerable > 0) {
      // Recien seguido tras chocar: lo que hay delante se aparta.
      world.smash(o);
      continue;
    }
    if (o.congelado) {
      // Congelado por el rayo: se rompe al tocarlo.
      world.smash(o);
      sndHit();
      vibrate(15);
      tacosThisRun += 2 * multiplier;
      avisarMisiones(misiones.evento("hielo"));
      continue;
    }
    if (megaTimeLeft > 0) {
      // Gigante: lo que toca sale volando.
      world.smash(o);
      sndHit();
      vibrate(25);
      triggerCameraShake(0.04);
      tacosThisRun += 5 * multiplier;
      avisarMisiones(misiones.evento("gigante"));
      continue;
    }
    if (esDeLado(o, paso)) { tropezar(o); return; }
    if (shieldActive) {
      shieldActive = false;
      character.setShieldActive(false);
      updatePowerupBadge();
      world.smash(o);
      sndHit();
      vibrate(20);
      flashExpression("surprised", 0.5);
      triggerCameraShake(0.035);
      continue;
    }
    flashExpression("surprised", 1);
    triggerCameraShake(0.055);
    triggerGameOver();
    return;
  }
}

function registerTaco(amount) {
  streak++;
  lastTacoTime = elapsed;
  const newMultiplier = Math.min(5, 1 + Math.floor(streak / 5));
  if (newMultiplier > multiplier) {
    multiplier = newMultiplier;
    // 05/11: antes salia una frase cada vez que subia (cada 5 tacos seguidos):
    // tres o cuatro en dos segundos. Ahora solo al llegar a x3 y a x5, y si no habla ya.
    if (multiplier === 3 || multiplier === 5) showBubble(sinRepetir((FRASES[getLang()] || FRASES.es).animo), 1300, 0);
    sndPoint();
    flashExpression("happy", 0.6);
  }
  tacosThisRun += amount * multiplier * (dobleLeft > 0 ? 2 : 1);
}

const MAGNET_RANGE = 14; // alcance del iman hacia delante: solo absorbe lo cercano segun se va pasando, no toda la pista de golpe
function checkCollectibles(dt) {
  const magnetActive = magnetTimeLeft > 0;
  for (const tItem of world.tacos) {
    if (tItem.collected) continue;
    const inMagnetRange = magnetActive && tItem.z > -MAGNET_RANGE;
    if (inMagnetRange) {
      // Absorcion de verdad: la tortilla se acerca al personaje en X **y en
      // Z**. Antes solo se alineaba con el carril y seguia avanzando a la
      // velocidad normal de la pista, asi que parecia que el iman solo
      // "ordenaba" las tortillas en fila en vez de atraerlas.
      // La fuerza crece al acercarse (1 en el borde del rango, ~3 encima del
      // jugador), que es lo que da la sensacion de succion acelerada.
      const dist = Math.max(0.35, -tItem.z);
      const pull = Math.min(1, dt * (2.5 + 9 * (1 - dist / MAGNET_RANGE)));
      const targetX = LANE_X[currentLane];
      tItem.mesh.position.x = THREE.MathUtils.lerp(tItem.mesh.position.x, targetX, pull);
      // Acercarla en Z de forma explicita: se resta distancia ADEMAS del
      // avance normal del mundo, por eso vuela hacia el jugador.
      tItem.z = THREE.MathUtils.lerp(tItem.z, 0, pull);
      tItem.mesh.position.z = tItem.z;
      // (No se toca la Y: world.update() la reescribe cada frame con su
      // rebote propio, asi que cualquier arco que pusieramos aqui se
      // perderia al frame siguiente.)
      // Radio de recogida mas generoso con el iman: al llegar volando no
      // tiene por que caer justo en la ventana estrecha de +-0.8.
      if (Math.abs(tItem.z) < 1.3 && Math.abs(tItem.mesh.position.x - targetX) < 0.9) {
        tItem.collected = true;
        cobrarTaco(tItem);
      }
      continue;
    }
    if (tItem.lane !== currentLane) continue;
    // A la altura del personaje (volando en cohete no se cogen los del suelo,
    // ni desde el suelo los del cielo). Holgado: los arcos se cogen saltando.
    if (Math.abs(tItem.baseY - (py + 0.9)) > 1.7) continue;
    if (tItem.z < -0.8 || tItem.z > 0.8) continue;
    tItem.collected = true;
    cobrarTaco(tItem);
  }
  if (streak > 0 && elapsed - lastTacoTime > STREAK_RESET_GAP) {
    streak = 0; multiplier = 1;
  }
}

// 05/11: un taco normal vale 1, el dorado 10; el objeto de la ciudad va aparte.
function cobrarTaco(tItem) {
  if (tItem.obj !== undefined) { cogerObjeto(tItem.obj); return; }
  if (reto) reto.n++;
  registerTaco(tItem.vale || (tItem.oro ? 10 : 1));
  sndTaco();
  if (tItem.oro) sndPoint();
}
function nombreObjetos(n) { return t("obj_" + n.objeto); }
function cogerObjeto(i) {
  sndChapa();
  vibrate(15);
  if (!intento || intento.objetos[i]) return;
  intento.objetos[i] = true;
  pintarChapas();
  const n = intento.objetos.filter(Boolean).length;
  if (n === OBJETOS_POR_NIVEL) {
    tacosThisRun += PREMIO_OBJETOS;
    avisoVerde(`<img class="peg" src="${urlPegatina(nivelActual.objeto)}" alt=""> ${t("objetosTodos").replace("{o}", nombreObjetos(nivelActual)).replace("{n}", PREMIO_OBJETOS)}`);
  }
}

// Chapas de campaña: hay que pasar justo por su sitio (no las atrae el iman).
function checkChapas() {
  for (const c of world.chapas) {
    if (c.collected || c.lane !== currentLane) continue;
    if (c.z < -0.9 || c.z > 0.9) continue;
    if (Math.abs(c.baseY - (py + 1.0)) > 0.8) continue;
    c.collected = true;
    if (!intento) continue;
    intento.chapas[c.idx] = true;
    pintarChapas();
    sndChapa();
    vibrate([20, 30, 20]);
    const n = intento.chapas.filter(Boolean).length;
    avisoVerde(`<img class="peg" src="${urlPegatina("chapa")}" alt=""> ${t("chapaCogida").replace("{n}", n)}`);
  }
}

function checkPowerups() {
  for (const p of world.powerups) {
    if (p.collected || p.lane !== currentLane) continue;
    if (p.z < -0.8 || p.z > 0.8) continue;
    if (py > p.mesh.position.y + 0.6) continue;
    p.collected = true;
    sndPoint();
    if (p.kind === "shield") { shieldActive = true; character.setShieldActive(true); showBubble(t("powerupShield") + "!"); }
    else if (p.kind === "magnet") { magnetTimeLeft = MAGNET_DURATION; showBubble(t("powerupMagnet") + "!"); }
    else if (p.kind === "boost") { boostTimeLeft = BOOST_DURATION; showBubble(t("powerupBoost") + "!"); }
    else if (p.kind === "botas") { botasTimeLeft = BOTAS_DURATION; showBubble(t("powerupBotas") + "!"); vibrate([20, 20, 40]); }
    else if (p.kind === "caja") {
      // Caja sorpresa: se guarda y se abre al acabar (con ruleta).
      guardarCaja();
      if (intento) intento.caja = true;   // al seguir desde el control no vuelve a salir
      sndChapa();
      vibrate([20, 30, 20]);
      avisoVerde(`${icono("regalo")} ${t("cajaCogida")}`);
    }
    else if (p.kind === "mega") {
      megaTimeLeft = MEGA_DURATION;
      character.setMega(MEGA_SCALE);
      showBubble(t("powerupMega") + "!");
      flashExpression("happy", 1);
      triggerCameraShake(0.05);
      vibrate([30, 30, 60]);
    } else if (p.kind === "freeze") {
      freezeTimeLeft = FREEZE_DURATION;
      showBubble(t("powerupFreeze") + "!");
      vibrate(30);
    } else if (p.kind === "rocket") {
      rocketTimeLeft = ROCKET_DURATION;
      if (monturaCohete) monturaCohete.visible = true;
      world.setCielo(true, speed * (boostTimeLeft > 0 ? BOOST_MULT : 1), ROCKET_DURATION);
      isSliding = false; character.setSlidePose(false);
      showBubble(t("powerupRocket") + "!");
      flashExpression("happy", 1.5);
      triggerCameraShake(0.05);
      vibrate([30, 30, 60]);
      avisarMisiones(misiones.evento("cohete"));
    } else if (p.kind === "paraguas") {
      // 08/11: Chicago: el viento te levanta colgado del paraguas.
      rocketTimeLeft = ROCKET_DURATION; enParaguas = true;
      if (monturaParaguas) monturaParaguas.visible = true;
      world.setCielo(true, speed * (boostTimeLeft > 0 ? BOOST_MULT : 1), ROCKET_DURATION);
      isSliding = false; character.setSlidePose(false);
      showBubble(t("paraguasVuela"), 1800);
      flashExpression("happy", 1.5);
      vibrate([30, 30, 60]);
    } else if (p.kind === "micro" && nivelActual && nivelActual.debate && world.jefeActivo()) {
      // El debate (Las Vegas): el microfono no se guarda, la frase sale ya.
      const lista = (FRASES[getLang()] || FRASES.es).debate;
      const texto = lista[fraseDebate++ % lista.length];
      world.lanzarFrase(currentLane, texto, "jefe");
      hablar(texto);
      flashExpression("determined", 0.6);
      vibrate(20);
    } else if (p.kind === "micro") {
      frasesCargas = Math.min(MAX_FRASES, frasesCargas + 1);
      if (!microVisto) { microVisto = true; showBubble(t("microfono")); }
      pintarFrases();
    } else if (p.kind === "gorra_fan") {
      // 06/11 (3): la gorra que lanzan los fans: tacos x2 unos segundos.
      dobleLeft = DOBLE_DURATION;
      showBubble(t("dobleTacos"), 1100, 0);
      vibrate(20);
    } else if (world.ARMAS_JEFE.includes(p.kind)) {
      // 11/11: se guarda en el bolsillo; se lanza tocando al jefe. Si va lleno, tacos.
      if (municion < MAX_MUNICION) municion++;
      else tacosThisRun += 10;
      if (ayudaLanzar < 2 && world.jefeActivo()) { ayudaLanzar++; showBubble(t("tocaParaLanzar"), 1600, 2); }
      vibrate(15);
    }
    updatePowerupBadge();
  }
}

// ?prueba en la direccion: deja mirar y tocar el estado desde la consola
// (para comprobar mecanicas sin jugar a mano). `__juego.inmortal = true`
// hace que los choques no acaben la partida.
const PRUEBA = /prueba/.test(location.search);
if (PRUEBA) {
  window.__juego = {
    world, character, renderer, scene, camera, inmortal: false, choques: 0, tropiezos: 0,
    botas: () => { botasTimeLeft = BOTAS_DURATION; },
    perseguido: () => persigueLeft,
    cajas: { abrir: () => abrirCaja(pintarCajaBtn), guardar: guardarCaja, diario: () => premioDiario(pintarCajaBtn), pintar: () => pintarCajaBtn() },
    estado: () => ({ fase: fin ? fin.fase : null, nivel: nivelActual ? nivelActual.id : null, gameState, py, vy, enSuelo, megaTimeLeft, freezeTimeLeft, rocketTimeLeft, botasTimeLeft, isSliding, currentLane, playerX, tacos: tacosThisRun, distancia: distance, montado, superSalto, reto: reto && { t: reto.t, n: reto.n }, dobleLeft, persigueLeft, py, municion, MAX_MUNICION }),
    darMunicion: (n = 3) => { municion = n; },
    carril: (l) => { currentLane = l; },
    saltar: () => { if (enSuelo && !isSliding) { vy = V_SALTO; enSuelo = false; isJumping = true; jumpElapsed = 0; } },
    gigante: () => { megaTimeLeft = MEGA_DURATION; character.setMega(MEGA_SCALE); },
    rayo: () => { freezeTimeLeft = FREEZE_DURATION; },
    cohete: () => { rocketTimeLeft = ROCKET_DURATION; if (monturaCohete) monturaCohete.visible = true; world.setCielo(true, speed, ROCKET_DURATION); },
    jefe: () => { nextJefeAt = 0; },
    // Empieza el nivel de Washington (o el que se diga) sin pasar por el mapa.
    nivel: async (id = "washington") => { await empezarNivel(NIVELES.find((n) => n.id === id)); },
    final: () => { distance = nivelActual ? nivelActual.largo - 40 : distance; },
    // Adelanta la partida hasta la distancia `d` a saltos cortos (los reciclajes de la pista van de 129 en 129).
    saltarA: (d) => { while (distance < d) { const dz = Math.min(30, d - distance); distance += dz; world.update(dz, 1 / 60); } },
    misiones,
    intento: () => intento, tramo: () => tramoMostrado, velocidad: () => speed,
    // Pulsa como el jugador (carril, saltar, agacharse): para el piloto automatico de las pruebas.
    accion: (a) => accionJugador(a),
    paso: (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) frame(dt); },
  };
}

// ---- Chocar (27/10/2026) ----
// Antes: se quedaba congelado y salia la pantalla del sin fin («¡Te
// atraparon!», el record de metros y confeti aunque se hubiera perdido) y el
// nivel volvia a empezar de cero. Ahora se cae de espaldas y, en un nivel,
// sale cuanto faltaba para la meta y se puede seguir pagando tacos, desde el
// punto de control o desde el principio.
// ---- 06/11 (3): los momentos (ver world.js) ----
// Los que van encima de un tramo de la ciudad se arrancan al entrar en el
// tramo y se acaban al salir: te persiguen, el vehiculo y el reto relampago.
let montado = false, superSalto = false, persigueMomento = false, dobleLeft = 0, reto = null, confetiReloj = 0;
let DOBLE_DURATION = 6;
const VEHICULO_MULT = 1.2, RETO_TIEMPO = 10, RETO_META = 25, RETO_PREMIO = 100;
function velNivel(d) {
  // 06/11 (2): en los primeros 350 m hace casi la mitad de la subida, y el resto poco a poco hasta la meta.
  const ARRANQUE = 350, L = nivelActual.largo;
  const k = d < ARRANQUE ? 0.45 * (d / ARRANQUE) : 0.45 + 0.55 * Math.min(1, (d - ARRANQUE) / Math.max(1, L - ARRANQUE));
  // 27/11: Isidro: «mas frenetico: que vaya aumentando de velocidad un poco mas
  // que ahora, como un 15 %». Sale igual y al final va un 15 % mas rapido.
  return (BASE_SPEED + ((nivelActual.velMax || MAX_SPEED) - BASE_SPEED) * k) * (1 + ACELERA_MAS * k);
}
world.setVelEn((d) => (nivelActual ? velNivel(d) : null));
function empezarMomento(tr) {
  if (!tr || !nivelActual || gameState !== "playing") return;
  if (tr.tipo === "lluvia" && !tr.fichas) world.lanzarAvion();
  if (tr.momento === "persigue") {
    persigueMomento = true; persigueLeft = 1e6;
    world.perseguir(true, false, tr.perseguidor || null);
    setTimeout(() => { if (gameState === "playing" && persigueMomento) showBubble(t("persigueAviso"), 1800, 2); }, 900);
  } else if (tr.momento === "reto") {
    reto = { t: RETO_TIEMPO, n: 0, pintado: "" };
    document.getElementById("retoBar").classList.remove("hidden");
    pintarReto();
  }
}
// Salta encima del vehiculo aparcado: lo bastante alto para pasar por encima
// de la parte de atras (el camion de la basura es alto) y cae donde pisa.
function subirAlVehiculo() {
  const tope = world.subirVehiculo();
  montado = true;
  if (isSliding) { isSliding = false; character.setSlidePose(false); }
  vy = Math.sqrt(2 * GRAVEDAD * Math.max(JUMP_HEIGHT, tope - py + 1.0));
  enSuelo = false; isJumping = true; jumpElapsed = 0; coyote = 0; gestoGuardado = null; gestoReloj = 0;
  sndJump(); vibrate([20, 30, 40]); flashExpression("happy", 2);
  // 14/11: Cheyenne: el toro del rodeo: a aguantar 8 segundos.
  const toro = world.vehiculoNombre && world.vehiculoNombre() === "toro_rodeo";
  const bolido = world.vehiculoNombre && world.vehiculoNombre() === "bolido_sal";   // (14/11: Salt Lake City)
  const barco = world.vehiculoNombre && world.vehiculoNombre() === "barco_dragon";  // (15/11: Portland)
  const avion = world.vehiculoNombre && world.vehiculoNombre() === "hidroavion";    // (15/11: Anchorage)
  const tabla = world.vehiculoNombre && world.vehiculoNombre() === "tabla_surf";    // (15/11: Honolulu)
  const vagon = world.vehiculoNombre && world.vehiculoNombre() === "vagoneta_carbon";  // (15/11: Charleston WV)
  const caballo = world.vehiculoNombre && world.vehiculoNombre() === "caballito";       // (15/11: Hartford)
  showBubble(t(toro ? "rodeoSube" : bolido ? "recordSube" : barco ? "regataSube" : avion ? "vueloSube" : tabla ? "surfSube" : vagon ? "viasSube" : caballo ? "carruselSube" : "subeAviso"), 1600, 2);
  if (caballo) empezarCarrusel();
  if (avion) empezarVuelo();
  if (tabla) empezarSurf();
  if (toro) empezarRodeo();
  if (bolido) empezarRecord();
  if (barco) empezarRegata();
  // (09/11: en el camion de la basura se pone el chaleco al subir, y ya no se
  // lo quita hasta la meta.)
  if (tramoMostrado && tramoMostrado.tipo === "basura" && character.setChaleco) {
    character.setChaleco(true);
    setTimeout(() => { if (gameState === "playing") showBubble(t("chalecoAviso"), 1800); }, 1700);
  }
}
function terminarMomento(tr) {
  if (!tr) return;
  if (tr.momento === "persigue" && persigueMomento) { persigueMomento = false; persigueLeft = 0; world.perseguir(false); }
  if (tr.momento === "vehiculo" && montado && !rodeo) {
    montado = false;
    world.bajarVehiculo();
    if (gameState === "playing") saltar();
  }
}
function pintarReto() {
  const el = document.getElementById("retoBar");
  const texto = t("retoHud").replace("{n}", Math.min(reto.n, RETO_META)).replace("{m}", RETO_META).replace("{s}", Math.max(0, Math.ceil(reto.t)));
  if (texto !== reto.pintado) { el.querySelector(".bossName").textContent = texto; reto.pintado = texto; }
  el.querySelector(".retoFill").style.width = `${Math.max(0, reto.t / RETO_TIEMPO) * 100}%`;
}
function acabarReto(bien) {
  document.getElementById("retoBar").classList.add("hidden");
  if (bien) {
    tacosThisRun += RETO_PREMIO;
    showBubble(t("retoBien"), 1500, 2);
    avisoVerde(`+${RETO_PREMIO} ${TACO_IMG()}`);
    spawnConfetti(24);
    sndPoint(); vibrate([30, 30, 60]);
  } else showBubble(t("retoMal").replace("{n}", reto.n).replace("{m}", RETO_META), 1300, 1);
  reto = null;
}

function quitarReto() { if (reto) { reto = null; document.getElementById("retoBar").classList.add("hidden"); } }
function triggerGameOver() {
  if (PRUEBA && window.__juego.inmortal) { window.__juego.choques++; return; }
  if (invulnerable > 0 || gameState !== "playing") return;
  quitarReto();
  gameState = "cayendo";
  cayendo = 0;
  world.asustarPublico();
  if (intento) intento.chocado = true;
  speedLinesEl.style.opacity = "0";
  isSliding = false;
  sndHit();
  vibrate([80, 40, 80]);
  for (let d = 0; d < 8; d++) spawnDust(character.object3D.position.x, 0.4, 0);
}
function apagarSirenas() {
  document.getElementById("sirenas").classList.add("hidden");
  sirena(false);
}
function terminarCaida() {
  apagarSirenas();
  document.getElementById("rafagaAviso").classList.add("hidden"); rafaga.avisada = false;
  document.getElementById("hud").classList.add("hidden");
  document.getElementById("powerupBadge").classList.add("hidden");
  document.getElementById("bossBar").classList.add("hidden");
  gameState = "gameover";
  if (nivelActual) mostrarChoqueNivel();
  else mostrarFinSinFin();
}
// Seguir cuesta tacos, cada vez el doble. 14/11: solo los de ESTA partida
// (antes tiraba de los guardados y se seguia aunque no llevaras ninguno).
function precioSeguir() {
  return PRECIO_SEGUIR * Math.pow(2, intento ? intento.pagos : 0);
}
function puedePagar(precio) {
  return Math.floor(tacosThisRun) >= precio;
}
function pagar(precio) {
  if (!puedePagar(precio)) return false;
  tacosThisRun -= precio;
  lastTacoShown = Math.floor(tacosThisRun);
  return true;
}
function botonSeguir(id) {
  const b = document.getElementById(id);
  const precio = precioSeguir();
  b.disabled = !puedePagar(precio);
  b.innerHTML = b.disabled
    ? `${t("faltanSeguir").replace("{n}", precio - Math.floor(tacosThisRun))} ${TACO_IMG()}`
    : `${t("seguirAqui").replace("{n}", precio)} ${TACO_IMG()}`;
  b.classList.toggle("apagado", b.disabled);
}
function mostrarChoqueNivel() {
  const n = nivelActual;
  // 09/11: el titulo, a veces, una excusa suya.
  document.getElementById("choqueTitulo").textContent = Math.random() < 0.6 ? sinRepetir(t("chocastes").split("|")) : t("chocaste");
  const falta = Math.max(0, Math.round(n.largo - distance));
  document.getElementById("choqueFalta").textContent = t("faltaban")
    .replace("{n}", falta.toLocaleString(getLang() === "en" ? "en" : "es"))
    .replace("{m}", n.metaNombre ? (n.metaNombre[getLang()] || n.metaNombre.es) : "");
  pintarBarra(barras[1], distance);
  document.getElementById("choqueTacos").textContent = Math.floor(tacosThisRun);
  botonSeguir("choqueSeguirAqui");
  document.getElementById("choqueControl").classList.toggle("hidden", !intento.control);
  document.getElementById("choqueNivel").classList.remove("hidden");
}
function mostrarFinSinFin() {
  avisarMisiones([...misiones.evento("tacos", tacosThisRun), ...misiones.evento("distancia", distance)]);
  pintarMisiones("misionesFin");
  const record = Math.floor(distance) > getSave().bestScore;
  document.getElementById("finalScore").textContent = Math.floor(distance);
  document.getElementById("finalTacos").textContent = conBonus(tacosThisRun) + (esFinde() ? " (×2)" : "");
  document.getElementById("bestLine").innerHTML = record ? `${icono("estrella")} ${t("newRecord")}` : "";
  botonSeguir("seguirSinFin");
  document.getElementById("gameOverScreen").classList.remove("hidden");
  if (record) spawnConfetti(40);
  abrirCajasLuego(900);
}
// Cerrar la carrera: se guardan los tacos de esta partida (y el record del sin fin).
function cerrarCarrera() {
  if (gameState === "cerrada" || gameState === "completado") return;
  addTacos(conBonus(tacosThisRun));
  finCarreraPase(false);
  if (!nivelActual) { reportRunScore(Math.floor(distance)); if (cuentaActual()) subirRecord(getSave().bestScore); }
  avisarMisiones([...misiones.evento("tacos", tacosThisRun), ...misiones.evento("distancia", distance)]);
  gameState = "cerrada";
}
// Seguir justo donde se choco: lo de delante se aparta y se parpadea un rato.
function seguirAqui() {
  if (!pagar(precioSeguir())) return;
  if (!intento) intento = nuevoIntento();
  intento.pagos++;
  if (enEsqui() && esqui) {
    gameState = "esqui";
    for (const id of ["choqueNivel", "gameOverScreen"]) document.getElementById(id).classList.add("hidden");
    esqui.seguir(Math.floor(tacosThisRun));
    sndPoint();
    return;
  }
  for (const o of world.obstacles) if (!o.smashed && o.z > -6 && o.z < 4) world.smash(o);
  character.setSlidePose(false);
  invulnerable = INVULNERABLE;
  // 28/10: la policia se va (si no, el siguiente roce volvia a pillarle) y,
  // si sigue en el tramo de persecucion, vuelven sus luces.
  persigueLeft = 0; tropiezo = 0; gestoGuardado = null;
  world.perseguir(false);
  gameState = "playing";
  ponerSirenas();
  for (const id of ["choqueNivel", "gameOverScreen"]) document.getElementById(id).classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  if (world.jefeActivo()) document.getElementById("bossBar").classList.remove("hidden");
  sndPoint();
  empezarCuenta();
}

// ---- Pausa (27/10/2026): boton arriba a la derecha, y sola al salir de la app ----
function pausar() {
  if ((gameState !== "playing" && gameState !== "esqui") || pausado) return;
  if (gameState === "esqui") {
    esqui.pausa(true);
    const e = esqui.estado();
    distance = e.x; tacosThisRun = e.tacos;
  }
  pausado = true;
  sirena(false);
  cuenta = 0;
  document.getElementById("cuentaAtras").classList.add("hidden");
  const info = nivelActual
    ? `${t("nivel")} ${nivelActual.numero} · ${nivelActual.nombre}<br>${t("faltanM").replace("{n}", Math.max(0, Math.round(nivelActual.largo - distance)))}`
    : esquiExtra ? `${t("esquiTitulo")}<br>${t("faltanM").replace("{n}", Math.max(0, Math.round(ESQUI.largo - distance)))}`
    : `${Math.floor(distance)} m`;
  document.getElementById("pausaInfo").innerHTML = info;
  pintarBotonesSonido();
  document.getElementById("pausaOverlay").classList.remove("hidden");
  pausarMusica(true);
}
function reanudar() {
  if (!pausado) return;
  if (gameState === "esqui") {
    pausado = false;
    document.getElementById("pausaOverlay").classList.add("hidden");
    pausarMusica(false);
    esqui.pausa(false);
    return;
  }
  if ((tramoMostrado && tramoMostrado.tipo === "persecucion") || persigueLeft > 0) sirena(true);
  document.getElementById("pausaOverlay").classList.add("hidden");
  pausarMusica(false);
  empezarCuenta();
}
// 3, 2, 1 antes de volver a correr (para no chocar nada mas quitar la pausa).
function empezarCuenta() {
  pausado = true;
  cuenta = 1.5;
}
document.addEventListener("visibilitychange", () => { if (document.hidden && !PRUEBA) pausar(); });
window.addEventListener("blur", () => { if (!PRUEBA) pausar(); });
document.getElementById("pausaBtn").addEventListener("click", () => pausar());
document.getElementById("pausaSeguir").addEventListener("click", reanudar);
document.getElementById("pausaRepetir").addEventListener("click", () => {
  document.getElementById("pausaOverlay").classList.add("hidden");
  pausarMusica(false);
  if (esquiExtra) { pausado = false; cerrarEsquiExtra(esqui.estado()); empezarEsquiExtra(true); return; }
  cerrarCarrera();
  if (nivelActual) intento = nuevoIntento();
  if (enEsqui()) { pausado = false; empezarEsqui(nivelActual); return; }
  resetRun();
  arrancar();
});
document.getElementById("pausaSalir").addEventListener("click", () => {
  document.getElementById("pausaOverlay").classList.add("hidden");
  pausarMusica(false);
  pausado = false;
  if (esquiExtra) { cerrarEsquiExtra(esqui.estado()); volverAlMenu(); return; }
  cerrarCarrera();
  const habiaNivel = !!nivelActual;
  volverAlMenu();
  if (habiaNivel) abrirMapa();
});
function pintarBotonesSonido() {
  const s = getSettings();
  document.getElementById("pausaMusica").innerHTML = icono(s.musicMuted ? "musicaNo" : "musica");
  document.getElementById("pausaSonido").innerHTML = icono(s.sfxMuted ? "sonidoNo" : "sonido");
  document.getElementById("musicMuteBtn").innerHTML = icono(s.musicMuted ? "musicaNo" : "musica");
  document.getElementById("sfxMuteBtn").innerHTML = icono(s.sfxMuted ? "sonidoNo" : "sonido");
  const v = icono(s.vibracion === false ? "vibraNo" : "vibra");
  document.getElementById("pausaVibra").innerHTML = v;
  document.getElementById("vibraBtn").innerHTML = v;
}
// 14/11: quitar o poner las vibraciones (en Ajustes y en la pausa).
function cambiarVibracion() {
  const on = getSettings().vibracion === false;
  setVibracion(on);
  updateSettings({ vibracion: on });
  if (on) vibrate(40);
  pintarBotonesSonido();
}
document.getElementById("pausaVibra").addEventListener("click", cambiarVibracion);
document.getElementById("vibraBtn").addEventListener("click", cambiarVibracion);
document.getElementById("pausaMusica").addEventListener("click", () => {
  const m = !getSettings().musicMuted; setMusicMuted(m); updateSettings({ musicMuted: m }); pintarBotonesSonido();
});
document.getElementById("pausaSonido").addEventListener("click", () => {
  const m = !getSettings().sfxMuted; setSfxMuted(m); updateSettings({ sfxMuted: m }); pintarBotonesSonido();
});

// Botones de la pantalla de choque del nivel y del fin del sin fin.
document.getElementById("choqueSeguirAqui").addEventListener("click", seguirAqui);
document.getElementById("seguirSinFin").addEventListener("click", seguirAqui);
document.getElementById("choqueControl").addEventListener("click", () => {
  if (!intento.control) return;
  if (enEsqui()) { empezarEsqui(nivelActual, nivelActual.control); return; }
  resetRun(salidaControl(nivelActual));
  arrancar();
  avisoVerde(`${icono("control")} ${t("controlGuardado")}`);
});
document.getElementById("choqueRepetir").addEventListener("click", () => {
  cerrarCarrera();
  intento = nuevoIntento();
  if (enEsqui()) { empezarEsqui(nivelActual); return; }
  resetRun();
  arrancar();
});
document.getElementById("choqueMapa").addEventListener("click", () => {
  cerrarCarrera();
  volverAlMenu();
  abrirMapa();
});

// ---------- Loop ----------
const clock = new THREE.Clock();
let firstFrame = true;

function tick() {
  requestAnimationFrame(tick);
  // (mientras se esquia, la calle no se dibuja: el esqui lleva su propio lienzo)
  if (esqui && esqui.visible() && !firstFrame) { clock.getDelta(); return; }
  frame();
}

// ---------- 11/11/2026: la municion para el jefe y las mejoras ----------
// Isidro: «para derrotarlos hay que lanzarle algo pulsandole encima, pero
// tiene que ser algo que se recoja en el mapa». Lo que suelta cada jefe por
// la calle (chiles, aranceles, rotuladores...) se guarda y se le lanza
// tocandole encima (o con la tecla E en el ordenador).
let municion = 0, municionPintada = "", MAX_MUNICION = 3, bonusTacos = 0, ayudaLanzar = 0;
const ICONO_ARMA = { chile: "chile", arancel: "arancel", rotulador: "rotulador", hamburguesa: "hamburguesa", desatascador: "desatascador" };
function aplicarMejoras() {
  MAGNET_DURATION = valorMejora("iman");
  BOOST_DURATION = valorMejora("turbo");
  BOTAS_DURATION = valorMejora("botas");
  MEGA_DURATION = valorMejora("gigante");
  ROCKET_DURATION = valorMejora("cohete");
  DOBLE_DURATION = valorMejora("doble");
  MAX_MUNICION = valorMejora("bolsillo");
  bonusTacos = valorMejora("recaudacion") / 100;
}
// 11/11: los sabados y domingos, todo lo recogido vale el doble (al cobrarlo).
const esFinde = () => [0, 6].includes(new Date().getDay());
const conBonus = (n) => Math.floor(n * (1 + bonusTacos) * (esFinde() ? 2 : 1));
function pintarMunicion() {
  const arma = gameState === "playing" ? world.armaActual() : null;
  const ver = !!arma && arma !== "micro";
  const clave = ver ? arma + municion + "/" + MAX_MUNICION : "no";
  if (clave === municionPintada) return;
  const antes = municionPintada;
  municionPintada = clave;
  const el = document.getElementById("hudMunicion");
  el.classList.toggle("hidden", !ver);
  if (!ver) return;
  el.innerHTML = `${icono(ICONO_ARMA[arma] || "chile")}<b>${municion}</b><small>/${MAX_MUNICION}</small><em>${t("tocaJefe")}</em>`;
  el.classList.toggle("vacia", municion === 0);
  if (antes !== "no" && antes !== "") pulse(el);
}
// ---------- 11/11: el pase de campaña y los retos de la semana (pase.js) ----------
let jefesCarrera = 0, paseContado = false;
function avisarRetos(hechos) {
  for (const r of hechos || []) avisoVerde(`${icono("estrella")} ${t("paseReto").replace("{n}", PUNTOS_RETO)}<br><small>${r.texto}</small>`);
}
function finCarreraPase(ganado) {
  if (paseContado) return;
  paseContado = true;
  const antes = estadoPase().escalon;
  const sube = sumarPuntos(puntosCarrera({ metros: distance, tacos: tacosThisRun, jefes: jefesCarrera, ganado }));
  avisarRetos(contarReto("metros", Math.floor(distance)));
  avisarRetos(contarReto("tacos", Math.floor(tacosThisRun)));
  if (ganado) avisarRetos(contarReto("niveles"));
  if (lider) avisarRetos(contarReto("lider"));
  const ahora = estadoPase().escalon;
  if (sube > 0 || ahora > antes) avisoVerde(`${icono("estrella")} ${t("paseNuevo").replace("{n}", ahora)}`);
  pintarPaseBtn();
}
window.addEventListener("cajaAbierta", () => avisarRetos(contarReto("cajas")));
function iconoPremio(p) {
  if (p.tipo === "lider") return `<img class="fotoMini" src="${fotoLider(p.id)}" alt="">`;
  if (p.tipo === "cajaLider") return icono("estrella");
  if (p.tipo === "caja") return icono("regalo");
  return `<img src="${urlPegatina("taco")}" alt="">`;
}
function textoPremio(p) {
  return p.tipo === "tacos" ? `${p.n}` : p.tipo === "caja" ? t("premioCaja") : p.tipo === "cajaLider" ? t("premioCajaLider") : "Boris";
}
function pintarPaseBtn() {
  const e = estadoPase();
  const b = document.getElementById("paseBtn");
  const pct = e.escalon >= ESCALONES ? 100 : Math.round((100 * e.resto) / PUNTOS_ESCALON);
  b.innerHTML = `${icono("estrella")}<span class="paseInfo"><b>${t("paseBoton")}</b><small>${t("paseEscalon").replace("{n}", e.escalon)} / ${ESCALONES}</small>
    <span class="paseBarra"><i style="width:${pct}%"></i></span></span>${e.porCobrar.length ? `<span class="punto">${e.porCobrar.length}</span>` : ""}`;
  const f = document.getElementById("findeBanner");
  f.classList.toggle("hidden", !esFinde());
  if (esFinde()) f.innerHTML = `${t("findeTitulo")}<small>${t("findeTexto")}</small>`;
}
function abrirPase() {
  const e = estadoPase();
  const pct = e.escalon >= ESCALONES ? 100 : Math.round((100 * e.resto) / PUNTOS_ESCALON);
  const retos = retosSemana().map((r) => `<div class="paseReto ${r.cumplido ? "hecho" : ""}">${r.cumplido ? icono("check") : ""} ${r.texto}
      <span style="float:right">+${PUNTOS_RETO}</span><div class="paseBarra"><i style="width:${Math.round((100 * r.hecho) / r.meta)}%"></i></div></div>`).join("");
  const celdas = [];
  for (let n = 1; n <= ESCALONES; n++) {
    const p = premioEscalon(n), cobrado = e.cobrados.includes(n), listo = n <= e.escalon && !cobrado;
    const clase = cobrado ? "cobrado" : listo ? "listo" : n > e.escalon ? "bloqueado" : "";
    const pie = cobrado ? icono("check") : listo ? `<button data-escalon="${n}">${t("paseCobrar")}</button>` : `<span>${textoPremio(p)}</span>`;
    celdas.push(`<div class="paseEsc ${clase} ${n === ESCALONES ? "final" : ""}"><small>${n}</small>${iconoPremio(p)}${n === ESCALONES ? `<span>Boris Johnson · ${t("paseExclusivo")}</span>` : ""}${pie}</div>`);
  }
  document.getElementById("paseCuerpo").innerHTML = `<div class="paseCabeza">${t("paseQuedan").replace("{n}", e.dias).replace("{m}", e.mes)}
      <div class="paseBarra"><i style="width:${pct}%"></i></div>${t("paseEscalon").replace("{n}", e.escalon)} · ${t("pasePuntos").replace("{n}", e.resto).replace("{t}", PUNTOS_ESCALON)}
      <br><small>${t("paseExplica")}</small></div>
    <div class="paseSub">${t("paseRetos")}</div><div class="paseRetos">${retos}</div>
    <div class="paseGrid">${celdas.join("")}</div>`;
  document.getElementById("paseOverlay").classList.remove("hidden");
}
function darPremioPase(p) {
  if (p.tipo === "tacos") addTacos(p.n);
  else if (p.tipo === "caja") guardarCaja();
  else if (p.tipo === "cajaLider") guardarCaja("lider");
  else if (p.tipo === "lider") { if (tengoLider(p.id)) addTacos(5000); else darLider(p.id); }
}
document.getElementById("paseBtn").addEventListener("click", () => { unlockAudio(); abrirPase(); });
document.getElementById("paseCerrar").addEventListener("click", () => { document.getElementById("paseOverlay").classList.add("hidden"); pintarPaseBtn(); });
document.getElementById("paseCuerpo").addEventListener("click", (ev) => {
  const b = ev.target.closest("button[data-escalon]");
  if (!b) return;
  const p = cobrarPase(Number(b.dataset.escalon));
  if (!p) return;
  darPremioPase(p);
  sndChapa(); vibrate([20, 30, 20]);
  if (p.tipo === "lider") { spawnConfetti(40); showBubble(t("paseBorisGanado"), 1800, 3); }
  pintarCajaBtn();
  abrirPase();
  pintarPaseBtn();
});
pintarPaseBtn();
{
  const viejos = pendientesPase();
  if (viejos.length) {
    for (const p of viejos) darPremioPase(p);
    setTimeout(() => { pintarCajaBtn(); avisoMenu(t("pasePendiente").replace("{n}", viejos.length)); }, 1500);
  }
}

// ---------- 11/11: el ranking del sin fin (cuenta.js; necesita la regla de Firestore) ----------
document.getElementById("startRankBtn").addEventListener("click", async () => {
  const ov = document.getElementById("leaderboardOverlay"), lista = document.getElementById("leaderboardList");
  ov.querySelector(".title span").textContent = t("rankTitulo");
  lista.innerHTML = `<li class="lbEmpty">${t("cuentaEspera")}</li>`;
  ov.classList.remove("hidden");
  const yo = cuentaActual();
  try {
    const filas = await leerRanking(30);
    const html = filas.map((f, i) => `<li class="${yo && f.uid === yo.uid ? "yo" : ""}"><span>${i + 1}. ${String(f.nombre || "?").replace(/[<>&"]/g, "")}</span><b>${(f.metros || 0).toLocaleString(getLang() === "en" ? "en" : "es")} m</b></li>`).join("");
    lista.innerHTML = (html || `<li class="lbEmpty">${t("rankVacio")}</li>`) + (yo ? "" : `<li class="lbEmpty">${t("rankEntra")}</li>`);
  } catch (e) {
    lista.innerHTML = `<li class="lbEmpty">${t("nubeNoLista")}</li>`;
  }
});
document.getElementById("leaderboardClose").addEventListener("click", () => document.getElementById("leaderboardOverlay").classList.add("hidden"));

// Un toque en pantalla: si cae encima del jefe, se le lanza lo que se lleva.
function lanzarAlJefe(pos, sinApuntar) {
  const arma = world.armaActual();
  if (!arma || arma === "micro") return false;
  if (!sinApuntar && (!pos || !world.tocaJefe(pos.x, pos.y, camera, window.innerWidth, window.innerHeight))) return false;
  if (municion <= 0) {
    showBubble(t("sinMunicion"), 1000, 1);
    vibrate(10);
    return true;
  }
  // 13/11 (auditoria): si lo que ya va volando basta para vencerle, no se gasta mas.
  if (world.disparosEnVuelo() >= world.vidaJefeActual()) return true;
  municion--;
  world.dispararJefe(playerX, py + 1.2);
  avisarRetos(contarReto("lanzar"));
  sndPoint();
  vibrate(15);
  flashExpression("determined", 0.4);
  return true;
}

// ---------- 12/11/2026: Houston, la gravedad de la Luna ----------
// En el tramo «luna» (el hangar del Space Center) la gravedad es un tercio:
// se salta casi el doble de alto y se tarda dos veces y media en caer.
const LUNA_G = 0.32, LUNA_V = 0.78;
let enLuna = false;

// ---------- 12/11/2026: Fargo, la ventisca ----------
// En el tramo «ventisca», cada 3,5-5 s una rafaga te empuja un carril. Antes
// sale el aviso (la flecha, un segundo) y solo empuja si ese carril esta
// despejado; si no, pasa de largo.
let avisoHielo = false;
const rafaga = { t: 3, dir: 0, avisada: false };
function rafagas(dt) {
  const el = document.getElementById("rafagaAviso");
  const tramo = nivelActual ? world.tramoEn(distance) : null;
  if (!tramo || tramo.tipo !== "ventisca" || rocketTimeLeft > 0 || montado || gameState !== "playing") {
    if (rafaga.avisada) { rafaga.avisada = false; el.classList.add("hidden"); }
    return;
  }
  rafaga.t -= dt;
  if (!rafaga.avisada && rafaga.t <= 1.0) {
    rafaga.dir = currentLane === 0 ? 1 : currentLane === 2 ? -1 : (Math.random() < 0.5 ? -1 : 1);
    rafaga.avisada = true;
    el.innerHTML = rafaga.dir > 0 ? `${t("rafaga")} <b>→</b>` : `<b>←</b> ${t("rafaga")}`;
    el.classList.toggle("derecha", rafaga.dir > 0);
    el.classList.remove("hidden");
  }
  if (rafaga.t <= 0) {
    const destino = currentLane + rafaga.dir;
    if (world.carrilDespejado(destino) && !isSliding) {
      carrilAntes = currentLane; currentLane = destino;
      sndLaneSwitch(); vibrate(20);
    }
    el.classList.add("hidden");
    rafaga.avisada = false;
    rafaga.t = 3.5 + Math.random() * 1.5;
  }
}
// Avisos del mapa: el bisonte que embiste, la roca que cae.
let avisoMapaT = 0;
world.onAvisoMapa((que) => {
  const ahora = performance.now();
  if (que === "bisonte" && ahora - avisoMapaT > 3500) { avisoMapaT = ahora; showBubble(t("bisonteEmbiste"), 1100, 1); vibrate(25); }
  else if (que === "diana") { if (ahora - avisoMapaT > 3000) { avisoMapaT = ahora; textoFlotante(t("dianaFijada")); } vibrate([15, 30, 15]); sndTic(); }
  else if (que === "cybertruck") vibrate(30);   // (13/11: sin sacudir la camara, marea)
  else if (que === "roca") vibrate(12);
  else if (que === "bate") vibrate(15);                          // (14/11: Louisville: el bate toca el suelo)
  else if (que === "caballo") { sndGalope(); vibrate(10); }      // (y el caballo que sale por detras)
  else if (que === "trile") sndChapa();                          // (14/11: Atlanta: la papeleta de oro entra en una urna)
  else if (que === "baraja") sndBarajar();                       // (y se barajan)
  else if (que === "freno") sndFreno();                          // (14/11: Charlotte: se encienden las luces de freno)
  else if (que === "trompo") { sndTrompo(); vibrate(20); }       // (y el accidente en cadena)
  else if (que === "golpe") sndSwing();                          // (14/11: Charleston: el golpe de golf)
  else if (que === "ola") sndOla();                              // (14/11: Miami: la ola sale de la playa)
  else if (que === "platillo") sndPlatillo();                    // (14/11: Albuquerque: el rayo del platillo)
  else if (que === "globo") sndQuemador();                       // (y el quemador del globo que va a despegar)
  else if (que === "bola") sndRodar();                           // (14/11: Denver: la bola de nieve ya es grande)
  // 14/11: Billings: el oso te ha visto; si haces lo que toca, se va.
  else if (que === "oso") { sndRugido(); vibrate(25); }
  else if (que === "osoBien" && gameState === "playing") {
    tacosThisRun += 5 * multiplier;
    textoFlotante(`${t("osoBien")} +${5 * multiplier}`); sndPoint(); vibrate(15);
  }
  // Y las vacas del arreo: mugen al apartarse; al corral, tacos.
  else if (que === "muu") { if (ahora - muuT > 900) { muuT = ahora; sndMugido(); } }
  else if (que === "vacaDentro" && gameState === "playing") {
    tacosThisRun += 8 * multiplier;
    textoFlotante(`${t("alCorral")} +${8 * multiplier}`); sndBirdie(); vibrate([15, 20, 15]);
  }
  else if (que === "vacaFuera" && gameState === "playing") { textoFlotante(t("seEscapa")); sndBogey(); }
  // 14/11: Boise: el periodista que llega por tu carril (si llevas la patata,
  // se la queda) y el tronco partido de un hachazo.
  else if (que === "periodista") pasarPatata();
  else if (que === "flor") florCogida();   // (15/11: Honolulu)
  else if (que === "carbon") cogerCarbon();   // (15/11: Charleston WV)
  else if (que === "entrega") vaciarCarbon();
  else if (que === "mina") minaPisada();          // (15/11: Richmond)
  else if (que === "pinza") agarrarCangrejo();    // (15/11: Baltimore)
  else if (que === "bandera") banderaCogida();
  // 15/11: Wilmington y Filadelfia.
  else if (que === "cacareo") sndCacareo();
  else if (que === "gallina" && gameState === "playing") {
    tacosThisRun += 5 * multiplier;
    textoFlotante(`${t("gallinaCogida")} +${5 * multiplier}`); sndCacareo(); vibrate(12);
    if (PRUEBA && window.__juego) window.__juego.gallinas = (window.__juego.gallinas || 0) + 1;
  }
  else if (que === "bolaHelado") cogerBola();   // («bola» ya era la bola de nieve de Denver)
  else if (que === "cesta") cestaCogida();
  // 15/11: Atlantic City y Hartford.
  else if (que === "jackpot" && gameState === "playing") {
    const n = 30 * multiplier;
    tacosThisRun += n;
    showBubble(t("jackpot"), 1500, 2); avisoVerde(`+${n} ${TACO_IMG()}`); spawnConfetti(24); sndFanfarria();
    if (PRUEBA && window.__juego) window.__juego.jackpots = (window.__juego.jackpots || 0) + 1;
  }
  else if (que === "boom") { textoFlotante(t("boomFichas")); sndPum(); if (PRUEBA && window.__juego) window.__juego.booms = (window.__juego.booms || 0) + 1; }
  else if (que === "tirada") sndPoint();
  else if (que === "carta") cartaBJ();
  else if (que === "anilla") anillaPasa();
  else if (que === "adelantado" && gameState === "playing") { tacosThisRun += multiplier; sndTic(); }   // (27/11: el maraton de Hartford)
  else if (que === "langosta") langostaCogida();   // (16/11: Portland, Maine)
  // 16/11: Manchester y Providence.
  else if (que === "tiraBola") sndSwing();
  else if (que === "bolazo" && gameState === "playing") {
    tacosThisRun = Math.max(0, tacosThisRun - 3);
    textoFlotante(`${t("bolazo")} -3`); sndPum(); vibrate(20);
    if (PRUEBA && window.__juego) window.__juego.bolazos = (window.__juego.bolazos || 0) + 1;
  }
  else if (que === "leDiste" && gameState === "playing") {
    const n = 4 * multiplier;
    tacosThisRun += n;
    textoFlotante(`${t("leDiste")} +${n}`); sndPoint();
    if (PRUEBA && window.__juego) window.__juego.ninos = (window.__juego.ninos || 0) + 1;
  }
  else if (que === "promesa") promesaLlega();
  else if (que === "promesaVuelve") sndPum();
  else if (que === "respuesta") respuestaDada();
  // 15/11: Portland: una rana deshinchada.
  else if (que === "rana" && gameState === "playing") {
    tacosThisRun += 5 * multiplier;
    textoFlotante(`${t("pssst")} +${5 * multiplier}`); sndDesinfla(); vibrate(12);
    if (PRUEBA && window.__juego) window.__juego.ranas = (window.__juego.ranas || 0) + 1;
  }
  else if (que === "tronco") troncoCortado();
  // 14/11: Salt Lake City: has pasado por dentro de un espejismo.
  else if (que === "espejismo" && gameState === "playing") {
    tacosThisRun += 3 * multiplier;
    textoFlotante(`${t("espejismo")} +${3 * multiplier}`); sndEspejismo(); vibrate(10);
  }
});
let muuT = 0;

// Un fotograma del juego. `dtFijo` solo lo usa el modo ?prueba para avanzar
// paso a paso aunque la ventana este oculta (ahi el navegador no da fotogramas).
function frame(dtFijo) {
  if (contextLost) return;
  pintarFrases();
  pintarMunicion();
  // ?prueba: `__juego.pausa = true` congela el juego (sigue dibujando) para mirar una escena.
  if (PRUEBA && window.__juego && window.__juego.pausa && dtFijo === undefined) { renderer.render(scene, camera); return; }
  const dt = dtFijo !== undefined ? dtFijo : Math.min(clock.getDelta(), 0.05);

  // En pausa se sigue dibujando (quieto); al quitarla, 3-2-1 y a correr.
  if (pausado) {
    if (cuenta > 0) {
      cuenta -= dt;
      const el = document.getElementById("cuentaAtras");
      const n = String(Math.max(1, Math.ceil(cuenta / 0.5)));
      if (el.textContent !== n || el.classList.contains("hidden")) {
        el.textContent = n;
        el.classList.remove("hidden");
        el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
      }
      if (cuenta <= 0) { pausado = false; el.classList.add("hidden"); }
    }
    renderer.render(scene, camera);
    return;
  }

  if (gameState === "playing") {
    elapsed += dt;
    if (nivelActual) {
      // Nivel: la velocidad va con lo recorrido (y un poco mas en el sprint).
      // 06/11 (2): Isidro: «algunos mapas largos al principio se hacen aburridos».
      // La velocidad subia igual por todo el nivel y en Washington (3,3 km)
      // apenas se notaba en el primer kilometro. Ahora en los primeros 350 m
      // hace casi la mitad de la subida, y el resto poco a poco hasta la meta.
      speed = velNivel(distance);
      if (tramoMostrado && tramoMostrado.tipo === "sprint") speed *= SPRINT_EXTRA;
    } else {
      const v = Math.min(MAX_SPEED, BASE_SPEED + elapsed * ACCEL);
      speed = v * (1 + ACELERA_MAS * (v - BASE_SPEED) / (MAX_SPEED - BASE_SPEED));   // (27/11: un 15 % mas al final)
    }
    if (invulnerable > 0) {
      invulnerable = Math.max(0, invulnerable - dt);
      character.object3D.visible = invulnerable === 0 || Math.floor(invulnerable * 12) % 2 === 0;
    }
    relojLider(dt);
    if (magnetTimeLeft > 0) { magnetTimeLeft = Math.max(0, magnetTimeLeft - dt); updatePowerupBadge(); }
    if (boostTimeLeft > 0) { boostTimeLeft = Math.max(0, boostTimeLeft - dt); updatePowerupBadge(); }
    if (botasTimeLeft > 0) { botasTimeLeft = Math.max(0, botasTimeLeft - dt); updatePowerupBadge(); }
    if (persigueLeft > 0) {
      persigueLeft = Math.max(0, persigueLeft - dt);
      if (persigueLeft === 0) { world.perseguir(false); ponerSirenas(); }
    }
    const frameSpeed = speed * (boostTimeLeft > 0 ? BOOST_MULT : 1) * (montado ? VEHICULO_MULT : 1) *
      (record && montado ? 1 + 0.14 * (record.marcha - 1) : 1);   // (14/11: el bolido de Bonneville, mas con cada marcha)
    if (dobleLeft > 0) { dobleLeft = Math.max(0, dobleLeft - dt); updatePowerupBadge(); }
    // 07/11: confeti en el tunel de banderas de Findlay.
    if (tramoMostrado && tramoMostrado.tipo === "banderas") {
      confetiReloj -= dt;
      if (confetiReloj <= 0) { spawnConfetti(12); confetiReloj = 2.2; }
    }
    if (reto) {
      reto.t -= dt;
      if (reto.n >= RETO_META) acabarReto(true);
      else if (reto.t <= 0) acabarReto(false);
      else pintarReto();
    }
    distance += frameSpeed * dt;

    const targetX = LANE_X[currentLane];
    const prevX = playerX;
    { const tr = nivelActual ? world.tramoEn(distance) : null; enLuna = !!tr && tr.tipo === "luna"; }
    // 12/11: Fargo: en las placas de hielo el cambio de carril va resbalando.
    const enHielo = world.hieloEn(currentLane) || world.hieloEn(carrilAntes);
    if (enHielo && !avisoHielo) { avisoHielo = true; showBubble(t("hieloAviso"), 1500, 1); }
    playerX += (targetX - playerX) * Math.min(1, dt * (enHielo ? 2.6 : 10) / (1 + 0.3 * pesoCarbon()));   // (15/11: el saco de carbon pesa)
    rafagas(dt);
    character.object3D.position.x = playerX;
    // Tropezon: un tambaleo corto.
    let tambaleo = 0;
    if (tropiezo > 0) { tropiezo = Math.max(0, tropiezo - dt); tambaleo = Math.sin(tropiezo * 30) * 0.6 * (tropiezo / 0.5); }
    character.setLean((playerX - prevX) * 12 + tambaleo + (rodeo ? rodeo.e * 0.5 : 0));
    if (Math.abs(playerX - targetX) < 0.15) carrilAntes = currentLane;
    world.moverPerseguidor(dt, playerX);
    // 09/11: el vehiculo espera aparcado: se sube solo quien llega a su carril.
    const ve = !montado && rocketTimeLeft === 0 && world.vehiculoEsperando();
    if (ve && ve.z > -5 && ve.z - ve.largo < -0.5 && Math.abs(playerX - LANE_X[ve.lane]) < 0.9) subirAlVehiculo();
    world.moverVehiculo(dt, playerX);
    actualizarRodeo(dt);
    otroToro();
    actualizarPatata(dt);
    actualizarHacha(dt);
    actualizarRecord(dt);
    actualizarLluvia(dt);
    actualizarPesca(dt);
    actualizarRegata(dt);
    actualizarCheque(dt);
    actualizarVuelo(dt);
    actualizarLei();
    actualizarSurf(dt);
    actualizarSiesta(dt);
    actualizarRodaje(dt);
    actualizarCarbon();
    actualizarVias();
    world.setJugadorY(py);
    actualizarMinas(dt);
    actualizarDesfile(dt);
    actualizarPinza(dt);
    actualizarSenales(dt);
    actualizarTorre(dt);
    actualizarBlackjack();
    actualizarValla();
    actualizarCarrusel(dt);
    actualizarCartaRoble();
    actualizarMaraton();
    actualizarChamp();
    actualizarMedida();
    actualizarPromesas();
    actualizarMini(dt);
    actualizarExamen();

    if (megaTimeLeft > 0) {
      megaTimeLeft = Math.max(0, megaTimeLeft - dt);
      if (megaTimeLeft === 0) character.setMega(1);
      updatePowerupBadge();
    }

    if (freezeTimeLeft > 0) {
      freezeTimeLeft = Math.max(0, freezeTimeLeft - dt);
      world.congelar(45);
      updatePowerupBadge();
    }

    // ---- Cohete: sube al cielo y vuela recogiendo tacos ----
    if (rocketTimeLeft > 0) {
      rocketTimeLeft = Math.max(0, rocketTimeLeft - dt);
      py += (CIELO_Y - py) * Math.min(1, dt * 2.5);
      vy = 0; enSuelo = false; isJumping = true; jumpElapsed = JUMP_DURATION * 0.5;
      // Las ultimas filas antes de aterrizar salen vacias: se aterriza limpio.
      if (rocketTimeLeft < 1.6) world.setCielo(false);
      if (monturaCohete) monturaCohete.rotation.z = Math.sin(elapsed * 9) * 0.05;
      // (El paraguas se mece despacio con el viento.)
      if (enParaguas && monturaParaguas) monturaParaguas.rotation.z = Math.sin(elapsed * 1.8) * 0.08;
      if (rocketTimeLeft === 0) { if (monturaCohete) monturaCohete.visible = false; quitarParaguas(); world.quitarCielo(); }
      updatePowerupBadge();
    }

    // ---- El Burrito-Bot llega cada tantos metros ----
    world.setJugador(currentLane);
    if (nivelActual && distance >= nivelActual.largo - 1) { iniciarFinal(); return; }

    // ---- Tramos: el cartel al entrar, el jefe de los niveles y el punto de control ----
    const tramo = world.tramoEn(distance);
    if (tramo !== tramoMostrado) {
      const antes = tramoMostrado;
      tramoMostrado = tramo;
      ponerAlReves(tramo.tipo === "golfo");
      terminarMomento(antes);
      empezarMomento(tramo);
      // 08/11: Chicago: en la ciudad del viento se le levanta el tupe.
      if (character.setViento) character.setViento(tramo.tipo === "viento" ? 1 : 0);
      if (tramo.tipo === "viento") setTimeout(() => { if (gameState === "playing") showBubble(t("tupeViento"), 1600); }, 1300);
      // 09/11: Minneapolis: el lago helado. Al entrar, el aviso de los discos;
      // al salir (si se sigue jugando), el gol: tacos y confeti.
      if (tramo.tipo === "hockey") setTimeout(() => { if (gameState === "playing") showBubble(t("discoAviso"), 1600); }, 1300);
      // 12/11: Monte Rushmore y Fargo: cada dinamica nueva con su aviso.
      const AVISOS = { bisontes: "bisontesAviso", perritos: "perritosAviso", rocas: "rocasAviso", hielo: "hieloTramo", ventisca: "ventiscaAviso", pinguinos: "pinguinosAviso",
        elon: "elonAviso", luna: "lunaAviso", molinos: "molinosAviso", geiseres: "geiseresAviso",
        jabalies: "jabaliesAviso", mina: "minaAviso", pajitas: "pajitasAviso", vapor: "vaporAviso",
        desfile: "desfileAviso", golfo: "golfoAviso", rotulador: "rotuladorAviso", fundicion: "fundicionAviso",
        baile: "baileAviso", opry: "opryAviso", bates: "batesAviso", derby: "derbyAviso",
        papeletas: "papeletasAviso", recuento: "recuentoAviso", rebufo: "rebufoAviso", ovalo: "ovaloAviso",
        calesas: "calesasAviso", golf: "golfAviso", marejada: "marejadaAviso", bano: "banoAviso",
        platillo: "platilloAviso", globos: "globosAviso", bolas: "bolasAviso", esqui: "esquiAviso",
        estampida: "estampidaAviso", rodeo: "rodeoAviso", osos: "ososAviso", arreo: "arreoAviso",
        patata: "patataAviso", aizkolari: "aizkolariAviso", espejismo: "espejismoAviso", record: "recordAviso",
        chaparron: "chaparronAviso", pescado: "pescadoAviso", ranas: "ranasAviso", regata: "regataAviso",
        cheque: "chequeAviso", vuelo: "vueloAviso", leis: "leisAviso", surf: "surfAviso",
        siesta: "siestaAviso", rodaje: "rodajeAviso", carbon: "carbonAviso", vias: "viasAviso",
        minas: "minasAviso", desfile: "desfileAviso", cangrejos: "cangrejosAviso", banderas: "banderasAviso",
        gallinas: "gallinasAviso", helados: "heladosAviso", freidora: "freidoraAviso", prensas: "prensasAviso",
        tragaperras: "tragaperrasAviso", blackjack: "blackjackAviso", valla: "vallaAviso", carrusel: "carruselAviso", carta_roble: "cartaAviso", maraton: "maratonAviso",
        hojas: "hojasAviso", champ: "champAviso", medida: "medidaAviso", faro: "faroAviso",
        guerra: "guerraAviso", promesas: "promesasAviso", mini: "miniAviso", examen: "examenAviso" };
      if (AVISOS[tramo.tipo]) setTimeout(() => { if (gameState === "playing") showBubble(t(AVISOS[tramo.tipo]), 1700, 1); }, 1200);
      if (tramo.tipo === "ventisca") { rafaga.t = 2.5; rafaga.avisada = false; }
      // 14/11: Billings: al acabar el arreo, si entraron todas las vacas, premio.
      if (antes && antes.tipo === "arreo" && gameState === "playing" && world.arreoCuenta) {
        const c = world.arreoCuenta();
        if (c.total > 0 && c.dentro === c.total) {
          tacosThisRun += 30 * multiplier;
          showBubble(t("arreoPerfecto"), 1600, 2);
          avisoVerde(`+${30 * multiplier} ${TACO_IMG()}`);
          spawnConfetti(24); sndPoint();
        }
      }
      if (antes && antes.tipo === "hockey" && gameState === "playing") {
        tacosThisRun += 50;
        showBubble(t("golAviso"), 1800, 2);
        avisoVerde(`+50 ${TACO_IMG()}`);
        spawnConfetti(30);
        sndPoint(); vibrate([30, 30, 60]);
      }
      // 09/11: Milwaukee: al subir al camion de la basura se pone el chaleco
      // reflectante (y ya no se lo quita hasta la meta).
      // (El del primer tramo no: saldria encima del cartel del nivel.)
      const titulo = tramo.titulo && tramo.desde > 0 ? t("tr_" + tramo.titulo) : "";
      if (titulo) mostrarTramo(titulo, tramo.tipo === "sprint");
      if (tramo.tipo === "sprint") { sndFanfarria(true); vibrate([20, 30, 20]); }
      // La policia te persigue: luces rojas y azules por los bordes y la sirena.
      const persigue = tramo.tipo === "persecucion";
      ponerSirenas();
      if (persigue) setTimeout(() => { if (gameState === "playing") showBubble(dicho(FRASES[getLang()].patrulla), 1800); }, 900);
    }
    if (nivelActual && tramo.tipo === "jefe" && !jefeLanzado && distance > tramo.desde + 25 && rocketTimeLeft === 0 && !world.jefeActivo()) {
      if (world.iniciarJefe(tramo.jefe)) {
        jefeLanzado = true;
        gritoChina = 2.6;
        pintarBarraJefe(world.vidaJefe());
        document.getElementById("bossBar").classList.remove("hidden");
        showBubble(textoJefe("jefeLlega"), 2200, 3);
        if (world.armaActual() !== "micro") setTimeout(() => { if (gameState === "playing" && world.jefeActivo()) avisoVerde(`${icono(ICONO_ARMA[world.armaActual()] || "chile")} ${t("recogeLanzar")}`); }, 2600);
        triggerCameraShake(0.04);
      }
    }
    // En un nivel el Burrito-Bot se va cuando se acaba su tramo.
    if (nivelActual && tramo.tipo !== "jefe" && tramo.tipo !== "jefe_paso" && world.jefeActivo()) world.despedirJefe();
    // 06/11 (3): el jefe de paso de los niveles sin jefe (tres barriles y se va).
    if (nivelActual && tramo.tipo === "jefe_paso" && !tramo.lanzado && distance > tramo.desde + 8 && rocketTimeLeft === 0 && !world.jefeActivo()) {
      tramo.lanzado = true;
      // (14/11: en el acto de la Armada Espanola, el que pasa es el Toro.)
      if (world.iniciarJefe(tramo.jefe || "robot", true)) { showBubble(t(tramo.jefe === "toro" ? "toroPasa" : "jefePasa"), 1800, 3); triggerCameraShake(0.03); }
    }
    if (nivelActual && nivelActual.control && intento && !intento.control && distance >= nivelActual.control) {
      intento.control = { tacos: Math.floor(tacosThisRun) };
      avisoVerde(`${icono("control")} ${t("controlGuardado")}`);
      vibrate(20);
    }
    const av = world.tomarAviso(distance);
    if (av && mostrarTutorial) mostrarGesto(av.tipo);
    if (!nivelActual && distance >= nextJefeAt && rocketTimeLeft === 0 && !world.jefeActivo() && world.iniciarJefe(jefeSinFin)) {
      nextJefeAt = distance + JEFE_CADA;
      // 09/11: en el sin fin van saliendo todos los jefes, uno detras de otro.
      const todos = ["dragon", "robot", "pinguino", "papeles", "toro", "cerebro"].filter((j) => j === "robot" || j === "dragon" || world.hayJefe(j));
      jefeSinFin = todos[(todos.indexOf(jefeSinFin) + 1) % todos.length];
      gritoChina = 2.6;
      pintarBarraJefe(world.vidaJefe());
      document.getElementById("bossBar").classList.remove("hidden");
      showBubble(textoJefe("jefeLlega"), 1300, 3);
      setTimeout(() => { if (gameState === "playing" && world.jefeActivo()) avisoVerde(`${icono(ICONO_ARMA[world.armaActual()] || "chile")} ${t("recogeLanzar")}`); }, 1800);
      triggerCameraShake(0.04);
    }

    // El grito: el primero en cuanto se va el aviso de que llega, y luego cada 6 a 9 s.
    // 09/11: cada jefe nuevo con su grito (Isidro: «haz el juego más gamberro»).
    const tjg = world.jefeActivo() && world.tipoJefe();
    if (tjg && tjg !== "robot") {
      gritoChina -= dt;
      if (gritoChina <= 0) {
        // Si esta hablando de otra cosa, lo vuelve a intentar enseguida.
        const g = tjg === "dragon" ? "CHINA!" : sinRepetir(t("grito_" + tjg).split("|"));
        gritoChina = showBubble(g, 1500, 2) ? 6 + Math.random() * 3 : 1;
        flashExpression("determined", 0.6);
      }
    }

    // Misiones "de una partida": se miran una vez por segundo (no a cada
    // fotograma, que cada aviso guarda la partida).
    misionesReloj -= dt;
    if (misionesReloj <= 0) {
      misionesReloj = 1;
      avisarMisiones([...misiones.evento("tacos", tacosThisRun), ...misiones.evento("distancia", distance)]);
    }

    // ---- Altura: suelo, rampa y techo del autobus ----
    if (!superSalto && rocketTimeLeft === 0) {
      for (const o of world.obstacles) {
        if (o.type !== "rampa" || o.lanzado || o.z < RAMPA_LARGO - 0.25 || o.z > RAMPA_LARGO + 4 || Math.abs(playerX - LANE_X[o.lane]) > 1.1) continue;
        for (const r of world.obstacles) if (r.type === "rampa" && Math.abs(r.z - o.z) < 0.5) r.lanzado = true;
        superSalto = true; enSuelo = false; isJumping = true; jumpElapsed = 0; coyote = 0;
        if (isSliding) { isSliding = false; character.setSlidePose(false); }
        vy = Math.max(vy, SALTO_VY); py = Math.max(py, RAMPA_ALTO);
        sndJump(); vibrate([20, 30, 40]); flashExpression("happy", 2);
        break;
      }
    }
    const suelo = world.surfaceAt(playerX);
    if ((vuelo || carrusel) && montado) { py = suelo; vy = 0; enSuelo = true; isJumping = false; }   // (15/11: en el hidroavion y en el caballito)
    if (enSuelo) {
      if (suelo < py - 0.05) { enSuelo = false; vy = 0; isJumping = true; jumpElapsed = JUMP_DURATION / 2; coyote = COYOTE; } // se acabo el techo: a caer
      else py = suelo;                                                    // por la rampa se sube andando
    }
    if (coyote > 0) coyote = Math.max(0, coyote - dt);
    if (gestoReloj > 0) { gestoReloj -= dt; if (gestoReloj <= 0) gestoGuardado = null; }
    if (!enSuelo && rocketTimeLeft === 0) {
      vy -= (superSalto ? SALTO_G : GRAVEDAD * (enLuna ? LUNA_G : 1)) * dt;
      py += vy * dt;
      if (py <= suelo && vy <= 0 && rebotaEnHojas()) py = suelo;   // (16/11: Burlington: rebote en las hojas)
      else if (py <= suelo && vy <= 0) {
        py = suelo; vy = 0; enSuelo = true; isJumping = false; superSalto = false; hojasCombo = 0;
        character.setJumpPose(1);
        // Aterrizaje con peso: nube de polvo a los pies + vibracion corta.
        for (let d = 0; d < 5; d++) spawnDust(character.object3D.position.x, character.object3D.position.z, py);
        vibrate(10);
        // Lo que se pulso en el aire: saltar otra vez o rodar al caer.
        const g = gestoGuardado;
        gestoGuardado = null; gestoReloj = 0;
        if (g === "jump") saltar();
        else if (g === "slide") { isSliding = true; slideElapsed = 0; sndSlide(); }
      }
    }
    character.object3D.position.y = py;
    shadowBlob.position.y = suelo + 0.06;
    shadowBlob.scale.setScalar(Math.max(0.4, 1 - (py - suelo) / JUMP_HEIGHT));

    if (isJumping) {
      jumpElapsed += dt;
      // Pose de salto mientras se esta en el aire; en una caida larga se
      // queda en la mitad recogida hasta tocar suelo.
      character.setJumpPose(Math.min(0.95, jumpElapsed / JUMP_DURATION));
    } else if (isSliding) {
      slideElapsed += dt;
      character.setSlidePose(true);
      if (slideElapsed >= SLIDE_DURATION) { isSliding = false; character.setSlidePose(false); }
    } else if (montado) {
      character.setIdlePose(elapsed);   // de pie en el vehiculo
    } else {
      character.updateRun(dt, speed / BASE_SPEED);
    }

    if (world.setVelocidad) world.setVelocidad(frameSpeed);   // (16/11: Burlington: la distancia entre montones de hojas)
    const curveX = world.update(frameSpeed * dt, dtFijo !== undefined ? dt : undefined);
    // La pista curva: personaje/sombra se mueven con el mismo offset que el
    // grupo del mundo, asi que el carril relativo y las colisiones no cambian.
    character.object3D.position.x = playerX + curveX;
    // La pista ya ha avanzado este fotograma: si va por la rampa, se recoloca
    // a la altura nueva antes de mirar choques (si no, va un pelin por debajo
    // de la rampa y cuenta como chocar con el autobus).
    if (enSuelo) {
      py = Math.max(py, world.surfaceAt(playerX));
      character.object3D.position.y = py;
    } else if (vy <= 0 && rocketTimeLeft === 0) {
      // 28/11 (prueba con jugadores): cayendo del techo de un camion del
      // convoy sobre la rampa del siguiente, la rampa sube mas deprisa de lo
      // que se cae y, en un movil a 30 imagenes por segundo, en un solo
      // fotograma se quedaba por debajo: contaba como chocar (Las Vegas, 7
      // veces seguidas). Si lo que tiene debajo es una rampa, aterriza en ella.
      const s = world.surfaceAt(playerX);
      if (py < s && py > s - 1.2 && world.obstacles.some((o) => o.type === "bus" && !o.smashed && (o.rampa ?? 2.2) > 0 &&
        o.z >= 0 && o.z <= (o.rampa ?? 2.2) + 1 && Math.abs(playerX - LANE_X[o.lane]) <= HIT_LANE_TOLERANCE)) {
        py = s; vy = 0; enSuelo = true; isJumping = false; superSalto = false;
        character.setJumpPose(1);
        character.object3D.position.y = py;
      }
    }
    checkCollisions(frameSpeed * dt);
    if (gameState === "playing") porLosPelos();
    // 13/11: Little Rock: deslizandose sobre un brillo se desentierra un diamante.
    if (gameState === "playing" && isSliding && world.cavar(currentLane)) {
      const n = 25 * multiplier;
      tacosThisRun += n;
      textoFlotante(`${t("diamante")} +${n}`);
      sndChapa(); vibrate([15, 20, 15]);
    }
    // 14/11: Nashville: pisar una nota del mastil del Opry: suena y da tacos;
    // ocho seguidas son un riff (+20).
    if (gameState === "playing" && py < 0.5) {
      const nota = world.pisarNota(currentLane);
      if (nota >= 0) {
        rachaNotas = nota === ultimaNota + 1 ? rachaNotas + 1 : 1;
        ultimaNota = nota;
        tacosThisRun += 3 * multiplier;
        sndNota(nota); vibrate(8);
        if (rachaNotas % 8 === 0) { tacosThisRun += 20 * multiplier; textoFlotante(`${t("riff")} +${20 * multiplier}`); }
      }
    }
    // 14/11: Atlanta: las papeletas que se escapan (300 votos) y el trile de
    // las urnas (la buena: 2.500 votos y tacos).
    if (gameState === "playing" && nivelActual && nivelActual.mision) {
      if (world.cogerPapeleta(playerX)) { tacosThisRun += 2 * multiplier; sumarVotos(300); sndPapeleta(); vibrate(6); }
      const urna = world.abrirUrna(currentLane);
      if (urna === 1) { tacosThisRun += 15 * multiplier; textoFlotante(`+${miles(2500)} ${t("votos")}`); sumarVotos(2500); sndUrna(true); vibrate(20); }
      else if (urna === 0) { textoFlotante(t("urnaMala")); sndUrna(false); }
    }
    // 14/11: Charlotte: el rebufo (pegado detras de un coche de carreras).
    if (gameState === "playing") actualizarRebufo(dt);
    // 14/11: Charleston: el golf (llegar adonde cae la bola: birdie; tres
    // seguidos, eagle).
    if (gameState === "playing") {
      const g = world.jugarGolf(dt, playerX, currentLane);
      if (g === 1) {
        rachaGolf++;
        tacosThisRun += 5 * multiplier;
        if (rachaGolf % 3 === 0) { tacosThisRun += 15 * multiplier; textoFlotante(`${t("eagle")} +${20 * multiplier}`); }
        else textoFlotante(`${t("birdie")} +${5 * multiplier}`);
        sndBirdie(); vibrate(10);
      } else if (g === -1) { rachaGolf = 0; textoFlotante(t("bogey")); sndBogey(); }
    }
    // 14/11: Denver: el eslalon (cada puerta, tacos; cinco seguidas, oro).
    if (gameState === "playing") {
      const p = world.pasarPuerta(playerX);
      if (p === 1) {
        rachaPuertas++;
        tacosThisRun += 3 * multiplier;
        if (rachaPuertas % 5 === 0) { tacosThisRun += 15 * multiplier; textoFlotante(`${t("oroEsqui")} +${18 * multiplier}`); sndBirdie(); }
        else { textoFlotante(`${t("puerta")} +${3 * multiplier}`); sndPuerta(); }
        vibrate(8);
      } else if (p === -1) { rachaPuertas = 0; textoFlotante(t("puertaFallada")); sndBogey(); }
    }
    checkCollectibles(dt);
    checkChapas();
    checkPowerups();
    updateExpression(dt);
    updateHud();

    shadowBlob.position.x = playerX + curveX;
    shadowBlob.position.z = character.object3D.position.z;

    // ---- Camara dinamica: sigue en X, FOV punch en boost, temblor, inclinacion en giros ----
    // (magnitudes deliberadamente sutiles: la primera pasada se sintio muy exagerada)
    // 23/10, contra el mareo: la camara solo acompaña la mitad del cambio de
    // carril (antes se deslizaba entera con cada cambio) y ya no se inclina.
    // 09/11 (tarde): se probo que siguiera el cambio entero, rapido y girando
    // hacia el jugador; Isidro: «no me gusta, dejalo como estaba». Vuelve a
    // acompañar la mitad, despacio y sin girar.
    camBaseX += ((playerX + curveX) * 0.5 - camBaseX) * Math.min(1, dt * 3);
    const targetFov = boostTimeLeft > 0 ? BASE_FOV + 1.2 : BASE_FOV;
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 2.5);
    camera.rotation.z = 0;
    let shakeX = 0, shakeY = 0;
    if (shakeTimeLeft > 0) {
      shakeTimeLeft = Math.max(0, shakeTimeLeft - dt);
      const k = shakeTimeLeft / SHAKE_DURATION;
      shakeX = (Math.random() - 0.5) * shakeMag * k;
      shakeY = (Math.random() - 0.5) * shakeMag * k * 0.6;
    }
    camera.position.x = camBaseX + shakeX;
    // La camara sube con el jugador cuando va por el techo del autobus, y un
    // poco mas en modo gigante para que se vea la pista por encima de el.
    // Sigue al suelo que pisa (techo del autobus) o al cohete, no a cada salto:
    // subir y bajar la camara en cada salto era otro vaiven que mareaba.
    // 06/11 (3): tambien en el salto de la rampa; en el convoy se queda a la
    // altura de los techos (bajar y subir en cada hueco era otro vaiven).
    let alturaCam = rocketTimeLeft > 0 ? py : superSalto ? py * 0.85 : world.surfaceAt(playerX);
    if (tramoMostrado && tramoMostrado.tipo === "convoy") alturaCam = Math.max(alturaCam, 1.55);
    if (tramoMostrado && tramoMostrado.tipo === "metro_techo") alturaCam = Math.max(alturaCam, 2.2);
    if (vuelo || carrusel) alturaCam = 2.4;   // (15/11: en el hidroavion y en el tiovivo la camara se queda quieta)
    luzMetro();
    camY += ((alturaCam * 0.75 + (megaTimeLeft > 0 ? 1.2 : 0)) - camY) * Math.min(1, dt * 2.5);
    camera.position.y = RACE_CAM.pos.y + camY + shakeY;
    camera.updateProjectionMatrix();

    // ---- Lineas de velocidad ----
    const speedFrac = Math.max(0, Math.min(1, (speed - BASE_SPEED * 1.15) / (MAX_SPEED - BASE_SPEED * 1.15)));
    speedLinesEl.style.opacity = String(Math.min(0.35, speedFrac * 0.25 + (boostTimeLeft > 0 ? 0.2 : 0)));

    // ---- Polvo bajo los pies (solo corriendo en el suelo, mas seguido cuanto mas rapido) ----
    if (!isJumping && !isSliding) {
      dustSpawnTimer -= dt;
      if (dustSpawnTimer <= 0) {
        if (speedFrac > 0.1) spawnDust(playerX + curveX, character.object3D.position.z, py);
        dustSpawnTimer = 0.12 - speedFrac * 0.06;
      }
    }
    updateDust(dt);
  } else if (gameState === "cayendo") {
    // Se cae de espaldas; la calle se para en seco y sale la pantalla de choque.
    cayendo += dt;
    character.setCaida(cayendo);
    world.moverPerseguidor(dt, playerX);
    world.update(Math.max(0, 0.2 - cayendo) * speed * dt);
    updateDust(dt);
    if (cayendo > 1.15) terminarCaida();
  } else if (gameState === "final") {
    frameFinal(dt);
  } else if (gameState === "menu") {
    idlePhase += dt;
    character.object3D.rotation.y = Math.PI + Math.sin(idlePhase * 0.5) * 0.4;
    character.setIdlePose(idlePhase);
    shadowBlob.position.set(0, 0.06, 0);
    shadowBlob.scale.setScalar(1);
    updateDust(dt);
  }

  // 08/11: Chicago: colgado del paraguas, el mango en la mano levantada.
  if (enParaguas && monturaParaguas && character.brazoArriba && character.brazoArriba(_mano)) monturaParaguas.position.set(_mano.x - 0.08, _mano.y - 0.05, _mano.z);
  if (!(PRUEBA && window.__juego && window.__juego.sinDibujar)) renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    const loadingScreen = document.getElementById("loadingScreen");
    if (loadingScreen) loadingScreen.classList.add("fadeOut");
    if (loadingScreen) setTimeout(() => loadingScreen.remove(), 350);
    pintarCajaBtn();
    // 28/11: «¡JUGAR CON ÉL!» de la caja recarga para ponerse al lider nuevo y
    // te dejaba en el menu; ahora, al volver, se empieza a jugar directamente.
    let jugar = null;
    try { jugar = sessionStorage.getItem("tacoJugarConLider"); sessionStorage.removeItem("tacoJugarConLider"); } catch (e) {}
    if (jugar) setTimeout(() => document.getElementById(jugar === "sinfin" ? "sinFinCorrer" : "startBtn").click(), 400);
    else setTimeout(mostrarDiario, 700);
  }
}

// ---------- UI wiring ----------
// JUGAR abre el mapa de la gira; «Sin fin» es el modo de siempre.
// 12/11/2026: Isidro: «nunca sé por qué nivel voy, solo pone jugar». JUGAR
// dice el nivel que toca y entra directo (la primera vez, al mapa con la
// historia); el mapa tiene su propio boton para elegir otro.
function siguienteNivel() { return nivelEnCurso(getNiveles()); }
function pintarSiguiente() {
  const n = siguienteNivel(), hechos = getNiveles();
  const todo = NIVELES.filter((x) => x.listo).every((x) => hechos[x.id]);
  document.getElementById("siguienteNivel").textContent = todo ? t("todoGanado") : `${t("nivelN").replace("{n}", n.numero)} · ${n.lugar.split(",")[0]} (${n.nombre})`;
}
let entrando = false;
document.getElementById("startBtn").addEventListener("click", async () => {
  unlockAudio();
  if (!getSave().prologo || entrando) { if (!entrando) abrirMapa(); return; }
  const hechos = getNiveles();
  if (NIVELES.filter((x) => x.listo).every((x) => hechos[x.id])) { abrirMapa(); return; }
  entrando = true;
  const texto = document.getElementById("startBtnTexto");
  try { await empezarNivel(siguienteNivel(), texto); } finally { entrando = false; texto.textContent = t("play"); }
});
document.getElementById("mapaBtn").addEventListener("click", () => { unlockAudio(); abrirMapa(); });
pintarSiguiente();
// «Sin fin» abre primero la eleccion de zona (25/10: antes estaba en el inicio).
// Candado (25/10): el Sin fin se abre al superar el nivel 1. Cerrado, avisa de que hace falta.
function avisoMenu(texto) {
  const el = document.getElementById("avisoMenu");
  el.textContent = texto;
  el.classList.remove("hidden");
  el.style.animation = "none"; void el.offsetWidth; el.style.animation = "";
  clearTimeout(avisoMenu.t);
  avisoMenu.t = setTimeout(() => el.classList.add("hidden"), 2600);
}
function pintarSinFin() {
  const abierto = sinFinAbierto(getNiveles());
  const b = document.getElementById("sinFinBtn");
  b.innerHTML = `${icono(abierto ? "infinito" : "candado")}<span>${t("sinFin")}</span>`;
  b.classList.toggle("cerrado", !abierto);
  // (25/11: y el del Esqui, que se abre al superar Denver)
  const ea = esquiAbierto(getNiveles());
  const e = document.getElementById("esquiBtn");
  e.innerHTML = `${icono(ea ? "esqui" : "candado")}<span>${t("esquiBoton")}</span>`;
  e.classList.toggle("cerrado", !ea);
}
let entrandoEsqui = false;
document.getElementById("esquiBtn").addEventListener("click", async () => {
  unlockAudio();
  if (!esquiAbierto(getNiveles()) && !PRUEBA) {
    const d = NIVELES.find((x) => x.id === ESQUI.nivel);
    avisoMenu(t("esquiCerrado").replace("{n}", d ? d.numero : ""));
    return;
  }
  if (entrandoEsqui) return;
  entrandoEsqui = true;
  const yo = ++cargaNivel;
  document.body.classList.add("cargandoNivel");
  const texto = document.getElementById("esquiBtn").querySelector("span:last-child");
  if (texto) texto.textContent = "…";
  try { await empezarEsquiExtra(); startMusic(ESQUI.nivel); }
  finally { entrandoEsqui = false; if (yo === cargaNivel) document.body.classList.remove("cargandoNivel"); pintarSinFin(); }
});
document.getElementById("sinFinBtn").addEventListener("click", () => {
  unlockAudio();
  if (!sinFinAbierto(getNiveles()) && !PRUEBA) { avisoMenu(t("sinFinCerrado")); return; }
  document.getElementById("sinFinOverlay").classList.remove("hidden");
});
pintarSinFin();
document.getElementById("sinFinCerrar").addEventListener("click", () => {
  document.getElementById("sinFinOverlay").classList.add("hidden");
});
document.getElementById("sinFinCorrer").addEventListener("click", () => {
  startMusic("sinfin");
  nivelActual = null;
  intento = nuevoIntento();
  resetRun();
  document.getElementById("sinFinOverlay").classList.add("hidden");
  arrancar();
});
// Idioma en ajustes: marcar el elegido como los demas selectores.
function marcarIdioma() {
  const en = getLang() === "en";
  document.getElementById("settingsLangEs").classList.toggle("equippedBtn", !en);
  document.getElementById("settingsLangEn").classList.toggle("equippedBtn", en);
}
function volverAlMenu() {
  if (esqui) esqui.parar();
  esquiExtra = false;
  gameState = "menu";
  apagarSirenas();
  document.getElementById("rafagaAviso").classList.add("hidden"); rafaga.avisada = false;
  pausado = false;
  idlePhase = 0;
  if (mazorca) mazorca.visible = false;
  character.object3D.visible = true;
  character.object3D.position.set(0, 0, 0);
  character.object3D.rotation.set(0, 0, 0);
  character.setSlidePose(false);
  setCameraMode("menu");
  for (const id of ["gameOverScreen", "nivelFin", "mapaGira", "hud", "bossBar", "bannerNivel", "choqueNivel", "pausaOverlay", "cuentaAtras", "tramoBanner", "avisoGesto", "powerupBadge"]) document.getElementById(id).classList.add("hidden");
  document.getElementById("startScreen").classList.remove("hidden");
  pintarMisiones("misionesMenu");
  pintarSinFin();
  pintarPaseBtn();
  pintarSiguiente();
  pintarCajaBtn();
  stopMusic();
}
// 28/10: cajas sorpresa sin abrir (se cogen en la calle) y premio del dia.
window.addEventListener("cajasCambian", () => pintarCajaBtn());
function pintarCajaBtn() {
  const n = cajasPendientes();
  const b = document.getElementById("cajaBtn");
  b.classList.toggle("hidden", !n);
  b.innerHTML = `${icono("regalo")} ${t("cajaAbrir")}${n > 1 ? " (" + n + ")" : ""}`;
}
document.getElementById("cajaBtn").addEventListener("click", () => abrirCaja(pintarCajaBtn));
function abrirCajasLuego(ms) {
  if (!cajasPendientes()) return;
  setTimeout(() => { if (cajasPendientes() && (gameState === "completado" || gameState === "gameover")) abrirCaja(pintarCajaBtn); }, ms);
}
function mostrarDiario() {
  if (PRUEBA || !getSave().prologo) return;   // (al jugador nuevo, despues de la historia)
  premioDiario(() => pintarCajaBtn());
}
document.getElementById("mapaCerrar").addEventListener("click", volverAlMenu);
document.getElementById("nivelFinMapa").addEventListener("click", () => { volverAlMenu(); abrirMapa(); });
document.getElementById("nivelFinSiguiente").addEventListener("click", () => {
  volverAlMenu(); abrirMapa();
  const b = document.getElementById("mapaJugar");
  if (b) b.click();
});
document.getElementById("nivelFinRepetir").addEventListener("click", () => {
  intento = nuevoIntento();
  if (enEsqui()) { empezarEsqui(nivelActual); return; }
  resetRun();
  arrancar();
});

document.getElementById("retryBtn").addEventListener("click", () => {
  cerrarCarrera();
  intento = nuevoIntento();
  resetRun();
  arrancar();
});

document.getElementById("menuBtn").addEventListener("click", () => { cerrarCarrera(); volverAlMenu(); });

function cambiarIdioma(lang) {
  if (lang) setLang(lang); else toggleLang();
  pintarIconos();
  marcarIdioma();
  pintarMisiones("misionesMenu");
  pintarSinFin();
  pintarPaseBtn();
  pintarSiguiente();
}
document.getElementById("startLangBtn").addEventListener("click", () => cambiarIdioma());

// La tienda (27/10/2026): los tacos ya sirven para algo.
document.getElementById("startShopBtn").addEventListener("click", () => { unlockAudio(); abrirTienda(character); });
// (11/11: el ranking ya funciona con la cuenta: ver «el ranking del sin fin».)

// ---------- Ajustes ----------
const settings = getSettings();
setSwipeThreshold(settings.swipeSensitivity);
setSfxVolume(settings.sfxVol);
setSfxMuted(settings.sfxMuted);
setVibracion(settings.vibracion !== false);
setMusicVolume(settings.musicVol);
setMusicMuted(settings.musicMuted);

const musicVolRange = document.getElementById("musicVolRange");
const sfxVolRange = document.getElementById("sfxVolRange");
const sensitivityRange = document.getElementById("sensitivityRange");
const musicMuteBtn = document.getElementById("musicMuteBtn");
const sfxMuteBtn = document.getElementById("sfxMuteBtn");

musicVolRange.value = Math.round(settings.musicVol * 100);
sfxVolRange.value = Math.round(settings.sfxVol * 100);
sensitivityRange.value = settings.swipeSensitivity;
pintarBotonesSonido();

document.getElementById("startSettingsBtn").addEventListener("click", () => {
  document.getElementById("settingsOverlay").classList.remove("hidden");
});
document.getElementById("settingsClose").addEventListener("click", () => {
  document.getElementById("settingsOverlay").classList.add("hidden");
});

// ---------- 10/11/2026: la cuenta (cuenta.js) y el boton de instalar (instalar.js) ----------
const $c = (id) => document.getElementById(id);
function pintarCuenta(u) {
  $c("cuentaBtn").innerHTML = u ? `👤 ${u.nombre.replace(/[<>&"]/g, "")}` : `👤 ${t("cuentaBoton")}`;
  $c("cuentaFuera").classList.toggle("hidden", !!u);
  $c("cuentaDentro").classList.toggle("hidden", !u);
  if (u) {
    $c("cuentaHola").textContent = t("cuentaHola").replace("{n}", u.nombre);
    $c("cuentaEstado").textContent = nubeFalla() ? t("cuentaNubeMal") : t("cuentaGuardando");
  }
  $c("cuentaNombre").placeholder = t("cuentaNombre");
  $c("cuentaClave").placeholder = t("cuentaClave");
}
alCambiarCuenta(pintarCuenta);
$c("cuentaBtn").addEventListener("click", () => { pintarCuenta(cuentaActual()); $c("cuentaError").textContent = ""; $c("cuentaOverlay").classList.remove("hidden"); });
$c("cuentaCerrar").addEventListener("click", () => $c("cuentaOverlay").classList.add("hidden"));
async function usarCuenta(fn) {
  const nombre = $c("cuentaNombre").value.trim(), clave = $c("cuentaClave").value;
  const err = $c("cuentaError");
  err.textContent = t("cuentaEspera");
  for (const b of ["cuentaEntrar", "cuentaCrear"]) $c(b).disabled = true;
  const r = await fn(nombre, clave);
  for (const b of ["cuentaEntrar", "cuentaCrear"]) $c(b).disabled = false;
  if (r.error) { err.textContent = t(r.error); return; }
  err.textContent = "";
  $c("cuentaClave").value = "";
  // Si la partida de la nube traia algo nuevo, se recarga para pintarlo todo.
  if (r.cambio) { location.reload(); return; }
  pintarCuenta(cuentaActual());
}
$c("cuentaEntrar").addEventListener("click", () => usarCuenta(entrarCuenta));
$c("cuentaCrear").addEventListener("click", () => usarCuenta(crearCuenta));
$c("cuentaClave").addEventListener("keydown", (e) => { if (e.key === "Enter") usarCuenta(entrarCuenta); });
$c("cuentaSalir").addEventListener("click", async () => { await salirCuenta(); });
// 13/11 (auditoria): antes de recargar se guarda la carrera que acaba de
// terminar (tacos, record, pase); si no, se perdia.
window.addEventListener("antesDeRecargar", () => {
  // Si se vuelve para jugar con el lider nuevo: al Sin fin si venia de ahi; si no, el nivel que toca.
  try { if (sessionStorage.getItem("tacoJugarConLider")) sessionStorage.setItem("tacoJugarConLider", gameState !== "menu" && !nivelActual && !esquiExtra ? "sinfin" : "nivel"); } catch (e) {}
  if (gameState === "gameover") cerrarCarrera();
});
arrancarCuenta(() => { if (gameState === "gameover") cerrarCarrera(); if (gameState !== "playing") location.reload(); });

alCambiarInstalar(() => {
  const m = modoInstalar();
  const b = $c("instalarBtn");
  b.classList.toggle("hidden", !m);
  b.textContent = `📲 ${m === "android" ? t("instalarAndroid") : t("instalar")}`;
});
$c("instalarBtn").addEventListener("click", async () => { if (await instalar() === "ios") $c("iosOverlay").classList.remove("hidden"); });
$c("iosCerrar").addEventListener("click", () => $c("iosOverlay").classList.add("hidden"));

musicVolRange.addEventListener("input", () => {
  const v = musicVolRange.value / 100;
  setMusicVolume(v);
  updateSettings({ musicVol: v });
});
sfxVolRange.addEventListener("input", () => {
  const v = sfxVolRange.value / 100;
  setSfxVolume(v);
  updateSettings({ sfxVol: v });
});
sensitivityRange.addEventListener("input", () => {
  const px = Number(sensitivityRange.value);
  setSwipeThreshold(px);
  updateSettings({ swipeSensitivity: px });
});
musicMuteBtn.addEventListener("click", () => {
  const s = getSettings();
  const muted = !s.musicMuted;
  setMusicMuted(muted);
  updateSettings({ musicMuted: muted });
  pintarBotonesSonido();
});
sfxMuteBtn.addEventListener("click", () => {
  const s = getSettings();
  const muted = !s.sfxMuted;
  setSfxMuted(muted);
  updateSettings({ sfxMuted: muted });
  pintarBotonesSonido();
});
document.getElementById("settingsLangEs").addEventListener("click", () => cambiarIdioma("es"));
document.getElementById("settingsLangEn").addEventListener("click", () => cambiarIdioma("en"));
marcarIdioma();

const qualityBtns = {
  low: document.getElementById("qualityLow"),
  medium: document.getElementById("qualityMedium"),
  high: document.getElementById("qualityHigh"),
};
function highlightQuality(level) {
  for (const key in qualityBtns) qualityBtns[key].classList.toggle("equippedBtn", key === level);
}
highlightQuality(settings.graphicsQuality);
for (const level in qualityBtns) {
  qualityBtns[level].addEventListener("click", () => {
    if (getSettings().graphicsQuality === level) return;
    updateSettings({ graphicsQuality: level });
    window.location.reload();
  });
}
document.getElementById("resetProgressBtn").addEventListener("click", () => {
  if (window.confirm(t("resetConfirm"))) {
    resetProgress();
    window.location.reload();
  }
});

// ---------- Selector de zona (pantalla de inicio) ----------
const zoneBtns = Array.from(document.querySelectorAll(".zoneBtn"));
function highlightZone(zone) {
  for (const btn of zoneBtns) btn.classList.toggle("equippedBtn", btn.dataset.zone === zone);
}
highlightZone(settings.selectedZone || "auto");
for (const btn of zoneBtns) {
  btn.addEventListener("click", () => {
    const zone = btn.dataset.zone;
    updateSettings({ selectedZone: zone });
    highlightZone(zone);
  });
}

applyI18n();
pintarIconos();
pintarPegatinas();
pintarBotonesSonido();
aplicarTienda(character);
requestAnimationFrame(tick);

// Para poder instalar el juego en el movil (26/10/2026): ver sw.js.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
