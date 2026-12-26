"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isAdjacent } from "@/lib/game/validator";

interface BoardGridProps {
  board: string;
  disabled?: boolean;
  onSubmitPath: (path: number[]) => void;
}

const SIZE = 4;

interface Point {
  x: number;
  y: number;
}

export function BoardGrid({ board, disabled = false, onSubmitPath }: BoardGridProps) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const pathRef = useRef<number[]>([]);
  const draggingRef = useRef(false);
  const disabledRef = useRef(disabled);
  const onSubmitPathRef = useRef(onSubmitPath);

  const [path, setPath] = useState<number[]>([]);
  const [dragging, setDragging] = useState(false);
  const [lineCoords, setLineCoords] = useState<Point[]>([]);

  useEffect(() => {
    disabledRef.current = disabled;
  }, [disabled]);

  useEffect(() => {
    onSubmitPathRef.current = onSubmitPath;
  }, [onSubmitPath]);

  const tiles = useMemo(() => board.slice(0, SIZE * SIZE).split(""), [board]);

  const syncLineCoords = useCallback((currentPath: number[]) => {
    const gridEl = gridRef.current;
    if (!gridEl || currentPath.length < 2) {
      setLineCoords([]);
      return;
    }

    const gridRect = gridEl.getBoundingClientRect();
    const pts: Point[] = [];

    for (const idx of currentPath) {
      const tileEl = tileRefs.current[idx];
      if (!tileEl) continue;
      const r = tileEl.getBoundingClientRect();
      pts.push({
        x: r.left - gridRect.left + r.width / 2,
        y: r.top - gridRect.top + r.height / 2,
      });
    }

    setLineCoords(pts);
  }, []);

  const hitTestTile = useCallback((clientX: number, clientY: number): number | null => {
    // 1. Priamy zásah do dlaždice
    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const el = tileRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
        return i;
      }
    }

    // 2. Šikmé ťahanie cez gap: najlepší stred dlaždice v rozumnom dosahu
    let bestIdx: number | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < SIZE * SIZE; i += 1) {
      const el = tileRefs.current[i];
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const distSq = dx * dx + dy * dy;

      const maxRadius = Math.max(r.width, r.height) * 0.72;
      if (distSq <= maxRadius * maxRadius && distSq < bestDistSq) {
        bestDistSq = distSq;
        bestIdx = i;
      }
    }

    return bestIdx;
  }, []);

  const stepToIndex = useCallback(
    (idx: number | null) => {
      if (idx === null || !draggingRef.current || disabledRef.current) return;

      const prev = pathRef.current;
      if (prev.length === 0) {
        pathRef.current = [idx];
        setPath([idx]);
        syncLineCoords([idx]);
        return;
      }

      const last = prev[prev.length - 1];
      if (idx === last) return;

      // Backtrack na predchádzajúcu dlaždicu
      if (prev.length >= 2 && prev[prev.length - 2] === idx) {
        const next = prev.slice(0, -1);
        pathRef.current = next;
        setPath(next);
        syncLineCoords(next);
        return;
      }

      // Šikmé aj rovné susedstvo (8 smerov)
      if (!prev.includes(idx) && isAdjacent(last, idx, SIZE)) {
        const next = [...prev, idx];
        pathRef.current = next;
        setPath(next);
        syncLineCoords(next);
      }
    },
    [syncLineCoords]
  );

  const finishDrag = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);

    const finalPath = pathRef.current;
    pathRef.current = [];
    setPath([]);
    setLineCoords([]);

    if (finalPath.length >= 3) {
      onSubmitPathRef.current(finalPath);
    }
  }, []);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current || disabledRef.current) return;
      stepToIndex(hitTestTile(e.clientX, e.clientY));
    };

    const onPointerUp = () => {
      finishDrag();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [finishDrag, hitTestTile, stepToIndex]);

  const handleTilePointerDown = (idx: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabledRef.current) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;

    draggingRef.current = true;
    setDragging(true);
    pathRef.current = [idx];
    setPath([idx]);
    syncLineCoords([idx]);
  };

  const activeWord = path.map((i) => tiles[i] ?? "").join("");

  const gridSize = useMemo(() => {
    const el = gridRef.current;
    if (!el) return { width: 0, height: 0 };
    return { width: el.clientWidth, height: el.clientHeight };
  }, [lineCoords.length]);

  const polylinePoints = lineCoords.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="space-y-3 select-none">
      <div className="h-9 flex items-center justify-center rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-mono text-base font-bold tracking-widest text-[var(--accent-bright)]">
        {activeWord || "SWIPE A WORD"}
      </div>

      <div
        ref={gridRef}
        className={`relative grid grid-cols-4 gap-2.5 p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] touch-none ${
          dragging ? "cursor-grabbing" : ""
        }`}
      >
        {lineCoords.length > 1 && gridSize.width > 0 && gridSize.height > 0 && (
          <svg
            viewBox={`0 0 ${gridSize.width} ${gridSize.height}`}
            className="pointer-events-none absolute inset-0 z-10 h-full w-full"
          >
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="var(--accent-bright)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.8"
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
              onPointerDown={(e) => handleTilePointerDown(idx, e)}
              className={`relative z-20 aspect-square rounded-xl font-extrabold text-2xl flex items-center justify-center border touch-none transition-transform duration-75 cursor-pointer disabled:opacity-45 ${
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