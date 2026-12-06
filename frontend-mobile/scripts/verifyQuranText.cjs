const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'assets/Quran/tanzil-uthmani.txt'), 'utf8');
const lines = source.split(/\r?\n/);
const verses = new Map();

for (const line of lines) {
    const match = /^(\d{1,3})\|(\d{1,3})\|(.+)$/.exec(line);
    if (!match) continue;
    const key = `${Number(match[1])}:${Number(match[2])}`;
    if (verses.has(key)) throw new Error(`Duplicate source verse ${key}`);
    verses.set(key, match[3]);
}

if (verses.size !== 6236) throw new Error(`Expected 6236 source verses, got ${verses.size}`);

const bismillah = verses.get('1:1');
if (!bismillah) throw new Error('Source Bismillah is missing');
const emphaticBismillah = bismillah.replace('بِسْمِ', 'بِّسْمِ');

let checked = 0;
for (let surah = 1; surah <= 114; surah++) {
    const file = path.join(root, 'assets/Quran/surahs', `${surah}.json`);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data.id !== surah || data.ayahs.length !== data.verses) {
        throw new Error(`Invalid verse metadata in Surah ${surah}`);
    }
    for (const ayah of data.ayahs) {
        const key = `${surah}:${ayah.n}`;
        let exact = verses.get(key);
        if (surah !== 1 && surah !== 9 && ayah.n === 1) {
            const prelude = exact?.startsWith(`${bismillah} `) ? bismillah : emphaticBismillah;
            if (!exact?.startsWith(`${prelude} `)) throw new Error(`Missing source prelude at ${key}`);
            exact = exact.slice(prelude.length + 1);
        }
        if (ayah.ar !== exact) throw new Error(`Arabic differs from source at ${key}`);
        checked++;
    }
}

if (checked !== 6236) throw new Error(`Expected 6236 bundled verses, got ${checked}`);

const bundledVerse = (surah, ayah) => {
    const data = JSON.parse(fs.readFileSync(path.join(root, 'assets/Quran/surahs', `${surah}.json`), 'utf8'));
    return data.ayahs.find((item) => item.n === ayah)?.ar;
};

const dailyLines = fs.readFileSync(path.join(root, 'data/dailyAyahs.ts'), 'utf8').split(/\r?\n/);
let dailyRef;
let dailyCount = 0;
for (const line of dailyLines) {
    const ref = /surahEn: "[^"]+?(\d+):(\d+)(?:-(\d+))?"/.exec(line);
    if (ref) dailyRef = [Number(ref[1]), Number(ref[2]), Number(ref[3] ?? ref[2])];
    const arabic = /^\s*arabic: ("(?:[^"\\]|\\.)*")/.exec(line);
    if (arabic && dailyRef) {
        const expected = [];
        for (let ayah = dailyRef[1]; ayah <= dailyRef[2]; ayah++) expected.push(bundledVerse(dailyRef[0], ayah));
        if (JSON.parse(arabic[1]) !== expected.join(' • ')) throw new Error(`Daily ayah differs at ${dailyRef.join(':')}`);
        dailyCount++;
        dailyRef = undefined;
    }
}
if (dailyCount !== 365) throw new Error(`Expected 365 daily ayahs, got ${dailyCount}`);

const dailySurahLines = fs.readFileSync(path.join(root, 'data/dailySurahsData.ts'), 'utf8').split(/\r?\n/);
let currentSurah;
let currentAyah;
let dailySurahCount = 0;
for (const line of dailySurahLines) {
    const surah = /"surahNumber": (\d+)/.exec(line);
    const ayah = /"numberInSurah": (\d+)/.exec(line);
    const arabic = /^\s*"arabic": ("(?:[^"\\]|\\.)*")/.exec(line);
    if (surah) currentSurah = Number(surah[1]);
    if (ayah) currentAyah = Number(ayah[1]);
    if (arabic) {
        if (JSON.parse(arabic[1]) !== bundledVerse(currentSurah, currentAyah)) {
            throw new Error(`Daily Surah differs at ${currentSurah}:${currentAyah}`);
        }
        dailySurahCount++;
    }
}
if (dailySurahCount !== 359) throw new Error(`Expected 359 daily Surah ayahs, got ${dailySurahCount}`);

const azkar = fs.readFileSync(path.join(root, 'data/azkarData.ts'), 'utf8');
for (const id of ['m_kursi', 'e_kursi', 's_kursi_after_salah']) {
    const item = new RegExp(`id: "${id}",\\s*arabic: ("(?:[^"\\\\]|\\\\.)*")`).exec(azkar);
    if (!item || JSON.parse(item[1]) !== bundledVerse(2, 255)) throw new Error(`Ayat al-Kursi differs in ${id}`);
}
const morning = /id: "m_muawwidhat",\s*arabic: ("(?:[^"\\]|\\.)*")/.exec(azkar);
const threeSurahs = [112, 113, 114].map((surah) => {
    const data = JSON.parse(fs.readFileSync(path.join(root, 'assets/Quran/surahs', `${surah}.json`), 'utf8'));
    return `${bismillah}\n${data.ayahs.map((ayah) => ayah.ar).join(' • ')}`;
}).join('\n\n');
if (!morning || JSON.parse(morning[1]) !== threeSurahs) throw new Error('Morning Surah recitation differs');

console.log(`Verified ${checked} reader verses, ${dailyCount} daily ayahs, and ${dailySurahCount} Azkar Surah verses.`);
