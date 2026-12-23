# Lagos Rush: switching on the online parts

The game works fully without any of this. These two features need a small server, which Vercel gives you free.

## 1. Worldwide ranking (about 5 minutes, free)

1. In your Vercel project open **Storage** and create an **Upstash Redis** database (free plan is enough). Connect it to this project.
   Vercel adds the environment variables `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
2. Redeploy. The file `api/leaderboard.js` is picked up automatically.
3. Open Lagos Rush, finish a run, open **Ranking**. The **Worldwide** tab now works.

If the database is missing, the app quietly shows only the **This device** ranking.

**Honest limit:** the browser sends its own score, so a determined cheater can fake one. The server rejects impossible scores but is not cheat-proof.
For a fully fair board you would need to replay each run on the server.

## 2. Accounts and cloud save (uses the same database as the ranking)

Nothing more to set up if you did step 1. The file `api/account.js` is picked up automatically.

* Players choose a name and a password in the **Account** screen. Passwords are never stored: only a salted scrypt hash.
* Their naira, 💎, hints, boosters, upgrades and characters are copied to the cloud a few seconds after every change, and restored when they log in on any phone.
* There is **no email**, so a forgotten password cannot be reset. (Adding email sign-in would be the next step.)
* After 8 wrong passwords a name is locked for 15 minutes.
* **Honest limit:** the cloud save is kept by the app, so a determined player could edit their own save. Money you receive for real payments is safe, because it is credited by the server.
  A fully cheat-proof wallet would mean the server deciding every purchase and every run, which is a bigger project.

## 3. Buying 💎 and ₦ with real money (Paystack)

Nothing is charged until you finish these steps.

1. Create a **Paystack** business account (paystack.com) and get your **public key** and **secret key**.
2. In Vercel → Settings → Environment Variables add `PAYSTACK_SECRET_KEY` (your secret key). Keep it secret: never put it in the game files.
   The payments function also needs the same Redis database as above, so that one payment can only be used once. Players must be logged in to buy: the purchase is credited to their account on the server and collected into the game from there, so it can never be lost.
3. In `games/lagosrush/pay.js` set `enabled: true` and `publicKey: 'pk_live_...'`.
4. Test with Paystack **test keys** first (`pk_test_...` and `sk_test_...`) and Paystack test cards.
5. The prices live in two places that must match: `PACKS` in `games/lagosrush/dash.js` and `PACKS` in `api/paystack-verify.js`.

How it stays safe: the game never decides what you receive. After payment it asks `api/paystack-verify.js`, which checks the payment with Paystack
(paid, in NGN, the right amount, not used before) and only then tells the game how many 💎 to add.

Things to know:
* This was written without access to your Paystack account, so please test it end to end with test keys before going live.
* Diamonds and the wallet are stored on the player's phone. A player who clears their browser data loses them. Accounts and a server-side wallet would be the next step.
* If you later put the app in the Apple App Store or Google Play, their own payment rules apply to digital items.
