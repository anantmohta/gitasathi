const MODEL_DEFAULT = "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
const NVIDIA_API_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const SCRIPTURES = new Set(["bhagavad-gita", "bhagavata-purana"]);

function corsHeaders(origin, env) {
  const allowed = env.ALLOWED_ORIGIN || "";
  const permitted = allowed.split(",").map((item) => item.trim()).filter(Boolean);
  const headers = {
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400"
  };
  if (origin && permitted.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(data, status, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers }
  });
}

function decodeImageDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || dataUrl.length > 12_000_000) {
    throw new Error("Invalid or oversized image.");
  }
  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) throw new Error("Only JPG, PNG, and WebP images are supported.");
  const mimeType = match[1];
  if (!ALLOWED_MIME_TYPES.has(mimeType)) throw new Error("Unsupported image type.");

  const binary = atob(match[2]);
  if (binary.length > MAX_IMAGE_BYTES) throw new Error("Image exceeds the 8 MB limit.");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return { mimeType, base64: match[2], bytes };
}

function buildPrompt(scripture) {
  const scriptureName = scripture === "bhagavata-purana"
    ? "श्रीमद्भागवत महापुराण"
    : "श्रीमद्भगवद्गीता";

  return `You are a careful Devanagari Sanskrit text transcription assistant.
The selected scripture is: ${scriptureName}.

Task: transcribe ONLY the Sanskrit verse/shloka text visible in the supplied book photograph.
Do not transcribe Hindi prose commentary, page headers, running titles, footnotes, or explanations.
The page may use columns; focus on the Sanskrit verse column and do not mix it with adjacent Hindi commentary.
Preserve Devanagari characters, matras, anusvara, visarga, conjuncts, danda punctuation, verse line breaks, and visible verse numbers as faithfully as possible.
Do not translate, explain, paraphrase, normalize, or complete a verse from memory.
Never guess missing or blurred characters. If a portion cannot be read confidently, use [अस्पष्ट] at that position and explain the uncertainty in warnings.
If the image contains more than one distinct Sanskrit verse, preserve their separation with a blank line.
If no Sanskrit verse can be confidently identified, return an empty text string and explain why in warnings.
Do not assume the selected scripture if the page itself appears to show a different book; report that mismatch in warnings, but transcribe legible Sanskrit verses.

Return only valid JSON with this exact shape:
{
  "text": "Sanskrit verse transcription in Devanagari",
  "reference": "chapter/verse or page reference only if clearly visible, otherwise empty string",
  "warnings": ["short Hindi warning or uncertainty note"]
}
Warnings must be in simple Hindi. Do not include Markdown fences.`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const headers = corsHeaders(origin, env);
    const allowed = (env.ALLOWED_ORIGIN || "").split(",").map((item) => item.trim()).filter(Boolean);

    if (request.method === "OPTIONS") {
      if (origin && !allowed.includes(origin)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers });
    }

    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "gitasathi-api", ocr: Boolean(env.NVIDIA_API_KEY) }, 200, headers);
    }

    if (request.method !== "POST" || url.pathname !== "/api/ocr") {
      return json({ error: "Not found" }, 404, headers);
    }
    if (origin && !allowed.includes(origin)) {
      return json({ error: "Origin not allowed." }, 403, headers);
    }
    if (!env.NVIDIA_API_KEY) {
      return json({ error: "OCR सेवा अभी कॉन्फ़िगर नहीं है।" }, 503, headers);
    }

    let body;
    try {
      const contentLength = Number(request.headers.get("Content-Length") || 0);
      if (contentLength > 12_000_000) return json({ error: "Image request is too large." }, 413, headers);
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON request." }, 400, headers);
    }

    if (!body || !SCRIPTURES.has(body.scripture)) {
      return json({ error: "Please select a supported scripture." }, 400, headers);
    }

    let image;
    try { image = decodeImageDataUrl(body.imageDataUrl); }
    catch (error) {
      const status = error.message.includes("8 MB") || error.message.includes("oversized") ? 413 : 400;
      return json({ error: error.message }, status, headers);
    }

    const model = env.NVIDIA_MODEL || MODEL_DEFAULT;

    let apiResponse;
    try {
      apiResponse = await fetch(NVIDIA_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.NVIDIA_API_KEY}`,
          "Accept": "application/json"
        },
        body: JSON.stringify({
          model,
          messages: [{
            role: "user",
            content: [
              {
                type: "text",
                text: buildPrompt(body.scripture)
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${image.mimeType};base64,${image.base64}`
                }
              }
            ]
          }],
          max_tokens: 4096,
          temperature: 0.1,
          top_p: 0.9,
          stream: false,
          chat_template_kwargs: { enable_thinking: false }
        }),
        signal: AbortSignal.timeout(60_000)
      });
    } catch {
      return json({ error: "NVIDIA AI सेवा से संपर्क नहीं हो सका। इंटरनेट जाँचकर फिर कोशिश करें।" }, 503, headers);
    }

    if (!apiResponse.ok) {
      const status = apiResponse.status === 429 ? 429 : apiResponse.status >= 500 ? 503 : 502;
      return json({ error: status === 429
        ? "NVIDIA API की अनुरोध सीमा पूरी हो गई है। थोड़ी देर बाद कोशिश करें।"
        : "NVIDIA API अभी श्लोक नहीं पढ़ सकी। API key और model access जाँचें।" }, status, headers);
    }

    let apiData;
    try { apiData = await apiResponse.json(); }
    catch { return json({ error: "AI सेवा से अधूरा उत्तर मिला।" }, 502, headers); }

    const text = apiData?.choices?.[0]?.message?.content;
    const responseText = typeof text === "string"
      ? text.trim()
      : Array.isArray(text)
        ? text.map((part) => part.text || "").join("").trim()
        : "";
    if (!responseText) return json({ error: "तस्वीर से संस्कृत पाठ नहीं पहचाना जा सका।" }, 422, headers);

    const cleanedText = responseText.replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "").trim();
    let result;
    try { result = JSON.parse(cleanedText); }
    catch { return json({ error: "AI का उत्तर सही प्रारूप में नहीं था।" }, 502, headers); }

    if (typeof result.text !== "string" || !Array.isArray(result.warnings)) {
      return json({ error: "AI का उत्तर अधूरा था।" }, 502, headers);
    }

    return json({
      text: result.text,
      reference: typeof result.reference === "string" ? result.reference : "",
      warnings: result.warnings.filter((item) => typeof item === "string").slice(0, 8)
    }, 200, headers);
  }
};
