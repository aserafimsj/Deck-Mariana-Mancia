import { avatarLabel, avatarSrc, type AvatarId } from "@/lib/avatars";

const COLORS = ["bg-amarelo", "bg-ciano", "bg-rosa", "bg-papel", "bg-vermelho"];

const SIZES = {
  sm: "size-[38px] text-[15px]",
  md: "size-16 text-2xl",
  lg: "size-36 text-6xl",
  /** Galeria: cresce no computador. */
  picker: "size-16 text-2xl sm:size-24 sm:text-4xl lg:size-28",
  /** Avatar principal da tela inicial: maior no computador. */
  hero: "size-36 text-6xl lg:size-48 lg:text-7xl",
} as const;

/**
 * Avatar redondo: a imagem escolhida ou, sem escolha, a inicial do apelido numa cor da marca.
 * Decorativo por padrão (o nome sempre aparece ao lado); passe `labelled` quando estiver sozinho.
 */
export function PlayerAvatar({ name, avatar, seat = 0, size = "sm", labelled = false }: { name: string; avatar: AvatarId | null | undefined; seat?: number; size?: keyof typeof SIZES; labelled?: boolean }) {
  const box = `grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-black ${SIZES[size]}`;
  if (avatar) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- imagens pequenas e estáticas; o otimizador não ajuda aqui
      <img src={avatarSrc(avatar)} alt={labelled ? avatarLabel(avatar) : ""} aria-hidden={labelled ? undefined : true} width={256} height={256} className={`${box} bg-breu-3 object-cover`} draggable={false} />
    );
  }
  return (
    <span aria-hidden={labelled ? undefined : true} role={labelled ? "img" : undefined} aria-label={labelled ? "Avatar com a inicial do apelido" : undefined} className={`${box} font-display text-tinta ${COLORS[seat % COLORS.length]}`}>
      {(name.trim().charAt(0) || "?").toUpperCase()}
    </span>
  );
}
