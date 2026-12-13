// Simpanan online (Firebase Auth + Firestore). Dimuat hanya bila diperlukan.
import { FIREBASE_CONFIG } from './cloud-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const cfg = () => globalThis.__MGEAR_FB || FIREBASE_CONFIG; // __MGEAR_FB: untuk ujian (emulator)
let fb = null;

export const cloudReady = () => !!cfg();

async function load() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => import(SDK + f)));
  // long polling: lebih stabil di rangkaian mudah alih & proksi yang menahan aliran data
  const c = cfg(), a = app.initializeApp(c), au = auth.getAuth(a), db = fs.initializeFirestore(a, { experimentalForceLongPolling: true });
  if (c.emulator) { auth.connectAuthEmulator(au, 'http://' + c.emulator.auth, { disableWarnings: true }); fs.connectFirestoreEmulator(db, ...c.emulator.fs.split(':').map((v, i) => i ? +v : v)); }
  fb = { auth, fs, au, db };
  return fb;
}

export async function watchUser(cb) { const f = await load(); f.auth.onAuthStateChanged(f.au, u => cb(u ? { uid: u.uid, email: u.email || u.displayName || '' } : null)); }
export async function signInEmail(email, pw, create) {
  const f = await load();
  await (create ? f.auth.createUserWithEmailAndPassword : f.auth.signInWithEmailAndPassword)(f.au, email, pw);
}
export async function signInGoogle() {
  const f = await load(), p = new f.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  await f.auth.signInWithPopup(f.au, p);
}
export async function resetPassword(email) { const f = await load(); await f.auth.sendPasswordResetEmail(f.au, email); }
export async function signOutCloud() { const f = await load(); await f.auth.signOut(f.au); }

const runsCol = (f, uid) => f.fs.collection(f.db, 'users', uid, 'runs');

/** Semua larian dalam awan: [{ id, deleted, run }] */
export async function pullRuns(uid) {
  const f = await load();
  const snap = await f.fs.getDocs(runsCol(f, uid));
  return snap.docs.map(d => { const v = d.data(); let run = null; try { run = v.json ? JSON.parse(v.json) : null; } catch {} return { id: d.id, deleted: !!v.deleted, run }; });
}

/** Muat naik larian dan tanda larian yang dipadam (dalam kumpulan 400). */
export async function pushChanges(uid, runs, delIds) {
  const f = await load();
  const ops = [...runs.map(r => ['set', r]), ...delIds.map(id => ['del', id])];
  for (let i = 0; i < ops.length; i += 400) {
    const b = f.fs.writeBatch(f.db);
    for (const [k, v] of ops.slice(i, i + 400)) {
      if (k === 'set') b.set(f.fs.doc(runsCol(f, uid), v.id), { at: v.at || 0, deleted: false, updated: Date.now(), json: JSON.stringify(v) });
      else b.set(f.fs.doc(runsCol(f, uid), v), { deleted: true, updated: Date.now(), json: '' });
    }
    await b.commit();
  }
}

/** Mesej ralat yang mudah difahami. */
export function cloudError(e) {
  const c = e?.code || '';
  if (/popup-(blocked|closed)|cancelled-popup|operation-not-supported|web-storage/.test(c)) return 'popup';
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'cred';
  if (/email-already-in-use/.test(c)) return 'exists';
  if (/weak-password/.test(c)) return 'weak';
  if (/invalid-email/.test(c)) return 'email';
  if (/network|unavailable|failed-to-fetch/.test(c) || /fetch|network/i.test(e?.message || '')) return 'net';
  return 'other';
}
