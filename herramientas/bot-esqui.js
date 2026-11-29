// Cómo usarlo (29/11/2026): abrir el juego con ?prueba, pulsar «Esquí» y, en
// la consola del navegador, pegar este archivo entero. Luego:
//   window.requestAnimationFrame = () => 0;   // (el reloj lo lleva el bot)
//   botEsqui.informe(10)                       // 10 bajadas de cada jugador
// Devuelve, por jugador (normal, torpe, bueno): cuántos llegan al Capitolio,
// los tortazos (por montón, por saltar con el toque y por voltereta), lo que
// duran los vuelos, el tiempo en el aire, cuánto se acerca la bola y los
// esquís, chapas y tacos que coge. Una bajada tarda menos de un segundo.
// Bot del modo Esquí (29/11): juega como una persona y lo apunta todo.
// - Ve lo que viene con algo de antelación (vista, en segundos) y reacciona
//   tarde (reaccion); a veces se despista.
// - Sus toques duran lo que dura un toque de verdad (70-180 ms): el dedo se
//   queda puesto un poco aunque solo quiera saltar.
// - En los trampolines intenta volteretas: mantiene y suelta al ver los
//   esquís en VERDE (con su tiempo de reacción, algo adelantado por ritmo).
window.botEsqui = (() => {
  const Q = () => window.__esqui;
  const azar = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
  const gauss = () => { let u = 0, v = 0; while (!u) u = azar(); while (!v) v = azar(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const G = 16;
  // Cuánto aire le queda (con la física del juego).
  function caida(e) {
    let x = e.x, y = e.y, vx = e.vx, vy = e.vy;
    for (let k = 0; k < 600; k++) { vy -= G / 120; x += vx / 120; y += vy / 120; if (y <= Q().suelo(x)) return { t: k / 120, x }; }
    return { t: 5, x };
  }
  const envolver = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // Los esquís en VERDE: lo mismo que pinta el juego (desvío < 0,75 rad).
  // (29/11: la regla nueva del juego, con la ayuda al aterrizar)
  function verde(e) { const c = caida(e), dd = envolver(Math.atan(Q().pendiente(c.x)) - e.ang), dv = Math.abs(dd); return dv < 0.75 || (dd < 1.2 && dd > -1.5 && c.t > dv / 7 + 0.05); }
  function bajar(P, maxSeg = 160) {
    const q = Q();
    q.sinDibujar(true);
    q.empezar();
    const r = { metros: 0, seg: 0, fin: "", choques: { obst: 0, saltoCorto: 0, vuelta: 0, otro: 0 }, saltos: 0, saltosMal: 0, tramp: 0, vueltasIntento: 0, vueltasBien: 0,
      vueltas: 0, tacos: 0, vuelos: [], saltosAire: [], aireSeg: 0, velMedia: 0, bolaCerca: 0, sinNada: [], eventos: [], giroToque: [] };
    let paso = 0, ant = q.estado(), prog = [], planSalto = null, visto = new Set(), enAire = false, intento = false, quiereSeguir = false, verdeDesde = null;
    let ultimoEvento = 0, velSum = 0, pulsadoDesde = null, motivoAire = "";
    const NIV = q.nivel();
    const accion = (t, on) => prog.push({ t, on });
    const cada = () => {
      const t = paso / 120; paso++;
      // lo programado
      prog.sort((a, b) => a.t - b.t);
      while (prog.length && prog[0].t <= t) { const a = prog.shift(); q.dedo(a.on); pulsadoDesde = a.on ? t : null; }
      if (paso % 30 === 0) q.dibujar(1 / 30);
      const e = q.estado();
      velSum += e.s;
      if (!e.suelo) r.aireSeg += 1 / 120;
      if (e.hueco < 12) r.bolaCerca += 1 / 120;
      // ¿se ha dado un tortazo?
      if (e.choques > ant.choques) {
        if (!ant.suelo) {
          if (intento) r.choques.vuelta++;
          else { r.choques.saltoCorto++; r.giroToque.push(+ant.giro.toFixed(2)); }
        } else r.choques.obst++;
        planSalto = null; intento = false; quiereSeguir = false;
      }
      // despegues y aterrizajes
      if (ant.suelo && !e.suelo) {
        enAire = true; intento = false; verdeDesde = null; r._t0 = t;
        if (e.trampolin) { r.tramp++; motivoAire = "tramp"; ultimoEvento = t; }
        else motivoAire = "salto";
        // en el trampolín: ¿intenta voltereta?
        if (e.trampolin && azar() < P.ganas) {
          intento = true; quiereSeguir = true; r.vueltasIntento++;
          accion(t + P.reaccion * 0.7 + Math.abs(gauss()) * 0.05, true);
        }
      }
      if (!ant.suelo && e.suelo) {
        enAire = false;
        (motivoAire === "tramp" ? r.vuelos : r.saltosAire).push(+(t - r._t0).toFixed(2));
        if (e.choques === ant.choques && intento && e.vueltas > ant.vueltas) r.vueltasBien++;
        if (motivoAire === "salto" && e.choques > ant.choques) r.saltosMal++;
        intento = false;
        if (pulsadoDesde !== null) accion(t, false);
      }
      // en el aire, dando vueltas: suelta al ver VERDE (si no hay aire para otra)
      if (!e.suelo && intento && pulsadoDesde !== null) {
        const v = verde(e);
        if (v && verdeDesde === null && e.giro > 4) {
          verdeDesde = t;
          const queda = caida(e).t;
          // ¿otra vuelta? (una vuelta son ~0,73 s a 8,6 rad/s)
          const otra = queda > 0.95 && e.giro < 2 * Math.PI * (P.vueltasMax - 0.5);
          if (!otra) accion(t + P.reaccion * P.anticipa + gauss() * 0.04, false);
        }
        if (!v && verdeDesde !== null) verdeDesde = null;
      }
      // en el suelo: lo que viene (montones, rocas, trineos)
      if (e.suelo && e.tumbo <= 0 && !planSalto) {
        const ob = q.montones().filter((o) => !o.tocado && o.x > e.x + 0.5).sort((a, b) => a.x - b.x)[0];
        if (ob && !visto.has(ob)) {
          const tLlega = (ob.x - e.x) / Math.max(5, e.s * Math.cos(e.ang));
          if (tLlega < P.vista) {
            visto.add(ob);
            if (r.eventos.length < 400) r.eventos.push(+(t - ultimoEvento).toFixed(2));
            ultimoEvento = t;
            const despiste = azar() < P.despiste ? 0.35 : 0;
            const ideal = t + tLlega - P.antes;                     // lo que le parece bien
            const tSalta = Math.max(t + P.reaccion + despiste, ideal + gauss() * P.error);
            const dura = P.toque[0] + azar() * (P.toque[1] - P.toque[0]);
            planSalto = { t: tSalta, ob };
            accion(tSalta, true); accion(tSalta + dura, false);
            r.saltos++;
          }
        }
      }
      if (planSalto && t > planSalto.t + 0.4) planSalto = null;
      ant = e;
    };
    let e = q.estado();
    while (e.fase === "juego" && e.t < maxSeg) e = q.avanzar(1, cada);
    // (lo que quede de la llegada o de la pillada)
    for (let k = 0; k < 8 && (e.fase === "meta" || e.fase === "pillado"); k++) e = q.avanzar(1, cada);
    r.metros = Math.round(e.x); r.seg = Math.round(ant.t); r.fin = e.fase === "fin" ? (e.x >= (NIV ? NIV.largo : 1e9) ? "meta" : "pillado") : e.fase;
    r.vueltas = e.vueltas; r.tacos = e.tacos; r.objs = e.objs; r.chps = e.chps; r.velMedia = +(velSum / paso).toFixed(1);
    r.aireSeg = Math.round(r.aireSeg); r.bolaCerca = Math.round(r.bolaCerca);
    r.premios = q.tacos().filter((x) => x.premio && x.cogido).length;
    q.dedo(false);
    return r;
  }
  // Perfiles de jugador.
  const PERFILES = {
    normal: { vista: 1.1, reaccion: 0.28, error: 0.09, antes: 0.3, despiste: 0.05, toque: [0.07, 0.18], ganas: 0.85, vueltasMax: 2, anticipa: 0.6 },
    torpe: { vista: 0.9, reaccion: 0.4, error: 0.14, antes: 0.3, despiste: 0.12, toque: [0.09, 0.25], ganas: 0.6, vueltasMax: 1, anticipa: 0.8 },
    bueno: { vista: 1.4, reaccion: 0.2, error: 0.05, antes: 0.3, despiste: 0.02, toque: [0.05, 0.12], ganas: 1, vueltasMax: 3, anticipa: 0.4 },
  };
  // Resumen de n bajadas por perfil.
  function informe(n = 6) {
    const out = {};
    for (const [nom, P] of Object.entries(PERFILES)) {
      const rs = [];
      for (let i = 0; i < n; i++) rs.push(bajar(P));
      const m = (f) => +(rs.reduce((s, r) => s + f(r), 0) / rs.length).toFixed(2);
      const med = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : null; };
      const vu = rs.flatMap((r) => r.vuelos), sa = rs.flatMap((r) => r.saltosAire), ev = rs.flatMap((r) => r.eventos);
      out[nom] = { meta: rs.filter((r) => r.fin === "meta").length + "/" + n, metros: rs.map((r) => r.metros).join(","), seg: m((r) => r.seg),
        obst: m((r) => r.choques.obst), saltoCorto: m((r) => r.choques.saltoCorto), vuelta: m((r) => r.choques.vuelta), saltos: m((r) => r.saltos), tramp: m((r) => r.tramp),
        vueltasBien: m((r) => r.vueltasBien) + "/" + m((r) => r.vueltasIntento), vueltas: m((r) => r.vueltas), aire: m((r) => r.aireSeg / Math.max(1, r.seg)), vel: m((r) => r.velMedia),
        bolaCerca: m((r) => r.bolaCerca), tacos: m((r) => r.tacos), esquis: m((r) => r.objs), chapas: m((r) => r.chps), vueloTramp: med(vu), vueloMax: vu.length ? Math.max(...vu) : null, saltoAire: med(sa), huecoObst: med(ev) };
    }
    return out;
  }
  return { bajar, PERFILES, informe };
})();
