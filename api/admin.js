// Admin tools. Every action is checked here on the server against ADMIN_USERS.
const { configured, redis, body, userFor } = require('./_lib');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'Not available' });
  try {
    if (req.method === 'GET' && (req.query || {}).public) return res.status(200).json({ off: await redis('SMEMBERS', 'xd:off') || [] });
    const admins = String(process.env.ADMIN_USERS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
    const user = await userFor(req);
    if (!user || !admins.includes(user.toLowerCase())) return res.status(403).json({ error: 'Admins only. Sign in with your admin account.' });
    if (req.method === 'POST') {
      const b = body(req), t = String(b.target || '').toLowerCase();
      if (!/^[a-z0-9_]{1,30}$/.test(t)) return res.status(400).json({ error: 'Bad request' });
      if (b.action === 'suspend') { if (admins.includes(t)) return res.status(400).json({ error: 'You cannot suspend an admin' }); await redis('SADD', 'xd:ban', t); await redis('ZREM', 'xd:lb:ttt', t); await redis('ZREM', 'xd:lb:connect4', t); }
      else if (b.action === 'restore') await redis('SREM', 'xd:ban', t);
      else if (b.action === 'off') await redis('SADD', 'xd:off', t);
      else if (b.action === 'on') await redis('SREM', 'xd:off', t);
      else return res.status(400).json({ error: 'Bad request' });
      return res.status(200).json({ ok: true });
    }
    let cursor = '0', keys = [], rounds = 0;
    do { const [next, found] = await redis('SCAN', cursor, 'MATCH', 'lr:u:*', 'COUNT', 500); cursor = String(next); keys.push(...found); } while (cursor !== '0' && ++rounds < 20);
    const reported = new Set(await redis('SMEMBERS', 'xd:rep') || []), reports = [];
    for (const raw of await redis('LRANGE', 'xd:com', 0, 99) || []) {
      const p = JSON.parse(raw);
      if (reported.has(p.id)) reports.push({ id: p.id, name: p.name, text: p.text });
      for (const c of (await redis('LRANGE', 'xd:cm:' + p.id, 0, 49) || []).map(x => JSON.parse(x))) if (reported.has(c.id)) reports.push({ id: p.id, cid: c.id, name: c.name, text: c.text });
    }
    return res.status(200).json({ players: keys.map(k => k.slice(5)).sort(), banned: await redis('SMEMBERS', 'xd:ban') || [], off: await redis('SMEMBERS', 'xd:off') || [], reports });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
};
