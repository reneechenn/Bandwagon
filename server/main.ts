// The crew server on its own, for hosting online (no Vite).
//   node server/main.ts
// Settings, all optional:
//   PORT      where to listen (hosts set this themselves). Default 8080.
//   DATA_DIR  where accounts and photos are kept. Point it at the host's
//             persistent disk, or everything is lost on each redeploy.
//             Default ./server-data
//   SUPABASE_URL, SUPABASE_SECRET_KEY
//             keep everything in a Supabase project instead of DATA_DIR
//             (run supabase.sql there first)
//   WEB_DIR   the built web app to serve as well (npm run build). Default ./dist
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { createCrewServer } from './crewServer.ts';
import { fileStore, supabaseStore } from './store.ts';

const PORT = Number(process.env.PORT) || 8080;
const DATA_DIR = resolve(process.env.DATA_DIR || 'server-data');
const WEB_DIR = resolve(process.env.WEB_DIR || 'dist');

const { SUPABASE_URL, SUPABASE_SECRET_KEY, RENDER } = process.env;
if (!!SUPABASE_URL !== !!SUPABASE_SECRET_KEY || (RENDER && !SUPABASE_URL && !process.env.DATA_DIR_IS_A_DISK)) {
  // Render's free plan wipes its files, so never quietly save accounts there
  console.error('Set both SUPABASE_URL and SUPABASE_SECRET_KEY (see SERVER.md). On a paid Render disk, set DATA_DIR_IS_A_DISK=1 instead.');
  process.exit(1);
}
const store = SUPABASE_URL
  ? await supabaseStore(SUPABASE_URL, SUPABASE_SECRET_KEY!).catch((e) => {
      console.error('Could not open Supabase. Is the project paused, the key right, and supabase.sql run?\n', (e as Error).message);
      process.exit(1);
    })
  : fileStore(DATA_DIR);
const crew = createCrewServer(store);

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg',
};

/** The web app, for people who open the address in a browser. Unknown paths get index.html. */
function serveWeb(path: string, res: import('node:http').ServerResponse) {
  if (!existsSync(join(WEB_DIR, 'index.html'))) { res.statusCode = 404; res.end('not found'); return; }
  let file = join(WEB_DIR, normalize(decodeURIComponent(path)).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(WEB_DIR) || !existsSync(file) || statSync(file).isDirectory()) file = join(WEB_DIR, 'index.html');
  const hashed = file.includes(`${join(WEB_DIR, 'assets')}`);
  res.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream');
  res.setHeader('cache-control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
  createReadStream(file).pipe(res);
}

const server = createServer((req, res) => {
  const path = new URL(req.url || '/', 'http://x').pathname;
  if (path === '/healthz') { res.end('ok'); return; }
  crew.http(req, res, () => {
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 404; res.end(); return; }
    serveWeb(path, res);
  });
});
server.on('upgrade', (req, socket, head) => {
  if (req.url?.startsWith('/ws/crew')) crew.upgrade(req, socket, head);
  else socket.destroy();
});
server.listen(PORT, () => console.log(`bandwagon server on :${PORT} · data in ${SUPABASE_URL ? 'Supabase' : DATA_DIR}`));

// hosts send SIGTERM before a restart: write the latest data first
const stop = () => {
  server.close();
  crew.flush().then(() => process.exit(0), (e) => { console.error('last save failed:', (e as Error).message); process.exit(1); });
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
