// ===================== account.js — sign up / log in, and the CLOUD SAVE =====================
// Your naira, diamonds, hints, boosters, upgrades, characters and best score are kept on the phone AND, once you are logged in, in the cloud
// (api/account.js). Every change is sent to the cloud a few seconds later, so a new phone or cleared browser never loses anything.
const ACCT_KEYS = ['lagosrush-naira', 'lagosrush-best', 'lagosrush-unlocked', 'lagosrush-outfit', 'lagosrush-wallet', 'lagosrush-inv', 'lagosrush-upg', 'lagosrush-take', 'lagosrush-lga', 'lagosrush-name', 'lagosrush-rank'];
const ACCT_API = '../../api/account';
const rawGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const rawSet = Storage.prototype.setItem;                                   // the real setItem (changes made by the cloud save itself must not count as "unsaved")
let acct = readJSON('lagosrush-acct', null), acctSync = Object.assign({ at: 0, dirty: 0 }, readJSON('lagosrush-sync', {})), acctTimer = null, acctBusy = false;
const acctSaveSync = () => rawSet.call(localStorage, 'lagosrush-sync', JSON.stringify(acctSync));

async function acctCall(action, extra) {
  const res = await fetch(ACCT_API, { method: 'POST', keepalive: true, headers: Object.assign({ 'Content-Type': 'application/json' }, acct ? { Authorization: 'Bearer ' + acct.token } : {}), body: JSON.stringify(Object.assign({ action }, extra || {})) });
  let j = {}; try { j = await res.json(); } catch (e) { /* ignore */ }
  if (!res.ok) { const e = new Error(j.error || 'Something went wrong'); e.status = res.status; throw e; } return j;
}
const acctCollect = () => { const o = {}; for (const k of ACCT_KEYS) { const v = rawGet(k); if (v != null) o[k] = v; } return o; };
function acctScore(o) {                                                      // a rough "how much progress is this" number
  try {
    const un = JSON.parse(o['lagosrush-unlocked'] || '[0]'), w = JSON.parse(o['lagosrush-wallet'] || '{}'), inv = JSON.parse(o['lagosrush-inv'] || '{}');
    return (+o['lagosrush-naira'] || 0) + (+o['lagosrush-best'] || 0) / 10 + (un.length - 1) * 1000 + ((w.gems || 10) - 10) * 20 + Object.values(inv).reduce((a, b) => a + b, 0) * 100;
  } catch (e) { return 0; }
}
function acctMarkDirty() {                                                   // called automatically whenever the game saves anything
  if (!acct) return; acctSync.dirty = 1; acctSaveSync(); clearTimeout(acctTimer); acctTimer = setTimeout(acctPush, 4000); acctStatus();
}
Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === localStorage && typeof k === 'string' && ACCT_KEYS.includes(k)) acctMarkDirty(); };

async function acctPush() {
  if (!acct || acctBusy) return; acctBusy = true;
  try { const j = await acctCall('save', { data: acctCollect() }); acctSync.at = j.updated; acctSync.dirty = 0; acctSaveSync(); acctStatus('✅ Saved to your account'); }
  catch (e) { if (e.status === 401) acctLogout(true); else acctStatus('⚠️ Could not save yet. Will retry.'); }
  acctBusy = false;
}
function acctApply(j) {                                                      // replace this phone's progress with the account's, then reload so the game sees it
  for (const k of ACCT_KEYS) { if (j.save && j.save[k] != null) rawSet.call(localStorage, k, j.save[k]); else try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  acctSync = { at: j.updated || 0, dirty: 0 }; acctSaveSync(); location.reload();
}
async function acctPull(first) {
  if (!acct) return;
  let j; try { j = await acctCall('load'); } catch (e) { if (e.status === 401) acctLogout(true); return; }
  if (j.paid && (j.paid.gems || j.paid.coins)) {                             // diamonds / coins that were paid for
    try { const c = await acctCall('claim'); if (c.gems) wallet.gems += c.gems; if (c.coins) { totalNaira += c.coins; store.set('lagosrush-naira', totalNaira); } walletSave(); toast(c.gems ? `💎 +${c.gems} added from your purchase!` : `🪙 +₦${c.coins} added!`, 'cash'); dashRefresh(); } catch (e) { /* try again next time */ }
  }
  const local = acctCollect();
  if (!j.save) { clearTimeout(acctTimer); await acctPush(); return; }          // a brand-new account: upload this phone's progress (and wait for it)
  if (first || acctSync.at === 0) {
    const ls = acctScore(local), cs = acctScore(j.save);
    if (Math.abs(ls - cs) < 1) { acctSync = { at: j.updated || 0, dirty: 0 }; acctSaveSync(); return; }      // already identical
    if (ls <= 50) return acctApply(j);                                       // a fresh phone: take the account's progress
    if (cs <= 50) { await acctPush(); return; }
    if (confirm(`This phone has progress (score ${Math.round(ls)}) and your account has progress (score ${Math.round(cs)}).\n\nOK = use the ACCOUNT's progress\nCancel = use THIS PHONE's progress (the account is overwritten)`)) return acctApply(j);
    await acctPush(); return;
  }
  if (j.updated > acctSync.at) { if (!acctSync.dirty || confirm('Your account has newer progress from another phone.\n\nOK = use the newer account progress\nCancel = keep this phone and overwrite the account')) return acctApply(j); }
  if (acctSync.dirty) await acctPush();
}
function acctLogout(expired) {
  if (acct) { try { acctCall('logout').catch(() => {}); } catch (e) { /* ignore */ } }
  acct = null; try { localStorage.removeItem('lagosrush-pid'); localStorage.removeItem('lagosrush-acct'); } catch (e) { /* ignore */ } acctSync = { at: 0, dirty: 0 }; acctSaveSync();
  if (expired) { acctRender(); toast('Please log in again', 'bad'); } else setTimeout(() => location.reload(), 500);
}
async function acctAuth(mode, name, pw) {
  const j = await acctCall(mode, { name, password: pw });
  acct = { name: j.name, token: j.token }; rawSet.call(localStorage, 'lagosrush-acct', JSON.stringify(acct)); rawSet.call(localStorage, 'lagosrush-pid', 'u:' + j.name.toLowerCase()); rawSet.call(localStorage, 'lagosrush-name', j.name);
  acctSync = { at: 0, dirty: 0 }; acctSaveSync();
  await acctPull(true); location.reload();                                   // (acctPull reloads by itself when it applies the cloud save)
}
function acctStatus(msg) { const el = document.getElementById('acctMsg'); if (el && msg) el.textContent = msg; const b = document.getElementById('openAcct'); if (b) b.textContent = acct ? '👤 ' + acct.name : '👤 Account'; }
let acctMode = 'register';
function acctRender() {
  const $$ = id => document.getElementById(id); acctStatus();
  $$('acctOut').hidden = !!acct; $$('acctIn').hidden = !acct;
  if (acct) { $$('acctWho').textContent = acct.name; $$('acctMsg').textContent = acctSync.dirty ? '⏳ Waiting to save…' : '✅ Everything is saved to your account'; }
  $$('acctTabs').innerHTML = [['register', 'Create account'], ['login', 'Log in']].map(([id, n]) => `<button type="button" class="${acctMode === id ? 'on' : ''}" data-m="${id}">${n}</button>`).join('');
  $$('acctGo').textContent = acctMode === 'register' ? 'Create my account' : 'Log in';
  $$('acctPw').autocomplete = acctMode === 'register' ? 'new-password' : 'current-password';
}
function openAcct() { if (!acct) { location.href = '../../account.html'; return; } document.getElementById('menu').hidden = true; document.getElementById('acctPanel').hidden = false; document.getElementById('acctErr').textContent = ''; acctRender(); }
function closeAcct() { document.getElementById('acctPanel').hidden = true; document.getElementById('menu').hidden = false; }
document.addEventListener('DOMContentLoaded', () => {
  const $$ = id => document.getElementById(id); if (!$$('acctPanel')) return;
  acctStatus();
  const o = $$('openAcct'); if (o) o.addEventListener('click', openAcct); const n = $$('saveNudge'); if (n) n.addEventListener('click', () => { $$('over').hidden = true; $$('menu').hidden = false; openAcct(); });
  $$('acctBack').addEventListener('click', closeAcct);
  $$('acctTabs').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (b) { acctMode = b.dataset.m; $$('acctErr').textContent = ''; acctRender(); } });
  $$('acctGo').addEventListener('click', async () => {
    const name = $$('acctName').value.trim(), pw = $$('acctPw').value; $$('acctErr').textContent = ''; $$('acctGo').disabled = true;
    try { await acctAuth(acctMode, name, pw); } catch (e) { $$('acctErr').textContent = e.status === 503 ? 'Accounts are not available right now. Your progress is still saved on this phone.' : e.message; }
    $$('acctGo').disabled = false;
  });
  $$('acctSave').addEventListener('click', () => { clearTimeout(acctTimer); acctPush().then(acctRender); });
  $$('acctOutBtn').addEventListener('click', () => { if (confirm('Log out? Your progress stays safe in your account.')) acctLogout(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && acct && acctSync.dirty) acctPush(); else if (!document.hidden && acct) acctPull(false); });
  window.addEventListener('pagehide', () => { if (acct && acctSync.dirty) acctPush(); });
  if (acct) acctPull(false);
});
