// Mesa casual: contador de vida inspirado no Lifetap.
// Toque no lado esquerdo tira vida, no direito põe; segurar acelera de 10 em 10.
// Cada painel tem dano de comandante (com parceiro) e contadores; o centro tem tempo, turnos, dados e menu.
// O estado fica salvo no aparelho: se o navegador fechar, a partida continua. Não conta para o competitivo.
import { esc, $, $$, acao, aviso } from "./ui.js?v=202612081844";
import { escolherArte, ligarSugestoes, urlDaArte, legendaDaArte } from "./arte.js?v=202612081844";
import { rolarDado, jogarMoeda, iconeDado } from "./rolagem.js?v=202612081844";
import { FORMATOS } from "./formatos.js?v=202612081844";

const CHAVE = "gcco:mesa";
const CHAVE_CFG = "gcco:mesa-cfg";
const CORES = ["#7a2f3a", "#2f5f7a", "#3a7a3f", "#7a6a2f", "#5a3a7a", "#2f7a72"];
const CONTADORES = [
  ["veneno", "☠️", "Veneno"], ["imposto", "👑", "Imposto do comandante"], ["energia", "⚡", "Energia"],
  ["experiencia", "✨", "Experiência"], ["tesouro", "💰", "Tesouros"], ["rad", "☢️", "Rad"], ["tempestade", "🌀", "Tempestade (storm)"]
];
let relogio = null, wake = null;
const IC_CONT = {
  veneno: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  imposto: '<path d="M6 21h12M8 21V9h8v12M8 9V5h2v2h4V5h2v4"/>',
  energia: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  experiencia: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  tesouro: '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M5 9a7 5 0 0 1 14 0M3 13h18M12 12v3"/>',
  rad: '<circle cx="12" cy="12" r="2"/><path d="M12 10V3a9 9 0 0 1 7.8 4.5L13.7 11M10.3 11 4.2 7.5A9 9 0 0 1 12 3M13.7 13l6.1 3.5A9 9 0 0 1 4.2 16.5l6.1-3.5"/>',
  tempestade: '<path d="M4 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M5 16h6"/>',
  monarca: '<path d="M3 18h18M4 18l-1-10 5 4 4-7 4 7 5-4-1 10"/>',
  iniciativa: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  bencao: '<path d="M4 21V10l4-3v14M10 21V5l4-2v18M16 21V9l4 2v10"/>'
};
const svgC = (k) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${IC_CONT[k] || ""}</svg>`;
const IC = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  sair: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  alvo: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  dado: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/>',
  cont: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  arte: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 17-5-5-8 7"/>',
  passar: '<path d="M5 12h12M13 6l6 6-6 6"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  pausa: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  novo: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  tirar: '<path d="M5 12h14"/>',
  moeda: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4"/>',
  seta: '<path d="M9 6l6 6-6 6"/>',
  gente: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 11a3 3 0 1 0 0-6M18 20a6 6 0 0 0-3-5.2"/>'
};
const svg = (k) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;

// Lugares na mesa, no estilo Lifetap: com 4 ou mais, os jogadores ficam dos lados do celular deitado.
// Cada lugar: [linha, coluna, colunas ocupadas, giro]. A ordem dos índices segue o sentido horário.
const PONTAS = {
  2: { linhas: "1fr 1fr", cols: 1, l: [[2, 1, 1, 0], [1, 1, 1, 180]] },
  3: { linhas: "1fr 1fr", cols: 2, l: [[2, 1, 1, 0], [1, 1, 2, 180], [2, 2, 1, 0]] },
  4: { linhas: "1fr 1fr", cols: 2, l: [[2, 1, 1, 0], [1, 1, 1, 180], [1, 2, 1, 180], [2, 2, 1, 0]] },
  5: { linhas: "1fr 1fr", cols: 6, l: [[2, 1, 2, 0], [1, 1, 3, 180], [1, 4, 3, 180], [2, 5, 2, 0], [2, 3, 2, 0]] },
  6: { linhas: "1fr 1fr", cols: 3, l: [[2, 1, 1, 0], [1, 1, 1, 180], [1, 2, 1, 180], [1, 3, 1, 180], [2, 3, 1, 0], [2, 2, 1, 0]] }
};
const LUGARES = {
  2: { linhas: "1fr auto 1fr", cols: 1, l: [[3, 1, 1, 0], [1, 1, 1, 180]] },
  3: { linhas: "1fr auto 1fr", cols: 2, l: [[3, 1, 1, 90], [1, 1, 2, 180], [3, 2, 1, -90]] },
  4: { linhas: "1fr auto 1fr", cols: 2, l: [[3, 1, 1, 90], [1, 1, 1, 90], [1, 2, 1, -90], [3, 2, 1, -90]] },
  5: { linhas: "1fr auto 1fr .8fr", cols: 2, l: [[4, 1, 2, 0], [3, 1, 1, 90], [1, 1, 1, 90], [1, 2, 1, -90], [3, 2, 1, -90]] },
  6: { linhas: "1fr 1fr auto 1fr", cols: 2, l: [[4, 1, 1, 90], [2, 1, 1, 90], [1, 1, 1, 90], [1, 2, 1, -90], [2, 2, 1, -90], [4, 2, 1, -90]] }
};
// Altura (em %) da emenda onde fica o relógio: a linha "auto" nos lados, ou o meio da tela.
const costura = (lay) => {
  const fr = lay.linhas.split(" ").map((x) => (x === "auto" ? null : parseFloat(x)));
  const k = fr.indexOf(null); if (k < 0) return 50;
  const tot = fr.reduce((s, x) => s + (x || 0), 0);
  return Math.round(fr.slice(0, k).reduce((s, x) => s + x, 0) / tot * 1000) / 10;
};
const linhaBarra = (n) => LUGARES[n].linhas.split(" ").indexOf("auto") + 1;


let orientacaoAtual = null, refazerMesa = null;
window.addEventListener("resize", () => {
  const p = window.innerWidth > window.innerHeight;
  if (orientacaoAtual !== null && p !== orientacaoAtual && refazerMesa) refazerMesa();
});
export function pararMesa() {
  refazerMesa = null; orientacaoAtual = null;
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

// ---------------- Começo direto ----------------
// Sem tela de configuração: a mesa abre com os últimos jogadores (ou 4 padrão). Jogadores entram e saem pelo menu do relógio.
const novoJogador = (i, vida, base = {}) => ({
  nome: base.nome || `Jogador ${i + 1}`, jogadorId: base.jogadorId || null, cor: base.cor || CORES[i % CORES.length],
  arte: /^https?:/.test(base.arte || "") ? base.arte : null, carta: /^https?:/.test(base.arte || "") ? base.carta || "" : "", arteInfo: base.arteInfo || null,
  vida, cont: {}, bencao: false, cmd: {}, parceiro: false, eliminado: false, eliminadoNoTurno: null
});
const lembrarCfg = (st) => localStorage.setItem(CHAVE_CFG, JSON.stringify({
  formato: st.formato, vida: st.vidaInicial, cmdVida: st.cmdVida, posicao: st.posicao,
  modoTempo: st.modoTempo === "regressivo" ? String(st.limiteMin) : "cronometro",
  jogadores: st.jogadores.map(({ nome, jogadorId, cor, arte, carta, arteInfo }) => ({ nome, jogadorId, cor, arte, carta, arteInfo }))
}));
export async function telaMesa(main, ctx) {
  const salvo = carregar();
  if (salvo && !salvo.fim) return jogo(main, ctx, salvo);
  let cfg = {}; try { cfg = JSON.parse(localStorage.getItem(CHAVE_CFG) || "{}"); } catch {}
  const vida = +cfg.vida || 40;
  const ant = (cfg.jogadores || []).filter((j) => j && typeof j === "object" && "cor" in j);
  const n = Math.min(6, Math.max(2, ant.length || 4));
  const inicial = Math.floor(Math.random() * n);
  const st = {
    formato: cfg.formato && FORMATOS[cfg.formato] ? cfg.formato : Object.keys(FORMATOS)[0], vidaInicial: vida,
    cmdVida: cfg.cmdVida !== false, posicao: cfg.posicao === "pontas" ? "pontas" : "laterais",
    modoTempo: !cfg.modoTempo || cfg.modoTempo === "cronometro" ? "cronometro" : "regressivo", limiteMin: +cfg.modoTempo || 0,
    inicio: Date.now(), pausadoEm: null, pausaTotal: 0, turno: 1, vez: inicial, inicial, turnoInicio: Date.now(),
    mostrarInicial: true, monarca: null, iniciativa: null, diaNoite: null, log: [], desfazer: [],
    jogadores: Array.from({ length: n }, (_, i) => novoJogador(i, vida, ant[i]))
  };
  localStorage.setItem(CHAVE, JSON.stringify(st));
  jogo(main, ctx, st);
}

// ---------------- Partida ----------------
function jogo(main, ctx, st) {
  const salvar = () => { localStorage.setItem(CHAVE, JSON.stringify(st)); lembrarCfg(st); };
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
    const morto = !!j.ko || j.vida <= 0 || (j.cont.veneno || 0) >= 10 || danoCmd(j) >= 21;
    if (morto && !j.eliminado) { j.eliminado = true; j.eliminadoNoTurno = st.turno; registrar(`${j.nome} foi eliminado`); }
    if (!morto && j.eliminado) { j.eliminado = false; j.eliminadoNoTurno = null; }
  };

  // "Dos lados" = jogadores nas bordas compridas da tela. Com a tela deitada, as bordas compridas são em cima e embaixo,
  // então a grade troca: a informação de cada um sempre aponta para a borda onde a pessoa senta.
  const paisagem = window.innerWidth > window.innerHeight;
  const lateral = (st.posicao !== "pontas") !== paisagem;
  orientacaoAtual = paisagem;
  refazerMesa = () => { if (document.body.classList.contains("em-jogo") && $(".mesa-jogo")) jogo(main, ctx, st); };
  const lay = (lateral ? LUGARES : PONTAS)[n];
  // Itens do menu em volta do relógio, em sentido horário a partir do topo.
  const RADIAL = [["sair", "sair", "Sair da mesa"], ["opcoes", "menu", "Opções"], ["desfazer", "desfazer", "Desfazer"], ["pausar", "pausa", "Pausar"],
    ["jogadores", "gente", "Jogadores"], ["dados", "dado", "Dados e moeda"], ["sortear", "alvo", "Sortear jogador"], ["historico", "hist", "Histórico"]];
  main.innerHTML = `<div class="mesa-jogo n${n} ${lateral ? "laterais" : "pontas"}" style="grid-template-rows:${lay.linhas};grid-template-columns:repeat(${lay.cols},1fr)">
    ${st.jogadores.map((_, i) => { const [r, c, span, giro] = lay.l[i]; return `<div class="painel" data-i="${i}" style="grid-area:${r} / ${c} / ${r + 1} / ${c + span}">
      <div class="rot g${giro < 0 ? "m" + -giro : giro}">
        <div class="arte" aria-hidden="true"></div>
        <button class="menos" aria-label="Tirar"></button><button class="mais" aria-label="Pôr"></button>
        <div class="info"></div>
        <button class="canto esq" data-abrir="cont" aria-label="Contadores">${svg("cont")}</button>
        <button class="canto dir" data-abrir="fundo" aria-label="Arte do painel">${svg("arte")}</button>
        <button class="passar" data-abrir="passar" hidden aria-label="Passar o turno"><span class="ptxt">Passar</span>${svg("passar")}</button>
        <div class="sobre" hidden></div>
      </div></div>`; }).join("")}
    <div class="centro" style="top:${costura(lay)}%">
      <div class="radial" id="radial">
        ${RADIAL.map(([a, ic, rot], k) => `<button class="r-item" data-r="${a}" aria-label="${rot}" title="${rot}" style="--ang:${Math.round(k * 360 / RADIAL.length)}deg;--k:${k}">${svg(ic)}</button>`).join("")}
        <button id="relogio" aria-expanded="false" aria-label="Tempo de jogo. Tocar abre o menu">--:--</button>
      </div>
    </div>
    <div id="folha" class="folha" hidden></div>
    <div id="jp" class="jp-fundo" hidden></div>
    <div id="sorteio" class="sorteio" hidden></div>
  </div>`;

  // ---- Painéis ----
  const deltas = {};
  const modoCmd = {}; // painel -> de quem está contando dano de comandante (null = vida)
  const fontesCmd = (i) => st.jogadores.flatMap((o, k) => (k === i ? [[String(k), o, true]] : [[String(k), o, false], ...(o.parceiro ? [[k + "b", o, false]] : [])]));
  // Miniaturas no mapa da mesa, como no Lifetap: cada jogador no lugar onde senta, visto por quem olha o painel.
  const cacheAss = {};
  function assentos(i) {
    if (cacheAss[i]) return cacheAss[i];
    const g = lay.l[i][3] * Math.PI / 180, cos = Math.round(Math.cos(g)), sen = Math.round(Math.sin(g));
    const pts = st.jogadores.map((o, k) => {
      const [r, c, span] = lay.l[k];
      const x = 2 * (c - 1) + span, y = 2 * r - 1; // centro do lugar, em meias-células
      return { k, o, eu: k === i, x: x * cos + y * sen, y: -x * sen + y * cos };
    });
    // Linhas compactas: cada linha divide a largura igualmente, sem buracos (mesas ímpares ficam alinhadas).
    const ys = [...new Set(pts.map((q) => q.y))].sort((a, b) => a - b);
    const linhas = ys.map((y) => pts.filter((q) => q.y === y).sort((a, b) => a.x - b.x));
    const mmc = (a, b) => { const g = (x, y) => (y ? g(y, x % y) : x); return a * b / g(a, b); };
    const C = linhas.reduce((m, l) => mmc(m, l.length), 1), maior = Math.max(...linhas.map((l) => l.length));
    linhas.forEach((l, r) => l.forEach((q, k) => { const span = C / l.length; q.r = r + 1; q.c = `${k * span + 1} / span ${span}`; }));
    return (cacheAss[i] = { itens: pts, maior, estilo: `grid-template-columns:repeat(${C},minmax(0,1fr));grid-template-rows:repeat(${ys.length},minmax(0,1fr));--maior:${maior}` });
  }
  function pintarPainel(i) {
    const j = st.jogadores[i];
    const p = $(`.painel[data-i="${i}"]`);
    const rot = $(".rot", p);
    $(".arte", rot).style.background = j.arte ? `radial-gradient(ellipse at center, rgba(0,0,0,.35), rgba(0,0,0,.1) 70%), url("${j.arte}") center 30%/cover` : j.cor;
    p.style.setProperty("--cor", j.cor);
    p.classList.toggle("morto", j.eliminado);
    p.classList.toggle("da-vez", st.vez === i && !j.eliminado);
    const m = modoCmd[i];
    p.classList.toggle("modo-cmd", m != null);
    const chips = [];
    if (st.monarca === i) chips.push(`<span class="chip">Monarca</span>`);
    if (st.iniciativa === i) chips.push(`<span class="chip">Iniciativa</span>`);
    if (j.bencao) chips.push(`<span class="chip">Ascender</span>`);
    if (j.ko) chips.push(`<span class="chip perigo">K.O.</span>`);
    if (st.diaNoite) chips.push(`<span class="chip">${st.diaNoite === "dia" ? "Dia" : "Noite"}</span>`);
    for (const [k, , nm] of CONTADORES) if (j.cont[k]) chips.push(`<span class="chip ${k === "veneno" && j.cont[k] >= 7 ? "perigo" : ""}">${nm.split(" ")[0]} ${j.cont[k]}</span>`);
    const inicial = st.mostrarInicial && st.inicial === i && st.turno === 1;
    const fonte = m != null ? st.jogadores[+m.replace("b", "")] : null;
    const dl = deltas[i] ? `<span class="delta">${(deltas[i].v > 0 ? "+" : "") + deltas[i].v}</span>` : "";
    const ass = assentos(i);
    $(".info", p).innerHTML = `
        <button class="nomej" data-extras aria-haspopup="dialog" aria-label="${esc(j.nome)}: contadores e jogador">${m != null ? `Dano de ${esc(fonte.nome)}${m.endsWith("b") ? " (P)" : ""}` : esc(j.nome)}${inicial && m == null ? `<i class="comeca">começa</i>` : ""}</button>
        <div class="linha-vida"><span class="vida ${m != null ? "cmd" : ""}">${m != null ? j.cmd[m] || 0 : j.eliminado ? "×" : j.vida}</span>${dl}</div>
        ${m != null ? `<div class="sub-vida">vida ${j.vida}</div>` : ""}
        <div class="minis" style="${ass.estilo}">${ass.itens.map(({ k, o, eu, r, c }) => {
          const fundo = o.arte ? `background-image:url('${esc(o.arte)}')` : `background:${esc(o.cor)}`;
          const fatia = (kk, rot) => { const v = j.cmd[kk] || 0; const on = eu ? m == null : m === kk;
            return `<button class="mini ${on ? "on" : ""} ${v >= 15 ? "perigo" : ""}" data-fonte="${eu ? "" : kk}" style="${fundo}"
              aria-label="${eu ? "Voltar para a vida" : "Dano de comandante de " + esc(o.nome) + rot}"><span>${eu ? "eu" : v}</span></button>`; };
          return `<div class="lugar" style="grid-row:${r};grid-column:${c}">${fatia(String(k), "")}${!eu && o.parceiro ? fatia(k + "b", " (parceiro)") : ""}</div>`;
        }).join("")}</div>
        <div class="chips">${chips.join("")}</div>`;
    $(".info", p).classList.toggle("eliminado", j.eliminado);
    $(".passar", p).hidden = st.vez !== i || j.eliminado;
  }
  function pintar() {
    st.jogadores.forEach((_, i) => pintarPainel(i));
    $(".mesa-jogo").classList.toggle("noite", st.diaNoite === "noite");
  }

  function mudarVida(i, d) {
    const j = st.jogadores[i];
    marcar();
    const m = modoCmd[i];
    if (m != null) {
      const novo = Math.max(0, (j.cmd[m] || 0) + d);
      d = novo - (j.cmd[m] || 0);
      if (!d) { st.desfazer.pop(); return; }
      j.cmd[m] = novo;
      if (st.cmdVida) j.vida -= d;
      registrar(`${j.nome}: ${d > 0 ? "+" : ""}${d} de dano de comandante de ${st.jogadores[+m.replace("b", "")].nome}`);
      verificarEliminacao(j);
      const ant = deltas[i]; clearTimeout(ant?.t);
      deltas[i] = { v: (ant?.v || 0) + d, t: setTimeout(() => { deltas[i] = null; pintarPainel(i); }, 2000) };
      salvar(); pintarPainel(i);
      return;
    }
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
  st.jogadores.forEach((_, i) => {
    const p = $(`.painel[data-i="${i}"]`);
    ligarToques(p, i);
    $$("[data-abrir]", p).forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (b.dataset.abrir === "passar") return passarTurno();
      abrirSobre(i, b.dataset.abrir);
    }));
    $(".info", p).addEventListener("click", (e) => {
      if (e.target.closest("[data-extras]")) { e.stopPropagation(); return abrirJogador(i, "cont"); }
      const b = e.target.closest(".mini"); if (!b) return;
      e.stopPropagation();
      const k = b.dataset.fonte || null;
      modoCmd[i] = !k || modoCmd[i] === k ? null : k;
      pintarPainel(i);
    });
  });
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
          <label class="check"><input type="checkbox" data-parceiro ${j.parceiro ? "checked" : ""}> Tenho comandante parceiro (aparece uma miniatura a mais nos outros)</label>
          <p class="suave">Dano de comandante: toque na miniatura de quem bateu e use + e −. Toque em "eu" para voltar à vida.</p>`;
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
        j.parceiro = e.target.checked; salvar(); pintar(); render();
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
    // Fundo: mostra a arte atual e abre o seletor completo (carta, edição, número).
    const renderFundo = () => {
      caixa.innerHTML = `<div class="topo-sobre"><b>Fundo de ${esc(j.nome)}</b><button data-fechar aria-label="Fechar">✕</button></div>
        <div class="fundo-atual" style="${j.arte ? `background-image:url('${esc(j.arte)}')` : `background:${esc(j.cor)}`}"></div>
        <p class="suave">${j.arte ? esc(legendaDaArte(j.arteInfo || j.carta) || "Arte escolhida") : "Sem arte, só a cor."}</p>
        <button data-escolher class="largo">Escolher arte e edição</button>
        <div class="linha-fundo">
          <label>Cor <input type="color" data-cor value="${esc(j.cor)}"></label>
          <button data-sem ${j.arte ? "" : "disabled"}>Tirar imagem</button>
        </div>`;
      $("[data-fechar]", caixa).addEventListener("click", () => { caixa.hidden = true; pintarPainel(i); });
      $("[data-escolher]", caixa).addEventListener("click", async () => {
        const a = await escolherArte({ titulo: "Arte de " + j.nome, atual: j.arteInfo || j.carta });
        if (!a) return;
        j.arte = a.arte; j.carta = a.carta; j.arteInfo = a;
        salvar(); pintarPainel(i); renderFundo();
      });
      $("[data-cor]", caixa).addEventListener("input", (e) => { j.cor = e.target.value; salvar(); pintarPainel(i); });
      $("[data-sem]", caixa).addEventListener("click", () => { j.arte = null; j.arteInfo = null; salvar(); pintarPainel(i); renderFundo(); });
    };
    render();
    caixa.hidden = false;
  }

  // ---- Cartão do jogador (como o Lifetap): abas Jogador e Contadores, virado para quem senta ali ----
  // Contadores: dano de comandante no mapa da mesa + marcadores. Toque soma, segurar tira.
  const MARCAS = [["monarca", "Monarca"], ["iniciativa", "Iniciativa"], ["bencao", "Ascender"], ["dia", "Dia/noite"],
    ["energia", "Energia"], ["experiencia", "Exp"], ["tesouro", "Tesouro"], ["veneno", "Veneno"], ["rad", "Rad"],
    ["imposto", "Imposto"], ["tempestade", "Storm"], ["ko", "K.O."]];
  function segurar(el, toque, longo) {
    let t = null, longou = false;
    el.addEventListener("pointerdown", () => { longou = false; clearTimeout(t); t = setTimeout(() => { longou = true; longo(); navigator.vibrate?.(15); }, 450); });
    const fim = () => clearTimeout(t);
    el.addEventListener("pointerup", fim); el.addEventListener("pointerleave", fim); el.addEventListener("pointercancel", fim);
    el.addEventListener("click", (e) => { e.stopPropagation(); if (!longou) toque(); longou = false; });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  function abrirJogador(i, aba) {
    const fundo = $("#jp");
    const j = st.jogadores[i];
    const giro = lay.l[i][3];
    const mexerCmd = (k, d) => {
      const novo = Math.max(0, (j.cmd[k] || 0) + d), real = novo - (j.cmd[k] || 0);
      if (!real) return;
      marcar();
      j.cmd[k] = novo;
      if (st.cmdVida) j.vida -= real;
      registrar(`${j.nome}: ${real > 0 ? "+" : ""}${real} de dano de comandante de ${st.jogadores[+k.replace("b", "")].nome}`);
      verificarEliminacao(j); salvar(); pintarPainel(i); render();
    };
    const mexerMarca = (k, d) => {
      marcar();
      if (k === "monarca" || k === "iniciativa") {
        st[k] = d > 0 ? i : st[k] === i ? null : st[k];
        if (d > 0) registrar(`${j.nome} ${k === "monarca" ? "virou o monarca" : "pegou a iniciativa"}`);
      } else if (k === "bencao") j.bencao = d > 0;
      else if (k === "ko") { j.ko = d > 0; registrar(`${j.nome} ${j.ko ? "foi nocauteado (K.O.)" : "voltou do K.O."}`); }
      else if (k === "dia") st.diaNoite = d > 0 ? (st.diaNoite === "dia" ? "noite" : "dia") : null;
      else { if (k === "imposto") d *= 2; j.cont[k] = Math.max(0, (j.cont[k] || 0) + d); }
      verificarEliminacao(j); salvar(); pintar(); render();
    };
    const valorMarca = (k) => k === "monarca" || k === "iniciativa" ? st[k] === i : k === "bencao" ? !!j.bencao : k === "ko" ? !!j.ko
      : k === "dia" ? (st.diaNoite ? (st.diaNoite === "dia" ? "Dia" : "Noite") : "") : j.cont[k] || 0;
    const icone = (k) => k === "dia" ? svg(st.diaNoite === "noite" ? "lua" : "sol") : k === "ko" ? svg("fechar") : svgC(k);
    const render = () => {
      const ass = assentos(i);
      const quadro = ({ k, o, eu, r, c }) => {
        const bg = o.arte ? `background-image:url('${esc(o.arte)}')` : `background:${esc(o.cor)}`;
        const um = (kk, p) => { const v = j.cmd[kk] || 0;
          return eu ? `<div class="q-cmd eu" style="${bg}"><b>eu</b></div>`
            : `<button class="q-cmd ${v >= 21 ? "morte" : v >= 15 ? "perigo" : ""}" data-qc="${kk}" style="${bg}" aria-label="Dano de ${esc(o.nome)}${p ? " (parceiro)" : ""}: ${v}. Toque soma, segure tira">
              <b>${v}</b><small>${esc(o.nome)}${p ? " · P" : ""}</small></button>`; };
        return `<div class="q-lugar" style="grid-row:${r};grid-column:${c}">${um(String(k), false)}${!eu && o.parceiro ? um(k + "b", true) : ""}</div>`;
      };
      const marca = ([k, nm]) => {
        const v = valorMarca(k);
        return `<button class="q-cont ${v ? "on" : ""} ${(k === "veneno" && v >= 7) || (k === "ko" && v) ? "perigo" : ""}" data-qm="${k}" aria-label="${nm}${typeof v === "number" ? ": " + v : ""}">
          ${icone(k)}<small>${nm}</small>${typeof v === "number" && v ? `<b>${v}</b>` : typeof v === "string" && v ? `<b class="txt">${v}</b>` : ""}</button>`;
      };
      const corpo = aba === "cont" ? `
        <div class="jp-duas">
          <div class="jp-mapa" style="${ass.estilo}">${ass.itens.map(quadro).join("")}</div>
          <div class="jp-cont">${MARCAS.map(marca).join("")}</div>
        </div>
        <p class="jp-dica">Toque soma · Segure tira${st.cmdVida ? " · Dano de comandante sai da vida" : ""}</p>` : `
        <div class="jp-jog">
          <div class="jp-arte-g" style="${j.arte ? `background-image:url('${esc(j.arte)}')` : `background:${esc(j.cor)}`}">
            <button class="jp-btn" data-jarte>${svg("arte")}<span>${j.arte ? "Trocar arte" : "Escolher arte"}</span></button>
          </div>
          <div class="jp-campos">
            <label class="jp-campo"><span>Nome</span><input data-jnome value="${esc(j.nome)}" maxlength="24" autocomplete="off"></label>
            <div class="jp-linha">
              <label class="jp-cor"><input type="color" data-jcor value="${esc(j.cor)}"><span>Cor</span></label>
              <button class="jp-tg ${j.parceiro ? "on" : ""}" data-jparc aria-pressed="${!!j.parceiro}">Parceiro</button>
              ${j.arte ? `<button class="jp-tg" data-jsem>Sem arte</button>` : ""}
            </div>
            <p class="jp-vida">Vida <b>${j.vida}</b></p>
          </div>
        </div>`;
      const entra = fundo.hidden; fundo.innerHTML = `<div class="jp g${giro < 0 ? "m" + -giro : giro}${entra ? " entra" : ""}" role="dialog" aria-label="${esc(j.nome)}">
        <div class="jp-topo">
          <div class="jp-abas" role="tablist"><button role="tab" data-jaba="jog" aria-selected="${aba === "jog"}">Jogador</button><button role="tab" data-jaba="cont" aria-selected="${aba === "cont"}">Contadores</button></div>
          <button class="jp-x" data-jfechar aria-label="Fechar">${svg("fechar")}</button>
        </div>${corpo}
      </div>`;
      fundo.hidden = false;
      $$("[data-jaba]", fundo).forEach((b) => b.addEventListener("click", () => { aba = b.dataset.jaba; render(); }));
      $("[data-jfechar]", fundo).addEventListener("click", fechar);
      $$("[data-qc]", fundo).forEach((b) => segurar(b, () => mexerCmd(b.dataset.qc, 1), () => mexerCmd(b.dataset.qc, -1)));
      $$("[data-qm]", fundo).forEach((b) => {
        const k = b.dataset.qm, liga = ["monarca", "iniciativa", "bencao", "ko"].includes(k);
        segurar(b, () => mexerMarca(k, liga && valorMarca(k) ? -1 : 1), () => mexerMarca(k, -1));
      });
      $("[data-jarte]", fundo)?.addEventListener("click", async () => {
        const a = await escolherArte({ titulo: "Arte de " + j.nome, atual: j.arteInfo || j.carta });
        if (!a) return;
        j.arte = a.arte; j.carta = a.carta; j.arteInfo = a; salvar(); pintar(); render();
      });
      $("[data-jsem]", fundo)?.addEventListener("click", () => { j.arte = null; j.arteInfo = null; salvar(); pintar(); render(); });
      $("[data-jnome]", fundo)?.addEventListener("change", (e) => { const v = e.target.value.trim(); if (v) { j.nome = v; salvar(); pintar(); } });
      $("[data-jcor]", fundo)?.addEventListener("input", (e) => { j.cor = e.target.value; salvar(); pintarPainel(i); });
      $("[data-jparc]", fundo)?.addEventListener("click", () => { j.parceiro = !j.parceiro; salvar(); pintar(); render(); });
    };
    const fechar = () => { fundo.hidden = true; fundo.innerHTML = ""; pintar(); };
    fundo.onclick = (e) => { if (e.target === fundo) fechar(); };
    render();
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
    el.innerHTML = `${svg(st.pausadoEm ? "pausa" : "relogio")}<span>${txt}</span><small>T${st.turno}</small>`;
    el.classList.toggle("pausado", !!st.pausadoEm);
    const bp = $('[data-r="pausar"]');
    if (bp) { bp.innerHTML = svg(st.pausadoEm ? "play" : "pausa"); bp.setAttribute("aria-label", st.pausadoEm ? "Continuar tempo" : "Pausar tempo"); }
  }
  clearInterval(relogio); relogio = setInterval(tick, 1000);
  const alternarPausa = () => {
    if (st.pausadoEm) { st.pausaTotal += Date.now() - st.pausadoEm; st.pausadoEm = null; }
    else st.pausadoEm = Date.now();
    registrar(st.pausadoEm ? "Tempo pausado" : "Tempo retomado");
    salvar(); tick();
  };
  // Menu circular: os círculos saem de dentro do relógio e voltam para dentro ao fechar.
  const radial = $("#radial");
  const menuRadial = (abrir) => {
    radial.classList.toggle("aberto", abrir);
    $(".mesa-jogo").classList.toggle("menu-aberto", abrir);
    $("#relogio").setAttribute("aria-expanded", String(abrir));
  };
  $("#relogio").addEventListener("click", (e) => { e.stopPropagation(); menuRadial(!radial.classList.contains("aberto")); });
  document.addEventListener("pointerdown", (e) => {
    if (!radial.isConnected || radial.contains(e.target) || e.target.closest(".folha, .sobre, .jp-fundo, dialog, .sorteio")) return;
    menuRadial(false);
  }, true);

  // ---- Sorteios ----
  function mostrarSorteio(texto, destaque = null) {
    const s = $("#sorteio");
    const limpar = () => { s.hidden = true; $$(".painel").forEach((p) => p.classList.remove("sorteado")); $$(".selo-sorteio").forEach((x) => x.remove()); };
    limpar();
    if (destaque != null) {
      const rot = $(`.painel[data-i="${destaque}"] .rot`);
      $(`.painel[data-i="${destaque}"]`).classList.add("sorteado");
      rot.insertAdjacentHTML("beforeend", `<div class="selo-sorteio"><div>${texto}</div></div>`);
      $(".selo-sorteio", rot).onclick = limpar;
    } else {
      s.innerHTML = `<div>${texto}</div>`;
      s.hidden = false;
      s.onclick = limpar;
    }
    clearTimeout(s._t);
    s._t = setTimeout(limpar, 2800);
  }
  const rolar = (lados) => 1 + Math.floor(Math.random() * lados);
  // 3D de verdade (Three.js + física), carregado só na primeira rolagem. Sem WebGL, usa o desenho simples.
  const carregarReal = () => import("./dado-real.js?v=20261208c");
  const resultado = (palco, rot, txt) => { palco.insertAdjacentHTML("beforeend", `<div class="d3-res d3-res-gl"><span>${rot}</span><b>${txt}</b></div>`); navigator.vibrate?.(20); };
  async function dadoReal(palco, d) {
    try {
      const m = await carregarReal();
      palco.innerHTML = "";
      const ctl = {}; palco._parar = () => ctl.parar?.();
      const valor = await m.jogarDado(palco, d, ctl);
      if (ctl.cancelado) return valor;
      resultado(palco, `d${d}`, valor); return valor;
    } catch { palco.innerHTML = ""; return rolarDado(palco, d, rolar(d)); }
  }
  async function moedaReal(palco) {
    try {
      const m = await carregarReal();
      const galo = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "img/icone.svg"; });
      palco.innerHTML = "";
      const ctl = {}; palco._parar = () => ctl.parar?.();
      const valor = await m.jogarMoeda(palco, galo, ctl);
      if (ctl.cancelado) return valor;
      resultado(palco, "Moeda", valor ? "Cara" : "Coroa"); return valor;
    } catch { palco.innerHTML = ""; return jogarMoeda(palco, Math.random() < 0.5); }
  }
  // Dado ou moeda em 3D no centro da tela. Toque fecha; some sozinho alguns segundos depois do resultado.
  function rolagem(animar) {
    const s = $("#sorteio");
    clearTimeout(s._t);
    $$(".selo-sorteio").forEach((x) => x.remove()); $$(".painel").forEach((p) => p.classList.remove("sorteado"));
    s.classList.add("rolagem"); s.hidden = false;
    const fechar = () => { s._id = (s._id || 0) + 1; s._parar?.(); s._parar = null; s.hidden = true; s.classList.remove("rolagem"); s.innerHTML = ""; clearTimeout(s._t); };
    s.onclick = fechar;
    const id = (s._id = (s._id || 0) + 1);
    animar(s).then(() => { salvar(); if (s._id === id && !s.hidden) s._t = setTimeout(fechar, 4000); });
  }

  // ---- Folhas (bottom sheets) ----
  // Mesmo esqueleto em todas: alça, título à esquerda e fechar à direita, conteúdo em grupos, ação principal presa embaixo.
  const seg = (aj, atual, ops) => `<div class="fl-seg" role="radiogroup">${ops.map(([v, t]) =>
    `<button role="radio" data-aj="${aj}" data-v="${v}" aria-checked="${String(v) === String(atual)}">${t}</button>`).join("")}</div>`;
  function folha(titulo, sub, corpo, pe = "", abas = "") {
    const f = $("#folha");
    f.innerHTML = `<div class="folha-caixa fl${abas ? " com-abas" : ""}" role="dialog" aria-label="${esc(titulo)}">
      <div class="fl-alca" aria-hidden="true"></div>
      <header class="fl-cab"><div><h3>${esc(titulo)}</h3>${sub ? `<p>${sub}</p>` : ""}</div>
        <button class="fl-x" data-fechar aria-label="Fechar">${svg("fechar")}</button></header>
      ${abas}<div class="fl-corpo">${corpo}</div>${pe ? `<footer class="fl-pe">${pe}</footer>` : ""}</div>`;
    f.hidden = false;
    $("[data-fechar]", f).addEventListener("click", () => { f.hidden = true; });
    f.onclick = (e) => { if (e.target === f) f.hidden = true; };
    return f;
  }
  function abrirMenu(aba = "jogo") {
    const abasHtml = `<div class="fl-abas" role="tablist">${[["jogo", "Jogo"], ["dados", "Dados"], ["historico", "Histórico"]].map(([k, t]) =>
      `<button role="tab" data-aba-f="${k}" aria-selected="${k === aba}">${t}</button>`).join("")}</div>`;
    const linha = (a, ic, txt, val = "", seta = false) => `<button class="fl-linha" data-a="${a}"><span class="fl-ic">${svg(ic)}</span><span class="fl-txt">${txt}</span>${val ? `<span class="fl-val">${val}</span>` : ""}${seta ? `<span class="fl-seta">${svg("seta")}</span>` : ""}</button>`;
    let corpo = "", pe = "";
    if (aba === "jogo") {
      corpo = `
      <div class="fl-grupo">
        ${linha("pausar", st.pausadoEm ? "play" : "pausa", st.pausadoEm ? "Continuar tempo" : "Pausar tempo", fmt(decorrido()))}
        ${linha("dia", st.diaNoite === "noite" ? "lua" : "sol", "Dia e noite", st.diaNoite === "dia" ? "Dia" : st.diaNoite === "noite" ? "Noite" : "Desligado")}
        ${linha("jogadores", "gente", "Jogadores", String(st.jogadores.length), true)}
        ${linha("reiniciar", "novo", "Nova partida", "Mesmos jogadores")}
      </div>
      <h4 class="fl-rot">Regras da mesa</h4>
      <div class="fl-grupo">
        <label class="fl-campo"><span>Formato</span><select data-aj="formato">${Object.entries(FORMATOS).map(([k, f]) => `<option value="${k}" ${st.formato === k ? "selected" : ""}>${esc(f.nome)}</option>`).join("")}</select></label>
        <div class="fl-campo col"><span>Vida inicial</span>${seg("vida", st.vidaInicial, [20, 25, 30, 40].map((v) => [v, v]))}</div>
        <div class="fl-campo col"><span>Tempo</span>${seg("tempo", st.modoTempo === "regressivo" ? st.limiteMin : "cronometro", [["cronometro", "Livre"], [45, "45"], [60, "60"], [90, "90"], [120, "120"]])}</div>
        <div class="fl-campo col"><span>Onde sentam</span>${seg("posicao", st.posicao === "pontas" ? "pontas" : "laterais", [["laterais", "Dos lados"], ["pontas", "Frente a frente"]])}</div>
        <label class="fl-campo"><span>Dano de comandante tira vida</span><input type="checkbox" role="switch" class="fl-chave" data-cmdvida ${st.cmdVida ? "checked" : ""}></label>
      </div>`;
      pe = `<button class="fl-prim" data-a="encerrar">Encerrar e registrar</button>`;
    }
    if (aba === "dados") corpo = `
      <div class="fl-dados fl-encher">${[4, 6, 8, 10, 12, 20].map((d) => `<button data-dado="${d}" aria-label="Rolar d${d}"><canvas class="fl-d3" data-d3="${d}" aria-hidden="true"></canvas><span>d${d}</span></button>`).join("")}</div>
      <div class="fl-grupo">
        ${linha("moeda", "moeda", "Cara ou coroa")}
        ${linha("jogador", "alvo", "Sortear jogador")}
        ${linha("primeiro", "dado", "Sortear quem começa")}
      </div>`;
    if (aba === "historico") corpo = st.log.length
      ? `<ol class="fl-grupo fl-hist">${[...st.log].reverse().slice(0, 120).map((l) => `<li><span class="fl-t">T${l.turno}</span><span>${esc(l.txt)}</span></li>`).join("")}</ol>`
      : `<div class="fl-vazio-g"><span class="fl-vazio-ic">${svg("hist")}</span><b>Nada aconteceu ainda</b><span>Mudanças de vida, dano e marcadores aparecem aqui.</span></div>`;
    const f = folha("Mesa", `${esc(FORMATOS[st.formato]?.nome || "")} · turno ${st.turno}`.replace(" · ", ", "), corpo, pe, abasHtml);
    $$("[data-aba-f]", f).forEach((b) => b.addEventListener("click", () => abrirMenu(b.dataset.abaF)));
    $("[data-cmdvida]", f)?.addEventListener("change", (e) => { st.cmdVida = e.target.checked; salvar(); });
    const aplicar = (k, v) => {
      if (k === "formato") st.formato = v;
      if (k === "vida") {
        const nova = +v, intocada = st.jogadores.every((j) => j.vida === st.vidaInicial) && !st.log.length;
        st.vidaInicial = nova;
        if (intocada) st.jogadores.forEach((j) => { j.vida = nova; });
      }
      if (k === "tempo") { st.modoTempo = v === "cronometro" ? "cronometro" : "regressivo"; st.limiteMin = +v || 0; }
      if (k === "posicao") { st.posicao = v; salvar(); f.hidden = true; return jogo(main, ctx, st); }
      salvar(); pintar(); tick(); abrirMenu("jogo");
    };
    $$("select[data-aj]", f).forEach((el) => el.addEventListener("change", () => aplicar(el.dataset.aj, el.value)));
    $$(".fl-seg [data-aj]", f).forEach((el) => el.addEventListener("click", () => aplicar(el.dataset.aj, el.dataset.v)));
    requestAnimationFrame(() => $$("[data-d3]", f).forEach((c) => iconeDado(c, +c.dataset.d3)));
    $$("[data-dado]", f).forEach((b) => b.addEventListener("click", () => { f.hidden = true; const d = +b.dataset.dado; rolagem((palco) => dadoReal(palco, d).then((v) => registrar(`Rolou d${d}: ${v}`))); }));
    $$("[data-a]", f).forEach((b) => b.addEventListener("click", async () => {
      const a = b.dataset.a;
      if (a === "pausar") { alternarPausa(); return abrirMenu("jogo"); }
      if (a === "dia") { marcar(); st.diaNoite = st.diaNoite === "dia" ? "noite" : st.diaNoite === "noite" ? null : "dia"; registrar(st.diaNoite === "dia" ? "Virou dia" : st.diaNoite === "noite" ? "Virou noite" : "Dia e noite desligado"); salvar(); pintar(); return abrirMenu("jogo"); }
      if (a === "jogadores") return abrirJogadores();
      if (a === "encerrar") return encerrar();
      f.hidden = true;
      if (a === "moeda") rolagem((palco) => moedaReal(palco).then((c) => registrar(`Moeda: ${c ? "Cara" : "Coroa"}`)));
      if (a === "jogador") { const k = Math.floor(Math.random() * n); mostrarSorteio(`Sorteado<b>${esc(st.jogadores[k].nome)}</b>`, k); }
      if (a === "primeiro") {
        const k = Math.floor(Math.random() * n);
        Object.assign(st, { inicial: k, vez: k, turno: 1, turnoInicio: Date.now(), mostrarInicial: true });
        salvar(); pintar(); mostrarSorteio(`<b>${esc(st.jogadores[k].nome)}</b> começa`, k);
      }
      if (a === "reiniciar") {
        if (!confirm("Começar uma nova partida com os mesmos jogadores?")) return;
        const k = Math.floor(Math.random() * n);
        st.jogadores.forEach((j) => Object.assign(j, { vida: st.vidaInicial, cont: {}, bencao: false, cmd: {}, eliminado: false, eliminadoNoTurno: null }));
        Object.assign(st, { inicio: Date.now(), pausadoEm: null, pausaTotal: 0, turno: 1, vez: k, inicial: k, turnoInicio: Date.now(),
          mostrarInicial: true, monarca: null, iniciativa: null, diaNoite: null, log: [], desfazer: [] });
        salvar(); pintar(); tick(); mostrarSorteio(`<b>${esc(st.jogadores[k].nome)}</b> começa`, k);
      }
    }));
  }
  // ---- Jogadores: entram e saem direto na mesa ----
  const porNome = (nm) => (ctx.listaJogadores || []).find((x) => (x.apelido || x.nome || "").toLowerCase() === (nm || "").toLowerCase());
  function refazer() { st.desfazer = []; salvar(); jogo(main, ctx, st); }
  function adicionarJogador() {
    if (st.jogadores.length >= 6) return;
    const i = st.jogadores.length;
    const usadas = st.jogadores.map((j) => j.cor);
    const j = novoJogador(i, st.vidaInicial, { cor: CORES.find((c) => !usadas.includes(c)) });
    st.jogadores.push(j);
    registrar(`${j.nome} entrou na mesa`);
  }
  function removerJogador(r) {
    if (st.jogadores.length <= 2) return;
    const [saiu] = st.jogadores.splice(r, 1);
    const ajusta = (k) => (k == null ? k : k === r ? null : k > r ? k - 1 : k);
    st.jogadores.forEach((j) => {
      const cmd = {};
      Object.entries(j.cmd).forEach(([k, v]) => { const idx = parseInt(k), b = k.endsWith("b") ? "b" : ""; const nk = ajusta(idx); if (nk != null) cmd[nk + b] = v; });
      j.cmd = cmd;
    });
    st.monarca = ajusta(st.monarca); st.iniciativa = ajusta(st.iniciativa);
    const m = st.jogadores.length;
    st.vez = st.vez === r ? r % m : ajusta(st.vez); st.inicial = st.inicial === r ? r % m : ajusta(st.inicial);
    st.jogadores.forEach((j, k) => { if (/^Jogador \d+$/.test(j.nome)) j.nome = `Jogador ${k + 1}`; });
    registrar(`${saiu.nome} saiu da mesa`);
  }
  function abrirJogadores() {
    const m = st.jogadores.length;
    const corpo = `<datalist id="dl-jog">${(ctx.listaJogadores || []).map((x) => `<option value="${esc(x.apelido || x.nome)}">`).join("")}</datalist>
      <ul class="fl-grupo fl-jog">${st.jogadores.map((j, k) => `<li>
        <span class="fl-av" style="${j.arte ? `background-image:url('${esc(j.arte)}')` : `background:${esc(j.cor)}`}"></span>
        <input data-nome="${k}" list="dl-jog" value="${esc(j.nome)}" aria-label="Nome do jogador ${k + 1}" enterkeyhint="done" autocomplete="off">
        <button class="fl-tirar" data-tirar="${k}" aria-label="Tirar ${esc(j.nome)}" ${m <= 2 ? "disabled" : ""}>${svg("tirar")}<span>Tirar</span></button></li>`).join("")}
        <li class="fl-add"><button data-qt="1" ${m >= 6 ? "disabled" : ""}><span class="fl-av mais">${svg("mais")}</span><span>${m >= 6 ? "Mesa cheia" : "Adicionar jogador"}</span></button></li></ul>
      <p class="fl-nota">Quem entra começa com ${st.vidaInicial} de vida. Mudar a mesa zera o desfazer.</p>`;
    const f = folha("Jogadores", `${m} de 6 lugares`, corpo, `<button class="fl-prim" data-fechar>Pronto</button>`);
    $$("[data-fechar]", f).forEach((b) => b.addEventListener("click", () => { f.hidden = true; }));
    $$("[data-qt]", f).forEach((b) => b.addEventListener("click", () => {
      adicionarJogador();
      refazer(); abrirJogadores();
    }));
    $$("[data-tirar]", f).forEach((b) => b.addEventListener("click", () => {
      const k = +b.dataset.tirar;
      if (!b.classList.contains("confirma")) { $$(".fl-tirar.confirma", f).forEach((x) => x.classList.remove("confirma")); b.classList.add("confirma"); return; }
      removerJogador(k); refazer(); abrirJogadores();
    }));
    $$("[data-nome]", f).forEach((inp) => inp.addEventListener("change", async () => {
      const k = +inp.dataset.nome, j = st.jogadores[k];
      const nm = inp.value.trim() || `Jogador ${k + 1}`;
      const cad = porNome(nm);
      j.nome = nm; j.jogadorId = cad?.id || null;
      salvar(); pintar();
      // Jogador cadastrado sem arte: usa o comandante salvo.
      const d = (cad?.decks || []).find((x) => x.formato === st.formato && x.comandante) || (cad?.decks || []).find((x) => x.comandante);
      if (d && !j.arte) {
        const carta = d.comandante.split(/\s*\/\/?\s*/)[0];
        const url = await arteDaCarta(carta);
        if (url) { j.arte = url; j.carta = carta; j.arteInfo = null; salvar(); pintar(); }
      }
    }));
  }
  $$(".r-item").forEach((b) => b.addEventListener("click", (e) => {
    e.stopPropagation();
    const r = b.dataset.r;
    if (r === "desfazer") { desfazer(); return; } // fica aberto para desfazer várias vezes
    menuRadial(false);
    // Volta para o resto do app; a partida fica salva e continua quando a Mesa abrir de novo.
    if (r === "sair") { location.hash = "#/"; return; }
    if (r === "opcoes") abrirMenu("jogo");
    if (r === "historico") abrirMenu("historico");
    if (r === "dados") abrirMenu("dados");
    if (r === "jogadores") abrirJogadores();
    if (r === "pausar") alternarPausa();
    if (r === "sortear") { const k = Math.floor(Math.random() * n); mostrarSorteio(`Sorteado<b>${esc(st.jogadores[k].nome)}</b>`, k); }
  }));

  // ---- Encerrar e registrar ----
  function encerrar() {
    const vivos = st.jogadores.map((j, k) => [j, k]).filter(([j]) => !j.eliminado);
    const sugerido = vivos.length === 1 ? vivos[0][1] : "";
    const podeSalvar = ctx.podeSalvarCasual();
    const corpo = `<div class="fl-grupo">
        <label class="fl-campo"><span>Quem venceu</span><select id="venc"><option value="">Ninguém, empate</option>
          ${st.jogadores.map((j, k) => `<option value="${k}" ${sugerido === k ? "selected" : ""}>${esc(j.nome)}</option>`).join("")}</select></label>
        <label class="fl-campo"><span>Registrar como casual${podeSalvar ? "" : "<small>Entre com Google para registrar</small>"}</span><input type="checkbox" role="switch" class="fl-chave" id="reg" ${podeSalvar ? "checked" : "disabled"}></label>
      </div>
      <div class="fl-resumo"><div><b>${st.turno}</b><span>turnos</span></div><div><b>${fmt(decorrido())}</b><span>de jogo</span></div><div><b>${st.jogadores.length}</b><span>jogadores</span></div></div>`;
    folha("Encerrar partida", "Casual não conta para ranking", corpo, `<button class="fl-prim" id="confirmar-fim">Encerrar</button>`);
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
  // Painel com o relógio bem em cima do nome: a informação desce um pouco para o relógio não cobrir.
  const rr = $("#relogio").getBoundingClientRect();
  $$(".painel").forEach((p) => { const r = p.getBoundingClientRect(); const cx = rr.left + rr.width / 2, cy = rr.top + rr.height / 2;
    p.classList.toggle("sob-relogio", cx > r.left + r.width * .3 && cx < r.right - r.width * .3 && cy > r.top - 50 && cy < r.bottom + 50 && Math.abs(lay.l[+p.dataset.i][3]) !== 90); });
}
