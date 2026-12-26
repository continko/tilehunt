"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isAdjacent } from "@/lib/game/validator";

interface BoardGridProps {
  board: string;
  disabled?: boolean;
  onSubmitPath: (path: number[]) => void;
}

const SIZE = 4;
const HIT_PADDING_RATIO = 0.22; // tolerancia do medzier medzi dlaždicami

export function BoardGrid({ board, disabled = false, onSubmitPath }: BoardGridProps) {
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pathRef = useRef<number[]>([]);
  const draggingRef = useRef(false);

  const [path, setPath] = useState<number[]>([]);
  const [dragging, setDragging] = useState(false);

  const tiles = useMemo(() => board.slice(0, SIZE * SIZE).split(""), [board]);

  const hitTestTile = useCallback((clientX: number, clientY: number): number | null => {
    // 1. Najprv presný zásah do samotného tlačidla
    for (let i = 0; i < tileRefs.current.length; i += 1) {
      const el = tileRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return i;
      }
    }

    // 2. Fallback pri rýchlom šikmom ťahaní cez medzeru (gap)
    let bestIdx: number | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < tileRefs.current.length; i += 1) {
      const el = tileRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const padX = r.width * HIT_PADDING_RATIO;
      const padY = r.height * HIT_PADDING_RATIO;

      if (
        clientX >= r.left - padX &&
        clientX <= r.right + padX &&
        clientY >= r.top - padY &&
        clientY <= r.bottom + padY
      ) {
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestIdx = i;
        }
      }
    }

    return bestIdx;
  }, []);

  const stepToIndex = useCallback((idx: number | null) => {
    if (idx === null || !draggingRef.current) return;

    const prev = pathRef.current;
    if (prev.length === 0) {
      pathRef.current = [idx];
      setPath([idx]);
      return;
    }

    const last = prev[prev.length - 1];
    if (idx === last) return;

    // krok späť na predchádzajúcu dlaždicu
    if (prev.length >= 2 && prev[prev.length - 2] === idx) {
      const next = prev.slice(0, -1);
      pathRef.current = next;
      setPath(next);
      return;
    }

    if (!prev.includes(idx) && isAdjacent(last, idx, SIZE)) {
      const next = [...prev, idx];
      pathRef.current = next;
      setPath(next);
    }
  }, []);

  const finishDrag = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);

    const finalPath = pathRef.current;
    pathRef.current = [];
    setPath([]);

    if (finalPath.length >= 3) {
      onSubmitPath(finalPath);
    }
  }, [onSubmitPath]);

  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current || disabled) return;
      stepToIndex(hitTestTile(e.clientX, e.clientY));
    };

    const onWindowPointerUp = () => {
      finishDrag();
    };

    window.addEventListener("pointermove", onWindowPointerMove, { passive: true });
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerUp);

    return () => {
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerUp);
    };
  }, [disabled, finishDrag, hitTestTile, stepToIndex]);

  const handlePointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    e.preventDefault();
    draggingRef.current = true;
    setDragging(true);
    pathRef.current = [idx];
    setPath([idx]);
  };

  const activeWord = path.map((i) => tiles[i] ?? "").join("");

  const svgPoints = path
    .map((idx) => {
      const r = Math.floor(idx / SIZE);
      const c = idx % SIZE;
      const x = ((c + 0.5) / SIZE) * 100;
      const y = ((r + 0.5) / SIZE) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="space-y-3 select-none">
      <div className="h-9 flex items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-base font-bold tracking-widest text-[var(--accent-bright)]">
        {activeWord || "SWIPE A WORD"}
      </div>

      <div
        className={`relative grid grid-cols-4 gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] touch-none ${
          dragging ? "cursor-grabbing" : ""
        }`}
      >
        {path.length > 1 && (
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute inset-3 z-10 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)]"
          >
            <polyline
              points={svgPoints}
              fill="none"
              stroke="var(--accent-bright)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.85"
            />
          </svg>
        )}

        {tiles.map((letter, idx) => {
          const order = path.indexOf(idx);
          const isSelected = order !== -1;

          return (
            <button
              key={idx}
              ref={(el) => {
                tileRefs.current[idx] = el;
              }}
              type="button"
              disabled={disabled}
              onPointerDown={(e) => handlePointerDown(idx, e)}
              className={`relative z-20 aspect-square rounded-xl font-extrabold text-2xl flex items-center justify-center border transition-transform duration-75 cursor-pointer disabled:opacity-45 ${
                isSelected
                  ? "bg-[var(--tile-active-bg)] text-white border-[var(--border-accent)] shadow-[0_0_20px_var(--tile-active-glow)] scale-[0.97]"
                  : "bg-[var(--bg-elevated)] text-[var(--text-main)] border-[var(--border-subtle)] hover:border-[var(--border-accent)]"
              }`}
            >
              {letter}
              {isSelected && (
                <span className="absolute top-1.5 right-2 text-[10px] font-mono text-white/80">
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