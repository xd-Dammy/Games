// Public player profile: username, preset avatar and short bio. Never returns email or phone.
const { configured, redis, body, userFor } = require('./_lib');
const AVATARS = ['🎮', '🚀', '🦁', '🐯', '🦅', '🏎️', '👾', '🔥', '⚽', '👑'];
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'Profiles are not available' });
  try {
    const user = await userFor(req), admin = !!user && String(process.env.ADMIN_USERS || '').toLowerCase().split(',').map(s => s.trim()).includes(user.toLowerCase());
    const b = req.method === 'POST' ? body(req) : {}, name = String(b.name || (req.query || {}).name || user || '');
    if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) return res.status(400).json({ error: 'Player not found' });
    const key = 'lr:u:' + name.toLowerCase(), u = await redis('HMGET', key, 'name', 'av', 'bio', 'pic');
    if (!u || !u[0]) return res.status(404).json({ error: 'Player not found' });
    const own = !!user && user.toLowerCase() === name.toLowerCase();
    if (req.method === 'POST') {
      if (!own && !admin) return res.status(403).json({ error: 'You can only edit your own profile' });
      const av = own && AVATARS.includes(b.avatar) ? b.avatar : (own ? AVATARS[0] : u[1] || AVATARS[0]);
      const bio = own ? String(b.bio || '').trim().slice(0, 160) : '';        // moderators can only clear a bio
      const sent = String(b.pic || '');
      const pic = !own ? '' : b.pic === undefined ? u[3] || '' : sent.length <= 30000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(sent) ? sent : '';
      await redis('HSET', key, 'av', av, 'bio', bio, 'pic', pic);
      return res.status(200).json({ ok: true });
    }
    return res.status(200).json({ name: u[0], avatar: u[1] || AVATARS[0], bio: u[2] || '', pic: u[3] || '', avatars: AVATARS, own, admin });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
};
