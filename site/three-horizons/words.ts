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
}
const en = {
  horizons: {
    first: {
      go: "Ending",
      name: "The way we do it now",
      sky: "The way we do it now",
      more: "It has stood here for a long time. It still gives shade, and it is losing its fit.",
    },
    second: {
      go: "In between",
      name: "What people try now",
      sky: "The restless night",
      more: "People try things out. Some keep the old way alive, and some open a way to the new.",
    },
    third: {
      go: "Beginning",
      name: "What could be born",
      sky: "What could be born",
      more: "Nobody promised it. Some of it may already start, very small, somewhere today.",
    },
  } satisfies Record<Horizon, Place>,
  lead: "An old tree in the last light, and small shoots in the grass. Drag through the night.",
  hint: "Touch a light to read it.",
  about:
    "Some lights are predictions from our records. The rest is imagined. Nothing here is certain, and the picture proves nothing.",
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
    old: "It could keep the old way alive",
    new: "It could open a way to the new",
    both: "It could do either: keep the old alive, or open a way to the new",
  },
  seeds: "Seeds: where it starts today",
  seedFact: "A fact that two AIs or a person have checked",
  seedPrediction: "A prediction that points the same way",
  seedWaits: "We have a sign in mind, and it still waits for its check.",
  seedNone: "We have no seed for this in the records yet. Have you seen one?",
  toYou: "A question for you",
  asText: "Text",
  asView: "Valley",
  close: "Close",
  next: "Next light",
  legend:
    "Solid edge: a prediction from our records. Broken edge: imagined by us.",
  method: (by: string, year: number) =>
    `The method is Three Horizons. ${by} described it in ${year}, for the British government:`,
  methodMore:
    "We follow how it is used since then: all three horizons are here today, in different sizes. It isn't the growth model for companies with the same name.",
  methodLinks: "Read more:",
  noView: "This browser can't draw the valley, so here is everything as text.",
  inFirst: "The way we do it now, and why it is losing its fit",
  inSecond: "What people try now",
  inThird: "What could be born",
};
const pt: typeof en = {
  horizons: {
    first: {
      go: "Acabando",
      name: "O jeito de hoje",
      sky: "O jeito de hoje",
      more: "Está aqui faz muito tempo. Ainda dá sombra, mas já não combina tanto com o mundo em volta.",
    },
    second: {
      go: "No meio",
      name: "O que as pessoas tentam agora",
      sky: "A noite inquieta",
      more: "As pessoas experimentam. Umas coisas mantêm vivo o jeito antigo, outras abrem caminho para o novo.",
    },
    third: {
      go: "Nascendo",
      name: "O que poderia nascer",
      sky: "O que poderia nascer",
      more: "Ninguém prometeu. Talvez uma parte já esteja começando, bem pequena, em algum lugar.",
    },
  },
  lead: "Uma árvore antiga na última luz, e brotos pequenos no capim. Arraste e atravesse a noite.",
  hint: "Toque em uma luz para ler.",
  about:
    "Algumas luzes são previsões dos nossos registros. O resto é imaginado. Nada aqui é certo, e a imagem não prova nada.",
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
    old: "Poderia manter vivo o jeito antigo",
    new: "Poderia abrir caminho para o novo",
    both: "Poderia ir para os dois lados: manter vivo o antigo ou abrir caminho para o novo",
  },
  seeds: "Sementes: onde isso começa hoje",
  seedFact: "Um fato que duas IAs ou uma pessoa já checaram",
  seedPrediction: "Uma previsão que aponta para o mesmo lado",
  seedWaits: "Temos um sinal em mente, mas ele ainda espera a checagem.",
  seedNone:
    "Ainda não temos uma semente disso nos registros. Você já viu alguma?",
  toYou: "Uma pergunta para você",
  asText: "Texto",
  asView: "Vale",
  close: "Fechar",
  next: "Próxima luz",
  legend:
    "Borda cheia: previsão dos nossos registros. Borda tracejada: imaginado por nós.",
  method: (by, year) =>
    `O método se chama Three Horizons (três horizontes). ${by.replace(" and ", " e ")} o descreveram em ${year}, para o governo britânico:`,
  methodMore:
    "Seguimos o jeito como ele é usado desde então: os três horizontes já estão aqui hoje, em tamanhos diferentes. Não é o modelo de crescimento para empresas que tem o mesmo nome.",
  methodLinks: "Para ler mais (em inglês):",
  noView:
    "Este navegador não consegue desenhar o vale, então aqui está tudo em texto.",
  inFirst: "O jeito de hoje, e por que ele já não serve tão bem",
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
