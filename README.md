# GitaSathi (गीतासाथी)

A mobile-first Sanskrit reading companion for **Shrimad Bhagavad Gita** and **Shrimad Bhagavat Mahapuran**.

## Current milestone: Step 2 — Image upload and Sanskrit OCR

Implemented:
- Responsive, Hindi-first reading interface
- Scripture selector for both supported texts
- Camera and gallery image selection
- Image preview, rotation, removal, validation, and JPEG preparation
- OCR request integration through a Cloudflare Worker
- Editable Sanskrit transcription output and uncertainty warnings
- PWA manifest and service-worker shell caching

Not implemented yet: Hindi translation and explanation, Sanskrit pronunciation/audio, saved shlokas, and reading history.

## Frontend deployment — GitHub Pages

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Choose branch `main` and folder `/(root)`, then save.
4. The site should be available at `https://anantmohta.github.io/gitasathi/` after deployment.

## Backend — Cloudflare Worker

The backend source is in `backend/`. It exposes:
- `GET /health`
- `POST /api/ocr`

It calls NVIDIA's OpenAI-compatible API. The default model is
`nvidia/nemotron-3-nano-omni-30b-a3b-reasoning`.

Before OCR can work:
1. Deploy the Worker from `backend/`.
2. Add `NVIDIA_API_KEY` as a Cloudflare Worker secret. Never commit this key or place it in frontend code.
3. Set Worker variable `ALLOWED_ORIGIN` to `https://anantmohta.github.io`.
4. Set `NVIDIA_MODEL` if you choose a different model supported by your NVIDIA account.
5. Add the deployed Worker URL to `API_BASE_URL` in `js/config.js`, then commit that change.

See [backend/README.md](backend/README.md) for commands and the API contract.

## Local development

Serve this directory with any static HTTP server. For example:

```bash
npx serve .
```

Open the local URL shown by the server. Service workers require HTTPS or localhost.

## Privacy and limitations

- The frontend sends the selected image to the configured Worker for OCR; this MVP does not store uploaded images.
- The NVIDIA key must remain a Cloudflare secret and must never be exposed in GitHub Pages code.
- Rate limiting, bot protection, and per-user quotas still need to be configured before broad public release.
- Actual OCR accuracy and NVIDIA model access have not yet been validated end-to-end. Check your NVIDIA account for current model availability, limits, and pricing.
