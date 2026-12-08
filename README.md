# GATHERING CCÓ

Site para acompanhar os torneios locais de **Magic: The Gathering** da turma de Chapecó: jogadores, torneios, partidas e o pódio de cada torneio.

> Status: **base do projeto**. As funcionalidades ainda vão ser descritas e construídas.

## Stack

- Site estático (HTML, CSS e JavaScript puro) publicado no **GitHub Pages**
- **Firebase Authentication** com login Google
- **Cloud Firestore** como banco de dados
- Firebase JS SDK carregado por CDN (sem build, sem npm)

## Estrutura

```
index.html              página inicial
css/style.css           estilos
js/firebase-config.js   configuração pública do Firebase (placeholders)
js/app.js               inicia o Firebase e o login
firestore.rules         rascunho das regras de segurança
.nojekyll               faz o GitHub Pages servir os arquivos como estão
```

## Dados (proposta inicial)

| Coleção     | O que guarda                               |
|-------------|--------------------------------------------|
| `jogadores` | nome, apelido, foto                        |
| `torneios`  | nome, data, formato, participantes         |
| `partidas`  | torneio, rodada, jogadores, resultado      |
| `admins`    | um documento por uid de quem pode editar   |

O ranking e o pódio são **calculados** a partir das partidas, sem coleção própria.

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
