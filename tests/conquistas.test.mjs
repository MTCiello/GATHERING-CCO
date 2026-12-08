import assert from "node:assert/strict";
import { estatisticasJogador, calcularRivais, conquistas, conquistasDeLiga } from "../js/regras.js";

const V = (v, js, extra = {}) => ({ jogadores: js, resultado: { tipo: "vitoria", vencedor: v, ...extra } });
const E = (js, eliminados = []) => ({ jogadores: js, resultado: { tipo: "empate", eliminados } });
const ins = (...js) => js.map((j) => ({ jogadorId: j }));
const t0 = 1_000_000;

// Evento 1: "a" empata 3 vezes (Como que ganha?), vence rápido por turno e por tempo.
const ev1 = { id: "e1", data: "2026-01-01", status: "encerrado", ligaId: "L", campeao: "d", inscritos: ins("a", "b", "c", "d"),
  rodadas: [
    { tipo: "suico", inicio: t0, mesas: [E(["a", "b", "c", "d"])] },
    { tipo: "suico", inicio: t0, mesas: [E(["a", "b", "c", "d"], ["d"])] },
    { tipo: "suico", inicio: t0, mesas: [E(["a", "b", "c", "d"])] },
    { tipo: "suico", inicio: t0, mesas: [V("a", ["a", "b", "c", "d"], { turno: 2 })] },
    { tipo: "suico", inicio: t0, mesas: [V("a", ["a", "b", "c", "d"], { em: t0 + 5 * 60000 })] },
    { tipo: "suico", inicio: t0, mesas: [V("a", ["a", "b", "c", "d"], { em: t0 + 40 * 60000 })] },
    { tipo: "final", mesas: [V("d", ["a", "b", "c", "d"])] }
  ] };
const s = estatisticasJogador("a", [ev1], "multi");
assert.equal(s.maxEmpatesEvento, 3);
assert.equal(s.rapidas, 2);
assert.equal(s.sobreviveu, 3);
const sd = estatisticasJogador("d", [ev1], "multi");
assert.equal(sd.titulos, 1);
assert.equal(sd.zebra, 1, "d entrou em 4º no top 4 e foi campeão");

// Carrasco: "b" vira rival de "a" e de "c"
const evR = { id: "r", data: "2026-02-01", rodadas: [1, 2, 3].map(() => ({ mesas: [V("b", ["a", "b", "c"])] })) };
const rv = calcularRivais([evR], "multi");
assert.equal(new Set(rv.criadas.filter((c) => c.rival === "b").map((c) => c.de)).size, 2);

// Dinastia e VIP
const ed = (n, camp) => ({ id: "l" + n, data: `2026-0${n}-01`, ligaId: "L", status: "encerrado", campeao: camp, inscritos: ins("x", "y"), rodadas: [] });
const lg = conquistasDeLiga("x", [ed(1, "y"), ed(2, "x"), ed(3, "x"), ed(4, "y")], "multi");
assert.deepEqual(lg, { dinastia: 1, vip: 1 });

const cq = conquistas({ commander: { stats: s, vingancas: 0, carrasco: 0 } }, { casuais: 12, ligas: lg });
const by = (n) => cq.find((c) => c.nome === n);
assert.ok(by("Como que ganha?").ok);
assert.equal(by("Nem embaralhou").nivel, 1);
assert.equal(by("Casual de carteirinha").nivel, 1);
assert.ok(by("Dinastia").ok && by("Presença VIP").ok);
assert.ok(!by("Zebra").ok);
console.log("conquistas ok");
