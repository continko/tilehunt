"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export type RoomPhase = "waiting" | "countdown" | "playing" | "finished";

export interface VerifiedWord {
  word: string;
  points: number;
}

export interface PlayerSnapshot {
  clientId: string;
  name: string;
  score: number;
  wordsCount: number;
  done: boolean;
  words?: VerifiedWord[];
}

interface RoomStatePayload {
  phase: RoomPhase;
  seed: string;
  durationSec: number;
  startsAt: number | null;
  endsAt: number | null;
  hostId: string;
}

export function useRoomChannel(code: string, isHost: boolean, playerName: string) {
  const normalizedCode = code.trim().toUpperCase();
  const clientIdRef = useRef<string>(
    typeof crypto !== "undefined" ? crypto.randomUUID().slice(0, 8) : "p1"
  );
  const channelRef = useRef<RealtimeChannel | null>(null);

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomStatePayload>({
    phase: "waiting",
    seed: `room:${normalizedCode}`,
    durationSec: 80,
    startsAt: null,
    endsAt: null,
    hostId: isHost ? clientIdRef.current : "",
  });
  const [opponent, setOpponent] = useState<PlayerSnapshot | null>(null);

  const roomRef = useRef(room);
  roomRef.current = room;

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;

  const isHostRef = useRef(isHost);
  isHostRef.current = isHost;

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const myId = clientIdRef.current;
    const channel = supabase.channel(`tilehunt:room:${normalizedCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: myId },
      },
    });

    const syncFromPresence = () => {
      const state = channel.presenceState<PlayerSnapshot>();
      const entries = Object.values(state).flat();
      const other = entries.find((p) => p.clientId && p.clientId !== myId);

      if (!other) {
        setOpponent(null);
        return;
      }

      setOpponent((prev) => ({
        clientId: other.clientId,
        name: other.name || prev?.name || "Opponent",
        score: prev?.clientId === other.clientId ? prev.score : other.score ?? 0,
        wordsCount: prev?.clientId === other.clientId ? prev.wordsCount : other.wordsCount ?? 0,
        done: prev?.clientId === other.clientId ? prev.done : other.done ?? false,
        words: prev?.clientId === other.clientId ? prev.words : other.words,
      }));
    };

    channel
      .on("presence", { event: "sync" }, syncFromPresence)
      .on("presence", { event: "join" }, ({ newPresences }) => {
        syncFromPresence();
        const joined = (newPresences as unknown as PlayerSnapshot[])?.[0];
        if (joined && joined.clientId !== myId && isHostRef.current) {
          channel.send({
            type: "broadcast",
            event: "room_state",
            payload: roomRef.current,
          });
        }
      })
      .on("presence", { event: "leave" }, syncFromPresence)
      .on("broadcast", { event: "room_state" }, ({ payload }) => {
        const nextRoom = payload as RoomStatePayload;
        setRoom(nextRoom);
        if (nextRoom.phase === "countdown" || nextRoom.phase === "waiting") {
          setOpponent((prev) =>
            prev ? { ...prev, score: 0, wordsCount: 0, done: false, words: undefined } : null
          );
        }
      })
      .on("broadcast", { event: "request_state" }, () => {
        if (!isHostRef.current) return;
        channel.send({
          type: "broadcast",
          event: "room_state",
          payload: roomRef.current,
        });
      })
      .on("broadcast", { event: "player_hello" }, ({ payload }) => {
        const snap = payload as PlayerSnapshot;
        if (snap.clientId === myId) return;
        setOpponent((prev) => ({
          clientId: snap.clientId,
          name: snap.name || prev?.name || "Opponent",
          score: prev?.score ?? snap.score ?? 0,
          wordsCount: prev?.wordsCount ?? snap.wordsCount ?? 0,
          done: prev?.done ?? snap.done ?? false,
          words: prev?.words ?? snap.words,
        }));
        if (isHostRef.current) {
          channel.send({
            type: "broadcast",
            event: "room_state",
            payload: roomRef.current,
          });
        }
      })
      .on("broadcast", { event: "score_update" }, ({ payload }) => {
        const snap = payload as PlayerSnapshot;
        if (snap.clientId === myId) return;
        setOpponent((prev) => ({
          clientId: snap.clientId,
          name: snap.name || prev?.name || "Opponent",
          score: snap.score,
          wordsCount: snap.wordsCount,
          done: snap.done,
          words: prev?.words,
        }));
      })
      .on("broadcast", { event: "player_finished" }, ({ payload }) => {
        const snap = payload as PlayerSnapshot;
        if (snap.clientId === myId) return;
        setOpponent(snap);
      })
      .subscribe(async (status) => {
        const ok = status === "SUBSCRIBED";
        setConnected(ok);
        if (!ok) return;

        const helloPayload: PlayerSnapshot = {
          clientId: myId,
          name: playerNameRef.current || (isHostRef.current ? "Host" : "Challenger"),
          score: 0,
          wordsCount: 0,
          done: false,
        };

        await channel.track(helloPayload);

        channel.send({
          type: "broadcast",
          event: "player_hello",
          payload: helloPayload,
        });

        if (!isHostRef.current) {
          channel.send({
            type: "broadcast",
            event: "request_state",
            payload: {},
          });
        }
      });

    channelRef.current = channel;

    const retryTimer = window.setInterval(() => {
      if (channelRef.current !== channel) return;
      channel.send({
        type: "broadcast",
        event: "player_hello",
        payload: {
          clientId: myId,
          name: playerNameRef.current || (isHostRef.current ? "Host" : "Challenger"),
          score: 0,
          wordsCount: 0,
          done: false,
        } satisfies PlayerSnapshot,
      });
    }, 2500);

    return () => {
      window.clearInterval(retryTimer);
      setConnected(false);
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [normalizedCode]);

  useEffect(() => {
    const channel = channelRef.current;
    if (!channel || !connected) return;
    void channel.track({
      clientId: clientIdRef.current,
      name: playerName || (isHost ? "Host" : "Challenger"),
      score: 0,
      wordsCount: 0,
      done: false,
    } satisfies PlayerSnapshot);
  }, [connected, isHost, playerName]);

  const startMatch = useCallback(
    (durationSec = 80) => {
      const now = Date.now();
      const next: RoomStatePayload = {
        phase: "countdown",
        seed: `${normalizedCode}-${now}`,
        durationSec,
        startsAt: now + 3000,
        endsAt: now + 3000 + durationSec * 1000,
        hostId: clientIdRef.current,
      };
      setRoom(next);
      setOpponent((prev) =>
        prev ? { ...prev, score: 0, wordsCount: 0, done: false, words: undefined } : null
      );
      channelRef.current?.send({
        type: "broadcast",
        event: "room_state",
        payload: next,
      });
    },
    [normalizedCode]
  );

  const sendScoreUpdate = useCallback(
    (score: number, wordsCount: number, done = false) => {
      channelRef.current?.send({
        type: "broadcast",
        event: "score_update",
        payload: {
          clientId: clientIdRef.current,
          name: playerNameRef.current || "Player",
          score,
          wordsCount,
          done,
        } satisfies PlayerSnapshot,
      });
    },
    []
  );

  const sendFinished = useCallback(
    (score: number, wordsCount: number, words: VerifiedWord[]) => {
      channelRef.current?.send({
        type: "broadcast",
        event: "player_finished",
        payload: {
          clientId: clientIdRef.current,
          name: playerNameRef.current || "Player",
          score,
          wordsCount,
          done: true,
          words,
        } satisfies PlayerSnapshot,
      });
    },
    []
  );

  return {
    connected,
    room,
    setRoom,
    opponent,
    startMatch,
    sendScoreUpdate,
    sendFinished,
  };
}