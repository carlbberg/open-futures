import type { Lang } from "../shared/lang";

const en = {
  lead: "Six drops of ink, six changes. Touch one and follow the rings.",
  second: "Now touch another one, and see where the two meet.",
  notice:
    "Draft. An AI wrote what comes next, and no person has approved it yet. These are possibilities, not forecasts.",
  approved: "These are possibilities that we imagined, not forecasts.",
  draft: "Draft",
  other: "Português",
  sound: "Sound",
  asText: "Text",
  asWater: "Water",
  why: "Why?",
  touch: "Touch a point to see what comes next.",
  end: "This wave ends here. What would you add?",
  meet: "Where they meet",
  ours: "Imagined by us. Nobody has measured it.",
  known: "A prediction in Open Futures",
  level: "Evidence so far",
  levels: {
    "no signals yet": "no signals yet",
    speculative: "speculative",
    "early signs": "early signs",
    plausible: "plausible",
    likely: "likely",
  } as Record<string, string>,
  counts: (yes: number, no: number) =>
    yes + no === 0
      ? "Nobody has found a fact for it yet."
      : `Independent facts for it: ${yes}. Against it: ${no}.`,
  seen: "What two AIs or a person have checked",
  fact: "Fact",
  quote: "Somebody says",
  effects: {
    supports: "points to it",
    weakens: "points against it",
    expects: "expects it",
    context: "background, doesn't count",
  } as Record<string, string>,
  waiting: (n: number) =>
    n === 1
      ? "1 record waits for a check. These counts include facts that wait."
      : `${n} records wait for a check. These counts include facts that wait.`,
  none: "None of it has been checked by two AIs or a person yet.",
  all: "See all the evidence",
  back: "Back",
  another: "Another drop",
  keep: "Keep print",
  print: "Your print",
  printHint: "It holds every step you took.",
  hold: "To save it, hold a finger on the picture, or click it with the right button.",
  share: "Share",
  save: "Save the picture",
  close: "Close",
  method: (by: string, year: number) =>
    `The method is the Futures Wheel, by ${by}, ${year}.`,
  imagined: "Imagined futures, not forecasts. An AI wrote the steps.",
  noWater: "This browser can't draw the water, so here is everything as text.",
  inEnglish: "",
};
const pt: typeof en = {
  lead: "Seis gotas de tinta, seis mudanças. Toque em uma e siga os anéis.",
  second: "Agora toque em outra e veja onde as duas se encontram.",
  notice:
    "Rascunho. Uma IA escreveu o que vem depois, e nenhuma pessoa aprovou ainda. São possibilidades, não previsões.",
  approved: "São possibilidades que nós imaginamos, não previsões.",
  draft: "Rascunho",
  other: "English",
  sound: "Som",
  asText: "Texto",
  asWater: "Água",
  why: "Por quê?",
  touch: "Toque em um ponto para ver o que vem depois.",
  end: "Esta onda termina aqui. O que você acrescentaria?",
  meet: "Onde as duas se encontram",
  ours: "Imaginado por nós. Ninguém mediu isso.",
  known: "Uma previsão do Open Futures",
  level: "Evidência até agora",
  levels: {
    "no signals yet": "nenhum sinal ainda",
    speculative: "especulativa",
    "early signs": "primeiros sinais",
    plausible: "plausível",
    likely: "provável",
  },
  counts: (yes, no) =>
    yes + no === 0
      ? "Ninguém achou um fato a favor ainda."
      : `Fatos independentes a favor: ${yes}. Contra: ${no}.`,
  seen: "O que duas IAs ou uma pessoa já checaram",
  fact: "Fato",
  quote: "Alguém diz",
  effects: {
    supports: "aponta para isso",
    weakens: "aponta contra",
    expects: "espera isso",
    context: "contexto, não conta",
  },
  waiting: (n) =>
    n === 1
      ? "1 registro espera checagem. Essas contas incluem fatos que esperam."
      : `${n} registros esperam checagem. Essas contas incluem fatos que esperam.`,
  none: "Nada disso foi checado por duas IAs ou por uma pessoa ainda.",
  all: "Ver toda a evidência (em inglês)",
  back: "Voltar",
  another: "Outra gota",
  keep: "Guardar estampa",
  print: "Sua estampa",
  printHint: "Ela guarda cada passo que você deu.",
  hold: "Para salvar, segure o dedo sobre a imagem ou clique nela com o botão direito.",
  share: "Compartilhar",
  save: "Salvar a imagem",
  close: "Fechar",
  method: (by, year) => `O método é a Futures Wheel, de ${by}, ${year}.`,
  imagined: "Futuros imaginados, não previsões. Uma IA escreveu os passos.",
  noWater:
    "Este navegador não consegue desenhar a água, então aqui está tudo em texto.",
  inEnglish: "em inglês",
};
export const WORDS: Record<Lang, typeof en> = { en, "pt-BR": pt };
