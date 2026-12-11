import { MAX_IMAGE_BYTES } from "./config.js";

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateImage(file) {
  if (!file) throw new Error("कृपया पहले तस्वीर चुनें।");
  if (!ACCEPTED_TYPES.has(file.type)) {
    throw new Error("कृपया JPG, PNG या WebP तस्वीर चुनें।");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("तस्वीर 8 MB से छोटी होनी चाहिए।");
  }
  return file;
}

export async function prepareImage(file, rotation = 0) {
  validateImage(file);
  const bitmap = await createImageBitmap(file);
  const sideways = Math.abs(rotation % 180) === 90;
  const maxSide = 2200;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = sideways ? height : width;
  canvas.height = sideways ? width : height;
  const ctx = canvas.getContext("2d");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  ctx.drawImage(bitmap, -width / 2, -height / 2, width, height);
  bitmap.close?.();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error("तस्वीर तैयार नहीं हो सकी।")), "image/jpeg", 0.88);
  });
  if (blob.size > MAX_IMAGE_BYTES) throw new Error("तस्वीर का आकार बहुत बड़ा है। कृपया छोटी तस्वीर चुनें।");
  return blob;
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("तस्वीर पढ़ी नहीं जा सकी।"));
    reader.readAsDataURL(blob);
  });
}
