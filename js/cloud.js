// Keeps a signed-in player's high scores on their account
(function () {
  const KEY = /-(best|cleared|record|scores|stats)$|-wins-/, skip = /^lagosrush/;   // Lagos Rush has its own save
  let acct; try { acct = JSON.parse(localStorage.getItem('lagosrush-acct')); } catch (e) {}
  if (!acct) return;
  const mine = () => Object.keys(localStorage).filter(k => KEY.test(k) && !skip.test(k));
  try {                                            // never give one player's scores to the next
    const owner = localStorage.getItem('xd-cloud-owner');
    if (owner && owner !== acct.name) mine().forEach(k => localStorage.removeItem(k));
    localStorage.setItem('xd-cloud-owner', acct.name);
  } catch (e) { return; }
  function sync() {
    const scores = Object.fromEntries(mine().map(k => [k, localStorage.getItem(k)]));
    fetch('/api/scores', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + acct.token }, body: JSON.stringify({ scores }) })
      .then(r => r.ok ? r.json() : null).then(j => j && Object.entries(j.scores).forEach(([k, v]) => localStorage.setItem(k, v)) || dispatchEvent(new Event('xdsync'))).catch(() => {});
  }
  sync();
  document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
  addEventListener('pagehide', sync);
})();
