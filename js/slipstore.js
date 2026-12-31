// Simpan gambar slip masa dalam IndexedDB telefon (terlalu besar untuk localStorage / sync awan).
const DB = 'mgear-slips', ST = 'slips';
function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(ST, mode), out = fn(t.objectStore(ST));
    t.oncomplete = () => res(out?.result); t.onerror = () => rej(t.error);
  });
}
export const slipPut = (id, blob) => tx('readwrite', s => s.put(blob, id));
export const slipGet = id => tx('readonly', s => s.get(id)).catch(() => null);
export const slipDel = id => tx('readwrite', s => s.delete(id)).catch(() => {});

/** Kecilkan gambar (sisi terpanjang 1600 px, JPEG) supaya jimat ruang tetapi nombor masih jelas. */
export async function shrinkImage(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.85));
}
