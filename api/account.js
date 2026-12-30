// Vercel serverless function: player accounts + cloud save for Lagos Rush (needs the same Redis database as the ranking, see SETUP-LAGOS-RUSH.md).
// POST { action: 'register' | 'login' | 'load' | 'save' | 'claim' | 'logout', ... }
// Passwords are never stored: only a salted scrypt hash. A login gives a random token that the app keeps on the phone.
const crypto = require('crypto');
const { configured, redis, body, bearer, userFor } = require('./_lib');
const NAME = /^[A-Za-z0-9_]{3,16}$/, DAYS90 = 60 * 60 * 24 * 90;
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const KEYS = ['lagosrush-naira', 'lagosrush-best', 'lagosrush-unlocked', 'lagosrush-outfit', 'lagosrush-wallet', 'lagosrush-inv', 'lagosrush-upg', 'lagosrush-take', 'lagosrush-lga', 'lagosrush-name', 'lagosrush-rank'];
const newToken = async name => { const t = crypto.randomBytes(24).toString('hex'); await redis('SET', 'lr:tok:' + t, name, 'EX', DAYS90); return t; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ key: process.env.FIREBASE_API_KEY || 'AIzaSyCfK1kjbnJ-wVC0CF9YP9PuaXjBTvfByE4' });   // a Firebase web key is public
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!configured()) return res.status(503).json({ error: 'Database not connected to this deployment' });
  const b = body(req), act = String(b.action || '');
  try {
    if (act === 'firebase') {                       // Firebase proves who the player is; we keep our own username and session
      const r = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + (process.env.FIREBASE_API_KEY || 'AIzaSyCfK1kjbnJ-wVC0CF9YP9PuaXjBTvfByE4'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: String(b.idToken || '') }) });
      const who = r.ok ? (((await r.json()).users || [])[0] || {}) : {}, uid = who.localId;
      if (!uid) return res.status(401).json({ error: 'Please log in again' });
      let name = await redis('GET', 'lr:fb:' + uid);
      if (!name) {
        const want = String(b.name || '').trim();
        if (!want) return res.status(200).json({ needName: true });
        if (!NAME.test(want)) return res.status(400).json({ error: 'Name: 3 to 16 letters, numbers or _' });
        const lk = want.toLowerCase(), key = 'lr:u:' + lk;
        if (await redis('HSETNX', key, 'name', want) !== 1) {          // taken: only its owner can link it
          const fails = await redis('INCR', 'lr:fail:' + lk); if (fails === 1) await redis('EXPIRE', 'lr:fail:' + lk, 900);
          const u = await redis('HMGET', key, 'salt', 'hash');
          if (fails > 8 || !u[0] || !u[1] || hashPw(String(b.oldPassword || ''), u[0]) !== u[1]) return res.status(409).json({ error: 'Name taken. If it is yours, enter its old password.' });
        }
        if (await redis('HSETNX', key, 'fb', uid) !== 1) return res.status(409).json({ error: 'That name is already linked' });
        name = (await redis('HMGET', key, 'name'))[0];
        await redis('HDEL', key, 'salt', 'hash');
        await redis('SET', 'lr:fb:' + uid, name);
      }
      return res.status(200).json({ ok: true, name, token: await newToken(name) });
    }
    const user = await userFor(req); if (!user) return res.status(401).json({ error: 'Please log in again' });
    if (act === 'delete') {
      if (!user) return res.status(401).json({ error: 'Log in first' });
      const lk = user.toLowerCase(), key = 'lr:u:' + lk, fb = (await redis('HMGET', key, 'fb'))[0];
      for (const raw of await redis('LRANGE', 'xd:com', 0, 99) || []) {
        const p = JSON.parse(raw), list = 'xd:cm:' + p.id;
        if (p.name === user) { await redis('LREM', 'xd:com', 1, raw); await redis('DEL', list, 'xd:like:' + p.id); continue; }
        await redis('SREM', 'xd:like:' + p.id, user);
        for (const c of await redis('LRANGE', list, 0, 49) || []) if (JSON.parse(c).name === user) await redis('LREM', list, 1, c);
      }
      await redis('ZREM', 'lr:board', 'u:' + lk); await redis('HDEL', 'lr:meta', 'u:' + lk);
      await redis('ZREM', 'xd:lb:ttt', user); await redis('ZREM', 'xd:lb:connect4', user);
      await redis('DEL', 'lr:save:' + lk, 'xd:scores:' + lk, 'xd:act:' + lk);
      await redis('HDEL', key, 'fb', 'av', 'bio', 'pic', 'salt', 'hash');
      if (fb) await redis('DEL', 'lr:fb:' + fb);
      await redis('SADD', 'xd:ban', lk);          // ends every session and stops anyone else taking the name
      return res.status(200).json({ ok: true });
    }
    const lk = user.toLowerCase();
    if (act === 'load') {
      const raw = await redis('GET', 'lr:save:' + lk), paid = await redis('HGETALL', 'lr:paid:' + lk) || [];
      let save = null, updated = 0; try { const o = raw ? JSON.parse(raw) : null; if (o) { save = o.data; updated = o.updated; } } catch (e) { /* ignore */ }
      const p = {}; for (let i = 0; i < paid.length; i += 2) p[paid[i]] = Number(paid[i + 1]) || 0;
      return res.status(200).json({ ok: true, name: user, save, updated, paid: p });
    }
    if (act === 'save') {
      const d = b.data; if (!d || typeof d !== 'object') return res.status(400).json({ error: 'bad data' });
      const clean = {}; let size = 0;
      for (const k of KEYS) if (typeof d[k] === 'string' && d[k].length <= 12000) { clean[k] = d[k]; size += d[k].length; }
      if (size > 40000) return res.status(413).json({ error: 'too big' });
      const updated = Date.now(); await redis('SET', 'lr:save:' + lk, JSON.stringify({ data: clean, updated }));
      return res.status(200).json({ ok: true, updated });
    }
    if (act === 'claim') {                                                                       // diamonds / coins that were paid for are kept here until the app collects them
      const paid = await redis('HGETALL', 'lr:paid:' + lk) || [], p = {}; for (let i = 0; i < paid.length; i += 2) p[paid[i]] = Number(paid[i + 1]) || 0;
      if (p.gems || p.coins) { await redis('HINCRBY', 'lr:paid:' + lk, 'gems', -(p.gems || 0)); await redis('HINCRBY', 'lr:paid:' + lk, 'coins', -(p.coins || 0)); }
      return res.status(200).json({ ok: true, gems: p.gems || 0, coins: p.coins || 0 });
    }
    if (act === 'logout') { await redis('DEL', 'lr:tok:' + bearer(req)); return res.status(200).json({ ok: true }); }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) { return res.status(500).json({ error: 'server error' }); }
};
