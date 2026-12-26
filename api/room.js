// Online rooms for turn-based games. A player is a seat (0 or 1) proved by a random key.
const { configured, redis, body, userFor } = require('./_lib');
const rand = n => require('crypto').randomBytes(n).toString('hex');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const send = (s, j) => res.status(s).json(j), no = m => send(400, { error: m });
  if (!configured()) return send(503, { error: 'Online play is not available' });
  try {
    const q = req.method === 'POST' ? body(req) : req.query;
    if (q.top === 'ttt' || q.top === 'connect4') {
      const flat = await redis('ZREVRANGE', 'xd:lb:' + q.top, 0, 49, 'WITHSCORES') || [], top = [];
      for (let i = 0; i < flat.length; i += 2) top.push({ name: flat[i], score: Number(flat[i + 1]) });
      return send(200, { top });
    }
    if (q.action === 'create') {
      if (!['ttt', 'connect4', 'rps', 'chess', 'checkers'].includes(q.game)) return no('Unknown game');
      const code = rand(3).toUpperCase(), key = rand(16);
      if (!await redis('SET', 'xd:room:' + code, JSON.stringify({ game: q.game, host: key, user: await userFor(req) }), 'NX', 'EX', 3600)) return no('Try again');
      return send(200, { code, key, seat: 0, game: q.game });
    }
    const code = String(q.code || '').toUpperCase();
    const raw = /^[0-9A-F]{6}$/.test(code) && await redis('GET', 'xd:room:' + code);
    if (!raw) return no('Room not found or expired');
    const room = JSON.parse(raw), gk = 'xd:room:' + code + ':g', nk = 'xd:room:' + code + ':n', n = Number(await redis('GET', nk)) || 0, mk = 'xd:room:' + code + ':m' + n;   // n = match number
    if (q.action === 'join') {
      const key = rand(16);
      if (!await redis('SET', gk, key, 'NX', 'EX', 3600)) return no('That room is full');
      const who = await userFor(req);
      if (who) await redis('SET', gk + 'u', who, 'EX', 3600);
      return send(200, { code, key, seat: 1, game: room.game });
    }
    const guest = await redis('GET', gk), seat = q.key && q.key === room.host ? 0 : q.key && q.key === guest ? 1 : -1;
    if (seat < 0) return no('You are not in this room');
    if (q.action === 'rematch') {                                      // both players must ask
      const vk = 'xd:room:' + code + ':v' + n;
      await redis('SADD', vk, seat); await redis('EXPIRE', vk, 3600);
      if (await redis('SCARD', vk) === 2) await redis('SET', nk, n + 1, 'EX', 3600);
      return send(200, { ok: true });
    }
    const moves = (await redis('LRANGE', mk, 0, -1) || []).map(m => JSON.parse(m));
    // The server replays the moves itself, so a win cannot simply be claimed
    async function record() {
      const c4 = room.game === 'connect4', w = c4 ? 7 : 3, h = c4 ? 6 : 3, need = c4 ? 4 : 3, cells = [];
      (await redis('LRANGE', mk, 0, -1) || []).map(x => JSON.parse(x)).forEach(({ s, m }) => { let p = m; if (c4) { p = 35 + m; while (cells[p] !== undefined) p -= 7; } cells[p] = s; });
      const line = (x, y, dx, dy) => Array.from({ length: need }, (_, k) => { const a = x + dx * k, b = y + dy * k; return a >= 0 && a < w && b >= 0 && b < h ? cells[b * w + a] : undefined; });
      let won;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = line(x, y, dx, dy); if (l[0] !== undefined && l.every(v => v === l[0])) won = l[0]; }
      const other = await redis('GET', gk + 'u');
      if (won === undefined || !room.user || !other || room.user === other) return;             // both signed in, two accounts
      if (!await redis('SET', mk + ':won', 1, 'NX', 'EX', 3600)) return;
      const winner = won ? other : room.user, day = 'xd:pair:' + room.game + ':' + [room.user, other].sort().join(':') + ':' + new Date().toISOString().slice(0, 10);
      const count = await redis('INCR', day); await redis('EXPIRE', day, 90000);
      if (count <= 5) await redis('ZINCRBY', 'xd:lb:' + room.game, 1, winner);                  // limits win farming between friends
    }
    if (q.action === 'move') {
      const board = room.game === 'chess' || room.game === 'checkers', m = board ? String(q.move || '') : Number(q.move), mine = moves.filter(x => x.s === seat).length, theirs = moves.length - mine;
      const limit = { ttt: 9, connect4: 7, rps: 3 }[room.game];
      let ok = !!guest && Number.isInteger(m) && m >= 0 && m < limit;
      if (board) ok = !!guest && m.length > 0 && m.length <= 800 && moves.length % 2 === seat && moves.length < 600;
      else if (room.game === 'rps') ok = ok && mine <= theirs;                         // one choice per round
      else ok = ok && moves.length % 2 === seat && moves.filter(x => x.m === m).length < (room.game === 'ttt' ? 1 : 6);
      if (!ok) return no('Not your turn');
      const slot = room.game === 'rps' ? seat + '-' + mine : moves.length;       // stops double taps
      if (await redis('SET', mk + ':' + slot, 1, 'NX', 'EX', 3600)) { await redis('RPUSH', mk, JSON.stringify({ s: seat, m })); for (const k of [mk, 'xd:room:' + code, gk, nk]) await redis('EXPIRE', k, 3600); }
      if (room.game === 'ttt' || room.game === 'connect4') await record();
      return send(200, { ok: true });
    }
    if (room.game !== 'rps') return send(200, { joined: !!guest, round: n, moves: moves.map(x => x.m) });
    const a = moves.filter(x => x.s === 0).map(x => x.m), b = moves.filter(x => x.s === 1).map(x => x.m), k = Math.min(a.length, b.length);
    return send(200, { joined: !!guest, round: n, rounds: a.slice(0, k).map((x, i) => [x, b[i]]), waiting: (seat ? b : a).length > k });   // choices stay hidden until both are in
  } catch (e) { return send(500, { error: 'Server error' }); }
};
