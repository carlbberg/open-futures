import { SAYS } from "../shared/evidence";
import type { Lang } from "../shared/lang";

interface Layer {
  name: string;
  asks: string;
  /** Who acts at this depth, as the method has it. */
  who: string;
}
const en = {
  lead: "Pick a headline and dive to the story underneath. Then change the story, and see what floats up.",
  about:
    "Some of this is a prediction from our records. The rest is imagined. Nothing here is certain.",
  layers: [
    {
      name: "The surface",
      asks: "What floats on top?",
      who: "Here, people often wait for others to act: the government, the companies.",
    },
    {
      name: "The systems",
      asks: "What makes it happen?",
      who: "Here, groups that work together could change something.",
    },
    {
      name: "The ways of seeing",
      asks: "Why does that look normal?",
      who: "Here, people could change something, and so could the groups they start.",
    },
    {
      name: "The story",
      asks: "What does it all rest on?",
      who: "Here, artists and leaders could change something. Or whoever tells the story.",
    },
  ] as Layer[],
  holds: "How it holds the headline up:",
  self: "We predict this ourselves.",
  imagine: "Imagine:",
  dive: "Dive",
  deeper: "Deeper",
  up: "Up",
  swim: "Swim up",
  topics: "Other headlines",
  again: "Dive again",
  change: "Change the story",
  old: "The first story",
  other: "The other story",
  view: "Which story is at the bottom",
  otherHint:
    "It isn't the right one. It is only another one. Now see what floats above it.",
  before: "With the first story:",
  headline: "An imagined headline. It isn't news.",
  headlineWas: "The prediction was:",
  image: "An image that we chose for the bottom.",
  proverb:
    "Many people know this saying or tale. What we read into it is ours.",
  fact: (effect: string) => `A checked fact, ${effect}.`,
  factBelow: (what: string) =>
    `A checked fact about something below: “${what}”.`,
  next: "Also here:",
  disagree: "These two don't agree with each other.",
  route: "How deep you are",
  hint: "Scroll, drag, or use the arrow keys.",
  hintTouch: "Swipe the picture up to dive.",
  asText: "Text",
  asSea: "Dive",
  method: (by: string, year: number) =>
    `The method is Causal Layered Analysis, by ${by}, ${year}. Other people would find other layers.`,
  source: "Read the original",
  imagined:
    "Solid line: a prediction from our records. Broken line: imagined by us.",
  noSea: "This browser can't draw the sea, so here is everything as text.",
  seaGone:
    "The picture stopped, so here is everything as text. It may come back.",
  withOther: "With another story at the bottom",
  mine: "imagined",
  theirs: "prediction",
};
const pt: typeof en = {
  lead: "Escolha uma manchete e mergulhe até a história lá embaixo. Depois troque a história e veja o que boia.",
  about:
    "Uma parte são previsões dos nossos registros. O resto é imaginado. Nada aqui é certo.",
  layers: [
    {
      name: "A superfície",
      asks: "O que boia em cima?",
      who: "Aqui, muita gente espera que os outros ajam: o governo, as empresas.",
    },
    {
      name: "Os sistemas",
      asks: "O que faz isso acontecer?",
      who: "Aqui, quem poderia mudar algo são grupos que trabalham juntos.",
    },
    {
      name: "Os jeitos de ver",
      asks: "Por que isso parece normal?",
      who: "Aqui, quem poderia mudar algo são as pessoas e os grupos que elas criam.",
    },
    {
      name: "A história",
      asks: "Em que tudo isso se apoia?",
      who: "Aqui, quem poderia mudar algo são artistas e líderes. Ou quem conta a história.",
    },
  ],
  holds: "Como isso sustenta a manchete:",
  self: "Esta previsão é nossa.",
  imagine: "Imagine só:",
  dive: "Mergulhar",
  deeper: "Mais fundo",
  up: "Subir",
  swim: "Voltar à tona",
  topics: "Outras manchetes",
  again: "Mergulhar",
  change: "Trocar a história",
  old: "A primeira história",
  other: "A outra história",
  view: "Qual história está no fundo",
  otherHint:
    "Não é a história certa. É só outra. Agora veja o que boia em cima dela.",
  before: "Com a primeira história:",
  headline: "Uma manchete imaginada. Não é notícia.",
  headlineWas: "A previsão era:",
  image: "Uma imagem que nós escolhemos para o fundo.",
  proverb:
    "Muita gente conhece esse ditado ou conto. A leitura que fazemos dele é nossa.",
  fact: (effect) => `Um fato checado, ${effect}.`,
  factBelow: (what) => `Um fato checado sobre algo mais abaixo: “${what}”.`,
  next: "Também aqui:",
  disagree: "Os dois não concordam entre si.",
  route: "A que profundidade você está",
  hint: "Role, arraste ou use as setas do teclado.",
  hintTouch: "Deslize a imagem para cima e mergulhe.",
  asText: "Texto",
  asSea: "Mergulho",
  method: (by, year) =>
    `O método é a Causal Layered Analysis (análise causal em camadas), de ${by}, ${year}. Outras pessoas achariam outras camadas.`,
  source: "Ler o original (em inglês)",
  imagined:
    "Linha cheia: previsão dos nossos registros. Linha tracejada: imaginado por nós.",
  noSea:
    "Este navegador não consegue desenhar o mar, então aqui está tudo em texto.",
  seaGone: "A imagem parou, então aqui está tudo em texto. Ela pode voltar.",
  withOther: "Com outra história no fundo",
  mine: "imaginado",
  theirs: "previsão",
};
export const WORDS = {
  en: { ...SAYS.en, ...en, language: SAYS.en.other },
  "pt-BR": { ...SAYS["pt-BR"], ...pt, language: SAYS["pt-BR"].other },
} satisfies Record<Lang, unknown>;
