import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// O import vem depois do mock (o vitest move vi.mock para o topo).
import { createVoiceToken, getVoiceConfig, voiceRoomName } from "@/server/voice";

const decode = (jwt: string) => JSON.parse(Buffer.from(jwt.split(".")[1]!, "base64url").toString());

describe("chat de voz (LiveKit)", () => {
  it("fica desligado sem as três variáveis ou com URL estranha", () => {
    expect(getVoiceConfig({})).toBeNull();
    expect(getVoiceConfig({ LIVEKIT_URL: "wss://x.livekit.cloud", LIVEKIT_API_KEY: "k" })).toBeNull();
    expect(getVoiceConfig({ LIVEKIT_URL: "https://x.livekit.cloud", LIVEKIT_API_KEY: "k", LIVEKIT_API_SECRET: "s" })).toBeNull();
    expect(getVoiceConfig({ LIVEKIT_URL: " wss://x.livekit.cloud ", LIVEKIT_API_KEY: "k", LIVEKIT_API_SECRET: "s" })).toEqual({ url: "wss://x.livekit.cloud", apiKey: "k", apiSecret: "s" });
  });

  it("o passe só vale para a sala desta partida, só com microfone e por 2 horas", async () => {
    const jwt = await createVoiceToken({ url: "wss://x.livekit.cloud", apiKey: "APIabc", apiSecret: "segredo-de-teste-com-32-caracteres!!" }, { code: "KZ7PA", userId: "u-1", nickname: "Ana" });
    const claims = decode(jwt);
    expect(claims.iss).toBe("APIabc");
    expect(claims.sub).toBe("u-1");
    expect(claims.name).toBe("Ana");
    expect(claims.video).toMatchObject({ room: voiceRoomName("KZ7PA"), roomJoin: true, canPublish: true, canSubscribe: true, canPublishData: false });
    expect(claims.video.canPublishSources).toEqual(["microphone"]);
    expect(claims.video.roomAdmin).toBeUndefined();
    expect(claims.exp - claims.nbf).toBeLessThanOrEqual(2 * 3600 + 5);
  });
});
