import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_DATABASE } from '../src/data/defaultData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, '..', 'data', 'database.json');

export { DEFAULT_DATABASE };

export function loadDatabase() {
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const loaded = JSON.parse(raw);
      if (!Array.isArray(loaded.activityLogs)) {
        loaded.activityLogs = DEFAULT_DATABASE.activityLogs || [];
      }
      return loaded;
    }
  } catch (err) {
    console.error('Error loading database, resetting to default:', err);
  }

  // If file doesn't exist, create it with default
  saveDatabase(DEFAULT_DATABASE);
  return DEFAULT_DATABASE;
}

export function saveDatabase(data) {
  try {
    const dir = path.dirname(DB_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error writing database:', err);
    return false;
  }
}
