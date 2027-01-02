import { SAYS } from "../shared/evidence";
import type { Lang } from "../shared/lang";
import type { Horizon } from "./time";

interface Place {
  /** On the button that takes you there. */
  go: string;
  /** What it is, as a name. */
  name: string;
  /** What you see there, in the sky. */
  sky: string;
  /** Under it. */
  more: string;
  /** What the picture can't show. */
  but?: string;
}
const en = {
  horizons: {
    first: {
      go: "Ending",
      name: "The way we do it now",
      sky: "The way we do it now",
      more: "It has stood here for a long time. It still gives shade, and it may be losing its fit.",
    },
    second: {
      go: "In between",
      name: "What people try now",
      sky: "The restless night",
      more: "People try things out. Some may keep the old way alive, and some may open a way to the new.",
      but: "Here, the old tree always falls. In life, an old way can also stay.",
    },
    third: {
      go: "Beginning",
      name: "What could be born",
      sky: "What could be born",
      more: "Nothing here is certain. Some of it may already start somewhere today.",
    },
  } satisfies Record<Horizon, Place>,
  lead: "Drag right to move through the night. Touch a light to read it.",
  about:
    "Some lights are predictions from our records. The rest are our own words. Nothing here is certain, and the picture proves nothing. In it, the old tree always falls. In life, an old way can also stay.",
  parts: "Parts of life",
  time: "Time in the valley",
  moments: [
    "Late evening",
    "Sunset",
    "Dusk",
    "Night",
    "Mist before dawn",
    "First light",
    "Sunrise",
    "Clear morning",
  ],
  points: "The lights in the valley",
  miss: "What people could miss:",
  leads: {
    old: "Our reading: it could keep the old way alive",
    new: "Our reading: it could open a way to the new",
    both: "Our reading: it could do either, keep the old way alive or open a way to the new",
  },
  seeds: "Seeds: where it starts today",
  seedFact: "A signal that two AIs or a person have checked",
  seedPrediction: "A prediction that points the same way",
  seedWaits: "We have a sign in mind, and it still waits for its check.",
  seedNone: "We have no seed for this in the records yet. Have you seen one?",
  toYou: "A question for you",
  asText: "Text",
  asView: "Valley",
  close: "Close",
  next: "Next light",
  /** In this lens, our own words can also describe what is already there. */
  ours: "Our own words, not from the records. Some of this may already exist.",
  prediction: "The prediction:",
  steps: [
    "Drag right to move through the night.",
    "Touch a light to read it.",
    "Choose another part of life in the row below the valley.",
  ],
  higher:
    "The higher a line, the more of it is around us. All three are here today",
  /** In this lens, our own words are not always imagined. */
  mine: "Our own words",
  inLife:
    "In the picture the old tree always falls. In life, an old way can also stay.",
  method: (by: string, year: number) =>
    `The method is Three Horizons. ${by} described it in ${year}, for the British government:`,
  methodMore:
    "They adapted a growth model for companies by Baghai, Coley and White, from 1999. They also drew all three horizons as present at once. In 2006 each horizon still had a time span. We leave the dates out.",
  methodLinks: "Read more:",
  noView: "This browser can't draw the valley, so here is everything as text.",
  inFirst: "The way we do it now, and why it may be losing its fit",
  inSecond: "What people try now",
  inThird: "What could be born",
};
const pt: typeof en = {
  horizons: {
    first: {
      go: "Acabando",
      name: "O jeito de hoje",
      sky: "O jeito de hoje",
      more: "Está aqui faz muito tempo. Ainda dá sombra, mas talvez já não sirva tão bem.",
    },
    second: {
      go: "No meio",
      name: "O que as pessoas tentam agora",
      sky: "A noite inquieta",
      more: "As pessoas experimentam. Umas coisas podem manter vivo o jeito antigo, outras podem abrir caminho para o novo.",
      but: "Aqui, a árvore antiga sempre cai. Na vida, um jeito antigo também pode ficar.",
    },
    third: {
      go: "Nascendo",
      name: "O que poderia nascer",
      sky: "O que poderia nascer",
      more: "Nada aqui é certo. Talvez uma parte já esteja começando em algum lugar.",
    },
  },
  lead: "Arraste para a direita e atravesse a noite. Toque em uma luz para ler.",
  about:
    "Algumas luzes são previsões dos nossos registros. As outras são palavras nossas. Nada aqui é certo, e a imagem não prova nada. Nela, a árvore antiga sempre cai. Na vida, um jeito antigo também pode ficar.",
  parts: "Partes da vida",
  time: "O tempo no vale",
  moments: [
    "Fim de tarde",
    "Pôr do sol",
    "Anoitecer",
    "Noite",
    "Névoa antes da aurora",
    "Primeira luz",
    "Nascer do sol",
    "Manhã clara",
  ],
  points: "As luzes do vale",
  miss: "Do que daria saudade:",
  leads: {
    old: "Nossa leitura: poderia manter vivo o jeito antigo",
    new: "Nossa leitura: poderia abrir caminho para o novo",
    both: "Nossa leitura: poderia ir para os dois lados, manter vivo o jeito antigo ou abrir caminho para o novo",
  },
  seeds: "Sementes: onde isso começa hoje",
  seedFact: "Um sinal que duas IAs ou uma pessoa já checaram",
  seedPrediction: "Uma previsão que aponta para o mesmo lado",
  seedWaits: "Temos um sinal em mente, mas ele ainda espera a checagem.",
  seedNone:
    "Ainda não temos uma semente disso nos registros. Você já viu alguma?",
  toYou: "Uma pergunta para você",
  asText: "Texto",
  asView: "Vale",
  close: "Fechar",
  next: "Próxima luz",
  ours: "Palavras nossas, não dos registros. Parte disso talvez já exista.",
  prediction: "A previsão:",
  steps: [
    "Arraste para a direita e atravesse a noite.",
    "Toque em uma luz para ler.",
    "Escolha outra parte da vida na fila abaixo do vale.",
  ],
  higher:
    "Quanto mais alta a linha, mais presente ela está. As três já existem hoje",
  mine: "Palavras nossas",
  inLife:
    "Na imagem a árvore velha sempre cai. Na vida, um jeito antigo também pode ficar.",
  method: (by, year) =>
    `O método se chama Three Horizons (três horizontes). ${by.replace(" and ", " e ")} o descreveram em ${year}, para o governo britânico:`,
  methodMore:
    "Eles adaptaram um modelo de crescimento para empresas, de Baghai, Coley e White, de 1999. E desenharam os três horizontes como presentes ao mesmo tempo. Em 2006, cada horizonte ainda tinha um prazo. Nós deixamos as datas de fora.",
  methodLinks: "Para ler mais (em inglês):",
  noView:
    "Este navegador não consegue desenhar o vale, então aqui está tudo em texto.",
  inFirst: "O jeito de hoje, e por que ele talvez já não sirva tão bem",
  inSecond: "O que as pessoas tentam agora",
  inThird: "O que poderia nascer",
};
export const WORDS = {
  en: { ...SAYS.en, ...en },
  "pt-BR": { ...SAYS["pt-BR"], ...pt },
} satisfies Record<Lang, unknown>;

/** Who took the method further. We opened both. */
export const READ: [name: string, url: string][] = [
  [
    "Andrew Curry and Anthony Hodgson, 2008",
    "https://jfsdigital.org/wp-content/uploads/2014/01/131-A01.pdf",
  ],
  [
    "Bill Sharpe and others, 2016",
    "https://www.ecologyandsociety.org/vol21/iss2/art47/",
  ],
];
