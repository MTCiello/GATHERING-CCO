// Mesa casual: contador de vida e tempo de jogo no centro. Não conta para o competitivo.
import { esc, $, $$, aviso, acao, dialogo } from "./ui.js";
import { FORMATOS } from "./formatos.js";

const CHAVE = "gcco:mesa";
let relogio = null, wake = null;

export function pararMesa() {
  clearInterval(relogio); relogio = null;
  wake?.release?.().catch(() => {}); wake = null;
  document.body.classList.remove("em-jogo");
}

export async function telaMesa(main, ctx) {
  const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null");
  if (salvo && !salvo.fim) return jogo(main, ctx, salvo);
  const lista = ctx.listaJogadores;
  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › Mesa casual</nav>
    <h2>Mesa casual</h2>
    <p class="suave">Contador de vida com o tempo de jogo no centro. Partidas casuais não contam para ranking, rivais nem conquistas competitivas.</p>
    <form id="cfg" class="cartao">
      <label>Formato <select name="formato">${Object.entries(FORMATOS).map(([k, f]) => `<option value="${k}">${esc(f.nome)}</option>`).join("")}</select></label>
      <label>Jogadores <select name="n">${[2, 3, 4, 5, 6].map((n) => `<option ${n === 4 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label>Vida inicial <input name="vida" type="number" value="40" min="1"></label>
      <label>Tempo <select name="limite"><option value="0">Só contar o tempo</option>
        ${[30, 45, 60, 75, 90, 120].map((m) => `<option value="${m}">Limite de ${m} min</option>`).join("")}</select></label>
      <div id="nomes"></div>
      <datalist id="dl-jog">${lista.map((j) => `<option value="${esc(j.apelido || j.nome)}">`).join("")}</datalist>
      <button>Começar</button>
    </form>`;
  const form = $("#cfg");
  const nomes = () => {
    const n = +form.n.value;
    const ant = $$("#nomes input").map((i) => i.value);
    $("#nomes").innerHTML = Array.from({ length: n }, (_, i) =>
      `<label>Jogador ${i + 1} <input name="j${i}" list="dl-jog" value="${esc(ant[i] || "")}" placeholder="nome ou convidado"></label>`).join("");
  };
  nomes();
  form.n.addEventListener("change", nomes);
  form.formato.addEventListener("change", () => { form.vida.value = FORMATOS[form.formato.value].tipo === "multi" ? 40 : 20; });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const n = +form.n.value;
    const porNome = Object.fromEntries(lista.map((j) => [(j.apelido || j.nome).toLowerCase(), j.id]));
    const estado = {
      formato: form.formato.value, vidaInicial: +form.vida.value, limiteMin: +form.limite.value,
      inicio: Date.now(), pausadoEm: null, pausaTotal: 0,
      jogadores: Array.from({ length: n }, (_, i) => {
        const nome = form["j" + i].value.trim() || `Jogador ${i + 1}`;
        return { nome, jogadorId: porNome[nome.toLowerCase()] || null, vida: +form.vida.value, morreuEm: null };
      })
    };
    sessionStorage.setItem(CHAVE, JSON.stringify(estado));
    jogo(main, ctx, estado);
  });
}

function jogo(main, ctx, st) {
  const salvar = () => sessionStorage.setItem(CHAVE, JSON.stringify(st));
  document.body.classList.add("em-jogo");
  navigator.wakeLock?.request("screen").then((w) => { wake = w; }).catch(() => {});
  const n = st.jogadores.length;
  main.innerHTML = `<div class="mesa-jogo n${n}">
    ${st.jogadores.map((j, i) => `<div class="painel ${girado(i, n) ? "girado" : ""}" data-i="${i}" style="--h:${(i * 67) % 360}">
      <button class="mais" aria-label="mais vida"></button><button class="menos" aria-label="menos vida"></button>
      <div class="info"><div class="nomej">${esc(j.nome)}</div><div class="vida">${j.vida}</div><div class="delta"></div></div></div>`).join("")}
    <div class="centro"><button id="relogio" title="Pausar/continuar">--:--</button><button id="menu-mesa" class="sec mini">☰</button></div>
  </div>`;

  const pinta = () => st.jogadores.forEach((j, i) => {
    const p = $(`.painel[data-i="${i}"]`);
    $(".vida", p).textContent = j.vida;
    p.classList.toggle("morto", j.vida <= 0);
  });
  const deltas = {};
  const muda = (i, d) => {
    const j = st.jogadores[i];
    j.vida += d;
    if (j.vida <= 0 && !j.morreuEm) j.morreuEm = Date.now();
    if (j.vida > 0) j.morreuEm = null;
    const p = $(`.painel[data-i="${i}"]`);
    clearTimeout(deltas[i]?.t);
    const acum = (deltas[i]?.v || 0) + d;
    $(".delta", p).textContent = acum > 0 ? "+" + acum : acum;
    deltas[i] = { v: acum, t: setTimeout(() => { $(".delta", p).textContent = ""; deltas[i] = null; }, 1500) };
    pinta(); salvar();
  };
  // Toque: ±1. Segurar: ±10 a cada meio segundo.
  $$(".painel").forEach((p) => {
    const i = +p.dataset.i;
    for (const [sel, s] of [[".mais", 1], [".menos", -1]]) {
      const b = $(sel, p);
      let t = null, rep = null, segurou = false;
      const fim = () => { clearTimeout(t); clearInterval(rep); };
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault(); segurou = false;
        t = setTimeout(() => { segurou = true; muda(i, 10 * s); rep = setInterval(() => muda(i, 10 * s), 500); }, 500);
      });
      b.addEventListener("pointerup", () => { fim(); if (!segurou) muda(i, s); });
      b.addEventListener("pointerleave", fim);
      b.addEventListener("pointercancel", fim);
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    }
  });
  pinta();

  const decorrido = () => Math.floor(((st.pausadoEm || Date.now()) - st.inicio - st.pausaTotal) / 1000);
  const fmt = (s) => { const neg = s < 0; s = Math.abs(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (neg ? "-" : "") + (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  const tick = () => {
    const el = $("#relogio"); if (!el) return pararMesa();
    const d = decorrido();
    if (st.limiteMin) {
      const resta = st.limiteMin * 60 - d;
      el.textContent = resta > 0 ? fmt(resta) : "Tempo!";
      el.classList.toggle("acabou", resta <= 0);
    } else el.textContent = fmt(d);
    el.classList.toggle("pausado", !!st.pausadoEm);
  };
  clearInterval(relogio); relogio = setInterval(tick, 1000); tick();
  $("#relogio").addEventListener("click", () => {
    if (st.pausadoEm) { st.pausaTotal += Date.now() - st.pausadoEm; st.pausadoEm = null; }
    else st.pausadoEm = Date.now();
    salvar(); tick();
  });
  $("#menu-mesa").addEventListener("click", async () => {
    const vivos = st.jogadores.map((j, i) => [j, i]).filter(([j]) => j.vida > 0);
    const v = await dialogo("Mesa casual", `
      <label>Quem venceu? <select name="venc"><option value="">Ninguém (só encerrar)</option>
        ${st.jogadores.map((j, i) => `<option value="${i}" ${vivos.length === 1 && vivos[0][1] === i ? "selected" : ""}>${esc(j.nome)}</option>`).join("")}</select></label>
      <label class="check"><input type="checkbox" name="salvar" ${ctx.podeSalvarCasual() ? "checked" : "disabled"}> Registrar como partida casual ${ctx.podeSalvarCasual() ? "" : "(entre com Google para registrar)"}</label>
      <label class="check"><input type="checkbox" name="reiniciar"> Só reiniciar as vidas e o tempo</label>`, "Encerrar");
    if (!v) return;
    if (v.reiniciar) {
      st.jogadores.forEach((j) => { j.vida = st.vidaInicial; j.morreuEm = null; });
      Object.assign(st, { inicio: Date.now(), pausadoEm: null, pausaTotal: 0 });
      salvar(); pinta(); tick(); return;
    }
    if (v.salvar && ctx.podeSalvarCasual()) {
      const ok = await acao(() => ctx.salvarCasual({
        formato: st.formato, data: new Date().toISOString().slice(0, 10), vidaInicial: st.vidaInicial,
        duracaoSeg: decorrido(), vencedor: v.venc === "" ? null : +v.venc,
        jogadores: st.jogadores.map((j) => ({ nome: j.nome, jogadorId: j.jogadorId, vidaFinal: j.vida, eliminado: j.vida <= 0 }))
      }), "Partida casual registrada");
      if (!ok) return;
    }
    sessionStorage.removeItem(CHAVE);
    pararMesa();
    location.hash = "#/mesa";
    telaMesa(main, ctx);
  });
}

// Quem fica do lado de lá da mesa vê o painel de cabeça para baixo.
function girado(i, n) {
  if (n === 2) return i === 0;
  if (n === 3) return i === 0;
  if (n === 4) return i < 2;
  return i < Math.ceil(n / 2);
}
