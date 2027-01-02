import type { Lang } from "../shared/lang";
import { SAYS } from "../shared/evidence";
import type { Light } from "./data";

const en = {
  ...SAYS.en,
  lead: "Choose a future, and walk back to today. Each lamp is a step on the way.",
  steps: [
    "Choose a future. It stands at the far end of the road.",
    "Walk back to today, one step at a time.",
    "At the end, choose a step to look out for.",
  ],
  futures: "Futures to start from",
  start: "Start in this future",
  /** One line for each kind of lamp. */
  lamps: {
    burns: "Burning: a checked signal shows that this happened.",
    waits: "Flickering: a record may show this, and waits for its check.",
    dark: "Dark: we have no signal of this yet.",
  } as Record<Light, string>,
  lampPrediction:
    "Dark: this step is itself a prediction, and no signal can light it.",
  /** What a screen reader says after the name of a sign. */
  states: { burns: "burning", waits: "flickering", dark: "dark" } as Record<
    Light,
    string
  >,
  red: "The barrier with the red lantern is the warning that this future isn't coming.",
  order:
    "We imagined the steps and their order. Lamps don't have to light up in a row, and most are still dark.",
  end: "The far end of the road",
  scene: "Imagine:",
  sign: (i: number, n: number) => `Step ${i} of ${n}, from the future`,
  against: "The warning that it isn't coming",
  today: "Today",
  shows: "The signal that lights it",
  but: "What it doesn't show:",
  waiting: (n: number) =>
    n === 1
      ? "It flickers: a record may show it, and waits for a full check."
      : `It flickers: ${n} records may show it, and wait for a full check.`,
  more: (n: number) =>
    n === 1
      ? "One more record waits for a full check."
      : `${n} more records wait for a full check.`,
  first: "Why it comes before the next step:",
  whyNo: "Why it would matter:",
  predicted:
    "This step is itself a prediction, so no signal can light it. Here is what the records say.",
  records: "See the records",
  next: "Towards today",
  before: "Towards the future",
  stops: "Stops on the road",
  look: "Which step would you look out for this year?",
  chosen: "If you see this, tell somebody. We don't save what you choose.",
  again: "Back to all futures",
  how: "How this works",
  about:
    "Backcasting starts in a future and works back to today. It usually starts from a future that people want. We start from predictions, wanted or not. Signposts are events that show which way things are going. We use both to ask what we would see on the way.",
  method: (by: string, year: number) =>
    `${by} gave backcasting its name, in ${year}:`,
  idea: "Amory Lovins described the idea in the 1970s.",
  also: "We also read:",
  asText: "Text",
  asView: "Picture",
  noView: "This browser can't draw the road, so here is everything as text.",
  empty:
    "The predictions behind this lens were withdrawn. It needs a new edition.",
};
const pt: typeof en = {
  ...SAYS["pt-BR"],
  lead: "Escolha um futuro e volte até hoje. Cada lâmpada é um passo no caminho.",
  steps: [
    "Escolha um futuro. Ele fica no fim da estrada.",
    "Volte até hoje, um passo de cada vez.",
    "No final, escolha um passo para acompanhar.",
  ],
  futures: "Futuros para começar",
  start: "Começar neste futuro",
  lamps: {
    burns: "Acesa: um sinal checado mostra que isso aconteceu.",
    waits: "Piscando: um registro talvez mostre isso, e espera a checagem.",
    dark: "Apagada: ainda não temos um sinal disso.",
  },
  lampPrediction:
    "Apagada: este passo também é uma previsão, e nenhum sinal acende a luz.",
  states: { burns: "acesa", waits: "piscando", dark: "apagada" },
  red: "A barreira com a lanterna vermelha é o aviso de que esse futuro não vem.",
  order:
    "Nós imaginamos os passos e a ordem. As luzes não precisam acender em fila, e a maioria ainda está apagada.",
  end: "O fim da estrada",
  scene: "Imagine:",
  sign: (i, n) => `Passo ${i} de ${n}, a partir do futuro`,
  against: "O aviso de que esse futuro não vem",
  today: "Hoje",
  shows: "O sinal que acende a luz",
  but: "O que ele não mostra:",
  waiting: (n) =>
    n === 1
      ? "Piscando: um registro talvez mostre, e espera a checagem completa."
      : `Piscando: ${n} registros talvez mostrem, e esperam a checagem completa.`,
  more: (n) =>
    n === 1
      ? "Mais um registro espera a checagem completa."
      : `Mais ${n} registros esperam a checagem completa.`,
  first: "Por que vem antes do próximo passo:",
  whyNo: "Por que isso pesaria:",
  predicted:
    "Este passo também é uma previsão, então nenhum sinal acende a luz. Veja o que dizem os registros.",
  records: "Ver os registros (em inglês)",
  next: "Rumo a hoje",
  before: "Rumo ao futuro",
  stops: "Paradas da estrada",
  look: "Em qual passo você ficaria de olho este ano?",
  chosen: "Se você vir isso, conte para alguém. Não guardamos sua escolha.",
  again: "Voltar a todos os futuros",
  how: "Como funciona",
  about:
    "O backcasting começa em um futuro e volta até hoje. Ele costuma partir de um futuro que as pessoas querem. Nós partimos de previsões, desejadas ou não. Os sinais são acontecimentos que mostrariam para onde vamos. Juntamos os dois para perguntar o que veríamos no caminho.",
  method: (by, year) => `Quem deu nome ao backcasting foi ${by}, em ${year}:`,
  idea: "Amory Lovins descreveu a ideia nos anos 1970.",
  also: "Também lemos:",
  asText: "Texto",
  asView: "Imagem",
  noView:
    "Este navegador não consegue desenhar a estrada, então aqui está tudo em texto.",
  empty:
    "As previsões por trás desta lente foram retiradas. Ela precisa de uma nova edição.",
};
export type Texts = typeof en;
export const WORDS: Record<Lang, Texts> = { en, "pt-BR": pt };
