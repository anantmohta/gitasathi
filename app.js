import { registerServiceWorker } from "./js/pwa.js";
import { prepareImage, blobToDataUrl, validateImage } from "./js/upload.js";
import { extractSanskrit } from "./js/ocr.js";

const $ = (selector) => document.querySelector(selector);
const toast = $("#app-toast");
const connectionStatus = $("#connection-status");
const imageWorkspace = $("#image-workspace");
const resultWorkspace = $("#result-workspace");
const preview = $("#image-preview");
const processButton = $("#process-image");

let selectedFile = null;
let preparedBlob = null;
let rotation = 0;
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { toast.hidden = true; }, 4200);
}

function updateConnectionStatus() {
  const online = navigator.onLine;
  connectionStatus.textContent = online ? "ऑनलाइन" : "ऑफ़लाइन";
  connectionStatus.classList.toggle("is-offline", !online);
}

async function selectImage(file) {
  try {
    validateImage(file);
    selectedFile = file;
    rotation = 0;
    preparedBlob = await prepareImage(file, rotation);
    preview.src = URL.createObjectURL(preparedBlob);
    imageWorkspace.hidden = false;
    resultWorkspace.hidden = true;
    imageWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showToast(error.message);
  }
}

$("#camera-input").addEventListener("change", (event) => selectImage(event.target.files?.[0]));
$("#gallery-input").addEventListener("change", (event) => selectImage(event.target.files?.[0]));

$("#rotate-image").addEventListener("click", async () => {
  if (!selectedFile) return;
  try {
    rotation = (rotation + 90) % 360;
    preparedBlob = await prepareImage(selectedFile, rotation);
    preview.src = URL.createObjectURL(preparedBlob);
  } catch (error) { showToast(error.message); }
});

function clearSelection() {
  selectedFile = null;
  preparedBlob = null;
  rotation = 0;
  preview.removeAttribute("src");
  $("#camera-input").value = "";
  $("#gallery-input").value = "";
  imageWorkspace.hidden = true;
  resultWorkspace.hidden = true;
}
$("#remove-image").addEventListener("click", clearSelection);
$("#reset-reading").addEventListener("click", clearSelection);

processButton.addEventListener("click", async () => {
  if (!preparedBlob) return;
  if (!navigator.onLine) {
    showToast("श्लोक पहचानने के लिए इंटरनेट कनेक्शन आवश्यक है।");
    return;
  }
  processButton.disabled = true;
  processButton.textContent = "श्लोक पहचाने जा रहे हैं…";
  $("#ocr-notices").textContent = "";
  try {
    const imageDataUrl = await blobToDataUrl(preparedBlob);
    const result = await extractSanskrit({
      imageDataUrl,
      scripture: $("#scripture-select").value
    });
    $("#ocr-text").value = result.text;
    $("#verse-reference").textContent = result.reference ? `पहचान: ${result.reference}` : "";
    const notices = Array.isArray(result.warnings) ? result.warnings : [];
    $("#ocr-notices").textContent = notices.join(" ");
    resultWorkspace.hidden = false;
    resultWorkspace.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    showToast(error.message);
  } finally {
    processButton.disabled = false;
    processButton.textContent = "संस्कृत श्लोक पहचानें";
  }
});

window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();
registerServiceWorker();
