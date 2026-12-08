// Formatos jogados pela turma. Cada um tem seu espaço separado no site.
// tipo: "multi" = mesas de 3 a 5 jogadores (Commander); "1v1" = partidas melhor de 3.

export const FORMATOS = {
  "commander-500": {
    nome: "Commander 500",
    tipo: "multi",
    cor: "#FB6900", sigla: "C500", fundo: "The Ur-Dragon", foto: "Sol Ring",
    resumo: "Commander multiplayer com limite de valor: a lista (sem contar o comandante) precisa custar menos de R$ 500 na LigaMagic.",
    regras: [
      "Regras e banlist oficiais do Commander (cartas banidas e banidas como comandante).",
      "Valor da lista abaixo de R$ 500, sem contar o comandante, pelo menor preço da LigaMagic.",
      "Terrenos básicos não entram na conta.",
      "Confira o preço perto do evento: os valores mudam.",
      "Mesas de 4 jogadores (3 ou 5 quando o número não fecha)."
    ],
    limiteValor: 500,
    links: [
      { nome: "Banlist oficial do Commander", url: "https://magic.wizards.com/pt-br/banned-restricted-list" },
      { nome: "LigaMagic (preços)", url: "https://www.ligamagic.com.br/" }
    ]
  },
  "precon": {
    nome: "Commander Precon",
    tipo: "multi",
    cor: "#007E80", sigla: "PRECON", fundo: "Atraxa, Praetors' Voice", foto: "Command Tower",
    resumo: "Decks pré-construídos de Commander, competitivo, no estilo da Liga Preconauta.",
    regras: [
      "Deck pré-construído oficial, como vem na caixa.",
      "Precons dominantes são banidos por desempenho: no presencial, depois de 24 jogos com 33,33% ou mais de vitórias (como na Liga Preconauta).",
      "Um deck banido continua banido, mesmo que o aproveitamento caia depois.",
      "Mesas de 4 jogadores (3 ou 5 quando o número não fecha)."
    ],
    banPorDesempenho: { jogosMin: 24, winrateMin: 1 / 3 },
    links: [
      { nome: "Preconauta (YouTube)", url: "https://www.youtube.com/@Preconauta" },
      { nome: "Win rate dos precons", url: "https://playgroup.gg/commander/precons" }
    ]
  },
  "premodern": {
    nome: "Premodern",
    tipo: "1v1",
    cor: "#9A8C29", sigla: "PREMODERN", fundo: "Serra Angel", foto: "Dark Ritual",
    resumo: "Cartas das coleções de Fourth Edition até Scourge. Partidas 1x1 melhor de 3.",
    regras: [
      "Coleções da Fourth Edition (1995) até Scourge (2003).",
      "Deck de 60 cartas no mínimo, sideboard de até 15.",
      "Banlist própria do formato (premodernmagic.com)."
    ],
    links: [
      { nome: "Site oficial e banlist", url: "https://premodernmagic.com/" }
    ]
  },
  "modern": {
    nome: "Modern",
    tipo: "1v1",
    cor: "#004853", sigla: "MODERN", fundo: "Tarmogoyf", foto: "Snapcaster Mage",
    resumo: "Cartas da Eighth Edition (2003) em diante. Partidas 1x1 melhor de 3.",
    regras: [
      "Coleções da Eighth Edition e Mirrodin em diante.",
      "Deck de 60 cartas no mínimo, sideboard de até 15.",
      "Banlist oficial da Wizards."
    ],
    links: [
      { nome: "Banlist oficial", url: "https://magic.wizards.com/pt-br/banned-restricted-list" }
    ]
  },
  "prefre": {
    nome: "Prefre",
    tipo: "1v1",
    cor: "#423431", sigla: "PREFRE", fundo: "Shivan Dragon", foto: "Swords to Plowshares",
    resumo: "Variante do Premodern jogada pela turma. Regras a confirmar.",
    regras: ["Regras a definir com a turma."],
    links: []
  },
  "pauper": {
    nome: "Pauper",
    tipo: "1v1",
    cor: "#00B9BD", sigla: "PAUPER", fundo: "Lightning Bolt", foto: "Counterspell",
    resumo: "Só cartas que já foram impressas como comuns. Partidas 1x1 melhor de 3.",
    regras: [
      "Só cartas com versão comum em papel ou MTGO.",
      "Deck de 60 cartas no mínimo, sideboard de até 15.",
      "Banlist oficial da Wizards."
    ],
    links: [
      { nome: "Banlist oficial", url: "https://magic.wizards.com/pt-br/banned-restricted-list" }
    ]
  }
};

// Cards do Início: cada grupo é um cartão; os formatos dentro dele viram linhas.
export const GRUPOS = [
  { id: "commander", nome: "Commander", cor: "#FB6900", fundo: "The Ur-Dragon", foto: "Sol Ring", formatos: ["precon", "commander-500"] },
  { id: "premodern", nome: "Premodern", cor: "#9A8C29", fundo: "Serra Angel", foto: "Dark Ritual", formatos: ["premodern", "prefre"] },
  { id: "modern", nome: "Modern", cor: "#004853", fundo: "Tarmogoyf", foto: "Snapcaster Mage", formatos: ["modern"] },
  { id: "pauper", nome: "Pauper", cor: "#00B9BD", fundo: "Lightning Bolt", foto: "Counterspell", formatos: ["pauper"] }
];

export const PONTOS = { vitoria: 4, empate: 2, derrota: 1, morreuNoEmpate: 1, bye: 4 };

export const PAREAMENTOS = {
  suico: "Suíço (quem tem pontos parecidos joga junto, evitando repetir adversários)",
  power: "Power pods (mesas montadas direto pela classificação)",
  aleatorio: "Aleatório (sorteio a cada rodada)"
};
