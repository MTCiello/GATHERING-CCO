import assert from "node:assert/strict";
import { pontosDaMesa, calcularRivais, classificacao, colocacaoFinal, rankingLiga, preconsBanidos } from "../js/regras.js";
import { tamanhosDeMesa, parearMesas, parear1v1, montarTop4 } from "../js/pareamento.js";

// Pontuação multiplayer
let p = pontosDaMesa({ jogadores: ["a","b","c","d"], resultado: { tipo: "vitoria", vencedor: "a" } }, "multi");
assert.deepEqual([p.a.pontos, p.b.pontos, p.c.pontos, p.d.pontos], [4,1,1,1]);
p = pontosDaMesa({ jogadores: ["a","b","c","d"], resultado: { tipo: "empate", eliminados: ["c"] } }, "multi");
assert.deepEqual([p.a.pontos, p.b.pontos, p.c.pontos, p.d.pontos], [2,2,1,2]);
p = pontosDaMesa({ jogadores: ["a","b"], resultado: { vitoriasA: 1, vitoriasB: 2 } }, "1v1");
assert.equal(p.b.pontos, 4); assert.equal(p.a.pontos, 1);
p = pontosDaMesa({ jogadores: ["a","b"], resultado: { vitoriasA: 1, vitoriasB: 1 } }, "1v1");
assert.equal(p.a.pontos, 2);

// Tamanhos de mesa
for (let n = 3; n <= 40; n++) {
  const t = tamanhosDeMesa(n);
  assert.equal(t.reduce((s, x) => s + x, 0), n, "soma " + n);
  assert.ok(t.every((x) => x >= 3 && x <= 5), "tamanho " + n);
}

// Rival: b vence a 3x seguidas -> b vira rival de a; a vence b -> bônus e fim
const mesa = (v, ...js) => ({ jogadores: js, resultado: { tipo: "vitoria", vencedor: v } });
const ev1 = { id: "e1", data: "2026-01-01", rodadas: [{ tipo: "suico", mesas: [mesa("b","a","b","c","d")] }, { tipo: "suico", mesas: [mesa("b","a","b","c","d")] }] };
const ev2 = { id: "e2", data: "2026-02-01", rodadas: [{ tipo: "suico", mesas: [mesa("b","a","b","c","d")] }, { tipo: "suico", mesas: [mesa("a","a","b","c","d")] }],
  inscritos: ["a","b","c","d"].map((j) => ({ jogadorId: j })) };
const r = calcularRivais([ev2, ev1], "multi");
assert.equal(r.bonus.length, 1);
assert.deepEqual(r.bonus[0], { eventoId: "e2", rodada: 1, mesa: 0, jogador: "a", rival: "b" });
assert.ok(!r.rivais.a || !r.rivais.a.has("b"));
const tab = classificacao(ev2, "multi", r.bonus, 1);
const la = tab.find((l) => l.jogadorId === "a");
assert.equal(la.pontos, 5); assert.equal(la.bonus, 1); assert.equal(la.total, 6);
// Terceiro vencendo não zera a sequência
const ev3 = { id: "e3", data: "2026-01-01", rodadas: [{ mesas: [mesa("b","a","b","c")] }, { mesas: [mesa("c","a","b","c")] }, { mesas: [mesa("b","a","b","c")] }, { mesas: [mesa("b","a","b","c")] }] };
assert.ok(calcularRivais([ev3], "multi").rivais.a.has("b"));

// Pareamento suíço evita repetir quando possível
const js = Array.from({ length: 8 }, (_, i) => "p" + i);
const r1 = parearMesas(js, {}, [], "suico");
const hist = r1;
const r2 = parearMesas(js, { p0: 4, p1: 4 }, hist, "suico");
assert.equal(r2.length, 2);
const rep = r2.reduce((s, m) => s + r1.reduce((t, h) => t + m.jogadores.filter((x) => h.jogadores.includes(x)).length - 1, 0), 0);
assert.ok(rep <= 4, "repetição alta: " + rep);

// 1x1 com bye e sem revanche
const a1 = parear1v1(["a","b","c","d","e"], {}, [], "suico");
assert.equal(a1.filter((m) => m.resultado && m.resultado.tipo === "bye").length, 1);
const h1 = a1.map((m) => ({ ...m, resultado: m.resultado || { vitoriasA: 2, vitoriasB: 0 } }));
const a2 = parear1v1(["a","b","c","d","e"], {}, h1, "suico");
const byeAntes = h1.find((m) => m.resultado.tipo === "bye").jogadores[0];
assert.notEqual(a2.find((m) => m.resultado && m.resultado.tipo === "bye").jogadores[0], byeAntes);
for (const m of a2.filter((m) => m.jogadores.length === 2))
  assert.ok(!h1.some((h) => h.jogadores.length === 2 && h.jogadores.includes(m.jogadores[0]) && h.jogadores.includes(m.jogadores[1])));

// Top 4 e colocação
const t4 = montarTop4(["a","b","c","d","e"], "1v1");
assert.deepEqual(t4.mesas.map((m) => m.jogadores), [["a","d"],["b","c"]]);
const evT = { id: "t", status: "encerrado", inscritos: ["a","b","c","d","e"].map((j) => ({ jogadorId: j })),
  rodadas: [
    { tipo: "suico", mesas: [{ jogadores: ["a","b"], resultado: { vitoriasA: 2, vitoriasB: 0 } }, { jogadores: ["c","d"], resultado: { vitoriasA: 2, vitoriasB: 1 } }, { jogadores: ["e"], resultado: { tipo: "bye" } }] },
    { tipo: "semi", mesas: [{ jogadores: ["a","d"], resultado: { vitoriasA: 0, vitoriasB: 2 } }, { jogadores: ["c","e"], resultado: { vitoriasA: 2, vitoriasB: 0 } }] },
    { tipo: "final", mesas: [{ jogadores: ["d","c"], resultado: { vitoriasA: 2, vitoriasB: 1 } }] }
  ] };
const col = colocacaoFinal(evT, "1v1", classificacao(evT, "1v1"));
assert.equal(col[0], "d"); assert.equal(col[1], "c");
const rk = rankingLiga({ id: "L" }, [{ ...evT, ligaId: "L" }], "1v1", { bonus: [] });
assert.equal(rk.find((l) => l.jogadorId === "d").titulos, 1);

// Ban de precon
const evP = { id: "p", data: "2026-01-01", inscritos: [{ jogadorId: "a", deck: "Deck X" }, { jogadorId: "b", deck: "Deck Y" }],
  rodadas: Array.from({ length: 24 }, () => ({ mesas: [mesa("a","a","b")] })) };
const bans = preconsBanidos([evP], { jogosMin: 24, winrateMin: 1/3 });
assert.ok(bans.find((x) => x.deck === "Deck X").banido);
assert.ok(!bans.find((x) => x.deck === "Deck Y").banido);
// Penalidade desconta pontos
const evPen = { ...ev2, penalidades: [{ jogadorId: "a", pontos: 2, tipo: "Perda de jogo" }] };
assert.equal(classificacao(evPen, "multi", r.bonus, 1).find((l) => l.jogadorId === "a").total, 4);
// Decks do formato e conquistas
import("../js/regras.js").then(({ decksDoFormato, estatisticasJogador, conquistas }) => {
  const dd = decksDoFormato([evP], "multi");
  assert.equal(dd.find((x) => x.deck === "Deck X").V, 24);
  const st = estatisticasJogador("d", [evT], "1v1");
  assert.equal(st.titulos, 1); assert.equal(st.tops, 1);
  const cq = conquistas({ pauper: { stats: st, vingancas: 0 } });
  assert.ok(cq.find((c) => c.nome === "Campeão").ok);
  const camp = cq.find((c) => c.nome === "Campeão");
  assert.equal(camp.nivel, 1); assert.equal(camp.proxima, 3);
  console.log("todos os testes passaram");
});
