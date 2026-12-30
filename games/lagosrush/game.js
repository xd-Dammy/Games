// ===================== LAGOS RUSH =====================
const cv = document.getElementById('cv'); let g = cv.getContext('2d');
const $ = id => document.getElementById(id);
const LANES = [-3, 0, 3], GRAV = 54, JUMP_V = 15, SLIDE_T = 0.6, SEG = 14, JUMP_BUFFER = 0.16;
// (the character table lives in characters.js)
const OB = {   // obstacle sizes
  danfo: { w: 2.0, h: 2.8, d: 5.2 }, truck: { w: 2.5, h: 3.4, d: 8.5 }, okada: { w: 0.9, h: 1.35, d: 1.8 },
  barrier: { w: 2.6, h: 0.85, d: 0.9 }, banner: { w: 2.8, h: 1.0, d: 0.6, y: 1.15 },
  pothole: { w: 2.2, h: 0.3, d: 2.6 }, puddle: { w: 3.2, h: 0.15, d: 4.2 },
  walker: { w: 0.6, h: 1.75, d: 0.5 }, stall: { w: 1.8, h: 0.9, d: 1.1 }, pole: { w: 0.4, h: 5, d: 0.4 }, kiosk: { w: 2.0, h: 2.4, d: 2.2 }, gutter: { w: 1.7, h: 0.12, d: 1.4 },
  car: { w: 2.0, h: 1.5, d: 4.4 }, keke: { w: 1.5, h: 1.9, d: 2.8 }, goat: { w: 0.9, h: 0.8, d: 1.2 },
};
const SLOGANS = ['NO CONDITION IS PERMANENT', 'ENJOY YOUR LIFE', 'FOCUS', 'WE ARE ONE', 'OSHODI EXPRESS', 'GOD\'S TIME IS BEST'];
const SIGNS = ['SUYA SPOT', 'JOLLOF • RICE', 'EKO O NI BAJE', 'PEPPER SOUP', 'BUKA 24/7'];
const CRASH_LINES = ['Wahala! Na danfo carry you go.', 'You no see road? Abeg look front!', 'Go-slow don catch you.', 'Na so e be for Lagos.', 'Okada man say: "Where you dey go?"', 'Conductor: "Oga, collect your change!"', 'Even Lagos traffic no fit stop you… but that one did.', 'Oya, try again — Lagos no dey carry last!'];
const ARREST_LINES = ['"You are under arrest!" — the officer, panting.', 'Handcuffs on. Oga, the chase is over.', 'Lagos is big, but not big enough to hide in… today.', 'Slim Jay: "I was only counting my money o!"'];
const MILES = [[250, 'Yaba'], [700, 'Ikeja'], [2100, 'Lekki'], [3200, 'Ajah — you reach!']];

// ---------- persistence ----------
const store = {
  num: (k, d = 0) => { const v = parseInt(localStorage.getItem(k) || '', 10); return Number.isFinite(v) ? v : d; },
  set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) { /* ignore */ } },
};
let best = store.num('lagosrush-best'), totalNaira = store.num('lagosrush-naira'), outfit = store.num('lagosrush-outfit');
let unlocked = (() => { try { return JSON.parse(localStorage.getItem('lagosrush-unlocked')) || [0]; } catch (e) { return [0]; } })();
if (!unlocked.includes(0)) unlocked.push(0);
let soundOn = localStorage.getItem('lagosrush-sound') !== 'off';

// ---------- state ----------
let lastZone = 'street', runId = 0, mode = 'menu', T = 0, P, speed = 20, naira = 0, bonus = 0, obstacles = [], coins = [], pups = [], nextRow = 60;
let tgt = null, cop = null, arrests = 0, stumbles = 0;                      // story modes: the suspect we chase / the police chasing us
let rideKind = 'okada', mountT = 0, leftBike = null;                 // the okada / lady-bike that carries you during a boost
let inStreet = null, turnAnim = null, pavNext = 0, pavSeen = false;     // inStreet: you are running down a side street · turnAnim: the whip-pan while you turn
let slowT = 0, slowMul = 1, hintT = 0, hintInfo = null, hintCalc = 0, runGems = 0, reviveUsed = 0, lgaSeen = -1, fade = 0, revivePrompt = null, sceneLook = null;
const REVIVE_MAX = 2, REVIVE_COST = [5, 10];       // at most 2 revives in one run, and the second costs more
let magnetT = 0, shield = false, boostT = 0, invuln = 0, shake = 0, flash = 0, mileIdx = 0, streak = 0, lastRowSafe = 1, camShift = 0;
const dist = () => Math.max(0, Math.floor(P.z));
const score = () => dist() + naira * 2 + bonus;           // coins count for little: only running far makes a high score

function reset() {
  runId++;
  P = { x: 0, lane: 1, route: 0, y: 0, vy: 0, z: 0, slide: 0, duck: 0, run: 0 };
  jumpBuf = 0; laneFront = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]]; laneEnd = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]]; slowT = 0; slowMul = 1; hintT = 0; hintInfo = null; runGems = 0; reviveUsed = 0; lgaSeen = -1; revivePrompt = null; inStreet = null; turnAnim = null; pavNext = 0; lastZone = 'street'; speed = 20; naira = 0; bonus = 0; obstacles = []; coins = []; pups = []; nextRow = 70; magnetT = 0; shield = false; boostT = 0; invuln = 0; mountT = 0; leftBike = null; tgt = null; cop = null; arrests = 0; stumbles = 0;
  shake = 0; flash = 0; mileIdx = 0; streak = 0; lastRowSafe = 1; coinMul = 1; revives = 0; juncScan = 0; V.bend = 0;
  V.camX = 0; V.camZ = -7.4;
}

// ---------- sound ----------
let actx = null;
function audio() { if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); } if (actx && actx.state === 'suspended') actx.resume(); return actx; }
function beep(f1, f2, ms, type = 'square', vol = 0.12) {
  if (!soundOn) return; const a = audio(); if (!a) return;
  const o = a.createOscillator(), gn = a.createGain(), t = a.currentTime;
  o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + ms / 1000);
  gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
  o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
}
const sfx = {
  whistle: () => { beep(1750, 1700, 260, 'sine', 0.13); setTimeout(() => beep(1750, 1700, 320, 'sine', 0.13), 300); },
  siren: () => { beep(720, 760, 200, 'triangle', 0.08); setTimeout(() => beep(980, 1000, 200, 'triangle', 0.08), 210); },
  coin: () => beep(880, 1320, 90), jump: () => beep(300, 620, 140, 'sine', 0.14), slide: () => beep(420, 160, 160, 'sawtooth', 0.07),
  horn: () => { beep(420, 400, 180, 'sawtooth', 0.09); setTimeout(() => beep(420, 400, 180, 'sawtooth', 0.09), 220); },
  crash: () => { beep(180, 40, 420, 'sawtooth', 0.22); beep(90, 30, 500, 'square', 0.15); }, power: () => { beep(500, 1000, 160, 'triangle', 0.15); setTimeout(() => beep(800, 1400, 160, 'triangle', 0.15), 120); },
  lane: () => beep(240, 300, 50, 'sine', 0.05),
};

// ---------- toast ----------
let toastTimer = null;
function toast(msg, kind = 'good') {
  const el = $('toast'); el.textContent = msg; el.className = 'toast ' + kind; void el.offsetWidth; el.classList.add('show');
}

// ---------- world generation ----------
const rint = n => Math.floor(Math.random() * n);
// ---------- zones: street → Third Mainland Bridge → street (repeats every 4 km) ----------
const ZONE_CYCLE = 7600, BRIDGE_FROM = 1300, BRIDGE_TO = 2100, RAMP_LEN = 42;
function zoneAt(z) {
  if (inStreet && z > inStreet.start - 60) return 'street';   // a side street never turns into the bridge
  const m = ((z % ZONE_CYCLE) + ZONE_CYCLE) % ZONE_CYCLE;
  if (m >= BRIDGE_FROM && m < BRIDGE_TO) return 'bridge';
  if (m >= BRIDGE_FROM - RAMP_LEN && m < BRIDGE_FROM) return 'ramp';
  return 'street';
}

// ---------- junctions: every ~320 m a side street opens on both sides of the road (no buildings there) ----------
const JUNC_EVERY = 23, JUNC_AT = 9;
const backAt = z => !!inStreet && (z - inStreet.start) % 300 > 245;   // a turning back to the main road every 300 m
function isJunction(i) {
  if (inStreet) return backAt(i * SEG + SEG / 2);
  if (i * SEG < 420 || (((i % JUNC_EVERY) + JUNC_EVERY) % JUNC_EVERY) !== JUNC_AT) return false;
  for (let d = -2; d <= 2; d++) if (zoneAt((i + d) * SEG + SEG / 2) !== 'street') return false;
  return true;
}
// the road itself bends gently left and right (straight on the bridge and for the first 120 m)
function bendAt(z) {
  if (zoneAt(z + 30) !== 'street') return 0;
  return clamp((z - 120) / 220, 0, 1) * (Math.sin(z / 330) * 0.00075 + Math.sin(z / 141 + 1.7) * 0.0004);
}
// ---------- bus bays: a 4th lane at the edge of the road where danfos stop to call passengers (you can never enter it) ----------
const BAY_RUN = 14, BAY_FIRST = 3, BAY_LEN = 5, BAY_X0 = 4.7, BAY_X1 = 7.7;
function bayAt(i) {                                                   // -1 = bay on the left, +1 = on the right, 0 = none
  const run = Math.floor(i / BAY_RUN), k = i - run * BAY_RUN;
  if (k < BAY_FIRST || k >= BAY_FIRST + BAY_LEN) return 0;
  const start = run * BAY_RUN + BAY_FIRST;
  if (start * SEG < 120) return 0;
  for (let j = 0; j < BAY_LEN; j++) if (zoneAt((start + j) * SEG + SEG / 2) !== 'street' || isJunction(start + j - 1) || isJunction(start + j) || isJunction(start + j + 1)) return 0;   // the whole stretch must fit on normal street
  if (rnd(run, 77) < 0.4) return 0;
  return rnd(run, 78) < 0.5 ? -1 : 1;
}
const bayAtZ = z => bayAt(Math.floor(z / SEG));

// ---------- THE ROAD HAS TWO CARRIAGEWAYS ----------
// Route 0 (where you run): the vehicles come TOWARDS you, so the road closes in fast and the game is hard.
// Route 1 (right of the median): vehicles drive the same way as you, slower than you. An okada boost lifts you across the median onto
// route 1 and carries you back to route 0 when it runs out.
const RDX = 16, PAV_X = -5.7, LANEX = [[-3, 0, 3], [13, 16, 19]], laneX = (r, l) => l < 0 ? PAV_X : LANEX[r][l];     // lane -1 is the pavement beside the road
const FLOW_FWD = [0.22, 0.15, 0.09];          // route 1: speed of each lane as a fraction of your base speed
const FLOW_ONC = [0.20, 0.28, 0.36];          // route 0: oncoming speed of each lane (a fast lane near the median)
const baseSpeed = d => Math.min(58, 22 + d * 0.007) * (1 + 0.04 * Math.min(5, lgaLoop(d)));   // faster every time you loop round Lagos
const flowScale = d => clamp(0.35 + d / 700, 0, 1);                       // oncoming traffic starts gently and builds up
const fwdScale = d => clamp((d - 250) / 900, 0, 1);                       // route 1 starts as parked traffic
const laneFlow = (route, lane) => route ? FLOW_FWD[lane] * baseSpeed(dist()) * fwdScale(dist()) : -FLOW_ONC[lane] * baseSpeed(dist()) * flowScale(dist());
let laneFront = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]], laneEnd = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]];   // where each lane's last vehicle will be (front / rear) at the moment you reach it
const spacing = () => Math.max(20, baseSpeed(dist()) * (1.0 - 0.18 * clamp(dist() / 4000, 0, 1)));    // metres of YOUR path between two obstacles in a lane (≈1 second)
const rowGap = () => Math.max(22, baseSpeed(dist()) * (1 + 0.3 * flowScale(dist())) * 0.95) + Math.random() * 6;
// where you will be when you meet something that is at z now and moves at vz
const meetPos = (z, vz) => P.z + baseSpeed(dist()) * Math.max(0, z - P.z) / Math.max(4, baseSpeed(dist()) - vz);
const HAZARD = { pothole: 1, puddle: 1, gutter: 1, walker: 1, goat: 1 };      // soft hits: they slow you down but do not end the run
function addObstacle(type, lane, z, vz = 0, route = 0) {
  const s = OB[type]; const o = { type, lane, route, x: laneX(route, lane), y: s.y || 0, z, w: s.w, h: s.h, d: s.d, vz, onc: route === 0 && (type === 'danfo' || type === 'truck' || type === 'okada' || type === 'keke'), slogan: SLOGANS[rint(SLOGANS.length)], sign: SIGNS[rint(SIGNS.length)], seed: Math.random(), passed: false, dead: false };
  obstacles.push(o);
  const m = meetPos(z, vz); laneFront[route][lane] = Math.max(laneFront[route][lane], m); laneEnd[route][lane] = Math.max(laneEnd[route][lane], m + s.d);
  return o;
}
// can a new vehicle start at z in this lane without arriving too close behind (or inside) the previous one?
const canPlace = (r, l, z, vz = 0) => { const m = meetPos(z, vz); return m - laneFront[r][l] >= spacing() && m >= laneEnd[r][l] + 3; };
// is the stretch of lane that you reach at `from` free of any earlier vehicle (used for the safe lane, coins and power-ups)?
const laneFree = (r, l, from, vz = 0) => laneEnd[r][l] + 3.5 < meetPos(from, vz);
const isStatic = t => t === 'barrier' || t === 'banner' || t === 'pothole' || t === 'puddle' || t === 'car' || t === 'goat';

function spawnRow(z) {                                                       // ROUTE 0: the oncoming carriageway you run on
  const d = dist(), lvl = clamp(d / 4000, 0, 1), L = lgaAt(z), roll = Math.random(), vOf = l => laneFlow(0, l);
  // wall row: every lane must be jumped or slid (static road-works)
  if (d > 120 && roll < 0.13 + 0.08 * lvl && [0, 1, 2].every(l => canPlace(0, l, z, 0))) {
    const kind = Math.random() < 0.5 ? 'barrier' : 'banner';
    for (let l = 0; l < 3; l++) addObstacle(kind, l, z, 0, 0);
    for (let i = 0; i < 3; i++) coins.push({ x: 0, y: kind === 'barrier' ? 2.1 : 0.9, z: z - 2.5 + i * 1.4, got: false });
    lastRowSafe = 1; return;
  }
  const eligible = [0, 1, 2].filter(l => laneFree(0, l, z - 5, vOf(l)));
  if (!eligible.length) return;                                              // breather row (always fair)
  const near = eligible.filter(l => Math.abs(l - lastRowSafe) <= 1), pick = near.length ? near : eligible, safe = pick[rint(pick.length)];
  lastRowSafe = safe;
  const pool = L.heavy ? ['danfo', 'truck', 'truck', 'okada', 'okada'] : ['danfo', 'danfo', 'truck', 'okada', 'okada'];
  const jumpables = ['okada', 'barrier', 'banner'].concat(L.pothole > 0.3 ? ['pothole'] : []);
  const busy = 0.46 + clamp(d / 2500, 0, 1) * 0.4 + (L.traffic - 1) * 0.15;                  // a gentle start that fills up fast
  for (let l = 0; l < 3; l++) {
    if (l === safe) {
      if (Math.random() < 0.24 + lvl * 0.26) { const t = jumpables[rint(jumpables.length)]; if (canPlace(0, l, z, isStatic(t) ? 0 : vOf(l))) addObstacle(t, l, z, isStatic(t) ? 0 : vOf(l), 0); }
      continue;
    }
    if (Math.random() < busy) { const t = pool[rint(pool.length)]; if (canPlace(0, l, z, vOf(l))) addObstacle(t, l, z, vOf(l), 0); }
  }
  const bay = bayAtZ(z);
  if (bay < 0) for (const o of obstacles) if (o.z === z && o.route === 0 && o.type === 'danfo' && o.lane === 0 && Math.random() < 0.8) o.bayFrom = -6.5;
  // road hazards from the local government area (potholes, floods)
  if (Math.random() < L.pothole * 0.9) for (let k = 0, n = 1 + (Math.random() < L.pothole ? 1 : 0); k < n; k++) { const l = rint(3), zz = z + 5 + rint(12); if (canPlace(0, l, zz, 0)) addObstacle('pothole', l, zz, 0, 0); }
  if (Math.random() < L.flood * 0.45) { const l = rint(3), zz = z + 6 + rint(8); if (canPlace(0, l, zz, 0)) addObstacle('puddle', l, zz, 0, 0); }
  // rewards (kept small on purpose: money has to be earned)
  const sOb = obstacles.some(o => o.route === 0 && o.z === z && o.lane === safe);
  if (!sOb && Math.random() < 0.8 && laneFree(0, safe, z - 4, 0)) for (let i = 0; i < 4; i++) coins.push({ x: laneX(0, safe), y: 0.9, z: z - 3 + i * 2.2, got: false });
  if (Math.random() < 0.26) { const l = rint(3), zc = z + 10; if (laneFree(0, l, zc, 0)) for (let i = 0; i < 2; i++) coins.push({ x: laneX(0, l), y: 0.9, z: zc + i * 2.2, got: false }); }
  if (Math.random() < 0.05) { const l = rint(3); if (laneFree(0, l, z + 10.5, 0)) pups.push({ x: laneX(0, l), y: 1.1, z: z + 10.5, kind: 'gem', got: false }); }
  if (Math.random() < 0.085 + luckyBonus()) { const l = rint(3), k = ['magnet', 'shield', 'boost', 'boost'][rint(4)]; if (laneFree(0, l, z + 10.5, 0)) pups.push({ x: laneX(0, l), y: 1.1, z: z + 10.5, kind: k, got: false }); }
}
function spawnRowB(z) {                                                      // ROUTE 1: the carriageway with traffic going your way (reached by okada boost)
  const L = lgaAt(z), vOf = l => laneFlow(1, l);
  if (Math.random() > 0.7) return;
  for (let l = 0; l < 3; l++) {
    if (Math.random() < 0.5 * L.traffic) { const t = ['danfo', 'truck', 'okada', 'danfo'][rint(4)]; if (canPlace(1, l, z, vOf(l))) addObstacle(t, l, z, vOf(l), 1); }
  }
  const bay = bayAtZ(z);
  if (bay > 0) for (const o of obstacles) if (o.z === z && o.route === 1 && o.type === 'danfo' && o.lane === 2 && Math.random() < 0.8) o.bayFrom = RDX + 6.5;
  if (Math.random() < 0.5) { const l = rint(3); if (laneFree(1, l, z - 4, 0)) for (let i = 0; i < 7; i++) coins.push({ x: laneX(1, l), y: 0.9, z: z - 4 + i * 2.2, got: false }); }   // a line of cash: the reward for taking the okada
}


// ---------- junction buses: wait at the junction with the indicator on, then turn off into the side street ----------
let juncScan = 0;
// if a junction falls inside the next row's gap, put that row exactly on the junction (returns its z, or null)
function junctionRowZ(from, gap) {
  for (;; juncScan++) {
    if (juncScan * SEG > from + gap) return null;
    if (inStreet || !isJunction(juncScan)) continue;
    const z = juncScan * SEG + SEG / 2 - 2.6;
    if (z < from) continue;
    if (z < from + gap) { juncScan++; return z; }
    return null;
  }
}
function addTurners(z) {                                                          // buses in the outer lane of each carriageway signal and turn into the side street
  const order = Math.random() < 0.5 ? [[0, 0], [1, 2]] : [[1, 2], [0, 0]]; let made = 0;
  for (const [r, l] of order) {
    if (made && Math.random() < 0.55) break;
    let o = obstacles.find(ob => ob.z === z && ob.route === r && ob.lane === l && (ob.type === 'danfo' || ob.type === 'truck'));
    if (!o && canPlace(r, l, z, 0)) o = addObstacle(Math.random() < 0.82 ? 'danfo' : 'truck', l, z, 0, r);
    if (o) { o.turn = r === 0 ? -1 : 1; o.vz = 0; o.bayFrom = 0; made++; }
  }
}
function turnUpdate(o, dt) {
  if (!o.turning) { if (o.z - P.z < 48 + speed * 0.35 * (o.route ? 1 : 1.6)) { o.turning = true; o.tt = 0; o.x0 = o.x; o.z0 = o.z; o.len = o.d; o.wid = o.w; o.vz = 0; } return; }
  o.tt += dt; const u = Math.min(1, o.tt / 1.7), e = u * u * (3 - 2 * u);
  if (!o.sideways) {
    o.x = o.x0 + o.turn * e * 7; o.z = o.z0 + u * 5;                                       // pulls out towards the kerb, still facing forward ...
    if (u > 0.5) { const cz = o.z + o.len / 2; o.sideways = true; o.w = o.len; o.d = o.wid; o.z = cz - o.d / 2; }   // ... then swings across into the side street
  } else {
    o.x += o.turn * (3 + 10 * e) * dt; if (Math.abs(o.x) > 62) o.dead = true;
  }
}

// ---------- local government areas ----------
function announceLga(L) {
  const seen = readJSON('lagosrush-lga', []);
  if (!seen.includes(L.n)) { seen.push(L.n); writeJSON('lagosrush-lga', seen); wallet.gems++; walletSave(); runGems++; toast(`📍 ${L.n} LGA discovered! +💎1  (${seen.length}/${LGAS.length})`, 'cash'); }
  else toast(`📍 ${L.n} · ${L.tag}`, 'place');
}
// ---------- hints: light up the safest lane for a few seconds ----------
function computeHint() {
  const lanes = [0, 1, 2].map(l => {
    let t = 9, act = null, az = 0;
    for (const o of obstacles) {
      if (o.dead || o.route || o.lane !== l || o.z + o.d < P.z) continue;
      const tt = Math.max(0, (o.z - P.z) / Math.max(5, speed - (o.vz || 0))); if (tt > 4.2) continue;
      if (o.type === 'danfo' || o.type === 'truck') t = Math.min(t, tt);
      else { t = Math.min(t, tt + 3); if (!act || o.z < az) { act = o.type === 'banner' ? 'slide' : 'jump'; az = o.z; } }
    }
    return { l, score: t + (l === P.lane ? 0.4 : 0) - (act ? 0.9 : 0), act, az };
  });
  const b = lanes.sort((a, c) => c.score - a.score)[0]; hintInfo = { lane: b.l, act: b.act, z: b.az };
}
function useHint() {
  if (mode !== 'play' || P.route === 1 || boostT > 0) return;
  if (hintT > 0) return;
  if (wallet.hints <= 0) { toast('No hints left. Get more in the Market 🛒', 'bad'); return; }
  wallet.hints--; walletSave(); hintT = 7; hintCalc = 0; computeHint(); sfx.power();
}
function drawHint() {
  if (hintT <= 0 || !hintInfo || mode !== 'play' || P.route) return;
  const x = LANES[hintInfo.lane], N = V.near, a = Math.max(P.z + 3 - V.camZ, N), b = Math.max(P.z + 48 - V.camZ, N + 0.01);
  g.save(); g.globalAlpha = 0.22 + 0.1 * Math.sin(T * 9); poly(g, [[x - 1.35, 0.04, a], [x + 1.35, 0.04, a], [x + 1.35, 0.04, b], [x - 1.35, 0.04, b]], [70, 255, 150], (a + b) / 2);
  g.globalAlpha = 0.55; for (let k = 0; k < 5; k++) { const zz = P.z + 6 + ((k * 9 + T * 22) % 45), aa = Math.max(zz - V.camZ, N), bb = Math.max(zz + 1.4 - V.camZ, N + 0.01); poly(g, [[x - 0.8, 0.05, aa], [x, 0.05, bb], [x + 0.8, 0.05, aa], [x, 0.05, (aa + bb) / 2 + 0.2]], [220, 255, 235], aa); }
  g.restore();
  if (hintInfo.act && hintInfo.z > P.z) LATE.push(() => bubbleNow(x, 2.6, hintInfo.z, hintInfo.act === 'jump' ? '⬆ JUMP' : '⬇ SLIDE'));
}

// ---------- THE PAVEMENT (lane -1) and the SIDE STREETS ----------
// On the pavement there is no traffic, but you are slower, and it is full of people, stalls, poles and open gutters.
// At a junction, run on the pavement and swipe LEFT to turn into the side street: a narrow Lagos street with parked cars, keke, goats, potholes and lots of coins.
const pavAllowed = z => zoneAt(z) === 'street' && bayAt(Math.floor(z / SEG)) !== -1;
function nextJunction(maxAhead) {                                            // the first junction whose road starts within maxAhead metres (or that you are standing in)
  if (inStreet || P.route !== 0) return -1;
  for (let i = Math.floor((P.z - 8) / SEG); i <= Math.floor((P.z + maxAhead) / SEG); i++) if (isJunction(i) && i * SEG + SEG - 6 > P.z && i * SEG - P.z < maxAhead) return i;
  return -1;
}
const streetName = i => STREETS[Math.floor(rnd(i, 6) * STREETS.length)];
function startTurn(i) { turnAnim = { t: 0, action: 'enter', swapped: false, i }; invuln = Math.max(invuln, 1.4); sfx.lane(); toast('SIDE STREET! Swipe right at a turning to go back', 'good'); }
function enterStreet(i) {
  inStreet = { start: P.z, end: Infinity, name: streetName(i), gem: false };
  obstacles = []; coins = []; pups = []; laneFront = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]]; laneEnd = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]];
  P.lane = 1; P.x = -3; nextRow = P.z + 40; pavNext = P.z + 45; lastRowSafe = 1; bonus += 50; hintT = 0;
}
function exitStreet() {
  inStreet = null; obstacles = []; coins = []; pups = []; laneFront = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]]; laneEnd = [[-1e9, -1e9, -1e9], [-1e9, -1e9, -1e9]];
  P.lane = 1; P.x = 0; nextRow = P.z + 70; juncScan = Math.floor(nextRow / SEG); pavNext = P.z + 50; bonus += 150; invuln = Math.max(invuln, 1.2);
  toast('BACK ON THE MAIN ROAD! +150 🎉', 'cash');
}
function spawnPavement(z) {
  if (!pavAllowed(z) || isJunction(Math.floor(z / SEG)) || isJunction(Math.floor((z + 10) / SEG))) return;
  const r = Math.random();
  const add = (type, vz) => { const q = OB[type]; obstacles.push({ type, lane: -1, route: 0, x: PAV_X, y: q.y || 0, z, w: q.w, h: q.h, d: q.d, vz: vz || 0, onc: false, seed: Math.random(), passed: false, dead: false }); };
  if (r < 0.22) for (let k = 0; k < 6; k++) coins.push({ x: PAV_X, y: 0.9, z: z + k * 2, got: false });          // a line of coins
  else if (r < 0.44) add('walker', -(1.0 + Math.random() * 1.2));                                                 // someone walking towards you
  else if (r < 0.54) add('walker', 0.8 + Math.random() * 0.8);                                                    // someone walking your way
  else if (r < 0.66) add('stall');                                                                                // a hawker's table: jump it
  else if (r < 0.80) add('pole');                                                                                 // a pole: you must step off the pavement
  else if (r < 0.88) add('kiosk');                                                                                // a kiosk: same
  else add('gutter');                                                                                             // an open drain: jump it
}
function spawnStreetRow(z) {                                                                                      // the side street: parked cars, keke coming at you, goats, potholes, coins
  const vOf = l => -(4 + l * 1.6), eligible = [0, 1, 2].filter(l => laneFree(0, l, z - 5, vOf(l)));
  if (!eligible.length) return;
  const near = eligible.filter(l => Math.abs(l - lastRowSafe) <= 1), pick = near.length ? near : eligible, safe = pick[rint(pick.length)]; lastRowSafe = safe;
  for (let l = 0; l < 3; l++) {
    if (l === safe) { if (Math.random() < 0.3) { const t = Math.random() < 0.5 ? 'goat' : 'pothole'; if (canPlace(0, l, z, 0)) addObstacle(t, l, z, 0, 0); } continue; }
    const r = Math.random();
    if (l !== 1 && r < 0.5) { if (canPlace(0, l, z, 0)) addObstacle('car', l, z, 0, 0); }                          // parked cars along the kerbs
    else if (r < 0.78) { if (canPlace(0, l, z, vOf(l))) addObstacle('keke', l, z, vOf(l), 0); }                      // a keke coming towards you
    else if (r < 0.9) { if (canPlace(0, l, z, 0)) addObstacle('goat', l, z, 0, 0); }
  }
  if (Math.random() < 0.55) { const l = rint(3), zz = z + 4 + rint(10); if (canPlace(0, l, zz, 0)) addObstacle('pothole', l, zz, 0, 0); }
  if (Math.random() < 0.2) { const l = rint(3), zz = z + 6 + rint(8); if (canPlace(0, l, zz, 0)) addObstacle('puddle', l, zz, 0, 0); }
  const sOb = obstacles.some(o => !o.route && o.z === z && o.lane === safe);
  if (!sOb && Math.random() < 0.9 && laneFree(0, safe, z - 4, 0)) for (let i = 0; i < 6; i++) coins.push({ x: laneX(0, safe), y: 0.9, z: z - 4 + i * 2, got: false });
  if (Math.random() < 0.4) { const l = rint(3), zc = z + 9; if (laneFree(0, l, zc, 0)) for (let i = 0; i < 3; i++) coins.push({ x: laneX(0, l), y: 0.9, z: zc + i * 2, got: false }); }
  if (inStreet && !inStreet.gem && z > inStreet.start + 170) { const l = rint(3); if (laneFree(0, l, z + 8, 0)) { pups.push({ x: laneX(0, l), y: 1.1, z: z + 8, kind: 'gem', got: false }); inStreet.gem = true; } }   // a diamond in the middle of the street
}

// ---------- story missions ----------
const CHASE = { start: 28, widen: 1.0, widenPerArrest: 0.06, coin: 0.5, near: 5, hurdle: 2, escape: 75, catchAt: 3 };
// CHASE (Officer Bala): a suspect runs ahead, dodging traffic like a good player. He pulls away slowly; coins, near-misses and hurdles close the gap.
function targetUpdate(dt) {
  const t = tgt;
  if (t.hidden > 0) { t.hidden -= dt; if (t.hidden <= 0) {
      t.hidden = 0; t.gap = t.nextGap; t.z = P.z + t.gap; t.y = 0; t.vy = 0;
      const clear = l => !obstacles.some(o => !o.dead && !o.route && (o.type === 'danfo' || o.type === 'truck') && o.lane === l && o.z < t.z + 8 && o.z + o.d > t.z - 4);
      const free = [1, 0, 2].filter(clear); t.lane = free.length ? free[0] : 1; t.x = LANES[t.lane];     // the new suspect appears in a clear lane
    } return; }
  t.gap += (CHASE.widen + CHASE.widenPerArrest * arrests) * dt - (boostT > 0 ? 7 * dt : 0);
  t.z = P.z + t.gap; t.run += dt * speed * 0.42; t.lc -= dt;
  const solid = o => o.type === 'danfo' || o.type === 'truck';
  const obs = obstacles.filter(o => !o.dead && !o.route && o.z + o.d > t.z - 3 && o.z - t.z < 40);
  const nextSolid = l => { const o = obs.filter(o => o.lane === l && solid(o) && o.z + o.d > t.z - 1.5).sort((a, b) => a.z - b.z)[0]; return o ? Math.max(0, o.z - t.z) : 1e9; };
  const occupied = l => obs.some(o => o.lane === l && o.z < t.z + 4 && o.z + o.d > t.z - 2);
  if (nextSolid(t.lane) < 24 && t.lc <= 0) {
    const sc = l => nextSolid(l) + (l === t.lane ? 0 : -0.01), best = [0, 1, 2].sort((a, b) => sc(b) - sc(a))[0];
    if (best !== t.lane) { const dir = Math.sign(best - t.lane); if (!occupied(t.lane + dir)) { t.lane += dir; t.lc = 0.12; } }
  }
  t.x += (LANES[t.lane] - t.x) * Math.min(1, dt * 12);
  const cur = obs.filter(o => o.lane === t.lane && !solid(o) && o.z > t.z - 0.4).sort((a, b) => a.z - b.z)[0];
  if (cur && t.y === 0 && t.slide <= 0 && cur.z - t.z < Math.max(0, speed - (cur.vz || 0)) * 0.2 + 1.2) { if (cur.type === 'banner') t.slide = 0.55; else t.vy = JUMP_V; }
  if (t.y > 0 || t.vy > 0) { t.vy -= GRAV * dt; t.y += t.vy * dt; if (t.y <= 0) { t.y = 0; t.vy = 0; } }
  t.slide = Math.max(0, t.slide - dt);
  if (obs.some(o => solid(o) && Math.abs(t.x - o.x) < o.w / 2 + 0.3 && t.z > o.z && t.z < o.z + o.d)) {   // never stand inside a vehicle
    const free = [0, 1, 2].filter(l => !obs.some(o => solid(o) && o.lane === l && t.z > o.z - 1 && t.z < o.z + o.d + 1)); if (free.length) { t.lane = free[0]; t.x = LANES[t.lane]; }
  }
  if (t.gap <= CHASE.catchAt) {                                                                        // ARREST!
    arrests++; bonus += 100 + 50 * arrests; naira += 20; sfx.power(); sfx.whistle(); shake = 0.15;
    toast(`ARRESTED! 👮 +₦20`, 'cash'); t.hidden = 1.4; t.nextGap = 34 + 3 * arrests; t.look = rint(4); t.gap = 99;
  } else if (t.gap >= CHASE.escape) { toast('He got away! 😤', 'bad'); t.hidden = 1.5; t.nextGap = 40; t.look = rint(4); t.gap = 99; }
}
// HUNTED (Slim Jay): the police chase from behind. Running clean slowly builds your lead; every crash is a stumble that costs 11 m.
function copUpdate(dt) {
  const c = cop; c.t += dt; c.run += dt * speed * 0.42;
  c.gap = Math.min(40, c.gap + (0.7 + (c.t < 8 ? 2.2 : 0) + (boostT > 0 ? 9 : 0)) * dt);
  c.sirenT -= dt; if (c.gap < 22 && c.sirenT <= 0) { sfx.siren(); c.sirenT = 0.45 + c.gap * 0.02; }
}

// ---------- gameplay ----------
function startGame() {
  audio(); reset();
  $('menu').hidden = true; $('over').hidden = true; $('pausePanel').hidden = true; $('toast').className = 'toast';
  const ch = OUTFITS[outfit] || OUTFITS[0];
  if (ch.scene && typeof startScene === 'function') { mode = 'scene'; $('hud').hidden = true; startScene(ch.scene, beginRun); return; }   // a short play first
  beginRun();
}
function beginRun() {
  if (typeof rankStart === 'function') rankStart();
  mode = 'play'; fade = 0.5; P.x = 0; P.lane = 1; P.route = 0; P.z = Math.max(0, P.z); P.y = 0; P.vy = 0; P.slide = 0; P.duck = 0; nextRow = P.z + 70; juncScan = Math.floor(nextRow / SEG); pavNext = P.z + 60;
  $('hud').hidden = false; initMission(); applyLoadout(); toast('GO! 🏃', 'good'); updateHud(true);
}
function initMission() {
  tgt = cop = null; arrests = 0; stumbles = 0; const ch = OUTFITS[outfit] || OUTFITS[0];
  if (ch.mode === 'chase') tgt = { gap: CHASE.start, z: P.z + CHASE.start, x: 0, lane: 1, y: 0, vy: 0, slide: 0, run: 0, look: sceneLook != null ? sceneLook : rint(4), hidden: 0, nextGap: 0, lc: 0 };
  if (ch.mode === 'hunted') cop = { gap: 14, run: 0, t: 0, variant: ch.cop || (Math.random() < 0.7 ? 'police' : 'army'), sirenT: 0 };
}
function startBoost(kind) {                                      // the okada lifts you over the median onto the carriageway where traffic goes your way
  boostT = boostDur(); mountT = 0; rideKind = kind || (Math.random() < 0.5 ? 'okada' : 'scooter'); P.route = 1; P.lane = 1; invuln = Math.max(invuln, 0.4); hintT = 0;
  toast(rideKind === 'okada' ? 'OKADA RIDE! 🏍️ Safe road ahead' : 'LADY-BIKE RIDE! 🛵 Safe road ahead', 'good'); sfx.horn();
}
function changeLane(d) {
  if (mode !== 'play' || turnAnim) return;
  if (P.route === 0 && P.lane === 0 && d < 0) { const j = nextJunction(22); if (j >= 0 && !inStreet) { startTurn(j); return; } }          // on the pavement at a junction: swipe left to turn into the side street
  if (inStreet && !turnAnim && P.lane === 2 && d > 0 && backAt(P.z)) { turnAnim = { t: 0, action: 'exit', swapped: false }; sfx.lane(); return; }   // swipe right at the edge to leave
  const lo = 0, n = clamp(P.lane + d, lo, 2);
  if (n !== P.lane) { P.lane = n; sfx.lane(); if (n === -1 && !pavSeen) { pavSeen = true; toast('PAVEMENT! 🚶 No traffic, but watch the people and poles', 'good'); } }
}
let jumpBuf = 0;
function jump() { if (mode !== 'play') return; if (P.y <= 0.001 && P.vy <= 0) { P.vy = JUMP_V; P.slide = 0; jumpBuf = 0; sfx.jump(); } else jumpBuf = JUMP_BUFFER; }
function slide() { if (mode !== 'play') return; if (P.y > 0.05) { P.vy = Math.min(P.vy, -22); } P.slide = SLIDE_T; sfx.slide(); }

function hits(o) {
  if (Math.abs(P.x - o.x) >= o.w / 2 + 0.36) return false;
  if (P.z + 0.35 <= o.z || P.z - 0.35 >= o.z + o.d) return false;
  const top = P.y + (P.slide > 0 ? 0.7 : 1.9), oy = o.y || 0;
  return P.y < oy + o.h - 0.03 && top > oy + 0.03;
}
const SOFT = { pothole: [1.5, 0.5, 'POTHOLE! 🕳️ Lagos roads…'], puddle: [1.0, 0.7, 'FLOOD! 🌊 Splash!'], gutter: [1.3, 0.5, 'OPEN GUTTER! 🕳️'], walker: [0.9, 0.6, 'EXCUSE ME! 🙋'], goat: [0.7, 0.6, 'BAAAH! 🐐'] };
function softHit(o) {                                                        // potholes, floods, gutters, people and goats slow you down but do not end the run
  if (boostT > 0 || invuln > 0) return;
  const k = SOFT[o.type]; o.dead = true; slowT = k[0]; slowMul = k[1]; shake = 0.22; flash = 0.1; sfx.crash(); toast(k[2], 'bad');
  if (cop) { cop.gap -= 5; if (cop.gap <= 0) gameOver(o, 'caught'); }
  if (tgt && tgt.hidden <= 0) tgt.gap += 4;
}
function crash(o) {
  if (HAZARD[o.type]) { softHit(o); return; }
  if (boostT > 0) { o.dead = true; bonus += 100; toast('BOOM! +100', 'good'); shake = 0.25; sfx.crash(); return; }
  if (invuln > 0) return;
  if (shield) { shield = false; invuln = 1.2; o.dead = true; shake = 0.3; toast('SHIELD BROKE! 🛡️', 'bad'); sfx.crash(); return; }
  if (cop) {                                                                    // Slim Jay stumbles: the police gain 11 m
    cop.gap -= 11; invuln = 1.0; o.dead = true; shake = 0.35; flash = 0.2; stumbles++; sfx.crash();
    if (cop.gap <= 0) { gameOver(o, 'caught'); return; }
    toast(cop.gap < 8 ? 'THEY ARE ON YOU! 🚨' : 'YOU STUMBLED! 🚨', 'bad'); return;
  }
  gameOver(o);
}

function step(dt) {
  T += dt;
  const base = baseSpeed(dist());
  speed = base * (boostT > 0 ? 1.45 : 1) * (slowT > 0 ? slowMul : 1) * (P.lane === -1 && P.route === 0 ? 0.9 : 1);
  P.z += speed * dt; P.run += dt * speed * 0.42;
  { const tx = laneX(P.route, P.lane), dxl = tx - P.x; P.x += dxl * Math.min(1, dt * (Math.abs(dxl) > 4 ? 3.4 : 16)); }   // crossing the median is a smooth glide
  if (jumpBuf > 0) jumpBuf -= dt;
  if (P.y > 0 || P.vy > 0) { P.vy -= GRAV * dt; P.y += P.vy * dt; if (P.y <= 0) { P.y = 0; P.vy = 0; if (jumpBuf > 0) { jumpBuf = 0; P.vy = JUMP_V; sfx.jump(); } } }
  if (P.slide > 0) P.slide -= dt;
  P.duck += ((P.slide > 0 ? 1 : 0) - P.duck) * Math.min(1, dt * 16); if (P.duck < 0.01) P.duck = 0;
  V.bend += (bendAt(P.z) - V.bend) * Math.min(1, dt * 1.5);
  const wasBoost = boostT > 0; mountT += dt;
  magnetT = Math.max(0, magnetT - dt); boostT = Math.max(0, boostT - dt); hintT = Math.max(0, hintT - dt); slowT = Math.max(0, slowT - dt);
  if (boostT > 0 && boostT < 1.1 && P.route === 1) { P.route = 0; P.lane = 1; toast('The okada carries you back 🏍️', 'good'); }       // the ride ends: back to your own carriageway
  if (wasBoost && boostT === 0) {
    leftBike = { x: P.x, z: P.z, t: 0, kind: rideKind }; toast('Thanks, oga! 👋', 'good'); invuln = Math.max(invuln, 2.2);
    for (const ob of obstacles) if (!ob.route && ob.z > P.z - 4 && ob.z < P.z + 34) ob.dead = true;                               // a safe landing
  }
  if (leftBike) { leftBike.t += dt; leftBike.z += 30 * dt; if (leftBike.t > 1.6) leftBike = null; } invuln = Math.max(0, invuln - dt); shake = Math.max(0, shake - dt); flash = Math.max(0, flash - dt);
  if (P.lane === -1 && !pavAllowed(P.z + 22)) { P.lane = 0; toast('The pavement is blocked here. Back on the road!', 'bad'); }
  if (inStreet) { while (nextRow < P.z + 135) { const gap = Math.max(18, speed * 0.8) + Math.random() * 5; spawnStreetRow(nextRow); nextRow += gap; } if (P.z >= inStreet.end && !turnAnim) turnAnim = { t: 0, action: 'exit', swapped: false }; }
  else while (nextRow < P.z + 135) { const gap = rowGap(); const jz = junctionRowZ(nextRow, gap); if (jz !== null) nextRow = jz; spawnRow(nextRow); spawnRowB(nextRow); if (jz !== null) addTurners(nextRow); nextRow += gap; }
  while (pavNext < P.z + 130) { spawnPavement(pavNext); pavNext += 13 + Math.random() * 9; }
  { const c = document.querySelector('canvas'), dim = turnAnim ? Math.sin(Math.PI * clamp(turnAnim.t / 0.95, 0, 1)) : 0; c.style.filter = dim > 0.01 ? `brightness(${1 - 0.65 * dim})` : ''; }
  if (turnAnim) { turnAnim.t += dt; if (!turnAnim.swapped && turnAnim.t >= 0.45) { turnAnim.swapped = true; if (turnAnim.action === 'enter') enterStreet(turnAnim.i); else exitStreet(); } if (turnAnim.t >= 0.95) turnAnim = null; }
  for (const o of obstacles) {
    if (o.dead) continue;
    if (o.turn) turnUpdate(o, dt);
    if (o.dead) continue;
    if (o.vz) o.z += o.vz * dt;
    if (hits(o)) { crash(o); if (mode !== 'play') return; }
    if (!o.passed && o.z + o.d < P.z - 0.4) {
      o.passed = true;
      if (tgt && tgt.hidden <= 0 && (o.type === 'barrier' || o.type === 'okada' || o.type === 'banner') && (P.y > 0.3 || P.slide > 0)) tgt.gap = Math.max(1, tgt.gap - CHASE.hurdle);   // clearing a hurdle gains ground
      if ((o.type === 'danfo' || o.type === 'truck' || o.type === 'okada') && Math.abs(P.x - o.x) < 2.8 && Math.abs(P.x - o.x) > 0.5 && P.y < 0.3) {
        bonus += 30; toast(['Oya o! 😮', 'Close one!', 'Chai! 😅'][rint(3)], 'good'); if (o.type !== 'okada') sfx.horn();
        if (tgt && tgt.hidden <= 0) tgt.gap = Math.max(1, tgt.gap - CHASE.near); if (cop) cop.gap = Math.min(40, cop.gap + 3);
      }
    }
  }
  for (const c of coins) {
    if (c.got) continue;
    if (magnetT > 0 && c.z - P.z < 12 && c.z - P.z > -1 && Math.abs(c.x - P.x) < 6) { c.x += (P.x - c.x) * Math.min(1, dt * 10); c.z += (P.z - c.z) * Math.min(1, dt * 6); c.y += (P.y + 0.9 - c.y) * Math.min(1, dt * 8); }
    if (Math.abs(c.x - P.x) < 1 && Math.abs(c.z - P.z) < 1.1 && c.y > P.y - 0.4 && c.y < P.y + 2.0) {
      c.got = true; naira += coinMul; streak++; sfx.coin(); if (tgt && tgt.hidden <= 0) tgt.gap = Math.max(1, tgt.gap - CHASE.coin); if (cop) cop.gap = Math.min(40, cop.gap + 0.15);
      if (streak === 10) toast('Cash dey flow! 💸', 'cash'); else if (streak === 30) toast('Omo! Money dey land 🤑', 'cash'); else if (streak === 60) toast('You don blow! 🔥', 'cash');
    }
  }
  for (const p of pups) {
    if (p.got) continue;
    if (Math.abs(p.x - P.x) < 1.2 && Math.abs(p.z - P.z) < 1.4) {
      p.got = true; sfx.power();
      if (p.kind === 'magnet') { magnetT = magDur(); toast('JARA MAGNET! 🧲', 'good'); } else if (p.kind === 'shield') { shield = true; toast('ANKARA SHIELD! 🛡️', 'good'); } else if (p.kind === 'gem') { runGems++; wallet.gems++; walletSave(); toast('DIAMOND! 💎', 'cash'); } else startBoost();
    }
  }
  const zn = zoneAt(P.z + 25); if (zn !== lastZone) { if (zn === 'bridge') toast('🌉 Third Mainland Bridge', 'place'); else if (lastZone === 'bridge') toast('📍 Back on the mainland', 'place'); lastZone = zn; }
  const li = lgaIdx(P.z + 20) + 100 * lgaLoop(P.z + 20); if (li !== lgaSeen) { lgaSeen = li; announceLga(lgaAt(P.z + 20)); }
  if (hintT > 0) { hintCalc -= dt; if (hintCalc <= 0) { hintCalc = 0.12; computeHint(); } }
  obstacles = obstacles.filter(o => !o.dead && o.z + o.d > P.z - 14); coins = coins.filter(c => !c.got && c.z > P.z - 14); pups = pups.filter(p => !p.got && p.z > P.z - 14);
  if (tgt) targetUpdate(dt); if (cop) copUpdate(dt);
  { const k = clamp((P.x - 4) / 8, 0, 1), rc = RDX * sE(k), ct = rc + (P.x - rc) * 0.55;        // follow the lane changes on a road, and follow you all the way when an okada takes you over to the other road
    camShift += (ct - V.camX) * Math.min(1, dt * 6); V.camX += (ct - V.camX) * Math.min(1, dt * 6); }
  V.camZ = P.z - 7.4 - (boostT > 0 ? 1.2 : 0); V.camY = 4.6;
  updateHud();
}
function stepMenu(dt) {   // attract mode behind the menu
  T += dt; P.z += 15 * dt; P.run += dt * 6.5; V.bend += (bendAt(P.z) - V.bend) * Math.min(1, dt * 1.5); V.camX = Math.sin(T * 0.4) * 0.6; V.camZ = P.z - 7.4; V.camY = 4.6;
}
function applyRevive() {                                                           // clear the road in front of you and keep running
  invuln = 2.6; shake = 0.4; flash = 0.25; sfx.power();
  for (const ob of obstacles) if (!ob.route && ob.z > P.z - 4 && ob.z < P.z + 55) ob.dead = true;
  if (cop) cop.gap = Math.max(cop.gap, 22);
}
function tryRevive(o, why) {                                                       // 🙏 Second Chance booster
  if (revives <= 0 || reviveUsed >= REVIVE_MAX) return false;
  revives--; reviveUsed++; applyRevive(); toast('SECOND CHANCE! 🙏', 'good'); return true;
}
function gameOver(o, why) {
  if (mode !== 'play') return;
  if (tryRevive(o, why)) return;
  if (reviveUsed < REVIVE_MAX) { offerRevive(o, why); return; }
  finishRun(o, why);
}
function offerRevive(o, why) {                                                     // "Continue?" costs 💎 and is limited per run
  const cost = REVIVE_COST[reviveUsed]; mode = 'revive'; shake = 0.4; flash = 0.2; sfx.crash();
  revivePrompt = { o, why, t: 6, cost }; const ok = wallet.gems >= cost;
  $('reviveHave').textContent = wallet.gems; $('reviveLeft').textContent = REVIVE_MAX - reviveUsed;
  $('reviveYes').disabled = !ok; $('reviveYes').textContent = ok ? `💎 ${cost} · REVIVE` : `Need 💎 ${cost}`;
  $('reviveNote').textContent = ok ? 'Keep your run going!' : 'Collect 💎 on the road or visit the Market.';
  $('revive').hidden = false;
}
function reviveTick(dt) {
  if (!revivePrompt) return; revivePrompt.t -= dt; $('reviveTime').textContent = Math.max(0, Math.ceil(revivePrompt.t)); $('reviveBar').style.width = Math.max(0, revivePrompt.t / 6 * 100) + '%';
  if (revivePrompt.t <= 0) declineRevive();
}
function acceptRevive() {
  if (!revivePrompt || wallet.gems < revivePrompt.cost) return;
  wallet.gems -= revivePrompt.cost; walletSave(); reviveUsed++; revivePrompt = null; $('revive').hidden = true; applyRevive(); mode = 'play'; last = performance.now(); toast('BACK IN THE RACE! 💎', 'good'); updateHud(true);
}
function declineRevive() { const r = revivePrompt; revivePrompt = null; $('revive').hidden = true; if (r) { mode = 'play'; finishRun(r.o, r.why); } }
function finishRun(o, why) {
  mode = 'over'; shake = 0.5; flash = 0.35; sfx.crash(); const myRun = runId;
  const s = score(), d = dist(), isBest = s > best, L = lgaAt(P.z);
  const arrestsAtEnd = OUTFITS[outfit].mode === 'chase' ? `👮 Arrests: ${arrests}` : OUTFITS[outfit].mode === 'hunted' ? `🚨 Stumbles survived: ${stumbles}` : null;
  if (isBest) { best = s; store.set('lagosrush-best', best); }
  totalNaira += naira; store.set('lagosrush-naira', totalNaira);
  rankSubmit({ score: s, dist: d, char: OUTFITS[outfit].name, lga: L.n });
  $('hud').hidden = true;
  setTimeout(() => {
    if (mode !== 'over' || runId !== myRun) return;
    const caught = why === 'caught';
    $('overTitle').textContent = caught ? 'ARRESTED!' : o && o.type === 'barrier' ? 'ROAD BLOCK!' : 'WAHALA!';
    $('overLine').textContent = caught ? ARREST_LINES[rint(ARREST_LINES.length)] : CRASH_LINES[rint(CRASH_LINES.length)];
    const ex = $('oExtra'); ex.hidden = !(arrestsAtEnd !== null); ex.textContent = arrestsAtEnd === null ? '' : arrestsAtEnd;
    $('oDist').textContent = d + 'm'; $('oNaira').textContent = '₦' + naira; $('oScore').textContent = s; $('oBest').textContent = best; $('newBest').hidden = !isBest;
    $('oLga').textContent = `📍 ${L.n}` + (runGems ? `  ·  💎 +${runGems}` : ''); rankShowAfterRun();
    $('saveNudge').hidden = !!acct; $('over').hidden = false; refreshMenu();
  }, 650);
}
function updateHud(force) {
  const d = dist() + 'm', n = '₦' + naira, s = String(score());
  if (force || $('distVal').textContent !== d) $('distVal').textContent = d;
  if (force || $('nairaVal').textContent !== n) $('nairaVal').textContent = n;
  if (force || $('scoreVal').textContent !== s) $('scoreVal').textContent = s;
  const mc = $('missionChip');
  if (tgt) { mc.hidden = false; mc.className = 'mission-chip' + (tgt.hidden > 0 ? '' : tgt.gap < 12 ? ' hot' : tgt.gap > 55 ? ' cold' : ''); mc.textContent = tgt.hidden > 0 ? '👮 Next suspect…' : `🎯 Suspect ${Math.round(tgt.gap)}m  ·  👮 ${arrests}`; }
  else if (cop) { mc.hidden = false; mc.className = 'mission-chip' + (cop.gap < 12 ? ' hot' : ''); mc.textContent = `🚨 Police ${Math.max(0, Math.round(cop.gap))}m`; }
  else mc.hidden = true;
  const L = zoneAt(P.z + 20) === 'bridge' ? { n: 'Third Mainland Bridge' } : lgaAt(P.z + 20), lt = '📍 ' + L.n + (inStreet ? ' · ' + inStreet.name : '');
  if ($('lgaChip').textContent !== lt) $('lgaChip').textContent = lt;
  { const j = turnAnim ? -1 : nextJunction(70), tc = $('turnChip'), msg = inStreet && !turnAnim && (backAt(P.z) || backAt(P.z + 50)) ? 'Turning back ahead: go right, then SWIPE RIGHT ▶' : j < 0 ? '' : P.lane === 0 ? '◀ SWIPE LEFT to turn into ' + streetName(j) : '◀ Side street ahead: move to the left lane, then swipe left';
    if (tc.dataset.m !== msg) { tc.dataset.m = msg; tc.textContent = msg; tc.hidden = !msg; } }
  if ($('hintN').textContent !== String(wallet.hints)) $('hintN').textContent = wallet.hints; $('hintBtn').classList.toggle('on', hintT > 0);
  const pw = [];
  if (boostT > 0) pw.push((rideKind === 'okada' ? '🏍️ ' : '🛵 ') + Math.ceil(boostT) + 's'); if (magnetT > 0) pw.push('🧲 ' + Math.ceil(magnetT) + 's'); if (shield) pw.push('🛡️'); if (coinMul > 1) pw.push('💸×2'); if (revives > 0) pw.push('🙏');
  if (runGems) pw.push('💎' + runGems); if (reviveUsed < REVIVE_MAX && revives <= 0) { /* nothing */ }
  const html = pw.map(x => `<span class="pw">${x}</span>`).join(''); if ($('powerRow').innerHTML !== html) $('powerRow').innerHTML = html;
}

// ===================== RENDERING =====================
let SUN_X = 0;
function drawSky() {
  const hy = V.hy, grd = g.createLinearGradient(0, 0, 0, hy + 10);
  grd.addColorStop(0, '#2c2052'); grd.addColorStop(0.45, '#9b4a6e'); grd.addColorStop(0.8, '#f08a5a'); grd.addColorStop(1, rgb(FOG));
  g.fillStyle = grd; g.fillRect(0, 0, V.W, hy + 10);
  const sunX = SUN_X = V.W * 0.68 - V.camX * 4, sunY = hy - V.H * 0.06, sr = V.W * 0.13;
  const glow = g.createRadialGradient(sunX, sunY, sr * 0.3, sunX, sunY, sr * 3);
  glow.addColorStop(0, 'rgba(255,230,150,.9)'); glow.addColorStop(0.3, 'rgba(255,170,90,.45)'); glow.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = glow; g.fillRect(0, 0, V.W, hy + 10);
  g.fillStyle = '#fff1b8'; g.beginPath(); g.arc(sunX, sunY, sr, 0, 7); g.fill();
  // distant skyline (parallax)
  g.fillStyle = 'rgba(70,40,90,.75)';
  for (let i = -2; i < 26; i++) { const w = V.W / 14, h = 18 + rnd(i, 3) * 70, x = i * w - (V.camX * 3 % w) - ((P.z * 0.2) % w) * 0; g.fillRect(x, hy - h, w * 0.8, h + 4); }
  g.fillStyle = 'rgba(95,55,105,.8)';
  for (let i = -2; i < 20; i++) { const w = V.W / 9, h = 10 + rnd(i, 8) * 44, x = i * w - (V.camX * 5 % w); g.fillRect(x, hy - h, w * 0.7, h + 4); }
}
// right-hand scenery is drawn as if the road were at the origin, then slid across by RDX (the camera is shifted instead of every x)
const px = (sd, x) => sd < 0 ? -x : x + (inStreet ? 0 : RDX);
function shiftItems(items, from, dx) { for (let k = from; k < items.length; k++) { const f = items[k].fn; items[k].fn = () => { const c = V.camX; V.camX = c - dx; try { f(); } finally { V.camX = c; } }; } }
let tintNow = [120, 150, 255];
function roadCol(z) {
  if (inStreet) return [80, 74, 70]; const L = lgaAt(z), k = Math.min(0.8, L.pothole * 0.9), a = [64, 62, 70], b = [96, 78, 62]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
function drawTint(dt) {                                                      // each local government area nudges the whole picture towards its own colour
  const t = lgaAt(P.z + 40).tint, r = Math.min(1, dt * 1.2);
  for (let k = 0; k < 3; k++) tintNow[k] += (t[k] - tintNow[k]) * r;
  g.fillStyle = `rgba(${tintNow[0] | 0},${tintNow[1] | 0},${tintNow[2] | 0},0.11)`; g.fillRect(0, 0, V.W, V.H);
}
function drawGround() {
  const hy = V.hy, grd = g.createLinearGradient(0, hy, 0, V.H); grd.addColorStop(0, rgb(FOG)); grd.addColorStop(0.18, '#9c6a58'); grd.addColorStop(1, '#4a3340');
  g.fillStyle = grd; g.fillRect(0, hy, V.W, V.H - hy);
  const N = V.near, Fz = V.view, i0 = Math.floor(V.camZ / SEG), i1 = Math.floor((V.camZ + Fz) / SEG);
  // ---- water under the bridge (drawn first; the deck is painted on top of it) ----
  let bridgeSeen = false;
  for (let i = i0; i <= i1; i++) {
    if (zoneAt(i * SEG + SEG / 2) !== 'bridge') continue; bridgeSeen = true;
    const a = Math.max(i * SEG - V.camZ, N), b = Math.max((i + 1) * SEG - V.camZ + 0.4, N + 0.01);
    poly(g, [[-260, -9, a], [260, -9, a], [260, -9, b], [-260, -9, b]], [18, 84, 112], (a + b) * 0.21);   // less haze than the road, so the lagoon stays blue
  }
  if (bridgeSeen) poly(g, [[-3000, -9, Fz], [3000, -9, Fz], [3000, -9, 4000], [-3000, -9, 4000]], [18, 84, 112], Fz * 0.42);   // open water out to the horizon
  if (bridgeSeen) {   // sun glitter on the water + a darker band under the far shore
    g.fillStyle = 'rgba(70,60,90,.55)'; g.fillRect(0, hy - 2, V.W, 7);
    for (let k = 0; k < 60; k++) {
      const u = rnd(k, 41), y = hy + 6 + u * u * V.H * 0.42, x = SUN_X + (rnd(k, 42) - 0.5) * (26 + (y - hy) * 1.2), w = 8 + (y - hy) * 0.28, sh = 0.28 + 0.3 * Math.sin(T * 2.2 + k * 1.7);
      g.fillStyle = `rgba(255,238,190,${Math.max(0.05, sh)})`; g.fillRect(x - w / 2, y, w, 1.5 + (y - hy) * 0.012);
    }
  }
  // ---- pavements: wide on the street, a narrow footway on the bridge; a bus bay is asphalt with road markings ----
  for (let i = i0; i <= i1; i++) {
    const a = Math.max(i * SEG - V.camZ, N), b = Math.max((i + 1) * SEG - V.camZ + 0.3, N + 0.01); if (b <= N) continue;
    if (isJunction(i)) {                                                                                  // side street: asphalt right across the pavement
      const zc = i * SEG + SEG / 2;
      for (const sd of [-1, 1]) {
        poly(g, [[px(sd, 4.4), 0, a], [px(sd, 72), 0, a], [px(sd, 72), 0, b], [px(sd, 4.4), 0, b]], [66, 64, 74], (a + b) / 2);
        for (let q = 0; q < 9; q++) { const x0 = px(sd, 8 + q * 6), x1 = px(sd, 10.6 + q * 6), aa = Math.max(zc - 0.08 - V.camZ, N), bb = Math.max(zc + 0.08 - V.camZ, N + 0.01); if (bb > N) poly(g, [[x0, 0.01, aa], [x1, 0.01, aa], [x1, 0.01, bb], [x0, 0.01, bb]], [235, 225, 190], (aa + bb) / 2); }
      }
      continue;
    }
    const out = zoneAt(i * SEG + SEG / 2) === 'bridge' ? 5.7 : 8.2, col = out === 5.7 ? [168, 162, 150] : [150, 140, 128], mid = (a + b) / 2, bay = bayAt(i);
    for (const sd of [-1, 1]) {
      if (bay === sd) {
        poly(g, [[px(sd, BAY_X0), 0, a], [px(sd, BAY_X1), 0, a], [px(sd, BAY_X1), 0, b], [px(sd, BAY_X0), 0, b]], [66, 64, 72], mid);                    // the bay itself
        poly(g, [[px(sd, BAY_X1), 0, a], [px(sd, out), 0, a], [px(sd, out), 0, b], [px(sd, BAY_X1), 0, b]], col, mid);                                  // thin pavement behind it
        const wl = px(sd, BAY_X0 + 0.04); poly(g, [[wl - 0.07, 0.01, a], [wl + 0.07, 0.01, a], [wl + 0.07, 0.01, b], [wl - 0.07, 0.01, b]], [240, 240, 235], mid);   // solid white line: no entry
        for (let q = 0; q < 3; q++) { const z0 = i * SEG + 1.5 + q * 4.6, aa = Math.max(z0 - V.camZ, N), bb = Math.max(z0 + 0.35 - V.camZ, N + 0.01); if (bb > N) poly(g, [[px(sd, 5.0), 0.01, aa], [px(sd, 7.3), 0.01, aa], [px(sd, 7.3), 0.01, bb], [px(sd, 5.0), 0.01, bb]], [225, 222, 210], (aa + bb) / 2); }   // bay bars
      } else {
        poly(g, [[px(sd, 4.6), 0, a], [px(sd, out), 0, a], [px(sd, out), 0, b], [px(sd, 4.6), 0, b]], col, mid);
      }
    }
  }
  const k0 = Math.floor(V.camZ / 4) * 4;                                                       // kerbs painted yellow & black
  for (let z = k0; z < V.camZ + Fz; z += 4) {
    const a = Math.max(z - V.camZ, N), b = Math.max(z + 4 - V.camZ, N + 0.01); if (b <= N || isJunction(Math.floor((z + 2) / SEG))) continue; const c = (z / 4) % 2 === 0 ? [240, 200, 40] : [35, 35, 40];
    for (const xs of inStreet ? [[-4.7, -4.4], [4.4, 4.7]] : [[-4.7, -4.4], [4.4, 4.7], [11.3, 11.6], [20.4, 20.7]]) poly(g, [[xs[0], 0.05, a], [xs[1], 0.05, a], [xs[1], 0.05, b], [xs[0], 0.05, b]], c, (a + b) / 2);
  }
  // asphalt drawn in depth slices so fog fades smoothly
  const slices = Math.abs(V.bend) > 0.0002 ? 26 : 14;
  for (let i = 0; i < slices; i++) {
    const a = N + (Fz - N) * Math.pow(i / slices, 1.8), b = N + (Fz - N) * Math.pow((i + 1) / slices, 1.8);
    const rc = roadCol(V.camZ + (a + b) / 2), mz = (a + b) / 2;
    poly(g, [[-4.4, 0, a], [4.4, 0, a], [4.4, 0, b + 0.5], [-4.4, 0, b + 0.5]], rc, mz);                                         // route 0: the road you run on
    if (!inStreet) poly(g, [[11.6, 0, a], [20.4, 0, a], [20.4, 0, b + 0.5], [11.6, 0, b + 0.5]], rc, mz);                                     // route 1: traffic going your way
    if (!inStreet) poly(g, [[4.7, 0.02, a], [11.3, 0.02, a], [11.3, 0.02, b + 0.5], [4.7, 0.02, b + 0.5]], [78, 122, 72], mz);                // the median: grass between the two roads
    if (!inStreet) poly(g, [[4.4, 0.03, a], [4.7, 0.03, a], [4.7, 0.03, b + 0.5], [4.4, 0.03, b + 0.5]], [190, 186, 176], mz);                // median kerbs
    if (!inStreet) poly(g, [[11.3, 0.03, a], [11.6, 0.03, a], [11.6, 0.03, b + 0.5], [11.3, 0.03, b + 0.5]], [190, 186, 176], mz);
  }
  // patched and broken asphalt: the worse the local road, the more patches
  for (let cz = Math.floor(V.camZ / 7); cz * 7 < V.camZ + Fz * 0.8; cz++) {
    const L = lgaAt(cz * 7), a = Math.max(cz * 7 - V.camZ, N), b = Math.max(cz * 7 + 2.2 - V.camZ, N + 0.01); if (b <= N) continue;
    if (rnd(cz, 77) > (inStreet ? 0.6 : L.pothole) * 0.9) continue;
    const x = (rnd(cz, 78) - 0.5) * 7 + (!inStreet && rnd(cz, 79) < 0.3 ? RDX : 0), w = 0.7 + rnd(cz, 80) * 1.2, c = rnd(cz, 81) < 0.5 ? [86, 84, 90] : [44, 42, 50];
    poly(g, [[x - w, 0.02, a], [x + w, 0.02, a], [x + w, 0.02, b], [x - w, 0.02, b]], c, (a + b) / 2);
  }
  // lane dashes
  const start = Math.floor(V.camZ / 6) * 6;
  for (let z = start; z < V.camZ + Fz; z += 6) {
    const a = Math.max(z - V.camZ, N), b = Math.max(z + 2.6 - V.camZ, N + 0.01); if (b <= N || isJunction(Math.floor((z + 1) / SEG))) continue;
    for (const x of inStreet ? [-1.5, 1.5] : [-1.5, 1.5, 14.5, 17.5]) poly(g, [[x - 0.07, 0, a], [x + 0.07, 0, a], [x + 0.07, 0, b], [x - 0.07, 0, b]], [235, 225, 190], (a + b) / 2);
  }
  // zebra crossing + stop line at every junction
  for (let i = i0; i <= i1; i++) {
    if (!isJunction(i)) continue; const z0 = i * SEG;
    for (const ox of [0, RDX]) {
      for (let q = 0; q < 8; q++) { const xa = -4.1 + ox + q * 1.05, a = Math.max(z0 + 1 - V.camZ, N), b = Math.max(z0 + 4.2 - V.camZ, N + 0.01); if (b > N) poly(g, [[xa, 0.02, a], [xa + 0.55, 0.02, a], [xa + 0.55, 0.02, b], [xa, 0.02, b]], [240, 240, 235], (a + b) / 2); }
      const a = Math.max(z0 - 0.5 - V.camZ, N), b = Math.max(z0 - 0.1 - V.camZ, N + 0.01); if (b > N) poly(g, [[-4.4 + ox, 0.02, a], [4.4 + ox, 0.02, a], [4.4 + ox, 0.02, b], [-4.4 + ox, 0.02, b]], [240, 240, 235], (a + b) / 2);
    }
  }
}
function drawCoin(c) {
  const dz = c.z - V.camZ; if (dz < V.near) return;
  const s = V.F / dz, x = SX(c.x, dz), y = SY(c.y, dz), w = s * 0.75 * Math.abs(Math.cos(T * 5 + c.z)) + s * 0.12, h = s * 0.42;
  g.fillStyle = fogged([40, 150, 80], dz); g.fillRect(x - w / 2, y - h / 2, w, h);
  g.fillStyle = fogged([150, 235, 175], dz); g.fillRect(x - w / 2 + 2, y - h / 2 + 2, Math.max(1, w - 4), Math.max(1, h - 4));
  if (w > 14) { g.fillStyle = fogged([30, 110, 60], dz); g.font = `800 ${h * 0.7}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₦', x, y + 1); }
}
function drawPowerup(p) {
  const dz = p.z - V.camZ; if (dz < V.near) return;
  const s = V.F / dz, x = SX(p.x, dz), y = SY(p.y + 0.25 * Math.sin(T * 4), dz), r = s * 0.55;
  if (p.kind === 'gem') {                                                       // 💎 a blue diamond
    g.fillStyle = 'rgba(120,230,255,.35)'; g.beginPath(); g.arc(x, y, r * 1.5, 0, 7); g.fill();
    g.fillStyle = '#35c8ff'; g.beginPath(); g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 0.9, y - r * 0.2); g.lineTo(x, y + r * 1.1); g.lineTo(x - r * 0.9, y - r * 0.2); g.closePath(); g.fill();
    g.fillStyle = '#b8f0ff'; g.beginPath(); g.moveTo(x, y - r * 1.1); g.lineTo(x + r * 0.35, y - r * 0.2); g.lineTo(x, y + r * 0.2); g.lineTo(x - r * 0.35, y - r * 0.2); g.closePath(); g.fill(); return;
  }
  g.fillStyle = 'rgba(255,230,120,.35)'; g.beginPath(); g.arc(x, y, r * 1.4, 0, 7); g.fill();
  g.fillStyle = '#ffd23d'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.font = `${r * 1.25}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.kind === 'magnet' ? '🧲' : p.kind === 'shield' ? '🛡️' : '⚡', x, y + 1);
}
function drawSpeedLines() {
  if (boostT <= 0) return; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const a = rnd(i, Math.floor(T * 20)) * 6.28, r0 = V.H * 0.25, r1 = V.H * (0.45 + rnd(i, 9) * 0.3); g.beginPath(); g.moveTo(V.cx + Math.cos(a) * r0, V.H * 0.55 + Math.sin(a) * r0); g.lineTo(V.cx + Math.cos(a) * r1, V.H * 0.55 + Math.sin(a) * r1); g.stroke(); }
}
function render() {
  g.save();
  if (turnAnim) {                                                              // the world swings away (a left turn) and the new street swings in
    const k = Math.sin(Math.PI * clamp(turnAnim.t / 0.95, 0, 1)), dir = turnAnim.action === 'enter' ? 1 : -1;
    g.translate(V.W / 2 + dir * k * V.W * 0.16, V.H / 2); g.scale(1 + k * 0.36, 1 + k * 0.36); g.translate(-V.W / 2, -V.H / 2);
  }
  if (shake > 0) g.translate((Math.random() - 0.5) * shake * 26, (Math.random() - 0.5) * shake * 26);
  drawSky(); drawGround(); drawHint();
  const items = [], i0 = Math.floor(V.camZ / SEG) - 1, i1 = Math.floor((V.camZ + V.view) / SEG);
  for (let i = i0; i <= i1; i++) { buildingSegment(i, -1, items); const n0 = items.length; buildingSegment(i, 1, items); shiftItems(items, n0, inStreet ? 0 : RDX); if (!inStreet) medianScene(i, items); }
  for (const o of obstacles) if (!o.dead && o.z - V.camZ < V.view) items.push({ z: o.z + o.d / 2, fn: () => drawObstacle(o) });
  for (const c of coins) if (!c.got && c.z - V.camZ < V.view) items.push({ z: c.z, fn: () => drawCoin(c) });
  for (const p of pups) if (!p.got && p.z - V.camZ < V.view) items.push({ z: p.z, fn: () => drawPowerup(p) });
  if (mode === 'scene' && scene) sceneItems(items);
  else {
    if (mode !== 'menu') items.push({ z: P.z, fn: drawPlayer });          // the dashboard shows the character itself
    if (leftBike) items.push({ z: leftBike.z, fn: drawLeftBike });
    if (tgt && tgt.hidden <= 0) items.push({ z: tgt.z, fn: drawTarget });
    if (cop && cop.gap < 7) items.push({ z: P.z - cop.gap, fn: drawCops });
  }
  items.sort((a, b) => b.z - a.z);
  for (const it of items) it.fn();
  drawTint(Math.min(0.05, fdtGlobal));
  drawSpeedLines();
  if (cop && mode === 'play') {                                       // police lights flicker at the screen edges when they are close
    const k = clamp(1 - cop.gap / 24, 0, 1), flick = Math.floor(T * 6) % 2 === 0;
    if (k > 0) { const gl = g.createLinearGradient(flick ? 0 : V.W, 0, flick ? V.W * 0.45 : V.W * 0.55, 0); gl.addColorStop(0, flick ? `rgba(255,50,60,${0.45 * k})` : `rgba(60,90,255,${0.45 * k})`); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, V.W, V.H); }
  }
  while (LATE.length) LATE.pop()();                                   // speech bubbles are drawn last so nothing covers them
  if (flash > 0) { g.fillStyle = `rgba(255,60,90,${flash * 1.4})`; g.fillRect(0, 0, V.W, V.H); }
  if (fade > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, fade / 0.5)})`; g.fillRect(0, 0, V.W, V.H); }
  g.restore();
}

// ===================== INPUT & UI =====================
let sw = null;
cv.addEventListener('pointerdown', e => { audio(); sw = { x: e.clientX, y: e.clientY, done: false }; });
cv.addEventListener('pointermove', e => {
  if (!sw || sw.done || mode !== 'play') return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y, th = 26;
  if (Math.abs(dx) < th && Math.abs(dy) < th) return;
  sw.done = true; if (Math.abs(dx) > Math.abs(dy)) changeLane(dx > 0 ? 1 : -1); else if (dy < 0) jump(); else slide();
});
cv.addEventListener('pointerup', () => { if (sw && !sw.done && mode === 'play') jump(); sw = null; });
cv.addEventListener('pointercancel', () => { sw = null; });
document.addEventListener('keydown', e => {
  const k = e.code;
  if (k === 'KeyH' && mode === 'play') { useHint(); return; }
  if (mode === 'revive') { if (k === 'Enter' || k === 'Space') acceptRevive(); e.preventDefault(); return; }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) e.preventDefault();
  if (mode === 'scene' && (k === 'Enter' || k === 'Space' || k === 'Escape')) { skipScene(); return; }
  if (mode === 'menu' && (k === 'Enter' || k === 'Space') && $('shop').hidden) { dashPlay(); return; }
  if (mode === 'over' && (k === 'Enter' || k === 'Space') && !$('over').hidden) { startGame(); return; }
  if (k === 'KeyP' || k === 'Escape') { togglePause(); return; }
  if (k === 'ArrowLeft' || k === 'KeyA') changeLane(-1); else if (k === 'ArrowRight' || k === 'KeyD') changeLane(1);
  else if (k === 'ArrowUp' || k === 'KeyW' || k === 'Space') jump(); else if (k === 'ArrowDown' || k === 'KeyS') slide();
});
function togglePause() {
  if (mode === 'play') { mode = 'pause'; $('pausePanel').hidden = false; } else if (mode === 'pause') { mode = 'play'; $('pausePanel').hidden = true; last = performance.now(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') togglePause(); });
$('hintBtn').addEventListener('click', useHint); $('reviveYes').addEventListener('click', acceptRevive); $('reviveNo').addEventListener('click', declineRevive);
$('skipBtn').addEventListener('click', skipScene); $('pauseBtn').addEventListener('click', togglePause); $('resumeBtn').addEventListener('click', togglePause);
$('quitBtn').addEventListener('click', () => { mode = 'menu'; reset(); $('pausePanel').hidden = true; $('hud').hidden = true; $('menu').hidden = false; refreshMenu(); });
$('playBtn').addEventListener('click', dashPlay); $('againBtn').addEventListener('click', startGame);
$('menuBtn').addEventListener('click', () => { mode = 'menu'; reset(); $('over').hidden = true; $('menu').hidden = false; refreshMenu(); });
$('soundBtn').addEventListener('click', () => { soundOn = !soundOn; localStorage.setItem('lagosrush-sound', soundOn ? 'on' : 'off'); refreshMenu(); });
$('shareBtn').addEventListener('click', () => {
  const url = location.href.replace(/games\/lagosrush\/.*$/, ''), msg = `🇳🇬 I ran ${dist()}m and grabbed ₦${naira} on LAGOS RUSH! Score: ${score()}. Can you beat me? 🏃🚌 ${url}`;
  if (navigator.share) navigator.share({ text: msg }).catch(() => {}); else window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank');
});
function refreshMenu() { dashRefresh(); }
// ---- main loop ----
let last = performance.now(), fdtGlobal = 0.016;
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (mode === 'scene') V.bend = 0;
  const fdt = dt; fdtGlobal = dt;
  if (mode === 'play') { while (dt > 1e-6) { const h = Math.min(dt, 1 / 60); step(h); dt -= h; if (mode !== 'play') break; } }
  else if (mode === 'scene') stepScene(dt); else if (mode === 'menu' || mode === 'over') stepMenu(dt); else if (mode === 'revive') reviveTick(dt);
  if (fade > 0) fade = Math.max(0, fade - fdt);
  document.body.classList.toggle('playing', mode === 'play' || mode === 'revive');
  render(); if (mode === 'menu') dashFrame(now); requestAnimationFrame(frame);
}
window.addEventListener('resize', () => resize(cv, g));
resize(cv, g); reset(); refreshMenu(); requestAnimationFrame(frame);
