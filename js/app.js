// GATHERING CCÓ: roteador e telas.
import * as D from "./dados.js?v=202612081916";
import { FORMATOS, GRUPOS, PAREAMENTOS, PONTOS } from "./formatos.js?v=202612081916";
import * as R from "./regras.js?v=202612081916";
import * as P from "./pareamento.js?v=202612081916";
import { esc, $, $$, dataBR, pct, acao, dialogo, aviso } from "./ui.js?v=202612081916";
import { telaEu, avatar, formDeck, rodarValidacao, textoValidacao, ehLinkLiga } from "./perfil.js?v=202612081916";
import { escolherArte, urlDaArte, legendaDaArte } from "./arte.js?v=202612081916";
import { telaMesa, pararMesa } from "./mesa.js?v=202612081916";
import { compartilharTexto, imagemPodio, baixar, csv } from "./compartilhar.js?v=202612081916";

const main = $("#conteudo");
let jogadores = {}; // id -> jogador
let cronometro = null;

async function carregarJogadores() {
  const l = await D.listar("jogadores");
  jogadores = Object.fromEntries(l.map((j) => [j.id, j]));
  return l.sort((a, b) => a.nome.localeCompare(b.nome));
}
const nome = (id) => (jogadores[id] ? jogadores[id].apelido || jogadores[id].nome : "(removido)");
const linkJ = (id) => `<a href="#/j/${esc(id)}">${esc(nome(id))}</a>`;
const adm = () => D.ehAdmin();

// ---------- Roteador ----------
const rotas = [
  [/^#?\/?$/, telaInicio],
  [/^#\/f\/([\w-]+)$/, telaFormato],
  [/^#\/e\/([\w-]+)$/, telaEvento],
  [/^#\/l\/([\w-]+)$/, telaLiga],
  [/^#\/eventos$/, telaEventos],
  [/^#\/ranking$/, telaRanking],
  [/^#\/jogadores$/, telaJogadores],
  [/^#\/j\/([\w-]+)$/, telaJogador],
  [/^#\/regras$/, telaRegras],
  [/^#\/eu$/, () => telaEu(main, ctxPerfil)],
  [/^#\/mesa$/, async () => { const l = await carregarJogadores(); return telaMesa(main, ctxMesa(l)); }]
];
const ctxPerfil = { carregarJogadores, recarregar: () => rotear(), nome: (id) => nome(id), resumoJogador, htmlCabecaPerfil, htmlConquistas, htmlListas };
const ctxMesa = (l) => ({
  listaJogadores: l,
  podeSalvarCasual: () => !!D.usuarioAtual(),
  salvarCasual: (dados) => D.criar("casuais", { ...dados, criadoPor: D.usuarioAtual().uid })
});
async function rotear() {
  const h = location.hash || "#/";
  clearInterval(cronometro); cronometro = null;
  if (h !== "#/mesa") pararMesa();
  marcarAba(h);
  document.body.classList.toggle("no-inicio", /^#?\/?$/.test(h));
  topoDaRota(h);
  for (const [re, fn] of rotas) {
    const m = h.match(re);
    if (m) {
      main.innerHTML = `<p class="suave">Carregando…</p>`;
      try { await fn(...m.slice(1)); }
      catch (e) { console.error(e); main.innerHTML = `<p class="erro">Não foi possível carregar: ${esc(e.message || e)}</p>`; }
      window.scrollTo(0, 0);
      return;
    }
  }
  main.innerHTML = `<p>Página não encontrada. <a href="#/">Voltar ao início</a></p>`;
}
const recarregar = () => rotear();

// ---------- Barra do topo ----------
// No Início mostra a marca; nas outras telas, voltar + título da tela.
const TITULOS = [
  [/^#\/eventos$/, "Eventos"], [/^#\/ranking$/, "Ranking"], [/^#\/mesa$/, "Mesa"], [/^#\/eu$/, "Perfil"],
  [/^#\/jogadores$/, "Jogadores", "#/ranking"], [/^#\/regras$/, "Como funciona", "#/"],
  [/^#\/f\//, "Formato", "#/"], [/^#\/e\//, "Evento", "#/eventos"], [/^#\/l\//, "Ranking"], [/^#\/j\//, "Jogador", "#/jogadores"]
];
function topo(titulo, voltar) {
  const box = $("#topo-esq");
  if (!titulo) { box.innerHTML = `<a href="#/" class="marca"><img src="img/icone.svg" alt="" width="40" height="40"><h1>GATHERING <span>CCÓ</span></h1></a>`; return; }
  box.innerHTML = `${voltar ? `<a href="${esc(voltar)}" class="voltar" aria-label="Voltar">${icone("voltar")}</a>` : ""}<h1 class="tit-topo">${esc(titulo)}</h1>`;
}
function topoDaRota(h) {
  const t = TITULOS.find(([re]) => re.test(h));
  topo(t?.[1], t?.[2]);
}

// Aba ativa da barra de baixo, conforme a página.
function marcarAba(h) {
  const aba = /^#\/(mesa)/.test(h) ? "mesa" : /^#\/(eu|j\/|jogadores)/.test(h) ? "perfil" : /^#\/(ranking|l\/)/.test(h) ? "ranking"
    : /^#\/(eventos|e\/)/.test(h) ? "eventos" : "inicio";
  $$(".abas-app a").forEach((a) => {
    const on = a.dataset.aba === aba;
    a.classList.toggle("ativa", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
}

// ---------- Início: carteira de formatos ----------
// Cada formato é um card empilhado (como uma carteira de cartões). Tocar abre um card; os outros viram faixas embaixo.
// A arte de fundo e a foto vêm do Scryfall; cada pessoa personaliza no próprio aparelho.
const CHAVE_CARTOES = "gcco:cartoes";
const CHAVE_ORDEM = "gcco:ordem-cartoes";
const PALETA = [["#FB6900", "Laranja"], ["#F63700", "Vermelho-laranja"], ["#F70B17", "Vermelho"], ["#9A8C29", "Oliva"], ["#E7CBA4", "Areia"],
  ["#00B9BD", "Ciano"], ["#007E80", "Verde-azulado"], ["#004853", "Petróleo"], ["#423431", "Marrom"], ["#111111", "Preto"]];
const arteScryfall = (v) => { const u = urlDaArte(v); return u ? `url("${u.replace(/"/g, "%22")}")` : "none"; };
const luminancia = (h) => {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const tintaSobre = (h) => (luminancia(h) > 0.18 ? "#111111" : "#f3ece2");
const lerCartoes = () => { try { return JSON.parse(localStorage.getItem(CHAVE_CARTOES) || "{}"); } catch { return {}; } };
const ddmm = (d) => (d ? d.slice(8, 10) + "/" + d.slice(5, 7) : "");
// Ícones de traço (mesmo desenho da barra de abas).
const ICONES = {
  camadas: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  trofeu: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  livro: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  ajustes: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  voltar: '<path d="M15 6l-6 6 6 6"/>',
  local: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
  alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>',
  medalha: '<circle cx="12" cy="15" r="6"/><path d="M8 3l4 6 4-6"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/>'
};
const icone = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n] || ""}</svg>`;
const seta = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

let cartaoAberto = null;

async function telaInicio() {
  const [eventos, ligas, lista] = await Promise.all([D.listar("eventos"), D.listar("ligas"), carregarJogadores()]);
  const u = D.usuarioAtual();
  const eu = u ? lista.find((j) => j.uid === u.uid) : null;
  const pers = lerCartoes();
  const hoje = new Date().toISOString().slice(0, 10);

  const linhas = Object.fromEntries(Object.entries(FORMATOS).map(([fk, f]) => {
    const evs = eventos.filter((e) => e.formato === fk);
    const vivo = evs.find((e) => e.status === "rodadas" || e.status === "top4");
    const prox = evs.filter((e) => e.status === "inscricoes").sort((a, b) => (a.data || "").localeCompare(b.data || ""))
      .find((e) => !e.data || e.data >= hoje) || evs.find((e) => e.status === "inscricoes");
    const liga = ligas.filter((l) => l.formato === fk).sort((a, b) => (b.ano || 0) - (a.ano || 0))[0];
    let posicao = null;
    if (liga && eu) {
      const rk = R.rankingLiga(liga, evs, f.tipo, R.calcularRivais(evs, f.tipo));
      posicao = rk.find((l) => l.jogadorId === eu.id)?.posicao || null;
    }
    let andamento = "";
    if (vivo) {
      const suicas = (vivo.rodadas || []).filter((r) => (r.tipo || "suico") === "suico").length;
      const ativos = (vivo.inscritos || []).filter((i) => !i.drop).length;
      const total = vivo.numRodadas || P.rodadasRecomendadas(ativos, f.tipo);
      andamento = vivo.status === "top4" ? "Ao vivo, top 4" : `Ao vivo, rodada ${suicas} de ${total}`;
    }
    const alvo = vivo || prox;
    return [fk, { fk, f, vivo, prox, posicao, andamento,
      sub: vivo ? andamento : prox ? `${esc(prox.nome)}${prox.data ? `, <span class="mono">${ddmm(prox.data)}</span>` : ""}` : "Nenhum evento marcado",
      href: alvo ? `#/e/${alvo.id}` : `#/f/${fk}` }];
  }));
  // Ordem dos cards: escolhida pela pessoa e salva no aparelho.
  let ordemSalva = []; try { ordemSalva = JSON.parse(localStorage.getItem(CHAVE_ORDEM) || "[]"); } catch {}
  const grupos = [...GRUPOS].sort((a, b) => {
    const ia = ordemSalva.indexOf(a.id), ib = ordemSalva.indexOf(b.id);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || GRUPOS.indexOf(a) - GRUPOS.indexOf(b);
  }).map((g) => {
    const p = pers[g.id] || {};
    const subs = g.formatos.filter((k) => FORMATOS[k]).map((k) => linhas[k]);
    const vivo = subs.find((s) => s.vivo);
    const prox = subs.filter((s) => s.prox?.data).sort((a, b) => a.prox.data.localeCompare(b.prox.data))[0];
    return { ...g, fk: g.id, f: { nome: g.nome, cor: g.cor }, cor: p.cor || g.cor, fundo: p.fundo || g.fundo, foto: p.foto || g.foto, subs, vivo,
      selo: vivo ? `<span class="selo vivo">AO VIVO</span>` : prox ? `<span class="selo">${esc(ddmm(prox.prox.data))}</span>` : "" };
  });
  if (cartaoAberto == null || !grupos.some((g) => g.id === cartaoAberto)) cartaoAberto = (grupos.find((g) => g.vivo) || grupos[0]).id;

  main.innerHTML = `
    <div class="inicio-fixo">
      <div class="inicio-cab cab-linha"><div><h2 class="tit-tela">Seus formatos</h2><p class="sub-tela">Arraste o cartão para cima ou para baixo</p></div>
        <button class="btn-ordem" id="ordenar" aria-label="Mudar a ordem dos cartões">${icone("ajustes")}</button></div>
      <div class="deck-area">
        <div class="deck-pontos" role="tablist" aria-label="Formatos">${grupos.map((g, k) => `<button role="tab" data-ir="${k}" aria-label="${esc(g.nome)}" style="--cor:${esc(g.cor)}"><i></i></button>`).join("")}</div>
        <div class="deck" id="deck" tabindex="0" aria-roledescription="carrossel">
          ${grupos.map((g, k) => `
          <article class="dcard" data-k="${k}" data-arte="${g.id}" aria-label="${esc(g.nome)}">
            <header class="d-arte">
              <span class="fc-cab"><span class="foto" data-foto="${g.id}"></span><b>${esc(g.nome)}</b>${g.selo}</span>
              <button class="d-pers" data-pers="${g.id}" aria-label="Personalizar ${esc(g.nome)}">${icone("editar")}</button>
            </header>
            <div class="d-linhas">${g.subs.map((s) => `
              <a class="d-linha ${s.vivo ? "vivo" : ""}" href="${s.href}" style="--cor:${esc(s.f.cor)}">
                <span class="d-txt"><b>${esc(s.f.nome)}</b><small>${s.sub}</small></span>
                <span class="d-pos"><b>${s.posicao ? s.posicao + "º" : "–"}</b><small>na liga</small></span>
                <span class="d-seta">${icone("chevron")}</span></a>`).join("")}
            </div>
          </article>`).join("")}
        </div>
      </div>
    </div>`;
  grupos.forEach((g) => {
    $$(`[data-arte="${g.id}"]`).forEach((el) => { el.style.setProperty("--cor", g.cor); el.style.setProperty("--arte", arteScryfall(g.fundo)); el.style.setProperty("--tinta", tintaSobre(g.cor)); });
    $$(`[data-foto="${g.id}"]`).forEach((el) => el.style.setProperty("--foto", arteScryfall(g.foto)));
  });

  // ---- Carrossel de profundidade, na vertical, com física de mola ----
  // Um único número contínuo, "pos" (0 = primeiro cartão na frente, 1 = segundo…), decide a pose de todos os cartões.
  // O dedo move "pos" 1:1; ao soltar, uma mola leva "pos" ao cartão inteiro mais próximo, herdando a velocidade do arrasto.
  // Tudo é transform e opacity, desenhado a cada quadro com requestAnimationFrame (sem transição CSS).
  const deck = $("#deck"), cartas = $$(".dcard", deck), pontos = $$(".deck-pontos [data-ir]");
  const N = cartas.length, PEEK = 14, ESCALA = 0.055, VISIVEIS = 3;
  const MOLA = { rigidez: 340, amortecimento: 32 }; // quase crítica: chega rápido, sem quicar demais
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let pos = Math.max(0, grupos.findIndex((g) => g.id === cartaoAberto)), vel = 0, alvo = pos, atual = pos, alto = 400, quadro = null;
  const arte = cartas.map((el) => $(".d-arte", el));
  function desenhar() {
    cartas.forEach((el, k) => {
      const d = k - pos;
      let y, s, rx = 0, op = 1, luz = 1;
      if (d >= 0) {
        const dd = Math.min(d, VISIVEIS);
        y = dd * PEEK; s = 1 - dd * ESCALA; luz = 1 - dd * 0.16;
        if (d > VISIVEIS) op = Math.max(0, 1 - (d - VISIVEIS));
      } else {
        // Saindo por cima: sobe, cresce um pouco e inclina o topo para trás, como uma carta jogada para fora da mesa.
        const t = -d;
        y = -t * (alto + 24); s = 1 + t * 0.03; rx = t * 8; op = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.4);
      }
      el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) rotateX(${rx.toFixed(2)}deg) scale(${s.toFixed(4)})`;
      el.style.opacity = op.toFixed(3);
      el.style.setProperty("--luz", luz.toFixed(3));
      el.style.zIndex = String(1000 - Math.round(Math.abs(d) * 100) - (d < -0.5 ? 500 : 0));
      // Paralaxe: a arte anda mais devagar que o cartão.
      arte[k].style.backgroundPosition = `center, center ${(30 + Math.max(-1, Math.min(1, d)) * 18).toFixed(1)}%, center`;
    });
    const k = Math.max(0, Math.min(N - 1, Math.round(pos)));
    if (k !== atual) {
      atual = k; cartaoAberto = grupos[k].id;
      if (arrastando) navigator.vibrate?.(6);
    }
    cartas.forEach((el, i) => {
      const frente = i === atual;
      if (el.classList.contains("frente") !== frente) {
        el.classList.toggle("frente", frente);
        el.setAttribute("aria-hidden", String(!frente));
        $$("a, button", el).forEach((x) => { x.tabIndex = frente ? 0 : -1; });
      }
    });
    pontos.forEach((b, i) => b.setAttribute("aria-selected", String(i === atual)));
  }
  // Mola amortecida, integrada em passos fixos de 1/240 s para ficar estável em qualquer taxa de quadros.
  let ultimo = 0;
  function passo(agora) {
    const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000); ultimo = agora;
    let resto = dt;
    while (resto > 0) {
      const h = Math.min(resto, 1 / 240);
      const forca = -MOLA.rigidez * (pos - alvo) - MOLA.amortecimento * vel;
      vel += forca * h; pos += vel * h; resto -= h;
    }
    if (Math.abs(pos - alvo) < 0.0005 && Math.abs(vel) < 0.005) { pos = alvo; vel = 0; desenhar(); quadro = null; ultimo = 0; return; }
    desenhar();
    quadro = requestAnimationFrame(passo);
  }
  const animar = () => { if (reduzir) { pos = alvo; vel = 0; return desenhar(); } if (!quadro) { ultimo = 0; quadro = requestAnimationFrame(passo); } };
  const parar = () => { if (quadro) cancelAnimationFrame(quadro); quadro = null; ultimo = 0; };
  function ir(k) { alvo = Math.max(0, Math.min(N - 1, k)); animar(); }
  function medir() { alto = deck.clientHeight - VISIVEIS * PEEK; deck.style.setProperty("--alto", alto + "px"); desenhar(); }

  // Arrasto: o cartão segue o dedo 1:1; nas pontas resiste como elástico.
  const elastico = (x) => (x * 0.55) / (1 + Math.abs(x) * 2.2);
  let arrastando = false, y0 = null, pos0 = 0, amostras = [], moveu = false;
  deck.addEventListener("pointerdown", (e) => {
    if (!e.target.closest(".dcard.frente") || e.button > 0) return;
    parar();
    y0 = e.clientY; pos0 = pos; moveu = false; amostras = [[performance.now(), pos]];
  });
  deck.addEventListener("pointermove", (e) => {
    if (y0 == null) return;
    const dy = e.clientY - y0;
    if (!moveu && Math.abs(dy) > 6) { moveu = true; arrastando = true; deck.setPointerCapture?.(e.pointerId); deck.classList.add("arrastando"); }
    if (!moveu) return;
    let p = pos0 - dy / alto;
    if (p < 0) p = -elastico(-p);
    if (p > N - 1) p = N - 1 + elastico(p - (N - 1));
    pos = p;
    const agora = performance.now();
    amostras.push([agora, pos]); while (amostras.length > 2 && agora - amostras[0][0] > 90) amostras.shift();
    desenhar();
  });
  const soltar = () => {
    if (y0 == null) return;
    y0 = null; deck.classList.remove("arrastando");
    if (!moveu) return;
    arrastando = false;
    // Velocidade dos últimos ~90 ms, em cartões por segundo.
    const [ta, pa] = amostras[0], [tb, pb] = amostras[amostras.length - 1];
    vel = tb > ta ? ((pb - pa) / (tb - ta)) * 1000 : 0;
    // Projeta onde o gesto pararia e escolhe o cartão: no máximo um por gesto, como num baralho.
    const projetado = pos + vel * 0.12;
    const base = Math.round(pos0);
    alvo = Math.max(0, Math.min(N - 1, Math.max(base - 1, Math.min(base + 1, Math.round(projetado)))));
    animar();
  };
  deck.addEventListener("pointerup", soltar);
  deck.addEventListener("pointercancel", soltar);
  deck.addEventListener("lostpointercapture", soltar);
  // Depois de um arrasto, o clique que o navegador dispara não abre a linha.
  deck.addEventListener("click", (e) => { if (moveu) { e.preventDefault(); e.stopPropagation(); moveu = false; } }, true);
  let rodaTrava = 0;
  deck.addEventListener("wheel", (e) => {
    e.preventDefault();
    const agora = Date.now();
    if (agora - rodaTrava < 420 || Math.abs(e.deltaY) < 10) return;
    rodaTrava = agora; ir(alvo + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  deck.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); ir(alvo + 1); }
    if (e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); ir(alvo - 1); }
  });
  pontos.forEach((b) => b.addEventListener("click", () => ir(+b.dataset.ir)));
  const posicionar = medir;

  // A tela não rola: o carrossel ocupa o espaço entre o título e a barra de abas.
  const fixo = $(".inicio-fixo");
  const ajustarAltura = () => {
    if (!fixo.isConnected) return window.removeEventListener("resize", ajustarAltura);
    const abas = $(".abas-app")?.offsetHeight || 0;
    fixo.style.height = Math.max(360, window.innerHeight - fixo.getBoundingClientRect().top - abas - 8) + "px";
  };
  window.scrollTo(0, 0);
  ajustarAltura();
  window.addEventListener("resize", ajustarAltura);
  posicionar();
  new ResizeObserver(() => posicionar()).observe(deck);
  $$("[data-pers]", deck).forEach((b) => b.addEventListener("click", () => personalizarCartao(grupos.find((g) => g.id === b.dataset.pers))));
  $("#ordenar").addEventListener("click", () => ordenarCartoes(grupos));
}

// Ordem dos cartões do Início: lista com subir e descer, salva no aparelho.
function ordenarCartoes(grupos) {
  let ordem = grupos.map((g) => g.id);
  const fundo = document.createElement("div");
  fundo.className = "folha folha-alta";
  document.body.append(fundo);
  const fechar = () => { fundo.remove(); };
  const pintar = () => {
    fundo.innerHTML = `<div class="folha-caixa fl" role="dialog" aria-label="Ordem dos cartões">
      <div class="fl-alca" aria-hidden="true"></div>
      <header class="fl-cab"><div><h3>Ordem dos cartões</h3><p>O primeiro aparece na frente</p></div>
        <button class="fl-x" data-fechar aria-label="Fechar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      <div class="fl-corpo"><ol class="fl-grupo fl-ordem">${ordem.map((id, k) => { const g = grupos.find((x) => x.id === id); return `<li>
        <span class="fl-num">${k + 1}</span><span class="fl-cor" style="background:${esc(g.cor)}"></span><b>${esc(g.nome)}</b>
        <button class="fl-ic-btn" data-mover="${k}" data-d="-1" aria-label="Subir ${esc(g.nome)}" ${k === 0 ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg></button>
        <button class="fl-ic-btn" data-mover="${k}" data-d="1" aria-label="Descer ${esc(g.nome)}" ${k === ordem.length - 1 ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button></li>`; }).join("")}</ol></div>
      <footer class="fl-pe"><button class="fl-prim" data-salvar>Salvar ordem</button></footer></div>`;
    $("[data-fechar]", fundo).addEventListener("click", fechar);
    $$("[data-mover]", fundo).forEach((b) => b.addEventListener("click", () => {
      const k = +b.dataset.mover, j = k + +b.dataset.d;
      [ordem[k], ordem[j]] = [ordem[j], ordem[k]];
      pintar();
    }));
    $("[data-salvar]", fundo).addEventListener("click", () => {
      localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ordem));
      cartaoAberto = ordem[0];
      fechar(); rotear();
    });
  };
  fundo.onclick = (e) => { if (e.target === fundo) fechar(); };
  pintar();
}

async function personalizarCartao(c) {
  let fundo = c.fundo, foto = c.foto;
  const espera = dialogo(`Personalizar ${c.f.nome}`, `
    <p class="suave" style="margin-top:0">Fica salvo só neste aparelho. As artes vêm do Scryfall: escolha a carta, a edição e a impressão.</p>
    <div class="escolha-arte"><span class="miniatura" data-mini="fundo"></span><div><b>Arte de fundo</b><small data-leg="fundo"></small></div>
      <button type="button" class="sec mini" data-trocar="fundo">Trocar</button></div>
    <div class="escolha-arte"><span class="miniatura redonda" data-mini="foto"></span><div><b>Foto</b><small data-leg="foto"></small></div>
      <button type="button" class="sec mini" data-trocar="foto">Trocar</button></div>
    <div class="rotulo" style="margin:16px 0 8px">Cor de destaque</div>
    <div class="paleta-cores">${PALETA.map(([cor, nm]) => `<label title="${nm}"><input type="radio" name="cor" value="${cor}" ${cor.toLowerCase() === c.cor.toLowerCase() ? "checked" : ""} aria-label="${nm}"><span style="background:${cor}"></span></label>`).join("")}</div>
    <label class="check" style="margin-top:16px"><input type="checkbox" name="padrao"> Voltar ao padrão</label>`);
  const pintar = () => {
    for (const [k, v] of [["fundo", fundo], ["foto", foto]]) {
      $(`dialog [data-mini=${k}]`).style.backgroundImage = arteScryfall(v);
      $(`dialog [data-leg=${k}]`).textContent = legendaDaArte(v);
    }
  };
  pintar();
  $$("dialog [data-trocar]").forEach((b) => b.addEventListener("click", async () => {
    const k = b.dataset.trocar;
    const a = await escolherArte({ titulo: k === "fundo" ? "Arte de fundo" : "Foto do card", atual: k === "fundo" ? fundo : foto });
    if (!a) return;
    if (k === "fundo") fundo = a; else foto = a;
    pintar();
  }));
  const v = await espera;
  if (!v) return;
  const pers = lerCartoes();
  if (v.padrao) delete pers[c.fk];
  else pers[c.fk] = { fundo, foto, cor: v.cor || c.f.cor };
  localStorage.setItem(CHAVE_CARTOES, JSON.stringify(pers));
  rotear();
}

// ---------- Eventos (todos os formatos) ----------
async function telaEventos() {
  const eventos = await D.listar("eventos");
  await carregarJogadores();
  const ord = (l, desc) => l.sort((a, b) => (desc ? -1 : 1) * (a.data || "").localeCompare(b.data || ""));
  const vivos = ord(eventos.filter((e) => e.status === "rodadas" || e.status === "top4"));
  const prox = ord(eventos.filter((e) => e.status === "inscricoes"));
  const fim = ord(eventos.filter((e) => e.status === "encerrado"), true);
  main.innerHTML = `
    <h2>Eventos</h2>
    <p class="suave">Para criar um evento, entre no formato pelo Início.</p>
    ${vivos.length ? `<div class="secao-titulo"><h3><span class="ao-vivo">AO VIVO</span></h3></div>${listaEventos(vivos, true)}` : ""}
    <div class="secao-titulo"><h3>Próximos</h3></div>${listaEventos(prox, true)}
    <div class="secao-titulo"><h3>Encerrados</h3></div>${listaEventos(fim, true)}`;
}

// ---------- Ranking (ligas de todos os formatos) ----------
async function telaRanking() {
  const [ligas, eventos] = await Promise.all([D.listar("ligas"), D.listar("eventos")]);
  if (!ligas.length) {
    main.innerHTML = `<h2 class="tit-tela">Ranking</h2><p class="suave">Nenhuma liga criada ainda. Crie uma pelo formato, no Início.</p>`;
    return;
  }
  const vivo = eventos.find((e) => (e.status === "rodadas" || e.status === "top4") && e.ligaId);
  const ordem = [...ligas].sort((a, b) => (b.ano || 0) - (a.ano || 0) || Object.keys(FORMATOS).indexOf(a.formato) - Object.keys(FORMATOS).indexOf(b.formato));
  const escolhida = (vivo && ligas.find((l) => l.id === vivo.ligaId)) || ordem[0];
  return telaLiga(escolhida.id, ordem);
}

function listaEventos(evs, mostrarFormato = false) {
  if (!evs.length) return `<p class="suave">Nenhum evento ainda.</p>`;
  const st = { inscricoes: "Inscrições", rodadas: "Rodadas", top4: "Top 4", encerrado: "Encerrado" };
  return `<ul class="lista">${evs.map((e) => `<li><a href="#/e/${esc(e.id)}" style="--cor:${FORMATOS[e.formato]?.cor || "var(--borda)"}">
    <strong>${esc(e.nome)}</strong>${e.final ? ` <span class="tag ouro">Final anual</span>` : ""}
    <span class="suave">${mostrarFormato ? esc(FORMATOS[e.formato]?.nome || "") + " · " : ""}${dataBR(e.data)} · ${st[e.status] || ""}
    ${e.campeao ? ` · 🏆 ${esc(nome(e.campeao))}` : ""}</span></a></li>`).join("")}</ul>`;
}

// ---------- Formato ----------
async function telaFormato(fk) {
  const f = FORMATOS[fk];
  if (!f) { main.innerHTML = "<p>Formato não encontrado.</p>"; return; }
  const [ligas, eventos] = await Promise.all([D.listar("ligas", "formato", fk), D.listar("eventos", "formato", fk), carregarJogadores()]);
  const riv = R.calcularRivais(eventos, f.tipo);
  const evOrd = R.ordenarEventos(eventos).reverse();
  const listaRivais = Object.entries(riv.rivais).flatMap(([a, s]) => [...s].map((b) => [a, b]));
  const bans = f.banPorDesempenho ? R.preconsBanidos(eventos, f.banPorDesempenho) : null;
  const decks = R.decksDoFormato(eventos, f.tipo).slice(0, 15);

  topo(f.nome, "#/");
  main.innerHTML = `
    <section class="hero" style="--cor:${f.cor}"><h2>${esc(f.nome)}</h2><p>${esc(f.resumo)}</p>
      <details><summary>Regras do formato</summary><ul>${f.regras.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      <p>${f.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.nome)}</a>`).join(" · ")}</p></details>
    </section>
    <div class="cols">
      <section><div class="titulo-acao"><h3>Ligas (ranking anual)</h3>${adm() ? `<button id="nova-liga">Nova liga</button>` : ""}</div>
        ${ligas.length ? `<ul class="lista">${ligas.sort((a, b) => (b.ano || 0) - (a.ano || 0)).map((l) => `<li><a href="#/l/${esc(l.id)}"><strong>${esc(l.nome)}</strong> <span class="suave">${esc(l.ano || "")}</span></a></li>`).join("")}</ul>`
          : `<p class="suave">Crie uma liga (por exemplo "Commander 500 2027") para somar as edições num ranking anual.</p>`}
      </section>
      <section><div class="titulo-acao"><h3>Eventos</h3>${adm() ? `<button id="novo-evento">Novo evento</button>` : ""}</div>
        ${listaEventos(evOrd)}</section>
    </div>
    <section><h3>Rivalidades ativas</h3>
      ${listaRivais.length ? `<ul class="lista">${listaRivais.map(([a, b]) => `<li>⚔️ ${linkJ(b)} é rival de ${linkJ(a)} <span class="suave">(se ${esc(nome(a))} vencer, ganha +bônus)</span></li>`).join("")}</ul>`
        : `<p class="suave">Ninguém tem rival ainda. Quem perde ${3} vezes seguidas para a mesma pessoa ganha um rival.</p>`}
    </section>
    ${bans ? `<section><h3>Precons: desempenho e banidos</h3>
      <p class="suave">Banido com ${f.banPorDesempenho.jogosMin}+ jogos e ${pct(f.banPorDesempenho.winrateMin)}+ de vitórias.</p>
      ${bans.length ? `<table><thead><tr><th>Deck</th><th>Jogos</th><th>Vitórias</th><th>%</th><th></th></tr></thead><tbody>
        ${bans.map((b) => `<tr class="${b.banido ? "banido" : ""}"><td>${esc(b.deck)}</td><td>${b.jogos}</td><td>${b.vitorias}</td><td>${pct(b.winrate)}</td><td>${b.banido ? "BANIDO" : ""}</td></tr>`).join("")}</tbody></table>`
        : `<p class="suave">Sem partidas registradas.</p>`}</section>` : ""}
    ${decks.length ? `<section><h3>${f.tipo === "multi" ? "Comandantes" : "Decks"} mais jogados</h3>
      <table><thead><tr><th>${f.tipo === "multi" ? "Comandante" : "Deck"}</th><th>Jogadores</th><th>Mesas</th><th>Vitórias</th><th>%</th><th>Títulos</th></tr></thead><tbody>
      ${decks.map((d) => `<tr><td>${esc(d.deck)}</td><td>${d.jogadores}</td><td>${d.jogos}</td><td>${d.V}</td><td>${pct(d.winrate)}</td><td>${d.titulos || ""}</td></tr>`).join("")}</tbody></table></section>` : ""}`;

  $("#nova-liga")?.addEventListener("click", async () => {
    const v = await dialogo("Nova liga", `
      <label>Nome <input name="nome" required placeholder="${esc(f.nome)} ${new Date().getFullYear()}"></label>
      <label>Ano <input name="ano" type="number" value="${new Date().getFullYear()}"></label>
      <label>Como somar os pontos
        <select name="modoPontos"><option value="soma">Soma dos pontos de cada edição + bônus de top 4 e campeão</option>
        <option value="colocacao">Por colocação (campeão 3, top 2, participação 1, estilo Preconauta)</option></select></label>
      <label>Bônus por top 4 <input name="bonusTop4" type="number" value="3"></label>
      <label>Bônus extra para o campeão <input name="bonusCampeao" type="number" value="3"></label>
      <label>Bônus por vencer o rival <input name="bonusRival" type="number" value="1"></label>
      <label>Vagas na final anual <input name="vagasFinal" type="number" value="8"></label>`);
    if (!v) return;
    await acao(async () => {
      const id = await D.criar("ligas", { formato: fk, nome: v.nome, ano: +v.ano, modoPontos: v.modoPontos,
        bonusTop4: +v.bonusTop4, bonusCampeao: +v.bonusCampeao, bonusRival: +v.bonusRival, vagasFinal: +v.vagasFinal });
      location.hash = "#/l/" + id;
    }, "Liga criada");
  });
  $("#novo-evento")?.addEventListener("click", () => novoEvento(fk, ligas));
}

async function novoEvento(fk, ligas, opcoes = {}) {
  const f = FORMATOS[fk];
  const v = await dialogo(opcoes.final ? "Criar final anual" : "Novo evento", `
    <label>Nome <input name="nome" required value="${esc(opcoes.nome || "")}" placeholder="14ª edição"></label>
    <label>Data <input name="data" type="date" required value="${new Date().toISOString().slice(0, 10)}"></label>
    <label>Liga <select name="ligaId"><option value="">Nenhuma (evento avulso)</option>
      ${ligas.map((l) => `<option value="${esc(l.id)}" ${opcoes.ligaId === l.id ? "selected" : ""}>${esc(l.nome)}</option>`).join("")}</select></label>
    <label>Pareamento <select name="pareamento">${Object.entries(PAREAMENTOS).map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join("")}</select></label>
    <label>Rodadas suíças <input name="numRodadas" type="number" min="1" placeholder="automático pelo nº de jogadores"></label>
    <label>Tempo de cada rodada (min) <input name="tempoRodada" type="number" min="5" value="90"></label>
    <label class="check"><input type="checkbox" name="top4" checked> Fazer top 4 para decidir o campeão</label>
    <label>Bônus por vencer o rival <input name="bonusRival" type="number" value="1"></label>`, "Criar");
  if (!v) return;
  await acao(async () => {
    const liga = ligas.find((l) => l.id === v.ligaId);
    const id = await D.criar("eventos", {
      formato: fk, nome: v.nome, data: v.data, ligaId: v.ligaId || null, pareamento: v.pareamento,
      numRodadas: v.numRodadas ? +v.numRodadas : null, tempoRodada: +v.tempoRodada || 90, top4: v.top4, bonusRival: +(v.bonusRival || liga?.bonusRival || 1),
      final: !!opcoes.final, status: "inscricoes", inscritos: opcoes.inscritos || [], rodadas: [], campeao: null
    });
    location.hash = "#/e/" + id;
  }, "Evento criado");
}

// ---------- Evento ----------
async function telaEvento(id) {
  const ev = await D.obter("eventos", id);
  if (!ev) { main.innerHTML = "<p>Evento não encontrado.</p>"; return; }
  const f = FORMATOS[ev.formato];
  const [todos, lista] = await Promise.all([D.listar("eventos", "formato", ev.formato), carregarJogadores()]);
  const liga = ev.ligaId ? await D.obter("ligas", ev.ligaId) : null;
  // Rivais calculados com tudo que aconteceu no formato; a versão salva do evento atual substitui a da lista.
  const outros = todos.filter((e) => e.id !== ev.id);
  const riv = R.calcularRivais([...outros, ev], f.tipo);
  const tab = R.classificacao(ev, f.tipo, riv.bonus, ev.bonusRival ?? 1);
  const col = R.colocacaoFinal(ev, f.tipo, tab);
  const bansPrecon = f.banPorDesempenho ? R.preconsBanidos(outros, f.banPorDesempenho).filter((b) => b.banido).map((b) => b.deck.toLowerCase()) : [];
  const ativos = ev.inscritos.filter((i) => !i.drop).map((i) => i.jogadorId);
  const suicas = ev.rodadas.filter((r) => (r.tipo || "suico") === "suico");
  const totalRodadas = ev.numRodadas || P.rodadasRecomendadas(ativos.length, f.tipo);
  const ultima = ev.rodadas[ev.rodadas.length - 1];
  const ultimaCompleta = !ultima || ultima.mesas.every((m) => m.resultado);
  const st = { inscricoes: "Inscrições abertas", rodadas: `Rodada ${suicas.length} de ${totalRodadas}`, top4: "Top 4", encerrado: "Encerrado" };
  const salvarEv = (okMsg) => acao(() => D.salvar("eventos", ev.id, ev), okMsg).then((ok) => ok && recarregar());

  const rivaisDe = (j) => [...(riv.rivais[j] || [])];
  const pedidos = adm() ? (await D.listar("pedidos", "eventoId", ev.id)).filter((p) => p.tipo === "inscricao") : [];

  // Bloco "ao vivo": rodada atual com cronômetro, a mesa de quem está logado, rival e as outras mesas.
  const u = D.usuarioAtual();
  const euJ = u ? lista.find((j) => j.uid === u.uid) : null;
  const vivo = (ev.status === "rodadas" || ev.status === "top4") && ultima && ultima.inicio;
  const riAtual = ev.rodadas.length - 1;
  const nomeAtual = !ultima ? "" : (ultima.tipo || "suico") === "suico" ? `Rodada ${suicas.length} de ${totalRodadas}` : ultima.tipo === "final" ? "Final" : "Semifinais";
  const minhaMi = vivo && euJ ? ultima.mesas.findIndex((m) => m.jogadores.includes(euJ.id)) : -1;
  const ptsDe = (j) => tab.find((l) => l.jogadorId === j)?.total ?? 0;
  const deckDe = (j) => ev.inscritos.find((i) => i.jogadorId === j)?.deck || "";
  const linhaJ = (j) => `<li><a href="#/j/${esc(j)}" class="lj">${avatar(jogadores[j])}<span><b>${esc(nome(j))}</b>${euJ && j === euJ.id ? ` <span class="suave">Você</span>` : ""}
    <small>${esc(deckDe(j))}</small></span><span class="mono">${ptsDe(j)} ${ptsDe(j) === 1 ? "pt" : "pts"}</span></a></li>`;
  const mesaVez = (m) => m.resultado?.tipo === "bye" ? "Bye" : (f.tipo === "multi" ? "Mesa " : "Partida ");
  const outras = vivo ? ultima.mesas.map((m, mi) => [m, mi]).filter(([, mi]) => mi !== minhaMi) : [];
  const rivaisNaMesa = minhaMi >= 0 ? ultima.mesas[minhaMi].jogadores.filter((j) => rivaisDe(euJ.id).includes(j)) : [];
  // Mesa do botão principal: a do admin, se ele estiver jogando; senão a primeira sem resultado.
  const mesaLancar = !vivo || !adm() ? -1 : minhaMi >= 0 && !ultima.mesas[minhaMi].resultado ? minhaMi : ultima.mesas.findIndex((m) => !m.resultado);
  const statusPill = vivo ? `<span class="selo vivo">AO VIVO</span>` : ev.status === "encerrado" ? `<span class="selo claro">Encerrado</span>`
    : ev.status === "inscricoes" ? `<span class="selo claro">Inscrições abertas</span>` : "";

  main.innerHTML = `
    <section class="ev-cab">
      <div class="ev-pills"><span class="pill-f" style="--cor:${f.cor}"><span class="ponto"></span>${esc(f.nome)}</span>${statusPill}</div>
      <h2 class="ev-tit">${esc(ev.nome)}</h2>
      <p class="ev-meta">${icone("local")} Chapecó, SC · <span class="mono">${dataBR(ev.data)}</span> · ${ativos.length} jogadores${ev.final ? ` · <span class="tag ouro">Final anual</span>` : ""}</p>
      ${ev.campeao ? `<p class="campeao">${icone("trofeu")} Campeão: ${linkJ(ev.campeao)}</p>` : ""}
    </section>
    ${vivo ? `
    <section class="bloco-rodada">
      <div class="br-topo"><b>${nomeAtual}</b>${(ultima.tipo || "suico") === "suico" ? `<span class="tracos" aria-hidden="true">${Array.from({ length: totalRodadas }, (_, k) => `<i class="${k < suicas.length ? "on" : ""}"></i>`).join("")}</span>` : ""}</div>
      <div class="br-tempo">${adm() ? `<button class="sec" data-tempo="-5">−5 min</button>` : ""}<span class="relogio mono" data-crono>--:--</span>${adm() ? `<button class="sec" data-tempo="5">+5 min</button>` : ""}</div>
    </section>
    ${minhaMi >= 0 ? `
    <div class="secao-titulo"><h3>Sua mesa</h3><span class="selo claro">${mesaVez(ultima.mesas[minhaMi])}${minhaMi + 1}</span></div>
    <ul class="lista-j">${ultima.mesas[minhaMi].jogadores.map(linhaJ).join("")}</ul>
    ${rivaisNaMesa.map((r) => `<p class="alerta-rival">${icone("alerta")} <span><b>Rival: ${esc(nome(r))}.</b> Vencer vale +${ev.bonusRival ?? 1} ponto.</span></p>`).join("")}` : ""}
    ${outras.length ? `
    <div class="secao-titulo"><h3>${minhaMi >= 0 ? "Outras mesas" : "Mesas"}</h3><span class="mono suave">${esc(nomeAtual.split(" de ")[0])}</span></div>
    <ul class="lista-mesas">${outras.map(([m, mi]) => `<li><button data-ver-rodadas><b>${m.resultado?.tipo === "bye" ? "Bye" : mesaVez(m) + (mi + 1)}</b>
      <span>${esc(m.jogadores.map(nome).join(", ").replace(/, ([^,]*)$/, " e $1"))}</span>${m.resultado ? `<span class="tag">feita</span>` : ""}${icone("chevron")}</button></li>`).join("")}</ul>` : ""}
    ${mesaLancar >= 0 ? `<div class="acao-fixa"><button class="btn-principal" data-resultado="${riAtual},${mesaLancar}">Lançar resultado da ${f.tipo === "multi" ? "mesa" : "partida"} ${mesaLancar + 1} ${seta}</button></div>` : ""}` : ""}
    ${adm() ? `<div class="barra" id="barra"></div>` : ""}
    <div class="barra"><button class="sec mini" id="comp-texto">Compartilhar no WhatsApp</button>
      ${ev.status === "encerrado" && ev.rodadas.some((r) => r.tipo === "final") ? `<button class="sec mini" id="comp-img">Imagem do pódio</button>` : ""}
      <button class="sec mini" id="baixar-csv">Baixar CSV</button></div>
    ${ev.status === "encerrado" && col.length >= 2 && ev.rodadas.some((r) => r.tipo === "final") ? podio(col) : ""}
    <div class="abas"><button data-aba="inscritos">Inscritos</button><button data-aba="rodadas">Rodadas</button><button data-aba="classificacao">Classificação</button></div>
    <section id="aba-inscritos" class="aba"></section>
    <section id="aba-rodadas" class="aba"></section>
    <section id="aba-classificacao" class="aba"></section>`;

  // Inscritos
  const avisoDeck = (i) => {
    const av = [];
    if (f.limiteValor && i.valor && +i.valor >= f.limiteValor) av.push(`acima de R$ ${f.limiteValor}`);
    if (bansPrecon.includes((i.deck || "").toLowerCase())) av.push("precon banido");
    return av.length ? `<span class="tag erro">${esc(av.join(", "))}</span>` : "";
  };
  $("#aba-inscritos").innerHTML = `
    ${pedidos.length ? `<div class="cartao"><h3>Pedidos de inscrição</h3><ul class="lista">${pedidos.map((p) => `<li style="padding:.4rem 0">
      ${linkJ(p.jogadorId)} com <strong>${esc(p.deck?.nome || "")}</strong> ${p.deck?.link ? `<a href="${esc(p.deck.link)}" target="_blank" rel="noopener">LigaMagic</a>` : ""}
      ${textoValidacao(p.deck?.validacao)}
      <button class="mini" data-aprovar="${esc(p.id)}">Aprovar</button> <button class="sec mini" data-recusar="${esc(p.id)}">Recusar</button></li>`).join("")}</ul></div>` : ""}
    ${adm() && ev.status === "inscricoes" ? `<button id="inscrever">Inscrever jogador</button>` : ""}
    <table><thead><tr><th>Jogador</th><th>${f.tipo === "multi" ? "Comandante / deck" : "Deck"}</th>${f.limiteValor ? "<th>Valor</th>" : ""}<th>Rivais</th>${adm() ? "<th></th>" : ""}</tr></thead><tbody>
    ${ev.inscritos.map((i, k) => `<tr class="${i.drop ? "drop" : ""}"><td>${linkJ(i.jogadorId)}${i.drop ? " <span class='tag'>saiu</span>" : ""}</td>
      <td>${esc(i.deck || "")}${i.link ? ` <a href="${esc(i.link)}" target="_blank" rel="noopener">lista</a>` : ""} ${avisoDeck(i)}
        ${i.validacao ? (i.validacao.ok ? `<span class="tag" title="Validada na Scryfall">✔ Scryfall</span>` : `<span class="tag erro" title="${esc(i.validacao.erros.join(" | "))}">✖ lista com problemas</span>`) : ""}</td>
      ${f.limiteValor ? `<td>${i.valor ? "R$ " + esc(i.valor) : ""}</td>` : ""}
      <td>${rivaisDe(i.jogadorId).map((r) => `⚔️ ${esc(nome(r))}`).join(", ")}</td>
      ${adm() ? `<td class="acoes-linha"><button class="sec mini" data-editar="${k}">Editar</button>
        ${ev.status === "inscricoes" ? `<button class="sec mini" data-remover="${k}">Remover</button>` : `<button class="sec mini" data-drop="${k}">${i.drop ? "Voltar" : "Saiu"}</button>`}</td>` : ""}</tr>`).join("")}
    </tbody></table>
    ${!ev.inscritos.length ? `<p class="suave">Ninguém inscrito ainda.</p>` : ""}`;

  const formInscricao = (i = {}) => `
    ${i.jogadorId ? "" : `<label>Jogador <select name="jogadorId"><option value="">Novo jogador…</option>
      ${lista.filter((j) => !ev.inscritos.some((x) => x.jogadorId === j.id)).map((j) => `<option value="${esc(j.id)}">${esc(j.nome)}${j.apelido ? " (" + esc(j.apelido) + ")" : ""}</option>`).join("")}</select></label>
      <label>Nome do novo jogador <input name="novoNome" placeholder="só se for novo"></label>`}
    <label>${f.tipo === "multi" ? "Comandante / nome do deck" : "Deck"} <input name="deck" value="${esc(i.deck || "")}" placeholder="vazio = usar a lista salva do jogador, se houver"></label>
    ${f.tipo === "multi" ? `<label>Comandante para validar (parceiros com " / ") <input name="comandante" value="${esc(i.comandante || "")}"></label>` : ""}
    ${f.limiteValor ? `<label>Valor da lista sem o comandante (R$, LigaMagic) <input name="valor" type="number" step="0.01" value="${esc(i.valor || "")}"></label>` : ""}
    <label>Link da lista na LigaMagic <input name="link" type="url" value="${esc(i.link || "")}"></label>
    <label>Lista para validar na Scryfall (opcional) <textarea name="lista">${esc(i.lista || "")}</textarea></label>`;
  // Inscrição a partir de uma lista salva no perfil do jogador.
  const deDeckSalvo = (jid) => (jogadores[jid]?.decks || []).find((d) => d.formato === ev.formato);
  const snapshot = (jid, d) => ({ jogadorId: jid, deck: d.comandante && f.tipo === "multi" ? d.comandante : d.nome, comandante: d.comandante || null,
    valor: d.valor || null, link: d.link || null, lista: d.lista || "", validacao: d.validacao || null, drop: false });

  $("#inscrever")?.addEventListener("click", async () => {
    const v = await dialogo("Inscrever jogador", formInscricao(), "Inscrever");
    if (!v) return;
    let jid = v.jogadorId;
    if (!jid) {
      if (!v.novoNome.trim()) return aviso("Escolha um jogador ou digite o nome do novo.", "erro");
      const ok = await acao(async () => { jid = await D.criar("jogadores", { nome: v.novoNome.trim() }); });
      if (!ok) return;
    }
    const salvo = !v.deck && !v.lista && deDeckSalvo(jid);
    if (salvo) ev.inscritos.push(snapshot(jid, salvo));
    else {
      const i = { jogadorId: jid, deck: v.deck, comandante: v.comandante || null, valor: v.valor || null, link: v.link || null, lista: v.lista || "", drop: false };
      i.validacao = await rodarValidacao({ ...i, formato: ev.formato });
      ev.inscritos.push(i);
    }
    salvarEv("Inscrito");
  });
  $$("[data-editar]").forEach((b) => b.addEventListener("click", async () => {
    const i = ev.inscritos[+b.dataset.editar];
    const v = await dialogo("Editar inscrição de " + nome(i.jogadorId), formInscricao(i));
    if (!v) return;
    const mudou = (v.lista || "") !== (i.lista || "") || (v.comandante || null) !== (i.comandante || null);
    Object.assign(i, { deck: v.deck, comandante: v.comandante || null, valor: v.valor || null, link: v.link || null, lista: v.lista || "" });
    if (mudou) i.validacao = await rodarValidacao({ ...i, formato: ev.formato });
    salvarEv("Salvo");
  }));
  $$("[data-aprovar]").forEach((b) => b.addEventListener("click", async () => {
    const p = pedidos.find((x) => x.id === b.dataset.aprovar);
    if (!ev.inscritos.some((i) => i.jogadorId === p.jogadorId)) ev.inscritos.push(snapshot(p.jogadorId, p.deck || {}));
    if (await acao(async () => { await D.salvar("eventos", ev.id, ev); await D.apagar("pedidos", p.id); }, "Inscrição aprovada")) recarregar();
  }));
  $$("[data-recusar]").forEach((b) => b.addEventListener("click", async () => {
    if (await acao(() => D.apagar("pedidos", b.dataset.recusar), "Pedido recusado")) recarregar();
  }));
  $$("[data-remover]").forEach((b) => b.addEventListener("click", () => { ev.inscritos.splice(+b.dataset.remover, 1); salvarEv("Removido"); }));
  $$("[data-drop]").forEach((b) => b.addEventListener("click", () => { const i = ev.inscritos[+b.dataset.drop]; i.drop = !i.drop; salvarEv(); }));

  // Rodadas
  const nomeRodada = (r, k) => r.tipo === "final" ? "Final" : r.tipo === "semi" ? "Semifinais" : `Rodada ${k + 1}`;
  let nSuico = 0;
  $("#aba-rodadas").innerHTML = ev.rodadas.length ? ev.rodadas.map((r, ri) => {
    const titulo = (r.tipo || "suico") === "suico" ? `Rodada ${++nSuico}` : nomeRodada(r, ri);
    const ativa = ri === ev.rodadas.length - 1 && r.inicio && ev.status !== "encerrado" && !r.mesas.every((m) => m.resultado);
    return `<div class="rodada"><div class="titulo-acao"><h3>${titulo}</h3>${ativa ? `<span><span class="cronometro mono" data-crono></span>
      ${adm() ? ` <button class="sec mini" data-tempo="0">Reiniciar</button>` : ""}</span>` : ""}</div><div class="mesas">
      ${r.mesas.map((m, mi) => cartaoMesa(m, ri, mi, f.tipo, riv, ev.id)).join("")}</div></div>`;
  }).reverse().join("") : `<p class="suave">As rodadas aparecem aqui quando o evento começar.</p>`;

  // Cronômetro da rodada atual: conta a partir do pareamento.
  if ($("[data-crono]")) {
    const r = ultima;
    const tick = () => {
      const els = $$("[data-crono]"); if (!els.length) return clearInterval(cronometro);
      const resta = Math.round((r.inicio + (r.duracaoMin || 90) * 60000 - Date.now()) / 1000);
      const a = Math.abs(resta), h = Math.floor(a / 3600), m = Math.floor(a / 60) % 60, x = a % 60;
      const t = `${h ? h + ":" + String(m).padStart(2, "0") : m}:${String(x).padStart(2, "0")}`;
      els.forEach((el) => {
        el.textContent = resta > 0 ? t : (el.classList.contains("relogio") ? "+" + t : "Tempo esgotado (+" + t + ")");
        el.classList.toggle("acabou", resta <= 0);
      });
    };
    clearInterval(cronometro); cronometro = setInterval(tick, 1000); tick();
  }
  $$("[data-tempo]").forEach((b) => b.addEventListener("click", () => {
    const d = +b.dataset.tempo;
    if (d === 0) ultima.inicio = Date.now(); else ultima.duracaoMin = Math.max(1, (ultima.duracaoMin || 90) + d);
    salvarEv();
  }));

  $$("[data-resultado]").forEach((b) => b.addEventListener("click", async () => {
    const [ri, mi] = b.dataset.resultado.split(",").map(Number);
    const m = ev.rodadas[ri].mesas[mi];
    const v = f.tipo === "multi" ? await dialogo("Resultado da mesa " + (mi + 1), `
        <label>Quem venceu? <select name="vencedor"><option value="">Empate (acabou o tempo)</option>
          ${m.jogadores.map((j) => `<option value="${esc(j)}">${esc(nome(j))}</option>`).join("")}</select></label>
        <label>Turno da vitória (opcional, para a conquista "Nem embaralhou") <input name="turno" type="number" min="1" max="30"></label>
        <fieldset><legend>Se empatou: quem morreu antes do fim? (ganha ${PONTOS.morreuNoEmpate} ponto; quem sobreviveu ganha ${PONTOS.empate})</legend>
          ${m.jogadores.map((j) => `<label class="check"><input type="checkbox" name="el_${esc(j)}"> ${esc(nome(j))}</label>`).join("")}</fieldset>`)
      : await dialogo("Resultado", `
        <label>Jogos vencidos por ${esc(nome(m.jogadores[0]))} <input name="a" type="number" min="0" max="3" value="2" required></label>
        <label>Jogos vencidos por ${esc(nome(m.jogadores[1]))} <input name="b" type="number" min="0" max="3" value="0" required></label>
        <label>Turno mais rápido em que alguém venceu um jogo (opcional) <input name="turno" type="number" min="1" max="30"></label>`);
    if (!v) return;
    if (f.tipo === "multi") {
      m.resultado = v.vencedor ? { tipo: "vitoria", vencedor: v.vencedor, turno: v.turno ? +v.turno : null, em: Date.now() }
        : { tipo: "empate", eliminados: m.jogadores.filter((j) => v["el_" + j]), em: Date.now() };
      if (!v.vencedor && m.resultado.eliminados.length === m.jogadores.length) return aviso("Alguém precisa ter sobrevivido.", "erro");
    } else {
      m.resultado = { vitoriasA: +v.a, vitoriasB: +v.b, turno: v.turno ? +v.turno : null, em: Date.now() };
      if (ev.rodadas[ri].tipo && ev.rodadas[ri].tipo !== "suico" && +v.a === +v.b) return aviso("No top 4 precisa ter um vencedor.", "erro");
    }
    // Final decidida: encerra o evento.
    if (ev.rodadas[ri].tipo === "final") {
      ev.campeao = R.vencedorDaMesa(m, f.tipo);
      if (ev.campeao) ev.status = "encerrado";
    }
    salvarEv("Resultado salvo");
  }));
  $$("[data-corrigir]").forEach((b) => b.addEventListener("click", () => {
    const [ri, mi] = b.dataset.corrigir.split(",").map(Number);
    const r = ev.rodadas[ri];
    r.mesas[mi].resultado = null;
    if (r.tipo === "final") { ev.campeao = null; ev.status = "top4"; }
    salvarEv();
  }));

  // Classificação
  $("#aba-classificacao").innerHTML = tab.length ? `
    <table><thead><tr><th>#</th><th>Jogador</th><th>Pontos</th><th title="Bônus por vencer o rival">Rival</th><th title="Penalidades">Pen.</th><th>Total</th><th>V</th><th>E</th><th>D</th><th title="Aproveitamento médio dos adversários">Desempate</th></tr></thead><tbody>
    ${(ev.status === "encerrado" ? col.map((j) => tab.find((t) => t.jogadorId === j)) : tab).filter(Boolean).map((l, i) => `
      <tr class="${i < 4 && (ev.top4 || ev.status === "encerrado") ? "top" : ""}"><td>${i + 1}</td><td>${linkJ(l.jogadorId)}${ev.campeao === l.jogadorId ? " 🏆" : ""}</td><td>${l.pontos}</td><td>${l.bonus ? "+" + l.bonus : ""}</td><td>${l.penal ? "−" + l.penal : ""}</td><td><strong>${l.total}</strong></td>
      <td>${l.V + l.B}</td><td>${l.E}</td><td>${l.D}</td><td>${pct(l.desempateOponentes)}</td></tr>`).join("")}</tbody></table>
    <p class="suave">Vitória ${PONTOS.vitoria} · empate ${PONTOS.empate} (quem morreu antes do fim, ${PONTOS.morreuNoEmpate}) · derrota ${PONTOS.derrota} · bye ${PONTOS.bye}. Vencer seu rival vale +${ev.bonusRival ?? 1}. Desempate: aproveitamento dos adversários, depois vitórias.</p>
    <h3>Penalidades</h3>
    ${(ev.penalidades || []).length ? `<ul>${ev.penalidades.map((p, k) => `<li>${linkJ(p.jogadorId)}: ${esc(p.tipo)}${p.pontos ? ` (−${p.pontos})` : ""}${p.motivo ? ` · ${esc(p.motivo)}` : ""}
      ${adm() ? ` <button class="sec mini" data-tirar-pen="${k}">Remover</button>` : ""}</li>`).join("")}</ul>` : `<p class="suave">Nenhuma.</p>`}
    ${adm() ? `<button class="sec" id="nova-pen">Registrar penalidade</button>` : ""}`
    : `<p class="suave">Sem jogadores.</p>`;
  $("#nova-pen")?.addEventListener("click", async () => {
    const v = await dialogo("Registrar penalidade", `
      <label>Jogador <select name="jogadorId">${ev.inscritos.map((i) => `<option value="${esc(i.jogadorId)}">${esc(nome(i.jogadorId))}</option>`).join("")}</select></label>
      <label>Tipo <select name="tipo"><option value="adv">Advertência (sem perder pontos)</option><option value="jogo">Perda de jogo (−2 pontos)</option>
        <option value="desc">Desclassificação (sai do evento)</option></select></label>
      <label>Pontos a descontar (opcional, muda o padrão) <input name="pontos" type="number" min="0"></label>
      <label>Motivo <input name="motivo" placeholder="ex.: atraso, carta marcada, conduta"></label>`, "Registrar");
    if (!v) return;
    const nomes = { adv: "Advertência", jogo: "Perda de jogo", desc: "Desclassificação" };
    const padrao = { adv: 0, jogo: 2, desc: 0 };
    ev.penalidades = ev.penalidades || [];
    ev.penalidades.push({ jogadorId: v.jogadorId, tipo: nomes[v.tipo], pontos: v.pontos === "" ? padrao[v.tipo] : +v.pontos, motivo: v.motivo || null, rodada: suicas.length });
    if (v.tipo === "desc") { const i = ev.inscritos.find((x) => x.jogadorId === v.jogadorId); if (i) i.drop = true; }
    salvarEv("Penalidade registrada");
  });
  $$("[data-tirar-pen]").forEach((b) => b.addEventListener("click", () => { ev.penalidades.splice(+b.dataset.tirarPen, 1); salvarEv(); }));

  // Compartilhar e exportar
  const ordemFinal = (ev.status === "encerrado" ? col.map((j) => tab.find((t) => t.jogadorId === j)) : tab).filter(Boolean);
  $("#comp-texto").addEventListener("click", () => {
    const url = location.href;
    let txt = `🃏 GATHERING CCÓ · ${f.nome}\n*${ev.nome}* (${dataBR(ev.data)})\n\n`;
    if (ev.status === "encerrado") {
      txt += ordemFinal.slice(0, 4).map((l, i) => `${["🏆", "🥈", "🥉", "🥉"][i]} ${nome(l.jogadorId)}`).join("\n");
    } else if (ultima && !ultimaCompleta) {
      const titulo = ultima.tipo === "final" ? "Final" : ultima.tipo === "semi" ? "Semifinais" : `Rodada ${suicas.length}`;
      txt += `*${titulo}*\n` + ultima.mesas.map((m, k) => `${f.tipo === "multi" ? "Mesa" : "Partida"} ${k + 1}: ${m.jogadores.map(nome).join(f.tipo === "multi" ? ", " : " x ")}`).join("\n");
    } else {
      txt += ordemFinal.slice(0, 8).map((l, i) => `${i + 1}. ${nome(l.jogadorId)} (${l.total})`).join("\n");
    }
    compartilharTexto(txt + "\n\n" + url);
  });
  $("#comp-img")?.addEventListener("click", () => imagemPodio({ titulo: ev.nome, subtitulo: `${f.nome} · ${dataBR(ev.data)}`, nomes: col.slice(0, 4).map(nome), cor: f.cor }));
  $("#baixar-csv").addEventListener("click", () => {
    const linhas = [["Posição", "Jogador", "Deck", "Pontos", "Bônus rival", "Penalidades", "Total", "Vitórias", "Empates", "Derrotas", "Desempate"]];
    ordemFinal.forEach((l, i) => {
      const ins = ev.inscritos.find((x) => x.jogadorId === l.jogadorId) || {};
      linhas.push([i + 1, nome(l.jogadorId), ins.deck || "", l.pontos, l.bonus, l.penal, l.total, l.V + l.B, l.E, l.D, pct(l.desempateOponentes)]);
    });
    linhas.push([]);
    linhas.push(["Rodada", "Mesa", "Jogadores", "Resultado"]);
    let n = 0;
    ev.rodadas.forEach((r) => {
      const t = r.tipo === "final" ? "Final" : r.tipo === "semi" ? "Semifinal" : String(++n);
      r.mesas.forEach((m, k) => {
        const p = R.pontosDaMesa(m, f.tipo);
        linhas.push([t, k + 1, m.jogadores.map(nome).join(" / "), m.resultado ? m.jogadores.map((j) => `${nome(j)} ${p[j]?.r || ""}`).join(", ") : "pendente"]);
      });
    });
    baixar(new Blob([csv(linhas)], { type: "text/csv;charset=utf-8" }), `${ev.nome.replace(/[\\/:*?"<>|]+/g, "_")}.csv`);
  });

  // Abas
  const abrir = (a) => { $$(".aba").forEach((s) => s.hidden = s.id !== "aba-" + a); $$("[data-aba]").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === a)); };
  $$("[data-aba]").forEach((b) => b.addEventListener("click", () => abrir(b.dataset.aba)));
  abrir(ev.status === "inscricoes" ? "inscritos" : ev.status === "encerrado" ? "classificacao" : "rodadas");
  $$("[data-ver-rodadas]").forEach((b) => b.addEventListener("click", () => { abrir("rodadas"); $(".abas").scrollIntoView({ behavior: "smooth" }); }));

  // Barra de ações do admin
  const barra = $("#barra");
  if (barra) {
    const botoes = [];
    const podeParear = ultimaCompleta && ativos.length >= (f.tipo === "multi" ? 3 : 2);
    if (ev.status === "inscricoes") botoes.push(["comecar", "Começar rodada 1", podeParear]);
    if (ev.status === "rodadas") {
      botoes.push(["proxima", `Parear rodada ${suicas.length + 1}`, podeParear]);
      if (ev.top4) botoes.push(["top4", "Ir para o top 4", ultimaCompleta && ativos.length >= 4]);
      else botoes.push(["encerrar", "Encerrar evento", ultimaCompleta]);
    }
    if (ev.status === "top4" && ultima?.tipo === "semi") botoes.push(["final", "Montar a final", ultimaCompleta]);
    if (ev.rodadas.length && ev.status !== "encerrado") botoes.push(["desfazer", "Desfazer última rodada", true, "sec"]);
    if (ev.status === "encerrado") botoes.push(["reabrir", "Reabrir", true, "sec"]);
    botoes.push(["editar-ev", "Configurar", true, "sec"], ["apagar-ev", "Apagar evento", true, "perigo"]);
    barra.innerHTML = botoes.map(([k, t, on, cls]) => `<button data-acao="${k}" class="${cls || ""}" ${on ? "" : "disabled"}>${esc(t)}</button>`).join("")
      + (ev.status === "rodadas" && suicas.length >= totalRodadas ? `<span class="suave">As ${totalRodadas} rodadas previstas acabaram.</span>` : "");

    const pontosAtuais = Object.fromEntries(tab.map((l) => [l.jogadorId, l.total]));
    const historico = suicas.flatMap((r) => r.mesas);
    const parear = () => {
      const mesas = f.tipo === "multi"
        ? P.parearMesas(ativos, pontosAtuais, historico, ev.pareamento)
        : P.parear1v1(ativos, pontosAtuais, historico, ev.pareamento);
      ev.rodadas.push({ tipo: "suico", mesas, inicio: Date.now(), duracaoMin: ev.tempoRodada || 90 });
      ev.status = "rodadas";
      salvarEv("Rodada pareada");
    };
    const acoes = {
      comecar: parear, proxima: parear,
      top4: () => {
        const classificados = tab.map((l) => l.jogadorId).filter((j) => ativos.includes(j));
        ev.rodadas.push({ ...P.montarTop4(classificados, f.tipo), inicio: Date.now(), duracaoMin: ev.tempoRodada || 90 });
        ev.status = "top4";
        salvarEv("Top 4 montado");
      },
      final: () => {
        const vencedores = ultima.mesas.map((m) => R.vencedorDaMesa(m, f.tipo));
        ev.rodadas.push({ tipo: "final", mesas: [{ jogadores: vencedores, resultado: null }], inicio: Date.now(), duracaoMin: ev.tempoRodada || 90 });
        salvarEv("Final montada");
      },
      encerrar: () => { ev.status = "encerrado"; ev.campeao = tab[0]?.jogadorId || null; salvarEv("Evento encerrado"); },
      desfazer: () => {
        if (!confirm("Apagar a última rodada e seus resultados?")) return;
        const r = ev.rodadas.pop();
        if (r.tipo === "final" || r.tipo === "semi") ev.status = ev.rodadas.some((x) => x.tipo === "semi") ? "top4" : "rodadas";
        if (!ev.rodadas.length) ev.status = "inscricoes";
        ev.campeao = null;
        salvarEv("Rodada desfeita");
      },
      reabrir: () => {
        ev.status = ev.rodadas.some((r) => r.tipo && r.tipo !== "suico") ? "top4" : "rodadas";
        if (!ev.top4) ev.campeao = null;
        salvarEv();
      },
      "editar-ev": async () => {
        const ligas = await D.listar("ligas", "formato", ev.formato);
        const v = await dialogo("Configurar evento", `
          <label>Nome <input name="nome" value="${esc(ev.nome)}" required></label>
          <label>Data <input name="data" type="date" value="${esc(ev.data)}"></label>
          <label>Liga <select name="ligaId"><option value="">Nenhuma</option>${ligas.map((l) => `<option value="${esc(l.id)}" ${l.id === ev.ligaId ? "selected" : ""}>${esc(l.nome)}</option>`).join("")}</select></label>
          <label>Pareamento <select name="pareamento">${Object.entries(PAREAMENTOS).map(([k, t]) => `<option value="${k}" ${k === ev.pareamento ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>
          <label>Rodadas suíças <input name="numRodadas" type="number" min="1" value="${esc(ev.numRodadas || "")}" placeholder="automático (${totalRodadas})"></label>
          <label>Tempo de cada rodada (min) <input name="tempoRodada" type="number" min="5" value="${esc(ev.tempoRodada || 90)}"></label>
          <label class="check"><input type="checkbox" name="top4" ${ev.top4 ? "checked" : ""}> Top 4</label>
          <label class="check"><input type="checkbox" name="final" ${ev.final ? "checked" : ""}> É a final anual da liga</label>
          <label>Bônus por vencer o rival <input name="bonusRival" type="number" value="${esc(ev.bonusRival ?? 1)}"></label>`);
        if (!v) return;
        Object.assign(ev, { nome: v.nome, data: v.data, ligaId: v.ligaId || null, pareamento: v.pareamento,
          numRodadas: v.numRodadas ? +v.numRodadas : null, top4: v.top4, final: v.final, bonusRival: +v.bonusRival, tempoRodada: +v.tempoRodada || 90 });
        salvarEv("Salvo");
      },
      "apagar-ev": async () => {
        if (!confirm(`Apagar "${ev.nome}" de vez? Isso não tem volta.`)) return;
        if (await acao(() => D.apagar("eventos", ev.id), "Evento apagado")) location.hash = "#/f/" + ev.formato;
      }
    };
    $$("[data-acao]", barra).forEach((b) => b.addEventListener("click", () => acoes[b.dataset.acao]()));
  }
}

function cartaoMesa(m, ri, mi, tipo, riv, evId) {
  const res = m.resultado;
  if (res && res.tipo === "bye") return `<div class="mesa"><h4>Bye</h4><p>${linkJ(m.jogadores[0])} <span class="suave">+${PONTOS.bye}</span></p></div>`;
  const p = R.pontosDaMesa(m, tipo);
  const bonusAqui = riv.bonus.filter((b) => b.eventoId === evId && b.rodada === ri && b.mesa === mi && m.jogadores.includes(b.jogador) && m.jogadores.includes(b.rival));
  const linhas = m.jogadores.map((j, s) => {
    const r = p[j];
    const placar = tipo === "1v1" && res ? ` ${s === 0 ? res.vitoriasA : res.vitoriasB}` : "";
    return `<li class="${r ? "r" + r.r : ""}"><span class="assento">${tipo === "multi" ? s + 1 : ""}</span>${linkJ(j)}${placar}
      ${r ? `<span class="pts">${r.r === "V" ? "venceu" : r.r === "E" ? "empate" : "derrota"} · ${r.pontos}</span>` : ""}</li>`;
  }).join("");
  return `<div class="mesa ${res ? "feita" : ""}"><h4>${tipo === "multi" ? "Mesa" : "Partida"} ${mi + 1}${tipo === "multi" ? ` <span class="suave">(ordem dos assentos)</span>` : ""}</h4>
    <ol>${linhas}</ol>
    ${bonusAqui.map((b) => `<p class="rival">⚔️ ${esc(nome(b.jogador))} venceu o rival ${esc(nome(b.rival))}!</p>`).join("")}
    ${adm() ? (res ? `<button class="sec mini" data-corrigir="${ri},${mi}">Corrigir</button>` : `<button class="mini" data-resultado="${ri},${mi}">Lançar resultado</button>`) : ""}</div>`;
}

function podio(col) {
  const [a, b, c, d] = col;
  return `<section class="podio">
    <div class="degrau d2"><span>${esc(nome(b))}</span><div>2º</div></div>
    <div class="degrau d1"><span>🏆 ${esc(nome(a))}</span><div>1º</div></div>
    <div class="degrau d3"><span>${esc(nome(c))}${d ? `<br>${esc(nome(d))}` : ""}</span><div>3º/4º</div></div></section>`;
}

// ---------- Liga ----------
async function telaLiga(id, outrasLigas = null) {
  const liga = await D.obter("ligas", id);
  if (!liga) { main.innerHTML = "<p>Liga não encontrada.</p>"; return; }
  if (!outrasLigas) outrasLigas = (await D.listar("ligas")).sort((a, b) => (b.ano || 0) - (a.ano || 0));
  const f = FORMATOS[liga.formato];
  const [eventos] = await Promise.all([D.listar("eventos", "formato", liga.formato), carregarJogadores()]);
  const riv = R.calcularRivais(eventos, f.tipo);
  const rk = R.rankingLiga(liga, eventos, f.tipo, riv);
  const daLiga = R.ordenarEventos(eventos.filter((e) => e.ligaId === liga.id));
  const final = daLiga.find((e) => e.final);
  const vagas = liga.vagasFinal || 8;
  const u = D.usuarioAtual();
  const euId = u ? Object.values(jogadores).find((j) => j.uid === u.uid)?.id : null;
  const atualizado = daLiga.filter((e) => e.status !== "inscricoes").map((e) => e.data).filter(Boolean).sort().pop();
  main.innerHTML = `
    ${outrasLigas && outrasLigas.length > 1 ? `<div class="chips-ligas">${outrasLigas.map((l) => `<a href="#/l/${esc(l.id)}" class="${l.id === liga.id ? "on" : ""}" style="--cor:${FORMATOS[l.formato]?.cor}">${esc(l.nome)}</a>`).join("")}</div>` : ""}
    <section class="ev-cab">
      <div class="ev-pills"><span class="pill-f" style="--cor:${f.cor}"><span class="ponto"></span>${esc(f.nome)}</span><span class="mono suave">${esc(liga.ano || "")}</span></div>
      <h2 class="ev-tit">Classificação da liga</h2>
      <p class="suave">${atualizado ? `Atualizado em <span class="mono">${dataBR(atualizado)}</span>` : "Nenhuma edição jogada ainda"}</p>
      ${final?.campeao ? `<p class="campeao">${icone("trofeu")} Campeão do ano: ${linkJ(final.campeao)}</p>` : ""}
    </section>
    ${rk.length ? `<div class="tabela-rk" role="table" aria-label="Classificação">
      <div class="rk-cab" role="row"><span>Pos.</span><span>Jogador</span><span>Eventos</span><span>Pontos</span></div>
      ${rk.map((l) => `<a role="row" href="#/j/${esc(l.jogadorId)}" class="rk-linha ${l.jogadorId === euId ? "eu" : ""}">
        <span class="mono">${String(l.posicao).padStart(2, "0")}</span>
        <span class="rk-nome">${avatar(jogadores[l.jogadorId])}<b>${esc(nome(l.jogadorId))}</b>${l.jogadorId === euId ? `<span class="suave">Você</span>` : ""}</span>
        <span class="mono">${l.eventos}</span><span class="mono"><b>${l.pontos}</b></span></a>
        ${l.posicao === vagas && rk.length > vagas ? `<div class="rk-corte"><span>Corte da final anual</span></div>` : ""}`).join("")}
    </div>` : `<p class="suave">O ranking aparece depois da primeira edição.</p>`}
    <p class="suave pequeno">${liga.modoPontos === "colocacao" ? "Pontos por colocação: campeão 3, resto do top 2, participação 1." :
      `Soma dos pontos de cada edição, +${liga.bonusTop4 ?? 3} por top 4 e +${liga.bonusCampeao ?? 3} extra para o campeão.`}
      Os ${vagas} primeiros vão para a final anual.</p>
    ${adm() ? `<div class="barra"><button id="nova-edicao">Nova edição</button>${!final ? `<button id="criar-final" ${rk.length < 2 ? "disabled" : ""}>Criar final anual com o top ${vagas}</button>` : ""}<button class="sec" id="editar-liga">Configurar</button></div>` : ""}
    <div class="secao-titulo"><h3>Edições</h3></div>${listaEventos([...daLiga].reverse())}`;
  $("#nova-edicao")?.addEventListener("click", () => novoEvento(liga.formato, [liga], { ligaId: liga.id, nome: `${daLiga.filter((e) => !e.final).length + 1}ª edição` }));
  $("#criar-final")?.addEventListener("click", () => novoEvento(liga.formato, [liga], {
    ligaId: liga.id, final: true, nome: `Final ${liga.nome}`,
    inscritos: rk.slice(0, vagas).map((l) => ({ jogadorId: l.jogadorId, deck: "", drop: false }))
  }));
  $("#editar-liga")?.addEventListener("click", async () => {
    const v = await dialogo("Configurar liga", `
      <label>Nome <input name="nome" value="${esc(liga.nome)}" required></label>
      <label>Ano <input name="ano" type="number" value="${esc(liga.ano)}"></label>
      <label>Como somar <select name="modoPontos"><option value="soma" ${liga.modoPontos !== "colocacao" ? "selected" : ""}>Soma de pontos + bônus</option>
        <option value="colocacao" ${liga.modoPontos === "colocacao" ? "selected" : ""}>Por colocação (3/2/1)</option></select></label>
      <label>Bônus por top 4 <input name="bonusTop4" type="number" value="${esc(liga.bonusTop4 ?? 3)}"></label>
      <label>Bônus extra para o campeão <input name="bonusCampeao" type="number" value="${esc(liga.bonusCampeao ?? 3)}"></label>
      <label>Vagas na final <input name="vagasFinal" type="number" value="${esc(vagas)}"></label>`);
    if (!v) return;
    Object.assign(liga, { nome: v.nome, ano: +v.ano, modoPontos: v.modoPontos, bonusTop4: +v.bonusTop4, bonusCampeao: +v.bonusCampeao, vagasFinal: +v.vagasFinal });
    if (await acao(() => D.salvar("ligas", liga.id, liga), "Salvo")) recarregar();
  });
}

// ---------- Resumo de um jogador (cabeçalho do perfil) ----------
// Números somados de todos os formatos + conquistas, no formato da tela de perfil aprovada.
async function resumoJogador(id) {
  const [eventos, casuais] = await Promise.all([D.listar("eventos"), D.listar("casuais"), carregarJogadores()]);
  const porFormato = {}, ligas = { dinastia: 0, vip: 0 }, tot = { jogos: 0, V: 0, tops: 0, titulos: 0 };
  for (const [fk, f] of Object.entries(FORMATOS)) {
    const evs = eventos.filter((e) => e.formato === fk);
    const s = R.estatisticasJogador(id, evs, f.tipo);
    const riv = R.calcularRivais(evs, f.tipo);
    const lg = R.conquistasDeLiga(id, evs, f.tipo);
    ligas.dinastia += lg.dinastia; ligas.vip += lg.vip;
    porFormato[fk] = { stats: s, vingancas: riv.bonus.filter((b) => b.jogador === id).length,
      carrasco: new Set(riv.criadas.filter((c) => c.rival === id).map((c) => c.de)).size };
    tot.jogos += s.jogos || 0; tot.V += s.V || 0; tot.tops += s.tops || 0; tot.titulos += s.titulos || 0;
  }
  const meusCasuais = casuais.filter((c) => (c.jogadores || []).some((x) => x.jogadorId === id));
  const cq = R.conquistas(porFormato, { casuais: meusCasuais.length, ligas });
  return { porFormato, cq, tot, casuais: meusCasuais };
}
const NIVEL = ["", "Bronze", "Prata", "Ouro"];
function htmlCabecaPerfil(j, r) {
  const t = r.tot;
  return `<section class="perfil-cab">${avatar(j, true)}<div><h2>${esc(j.apelido || j.nome)}</h2>
      <p class="suave">${icone("local")} Chapecó, SC</p></div></section>
    <div class="faixa-stats"><div><b>${t.jogos}</b><small>Jogos</small></div><div><b>${t.jogos ? Math.round(t.V / t.jogos * 100) + "%" : "0%"}</b><small>Vitórias</small></div>
      <div><b>${t.tops}</b><small>Top 4</small></div><div><b>${t.titulos}</b><small>Títulos</small></div></div>`;
}
function htmlConquistas(cq, limite) {
  const feitas = cq.filter((c) => c.ok).sort((a, b) => (b.nivel || 0) - (a.nivel || 0));
  const lista = limite ? feitas.slice(0, limite) : [...feitas, ...cq.filter((c) => !c.ok)];
  return `<div class="secao-titulo"><h3>Conquistas</h3><span class="mono suave">${String(feitas.length).padStart(2, "0")}${limite ? "" : "/" + cq.length}</span></div>
    ${lista.length ? `<ul class="lista-cq">${lista.map((c) => `<li class="${c.ok ? "" : "nao"}" title="${esc(c.desc)}"><span class="medalha n${c.niveis === 1 ? (c.ok ? 3 : 0) : c.nivel || 0}">${icone("medalha")}</span>
      <span><b>${esc(c.nome)}</b><small>${esc(c.desc)}</small>
      ${!limite && c.niveis > 1 && c.proxima ? `<span class="progresso"><span style="width:${Math.min(100, Math.round(c.valor / c.proxima * 100))}%"></span></span>` : ""}</span>
      <span class="suave">${c.ok ? (c.niveis === 1 ? "Feita" : NIVEL[c.nivel]) : c.proxima ? `${c.valor}/${c.proxima}` : ""}</span></li>`).join("")}</ul>`
      : `<p class="suave">As conquistas aparecem conforme os resultados entram.</p>`}`;
}
function htmlListas(decks, botoes) {
  return `<div class="secao-titulo"><h3>Listas salvas</h3><span class="mono suave">${String(decks.length).padStart(2, "0")}</span></div>
  ${decks.length ? `<ul class="lista-decks">${decks.map((d, k) => `<li><span class="ico-deck">${icone("camadas")}</span>
    <span><b>${esc(d.nome)}</b><small>${esc(FORMATOS[d.formato]?.nome || "")}${d.link ? ` · <a href="${esc(d.link)}" target="_blank" rel="noopener">LigaMagic</a>` : ""}</small>
    </span>
    ${d.validacao ? (d.validacao.ok ? `<span class="valida">Válida</span>` : `<span class="valida erro" title="${esc((d.validacao.erros || []).join(" | "))}">Com problemas</span>`) : ""}
    ${botoes ? `<button class="sec mini ed-deck" data-ed="${k}" aria-label="Editar ${esc(d.nome)}">${icone("editar")}</button>` : ""}</li>`).join("")}</ul>`
    : `<p class="suave">Salve suas listas para se inscrever mais rápido. O link da LigaMagic é obrigatório.</p>`}`;
}

// ---------- Jogadores ----------
async function telaJogadores() {
  const lista = await carregarJogadores();
  const vinculos = adm() ? (await D.listar("pedidos", "tipo", "vinculo")) : [];
  main.innerHTML = `
    <div class="titulo-acao"><h2>Jogadores</h2>${adm() ? `<span><button class="sec" id="backup">Backup (JSON)</button> <button id="novo-j">Novo jogador</button></span>` : ""}</div>
    ${vinculos.length ? `<div class="cartao"><h3>Pedidos de vínculo de conta</h3><ul>${vinculos.map((p) => `<li>Conta Google <strong>${esc(p.conta || p.uid)}</strong> diz ser ${linkJ(p.jogadorId)}
      <button class="mini" data-vinc="${esc(p.id)}">Aprovar</button> <button class="sec mini" data-recusa="${esc(p.id)}">Recusar</button></li>`).join("")}</ul></div>` : ""}
    ${lista.length ? `<ul class="lista grade-lista">${lista.map((j) => `<li><a href="#/j/${esc(j.id)}" style="flex-direction:row;gap:.6rem;align-items:center">${avatar(j)}<span><strong>${esc(j.apelido || j.nome)}</strong>${j.apelido ? `<br><span class="suave">${esc(j.nome)}</span>` : ""}</span></a></li>`).join("")}</ul>`
      : `<p class="suave">Nenhum jogador cadastrado.</p>`}`;
  $("#novo-j")?.addEventListener("click", async () => {
    const v = await dialogo("Novo jogador", `<label>Nome <input name="nome" required></label><label>Nome de usuário (aparece nas mesas) <input name="apelido"></label>`);
    if (!v) return;
    if (await acao(() => D.criar("jogadores", { nome: v.nome.trim(), apelido: v.apelido.trim() || null }), "Jogador criado")) recarregar();
  });
  $$("[data-vinc]").forEach((b) => b.addEventListener("click", async () => {
    const p = vinculos.find((x) => x.id === b.dataset.vinc);
    const j = jogadores[p.jogadorId];
    if (j.uid) return aviso("Esse jogador já tem uma conta vinculada.", "erro");
    if (await acao(async () => { await D.salvar("jogadores", j.id, { ...j, uid: p.uid }); await D.apagar("pedidos", p.id); }, "Conta vinculada")) recarregar();
  }));
  $$("[data-recusa]").forEach((b) => b.addEventListener("click", async () => { if (await acao(() => D.apagar("pedidos", b.dataset.recusa))) recarregar(); }));
  $("#backup")?.addEventListener("click", async () => {
    const dados = {};
    for (const c of ["jogadores", "ligas", "eventos", "casuais", "pedidos"]) dados[c] = await D.listar(c);
    baixar(new Blob([JSON.stringify({ geradoEm: new Date().toISOString(), ...dados }, null, 2)], { type: "application/json" }),
      `gathering-cco-backup-${new Date().toISOString().slice(0, 10)}.json`);
  });
}

async function telaJogador(id) {
  const [eventos, casuais] = await Promise.all([D.listar("eventos"), D.listar("casuais"), carregarJogadores()]);
  const j = jogadores[id];
  if (!j) { main.innerHTML = "<p>Jogador não encontrado.</p>"; return; }
  const porFormato = {};
  const ligasAcum = { dinastia: 0, vip: 0 };
  const blocos = Object.entries(FORMATOS).map(([fk, f]) => {
    const evs = eventos.filter((e) => e.formato === fk);
    const s = R.estatisticasJogador(id, evs, f.tipo);
    const riv = R.calcularRivais(evs, f.tipo);
    const lg = R.conquistasDeLiga(id, evs, f.tipo);
    ligasAcum.dinastia += lg.dinastia; ligasAcum.vip += lg.vip;
    porFormato[fk] = { stats: s, vingancas: riv.bonus.filter((b) => b.jogador === id).length,
      carrasco: new Set(riv.criadas.filter((c) => c.rival === id).map((c) => c.de)).size };
    if (!s.eventos) return "";
    const meus = [...(riv.rivais[id] || [])];
    const deQuem = Object.entries(riv.rivais).filter(([, set]) => set.has(id)).map(([a]) => a);
    const contra = Object.entries(s.contra).sort((a, b) => b[1].mesas - a[1].mesas);
    const decks = Object.entries(s.decks).sort((a, b) => b[1].jogos - a[1].jogos);
    return `<section class="cartao" style="--cor:${f.cor}"><h3>${esc(f.nome)}</h3>
      <p><strong>${s.eventos}</strong> eventos · <strong>${s.titulos}</strong> títulos · ${s.tops} top 4 · ${s.V}V ${s.E}E ${s.D}D · ${s.jogos ? pct(s.V / s.jogos) : "0%"} de vitórias</p>
      ${meus.length ? `<p class="rival">⚔️ Rivais: ${meus.map(linkJ).join(", ")} (vencer vale bônus)</p>` : ""}
      ${deQuem.length ? `<p>É o rival de: ${deQuem.map(linkJ).join(", ")}</p>` : ""}
      ${decks.length ? `<details><summary>${f.tipo === "multi" ? "Comandantes" : "Decks"} que jogou</summary><table><thead><tr><th>${f.tipo === "multi" ? "Comandante" : "Deck"}</th><th>Eventos</th><th>Mesas</th><th>Vitórias</th><th>%</th></tr></thead><tbody>
        ${decks.map(([n, d]) => `<tr><td>${esc(n)}</td><td>${d.eventos}</td><td>${d.jogos}</td><td>${d.V}</td><td>${d.jogos ? pct(d.V / d.jogos) : ""}</td></tr>`).join("")}</tbody></table></details>` : ""}
      ${contra.length ? `<details><summary>Contra cada adversário</summary><table><thead><tr><th>Adversário</th><th>Mesas juntos</th><th>Venceu</th><th>Perdeu para ele</th></tr></thead><tbody>
        ${contra.map(([o, c]) => `<tr><td>${linkJ(o)}</td><td>${c.mesas}</td><td>${c.venci}</td><td>${c.perdi}</td></tr>`).join("")}</tbody></table></details>` : ""}
    </section>`;
  }).join("");
  const r = await resumoJogador(id);
  const meusCasuais = r.casuais;
  const vitCasuais = meusCasuais.filter((c) => c.vencedor != null && c.jogadores[c.vencedor]?.jogadorId === id).length;
  topo(j.apelido || j.nome, "#/jogadores");
  main.innerHTML = `
    ${htmlCabecaPerfil(j, r)}
    ${adm() ? `<div class="barra"><button class="sec mini" id="editar-j">Editar jogador</button></div>` : ""}
    ${htmlConquistas(r.cq)}
    ${(j.decks || []).length ? htmlListas(j.decks, false) : ""}
    <div class="secao-titulo"><h3>Por formato</h3></div>
    ${blocos || `<p class="suave">Ainda não jogou nenhum evento.</p>`}
    ${meusCasuais.length ? `<section class="cartao"><h3>Partidas casuais</h3><p>${meusCasuais.length} partidas · ${vitCasuais} vitórias <span class="suave">(não contam para o competitivo)</span></p></section>` : ""}`;
  $("#editar-j")?.addEventListener("click", async () => {
    const v = await dialogo("Editar jogador", `<label>Nome <input name="nome" value="${esc(j.nome)}" required></label><label>Nome de usuário <input name="apelido" value="${esc(j.apelido || "")}"></label>
      ${j.uid ? `<label class="check"><input type="checkbox" name="desvincular"> Desvincular a conta Google</label>` : ""}`);
    if (!v) return;
    const novo = { ...j, nome: v.nome.trim(), apelido: v.apelido.trim() || null };
    if (v.desvincular) novo.uid = null;
    if (await acao(() => D.salvar("jogadores", id, novo), "Salvo")) recarregar();
  });
}

// ---------- Regras gerais ----------
async function telaRegras() {
  main.innerHTML = `
    <img class="regras-logo" src="img/logo-patch.svg" alt="GATHERING CCÓ" width="160" height="160">
    <h2>Como funciona</h2>
    <section class="cartao"><h3>Pontuação</h3><ul>
      <li>Vitória: <strong>${PONTOS.vitoria}</strong> pontos.</li>
      <li>Empate: <strong>${PONTOS.empate}</strong> pontos para quem sobreviveu até o fim; quem morreu antes ganha <strong>${PONTOS.morreuNoEmpate}</strong>.</li>
      <li>Derrota: <strong>${PONTOS.derrota}</strong> ponto (participar sempre vale).</li>
      <li>Bye (1x1 com número ímpar): <strong>${PONTOS.bye}</strong> pontos.</li></ul></section>
    <section class="cartao"><h3>Rival</h3><ul>
      <li>Se você perde <strong>3 vezes seguidas</strong> para a mesma pessoa no mesmo formato, ela vira sua rival.</li>
      <li>"Perder para alguém" é ela vencer uma mesa em que você estava. Se um terceiro vence, não conta nem zera.</li>
      <li>Empatar numa mesa com ela zera a sequência.</li>
      <li>Quando você vence uma mesa em que sua rival está, ganha o bônus (padrão +1) e a rivalidade acaba.</li></ul></section>
    <section class="cartao"><h3>Pareamento</h3><ul>
      <li><strong>Suíço</strong>: quem tem pontos parecidos joga junto, evitando repetir adversários. Rodada 1 é sorteada.</li>
      <li><strong>Power pods</strong>: mesas montadas direto pela classificação (1º a 4º na mesa 1, e assim por diante).</li>
      <li><strong>Aleatório</strong>: sorteio a cada rodada.</li>
      <li>Commander: mesas de 4; quando o número não fecha, mesas de 3 (ou uma de 5 com 5 jogadores). A ordem dos assentos é sorteada.</li>
      <li>1x1: melhor de 3; com número ímpar, o pior colocado que ainda não teve bye ganha o bye.</li></ul></section>
    <section class="cartao"><h3>Top 4 e campeão</h3><ul>
      <li>Commander: os 4 primeiros jogam uma mesa final; quem vencer é o campeão.</li>
      <li>1x1: semifinais 1º x 4º e 2º x 3º, depois a final.</li>
      <li>Desempate da classificação: aproveitamento médio dos adversários (piso de 33%), depois número de vitórias.</li></ul></section>
    <section class="cartao"><h3>Tempo, penalidades e listas</h3><ul>
      <li>Ao parear, a rodada começa a contar o tempo (padrão 1h30, ajustável por evento e com ±5 min durante a rodada).</li>
      <li>Penalidades: advertência (sem perder pontos), perda de jogo (−2 pontos) e desclassificação (sai do evento).</li>
      <li>Listas são validadas na Scryfall: legalidade no formato, número de cartas, cópias, comandante e identidade de cor. O valor em reais segue a LigaMagic.</li>
      <li>Partidas na mesa casual não contam para ranking, rivais nem conquistas de evento.</li></ul></section>
    <section class="cartao"><h3>Liga e final anual</h3><ul>
      <li>Uma liga (ex.: "Commander 500 2027") junta várias edições (ex.: "14ª edição").</li>
      <li>Cada edição soma pontos no ranking anual. Os primeiros vão para a final anual.</li></ul></section>`;
}

// ---------- Cabeçalho e início ----------
function montarLogin() {
  const box = $("#auth");
  D.aoMudarLogin(async (s) => {
    if (s.usuario) {
      const lista = await carregarJogadores().catch(() => []);
      const eu = lista.find((j) => j.uid === s.usuario.uid);
      const foto = eu?.foto || s.usuario.photoURL;
      const ini = (eu?.apelido || eu?.nome || s.usuario.displayName || "?")[0].toUpperCase();
      box.innerHTML = `<a href="#/eu" class="foto-topo" aria-label="Seu perfil">${foto ? `<img src="${esc(foto)}" alt="">` : esc(ini)}</a>`;
    } else box.innerHTML = `<button class="mini" id="entrar">Entrar</button>`;
    $("#entrar")?.addEventListener("click", () => D.entrar().catch((e) => aviso(e.message, "erro")));
    rotear();
  });
}

window.addEventListener("hashchange", rotear);
D.iniciar().then(() => {
  if (D.modoDemo) $("#demo").hidden = false;
  montarLogin();
}).catch((e) => { main.innerHTML = `<p class="erro">Falha ao iniciar: ${esc(e.message || e)}</p>`; });
