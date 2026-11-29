"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { GameCard } from "@/components/game/GameCard";
import { AvatarPicker } from "@/components/profile/AvatarPicker";
import { PlayerAvatar } from "@/components/profile/PlayerAvatar";
import { Confetti } from "@/components/room/Celebration";
import { Level4Warning } from "@/components/room/Level4Warning";
import { GameOverPhase, JudgingPhase, RoundResultPhase, SubmittingPhase } from "@/components/room/phases";
import { Button } from "@/components/ui/Button";
import { Chips, Hint, Label, TextInput } from "@/components/ui/Field";
import { Screen, ScreenHeader } from "@/components/ui/ScreenHeader";
import { StickyActions } from "@/components/ui/StickyActions";
import { useLocalSettings } from "@/hooks/useLocalSettings";
import { useWakeLock } from "@/hooks/useWakeLock";
import { applyAction, createGameState, projectFor, type GameAction, type GameState, type PlayerView } from "@/engine";
import { normalizeAvatar, type AvatarId } from "@/lib/avatars";
import type { ClientAction } from "@/lib/api-schemas";
import { play, unlockAudio, vibrate } from "@/lib/client/feedback";
import { HUMOR_LEVELS, LIMITS, type HumorLevel } from "@/lib/game-config";
import { localCardPool } from "@/lib/local-deck";
import { NICKNAME_MAX, nicknameSchema } from "@/lib/nickname";

/**
 * Modo Festa: um celular só, passando de mão em mão. Usa o mesmo motor e as mesmas telas
 * da partida online, só que o estado mora no aparelho (sem servidor, funciona offline).
 * Entre uma pessoa e outra aparece uma tela de "passe o celular", para ninguém ver a mão alheia.
 */

const SAVE_KEY = "scragbadum:festa:v1";
const POINTS = [3, 5, 7, 10] as const;

type SetupPlayer = { name: string; avatar: AvatarId | null };
type Setup = { players: SetupPlayer[]; level: HumorLevel; points: number };
/** Onde a passagem do celular está, dentro da rodada atual. */
type Flow = { round: number; judgeRead: boolean; showing: string | null; judgeReady: boolean };
type Saved = { setup: Setup; game: GameState | null; flow: Flow };

const setupSchema = z.object({
  players: z.array(z.object({ name: z.string().max(40), avatar: z.string().nullable().transform(normalizeAvatar) })).min(LIMITS.players.min).max(LIMITS.players.max),
  level: z.literal([1, 2, 3, 4]),
  points: z.int().min(LIMITS.pointsToWin.min).max(LIMITS.pointsToWin.max),
});

const FRESH_FLOW: Flow = { round: 0, judgeRead: false, showing: null, judgeReady: false };
const FRESH: Saved = {
  setup: { players: [0, 1, 2].map(() => ({ name: "", avatar: null })), level: 2, points: 5 },
  game: null,
  flow: FRESH_FLOW,
};

function load(): Saved {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? "null");
    const setup = setupSchema.safeParse(raw?.setup);
    if (!setup.success) return FRESH;
    const game = raw.game?.schemaVersion === 1 && raw.game.players ? (raw.game as GameState) : null;
    return { setup: setup.data, game, flow: game ? { ...FRESH_FLOW, ...raw.flow } : FRESH_FLOW };
  } catch {
    return FRESH;
  }
}

function persist(saved: Saved) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(saved));
  } catch {
    // Sem armazenamento (aba anônima): o jogo segue, só não sobrevive a um recarregamento.
  }
}

const playerId = (i: number) => `jogador-${i + 1}`;
/** Aplica uma ação como a pessoa que está com o celular (relógio e cartas do próprio aparelho). */
function run(state: GameState, action: GameAction, actor: string) {
  return applyAction(state, action, { type: "player", id: actor }, { now: Date.now(), cards: localCardPool(state.settings.humorLevel) });
}

const nameOf = (s: GameState, id: string | null) => (id && s.players[id]?.nickname) || "Alguém";

// O estado mora no localStorage: renderizar só no navegador evita diferença entre servidor e cliente.
export const FestaGame = dynamic(() => Promise.resolve(FestaRoot), { ssr: false });

function FestaRoot() {
  const [saved, setSaved] = useState<Saved>(load);
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const { settings } = useLocalSettings();
  const now = useCallback(() => Date.now(), []);
  const game = saved.game;
  useWakeLock(game !== null && game.phase !== "lobby");

  useEffect(() => persist(saved), [saved]);

  // Rodada nova: a passagem do celular recomeça pelo juiz.
  const round = game?.round?.number ?? 0;
  const flow = saved.flow.round === round ? saved.flow : { ...FRESH_FLOW, round };
  const setFlow = (patch: Partial<Flow>) => setSaved((s) => ({ ...s, flow: { ...flow, ...patch } }));

  /** `send` das telas da partida, agindo como a pessoa que está com o celular. */
  const sendAs = (actor: string) => async (action: ClientAction) => {
    if (!game) return false;
    const r = run(game, action, actor);
    if (!r.ok) return false;
    if (r.events.some((e) => e.type === "round_won")) {
      setCelebrate(Date.now());
      if (settings.sound) play("badumtss");
      if (settings.vibration) vibrate([80, 40, 140]);
    }
    if (r.events.some((e) => e.type === "game_over") && settings.sound) play("fanfare");
    let next = r.state;
    // "Jogar novamente" volta para a sala de espera; aqui já começa a próxima partida direto.
    if (next.phase === "lobby") {
      const again = run(next, { type: "START_GAME" }, next.hostId);
      if (again.ok) next = again.state;
    }
    setSaved((s) => ({ ...s, game: next }));
    window.scrollTo(0, 0);
    return true;
  };

  if (!game || game.phase === "lobby") {
    return (
      <SetupScreen
        setup={saved.setup}
        onChange={(setup) => setSaved((s) => ({ ...s, setup }))}
        onStart={(state) => {
          unlockAudio();
          setSaved((s) => ({ ...s, game: state, flow: FRESH_FLOW }));
        }}
      />
    );
  }

  const r = game.round;
  const view = (id: string): PlayerView => projectFor(game, id, game.startedAt ?? 0) // todos sempre presentes: o relógio não muda nada aqui;
  const common = { code: "FESTA", busy: false, serverNow: now };

  let body: React.ReactNode;
  if (game.phase === "submitting" && r) {
    const pending = r.participants.filter((id) => !r.submissions[id] && game.players[id]?.status === "active");
    const current = pending[0];
    if (!flow.judgeRead) {
      body = (
        <Handoff game={game} who={r.judgeId} title="Passe o celular para o juiz">
          <p className="text-center text-texto-2">Juiz, leia a pergunta em voz alta para todo mundo:</p>
          <div className="mx-auto w-[62%] max-w-[230px]">
            <GameCard kind="question" text={r.blackCard.text} pick={r.blackCard.pick} level={game.settings.humorLevel} />
          </div>
          <StickyActions>
            <Button block onClick={() => setFlow({ judgeRead: true })}>
              Pronto, passar para {current ? nameOf(game, current) : "a galera"}
            </Button>
          </StickyActions>
        </Handoff>
      );
    } else if (current && flow.showing !== current) {
      body = (
        <Handoff game={game} who={current} title="Passe o celular para">
          <p className="text-center text-texto-2">Sem espiar! As cartas só aparecem quando a pessoa tocar no botão.</p>
          <StickyActions>
            <Button block onClick={() => setFlow({ showing: current })}>
              Sou {nameOf(game, current)}, mostrar cartas
            </Button>
          </StickyActions>
        </Handoff>
      );
    } else if (current) {
      body = <SubmittingPhase key={current} {...common} view={view(current)} send={sendAs(current)} />;
    }
  } else if (game.phase === "judging" && r) {
    body = !flow.judgeReady ? (
      <Handoff game={game} who={r.judgeId} title="Todo mundo respondeu! Passe para o juiz">
        <p className="text-center text-texto-2">Leia cada resposta em voz alta. Faz suspense.</p>
        <StickyActions>
          <Button block onClick={() => setFlow({ judgeReady: true })}>
            Sou o juiz, revelar respostas
          </Button>
        </StickyActions>
      </Handoff>
    ) : (
      <JudgingPhase {...common} view={view(r.judgeId)} send={sendAs(r.judgeId)} />
    );
  } else if (game.phase === "round_result" && r) {
    const v = view(game.hostId);
    // Sem contagem automática: quem está com o celular decide quando seguir.
    body = <RoundResultPhase {...common} view={{ ...v, round: v.round && { ...v.round, nextRoundAt: null } }} send={sendAs(game.hostId)} />;
  } else if (game.phase === "game_over") {
    body = <GameOverPhase {...common} view={view(game.hostId)} send={sendAs(game.hostId)} onLeave={() => setSaved((s) => ({ ...s, game: null, flow: FRESH_FLOW }))} />;
  } else {
    // "paused" não acontece aqui (ninguém cai da rede), mas, se acontecer, volta para a configuração.
    body = (
      <StickyActions>
        <Button block onClick={() => setSaved((s) => ({ ...s, game: null }))}>
          Voltar para a configuração
        </Button>
      </StickyActions>
    );
  }

  return (
    <Screen wide="game">
      <ExitBar onExit={() => setSaved((s) => ({ ...s, game: null, flow: FRESH_FLOW }))} />
      <div className="flex flex-1 flex-col gap-5" aria-live="polite">
        {body}
      </div>
      {celebrate !== null && !settings.reducedMotion && <Confetti key={celebrate} seed={celebrate} />}
    </Screen>
  );
}

function ExitBar({ onExit }: { onExit: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="flex items-center justify-between">
      <span className="rounded-full bg-rosa px-2.5 py-1 font-display text-[11px] text-tinta">FESTA AO VIVO</span>
      {confirm ? (
        <span className="flex items-center gap-2 text-sm font-bold">
          Encerrar a partida?
          <button type="button" onClick={onExit} className="rounded-lg bg-vermelho px-2.5 py-1.5 font-extrabold text-tinta">
            Sim
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="rounded-lg bg-breu-3 px-2.5 py-1.5 font-extrabold">
            Não
          </button>
        </span>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} className="rounded-lg bg-breu-2 px-3 py-2 text-sm font-extrabold text-texto-2">
          Encerrar
        </button>
      )}
    </div>
  );
}

function Handoff({ game, who, title, children }: { game: GameState; who: string; title: string; children: React.ReactNode }) {
  const p = game.players[who];
  return (
    <>
      <span className="text-center font-display text-sm text-texto-2">RODADA {game.round?.number}</span>
      <section className="grid justify-items-center gap-3 rounded-[22px] border-2 border-dashed border-amarelo bg-breu-2 px-4 py-6 text-center animate-[rise_.25s_ease-out]">
        <span className="text-xs font-black tracking-[.1em] text-texto-2 uppercase">{title}</span>
        <PlayerAvatar name={p?.nickname ?? "?"} avatar={p?.avatar} seat={p?.seat ?? 0} size="lg" />
        <strong className="font-display text-[clamp(1.75rem,9vw,2.5rem)] leading-none text-amarelo [text-shadow:3px_3px_0_#000]">{(p?.nickname ?? "").toUpperCase()}</strong>
      </section>
      {children}
    </>
  );
}

function SetupScreen({ setup, onChange, onStart }: { setup: Setup; onChange: (s: Setup) => void; onStart: (state: GameState) => void }) {
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [askLevel4, setAskLevel4] = useState(false);
  const focusLast = useRef(false);
  const level = HUMOR_LEVELS[setup.level - 1];

  useEffect(() => {
    if (!focusLast.current) return;
    focusLast.current = false;
    document.getElementById(`festa-p${setup.players.length - 1}`)?.focus();
  }, [setup.players.length]);

  const setPlayer = (i: number, patch: Partial<SetupPlayer>) => {
    onChange({ ...setup, players: setup.players.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
    setErrors((e) => ({ ...e, [i]: "" }));
    setGeneral(null);
  };

  function start() {
    const named = setup.players.map((p, i) => ({ ...p, i, name: p.name.trim() })).filter((p) => p.name);
    if (named.length < LIMITS.players.min) return setGeneral(`Precisa de pelo menos ${LIMITS.players.min} jogadores com nome.`);
    const errs: Record<number, string> = {};
    for (const p of named) {
      const ok = nicknameSchema.safeParse(p.name);
      if (!ok.success) errs[p.i] = ok.error.issues[0]?.message ?? "Nome inválido.";
      else if (named.some((q) => q.i < p.i && q.name.toLowerCase() === p.name.toLowerCase())) errs[p.i] = "Tem outro jogador com esse nome.";
    }
    if (Object.values(errs).some(Boolean)) return setErrors(errs);

    const ids = named.map((_, i) => playerId(i));
    const now = Date.now();
    let state = createGameState({
      hostId: ids[0]!,
      hostNickname: named[0]!.name,
      hostAvatar: named[0]!.avatar,
      settings: { pointsToWin: setup.points, humorLevel: setup.level, answerSeconds: 0, maxPlayers: LIMITS.players.max },
      seed: crypto.getRandomValues(new Uint32Array(1))[0]!,
      now,
    });
    for (let k = 1; k < named.length; k++) {
      const r = applyAction(state, { type: "JOIN", nickname: named[k]!.name, avatar: named[k]!.avatar, acceptedLevel4: true }, { type: "player", id: ids[k]! }, { now });
      if (!r.ok) return setErrors({ [named[k]!.i]: r.error.message });
      state = r.state;
    }
    const begun = applyAction(state, { type: "START_GAME" }, { type: "player", id: ids[0]! }, { now, cards: localCardPool(setup.level) });
    if (!begun.ok) return setGeneral(begun.error.message);
    onStart(begun.state);
  }

  return (
    <Screen>
      <ScreenHeader title="FESTA AO VIVO" />
      <p className="rounded-xl bg-breu-2 px-3 py-2.5 text-sm text-texto-2">
        <b className="text-texto">Um celular só, passando de mão em mão.</b> Cada um escolhe a resposta escondido; o juiz revela e escolhe a melhor. Funciona até sem internet.
      </p>

      <section className="grid gap-2" aria-labelledby="festa-quem">
        <h2 id="festa-quem" className="text-[13px] font-extrabold tracking-[.06em] text-texto-2 uppercase">
          Quem vai jogar ({LIMITS.players.min} a {LIMITS.players.max})
        </h2>
        <ul className="grid gap-2">
          {setup.players.map((p, i) => (
            <li key={i} className="grid gap-1 rounded-xl bg-breu-2 p-2">
              <div className="flex items-center gap-2.5">
                <AvatarPicker name={p.name || String(i + 1)} value={p.avatar} seat={i} size="md" onChange={(avatar) => setPlayer(i, { avatar })} label={`Avatar do jogador ${i + 1}`} />
                <TextInput
                  id={`festa-p${i}`}
                  value={p.name}
                  onChange={(e) => setPlayer(i, { name: e.target.value })}
                  maxLength={NICKNAME_MAX + 8}
                  placeholder={`Jogador ${i + 1}`}
                  aria-label={`Nome do jogador ${i + 1}`}
                  aria-invalid={Boolean(errors[i])}
                  autoComplete="off"
                />
                {setup.players.length > LIMITS.players.min && (
                  <button
                    type="button"
                    onClick={() => onChange({ ...setup, players: setup.players.filter((_, j) => j !== i) })}
                    aria-label={`Remover jogador ${i + 1}`}
                    className="grid size-11 shrink-0 place-items-center rounded-lg bg-breu-3 text-lg font-black text-texto-2"
                  >
                    ×
                  </button>
                )}
              </div>
              {errors[i] && <Hint error>{errors[i]}</Hint>}
            </li>
          ))}
        </ul>
        {setup.players.length < LIMITS.players.max && (
          <Button
            variant="ghost"
            onClick={() => {
              focusLast.current = true;
              onChange({ ...setup, players: [...setup.players, { name: "", avatar: null }] });
            }}
          >
            + Adicionar jogador
          </Button>
        )}
      </section>

      <div className="grid gap-1.5">
        <Label>Pontos para vencer</Label>
        <Chips label="Pontos para vencer" value={setup.points} onChange={(points) => onChange({ ...setup, points })} options={POINTS.map((n) => ({ value: n, label: String(n) }))} />
      </div>
      <div className="grid gap-1.5">
        <Label>Nível de humor</Label>
        <Chips<HumorLevel>
          label="Nível de humor"
          value={setup.level}
          danger={4}
          onChange={(v) => (v === 4 ? setAskLevel4(true) : onChange({ ...setup, level: v }))}
          options={HUMOR_LEVELS.map((l) => ({ value: l.level, label: l.name }))}
        />
        <p className="text-[13px] text-texto-2">{level.description}</p>
      </div>

      <StickyActions>
        {general && <Hint error>{general}</Hint>}
        <Button block onClick={start}>
          Começar a farra
        </Button>
      </StickyActions>
      <Level4Warning
        open={askLevel4}
        confirmLabel="Ativar Sem Filtro"
        onConfirm={() => {
          setAskLevel4(false);
          onChange({ ...setup, level: 4 });
        }}
        onCancel={() => setAskLevel4(false)}
      />
    </Screen>
  );
}
