import { SAYS } from "../shared/evidence";
import type { Lang } from "../shared/lang";
import type { Force } from "./rope";

const en = {
  /** On the tag of each rope: who it is, and what it does. */
  name: {
    push: "The present",
    pull: "The future",
    weight: "The past",
  } as Record<Force, string>,
  does: { push: "pushes", pull: "pulls", weight: "holds on" } as Record<
    Force,
    string
  >,
  /** On the tabs, where there is little room. */
  brief: { push: "Present", pull: "Future", weight: "Past" } as Record<
    Force,
    string
  >,
  who: {
    push: "the present",
    pull: "the future",
    weight: "the past",
  } as Record<Force, string>,
  asks: {
    push: "What is already happening?",
    pull: "Which picture of the future draws people?",
    weight: "What holds it back, and what does that protect?",
  } as Record<Force, string>,
  about: {
    push: "This rope is the present: what happens now, and changes that may have begun already.",
    pull: "This rope is the future. It pulls with a picture that somebody expects or wishes for.",
    weight:
      "This rope is the past. Some of its weight is only habit, and some protects what we love.",
  } as Record<Force, string>,
  prediction: "Prediction",
  lead: "Three forces pull at this prediction. Grab the ring, and put it where you think it will go.",
  fair: "Why is the ring in the middle, and why are all ropes equally thick? Because nobody has measured which force is stronger. We haven't either.",
  number: (i: number, n: number) => `Question ${i} of ${n}`,
  before: "The question before",
  after: "The next question",
  others: "The other questions",
  ring: "The ring. Move it with the arrow keys. Home puts it back in the middle.",
  middle: "Nobody has won yet.",
  middleMore: "Which force will win? Pull the ring there.",
  held: "You hold it in the middle.",
  between: (a: Force, b: Force) => `Between ${en.who[a]} and ${en.who[b]}.`,
  betweenMore: "Pull further, or let go here.",
  won: (f: Force) => `If ${en.who[f]} won`,
  ask: (f: Force) => `You put the ring close to ${en.who[f]}. Why there?`,
  askBetween: "You left the ring here. Why there?",
  yours: "This place is yours. It isn't something that we found.",
  reset: "Back to the middle",
  letWin: (f: Force) => `Pull the ring to ${en.who[f]}`,
  reads: "Why it pulls this way, as we see it:",
  elsewhere: "from our records about another prediction",
  known: "Prediction from our records",
  mine: "Imagined by us",
  records: "What the records say",
  waits: (n: number) =>
    n === 1
      ? "One more record belongs here. It shows when it has been fully checked."
      : `${n} more records belong here. They show when they have been fully checked.`,
  empty: "Nothing here has been fully checked yet.",
  asText: "Text",
  asRopes: "Ropes",
  key: "Solid line: from our records. Double line: someone's view. Broken line: imagined by us.",
  method: (by: string, year: number) =>
    `The method is the Futures Triangle, by ${by}. He first drew it in ${year}:`,
  noRopes: "This browser can't draw the ropes, so here is everything as text.",
};
const pt: typeof en = {
  name: { push: "O presente", pull: "O futuro", weight: "O passado" },
  brief: { push: "Presente", pull: "Futuro", weight: "Passado" },
  does: { push: "empurra", pull: "puxa", weight: "segura" },
  who: { push: "o presente", pull: "o futuro", weight: "o passado" },
  asks: {
    push: "O que já está acontecendo?",
    pull: "Que imagem do futuro atrai as pessoas?",
    weight: "O que segura, e o que isso protege?",
  },
  about: {
    push: "Esta corda é o presente: o que acontece agora, e mudanças que talvez já tenham começado.",
    pull: "Esta corda é o futuro. Ela puxa com uma imagem que alguém espera ou deseja.",
    weight:
      "Esta corda é o passado. Parte do peso é só costume, e parte protege o que a gente ama.",
  },
  prediction: "Previsão",
  lead: "Três forças puxam esta previsão. Pegue a argola e leve até onde você acha que ela vai parar.",
  fair: "Por que a argola começa no meio, e por que as cordas têm a mesma grossura? Porque ninguém mediu qual força é maior. Nem a gente.",
  number: (i, n) => `Pergunta ${i} de ${n}`,
  before: "Pergunta anterior",
  after: "Próxima pergunta",
  others: "As outras perguntas",
  ring: "A argola. Mova com as setas do teclado. A tecla Home leva de volta ao meio.",
  middle: "Ninguém ganhou ainda.",
  middleMore: "Qual força vai ganhar? Puxe a argola até lá.",
  held: "Você segura a argola no meio.",
  between: (a, b) => `Entre ${pt.who[a]} e ${pt.who[b]}.`,
  betweenMore: "Puxe mais, ou solte aqui.",
  won: (f) => `Se ${pt.who[f]} ganhasse`,
  ask: (f) => `Você deixou a argola perto d${pt.who[f]}. Por que aí?`,
  askBetween: "Você deixou a argola aqui. Por que aí?",
  yours: "Este lugar é seu. Não é algo que a gente descobriu.",
  reset: "Voltar ao meio",
  letWin: (f) => `Puxar a argola até ${pt.who[f]}`,
  reads: "Por que puxa para este lado, na nossa leitura:",
  elsewhere: "dos nossos registros sobre outra previsão",
  known: "Previsão dos nossos registros",
  mine: "Imaginado por nós",
  records: "O que dizem os registros",
  waits: (n) =>
    n === 1
      ? "Mais um registro é daqui. Ele aparece quando a checagem estiver completa."
      : `Mais ${n} registros são daqui. Eles aparecem quando a checagem estiver completa.`,
  empty: "Nada daqui passou pela checagem completa ainda.",
  asText: "Texto",
  asRopes: "Cordas",
  key: "Linha cheia: dos nossos registros. Linha dupla: opinião de alguém. Linha tracejada: imaginado por nós.",
  method: (by, year) =>
    `O método é o Futures Triangle (triângulo de futuros), de ${by}. Ele o desenhou pela primeira vez em ${year}:`,
  noRopes:
    "Este navegador não consegue desenhar as cordas, então aqui está tudo em texto.",
};
export const WORDS = {
  en: { ...SAYS.en, ...en },
  "pt-BR": { ...SAYS["pt-BR"], ...pt },
} satisfies Record<Lang, unknown>;
