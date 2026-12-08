# GATHERING CCÓ

Site para acompanhar os torneios locais de **Magic: The Gathering** da turma de Chapecó: jogadores, torneios, partidas e o pódio de cada torneio.

> Status: **primeira versão do app**. Sem o Firebase configurado, o site roda em **modo demonstração** (dados só no navegador, você é admin), bom para testar.

## O que já faz

- Espaço separado para cada formato: Commander 500, Commander Precon, Premodern e Pauper.
- Eventos com inscrição (deck, valor da lista, link), pareamento **suíço**, **power pods** ou **aleatório**.
- Commander em mesas de 4 (3 ou 5 quando não fecha), com ordem de assentos sorteada; 1x1 melhor de 3 com bye.
- Pontuação: vitória 4, empate 2 (quem morreu antes do fim 1), derrota 1, bye 4.
- **Rival**: perdeu 3 vezes seguidas para alguém, ele vira seu rival; vencer o rival dá bônus (padrão +1) e encerra a rivalidade.
- Top 4 e campeão com pódio (mesa final no Commander; semifinal e final no 1x1).
- **Ligas**: várias edições somam no ranking anual, com linha de corte e criação da final anual com o top N.
- Precon: desempenho por deck e ban automático estilo Liga Preconauta (24+ jogos e 33,33%+ de vitórias).
- Commander 500: aviso quando a lista passa de R$ 500.
- Perfil do jogador: estatísticas por formato, comandantes jogados, rivais, confronto direto e conquistas automáticas.
- Meu perfil (login Google): nome de usuário, foto, listas salvas (link da LigaMagic obrigatório) e pedido de inscrição que o admin aprova.
- Validação das listas pela Scryfall: legalidade, número de cartas, cópias, comandante e identidade de cor.
- Cronômetro da rodada (padrão 1h30, ajustável), penalidades, compartilhar no WhatsApp (texto e imagem do pódio), CSV e backup.
- Mesa casual: contador de vida com tempo de jogo no centro; não conta para o competitivo.

## Stack

- Site estático (HTML, CSS e JavaScript puro) publicado no **GitHub Pages**
- **Firebase Authentication** com login Google
- **Cloud Firestore** como banco de dados
- Firebase JS SDK carregado por CDN (sem build, sem npm)

## Estrutura

```
index.html              página única (as telas são trocadas pelo #endereço)
css/style.css           estilos
js/firebase-config.js   configuração pública do Firebase (placeholders)
js/dados.js             Firestore + login Google, ou localStorage no modo demonstração
js/formatos.js          formatos, regras e tabela de pontos
js/regras.js            pontuação, classificação, rivais, rankings, ban de precon
js/pareamento.js        suíço, power pods, aleatório, bye, top 4
js/perfil.js            meu perfil, listas salvas, pedidos
js/scryfall.js          validação de listas
js/mesa.js              mesa casual (contador de vida)
js/compartilhar.js      WhatsApp, imagem do pódio, CSV
js/app.js               telas
tests/                  testes (node tests/regras.test.mjs e node tests/scryfall.test.mjs)
firestore.rules         rascunho das regras de segurança
.nojekyll               faz o GitHub Pages servir os arquivos como estão
```

## Dados (proposta inicial)

| Coleção     | O que guarda                               |
|-------------|--------------------------------------------|
| `jogadores` | nome, apelido                              |
| `ligas`     | formato, nome, ano, como somar, vagas na final |
| `eventos`   | formato, liga, data, pareamento, inscritos, rodadas com mesas e resultados |
| `pedidos`   | pedidos de inscrição e de vínculo de conta |
| `casuais`   | partidas da mesa casual                    |
| `admins`    | um documento por uid de quem pode editar   |

Classificação, ranking anual, rivais e pódio são **calculados** a partir dos resultados, sem coleção própria.

## Regras de acesso

- Todo mundo pode **ler**.
- Só **admins** podem escrever (quem tem documento em `admins/{uid}`).
- Nenhum segredo vai para o código: a config do Firebase é pública por natureza; a proteção está nas regras do Firestore.

## Como configurar o Firebase

1. Crie um projeto em <https://console.firebase.google.com>.
2. Adicione um **App da Web** e copie a configuração para `js/firebase-config.js`.
3. Em **Authentication > Método de login**, ative **Google**.
4. Em **Authentication > Configurações > Domínios autorizados**, adicione `mtciello.github.io`.
5. Crie o **Firestore** e cole o conteúdo de `firestore.rules` na aba **Regras**.
6. Faça login no site uma vez, copie seu **UID** em Authentication > Usuários e crie o documento `admins/<seu UID>` no Firestore (pode ser vazio).

## Rodar localmente

Os módulos JS precisam de um servidor (abrir o arquivo direto não funciona):

```
python3 -m http.server 8000
```

e acesse <http://localhost:8000>.

## Publicar uma versão nova

Antes de cada commit que muda o site, rode `sh tools/versao.sh`. Ele troca a versão nos endereços dos arquivos para o navegador não ficar com a versão antiga guardada.
