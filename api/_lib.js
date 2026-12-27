// shared helpers for the serverless functions (files starting with _ are not exposed as URLs)
// Vercel may add a prefix to these names when a database is connected, so match by ending
const env = (...ends) => { for (const e of ends) { const k = Object.keys(process.env).find(n => n.endsWith(e)); if (k && process.env[k]) return process.env[k]; } };
const URL_ = env('UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL'), TOKEN = env('UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN');
exports.configured = () => !!(URL_ && TOKEN);
exports.redis = async (...cmd) => {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
};
exports.body = req => { try { return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) { return {}; } };
exports.bearer = req => (String((req.headers && req.headers.authorization) || '').match(/^Bearer ([a-f0-9]{48})$/) || [])[1];
exports.userFor = async req => { const t = exports.bearer(req); const name = t ? await exports.redis('GET', 'lr:tok:' + t) : null;
  return name && await exports.redis('SISMEMBER', 'xd:ban', name.toLowerCase()) === 1 ? null : name; };   // suspended accounts count as signed out
