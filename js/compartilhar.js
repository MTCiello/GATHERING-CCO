// Compartilhar resultados (WhatsApp) e exportar dados.
import { aviso } from "./ui.js?v=202612081826";

export async function compartilharTexto(texto) {
  if (navigator.share) {
    try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank", "noopener");
}

// Imagem do pódio desenhada em canvas, pronta para mandar no grupo.
export async function imagemPodio({ titulo, subtitulo, nomes, cor = "#FB6900" }) {
  const c = document.createElement("canvas");
  c.width = 1080; c.height = 1080;
  const g = c.getContext("2d");
  g.fillStyle = "#111111"; g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = cor; g.fillRect(0, 0, 1080, 14);
  g.textAlign = "center"; g.fillStyle = "#f3ece2";
  const logo = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = "img/logo-patch-512.png"; });
  if (logo) g.drawImage(logo, 450, 40, 180, 180);
  else { g.font = "800 46px Manrope, system-ui, sans-serif"; g.fillText("GATHERING CCÓ", 540, 130); }
  g.font = "800 60px Manrope, system-ui, sans-serif"; g.fillText(titulo, 540, 300, 1000);
  g.fillStyle = "#c9bfb2"; g.font = "400 36px Manrope, system-ui, sans-serif"; g.fillText(subtitulo, 540, 355, 1000);
  const degraus = [
    { x: 380, w: 320, h: 380, rot: "1º", nome: nomes[0], cor },
    { x: 50, w: 320, h: 280, rot: "2º", nome: nomes[1], cor: "#2b2724" },
    { x: 710, w: 320, h: 200, rot: "3º/4º", nome: [nomes[2], nomes[3]].filter(Boolean).join(" · "), cor: "#2b2724" }
  ];
  for (const d of degraus) {
    if (!d.nome) continue;
    const y = 1000 - d.h;
    g.fillStyle = d.cor; g.fillRect(d.x, y, d.w, d.h);
    g.fillStyle = d.cor === cor ? "#111111" : "#f3ece2";
    g.font = "800 72px system-ui, sans-serif"; g.fillText(d.rot, d.x + d.w / 2, y + d.h / 2 + 24);
    g.fillStyle = "#f3ece2"; g.font = "700 40px system-ui, sans-serif";
    g.fillText((d.rot === "1º" ? "🏆 " : "") + d.nome, d.x + d.w / 2, y - 30, d.w + 40);
  }
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  const arquivo = new File([blob], "podio.png", { type: "image/png" });
  if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], text: titulo }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  baixar(blob, "podio.png");
  aviso("Imagem baixada: é só mandar no grupo.");
}

export function baixar(blob, nome) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function csv(linhas) {
  const campo = (v) => { const s = String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  // Ponto e vírgula e BOM para o Excel em português abrir certo.
  return "﻿" + linhas.map((l) => l.map(campo).join(";")).join("\n");
}
