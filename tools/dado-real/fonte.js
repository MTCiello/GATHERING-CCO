// Fonte dos dados 3D com WebGL (Three.js) e física (cannon-es).
// Gera js/dado-real.js com: sh tools/dado-real/montar.sh
// Os dados são jogados de verdade: batem no chão e nas paredes da tela e o resultado é a face que para virada para cima.
import {
  WebGLRenderer, NeutralToneMapping, Scene, PerspectiveCamera, DirectionalLight, HemisphereLight, PMREMGenerator, Mesh, PlaneGeometry, ShadowMaterial,
  BufferGeometry, Float32BufferAttribute, MeshPhysicalMaterial, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, PCFShadowMap,
  Vector3, Quaternion, CylinderGeometry, MeshStandardMaterial
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { World, Body, Plane, Vec3, ConvexPolyhedron, Cylinder, Material, ContactMaterial, Quaternion as CQ } from "cannon-es";
import { poliedro } from "../../js/rolagem.js";

const CREME = "#f3ece2", TINTA = "#1d1d1b", LARANJA = "#FB6900";
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const esc = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const n = Math.hypot(...a); return a.map((v) => v / n); };

// ---------- Textura: uma célula por face, com o número gravado ----------
const CEL = 256;
function atlas(lados, rotulos) {
  const fs = poliedro(lados).fs, cols = Math.ceil(Math.sqrt(fs.length + 1)), linhas = Math.ceil((fs.length + 1) / cols);
  const cv = document.createElement("canvas"); cv.width = cols * CEL; cv.height = linhas * CEL;
  const g = cv.getContext("2d");
  g.fillStyle = CREME; g.fillRect(0, 0, cv.width, cv.height);
  // Leve granulado, para a resina não parecer plástico liso.
  const img = g.getImageData(0, 0, cv.width, cv.height);
  for (let k = 0; k < img.data.length; k += 4) { const r = (Math.random() - .5) * 10; img.data[k] += r; img.data[k + 1] += r; img.data[k + 2] += r; }
  g.putImageData(img, 0, 0);
  const tam = { 4: .2, 6: .5, 8: .36, 10: .3, 12: .34, 20: .3 }[lados] * CEL;
  const escrever = (txt, x, y, ang, t) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.font = `800 ${t}px Manrope, system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    // Gravado: sombra clara embaixo e escura em cima.
    g.fillStyle = "rgba(255,255,255,.6)"; g.fillText(txt, 0, t * .03);
    g.fillStyle = TINTA; g.fillText(txt, 0, 0);
    if ((txt === "6" || txt === "9") && lados >= 8) g.fillRect(-t * .22, t * .42, t * .44, t * .07);
    g.restore();
  };
  fs.forEach((f, i) => {
    const cx = (i % cols + .5) * CEL, cy = (Math.floor(i / cols) + .5) * CEL;
    if (lados === 4) {
      // d4: três números por face, um em cada canto; vale o do vértice de cima.
      f.v.forEach((vi, k) => {
        const a = f.cantos2d[k];
        escrever(String(rotulos[vi]), cx + a[0] * CEL * .27, cy - a[1] * CEL * .27, Math.atan2(a[0], a[1]), tam);
      });
    } else escrever(String(rotulos[i]), cx, cy, 0, tam);
  });
  const tx = new CanvasTexture(cv); tx.colorSpace = SRGBColorSpace; tx.anisotropy = 4;
  return { tx, cols, linhas, livre: fs.length };
}

// ---------- Geometria com bordas chanfradas (parecem arredondadas) ----------
function geometria(lados, tamanho) {
  const P = poliedro(lados), { vs, fs } = P;
  const corte = { 4: .12, 6: .1, 8: .1, 10: .09, 12: .08, 20: .08 }[lados];
  const pos = [], nor = [], uv = [];
  // Base 2D de cada face, com o "cima" do número.
  fs.forEach((f) => {
    const n = f.n, up = unit(sub(f.up, f.c)), dir = cruz(up, n);
    const raio = Math.max(...f.v.map((i) => Math.hypot(...sub(vs[i], f.c))));
    f.base = { up, dir, raio };
    f.cantos2d = f.v.map((i) => { const d = sub(vs[i], f.c); return [esc(d, dir) / raio, esc(d, up) / raio].map((x) => x); });
  });
  const cv = (i, f) => vs[i].map((x, k) => (x + (f.c[k] - x) * corte) * tamanho);
  const A = { cols: Math.ceil(Math.sqrt(fs.length + 1)) }; A.linhas = Math.ceil((fs.length + 1) / A.cols);
  const uvCel = (i, d2) => { const c = i % A.cols, l = Math.floor(i / A.cols);
    return [(c + .5 + d2[0] * .46) / A.cols, 1 - (l + .5 - d2[1] * .46) / A.linhas]; };
  const uvLivre = uvCel(fs.length, [0, 0]);
  const tri = (a, b, c, na, nb, nc, ua, ub, uc) => { pos.push(...a, ...b, ...c); nor.push(...na, ...nb, ...nc); uv.push(...ua, ...ub, ...uc); };
  // Faces
  fs.forEach((f, fi) => {
    const pts = f.v.map((i) => cv(i, f));
    const c = f.c.map((x) => x * tamanho);
    const u2 = (p) => { const d = sub(p, c); return [esc(d, f.base.dir) / (f.base.raio * tamanho), esc(d, f.base.up) / (f.base.raio * tamanho)]; };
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
  // Cantos: pequeno polígono no encontro das faces.
  vs.forEach((v, vi) => {
    const em = fs.filter((f) => f.v.includes(vi));
    const vn = unit(v);
    const w = unit(cruz(vn, [0.3, 0.7, 0.1])), w2 = cruz(vn, w);
    const ps = em.map((f) => ({ p: cv(vi, f), n: f.n })).sort((x, y) => { const dx = sub(x.p, v.map((q) => q * tamanho)), dy = sub(y.p, v.map((q) => q * tamanho));
      return Math.atan2(esc(dx, w2), esc(dx, w)) - Math.atan2(esc(dy, w2), esc(dy, w)); });
    const cc = v.map((q) => q * tamanho * (1 - corte * .55));
    for (let k = 0; k < ps.length; k++) { const a = ps[k], b = ps[(k + 1) % ps.length]; tri(cc, b.p, a.p, vn, b.n, a.n, uvLivre, uvLivre, uvLivre); }
  });
  // Garante que todos os triângulos ficam virados para fora.
  for (let k = 0; k < pos.length; k += 9) {
    const a = pos.slice(k, k + 3), b = pos.slice(k + 3, k + 6), c = pos.slice(k + 6, k + 9);
    if (esc(cruz(sub(b, a), sub(c, a)), [a[0] + b[0] + c[0], a[1] + b[1] + c[1], a[2] + b[2] + c[2]]) < 0) {
      for (const arr of [pos, nor]) for (let j = 0; j < 3; j++) { const t = arr[k + 3 + j]; arr[k + 3 + j] = arr[k + 6 + j]; arr[k + 6 + j] = t; }
      const ku = (k / 9) * 6; for (let j = 0; j < 2; j++) { const t = uv[ku + 2 + j]; uv[ku + 2 + j] = uv[ku + 4 + j]; uv[ku + 4 + j] = t; }
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return { geo, P };
}

function corpoFisico(P, tamanho) {
  const vs = P.vs.map((v) => new Vec3(v[0] * tamanho, v[1] * tamanho, v[2] * tamanho));
  return new ConvexPolyhedron({ vertices: vs, faces: P.fs.map((f) => f.v) });
}

// ---------- Cena ----------
function cena(palco) {
  const W = innerWidth, H = innerHeight;
  const tela = document.createElement("canvas"); tela.className = "d3-gl";
  palco.prepend(tela);
  const r = new WebGLRenderer({ canvas: tela, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.setSize(W, H);
  r.toneMapping = NeutralToneMapping; r.toneMappingExposure = 0.95;
  r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
  const s = new Scene();
  const pm = new PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new PerspectiveCamera(34, W / H, 0.1, 100);
  cam.position.set(0, 15, 4.5); cam.lookAt(0, 0, 0.4);
  s.add(new HemisphereLight(0xffffff, 0x444444, 0.6));
  const sol = new DirectionalLight(0xffffff, 2.2); sol.position.set(-5, 14, 6); sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); sol.shadow.radius = 4;
  s.add(sol);
  const chao = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.35 }));
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; s.add(chao);
  // Área visível no chão: as paredes da física ficam na borda da tela.
  const meiaV = Math.tan((cam.fov * Math.PI / 180) / 2) * cam.position.length();
  const lim = { x: meiaV * cam.aspect * 0.86, z: meiaV * 0.78 };
  const mundo = new World({ gravity: new Vec3(0, -38, 0), allowSleep: true });
  const matDado = new Material("dado"), matChao = new Material("chao");
  mundo.addContactMaterial(new ContactMaterial(matDado, matChao, { friction: 0.28, restitution: 0.42 }));
  const parede = (n, d) => { const b = new Body({ mass: 0, material: matChao, shape: new Plane() });
    b.quaternion.setFromVectors(new Vec3(0, 0, 1), n); b.position.set(-n.x * d, -n.y * d, -n.z * d); mundo.addBody(b); };
  parede(new Vec3(0, 1, 0), 0); parede(new Vec3(1, 0, 0), lim.x); parede(new Vec3(-1, 0, 0), lim.x); parede(new Vec3(0, 0, 1), lim.z); parede(new Vec3(0, 0, -1), lim.z);
  parede(new Vec3(0, -1, 0), -14);
  return { r, s, cam, mundo, matDado, lim, pm };
}

function lancar(b, lim) {
  const lado = Math.random() < .5 ? -1 : 1;
  b.position.set(lado * lim.x * 0.85, 4 + Math.random() * 2, (Math.random() - .5) * lim.z);
  b.velocity.set(-lado * (14 + Math.random() * 8), 2 + Math.random() * 3, (Math.random() - .5) * 12);
  b.angularVelocity.set((Math.random() - .5) * 30, (Math.random() - .5) * 30, (Math.random() - .5) * 30);
  const q = new CQ(); q.setFromEuler(Math.random() * 6, Math.random() * 6, Math.random() * 6); b.quaternion.copy(q);
}

// Gira o objeto para a face do resultado olhar para a câmera, com o número de pé na tela.
function virarParaCamera(q, cam, onde, { n, up }) {
  if (!n) return q.clone();
  const olhar = cam.position.clone().sub(onde).normalize();
  const nW = new Vector3(...n).applyQuaternion(q);
  const alinhar = new Quaternion().setFromUnitVectors(nW, olhar);
  let alvo = alinhar.multiply(q.clone());
  if (up) {
    cam.updateMatrixWorld();
    const cimaTela = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const a = new Vector3(...up).applyQuaternion(alvo).projectOnPlane(olhar).normalize();
    const b = cimaTela.projectOnPlane(olhar).normalize();
    const ang = Math.atan2(new Vector3().crossVectors(a, b).dot(olhar), a.dot(b));
    alvo = new Quaternion().setFromAxisAngle(olhar, ang).multiply(alvo);
  }
  return alvo;
}

// Simula até o dado parar; depois traz o dado para o centro, maior, com o resultado virado para cima.
function rodar({ r, s, cam, mundo, pm }, corpos, malhas, ctl, fim, mostraEsc) {
  let ultimo = performance.now(), parado = 0, t = 0, fase = "rola", ap = 0, de = null;
  const encerrar = () => { r.dispose(); pm.dispose(); r.domElement.remove(); };
  ctl.parar = () => { ctl.cancelado = true; };
  const passo = (agora) => {
    if (ctl.cancelado) return encerrar();
    const dt = Math.min(0.033, (agora - ultimo) / 1000); ultimo = agora; t += dt;
    if (fase === "rola") {
      mundo.step(1 / 120, dt, 8);
      corpos.forEach((b, k) => { malhas[k].position.copy(b.position); malhas[k].quaternion.copy(b.quaternion); });
      const quieto = corpos.every((b) => b.velocity.length() < 0.08 && b.angularVelocity.length() < 0.12);
      parado = quieto ? parado + dt : 0;
      if ((parado > 0.2 && t > 0.6) || t > 6) {
        fase = "mostra";
        const mostra = fim() || {};
        de = malhas.map((m) => ({ p: m.position.clone(), q: m.quaternion.clone(), alvo: virarParaCamera(m.quaternion, cam, new Vector3(0, 1.4, 0.2), mostra) }));
        de.t0 = agora;
      }
    } else if (fase === "mostra" && ap < 1) {
      ap = Math.min(1, (agora - de.t0) / 600); const e = 1 - Math.pow(1 - ap, 3);
      malhas.forEach((m, k) => { m.position.lerpVectors(de[k].p, new Vector3(0, 1.4, 0.2), e); m.scale.setScalar(1 + ((mostraEsc ?? 0.4)) * e); m.quaternion.slerpQuaternions(de[k].q, de[k].alvo, e); });
    }
    r.render(s, cam);
    requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// Joga um dado de N lados. Resolve com o número que ficou para cima.
export function jogarDado(palco, lados, ctl = {}) {
  return new Promise((pronto, erro) => {
    let c;
    try { c = cena(palco); } catch (e) { return erro(e); }
    const T = 1.15;
    const { geo, P } = geometria(lados, T);
    const rotulos = lados === 4 ? P.vs.map((_, i) => i + 1) : P.fs.map((_, i) => i + 1);
    const { tx } = atlas(lados, rotulos);
    const mat = new MeshPhysicalMaterial({ map: tx, bumpMap: tx, bumpScale: -1.5, roughness: 0.48, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.55 });
    const m = new Mesh(geo, mat); m.castShadow = true; c.s.add(m);
    const b = new Body({ mass: 1, material: c.matDado, shape: corpoFisico(P, T), linearDamping: 0.05, angularDamping: 0.08 });
    b.sleepSpeedLimit = 0.05; c.mundo.addBody(b); lancar(b, c.lim);
    rodar(c, [b], [m], ctl, () => {
      const q = new Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      let valor;
      let mostra;
      if (lados === 4) {
        let melhor = -1e9; P.vs.forEach((v, i) => { const y = new Vector3(...v).applyQuaternion(q).y; if (y > melhor) { melhor = y; valor = rotulos[i]; mostra = {}; } });
      } else {
        let melhor = -1e9; P.fs.forEach((f, i) => { const y = new Vector3(...f.n).applyQuaternion(q).y; if (y > melhor) { melhor = y; valor = rotulos[i]; mostra = { n: f.n, up: unit(sub(f.up, f.c)) }; } });
      }
      pronto(valor);
      return mostra;
    });
  });
}

// Moeda: cilindro com galo (cara) e coroa. Resolve com true para cara.
export function jogarMoeda(palco, galo, ctl = {}) {
  return new Promise((pronto, erro) => {
    let c;
    try { c = cena(palco); } catch (e) { return erro(e); }
    const R = 1.5, A = 0.16;
    const face = (desenho) => {
      const cv = document.createElement("canvas"); cv.width = cv.height = 512; const g = cv.getContext("2d");
      const gr = g.createRadialGradient(200, 180, 40, 256, 256, 256); gr.addColorStop(0, "#fff8ec"); gr.addColorStop(1, "#dcc9ae");
      g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = LARANJA; g.lineWidth = 34; g.beginPath(); g.arc(256, 256, 236, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = "rgba(29,29,27,.35)"; g.lineWidth = 3; g.beginPath(); g.arc(256, 256, 206, 0, Math.PI * 2); g.stroke();
      desenho(g);
      const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; return t;
    };
    const txCara = face((g) => { if (galo) g.drawImage(galo, 136, 110, 240, 240); g.fillStyle = TINTA; g.font = "800 46px Manrope, sans-serif"; g.textAlign = "center"; g.fillText("CARA", 256, 410); });
    const txCoroa = face((g) => {
      g.strokeStyle = TINTA; g.lineWidth = 16; g.lineJoin = "round"; g.beginPath();
      [[3, 18], [21, 18], null, [4, 18], [3, 8], [8, 12], [12, 5], [16, 12], [21, 8], [20, 18]].forEach((p, k, arr) => {
        if (!p) return; const x = 136 + p[0] * 10, y = 90 + p[1] * 12; (k === 0 || !arr[k - 1]) ? g.moveTo(x, y) : g.lineTo(x, y); });
      g.stroke(); g.fillStyle = TINTA; g.font = "800 46px Manrope, sans-serif"; g.textAlign = "center"; g.fillText("COROA", 256, 410);
    });
    const borda = new MeshStandardMaterial({ color: LARANJA, metalness: 0.55, roughness: 0.32 });
    const mf = (t) => new MeshPhysicalMaterial({ map: t, bumpMap: t, bumpScale: -1, roughness: 0.3, metalness: 0.15, clearcoat: 0.8, clearcoatRoughness: 0.15 });
    const m = new Mesh(new CylinderGeometry(R, R, A, 72, 1), [borda, mf(txCara), mf(txCoroa)]);
    m.castShadow = true; c.s.add(m);
    const b = new Body({ mass: 1, material: c.matDado, shape: new Cylinder(R, R, A, 24), angularDamping: 0.12 });
    c.mundo.addBody(b);
    b.position.set(0, 3, c.lim.z * 0.4);
    b.velocity.set((Math.random() - .5) * 3, 24 + Math.random() * 6, -6 - Math.random() * 3);
    b.angularVelocity.set(22 + Math.random() * 14, (Math.random() - .5) * 2, (Math.random() - .5) * 4);
    rodar(c, [b], [m], ctl, () => {
      const y = new Vector3(0, 1, 0).applyQuaternion(new Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)).y;
      pronto(y >= 0);
      return y >= 0 ? { n: [0, 1, 0], up: [1, 0, 0] } : { n: [0, -1, 0], up: [-1, 0, 0] };
    }, -0.15);
  });
}
