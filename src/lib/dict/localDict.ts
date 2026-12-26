const DICT_URL = "/dicts/en.txt";
const CACHE_NAME = "tilehunt-dicts-v3";

let cachedSet: Set<string> | null = null;
let loadingPromise: Promise<Set<string>> | null = null;

function parseDictText(text: string): Set<string> {
  const trimmed = text.trimStart();
  if (
    trimmed.startsWith("<!DOCTYPE") ||
    trimmed.startsWith("<html") ||
    trimmed.startsWith("<HTML")
  ) {
    throw new Error("Dictionary response is HTML, not /dicts/en.txt");
  }

  const set = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const word = line.trim().toUpperCase();
    if (word.length >= 3 && word.length <= 16 && /^[A-Z]+$/.test(word)) {
      set.add(word);
    }
  }

  if (set.size === 0) {
    throw new Error("Dictionary is empty");
  }

  return set;
}

export async function loadLocalDictionary(): Promise<Set<string>> {
  if (cachedSet) return cachedSet;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    let text: string | null = null;

    // 1. Skús sieť (čerstvé /dicts/en.txt) a ulož do Cache API pre offline
    try {
      const res = await fetch(DICT_URL, { cache: "no-cache" });
      if (res.ok) {
        const body = await res.text();
        parseDictText(body); // overí, že to nie je HTML ani prázdny súbor
        text = body;

        if (typeof caches !== "undefined") {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(
            DICT_URL,
            new Response(body, {
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        }
      }
    } catch {
      // offline alebo chyba siete -> skús Cache API
    }

    // 2. Offline fallback len z Cache API (stále ten istý /dicts/en.txt)
    if (text === null && typeof caches !== "undefined") {
      try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(DICT_URL);
        if (cached && cached.ok) {
          text = await cached.text();
        }
      } catch {
        // nič
      }
    }

    if (!text) {
      throw new Error("Unable to load /dicts/en.txt");
    }

    const parsed = parseDictText(text);
    cachedSet = parsed;
    return parsed;
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}