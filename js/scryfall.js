// Validação de listas pela API pública da Scryfall (https://scryfall.com/docs/api).
const API = "https://api.scryfall.com";
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// Formato do site -> chave de legalidade na Scryfall.
const LEGAL = { "commander-500": "commander", precon: "commander", premodern: "premodern", pauper: "pauper" };
const BASICOS = new Set(["Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes",
  "Snow-Covered Plains", "Snow-Covered Island", "Snow-Covered Swamp", "Snow-Covered Mountain", "Snow-Covered Forest", "Snow-Covered Wastes"]);

// Lê listas no formato "1 Sol Ring", "1x Sol Ring (CMR) 123 *F*", com seções Sideboard/Comandante.
export function lerLista(texto) {
  const cartas = [];
  let secao = "main";
  for (let linha of (texto || "").split(/\r?\n/)) {
    linha = linha.trim();
    if (!linha || linha.startsWith("#")) continue;
    const sec = linha.replace(/[:/]/g, "").trim().toLowerCase();
    if (/^(sideboard|side|reserva)$/.test(sec)) { secao = "side"; continue; }
    if (/^(commander|comandante|comandantes)$/.test(sec)) { secao = "cmd"; continue; }
    if (/^(deck|main|maindeck|principal|mainboard)$/.test(sec)) { secao = "main"; continue; }
    if (/^sb:\s*/i.test(linha)) { linha = linha.replace(/^sb:\s*/i, ""); }
    const m = linha.match(/^(\d+)\s*x?\s+(.+)$/i);
    let qtd = 1, nome = linha;
    if (m) { qtd = +m[1]; nome = m[2]; }
    nome = nome.replace(/\s*\*[^*]*\*\s*/g, " ").replace(/\s*[\(\[][^\)\]]*[\)\]].*$/, "").replace(/\s+#.*$/, "").trim();
    if (!nome) continue;
    cartas.push({ qtd, nome, secao });
  }
  return cartas;
}

async function buscarCartas(nomes) {
  const achadas = {}, faltando = [];
  const unicos = [...new Set(nomes)];
  for (let i = 0; i < unicos.length; i += 75) {
    const lote = unicos.slice(i, i + 75);
    const r = await fetch(API + "/cards/collection", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ identifiers: lote.map((name) => ({ name })) })
    });
    if (!r.ok) throw new Error("Scryfall respondeu " + r.status);
    const j = await r.json();
    for (const c of j.data) {
      const chave = lote.find((n) => n.toLowerCase() === c.name.toLowerCase() || n.toLowerCase() === c.name.split(" // ")[0].toLowerCase());
      if (chave) achadas[chave] = c;
    }
    for (const nf of j.not_found || []) faltando.push(nf.name);
    await espera(120);
  }
  // Segunda chance com busca aproximada (nomes com erro de digitação ou em outra grafia).
  const ainda = [];
  for (const n of faltando.slice(0, 15)) {
    const r = await fetch(API + "/cards/named?fuzzy=" + encodeURIComponent(n));
    if (r.ok) achadas[n] = await r.json(); else ainda.push(n);
    await espera(120);
  }
  return { achadas, naoEncontradas: [...ainda, ...faltando.slice(15)] };
}

const ehComandante = (c) => {
  const tipo = (c.type_line || c.card_faces?.[0]?.type_line || "");
  const texto = (c.oracle_text || c.card_faces?.map((f) => f.oracle_text).join(" ") || "");
  return (/Legendary/.test(tipo) && /Creature/.test(tipo)) || /can be your commander/i.test(texto);
};
const qualquerQuantidade = (c) => /A deck can have any number of cards named/i.test(c.oracle_text || "")
  || /A deck can have up to/i.test(c.oracle_text || "");

// Valida a lista. comandantes: nomes separados por " / " ou " + " (parceiros), ou vindos da seção Comandante.
export async function validarLista(texto, formatoKey, comandanteCampo = "") {
  const cartas = lerLista(texto);
  if (!cartas.length) return { ok: false, erros: ["Lista vazia."], avisos: [], total: 0 };
  const legal = LEGAL[formatoKey];
  const ehEDH = legal === "commander";
  let cmds = cartas.filter((c) => c.secao === "cmd").map((c) => c.nome);
  if (!cmds.length && comandanteCampo) cmds = comandanteCampo.split(/\s*(?:\/\/?|\+)\s*/).filter(Boolean);
  const { achadas, naoEncontradas } = await buscarCartas([...cartas.map((c) => c.nome), ...cmds]);
  const erros = [], avisos = [];
  if (naoEncontradas.length) erros.push("Não encontradas na Scryfall: " + naoEncontradas.join(", "));

  const main = cartas.filter((c) => c.secao !== "side");
  const side = cartas.filter((c) => c.secao === "side");
  const total = main.reduce((t, c) => t + c.qtd, 0);
  const totalCmd = ehEDH ? total + cmds.filter((n) => !main.some((c) => c.nome.toLowerCase() === n.toLowerCase())).length : total;

  // Legalidade
  const ilegais = [];
  for (const c of [...cartas, ...cmds.map((nome) => ({ nome }))]) {
    const s = achadas[c.nome];
    if (!s) continue;
    const st = s.legalities?.[legal];
    if (st && st !== "legal" && st !== "restricted") ilegais.push(`${s.name} (${st === "banned" ? "banida" : "não é legal"})`);
  }
  if (ilegais.length) erros.push("Fora do formato: " + [...new Set(ilegais)].join(", "));

  // Cópias
  const copias = {};
  for (const c of main) copias[c.nome.toLowerCase()] = (copias[c.nome.toLowerCase()] || 0) + c.qtd;
  const limite = ehEDH ? 1 : 4;
  const demais = Object.entries(copias).filter(([n, q]) => {
    const s = achadas[cartas.find((c) => c.nome.toLowerCase() === n)?.nome];
    return q > limite && !(s && (BASICOS.has(s.name) || qualquerQuantidade(s)));
  }).map(([n, q]) => `${q}x ${n}`);
  if (demais.length) erros.push(`Mais de ${limite} ${limite === 1 ? "cópia" : "cópias"}: ` + demais.join(", "));

  if (ehEDH) {
    if (!cmds.length) erros.push("Informe o comandante (campo Comandante ou seção \"Comandante\" na lista).");
    const identidade = new Set();
    for (const n of cmds) {
      const s = achadas[n];
      if (!s) continue;
      if (!ehComandante(s)) erros.push(`${s.name} não pode ser comandante.`);
      (s.color_identity || []).forEach((x) => identidade.add(x));
    }
    if (totalCmd !== 100) erros.push(`O deck tem ${totalCmd} cartas contando o comandante (precisa de 100).`);
    if (cmds.length && cmds.every((n) => achadas[n])) {
      const fora = main.map((c) => achadas[c.nome]).filter((s) => s && (s.color_identity || []).some((x) => !identidade.has(x))).map((s) => s.name);
      if (fora.length) erros.push("Fora da identidade de cor do comandante: " + [...new Set(fora)].join(", "));
    }
  } else {
    if (total < 60) erros.push(`O deck principal tem ${total} cartas (mínimo 60).`);
    const ts = side.reduce((t, c) => t + c.qtd, 0);
    if (ts > 15) erros.push(`Sideboard com ${ts} cartas (máximo 15).`);
  }
  // Preço em dólar só como referência: o limite oficial é em reais pela LigaMagic.
  const usd = main.reduce((t, c) => {
    const s = achadas[c.nome];
    if (!s || BASICOS.has(s.name) || cmds.some((n) => n.toLowerCase() === c.nome.toLowerCase())) return t;
    return t + c.qtd * (parseFloat(s.prices?.usd || s.prices?.usd_foil || 0) || 0);
  }, 0);
  return { ok: erros.length === 0, erros, avisos, total: totalCmd, usdReferencia: Math.round(usd * 100) / 100,
    comandantes: cmds.map((n) => achadas[n]?.name || n), verificadoEm: new Date().toISOString() };
}
