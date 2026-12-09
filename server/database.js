import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DATABASE } from '../src/data/defaultData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'database.json');

function resolveScopePath(scopeKey = 'default') {
  if (!scopeKey || scopeKey === 'default') return DB_PATH;
  if (scopeKey === 'accounts_index') return path.join(DATA_DIR, 'accounts-index.json');
  const safe = String(scopeKey).replace(/[^a-zA-Z0-9_-]/g, '');
  return path.join(DATA_DIR, 'accounts', `${safe}.json`);
}

export { DEFAULT_DATABASE };

export function loadScopedDatabase(scopeKey = 'default', fallbackData = null) {
  const targetPath = resolveScopePath(scopeKey);
  try {
    if (fs.existsSync(targetPath)) {
      const raw = fs.readFileSync(targetPath, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error(`Error loading scope "${scopeKey}":`, err);
  }
  return fallbackData ? JSON.parse(JSON.stringify(fallbackData)) : null;
}

export function saveScopedDatabase(data, scopeKey = 'default') {
  const targetPath = resolveScopePath(scopeKey);
  try {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(targetPath, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error(`Error writing scope "${scopeKey}":`, err);
    return false;
  }
}

export function loadDatabase(scopeKey = 'default') {
  const loaded = loadScopedDatabase(scopeKey);
  if (loaded) {
    if (!Array.isArray(loaded.activityLogs)) {
      loaded.activityLogs = DEFAULT_DATABASE.activityLogs || [];
    }
    return loaded;
  }

  // If file doesn't exist, create it with default (only auto-seed default scope)
  if (!scopeKey || scopeKey === 'default') {
    saveDatabase(DEFAULT_DATABASE, 'default');
  }
  return JSON.parse(JSON.stringify(DEFAULT_DATABASE));
}

export function saveDatabase(data, scopeKey = 'default') {
  return saveScopedDatabase(data, scopeKey);
}
