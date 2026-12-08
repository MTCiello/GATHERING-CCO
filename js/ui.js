// Utilidades de interface.
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

export function dataBR(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return `${d}/${m}/${a}`;
}

export function pct(x) { return Math.round(x * 100) + "%"; }

export function aviso(msg, tipo = "ok") {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const el = document.createElement("div");
  el.className = "toast " + tipo;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// Executa uma ação de gravação mostrando erro amigável.
export async function acao(fn, okMsg) {
  try { await fn(); if (okMsg) aviso(okMsg); return true; }
  catch (e) {
    console.error(e);
    aviso(e.code === "permission-denied" ? "Sem permissão: só admins podem alterar." : "Erro: " + (e.message || e), "erro");
    return false;
  }
}

// Diálogo simples com formulário; resolve com os valores ou null.
export function dialogo(titulo, corpoHtml, textoOk = "Salvar") {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.innerHTML = `<form method="dialog"><h3>${esc(titulo)}</h3>${corpoHtml}
      <div class="acoes"><button value="cancelar" class="sec" formnovalidate>Cancelar</button><button value="ok">${esc(textoOk)}</button></div></form>`;
    document.body.appendChild(d);
    const form = d.querySelector("form");
    d.addEventListener("close", () => {
      const ok = d.returnValue === "ok";
      const vals = Object.fromEntries(new FormData(form).entries());
      for (const cb of form.querySelectorAll("input[type=checkbox]")) vals[cb.name] = cb.checked;
      const multi = {};
      for (const sel of form.querySelectorAll("select[multiple]")) multi[sel.name] = [...sel.selectedOptions].map((o) => o.value);
      d.remove();
      resolve(ok ? { ...vals, ...multi } : null);
    });
    d.showModal();
  });
}
