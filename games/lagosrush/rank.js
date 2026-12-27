// ===================== rank.js — the RANKING dashboard =====================
// "This device": your own best runs (always works).   "Worldwide": every player's best score, kept by the server (api/leaderboard.js).
// If the server is not set up, the app quietly shows only "This device".
const RANK_API = '../../api/leaderboard';
let rankOnline = null, rankTab = 'world', rankCache = null;
const rankId = (() => { let v = null; try { v = localStorage.getItem('lagosrush-pid'); } catch (e) {} if (!v) { v = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { localStorage.setItem('lagosrush-pid', v); } catch (e) {} } return v; })();
function playerName() { let n = null; try { n = localStorage.getItem('lagosrush-name'); } catch (e) {} if (!n) { n = 'Runner' + (1000 + Math.floor(Math.random() * 9000)); try { localStorage.setItem('lagosrush-name', n); } catch (e) {} } return n; }
function setPlayerName(n) { n = String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16); if (n.length < 2) return false; try { localStorage.setItem('lagosrush-name', n); } catch (e) {} return true; }
const rankEsc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let rankRun = null;
function rankStart() {                                                   // ask the server to time this run
  rankRun = fetch(RANK_API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ((readJSON('lagosrush-acct', null) || {}).token || '') }, body: JSON.stringify({ action: 'start', id: rankId }) }).then(r => r.ok ? r.json() : {}).then(j => j.run).catch(() => null);
}
function rankLocal() { return readJSON('lagosrush-rank', []); }
async function rankSubmit(r) {                                                              // called at the end of every run
  const entry = { name: playerName(), score: r.score, dist: r.dist, char: r.char, lga: r.lga, t: Date.now() };
  const list = Array.isArray(rankLocal()) ? rankLocal() : []; list.push(entry); list.sort((a, b) => b.score - a.score); writeJSON('lagosrush-rank', list.slice(0, 30));
  rankCache = null; window.__lastRank = { local: list.findIndex(x => x === entry) + 1, world: null };
  try {
    const run = await rankRun; rankRun = null;
    const res = await fetch(RANK_API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ((readJSON('lagosrush-acct', null) || {}).token || '') }, body: JSON.stringify({ run, id: rankId, name: entry.name, score: entry.score, dist: entry.dist, char: entry.char, lga: entry.lga }) });
    if (!res.ok) throw new Error('offline'); const j = await res.json(); rankOnline = true; window.__lastRank.world = j.rank || null; rankShowAfterRun();
  } catch (e) { if (rankOnline === null) rankOnline = false; }
}
function rankShowAfterRun() {
  const el = document.getElementById('rankAfter'); if (!el) return; const lr = window.__lastRank; if (!lr) { el.hidden = true; return; }
  el.hidden = false; el.textContent = lr.world ? `🌍 You are #${lr.world} worldwide` : `🏆 #${lr.local} on this device`;
}
async function rankLoadWorld() {
  if (rankCache) return rankCache;
  const res = await fetch(RANK_API + '?id=' + encodeURIComponent(rankId)); if (!res.ok) throw new Error('no server'); rankCache = await res.json(); rankOnline = true; return rankCache;
}
function rankRow(i, e, me) { return `<div class="rk${me ? ' me' : ''}"><b>${i + 1}</b><span class="nm">${rankEsc(e.name)}<small>${rankEsc(e.char || '')}${e.lga ? ' · ' + rankEsc(e.lga) : ''}</small></span><span class="sc">${Number(e.score).toLocaleString('en-US')}</span></div>`; }
async function rankRender() {
  const body = document.getElementById('rankList'), tabs = document.getElementById('rankTabs'), my = playerName();
  document.getElementById('rankName').value = my;
  tabs.innerHTML = [['world', '🌍 Worldwide'], ['mine', '📱 This device']].map(([id, n]) => `<button type="button" class="${rankTab === id ? 'on' : ''}" data-t="${id}">${n}</button>`).join('');
  if (rankTab === 'mine') {
    const l = rankLocal(); body.innerHTML = l.length ? l.slice(0, 20).map((e, i) => rankRow(i, e, i === 0)).join('') : '<p class="rk-empty">Finish a run to get on the board.</p>';
    document.getElementById('rankInfo').textContent = `LGAs discovered: ${readJSON('lagosrush-lga', []).length} / ${LGAS.length}`; return;
  }
  body.innerHTML = '<p class="rk-empty">Loading…</p>';
  try {
    const w = await rankLoadWorld(); body.innerHTML = w.top.length ? w.top.map((e, i) => rankRow(i, e, e.id === rankId)).join('') : '<p class="rk-empty">No scores yet. Be the first!</p>';
    document.getElementById('rankInfo').textContent = w.me ? `Your rank: #${w.me.rank} · best ${Number(w.me.score).toLocaleString('en-US')}` : `${w.count} players`;
  } catch (e) { rankTab = 'mine'; document.getElementById('rankInfo').textContent = 'Worldwide ranking is not available right now. Showing this device.'; rankRender(); }
}
function openRank() { document.getElementById('menu').hidden = true; document.getElementById('rankPanel').hidden = false; rankTab = rankOnline === false ? 'mine' : 'world'; rankRender(); }
function closeRank() { document.getElementById('rankPanel').hidden = true; document.getElementById('menu').hidden = false; }
document.addEventListener('DOMContentLoaded', () => {
  const $$ = id => document.getElementById(id); if (!$$('rankPanel')) return;
  $$('rankBack').addEventListener('click', closeRank);
  $$('rankTabs').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) { rankTab = b.dataset.t; rankRender(); } });
  $$('rankName').addEventListener('change', e => { if (setPlayerName(e.target.value)) toast('Name saved ✅', 'good'); else { e.target.value = playerName(); toast('Name must have 2+ letters', 'bad'); } });
  const ob = $$('openRank'); if (ob) ob.addEventListener('click', openRank);
});
