import { loadGitaDataset, loadBhagavataDataset, findGitaVerse, findBhagavataVerse } from "./js/scripture.js";
import { createTTSPlayer } from "./js/tts.js";
import { registerServiceWorker } from "./js/pwa.js";
const $=selector=>document.querySelector(selector);
const scriptureSelect=$("#scripture-select"),chapterInput=$("#chapter-input"),verseInput=$("#verse-input"),skandhaInput=$("#skandha-input");
const findButton=$("#find-verse"),dataStatus=$("#data-status"),verseCard=$("#verse-card"),toast=$("#app-toast"),voiceStatus=$("#voice-status"),voiceNote=$("#voice-note");
let player,currentVerse=null,dataset=[],currentScripture="bhagavad-gita",toastTimer,hasSanskritVoice=false;
function showToast(message){toast.textContent=message;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,4500);}
function updateConnectionStatus(){const online=navigator.onLine;$("#connection-status").textContent=online?"ऑनलाइन":"ऑफ़लाइन";$("#connection-status").classList.toggle("is-offline",!online);}
function setPlayerButtons(state){
 $("#pause-audio").disabled=state!=="speaking";$("#resume-audio").disabled=state!=="paused";
 $("#play-audio").disabled=!hasSanskritVoice||["speaking","paused","loading"].includes(state);
 $("#replay-audio").disabled=!currentVerse||!hasSanskritVoice||state==="loading";
 voiceStatus.textContent=({idle:"आवाज़ तैयार है",loading:"आवाज़ शुरू हो रही है…",speaking:"श्लोक सुनाया जा रहा है…",paused:"पाठ रुका हुआ है",ended:"पाठ पूरा हुआ",error:"आवाज़ उपलब्ध नहीं है"})[state]||"आवाज़ तैयार है";
}
function updateVoiceStatus(available,message){hasSanskritVoice=available;voiceNote.textContent=message;setPlayerButtons(player?.state||"idle");}
function updateVerseLimit(){
 const rows=dataset.filter(x=>x.chapter===Number(chapterInput.value)&&(currentScripture!=="bhagavata-purana"||x.skandha===Number(skandhaInput.value)));
 verseInput.max=String(rows.reduce((m,x)=>Math.max(m,x.verse),1));chapterInput.max=currentScripture==="bhagavata-purana"?"30":"18";
 $("#chapter-hint").textContent=rows.length?`इस अध्याय में ${rows.length} श्लोक हैं।`:"इस अध्याय का डेटा उपलब्ध नहीं है।";
}
function showVerse(v){
 currentVerse=v;player.stop();
 $("#verse-heading").textContent=v.scripture==="bhagavata-purana"?`स्कन्ध ${v.skandha} · अध्याय ${v.chapter} · श्लोक ${v.verse}`:`अध्याय ${v.chapter} · श्लोक ${v.verse}`;
 $("#sanskrit-text").textContent=v.sanskrit.replace(/\s*\|\s*/g,"\n");
 $("#hindi-text").textContent=v.hindi||"इस श्लोक का हिन्दी अर्थ उपलब्ध नहीं है।";
 $("#english-text").textContent=v.english||"English meaning is not available for this verse.";
 verseCard.hidden=false;setPlayerButtons("idle");verseCard.scrollIntoView({behavior:"smooth",block:"start"});
}
async function findSelectedVerse(){
 const chapter=Number(chapterInput.value),verse=Number(verseInput.value),skandha=Number(skandhaInput.value);
 if(!Number.isInteger(chapter)||chapter<1||!Number.isInteger(verse)||verse<1){showToast("कृपया सही अध्याय और श्लोक संख्या भरें।");return;}
 if(currentScripture==="bhagavata-purana"&&(!Number.isInteger(skandha)||skandha<1||skandha>12)){showToast("स्कन्ध संख्या 1 से 12 के बीच भरें।");return;}
 findButton.disabled=true;findButton.textContent="श्लोक खोजा जा रहा है…";
 try{
  const v=currentScripture==="bhagavata-purana"?await findBhagavataVerse(skandha,chapter,verse):await findGitaVerse(chapter,verse);
  if(!v){showToast("यह श्लोक इस अध्याय में नहीं मिला।");return;}showVerse(v);
 }catch(e){showToast(e.message||"श्लोक लोड नहीं हो पाया।");}
 finally{findButton.disabled=false;findButton.textContent="श्लोक दिखाएँ";}
}
async function loadSelectedScripture(){
 currentScripture=scriptureSelect.value;verseCard.hidden=true;currentVerse=null;findButton.disabled=true;
 $("#bhagavata-fields").hidden=currentScripture!=="bhagavata-purana";
 dataStatus.textContent="श्लोकों का संग्रह लोड हो रहा है…";
 try{
  dataset=currentScripture==="bhagavata-purana"?await loadBhagavataDataset():await loadGitaDataset();
  if(!dataset.length)throw new Error("श्लोकों का डेटा खाली है।");
  dataStatus.textContent=currentScripture==="bhagavata-purana"?`${dataset.length.toLocaleString("en-IN")} श्लोक लोड हुए · स्कन्ध 1–12`:`${dataset.length} श्लोक लोड हुए।`;
  findButton.disabled=false;updateVerseLimit();
 }catch(e){dataStatus.textContent="श्लोकों का संग्रह लोड नहीं हो पाया।";showToast(e.message||"डेटा लोड नहीं हुआ।");}
}
async function init(){
 player=createTTSPlayer({getRate:()=>Number($("#speed-select").value),onStateChange:setPlayerButtons,onVoiceStatus:updateVoiceStatus});
 const saved=Number(localStorage.getItem("gitasathi-speech-rate"));if([0.5,0.75,1,1.25].includes(saved))$("#speed-select").value=String(saved);
 await loadSelectedScripture();if(dataset.length)await findSelectedVerse();player.refreshVoices();
}
findButton.addEventListener("click",findSelectedVerse);
scriptureSelect.addEventListener("change",async()=>{chapterInput.value="1";verseInput.value="1";skandhaInput.value="1";await loadSelectedScripture();if(dataset.length)await findSelectedVerse();});
skandhaInput.addEventListener("change",()=>{chapterInput.value="1";verseInput.value="1";updateVerseLimit();});
chapterInput.addEventListener("input",updateVerseLimit);chapterInput.addEventListener("change",updateVerseLimit);
$("#play-audio").addEventListener("click",()=>currentVerse&&player.play(currentVerse.sanskrit));
$("#pause-audio").addEventListener("click",()=>player.pause());$("#resume-audio").addEventListener("click",()=>player.resume());
$("#replay-audio").addEventListener("click",()=>currentVerse&&player.replay());
$("#speed-select").addEventListener("change",e=>localStorage.setItem("gitasathi-speech-rate",e.target.value));
window.addEventListener("online",updateConnectionStatus);window.addEventListener("offline",updateConnectionStatus);updateConnectionStatus();
init();registerServiceWorker();