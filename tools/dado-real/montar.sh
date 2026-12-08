#!/bin/sh
# Gera js/dado-real.js (Three.js + cannon-es, só o que é usado, minificado).
# Precisa de: npm i three@0.187.0 cannon-es@0.20.0 esbuild  (numa pasta fora do repositório; passe o caminho em NM)
set -e
cd "$(dirname "$0")/../.."
NM=${NM:-/tmp/npmt/node_modules}
NODE_PATH=$NM "$NM/.bin/esbuild" tools/dado-real/fonte.js --bundle --format=esm --minify --target=es2020 \
  --external:../../js/rolagem.js --outfile=js/dado-real.js --legal-comments=eof
sed -i 's#"\.\./\.\./js/rolagem\.js"#"./rolagem.js"#' js/dado-real.js
ls -la js/dado-real.js
