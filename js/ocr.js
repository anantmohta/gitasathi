import { API_BASE_URL } from "./config.js";

export async function extractSanskrit({ imageDataUrl, scripture }) {
  if (!API_BASE_URL) {
    throw new Error("OCR सेवा अभी कॉन्फ़िगर नहीं है। Cloudflare Worker URL जोड़ना होगा।");
  }

  const response = await fetch(`${API_BASE_URL.replace(/\/$/, "")}/api/ocr`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageDataUrl, scripture })
  });

  let payload;
  try { payload = await response.json(); }
  catch { throw new Error("सर्वर से सही उत्तर नहीं मिला। कृपया फिर कोशिश करें।"); }

  if (!response.ok) {
    const messages = {
      400: "तस्वीर या अनुरोध सही नहीं है।",
      413: "तस्वीर बहुत बड़ी है।",
      429: "अभी बहुत सारे अनुरोध आ रहे हैं। थोड़ी देर बाद कोशिश करें।",
      503: "OCR सेवा अभी उपलब्ध नहीं है।"
    };
    throw new Error(payload.error || messages[response.status] || "श्लोक पहचानने में समस्या हुई।");
  }

  if (!payload || typeof payload.text !== "string") {
    throw new Error("AI से पढ़ने योग्य संस्कृत पाठ नहीं मिला।");
  }
  return payload;
}
