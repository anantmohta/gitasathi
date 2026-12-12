const DATA_URL = "./geeta_dataset.csv";
let datasetPromise;

async function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }

    // Yield periodically so large CSV files do not monopolise the UI thread.
    if (i > 0 && i % 65536 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export async function loadGitaDataset() {
  if (!datasetPromise) {
    datasetPromise = fetch(DATA_URL)
      .then(response => {
        if (!response.ok) throw new Error("Dataset file could not be loaded.");
        return response.text();
      })
      .then(async text => {
        const rows = await parseCSV(text.replace(/^\uFEFF/, ""));
        const headers = rows.shift().map(value => value.trim().toLowerCase());
        const index = Object.fromEntries(headers.map((value, i) => [value, i]));

        for (const key of ["chapter", "verse", "sanskrit"]) {
          if (index[key] === undefined) {
            throw new Error(`CSV is missing required column: ${key}`);
          }
        }

        return rows
          .filter(row => row.length > 1 && row[index.chapter] && row[index.verse])
          .map(row => ({
            chapter: Number(row[index.chapter]),
            verse: Number(row[index.verse]),
            sanskrit: (row[index.sanskrit] || "").trim(),
            hindi: index.hindi === undefined ? "" : (row[index.hindi] || "").trim(),
            english: index.english === undefined ? "" : (row[index.english] || "").trim(),
            transliteration: index.transliteration === undefined ? "" : (row[index.transliteration] || "").trim()
          }))
          .filter(item =>
            Number.isInteger(item.chapter) &&
            Number.isInteger(item.verse) &&
            item.sanskrit
          );
      })
      .catch(error => {
        datasetPromise = null;
        throw error;
      });
  }

  return datasetPromise;
}

export async function findGitaVerse(chapter, verse) {
  const data = await loadGitaDataset();
  return data.find(item => item.chapter === chapter && item.verse === verse) || null;
}
