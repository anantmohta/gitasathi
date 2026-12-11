# GitaSathi TTS Worker

This Cloudflare Worker proxies Giggy Sanskrit TTS requests. GitHub Pages is static and must not contain provider secrets.

## Deploy
1. Install Wrangler: `npm install -g wrangler`.
2. From this directory run `wrangler login`.
3. Set your key: `wrangler secret put GIGGY_API_KEY` and paste your Giggy key.
4. Deploy: `wrangler deploy`.
5. Copy the resulting `https://gitasathi-tts.<your-subdomain>.workers.dev` URL.
6. In GitaSathi settings paste that URL, tap connection check, select a Sanskrit voice and save. Leave the API key field blank because the Worker secret is configured.

You may enter a key in the portal instead; it is stored in this browser's localStorage and sent to your Worker per request. Anyone with access to that browser profile can inspect it. Worker secret is recommended, especially for the grandmother's device.

Endpoints: GET /health, GET /voices, POST /speak. Speech is generated on demand; no verse audio files are stored. Only https://anantmohta.github.io is allowed by CORS. Update ALLOWED origins in src/index.js if your Pages hostname differs.
