// Online/offline status indicator
const statusDot = document.querySelector('.status-dot');
const statusText = document.querySelector('.status-text');

function updateConnectionStatus() {
  if (navigator.onLine) {
    statusDot.classList.remove('offline');
    statusText.textContent = 'Online';
  } else {
    statusDot.classList.add('offline');
    statusText.textContent = 'Offline';
  }
}
window.addEventListener('online', updateConnectionStatus);
window.addEventListener('offline', updateConnectionStatus);
updateConnectionStatus();

// Install as an app: Android and desktop Chrome give a real prompt; elsewhere show the steps
(function () {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return;   // already installed
  const buttons = [...document.querySelectorAll('.get-app')], help = document.getElementById('installHelp');
  let ask = null;
  buttons.forEach(b => { b.hidden = false; b.addEventListener('click', async () => {
    if (ask) { ask.prompt(); await ask.userChoice; ask = null; return; }
    help.textContent = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? 'On iPhone: open this site in Safari, tap the Share button, then “Add to Home Screen”.'
      : 'Open your browser menu and choose “Install app” or “Add to Home screen”.';
    help.scrollIntoView({ block: 'center' });
  }); });
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', () => { buttons.forEach(b => { b.hidden = true; }); help.textContent = ''; });
})();

// Offline support + automatic updates: see js/update.js

// How to play + What's new (guides live in js/howto.js)
(function () {
  const how = document.getElementById('howBtn'), news = document.getElementById('newsBtn'), dot = document.getElementById('newsDot');
  if (!how || !news || !window.XDHowTo) return;
  const latest = window.XDHowTo.UPDATES[0].date;
  let seen = null; try { seen = localStorage.getItem('xd-updates-seen'); } catch (e) {}
  if (dot && seen !== latest) dot.hidden = false;
  how.addEventListener('click', () => window.XDHowTo.openAll());
  news.addEventListener('click', () => {
    window.XDHowTo.openUpdates();
    try { localStorage.setItem('xd-updates-seen', latest); } catch (e) {}
    if (dot) dot.hidden = true;
  });
})();
