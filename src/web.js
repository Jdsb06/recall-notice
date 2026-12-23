// The web page, for people. It listens on this computer only.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { Meko } from './meko.js';
import { Notice, Refused } from './notice.js';

const PORT = Number(process.env.PORT ?? 4310);
const PUBLIC = new URL('../public/', import.meta.url).pathname;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
};

const notice = new Notice(Meko.fromEnv());
const person = process.env.AGENT_NAME ?? 'person';
const actions = {
  '/api/recall': ({ target, reason, replacement }) =>
    notice.recall({ by: person, target, reason, replacement: replacement || null }),
  '/api/keep': ({ target, why }) => notice.keep({ by: person, target, why }),
};

const server = createServer(async (request, response) => {
  const send = (status, body, type = 'application/json') => {
    response.writeHead(status, { 'content-type': type, 'cache-control': 'no-store' });
    response.end(type === 'application/json' && typeof body !== 'string' && !Buffer.isBuffer(body) ? JSON.stringify(body) : body);
  };
  const { pathname } = new URL(request.url, 'http://localhost');
  try {
    if (pathname === '/api/events') return send(200, await notice.events());
    if (actions[pathname] && request.method === 'POST') {
      // Another site's page can't send JSON here without a preflight, which nothing answers.
      if (request.headers['content-type'] !== 'application/json') return send(415, { error: 'Send JSON.' });
      let text = '';
      for await (const chunk of request) {
        text += chunk;
        if (text.length > 20_000) return send(413, { error: 'Too long.' });
      }
      return send(200, await actions[pathname](JSON.parse(text)));
    }
    const path = normalize(join(PUBLIC, pathname === '/' ? 'index.html' : pathname));
    if (!path.startsWith(PUBLIC)) return send(404, 'Not found', 'text/plain');
    return send(200, await readFile(path), TYPES[extname(path)] ?? 'application/octet-stream');
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') return send(404, 'Not found', 'text/plain');
    if (!(error instanceof Refused)) console.error(error);
    return send(error instanceof Refused ? 409 : 500, { error: error.message });
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`http://127.0.0.1:${PORT}`));
