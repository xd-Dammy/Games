// ===================== dash.js — the home DASHBOARD: pick a character (live preview), take boosters on your run, and visit the SHOP =====================
// Loaded before game.js. Everything it needs from the game (OUTFITS, totalNaira, startGame, ...) is looked up when it runs.

// ---------- MARKET catalogue (edit prices and text here) ----------
// Money is slow to earn on purpose, so prices are high. `gems` items cost 💎 diamonds, the rest cost ₦ coins.
const SHOP = [
  { id: 'boost',  icon: '🏍️', name: 'Okada Head Start', price: 600,  desc: 'Start the run on an okada: it carries you over to the safe road for a few seconds.' },
  { id: 'magnet', icon: '🧲', name: 'Jara Magnet',      price: 400,  desc: 'Start with a magnet that pulls nearby naira to you.' },
  { id: 'shield', icon: '🛡️', name: 'Ankara Shield',    price: 500,  desc: 'Start with a shield that absorbs your first crash.' },
  { id: 'double', icon: '💸', name: 'Double Naira',     price: 800,  desc: 'Every naira you pick up in the run counts twice.' },
  { id: 'revive', icon: '🙏', name: 'Second Chance',    gems: 8,     desc: 'Survive one fatal crash for free. Counts as one of your 2 revives per run.' },
];
const HINT_PACKS = [
  { n: 3,  coins: 400 }, { n: 10, coins: 1200 }, { n: 5, gems: 3 }, { n: 20, gems: 10 },
];
const UPGRADES = [
  { id: 'magT',  icon: '🧲', name: 'Magnet Power', prices: [1600, 3200, 6400, 12000],  desc: n => `Magnet lasts ${9 + 3 * n}s → ${9 + 3 * (n + 1)}s` },
  { id: 'boostT', icon: '🏍️', name: 'Okada Power',  prices: [2000, 4000, 7200, 13000], desc: n => `Okada rides last ${5 + 1.5 * n}s → ${5 + 1.5 * (n + 1)}s` },
  { id: 'lucky', icon: '🍀', name: 'Lucky Road',   prices: [2400, 5600, 11000],       desc: n => `Power-ups appear ${n === 0 ? 'a bit' : 'even'} more often on the road` },
];
// Real-money packs (paid in Nigerian naira through Paystack, see js in pay.js and SETUP-LAGOS-RUSH.md)
const PACKS = [
  { id: 'g50',   gems: 50,   ngn: 500,  label: 'Handful of 💎' },
  { id: 'g130',  gems: 130,  ngn: 1000, label: 'Bag of 💎', tag: 'POPULAR' },
  { id: 'g350',  gems: 350,  ngn: 2500, label: 'Box of 💎' },
  { id: 'g800',  gems: 800,  ngn: 5000, label: 'Chest of 💎', tag: 'BEST VALUE' },
  { id: 'c5k',   coins: 5000,  ngn: 500,  label: '₦ Coin bundle' },
  { id: 'c25k',  coins: 25000, ngn: 2000, label: '₦ Coin vault' },
];

// ---------- saved data ----------
const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } };
const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
let inv = Object.assign({ boost: 0, magnet: 0, shield: 0, double: 0, revive: 0 }, readJSON('lagosrush-inv', {}));
let upg = Object.assign({ magT: 0, boostT: 0, lucky: 0 }, readJSON('lagosrush-upg', {}));
let takeOn = Object.assign({ boost: true, magnet: true, shield: true, double: true, revive: true }, readJSON('lagosrush-take', {}));
const saveInv = () => writeJSON('lagosrush-inv', inv), saveUpg = () => writeJSON('lagosrush-upg', upg), saveTake = () => writeJSON('lagosrush-take', takeOn);
const magDur = () => 9 + 3 * upg.magT, boostDur = () => 5 + 1.5 * upg.boostT, luckyBonus = () => 0.03 * upg.lucky;
let coinMul = 1, revives = 0;
// ---------- wallet: 💎 diamonds and 💡 hints. Everyone starts with 10 free hints and 10 diamonds ----------
let wallet = Object.assign({ gems: 10, hints: 10 }, readJSON('lagosrush-wallet', {}));
const walletSave = () => writeJSON('lagosrush-wallet', wallet);
if (!localStorage.getItem('lagosrush-wallet')) walletSave();            // set at the start of every run from what you chose to take

function applyLoadout() {                // called when a run begins: use up the boosters you chose to take
  coinMul = 1; revives = 0; let used = false;
  const use = id => { if (takeOn[id] && inv[id] > 0) { inv[id]--; used = true; return true; } return false; };
  if (use('magnet')) magnetT = magDur();
  if (use('shield')) shield = true;
  if (use('boost')) startBoost('okada');
  if (use('double')) coinMul = 2;
  if (use('revive')) revives = 1;
  if (used) saveInv();
}

// ---------- drawing characters on small canvases (re-uses the game's own box engine) ----------
function withCam(ctx, w, h, fn) {
  const sg = g, sv = Object.assign({}, V), camX = 1.0;
  g = ctx; V.W = w; V.H = h; V.camZ = -6; V.camY = 1.25; V.camX = camX; V.view = 125; V.bend = 0; V.F = h * 1.95; V.hy = h * 0.47; V.cx = w / 2 + camX * V.F / 6;
  try { fn(); } finally { g = sg; Object.assign(V, sv); }
}
const thumbs = {};
function thumb(i) {
  if (thumbs[i]) return thumbs[i];
  const c = document.createElement('canvas'); c.width = 120; c.height = 150; const ctx = c.getContext('2d');
  withCam(ctx, 120, 150, () => drawFrontFigure(OUTFITS[i], 0.6));
  return (thumbs[i] = c.toDataURL());
}

// ---------- the dashboard ----------
let viewIdx = 0, heroCv = null, heroCtx = null, heroDpr = 1, heroW = 0, heroH = 0;
const fmt = n => '₦' + n.toLocaleString('en-US');
function setView(i) { viewIdx = (i + OUTFITS.length) % OUTFITS.length; if (unlocked.includes(viewIdx)) { outfit = viewIdx; store.set('lagosrush-outfit', outfit); } dashRefresh(); }

function dashRefresh() {
  if (!heroCv) {
    heroCv = $('heroCv'); heroCtx = heroCv.getContext('2d'); viewIdx = outfit;
    $('prevChar').addEventListener('click', () => setView(viewIdx - 1)); $('nextChar').addEventListener('click', () => setView(viewIdx + 1));
    $('shopBtn').addEventListener('click', () => openShop()); $('shopBack').addEventListener('click', closeShop);
    $('shopTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { shopTab = b.dataset.t; renderShop(); } });
    $('shopList').addEventListener('click', onShopClick);
    $('loadout').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (!b) return; takeOn[b.dataset.id] = !takeOn[b.dataset.id]; saveTake(); renderLoadout(); });
    $('soundBtn').addEventListener('click', () => { /* game.js toggles the sound; we only refresh the label */ setTimeout(() => { $('soundBtn').textContent = soundOn ? '🔊' : '🔇'; }, 0); });
  }
  const o = OUTFITS[viewIdx] || OUTFITS[0], has = unlocked.includes(viewIdx);
  $('bestVal').textContent = best.toLocaleString('en-US'); $('totalVal').textContent = fmt(totalNaira); $('walletLine').textContent = '💎 ' + wallet.gems + ' · 💡 ' + wallet.hints; $('soundBtn').textContent = soundOn ? '🔊' : '🔇';
  $('heroName').textContent = o.name;
  $('heroRole').textContent = o.role || '🏃 Everyday runner';
  $('charInfo').textContent = o.blurb || 'Just run, dodge the danfos and collect naira.';
  $('heroLock').hidden = has; $('heroLock').textContent = '🔒 ' + priceTxt(o);
  const strip = $('outfits'); strip.innerHTML = '';
  OUTFITS.forEach((c, i) => {
    const b = document.createElement('button'), own = unlocked.includes(i);
    b.className = 'tb' + (i === viewIdx ? ' sel' : '') + (own ? '' : ' locked'); b.setAttribute('aria-label', c.name);
    b.innerHTML = `<img src="${thumb(i)}" alt=""><span>${c.name.replace('Officer ', '')}</span>${own ? '' : '<i>🔒</i>'}`;
    b.addEventListener('click', () => setView(i)); strip.appendChild(b); if (i === viewIdx) setTimeout(() => b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }), 0);
  });
  const pb = $('playBtn');
  if (has) { pb.textContent = '▶ PLAY'; pb.classList.remove('buy'); }
  else { pb.textContent = (canBuy(o) ? '🔓 BUY ' : '🔒 ') + priceTxt(o); pb.classList.add('buy'); }
  renderLoadout(); if (!$('shop').hidden) renderShop();
}
const priceTxt = o => o.gems ? '💎' + o.gems : fmt(o.price);
const canBuy = o => o.gems ? wallet.gems >= o.gems : totalNaira >= o.price;
function dashPlay() {
  const o = OUTFITS[viewIdx];
  if (unlocked.includes(viewIdx)) { outfit = viewIdx; store.set('lagosrush-outfit', outfit); startGame(); return; }
  if (canBuy(o)) {
    if (o.gems) { wallet.gems -= o.gems; walletSave(); } else totalNaira -= o.price;
    unlocked.push(viewIdx); outfit = viewIdx;
    store.set('lagosrush-naira', totalNaira); localStorage.setItem('lagosrush-unlocked', JSON.stringify(unlocked)); store.set('lagosrush-outfit', outfit);
    dashRefresh(); toast('NEW CHARACTER! 🎉 ' + o.name, 'good');
  } else { $('playBtn').textContent = o.gems ? 'Need 💎' + (o.gems - wallet.gems) + ' more' : 'Need ' + fmt(o.price - totalNaira) + ' more'; setTimeout(dashRefresh, 1400); }
}
function renderLoadout() {
  const owned = SHOP.filter(s => inv[s.id] > 0), box = $('loadout');
  if (!owned.length) { box.innerHTML = '<button class="ld-empty" type="button" onclick="document.getElementById(\'shopBtn\').click()">🛒 Boosters make runs easier — visit the Shop</button>'; return; }
  box.innerHTML = '<span class="ld-label">TAKE ON THIS RUN</span>' + owned.map(s => `<button type="button" class="ld${takeOn[s.id] ? ' on' : ''}" data-id="${s.id}" title="${s.name}">${s.icon}<b>×${inv[s.id]}</b></button>`).join('');
}
// live animated hero (only while the menu is showing)
function dashFrame(now) {
  if (!heroCv || $('menu').hidden || !$('shop').hidden) return;
  const w = heroCv.clientWidth, h = heroCv.clientHeight; if (!w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (heroW !== w || heroH !== h || heroDpr !== dpr) { heroW = w; heroH = h; heroDpr = dpr; heroCv.width = Math.round(w * dpr); heroCv.height = Math.round(h * dpr); }
  heroCtx.setTransform(dpr, 0, 0, dpr, 0, 0); heroCtx.clearRect(0, 0, w, h);
  const gl = heroCtx.createRadialGradient(w / 2, h * 0.8, 4, w / 2, h * 0.8, w * 0.42); gl.addColorStop(0, 'rgba(255,210,61,.35)'); gl.addColorStop(1, 'rgba(255,210,61,0)');
  heroCtx.fillStyle = gl; heroCtx.fillRect(0, 0, w, h);
  const has = unlocked.includes(viewIdx); if (!has) heroCtx.filter = 'brightness(.55) saturate(.6)';
  withCam(heroCtx, w, h, () => drawFrontFigure(OUTFITS[viewIdx], now / 1000));
  heroCtx.filter = 'none';
}

// ---------- the MARKET ----------
let shopTab = 'boost';
function openShop(tab) { if (tab) shopTab = tab; $('menu').hidden = true; $('shop').hidden = false; renderShop(); }
function closeShop() { $('shop').hidden = true; $('menu').hidden = false; dashRefresh(); }
const gemFmt = n => '💎' + n.toLocaleString('en-US');
function renderShop() {
  $('shopNaira').textContent = fmt(totalNaira); $('shopGems').textContent = gemFmt(wallet.gems);
  $('shopTabs').innerHTML = [['boost', '🛒 Boosters'], ['hint', '💡 Hints'], ['upg', '⬆️ Upgrades'], ['money', '💎 Diamonds']].map(([id, n]) => `<button type="button" class="${shopTab === id ? 'on' : ''}" data-t="${id}">${n}</button>`).join('');
  const list = $('shopList'), can = (c, g) => g != null ? wallet.gems >= g : totalNaira >= c;
  if (shopTab === 'boost') {
    list.innerHTML = SHOP.map(s => `<div class="item"><div class="ic">${s.icon}</div><div class="tx"><b>${s.name}</b><span>${s.desc}</span><em>You have ${inv[s.id]}</em></div><button type="button" class="buy${s.gems ? ' gem' : ''}" data-buy="${s.id}"${can(s.price, s.gems) ? '' : ' disabled'}>${s.gems ? gemFmt(s.gems) : fmt(s.price)}</button></div>`).join('');
  } else if (shopTab === 'hint') {
    list.innerHTML = `<div class="note">💡 A hint lights up the safest lane for 7 seconds. Press the 💡 button (or H) while running. You have <b>${wallet.hints}</b>. Everyone starts with 10 free.</div>` +
      HINT_PACKS.map((h, k) => `<div class="item"><div class="ic">💡</div><div class="tx"><b>${h.n} Hints</b><span>${h.gems ? 'Pay with diamonds' : 'Pay with naira'}</span></div><button type="button" class="buy${h.gems ? ' gem' : ''}" data-hint="${k}"${can(h.coins, h.gems) ? '' : ' disabled'}>${h.gems ? gemFmt(h.gems) : fmt(h.coins)}</button></div>`).join('');
  } else if (shopTab === 'upg') {
    list.innerHTML = UPGRADES.map(u => {
      const n = upg[u.id], max = u.prices.length, pips = Array.from({ length: max }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('');
      const btn = n >= max ? '<button type="button" class="buy" disabled>MAX</button>' : `<button type="button" class="buy" data-upg="${u.id}"${totalNaira < u.prices[n] ? ' disabled' : ''}>${fmt(u.prices[n])}</button>`;
      return `<div class="item"><div class="ic">${u.icon}</div><div class="tx"><b>${u.name}</b><span>${n >= max ? 'Fully upgraded!' : u.desc(n)}</span><div class="pips">${pips}</div></div>${btn}</div>`;
    }).join('');
  } else {
    const on = typeof payReady === 'function' && payReady();
    list.innerHTML = `<div class="note">${on ? 'Pay securely with your card, bank transfer or USSD (Paystack). Diamonds are added right after payment.' : '💳 Real-money purchases open soon. You can already earn 💎 for free: discover each Lagos LGA, and pick up diamonds on the road.'}</div>` +
      PACKS.map(k => `<div class="item"><div class="ic">${k.gems ? '💎' : '🪙'}</div><div class="tx"><b>${k.gems ? gemFmt(k.gems) : fmt(k.coins)}${k.tag ? ` <small class="tag">${k.tag}</small>` : ''}</b><span>${k.label}</span></div><button type="button" class="buy money" data-pack="${k.id}"${on ? '' : ' disabled'}>NGN ${k.ngn.toLocaleString('en-US')}</button></div>`).join('');
  }
}
function onShopClick(e) {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.buy) {
    const s = SHOP.find(x => x.id === b.dataset.buy);
    if (s.gems) { if (wallet.gems < s.gems) return; wallet.gems -= s.gems; walletSave(); } else { if (totalNaira < s.price) return; totalNaira -= s.price; store.set('lagosrush-naira', totalNaira); }
    inv[s.id]++; takeOn[s.id] = true; saveInv(); saveTake(); sfx.coin(); toast(s.icon + ' ' + s.name + ' bought!', 'good');
  } else if (b.dataset.hint) {
    const h = HINT_PACKS[+b.dataset.hint];
    if (h.gems) { if (wallet.gems < h.gems) return; wallet.gems -= h.gems; walletSave(); } else { if (totalNaira < h.coins) return; totalNaira -= h.coins; store.set('lagosrush-naira', totalNaira); }
    wallet.hints += h.n; walletSave(); sfx.coin(); toast(`💡 +${h.n} hints!`, 'good');
  } else if (b.dataset.upg) {
    const u = UPGRADES.find(x => x.id === b.dataset.upg), n = upg[u.id]; if (n >= u.prices.length || totalNaira < u.prices[n]) return;
    totalNaira -= u.prices[n]; upg[u.id]++; store.set('lagosrush-naira', totalNaira); saveUpg(); sfx.power(); toast(u.icon + ' ' + u.name + ' level ' + upg[u.id] + '!', 'good');
  } else if (b.dataset.pack) {
    const k = PACKS.find(x => x.id === b.dataset.pack); if (typeof buyWithMoney === 'function') buyWithMoney(k); return;
  } else return;
  renderShop();
}

// All characters on their own screen; choosing one returns to the menu, where locked ones can be unlocked as before
document.addEventListener('DOMContentLoaded', function () {
  const menu = $('menu'), page = document.createElement('div'), open = document.createElement('button');
  const css = document.createElement('style');
  css.textContent = '#outfits,#prevChar,#nextChar{display:none!important}#charPage{position:fixed;inset:0;z-index:60;background:#020617;overflow:auto;padding:max(16px,env(safe-area-inset-top)) 14px 24px;color:#fff;text-align:center}#charPage[hidden]{display:none}#charPage .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;max-width:640px;margin:14px auto}#charPage .card,#charsBtn,#charBack{background:#0B1220;border:1px solid #00B4FF66;border-radius:14px;color:#fff;font-weight:700;padding:10px}#charPage .sel{border:2px solid #0066FF}#charPage canvas{width:100%;height:170px;display:block}#charsBtn{margin:6px auto;display:block}';
  document.head.append(css);
  open.type = 'button'; open.id = 'charsBtn'; open.textContent = '👥 All characters'; $('heroRole').after(open);
  page.id = 'charPage'; page.hidden = true; document.body.append(page);
  open.addEventListener('click', () => {
    page.innerHTML = '<button type="button" id="charBack">← Back</button><h2>Characters</h2><div class="grid"></div>'; page.hidden = false;
    page.querySelector('#charBack').onclick = () => { page.hidden = true; };
    OUTFITS.forEach((c, i) => {
      const b = document.createElement('button'), cv = document.createElement('canvas'), own = unlocked.includes(i);
      b.type = 'button'; b.className = 'card' + (i === viewIdx ? ' sel' : ''); b.append(cv, (own ? '' : '🔒 ') + c.name);
      b.onclick = () => { page.hidden = true; setView(i); }; page.querySelector('.grid').append(b);
      cv.width = cv.clientWidth * 2; cv.height = cv.clientHeight * 2;
      const x = cv.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0); if (!own) x.filter = 'brightness(.55)';
      withCam(x, cv.clientWidth, cv.clientHeight, () => drawFrontFigure(c, 1));
    });
  });
});
