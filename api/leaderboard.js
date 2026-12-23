// Vercel serverless function: worldwide ranking for Lagos Rush.
// Needs a Redis database (free): Vercel dashboard → Storage → Upstash Redis. It adds UPSTASH_REDIS_REST_URL / _TOKEN (or KV_REST_API_URL / _TOKEN).
// Without it this function answers 503 and the app just shows the "This device" ranking.
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL, TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = async (...cmd) => { const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }); const j = await r.json(); if (j.error) throw new Error(j.error); return j.result; };
const clean = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 16);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('Access-Control-Allow-Origin', '*');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'ranking storage not configured' });
  try {
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      if (b.action === 'start') {                                         // one ticket per run, timed by the server
        const run = require('crypto').randomBytes(16).toString('hex');
        await redis('SET', 'lr:run:' + run, Date.now(), 'EX', 7200);
        return res.status(200).json({ run });
      }
      const id = String(b.id || '').slice(0, 40), name = clean(b.name), score = Math.floor(Number(b.score)), dist = Math.floor(Number(b.dist));
      if (!id || name.length < 2 || !(score >= 0) || score > 5_000_000 || !(dist >= 0) || score > dist * 3 + 500000) return res.status(400).json({ error: 'bad score' });   // basic sanity check, not cheat-proof
      if (id.startsWith('u:') && id !== 'u:' + String(await require('./_lib').userFor(req)).toLowerCase()) return res.status(401).json({ error: 'log in again' });
      const run = String(b.run || '');
      const began = /^[a-f0-9]{32}$/.test(run) ? await redis('GETDEL', 'lr:run:' + run) : null;      // usable once
      const secs = (Date.now() - Number(began)) / 1000;
      if (!began || dist > secs * 90 + 100 || score > secs * 250 + 1000) return res.status(400).json({ error: 'run not verified' });
      await redis('ZADD', 'lr:board', 'GT', score, id);
      await redis('HSET', 'lr:meta', id, JSON.stringify({ name, char: String(b.char || '').slice(0, 20), lga: String(b.lga || '').slice(0, 24), dist }));
      const rank = await redis('ZREVRANK', 'lr:board', id);
      return res.status(200).json({ ok: true, rank: rank === null ? null : rank + 1 });
    }
    const id = String(req.query.id || '').slice(0, 40);
    const flat = await redis('ZREVRANGE', 'lr:board', 0, 24, 'WITHSCORES'), ids = flat.filter((_, i) => i % 2 === 0);
    const metas = ids.length ? await redis('HMGET', 'lr:meta', ...ids) : [];
    const top = ids.map((pid, i) => { let m = {}; try { m = JSON.parse(metas[i]) || {}; } catch (e) {} return { id: pid === id ? id : undefined, name: m.name || 'Runner', char: m.char, lga: m.lga, score: Number(flat[i * 2 + 1]) }; });
    const count = await redis('ZCARD', 'lr:board'); let me = null;
    if (id) { const rk = await redis('ZREVRANK', 'lr:board', id), sc = await redis('ZSCORE', 'lr:board', id); if (rk !== null) me = { rank: rk + 1, score: Number(sc) }; }
    return res.status(200).json({ top, count, me });
  } catch (e) { return res.status(500).json({ error: 'ranking error' }); }
};
