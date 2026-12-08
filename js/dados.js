// Camada de dados. Com o Firebase configurado usa Firestore e login Google.
// Sem configuração, roda em "modo demonstração": tudo fica no navegador (localStorage) e você é admin.
import { firebaseConfig } from "./firebase-config.js?v=202612081625";

const SDK = "https://www.gstatic.com/firebasejs/13.4.0";
export const modoDemo = !firebaseConfig.apiKey || firebaseConfig.apiKey === "COLE_AQUI";

let fs = null, db = null, auth = null, authMod = null;
const estado = { usuario: null, admin: false, ouvintes: [] };

export async function iniciar() {
  if (modoDemo) {
    estado.usuario = { displayName: "Modo demonstração", uid: "demo" };
    estado.admin = true;
    avisar();
    return;
  }
  const [{ initializeApp }, fsMod, aMod] = await Promise.all([
    import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-firestore.js`), import(`${SDK}/firebase-auth.js`)
  ]);
  fs = fsMod; authMod = aMod;
  const app = initializeApp(firebaseConfig);
  db = fs.getFirestore(app);
  auth = aMod.getAuth(app);
  aMod.onAuthStateChanged(auth, async (u) => {
    estado.usuario = u;
    estado.admin = false;
    if (u) {
      try { estado.admin = (await fs.getDoc(fs.doc(db, "admins", u.uid))).exists(); } catch { estado.admin = false; }
    }
    avisar();
  });
}

function avisar() { estado.ouvintes.forEach((f) => f(estado)); }
export function aoMudarLogin(f) { estado.ouvintes.push(f); f(estado); }
export function ehAdmin() { return estado.admin; }
export function usuarioAtual() { return estado.usuario; }

export async function entrar() {
  if (modoDemo) return;
  await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
}
export async function sair() { if (!modoDemo) await authMod.signOut(auth); }

// ---- CRUD ----
const LS = "gcco:";
const lerLS = (col) => JSON.parse(localStorage.getItem(LS + col) || "{}");
const gravarLS = (col, v) => localStorage.setItem(LS + col, JSON.stringify(v));
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Firestore não aceita undefined: limpa antes de gravar.
const limpar = (o) => JSON.parse(JSON.stringify(o));

export async function listar(col, campo, valor) {
  if (modoDemo) {
    const todos = Object.entries(lerLS(col)).map(([id, d]) => ({ ...d, id }));
    return campo ? todos.filter((d) => d[campo] === valor) : todos;
  }
  const ref = fs.collection(db, col);
  const q = campo ? fs.query(ref, fs.where(campo, "==", valor)) : ref;
  const snap = await fs.getDocs(q);
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

export async function obter(col, id) {
  if (modoDemo) { const d = lerLS(col)[id]; return d ? { ...d, id } : null; }
  const s = await fs.getDoc(fs.doc(db, col, id));
  return s.exists() ? { ...s.data(), id: s.id } : null;
}

export async function criar(col, dados) {
  const d = limpar({ ...dados, criadoEm: Date.now() });
  delete d.id;
  if (modoDemo) { const t = lerLS(col); const id = novoId(); t[id] = d; gravarLS(col, t); return id; }
  const r = await fs.addDoc(fs.collection(db, col), d);
  return r.id;
}

export async function salvar(col, id, dados) {
  const d = limpar(dados);
  delete d.id;
  if (modoDemo) { const t = lerLS(col); t[id] = d; gravarLS(col, t); return; }
  await fs.setDoc(fs.doc(db, col, id), d);
}

export async function apagar(col, id) {
  if (modoDemo) { const t = lerLS(col); delete t[id]; gravarLS(col, t); return; }
  await fs.deleteDoc(fs.doc(db, col, id));
}
