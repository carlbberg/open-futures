import { SAYS } from "../shared/evidence";
import type { Lang } from "../shared/lang";

const en = {
  lead: (n: number) =>
    `${["Four", "Five", "Six"][n - 4] ?? n} drops of ink, ${["four", "five", "six"][n - 4] ?? n} changes. Touch one and follow the rings.`,
  second: "Now touch another one, and see where the two meet.",
  about:
    "Some steps are predictions from our records. The rest is imagined. Nothing here is certain.",
  doing: [
    "Touch a drop. Its rings show what could follow.",
    "Touch a name in the rings to go one step further.",
    "Open another drop, and see where the two meet.",
  ],
  clean: "Clear",
  cleanLong: "Clear the water and start again",
  sound: "Sound",
  asText: "Text",
  asWater: "Water",
  meet: "Where they meet",
  mine: "imagined",
  theirs: "prediction",
  noPrint:
    "This browser couldn't make the picture. Try again after closing other pages.",
  up: "Back one step",
  toMeeting: "Back to both drops",
  toAll: "Back to all drops",
  trail: "Where this comes from",
  keep: "Save as picture",
  print: "Your picture",
  printHint: "It keeps these words and the steps you took.",
  steps: "You also opened:",
  hold: "To save it, hold a finger on the picture, or click it with the right button.",
  share: "Share",
  save: "Save the picture",
  close: "Close",
  method: (by: string, year: number) =>
    `The method is the Futures Wheel, by ${by}, ${year}.`,
  imagined:
    "Solid line: a prediction from our records. Broken line: imagined by us.",
  noWater: "This browser can't draw the water, so here is everything as text.",
};
const pt: typeof en = {
  lead: (n) =>
    `${["Quatro", "Cinco", "Seis"][n - 4] ?? n} gotas de tinta, ${["quatro", "cinco", "seis"][n - 4] ?? n} mudanças. Toque em uma e siga os anéis.`,
  second: "Agora toque em outra e veja onde as duas se encontram.",
  about:
    "Alguns passos são previsões dos nossos registros. O resto é imaginado. Nada aqui é certo.",
  doing: [
    "Toque em uma gota. Os anéis mostram o que pode vir depois.",
    "Toque em um nome nos anéis para ir um passo além.",
    "Abra outra gota e veja onde as duas se encontram.",
  ],
  clean: "Limpar",
  cleanLong: "Limpar a água e começar de novo",
  sound: "Som",
  asText: "Texto",
  asWater: "Água",
  meet: "Onde as duas se encontram",
  mine: "imaginado",
  theirs: "previsão",
  noPrint:
    "Este navegador não conseguiu fazer a imagem. Feche outras páginas e tente de novo.",
  up: "Voltar um passo",
  toMeeting: "Voltar às duas gotas",
  toAll: "Voltar às gotas",
  trail: "De onde isto vem",
  keep: "Salvar imagem",
  print: "Sua imagem",
  printHint: "Ela guarda este texto e os passos que você deu.",
  steps: "Você também abriu:",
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
};
export const WORDS = {
  en: { ...SAYS.en, ...en },
  "pt-BR": { ...SAYS["pt-BR"], ...pt },
} satisfies Record<Lang, unknown>;
