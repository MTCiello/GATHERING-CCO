// Mesa casual: contador de vida inspirado no Lifetap.
// Toque no lado esquerdo tira vida, no direito põe; segurar acelera de 10 em 10.
// Cada painel tem dano de comandante (com parceiro) e contadores; o centro tem tempo, turnos, dados e menu.
// O estado fica salvo no aparelho: se o navegador fechar, a partida continua. Não conta para o competitivo.
import { esc, $, $$, acao, aviso } from "./ui.js?v=202612081758";
import { escolherArte, ligarSugestoes, urlDaArte, legendaDaArte } from "./arte.js?v=202612081758";
import { FORMATOS } from "./formatos.js?v=202612081758";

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
    const morto = j.vida <= 0 || (j.cont.veneno || 0) >= 10 || danoCmd(j) >= 21;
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
        <div class="minis"></div>
        <button class="passar" data-abrir="passar" hidden aria-label="Passar o turno"><span class="ptxt">Passar</span>${svg("passar")}</button>
        <div class="gaveta" data-pag="0" aria-hidden="true">
          <div class="g-trilho"><section class="g-pag" data-p="cmd"></section><section class="g-pag" data-p="cont"></section><section class="g-pag" data-p="pers"></section></div>
          <div class="g-pontos" role="tablist">${["Comandante", "Marcadores", "Personalizar"].map((t, k) => `<button role="tab" data-ir="${k}" aria-label="${t}"><span>${t}</span></button>`).join("")}</div>
        </div>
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
  function pintarPainel(i) {
    const j = st.jogadores[i];
    const p = $(`.painel[data-i="${i}"]`);
    const rot = $(".rot", p);
    $(".arte", rot).style.background = j.arte ? `radial-gradient(ellipse at center, rgba(0,0,0,.35), rgba(0,0,0,.1) 70%), url("${j.arte}") center 30%/cover` : j.cor;
    pintarGaveta(i, p);
    p.style.setProperty("--cor", j.cor);
    p.classList.toggle("morto", j.eliminado);
    p.classList.toggle("da-vez", st.vez === i && !j.eliminado);
    const m = modoCmd[i];
    p.classList.toggle("modo-cmd", m != null);
    const chips = [];
    if (st.monarca === i) chips.push(`<span class="chip">Monarca</span>`);
    if (st.iniciativa === i) chips.push(`<span class="chip">Iniciativa</span>`);
    if (j.bencao) chips.push(`<span class="chip">Bênção</span>`);
    const maxCmd = danoCmd(j);
    if (maxCmd && !p.classList.contains("extras")) chips.push(`<span class="chip ${maxCmd >= 15 ? "perigo" : ""}">Cmd ${maxCmd}</span>`);
    for (const [k, , nm] of CONTADORES) if (j.cont[k]) chips.push(`<span class="chip ${k === "veneno" && j.cont[k] >= 7 ? "perigo" : ""}">${nm.split(" ")[0]} ${j.cont[k]}</span>`);
    const inicial = st.mostrarInicial && st.inicial === i && st.turno === 1;
    const fonte = m != null ? st.jogadores[+m.replace("b", "")] : null;
    $(".info", p).innerHTML = m != null ? `
        <div class="delta">${deltas[i] ? (deltas[i].v > 0 ? "+" : "") + deltas[i].v : `vida ${j.vida}`}</div>
        <div class="linha-vida"><span class="bola">−</span><span class="vida cmd">${j.cmd[m] || 0}</span><span class="bola">+</span></div>
        <div class="nomej">Dano de ${esc(fonte.nome)}${m.endsWith("b") ? " (parceiro)" : ""}</div>` : `
        <div class="delta">${deltas[i] ? (deltas[i].v > 0 ? "+" : "") + deltas[i].v : ""}</div>
        <div class="linha-vida"><span class="bola">−</span><span class="vida">${j.eliminado ? "×" : j.vida}</span><span class="bola">+</span></div>
        <button class="nomej" data-extras aria-haspopup="dialog" aria-label="${esc(j.nome)}: dano de comandante, marcadores e arte">${esc(j.nome)}<i aria-hidden="true">•••</i></button>${inicial ? `<span class="chip ouro">começa</span>` : ""}
        <div class="chips">${chips.join("")}</div>`;
    $(".info", p).classList.toggle("eliminado", j.eliminado);
    // Miniaturas de dano de comandante: uma por jogador, com a arte dele. Tocar troca os botões para contar esse dano.
    $(".minis", p).innerHTML = fontesCmd(i).map(([k, o, eu]) => {
      const fundo = o.arte ? `background-image:url('${esc(o.arte)}')` : `background:${esc(o.cor)}`;
      const v = j.cmd[k] || 0;
      const on = eu ? m == null : m === k;
      return `<button class="mini ${on ? "on" : ""} ${v >= 15 ? "perigo" : ""}" data-fonte="${eu ? "" : k}" style="${fundo}"
        aria-label="${eu ? "Voltar para a vida" : "Dano de comandante de " + esc(o.nome) + (k.endsWith("b") ? " (parceiro)" : "")}"><span>${eu ? "eu" : v}${k.endsWith("b") ? "<i>P</i>" : ""}</span></button>`;
    }).join("");
    $(".passar", p).hidden = st.vez !== i || j.eliminado;
  }
  // ---- Gaveta: dano de comandante, marcadores e personalização, acima da vida de cada jogador ----
  // Três páginas do mesmo tamanho num trilho; o swipe só desliza o trilho (sem fade).
  function pintarGaveta(i, p) {
    const j = st.jogadores[i];
    const g = $(".gaveta", p);
    const fontes = [];
    st.jogadores.forEach((o, k) => { if (k !== i) { fontes.push([String(k), o]); if (o.parceiro) fontes.push([k + "b", o]); } });
    $('[data-p="cmd"]', g).innerHTML = `<div class="g-cmd" style="--q:${fontes.length}">${fontes.map(([k, o]) => {
      const v = j.cmd[k] || 0;
      const bg = o.arte ? `background-image:url('${esc(o.arte)}')` : `background:${esc(o.cor)}`;
      return `<div class="g-q ${v >= 21 ? "morte" : v >= 15 ? "perigo" : ""}" style="${bg}">
        <button class="g-mais" data-g="cmd:${k}" data-d="1" aria-label="Somar 1 de dano de ${esc(o.nome)}"><b>${v}</b><small>${esc(o.nome)}${k.endsWith("b") ? " P" : ""}</small></button>
        <button class="g-menos" data-g="cmd:${k}" data-d="-1" aria-label="Tirar 1 de dano de ${esc(o.nome)}" ${v ? "" : "disabled"}>−</button></div>`;
    }).join("")}</div>`;
    const alterna = (k, nm, on) => `<div class="g-m ${on ? "liga" : ""}"><button class="g-mais" data-gtg="${k}" aria-pressed="${on}" aria-label="${nm}">${svgC(k)}<small>${nm}</small></button></div>`;
    $('[data-p="cont"]', g).innerHTML = `<div class="g-cont">${alterna("monarca", "Monarca", st.monarca === i)}${alterna("iniciativa", "Iniciativa", st.iniciativa === i)}${alterna("bencao", "Bênção", !!j.bencao)}
      ${CONTADORES.map(([k, , nm]) => { const v = j.cont[k] || 0; const curto = nm.split(" (")[0].replace("Imposto do comandante", "Imposto");
        return `<div class="g-m ${v ? "on" : ""}"><button class="g-mais" data-g="cont:${k}" data-d="1" aria-label="Somar em ${curto}">${svgC(k)}<small>${curto}</small>${v ? `<b>${v}</b>` : ""}</button>
          ${v ? `<button class="g-menos" data-g="cont:${k}" data-d="-1" aria-label="Tirar de ${curto}">−</button>` : ""}</div>`; }).join("")}</div>`;
    $('[data-p="pers"]', g).innerHTML = `<div class="g-pers">
      <button class="g-btn" data-gpers="arte">${svg("arte")}<span>Trocar arte</span></button>
      <label class="g-btn"><input type="color" data-gpers="cor" value="${esc(j.cor)}"><span>Cor</span></label>
      <button class="g-btn ${j.parceiro ? "on" : ""}" data-gpers="parceiro" aria-pressed="${!!j.parceiro}">${svgC("iniciativa")}<span>Parceiro</span></button></div>`;
    const pag = +g.dataset.pag;
    $$("[data-ir]", g).forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.ir === pag)));
  }
  // Afasta cada gaveta do relógio: mede onde o relógio está no eixo do próprio painel (que pode estar girado).
  function posicionarGavetas() {
    const r = $("#relogio").getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    $$(".painel").forEach((p) => {
      const i = +p.dataset.i;
      const pr = p.getBoundingClientRect(), giro = lay.l[i][3] * Math.PI / 180;
      const dx = cx - (pr.left + pr.width / 2), dy = cy - (pr.top + pr.height / 2);
      const lx = dx * Math.cos(giro) + dy * Math.sin(giro);
      const largura = Math.abs(lay.l[i][3]) === 90 ? pr.height : pr.width;
      p.dataset.lado = Math.abs(lx) < largura * 0.25 ? "meio" : lx > 0 ? "esq" : "dir";
    });
  }
  function irPagina(g, k) {
    k = Math.max(0, Math.min(2, k));
    g.dataset.pag = k;
    $(".g-trilho", g).style.transform = `translateX(${-k * 100 / 3}%)`;
    $$("[data-ir]", g).forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.ir === k)));
  }
  function ligarGaveta(p, i) {
    const g = $(".gaveta", p);
    const giro = lay.l[i][3] * Math.PI / 180;
    let x0 = null, y0 = null, arrastou = false;
    g.addEventListener("pointerdown", (e) => { e.stopPropagation(); x0 = e.clientX; y0 = e.clientY; arrastou = false; });
    g.addEventListener("pointermove", (e) => {
      if (x0 == null) return;
      // Deslocamento no eixo do próprio painel (que pode estar girado).
      const dx = e.clientX - x0, dy = e.clientY - y0;
      const local = dx * Math.cos(giro) + dy * Math.sin(giro);
      if (Math.abs(local) > 12) arrastou = true;
      if (arrastou) { const k = +g.dataset.pag; const tr = $(".g-trilho", g); tr.style.transition = "none"; tr.style.transform = `translateX(calc(${-k * 100 / 3}% + ${local}px))`; }
    });
    const soltar = (e) => {
      if (x0 == null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      const local = dx * Math.cos(giro) + dy * Math.sin(giro);
      x0 = null;
      const tr = $(".g-trilho", g); tr.style.transition = "";
      if (arrastou) irPagina(g, +g.dataset.pag + (local < -40 ? 1 : local > 40 ? -1 : 0));
    };
    g.addEventListener("pointerup", soltar);
    g.addEventListener("pointercancel", soltar);
    g.addEventListener("click", (e) => {
      e.stopPropagation();
      if (arrastou) { arrastou = false; return; }
      const j = st.jogadores[i];
      const ir = e.target.closest("[data-ir]"); if (ir) return irPagina(g, +ir.dataset.ir);
      const b = e.target.closest("[data-g]");
      if (b) {
        const [grupo, k] = b.dataset.g.split(":");
        let d = +b.dataset.d;
        marcar();
        if (grupo === "cmd") {
          const novo = Math.max(0, (j.cmd[k] || 0) + d), real = novo - (j.cmd[k] || 0);
          if (!real) { st.desfazer.pop(); return; }
          j.cmd[k] = novo;
          if (st.cmdVida) j.vida -= real;
          registrar(`${j.nome}: ${real > 0 ? "+" : ""}${real} de dano de comandante de ${st.jogadores[+k.replace("b", "")].nome}`);
        } else { if (k === "imposto") d *= 2; j.cont[k] = Math.max(0, (j.cont[k] || 0) + d); }
        verificarEliminacao(j); salvar(); pintarPainel(i); return;
      }
      const t = e.target.closest("[data-gtg]");
      if (t) {
        marcar(); const k = t.dataset.gtg;
        if (k === "bencao") j.bencao = !j.bencao;
        else { st[k] = st[k] === i ? null : i; if (st[k] === i) registrar(`${j.nome} ${k === "monarca" ? "virou o monarca" : "pegou a iniciativa"}`); }
        salvar(); pintar(); return;
      }
      const ps = e.target.closest("[data-gpers]");
      if (ps) {
        const a = ps.dataset.gpers;
        if (a === "arte") { $("#relogio").click(); abrirSobre(i, "fundo"); }
        if (a === "parceiro") { j.parceiro = !j.parceiro; salvar(); pintar(); }
        if (a === "passar") { if (st.vez === i) passarTurno(); else { marcar(); st.vez = i; st.turnoInicio = Date.now(); salvar(); pintar(); } }
      }
    });
    $('[data-p="pers"]', g).addEventListener("input", (e) => {
      if (e.target.dataset.gpers !== "cor") return;
      st.jogadores[i].cor = e.target.value; salvar(); pintarPainel(i);
    });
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
    ligarGaveta(p, i);
    $$("[data-abrir]", p).forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (b.dataset.abrir === "passar") return passarTurno();
      abrirSobre(i, b.dataset.abrir);
    }));
    $(".info", p).addEventListener("click", (e) => {
      if (!e.target.closest("[data-extras]")) return;
      e.stopPropagation();
      $("#relogio").click();
    });
    $(".minis", p).addEventListener("click", (e) => {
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

  // ---- Folha do jogador: dano de comandante em quadros grandes e marcadores, virada para quem senta ali ----
  function abrirJogador(i, aba) {
    const fundo = $("#jp");
    const j = st.jogadores[i];
    const giro = lay.l[i][3];
    const render = () => {
      const fontes = [];
      st.jogadores.forEach((o, k) => {
        fontes.push([String(k), o, k === i]);
        if (o.parceiro && k !== i) fontes.push([k + "b", o, false]);
      });
      const quadro = ([k, o, eu]) => {
        const v = j.cmd[k] || 0;
        const bg = o.arte ? `background-image:url('${esc(o.arte)}')` : `background:${esc(o.cor)}`;
        if (eu) return `<div class="q-cmd eu" style="${bg}"><b>eu</b><small>${esc(o.nome)}</small></div>`;
        return `<div class="q-cmd ${v >= 21 ? "morte" : v >= 15 ? "perigo" : ""}" style="${bg}">
          <button class="q-mais" data-q="cmd:${k}" data-d="1" aria-label="Somar 1 de dano de ${esc(o.nome)}${k.endsWith("b") ? " (parceiro)" : ""}"><b>${v}</b>
            <small>${esc(o.nome)}${k.endsWith("b") ? " · parceiro" : ""}</small></button>
          <button class="q-menos" data-q="cmd:${k}" data-d="-1" aria-label="Tirar 1 de dano de ${esc(o.nome)}" ${v ? "" : "disabled"}>−</button></div>`;
      };
      const marcador = ([k, , nm]) => {
        const v = j.cont[k] || 0;
        return `<div class="q-cont ${v ? "on" : ""} ${k === "veneno" && v >= 7 ? "perigo" : ""}">
          <button class="q-mais" data-q="cont:${k}" data-d="1" aria-label="Somar ${k === "imposto" ? 2 : 1} em ${nm}">${svgC(k)}<small>${esc(nm.split(" (")[0].replace("Imposto do comandante", "Imposto"))}</small>${v ? `<b>${v}</b>` : ""}</button>
          ${v ? `<button class="q-menos" data-q="cont:${k}" data-d="-1" aria-label="Tirar de ${nm}">−</button>` : ""}</div>`;
      };
      const alterna = (k, nm, on) => `<div class="q-cont ${on ? "on liga" : ""}"><button class="q-mais" data-tg="${k}" aria-pressed="${on}">${svgC(k)}<small>${nm}</small></button></div>`;
      fundo.innerHTML = `<div class="jp g${giro < 0 ? "m" + -giro : giro}" role="dialog" aria-label="${esc(j.nome)}">
        <div class="jp-topo">
          <div class="jp-abas" role="tablist"><button role="tab" data-jaba="cmd" aria-selected="${aba === "cmd"}">Comandante</button><button role="tab" data-jaba="cont" aria-selected="${aba === "cont"}">Marcadores</button></div>
          <button class="jp-x" data-jfechar aria-label="Fechar">✕</button>
        </div>
        ${aba === "cmd" ? `
          <div class="jp-grade q${Math.min(fontes.length, 6)}">${fontes.map(quadro).join("")}</div>
          <p class="jp-dica">Toque no quadro para somar 1 de dano. Use − para tirar. 21 de um mesmo comandante elimina${st.cmdVida ? " e o dano também sai da vida" : ""}.</p>
          <label class="check jp-check"><input type="checkbox" data-parceiro ${j.parceiro ? "checked" : ""}> ${esc(j.nome)} joga com comandante parceiro</label>` : `
          <div class="jp-cont">${alterna("monarca", "Monarca", st.monarca === i)}${alterna("iniciativa", "Iniciativa", st.iniciativa === i)}${alterna("bencao", "Bênção", !!j.bencao)}
            ${CONTADORES.map(marcador).join("")}</div>
          <div class="jp-rodape"><span>Vida <b>${j.vida}</b></span><button class="jp-arte" data-jarte>Trocar arte</button></div>`}
      </div>`;
      fundo.hidden = false;
      $$("[data-jaba]", fundo).forEach((b) => b.addEventListener("click", () => { aba = b.dataset.jaba; render(); }));
      $("[data-jfechar]", fundo).addEventListener("click", fechar);
      $("[data-jarte]", fundo)?.addEventListener("click", () => { fechar(); abrirSobre(i, "fundo"); });
      $("[data-parceiro]", fundo)?.addEventListener("change", (e) => { j.parceiro = e.target.checked; salvar(); pintar(); render(); });
      $$("[data-q]", fundo).forEach((b) => b.addEventListener("click", () => {
        const [grupo, k] = b.dataset.q.split(":");
        let d = +b.dataset.d;
        marcar();
        if (grupo === "cmd") {
          const novo = Math.max(0, (j.cmd[k] || 0) + d);
          const real = novo - (j.cmd[k] || 0);
          if (!real) { st.desfazer.pop(); return; }
          j.cmd[k] = novo;
          if (st.cmdVida) j.vida -= real;
          registrar(`${j.nome}: ${real > 0 ? "+" : ""}${real} de dano de comandante de ${st.jogadores[+k.replace("b", "")].nome}`);
        } else {
          if (k === "imposto") d *= 2;
          j.cont[k] = Math.max(0, (j.cont[k] || 0) + d);
        }
        verificarEliminacao(j);
        salvar(); pintarPainel(i); render();
      }));
      $$("[data-tg]", fundo).forEach((b) => b.addEventListener("click", () => {
        marcar();
        const k = b.dataset.tg;
        if (k === "bencao") j.bencao = !j.bencao;
        else {
          st[k] = st[k] === i ? null : i;
          if (st[k] === i) registrar(`${j.nome} ${k === "monarca" ? "virou o monarca" : "pegou a iniciativa"}`);
        }
        salvar(); pintar(); render();
      }));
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
    $$(".gaveta").forEach((g) => g.setAttribute("aria-hidden", String(!abrir)));
    if (abrir) posicionarGavetas();
    $("#relogio").setAttribute("aria-expanded", String(abrir));
  };
  $("#relogio").addEventListener("click", (e) => { e.stopPropagation(); menuRadial(!radial.classList.contains("aberto")); });
  document.addEventListener("pointerdown", (e) => {
    if (!radial.isConnected || radial.contains(e.target) || e.target.closest(".gaveta, .folha, .sobre, .jp-fundo, dialog, .sorteio")) return;
    menuRadial(false);
  }, true);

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
      <div class="fl-dados">${[4, 6, 8, 10, 12, 20].map((d) => `<button data-dado="${d}"><b>${d}</b><span>d${d}</span></button>`).join("")}</div>
      <div class="fl-grupo">
        ${linha("moeda", "moeda", "Cara ou coroa")}
        ${linha("jogador", "alvo", "Sortear jogador")}
        ${linha("primeiro", "dado", "Sortear quem começa")}
      </div>`;
    if (aba === "historico") corpo = st.log.length
      ? `<ol class="fl-grupo fl-hist">${[...st.log].reverse().slice(0, 120).map((l) => `<li><span class="fl-t">T${l.turno}</span><span>${esc(l.txt)}</span></li>`).join("")}</ol>`
      : `<p class="fl-vazio">Nada aconteceu ainda.</p>`;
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
    $$("[data-dado]", f).forEach((b) => b.addEventListener("click", () => { f.hidden = true; const d = +b.dataset.dado; mostrarSorteio(`d${d}<b>${rolar(d)}</b>`); }));
    $$("[data-a]", f).forEach((b) => b.addEventListener("click", async () => {
      const a = b.dataset.a;
      if (a === "pausar") { alternarPausa(); return abrirMenu("jogo"); }
      if (a === "dia") { marcar(); st.diaNoite = st.diaNoite === "dia" ? "noite" : st.diaNoite === "noite" ? null : "dia"; registrar(st.diaNoite === "dia" ? "Virou dia" : st.diaNoite === "noite" ? "Virou noite" : "Dia e noite desligado"); salvar(); pintar(); return abrirMenu("jogo"); }
      if (a === "jogadores") return abrirJogadores();
      if (a === "encerrar") return encerrar();
      f.hidden = true;
      if (a === "moeda") mostrarSorteio(`<b>${Math.random() < 0.5 ? "Cara" : "Coroa"}</b>`);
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
        <button class="fl-ic-btn" data-tirar="${k}" aria-label="Tirar ${esc(j.nome)}" ${m <= 2 ? "disabled" : ""}>${svg("tirar")}</button></li>`).join("")}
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
      if (!confirm(`Tirar ${st.jogadores[k].nome} da mesa?`)) return;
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
}
