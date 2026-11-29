"use client";

import { Hint, Label, TextInput } from "@/components/ui/Field";
import type { useNicknameField } from "@/hooks/useDefaultNickname";
import { NICKNAME_MAX } from "@/lib/nickname";
import { AvatarPicker } from "./AvatarPicker";

/** Avatar + apelido lado a lado (formulários de criar, entrar e o convite pelo link). */
export function ProfileFields({ id, profile, error, hint, onEdit, autoFocus }: { id: string; profile: ReturnType<typeof useNicknameField>; error: string | null; hint: string; onEdit?: () => void; autoFocus?: boolean }) {
  return (
    <div className="flex items-start gap-3">
      <div className="pt-6">
        <AvatarPicker name={profile.value} value={profile.avatar} onChange={profile.setAvatar} size="md" />
      </div>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <Label htmlFor={id}>Seu apelido</Label>
        <TextInput
          id={id}
          value={profile.value}
          onChange={(e) => {
            profile.setValue(e.target.value);
            onEdit?.();
          }}
          maxLength={NICKNAME_MAX + 8}
          autoComplete="nickname"
          placeholder="Como a galera te chama"
          aria-invalid={error !== null}
          aria-describedby={`${id}-hint`}
          autoFocus={autoFocus}
        />
        <Hint id={`${id}-hint`} error={error !== null}>
          {error ?? hint}
        </Hint>
      </div>
    </div>
  );
}
