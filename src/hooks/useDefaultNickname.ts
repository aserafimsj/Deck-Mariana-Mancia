"use client";

import { useState } from "react";
import { normalizeAvatar, type AvatarId } from "@/lib/avatars";
import { useLocalSettings } from "./useLocalSettings";

/**
 * Apelido e avatar do jogador. Começam com o que ficou salvo no aparelho; o avatar é salvo
 * na hora em que é escolhido, o apelido só quando a pessoa entra numa sala (remember).
 */
export function useNicknameField() {
  const { settings, update } = useLocalSettings();
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? settings.defaultNickname;
  return {
    value,
    setValue: setDraft,
    avatar: normalizeAvatar(settings.defaultAvatar),
    setAvatar: (avatar: AvatarId | null) => update({ defaultAvatar: avatar }),
    remember: (nickname: string) => update({ defaultNickname: nickname }),
  };
}
