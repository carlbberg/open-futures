import type { Lang, Words } from "../shared/lang";
import { draft as roadDraft } from "../../dist/data/lenses/backcasting.json";
import { draft, question } from "../../dist/data/lenses/futures-wheel.json";
import * as triangle from "../../dist/data/lenses/futures-triangle.json";
import type { World } from "./worlds";

export interface Lens {
  id: World;
  method: Words;
  question: Words;
  line: Words;
  /** Where it opens. Without one, it is still an idea, and the page says so. */
  href?: string;
  /** The words for its state, where "open" isn't enough. */
  state?: Words;
  /** The fog around the glass, from top to bottom. */
  fog: [string, string];
  /** Light words, for a dark world. */
  dark?: true;
  /** How far somebody can look: to the sides, down and up. */
  roam: [side: number, down: number, up: number];
  /** Where the glass looks first. */
  start: [x: number, y: number];
}

/** In the order of docs/lenses.md. A new lens gets its `href` here when it opens. */
export const LENSES: [Lens, ...Lens[]] = [
  {
    id: "futures-wheel",
    method: { en: "Futures wheel", "pt-BR": "Roda de futuros" },
    question,
    line: {
      en: "One change falls like a drop of ink. Follow the rings and see what it moves.",
      "pt-BR":
        "Uma mudança cai como uma gota de tinta. Siga os anéis e veja o que ela move.",
    },
    href: "./futures-wheel/",
    ...(draft
      ? { state: { en: "Open, first draft", "pt-BR": "Aberta, em rascunho" } }
      : {}),
    fog: ["#d6ecea", "#f8e3c6"],
    roam: [1.5, 0.6, 0.6],
    start: [0, 0],
  },
  {
    id: "four-doors",
    method: { en: "Four futures", "pt-BR": "Quatro futuros" },
    question: {
      en: "Which kinds of future are there?",
      "pt-BR": "Que tipos de futuro existem?",
    },
    line: {
      en: "Four doors, and another future behind each one. Your choices show who you could be there.",
      "pt-BR":
        "Quatro portas, e outro futuro atrás de cada uma. Suas escolhas mostram quem você poderia ser lá.",
    },
    href: "https://carlosrosemberg.com/open-futures/four-doors/",
    state: { en: "Open, a game", "pt-BR": "Aberta, é um jogo" },
    fog: ["#f8e6c4", "#eebf93"],
    roam: [1.1, 0.3, 0.3],
    start: [-0.34, 0],
  },
  {
    id: "futures-cone",
    method: { en: "Futures cone", "pt-BR": "Cone de futuros" },
    question: {
      en: "What could happen at all?",
      "pt-BR": "O que poderia acontecer?",
    },
    line: {
      en: "Move a lighthouse beam over a dark sea. It finds what we have facts for. Then look past it.",
      "pt-BR":
        "Leve a luz de um farol pelo mar escuro. Ela mostra para o que temos fatos. Depois, olhe além dela.",
    },
    href: "./futures-cone/",
    state: { en: "Open, first draft", "pt-BR": "Aberta, em rascunho" },
    fog: ["#0a1130", "#26306a"],
    dark: true,
    roam: [1.2, 0.5, 0.6],
    start: [-0.62, 0.05],
  },
  {
    id: "backcasting",
    method: { en: "Backcasting", "pt-BR": "Do futuro para hoje" },
    question: {
      en: "How would we know that it is coming?",
      "pt-BR": "Como saberíamos que está chegando?",
    },
    line: {
      en: "Start in a future and walk back to today. A lamp burns only for a sign we have seen.",
      "pt-BR":
        "Comece em um futuro e volte andando até hoje. Uma luz só acende por um sinal que já vimos.",
    },
    href: "./backcasting/",
    ...(roadDraft
      ? { state: { en: "Open, first draft", "pt-BR": "Aberta, em rascunho" } }
      : {}),
    fog: ["#33265c", "#8d4a6b"],
    dark: true,
    roam: [1, 0.45, 0.4],
    start: [0, 0.02],
  },
  {
    id: "futures-triangle",
    method: { en: "Futures triangle", "pt-BR": "Triângulo de futuros" },
    question: triangle.question,
    line: {
      en: "Three ropes meet in one ring. Move it, and all three feel it.",
      "pt-BR":
        "Três cordas se encontram em uma argola. Mexa nela, e as três sentem.",
    },
    href: "./futures-triangle/",
    ...(triangle.draft
      ? { state: { en: "Open, first draft", "pt-BR": "Aberta, em rascunho" } }
      : {}),
    fog: ["#f6ad8a", "#e07f60"],
    roam: [0.9, 0.5, 0.5],
    start: [0, 0],
  },
  {
    id: "three-horizons",
    method: { en: "Three horizons", "pt-BR": "Três horizontes" },
    question: {
      en: "What is ending, and what is being born?",
      "pt-BR": "O que está acabando, e o que está nascendo?",
    },
    line: {
      en: "Move to the right to go forward in time. One way of living fades while another one grows.",
      "pt-BR":
        "Vá para a direita para avançar no tempo. Um jeito de viver some enquanto outro cresce.",
    },
    href: "./three-horizons/",
    state: { en: "Open, first draft", "pt-BR": "Aberta, em rascunho" },
    fog: ["#d9ecc0", "#97c583"],
    roam: [1.6, 0.25, 0.35],
    start: [0, 0.05],
  },
  {
    id: "causal-layers",
    method: { en: "Layers", "pt-BR": "Camadas" },
    question: {
      en: "What lies underneath?",
      "pt-BR": "O que está por baixo?",
    },
    line: {
      en: "A headline floats on top. Dive to the story that holds it up, change it, and swim up again.",
      "pt-BR":
        "Uma manchete boia na superfície. Mergulhe até a história que a sustenta, troque a história e volte.",
    },
    href: "./causal-layers/",
    state: { en: "Open, first draft", "pt-BR": "Aberta, em rascunho" },
    fog: ["#1a6f7c", "#06283f"],
    dark: true,
    roam: [1, 1.15, 0.5],
    start: [0.1, 0.3],
  },
];

const en = {
  title: (n: number) =>
    `${["Four", "Five", "Six", "Seven", "Eight"][n - 4] ?? n} ways to look at the future`,
  lead: "The future is fog. Move the glass, and see what each one shows.",
  other: "Português",
  asText: "Text",
  asView: "Picture",
  open: "Open",
  idea: "Still an idea",
  glimpse: "This lens isn't built yet. This is a first sketch of its world.",
  enter: "Go in",
  peek: "Look around",
  close: "Back",
  tray: "The lenses",
  foot: "These pictures are drawn from imagination. The evidence is inside the lenses.",
  noView:
    "This browser can't draw the pictures, so here is everything as text.",
  method: "Method",
};
export type Texts = typeof en;
export const WORDS: Record<Lang, Texts> = {
  en,
  "pt-BR": {
    title: (n) =>
      `${["Quatro", "Cinco", "Seis", "Sete", "Oito"][n - 4] ?? n} jeitos de olhar para o futuro`,
    lead: "O futuro é neblina. Mova a lente e veja o que cada uma mostra.",
    other: "English",
    asText: "Texto",
    asView: "Imagem",
    open: "Aberta",
    idea: "Ainda é uma ideia",
    glimpse:
      "Esta lente ainda não foi construída. Este é um primeiro esboço do mundo dela.",
    enter: "Entrar",
    peek: "Olhar em volta",
    close: "Voltar",
    tray: "As lentes",
    foot: "Estas imagens são imaginadas. As evidências estão dentro das lentes.",
    noView:
      "Este navegador não consegue desenhar as imagens, então aqui está tudo em texto.",
    method: "Método",
  },
};
