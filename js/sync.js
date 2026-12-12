// Logik segerak (tanpa rangkaian): gabung sejarah tempatan dengan data awan.
import { runFingerprint } from './importer.js';

export const RAW_KEEP = 60; // data mentah (graf) disimpan dalam telefon untuk 60 larian terkini

/** Beri setiap larian ID kekal (sama di semua telefon). Pulangkan true jika ada yang berubah. */
export function ensureIds(history) {
  let changed = false;
  for (const h of history) if (!h.id) { h.id = Math.round(h.at || Date.now()).toString(36) + '-' + Math.random().toString(36).slice(2, 7); changed = true; }
  return changed;
}

/**
 * local: sejarah dalam telefon; remote: [{ id, deleted, run }] dari awan; tomb: ID yang dipadam dalam telefon ini.
 * Pulangkan { history, upload: [run], del: [id], added, removed }.
 */
export function mergeRuns(local, remote, tomb = []) {
  const tombSet = new Set(tomb);
  const remMap = new Map(remote.map(r => [r.id, r]));
  const remFp = new Map();
  for (const r of remote) if (!r.deleted && r.run) remFp.set(runFingerprint(r.run), r.id);

  let removed = 0;
  const out = [];
  for (const h of local) {
    const rem = remMap.get(h.id);
    if (rem?.deleted) { removed++; continue; }               // dipadam di telefon lain
    if (!rem) { const same = remFp.get(runFingerprint(h)); if (same && !out.some(o => o.id === same)) h.id = same; } // larian sama, ID lain
    out.push(h);
  }
  const have = new Set(out.map(h => h.id));
  const haveFp = new Set(out.map(runFingerprint));
  let maxNo = out.reduce((m, h) => Math.max(m, h.no || 0), 0);
  const usedNo = new Set(out.map(h => h.no));
  const incoming = remote.filter(r => !r.deleted && r.run && !have.has(r.id) && !tombSet.has(r.id) && !haveFp.has(runFingerprint(r.run)))
    .map(r => ({ ...r.run, id: r.id })).sort((a, b) => a.at - b.at);
  for (const r of incoming) {
    if (!r.no || usedNo.has(r.no)) r.no = ++maxNo; else maxNo = Math.max(maxNo, r.no);
    usedNo.add(r.no); out.push(r);
  }
  out.sort((a, b) => b.at - a.at);
  out.forEach((h, i) => { if (i >= RAW_KEEP) delete h.raw; });

  const upload = out.filter(h => !remMap.has(h.id));
  const del = [...tombSet].filter(id => remMap.has(id) && !remMap.get(id).deleted);
  return { history: out, upload, del, added: incoming.length, removed };
}
