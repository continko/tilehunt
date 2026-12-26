import type { DictLang } from "./types";

const WORD_HUNT_POOL =
  // Vyvážené samohlásky (cca 38–40 % výskytu)
  "EEEEEEEEAAAAAAOOOOOOIIIIIUUUU" +
  // Najčastejšie spoluhlásky (jadro anglických slov)
  "RRRRRRTTTTTTSSSSSSLLLLLNNNNNDDDDCCCCMMMMMPPPPHHHH" +
  // Stredné spoluhlásky
  "BBBBFFGGWWYY" +
  // Zriedkavé (bez samotného Q, nech nevznikajú mŕtve boardy)
  "KKVVZXJ";

const VOWELS = new Set(["A", "E", "I", "O", "U"]);

// Jednoduchý seedovaný PRNG (Mulberry32)
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

export function generateBoard(seed: string, _lang: DictLang = "en"): string {
  const normalizedSeed = (seed || "DEFAULT").trim().toUpperCase();
  const rand = mulberry32(hashSeed(normalizedSeed));

  const cells: string[] = [];
  for (let i = 0; i < 16; i++) {
    const idx = Math.floor(rand() * WORD_HUNT_POOL.length);
    cells.push(WORD_HUNT_POOL[idx]);
  }

  // Poistka: aspoň 5 samohlások na 4x4 boarde
  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const fallbackVowels = ["E", "A", "O", "I", "U"];
  let vowelCount = cells.filter((c) => VOWELS.has(c)).length;
  let ptr = 0;

  while (vowelCount < 5 && ptr < indices.length) {
    const pos = indices[ptr++];
    if (!VOWELS.has(cells[pos])) {
      cells[pos] = fallbackVowels[Math.floor(rand() * fallbackVowels.length)];
      vowelCount++;
    }
  }

  return cells.join("");
}

export function makeRoomCode(length = 5): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}