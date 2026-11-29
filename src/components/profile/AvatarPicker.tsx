"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { AVATARS, type AvatarId } from "@/lib/avatars";
import { PlayerAvatar } from "./PlayerAvatar";

/** Avatar grande com lápis; tocar abre a galeria para escolher. */
export function AvatarPicker({ name, value, onChange, size = "lg", seat = 0, label = "Trocar avatar" }: { name: string; value: AvatarId | null; onChange: (v: AvatarId | null) => void; size?: "md" | "lg" | "hero"; seat?: number; label?: string }) {
  const [open, setOpen] = useState(false);
  const options: (AvatarId | null)[] = [null, ...AVATARS.map((a) => a.id)];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={label} className="relative mx-auto block shrink-0 rounded-full transition-transform active:scale-95">
        <PlayerAvatar name={name} avatar={value} seat={seat} size={size} />
        <span aria-hidden="true" className={`absolute grid place-items-center rounded-full border-2 border-black bg-ciano text-tinta shadow-[2px_2px_0_#000] ${size === "md" ? "-right-1.5 -bottom-1.5 size-7" : "-right-1 -bottom-1 size-11"}`}>
          <svg viewBox="0 0 24 24" className={size === "md" ? "size-3.5" : "size-5"} fill="currentColor"><path d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25Zm17.7-10.2a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z" /></svg>
        </span>
      </button>
      <Sheet open={open} title="Escolha seu avatar" onClose={() => setOpen(false)} wide>
        <ul className="grid grid-cols-3 gap-3 py-1 sm:grid-cols-5 lg:grid-cols-6 lg:gap-4" aria-label="Avatares">
          {options.map((id) => {
            const active = id === value;
            return (
              <li key={id ?? "inicial"} className="grid">
                <button
                  type="button"
                  aria-pressed={active}
                  aria-label={id ? undefined : "Só a inicial do apelido"}
                  onClick={() => {
                    onChange(id);
                    setOpen(false);
                  }}
                  className={`grid justify-items-center gap-1 rounded-2xl p-2 transition-transform hover:scale-105 sm:p-3 ${active ? "bg-amarelo/15 shadow-[inset_0_0_0_3px_var(--color-amarelo)]" : "bg-breu"}`}
                >
                  <PlayerAvatar name={name} avatar={id} seat={seat} size="picker" labelled={id !== null} />
                  {id === null && <span className="text-xs font-extrabold text-texto-2">Inicial</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-center text-xs text-texto-2">Novos avatares chegam aos poucos.</p>
        <Button variant="ghost" block onClick={() => setOpen(false)} className="sm:mx-auto sm:w-64">
          Fechar
        </Button>
      </Sheet>
    </>
  );
}
