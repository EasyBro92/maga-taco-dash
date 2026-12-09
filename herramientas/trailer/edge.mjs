// Grabar el juego fotograma a fotograma con Edge sin ventana (04/12/2026).
//
// Edge viene con Windows: se abre en modo «headless» con su puerto de
// depuración (Chrome DevTools Protocol) y se le habla con el WebSocket de
// Node. En la página se mete un reloj de mentira (__reloj): mientras graba, el
// tiempo solo avanza cuando se le dice, así cada fotograma es justo 1/30 s de
// juego aunque sacar la foto tarde más (los temporizadores, performance.now y
// Date.now van con ese reloj; el bucle del juego se para y se avanza con
// __juego.paso). Las transiciones CSS se quitan (irían a otro ritmo).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// El reloj de mentira: se mete en la página antes que nada.
const RELOJ = `(() => {
  const N = { now: performance.now.bind(performance), dnow: Date.now, st: setTimeout.bind(window), ct: clearTimeout.bind(window),
    si: setInterval.bind(window), ci: clearInterval.bind(window) };
  const R = window.__reloj = { virtual: false, t: 0, base: 0, cola: [], id: 1e7 };
  performance.now = () => (R.virtual ? R.t : N.now());
  Date.now = () => (R.virtual ? Math.round(R.base + R.t) : N.dnow());
  window.setTimeout = (f, ms, ...a) => { if (!R.virtual) return N.st(f, ms, ...a); const id = R.id++; R.cola.push({ id, t: R.t + Math.max(0, +ms || 0), f, a }); return id; };
  window.setInterval = (f, ms, ...a) => { if (!R.virtual) return N.si(f, ms, ...a); const id = R.id++; R.cola.push({ id, t: R.t + Math.max(1, +ms || 1), f, a, cada: Math.max(1, +ms || 1) }); return id; };
  window.clearTimeout = window.clearInterval = (id) => { if (id >= 1e7) R.cola = R.cola.filter((x) => x.id !== id); else { N.ct(id); N.ci(id); } };
  R.empezar = () => {
    R.t = N.now(); R.base = N.dnow() - R.t; R.virtual = true;
    window.requestAnimationFrame = () => 0;
    const s = document.createElement("style");
    s.textContent = "*,*::before,*::after{transition-duration:0s!important;transition-delay:0s!important}";
    document.head.appendChild(s);
  };
  R.avanzar = (ms) => {
    const fin = R.t + ms;
    for (;;) {
      R.cola.sort((a, b) => a.t - b.t);
      const x = R.cola[0];
      if (!x || x.t > fin) break;
      R.t = Math.max(R.t, x.t);
      if (x.cada) x.t += x.cada; else R.cola.shift();
      try { typeof x.f === "function" ? x.f(...x.a) : 0; } catch (e) { console.error(e); }
    }
    R.t = fin;
    // Las animaciones CSS (globos, carteles, el logo) también al ritmo del
    // reloj: cada una empieza cuando se ve por primera vez.
    for (const a of document.getAnimations()) {
      if (a.__t0 === undefined) a.__t0 = R.t - (a.currentTime || 0);
      a.pause();
      a.currentTime = R.t - a.__t0;
    }
  };
})();`;

export async function abrirEdge({ ancho = 540, alto = 960, escala = 2, puerto = 9333 } = {}) {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), "edge-trailer-"));
  const edge = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${puerto}`, `--user-data-dir=${datos}`,
    `--window-size=${ancho},${alto}`, "--hide-scrollbars", "--mute-audio", "--autoplay-policy=no-user-gesture-required",
    "--ignore-gpu-blocklist", "--enable-gpu", "--use-angle=d3d11", "--no-first-run", "about:blank"], { stdio: "ignore" });
  let lista = null;
  for (let i = 0; i < 60 && !lista; i++) {
    try { lista = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json(); } catch (e) { await espera(250); }
  }
  const pagina = lista.find((x) => x.type === "page");
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = mal; });
  let id = 0;
  const pendientes = new Map(), avisos = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pendientes.has(d.id)) { const p = pendientes.get(d.id); pendientes.delete(d.id); d.error ? p.mal(new Error(JSON.stringify(d.error))) : p.ok(d.result); }
    else if (d.method === "Runtime.exceptionThrown") avisos.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  const cdp = (method, params = {}) => new Promise((ok, mal) => { const i = ++id; pendientes.set(i, { ok, mal }); ws.send(JSON.stringify({ id: i, method, params })); });
  await cdp("Runtime.enable");
  await cdp("Page.enable");
  await cdp("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: escala, mobile: true });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await cdp("Page.addScriptToEvaluateOnNewDocument", { source: RELOJ });

  // Evalúa una expresión (puede ser async) y devuelve su valor.
  async function js(expr) {
    const r = await cdp("Runtime.evaluate", { expression: `(async () => (${expr}))()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error("En la página: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
    return r.result.value;
  }
  // Mete un trozo de código antes de que cargue la página (p. ej. guardar partida).
  const antesDeCargar = (codigo) => cdp("Page.addScriptToEvaluateOnNewDocument", { source: codigo });
  async function ir(url) {
    const cargada = new Promise((ok) => { const v = ws.onmessage; ws.onmessage = (m) => { v(m); if (JSON.parse(m.data).method === "Page.loadEventFired") { ws.onmessage = v; ok(); } }; });
    await cdp("Page.navigate", { url });
    await cargada;
  }
  async function foto(salida, calidad = 92) {
    const r = await cdp("Page.captureScreenshot", { format: "jpeg", quality: calidad });
    fs.writeFileSync(salida, Buffer.from(r.data, "base64"));
  }
  async function cerrar() {
    try { await cdp("Browser.close"); } catch (e) {}
    try { ws.close(); } catch (e) {}
    await espera(500);
    try { edge.kill(); } catch (e) {}
    try { fs.rmSync(datos, { recursive: true, force: true }); } catch (e) {}
  }
  return { cdp, js, ir, foto, cerrar, antesDeCargar, avisos };
}
