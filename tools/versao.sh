#!/bin/sh
# Troca a versão nos endereços dos arquivos JS e CSS para o navegador baixar tudo de novo após uma publicação.
# Uso: sh tools/versao.sh   (rode antes de cada commit que muda o site)
set -e
cd "$(dirname "$0")/.."
V=$(date +%Y%m%d%H%M)
sed -i -E "s#(from \"\./[a-z-]+\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" js/*.js
sed -i -E "s#(js/app\.js|css/style\.css)(\?v=[0-9]+)?\"#\1?v=$V\"#g" index.html
echo "versão $V"
