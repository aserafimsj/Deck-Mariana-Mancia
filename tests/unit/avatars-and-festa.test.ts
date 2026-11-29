import { describe, expect, it } from "vitest";
import { applyAction, createGameState, projectFor, type GameState } from "@/engine";
import { AVATARS, isAvatarId, normalizeAvatar } from "@/lib/avatars";
import { localCardPool } from "@/lib/local-deck";
import { existsSync } from "node:fs";
import path from "node:path";

const act = (s: GameState, id: string, action: Parameters<typeof applyAction>[1], now = 1000) => {
  const r = applyAction(s, action, { type: "player", id }, { now, cards: localCardPool(s.settings.humorLevel) });
  if (!r.ok) throw new Error(`${action.type}: ${r.error.code}`);
  return r.state;
};

describe("avatares", () => {
  it("cada avatar tem imagem em public/avatars", () => {
    for (const a of AVATARS) expect(existsSync(path.join(process.cwd(), "public/avatars", `${a.id}.webp`)), a.id).toBe(true);
  });

  it("ids desconhecidos viram null (inicial do apelido)", () => {
    expect(normalizeAvatar("amigo-1")).toBe("amigo-1");
    expect(normalizeAvatar("../../etc/passwd")).toBeNull();
    expect(normalizeAvatar(undefined)).toBeNull();
    expect(isAvatarId(42)).toBe(false);
  });

  it("o anfitrião e quem entra levam o avatar até a projeção", () => {
    let s = createGameState({ hostId: "a", hostNickname: "Ana", hostAvatar: "amigo-2", seed: 1, now: 0 });
    s = act(s, "b", { type: "JOIN", nickname: "Bia", avatar: "inventado" });
    s = act(s, "c", { type: "JOIN", nickname: "Caio", avatar: "amigo-3" });
    const v = projectFor(s, "a", 1000);
    expect(v.players.map((p) => p.avatar)).toEqual(["amigo-2", null, "amigo-3"]);
  });

  it("estado salvo antes dos avatares continua funcionando", () => {
    const s = createGameState({ hostId: "a", hostNickname: "Ana", seed: 1, now: 0 });
    delete s.players.a!.avatar;
    expect(projectFor(s, "a", 0).players[0]!.avatar).toBeNull();
  });
});

describe("modo Festa (um celular só)", () => {
  it("o baralho embutido respeita o nível e tem cartas para uma mesa cheia", () => {
    for (const level of [1, 2, 3, 4] as const) {
      const pool = localCardPool(level);
      expect(pool.white.every((c) => c.humorLevel <= level)).toBe(true);
      expect(pool.white.length).toBeGreaterThanOrEqual(80);
      expect(pool.black.length).toBeGreaterThanOrEqual(30);
    }
    expect(new Set(localCardPool(4).white.map((c) => c.id)).size).toBe(localCardPool(4).white.length);
  });

  it("joga uma partida inteira no aparelho, sem servidor e sem tempo limite", () => {
    let s = createGameState({ hostId: "j1", hostNickname: "Ana", seed: 7, now: 0, settings: { pointsToWin: 3, answerSeconds: 0, humorLevel: 2 } });
    s = act(s, "j2", { type: "JOIN", nickname: "Bia" });
    s = act(s, "j3", { type: "JOIN", nickname: "Caio" });
    s = act(s, "j1", { type: "START_GAME" });
    let guard = 0;
    while (s.phase !== "game_over" && guard++ < 50) {
      const r = s.round!;
      expect(r.deadline).toBeNull();
      for (const id of r.participants) s = act(s, id, { type: "SUBMIT", cardIds: s.players[id]!.hand.slice(0, r.blackCard.pick).map((c) => c.id) });
      expect(s.phase).toBe("judging");
      for (let i = 0; i < r.participants.length; i++) s = act(s, r.judgeId, { type: "REVEAL_NEXT" });
      s = act(s, r.judgeId, { type: "PICK_WINNER", answerIndex: 0 });
      if (s.phase === "round_result") s = act(s, "j1", { type: "NEXT_ROUND" });
    }
    expect(s.phase).toBe("game_over");
    expect(Math.max(...Object.values(s.players).map((p) => p.score))).toBe(3);
  });
});
