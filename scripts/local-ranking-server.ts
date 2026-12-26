/**
 * Local runner for the real Worker handler (worker/index.ts) over plain HTTP.
 *
 * Use it to verify /api/score, /api/event and /api/stats end-to-end on your own machine,
 * without Cloudflare. Data goes to a local SQLite file (default: .local-d1/ranking.sqlite).
 *
 *   npx vite-node scripts/local-ranking-server.ts            # listens on http://localhost:8787
 *   LOCAL_RANKING_PORT=8800 LOCAL_D1_FILE=.local-d1/test.sqlite npx vite-node scripts/local-ranking-server.ts
 *
 * Build the game against it with: VITE_RANKING_API=http://localhost:8787 npm run build
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { handleWorkerRequest, type Env } from '../worker/index';
import { createSqliteD1 } from '../worker/testing/sqliteD1';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const port = Number(process.env.LOCAL_RANKING_PORT || 8787);
const dbFile = resolve(root, process.env.LOCAL_D1_FILE || '.local-d1/ranking.sqlite');

mkdirSync(dirname(dbFile), { recursive: true });
const db = new DatabaseSync(dbFile);
db.exec(readFileSync(resolve(root, 'worker/schema.sql'), 'utf8'));
const env: Env = { DB: createSqliteD1(db), ALLOWED_ORIGINS: '' };

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

async function toWorkerRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host || `localhost:${port}`;
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : await readBody(req);
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === 'string') headers.set(key, value);
  }
  return new Request(`http://${host}${req.url}`, { method: req.method, headers, body: body as BodyInit | undefined });
}

async function writeResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(Buffer.from(await response.arrayBuffer()));
}

const server = createServer(async (req, res) => {
  try {
    const response = await handleWorkerRequest(await toWorkerRequest(req), env);
    await writeResponse(res, response);
  } catch (error) {
    console.error('[local-ranking] unhandled', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'internal_error' }));
  }
});

server.listen(port, () => {
  console.log(`[local-ranking] listening on http://localhost:${port} (db: ${dbFile})`);
});
