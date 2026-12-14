import { loadGitaDataset, loadBhagavataDataset, findGitaVerse, findBhagavataVerse } from "./js/scripture.js?v=16";
import { createTTSPlayer } from "./js/tts.js?v=16";
import { registerServiceWorker } from "./js/pwa.js?v=16";

const $ = selector => document.querySelector(selector);
const scriptureButtons = [...document.querySelectorAll("[data-scripture]")];
const chapterInput = $("#chapter-input");
const verseInput = $("#verse-input");
const skandhaInput = $("#skandha-input");
const findButton = $("#find-verse");
const dataStatus = $("#data-status");
const verseCard = $("#verse-card");
const toast = $("#app-toast");
const voiceStatus = $("#voice-status");
const voiceNote = $("#voice-note");

let player;
let currentVerse = null;
let dataset = [];
let currentScripture = null;
let loadGeneration = 0;
let toastTimer;
let hasSanskritVoice = false;

function showToast(message) {
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
}

function getDeviceProfile() {
  const ua = navigator.userAgent || "";
  const platform = navigator.platform || "";
  const isAndroid = /Android/i.test(ua);
  const isIPad = /iPad/i.test(ua) || (platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const browser = /EdgA?\//i.test(ua) || /EdgiOS/i.test(ua) ? "Microsoft Edge"
    : /CriOS|Chrome\//i.test(ua) ? "Google Chrome"
      : /Safari/i.test(ua) ? "Safari" : "Unknown browser";
  const operatingSystem = isAndroid ? "Android" : isIPad ? "iPadOS"
    : /Windows NT 10/i.test(ua) ? "Windows 11/10"
      : /Mac OS X/i.test(ua) || platform.includes("Mac") ? "macOS" : "Unknown operating system";
  return { isAndroid, browser, operatingSystem };
}

async function runVoiceDiagnostics() {
  const output = $("#voice-diagnostics-result");
  const button = $("#run-voice-diagnostics");
  const profile = getDeviceProfile();
  output.hidden = false;
  output.textContent = "आवाज़ों की सूची जाँची जा रही है…";
  button.disabled = true;
  try {
    const supported = "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
    if (!supported) {
      output.textContent = ["डिवाइस: " + profile.operatingSystem, "ब्राउज़र: " + profile.browser, "Speech Synthesis API: उपलब्ध नहीं", "नतीजा: native voice playback उपलब्ध नहीं है।"].join("\n");
      return;
    }
    let voices = window.speechSynthesis.getVoices();
    for (let attempt = 0; voices.length === 0 && attempt < 20; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 150));
      voices = window.speechSynthesis.getVoices();
    }
    const sanskritVoices = voices.filter(item => /^sa(?:[-_]|$)/i.test(item.lang || ""));
    const lines = [
      "डिवाइस: " + profile.operatingSystem,
      "ब्राउज़र: " + profile.browser,
      "Speech Synthesis API: उपलब्ध",
      "Secure context: " + (window.isSecureContext ? "हाँ" : "नहीं"),
      "कुल voices: " + voices.length,
      "Sanskrit voices: " + sanskritVoices.length,
      sanskritVoices.length ? "नतीजा: Sanskrit voice मिली। अब श्लोक चलाकर pronunciation जाँचें।" : voices.length ? "नतीजा: voices मिलीं, लेकिन Sanskrit voice नहीं मिली।" : "नतीजा: Browser की voice list खाली है।",
      "",
      "उपलब्ध voices:"
    ];
    lines.push(...(voices.length ? voices.map(item => "• " + (item.name || "Unnamed") + " — " + (item.lang || "language unknown") + (item.default ? " (default)" : "")) : ["कोई voice सूचीबद्ध नहीं हुई।"]));
    output.textContent = lines.join("\n");
  } catch (error) {
    output.textContent = "Voice check failed: " + (error && error.message ? error.message : error);
  } finally {
    button.disabled = false;
  }
}
function closeMenu() {
  $("#side-menu").hidden = true;
  $("#drawer-backdrop").hidden = true;
  $("#menu-toggle").setAttribute("aria-expanded", "false");
}

function openMenu() {
  $("#side-menu").hidden = false;
  $("#drawer-backdrop").hidden = false;
  $("#menu-toggle").setAttribute("aria-expanded", "true");
}

function showAarti() {
  closeMenu();
  $("#reader-card").hidden = true;
  verseCard.hidden = true;
  $("#aarti-view").hidden = false;
  $("#aarti-lyrics").textContent = "॥ श्रीमद्भगवद्गीता की आरती ॥\n(मौलिक रचना)\n\nजय गीता माता, जय ज्ञान-प्रदीपा।\nकृष्ण-वचन की धारा, मंगलमय समीपा॥\n\nजय गीता माता॥\n\nअर्जुन के संशय हरने, रण में राह दिखाई।\nकर्तव्य-पथ पर चलने की, अमर सीख समझाई॥\nजय गीता माता॥\n\nकर्म करो निष्काम भाव से, फल की आस मिटाओ।\nसमता, धीरज, सत्य-धर्म से, जीवन सफल बनाओ॥\nजय गीता माता॥\n\nज्ञान-ज्योति तुम जग में भरती, मोह-अँधेरा हरती।\nभक्ति, योग और कर्म-साधना, अंतर्मन में धरती॥\nजय गीता माता॥\n\nसुख-दुःख दोनों एक समान, यह संदेश सुनाती।\nमान-अपमान से ऊपर उठकर, शांति-पथ दिखलाती॥\nजय गीता माता॥\n\nआत्मा अजर-अमर है माता, यह बोध कराती।\nनश्वर तन के पार की सत्ता, हमको समझाती॥\nजय गीता माता॥\n\nक्रोध, लोभ और मोह मिटाकर, सद्बुद्धि हमें देना।\nसेवा, प्रेम और लोक-हित का, पावन भाव जगाना॥\nजय गीता माता॥\n\nहे गीता माता! कृपा करो, मन में दीप जलाओ।\nश्रीहरि के उपदेशों से, जीवन सफल बनाओ॥\nजय गीता माता॥\n\nजय गीता माता, जय ज्ञान-प्रदीपा।\nकृष्ण-वचन की धारा, मंगलमय समीपा॥\nजय गीता माता॥\n\n॥ श्रीकृष्णार्पणमस्तु ॥";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showReader() {
  $("#aarti-view").hidden = true;
  $("#reader-card").hidden = false;
}

function updateConnectionStatus() {
  const online = navigator.onLine;
  $("#connection-status").textContent = online ? "ऑनलाइन" : "ऑफ़लाइन";
  $("#connection-status").classList.toggle("is-offline", !online);
}

function setPlayerButtons(state) {
  $("#pause-audio").disabled = state !== "speaking";
  $("#resume-audio").disabled = state !== "paused";
  $("#play-audio").disabled = !hasSanskritVoice || ["speaking", "paused", "loading"].includes(state);
  $("#replay-audio").disabled = !currentVerse || !hasSanskritVoice || state === "loading";
  voiceStatus.textContent = ({
    idle: "आवाज़ तैयार है", loading: "आवाज़ शुरू हो रही है…",
    speaking: "श्लोक सुनाया जा रहा है…", paused: "पाठ रुका हुआ है",
    ended: "पाठ पूरा हुआ", error: "आवाज़ उपलब्ध नहीं है"
  })[state] || "आवाज़ तैयार है";
}

function updateVoiceStatus(available, message) {
  hasSanskritVoice = available;
  voiceNote.textContent = message;
  setPlayerButtons(player?.state || "idle");
}

function matchingRows(chapter = Number(chapterInput.value)) {
  return dataset.filter(item =>
    item.chapter === chapter &&
    (currentScripture !== "bhagavata-purana" || item.skandha === Number(skandhaInput.value))
  );
}

function updateVerseLimit() {
  const rows = matchingRows();
  const maxVerse = rows.reduce((max, item) => Math.max(max, item.verse), 0);
  verseInput.max = String(Math.max(1, maxVerse));
  const chapters = dataset
    .filter(item => currentScripture !== "bhagavata-purana" || item.skandha === Number(skandhaInput.value))
    .map(item => item.chapter);
  const maxChapter = chapters.reduce((max, value) => Math.max(max, value), 1);
  chapterInput.max = String(maxChapter);
  $("#chapter-hint").textContent = rows.length
    ? `इस अध्याय में ${rows.length} श्लोक उपलब्ध हैं।`
    : "इस स्कन्ध/अध्याय का डेटा उपलब्ध नहीं है।";
}

function clearDisplayedVerse() {
  currentVerse = null;
  player?.stop();
  verseCard.hidden = true;
}

function showVerse(verse) {
  if (verse.scripture !== currentScripture) {
    throw new Error("चुने हुए ग्रंथ का श्लोक नहीं मिला। कृपया दोबारा प्रयास करें।");
  }
  currentVerse = verse;
  player.stop();
  $("#verse-heading").textContent = verse.scripture === "bhagavata-purana"
    ? `श्रीमद्भागवत महापुराण · स्कन्ध ${verse.skandha} · अध्याय ${verse.chapter} · श्लोक ${verse.verse}`
    : `श्रीमद्भगवद्गीता · अध्याय ${verse.chapter} · श्लोक ${verse.verse}`;
  $("#sanskrit-text").textContent = verse.sanskrit.replace(/\s*\|\s*/g, "\n");
  $("#hindi-text").textContent = verse.hindi || "इस श्लोक का हिन्दी अर्थ उपलब्ध नहीं है।";
  $("#english-text").textContent = verse.english || "English meaning is not available for this verse.";
  verseCard.hidden = false;
  setPlayerButtons("idle");
  verseCard.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function findSelectedVerse() {
  const scriptureAtStart = currentScripture;
  if (!scriptureAtStart) {
    showToast("कृपया पहले एक ग्रंथ चुनें।");
    return;
  }
  const chapter = Number(chapterInput.value);
  const verse = Number(verseInput.value);
  const skandha = Number(skandhaInput.value);

  if (!Number.isInteger(chapter) || chapter < 1 ||
      !Number.isInteger(verse) || verse < 1) {
    showToast("कृपया सही अध्याय और श्लोक संख्या भरें।");
    return;
  }
  if (scriptureAtStart === "bhagavata-purana" &&
      (!Number.isInteger(skandha) || skandha < 1 || skandha > 12)) {
    showToast("स्कन्ध संख्या 1 से 12 के बीच भरें।");
    return;
  }

  findButton.disabled = true;
  findButton.textContent = "श्लोक खोजा जा रहा है…";
  try {
    const result = scriptureAtStart === "bhagavata-purana"
      ? await findBhagavataVerse(skandha, chapter, verse)
      : await findGitaVerse(chapter, verse);

    if (scriptureAtStart !== currentScripture) return;
    if (!result || result.scripture !== scriptureAtStart) {
      clearDisplayedVerse();
      showToast("यह श्लोक चुने हुए ग्रंथ में नहीं मिला।");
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

async function loadSelectedScripture() {
  const generation = ++loadGeneration;
  if (!currentScripture) return;
  clearDisplayedVerse();
  dataset = [];
  chapterInput.value = "";
  verseInput.value = "";
  skandhaInput.value = "";
  chapterInput.disabled = true;
  verseInput.disabled = true;
  skandhaInput.disabled = true;
  findButton.disabled = true;

  const isBhagavata = currentScripture === "bhagavata-purana";
  $("#bhagavata-fields").hidden = !isBhagavata;
  $("#scripture-description").textContent = isBhagavata
    ? "श्रीमद्भागवत महापुराण: पहले स्कन्ध, फिर अध्याय और श्लोक चुनें।"
    : "श्रीमद्भगवद्गीता: अध्याय और श्लोक चुनें।";
  $("#chapter-label").textContent = isBhagavata ? "अध्याय संख्या" : "अध्याय संख्या";
  dataStatus.textContent = isBhagavata
    ? "भागवत महापुराण के दोनों खण्ड लोड हो रहे हैं…"
    : "भगवद्गीता के श्लोक लोड हो रहे हैं…";

  try {
    const loaded = isBhagavata ? await loadBhagavataDataset() : await loadGitaDataset();
    if (generation !== loadGeneration) return;
    dataset = loaded;
    if (!dataset.length || dataset.some(item => item.scripture !== currentScripture)) {
      throw new Error("गलत ग्रंथ का डेटा प्राप्त हुआ।");
    }
    dataStatus.textContent = isBhagavata
      ? `${dataset.length.toLocaleString("en-IN")} भागवत श्लोक लोड हुए · स्कन्ध 1–12`
      : `${dataset.length} भगवद्गीता श्लोक लोड हुए।`;
    chapterInput.disabled = false;
    verseInput.disabled = false;
    skandhaInput.disabled = !isBhagavata;
    updateVerseLimit();
    findButton.disabled = false;
  } catch (error) {
    if (generation !== loadGeneration) return;
    dataStatus.textContent = "श्लोकों का संग्रह लोड नहीं हो पाया।";
    showToast(error.message || "डेटा लोड नहीं हुआ।");
  }
}

async function init() {
  const deviceProfile = getDeviceProfile();
  // Keep Android's existing voice experience unchanged; diagnostics target other platforms.
  $("#voice-diagnostics-tools").hidden = deviceProfile.isAndroid;
  player = createTTSPlayer({
    getRate: () => Number($("#speed-select").value),
    onStateChange: setPlayerButtons,
    onVoiceStatus: updateVoiceStatus
  });
  const savedRate = Number(localStorage.getItem("gitasathi-speech-rate"));
  if ([0.5, 0.7, 0.75, 1, 1.25].includes(savedRate)) $("#speed-select").value = String(savedRate);
  dataStatus.textContent = "पहले ऊपर दिए गए दो ग्रंथों में से एक चुनें।";
  chapterInput.disabled = true;
  verseInput.disabled = true;
  skandhaInput.disabled = true;
  findButton.disabled = true;
  $("#scripture-description").textContent = "";
  $("#bhagavata-fields").hidden = true;
  player.refreshVoices();
}

$("#menu-toggle").addEventListener("click", openMenu);
$("#drawer-close").addEventListener("click", closeMenu);
$("#drawer-backdrop").addEventListener("click", closeMenu);
$("#open-aarti").addEventListener("click", showAarti);
$("#back-to-reader").addEventListener("click", showReader);
findButton.addEventListener("click", findSelectedVerse);
scriptureButtons.forEach(button => button.addEventListener("click", async () => {
  const nextScripture = button.dataset.scripture;
  if (nextScripture === currentScripture) return;
  currentScripture = nextScripture;
  scriptureButtons.forEach(item => {
    const selected = item.dataset.scripture === currentScripture;
    item.classList.toggle("is-selected", selected);
    item.setAttribute("aria-pressed", String(selected));
  });
  await loadSelectedScripture();
}));
skandhaInput.addEventListener("change", () => {
  chapterInput.value = "1";
  verseInput.value = "1";
  clearDisplayedVerse();
  updateVerseLimit();
});
chapterInput.addEventListener("input", updateVerseLimit);
chapterInput.addEventListener("change", updateVerseLimit);
$("#play-audio").addEventListener("click", () => currentVerse && player.play(currentVerse.sanskrit));
$("#refresh-voice").addEventListener("click", () => player.refreshVoices());
$("#run-voice-diagnostics").addEventListener("click", runVoiceDiagnostics);
$("#pause-audio").addEventListener("click", () => player.pause());
$("#resume-audio").addEventListener("click", () => player.resume());
$("#replay-audio").addEventListener("click", () => currentVerse && player.replay());
$("#speed-select").addEventListener("change", event =>
  localStorage.setItem("gitasathi-speech-rate", event.target.value)
);
window.addEventListener("online", updateConnectionStatus);
window.addEventListener("offline", updateConnectionStatus);
updateConnectionStatus();
init();
registerServiceWorker();
