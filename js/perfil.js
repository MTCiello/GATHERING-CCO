// "Meu perfil": nome de usuário, foto, listas salvas e pedidos de inscrição.
import * as D from "./dados.js?v=202612081353";
import { FORMATOS } from "./formatos.js?v=202612081353";
import { validarLista } from "./scryfall.js?v=202612081353";
import { esc, $, $$, aviso, acao, dialogo, dataBR } from "./ui.js?v=202612081353";

export const ehLinkLiga = (u) => /^https?:\/\/(www\.)?ligamagic\.com\.br\//i.test(u || "");
export const avatar = (j, grande = false) => j?.foto
  ? `<img class="avatar ${grande ? "grande" : ""}" src="${esc(j.foto)}" alt="">`
  : `<span class="avatar ${grande ? "grande" : ""}" style="display:inline-grid;place-items:center">${esc((j?.apelido || j?.nome || "?")[0].toUpperCase())}</span>`;

export function textoValidacao(v) {
  if (!v) return `<div class="validacao suave">Lista ainda não validada.</div>`;
  const quando = dataBR(v.verificadoEm.slice(0, 10));
  if (v.ok) return `<div class="validacao ok">✔ Lista válida na Scryfall (${v.total} cartas, ${quando})${v.usdReferencia ? ` · referência US$ ${v.usdReferencia}` : ""}</div>`;
  return `<div class="validacao ruim">✖ Problemas na lista (${quando}):<ul>${v.erros.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></div>`;
}

async function reduzirFoto(arquivo) {
  const img = await createImageBitmap(arquivo);
  const lado = Math.min(img.width, img.height);
  const c = document.createElement("canvas"); c.width = c.height = 256;
  c.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 256, 256);
  return c.toDataURL("image/jpeg", 0.82);
}

export function formDeck(d = {}) {
  return `
    <label>Formato <select name="formato">${Object.entries(FORMATOS).map(([k, f]) => `<option value="${k}" ${d.formato === k ? "selected" : ""}>${esc(f.nome)}</option>`).join("")}</select></label>
    <label>Nome do deck <input name="nome" required value="${esc(d.nome || "")}"></label>
    <label>Comandante (Commander; parceiros separados por " / ") <input name="comandante" value="${esc(d.comandante || "")}"></label>
    <label>Link da lista na LigaMagic (obrigatório) <input name="link" type="url" required pattern="https?://(www\\.)?ligamagic\\.com\\.br/.*" value="${esc(d.link || "")}" placeholder="https://www.ligamagic.com.br/?view=dks/deck&id=..."></label>
    <label>Lista (cole do LigaMagic: "1 Sol Ring" por linha) <textarea name="lista">${esc(d.lista || "")}</textarea></label>
    <label>Valor na LigaMagic sem o comandante (R$) <input name="valor" type="number" step="0.01" value="${esc(d.valor || "")}"></label>`;
}

export async function rodarValidacao(deck) {
  if (!deck.lista?.trim()) return null;
  aviso("Validando na Scryfall…");
  try { return await validarLista(deck.lista, deck.formato, deck.comandante); }
  catch (e) { aviso("Não deu para falar com a Scryfall: " + e.message, "erro"); return deck.validacao || null; }
}

export async function telaEu(main, ctx) {
  const u = D.usuarioAtual();
  if (!u) {
    main.innerHTML = `<h2>Meu perfil</h2><p>Entre com sua conta Google para criar seu perfil, salvar suas listas e pedir inscrição nos eventos.</p>
      <button id="entrar2">Entrar com Google</button>`;
    $("#entrar2").addEventListener("click", () => D.entrar().catch((e) => aviso(e.message, "erro")));
    return;
  }
  const lista = await ctx.carregarJogadores();
  const eu = lista.find((j) => j.uid === u.uid);
  const pedidos = (await D.listar("pedidos", "uid", u.uid));

  if (!eu) {
    const vinc = pedidos.find((p) => p.tipo === "vinculo");
    main.innerHTML = `<h2>Meu perfil</h2>
      ${vinc ? `<p class="cartao">Pedido enviado: ser o jogador <strong>${esc(ctx.nome(vinc.jogadorId))}</strong>. Um admin precisa aprovar. <button class="sec mini" id="cancelar-vinc">Cancelar pedido</button></p>` : `
      <div class="cols">
        <form class="cartao" id="criar"><h3>Sou novo por aqui</h3>
          <label>Nome <input name="nome" required value="${esc(u.displayName || "")}"></label>
          <label>Nome de usuário (aparece nas mesas) <input name="apelido" required></label>
          <button>Criar meu perfil</button></form>
        <form class="cartao" id="vincular"><h3>Já jogo aqui</h3>
          <p>Se um admin já te cadastrou, peça para vincular essa conta ao seu jogador.</p>
          <label>Quem é você? <select name="jogadorId">${lista.filter((j) => !j.uid).map((j) => `<option value="${esc(j.id)}">${esc(j.nome)}</option>`).join("")}</select></label>
          <button>Pedir vínculo</button></form>
      </div>`}`;
    $("#criar")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      if (await acao(() => D.criar("jogadores", { nome: f.nome.value.trim(), apelido: f.apelido.value.trim(), uid: u.uid, decks: [] }), "Perfil criado")) ctx.recarregar();
    });
    $("#vincular")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!e.target.jogadorId.value) return;
      if (await acao(() => D.criar("pedidos", { tipo: "vinculo", uid: u.uid, jogadorId: e.target.jogadorId.value, conta: u.displayName || "" }), "Pedido enviado")) ctx.recarregar();
    });
    $("#cancelar-vinc")?.addEventListener("click", async () => { if (await acao(() => D.apagar("pedidos", vinc.id))) ctx.recarregar(); });
    return;
  }

  const decks = eu.decks || [];
  const eventos = (await D.listar("eventos", "status", "inscricoes"))
    .filter((ev) => !(ev.inscritos || []).some((i) => i.jogadorId === eu.id));
  const pedIns = pedidos.filter((p) => p.tipo === "inscricao");
  main.innerHTML = `
    <div class="titulo-acao"><h2>${avatar(eu, true)} ${esc(eu.apelido || eu.nome)}</h2><a href="#/j/${esc(eu.id)}">ver estatísticas</a></div>
    <form class="cartao" id="dados"><h3>Meus dados</h3>
      <label>Nome <input name="nome" required value="${esc(eu.nome)}"></label>
      <label>Nome de usuário <input name="apelido" required value="${esc(eu.apelido || "")}"></label>
      <label>Foto <input name="foto" type="file" accept="image/*"></label>
      <button>Salvar</button></form>
    <section class="cartao"><div class="titulo-acao"><h3>Minhas listas</h3><button id="novo-deck">Nova lista</button></div>
      ${decks.length ? decks.map((d, k) => `<div class="deck">
        <strong>${esc(d.nome)}</strong> <span class="tag">${esc(FORMATOS[d.formato]?.nome || d.formato)}</span>
        ${d.comandante ? `<span class="suave">· ${esc(d.comandante)}</span>` : ""}
        ${d.valor ? `<span class="suave">· R$ ${esc(d.valor)}</span>` : ""}
        · <a href="${esc(d.link)}" target="_blank" rel="noopener">LigaMagic</a>
        ${textoValidacao(d.validacao)}
        <button class="sec mini" data-ed="${k}">Editar</button> <button class="sec mini" data-val="${k}">Validar de novo</button> <button class="sec mini" data-rm="${k}">Remover</button>
      </div>`).join("<hr>") : `<p class="suave">Salve suas listas para se inscrever mais rápido. O link da LigaMagic é obrigatório.</p>`}
    </section>
    <section class="cartao"><h3>Inscrições</h3>
      ${pedIns.length ? `<p>Pedidos esperando aprovação:</p><ul>${pedIns.map((p) => `<li>${esc(p.eventoNome || "")} com ${esc(p.deck?.nome || "")} <button class="sec mini" data-cancel="${esc(p.id)}">Cancelar</button></li>`).join("")}</ul>` : ""}
      ${eventos.length ? `<ul class="lista">${eventos.filter((ev) => !pedIns.some((p) => p.eventoId === ev.id)).map((ev) => `<li style="padding:.4rem 0">
        <strong>${esc(ev.nome)}</strong> <span class="suave">${esc(FORMATOS[ev.formato]?.nome)} · ${dataBR(ev.data)}</span>
        <button class="mini" data-pedir="${esc(ev.id)}">Pedir inscrição</button></li>`).join("")}</ul>` : `<p class="suave">Nenhum evento com inscrição aberta agora.</p>`}
    </section>`;

  const salvarEu = (msg) => acao(() => D.salvar("jogadores", eu.id, eu), msg).then((ok) => ok && ctx.recarregar());
  $("#dados").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    eu.nome = f.nome.value.trim(); eu.apelido = f.apelido.value.trim();
    if (f.foto.files[0]) eu.foto = await reduzirFoto(f.foto.files[0]);
    salvarEu("Perfil salvo");
  });
  const editar = async (k) => {
    const atual = k == null ? {} : decks[k];
    const v = await dialogo(k == null ? "Nova lista" : "Editar lista", formDeck(atual));
    if (!v) return;
    if (!ehLinkLiga(v.link)) return aviso("O link precisa ser da LigaMagic.", "erro");
    const d = { ...atual, id: atual.id || Date.now().toString(36), formato: v.formato, nome: v.nome, comandante: v.comandante || null,
      link: v.link, lista: v.lista || "", valor: v.valor || null };
    const mudouLista = d.lista !== atual.lista || d.formato !== atual.formato || d.comandante !== atual.comandante;
    if (mudouLista) d.validacao = await rodarValidacao(d);
    if (k == null) decks.push(d); else decks[k] = d;
    eu.decks = decks;
    salvarEu(d.validacao && !d.validacao.ok ? "Lista salva, mas com problemas" : "Lista salva");
  };
  $("#novo-deck").addEventListener("click", () => editar(null));
  $$("[data-ed]").forEach((b) => b.addEventListener("click", () => editar(+b.dataset.ed)));
  $$("[data-val]").forEach((b) => b.addEventListener("click", async () => {
    const d = decks[+b.dataset.val]; d.validacao = await rodarValidacao(d); eu.decks = decks; salvarEu("Validação atualizada");
  }));
  $$("[data-rm]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Remover esta lista?")) return;
    decks.splice(+b.dataset.rm, 1); eu.decks = decks; salvarEu("Lista removida");
  }));
  $$("[data-cancel]").forEach((b) => b.addEventListener("click", async () => { if (await acao(() => D.apagar("pedidos", b.dataset.cancel))) ctx.recarregar(); }));
  $$("[data-pedir]").forEach((b) => b.addEventListener("click", async () => {
    const ev = eventos.find((x) => x.id === b.dataset.pedir);
    const meus = decks.filter((d) => d.formato === ev.formato);
    if (!meus.length) return aviso(`Salve antes uma lista de ${FORMATOS[ev.formato].nome}.`, "erro");
    const v = await dialogo("Pedir inscrição em " + ev.nome, `<label>Com qual lista? <select name="deck">${meus.map((d) => `<option value="${esc(d.id)}">${esc(d.nome)}${d.validacao?.ok ? " ✔" : d.validacao ? " ✖" : ""}</option>`).join("")}</select></label>`, "Pedir");
    if (!v) return;
    const d = meus.find((x) => x.id === v.deck);
    if (await acao(() => D.criar("pedidos", { tipo: "inscricao", uid: u.uid, jogadorId: eu.id, eventoId: ev.id, eventoNome: ev.nome, deck: d }), "Pedido enviado")) ctx.recarregar();
  }));
}
