// Vercel serverless function: confirms a Paystack payment and tells the app what was bought.
// Env vars (Vercel → Settings → Environment Variables):  PAYSTACK_SECRET_KEY   and a Redis database (Upstash/KV) so one payment can only be used ONCE.
const PACKS = {   // the server is the source of truth for prices: keep in step with PACKS in dash.js
  g50: { gems: 50, ngn: 500 }, g130: { gems: 130, ngn: 1000 }, g350: { gems: 350, ngn: 2500 }, g800: { gems: 800, ngn: 5000 },
  c5k: { coins: 5000, ngn: 500 }, c25k: { coins: 25000, ngn: 2000 },
};
const { configured, redis, userFor } = require('./_lib');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.PAYSTACK_SECRET_KEY; if (!secret || !configured()) return res.status(503).json({ ok: false, error: 'payments not configured' });
  const user = await userFor(req); if (!user) return res.status(401).json({ ok: false, error: 'log in first' });
  const reference = String(req.query.reference || ''), pack = PACKS[String(req.query.pack || '')];
  if (!/^[A-Za-z0-9_-]{6,80}$/.test(reference) || !pack) return res.status(400).json({ ok: false, error: 'bad request' });
  try {
    const r = await fetch('https://api.paystack.co/transaction/verify/' + encodeURIComponent(reference), { headers: { Authorization: 'Bearer ' + secret } }), j = await r.json();
    const d = j && j.data; if (!j.status || !d || d.status !== 'success' || d.currency !== 'NGN' || d.amount !== pack.ngn * 100) return res.status(402).json({ ok: false, error: 'payment not verified' });
    let meta = d.metadata || {}; if (typeof meta === 'string') meta = JSON.parse(meta || '{}');
    // the payment must have been started by this player, for this pack, in this game
    if (!reference.startsWith('LR') || String(meta.player).toLowerCase() !== 'u:' + user.toLowerCase() || meta.pack !== String(req.query.pack)) return res.status(403).json({ ok: false, error: 'payment does not match this account' });
    const lk = user.toLowerCase();
    // one atomic step: mark the reference used AND credit it, so a crash cannot lose a purchase
    const done = await redis('EVAL', "if redis.call('SET',KEYS[1],ARGV[1],'NX') then redis.call('HINCRBY',KEYS[2],ARGV[2],ARGV[3]) redis.call('RPUSH',KEYS[3],ARGV[4]) return 1 end return 0",
      3, 'lr:paid:ref:' + reference, 'lr:paid:' + lk, 'lr:ledger:' + lk, user, pack.gems ? 'gems' : 'coins', pack.gems || pack.coins, JSON.stringify({ ref: reference, pack: String(req.query.pack), ngn: pack.ngn, at: Date.now() }));
    if (done !== 1) return res.status(409).json({ ok: false, error: 'already used' });
    return res.status(200).json({ ok: true });
  } catch (e) { return res.status(500).json({ ok: false, error: 'verify error' }); }
};
