import "server-only";

import { AccessToken, TrackSource } from "livekit-server-sdk";

/**
 * Chat de voz (LiveKit Cloud). O servidor só assina um passe curto para a sala de voz
 * da partida; o áudio vai direto entre os celulares e o LiveKit, sem passar pela Vercel.
 * Sem as três variáveis, a voz fica desligada e o jogo segue normal.
 */
export type VoiceConfig = { url: string; apiKey: string; apiSecret: string };

export function getVoiceConfig(env: Record<string, string | undefined> = process.env): VoiceConfig | null {
  const url = env.LIVEKIT_URL?.trim();
  const apiKey = env.LIVEKIT_API_KEY?.trim();
  const apiSecret = env.LIVEKIT_API_SECRET?.trim();
  if (!url || !apiKey || !apiSecret || !/^wss:\/\/[a-z0-9.-]+$/i.test(url)) return null;
  return { url, apiKey, apiSecret };
}

/** Nome da sala de voz no LiveKit: uma por sala do jogo. */
export const voiceRoomName = (code: string) => `scragbadum-${code}`;

/** Passe de 2 horas: só entra na sala de voz desta partida e só pode mandar o microfone. */
export async function createVoiceToken(config: VoiceConfig, input: { code: string; userId: string; nickname: string }) {
  const token = new AccessToken(config.apiKey, config.apiSecret, { identity: input.userId, name: input.nickname, ttl: "2h" });
  token.addGrant({
    room: voiceRoomName(input.code),
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: false,
    canPublishSources: [TrackSource.MICROPHONE],
  });
  return token.toJwt();
}
