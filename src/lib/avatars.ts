/**
 * Avatares que o jogador pode escolher. Imagens em public/avatars (256x256, webp).
 * Para adicionar um: coloque o arquivo em public/avatars e uma linha aqui. O id fica gravado
 * no estado da partida, então nunca reaproveite um id para outra imagem. A ordem da lista
 * é a ordem da galeria (os ids não precisam estar em sequência).
 */
export const AVATARS = [
  { id: "amigo-1", label: "Cabelo grisalho e cachimbo" },
  { id: "amigo-2", label: "Black power e argolas douradas" },
  { id: "amigo-3", label: "Cachos castanhos e bigode" },
  { id: "amigo-4", label: "Black power, óculos e colar de búzios" },
  { id: "amigo-5", label: "Cabelo raspado, óculos e brincos de coração" },
  { id: "amigo-6", label: "Óculos escuros na cabeça e bigode" },
  { id: "amigo-7", label: "Tranças ruivas e loiras" },
  { id: "amigo-8", label: "Cachos castanhos e olhos verdes" },
  { id: "amigo-9", label: "Cabelo ruivo e casaco de pelúcia" },
  { id: "amigo-10", label: "Cabelo castanho ondulado e gola alta" },
  { id: "amigo-11", label: "Óculos redondos e cavanhaque" },
  // Mesma pessoa em duas versões; ficam ao lado do amigo-11 na galeria (pedido do dono do jogo).
  { id: "amigo-17", label: "Barba, cabelo cacheado e brinco de cruz" },
  { id: "amigo-18", label: "Barba, cabelo cacheado e óculos redondos" },
  { id: "amigo-12", label: "Óculos de aviador antigo e argola" },
  { id: "amigo-13", label: "Cabelo rosa e chapéu com carinha sorridente" },
  { id: "amigo-14", label: "Cabelo longo, barba e tatuagem no pescoço" },
  { id: "amigo-15", label: "Cabelo vermelho e azul com franja" },
  { id: "amigo-16", label: "Cabelo preto ondulado e blusa clara" },
  { id: "amigo-19", label: "Óculos, bigode enrolado e barba" },
  { id: "robo", label: "Robô de visor azul" },
  { id: "gato-ninja", label: "Gato ninja de faixa vermelha" },
  { id: "ninja-ruiva", label: "Ninja ruiva de máscara" },
  { id: "dino-nerd", label: "Dinossauro de óculos e gravata-borboleta" },
  { id: "mago", label: "Mago de chapéu estrelado" },
  { id: "alien", label: "Alienígena de chifres e olhos vermelhos" },
  { id: "coxinha", label: "Coxinha de boné e óculos escuros" },
  { id: "capivara", label: "Capivara de camisa havaiana" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

const IDS = new Set<string>(AVATARS.map((a) => a.id));

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && IDS.has(value);
}

/** Valor vindo de fora (navegador, estado antigo): id desconhecido vira null (avatar com a inicial). */
export function normalizeAvatar(value: unknown): AvatarId | null {
  return isAvatarId(value) ? value : null;
}

export const avatarSrc = (id: AvatarId) => `/avatars/${id}.webp`;

export const avatarLabel = (id: AvatarId) => AVATARS.find((a) => a.id === id)!.label;
