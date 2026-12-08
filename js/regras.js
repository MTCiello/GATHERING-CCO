// Lógica pura: pontuação, classificação, rivais e rankings. Sem DOM e sem Firebase.
import { PONTOS } from "./formatos.js";

// Pontos de cada jogador numa mesa. Retorna { jogadorId: { pontos, r } } com r em V, E, D, B.
export function pontosDaMesa(mesa, tipo) {
  const out = {};
  const res = mesa.resultado;
  if (!res) return out;
  if (res.tipo === "bye") {
    out[mesa.jogadores[0]] = { pontos: PONTOS.bye, r: "B" };
    return out;
  }
  if (tipo === "1v1") {
    const [a, b] = mesa.jogadores;
    const ga = res.vitoriasA || 0, gb = res.vitoriasB || 0;
    if (ga > gb) { out[a] = { pontos: PONTOS.vitoria, r: "V" }; out[b] = { pontos: PONTOS.derrota, r: "D" }; }
    else if (gb > ga) { out[b] = { pontos: PONTOS.vitoria, r: "V" }; out[a] = { pontos: PONTOS.derrota, r: "D" }; }
    else { out[a] = { pontos: PONTOS.empate, r: "E" }; out[b] = { pontos: PONTOS.empate, r: "E" }; }
    return out;
  }
  // Multiplayer
  const eliminados = new Set(res.eliminados || []);
  for (const j of mesa.jogadores) {
    if (res.tipo === "vitoria") {
      out[j] = j === res.vencedor ? { pontos: PONTOS.vitoria, r: "V" } : { pontos: PONTOS.derrota, r: "D" };
    } else {
      out[j] = eliminados.has(j) ? { pontos: PONTOS.morreuNoEmpate, r: "E" } : { pontos: PONTOS.empate, r: "E" };
    }
  }
  return out;
}

export function vencedorDaMesa(mesa, tipo) {
  const p = pontosDaMesa(mesa, tipo);
  return Object.keys(p).find((j) => p[j].r === "V") || null;
}

// Ordena eventos de um formato por data, para a história andar na ordem certa.
export function ordenarEventos(eventos) {
  return [...eventos].sort((a, b) =>
    (a.data || "").localeCompare(b.data || "") || (a.criadoEm || 0) - (b.criadoEm || 0));
}

// Percorre todas as mesas de todos os eventos (em ordem) e calcula rivais.
// Regra: se A perde 3 vezes seguidas para B (B vence uma mesa em que A está), B vira rival de A.
// Quando A vence uma mesa em que o rival B está, A ganha o bônus e a rivalidade acaba (vingança).
// Empate na mesma mesa zera a sequência entre os dois. Vitória de um terceiro não conta nem zera.
export function calcularRivais(eventos, tipo, perdasParaRival = 3) {
  const seq = {};          // seq[a][b] = derrotas seguidas de a para b
  const rivais = {};       // rivais[a] = Set de b
  const bonus = [];        // { eventoId, rodada, mesa, jogador, rival }
  const inc = (a, b) => { seq[a] = seq[a] || {}; seq[a][b] = (seq[a][b] || 0) + 1; return seq[a][b]; };
  const zera = (a, b) => { if (seq[a]) seq[a][b] = 0; };
  for (const ev of ordenarEventos(eventos)) {
    (ev.rodadas || []).forEach((rod, ri) => {
      rod.mesas.forEach((mesa, mi) => {
        if (!mesa.resultado || mesa.resultado.tipo === "bye") return;
        const p = pontosDaMesa(mesa, tipo);
        const v = Object.keys(p).find((j) => p[j].r === "V");
        if (v) {
          for (const o of mesa.jogadores) {
            if (o === v) continue;
            if (rivais[v] && rivais[v].has(o)) {
              bonus.push({ eventoId: ev.id, rodada: ri, mesa: mi, jogador: v, rival: o });
              rivais[v].delete(o);
            }
            zera(v, o);
            if (inc(o, v) >= perdasParaRival) {
              rivais[o] = rivais[o] || new Set();
              rivais[o].add(v);
            }
          }
        } else {
          for (const a of mesa.jogadores) for (const b of mesa.jogadores) if (a !== b) zera(a, b);
        }
      });
    });
  }
  return { rivais, bonus, sequencias: seq };
}

// Classificação do evento (só rodadas suíças contam pontos; o top 4 decide o campeão).
export function classificacao(evento, tipo, bonusLista = [], valorBonus = 1) {
  const linhas = {};
  const ativos = (evento.inscritos || []).map((i) => i.jogadorId);
  for (const id of ativos) linhas[id] = { jogadorId: id, pontos: 0, bonus: 0, penal: 0, V: 0, E: 0, D: 0, B: 0, jogos: 0, oponentes: [] };
  (evento.rodadas || []).forEach((rod, ri) => {
    if (rod.tipo && rod.tipo !== "suico") return;
    rod.mesas.forEach((mesa, mi) => {
      const p = pontosDaMesa(mesa, tipo);
      for (const j of Object.keys(p)) {
        const l = linhas[j] || (linhas[j] = { jogadorId: j, pontos: 0, bonus: 0, penal: 0, V: 0, E: 0, D: 0, B: 0, jogos: 0, oponentes: [] });
        l.pontos += p[j].pontos;
        l[p[j].r] += 1;
        l.jogos += 1;
        for (const o of mesa.jogadores) if (o !== j) l.oponentes.push(o);
      }
      for (const b of bonusLista) {
        if (b.eventoId === evento.id && b.rodada === ri && b.mesa === mi && linhas[b.jogador]) {
          linhas[b.jogador].bonus += valorBonus;
        }
      }
    });
  });
  for (const pen of evento.penalidades || []) {
    if (linhas[pen.jogadorId]) linhas[pen.jogadorId].penal += +pen.pontos || 0;
  }
  const lista = Object.values(linhas);
  // Aproveitamento: pontos ganhos sobre o máximo possível, com piso de 33% (como no MTR).
  const aprov = {};
  for (const l of lista) aprov[l.jogadorId] = l.jogos ? Math.max(1 / 3, l.pontos / (PONTOS.vitoria * l.jogos)) : 1 / 3;
  for (const l of lista) {
    l.total = l.pontos + l.bonus - l.penal;
    l.desempateOponentes = l.oponentes.length
      ? l.oponentes.reduce((s, o) => s + (aprov[o] ?? 1 / 3), 0) / l.oponentes.length : 0;
  }
  lista.sort((a, b) => b.total - a.total || b.desempateOponentes - a.desempateOponentes || b.V - a.V
    || String(a.jogadorId).localeCompare(String(b.jogadorId)));
  lista.forEach((l, i) => { l.posicao = i + 1; });
  return lista;
}

// Colocação final: campeão e top 4 vêm das rodadas finais; o resto segue a classificação.
export function colocacaoFinal(evento, tipo, tabela) {
  const ordem = tabela.map((l) => l.jogadorId);
  const finais = (evento.rodadas || []).filter((r) => r.tipo && r.tipo !== "suico");
  if (!finais.length) return ordem;
  const top = [];
  const final = finais.find((r) => r.tipo === "final");
  if (final && final.mesas[0] && final.mesas[0].resultado) {
    const m = final.mesas[0];
    const v = vencedorDaMesa(m, tipo);
    if (v) top.push(v);
    const resto = m.jogadores.filter((j) => j !== v).sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
    top.push(...resto);
  }
  const semi = finais.find((r) => r.tipo === "semi");
  if (semi) {
    const perdedores = semi.mesas.flatMap((m) => m.jogadores).filter((j) => !top.includes(j))
      .sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b));
    top.push(...perdedores);
  }
  return [...top, ...ordem.filter((j) => !top.includes(j))];
}

// Ranking anual da liga: soma o que cada evento (menos a final) rende para cada jogador.
// modo "soma": pontos do evento + bônus de top 4 e de campeão.
// modo "colocacao": estilo Liga Preconauta: campeão 3, resto do top 2, participação 1.
export function rankingLiga(liga, eventos, tipo, rivaisInfo) {
  const linhas = {};
  const regular = ordenarEventos(eventos.filter((e) => e.ligaId === liga.id && !e.final));
  for (const ev of regular) {
    const tab = classificacao(ev, tipo, rivaisInfo.bonus, liga.bonusRival ?? 1);
    const col = colocacaoFinal(ev, tipo, tab);
    const temTop = (ev.rodadas || []).some((r) => r.tipo && r.tipo !== "suico");
    const encerrado = ev.status === "encerrado";
    const tamTop = col.length <= 12 ? 4 : col.length <= 24 ? 8 : col.length <= 36 ? 12 : 16;
    col.forEach((j, i) => {
      const l = linhas[j] || (linhas[j] = { jogadorId: j, pontos: 0, eventos: 0, titulos: 0, tops: 0 });
      const t = tab.find((x) => x.jogadorId === j);
      l.eventos += 1;
      const campeao = encerrado && temTop && i === 0;
      const noTop = encerrado && temTop && i < 4;
      if (campeao) l.titulos += 1;
      if (noTop) l.tops += 1;
      if (liga.modoPontos === "colocacao") {
        if (!encerrado) return;
        l.pontos += i === 0 ? 3 : i < tamTop ? 2 : 1;
      } else {
        l.pontos += (t ? t.total : 0) + (noTop ? (liga.bonusTop4 ?? 3) : 0) + (campeao ? (liga.bonusCampeao ?? 3) : 0);
      }
    });
  }
  const lista = Object.values(linhas).sort((a, b) => b.pontos - a.pontos || b.titulos - a.titulos || b.tops - a.tops);
  lista.forEach((l, i) => { l.posicao = i + 1; });
  return lista;
}

// Estatísticas de um jogador num formato, para o perfil.
export function estatisticasJogador(jogadorId, eventos, tipo) {
  const s = { jogos: 0, V: 0, E: 0, D: 0, eventos: 0, titulos: 0, tops: 0, invicto: 0, vingancas: 0, contra: {}, decks: {} };
  for (const ev of eventos) {
    const insc = (ev.inscritos || []).find((i) => i.jogadorId === jogadorId);
    if (!insc) continue;
    s.eventos += 1;
    const deck = (insc.deck || "").trim() || "(sem nome)";
    const dk = s.decks[deck] || (s.decks[deck] = { jogos: 0, V: 0, eventos: 0 });
    dk.eventos += 1;
    const temFinal = ev.status === "encerrado" && (ev.rodadas || []).some((r) => r.tipo === "final");
    if (temFinal && col4(ev, tipo).slice(0, 4).includes(jogadorId)) s.tops += 1;
    if (temFinal && ev.final && col4(ev, tipo)[0] === jogadorId) s.campeaoAno = (s.campeaoAno || 0) + 1;
    const suicas = (ev.rodadas || []).filter((r) => (r.tipo || "suico") === "suico");
    const minhas = suicas.flatMap((r) => r.mesas).filter((m) => m.jogadores.includes(jogadorId) && m.resultado && m.resultado.tipo !== "bye");
    if (ev.status === "encerrado" && minhas.length >= 3 && minhas.every((m) => pontosDaMesa(m, tipo)[jogadorId].r !== "D")) s.invicto += 1;
    const tab = classificacao(ev, tipo);
    const col = colocacaoFinal(ev, tipo, tab);
    if (ev.status === "encerrado" && (ev.rodadas || []).some((r) => r.tipo === "final") && col[0] === jogadorId) s.titulos += 1;
    for (const rod of ev.rodadas || []) for (const m of rod.mesas) {
      if (!m.jogadores.includes(jogadorId) || !m.resultado || m.resultado.tipo === "bye") continue;
      const p = pontosDaMesa(m, tipo);
      const r = p[jogadorId].r;
      s.jogos += 1; s[r] += 1;
      dk.jogos += 1; if (r === "V") dk.V += 1;
      const v = Object.keys(p).find((j) => p[j].r === "V");
      for (const o of m.jogadores) {
        if (o === jogadorId) continue;
        const c = s.contra[o] || (s.contra[o] = { venci: 0, perdi: 0, mesas: 0 });
        c.mesas += 1;
        if (v === jogadorId) c.venci += 1;
        if (v === o) c.perdi += 1;
      }
    }
  }
  return s;
}

function col4(ev, tipo) { return colocacaoFinal(ev, tipo, classificacao(ev, tipo)); }

// Comandantes/decks mais jogados do formato.
export function decksDoFormato(eventos, tipo) {
  const d = {};
  for (const ev of eventos) {
    const deckDe = Object.fromEntries((ev.inscritos || []).map((i) => [i.jogadorId, (i.deck || "").trim()]));
    for (const i of ev.inscritos || []) {
      const n = (i.deck || "").trim(); if (!n) continue;
      const x = d[n.toLowerCase()] || (d[n.toLowerCase()] = { deck: n, jogadores: new Set(), jogos: 0, V: 0, titulos: 0 });
      x.jogadores.add(i.jogadorId);
    }
    for (const rod of ev.rodadas || []) for (const m of rod.mesas) {
      if (!m.resultado || m.resultado.tipo === "bye") continue;
      const p = pontosDaMesa(m, tipo);
      for (const j of m.jogadores) {
        const n = deckDe[j]; if (!n) continue;
        const x = d[n.toLowerCase()]; x.jogos += 1; if (p[j].r === "V") x.V += 1;
      }
    }
    if (ev.status === "encerrado" && ev.campeao && deckDe[ev.campeao]) d[deckDe[ev.campeao].toLowerCase()].titulos += 1;
  }
  return Object.values(d).map((x) => ({ ...x, jogadores: x.jogadores.size, winrate: x.jogos ? x.V / x.jogos : 0 }))
    .sort((a, b) => b.jogos - a.jogos || b.winrate - a.winrate);
}

// Conquistas automáticas, calculadas só com os resultados (ninguém precisa acompanhar a mesa).
// porFormato: { formatoKey: { stats, vingancas } }
export function conquistas(porFormato, casuais = 0) {
  const soma = (k) => Object.values(porFormato).reduce((t, f) => t + (f.stats[k] || 0), 0);
  const formatos = Object.values(porFormato).filter((f) => f.stats.eventos > 0).length;
  const vingancas = Object.values(porFormato).reduce((t, f) => t + (f.vingancas || 0), 0);
  const lista = [
    ["🎴", "Estreia", "Jogou o primeiro evento", soma("eventos") >= 1],
    ["⚔️", "Primeiro sangue", "Venceu a primeira mesa", soma("V") >= 1],
    ["🥉", "No pódio", "Chegou ao top 4", soma("tops") >= 1],
    ["🏆", "Campeão", "Ganhou um evento", soma("titulos") >= 1],
    ["👑", "Tricampeão", "Ganhou 3 eventos", soma("titulos") >= 3],
    ["🌟", "Campeão do ano", "Venceu uma final anual", soma("campeaoAno") >= 1],
    ["🛡️", "Invicto", "Passou o suíço de um evento sem perder", soma("invicto") >= 1],
    ["🔥", "Vingança", "Venceu um rival", vingancas >= 1],
    ["🗓️", "Veterano", "Jogou 10 eventos", soma("eventos") >= 10],
    ["💯", "Centenário", "Jogou 100 mesas", soma("jogos") >= 100],
    ["🌍", "Multiformato", "Jogou eventos em todos os formatos", formatos >= 4],
    ["🍺", "Casual de carteirinha", "Registrou 10 partidas casuais", casuais >= 10]
  ];
  return lista.map(([icone, nome, desc, ok]) => ({ icone, nome, desc, ok }));
}

// Ban por desempenho dos precons (estilo Liga Preconauta): olha os decks inscritos.
// Uma vez banido, o deck continua banido, mesmo que o aproveitamento caia depois.
export function preconsBanidos(eventos, regra) {
  const porDeck = {};
  for (const ev of ordenarEventos(eventos)) {
    const deckDe = {};
    for (const i of ev.inscritos || []) deckDe[i.jogadorId] = (i.deck || "").trim();
    for (const rod of ev.rodadas || []) for (const m of rod.mesas) {
      if (!m.resultado || m.resultado.tipo === "bye") continue;
      const p = pontosDaMesa(m, "multi");
      for (const j of m.jogadores) {
        const d = deckDe[j];
        if (!d) continue;
        const k = d.toLowerCase();
        const x = porDeck[k] || (porDeck[k] = { deck: d, jogos: 0, vitorias: 0, banido: false, banidoEm: null });
        x.jogos += 1;
        if (p[j].r === "V") x.vitorias += 1;
        if (!x.banido && x.jogos >= regra.jogosMin && x.vitorias / x.jogos >= regra.winrateMin) {
          x.banido = true;
          x.banidoEm = ev.data || null;
        }
      }
    }
  }
  return Object.values(porDeck).map((x) => ({ ...x, winrate: x.jogos ? x.vitorias / x.jogos : 0 }))
    .sort((a, b) => b.banido - a.banido || b.winrate - a.winrate || b.jogos - a.jogos);
}
