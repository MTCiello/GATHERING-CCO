// Fonte dos dados 3D com WebGL (Three.js) e física (cannon-es).
// Gera js/dado-real.js com: sh tools/dado-real/montar.sh
// A jogada é simulada antes (fisica.js) e depois tocada quadro a quadro: lisa em qualquer aparelho, curta e sempre no meio da tela.
// O resultado é a face que parou virada para cima (no d4, o número do vértice de cima). No fim a câmera chega perto do dado.
import {
  WebGLRenderer, NeutralToneMapping, Scene, PerspectiveCamera, DirectionalLight, HemisphereLight, PMREMGenerator, Mesh, PlaneGeometry,
  MeshBasicMaterial, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, CanvasTexture, SRGBColorSpace,
  Vector3, Quaternion, CylinderGeometry
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { jogada, formaDado, formaMoeda, FPS } from "./fisica.js";
import { poliedro } from "../../js/rolagem.js";

const CREME = "#efe6d8", TINTA = "#1d1d1b", LARANJA = "#FB6900";
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };
const Y = new Vector3(0, 1, 0);

// ---------- Números: faces opostas somam N+1, como num dado de verdade ----------
function numerar(P, lados) {
  if (lados === 4) return P.vs.map((_, i) => i + 1);
  const rot = new Array(P.fs.length).fill(0), feitas = new Set();
  let k = 1;
  P.fs.forEach((f, i) => {
    if (feitas.has(i)) return;
    const o = P.fs.findIndex((g, j) => j !== i && esc(g.n, f.n) < -0.999);
    rot[i] = k; feitas.add(i);
    if (o >= 0) { rot[o] = lados + 1 - k; feitas.add(o); }
    k++;
  });
  return rot;
}

// ---------- Textura: uma célula por face, com o número gravado ----------
const CEL = 256;
function atlas(P, lados, rotulos) {
  const fs = P.fs, cols = Math.ceil(Math.sqrt(fs.length + 1)), linhas = Math.ceil((fs.length + 1) / cols);
  const cv = document.createElement("canvas"); cv.width = cols * CEL; cv.height = linhas * CEL;
  const g = cv.getContext("2d");
  g.fillStyle = CREME; g.fillRect(0, 0, cv.width, cv.height);
  // Leve granulado, para a resina não parecer plástico liso.
  const img = g.getImageData(0, 0, cv.width, cv.height);
  for (let k = 0; k < img.data.length; k += 4) { const r = (Math.random() - .5) * 8; img.data[k] += r; img.data[k + 1] += r; img.data[k + 2] += r; }
  g.putImageData(img, 0, 0);
  // Mapa de relevo à parte: branco = alto, número = baixo (gravado).
  const bv = document.createElement("canvas"); bv.width = cv.width; bv.height = cv.height;
  const b = bv.getContext("2d"); b.fillStyle = "#fff"; b.fillRect(0, 0, bv.width, bv.height);
  const tam = { 4: .24, 6: .56, 8: .42, 10: .36, 12: .4, 20: .34 }[lados] * CEL;
  const escrever = (txt, x, y, ang, t) => {
    for (const [ctx, cor, borra] of [[g, TINTA, 0], [b, "#000", 2]]) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      ctx.font = `800 ${t}px Manrope, system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.filter = borra ? `blur(${borra}px)` : "none";
      ctx.fillStyle = cor; ctx.fillText(txt, 0, 0);
      if ((txt === "6" || txt === "9") && lados >= 6 && lados !== 6) ctx.fillRect(-t * .2, t * .4, t * .4, t * .07);
      ctx.restore();
    }
  };
  fs.forEach((f, i) => {
    const cx = (i % cols + .5) * CEL, cy = (Math.floor(i / cols) + .5) * CEL;
    if (lados === 4) {
      // d4: um número em cada canto da face, de pé apontando para o canto; vale o do vértice de cima.
      f.v.forEach((vi, k) => {
        const a = f.cantos2d[k];
        escrever(String(rotulos[vi]), cx + a[0] * CEL * .25, cy - a[1] * CEL * .25, Math.atan2(a[0], a[1]), tam);
      });
    } else escrever(String(rotulos[i]), cx, cy, 0, tam);
  });
  const tx = new CanvasTexture(cv); tx.colorSpace = SRGBColorSpace; tx.anisotropy = 8;
  const rel = new CanvasTexture(bv); rel.anisotropy = 8;
  return { tx, rel };
}

// ---------- Geometria com bordas chanfradas (parecem arredondadas) ----------
function geometria(P, lados, tamanho) {
  const { vs, fs } = P;
  const corte = { 4: .1, 6: .12, 8: .1, 10: .09, 12: .08, 20: .08 }[lados];
  const pos = [], nor = [], uv = [];
  // Base 2D de cada face, com o "cima" do número.
  fs.forEach((f) => {
    const n = f.n, up0 = sub(f.up, f.c);
    const up = unit(sub(up0, n.map((x) => x * esc(up0, n)))), dir = cruz(up, n);
    const raio = Math.max(...f.v.map((i) => Math.hypot(...sub(vs[i], f.c))));
    f.base = { up, dir, raio };
    f.cantos2d = f.v.map((i) => { const d = sub(vs[i], f.c); return [esc(d, dir) / raio, esc(d, up) / raio]; });
  });
  const cv = (i, f) => vs[i].map((x, k) => (x + (f.c[k] - x) * corte) * tamanho);
  const cols = Math.ceil(Math.sqrt(fs.length + 1)), linhas = Math.ceil((fs.length + 1) / cols);
  const uvCel = (i, d2) => { const c = i % cols, l = Math.floor(i / cols);
    return [(c + .5 + d2[0] * .47) / cols, 1 - (l + .5 - d2[1] * .47) / linhas]; };
  const uvLivre = uvCel(fs.length, [0, 0]);
  const tri = (a, b, c, na, nb, nc, ua, ub, uc) => {
    // Sempre virado para fora.
    if (esc(cruz(sub(b, a), sub(c, a)), [a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]]) < 0) { [b, c] = [c, b]; [nb, nc] = [nc, nb]; [ub, uc] = [uc, ub]; }
    pos.push(...a, ...b, ...c); nor.push(...na, ...nb, ...nc); uv.push(...ua, ...ub, ...uc);
  };
  // Faces
  fs.forEach((f, fi) => {
    const pts = f.v.map((i) => cv(i, f)), c = f.c.map((x) => x * tamanho), r = f.base.raio * tamanho;
    const u2 = (p) => { const d = sub(p, c); return [esc(d, f.base.dir) / r, esc(d, f.base.up) / r]; };
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length];
      tri(c, a, b, f.n, f.n, f.n, uvCel(fi, [0, 0]), uvCel(fi, u2(a)), uvCel(fi, u2(b)));
    }
  });
  // Arestas: tira entre as duas faces vizinhas, com normais misturadas (dá o brilho de borda arredondada).
  const vistas = new Set();
  fs.forEach((f, fi) => f.v.forEach((a, k) => {
    const b = f.v[(k + 1) % f.v.length], chave = Math.min(a, b) + ":" + Math.max(a, b);
    if (vistas.has(chave)) return; vistas.add(chave);
    const g = fs.find((o, oi) => oi !== fi && o.v.includes(a) && o.v.includes(b));
    const a1 = cv(a, f), b1 = cv(b, f), a2 = cv(a, g), b2 = cv(b, g);
    tri(a1, a2, b2, f.n, g.n, g.n, uvLivre, uvLivre, uvLivre);
    tri(a1, b2, b1, f.n, g.n, f.n, uvLivre, uvLivre, uvLivre);
  }));
  // Cantos: leque no encontro das faces, fechando o buraco entre as tiras.
  vs.forEach((v, vi) => {
    const em = fs.filter((f) => f.v.includes(vi));
    const vn = unit(v), w = unit(cruz(vn, Math.abs(vn[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), w2 = cruz(vn, w);
    const ps = em.map((f) => ({ p: cv(vi, f), n: f.n }));
    const ang = (p) => { const d = sub(p, v.map((q) => q * tamanho)); return Math.atan2(esc(d, w2), esc(d, w)); };
    ps.sort((x, y) => ang(x.p) - ang(y.p));
    const cc = media(ps.map((x) => x.p));
    for (let k = 0; k < ps.length; k++) { const a = ps[k], b = ps[(k + 1) % ps.length]; tri(cc, a.p, b.p, vn, a.n, b.n, uvLivre, uvLivre, uvLivre); }
  });
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return geo;
}
const media = (pts) => [0, 1, 2].map((k) => pts.reduce((s, p) => s + p[k], 0) / pts.length);

// ---------- Cena ----------
function sombraTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(0,0,0,.55)"); gr.addColorStop(.45, "rgba(0,0,0,.3)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}
function cena(palco) {
  const W = palco.clientWidth || innerWidth, H = palco.clientHeight || innerHeight;
  const tela = document.createElement("canvas"); tela.className = "d3-gl";
  palco.prepend(tela);
  const r = new WebGLRenderer({ canvas: tela, antialias: true, alpha: true, powerPreference: "high-performance" });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(W, H, false);
  r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 1;
  const s = new Scene();
  const pm = new PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new PerspectiveCamera(32, W / H, 0.1, 100);
  cam.position.set(0, 17, 3.4); cam.lookAt(0, 0, 0.35);
  s.add(new HemisphereLight(0xfff6ea, 0x3a3430, 0.9));
  const sol = new DirectionalLight(0xffffff, 2.4); sol.position.set(-4, 10, 6); s.add(sol);
  const contra = new DirectionalLight(0xffe2c4, 0.7); contra.position.set(5, 6, -6); s.add(contra);
  // Área visível no chão: as paredes da física ficam um pouco para dentro da borda da tela.
  const meiaV = Math.tan((cam.fov * Math.PI / 180) / 2) * cam.position.length();
  const lim = { x: meiaV * cam.aspect * 0.86, z: meiaV * 0.8, teto: 11 };
  // Tamanho do dado conforme a tela (menor em celular em pé).
  const T = Math.max(0.62, Math.min(1.1, Math.min(lim.x, lim.z) * 0.3));
  const sombra = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: sombraTex(), transparent: true, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.position.y = 0.01; s.add(sombra);
  return { r, s, cam, lim, pm, T, sombra, W, H };
}

const interp = (qs, t) => {
  const f = Math.min(qs.length - 1, t * FPS), i = Math.floor(f), j = Math.min(qs.length - 1, i + 1), a = f - i;
  const A = qs[i], B = qs[j];
  return { p: new Vector3(A[0] + (B[0] - A[0]) * a, A[1] + (B[1] - A[1]) * a, A[2] + (B[2] - A[2]) * a),
    q: new Quaternion(A[3], A[4], A[5], A[6]).slerp(new Quaternion(B[3], B[4], B[5], B[6]), a) };
};

// Gira toda a jogada em volta do eixo vertical (só a orientação), para o número de cima terminar de pé na tela.
// Girar em volta da vertical não muda nada do que a física fez com o chão.
function endireitar(j, alvoCima) {
  const ult = j.quadros[j.quadros.length - 1];
  const qf = new Quaternion(ult[3], ult[4], ult[5], ult[6]);
  const giro = alvoCima(qf);
  if (!giro) return;
  j.quadros = j.quadros.map((k) => { const q = giro.clone().multiply(new Quaternion(k[3], k[4], k[5], k[6])); return [k[0], k[1], k[2], q.x, q.y, q.z, q.w]; });
}
// Ângulo em volta de Y que leva o vetor v (no chão) até a direção d (no chão).
const giroY = (v, d) => {
  const a = Math.atan2(v.x, v.z), b = Math.atan2(d.x, d.z);
  return new Quaternion().setFromAxisAngle(Y, b - a);
};

// Toca a jogada gravada; no fim aproxima a câmera do dado.
function tocar(c, malha, j, ctl, fim) {
  const { r, s, cam, pm, sombra, T } = c;
  let rodando = true, fechado = false;
  const encerrar = () => { if (fechado) return; fechado = true; sombra.material.map.dispose(); r.dispose(); pm.dispose(); r.domElement.remove(); };
  ctl.parar = () => { ctl.cancelado = true; if (!rodando) encerrar(); };
  const dur = (j.quadros.length - 1) / FPS;
  const camIni = cam.position.clone(), olharIni = new Vector3(0, 0, 0.35);
  let t0 = null, avisou = false, zoom = null;
  const passo = (agora) => {
    if (ctl.cancelado) return encerrar();
    if (t0 === null) t0 = agora;
    const t = (agora - t0) / 1000;
    const { p, q } = interp(j.quadros, Math.min(t, dur));
    malha.position.copy(p); malha.quaternion.copy(q);
    const alt = Math.max(0, p.y - T * 0.7);
    sombra.position.set(p.x, 0.01, p.z); sombra.scale.setScalar(T * (2.6 + alt * 0.35)); sombra.material.opacity = Math.max(0.15, 1 - alt / 6);
    if (t >= dur) {
      if (!zoom) {
        // Câmera desce sobre o dado, inclinada (~28°), e deixa o dado acima do cartão do resultado.
        const tg = Math.tan((cam.fov * Math.PI / 180) / 2), H = c.H;
        const fr = Math.min(0.3, 0.5 * cam.aspect);              // diâmetro do dado / altura da tela
        const d = T / (tg * fr);
        const topoCartao = H - Math.max(0.12 * H, 72) - 124;     // onde começa o cartão, em px
        const yc = Math.min(0.42, (topoCartao - 16) / H - fr / 2); // centro do dado, fração da altura
        const desloc = (0.5 - yc) * 2 * d * tg / 0.88;
        const olhar = p.clone().add(new Vector3(0, 0, desloc));
        zoom = { t: t, de: camIni, para: p.clone().add(new Vector3(0, d * 0.88, d * 0.47)), olharPara: olhar };
      }
      const e = Math.min(1, (t - zoom.t) / 0.55), k = 1 - Math.pow(1 - e, 3);
      cam.position.lerpVectors(zoom.de, zoom.para, k);
      cam.lookAt(new Vector3().lerpVectors(olharIni, zoom.olharPara, k));
      if (e >= 1 && !avisou) { avisou = true; fim(); }
    }
    r.render(s, cam);
    if (!avisou || t < dur + 0.6) requestAnimationFrame(passo); else rodando = false;
  };
  requestAnimationFrame(passo);
}

// Joga um dado de N lados. Resolve com o número que ficou para cima.
export function jogarDado(palco, lados, ctl = {}) {
  return new Promise((pronto, erro) => {
    let c;
    try { c = cena(palco); } catch (e) { return erro(e); }
    const P = poliedro(lados), T = c.T;
    const geo = geometria(P, lados, T);
    const rotulos = numerar(P, lados);
    const { tx, rel } = atlas(P, lados, rotulos);
    const mat = new MeshStandardMaterial({ map: tx, bumpMap: rel, bumpScale: 2.2, roughness: 0.38, metalness: 0, envMapIntensity: 0.75 });
    const m = new Mesh(geo, mat); c.s.add(m);
    const j = jogada(formaDado(P, T), c.lim, "dado");
    let valor;
    endireitar(j, (qf) => {
      if (lados === 4) {
        // Vértice de cima vale. Gira para uma das três faces de cima ficar de frente para quem olha (o número dela aponta para o vértice).
        let mv = -1e9; P.vs.forEach((v, i) => { const y = new Vector3(...v).applyQuaternion(qf).y; if (y > mv) { mv = y; valor = rotulos[i]; } });
        let melhor = null;
        P.fs.forEach((f) => { const n = new Vector3(...f.n).applyQuaternion(qf); if (n.y < -0.5) return;
          const g = giroY(n, new Vector3(0, 0, 1)); const ang = Math.abs(2 * Math.acos(Math.min(1, Math.abs(g.w))));
          if (!melhor || ang < melhor.ang) melhor = { g, ang }; });
        return melhor && melhor.g;
      }
      let mf = -1e9, fi = 0; P.fs.forEach((f, i) => { const y = new Vector3(...f.n).applyQuaternion(qf).y; if (y > mf) { mf = y; fi = i; } });
      valor = rotulos[fi];
      const up = new Vector3(...P.fs[fi].base.up).applyQuaternion(qf);
      return giroY(up, new Vector3(0, 0, -1));
    });
    tocar(c, m, j, ctl, () => { geo.dispose(); tx.dispose(); rel.dispose(); mat.dispose(); pronto(valor); });
  });
}

// Moeda: cilindro com galo (cara) e coroa. Resolve com true para cara.
export function jogarMoeda(palco, galo, ctl = {}) {
  return new Promise((pronto, erro) => {
    let c;
    try { c = cena(palco); } catch (e) { return erro(e); }
    const R = c.T * 1.35, A = R * 0.11;
    const face = (desenho) => {
      const cv = document.createElement("canvas"); cv.width = cv.height = 512; const g = cv.getContext("2d");
      const gr = g.createRadialGradient(200, 180, 40, 256, 256, 256); gr.addColorStop(0, "#fff8ec"); gr.addColorStop(1, "#dcc9ae");
      g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = LARANJA; g.lineWidth = 34; g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "rgba(29,29,27,.35)"; g.lineWidth = 3; g.beginPath(); g.arc(256, 256, 206, 0, Math.PI * 2); g.stroke();
      desenho(g);
      const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
    };
    const txCara = face((g) => { if (galo) g.drawImage(galo, 136, 110, 240, 240); g.fillStyle = TINTA; g.font = "800 46px Manrope, sans-serif"; g.textAlign = "center"; g.fillText("CARA", 256, 410); });
    const txCoroa = face((g) => {
      g.strokeStyle = TINTA; g.lineWidth = 16; g.lineJoin = "round"; g.beginPath();
      [[3, 18], [21, 18], null, [4, 18], [3, 8], [8, 12], [12, 5], [16, 12], [21, 8], [20, 18]].forEach((p, k, arr) => {
        if (!p) return; const x = 136 + p[0] * 10, y = 90 + p[1] * 12; (k === 0 || !arr[k - 1]) ? g.moveTo(x, y) : g.lineTo(x, y); });
      g.stroke(); g.fillStyle = TINTA; g.font = "800 46px Manrope, sans-serif"; g.textAlign = "center"; g.fillText("COROA", 256, 410);
    });
    const borda = new MeshStandardMaterial({ color: LARANJA, metalness: 0.5, roughness: 0.35 });
    const mf = (t) => new MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.1, envMapIntensity: 0.8 });
    const m = new Mesh(new CylinderGeometry(R, R, A, 72, 1), [borda, mf(txCara), mf(txCoroa)]);
    c.s.add(m);
    const j = jogada(formaMoeda(R, A), c.lim, "moeda");
    let cara = true;
    endireitar(j, (qf) => {
      cara = new Vector3(0, 1, 0).applyQuaternion(qf).y >= 0;
      // "Cima" do desenho: +X na tampa de cima e -X na de baixo (é como o Three.js mapeia a textura nas tampas do cilindro).
      const up = new Vector3(cara ? 1 : -1, 0, 0).applyQuaternion(qf);
      return giroY(up, new Vector3(0, 0, -1));
    });
    tocar(c, m, j, ctl, () => pronto(cara));
  });
}
