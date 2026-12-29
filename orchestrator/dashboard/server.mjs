#!/usr/bin/env node
// Serveur HTTP minimal du dashboard HabitLoop (zéro dépendance externe).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');
const RUN_DIR = process.env.ORCHESTRATOR_RUN_DIR
  ? path.resolve(process.env.ORCHESTRATOR_RUN_DIR)
  : path.join(ROOT, 'orchestrator', 'run');
const STATE_FILE = path.join(RUN_DIR, 'state.json');
const LOGS_DIR = path.join(RUN_DIR, 'logs');
const PUBLIC_DIR = path.join(__dirname, 'public');
const HOST = process.env.DASHBOARD_HOST || '127.0.0.1';
const PORT = Number.parseInt(process.env.DASHBOARD_PORT || '4173', 10);

const STATIC_FILES = {
  '/': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', type: 'text/html; charset=utf-8' },
  '/app.js': { file: 'app.js', type: 'text/javascript; charset=utf-8' },
  '/style.css': { file: 'style.css', type: 'text/css; charset=utf-8' },
};

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendText(res, status, text, type) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(text),
  });
  res.end(text);
}

function handleState(res) {
  const serverTime = new Date().toISOString();
  let raw;
  try {
    raw = fs.readFileSync(STATE_FILE, 'utf8');
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      return sendJson(res, 200, { run: null, stories: [], server_time: serverTime });
    }
    return sendJson(res, 500, { error: 'lecture de state.json impossible', server_time: serverTime });
  }
  try {
    const state = JSON.parse(raw);
    if (state && typeof state === 'object' && !Array.isArray(state)) {
      state.server_time = serverTime;
      return sendJson(res, 200, state);
    }
    return sendJson(res, 500, { error: 'state.json invalide', server_time: serverTime });
  } catch {
    return sendJson(res, 500, { error: 'state.json illisible (JSON invalide)', server_time: serverTime });
  }
}

function handleLog(res, urlObj) {
  const name = urlObj.searchParams.get('name') || '';
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name === '.' || name === '..' || name.includes('..')) {
    return sendJson(res, 400, { error: 'nom de log invalide' });
  }
  let tail = Number.parseInt(urlObj.searchParams.get('tail') || '', 10);
  if (!Number.isFinite(tail)) tail = 200000;
  tail = Math.max(1000, Math.min(1000000, tail));

  const file = path.resolve(LOGS_DIR, name);
  if (path.dirname(file) !== path.resolve(LOGS_DIR)) {
    return sendJson(res, 400, { error: 'nom de log invalide' });
  }

  let stat;
  try {
    stat = fs.statSync(file);
  } catch {
    return sendJson(res, 404, { error: 'log introuvable' });
  }
  if (!stat.isFile()) {
    return sendJson(res, 404, { error: 'log introuvable' });
  }

  const start = Math.max(0, stat.size - tail);
  const length = stat.size - start;
  const buf = Buffer.alloc(length);
  if (length > 0) {
    const fd = fs.openSync(file, 'r');
    try {
      fs.readSync(fd, buf, 0, length, start);
    } finally {
      fs.closeSync(fd);
    }
  }
  let text = buf.toString('utf8');
  if (start > 0) {
    // On recole sur une fin de ligne pour ne pas afficher une ligne tronquée.
    const nl = text.indexOf('\n');
    if (nl >= 0) text = text.slice(nl + 1);
  }
  return sendText(res, 200, text, 'text/plain; charset=utf-8');
}

const server = http.createServer((req, res) => {
  try {
    const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'méthode non autorisée' });
    }
    if (urlObj.pathname === '/api/state') return handleState(res);
    if (urlObj.pathname === '/api/log') return handleLog(res, urlObj);

    const entry = STATIC_FILES[urlObj.pathname];
    if (entry) {
      let content;
      try {
        content = fs.readFileSync(path.join(PUBLIC_DIR, entry.file));
      } catch {
        return sendJson(res, 404, { error: 'fichier introuvable' });
      }
      res.writeHead(200, {
        'Content-Type': entry.type,
        'Cache-Control': 'no-store',
        'Content-Length': content.length,
      });
      return res.end(req.method === 'HEAD' ? undefined : content);
    }
    return sendJson(res, 404, { error: 'not found' });
  } catch (err) {
    return sendJson(res, 500, {
      error: 'erreur interne',
      detail: String(err && err.message ? err.message : err),
    });
  }
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('error', (err) => {
  console.error(`Erreur serveur dashboard : ${err.message}`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const addr = server.address();
  const shownPort = addr && typeof addr === 'object' ? addr.port : PORT;
  console.log(`HabitLoop dashboard prêt sur http://${HOST}:${shownPort} (état : ${RUN_DIR})`);
});
