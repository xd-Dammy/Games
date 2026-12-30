// Personal cloud scores. Device-reported, so never used for public rankings.
const { configured, redis, body, userFor } = require('./_lib');
const KEY = /^(2048-best|blocks-best|breakout-best|flap-best|lightsout-cleared|reflex-best|simon-best|snake-best|whack-best|pong-record|(chess|rps|ttt)-scores|(hangman|riddles|wordguess)-stats|(checkers|connect4|sudoku)-wins-\w{1,20})$/;
const total = v => (JSON.stringify(v).match(/\d+/g) || []).reduce((a, n) => a + Number(n), 0);
function better(key, a, b) {                       // a = stored, b = from the device
  if (a === undefined) return b;
  try {
    const x = JSON.parse(a), y = JSON.parse(b);
    if (key === 'reflex-best') return x > 0 && (x < y || !(y > 0)) ? a : b;   // fastest time wins
    return total(x) > total(y) ? a : b;            // highest number, or the fuller record
  } catch (e) { return a; }
}
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!configured()) return res.status(503).json({ error: 'Cloud scores are not available' });
  if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed' });
  try {
    const user = await userFor(req);
    if (!user) return res.status(401).json({ error: 'Log in first' });
    const id = 'xd:scores:' + user.toLowerCase(), saved = JSON.parse(await redis('GET', id) || '{}'), before = { ...saved };
    for (const [k, v] of Object.entries(body(req).scores || {})) if (KEY.test(k) && typeof v === 'string' && v.length <= 500) saved[k] = better(k, saved[k], v);
    const act = 'xd:act:' + user.toLowerCase();                       // recent record changes, newest first
    const changed = [...new Set(Object.keys(saved).filter(k => saved[k] !== before[k] && /[1-9]/.test(saved[k])).map(k => k.split('-')[0]))];
    for (const game of changed.slice(0, 10)) await redis('LPUSH', act, JSON.stringify({ game, t: Date.now() }));
    if (changed.length) await redis('LTRIM', act, 0, 9);
    await redis('SET', id, JSON.stringify(saved));
    return res.status(200).json({ scores: saved });
  } catch (e) { return res.status(500).json({ error: 'Server error' }); }
};
