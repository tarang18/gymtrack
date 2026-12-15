const UPSTREAM_ORIGIN = 'https://gymtrack-tribe.vercel.app';

export default {
  async fetch(request, env, ctx) {
    const incomingUrl = new URL(request.url);
    const upstreamUrl = new URL(incomingUrl.pathname + incomingUrl.search, UPSTREAM_ORIGIN);

    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('x-forwarded-host');
    headers.delete('cf-connecting-ip');
    headers.delete('cf-ipcountry');
    headers.delete('cf-ray');
    headers.delete('cf-visitor');

    const isImmutableAsset =
      (request.method === 'GET' || request.method === 'HEAD') &&
      incomingUrl.pathname.startsWith('/assets/');

    if (isImmutableAsset) {
      const cache = caches.default;
      const cacheKey = new Request(upstreamUrl.toString(), { method: request.method });
      const cached = await cache.match(cacheKey);
      if (cached) {
        return cached;
      }

      const assetRes = await fetch(upstreamUrl.toString(), {
        method: request.method,
        headers,
        redirect: 'manual'
      });

      if (assetRes.ok) {
        const toCache = new Response(assetRes.body, assetRes);
        toCache.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
        ctx.waitUntil(cache.put(cacheKey, toCache.clone()));
        return toCache;
      }
      return assetRes;
    }

    const init = {
      method: request.method,
      headers,
      redirect: 'manual'
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = request.body;
    }

    return fetch(upstreamUrl.toString(), init);
  }
};
