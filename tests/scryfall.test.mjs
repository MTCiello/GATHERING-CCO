// Testa a validação de listas com uma Scryfall falsa (sem internet).
import assert from "node:assert/strict";
import { lerLista, validarLista } from "../js/scryfall.js";

const L = (o) => ({ commander: "legal", pauper: "legal", premodern: "legal", ...o });
const BASE = {
  "Krenko, Mob Boss": { type_line: "Legendary Creature — Goblin Warrior", color_identity: ["R"], legalities: L({ pauper: "not_legal" }), prices: { usd: "2.00" } },
  "Sol Ring": { type_line: "Artifact", color_identity: [], legalities: L({ premodern: "not_legal", pauper: "not_legal" }), prices: { usd: "1.50" } },
  "Counterspell": { type_line: "Instant", color_identity: ["U"], legalities: L({}), prices: { usd: "1.00" } },
  "Lightning Bolt": { type_line: "Instant", color_identity: ["R"], legalities: L({}), prices: { usd: "1.00" } },
  "Brainstorm": { type_line: "Instant", color_identity: ["U"], legalities: L({ premodern: "banned" }), prices: { usd: "1.00" } },
  "Mountain": { type_line: "Basic Land — Mountain", color_identity: [], legalities: L({}), prices: { usd: "0.10" } },
  "Island": { type_line: "Basic Land — Island", color_identity: [], legalities: L({}), prices: { usd: "0.10" } },
  "Relentless Rats": { type_line: "Creature — Rat", oracle_text: "A deck can have any number of cards named Relentless Rats.", color_identity: ["B"], legalities: L({}), prices: {} }
};
globalThis.fetch = async (url, opt) => {
  if (url.endsWith("/cards/collection")) {
    const ids = JSON.parse(opt.body).identifiers;
    const data = [], not_found = [];
    for (const { name } of ids) BASE[name] ? data.push({ name, ...BASE[name] }) : not_found.push({ name });
    return { ok: true, json: async () => ({ data, not_found }) };
  }
  return { ok: false, status: 404 };
};

assert.deepEqual(lerLista("1x Sol Ring (CMR) 123 *F*\nSideboard\n2 Island"), [{ qtd: 1, nome: "Sol Ring", secao: "main" }, { qtd: 2, nome: "Island", secao: "side" }]);

let r = await validarLista("Comandante\n1 Krenko, Mob Boss\nDeck\n1 Sol Ring\n98 Mountain", "commander-500");
assert.ok(r.ok, JSON.stringify(r.erros));
assert.equal(r.total, 100);
assert.equal(r.usdReferencia, 1.5); // sem comandante e sem básicos

r = await validarLista("1 Sol Ring\n1 Counterspell\n2 Lightning Bolt\n96 Mountain", "commander-500", "Krenko, Mob Boss");
assert.ok(!r.ok);
assert.ok(r.erros.some((e) => e.includes("identidade de cor") && e.includes("Counterspell")));
assert.ok(r.erros.some((e) => e.includes("Mais de 1")));

r = await validarLista("4 Brainstorm\n4 Lightning Bolt\n52 Island\n5 Relentless Rats", "premodern");
assert.ok(r.erros.some((e) => e.includes("Brainstorm") && e.includes("banida")));
assert.ok(!r.erros.some((e) => e.includes("Mais de 4")));

r = await validarLista("4 Lightning Bolt\n4 Carta Inventada\n52 Island", "pauper");
assert.ok(r.erros.some((e) => e.includes("Carta Inventada")));
console.log("validação Scryfall ok");
