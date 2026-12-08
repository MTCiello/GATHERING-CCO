// Seletor de arte do Scryfall: busca a carta, lista todas as impressões (edição, número, ano, artista)
// e deixa escolher a arte exata. Usado nos cards do Início, no contador de vida e na configuração da mesa.
import { esc, $, $$ } from "./ui.js?v=202612081852";

const API = "https://api.scryfall.com";

export async function sugerirCartas(q) {
  if (!q || q.trim().length < 2) return [];
  try {
    const r = await fetch(`${API}/cards/autocomplete?q=${encodeURIComponent(q.trim())}`);
    return r.ok ? (await r.json()).data.slice(0, 12) : [];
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

const imagens = (c) => c.image_uris || c.card_faces?.[0]?.image_uris || {};

// Converte uma carta do Scryfall no que guardamos.
function paraArte(c) {
  const im = imagens(c);
  return {
    id: c.id, carta: c.name, set: (c.set || "").toUpperCase(), edicao: c.set_name || "", num: c.collector_number || "",
    ano: (c.released_at || "").slice(0, 4), artista: c.artist || "", arte: im.art_crop || null, imagem: im.normal || null,
    ilustracao: c.illustration_id || c.card_faces?.[0]?.illustration_id || c.id,
    tags: [c.full_art && "Arte completa", c.border_color === "borderless" && "Sem borda", ...(c.frame_effects || []).includes("showcase") ? ["Showcase"] : [],
      (c.frame_effects || []).includes("extendedart") && "Arte estendida", c.promo && "Promo", c.lang !== "en" && c.lang?.toUpperCase()].filter(Boolean)
  };
}

// Todas as impressões de uma carta (até 4 páginas do Scryfall, ~700 impressões).
export async function impressoes(nome) {
  const q = `!"${nome.replace(/"/g, "")}" include:extras`;
  let url = `${API}/cards/search?unique=prints&order=released&dir=desc&q=${encodeURIComponent(q)}`;
  const lista = [];
  for (let pag = 0; url && pag < 4; pag++) {
    const r = await fetch(url);
    if (!r.ok) break;
    const j = await r.json();
    lista.push(...j.data.map(paraArte).filter((a) => a.arte));
    url = j.has_more ? j.next_page : null;
  }
  if (!lista.length) {
    // Nome escrito diferente: tenta a busca aproximada e repete com o nome certo.
    const r = await fetch(`${API}/cards/named?fuzzy=${encodeURIComponent(nome)}`);
    if (r.ok) {
      const c = await r.json();
      if (c.name && c.name.toLowerCase() !== nome.toLowerCase()) return impressoes(c.name);
      const a = paraArte(c);
      if (a.arte) lista.push(a);
    }
  }
  return lista;
}

// Uma impressão exata por edição e número (ex.: "2XM" e "229").
async function porEdicao(set, num) {
  const r = await fetch(`${API}/cards/${encodeURIComponent(set.toLowerCase())}/${encodeURIComponent(num)}`);
  return r.ok ? paraArte(await r.json()) : null;
}

// Aceita o formato antigo (só o nome da carta) e o novo (objeto da arte).
export function urlDaArte(v) {
  if (!v) return null;
  if (typeof v === "string") return `${API}/cards/named?format=image&version=art_crop&fuzzy=${encodeURIComponent(v)}`;
  return v.arte || null;
}
export const nomeDaArte = (v) => (!v ? "" : typeof v === "string" ? v : v.carta || "");
export const legendaDaArte = (v) => (!v || typeof v === "string" ? nomeDaArte(v) : `${v.carta} · ${v.set} #${v.num}${v.ano ? " · " + v.ano : ""}`);

// Abre o seletor. Resolve com a arte escolhida, null para "sem arte" ou undefined se cancelar.
export function escolherArte({ titulo = "Escolher arte", atual = null, permitirRemover = false } = {}) {
  return new Promise((resolve) => {
    const d = document.createElement("dialog");
    d.className = "seletor-arte";
    d.innerHTML = `
      <div class="sa-topo"><h3>${esc(titulo)}</h3><button type="button" class="sec mini" data-x>Cancelar</button></div>
      <form class="sa-busca">
        <input name="carta" placeholder="Nome da carta" value="${esc(nomeDaArte(atual))}" autocomplete="off" aria-label="Nome da carta">
        <button>Buscar</button>
      </form>
      <details class="sa-codigo"><summary>Sei a edição e o número</summary>
        <form class="sa-cod"><input name="set" placeholder="Edição (ex.: 2XM)" aria-label="Código da edição">
          <input name="num" placeholder="Número" aria-label="Número da carta"><button class="sec">Ir</button></form></details>
      <div class="sa-filtros" hidden>
        <label>Edição <select name="ed"></select></label>
        <label class="check"><input type="checkbox" name="unicas" checked> Uma por arte</label>
        <div class="sa-tags"></div>
      </div>
      <p class="sa-status suave"></p>
      <div class="sa-grade"></div>
      <div class="sa-previa" hidden>
        <img alt="">
        <div><b class="sa-nome"></b><span class="sa-info"></span></div>
      </div>
      <div class="acoes">
        ${permitirRemover ? `<button type="button" class="sec" data-sem>Sem arte</button>` : ""}
        <button type="button" data-usar disabled>Usar esta arte</button>
      </div>`;
    document.body.appendChild(d);
    let todas = [], escolhida = atual && typeof atual === "object" ? atual : null, tagsOn = new Set(), terminou = false;
    const fim = (v) => { if (terminou) return; terminou = true; d.close(); d.remove(); resolve(v); };
    const st = (t) => { $(".sa-status", d).textContent = t; };

    const filtradas = () => {
      const ed = $("[name=ed]", d).value;
      let l = todas.filter((a) => (!ed || a.set === ed) && [...tagsOn].every((t) => a.tags.includes(t)));
      if ($("[name=unicas]", d).checked && !ed) {
        const vistas = new Set();
        l = l.filter((a) => (vistas.has(a.ilustracao) ? false : vistas.add(a.ilustracao)));
      }
      return l;
    };
    const pintarGrade = () => {
      const l = filtradas();
      $(".sa-grade", d).innerHTML = l.map((a) => `
        <button type="button" class="sa-op ${escolhida?.id === a.id ? "on" : ""}" data-id="${esc(a.id)}" aria-label="${esc(legendaDaArte(a))}">
          <span class="sa-img" style="background-image:url('${esc(a.arte)}')"></span>
          <span class="sa-leg">${esc(a.set)} #${esc(a.num)}<small>${esc(a.ano)}</small></span>
        </button>`).join("");
      st(todas.length ? `${l.length} de ${todas.length} impressões` : "");
      $$(".sa-op", d).forEach((b) => b.addEventListener("click", () => {
        escolhida = todas.find((a) => a.id === b.dataset.id);
        $$(".sa-op", d).forEach((x) => x.classList.toggle("on", x === b));
        pintarPrevia();
      }));
    };
    const pintarPrevia = () => {
      const p = $(".sa-previa", d);
      p.hidden = !escolhida;
      $("[data-usar]", d).disabled = !escolhida;
      if (!escolhida) return;
      $("img", p).src = escolhida.arte;
      $(".sa-nome", p).textContent = escolhida.carta;
      $(".sa-info", p).textContent = `${escolhida.edicao} (${escolhida.set} #${escolhida.num}), ${escolhida.ano}. Arte de ${escolhida.artista}.${escolhida.tags.length ? " " + escolhida.tags.join(", ") + "." : ""}`;
    };
    const carregar = async (nome) => {
      if (!nome.trim()) return;
      st("Procurando no Scryfall…");
      $(".sa-grade", d).innerHTML = "";
      try { todas = await impressoes(nome.trim()); } catch { todas = []; }
      if (!todas.length) { st("Não achei essa carta. Confira o nome (em inglês ou português)."); $(".sa-filtros", d).hidden = true; return; }
      const eds = [...new Map(todas.map((a) => [a.set, a.edicao])).entries()];
      $("[name=ed]", d).innerHTML = `<option value="">Todas (${eds.length})</option>` + eds.map(([s, n]) => `<option value="${esc(s)}">${esc(n)} (${esc(s)})</option>`).join("");
      const tags = [...new Set(todas.flatMap((a) => a.tags))];
      tagsOn = new Set();
      $(".sa-tags", d).innerHTML = tags.map((t) => `<button type="button" class="chip-f" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join("");
      $$("[data-tag]", d).forEach((b) => b.addEventListener("click", () => {
        const t = b.dataset.tag;
        tagsOn.has(t) ? tagsOn.delete(t) : tagsOn.add(t);
        b.setAttribute("aria-pressed", String(tagsOn.has(t)));
        pintarGrade();
      }));
      $(".sa-filtros", d).hidden = false;
      pintarGrade();
    };

    ligarSugestoes($(".sa-busca [name=carta]", d));
    $(".sa-busca", d).addEventListener("submit", (e) => { e.preventDefault(); carregar(e.target.carta.value); });
    $(".sa-cod", d).addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      if (!f.set.value.trim() || !f.num.value.trim()) return;
      st("Procurando…");
      const a = await porEdicao(f.set.value.trim(), f.num.value.trim()).catch(() => null);
      if (!a) return st("Não achei essa edição e número.");
      todas = [a]; escolhida = a; $(".sa-filtros", d).hidden = true; pintarGrade(); pintarPrevia();
    });
    $("[name=ed]", d).addEventListener("change", pintarGrade);
    $("[name=unicas]", d).addEventListener("change", pintarGrade);
    $("[data-x]", d).addEventListener("click", () => fim(undefined));
    $("[data-sem]", d)?.addEventListener("click", () => fim(null));
    $("[data-usar]", d).addEventListener("click", () => fim(escolhida));
    d.addEventListener("cancel", (e) => { e.preventDefault(); fim(undefined); });
    d.showModal();
    pintarPrevia();
    if (nomeDaArte(atual)) carregar(nomeDaArte(atual));
  });
}
