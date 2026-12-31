import type { Lang } from "../shared/lang";

const en = {
  lead: (n: number) =>
    `${["Four", "Five", "Six"][n - 4] ?? n} drops of ink, ${["four", "five", "six"][n - 4] ?? n} changes. Touch one and follow the rings.`,
  second: "Now touch another one, and see where the two meet.",
  made: "Made by people and AI, with several rounds of review.",
  about:
    "Some steps are predictions from our records. The rest is imagined. Nothing here is certain.",
  draft: "Draft",
  lenses: "Open Futures, all lenses",
  other: "Português",
  clean: "Clear",
  cleanLong: "Clear the water and start again",
  sound: "Sound",
  asText: "Text",
  asWater: "Water",
  why: "Why we think so:",
  touch: "Touch a point to see what comes next.",
  end: "This wave ends here. What would you add?",
  meet: "Where they meet",
  ours: "Imagined by us. It isn't a prediction from the records.",
  mine: "imagined",
  theirs: "prediction",
  contested: "there are facts against it",
  of: "of",
  noPrint:
    "This browser couldn't make the picture. Try again after closing other pages.",
  known: "A prediction from the Open Futures records",
  level: "Level",
  levels: {
    "no signals yet": "no signals yet",
    speculative: "speculative",
    "early signs": "early signs",
    plausible: "plausible",
    likely: "likely",
  } as Record<string, string>,
  counts: (yes: number, no: number) =>
    yes + no === 0
      ? "We haven't found a fact for or against it yet."
      : `Independent facts for it: ${yes}. Against it: ${no}.`,
  seen: "What two AIs or a person have checked",
  fact: "Fact",
  quote: "Someone's view",
  effects: {
    supports: "points to it",
    weakens: "points against it",
    expects: "expects it to happen",
    context: "background only",
  } as Record<string, string>,
  /** The numbers above count these records too, so the reader has to know. */
  waiting: (n: number, counted: boolean) =>
    (n === 1
      ? "1 record still waits for a full check."
      : `${n} records still wait for a full check.`) +
    (counted ? " The numbers above may include them." : ""),
  none: "None of it has been checked by two AIs or a person yet.",
  all: "See all the evidence",
  back: "Back",
  another: "Another drop",
  keep: "Keep print",
  print: "Your print",
  printHint: "It shows the steps you took.",
  hold: "To save it, hold a finger on the picture, or click it with the right button.",
  share: "Share",
  save: "Save the picture",
  close: "Close",
  method: (by: string, year: number) =>
    `The method is the Futures Wheel, by ${by}, ${year}.`,
  imagined:
    "Solid line: a prediction from our records. Broken line: imagined by us.",
  noWater: "This browser can't draw the water, so here is everything as text.",
  inEnglish: "",
};
const pt: typeof en = {
  lead: (n) =>
    `${["Quatro", "Cinco", "Seis"][n - 4] ?? n} gotas de tinta, ${["quatro", "cinco", "seis"][n - 4] ?? n} mudanças. Toque em uma e siga os anéis.`,
  second: "Agora toque em outra e veja onde as duas se encontram.",
  made: "Feito por pessoas e IA, com várias rodadas de revisão.",
  about:
    "Alguns passos são previsões dos nossos registros. O resto é imaginado. Nada aqui é certo.",
  draft: "Rascunho",
  lenses: "Open Futures, todas as lentes",
  other: "English",
  clean: "Limpar",
  cleanLong: "Limpar a água e começar de novo",
  sound: "Som",
  asText: "Texto",
  asWater: "Água",
  why: "Por que pensamos assim:",
  touch: "Toque em um ponto para ver o que vem depois.",
  end: "Esta onda termina aqui. O que você acrescentaria?",
  meet: "Onde as duas se encontram",
  ours: "Imaginado por nós. Não é uma previsão dos registros.",
  mine: "imaginado",
  theirs: "previsão",
  contested: "há fatos contra",
  of: "de",
  noPrint:
    "Este navegador não conseguiu fazer a imagem. Feche outras páginas e tente de novo.",
  known: "Uma previsão dos registros do Open Futures",
  level: "Nível",
  levels: {
    "no signals yet": "nenhum sinal ainda",
    speculative: "especulativo",
    "early signs": "primeiros sinais",
    plausible: "plausível",
    likely: "provável",
  },
  counts: (yes, no) =>
    yes + no === 0
      ? "Ainda não achamos um fato a favor nem contra."
      : `Fatos independentes a favor: ${yes}. Contra: ${no}.`,
  seen: "O que duas IAs ou uma pessoa já checaram",
  fact: "Fato",
  quote: "Opinião de alguém",
  effects: {
    supports: "aponta para isso",
    weakens: "aponta contra",
    expects: "espera que aconteça",
    context: "só contexto",
  },
  waiting: (n, counted) =>
    (n === 1
      ? "1 registro ainda espera a checagem completa."
      : `${n} registros ainda esperam a checagem completa.`) +
    (counted ? " Os números acima podem incluir esses registros." : ""),
  none: "Nada disso foi checado por duas IAs ou por uma pessoa ainda.",
  all: "Ver todas as evidências (em inglês)",
  back: "Voltar",
  another: "Outra gota",
  keep: "Guardar estampa",
  print: "Sua estampa",
  printHint: "Ela mostra os passos que você deu.",
  hold: "Para salvar, segure o dedo sobre a imagem ou clique nela com o botão direito.",
  share: "Compartilhar",
  save: "Salvar a imagem",
  close: "Fechar",
  method: (by, year) =>
    `O método é a Futures Wheel (roda de futuros), de ${by}, ${year}.`,
  imagined:
    "Linha cheia: previsão dos nossos registros. Linha tracejada: imaginado por nós.",
  noWater:
    "Este navegador não consegue desenhar a água, então aqui está tudo em texto.",
  inEnglish: "em inglês",
};
export const WORDS: Record<Lang, typeof en> = { en, "pt-BR": pt };
