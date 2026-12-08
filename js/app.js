// GATHERING CCÓ: roteador e telas.
import * as D from "./dados.js";
import { FORMATOS, PAREAMENTOS, PONTOS } from "./formatos.js";
import * as R from "./regras.js";
import * as P from "./pareamento.js";
import { esc, $, $$, dataBR, pct, acao, dialogo, aviso } from "./ui.js";

const main = $("#conteudo");
let jogadores = {}; // id -> jogador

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
  [/^#\/jogadores$/, telaJogadores],
  [/^#\/j\/([\w-]+)$/, telaJogador],
  [/^#\/regras$/, telaRegras]
];
async function rotear() {
  const h = location.hash || "#/";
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

// ---------- Início ----------
async function telaInicio() {
  const eventos = await D.listar("eventos");
  await carregarJogadores();
  const proximos = eventos.filter((e) => e.status !== "encerrado").sort((a, b) => (a.data || "").localeCompare(b.data || ""));
  const recentes = eventos.filter((e) => e.status === "encerrado").sort((a, b) => (b.data || "").localeCompare(a.data || "")).slice(0, 5);
  main.innerHTML = `
    <section class="hero"><h2>Torneios de Magic da turma</h2>
      <p class="suave">Escolha o formato para ver eventos, classificação, ranking anual e rivais.</p></section>
    <div class="grade">
      ${Object.entries(FORMATOS).map(([k, f]) => `
        <a class="cartao formato" href="#/f/${k}" style="--cor:${f.cor}">
          <h3>${esc(f.nome)}</h3><p>${esc(f.resumo)}</p>
          <span class="tag">${f.tipo === "multi" ? "Multiplayer" : "1x1"} · ${eventos.filter((e) => e.formato === k).length} eventos</span>
        </a>`).join("")}
    </div>
    ${proximos.length ? `<h3>Em andamento e próximos</h3>${listaEventos(proximos, true)}` : ""}
    ${recentes.length ? `<h3>Últimos campeões</h3>${listaEventos(recentes, true)}` : ""}`;
}

function listaEventos(evs, mostrarFormato = false) {
  if (!evs.length) return `<p class="suave">Nenhum evento ainda.</p>`;
  const st = { inscricoes: "Inscrições", rodadas: "Rodadas", top4: "Top 4", encerrado: "Encerrado" };
  return `<ul class="lista">${evs.map((e) => `<li><a href="#/e/${esc(e.id)}">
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

  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › ${esc(f.nome)}</nav>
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
        : `<p class="suave">Sem partidas registradas.</p>`}</section>` : ""}`;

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
    <label class="check"><input type="checkbox" name="top4" checked> Fazer top 4 para decidir o campeão</label>
    <label>Bônus por vencer o rival <input name="bonusRival" type="number" value="1"></label>`, "Criar");
  if (!v) return;
  await acao(async () => {
    const liga = ligas.find((l) => l.id === v.ligaId);
    const id = await D.criar("eventos", {
      formato: fk, nome: v.nome, data: v.data, ligaId: v.ligaId || null, pareamento: v.pareamento,
      numRodadas: v.numRodadas ? +v.numRodadas : null, top4: v.top4, bonusRival: +(v.bonusRival || liga?.bonusRival || 1),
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

  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › <a href="#/f/${esc(ev.formato)}">${esc(f.nome)}</a>${liga ? ` › <a href="#/l/${esc(liga.id)}">${esc(liga.nome)}</a>` : ""} › ${esc(ev.nome)}</nav>
    <section class="hero" style="--cor:${f.cor}">
      <h2>${esc(ev.nome)} ${ev.final ? `<span class="tag ouro">Final anual</span>` : ""}</h2>
      <p>${dataBR(ev.data)} · ${esc(st[ev.status])} · ${ativos.length} jogadores · ${esc(PAREAMENTOS[ev.pareamento]?.split(" (")[0] || "")}</p>
      ${ev.campeao ? `<p class="campeao">🏆 Campeão: ${linkJ(ev.campeao)}</p>` : ""}
      ${adm() ? `<div class="barra" id="barra"></div>` : ""}
    </section>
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
    ${adm() && ev.status === "inscricoes" ? `<button id="inscrever">Inscrever jogador</button>` : ""}
    <table><thead><tr><th>Jogador</th><th>${f.tipo === "multi" ? "Comandante / deck" : "Deck"}</th>${f.limiteValor ? "<th>Valor</th>" : ""}<th>Rivais</th>${adm() ? "<th></th>" : ""}</tr></thead><tbody>
    ${ev.inscritos.map((i, k) => `<tr class="${i.drop ? "drop" : ""}"><td>${linkJ(i.jogadorId)}${i.drop ? " <span class='tag'>saiu</span>" : ""}</td>
      <td>${esc(i.deck || "")}${i.link ? ` <a href="${esc(i.link)}" target="_blank" rel="noopener">lista</a>` : ""} ${avisoDeck(i)}</td>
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
    <label>${f.tipo === "multi" ? "Comandante / nome do deck" : "Deck"} <input name="deck" value="${esc(i.deck || "")}"></label>
    ${f.limiteValor ? `<label>Valor da lista sem o comandante (R$, LigaMagic) <input name="valor" type="number" step="0.01" value="${esc(i.valor || "")}"></label>` : ""}
    <label>Link da lista (LigaMagic, Moxfield…) <input name="link" type="url" value="${esc(i.link || "")}"></label>`;

  $("#inscrever")?.addEventListener("click", async () => {
    const v = await dialogo("Inscrever jogador", formInscricao(), "Inscrever");
    if (!v) return;
    let jid = v.jogadorId;
    if (!jid) {
      if (!v.novoNome.trim()) return aviso("Escolha um jogador ou digite o nome do novo.", "erro");
      const ok = await acao(async () => { jid = await D.criar("jogadores", { nome: v.novoNome.trim() }); });
      if (!ok) return;
    }
    ev.inscritos.push({ jogadorId: jid, deck: v.deck, valor: v.valor || null, link: v.link || null, drop: false });
    salvarEv("Inscrito");
  });
  $$("[data-editar]").forEach((b) => b.addEventListener("click", async () => {
    const i = ev.inscritos[+b.dataset.editar];
    const v = await dialogo("Editar inscrição de " + nome(i.jogadorId), formInscricao(i));
    if (!v) return;
    Object.assign(i, { deck: v.deck, valor: v.valor || null, link: v.link || null });
    salvarEv("Salvo");
  }));
  $$("[data-remover]").forEach((b) => b.addEventListener("click", () => { ev.inscritos.splice(+b.dataset.remover, 1); salvarEv("Removido"); }));
  $$("[data-drop]").forEach((b) => b.addEventListener("click", () => { const i = ev.inscritos[+b.dataset.drop]; i.drop = !i.drop; salvarEv(); }));

  // Rodadas
  const nomeRodada = (r, k) => r.tipo === "final" ? "Final" : r.tipo === "semi" ? "Semifinais" : `Rodada ${k + 1}`;
  let nSuico = 0;
  $("#aba-rodadas").innerHTML = ev.rodadas.length ? ev.rodadas.map((r, ri) => {
    const titulo = (r.tipo || "suico") === "suico" ? `Rodada ${++nSuico}` : nomeRodada(r, ri);
    return `<div class="rodada"><h3>${titulo}</h3><div class="mesas">
      ${r.mesas.map((m, mi) => cartaoMesa(m, ri, mi, f.tipo, riv, ev.id)).join("")}</div></div>`;
  }).reverse().join("") : `<p class="suave">As rodadas aparecem aqui quando o evento começar.</p>`;

  $$("[data-resultado]").forEach((b) => b.addEventListener("click", async () => {
    const [ri, mi] = b.dataset.resultado.split(",").map(Number);
    const m = ev.rodadas[ri].mesas[mi];
    const v = f.tipo === "multi" ? await dialogo("Resultado da mesa " + (mi + 1), `
        <label>Quem venceu? <select name="vencedor"><option value="">Empate (acabou o tempo)</option>
          ${m.jogadores.map((j) => `<option value="${esc(j)}">${esc(nome(j))}</option>`).join("")}</select></label>
        <fieldset><legend>Se empatou: quem morreu antes do fim? (ganha ${PONTOS.morreuNoEmpate} ponto; quem sobreviveu ganha ${PONTOS.empate})</legend>
          ${m.jogadores.map((j) => `<label class="check"><input type="checkbox" name="el_${esc(j)}"> ${esc(nome(j))}</label>`).join("")}</fieldset>`)
      : await dialogo("Resultado", `
        <label>Jogos vencidos por ${esc(nome(m.jogadores[0]))} <input name="a" type="number" min="0" max="3" value="2" required></label>
        <label>Jogos vencidos por ${esc(nome(m.jogadores[1]))} <input name="b" type="number" min="0" max="3" value="0" required></label>`);
    if (!v) return;
    if (f.tipo === "multi") {
      m.resultado = v.vencedor ? { tipo: "vitoria", vencedor: v.vencedor }
        : { tipo: "empate", eliminados: m.jogadores.filter((j) => v["el_" + j]) };
      if (!v.vencedor && m.resultado.eliminados.length === m.jogadores.length) return aviso("Alguém precisa ter sobrevivido.", "erro");
    } else {
      m.resultado = { vitoriasA: +v.a, vitoriasB: +v.b };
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
    <table><thead><tr><th>#</th><th>Jogador</th><th>Pontos</th><th title="Bônus por vencer o rival">Rival</th><th>Total</th><th>V</th><th>E</th><th>D</th><th title="Aproveitamento médio dos adversários">Desempate</th></tr></thead><tbody>
    ${(ev.status === "encerrado" ? col.map((j) => tab.find((t) => t.jogadorId === j)) : tab).filter(Boolean).map((l, i) => `
      <tr class="${i < 4 && (ev.top4 || ev.status === "encerrado") ? "top" : ""}"><td>${i + 1}</td><td>${linkJ(l.jogadorId)}${ev.campeao === l.jogadorId ? " 🏆" : ""}</td><td>${l.pontos}</td><td>${l.bonus ? "+" + l.bonus : ""}</td><td><strong>${l.total}</strong></td>
      <td>${l.V + l.B}</td><td>${l.E}</td><td>${l.D}</td><td>${pct(l.desempateOponentes)}</td></tr>`).join("")}</tbody></table>
    <p class="suave">Vitória ${PONTOS.vitoria} · empate ${PONTOS.empate} (quem morreu antes do fim, ${PONTOS.morreuNoEmpate}) · derrota ${PONTOS.derrota} · bye ${PONTOS.bye}. Vencer seu rival vale +${ev.bonusRival ?? 1}. Desempate: aproveitamento dos adversários, depois vitórias.</p>`
    : `<p class="suave">Sem jogadores.</p>`;

  // Abas
  const abrir = (a) => { $$(".aba").forEach((s) => s.hidden = s.id !== "aba-" + a); $$("[data-aba]").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === a)); };
  $$("[data-aba]").forEach((b) => b.addEventListener("click", () => abrir(b.dataset.aba)));
  abrir(ev.status === "inscricoes" ? "inscritos" : ev.status === "encerrado" ? "classificacao" : "rodadas");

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
      ev.rodadas.push({ tipo: "suico", mesas });
      ev.status = "rodadas";
      salvarEv("Rodada pareada");
    };
    const acoes = {
      comecar: parear, proxima: parear,
      top4: () => {
        const classificados = tab.map((l) => l.jogadorId).filter((j) => ativos.includes(j));
        ev.rodadas.push(P.montarTop4(classificados, f.tipo));
        ev.status = "top4";
        salvarEv("Top 4 montado");
      },
      final: () => {
        const vencedores = ultima.mesas.map((m) => R.vencedorDaMesa(m, f.tipo));
        ev.rodadas.push({ tipo: "final", mesas: [{ jogadores: vencedores, resultado: null }] });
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
          <label class="check"><input type="checkbox" name="top4" ${ev.top4 ? "checked" : ""}> Top 4</label>
          <label class="check"><input type="checkbox" name="final" ${ev.final ? "checked" : ""}> É a final anual da liga</label>
          <label>Bônus por vencer o rival <input name="bonusRival" type="number" value="${esc(ev.bonusRival ?? 1)}"></label>`);
        if (!v) return;
        Object.assign(ev, { nome: v.nome, data: v.data, ligaId: v.ligaId || null, pareamento: v.pareamento,
          numRodadas: v.numRodadas ? +v.numRodadas : null, top4: v.top4, final: v.final, bonusRival: +v.bonusRival });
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
async function telaLiga(id) {
  const liga = await D.obter("ligas", id);
  if (!liga) { main.innerHTML = "<p>Liga não encontrada.</p>"; return; }
  const f = FORMATOS[liga.formato];
  const [eventos] = await Promise.all([D.listar("eventos", "formato", liga.formato), carregarJogadores()]);
  const riv = R.calcularRivais(eventos, f.tipo);
  const rk = R.rankingLiga(liga, eventos, f.tipo, riv);
  const daLiga = R.ordenarEventos(eventos.filter((e) => e.ligaId === liga.id));
  const final = daLiga.find((e) => e.final);
  const vagas = liga.vagasFinal || 8;
  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › <a href="#/f/${esc(liga.formato)}">${esc(f.nome)}</a> › ${esc(liga.nome)}</nav>
    <section class="hero" style="--cor:${f.cor}"><h2>${esc(liga.nome)}</h2>
      <p>${liga.modoPontos === "colocacao" ? "Pontos por colocação: campeão 3, resto do top 2, participação 1." :
        `Soma dos pontos de cada edição, +${liga.bonusTop4 ?? 3} por top 4 e +${liga.bonusCampeao ?? 3} extra para o campeão.`}
        Os ${vagas} primeiros vão para a final anual.</p>
      ${final?.campeao ? `<p class="campeao">👑 Campeão do ano: ${linkJ(final.campeao)}</p>` : ""}
      ${adm() ? `<div class="barra"><button id="nova-edicao">Nova edição</button>${!final ? `<button id="criar-final" ${rk.length < 2 ? "disabled" : ""}>Criar final anual com o top ${vagas}</button>` : ""}<button class="sec" id="editar-liga">Configurar</button></div>` : ""}
    </section>
    <div class="cols">
      <section><h3>Ranking anual</h3>
        ${rk.length ? `<table><thead><tr><th>#</th><th>Jogador</th><th>Pontos</th><th>Edições</th><th>Top 4</th><th>Títulos</th></tr></thead><tbody>
          ${rk.map((l) => `<tr class="${l.posicao <= vagas ? "classificado" : ""}"><td>${l.posicao}</td><td>${linkJ(l.jogadorId)}</td><td><strong>${l.pontos}</strong></td><td>${l.eventos}</td><td>${l.tops}</td><td>${l.titulos}</td></tr>
            ${l.posicao === vagas && rk.length > vagas ? `<tr class="corte"><td colspan="6">linha de corte da final</td></tr>` : ""}`).join("")}</tbody></table>`
          : `<p class="suave">O ranking aparece depois da primeira edição.</p>`}</section>
      <section><h3>Edições</h3>${listaEventos([...daLiga].reverse())}</section>
    </div>`;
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

// ---------- Jogadores ----------
async function telaJogadores() {
  const lista = await carregarJogadores();
  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › Jogadores</nav>
    <div class="titulo-acao"><h2>Jogadores</h2>${adm() ? `<button id="novo-j">Novo jogador</button>` : ""}</div>
    ${lista.length ? `<ul class="lista grade-lista">${lista.map((j) => `<li><a href="#/j/${esc(j.id)}"><strong>${esc(j.nome)}</strong>${j.apelido ? ` <span class="suave">${esc(j.apelido)}</span>` : ""}</a></li>`).join("")}</ul>`
      : `<p class="suave">Nenhum jogador cadastrado.</p>`}`;
  $("#novo-j")?.addEventListener("click", async () => {
    const v = await dialogo("Novo jogador", `<label>Nome <input name="nome" required></label><label>Apelido (aparece nas mesas) <input name="apelido"></label>`);
    if (!v) return;
    if (await acao(() => D.criar("jogadores", { nome: v.nome.trim(), apelido: v.apelido.trim() || null }), "Jogador criado")) recarregar();
  });
}

async function telaJogador(id) {
  const [eventos] = await Promise.all([D.listar("eventos"), carregarJogadores()]);
  const j = jogadores[id];
  if (!j) { main.innerHTML = "<p>Jogador não encontrado.</p>"; return; }
  const blocos = Object.entries(FORMATOS).map(([fk, f]) => {
    const evs = eventos.filter((e) => e.formato === fk);
    const s = R.estatisticasJogador(id, evs, f.tipo);
    if (!s.eventos) return "";
    const riv = R.calcularRivais(evs, f.tipo);
    const meus = [...(riv.rivais[id] || [])];
    const deQuem = Object.entries(riv.rivais).filter(([, set]) => set.has(id)).map(([a]) => a);
    const contra = Object.entries(s.contra).sort((a, b) => b[1].mesas - a[1].mesas);
    return `<section class="cartao" style="--cor:${f.cor}"><h3>${esc(f.nome)}</h3>
      <p><strong>${s.eventos}</strong> eventos · <strong>${s.titulos}</strong> títulos · ${s.V}V ${s.E}E ${s.D}D · ${s.jogos ? pct(s.V / s.jogos) : "0%"} de vitórias</p>
      ${meus.length ? `<p class="rival">⚔️ Seus rivais: ${meus.map(linkJ).join(", ")} (vencer vale bônus)</p>` : ""}
      ${deQuem.length ? `<p>Você é o rival de: ${deQuem.map(linkJ).join(", ")}</p>` : ""}
      ${contra.length ? `<details><summary>Contra cada adversário</summary><table><thead><tr><th>Adversário</th><th>Mesas juntos</th><th>Você venceu</th><th>Ele venceu</th></tr></thead><tbody>
        ${contra.map(([o, c]) => `<tr><td>${linkJ(o)}</td><td>${c.mesas}</td><td>${c.venci}</td><td>${c.perdi}</td></tr>`).join("")}</tbody></table></details>` : ""}
    </section>`;
  }).join("");
  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › <a href="#/jogadores">Jogadores</a> › ${esc(j.nome)}</nav>
    <div class="titulo-acao"><h2>${esc(j.nome)}${j.apelido ? ` <span class="suave">"${esc(j.apelido)}"</span>` : ""}</h2>
      ${adm() ? `<span><button class="sec" id="editar-j">Editar</button></span>` : ""}</div>
    ${blocos || `<p class="suave">Ainda não jogou nenhum evento.</p>`}`;
  $("#editar-j")?.addEventListener("click", async () => {
    const v = await dialogo("Editar jogador", `<label>Nome <input name="nome" value="${esc(j.nome)}" required></label><label>Apelido <input name="apelido" value="${esc(j.apelido || "")}"></label>`);
    if (!v) return;
    if (await acao(() => D.salvar("jogadores", id, { ...j, nome: v.nome.trim(), apelido: v.apelido.trim() || null }), "Salvo")) recarregar();
  });
}

// ---------- Regras gerais ----------
async function telaRegras() {
  main.innerHTML = `
    <nav class="migalha"><a href="#/">Início</a> › Regras</nav>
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
    <section class="cartao"><h3>Liga e final anual</h3><ul>
      <li>Uma liga (ex.: "Commander 500 2027") junta várias edições (ex.: "14ª edição").</li>
      <li>Cada edição soma pontos no ranking anual. Os primeiros vão para a final anual.</li></ul></section>`;
}

// ---------- Cabeçalho e início ----------
function montarLogin() {
  const box = $("#auth");
  D.aoMudarLogin((s) => {
    if (D.modoDemo) box.innerHTML = `<span class="tag">Modo demonstração</span>`;
    else if (s.usuario) box.innerHTML = `<span>${esc(s.usuario.displayName || "")}${s.admin ? ` <span class="tag ouro">admin</span>` : ""}</span><button class="sec" id="sair">Sair</button>`;
    else box.innerHTML = `<button id="entrar">Entrar com Google</button>`;
    $("#entrar")?.addEventListener("click", () => D.entrar().catch((e) => aviso(e.message, "erro")));
    $("#sair")?.addEventListener("click", () => D.sair());
    rotear();
  });
}

window.addEventListener("hashchange", rotear);
D.iniciar().then(() => {
  if (D.modoDemo) $("#demo").hidden = false;
  montarLogin();
}).catch((e) => { main.innerHTML = `<p class="erro">Falha ao iniciar: ${esc(e.message || e)}</p>`; });
