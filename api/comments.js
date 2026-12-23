// Community board. Moderators: set ADMIN_USERS="name1,name2" in Vercel.
const { configured, redis, body, userFor } = require('./_lib');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'Community is not available right now' });
  try {
    const user = await userFor(req), admin = !!user && String(process.env.ADMIN_USERS || '').toLowerCase().split(',').map(s => s.trim()).includes(user.toLowerCase());
    const raw = await redis('LRANGE', 'xd:com', 0, 99) || [];
    if (req.method === 'GET') {
      const rep = admin ? await redis('SMEMBERS', 'xd:rep') || [] : [];
      return res.status(200).json({ user, admin, posts: raw.map(r => JSON.parse(r)).map(p => ({ ...p, reported: rep.includes(p.id) })) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed' });
    if (!user) return res.status(401).json({ error: 'Log in first' });
    const b = body(req), hit = raw.find(r => JSON.parse(r).id === b.id);
    if (b.action === 'report' && hit) await redis('SADD', 'xd:rep', b.id);
    else if (b.action === 'delete' && hit && (admin || JSON.parse(hit).name === user)) await redis('LREM', 'xd:com', 1, hit);
    else if (b.action === 'post') {
      const text = String(b.text || '').trim().slice(0, 300);
      if (!text) return res.status(400).json({ error: 'Write something first' });
      if (!await redis('SET', 'xd:wait:' + user.toLowerCase(), 1, 'NX', 'EX', 20)) return res.status(429).json({ error: 'Wait 20 seconds between posts' });
      await redis('LPUSH', 'xd:com', JSON.stringify({ id: require('crypto').randomBytes(8).toString('hex'), name: user, text, t: Date.now(), admin }));
      await redis('LTRIM', 'xd:com', 0, 99);
    } else return res.status(400).json({ error: 'Could not do that' });
    return res.status(200).json({ ok: true });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
};
