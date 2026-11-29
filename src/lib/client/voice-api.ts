"use client";

import { getAccessToken } from "./auth";

export type VoicePass = { url: string; token: string };

/** O servidor tem o chat de voz ligado? (sem login; não gasta passe) */
export async function voiceEnabled(code: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/rooms/${code}/voice`, { cache: "no-store" });
    return res.ok && (await res.json()).enabled === true;
  } catch {
    return false;
  }
}

/** Passe para a sala de voz desta partida. */
export async function voicePass(code: string): Promise<{ ok: true; pass: VoicePass } | { ok: false; message: string }> {
  try {
    const token = await getAccessToken();
    const res = await fetch(`/api/rooms/${code}/voice`, { method: "POST", headers: { authorization: `Bearer ${token}` }, cache: "no-store" });
    const body = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, message: body?.error?.message ?? "Não deu para entrar na voz." };
    return { ok: true, pass: body as VoicePass };
  } catch {
    return { ok: false, message: "Sem conexão para entrar na voz." };
  }
}
