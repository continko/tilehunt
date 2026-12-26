const DICT_URL = "/dicts/en.txt";
const CACHE_NAME = "tilehunt-dicts-v1";
const META_KEY = "tilehunt:dict-en-meta:v1";

const FALLBACK_EN_WORDS = [
  "PEAL", "PEALS", "LEAP", "LEAPS", "PALE", "PALES", "SLATE", "SLATES",
  "RATE", "RATES", "RATER", "TEAR", "TEARS", "SEAT", "EAST", "TEAM", "MEAT",
  "BOAT", "COAT", "STAR", "RATS", "ARTS", "LATE", "TALE", "TALES", "SALT",
  "LAST", "SLAT", "EAR", "ERA", "ARE", "TEA", "EAT", "ATE", "PET", "BET",
  "SET", "LET", "NET", "TEN", "PEN", "MEN", "OAK", "OAKS", "TREE", "TREES",
  "STORM", "SPORT", "SMART", "START", "TRAIN", "TRAINS", "BRAIN", "GRAIN",
];

let cachedSet: Set<string> | null = null;
let loadingPromise: Promise<Set<string>> | null = null;

function parseWords(text: string): Set<string> {
  const set = new Set<string>();
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const word = lines[i].trim().toUpperCase();
    // Len písmená A-Z, dĺžka 3..16 (na 4x4 mriežke nemá zmysel dlhšie)
    if (word.length >= 3 && word.length <= 16 && /^[A-Z]+$/.test(word)) {
      set.add(word);
    }
  }
  return set;
}

async function fetchDictResponse(): Promise<Response | null> {
  // 1. Skús Cache API (funguje aj offline po prvom načítaní)
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(DICT_URL);
      if (cached && cached.ok) {
        return cached;
      }

      const networkRes = await fetch(DICT_URL);
      if (networkRes.ok) {
        await cache.put(DICT_URL, networkRes.clone());
        try {
          localStorage.setItem(META_KEY, String(Date.now()));
        } catch {
          // ignoruj storage limit
        }
        return networkRes;
      }
    } catch {
      // spadne na obyčajný fetch
    }
  }

  // 2. Fallback fetch
  try {
    const res = await fetch(DICT_URL, { cache: "force-cache" });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

export async function loadLocalDictionary(): Promise<Set<string>> {
  if (cachedSet) return cachedSet;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const res = await fetchDictResponse();
    if (res) {
      const text = await res.text();
      const parsed = parseWords(text);
      if (parsed.size > 0) {
        cachedSet = parsed;
        return cachedSet;
      }
    }

    cachedSet = new Set(FALLBACK_EN_WORDS);
    return cachedSet;
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}