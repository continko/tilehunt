"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface BoardGridProps {
  board: string;
  disabled?: boolean;
  onSubmitPath: (path: number[]) => void;
  onSubmitWord?: (word: string) => void;
}

const SIZE = 4;

function findLetterIndices(board: string, word: string): number[] | null {
  const letters = board.slice(0, SIZE * SIZE).toUpperCase().split("");
  const used = new Array<boolean>(letters.length).fill(false);
  const indices: number[] = [];

  for (const ch of word.toUpperCase()) {
    const foundIdx = letters.findIndex((tile, idx) => tile === ch && !used[idx]);
    if (foundIdx === -1) return null;
    used[foundIdx] = true;
    indices.push(foundIdx);
  }

  return indices;
}

export function BoardGrid({
  board,
  disabled = false,
  onSubmitPath,
  onSubmitWord,
}: BoardGridProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [typed, setTyped] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const tiles = useMemo(() => board.slice(0, SIZE * SIZE).split(""), [board]);

  const matchedIndices = useMemo(() => {
    if (!typed) return [];
    return findLetterIndices(board, typed) ?? [];
  }, [board, typed]);

  const canBuildWord = typed.length > 0 && matchedIndices.length === typed.length;

  useEffect(() => {
    if (disabled) {
      setTyped("");
      setFeedback(null);
    }
  }, [disabled]);

  const submitCurrentWord = useCallback(() => {
    if (disabled) return;
    const clean = typed.trim().toUpperCase();
    if (clean.length < 3) {
      setFeedback("Min. 3 letters");
      return;
    }

    const indices = findLetterIndices(board, clean);
    if (!indices) {
      setFeedback("Not enough matching letters on board");
      return;
    }

    setFeedback(null);
    setTyped("");

    if (onSubmitWord) {
      onSubmitWord(clean);
    } else {
      onSubmitPath(indices);
    }
  }, [board, disabled, onSubmitPath, onSubmitWord, typed]);

  const handleTileClick = (letter: string) => {
    if (disabled) return;
    setFeedback(null);
    setTyped((prev) => (prev.length >= 16 ? prev : prev + letter));
    inputRef.current?.focus();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={typed}
          disabled={disabled}
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="send"
          placeholder={disabled ? "WAIT FOR ROUND" : "TYPE A WORD..."}
          onChange={(e) => {
            setFeedback(null);
            const cleaned = e.target.value
              .toUpperCase()
              .replace(/[^A-Z]/g, "")
              .slice(0, 16);
            setTyped(cleaned);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submitCurrentWord();
            } else if (e.key === "Escape") {
              setTyped("");
              setFeedback(null);
            }
          }}
          className="flex-1 h-11 px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] focus:border-[var(--border-accent)] outline-none font-mono text-base font-bold tracking-widest uppercase text-[var(--accent-bright)] placeholder:text-[var(--text-muted)] disabled:opacity-45"
        />
        <button
          type="button"
          disabled={disabled || typed.length < 3}
          onClick={submitCurrentWord}
          className="h-11 px-4 rounded-xl text-sm font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-white disabled:opacity-40 transition cursor-pointer"
        >
          Send
        </button>
        <button
          type="button"
          disabled={disabled || typed.length === 0}
          onClick={() => {
            setTyped("");
            setFeedback(null);
          }}
          className="h-11 px-3 rounded-xl text-xs font-medium bg-[var(--bg-elevated)] text-[var(--text-main)] border border-[var(--border-subtle)] disabled:opacity-40 transition cursor-pointer"
        >
          Clear
        </button>
      </div>

      <div className="min-h-5 flex items-center justify-between px-1 text-xs">
        <span className={feedback ? "text-amber-400" : "text-[var(--text-muted)]"}>
          {feedback ??
            (typed.length === 0
              ? "Type any word buildable from board letters"
              : canBuildWord
                ? "Buildable from board letters"
                : "Missing letters on board")}
        </span>
        {typed.length > 0 && (
          <span className="font-mono text-[var(--accent-bright)]">
            {typed.length} letters
          </span>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
        {tiles.map((letter, idx) => {
          const order = matchedIndices.indexOf(idx);
          const isHighlighted = order !== -1;

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled}
              onClick={() => handleTileClick(letter)}
              className={`relative aspect-square rounded-xl font-extrabold text-xl sm:text-2xl flex items-center justify-center border transition cursor-pointer disabled:opacity-45 ${
                isHighlighted
                  ? "bg-[var(--tile-active-bg)] text-white border-[var(--border-accent)] shadow-[0_0_18px_var(--tile-active-glow)]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--border-accent)]"
              }`}
            >
              {letter}
              {isHighlighted && (
                <span className="absolute top-1 right-1.5 text-[10px] font-mono text-white/85">
                  {order + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}