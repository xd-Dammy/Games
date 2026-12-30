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
    const lk = name.toLowerCase(), saved = JSON.parse(await redis('GET', 'xd:scores:' + lk) || '{}');
    const lagos = Number(await redis('ZSCORE', 'lr:board', 'u:' + lk)) || 0;
    const wins = (Number(await redis('ZSCORE', 'xd:lb:ttt', u[0])) || 0) + (Number(await redis('ZSCORE', 'xd:lb:connect4', u[0])) || 0);
    const records = Object.entries(saved).filter(([, v]) => /[1-9]/.test(v)).map(([k, v]) => {
      let text = v;
      try { const o = JSON.parse(v); if (o && typeof o === 'object') text = Object.entries(o).map(([a, b]) => a + ' ' + b).join(', '); } catch (e) {}
      return { key: k, text: String(text).slice(0, 80) };
    });
    const games = new Set(records.map(r => r.key.split('-')[0])); if (lagos) games.add('lagosrush');
    // XP: mostly from device-reported records, so it is for personal progress, not prizes
    const xp = games.size * 100 + wins * 50 + Math.min(1000, Math.floor(lagos / 20)), level = 1 + Math.floor(Math.sqrt(xp / 100));
    const badges = [['First Game', games.size >= 1], ['Explorer: 5 games', games.size >= 5], ['All-Rounder: 12 games', games.size >= 12], ['Lagos Hustler', lagos >= 2000], ['Lagos Legend', lagos >= 10000], ['First online win', wins >= 1], ['Champion: 10 online wins', wins >= 10]].filter(b => b[1]).map(b => b[0]);
    const recent = (await redis('LRANGE', 'xd:act:' + lk, 0, 9) || []).map(x => JSON.parse(x));
    return res.status(200).json({ stats: { level, xp, next: level * level * 100, games: games.size, wins, lagos }, records, badges, recent, name: u[0], avatar: u[1] || AVATARS[0], bio: u[2] || '', pic: u[3] || '', avatars: AVATARS, own, admin });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
};
