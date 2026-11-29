import deck from "../../content/baralho-base.json";
import type { CardPool } from "@/engine";
import type { HumorLevel } from "./game-config";
import { countBlanks } from "./card-text";

type Raw = { texto: string; nivel: number };

/**
 * Baralho do modo Festa (um celular só): vem junto com o app, então funciona até sem internet.
 * Ids estáveis pela posição no JSON (P001, R001), os mesmos da página de revisão.
 */
export function localCardPool(level: HumorLevel): CardPool {
  const id = (prefix: string, i: number) => `${prefix}${String(i + 1).padStart(3, "0")}`;
  const black = (deck.perguntas as Raw[])
    .map((c, i) => ({ id: id("P", i), text: c.texto, pick: (countBlanks(c.texto) === 2 ? 2 : 1) as 1 | 2, humorLevel: c.nivel as HumorLevel }))
    .filter((c) => c.humorLevel <= level);
  const white = (deck.respostas as Raw[]).map((c, i) => ({ id: id("R", i), text: c.texto, humorLevel: c.nivel as HumorLevel })).filter((c) => c.humorLevel <= level);
  return { black, white };
}
