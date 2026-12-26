const RATE_KEY = "gitasathi-speech-rate";
const LANGUAGE = "sa-IN";

function splitIntoChunks(text) {
  return String(text || "").replace(/\s*\|\s*/g, " ").trim()
    .match(/[^।॥.!?]+[।॥.!?]*/gu)?.map(part => part.trim()).filter(Boolean) || [];
}

function isSanskritVoice(voice) {
  return /^sa(?:[-_]|$)/i.test(voice.lang || "");
}

export function createTTSPlayer({ getRate, onStateChange, onVoiceStatus }) {
  const synth = window.speechSynthesis;
  let voice = null;
  let chunks = [];
  let index = 0;
  let state = "idle";
  let runId = 0;
  let paused = false;
  let retryTimer = null;
  let retryCount = 0;
  let diagnostics = null;

  function logDiagnostic(type, details = {}) {
    if (!diagnostics) return;
    diagnostics.events.push({ atMs: Math.round(performance.now() - diagnostics.startedAtMs), type, ...details });
    if (diagnostics.events.length > 200) diagnostics.events.shift();
  }

  const setState = next => {
    state = next;
    onStateChange?.(next);
  };

  function refreshVoices() {
    if (!synth) {
      onVoiceStatus?.(false, "इस browser में device speech उपलब्ध नहीं है।");
      return false;
    }
    const voices = synth.getVoices();
    voice = voices.find(isSanskritVoice) || null;
    if (voice) {
      retryCount = 0;
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
      onVoiceStatus?.(true, `डिवाइस की Sanskrit आवाज़ तैयार है: ${voice.name || LANGUAGE} (${voice.lang})`);
      return true;
    }
    onVoiceStatus?.(false, voices.length
      ? `Sanskrit voice अभी उपलब्ध नहीं है। Browser ने ${voices.length} दूसरी आवाज़ें दी हैं।`
      : "Browser से voice list अभी खाली मिली है। कुछ सेकंड बाद फिर जाँच होगी…");
    if (retryCount < 15 && !retryTimer) {
      retryCount += 1;
      retryTimer = setTimeout(() => {
        retryTimer = null;
        refreshVoices();
      }, 800);
    }
    return false;
  }

  function speakCurrent(id) {
    if (id !== runId || paused) return;
    if (index >= chunks.length) {
      setState("ended");
      return;
    }
    const chunkIndex = index;
    const chunkText = chunks[chunkIndex];
    const chunkLog = diagnostics?.chunks[chunkIndex];
    const utterance = new SpeechSynthesisUtterance(chunkText);
    utterance.lang = LANGUAGE;
    utterance.voice = voice;
    utterance.rate = Number(getRate()) || 0.75;
    utterance.onstart = () => {
      if (chunkLog) chunkLog.started = true;
      logDiagnostic("utterance-start", { chunk: chunkIndex + 1 });
      if (id === runId && !paused) setState("speaking");
    };
    utterance.onend = () => {
      if (chunkLog) chunkLog.ended = true;
      logDiagnostic("utterance-end", { chunk: chunkIndex + 1 });
      if (id !== runId || paused) return;
      index += 1;
      speakCurrent(id);
    };
    utterance.onerror = event => {
      if (chunkLog) chunkLog.error = {
        error: event.error || "unknown",
        charIndex: Number.isFinite(event.charIndex) ? event.charIndex : null,
        charLength: Number.isFinite(event.charLength) ? event.charLength : null
      };
      logDiagnostic("utterance-error", {
        chunk: chunkIndex + 1,
        error: event.error || "unknown",
        charIndex: Number.isFinite(event.charIndex) ? event.charIndex : null,
        charLength: Number.isFinite(event.charLength) ? event.charLength : null
      });
      if (id !== runId || paused || event.error === "canceled" || event.error === "interrupted") return;
      setState("error");
      onVoiceStatus?.(false, `आवाज़ चलाने में समस्या: ${event.error || "unknown"}`);
    };
    logDiagnostic("utterance-queued", { chunk: chunkIndex + 1, text: chunkText });
    synth.speak(utterance);
  }

  function play(text) {
    if (!refreshVoices()) {
      setState("error");
      return;
    }
    runId += 1;
    synth.cancel();
    chunks = splitIntoChunks(text);
    diagnostics = {
      startedAt: new Date().toISOString(),
      startedAtMs: performance.now(),
      sourceText: String(text || ""),
      normalizedText: String(text || "").replace(/\\s*\\|\\s*/g, " ").trim(),
      language: LANGUAGE,
      voice: voice ? { name: voice.name || "", lang: voice.lang || "" } : null,
      rate: Number(getRate()) || 0.75,
      chunks: chunks.map((chunk, chunkIndex) => ({ number: chunkIndex + 1, text: chunk, started: false, ended: false, error: null })),
      events: []
    };
    logDiagnostic("play-requested", { chunkCount: chunks.length });
    index = 0;
    paused = false;
    if (!chunks.length) {
      setState("error");
      return;
    }
    setState("loading");
    speakCurrent(runId);
  }

  function pause() {
    if (state !== "speaking") return;
    paused = true;
    logDiagnostic("pause-requested", { currentChunk: index + 1 });
    runId += 1;
    synth.cancel();
    setState("paused");
  }

  function resume() {
    if (!paused || !chunks.length) return;
    paused = false;
    logDiagnostic("resume-requested", { currentChunk: index + 1 });
    runId += 1;
    speakCurrent(runId);
  }

  function stop() {
    logDiagnostic("stop-requested", { currentChunk: index + 1 });
    runId += 1;
    paused = false;
    synth?.cancel();
    chunks = [];
    index = 0;
    setState("idle");
  }

  function replay() {
    if (chunks.length) play(chunks.join(" "));
  }

  if (synth) {
    synth.addEventListener("voiceschanged", refreshVoices);
    window.addEventListener("focus", refreshVoices);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshVoices(); });
    refreshVoices();
  }
  return { play, pause, resume, stop, replay, refreshVoices, getDiagnostics: () => diagnostics, get state() { return state; } };
}
