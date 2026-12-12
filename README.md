# GitaSathi (गीतासाथी)

GitaSathi is a mobile-first Sanskrit scripture reader and Progressive Web App (PWA). It currently supports:

- **Shrimad Bhagavad Gita** (श्रीमद्भगवद्गीता)
- **Shrimad Bhagavata Mahapurana** (श्रीमद्भागवत महापुराण)

Live app: https://anantmohta.github.io/gitasathi/

## Features

- Hindi-first, responsive interface designed for mobile use.
- Select a scripture and navigate by chapter and verse; Bhagavata Mahapurana navigation also uses Skandha.
- Sanskrit verse display.
- Hindi and English meanings when those fields are present in the relevant dataset.
- Sanskrit read-aloud using the device/browser's Web Speech voice list.
- Playback controls: play, pause, resume, replay, and adjustable speech rate.
- Voice availability checks and diagnostics on supported non-Android platforms.
- PWA installation support and service-worker caching.
- Previously loaded scripture datasets can be reused offline after a successful online load.

### Speech playback

The current reader uses the browser's Web Speech API and looks specifically for a Sanskrit (sa) voice. Voice availability and pronunciation depend on the operating system, browser, and installed speech voices. GitaSathi does not currently bundle its own Sanskrit speech engine or audio recordings.

On supported non-Android devices, use **“डिवाइस और आवाज़ जाँचें”** to inspect the browser's available voices. Android retains its existing voice-check experience.

## Scripture data

The reader loads its text from CSV files hosted alongside the app:

| Scripture | Dataset |
|---|---|
| Shrimad Bhagavad Gita | `geeta_dataset.csv` |
| Shrimad Bhagavata Mahapurana, Skandhas 1–8 | `Bhagavata_Purana_Volume_1_Checked.csv` |
| Shrimad Bhagavata Mahapurana, Skandhas 9–12 | `Bhagavata_Purana_Volume_2_Checked.csv` |

The parser accepts the chapter, verse, Sanskrit, and (where available) Hindi, English, and transliteration fields. Bhagavata records also require a Skandha value.

## Deployment — GitHub Pages

The project is configured as a static site and can be hosted on GitHub Pages.

1. Open **Settings → Pages** in the repository.
2. Under **Build and deployment**, select **Deploy from a branch**.
3. Select branch `main` and folder `/(root)`, then save.
4. Wait for the Pages deployment to finish.

Live URL: https://anantmohta.github.io/gitasathi/

## Local development

No frontend build step is required. Serve the repository root with a static HTTP server:

```bash
npx serve .
```

Open the local URL printed by the server. Service workers require HTTPS or `localhost`.

## Offline behaviour

- The service worker caches the app shell.
- Scripture CSV files are cached after they have been fetched successfully.
- The first load of a scripture dataset requires an internet connection.
- A dataset that has not previously been loaded and cached will not be available offline.

## Optional OCR backend

The repository also contains a separate Cloudflare Worker in `backend/` for experimental image-to-Sanskrit OCR.

- `GET /health` — reports Worker health and whether the NVIDIA API key is configured.
- `POST /api/ocr` — accepts a scripture identifier and a base64 image data URL, then requests Sanskrit transcription from NVIDIA's API.
- Supported image formats: JPEG, PNG, and WebP.
- Maximum decoded image size: 8 MB.

**The OCR Worker is not currently connected to the deployed reader interface.** The frontend configuration in `js/config.js` has an empty `API_BASE_URL`; the live reading experience does not currently offer image upload/OCR.

For Worker setup, deployment commands, environment variables, and the request/response contract, see [backend/README.md](backend/README.md).

Never commit the NVIDIA API key. Store it as a Cloudflare Worker secret named `NVIDIA_API_KEY`. Configure `ALLOWED_ORIGIN` to the exact GitHub Pages origin. Check NVIDIA's current model availability, limits, and pricing before enabling the service.

## Known limitations

- Sanskrit speech depends on a Sanskrit voice installed and exposed by the user's device/browser.
- The project does not yet provide a bundled Sanskrit TTS engine or pre-generated verse audio.
- Translation and transliteration coverage depends on the contents of each CSV dataset.
- The OCR backend is separate from the frontend and requires deployment and configuration before it can be used.
- The OCR endpoint does not persist uploaded images, but rate limiting, bot protection, and per-user quotas should be configured before broad public release.
