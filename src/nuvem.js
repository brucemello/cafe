// Conta Google e banco (Firebase). Vira ../nuvem.js com:
//   npx esbuild src/nuvem.js --bundle --minify --format=iife --outfile=nuvem.js
// A apiKey só identifica o projeto. Quem protege os dados são as regras em firestore.rules.
import { initializeApp } from "firebase/app";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, reauthenticateWithPopup, signOut, deleteUser, onAuthStateChanged } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, updateDoc, arrayUnion, arrayRemove, onSnapshot, getDocs, terminate, clearIndexedDbPersistence, waitForPendingWrites } from "firebase/firestore";

const app = initializeApp({
  apiKey: "AIzaSyDVJAtHrVrRwcAHE_b6IAfH6Upfp1hqzWo",
  authDomain: "extracao-cafe.firebaseapp.com",
  projectId: "extracao-cafe",
  storageBucket: "extracao-cafe.firebasestorage.app",
  messagingSenderId: "818901512351",
  appId: "1:818901512351:web:5cb52175ba4e1e6141f2aa",
});
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
auth.languageCode = "pt-BR";
const db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const KINDS = ["receitas", "diario", "pacotes"];
const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return p; };
const col = kind => collection(db, "pessoas", auth.currentUser.uid, kind);
const ref = (kind, id) => doc(db, "pessoas", auth.currentUser.uid, kind, id);
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tempo")), ms))]);

async function clear() { await terminate(db); await clearIndexedDbPersistence(db).catch(() => {}); }

window.Nuvem = {
  ouvir: cb => onAuthStateChanged(auth, u => cb(u && { uid: u.uid, nome: u.displayName || "", email: u.email || "" })),
  entrar: () => signInWithPopup(auth, google()),
  // Espera o que falta subir antes de limpar este aparelho
  async sair() { await soon(waitForPendingWrites(db), 8000); await signOut(auth); await clear(); },
  assistir(cb, bad) { const offs = KINDS.map(k => onSnapshot(col(k), s => cb(k, s.docs.map(d => ({ ...d.data(), id: d.id })), s.metadata.fromCache), bad)); return () => offs.forEach(f => f()); },
  put: (kind, { id, ...x }) => setDoc(ref(kind, id), x),
  del: (kind, id) => deleteDoc(ref(kind, id)),
  uso: (id, u, add) => updateDoc(ref("pacotes", id), { usos: add ? arrayUnion(u) : arrayRemove(u) }),
  async apagarTudo() {
    await reauthenticateWithPopup(auth.currentUser, google());
    for (const k of KINDS) for (const d of (await getDocs(col(k))).docs) await deleteDoc(d.ref);
    await deleteUser(auth.currentUser); await clear();
  },
};
dispatchEvent(new Event("nuvem"));
