const GITA_URL = "./geeta_dataset.csv?v=10";
const BHAGAVATA_URLS = {
  volume1: "./Bhagavata_Purana_Volume_1_Checked.csv?v=10",
  volume2: "./Bhagavata_Purana_Volume_2_Checked.csv?v=10"
};
let datasetPromises = new Map();
async function parseCSV(text) {
  const rows = []; let row = [], field = "", quoted = false;
  for (let i=0;i<text.length;i++) {
    const c=text[i];
    if (quoted) {
      if(c==='"'&&text[i+1]==='"'){field+='"';i++;}
      else if(c==='"')quoted=false; else field+=c;
    } else if(c==='"')quoted=true;
    else if(c===","){row.push(field);field="";}
    else if(c==="\n"){row.push(field);rows.push(row);row=[];field="";}
    else if(c!=="\r")field+=c;
    if(i>0&&i%65536===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(field.length||row.length){row.push(field);rows.push(row);}
  return rows;
}
const norm = value => value.replace(/^\uFEFF/,"").trim().toLowerCase().replace(/\s+/g," ");
async function decode(text,kind){
  const rows=await parseCSV(text.replace(/^\uFEFF/,""));
  if(!rows.length)throw new Error("Dataset is empty.");
  const headers=rows.shift().map(norm), idx=Object.fromEntries(headers.map((h,i)=>[h,i]));
  const pick=(...names)=>names.map(n=>idx[n]).find(v=>v!==undefined);
  const ci=pick("chapter","adhyaya");
  const vi=kind==="bhagavata"?pick("shlok no.","shloka","verse"):pick("verse");
  const si=pick("sanskrit","shloka in sanskrit sanskrit","shloka in sanskrit");
  const ki=pick("skandha");
  for(const [n,v] of [["chapter",ci],["verse",vi],["sanskrit",si]])if(v===undefined)throw new Error("CSV missing "+n+" column.");
  if(kind==="bhagavata"&&ki===undefined)throw new Error("Bhagavata CSV missing skandha column.");
  return rows.flatMap(row=>{
    if(!row?.length)return [];
    const chapter=Number(row[ci]),verse=Number(row[vi]),sanskrit=(row[si]||"").trim();
    const skandha=kind==="bhagavata"?Number(row[ki]):null;
    if(!Number.isInteger(chapter)||chapter<1||!Number.isInteger(verse)||verse<1||!sanskrit)return [];
    if(kind==="bhagavata"&&(!Number.isInteger(skandha)||skandha<1||skandha>12))return [];
    return [{scripture:kind==="gita"?"bhagavad-gita":"bhagavata-purana",skandha,chapter,verse,sanskrit,
      hindi:idx.hindi===undefined?"":(row[idx.hindi]||"").trim(),
      english:idx.english===undefined?"":(row[idx.english]||"").trim(),
      transliteration:idx.transliteration===undefined?"":(row[idx.transliteration]||"").trim()}];
  });
}
async function fetchData(url,kind){
  const response=await fetch(url);if(!response.ok)throw new Error("Dataset load failed ("+response.status+").");
  return decode(await response.text(),kind);
}
export async function loadGitaDataset(){
  if(!datasetPromises.has("gita"))datasetPromises.set("gita",fetchData(GITA_URL,"gita").catch(e=>{datasetPromises.delete("gita");throw e;}));
  return datasetPromises.get("gita");
}
export async function loadBhagavataDataset(){
  if(!datasetPromises.has("bhagavata"))datasetPromises.set("bhagavata",Promise.all([
    fetchData(BHAGAVATA_URLS.volume1,"bhagavata"),fetchData(BHAGAVATA_URLS.volume2,"bhagavata")
  ]).then(([a,b])=>[...a,...b]).catch(e=>{datasetPromises.delete("bhagavata");throw e;}));
  return datasetPromises.get("bhagavata");
}
export async function findGitaVerse(chapter,verse){
  const data=await loadGitaDataset();return data.find(x=>x.chapter===chapter&&x.verse===verse)||null;
}
export async function findBhagavataVerse(skandha,chapter,verse){
  const data=await loadBhagavataDataset();return data.find(x=>x.skandha===skandha&&x.chapter===chapter&&x.verse===verse)||null;
}