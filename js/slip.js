// Baca slip masa dragstrip (cth. Portatree) dari teks OCR.
// Slip biasanya ada 1 atau 2 lajur (lorong KIRI / KANAN), satu baris setiap metrik:
//   R/T .512 .634 · 60' 1.712 1.845 · 330' 4.851 · 1/8 7.682 · MPH 86.12 · 1000' · 1/4 12.034 · MPH 110.52
// Kelajuan pada slip dalam MPH (ditukar ke km/j) kecuali baris itu tertulis KPH / KM.

const MPH = 1.609344;
const num = s => parseFloat(String(s).replace(',', '.'));

// label di awal baris → kunci metrik MGear. Urutan penting: semak MPH dahulu.
const LABELS = [
  [/^(?:R\s*\/?\s*T|RT|REACT(?:ION)?)\b/i, 'rt'],
  [/^(?:DIAL(?:\s*IN)?|D\s*\/\s*I)\b/i, 'dial'],
  [/^60\s*(?:'|’|FT|F\b|FEET)?/i, '60ft'],
  [/^330\s*(?:'|’|FT|F\b|FEET)?/i, '330ft'],
  [/^(?:1\s*\/\s*8|660)\s*(?:'|’|FT|MI(?:LE)?|ET)?/i, '1/8 batu'],
  [/^1000\s*(?:'|’|FT|F\b|FEET)?/i, '1000ft'],
  [/^(?:1\s*\/\s*4|1320)\s*(?:'|’|FT|MI(?:LE)?|ET)?/i, '1/4 batu'],
  [/^(?:E\s*\.?\s*T\.?)\b/i, '1/4 batu']
];

/**
 * Pulangkan { lanes: [{ rt, dial, results: {key: {time, trap?}} }], date? } atau lanes kosong jika bukan slip.
 */
export function parseSlipText(raw) {
  const lines = raw.replace(/\r/g, '').replace(/[|]/g, ' ').replace(/[’`´]/g, "'")
    .replace(/(\d)\s*[,]\s*(\d)/g, '$1.$2')
    .split('\n').map(l => l.trim()).filter(Boolean);
  const lanes = [{ results: {} }, { results: {} }];
  let lastEt = null, nLanes = 0, seen = new Set();
  for (const line of lines) {
    const isSpeed = /\b(MPH|KPH|KM\s*\/?\s*H|SPEED|TRAP)\b/i.test(line);
    let key = null, rest = line;
    if (!isSpeed) for (const [re, k] of LABELS) { const m = line.match(re); if (m) { key = k; rest = line.slice(m[0].length); break; } }
    else {
      if (/(?:1\s*\/\s*8|660)/.test(line)) key = '1/8 batu';
      else if (/(?:1\s*\/\s*4|1320)/.test(line)) key = '1/4 batu';
      else key = lastEt;
      rest = line.replace(/^.*?(MPH|KPH|KM\s*\/?\s*H|SPEED|TRAP)\b/i, '');
    }
    if (!key) continue;
    // nombor perpuluhan sahaja (".512", "1.712", "110.52"); nombor bulat seperti nombor kereta diabaikan
    const vals = [...rest.matchAll(/(?<![\d.])(\d{0,3}\.\d{1,4})(?![\d.])/g)].map(m => num(m[1])).slice(0, 2);
    if (!vals.length) continue;
    const tag = (isSpeed ? 'v:' : 't:') + key;
    if (seen.has(tag)) continue;                       // OCR dua laluan: ambil bacaan pertama sahaja
    seen.add(tag);
    nLanes = Math.max(nLanes, vals.length);
    vals.forEach((v, i) => {
      const L = lanes[i];
      if (isSpeed) {
        const kmh = /KPH|KM/i.test(line) ? v : v * MPH;
        if (key && L.results[key] && kmh > 20 && kmh < 600) L.results[key].trap = Math.round(kmh * 100) / 100;
      } else if (key === 'rt') { if (v >= 0 && v < 5) L.rt = v; }
      else if (key === 'dial') { if (v > 1 && v < 60) L.dial = v; }
      else if (v > 0.3 && v < 120) L.results[key] = { time: v };
    });
    if (!isSpeed && (key === '1/8 batu' || key === '1/4 batu')) lastEt = key;
  }
  const out = { lanes: lanes.slice(0, nLanes).filter(l => Object.keys(l.results).length || l.rt != null) };
  const dm = raw.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b(?:\s+(\d{1,2}):(\d{2}))?/);
  if (dm) {
    let [, a, b, y, hh, mm] = dm; y = +y < 100 ? 2000 + +y : +y;
    // format tempatan biasanya HH/BB/TTTT; jika nombor pertama > 12 pasti hari
    const day = +a > 12 || +b <= 12 ? +a : +b, mon = +a > 12 || +b <= 12 ? +b : +a;
    const d = new Date(y, mon - 1, day, +(hh || 12), +(mm || 0));
    if (!isNaN(d) && mon >= 1 && mon <= 12) out.date = d.getTime();
  }
  out.isSlip = /PORTA\s*TREE|PORTATREE|R\s*\/\s*T|REACTION/i.test(raw) || out.lanes.some(l => l.rt != null);
  return out;
}
