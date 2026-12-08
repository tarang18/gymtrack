import { get, put } from '@vercel/blob';
import { handleApiRoute } from '../server/apiRouter.js';
import { DEFAULT_DATABASE } from '../src/data/defaultData.js';

const BLOB_PATH = 'gymtrack-db.json';
let memoryFallbackDb = null;

function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.VERCEL_OIDC_TOKEN);
}

async function loadCloudDb() {
  if (hasBlobStorage()) {
    try {
      const result = await get(BLOB_PATH, { access: 'private', useCache: false });
      if (result?.statusCode === 200 && result.stream) {
        const raw = await new Response(result.stream).text();
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          memoryFallbackDb = parsed;
          return parsed;
        }
      }
    } catch (err) {
      console.error('Blob read fallback to default database:', err?.message || err);
    }
  }

  if (!memoryFallbackDb) {
    memoryFallbackDb = JSON.parse(JSON.stringify(DEFAULT_DATABASE));
  }
  return JSON.parse(JSON.stringify(memoryFallbackDb));
}

async function saveCloudDb(nextDb) {
  memoryFallbackDb = JSON.parse(JSON.stringify(nextDb));
  if (!hasBlobStorage()) return;

  try {
    await put(BLOB_PATH, JSON.stringify(nextDb, null, 2), {
      access: 'private',
      allowOverwrite: true,
      contentType: 'application/json'
    });
  } catch (err) {
    console.error('Blob write failed:', err?.message || err);
  }
}

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const url = new URL(request.url);
  const rewrittenPath = url.searchParams.get('path');
  const pathname = rewrittenPath ? `/api/${rewrittenPath.replace(/^\/+/, '')}` : url.pathname;

  try {
    const result = await handleApiRoute({
      pathname,
      method: request.method,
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
      saveDb: saveCloudDb
    });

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
