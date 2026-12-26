import fs from "node:fs/promises";
import path from "node:path";

let serverDictPromise: Promise<Set<string>> | null = null;

export async function getServerDictionary(): Promise<Set<string>> {
  if (serverDictPromise) return serverDictPromise;

  serverDictPromise = (async () => {
    try {
      const filePath = path.join(process.cwd(), "public", "dicts", "en.txt");
      const raw = await fs.readFile(filePath, "utf8");
      const set = new Set<string>();

      for (const line of raw.split(/\r?\n/)) {
        const word = line.trim().toUpperCase();
        if (word.length >= 3 && word.length <= 16 && /^[A-Z]+$/.test(word)) {
          set.add(word);
        }
      }

      if (set.size === 0) {
        throw new Error("Server dictionary is empty");
      }

      return set;
    } catch (err) {
      serverDictPromise = null;
      throw err;
    }
  })();

  return serverDictPromise;
}