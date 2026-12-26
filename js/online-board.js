// Online play for Chess and Checkers. Uses the page's own rules; does nothing unless the address has ?online
(function () {
  const chess = location.pathname.includes('chess'), game = chess ? 'chess' : 'checkers', main = document.querySelector('main');
  const box = document.createElement('div'); box.className = 'online-box'; main.prepend(box);
  const css = document.createElement('style'); css.textContent = `
.online-box{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;width:100%;max-width:360px;margin:8px auto 14px}
.online-box>p{width:100%;margin:0;text-align:center;font-weight:700}.online-box>p:empty{display:none}
.online-box>[hidden]{display:none!important}
.online-box button,.online-box a{flex:1 1 40%;display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 16px;border:1px solid #00B4FF66;border-radius:14px;background:#0B1220;color:#fff;font:700 1rem system-ui,sans-serif;text-decoration:none}
.online-box button:first-of-type,.online-box>a:only-child{background:linear-gradient(135deg,#0066FF,#00B4FF);border:0}
.online-box input{flex:1 1 55%;min-width:0;min-height:48px;border-radius:14px;border:1px solid #00B4FF66;background:#020617;color:#fff;text-align:center;font-size:16px;letter-spacing:2px;text-transform:uppercase}
.online-box input+button{flex:1 1 30%}`; document.head.append(css);
  if (!new URLSearchParams(location.search).has('online')) { box.innerHTML = '<a href="?online=1">🌐 Play a friend online</a>'; return; }
  box.innerHTML = '<p role="status"></p><button type="button">＋ Create room</button><input maxlength="6" placeholder="Room code" aria-label="Room code"><button type="button">Join</button><a href="' + location.pathname + '">← Back to offline</a>';
  const [msg, make, code, join] = box.children, say = t => { msg.textContent = t; };
  document.querySelectorAll('.mode-toggle, #undoBtn, #resetBtn, .scoreboard').forEach(e => { e.style.display = 'none'; });
  let me, done = 0, sending = false, joined = false;
  mode = '2p'; newGame();
  const local = chess ? play : finishMove, slot = 'xd-room-' + game;
  let round = 0;
  const wa = document.createElement('a'); wa.textContent = 'Invite on WhatsApp'; wa.target = '_blank'; wa.rel = 'noopener'; wa.hidden = true; box.append(wa);
  const again = document.createElement('button'); again.type = 'button'; again.textContent = 'Rematch'; again.hidden = true; box.append(again);
  again.onclick = () => api({ action: 'rematch', code: me.code, key: me.key }).then(() => { again.textContent = 'Waiting for friend…'; }).catch(e => say(e.message));
  const mine = () => joined && !sending && done % 2 === me.seat;
  const onMove = m => { if (!mine()) return; local(m); sending = true; push(JSON.stringify(m)); };
  if (chess) play = onMove; else finishMove = onMove;
  document.addEventListener('click', e => { if (e.target.closest('#board, #promo') && !mine()) { e.stopPropagation(); e.preventDefault(); } }, true);
  async function api(data) {
    const r = await fetch('/api/room' + (data.action ? '' : '?' + new URLSearchParams(data)), data.action ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {});
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Error(j.error || 'No connection'); return j;
  }
  async function push(move) {                       // retries so a weak signal does not lose the move
    try { await api({ action: 'move', code: me.code, key: me.key, move }); done++; sending = false; }
    catch (e) { say(e.message + '. Retrying…'); setTimeout(() => push(move), 3000); }
  }
  async function poll() {
    if (!sending && !document.hidden) try {
      const j = await api({ code: me.code, key: me.key }); joined = j.joined; again.hidden = !joined;
      if (j.round !== round) { round = j.round; done = 0; newGame(); again.textContent = 'Rematch'; }
      while (!sending && done < j.moves.length) {   // apply the friend's move only if the rules allow it
        const found = (chess ? legal(S) : genMoves(board, turn)).find(m => JSON.stringify(m) === j.moves[done]);
        if (!found) return say('The boards no longer match. Start a new room.');
        local(found); done++;
      }
      wa.hidden = joined; wa.href = 'https://wa.me/?text=' + encodeURIComponent('Play ' + game + ' with me on XD-GameHub: ' + location.origin + location.pathname + '?online=1&join=' + me.code);
      say(!joined ? 'Room code: ' + me.code + '. Send it to your friend.' : 'You are ' + (chess ? ['White', 'Black'] : ['Red', 'Black'])[me.seat] + (done % 2 === me.seat ? '. Your turn.' : '. Friend’s turn.'));
    } catch (e) { say(e.message); }
    setTimeout(poll, 2000);
  }
  async function enter(data) { try { me = await api(data); if (me.game !== game) return say('That code is for another game.'); try { sessionStorage.setItem(slot, JSON.stringify(me)); } catch (e) {} make.hidden = code.hidden = join.hidden = true; poll(); } catch (e) { say(e.message); } }
  box.querySelector('a').onclick = () => sessionStorage.removeItem(slot);
  const invite = new URLSearchParams(location.search).get('join');
  if (invite) { sessionStorage.removeItem(slot); history.replaceState(null, '', '?online=1'); enter({ action: 'join', code: invite }); }
  else try { me = JSON.parse(sessionStorage.getItem(slot)); if (me) { make.hidden = code.hidden = join.hidden = true; poll(); } } catch (e) {}   // rejoin after a refresh
  make.onclick = () => enter({ action: 'create', game });
  join.onclick = () => enter({ action: 'join', code: code.value.trim() });
})();
