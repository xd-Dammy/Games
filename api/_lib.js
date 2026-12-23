// shared helpers for the serverless functions (files starting with _ are not exposed as URLs)
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL, TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
exports.configured = () => !!(URL_ && TOKEN);
exports.redis = async (...cmd) => {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j.result;
};
exports.body = req => { try { return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); } catch (e) { return {}; } };
exports.bearer = req => (String((req.headers && req.headers.authorization) || '').match(/^Bearer ([a-f0-9]{48})$/) || [])[1];
exports.userFor = async req => { const t = exports.bearer(req); return t ? await exports.redis('GET', 'lr:tok:' + t) : null; };
