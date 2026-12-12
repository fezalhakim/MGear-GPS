import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureIds, mergeRuns } from '../js/sync.js';

const mk = (at, t100, extra = {}) => ({ at, device: 'RaceBox', rollout: true, results: { '0-100': { time: t100 } }, ...extra });

test('segerak: telefon baru dapat semua larian dari awan', () => {
  const remote = [{ id: 'a', run: mk(1000, 4.1, { no: 1 }) }, { id: 'b', run: mk(2000, 4.0, { no: 2 }) }];
  const m = mergeRuns([], remote);
  assert.equal(m.history.length, 2); assert.equal(m.added, 2); assert.equal(m.upload.length, 0);
  assert.deepEqual(m.history.map(h => h.no), [2, 1]);
});

test('segerak: larian tempatan baru dimuat naik, nombor bertembung diberi nombor baru', () => {
  const local = [mk(3000, 3.9, { no: 1 })]; ensureIds(local);
  const remote = [{ id: 'a', run: mk(1000, 4.1, { no: 1 }) }];
  const m = mergeRuns(local, remote);
  assert.equal(m.upload.length, 1); assert.equal(m.upload[0].at, 3000);
  assert.equal(m.history.length, 2);
  assert.equal(new Set(m.history.map(h => h.no)).size, 2);
});

test('segerak: padam di satu telefon hilang di telefon lain; padam tempatan dihantar ke awan', () => {
  const local = [mk(1000, 4.1, { id: 'a', no: 1 }), mk(2000, 4.0, { id: 'b', no: 2 })];
  const remote = [{ id: 'a', deleted: true }, { id: 'b', run: local[1] }, { id: 'c', run: mk(3000, 3.8, { no: 3 }) }];
  const m = mergeRuns(local, remote, ['c']);
  assert.deepEqual(m.history.map(h => h.id), ['b']);
  assert.equal(m.removed, 1); assert.deepEqual(m.del, ['c']);
});

test('segerak: larian sama (import dua kali di dua telefon) tidak berganda', () => {
  const local = [mk(1000, 4.1, { id: 'x1', no: 1 })];
  const remote = [{ id: 'y9', run: mk(1000, 4.1, { no: 5 }) }];
  const m = mergeRuns(local, remote);
  assert.equal(m.history.length, 1); assert.equal(m.history[0].id, 'y9'); assert.equal(m.upload.length, 0);
});
