# GitaSathi Cloudflare Worker — NVIDIA API

## Step 2 OCR backend

- `GET /health` health check
- `POST /api/ocr` accepts one base64 image data URL and a scripture identifier
- NVIDIA hosted multimodal inference via OpenAI-compatible Chat Completions API
- Model default: `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`
- Prompt requests Sanskrit verses only, excluding Hindi commentary
- Uncertain text must be marked `[अस्पष्ट]`; no verse completion from memory
- Input MIME/type/size validation and origin allow-list

Official NVIDIA model page and API example:
https://build.nvidia.com/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning

## Configure secrets and variables

From this directory, install Wrangler if needed:

```bash
npm install --save-dev wrangler
npx wrangler secret put NVIDIA_API_KEY
```

Set these Worker variables in the Cloudflare dashboard or `wrangler.toml`:
- `NVIDIA_MODEL`: defaults to `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`
- `ALLOWED_ORIGIN`: exact GitHub Pages origin, e.g. `https://YOUR-USERNAME.github.io`

Deploy:

```bash
npx wrangler deploy
```

Do not put `NVIDIA_API_KEY` in `wrangler.toml`, frontend JavaScript, or Git.

## API contract

`POST /api/ocr`

```json
{
  "scripture": "bhagavata-purana",
  "imageDataUrl": "data:image/jpeg;base64,..."
}
```

Allowed scripture values:
- `bhagavad-gita`
- `bhagavata-purana`

Successful response:

```json
{
  "text": "देवनागरी संस्कृत पाठ",
  "reference": "",
  "warnings": []
}
```

The Worker intentionally does not translate or explain the verse. Those belong to Step 3.

## Security notes / remaining work
- The Worker rejects origins not listed in `ALLOWED_ORIGIN`.
- API key is read only from `NVIDIA_API_KEY` secret.
- The Worker does not persist uploaded images.
- This MVP does not yet implement robust distributed rate limiting, bot protection, or per-user quotas. Add Cloudflare rate limiting/WAF before public release.
- NVIDIA model availability, rate limits, and pricing/free endpoint access can change. Check the model page and your NVIDIA account before use.
- OCR accuracy for Sanskrit book photography must be evaluated with the user's three sample photographs; it is not guaranteed by the model's OCR label.
