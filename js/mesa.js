// Mesa casual: contador de vida inspirado no Lifetap.
// Toque no lado esquerdo tira vida, no direito põe; segurar acelera de 10 em 10.
// Cada painel tem dano de comandante (com parceiro) e contadores; o centro tem tempo, turnos, dados e menu.
// O estado fica salvo no aparelho: se o navegador fechar, a partida continua. Não conta para o competitivo.
import { esc, $, $$, acao, aviso } from "./ui.js?v=202612081438";
import { FORMATOS } from "./formatos.js?v=202612081438";

const CHAVE = "gcco:mesa";
const CHAVE_CFG = "gcco:mesa-cfg";
const CORES = ["#7a2f3a", "#2f5f7a", "#3a7a3f", "#7a6a2f", "#5a3a7a", "#2f7a72"];
const CONTADORES = [
  ["veneno", "☠️", "Veneno"], ["imposto", "👑", "Imposto do comandante"], ["energia", "⚡", "Energia"],
  ["experiencia", "✨", "Experiência"], ["tesouro", "💰", "Tesouros"], ["rad", "☢️", "Rad"], ["tempestade", "🌀", "Tempestade (storm)"]
];
let relogio = null, wake = null;

export function pararMesa() {
  clearInterval(relogio); relogio = null;
  wake?.release?.().catch(() => {}); wake = null;
  document.body.classList.remove("em-jogo");
}

const carregar = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || "null"); } catch { return null; } };

async function arteDaCarta(nome) {
  if (!nome) return null;
  try {
    const r = await fetch("https://api.scryfall.com/cards/named?fuzzy=" + encodeURIComponent(nome));
    if (!r.ok) return null;
    const c = await r.json();
    return c.image_uris?.art_crop || c.card_faces?.[0]?.image_uris?.art_crop || null;
  } catch { return null; }
}

// Sugestões de nomes de carta enquanto digita (Scryfall autocomplete).
async function sugerirCartas(q) {
  if (!q || q.trim().length < 2) return [];
  try {
    const r = await fetch("https://api.scryfall.com/cards/autocomplete?q=" + encodeURIComponent(q.trim()));
    return r.ok ? (await r.json()).data.slice(0, 12) : [];
  } catch { return []; }
}

// Todas as artes diferentes de uma carta, para o jogador escolher a que quiser.
async function artesDaCarta(nome) {
  if (!nome) return [];
  try {
    const q = `!"${nome.replace(/"/g, "")}"`;
    const r = await fetch("https://api.scryfall.com/cards/search?unique=art&order=released&q=" + encodeURIComponent(q));
    if (!r.ok) { const a = await arteDaCarta(nome); return a ? [{ arte: a, set: "" }] : []; }
    const lista = (await r.json()).data || [];
    return lista.map((c) => ({ arte: c.image_uris?.art_crop || c.card_faces?.[0]?.image_uris?.art_crop, set: (c.set || "").toUpperCase() }))
      .filter((x) => x.arte).slice(0, 24);
  } catch { return []; }
}

// Liga um campo de texto às sugestões do Scryfall (usa um <datalist> próprio).
export function ligarSugestoes(inp) {
  const id = "dl-carta-" + Math.random().toString(36).slice(2, 8);
  const dl = document.createElement("datalist");
  dl.id = id;
  inp.setAttribute("list", id);
  inp.after(dl);
  let t = null;
  inp.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const nomes = await sugerirCartas(inp.value);
      dl.innerHTML = nomes.map((n) => `<option value="${esc(n)}">`).join("");
    }, 250);
  });
}

// ---------------- Configuração ----------------
export async function telaMesa(main, ctx) {
  const salvo = carregar();
  if (salvo && !salvo.fim) return jogo(main, ctx, salvo);
  const lista = ctx.listaJogadores;
  const cfg = JSON.parse(localStorage.getItem(CHAVE_CFG) || "{}");
  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › Mesa casual</nav>
    <h2>Mesa casual</h2>
    <p class="suave">Contador de vida para a mesa: toque à esquerda para tirar vida e à direita para pôr; segure para ir de 10 em 10.
      Partidas casuais não contam para ranking, rivais nem títulos.</p>
    <form id="cfg" class="cartao">
      <div class="cols2">
        <label>Formato <select name="formato">${Object.entries(FORMATOS).map(([k, f]) => `<option value="${k}" ${cfg.formato === k ? "selected" : ""}>${esc(f.nome)}</option>`).join("")}</select></label>
        <label>Jogadores <select name="n">${[2, 3, 4, 5, 6].map((n) => `<option ${n === (cfg.n || 4) ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label>Vida inicial <select name="vida">${[20, 25, 30, 40].map((v) => `<option ${v === (cfg.vida || 40) ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>Tempo <select name="modoTempo">
          <option value="cronometro">Cronômetro (só conta)</option>
          ${[45, 60, 75, 90, 120].map((m) => `<option value="${m}" ${String(cfg.modoTempo) === String(m) ? "selected" : ""}>Regressivo de ${m} min</option>`).join("")}</select></label>
      </div>
      <label class="check"><input type="checkbox" name="sortear" ${cfg.sortear === false ? "" : "checked"}> Sortear quem começa</label>
      <label class="check"><input type="checkbox" name="cmdVida" ${cfg.cmdVida === false ? "" : "checked"}> Dano de comandante também tira vida</label>
      <h3>Jogadores</h3>
      <div id="nomes"></div>
      <datalist id="dl-jog">${lista.map((j) => `<option value="${esc(j.apelido || j.nome)}">`).join("")}</datalist>
      <button id="comecar-mesa">Começar</button>
    </form>`;
  const form = $("#cfg");
  const porNome = (n) => lista.find((j) => (j.apelido || j.nome).toLowerCase() === (n || "").toLowerCase());
  const linhas = () => {
    const n = +form.n.value;
    const ant = $$("#nomes .linha-j").map((l) => ({ nome: $("[name^=j]", l).value, arte: $("[name^=a]", l).value, cor: $("[name^=c]", l).value }));
    const ult = cfg.jogadores || [];
    $("#nomes").innerHTML = Array.from({ length: n }, (_, i) => {
      const v = ant[i] || ult[i] || {};
      return `<div class="linha-j">
        <input type="color" name="c${i}" value="${esc(v.cor || CORES[i % CORES.length])}" title="Cor">
        <input name="j${i}" list="dl-jog" value="${esc(v.nome || "")}" placeholder="Jogador ${i + 1}">
        <input name="a${i}" value="${esc(v.arte || "")}" placeholder="Carta para o fundo (opcional)"></div>`;
    }).join("");
    $$("#nomes [name^=a]").forEach(ligarSugestoes);
    // Ao escolher um jogador cadastrado, sugere o comandante salvo como arte.
    $$("#nomes [name^=j]").forEach((inp) => inp.addEventListener("change", () => {
      const j = porNome(inp.value);
      const arte = inp.parentElement.querySelector("[name^=a]");
      const d = (j?.decks || []).find((x) => x.formato === form.formato.value && x.comandante) || (j?.decks || []).find((x) => x.comandante);
      if (d && !arte.value) arte.value = d.comandante.split(/\s*\/\/?\s*/)[0];
    }));
  };
  linhas();
  form.n.addEventListener("change", linhas);
  form.formato.addEventListener("change", () => { form.vida.value = FORMATOS[form.formato.value].tipo === "multi" ? 40 : 20; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#comecar-mesa").disabled = true;
    $("#comecar-mesa").textContent = "Preparando a mesa…";
    const n = +form.n.value;
    const base = Array.from({ length: n }, (_, i) => ({
      nome: form["j" + i].value.trim(), arte: form["a" + i].value.trim(), cor: form["c" + i].value
    }));
    localStorage.setItem(CHAVE_CFG, JSON.stringify({ formato: form.formato.value, n, vida: +form.vida.value,
      modoTempo: form.modoTempo.value, sortear: form.sortear.checked, cmdVida: form.cmdVida.checked, jogadores: base }));
    const artes = await Promise.all(base.map((b) => arteDaCarta(b.arte)));
    const vida = +form.vida.value;
    const inicial = form.sortear.checked ? Math.floor(Math.random() * n) : 0;
    const st = {
      formato: form.formato.value, vidaInicial: vida, cmdVida: form.cmdVida.checked,
      modoTempo: form.modoTempo.value === "cronometro" ? "cronometro" : "regressivo", limiteMin: +form.modoTempo.value || 0,
      inicio: Date.now(), pausadoEm: null, pausaTotal: 0, turno: 1, vez: inicial, inicial, turnoInicio: Date.now(),
      mostrarInicial: form.sortear.checked, monarca: null, iniciativa: null, diaNoite: null, log: [], desfazer: [],
      jogadores: base.map((b, i) => ({
        nome: b.nome || `Jogador ${i + 1}`, jogadorId: porNome(b.nome)?.id || null, cor: b.cor, arte: artes[i], carta: artes[i] ? b.arte : "",
        vida, cont: {}, bencao: false, cmd: {}, parceiro: false, eliminado: false, eliminadoNoTurno: null
      }))
    };
    localStorage.setItem(CHAVE, JSON.stringify(st));
    jogo(main, ctx, st);
  });
}

// ---------------- Partida ----------------
function jogo(main, ctx, st) {
  const salvar = () => localStorage.setItem(CHAVE, JSON.stringify(st));
  const n = st.jogadores.length;
  document.body.classList.add("em-jogo");
  navigator.wakeLock?.request("screen").then((w) => { wake = w; }).catch(() => {});

  // Desfazer: guarda uma cópia do que muda antes de cada ação.
  const foto = () => JSON.stringify({ jogadores: st.jogadores, monarca: st.monarca, iniciativa: st.iniciativa, turno: st.turno, vez: st.vez, diaNoite: st.diaNoite });
  const marcar = () => { st.desfazer.push(foto()); if (st.desfazer.length > 60) st.desfazer.shift(); };
  const desfazer = () => {
    const f = st.desfazer.pop(); if (!f) return;
    Object.assign(st, JSON.parse(f));
    st.log.push({ t: Date.now(), turno: st.turno, txt: "Desfez a última ação" });
    salvar(); pintar();
  };
  const registrar = (txt) => { st.log.push({ t: Date.now(), turno: st.turno, txt }); if (st.log.length > 300) st.log.shift(); };

  const danoCmd = (j) => Object.values(j.cmd).reduce((m, v) => Math.max(m, v), 0);
  const verificarEliminacao = (j) => {
    const morto = j.vida <= 0 || (j.cont.veneno || 0) >= 10 || danoCmd(j) >= 21;
    if (morto && !j.eliminado) { j.eliminado = true; j.eliminadoNoTurno = st.turno; registrar(`${j.nome} foi eliminado`); }
    if (!morto && j.eliminado) { j.eliminado = false; j.eliminadoNoTurno = null; }
  };

  main.innerHTML = `<div class="mesa-jogo n${n}">
    ${st.jogadores.map((_, i) => `<div class="painel ${girado(i, n) ? "girado" : ""}" data-i="${i}">
      <button class="menos" aria-label="Tirar vida"><span>−</span></button><button class="mais" aria-label="Pôr vida"><span>+</span></button>
      <div class="info"></div><div class="acoes-painel"></div><div class="sobre" hidden></div></div>`).join("")}
    <div class="centro">
      <button id="relogio" title="Pausar ou continuar">--:--</button>
      <button id="menu-mesa" title="Menu">☰</button>
    </div>
    <div id="folha" class="folha" hidden></div>
    <div id="sorteio" class="sorteio" hidden></div>
  </div>`;

  // ---- Painéis ----
  const deltas = {};
  function pintarPainel(i) {
    const j = st.jogadores[i];
    const p = $(`.painel[data-i="${i}"]`);
    const fundo = j.arte ? `linear-gradient(rgba(0,0,0,.35), rgba(0,0,0,.55)), url("${j.arte}") center/cover` : j.cor;
    p.style.background = fundo;
    p.style.setProperty("--cor", j.cor);
    p.classList.toggle("morto", j.eliminado);
    p.classList.toggle("da-vez", st.vez === i && !j.eliminado);
    const chips = [];
    if (st.monarca === i) chips.push(`<span class="chip" title="Monarca">👑 Monarca</span>`);
    if (st.iniciativa === i) chips.push(`<span class="chip" title="Iniciativa">🏰 Iniciativa</span>`);
    if (j.bencao) chips.push(`<span class="chip" title="Bênção da cidade">🏙️</span>`);
    for (const [k, ic, nm] of CONTADORES) if (j.cont[k]) chips.push(`<span class="chip ${k === "veneno" && j.cont[k] >= 7 ? "perigo" : ""}" title="${nm}">${ic} ${j.cont[k]}</span>`);
    const cmdMax = danoCmd(j);
    if (cmdMax) chips.push(`<span class="chip ${cmdMax >= 15 ? "perigo" : ""}" title="Maior dano de comandante recebido">⚔️ ${cmdMax}</span>`);
    const inicial = st.mostrarInicial && st.inicial === i && st.turno === 1;
    // Só o conteúdo muda; os botões de vida ficam fixos para o "segurar" não se perder.
    $(".info", p).innerHTML = `
        <div class="nomej">${esc(j.nome)}${inicial ? ` <span class="chip ouro">começa</span>` : ""}</div>
        <div class="vida">${j.eliminado ? "☠" : j.vida}</div>
        <div class="delta">${deltas[i] ? (deltas[i].v > 0 ? "+" : "") + deltas[i].v : ""}</div>
        <div class="chips">${chips.join("")}</div>`;
    $(".info", p).classList.toggle("eliminado", j.eliminado);
    $(".acoes-painel", p).innerHTML = `
        <button data-abrir="cmd" title="Dano de comandante">⚔️</button>
        <button data-abrir="cont" title="Contadores">✚</button>
        <button data-abrir="fundo" title="Fundo do painel (arte de carta)">🖼️</button>
        ${st.vez === i ? `<button data-abrir="passar" class="passar" title="Passar o turno">Passar ▶</button>` : ""}`;
    $$("[data-abrir]", p).forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (b.dataset.abrir === "passar") return passarTurno();
      abrirSobre(i, b.dataset.abrir);
    }));
  }
  function pintar() {
    st.jogadores.forEach((_, i) => pintarPainel(i));
    $(".mesa-jogo").classList.toggle("noite", st.diaNoite === "noite");
  }

  function mudarVida(i, d) {
    const j = st.jogadores[i];
    marcar();
    j.vida += d;
    verificarEliminacao(j);
    const ant = deltas[i];
    clearTimeout(ant?.t);
    const v = (ant?.v || 0) + d;
    deltas[i] = { v, t: setTimeout(() => {
      registrar(`${j.nome}: ${v > 0 ? "+" : ""}${v} (vida ${j.vida})`);
      deltas[i] = null; salvar(); pintarPainel(i);
    }, 2000) };
    if (st.mostrarInicial) st.mostrarInicial = false;
    salvar(); pintarPainel(i);
  }

  // Toque: ±1. Segurar: ±10 a cada 0,45 s. Soltar em qualquer lugar da tela para.
  const holds = new Set();
  const pararTodos = () => { holds.forEach((f) => f()); holds.clear(); };
  function ligarToques(p, i) {
    for (const [sel, s] of [[".mais", 1], [".menos", -1]]) {
      const b = $(sel, p);
      let t = null, rep = null, segurou = false, ativo = false;
      const fim = () => { clearTimeout(t); clearInterval(rep); ativo = false; };
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault(); pararTodos(); segurou = false; ativo = true; holds.add(fim);
        t = setTimeout(() => { segurou = true; mudarVida(i, 10 * s); rep = setInterval(() => mudarVida(i, 10 * s), 450); }, 450);
      });
      b.addEventListener("pointerup", () => { const era = ativo; fim(); holds.delete(fim); if (era && !segurou) mudarVida(i, s); });
      b.addEventListener("pointerleave", () => { fim(); holds.delete(fim); });
      b.addEventListener("pointercancel", () => { fim(); holds.delete(fim); });
      b.addEventListener("contextmenu", (e) => e.preventDefault());
    }
  }
  st.jogadores.forEach((_, i) => ligarToques($(`.painel[data-i="${i}"]`), i));
  window.addEventListener("pointerup", pararTodos);
  window.addEventListener("blur", pararTodos);

  // ---- Janelas dentro do painel (viradas para quem está sentado ali) ----
  function abrirSobre(i, tipo) {
    const p = $(`.painel[data-i="${i}"]`);
    const caixa = $(".sobre", p);
    const j = st.jogadores[i];
    const linha = (rotulo, valor, chave, extra = "") => `<div class="linha-cont">
      <span>${rotulo}</span><button data-m="${chave}" data-d="-1">−</button><b>${valor}</b><button data-m="${chave}" data-d="1">+</button>${extra}</div>`;
    const render = () => {
      if (tipo === "fundo") return renderFundo();
      if (tipo === "cmd") {
        const fontes = [];
        st.jogadores.forEach((o, k) => {
          if (k === i) return;
          fontes.push([String(k), o.nome]);
          if (o.parceiro) fontes.push([k + "b", o.nome + " (parceiro)"]);
        });
        caixa.innerHTML = `<div class="topo-sobre"><b>⚔️ Dano de comandante recebido</b><button data-fechar>✕</button></div>
          ${fontes.map(([k, nm]) => linha(esc(nm), j.cmd[k] || 0, "cmd:" + k)).join("")}
          <label class="check"><input type="checkbox" data-parceiro ${j.parceiro ? "checked" : ""}> Eu tenho comandante parceiro</label>
          <p class="suave">21 de um mesmo comandante elimina. ${st.cmdVida ? "Também tira vida." : "Não mexe na vida."}</p>`;
      } else {
        caixa.innerHTML = `<div class="topo-sobre"><b>✚ Contadores</b><button data-fechar>✕</button></div>
          ${CONTADORES.map(([k, ic, nm]) => linha(`${ic} ${nm}`, j.cont[k] || 0, "cont:" + k)).join("")}
          <div class="toggles">
            <button data-tg="monarca" class="${st.monarca === i ? "on" : ""}">👑 Monarca</button>
            <button data-tg="iniciativa" class="${st.iniciativa === i ? "on" : ""}">🏰 Iniciativa</button>
            <button data-tg="bencao" class="${j.bencao ? "on" : ""}">🏙️ Bênção da cidade</button>
          </div>
          <p class="suave">Imposto do comandante: some 2 a cada vez que o comandante voltar à zona de comando.</p>`;
      }
      $("[data-fechar]", caixa).addEventListener("click", () => { caixa.hidden = true; pintarPainel(i); });
      $$("[data-m]", caixa).forEach((b) => b.addEventListener("click", () => {
        const [grupo, k] = b.dataset.m.split(":");
        let d = +b.dataset.d;
        if (grupo === "cont" && k === "imposto") d *= 2;
        marcar();
        if (grupo === "cmd") {
          const novo = Math.max(0, (j.cmd[k] || 0) + d);
          const real = novo - (j.cmd[k] || 0);
          j.cmd[k] = novo;
          if (st.cmdVida) j.vida -= real;
          if (real) registrar(`${j.nome}: ${real > 0 ? "+" : ""}${real} de dano de comandante de ${st.jogadores[+k.replace("b", "")].nome}`);
        } else {
          j.cont[k] = Math.max(0, (j.cont[k] || 0) + d);
        }
        verificarEliminacao(j);
        salvar(); render();
      }));
      $("[data-parceiro]", caixa)?.addEventListener("change", (e) => {
        // O parceiro pertence a quem é dono do comandante, não a quem recebe dano: marca nos outros painéis também.
        j.parceiro = e.target.checked; salvar(); render();
      });
      $$("[data-tg]", caixa).forEach((b) => b.addEventListener("click", () => {
        marcar();
        const k = b.dataset.tg;
        if (k === "bencao") j.bencao = !j.bencao;
        else {
          st[k] = st[k] === i ? null : i;
          if (st[k] === i) registrar(`${j.nome} ${k === "monarca" ? "virou o monarca" : "pegou a iniciativa"}`);
        }
        salvar(); render();
      }));
    };
    // Fundo: procura a carta no Scryfall e mostra as artes dela para escolher.
    let artes = [], buscando = false;
    const renderFundo = () => {
      caixa.innerHTML = `<div class="topo-sobre"><b>🖼️ Fundo de ${esc(j.nome)}</b><button data-fechar>✕</button></div>
        <form class="busca-arte"><input name="carta" value="${esc(j.carta || "")}" placeholder="Nome da carta" autocomplete="off">
          <button>Buscar</button></form>
        <div class="artes">${buscando ? `<p class="suave">Procurando…</p>` : artes.map((a, k) =>
          `<button class="arte-op ${a.arte === j.arte ? "on" : ""}" data-k="${k}" style="background-image:url('${esc(a.arte)}')" title="${esc(a.set)}"></button>`).join("")}</div>
        <div class="linha-fundo">
          <label>Cor <input type="color" data-cor value="${esc(j.cor)}"></label>
          <button data-sem ${j.arte ? "" : "disabled"}>Tirar imagem</button>
        </div>`;
      $("[data-fechar]", caixa).addEventListener("click", () => { caixa.hidden = true; pintarPainel(i); });
      const f = $(".busca-arte", caixa);
      ligarSugestoes(f.carta);
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const nome = f.carta.value.trim(); if (!nome) return;
        j.carta = nome; buscando = true; renderFundo();
        artes = await artesDaCarta(nome); buscando = false;
        if (!artes.length) aviso("Não achei essa carta no Scryfall.", "erro");
        renderFundo();
      });
      $$(".arte-op", caixa).forEach((b) => b.addEventListener("click", () => {
        j.arte = artes[+b.dataset.k].arte; salvar(); pintarPainel(i); renderFundo();
      }));
      $("[data-cor]", caixa).addEventListener("input", (e) => { j.cor = e.target.value; salvar(); pintarPainel(i); });
      $("[data-sem]", caixa).addEventListener("click", () => { j.arte = null; salvar(); pintarPainel(i); renderFundo(); });
    };
    render();
    caixa.hidden = false;
    if (tipo === "fundo" && j.carta && !artes.length) $(".busca-arte", caixa).requestSubmit();
  }

  // ---- Turnos ----
  function passarTurno() {
    marcar();
    const vivos = st.jogadores.map((j, k) => [j, k]).filter(([j]) => !j.eliminado);
    if (!vivos.length) return;
    let prox = st.vez;
    for (let k = 1; k <= n; k++) {
      const c = (st.vez + k) % n;
      if (!st.jogadores[c].eliminado) { prox = c; break; }
    }
    const dur = Math.round((Date.now() - st.turnoInicio) / 1000);
    registrar(`${st.jogadores[st.vez].nome} passou o turno (${fmt(dur)})`);
    const pos = (k) => (k - st.inicial + n) % n;
    if (pos(prox) <= pos(st.vez)) st.turno += 1;
    st.vez = prox; st.turnoInicio = Date.now(); st.mostrarInicial = false;
    salvar(); pintar(); tick();
  }

  // ---- Relógio no centro ----
  const decorrido = () => Math.floor(((st.pausadoEm || Date.now()) - st.inicio - st.pausaTotal) / 1000);
  const fmt = (s) => { const neg = s < 0; s = Math.abs(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (neg ? "-" : "") + (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
  function tick() {
    const el = $("#relogio"); if (!el) return pararMesa();
    const d = decorrido();
    let txt;
    if (st.modoTempo === "regressivo") {
      const resta = st.limiteMin * 60 - d;
      txt = resta > 0 ? fmt(resta) : "Tempo!";
      el.classList.toggle("acabou", resta <= 0);
    } else txt = fmt(d);
    el.innerHTML = `<span>${txt}</span><small>Turno ${st.turno}</small>`;
    el.classList.toggle("pausado", !!st.pausadoEm);
  }
  clearInterval(relogio); relogio = setInterval(tick, 1000);
  $("#relogio").addEventListener("click", () => {
    if (st.pausadoEm) { st.pausaTotal += Date.now() - st.pausadoEm; st.pausadoEm = null; }
    else st.pausadoEm = Date.now();
    salvar(); tick();
  });

  // ---- Sorteios ----
  function mostrarSorteio(texto, destaque = null) {
    const s = $("#sorteio");
    s.innerHTML = `<div>${texto}</div>`;
    s.hidden = false;
    $$(".painel").forEach((p) => p.classList.toggle("sorteado", destaque != null && +p.dataset.i === destaque));
    clearTimeout(s._t);
    s._t = setTimeout(() => { s.hidden = true; $$(".painel").forEach((p) => p.classList.remove("sorteado")); }, 2600);
    s.onclick = () => { s.hidden = true; };
  }
  const rolar = (lados) => 1 + Math.floor(Math.random() * lados);

  // ---- Menu central ----
  function abrirMenu(aba = "jogo") {
    const f = $("#folha");
    const abas = { jogo: "Jogo", dados: "Dados", historico: "Histórico" };
    let corpo = "";
    if (aba === "jogo") corpo = `
      <div class="grade-botoes">
        <button data-a="desfazer" ${st.desfazer.length ? "" : "disabled"}>↶ Desfazer</button>
        <button data-a="pausar">${st.pausadoEm ? "▶ Continuar tempo" : "⏸ Pausar tempo"}</button>
        <button data-a="dia">${st.diaNoite === "dia" ? "☀️ Dia → Noite" : st.diaNoite === "noite" ? "🌙 Noite → Dia" : "☀️ Começar Dia/Noite"}</button>
        <button data-a="reiniciar">⟲ Nova partida (mesmos jogadores)</button>
        <button data-a="encerrar" class="perigo-btn">🏁 Encerrar e registrar</button>
        <button data-a="sair" class="sec">⚙️ Voltar à configuração</button>
      </div>
      <label class="check"><input type="checkbox" data-cmdvida ${st.cmdVida ? "checked" : ""}> Dano de comandante também tira vida</label>`;
    if (aba === "dados") corpo = `
      <div class="grade-botoes">
        ${[4, 6, 8, 10, 12, 20].map((d) => `<button data-dado="${d}">d${d}</button>`).join("")}
        <button data-a="moeda">🪙 Moeda</button>
        <button data-a="jogador">🎯 Sortear jogador</button>
        <button data-a="primeiro">🎲 Sortear quem começa</button>
      </div>`;
    if (aba === "historico") corpo = st.log.length
      ? `<ol class="historico">${[...st.log].reverse().slice(0, 120).map((l) => `<li><span class="suave">T${l.turno}</span> ${esc(l.txt)}</li>`).join("")}</ol>`
      : `<p class="suave">Nada aconteceu ainda.</p>`;
    f.innerHTML = `<div class="folha-caixa">
      <div class="topo-sobre"><div class="abas-folha">${Object.entries(abas).map(([k, t]) => `<button data-aba-f="${k}" class="${k === aba ? "on" : ""}">${t}</button>`).join("")}</div><button data-fechar>✕</button></div>
      ${corpo}</div>`;
    f.hidden = false;
    $("[data-fechar]", f).addEventListener("click", () => { f.hidden = true; });
    f.onclick = (e) => { if (e.target === f) f.hidden = true; };
    $$("[data-aba-f]", f).forEach((b) => b.addEventListener("click", () => abrirMenu(b.dataset.abaF)));
    $("[data-cmdvida]", f)?.addEventListener("change", (e) => { st.cmdVida = e.target.checked; salvar(); });
    $$("[data-dado]", f).forEach((b) => b.addEventListener("click", () => { f.hidden = true; const d = +b.dataset.dado; mostrarSorteio(`d${d}<b>${rolar(d)}</b>`); }));
    $$("[data-a]", f).forEach((b) => b.addEventListener("click", async () => {
      const a = b.dataset.a;
      if (a === "desfazer") { desfazer(); return abrirMenu("jogo"); }
      f.hidden = true;
      if (a === "pausar") $("#relogio").click();
      if (a === "dia") { marcar(); st.diaNoite = st.diaNoite === "dia" ? "noite" : "dia"; registrar(st.diaNoite === "dia" ? "Virou dia" : "Virou noite"); salvar(); pintar(); mostrarSorteio(st.diaNoite === "dia" ? "☀️<b>Dia</b>" : "🌙<b>Noite</b>"); }
      if (a === "moeda") mostrarSorteio(`🪙<b>${Math.random() < 0.5 ? "Cara" : "Coroa"}</b>`);
      if (a === "jogador") { const k = Math.floor(Math.random() * n); mostrarSorteio(`🎯<b>${esc(st.jogadores[k].nome)}</b>`, k); }
      if (a === "primeiro") {
        const k = Math.floor(Math.random() * n);
        Object.assign(st, { inicial: k, vez: k, turno: 1, turnoInicio: Date.now(), mostrarInicial: true });
        salvar(); pintar(); mostrarSorteio(`🎲<b>${esc(st.jogadores[k].nome)}</b> começa`, k);
      }
      if (a === "reiniciar") {
        if (!confirm("Começar uma nova partida com os mesmos jogadores?")) return;
        const k = Math.floor(Math.random() * n);
        st.jogadores.forEach((j) => Object.assign(j, { vida: st.vidaInicial, cont: {}, bencao: false, cmd: {}, eliminado: false, eliminadoNoTurno: null }));
        Object.assign(st, { inicio: Date.now(), pausadoEm: null, pausaTotal: 0, turno: 1, vez: k, inicial: k, turnoInicio: Date.now(),
          mostrarInicial: true, monarca: null, iniciativa: null, diaNoite: null, log: [], desfazer: [] });
        salvar(); pintar(); tick(); mostrarSorteio(`🎲<b>${esc(st.jogadores[k].nome)}</b> começa`, k);
      }
      if (a === "sair") {
        if (!confirm("Sair desta partida sem registrar?")) return;
        localStorage.removeItem(CHAVE); pararMesa(); telaMesa(main, ctx);
      }
      if (a === "encerrar") encerrar();
    }));
  }
  $("#menu-mesa").addEventListener("click", () => abrirMenu());

  // ---- Encerrar e registrar ----
  function encerrar() {
    const f = $("#folha");
    const vivos = st.jogadores.map((j, k) => [j, k]).filter(([j]) => !j.eliminado);
    const sugerido = vivos.length === 1 ? vivos[0][1] : "";
    const podeSalvar = ctx.podeSalvarCasual();
    f.innerHTML = `<div class="folha-caixa"><div class="topo-sobre"><b>🏁 Encerrar partida</b><button data-fechar>✕</button></div>
      <label>Quem venceu? <select id="venc"><option value="">Ninguém / empate</option>
        ${st.jogadores.map((j, k) => `<option value="${k}" ${sugerido === k ? "selected" : ""}>${esc(j.nome)}</option>`).join("")}</select></label>
      <label class="check"><input type="checkbox" id="reg" ${podeSalvar ? "checked" : "disabled"}> Registrar como partida casual ${podeSalvar ? "" : "(entre com Google para registrar)"}</label>
      <p class="suave">${st.turno} turnos · ${fmt(decorrido())} de jogo</p>
      <div class="grade-botoes"><button id="confirmar-fim">Encerrar</button></div></div>`;
    f.hidden = false;
    $("[data-fechar]", f).addEventListener("click", () => { f.hidden = true; });
    $("#confirmar-fim").addEventListener("click", async () => {
      const venc = $("#venc").value;
      if ($("#reg").checked && podeSalvar) {
        const ok = await acao(() => ctx.salvarCasual({
          formato: st.formato, data: new Date().toISOString().slice(0, 10), vidaInicial: st.vidaInicial,
          duracaoSeg: decorrido(), turnos: st.turno, vencedor: venc === "" ? null : +venc,
          jogadores: st.jogadores.map((j) => ({ nome: j.nome, jogadorId: j.jogadorId, vidaFinal: j.vida, eliminado: j.eliminado,
            eliminadoNoTurno: j.eliminadoNoTurno, dano: j.cmd, contadores: j.cont }))
        }), "Partida casual registrada");
        if (!ok) return;
      }
      localStorage.removeItem(CHAVE);
      pararMesa();
      telaMesa(main, ctx);
    });
  }

  pintar(); tick();
}

// Quem fica do outro lado da mesa vê o painel de cabeça para baixo.
function girado(i, n) {
  if (n === 2 || n === 3) return i === 0;
  return i < Math.ceil(n / 2);
}
