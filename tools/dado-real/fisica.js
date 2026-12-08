// Física dos dados (cannon-es), simulada ANTES de mostrar.
// A jogada inteira é calculada de uma vez (leva poucos milissegundos) e gravada quadro a quadro, a 60 por segundo.
// Assim a animação na tela fica lisa mesmo em celular lento, sempre termina em poucos segundos
// e o dado para perto do meio da tela. Se uma jogada demora ou para no canto, tenta outra.
import { World, Body, Plane, Vec3, ConvexPolyhedron, Cylinder, Material, ContactMaterial, Quaternion as CQ } from "cannon-es";

export const FPS = 60;
const SUB = 2; // passos de física por quadro (120 Hz)

function mundo(lim) {
  const m = new World({ gravity: new Vec3(0, -42, 0), allowSleep: false });
  const matDado = new Material("dado"), matChao = new Material("chao");
  m.addContactMaterial(new ContactMaterial(matDado, matChao, { friction: 0.32, restitution: 0.32 }));
  const parede = (n, d) => { const b = new Body({ mass: 0, material: matChao, shape: new Plane() });
    b.quaternion.setFromVectors(new Vec3(0, 0, 1), n); b.position.set(-n.x * d, -n.y * d, -n.z * d); m.addBody(b); };
  parede(new Vec3(0, 1, 0), 0);
  parede(new Vec3(1, 0, 0), lim.x); parede(new Vec3(-1, 0, 0), lim.x);
  parede(new Vec3(0, 0, 1), lim.z); parede(new Vec3(0, 0, -1), lim.z);
  parede(new Vec3(0, -1, 0), lim.teto);
  return { m, matDado };
}

export function formaDado(P, T) {
  return new ConvexPolyhedron({ vertices: P.vs.map((v) => new Vec3(v[0] * T, v[1] * T, v[2] * T)), faces: P.fs.map((f) => f.v) });
}
export function formaMoeda(R, A) { return new Cylinder(R, R, A, 32); }

const ale = (a, b) => a + Math.random() * (b - a);

// Dado: entra pela borda de baixo da tela (perto de quem tocou), voa para o meio girando, quica e para.
function lancarDado(b, lim) {
  b.position.set(ale(-.5, .5) * lim.x, ale(2.5, 3.5), lim.z * 0.8);
  b.velocity.set(ale(-4, 4), ale(4, 7), ale(-11, -8));
  b.angularVelocity.set(ale(-25, 25), ale(-8, 8), ale(-25, 25));
  const q = new CQ(); q.setFromEuler(ale(0, 6.3), ale(0, 6.3), ale(0, 6.3)); b.quaternion.copy(q);
}
// Moeda: sobe girando sobre o próprio eixo e cai perto do meio.
function lancarMoeda(b, lim) {
  b.position.set(ale(-.3, .3), 1.2, lim.z * 0.35);
  b.velocity.set(ale(-1.5, 1.5), ale(15, 18), ale(-4.5, -3));
  b.angularVelocity.set(ale(26, 34) * (Math.random() < .5 ? -1 : 1), ale(-1, 1), ale(-2, 2));
  b.quaternion.setFromEuler(ale(-.2, .2), ale(0, 6.3), 0);
}

// Simula uma jogada. Devolve os quadros [x,y,z,qx,qy,qz,qw] e se parou bem.
function umaJogada(forma, lim, tipo, maxSeg) {
  const { m, matDado } = mundo(lim);
  const b = new Body({ mass: 1, material: matDado, shape: forma, linearDamping: 0.12, angularDamping: tipo === "moeda" ? 0.18 : 0.3 });
  m.addBody(b);
  (tipo === "moeda" ? lancarMoeda : lancarDado)(b, lim);
  const quadros = [];
  let quieto = 0;
  const grava = () => quadros.push([b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]);
  grava();
  for (let k = 1; k <= maxSeg * FPS; k++) {
    for (let s = 0; s < SUB; s++) m.step(1 / (FPS * SUB));
    grava();
    const parado = b.velocity.length() < 0.15 && b.angularVelocity.length() < 0.25 && b.position.y < 2.5;
    quieto = parado ? quieto + 1 : 0;
    if (quieto >= 8) break;
  }
  const ok = quieto >= 8;
  const p = b.position;
  const noMeio = Math.abs(p.x) < lim.x * 0.55 && Math.abs(p.z) < lim.z * 0.45;
  return { quadros, ok, noMeio, seg: quadros.length / FPS };
}

// Tenta algumas jogadas e fica com a primeira que para rápido e perto do meio.
export function jogada(forma, lim, tipo = "dado") {
  let melhor = null;
  for (let t = 0; t < 14; t++) {
    const j = umaJogada(forma, lim, tipo, 3.2);
    if (j.ok && j.noMeio && j.seg <= 2.6) return j;
    const nota = (j.ok ? 0 : 10) + (j.noMeio ? 0 : 5) + j.seg;
    if (!melhor || nota < melhor.nota) melhor = Object.assign(j, { nota });
  }
  return melhor;
}
