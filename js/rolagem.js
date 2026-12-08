// Dados e moeda em 3D para a Mesa.
// Os dados são poliedros de verdade (d4, d6, d8, d10, d12, d20) desenhados num canvas: giram no ar,
// quicam e param com a face sorteada virada para cima. A moeda é feita em CSS 3D e gira no ar antes de cair.

// ---------- Quatérnios ----------
const qMul = (a, b) => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]
];
const qEixo = (e, ang) => { const s = Math.sin(ang / 2); return [Math.cos(ang / 2), e[0] * s, e[1] * s, e[2] * s]; };
const qGira = (q, v) => {
  const [w, x, y, z] = q;
  const ix = w * v[0] + y * v[2] - z * v[1], iy = w * v[1] + z * v[0] - x * v[2], iz = w * v[2] + x * v[1] - y * v[0], iw = -x * v[0] - y * v[1] - z * v[2];
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
};
const qSlerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map((v) => -v); d = -d; }
  if (d > 0.9995) { const r = a.map((v, k) => v + (b[k] - v) * t); const n = Math.hypot(...r); return r.map((v) => v / n); }
  const th = Math.acos(d), s = Math.sin(th);
  return a.map((v, k) => (v * Math.sin((1 - t) * th) + b[k] * Math.sin(t * th)) / s);
};
const qDeVetores = (a, b) => {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (d < -0.9999) return [0, 1, 0, 0];
  const q = [1 + d, ...c]; const n = Math.hypot(...q); return q.map((v) => v / n);
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
const media = (pts) => [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);

// ---------- Poliedros ----------
// Ordena os vértices de cada face em volta do centro e vira a face para fora.
function montar(vs, faces) {
  const R = Math.max(...vs.map((v) => Math.hypot(...v)));
  vs = vs.map((v) => v.map((c) => c / R));
  const fs = faces.map((f) => {
    const c = media(f.map((i) => vs[i]));
    let n = unit(cruz(sub(vs[f[1]], vs[f[0]]), sub(vs[f[2]], vs[f[0]])));
    if (esc(n, c) < 0) n = n.map((x) => -x);
    const u = unit(sub(vs[f[0]], c)), w = cruz(n, u);
    const ord = [...f].sort((a, b) => { const pa = sub(vs[a], c), pb = sub(vs[b], c); return Math.atan2(esc(pa, w), esc(pa, u)) - Math.atan2(esc(pb, w), esc(pb, u)); });
    return { v: ord, c, n };
  });
  return { vs, fs };
}
const triplas = (vs, aresta) => {
  const perto = (a, b) => Math.abs(Math.hypot(...sub(vs[a], vs[b])) - aresta) < 1e-3;
  const out = [];
  for (let a = 0; a < vs.length; a++) for (let b = a + 1; b < vs.length; b++) for (let c = b + 1; c < vs.length; c++)
    if (perto(a, b) && perto(b, c) && perto(a, c)) out.push([a, b, c]);
  return out;
};
const FI = (1 + Math.sqrt(5)) / 2;
function criar(lados) {
  if (lados === 4) { const vs = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]; return montar(vs, [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]); }
  if (lados === 6) {
    const vs = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) vs.push([x, y, z]);
    const fs = []; for (let k = 0; k < 3; k++) for (const s of [-1, 1]) fs.push(vs.map((v, i) => [v, i]).filter(([v]) => v[k] === s).map(([, i]) => i));
    return montar(vs, fs);
  }
  if (lados === 8) { const vs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; return montar(vs, triplas(vs, Math.SQRT2)); }
  if (lados === 10) {
    const h = 1.15, c36 = Math.cos(Math.PI / 5), z = h * (1 - c36) / (1 + c36);
    const vs = [[0, 0, h], [0, 0, -h]];
    for (let k = 0; k < 5; k++) vs.push([Math.cos(k * 2 * Math.PI / 5), Math.sin(k * 2 * Math.PI / 5), z]);
    for (let k = 0; k < 5; k++) vs.push([Math.cos(k * 2 * Math.PI / 5 + Math.PI / 5), Math.sin(k * 2 * Math.PI / 5 + Math.PI / 5), -z]);
    const U = (k) => 2 + (k % 5), L = (k) => 7 + (k % 5), fs = [];
    for (let k = 0; k < 5; k++) { fs.push([0, U(k), L(k), U(k + 1)]); fs.push([1, L(k), U(k + 1), L(k + 1)]); }
    return montar(vs, fs);
  }
  const ico = [];
  for (const a of [-1, 1]) for (const b of [-FI, FI]) { ico.push([0, a, b]); ico.push([a, b, 0]); ico.push([b, 0, a]); }
  const fIco = triplas(ico, 2);
  if (lados === 20) return montar(ico, fIco);
  // d12: dual do icosaedro
  const vs = fIco.map((f) => media(f.map((i) => ico[i])));
  const fs = ico.map((_, i) => fIco.map((f, k) => [f, k]).filter(([f]) => f.includes(i)).map(([, k]) => k));
  return montar(vs, fs);
}
const CACHE = {};
// "Cima" de cada face, para o número ficar de pé: o meio de uma aresta no d6, o vértice mais longe do centro nos outros (a ponta da pipa no d10).
function dado(l) {
  if (CACHE[l]) return CACHE[l];
  const d = criar(l);
  d.fs.forEach((f) => {
    if (l === 6) f.up = media([d.vs[f.v[0]], d.vs[f.v[1]]]);
    else f.up = f.v.map((i) => d.vs[i]).reduce((m, v) => (Math.hypot(...sub(v, f.c)) > Math.hypot(...sub(m, f.c)) + 1e-6 ? v : m));
  });
  return (CACHE[l] = d);
}

// ---------- Desenho ----------
const COR = { face: [243, 236, 226], escura: [176, 160, 140], aresta: "rgba(66,52,49,.55)", num: "#111111", sorte: "#FB6900" };
const LUZ = unit([-0.45, 0.65, 1]);
function desenhar(ctx, lados, q, { x, y, r, destaque = -1, alfaNum = 1 }) {
  const { vs, fs } = dado(lados);
  const D = 5.5, f = r * D;
  const pv = vs.map((v) => { const p = qGira(q, v); const k = f / (D - p[2]); return [x + p[0] * k, y - p[1] * k, p[2]]; });
  const vis = fs.map((fc, i) => ({ fc, i, n: qGira(q, fc.n), c: qGira(q, fc.c) }))
    .filter(({ n, c }) => esc(n, sub([0, 0, D], c)) > 0)
    .sort((a, b) => a.c[2] - b.c[2]);
  ctx.lineJoin = "round";
  for (const { fc, i, n } of vis) {
    const luz = Math.max(0, esc(n, LUZ)), t = 0.35 + 0.65 * luz;
    const rgb = COR.face.map((v, k) => Math.round(COR.escura[k] + (v - COR.escura[k]) * t));
    ctx.beginPath(); fc.v.forEach((vi, k) => { const p = pv[vi]; k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.closePath();
    ctx.fillStyle = `rgb(${rgb})`; ctx.fill();
    ctx.strokeStyle = COR.aresta; ctx.lineWidth = Math.max(1, r * 0.018); ctx.stroke();
    // Número da face: no centro, girado com a face e encolhido quando ela fica de lado.
    const frente = Math.max(0, n[2]);
    if (frente < 0.25 || !alfaNum) continue;
    const cp = (() => { const p = qGira(q, fc.c); const k = f / (D - p[2]); return [x + p[0] * k, y - p[1] * k]; })();
    const topo = (() => { const p = qGira(q, fc.up); const k = f / (D - p[2]); return [x + p[0] * k, y - p[1] * k]; })();
    const ang = Math.atan2(topo[1] - cp[1], topo[0] - cp[0]) + Math.PI / 2;
    const tam = r * ({ 4: .42, 6: .5, 8: .4, 10: .36, 12: .36, 20: .3 }[lados]) * (0.55 + 0.45 * frente);
    ctx.save(); ctx.translate(cp[0], cp[1]); ctx.rotate(ang);
    ctx.globalAlpha = alfaNum * Math.min(1, (frente - 0.25) / 0.35);
    ctx.fillStyle = i === destaque ? COR.sorte : COR.num;
    ctx.font = `800 ${tam}px Manrope, system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const txt = String(i + 1);
    ctx.fillText(txt, 0, 0);
    if ((txt === "6" || txt === "9") && lados >= 8) ctx.fillRect(-tam * .22, tam * .42, tam * .44, Math.max(1.5, tam * .07));
    ctx.restore();
  }
}
// Orientação de descanso: uma face quase de frente, levemente inclinada para mostrar o volume.
function qFace(lados, i, giro = 0) {
  const { vs, fs } = dado(lados);
  const q = qDeVetores(fs[i].n, [0, 0, 1]);
  // Gira em volta do eixo da tela até o número da face ficar de pé.
  const u = qGira(q, sub(fs[i].up, fs[i].c));
  const endireita = Math.PI / 2 - Math.atan2(u[1], u[0]);
  return qMul(qEixo([0, 0, 1], endireita + giro), q);
}
const INCLINA = qMul(qEixo([1, 0, 0], -0.42), qEixo([0, 1, 0], 0.38));

// Ícone parado do dado (usado nos botões da folha Dados).
export function iconeDado(canvas, lados) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth || 72, h = canvas.clientHeight || 72;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  const face = lados - 1;
  desenhar(ctx, lados, qMul(INCLINA, qFace(lados, face, 0)), { x: w / 2, y: h / 2, r: Math.min(w, h) * 0.47, alfaNum: 1 });
}

const calmo = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const aleat = () => unit([Math.random() - .5, Math.random() - .5, Math.random() - .5]);

// Rola o dado na tela: gira no ar, quica e para com a face sorteada. Resolve com o número.
export function rolarDado(palco, lados, valor) {
  return new Promise((pronto) => {
    palco.innerHTML = `<div class="d3-cena"><canvas class="d3-tela"></canvas><div class="d3-res" hidden><span>d${lados}</span><b>${valor}</b></div></div>`;
    const tela = palco.querySelector("canvas"), res = palco.querySelector(".d3-res");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.min(innerWidth, 420), H = Math.min(innerHeight * .55, 380);
    tela.style.width = W + "px"; tela.style.height = H + "px"; tela.width = W * dpr; tela.height = H * dpr;
    const ctx = tela.getContext("2d"); ctx.scale(dpr, dpr);
    const r = Math.min(W, H) * 0.26, chao = H * 0.66;
    const alvoI = valor - 1, alvo = qMul(INCLINA, qFace(lados, alvoI, (Math.random() - .5) * 0.2));
    const eixo = aleat(), q0 = qEixo(aleat(), Math.random() * 6), voltas = 7 + Math.random() * 4;
    const T = calmo() ? 1 : 1500;
    const t0 = performance.now();
    const quadro = (agora) => {
      const t = Math.min(1, (agora - t0) / T);
      // Giro desacelerando; nos últimos 45% o dado assenta na face sorteada.
      const ang = voltas * 2 * Math.PI * (1 - Math.pow(1 - t, 3));
      const livre = qMul(qEixo(eixo, ang), q0);
      const s = Math.max(0, (t - 0.55) / 0.45), e = s * s * (3 - 2 * s);
      const q = qSlerp(livre, alvo, e);
      // Arremesso: entra pelo alto e quica duas vezes no chão.
      let y;
      if (t < 0.4) { const u = t / 0.4; y = chao - (1 - u * u) * H * 0.55; }
      else if (t < 0.7) { const u = (t - 0.4) / 0.3; y = chao - 4 * u * (1 - u) * H * 0.14; }
      else { const u = (t - 0.7) / 0.3; y = chao - 4 * u * (1 - u) * H * 0.04 * (1 - u); }
      const x = W / 2 + (1 - t) * (1 - t) * W * 0.18;
      ctx.clearRect(0, 0, W, H);
      const alt = Math.max(0, (chao - y) / (H * 0.55));
      ctx.fillStyle = `rgba(0,0,0,${0.35 - alt * 0.2})`;
      ctx.beginPath(); ctx.ellipse(x, chao + r * 0.95, r * (0.95 - alt * 0.35), r * (0.22 - alt * 0.08), 0, 0, Math.PI * 2); ctx.fill();
      desenhar(ctx, lados, q, { x, y, r, destaque: t >= 1 ? alvoI : -1 });
      if (t < 1) requestAnimationFrame(quadro);
      else { res.hidden = false; navigator.vibrate?.(20); pronto(valor); }
    };
    requestAnimationFrame(quadro);
  });
}

// Moeda em CSS 3D: Cara = galo, Coroa = coroa. Gira no ar e cai com o lado sorteado para cima.
export function jogarMoeda(palco, cara) {
  return new Promise((pronto) => {
    palco.innerHTML = `<div class="d3-cena"><div class="moeda3d-palco"><div class="moeda3d">
        <div class="m-face m-cara"><img src="img/icone.svg" alt=""><span>Cara</span></div>
        <div class="m-face m-coroa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 18h18M4 18l-1-10 5 4 4-7 4 7 5-4-1 10"/></svg><span>Coroa</span></div>
      </div><div class="moeda3d-sombra"></div></div>
      <div class="d3-res" hidden><span>Moeda</span><b>${cara ? "Cara" : "Coroa"}</b></div></div>`;
    const m = palco.querySelector(".moeda3d"), sombra = palco.querySelector(".moeda3d-sombra"), res = palco.querySelector(".d3-res");
    const fim = () => { res.hidden = false; navigator.vibrate?.(20); pronto(cara); };
    const final = (cara ? 0 : 180) + 360 * 6;
    if (calmo() || !m.animate) { m.style.transform = `rotateX(${final}deg)`; return fim(); }
    const dur = 1500, ease = "cubic-bezier(.2,.7,.25,1)";
    m.animate([
      { transform: "translateY(0) rotateX(0deg) scale(1)" },
      { transform: `translateY(-190px) rotateX(${final * .55}deg) scale(1.15)`, offset: .45 },
      { transform: `translateY(0) rotateX(${final - 20}deg) scale(1)`, offset: .82 },
      { transform: `translateY(-14px) rotateX(${final - 6}deg) scale(1)`, offset: .91 },
      { transform: `translateY(0) rotateX(${final}deg) scale(1)` }
    ], { duration: dur, easing: ease, fill: "forwards" });
    sombra.animate([{ transform: "scale(1)", opacity: .45 }, { transform: "scale(.55)", opacity: .2, offset: .45 }, { transform: "scale(1)", opacity: .45, offset: .82 }, { transform: "scale(1)", opacity: .45 }],
      { duration: dur, easing: ease, fill: "forwards" });
    setTimeout(fim, dur);
  });
}
export { dado as poliedro };
