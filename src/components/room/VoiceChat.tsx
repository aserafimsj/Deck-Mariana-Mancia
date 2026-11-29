"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Room } from "livekit-client";
import { voiceEnabled, voicePass } from "@/lib/client/voice-api";

/**
 * Chat de voz da sala (LiveKit). Opcional: cada um decide se entra. O áudio vai direto entre
 * os celulares e o LiveKit; o servidor do jogo só emite o passe de entrada.
 * A biblioteca do LiveKit só é baixada quando alguém toca em "Entrar na voz".
 */

type VoiceState = {
  status: "off" | "connecting" | "on";
  /** Ids (os mesmos dos jogadores) de quem está na voz e de quem está falando agora. */
  inVoice: Set<string>;
  speaking: Set<string>;
};

const EMPTY: VoiceState = { status: "off", inVoice: new Set(), speaking: new Set() };
const VoiceContext = createContext<VoiceState>(EMPTY);

/** Usado pela lista de jogadores para mostrar quem está na voz e quem está falando. */
export const useVoice = () => useContext(VoiceContext);

export function VoiceProvider({ code, active, children }: { code: string; active: boolean; children: ReactNode }) {
  // Trocar a chave recria o provedor: quem sai da sala sai também da voz, com o estado zerado.
  return (
    <VoiceSession key={active ? "dentro" : "fora"} code={code} active={active}>
      {children}
    </VoiceSession>
  );
}

function VoiceSession({ code, active, children }: { code: string; active: boolean; children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [state, setState] = useState<VoiceState>(EMPTY);
  const [muted, setMuted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [needsTap, setNeedsTap] = useState(false);
  const roomRef = useRef<Room | null>(null);
  const audioBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    void voiceEnabled(code).then((on) => alive && setEnabled(on));
    return () => {
      alive = false;
    };
  }, [code]);

  const leave = useCallback(() => {
    const room = roomRef.current;
    roomRef.current = null;
    void room?.disconnect();
    if (audioBox.current) audioBox.current.innerHTML = "";
    setState(EMPTY);
    setNeedsTap(false);
  }, []);

  // Fechou a tela ou saiu da sala (o componente é recriado): desliga a voz.
  useEffect(() => leave, [leave]);

  async function join() {
    setMessage(null);
    setState((s) => ({ ...s, status: "connecting" }));
    const r = await voicePass(code);
    if (!r.ok) {
      setState(EMPTY);
      return setMessage(r.message);
    }
    const { Room, RoomEvent, Track } = await import("livekit-client");
    const room = new Room({ audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    roomRef.current = room;

    const refresh = () => {
      if (roomRef.current !== room) return;
      const ids = new Set([room.localParticipant.identity, ...Array.from(room.remoteParticipants.values()).map((p) => p.identity)]);
      setState((s) => ({ ...s, inVoice: ids }));
    };
    room
      .on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind !== Track.Kind.Audio) return;
        const el = track.attach();
        audioBox.current?.appendChild(el);
      })
      .on(RoomEvent.TrackUnsubscribed, (track) => track.detach().forEach((el) => el.remove()))
      .on(RoomEvent.ParticipantConnected, refresh)
      .on(RoomEvent.ParticipantDisconnected, refresh)
      .on(RoomEvent.ActiveSpeakersChanged, (speakers) => setState((s) => ({ ...s, speaking: new Set(speakers.map((p) => p.identity)) })))
      .on(RoomEvent.AudioPlaybackStatusChanged, () => setNeedsTap(!room.canPlaybackAudio))
      .on(RoomEvent.Disconnected, () => {
        if (roomRef.current === room) {
          roomRef.current = null;
          setState(EMPTY);
          setMessage("A voz caiu. Toque em Entrar na voz para voltar.");
        }
      });

    try {
      await room.connect(r.pass.url, r.pass.token);
      // Ainda dentro do toque: libera o som no iPhone.
      await room.startAudio().catch(() => setNeedsTap(true));
    } catch {
      roomRef.current = null;
      setState(EMPTY);
      return setMessage("Não deu para conectar na voz. Tenta de novo.");
    }
    try {
      await room.localParticipant.setMicrophoneEnabled(true);
      setMuted(false);
    } catch {
      setMuted(true);
      setMessage("Sem acesso ao microfone: você ouve a galera, mas ninguém te ouve. Libere o microfone nas permissões do navegador.");
    }
    setState((s) => ({ ...s, status: "on" }));
    refresh();
  }

  async function toggleMute() {
    const room = roomRef.current;
    if (!room) return;
    try {
      await room.localParticipant.setMicrophoneEnabled(muted);
      setMuted(!muted);
      setMessage(null);
    } catch {
      setMessage("Sem acesso ao microfone. Libere nas permissões do navegador.");
    }
  }

  return (
    <VoiceContext.Provider value={state}>
      {enabled && active && (
        <VoiceBar
          state={state}
          muted={muted}
          message={message}
          needsTap={needsTap}
          onJoin={() => void join()}
          onLeave={leave}
          onMute={() => void toggleMute()}
          onTap={() => void roomRef.current?.startAudio().then(() => setNeedsTap(false))}
        />
      )}
      {children}
      <div ref={audioBox} hidden />
    </VoiceContext.Provider>
  );
}

function VoiceBar({ state, muted, message, needsTap, onJoin, onLeave, onMute, onTap }: { state: VoiceState; muted: boolean; message: string | null; needsTap: boolean; onJoin: () => void; onLeave: () => void; onMute: () => void; onTap: () => void }) {
  const on = state.status === "on";
  return (
    <section aria-label="Chat de voz" className="grid gap-1.5">
      <div className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${on ? "bg-ciano/15 shadow-[inset_0_0_0_2px_var(--color-ciano)]" : "bg-breu-2"}`}>
        {on ? (
          <>
            <button
              type="button"
              onClick={onMute}
              aria-pressed={muted}
              aria-label={muted ? "Ligar microfone" : "Silenciar microfone"}
              className={`grid size-10 shrink-0 place-items-center rounded-lg border-2 border-black ${muted ? "bg-vermelho text-tinta" : "bg-ciano text-tinta"}`}
            >
              <MicIcon off={muted} />
            </button>
            <span className="min-w-0 flex-1 text-sm font-bold" aria-live="polite">
              {muted ? "Você está no mudo" : "Na voz"} · {state.inVoice.size} {state.inVoice.size === 1 ? "pessoa" : "pessoas"}
            </span>
            <button type="button" onClick={onLeave} className="shrink-0 rounded-lg bg-breu-3 px-3 py-2 text-sm font-extrabold">
              Sair da voz
            </button>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-lg bg-breu-3 text-ciano">
              <MicIcon />
            </span>
            <span className="min-w-0 flex-1 text-sm text-texto-2">Fale com a galera durante a partida.</span>
            <button type="button" onClick={onJoin} disabled={state.status === "connecting"} className="shrink-0 rounded-lg border-2 border-ciano px-3 py-2 text-sm font-extrabold text-ciano disabled:opacity-60">
              {state.status === "connecting" ? "Conectando..." : "Entrar na voz"}
            </button>
          </>
        )}
      </div>
      {needsTap && (
        <button type="button" onClick={onTap} className="rounded-lg bg-amarelo px-3 py-2 text-sm font-extrabold text-tinta">
          Toque aqui para ouvir a galera
        </button>
      )}
      {message && (
        <p role="status" className="text-[13px] font-bold text-amarelo">
          {message}
        </p>
      )}
      {on && !message && <p className="text-[12px] text-texto-2">Deixe o jogo aberto na tela: no iPhone a voz cai se o celular bloquear.</p>}
    </section>
  );
}

function MicIcon({ off = false }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
      <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z" />
      {off && <path d="M4.3 3 3 4.3l16.7 16.7 1.3-1.3L4.3 3Z" stroke="currentColor" strokeWidth="1.2" />}
    </svg>
  );
}
