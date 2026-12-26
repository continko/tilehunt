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
  const clientIdRef = useRef<string>(
    typeof crypto !== "undefined" ? crypto.randomUUID().slice(0, 8) : "p1"
  );
  const channelRef = useRef<RealtimeChannel | null>(null);

  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomStatePayload>({
    phase: "waiting",
    seed: `room:${code}`,
    durationSec: 80,
    startsAt: null,
    endsAt: null,
    hostId: isHost ? clientIdRef.current : "",
  });
  const [opponent, setOpponent] = useState<PlayerSnapshot | null>(null);
  const roomRef = useRef(room);
  roomRef.current = room;

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase.channel(`tilehunt:room:${code}`, {
      config: { broadcast: { self: false } },
    });

    channel
      .on("broadcast", { event: "room_state" }, ({ payload }) => {
        setRoom(payload as RoomStatePayload);
      })
      .on("broadcast", { event: "request_state" }, () => {
        if (!isHost) return;
        channel.send({
          type: "broadcast",
          event: "room_state",
          payload: roomRef.current,
        });
      })
      .on("broadcast", { event: "player_hello" }, ({ payload }) => {
        const snap = payload as PlayerSnapshot;
        if (snap.clientId === clientIdRef.current) return;
        setOpponent((prev) => ({ ...prev, ...snap }));
        if (isHost) {
          channel.send({
            type: "broadcast",
            event: "room_state",
            payload: roomRef.current,
          });
        }
      })
      .on("broadcast", { event: "score_update" }, ({ payload }) => {
        const snap = payload as PlayerSnapshot;
        if (snap.clientId === clientIdRef.current) return;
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
        if (snap.clientId === clientIdRef.current) return;
        setOpponent(snap);
      })
      .subscribe((status) => {
        const ok = status === "SUBSCRIBED";
        setConnected(ok);
        if (ok) {
          channel.send({
            type: "broadcast",
            event: "player_hello",
            payload: {
              clientId: clientIdRef.current,
              name: playerName,
              score: 0,
              wordsCount: 0,
              done: false,
            } satisfies PlayerSnapshot,
          });
          if (!isHost) {
            channel.send({
              type: "broadcast",
              event: "request_state",
              payload: {},
            });
          }
        }
      });

    channelRef.current = channel;
    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [code, isHost, playerName]);

  const startMatch = useCallback(
    (durationSec = 80) => {
      const now = Date.now();
      const next: RoomStatePayload = {
        phase: "countdown",
        seed: `${code}-${now}`,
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
    [code]
  );

  const sendScoreUpdate = useCallback(
    (score: number, wordsCount: number, done = false) => {
      channelRef.current?.send({
        type: "broadcast",
        event: "score_update",
        payload: {
          clientId: clientIdRef.current,
          name: playerName,
          score,
          wordsCount,
          done,
        } satisfies PlayerSnapshot,
      });
    },
    [playerName]
  );

  const sendFinished = useCallback(
    (score: number, wordsCount: number, words: VerifiedWord[]) => {
      channelRef.current?.send({
        type: "broadcast",
        event: "player_finished",
        payload: {
          clientId: clientIdRef.current,
          name: playerName,
          score,
          wordsCount,
          done: true,
          words,
        } satisfies PlayerSnapshot,
      });
    },
    [playerName]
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