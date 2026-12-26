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
      return res.status(200).json({ user, admin, posts: await Promise.all(raw.slice(0, 30).map(async r => {
        const p = JSON.parse(r), likes = await redis('SMEMBERS', 'xd:like:' + p.id) || [], cm = await redis('LRANGE', 'xd:cm:' + p.id, 0, 49) || [];
        return { ...p, reported: rep.includes(p.id), likes: likes.length, liked: likes.includes(user), comments: cm.map(c => JSON.parse(c)).map(c => ({ ...c, reported: rep.includes(c.id) })) };
      })) });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed' });
    if (!user) return res.status(401).json({ error: 'Log in first' });
    const b = body(req), hit = raw.find(r => JSON.parse(r).id === b.id);
    if (['like', 'comment', 'uncomment', 'flag'].includes(b.action)) {
      if (!hit) return res.status(404).json({ error: 'That post is gone' });
      const likes = 'xd:like:' + b.id, list = 'xd:cm:' + b.id;
      if (b.action === 'like') { if (await redis('SADD', likes, user) === 0) await redis('SREM', likes, user); }
      else if (b.action === 'comment') {
        const text = String(b.text || '').trim().slice(0, 200);
        if (!text) return res.status(400).json({ error: 'Write something first' });
        if (!await redis('SET', 'xd:cwait:' + user.toLowerCase(), 1, 'NX', 'EX', 8)) return res.status(429).json({ error: 'Wait a few seconds' });
        await redis('RPUSH', list, JSON.stringify({ id: require('crypto').randomBytes(8).toString('hex'), name: user, text }));
        await redis('LTRIM', list, -50, -1);
      } else {
        const c = (await redis('LRANGE', list, 0, 49) || []).find(x => JSON.parse(x).id === b.cid);
        if (c && b.action === 'flag') await redis('SADD', 'xd:rep', b.cid);
        else if (c && (admin || JSON.parse(c).name === user)) await redis('LREM', list, 1, c);
      }
    }
    else if (b.action === 'report' && hit) await redis('SADD', 'xd:rep', b.id);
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
