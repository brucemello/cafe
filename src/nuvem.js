// Conta Google e banco (Firebase). Vira ../nuvem.js com:
//   npx esbuild src/nuvem.js --bundle --minify --format=iife --outfile=nuvem.js
// A apiKey só identifica o projeto. Quem protege os dados são as regras em firestore.rules.
import { initializeApp } from "firebase/app";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, EmailAuthProvider, signInWithPopup, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, sendEmailVerification, updateProfile, reauthenticateWithPopup, reauthenticateWithCredential, signOut, deleteUser, onAuthStateChanged } from "firebase/auth";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, setDoc, deleteDoc, updateDoc, arrayUnion, arrayRemove, onSnapshot, getDocs, getDocsFromServer, getDoc, getDocFromServer, deleteField, Timestamp, increment, serverTimestamp, query, orderBy, limit, terminate, clearIndexedDbPersistence, waitForPendingWrites } from "firebase/firestore";

const app = initializeApp({
  apiKey: "AIzaSyDVJAtHrVrRwcAHE_b6IAfH6Upfp1hqzWo",
  authDomain: "extracao-cafe.firebaseapp.com",
  projectId: "extracao-cafe",
  storageBucket: "extracao-cafe.firebasestorage.app",
  messagingSenderId: "818901512351",
  appId: "1:818901512351:web:5cb52175ba4e1e6141f2aa",
});
// App Check: prova ao banco que o pedido vem deste site. A chave de site é pública. Vazia = desligado.
const CHAVE_SITE = "6LfI11QuAAAAAHQJ9JhdPBeBTjQRHo30fZ1uVwvJ";
// Se um bloqueador impedir a verificação, desiste em 10 s em vez de travar o app
class Verificador extends ReCaptchaEnterpriseProvider {
  getToken() { return Promise.race([super.getToken(), new Promise((_, no) => setTimeout(() => no(new Error("verificacao")), 10000))]); }
}
if (CHAVE_SITE) initializeAppCheck(app, { provider: new Verificador(CHAVE_SITE), isTokenAutoRefreshEnabled: true });
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
auth.languageCode = "pt-BR";
const db = initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
const KINDS = ["receitas", "diario", "pacotes", "ajustes"];
const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" }); return p; };
const col = kind => collection(db, "pessoas", auth.currentUser.uid, kind);
const ref = (kind, id) => doc(db, "pessoas", auth.currentUser.uid, kind, id);
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tempo")), ms))]);

const DIAS = 7; // o mesmo número está em firestore.rules
const prazo = d => {
  const x = d.data({ serverTimestamps: "estimate" }), ms = t => t?.toMillis?.() || 0;
  return { uid: d.id, nome: x.nome || "", email: x.email || "", livre: x.livre === true, ate: ms(x.ate) || ms(x.inicio) + DIAS * 864e5, pedido: ms(x.pedido), fim: ms(x.fim) };
};
async function clear() { await terminate(db); await clearIndexedDbPersistence(db).catch(() => {}); }

window.Nuvem = {
  ouvir: cb => onAuthStateChanged(auth, u => cb(u && { uid: u.uid, nome: u.displayName || "", email: u.email || "", senha: !u.providerData.some(p => p.providerId === "google.com") })),
  entrar: () => signInWithPopup(auth, google()),
  entrarEmail: (email, senha) => signInWithEmailAndPassword(auth, email, senha),
  async criar(nome, email, senha) {
    const { user } = await createUserWithEmailAndPassword(auth, email, senha);
    if (nome) await updateProfile(user, { displayName: nome }).catch(() => {});
    sendEmailVerification(user).catch(() => {});
    return nome;
  },
  esqueci: email => sendPasswordResetEmail(auth, email),
  // Espera o que falta subir antes de limpar este aparelho
  async sair() { await soon(waitForPendingWrites(db), 8000); await signOut(auth); await clear(); },
  assistir(cb, bad) { const offs = KINDS.map(k => onSnapshot(col(k), s => cb(k, s.docs.map(d => ({ ...d.data(), id: d.id })), s.metadata.fromCache), bad)); return () => offs.forEach(f => f()); },
  put: (kind, { id, ...x }) => setDoc(ref(kind, id), x),
  del: (kind, id) => deleteDoc(ref(kind, id)),
  uso: (id, u, add) => updateDoc(ref("pacotes", id), { usos: add ? arrayUnion(u) : arrayRemove(u) }),
  // Fase de teste: em que dias o app foi usado e quantos preparos. quem = {nome, email}, só depois do aceite
  contar: (dia, campo, versao, quem) => setDoc(doc(db, "uso", auth.currentUser.uid), { ultimo: serverTimestamp(), versao, ...quem, dias: { [dia]: { [campo]: increment(1) } } }, { merge: true }),
  opinar: o => setDoc(doc(collection(db, "opinioes")), { ...o, em: serverTimestamp() }),
  semUso: () => deleteDoc(doc(db, "uso", auth.currentUser.uid)),
  // Quem decide é a regra do banco: só o administrador consegue ler esta coleção
  souAdmin: () => getDocsFromServer(query(collection(db, "uso"), limit(1))).then(() => true, e => e.code === "permission-denied" ? false : null),
  // Prazo de uso. O primeiro acesso cria o registro com a hora do servidor; depois, só o administrador muda o prazo.
  // cb recebe null quando não dá para saber (sem internet na primeira vez ou regras antigas).
  async acesso(quem, cb) {
    const r = doc(db, "acessos", auth.currentUser.uid);
    try { if (!(await getDocFromServer(r)).exists()) await setDoc(r, { inicio: serverTimestamp(), ...quem }); }
    catch (e) { cb(null); if (e.code === "permission-denied") return () => {}; }
    return onSnapshot(r, d => d.exists() && cb(prazo(d)), () => cb(null));
  },
  pedir: () => updateDoc(doc(db, "acessos", auth.currentUser.uid), { pedido: serverTimestamp() }),
  vigiar: cb => onSnapshot(collection(db, "acessos"), s => cb(s.docs.map(prazo)), () => cb([])),
  liberar: (uid, { livre = false, ate, fim }) => updateDoc(doc(db, "acessos", uid), { livre, ate: ate ? Timestamp.fromMillis(ate) : deleteField(), pedido: deleteField(), fim: fim ? serverTimestamp() : deleteField() }),
  bloqueado: () => getDoc(doc(db, "bloqueados", auth.currentUser.uid)).then(d => d.exists(), () => false),
  bloquear: (uid, sim, nome) => sim ? setDoc(doc(db, "bloqueados", uid), { em: serverTimestamp(), nome }) : deleteDoc(doc(db, "bloqueados", uid)),
  async painel() {
    const [u, b, o, a] = await Promise.all([getDocs(collection(db, "uso")), getDocs(collection(db, "bloqueados")), getDocs(query(collection(db, "opinioes"), orderBy("em", "desc"), limit(50))), getDocs(collection(db, "acessos")).catch(() => null)]);
    return { acessos: a && a.docs.map(prazo), uso: u.docs.map(d => ({ ...d.data(), uid: d.id })), bloqueados: b.docs.map(d => ({ uid: d.id, nome: d.data().nome || "" })), opinioes: o.docs.map(d => ({ ...d.data(), em: d.data().em?.toMillis?.() || 0 })) };
  },
  async apagarTudo(senha) {
    const u = auth.currentUser;
    if (senha === undefined) await reauthenticateWithPopup(u, google());
    else await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, senha));
    await soon(deleteDoc(doc(db, "uso", u.uid)), 5000).catch(() => {});
    await soon(deleteDoc(doc(db, "acessos", u.uid)), 5000).catch(() => {});
    for (const k of KINDS) for (const d of (await getDocs(col(k))).docs) await deleteDoc(d.ref);
    await deleteUser(auth.currentUser); await clear();
  },
};
dispatchEvent(new Event("nuvem"));
