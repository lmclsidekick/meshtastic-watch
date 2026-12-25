// GIFs in chat: GIPHY search for the page, done here so the API key stays on the PC running Watch.
//
// A GIF goes out as "g:<GIPHY id>" on MeshCore (as MeshCore Open sends and shows them) and as its GIPHY link on
// Meshtastic (its apps show the link). The page shows both, and GIPHY links, as the GIF (public/index.html, gifIdOf).

/** A GIPHY id, as MeshCore Open's "g:" messages carry it. */
export const GIF_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** What a GIPHY API key looks like (letters and digits). */
export const GIPHY_KEY = /^[A-Za-z0-9]{16,64}$/;
/** The GIF itself, from its id. */
export const gifUrl = (id: string) => `https://media.giphy.com/media/${id}/giphy.gif`;

export interface GifResult { id: string; title: string; preview: string; width: number; height: number }
export type GifSearch = { results: GifResult[]; next?: number };

export const GIF_LIMITS = { perPage: 24, maxQueryChars: 50, maxOffset: 480, cacheMs: 10 * 60_000, cacheEntries: 100, timeoutMs: 10_000 };

/**
 * GIPHY search (or, for an empty query, what's trending), rated G. Answers are kept 10 minutes: a free GIPHY key
 * allows only so many searches an hour.
 */
export class Gifs {
  private cache = new Map<string, { at: number; value: GifSearch }>();

  constructor(private key: () => string | undefined, private fetchImpl: typeof fetch = fetch, private now = () => Date.now()) {}

  get configured() { return !!this.key(); }

  async search(query: string, offset = 0): Promise<GifSearch> {
    const key = this.key();
    if (!key) throw new Error("No GIPHY API key is set");
    const q = query.trim().slice(0, GIF_LIMITS.maxQueryChars);
    const at = Math.max(0, Math.min(GIF_LIMITS.maxOffset, Math.floor(offset) || 0));
    const ck = `${q.toLowerCase()}|${at}`, hit = this.cache.get(ck);
    if (hit && this.now() - hit.at < GIF_LIMITS.cacheMs) return hit.value;

    const u = new URL(`https://api.giphy.com/v1/gifs/${q ? "search" : "trending"}`);
    u.search = new URLSearchParams({ api_key: key, limit: String(GIF_LIMITS.perPage), offset: String(at), rating: "g", ...(q ? { q, lang: "en" } : {}) }).toString();
    let r: Response;
    try { r = await this.fetchImpl(u, { signal: AbortSignal.timeout(GIF_LIMITS.timeoutMs) }); }
    catch { throw new Error("Couldn't reach GIPHY: is this PC online?"); }
    if (r.status === 401 || r.status === 403) throw new Error("GIPHY turned down the API key: check it in the GIF panel");
    if (r.status === 429) throw new Error("GIPHY's search limit for this key is used up for now: try again later");
    if (!r.ok) throw new Error(`GIPHY answered ${r.status}`);
    const j: any = await r.json().catch(() => ({}));
    const results: GifResult[] = [];
    for (const g of Array.isArray(j?.data) ? j.data : []) {
      const p = g?.images?.fixed_height_small ?? g?.images?.fixed_height;
      if (typeof g?.id !== "string" || !GIF_ID.test(g.id) || typeof p?.url !== "string" || !/^https:\/\/[a-z0-9.-]*giphy\.com\//.test(p.url)) continue;
      results.push({ id: g.id, title: String(g.title ?? "").slice(0, 100), preview: p.url, width: Number(p.width) || 0, height: Number(p.height) || 0 });
    }
    const total = Number(j?.pagination?.total_count) || 0, next = at + GIF_LIMITS.perPage;
    const value: GifSearch = { results, ...(results.length && next < total && next <= GIF_LIMITS.maxOffset ? { next } : {}) };
    this.cache.set(ck, { at: this.now(), value });
    while (this.cache.size > GIF_LIMITS.cacheEntries) this.cache.delete(this.cache.keys().next().value!);
    return value;
  }

  /** A new key: answers found with the old one are dropped. */
  keyChanged() { this.cache.clear(); }
}
