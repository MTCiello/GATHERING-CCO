// Ponto de entrada. Por enquanto: inicia o Firebase e o login com Google.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const status = document.getElementById("status");
const btnLogin = document.getElementById("btn-login");
const btnLogout = document.getElementById("btn-logout");
const usuario = document.getElementById("usuario");

// Exportado para as próximas telas (jogadores, torneios, partidas).
export let db = null;

if (firebaseConfig.apiKey === "COLE_AQUI") {
  status.textContent = "Firebase ainda não configurado: preencha js/firebase-config.js.";
} else {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  db = getFirestore(app);

  btnLogin.addEventListener("click", () => signInWithPopup(auth, new GoogleAuthProvider()));
  btnLogout.addEventListener("click", () => signOut(auth));

  onAuthStateChanged(auth, (user) => {
    btnLogin.hidden = !!user;
    btnLogout.hidden = !user;
    usuario.hidden = !user;
    usuario.textContent = user ? user.displayName : "";
  });
}
