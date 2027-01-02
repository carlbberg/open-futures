import { SAYS } from "../shared/evidence";
import type { Lang } from "../shared/lang";
import type { Zone } from "./data";

const en = {
  lead: "Move the light over the water, and see which futures stand there.",
  steps: [
    "Move the light over the water. Touch a name to read it.",
    "Look past the light, into the dark, for what we only imagined.",
    "Choose the future that you would want.",
  ],
  bright: "In bright light: we found signals for it",
  dim: "In dim light: somebody expects it, and we found no signal yet",
  legend:
    "Bright: we found signals for it. Dim: somebody expects it, and we found no signal yet.",
  chance: "Bright doesn't mean likely. A dim future could come true first.",
  changed:
    "The classic cone asks how possible or likely a future looks. We changed that, and sort by signals.",
  why: "Why it could happen:",
  wait: "The lamp is warming up.",
  drag: "Drag sideways to look around.",
  sea: "The sea at night. The arrow keys move the light, and Tab goes to each future.",
  found: (n: number, all: number) => `Found so far: ${n} of ${all}`,
  past: "Look past the light",
  lamp: "Light the lamp",
  adapt: "Give your eyes a moment.",
  dark: "Something out here could happen too. The dark says something about us, and nothing about the future.",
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
      "We found at least one signal for it, checked or not. That doesn't make it likely.",
    edge: "Somebody expects it, and we have no signal for it yet. That doesn't make it unlikely.",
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
    edge: "It stands at the edge of the light. Which small sign would you watch for?",
    dark: "It stands in the dark, and you could still see it. Which small thing would have to change first?",
  } as Record<Zone, string>,
  oursToSay:
    "Which futures are good isn't ours to say. This page forgets your choice when you close it.",
  wantText:
    "Which one of these would you want? Look where it stands, and ask yourself:",
  asText: "Text",
  asSea: "Sea",
  about:
    "Predictions stand where our signals put them. What stands in the dark is imagined. Nothing here is certain.",
  nearer:
    "Predictions with at least one signal for them, checked or not. The higher the level, the nearer to the lamp.",
  edgeAbout:
    "Predictions that somebody expects, and that we have no signal for yet.",
  method: (by: string, year: number) =>
    `The method is the Futures Cone, by ${by.replace(", ", " and ")}. This form is from ${year}.`,
  history:
    "Joseph Voros added the absurd futures later, inside the cone, and compared it to a light. His dark holds what nobody can imagine.",
  storyTitle: "Why look in the dark?",
  story:
    "In 1990, Charles Taylor drew a cone of plausible futures at the US Army War College. Outside it, as a wild card, stands \u201cUSSR becomes a democracy\u201d. About fourteen months later, there was no USSR at all. Even the wild card wasn't wild enough.",
  drawing: "His drawing, on page 15",
  ended: "How the USSR ended",
  noPicture:
    "The pictures of the sea didn't arrive, so here is everything as text. Load the page again to see them.",
  noView: "This browser can't draw the sea, so here is everything as text.",
};
const pt: typeof en = {
  lead: "Leve a luz pela água e veja que futuros aparecem.",
  steps: [
    "Leve a luz pela água. Toque em um nome para ler.",
    "Olhe além da luz, no escuro, para ver o que só imaginamos.",
    "Escolha o futuro que você queria.",
  ],
  bright: "Na luz forte: achamos sinais a favor",
  dim: "Na luz fraca: alguém espera, e ainda não achamos um sinal",
  legend:
    "Luz forte: achamos sinais a favor. Luz fraca: alguém espera, e ainda não achamos nenhum.",
  chance:
    "Luz forte não quer dizer provável. Um futuro na luz fraca pode chegar antes.",
  changed:
    "O cone clássico pergunta se um futuro parece possível ou provável. Nós mudamos isso e separamos pelos sinais.",
  why: "Por que poderia acontecer:",
  wait: "O farol está acendendo.",
  drag: "Arraste para o lado para olhar em volta.",
  sea: "O mar à noite. As setas movem a luz, e Tab passa por cada futuro.",
  found: (n, all) => `Encontrados até agora: ${n} de ${all}`,
  past: "Olhar além da luz",
  lamp: "Acender o farol",
  adapt: "Espere os olhos se acostumarem.",
  dark: "Algo daqui também pode acontecer. O escuro diz algo sobre nós, e nada sobre o futuro.",
  darkAbout:
    "Tudo aqui foi imaginado por nós e hoje parece absurdo. É por isso que fica tão longe.",
  zones: {
    light: "Na luz",
    edge: "Na borda da luz",
    dark: "No escuro",
  },
  stands: {
    light:
      "Achamos pelo menos um sinal a favor, checado ou não. Isso não quer dizer que seja provável.",
    edge: "Alguém espera que aconteça, e ainda não achamos um sinal a favor. Isso não quer dizer que seja improvável.",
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
  chose: "Este é o futuro que você escolheu:",
  ask: {
    light:
      "Ele já está na luz. O que você faria para ele ser bom para todo mundo?",
    edge: "Ele está na borda da luz. Em que pequeno sinal você ficaria de olho?",
    dark: "Ele está no escuro, e mesmo assim você o viu. Que coisa pequena teria que mudar primeiro?",
  },
  oursToSay:
    "Não cabe a nós dizer quais futuros são bons. Esta página esquece sua escolha quando você sai.",
  wantText:
    "Qual destes você gostaria de ver acontecer? Veja onde ele está e pergunte a si mesmo:",
  asText: "Texto",
  asSea: "Mar",
  about:
    "Cada previsão fica onde os nossos sinais a colocam. O que está no escuro é imaginado. Nada aqui é certo.",
  nearer:
    "Previsões com pelo menos um sinal a favor, checado ou não. Quanto mais alto o nível, mais perto do farol.",
  edgeAbout:
    "Previsões que alguém espera ver acontecer, e para as quais ainda não achamos um sinal.",
  method: (by, year) =>
    `O método é o Futures Cone (cone de futuros), de ${by.replace(", ", " e ")}. Esta versão é de ${year}.`,
  history:
    "Depois, Joseph Voros incluiu os futuros absurdos dentro do cone e o comparou a uma luz. O escuro dele guarda o que ninguém consegue imaginar.",
  storyTitle: "Por que olhar para o escuro?",
  story:
    "Em 1990, Charles Taylor desenhou um cone de futuros plausíveis na escola de guerra do Exército dos EUA. Do lado de fora, como curinga, está \u201ca URSS vira uma democracia\u201d. Uns catorze meses depois, a URSS não existia mais. Nem o curinga foi longe o bastante.",
  drawing: "O desenho, na página 15",
  ended: "Como a URSS acabou (em inglês)",
  noPicture:
    "As imagens do mar não chegaram, então aqui está tudo em texto. Abra a página de novo para ver o mar.",
  noView:
    "Este navegador não consegue desenhar o mar, então aqui está tudo em texto.",
};
export const WORDS = {
  en: { ...SAYS.en, ...en },
  "pt-BR": { ...SAYS["pt-BR"], ...pt },
} satisfies Record<Lang, unknown>;
