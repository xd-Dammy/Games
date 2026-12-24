# XD-GameHub
Deploy: replace the files in your existing Vercel project with this folder (same project keeps the same URL). Keep your existing environment variables.
Test locally: `python3 -m http.server`.
After deploy: submit /sitemap.xml in Google Search Console.

## Firebase login
1. Firebase console: create a project, then Authentication > Sign-in method > enable Email/Password.
2. Project settings > General: copy the Web API key.
3. Vercel > Environment Variables: FIREBASE_API_KEY = that key. Keep your Upstash variables. Redeploy.
