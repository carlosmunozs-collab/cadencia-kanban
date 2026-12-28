import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 4173);
const HOST = '127.0.0.1';
const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const DB_FILE = path.join(DATA_DIR, 'cadencia-db.json');

fs.mkdirSync(BACKUP_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

let lastBackupAt = 0;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 25 * 1024 * 1024) {
        reject(new Error('Payload demasiado grande'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function rotateBackupIfNeeded(content) {
  const now = Date.now();
  // Create at most one automatic backup every 5 minutes on write
  if (now - lastBackupAt < 5 * 60 * 1000 && fs.existsSync(BACKUP_DIR)) {
    const existing = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith('.json'));
    if (existing.length > 0) return;
  }
  lastBackupAt = now;
  const stamp = new Date(now).toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(BACKUP_DIR, `cadencia-${stamp}.json`);
  fs.writeFileSync(backupPath, content, 'utf8');

  // Keep latest 15 backups
  const files = fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .reverse();
  for (const old of files.slice(15)) {
    try {
      fs.unlinkSync(path.join(BACKUP_DIR, old));
    } catch {
      // ignore
    }
  }
}

function writeAtomic(filePath, content) {
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  const pathname = url.pathname;

  // Health endpoint
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      app: 'cadencia',
      mode: 'local-disk',
      dbPath: DB_FILE,
      hasDb: fs.existsSync(DB_FILE),
      timestamp: new Date().toISOString(),
    });
  }

  // Read DB
  if (pathname === '/api/state' && req.method === 'GET') {
    try {
      if (!fs.existsSync(DB_FILE)) {
        return sendJson(res, 200, { exists: false, data: null });
      }
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      return sendJson(res, 200, { exists: true, data: JSON.parse(raw) });
    } catch (err) {
      return sendJson(res, 500, { error: String(err) });
    }
  }

  // Save DB atomically
  if (pathname === '/api/state' && req.method === 'PUT') {
    try {
      const body = await readJsonBody(req);
      const serialized = JSON.stringify(body, null, 2);
      if (fs.existsSync(DB_FILE)) {
        rotateBackupIfNeeded(fs.readFileSync(DB_FILE, 'utf8'));
      }
      writeAtomic(DB_FILE, serialized);
      return sendJson(res, 200, { ok: true, savedAt: new Date().toISOString(), bytes: Buffer.byteLength(serialized) });
    } catch (err) {
      return sendJson(res, 500, { error: String(err) });
    }
  }

  // List backups
  if (pathname === '/api/backups' && req.method === 'GET') {
    try {
      const files = fs
        .readdirSync(BACKUP_DIR)
        .filter((f) => f.endsWith('.json'))
        .sort()
        .reverse()
        .map((name) => {
          const stat = fs.statSync(path.join(BACKUP_DIR, name));
          return { name, size: stat.size, mtime: stat.mtime.toISOString() };
        });
      return sendJson(res, 200, { backups: files });
    } catch (err) {
      return sendJson(res, 500, { error: String(err) });
    }
  }

  // Create manual backup
  if (pathname === '/api/backups' && req.method === 'POST') {
    try {
      if (!fs.existsSync(DB_FILE)) {
        return sendJson(res, 404, { error: 'No hay base de datos para respaldar' });
      }
      const content = fs.readFileSync(DB_FILE, 'utf8');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const name = `manual-${stamp}.json`;
      writeAtomic(path.join(BACKUP_DIR, name), content);
      return sendJson(res, 200, { ok: true, name });
    } catch (err) {
      return sendJson(res, 500, { error: String(err) });
    }
  }

  // Restore backup
  if (pathname.startsWith('/api/backups/') && req.method === 'POST') {
    try {
      const name = path.basename(decodeURIComponent(pathname.replace('/api/backups/', '')));
      const target = path.join(BACKUP_DIR, name);
      if (!fs.existsSync(target)) return sendJson(res, 404, { error: 'Respaldo no encontrado' });
      const content = fs.readFileSync(target, 'utf8');
      writeAtomic(DB_FILE, content);
      return sendJson(res, 200, { ok: true, data: JSON.parse(content) });
    } catch (err) {
      return sendJson(res, 500, { error: String(err) });
    }
  }

  // Static files from dist/
  let safePath = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);

  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback
    filePath = path.join(DIST_DIR, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Build no encontrado. Ejecuta "npm run build" primero.');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`\n  ● Cadencia Kanban Local activo`);
  console.log(`  → URL:       http://${HOST}:${PORT}`);
  console.log(`  → Datos:     ${DB_FILE}`);
  console.log(`  → Respaldos: ${BACKUP_DIR}\n`);
});
