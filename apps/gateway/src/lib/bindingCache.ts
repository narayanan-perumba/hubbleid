// Transient memory cache to hold verified profile details during device binding
// Preserves the Zero-Knowledge Storage architecture (never saved to database, automatically purged)

interface CachedBinding {
  profile: any;
  identityHash: string;
  phoneHash?: string;
  aadhaarHash?: string;
  refreshToken?: string;
  refreshTokenExpiresAt?: number;
  pehchaanId?: string;
  createdAt: number;
}

const cache = new Map<String, CachedBinding>();
const TTL_MS = 2 * 60 * 1000; // 2 minutes binding lifetime

export function saveBindingProfile(
  state: string,
  profile: any,
  identityHash: string,
  phoneHash?: string,
  aadhaarHash?: string,
  refreshToken?: string,
  refreshTokenExpiresAt?: number,
  pehchaanId?: string
) {
  cache.set(state, {
    profile,
    identityHash,
    phoneHash,
    aadhaarHash,
    refreshToken,
    refreshTokenExpiresAt,
    pehchaanId,
    createdAt: Date.now(),
  });

  // Automatically purge after 2 minutes to prevent leaks
  setTimeout(() => {
    if (cache.has(state)) {
      cache.delete(state);
    }
  }, TTL_MS);
}

export function getBindingProfile(state: string): CachedBinding | null {
  const item = cache.get(state);
  if (!item) return null;

  // Single-use delivery: purge immediately on retrieval
  cache.delete(state);
  return item;
}
