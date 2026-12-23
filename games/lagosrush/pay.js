// ===================== pay.js — buying 💎 / ₦ with real money (Paystack) =====================
// OFF until you fill in your own Paystack public key. See SETUP-LAGOS-RUSH.md for the 10-minute setup.
// The browser NEVER decides what you receive: after payment it asks our server (api/paystack-verify.js) which verifies the payment with Paystack.
const PAY = { enabled: false, publicKey: '', verifyUrl: '../../api/paystack-verify' };
const payReady = () => PAY.enabled && !!PAY.publicKey;
function loadScript(src) { return new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
async function buyWithMoney(pack) {
  if (!payReady()) { toast('Payments are not switched on yet', 'bad'); return; }
  if (!acct) { toast('Create a free account first, so your purchase can never be lost', 'bad'); openAcct(); return; }
  try { await loadScript('https://js.paystack.co/v1/inline.js'); } catch (e) { toast('Could not reach the payment service', 'bad'); return; }
  const ref = 'LR' + Date.now() + Math.random().toString(36).slice(2, 8), email = (localStorage.getItem('lagosrush-email') || (rankId + '@players.xdarcade.app'));
  PaystackPop.setup({
    key: PAY.publicKey, email, amount: pack.ngn * 100, currency: 'NGN', ref, metadata: { pack: pack.id, player: rankId },
    callback: resp => { verifyPayment(resp.reference, pack); }, onClose: () => {},
  }).openIframe();
}
async function verifyPayment(ref, pack) {
  try {
    const r = await fetch(PAY.verifyUrl + '?reference=' + encodeURIComponent(ref) + '&pack=' + encodeURIComponent(pack.id), { headers: { Authorization: 'Bearer ' + acct.token } }), j = await r.json();
    if (!j.ok) throw new Error(j.error || 'failed');
    await acctPull(false);                                         // the purchase is kept on your account; this collects it into your wallet
    renderShop();
  } catch (e) { toast('Payment received but not confirmed yet. Contact support with ref ' + ref, 'bad'); }
}
