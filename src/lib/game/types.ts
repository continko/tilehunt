export type GameMode = "solo" | "pvp";
export type DictLang = "en" | "sk";

export interface WordEntry {
  word: string;
  points: number;
}

export interface SoloBest {
  bestScore: number;
  bestWords: number;
  bestWord: string | null;
}