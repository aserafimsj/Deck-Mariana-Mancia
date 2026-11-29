"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AvatarPicker } from "@/components/profile/AvatarPicker";
import { GameCard } from "@/components/game/GameCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Hint, TextInput } from "@/components/ui/Field";
import { useNicknameField } from "@/hooks/useDefaultNickname";
import { api } from "@/lib/client/api";
import { DEFAULT_ROOM_SETTINGS } from "@/lib/game-config";
import { NICKNAME_MAX, nicknameSchema } from "@/lib/nickname";

/**
 * Menu principal: primeiro quem é você (avatar + apelido), depois para onde ir.
 * "Jogar!" cria a sala na hora, com as regras padrão.
 */
export function HomeMenu() {
  const router = useRouter();
  const profile = useNicknameField();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function validNickname(): string | null {
    const parsed = nicknameSchema.safeParse(profile.value);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Apelido inválido.");
      document.getElementById("home-nick")?.focus();
      return null;
    }
    profile.remember(parsed.data);
    return parsed.data;
  }

  async function play() {
    const nickname = validNickname();
    if (!nickname) return;
    setBusy(true);
    const r = await api.createRoom(
      nickname,
      profile.avatar,
      DEFAULT_ROOM_SETTINGS,
    );
    if (!r.ok) {
      setBusy(false);
      return setError(r.error.message);
    }
    router.push(`/s/${r.data.code}`);
  }

  function goTo(href: string) {
    if (validNickname()) router.push(href);
  }

  return (
    // Celular: uma coluna. Computador: quem joga à esquerda, o resto à direita.
    <div className="grid flex-1 gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-10">
      <section
        aria-labelledby="perfil"
        className="relative grid gap-4 rounded-[22px] border-2 border-breu-3 bg-breu-2 px-4 pt-8 pb-5 shadow-dura lg:gap-5 lg:px-8 lg:pt-12 lg:pb-8"
      >
        <h2
          id="perfil"
          className="absolute -top-4 left-1/2 -translate-x-1/2 -rotate-2 rounded-xl border-2 border-black bg-amarelo px-4 py-1 font-display text-lg whitespace-nowrap text-tinta shadow-[3px_3px_0_#000]"
        >
          QUEM VAI JOGAR?
        </h2>
        <AvatarPicker
          name={profile.value}
          value={profile.avatar}
          onChange={profile.setAvatar}
          label="Escolher avatar"
          size="hero"
        />
        <div className="grid gap-1.5">
          <label
            htmlFor="home-nick"
            className="text-center text-[13px] font-extrabold tracking-[.06em] text-texto-2 uppercase"
          >
            Seu apelido
          </label>
          <TextInput
            id="home-nick"
            value={profile.value}
            onChange={(e) => {
              profile.setValue(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => e.key === "Enter" && void play()}
            maxLength={NICKNAME_MAX + 8}
            autoComplete="nickname"
            placeholder="Como a galera te chama"
            aria-invalid={error !== null}
            aria-describedby="home-nick-hint"
            className="text-center"
          />
          {error && (
            <Hint id="home-nick-hint" error>
              {error}
            </Hint>
          )}
        </div>
        <div className="grid grid-cols-[1fr_1.25fr] gap-2.5">
          <Button
            variant="secondary"
            onClick={() => goTo("/entrar")}
            className="px-3"
          >
            <DoorIcon /> Entrar
          </Button>
          <Button onClick={play} disabled={busy} className="px-3">
            <PadIcon /> {busy ? "Criando" : "Jogar!"}
          </Button>
        </div>
        <button
          type="button"
          onClick={() => goTo("/criar")}
          className="justify-self-center text-sm font-extrabold text-ciano underline underline-offset-4"
        >
          Criar sala escolhendo as regras
        </button>
      </section>

      <div className="flex flex-col gap-6 lg:gap-5">
        <div
          className="relative mx-auto hidden h-56 w-full max-w-[320px] lg:block"
          aria-hidden="true"
        >
          <div className="absolute top-0 left-4 w-[140px] -rotate-[10deg]">
            <GameCard
              kind="question"
              text="Qual é o segredo para conquistar alguém?"
              size="sm"
            />
          </div>
          <div className="absolute top-3 right-4 w-[140px] rotate-[8deg]">
            <GameCard kind="answer" text="Um boleto vencido." size="sm" />
          </div>
        </div>
        <Link
          href="/festa"
          className="group flex items-center gap-3 rounded-[18px] border-2 border-rosa bg-rosa/10 p-3.5 transition-transform active:scale-[.98]"
        >
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-xl bg-rosa text-tinta"
          >
            <PhoneIcon />
          </span>
          <span className="grid min-w-0 flex-1">
            <strong className="font-display text-[15px] text-papel">
              FESTA AO VIVO
            </strong>
            <span className="text-sm text-texto-2">
              Um celular só, passando de mão em mão.
            </span>
          </span>
          <span aria-hidden="true" className="font-display text-xl text-rosa">
            →
          </span>
        </Link>
        <nav
          className="mt-auto grid grid-cols-2 gap-2.5"
          aria-label="Mais opções"
        >
          <ButtonLink href="/como-jogar" variant="ghost">
            Como jogar
          </ButtonLink>
          <ButtonLink href="/configuracoes" variant="ghost">
            Configurações
          </ButtonLink>
        </nav>
      </div>
    </div>
  );
}

const DoorIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-5 shrink-0"
    aria-hidden="true"
    fill="currentColor"
  >
    <path d="M5 3h10a1 1 0 0 1 1 1v16H4V4a1 1 0 0 1 1-1Zm8 9.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM17 6h2a1 1 0 0 1 1 1v13h-3V6ZM2 20h20v2H2v-2Z" />
  </svg>
);

const PadIcon = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-6 shrink-0"
    aria-hidden="true"
    fill="currentColor"
  >
    <path d="M7 6h10a5 5 0 0 1 4.9 6l-.9 4.4A2.5 2.5 0 0 1 16.6 18l-2.1-2h-5l-2.1 2a2.5 2.5 0 0 1-4.4-1.6L2.1 12A5 5 0 0 1 7 6Zm1 3v1.5H6.5v1.5H8v1.5h1.5V12H11v-1.5H9.5V9H8Zm8.5 1a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm-2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" />
  </svg>
);

const PhoneIcon = () => (
  <svg viewBox="0 0 24 24" className="size-6" fill="currentColor">
    <path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm0 3v13h8V5H8Zm4 14.2a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8Z" />
  </svg>
);
