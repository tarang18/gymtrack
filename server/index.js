import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDatabase, saveDatabase, loadScopedDatabase, saveScopedDatabase } from './database.js';
import { handleApiRoute } from './apiRouter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = process.env.PORT || 5050;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function serveStaticFrontend(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) {
    return false;
  }
  const safePath = path.normalize(pathname === '/' ? '/index.html' : pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html');
    if (!fs.existsSync(filePath)) return false;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  if (req.method === 'HEAD') {
    res.end();
    return true;
  }
  fs.createReadStream(filePath).pipe(res);
  return true;
}

function sendJSON(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Tribe-Account, X-Tribe-Token'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', err => reject(err));
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Tribe-Account, X-Tribe-Token'
    });
    return res.end();
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  try {
    if (pathname.startsWith('/api')) {
      const result = await handleApiRoute({
        pathname,
        method: req.method,
        headers: req.headers,
        searchParams: url.searchParams,
        getBody: () => parseBody(req),
        loadDb: (scope = 'default') => loadDatabase(scope),
        saveDb: (nextDb, scope = 'default') => saveDatabase(nextDb, scope),
        loadScope: (scope = 'default') => loadScopedDatabase(scope),
        saveScope: (nextData, scope = 'default') => saveScopedDatabase(nextData, scope)
      });
      if (result.html) {
        res.writeHead(result.status || 200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*'
        });
        return res.end(result.html);
      }
      if (result.redirectUrl) {
        res.writeHead(result.status || 302, {
          Location: result.redirectUrl,
          'Access-Control-Allow-Origin': '*'
        });
        return res.end();
      }
      return sendJSON(res, result.status, result.body);
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      if (serveStaticFrontend(req, res, pathname)) {
        return;
      }
    }

    return sendJSON(res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    console.error('Server error on', pathname, err);
    return sendJSON(res, 500, { error: 'Internal Server Error', details: err.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 FitPulse Backend REST API running at http://0.0.0.0:${PORT}`);
});
