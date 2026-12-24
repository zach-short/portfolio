import type { EdgeCache } from '@/src/lib/release-manifest';

export function edgeCache(): EdgeCache | undefined {
  const storage = globalThis.caches as (CacheStorage & { default?: EdgeCache }) | undefined;
  return storage?.default;
}
