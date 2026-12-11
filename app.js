import { loadGitaDataset, findGitaVerse } from "./js/scripture.js";
import { createAudioPlayer } from "./js/audio.js";
import { registerServiceWorker } from "./js/pwa.js";

const $ = (selector) => document.querySelector(selector);
const scriptureSelect = $("#scripture-select");
const chapterInput = $("#chapter-input");
const verseInput = $("#verse-input");
const findButton = $("#find-verse");
const dataStatus = $("#data-status");
const verseCard = $("#verse-card");
const toast = $("#app-toast");
const voiceStatus = $("#voice-status");

let player;
let currentVerse = null;
let dataset = [];
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
}

function updateConnectionStatus() {
  const online = navigator.onLine;
  $("#connection-status").textContent = online ? "ऑनलाइन" : "ऑफ़लाइन";
  $("#connection-status").classList.toggle("is-offline", !online);
}

function setPlayerButtons(state) {
  $("#pause-audio").disabled = state !== "speaking";
  $("#resume-audio").disabled = state !== "paused";
  $("#play-audio").disabled = state === "speaking" || state === "paused";
  $("#replay-audio").disabled = !currentVerse || state === "loading";
  voiceStatus.textContent = ({
    idle: "आवाज़ तैयार है",
    loading: "आवाज़ तैयार हो रही है…",
    speaking: "श्लोक सुनाया जा रहा है…",
    paused: "ऑडियो रुका हुआ है",
    ended: "पाठ पूरा हुआ",
    error: "आवाज़ उपलब्ध नहीं है"
  })[state] || "आवाज़ तैयार है";
}

function updateVerseLimit() {
  const chapter = Number(chapterInput.value);
  const verses = dataset.filter((item) => item.chapter === chapter);
  const maxVerse = verses.reduce((max, item) => Math.max(max, item.verse), 1);
  verseInput.max = String(maxVerse);
  $("#chapter-input").max = String(Math.max(...dataset.map((item) => item.chapter)));
  $("#chapter-hint").textContent = verses.length
    ? `इस अध्याय में ${verses.length} श्लोक हैं।`
    : "इस अध्याय का डेटा उपलब्ध नहीं है।";
}

function showVerse(verse) {
  currentVerse = verse;
  player.stop();
  $("#verse-heading").textContent = `अध्याय ${verse.chapter} · श्लोक ${verse.verse}`;
  $("#sanskrit-text").textContent = verse.sanskrit.replace(/\\s*\\|\\s*/g, "\\n");
  $("#hindi-text").textContent = verse.hindi || "इस श्लोक का हिन्दी अर्थ उपलब्ध नहीं है।";
  $("#english-text").textContent = verse.english || "English meaning is not available for this verse.";
  verseCard.hidden = false;
  setPlayerButtons("idle");
  verseCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function findSelectedVerse() {
  const chapter = Number(chapterInput.value);
  const verse = Number(verseInput.value);
  const maxChapter = Math.max(...dataset.map((item) => item.chapter));
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > maxChapter) {
    showToast(`अध्याय संख्या 1 से ${maxChapter} के बीच भरें।`);
    chapterInput.focus();
    return;
  }
  if (!Number.isInteger(verse) || verse < 1) {
    showToast("कृपया सही श्लोक संख्या भरें।");
    verseInput.focus();
    return;
  }
  findButton.disabled = true;
  findButton.textContent = "श्लोक खोजा जा रहा है…";
  try {
    const result = await findGitaVerse(chapter, verse);
    if (!result) {
      showToast("यह श्लोक इस अध्याय में नहीं मिला। अध्याय और श्लोक संख्या जाँचें।");
      verseInput.focus();
      return;
    }
    showVerse(result);
  } catch (error) {
    showToast(error.message || "श्लोक लोड नहीं हो पाया।");
  } finally {
    findButton.disabled = false;
    findButton.textContent = "श्लोक दिखाएँ";
  }
}

async function init() {
  player = createAudioPlayer({
    getRate: () => Number($("#speed-select").value),
    onStateChange: setPlayerButtons,
    onError: showToast
  });

  const savedRate = Number(localStorage.getItem("gitasathi-speech-rate"));
  if ([0.5, 0.75, 1, 1.25].includes(savedRate)) {
    $("#speed-select").value = String(savedRate);
  }

  findButton.disabled = true;
  try {
    dataset = await loadGitaDataset();
    if (!dataset.length) throw new Error("श्लोकों का डेटा खाली है।");
    dataStatus.textContent = `${dataset.length} श्लोक लोड हुए।`;
    findButton.disabled = false;
    updateVerseLimit();
    chapterInput.addEventListener("input", updateVerseLimit);
    await findSelectedVerse();
  } catch (error) {
    dataStatus.textContent = "श्लोकों का संग्रह लोड नहीं हो पाया। इंटरनेट जाँचें और पुनः प्रयास करें।";
    showToast(error.message || "डेटासेट लोड नहीं हुआ।");
    findButton.disabled = true;
  }
}

findButton.addEventListener("click", findSelectedVerse);
$("#play-audio").addEventListener("click", () => {
  if (currentVerse) player.play(currentVerse.sanskrit);
});
$("#pause-audio").addEventListener("click", () => player.pause());
$("#resume-audio").addEventListener("click", () => player.resume());
$("#replay-audio").addEventListener("click", () => {
  if (currentVerse) player.play(currentVerse.sanskrit);
});
$("#speed-select").addEventListener("change", (event) => {
  const rate = Number(event.target.value);
  localStorage.setItem("gitasathi-speech-rate", String(rate));
  player.setRate(rate);
});
chapterInput.addEventListener("change", updateVerseLimit);
window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();
init();
registerServiceWorker();
