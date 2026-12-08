# Dados 3D (js/dado-real.js)

Gerado a partir de `fonte.js` (cena, modelo e textura) e `fisica.js` (física) com esbuild: Three.js 0.187 (MIT) + cannon-es 0.20 (MIT), só o que é usado, minificado.
O site carrega o arquivo só na primeira rolagem de dado ou moeda. Sem WebGL, a Mesa usa o desenho simples de `js/rolagem.js`.

Como funciona: a jogada é simulada inteira antes de aparecer (poucos milissegundos), gravada a 60 quadros por segundo e depois tocada.
Fica com a primeira jogada que para em até 2,6 s perto do meio da tela. O resultado é a face de cima (no d4, o vértice de cima).
No fim a orientação é girada em volta da vertical para o número ficar de pé, e a câmera desce até o dado.

Para gerar de novo: numa pasta fora do repositório, `npm i three@0.187.0 cannon-es@0.20.0 esbuild`,
depois `NM=<pasta>/node_modules sh tools/dado-real/montar.sh` e suba o número `?v=` de `dado-real.js` em `js/mesa.js`.
