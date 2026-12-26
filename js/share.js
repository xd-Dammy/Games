// "Beat my score" sharing on game pages
(function () {
  const spot = document.querySelector('.game-header') || (document.getElementById('playBtn') || {}).parentNode;
  if (!spot) return;
  const id = location.pathname.split('/').filter(x => x && !x.includes('.')).pop();
  const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Share';
  b.style.cssText = 'background:#0066FF;border:0;border-radius:8px;color:#fff;padding:8px 14px;margin:4px;font-weight:700';
  b.onclick = () => {
    const best = localStorage.getItem((id === 'lightsout' ? 'lightsout-cleared' : id + '-best'));
    const title = (document.title.split(/[|—–]| - /)[0] || 'this game').trim();
    const text = (best && Number(best) ? 'My best on ' + title + ' is ' + best + (id === 'reflex' ? ' ms' : '') + '. Can you beat it?' : 'Play ' + title + ' with me on XD-GameHub!');
    const url = location.origin + location.pathname;
    if (navigator.share) navigator.share({ text, url }).catch(() => {});
    else open('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url));
  };
  spot.append(b);
})();
