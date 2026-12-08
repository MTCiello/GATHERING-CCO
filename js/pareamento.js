// Pareamento: mesas de Commander (3 a 5 jogadores) e partidas 1x1 com bye.
// Lógica pura, sem DOM. "historico" = lista de mesas já jogadas no evento.

export function embaralhar(lista, rnd = Math.random) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Tamanhos de mesa: o máximo de mesas de 4, completando com mesas de 3 (ou uma de 5 com 5 jogadores).
export function tamanhosDeMesa(n) {
  if (n <= 0) return [];
  if (n <= 5) return [n];
  if (n === 6) return [3, 3];
  const resto = n % 4;
  const quatro = Math.floor(n / 4);
  if (resto === 0) return Array(quatro).fill(4);
  if (resto === 3) return [...Array(quatro).fill(4), 3];
  if (resto === 2) return [...Array(quatro - 1).fill(4), 3, 3];
  return [...Array(quatro - 2).fill(4), 3, 3, 3]; // resto 1 (n >= 9)
}

function contagemConfrontos(historico) {
  const c = {};
  for (const m of historico) for (const a of m.jogadores) for (const b of m.jogadores) {
    if (a === b) continue;
    c[a] = c[a] || {};
    c[a][b] = (c[a][b] || 0) + 1;
  }
  return c;
}

// Ordena por pontos, sorteando a ordem entre quem está empatado.
function ordemPorPontos(jogadores, pontos, rnd) {
  return embaralhar(jogadores, rnd).sort((a, b) => (pontos[b] || 0) - (pontos[a] || 0));
}

// Mesas multiplayer. modo: suico | power | aleatorio.
export function parearMesas(jogadores, pontos, historico, modo = "suico", rnd = Math.random) {
  const tam = tamanhosDeMesa(jogadores.length);
  const ordem = modo === "aleatorio" ? embaralhar(jogadores, rnd) : ordemPorPontos(jogadores, pontos, rnd);
  const mesas = [];
  let k = 0;
  for (const t of tam) { mesas.push(ordem.slice(k, k + t)); k += t; }

  if (modo === "suico" && mesas.length > 1) {
    const conf = contagemConfrontos(historico);
    const rep = (m) => {
      let s = 0;
      for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) s += (conf[m[i]] && conf[m[i]][m[j]]) || 0;
      return s;
    };
    // Custo: repetir adversário pesa muito; diferença de pontos dentro da mesa pesa pouco.
    const spread = (m) => { const v = m.map((j) => pontos[j] || 0); return Math.max(...v) - Math.min(...v); };
    const custo = (m) => rep(m) * 100 + spread(m);
    let melhorou = true, voltas = 0;
    while (melhorou && voltas++ < 50) {
      melhorou = false;
      for (let a = 0; a < mesas.length; a++) for (let b = a + 1; b < mesas.length; b++) {
        for (let i = 0; i < mesas[a].length; i++) for (let j = 0; j < mesas[b].length; j++) {
          const antes = custo(mesas[a]) + custo(mesas[b]);
          [mesas[a][i], mesas[b][j]] = [mesas[b][j], mesas[a][i]];
          if (custo(mesas[a]) + custo(mesas[b]) < antes) melhorou = true;
          else [mesas[a][i], mesas[b][j]] = [mesas[b][j], mesas[a][i]];
        }
      }
    }
  }
  // Ordem dos assentos sorteada (quem começa).
  return mesas.map((m) => ({ jogadores: embaralhar(m, rnd), resultado: null }));
}

// Partidas 1x1 com bye para o pior colocado que ainda não recebeu bye.
export function parear1v1(jogadores, pontos, historico, modo = "suico", rnd = Math.random) {
  const conf = contagemConfrontos(historico);
  const jaTeveBye = new Set(historico.filter((m) => m.resultado && m.resultado.tipo === "bye").map((m) => m.jogadores[0]));
  let ordem = modo === "aleatorio" ? embaralhar(jogadores, rnd) : ordemPorPontos(jogadores, pontos, rnd);
  const mesas = [];
  if (ordem.length % 2 === 1) {
    const candidatos = [...ordem].reverse();
    const bye = candidatos.find((j) => !jaTeveBye.has(j)) || candidatos[0];
    ordem = ordem.filter((j) => j !== bye);
    mesas.push({ jogadores: [bye], resultado: { tipo: "bye" } });
  }
  const jogou = (a, b) => (conf[a] && conf[a][b]) || 0;
  const pares = modo === "suico" ? emparelharSemRepetir(ordem, jogou) : null;
  const lista = pares || Array.from({ length: ordem.length / 2 }, (_, i) => [ordem[2 * i], ordem[2 * i + 1]]);
  return [...lista.map((p) => ({ jogadores: p, resultado: null })), ...mesas];
}

// Busca com retrocesso: pareia de cima para baixo evitando revanche; se não der, aceita a menor repetição.
function emparelharSemRepetir(ordem, jogou) {
  for (const limite of [0, 1, 2, Infinity]) {
    const r = tentar(ordem, jogou, limite, 0);
    if (r) return r;
  }
  return null;
}
function tentar(resto, jogou, limite, passos) {
  if (resto.length === 0) return [];
  if (passos > 20000) return null;
  const [a, ...outros] = resto;
  for (let i = 0; i < outros.length; i++) {
    const b = outros[i];
    if (jogou(a, b) > limite) continue;
    const r = tentar(outros.filter((_, k) => k !== i), jogou, limite, passos + 1);
    if (r) return [[a, b], ...r];
  }
  return null;
}

// Top 4: no multiplayer, uma mesa final; no 1x1, semifinais 1x4 e 2x3.
export function montarTop4(classificados, tipo) {
  const t = classificados.slice(0, 4);
  if (tipo === "multi") return { tipo: "final", mesas: [{ jogadores: t, resultado: null }] };
  return { tipo: "semi", mesas: [{ jogadores: [t[0], t[3]], resultado: null }, { jogadores: [t[1], t[2]], resultado: null }] };
}

// Rodadas suíças recomendadas pelo número de jogadores.
export function rodadasRecomendadas(n, tipo) {
  if (tipo === "multi") return n <= 8 ? 3 : n <= 16 ? 4 : 5;
  return Math.max(3, Math.ceil(Math.log2(Math.max(2, n))));
}
