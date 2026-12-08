# Dados 3D (js/dado-real.js)

Gerado a partir de `fonte.js` com esbuild: Three.js 0.187 (MIT) + cannon-es 0.20 (MIT), só o que é usado, minificado.
O site carrega o arquivo só na primeira rolagem de dado ou moeda. Sem WebGL, a Mesa usa o desenho simples de `js/rolagem.js`.

Para gerar de novo: numa pasta fora do repositório, `npm i three@0.187.0 cannon-es@0.20.0 esbuild`,
depois `NM=<pasta>/node_modules sh tools/dado-real/montar.sh` e suba o número `?v=` de `dado-real.js` em `js/mesa.js`.
