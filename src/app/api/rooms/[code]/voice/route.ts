import { viewRoom } from "@/server/game-service";
import { authenticate, errorResponse, errors, getDeps, json, limits } from "@/server/http";
import { createVoiceToken, getVoiceConfig } from "@/server/voice";

/**
 * Passe para o chat de voz da sala. Só quem está na partida recebe; o nome na voz
 * é o apelido do jogo. Sem LiveKit configurado, responde 503 e a tela esconde o botão.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/rooms/[code]/voice">) {
  const voice = getVoiceConfig();
  if (!voice) return errorResponse(503, "VOICE_NOT_CONFIGURED", "O chat de voz ainda não foi ligado neste servidor.");
  const deps = getDeps();
  if (!deps) return errors.notConfigured();
  const userId = await authenticate(request);
  if (!userId) return errors.unauthorized();
  if (!limits.action(`voice:${userId}`)) return errors.rateLimited();
  const { code } = await ctx.params;
  const room = await viewRoom(deps, userId, code);
  if (!room.ok) return errorResponse(room.error.status, room.error.code, room.error.message);
  const me = room.data.view.you;
  const nickname = room.data.view.players.find((p) => p.id === me?.id)?.nickname;
  if (!me || !nickname) return errorResponse(403, "NOT_IN_ROOM", "Entre na sala para usar o chat de voz.");
  const token = await createVoiceToken(voice, { code: room.data.code, userId, nickname });
  return json({ url: voice.url, token });
}

/** A tela pergunta se a voz existe antes de mostrar o botão (sem gastar um passe). */
export function GET() {
  return json({ enabled: getVoiceConfig() !== null });
}
