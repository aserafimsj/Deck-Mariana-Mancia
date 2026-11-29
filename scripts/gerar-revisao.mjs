// Gera docs/revisao/revisao-cartas.html (página de revisão do baralho) a partir de content/baralho-base.json.
// Ids estáveis: P001... (perguntas) e R001... (respostas), na ordem do arquivo. Não reordene o JSON
// enquanto houver uma revisão em andamento: as marcações são ligadas a esses ids (e guardam o texto original).
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const deck = JSON.parse(readFileSync(path.join(root, "content/baralho-base.json"), "utf8"));
const pad = (n) => String(n + 1).padStart(3, "0");
const cards = [
  ...deck.perguntas.map((c, i) => ({ id: `P${pad(i)}`, tipo: "pergunta", texto: c.texto, nivel: c.nivel, categoria: c.categoria })),
  ...deck.respostas.map((c, i) => ({ id: `R${pad(i)}`, tipo: "resposta", texto: c.texto, nivel: c.nivel, categoria: c.categoria })),
];
const template = readFileSync(path.join(root, "docs/revisao/template.html"), "utf8");
const marker = "/*__CARDS__*/[]";
if (!template.includes(marker)) throw new Error("marcador não encontrado");
writeFileSync(path.join(root, "docs/revisao/revisao-cartas.html"), template.replace(marker, JSON.stringify(cards).replace(/</g, "\\u003c")));
console.log(`revisao-cartas.html gerado: ${cards.length} cartas`);
