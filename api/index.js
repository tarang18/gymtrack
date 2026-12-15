import { get, put } from '@vercel/blob';
import { handleApiRoute } from '../server/apiRouter.js';
import { DEFAULT_DATABASE } from '../src/data/defaultData.js';

const BLOB_PATH = 'gymtrack-db.json';
const memoryFallbackByScope = new Map();

function resolveBlobPath(scopeKey = 'default') {
  if (!scopeKey || scopeKey === 'default') return BLOB_PATH;
  if (scopeKey === 'accounts_index') return 'gymtrack-accounts-index.json';
  const safe = String(scopeKey).replace(/[^a-zA-Z0-9_-]/g, '');
  return `accounts/${safe}.json`;
}

function resolveRedisConfig() {
  const url = String(
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    ''
  ).trim().replace(/\/+$/, '');
  const token = String(
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    ''
  ).trim();
  return url && token ? { url, token } : null;
}

function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN);
}

async function loadCloudScope(scopeKey = 'default') {
  const blobPath = resolveBlobPath(scopeKey);
  const redis = resolveRedisConfig();
  if (redis) {
    try {
      const key = `tribe:scope:${blobPath}`;
      const res = await fetch(`${redis.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${redis.token}` },
        cache: 'no-store'
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (typeof json?.result === 'string' && json.result) {
          const parsed = JSON.parse(json.result);
          if (parsed && typeof parsed === 'object') {
            memoryFallbackByScope.set(scopeKey, parsed);
            return parsed;
          }
        }
      }
    } catch (err) {
      console.error(`Redis read fallback (${blobPath}):`, err?.message || err);
    }
  }
  if (!redis && hasBlobStorage()) {
    try {
      const result = await get(blobPath, { access: 'private', useCache: false });
      if (result?.statusCode === 200 && result.stream) {
        const raw = await new Response(result.stream).text();
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          memoryFallbackByScope.set(scopeKey, parsed);
          return parsed;
        }
      }
    } catch (err) {
      console.error(`Blob read fallback (${blobPath}):`, err?.message || err);
    }
  }
  const cached = memoryFallbackByScope.get(scopeKey);
  return cached ? JSON.parse(JSON.stringify(cached)) : null;
}

async function loadCloudDb(scopeKey = 'default') {
  const loaded = await loadCloudScope(scopeKey);
  if (loaded) return loaded;
  const seeded = JSON.parse(JSON.stringify(DEFAULT_DATABASE));
  memoryFallbackByScope.set(scopeKey, seeded);
  return JSON.parse(JSON.stringify(seeded));
}

async function saveCloudScope(nextData, scopeKey = 'default') {
  const blobPath = resolveBlobPath(scopeKey);
  memoryFallbackByScope.set(scopeKey, JSON.parse(JSON.stringify(nextData)));
  const redis = resolveRedisConfig();
  if (redis) {
    try {
      const key = `tribe:scope:${blobPath}`;
      const res = await fetch(`${redis.url}/set/${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${redis.token}`,
          'Content-Type': 'text/plain; charset=utf-8'
        },
        body: JSON.stringify(nextData)
      });
      if (!res.ok) {
        console.error(`Redis write failed (${blobPath}): HTTP ${res.status}`);
        return false;
      }
      return true;
    } catch (err) {
      console.error(`Redis write failed (${blobPath}):`, err?.message || err);
      return false;
    }
  }
  if (!hasBlobStorage()) return true;

  try {
    await put(blobPath, JSON.stringify(nextData, null, 2), {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json'
    });
    return true;
  } catch (err) {
    console.error(`Blob write failed (${blobPath}):`, err?.message || err);
    return false;
  }
}

async function saveCloudDb(nextDb, scopeKey = 'default') {
  return saveCloudScope(nextDb, scopeKey);
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Tribe-Account, X-Tribe-Token'
};

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const rewrittenPath = url.searchParams.get('path');
  const pathname = rewrittenPath ? `/api/${rewrittenPath.replace(/^\/+/, '')}` : url.pathname;
  const headersObj = Object.fromEntries(request.headers.entries());

  try {
    const result = await handleApiRoute({
      pathname,
      method: request.method,
      headers: headersObj,
      searchParams: url.searchParams,
      getBody: async () => {
        try {
          const text = await request.text();
          return text ? JSON.parse(text) : {};
        } catch {
          return {};
        }
      },
      loadDb: loadCloudDb,
      saveDb: saveCloudDb,
      loadScope: loadCloudScope,
      saveScope: saveCloudScope
    });

    if (result.html) {
      return new Response(result.html, {
        status: result.status || 200,
        headers: {
          ...CORS_HEADERS,
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store'
        }
      });
    }

    if (result.redirectUrl) {
      return new Response(null, {
        status: result.status || 302,
        headers: {
          ...CORS_HEADERS,
          Location: result.redirectUrl
        }
      });
    }

    return Response.json(result.body, {
      status: result.status,
      headers: CORS_HEADERS
    });
  } catch (err) {
    console.error('Vercel API error on', pathname, err);
    return Response.json(
      { error: 'Internal Server Error', details: err?.message || 'Unknown error' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}

export async function GET(request) {
  return handleRequest(request);
}

export async function POST(request) {
  return handleRequest(request);
}

export async function PUT(request) {
  return handleRequest(request);
}

export async function DELETE(request) {
  return handleRequest(request);
}

export async function OPTIONS(request) {
  return handleRequest(request);
}
