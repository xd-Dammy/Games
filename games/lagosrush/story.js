// ===================== story.js — the animated "plays" that run before a character's run =====================
// A play is DATA: a camera path, some props, actors that walk along paths, speech bubbles and sounds.
//   cam:    [[t, camX, camY, camZ], ...]            the camera glides between these (it always ends in the normal chase view)
//   props:  [{ k:'building', x, z, ... }, ...]      things that stand still (see PROPS below)
//   actors: { id: { look:'yahooA' | you:true, track:[[t, x, z, anim], ...] } }
//           anim: hide · idle · walk · run · sit · shock · phone · jump        add '-f' to face the camera: idle-f · wave-f · shock-f · radio-f · run-f
//   veh:    [{ k:'van'|'lastma'|'army'|'danfo'|'sbus'|'car', track:[[t, x, z, lightsOn], ...] }]
//   says:   [[t0, t1, 'actorId' | '@x,z', 'text'], ...]       speech bubbles          fx: [[t,'siren']]   fxLoop: [[t0,t1,'siren',0.45]]
// RULE: every play ends with the runner at x=0, z=0, running. A chase play also ends with the runner he chases at x=0, z=28.
const sE = u => u * u * (3 - 2 * u);
const sSeg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const sLerp = (a, b, u) => a + (b - a) * u;
let scene = null, sceneT = 0, sceneDone = null;
const say = (x, y, z, text) => LATE.push(() => bubbleNow(x, y, z, text));

// ---------------------------------------------------------------- props
const PROPS = {
  // a shop / café / hospital: walls, glass front with glowing windows, a door, people at laptops (heads), and a sign sticking out over the pavement
  building(p, t) {
    const sg = V.camX < p.x ? 1 : -1, plane = p.x - sg * p.w / 2;
    box(g, p.x, 0, p.z, p.w, p.h, p.d, p.col);
    sideBand(g, plane, 0.25, 2.7, p.z + 0.5, p.z + p.d - 0.5, p.glow ? [255, 232, 160] : [96, 128, 160]);
    for (const [zo, tg] of p.heads || []) if (t < tg) {                                          // silhouettes at laptops
      sideBand(g, plane, 0.95, 1.5, p.z + zo - 0.15, p.z + zo + 0.7, [52, 58, 98]); sideBand(g, plane, 1.5, 1.98, p.z + zo, p.z + zo + 0.5, [34, 30, 44]); sideBand(g, plane, 1.0, 1.25, p.z + zo + 0.72, p.z + zo + 1.3, [120, 200, 255]);
    }
    sideBand(g, plane, 0, 2.4, p.z + p.door, p.z + p.door + 1.4, p.open && p.open(t) ? [255, 214, 130] : [70, 48, 34]);
    for (let f = 1; f < Math.floor(p.h / 3.2); f++) for (let b = 0; b < 3; b++) sideBand(g, plane, 3.4 * f + 0.4, 3.4 * f + 1.9, p.z + 1 + b * (p.d / 3), p.z + 2.4 + b * (p.d / 3), (b + f) % 2 ? [255, 214, 130] : [70, 90, 120]);
    if (p.sign) { const r = box(g, plane - sg * 1.5, Math.min(3.0, p.h - 0.9), p.z + p.door - 0.5, 3.0, 0.95, 0.3, p.signCol || [200, 40, 60]); if (r) textOnRect(g, r, p.sign, 0.5, 0.5, 0.36, [255, 255, 255]); }
    if (p.cross) { const r = box(g, plane - sg * 1.2, p.h - 1.6, p.z + p.d / 2 - 1, 2.4, 2.4, 0.2, [250, 250, 250]); if (r) { onRect(g, r, 0.4, 0.1, 0.6, 0.9, [220, 40, 50]); onRect(g, r, 0.1, 0.4, 0.9, 0.6, [220, 40, 50]); } }
    for (const [bx, bz, bc] of p.balloons || []) { box(g, p.x + bx, p.h, p.z + bz, 0.7, 0.8, 0.7, bc); box(g, p.x + bx, p.h - 1.6, p.z + bz + 0.3, 0.04, 1.6, 0.04, [200, 200, 200]); }
  },
  tv(p, t) {                                                                                       // a viewing centre: a TV showing football
    box(g, p.x, 0, p.z, 3.4, 2.6, 2.4, [170, 90, 50]); box(g, p.x, 2.6, p.z - 0.2, 3.8, 0.2, 2.9, [220, 60, 40]);
    const r = box(g, p.x, 0.9, p.z - 0.05, 2.5, 1.4, 0.3, [20, 20, 24]);
    if (r) { onRect(g, r, 0.05, 0.08, 0.95, 0.92, [40, 150, 70]); onRect(g, r, 0.48, 0.08, 0.52, 0.92, [235, 235, 235]); onRect(g, r, 0.7, 0.12, 0.9, 0.3, [20, 20, 24]); textOnRect(g, r, 'LIVE ⚽', 0.3, 0.2, 0.18, [255, 255, 255]); }
    const s = box(g, p.x, 2.9, p.z - 0.3, 3.0, 0.7, 0.2, [28, 130, 70]); if (s) textOnRect(g, s, 'SUPER EAGLES LIVE', 0.5, 0.5, 0.4, [255, 255, 255]);
  },
  gate(p, t) {                                                                                     // NYSC camp gate
    box(g, p.x - 2.6, 0, p.z, 0.9, 4.6, 0.9, [235, 235, 230]); box(g, p.x + 2.6, 0, p.z, 0.9, 4.6, 0.9, [235, 235, 230]);
    const b = box(g, p.x, 4.0, p.z, 6.1, 1.4, 0.5, [40, 140, 70]); if (b) { textOnRect(g, b, 'NYSC ORIENTATION CAMP', 0.5, 0.5, 0.2, [255, 255, 255]); }
    const l = box(g, p.x - 1.4, 0, p.z, 1.4, 2.4, 0.2, [60, 60, 70]); if (l) onRect(g, l, 0.1, 0.1, 0.9, 0.9, [90, 90, 100]); box(g, p.x + 1.4, 0, p.z, 1.4, 2.4, 0.2, [60, 60, 70]);
  },
  checkpoint(p, t) {                                                                               // army checkpoint: sandbags, a red-white pole, a flag
    for (let k = 0; k < 4; k++) for (let lv = 0; lv < 2; lv++) { box(g, p.x - 3.6 + k * 0.95, lv * 0.45, p.z, 0.95, 0.45, 0.7, [150, 132, 96]); box(g, p.x + 3.0 + k * 0.95, lv * 0.45, p.z + 0.2, 0.95, 0.45, 0.7, [150, 132, 96]); }
    const pole = box(g, p.x + 0.2, 1.0, p.z, 6.4, 0.16, 0.16, [235, 235, 235]); if (pole) for (let k = 0; k < 8; k += 2) onRect(g, pole, k / 8, 0, (k + 1) / 8, 1, [210, 40, 40]);
    box(g, p.x - 3.4, 0, p.z, 0.14, 3.6, 0.14, [90, 90, 96]); box(g, p.x - 3.4, 2.6, p.z, 1.2, 0.8, 0.06, [40, 140, 70]);
  },
  stall(p, t) {                                                                                    // market stall with an umbrella and goods
    box(g, p.x, 0, p.z, 1.9, 0.9, 1.0, [150, 100, 60]); box(g, p.x - 0.5, 0.9, p.z + 0.1, 0.4, 0.3, 0.4, [240, 120, 40]); box(g, p.x + 0.1, 0.9, p.z + 0.1, 0.4, 0.35, 0.4, [90, 170, 90]); box(g, p.x + 0.55, 0.9, p.z + 0.1, 0.3, 0.25, 0.4, [240, 200, 60]);
    box(g, p.x - 0.85, 0, p.z + 0.05, 0.07, 2.2, 0.07, [90, 90, 96]); box(g, p.x + 0.85, 0, p.z + 0.05, 0.07, 2.2, 0.07, [90, 90, 96]); box(g, p.x, 2.15, p.z - 0.4, 2.4, 0.16, 2.2, p.col || [230, 80, 60]);
  },
  sign(p, t) { box(g, p.x, 0, p.z, 0.14, 3.0, 0.14, [90, 90, 96]); const r = box(g, p.x, 2.2, p.z - 0.1, 2.6, 0.8, 0.12, p.col || [30, 92, 175]); if (r) textOnRect(g, r, p.text, 0.5, 0.5, 0.4, [255, 255, 255]); },
  tower(p, t) { box(g, p.x, 0, p.z, p.w, p.h, p.d, [150, 170, 200]); const sg = V.camX < p.x ? 1 : -1, plane = p.x - sg * p.w / 2; for (let f = 0; f < p.h / 3; f++) sideBand(g, plane, f * 3 + 0.4, f * 3 + 2.6, p.z + 0.5, p.z + p.d - 0.5, f % 3 === 0 ? [255, 232, 160] : [96, 128, 170]); sideBand(g, plane, 0, 2.8, p.z + 3, p.z + 5.2, [255, 232, 160]); if (p.sign) { const r = box(g, plane - sg * 1.5, 3.6, p.z + 2.6, 3.6, 0.95, 0.3, [20, 60, 120]); if (r) textOnRect(g, r, p.sign, 0.5, 0.5, 0.34, [255, 255, 255]); } },
};
// ---------------------------------------------------------------- vehicles
const VEH = {
  van: (v, t, on) => policeVan(v.x, v.z, t, on),
  lastma: (v, t, on) => policeVan(v.x, v.z, t, on, { body: [240, 150, 40], stripe: [40, 40, 52], text: 'LASTMA' }),
  army: (v, t, on) => policeVan(v.x, v.z, t, on, { body: [88, 108, 70], stripe: [60, 80, 50], text: 'ARMY' }),
  danfo: (v, t) => drawDanfo({ x: v.x, z: v.z, w: 2.0, d: 5.2, h: 2.8, seed: 0.5, slogan: 'LAST BUS', vz: 6 }),
  sbus: (v, t) => drawSideways({ x: v.x, z: v.z, w: 5.2, d: 2.0, turn: 1, type: 'danfo', seed: 0.4, slogan: 'OJOTA' }),
  car: (v, t) => {                                                                               // a broken-down black car, smoking
    box(g, v.x, 0.25, v.z, 2.0, 1.1, 4.4, [28, 28, 34]); const r = box(g, v.x, 0.25, v.z, 2.0, 1.1, 0.2, [28, 28, 34]); box(g, v.x, 1.3, v.z + 1.0, 1.7, 0.55, 2.4, [40, 44, 52]);
    if (r) { onRect(g, r, 0.06, 0.62, 0.22, 0.8, [225, 40, 40]); onRect(g, r, 0.78, 0.62, 0.94, 0.8, [225, 40, 40]); onRect(g, r, 0.38, 0.7, 0.62, 0.84, [245, 245, 240]); }
    for (let k = 0; k < 5; k++) { const u = frac(t * 0.5 + k / 5), dz = v.z + 3.6 - V.camZ; if (dz < V.near) continue; g.fillStyle = `rgba(200,200,205,${0.5 * (1 - u)})`; g.beginPath(); g.arc(SX(v.x + Math.sin(k * 2 + t) * 0.4, dz), SY(1.6 + u * 2.4, dz), V.F / dz * (0.3 + u * 0.7), 0, 7); g.fill(); }
  },
};

// ---------------------------------------------------------------- the engine
const lookOf = a => a.you ? OUTFITS[outfit] : LOOKS[a.look];
function trackAt(tr, t) {
  if (t <= tr[0][0]) return { x: tr[0][1], z: tr[0][2], a: tr[0][3], u: 0 };
  for (let i = 0; i < tr.length - 1; i++) if (t < tr[i + 1][0]) { const u = (t - tr[i][0]) / (tr[i + 1][0] - tr[i][0]); return { x: sLerp(tr[i][1], tr[i + 1][1], u), z: sLerp(tr[i][2], tr[i + 1][2], u), a: tr[i][3], u }; }
  const l = tr[tr.length - 1]; return { x: l[1], z: l[2], a: l[3], u: 1 };
}
function camAt(keys, t) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 0; i < keys.length - 1; i++) if (t < keys[i + 1][0]) { const u = sE((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])); return [sLerp(keys[i][1], keys[i + 1][1], u), sLerp(keys[i][2], keys[i + 1][2], u), sLerp(keys[i][3], keys[i + 1][3], u)]; }
  return keys[keys.length - 1].slice(1);
}
const POSE = { idle: 'idle', walk: 'idle', run: 'run', wave: 'wave', shock: 'shock', radio: 'radio', phone: 'radio', point: 'point', sit: 'idle' };
function makePlay(def) {
  const cams = def.cam.slice(); cams.push([def.dur, 0, 4.6, -7.4]);
  return {
    dur: def.dur,
    init() { this.st = {}; this.fxDone = {}; for (const id in def.actors) this.st[id] = { run: 0, x: 0, z: 0, a: 'hide' }; sceneLook = 0; },
    update(t, dt) {
      for (const id in def.actors) { const a = def.actors[id], s = this.st[id], q = trackAt(a.track, t), base = q.a.replace('-f', ''); s.x = q.x; s.z = q.z; s.a = q.a; s.u = q.u; s.run += dt * (base === 'run' ? 6.5 : base === 'walk' ? 3.4 : 0); }
      const me = Object.keys(def.actors).find(k => def.actors[k].you), m = this.st[me];
      P.x = m.x; P.z = Math.min(0, m.z); P.lane = 1; P.y = 0; P.vy = 0; P.slide = 0; P.duck = 0; P.run = m.run;
      const c = camAt(cams, t); V.camX = c[0]; V.camY = c[1]; V.camZ = c[2];
      for (const f of def.fx || []) if (t >= f[0] && !this.fxDone[f[0] + f[1]]) { this.fxDone[f[0] + f[1]] = 1; sfx[f[1]] && sfx[f[1]](); }
      for (const f of def.fxLoop || []) if (t >= f[0] && t <= f[1]) { const k = Math.floor((t - f[0]) / f[3]), key = f[0] + f[2] + k; if (!this.fxDone[key]) { this.fxDone[key] = 1; sfx[f[2]] && sfx[f[2]](); } }
    },
    items(t, items) {
      for (const p of def.props || []) items.push({ z: p.z + (p.d || 2) / 2, fn: () => PROPS[p.k](p, t) });
      for (const v of def.veh || []) { const q = trackAt(v.track, t); items.push({ z: q.z + 3, fn: () => { if (q.z + 6 > V.camZ + V.near) VEH[v.k]({ x: q.x, z: q.z }, t, v.track[0][3] !== undefined ? t > 0 : false); } }); }
      for (const id in def.actors) {
        const a = def.actors[id], s = this.st[id], front = s.a.endsWith('-f'), base = s.a.replace('-f', ''); if (base === 'hide') continue;
        const L = lookOf(a), px = s.x, pz = s.z; if (pz + 1 < V.camZ + V.near) continue;
        items.push({ z: pz, fn: () => {
          if (front) { withShift(px, pz, () => drawFrontFigure(L, t + (a.seed || 0), POSE[base] || 'idle')); return; }
          if (a.you && (base === 'run' || base === 'walk' || base === 'idle')) { drawPlayer(); return; }
          const ex = { run: base === 'run' || base === 'walk' ? s.run : null, crouch: base === 'sit', armsUp: base === 'shock', phone: base === 'phone', y: base === 'jump' ? 0.9 * Math.sin(Math.PI * s.u) : 0 };
          figure(px, 0, pz, backSpec(L, ex.run, ex));
        } });
      }
    },
    bubbles(t) {
      for (const [t0, t1, who, text] of def.says || []) {
        if (t < t0 || t > t1) continue; let x, z, y = 2.8;
        if (who[0] === '@') { [x, z] = who.slice(1).split(',').map(Number); y = 2.4; }
        else { const s = this.st[who]; if (!s || s.a === 'hide') continue; x = s.x; z = s.z; }
        say(x, y, z, text);
      }
    },
  };
}

// ---------------------------------------------------------------- THE PLAYS (one per character)
const CAFE = (extra) => Object.assign({ k: 'building', x: 9, z: -16, w: 7, h: 3.8, d: 12, col: [214, 120, 150], glow: true, door: 5.2, sign: 'EKO CYBER CAFE', signCol: [30, 90, 170] }, extra);
const PLAYS = {
  // ---- Slim Jay: Yahoo Boys at work in a café. A siren. One goes to check, tells the rest, and they all scatter ----
  slimjay: { dur: 9.4,
    cam: [[0, 3.2, 3.4, -27], [5.0, 3.2, 3.4, -22], [7.2, 1.2, 4.0, -13]],
    props: [CAFE({ heads: [[0.4, 6.0], [1.9, 5.4], [3.3, 5.2], [4.7, 5.6]] }), { k: 'sign', x: 6.6, z: -3, text: 'ALLEN AVENUE' }],
    actors: {
      b1: { look: 'yahooA', track: [[0, 5.2, -10.8, 'hide'], [2.5, 5.2, -10.8, 'idle-f'], [3.6, 5.2, -10.8, 'idle-f'], [3.7, 5.2, -10.8, 'shock-f'], [4.7, 5.2, -10.8, 'shock-f'], [4.9, 5.2, -10.8, 'hide'], [5.3, 5.2, -10.8, 'run'], [7.4, 4.2, 6, 'run'], [9.4, 2.5, 26, 'run']] },
      b2: { look: 'yahooB', track: [[0, 5.2, -10.8, 'hide'], [5.2, 5.2, -10.8, 'run'], [7.0, -2.0, -3, 'run'], [9.4, -6.5, 16, 'run']] },
      b3: { look: 'yahooC', track: [[0, 5.2, -10.8, 'hide'], [5.4, 5.2, -10.8, 'run'], [7.4, 11, -2, 'run'], [9.4, 17, 10, 'run']] },
      me: { you: true, track: [[0, 5.2, -10.8, 'hide'], [6.0, 5.2, -10.8, 'run'], [7.6, 3.2, -6.5, 'run'], [9.4, 0, 0, 'run']] },
    },
    veh: [{ k: 'van', track: [[0, 1.8, -140, 0], [4.8, 1.8, -75, 1], [8.8, 1.8, -23, 1]] }],
    says: [[0.3, 2.0, '@6.2,-15.6', 'Another one don enter! 💸'], [1.2, 2.4, '@6.2,-12.4', 'This one na big fish 🐟'], [2.6, 3.6, 'b1', 'Wait… na siren be that? 🚨'], [3.8, 4.9, 'b1', 'POLICE!!! Everybody run!'],
      [5.4, 6.2, 'b2', 'Oya oya oya!'], [5.6, 6.4, 'b3', 'Leave the laptops!'], [6.4, 7.6, 'me', 'Not today, officer! 😅'], [8.0, 9.2, '@1.8,-24', 'STOP RIGHT THERE!']],
    fxLoop: [[2.0, 9.4, 'siren', 0.45]], fx: [[3.8, 'whistle']] },

  // ---- Officer Bala: a radio tip-off, then the Yahoo Boys burst out of the café and scatter ----
  bala: { dur: 11,
    cam: [[0, -2.0, 3.4, -43], [3.2, -2.0, 3.6, -40], [6.0, 1.5, 4.2, -22], [8.2, 1.5, 4.4, -12]],
    props: [CAFE({ z: 14, heads: [[0.4, 8.0], [1.9, 7.6], [3.3, 8.2]] })],
    actors: {
      me: { you: true, track: [[0, -6.2, -29.5, 'radio-f'], [3.2, -6.2, -29.5, 'radio-f'], [3.4, -6.2, -29.5, 'idle'], [4.0, -5, -27, 'run'], [7.0, -1.5, -14, 'run'], [9.0, 0, -5, 'run'], [11, 0, 0, 'run']] },
      p1: { look: 'police', track: [[0, -3.8, -27.5, 'idle-f'], [3.6, -3.8, -27.5, 'idle-f'], [3.8, -3.8, -27.5, 'idle'], [4.4, -3, -27, 'run'], [8.4, 3.5, 14, 'run'], [10.6, 4.4, 38, 'run']] },
      p2: { look: 'police', track: [[0, -3.2, -30.5, 'idle-f'], [3.6, -3.2, -30.5, 'idle-f'], [3.8, -3.2, -30.5, 'idle'], [4.4, -4.5, -29, 'run'], [8.6, -2, 14, 'run'], [10.6, -6, 38, 'run']] },
      b1: { look: 'yahooB', track: [[0, 5.2, 19.2, 'hide'], [8.0, 5.2, 19.2, 'run'], [10.0, 5.2, 42, 'run']] },
      b2: { look: 'yahooC', track: [[0, 5.2, 19.2, 'hide'], [8.2, 5.2, 19.2, 'run'], [10.2, 12, 34, 'run']] },
      sus: { look: 'yahooA', track: [[0, 5.2, 19.2, 'hide'], [8.8, 5.2, 19.2, 'run'], [11, 0, 28, 'run']] },
    },
    veh: [{ k: 'van', track: [[0, -5.4, -26, 1]] }],
    says: [[0.4, 3.0, 'me', '📻 Yahoo Boys at the cyber café!'], [3.2, 4.4, 'me', 'Copy that. Moving!'], [4.4, 5.6, 'p1', 'Sirens on! Go go go!'], [8.2, 9.0, 'b1', 'Police!! Run!'], [8.9, 10.2, 'sus', 'Ah! I dey go!'], [9.4, 10.8, 'me', 'STOP! POLICE!']],
    fx: [[0.5, 'whistle'], [4.0, 'siren']], fxLoop: [[4.0, 11, 'siren', 0.45]] },

  // ---- Sgt. Amina: a checkpoint. The gang boss vaults the barrier and the army takes off after him ----
  amina: { dur: 10.2,
    cam: [[0, -3, 3.4, -27], [4.5, -1, 3.8, -25], [6.4, 0.6, 4.4, -16]],
    props: [{ k: 'checkpoint', x: 0, z: -14 }],
    actors: {
      me: { you: true, track: [[0, -5.4, -14.5, 'radio-f'], [2.6, -5.4, -14.5, 'radio-f'], [2.8, -5.4, -14.5, 'idle'], [4.8, -5.2, -14.5, 'idle'], [5.4, -3.6, -14, 'run'], [6.4, -1.5, -10, 'run'], [8.4, 0, -4, 'run'], [10.2, 0, 0, 'run']] },
      s1: { look: 'army', track: [[0, -3.9, -14.3, 'idle'], [10.2, -3.9, -14.3, 'idle']] },
      s2: { look: 'army', track: [[0, 3.2, -14.4, 'idle'], [10.2, 3.2, -14.4, 'idle']] },
      sus: { look: 'kidnapper', track: [[0, 1.5, -60, 'hide'], [2.0, 1.2, -52, 'run'], [4.6, 1.2, -19, 'run'], [5.2, 1.0, -14.4, 'jump'], [5.8, 0.6, -11.5, 'run'], [10.2, 0, 28, 'run']] },
    },
    veh: [{ k: 'army', track: [[0, -8.2, -22, 0]] }],
    says: [[0.4, 2.7, 'me', '📻 The gang boss is on foot!'], [3.0, 4.6, 'me', 'Everyone, stay sharp!'], [4.8, 5.8, 's2', 'HALT!!'], [5.2, 6.2, 's1', 'He jumped the barrier!'], [6.0, 7.2, 'me', 'After him!!'], [7.2, 8.4, 'sus', 'Leave me alone!']],
    fx: [[0.5, 'whistle'], [5.0, 'whistle']] },

  // ---- Tunde: a danfo driver's takings are snatched at the bus park ----
  tunde: { dur: 10.2,
    cam: [[0, -1.5, 3.2, -30], [4.0, -1.5, 3.5, -29], [6.2, 0.4, 4.2, -17]],
    props: [{ k: 'sign', x: -2.4, z: -8, text: 'OJOTA BUS PARK', col: [200, 120, 20] }],
    actors: {
      me: { you: true, track: [[0, -6.8, -23, 'wave-f'], [3.5, -6.8, -23, 'wave-f'], [3.7, -6.8, -23, 'shock-f'], [4.7, -6.8, -23, 'shock-f'], [4.9, -6.2, -23, 'run'], [7.0, -3, -14, 'run'], [9.0, 0, -5, 'run'], [10.2, 0, 0, 'run']] },
      cond: { look: 'conductor', track: [[0, -5.2, -15, 'idle-f'], [3.6, -5.2, -15, 'idle-f'], [3.8, -5.2, -15, 'shock-f'], [6.0, -5.2, -15, 'shock-f']] },
      p1: { look: 'trader', track: [[0, -3.6, -18, 'idle-f'], [10.2, -3.6, -18, 'idle-f']] },
      p2: { look: 'trader2', track: [[0, -2.8, -17, 'idle'], [10.2, -2.8, -17, 'idle']] },
      thief: { look: 'thief', track: [[0, 5, -45, 'run'], [3.5, -3.6, -15.5, 'run'], [10.2, 0, 28, 'run']] },
    },
    veh: [{ k: 'sbus', track: [[0, -9.5, -17, 0]] }],
    says: [[0.3, 3.4, 'me', 'Ojota! Ojota! Enter, enter!'], [1.0, 3.0, 'cond', 'Na 200 naira o!'], [3.8, 5.2, 'cond', 'OLE!! My oga\'s money!'], [3.8, 5.4, 'me', 'Thief!! Come back!'], [6.2, 7.6, 'thief', 'Catch me if you can! 😆']],
    fx: [[3.7, 'horn']] },

  // ---- Nurse Ada: blood for an emergency operation is snatched outside the hospital ----
  ada: { dur: 10.2,
    cam: [[0, 3.2, 3.2, -28], [4.0, 2.2, 3.4, -27], [6.2, 0.8, 4.2, -17]],
    props: [{ k: 'building', x: 9, z: -16, w: 7, h: 6.4, d: 12, col: [236, 238, 242], glow: false, door: 5.2, sign: 'GENERAL HOSPITAL', signCol: [30, 140, 90], cross: true, open: () => true }],
    actors: {
      me: { you: true, track: [[0, 5.2, -10.8, 'hide'], [0.6, 5.2, -10.8, 'walk'], [3.4, 2.8, -10.4, 'walk'], [3.9, 2.6, -10.4, 'shock'], [4.6, 2.6, -10.4, 'shock'], [4.9, 2.4, -10.4, 'run'], [7.2, 1, -7, 'run'], [9, 0, -3, 'run'], [10.2, 0, 0, 'run']] },
      doc: { look: 'doctor', track: [[0, 5.0, -11.2, 'idle-f'], [3.0, 5.0, -11.2, 'idle-f'], [3.2, 5.0, -11.2, 'hide']] },
      thief: { look: 'thief', track: [[0, 3.2, -50, 'run'], [4.2, 2.9, -10.6, 'run'], [10.2, 0, 28, 'run']] },
    },
    says: [[0.4, 2.4, 'doc', 'Ada! Blood for theatre 3. Hurry!'], [1.2, 3.2, 'me', 'On my way, doctor!'], [4.0, 5.2, 'me', 'Hey!! That is for a patient!'], [4.4, 6.0, 'thief', 'Too late! 😈']],
    fx: [[4.0, 'crash']] },

  // ---- Kazeem: LASTMA arrives at the market. Stalls scatter and Kazeem grabs his goods and runs ----
  kazeem: { dur: 9.6,
    cam: [[0, -0.4, 3.3, -26], [4.2, -0.4, 3.6, -25], [6.0, 0.4, 4.3, -17]],
    props: [{ k: 'stall', x: -5.6, z: -13, col: [230, 80, 60] }, { k: 'stall', x: 5.6, z: -15, col: [60, 140, 220] }, { k: 'stall', x: -5.8, z: -8, col: [250, 190, 40] }, { k: 'stall', x: 5.8, z: -10, col: [90, 180, 90] }],
    actors: {
      me: { you: true, track: [[0, -4.8, -13, 'wave-f'], [4.6, -4.8, -13, 'wave-f'], [4.8, -4.8, -13, 'shock-f'], [5.8, -4.8, -13, 'shock-f'], [6.0, -4.6, -13, 'run'], [7.6, -2.5, -7, 'run'], [9.6, 0, 0, 'run']] },
      t1: { look: 'trader', track: [[0, -5.6, -14.4, 'idle-f'], [4.8, -5.6, -14.4, 'idle-f'], [5.0, -5.6, -14.4, 'run'], [7.4, -9, -2, 'run']] },
      t2: { look: 'trader2', track: [[0, 5.6, -16.4, 'idle-f'], [4.8, 5.6, -16.4, 'idle-f'], [5.0, 5.6, -16.4, 'run'], [7.4, 10, -4, 'run']] },
      o1: { look: 'lastma', track: [[0, 1.5, -60, 'hide'], [4.8, 1.8, -34, 'run'], [6.6, -2.4, -20, 'run'], [9.6, 0, -14, 'run']] },
      o2: { look: 'lastma', track: [[0, 1.5, -60, 'hide'], [4.9, 0.4, -33, 'run'], [6.8, 2.4, -21, 'run'], [9.6, 1.8, -16, 'run']] },
    },
    veh: [{ k: 'lastma', track: [[0, 1.4, -120, 0], [3.0, 1.4, -70, 1], [4.8, 1.4, -34, 1], [9.6, 1.4, -34, 1]] }],
    says: [[0.3, 3.8, 'me', 'Pure water! Cold cold pure water! 💧'], [1.0, 3.4, 't1', 'Madam, buy ya!'], [4.9, 6.2, 'o1', 'Clear the road!! LASTMA!'], [5.0, 6.4, 't1', 'Wahala don come!'], [5.9, 7.1, 'me', 'Not my goods! 😰']],
    fxLoop: [[2.6, 9.6, 'siren', 0.45]] },

  // ---- Naija: match day at the viewing centre ----
  naija: { dur: 8.2,
    cam: [[0, -3.2, 3.2, -26], [4.0, -2.0, 3.6, -24], [5.6, 0.2, 4.2, -14]],
    props: [{ k: 'tv', x: -6.4, z: -15 }],
    actors: {
      me: { you: true, track: [[0, -3.4, -18, 'radio-f'], [2.7, -3.4, -18, 'radio-f'], [2.9, -3.4, -18, 'shock-f'], [3.9, -3.4, -18, 'shock-f'], [4.1, -3.4, -18, 'idle'], [4.5, -3.0, -17, 'run'], [8.2, 0, 0, 'run']] },
      f1: { look: 'fan', track: [[0, -5.0, -18.6, 'shock'], [8.2, -5.0, -18.6, 'shock']] },
      f2: { look: 'fan2', track: [[0, -6.4, -18.8, 'shock'], [8.2, -6.4, -18.8, 'shock']] },
      f3: { look: 'fan', track: [[0, -7.8, -18.6, 'shock'], [8.2, -7.8, -18.6, 'shock']] },
    },
    says: [[0.3, 2.0, 'f2', 'GOOOAL!! 🇳🇬'], [0.5, 2.2, 'f1', 'Super Eagles!'], [0.6, 2.8, 'me', '📱 Kick-off in 5 minutes!'], [3.0, 4.2, 'me', 'I\'m LATE!! 😱'], [4.4, 5.6, 'f2', 'Run, my guy! 🏃']],
    fx: [[2.9, 'horn']] },

  // ---- Amaka: the last bus leaves the owambe ----
  amaka: { dur: 8.8,
    cam: [[0, 2.8, 3.2, -26], [3.8, 2.4, 3.5, -25], [5.5, 0.6, 4.2, -15]],
    props: [{ k: 'building', x: 9, z: -18, w: 7, h: 4.6, d: 12, col: [250, 214, 120], glow: true, door: 5.4, sign: 'OWAMBE 2026', signCol: [160, 40, 140], open: () => true, balloons: [[-2.5, 1, [230, 60, 80]], [-1.5, 3, [60, 160, 230]], [-2.8, 5, [250, 210, 60]], [-1.4, 7, [100, 200, 120]], [-2.6, 9, [230, 60, 80]], [-1.6, 11, [250, 130, 200]]] }],
    actors: {
      me: { you: true, track: [[0, 5.2, -12.6, 'wave-f'], [3.0, 5.2, -12.6, 'wave-f'], [3.2, 5.2, -12.6, 'shock-f'], [4.3, 5.2, -12.6, 'shock-f'], [4.5, 4.8, -12.6, 'run'], [6.5, 2.4, -6, 'run'], [8.8, 0, 0, 'run']] },
      g1: { look: 'guest', track: [[0, 5.9, -14.6, 'idle-f'], [8.8, 5.9, -14.6, 'idle-f']] },
      g2: { look: 'guest2', track: [[0, 5.9, -10.6, 'idle-f'], [8.8, 5.9, -10.6, 'idle-f']] },
    },
    veh: [{ k: 'danfo', track: [[0, 2.2, -16, 0], [3.4, 2.2, -16, 0], [4.4, 2.2, -12, 0], [7.5, 2.2, 36, 0]] }],
    says: [[0.3, 2.8, 'me', 'Thank you, thank you! See you!'], [1.0, 3.0, 'g2', 'Amaka, na so? Last bus leaving!'], [3.0, 4.6, '@2.2,-16', 'IKEJA! Last bus!!'], [3.4, 5.0, 'me', 'WAIT FOR ME O!! 😫'], [6.0, 7.6, '@2.2,-4', 'Too late, madam! 😂']],
    fx: [[3.2, 'horn'], [3.6, 'horn']] },

  // ---- Chief Bello: the car dies on the way to a board meeting ----
  chief: { dur: 9.2,
    cam: [[0, -0.5, 3.2, -26], [4.6, -0.5, 3.5, -25], [6.2, 0.2, 4.3, -16]],
    props: [{ k: 'tower', x: -11, z: -14, w: 8, h: 16, d: 14, sign: 'EKO ATLANTIC' }],
    actors: {
      me: { you: true, track: [[0, -2.2, -16.5, 'idle-f'], [2.0, -2.2, -16.5, 'idle-f'], [2.2, -2.2, -16.5, 'radio-f'], [4.4, -2.2, -16.5, 'radio-f'], [4.6, -2.2, -16.5, 'shock-f'], [5.8, -2.2, -16.5, 'shock-f'], [6.0, -2.2, -16.5, 'idle'], [6.4, -1.8, -15.5, 'run'], [9.2, 0, 0, 'run']] },
      drv: { look: 'driver', track: [[0, -4.4, -11.5, 'shock'], [9.2, -4.4, -11.5, 'shock']] },
    },
    veh: [{ k: 'car', track: [[0, -3.0, -14, 0]] }],
    says: [[0.3, 2.0, 'drv', 'Oga, the engine don die o! 🥵'], [2.4, 4.4, 'me', '⌚ Board meeting in 10 minutes!!'], [4.7, 6.0, 'me', 'OKADA!! Where is okada?!'], [6.4, 7.8, 'drv', 'Run, sir! 🏃']],
    fx: [[0.5, 'crash']] },

  // ---- Chidi: the NYSC camp gate is about to close ----
  chidi: { dur: 8.0,
    cam: [[0, 1.0, 3.2, -26], [3.6, 0.0, 3.6, -22], [5.2, 0.0, 4.2, -13]],
    props: [{ k: 'gate', x: -7.5, z: 16 }],
    actors: {
      me: { you: true, track: [[0, 3.8, -15, 'idle-f'], [1.8, 3.8, -15, 'idle-f'], [2.0, 3.8, -15, 'shock-f'], [3.3, 3.8, -15, 'shock-f'], [3.5, 3.8, -15, 'idle'], [3.9, 3.2, -14, 'run'], [8.0, 0, 0, 'run']] },
      guard: { look: 'guard', track: [[0, -5.0, 14, 'shock'], [8.0, -5.0, 14, 'shock']] },
    },
    veh: [{ k: 'danfo', track: [[0, 2.2, -19, 0], [2.4, 2.2, -19, 0], [3.2, 2.2, -19, 0], [6.6, 2.2, 40, 0]] }],
    says: [[0.4, 2.0, 'me', 'Camp! Finally! 🎓'], [1.0, 3.0, '@-5.0,14', '⏰ 5:58 PM! Gate closes at six!'], [2.1, 3.4, 'me', 'Six?! I\'m going to be late!'], [3.7, 5.0, '@-5.0,14', 'Corper, RUN!!'], [5.0, 6.4, '@2.2,-4', 'Go, go, go!']],
    fx: [[2.0, 'whistle'], [3.2, 'horn']] },
};
for (const id in PLAYS) PLAYS[id] = makePlay(PLAYS[id]);

function startScene(name, done) {
  if (!PLAYS[name]) { if (done) done(); return; }
  scene = PLAYS[name]; sceneT = 0; sceneDone = done; scene.init(); scene.update(0, 0); fade = 0.6;
  $('skipBtn').hidden = false; $('hud').hidden = true;
}
function stepScene(dt) { sceneT += dt; scene.update(sceneT, dt); if (sceneT >= scene.dur) finishScene(); }
function sceneItems(items) { scene.items(sceneT, items); scene.bubbles(sceneT); }
function finishScene() {
  if (!scene) return; scene.update(scene.dur, 0); $('skipBtn').hidden = true;
  const d = sceneDone; scene = null; sceneDone = null; if (d) d();
}
function skipScene() { if (scene) { sceneT = scene.dur; finishScene(); } }
