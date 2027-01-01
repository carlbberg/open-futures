import type { Lang } from "../shared/lang";
import { SAYS } from "../shared/evidence";
import type { Light } from "./data";

const en = {
  ...SAYS.en,
  lead: "Choose a future and walk back to today. We imagined the signs and their order.",
  key: "Each lamp is a sign on the way. It burns if a checked fact shows it.",
  futures: "Futures to start from",
  start: "Start in this future",
  legend: "What the lamps say",
  /** One line for each kind of lamp. */
  lamps: {
    burns: "It burns: a checked fact shows this sign.",
    waits: "It flickers: a record may show it, and waits for a full check.",
    dark: "It is dark: we have no fact that shows it yet.",
  } as Record<Light, string>,
  /** What a screen reader says after the name of a sign. */
  states: { burns: "burning", waits: "flickering", dark: "dark" } as Record<
    Light,
    string
  >,
  red: "The barrier with the red lantern is the sign that it isn't coming.",
  order:
    "The signs and their order are ours. Lamps don't have to light up in a row.",
  end: "The far end of the road",
  scene: "Imagine:",
  sign: (i: number, n: number) => `Sign ${i} of ${n}, from the future`,
  against: "The sign that it isn't coming",
  today: "Today",
  shows: "The fact that lights it",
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
    "This sign is itself a prediction, so no fact can light it. Here is what the records say.",
  records: "See the records",
  next: "Towards today",
  before: "Towards the future",
  stops: "Stops on the road",
  look: "Which sign would you look out for this year?",
  lookLead:
    "Look up the road. Every lamp that burns is a sign that a checked fact shows.",
  chosen: "If you see this, tell somebody. We don't save what you choose.",
  again: "Walk another road",
  how: "How this works",
  about:
    "Backcasting starts in a future and works back to today. It usually starts from a future that people want. We start from predictions, wanted or not. Signposts are events that show which way things are going. We use both to ask what we would see on the way.",
  method: (by: string, year: number) =>
    `${by} gave backcasting its name, in ${year}:`,
  idea: "Amory Lovins described the idea in the 1970s.",
  also: "We also read",
  asText: "Text",
  asView: "Picture",
  noView: "This browser can't draw the road, so here is everything as text.",
  empty:
    "The predictions behind this lens were withdrawn. It needs a new edition.",
};
const pt: typeof en = {
  ...SAYS["pt-BR"],
  lead: "Escolha um futuro e volte até hoje. Os sinais e a ordem são imaginação nossa.",
  key: "Cada luz é um sinal no caminho. Ela acende quando um fato checado mostra o sinal.",
  futures: "Futuros para começar",
  start: "Começar neste futuro",
  legend: "O que as luzes dizem",
  lamps: {
    burns: "Acesa: um fato checado mostra esse sinal.",
    waits: "Piscando: um registro talvez mostre, e espera a checagem completa.",
    dark: "Apagada: ainda não temos um fato que mostre isso.",
  },
  states: { burns: "acesa", waits: "piscando", dark: "apagada" },
  red: "A barreira com a lanterna vermelha é o sinal de que esse futuro não vem.",
  order:
    "Os sinais e a ordem são nossos. As luzes não precisam acender em fila.",
  end: "O fim da estrada",
  scene: "Imagine:",
  sign: (i, n) => `Sinal ${i} de ${n}, a partir do futuro`,
  against: "O sinal de que esse futuro não vem",
  today: "Hoje",
  shows: "O fato que acende a luz",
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
    "Este sinal também é uma previsão, então nenhum fato acende a luz. Veja o que dizem os registros.",
  records: "Ver os registros (em inglês)",
  next: "Rumo a hoje",
  before: "Rumo ao futuro",
  stops: "Paradas da estrada",
  look: "Em qual sinal você ficaria de olho este ano?",
  lookLead:
    "Olhe a estrada. Cada luz acesa é um sinal que um fato checado mostra.",
  chosen: "Se você vir isso, conte para alguém. Não guardamos sua escolha.",
  again: "Andar por outra estrada",
  how: "Como funciona",
  about:
    "O backcasting começa em um futuro e volta até hoje. Ele costuma partir de um futuro que as pessoas querem. Nós partimos de previsões, desejadas ou não. Os sinais são acontecimentos que mostrariam para onde vamos. Juntamos os dois para perguntar o que veríamos no caminho.",
  method: (by, year) => `Quem deu nome ao backcasting foi ${by}, em ${year}:`,
  idea: "Amory Lovins descreveu a ideia nos anos 1970.",
  also: "Também lemos",
  asText: "Texto",
  asView: "Imagem",
  noView:
    "Este navegador não consegue desenhar a estrada, então aqui está tudo em texto.",
  empty:
    "As previsões por trás desta lente foram retiradas. Ela precisa de uma nova edição.",
};
export type Texts = typeof en;
export const WORDS: Record<Lang, Texts> = { en, "pt-BR": pt };
