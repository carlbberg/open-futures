import { SAYS } from "../shared/evidence";
import type { Lang } from "../shared/lang";
import type { Zone } from "./data";

const en = {
  lead: "Move the light over the water. It shows the futures that we have facts or reasons for.",
  legend:
    "Bright: we found facts for it. Dim: only a reason so far. Neither one means likely.",
  sea: "The sea at night. The arrow keys move the light, and Tab goes to each future.",
  found: (n: number, all: number) => `Found in the light: ${n} of ${all}`,
  past: "Look past the light",
  lamp: "Light the lamp",
  adapt: "Give your eyes a moment.",
  dark: "Something could be true out here too. The dark says something about us, and nothing about the future.",
  darkAbout:
    "We imagined everything here, and it sounds absurd today. That is why it stands so far out.",
  zones: {
    light: "In the light",
    edge: "At the edge of the light",
    dark: "In the dark",
  } as Record<Zone, string>,
  /** Why it stands where it stands. Each one must be true for every future in its part of the sea. */
  stands: {
    light:
      "It stands in the light, because we have found at least one fact for it.",
    edge: "It stands at the edge of the light. Somebody has a reason to expect it, and we have no fact for it yet.",
    dark: "It stands in the dark, because it isn't in our records. That doesn't make it impossible.",
  } as Record<Zone, string>,
  change: "What would have to change:",
  want: "I would want this one",
  wanted: "Your small lamp is on it now.",
  after: "What does my choice say?",
  next: "Next",
  back: "Back to the sea",
  another: "Choose another one",
  yours: "Your lamp",
  chose: "You would want this one:",
  ask: {
    light:
      "It already stands in the light. What would you do to make it good for everybody?",
    edge: "It stands at the edge of the light. Which small sign would tell you that it has begun?",
    dark: "It stands in the dark, and you could still see it. Which small thing would have to change first?",
  } as Record<Zone, string>,
  oursToSay:
    "Which futures are good isn't ours to say. This page forgets your choice when you close it.",
  wantText:
    "Which one of these would you want? Look where it stands, and ask yourself:",
  line: "Solid line: a prediction from our records. Broken line: imagined by us.",
  asText: "Text",
  asSea: "Sea",
  about:
    "Predictions stand where our facts put them. What stands in the dark is imagined. Nothing here is certain.",
  nearer:
    "Predictions with at least one fact for them. The higher the level, the nearer to the lamp.",
  edgeAbout:
    "Predictions that somebody has a reason for, and that we have no fact for yet.",
  method: (by: string, year: number) =>
    `The method is the Futures Cone, by ${by.replace(", ", " and ")}. This form is from ${year}.`,
  history:
    "Charles Taylor drew a cone before them. Joseph Voros added the absurd futures, and compared the cone to a light.",
  noView: "This browser can't draw the sea, so here is everything as text.",
};
const pt: typeof en = {
  lead: "Leve a luz pela água. Ela mostra os futuros para os quais temos fatos ou motivos.",
  legend:
    "Luz forte: achamos fatos. Luz fraca: só um motivo, por enquanto. Nenhuma quer dizer provável.",
  sea: "O mar à noite. As setas movem a luz, e Tab passa por cada futuro.",
  found: (n, all) => `Encontrados na luz: ${n} de ${all}`,
  past: "Olhar além da luz",
  lamp: "Acender o farol",
  adapt: "Espere os olhos se acostumarem.",
  dark: "Aqui também pode haver algo verdadeiro. O escuro diz algo sobre nós, e nada sobre o futuro.",
  darkAbout:
    "Tudo aqui foi imaginado por nós e hoje parece absurdo. É por isso que fica tão longe.",
  zones: {
    light: "Na luz",
    edge: "Na borda da luz",
    dark: "No escuro",
  },
  stands: {
    light: "Está na luz porque já achamos pelo menos um fato a favor.",
    edge: "Está na borda da luz. Alguém tem um motivo para esperar isso, e ainda não achamos um fato a favor.",
    dark: "Está no escuro porque não vem dos nossos registros. Isso não quer dizer que seja impossível.",
  },
  change: "O que teria que mudar:",
  want: "Eu queria este futuro",
  wanted: "Sua luzinha agora está nele.",
  after: "O que minha escolha diz?",
  next: "Próximo",
  back: "Voltar ao mar",
  another: "Escolher outro",
  yours: "Sua luzinha",
  chose: "Este é o futuro que você queria:",
  ask: {
    light:
      "Ele já está na luz. O que você faria para ele ser bom para todo mundo?",
    edge: "Ele está na borda da luz. Que pequeno sinal te diria que já começou?",
    dark: "Ele está no escuro, e mesmo assim você o viu. Que coisa pequena teria que mudar primeiro?",
  },
  oursToSay:
    "Não cabe a nós dizer quais futuros são bons. Esta página esquece sua escolha quando você sai.",
  wantText:
    "Qual destes você queria? Veja onde ele está e pergunte a si mesmo:",
  line: "Linha cheia: previsão dos nossos registros. Linha tracejada: imaginado por nós.",
  asText: "Texto",
  asSea: "Mar",
  about:
    "Cada previsão fica onde os nossos fatos a colocam. O que está no escuro é imaginado. Nada aqui é certo.",
  nearer:
    "Previsões com pelo menos um fato a favor. Quanto mais alto o nível, mais perto do farol.",
  edgeAbout:
    "Previsões que alguém tem motivo para esperar, e para as quais ainda não achamos um fato.",
  method: (by, year) =>
    `O método é o Futures Cone (cone de futuros), de ${by.replace(", ", " e ")}. Esta forma é de ${year}.`,
  history:
    "Charles Taylor desenhou um cone antes deles. Joseph Voros incluiu os futuros absurdos e comparou o cone a uma luz.",
  noView:
    "Este navegador não consegue desenhar o mar, então aqui está tudo em texto.",
};
export const WORDS = {
  en: { ...SAYS.en, ...en },
  "pt-BR": { ...SAYS["pt-BR"], ...pt },
} satisfies Record<Lang, unknown>;
