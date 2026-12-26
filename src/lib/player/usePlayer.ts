"use client";

import { useCallback, useEffect, useState } from "react";

const ID_KEY = "tilehunt:player-id:v1";
const NAME_KEY = "tilehunt:player-name:v1";

export function usePlayer() {
  const [playerId, setPlayerId] = useState<string>("");
  const [playerName, setPlayerName] = useState<string>("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      let id = localStorage.getItem(ID_KEY);
      if (!id) {
        id = crypto.randomUUID().slice(0, 12);
        localStorage.setItem(ID_KEY, id);
      }
      setPlayerId(id);

      const savedName = localStorage.getItem(NAME_KEY);
      if (savedName) setPlayerName(savedName.trim());
    } catch {
      setPlayerId("anon-" + Math.random().toString(36).slice(2, 10));
    } finally {
      setHydrated(true);
    }
  }, []);

  const updateName = useCallback((next: string) => {
    const cleaned = next.replace(/\s+/g, " ").trim().slice(0, 20);
    setPlayerName(cleaned);
    try {
      if (cleaned) {
        localStorage.setItem(NAME_KEY, cleaned);
      } else {
        localStorage.removeItem(NAME_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const hasNickname = playerName.trim().length >= 2;

  return { playerId, playerName, hasNickname, hydrated, updateName };
}