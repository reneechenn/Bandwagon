// The live crew server. Runs inside the Vite dev/preview server (see
// vite.config.ts) or on its own (main.ts): accounts, crews, invites, photos, and one WebSocket per
// phone. Every phone gets its own view of the night, so a sealed wish never
// leaves the server until the rules say it can.
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import type { Store, Tables } from './store.ts';
import { BOX_PRICE, ITEMS, TRAY_SLOTS } from '../src/data.ts';
import { DEFAULT_LOOK, cleanLook, type Look } from '../src/look.ts';
import { applyCrew, newCrewDoc, skipAway, rankScore, restock, viewFor, type ClientMsg, type CrewDoc, type MeView, type PublicProfile } from '../src/shared/game.ts';

interface Account {
  username: string;
  name: string;
  salt: string;
  hash: string;
  createdAt: number;
  xp: number;
  nights: number;
  pts: number;
  pet: string | null;
  items?: Record<string, number>; // blind box finds: item -> how many
  imported?: boolean;
  email?: string;
  phone?: string;
  look?: Look;
  crewId: string;
  invites: string[]; // crew ids
}
interface DB { accounts: Record<string, Account>; sessions: Record<string, string>; crews: Record<string, CrewDoc> }

const USERNAME_RE = /^[a-z0-9_.]{3,15}$/;
const PHOTO_ID = /^[a-z0-9]{8,40}$/;
const START_PTS = 340;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Email or phone, cleaned up so the same person always types the same thing. */
function contactOf(raw: unknown): { email?: string; phone?: string } | null {
  const v = String(raw ?? '').trim();
  if (v.includes('@')) return EMAIL_RE.test(v) ? { email: v.toLowerCase() } : null;
  const digits = v.replace(/[^\d]/g, '');
  if (digits.length < 7 || digits.length > 15 || /[^\d\s()+.-]/.test(v)) return null;
  return { phone: (v.startsWith('+') ? '+' : '') + digits };
}
const MAX_CREW = 8;

export function createCrewServer(store: Store) {
  const db = store.initial as unknown as DB;

  // saves happen one at a time, shortly after a change; a failed one is tried again
  let saveT: ReturnType<typeof setTimeout> | undefined;
  let saving: Promise<void> = Promise.resolve();
  const write = () => (saving = saving.catch(() => {}).then(() => store.save(db as unknown as Tables)));
  const save = (wait = 200) => {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      write().catch((e) => { console.error('could not save, trying again:', (e as Error).message); save(5000); });
    }, wait);
  };
  /** Write now (before the server stops). */
  const flush = () => { clearTimeout(saveT); return write(); };

  // wrong-password limit: 8 tries per login per 15 minutes
  const tries = new Map<string, { n: number; until: number }>();
  const tooMany = (key: string) => { const t = tries.get(key); return !!t && t.n >= 8 && Date.now() < t.until; };
  const missed = (key: string) => {
    const t = tries.get(key);
    if (!t || Date.now() > t.until) tries.set(key, { n: 1, until: Date.now() + 15 * 60 * 1000 });
    else t.n++;
  };

  const hash = (salt: string, pw: string) => scryptSync(pw, salt, 32).toString('hex');
  const profile = (u: string): PublicProfile | null => {
    const a = db.accounts[u];
    return a ? { username: a.username, name: a.name, xp: a.xp, nights: a.nights, pet: a.pet, look: a.look ?? DEFAULT_LOOK } : null;
  };
  const meView = (a: Account): MeView => ({
    username: a.username, name: a.name, pts: a.pts, xp: a.xp, nights: a.nights, pet: a.pet, items: a.items ?? {}, look: a.look ?? DEFAULT_LOOK, looked: !!a.look, contact: a.email ?? a.phone ?? '',
    invites: a.invites.map((id) => db.crews[id]).filter(Boolean).map((c) => ({ crewId: c.id, crewName: c.name, host: db.accounts[c.hostId]?.name ?? c.hostId })),
  });

  // ── crews ──
  const soloCrew = (u: string, type: 'regular' | 'tonight' = 'regular') => {
    const c = newCrewDoc(u, type);
    db.crews[c.id] = c;
    db.accounts[u].crewId = c.id;
    return c;
  };
  const leaveCrew = (u: string) => {
    const c = db.crews[db.accounts[u]?.crewId];
    if (!c) return;
    c.members = c.members.filter((m) => m !== u);
    delete c.actives[u];
    if (c.turn?.current === u) c.turn = { ...c.turn, current: null };
    if (!c.members.length) {
      for (const inv of c.invited) { const a = db.accounts[inv]; if (a) a.invites = a.invites.filter((x) => x !== c.id); }
      delete db.crews[c.id];
      return;
    }
    if (c.hostId === u) c.hostId = c.members[0];
    push(c.id);
  };
  const joinCrew = (u: string, c: CrewDoc) => {
    const a = db.accounts[u];
    if (a.crewId === c.id) return;
    leaveCrew(u);
    c.invited = c.invited.filter((x) => x !== u);
    if (!c.members.includes(u)) c.members.push(u);
    a.crewId = c.id;
    a.invites = a.invites.filter((x) => x !== c.id);
  };

  // ── sockets ──
  const sockets = new Map<WebSocket, string>();
  const awaySince = new Map<string, number>(); // when someone's last phone disconnected
  const AWAY_GRACE = 20_000; // a quick app switch (camera, maps) doesn't lose your turn
  const online = (u: string) => [...sockets.values()].includes(u) || (awaySince.has(u) && Date.now() - awaySince.get(u)! < AWAY_GRACE);
  const crewCtx = () => ({ xpOf: (m: string) => rankScore(db.accounts[m]?.xp ?? 0, db.accounts[m]?.nights ?? 0), nameOf: (m: string) => db.accounts[m]?.name ?? m, online });
  setInterval(() => {
    for (const c of Object.values(db.crews)) {
      const d = skipAway(c, crewCtx());
      if (d) { db.crews[c.id] = d; save(); push(c.id); }
    }
  }, 5_000);
  const send = (ws: WebSocket, msg: unknown) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg)); };
  const pushUser = (u: string) => {
    const a = db.accounts[u];
    if (!a) return;
    let c = db.crews[a.crewId];
    if (!c) c = soloCrew(u);
    if (restock(c)) save();
    for (const [ws, who] of sockets) if (who === u) send(ws, { type: 'state', me: meView(a), view: viewFor(c, u, profile) });
  };
  function push(crewId: string) {
    const c = db.crews[crewId];
    if (!c) return;
    for (const u of new Set([...c.members, ...c.invited])) pushUser(u);
  }
  const userOf = (token: string | undefined) => (token ? db.sessions[token] : undefined);

  const wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: ClientMsg;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      if (msg.type === 'auth') {
        const u = userOf(msg.token);
        if (!u || !db.accounts[u]) { send(ws, { type: 'unauthorized' }); ws.close(); return; }
        sockets.set(ws, u);
        awaySince.delete(u);
        pushUser(u);
        return;
      }
      const u = sockets.get(ws);
      if (!u || msg.type === 'ping') return;
      const a = db.accounts[u];
      const crew = db.crews[a.crewId];
      const fail = (m: string) => send(ws, { type: 'error', msg: m });
      try {
        switch (msg.type) {
          case 'act': {
            if (!crew || !msg.action || typeof msg.action.t !== 'string') return;
            const removed = msg.action.t === 'removeMember' ? msg.action.id : null;
            const { doc, fx } = applyCrew(crew, msg.action, u, crewCtx());
            if (doc === crew) return;
            db.crews[crew.id] = doc;
            for (const [m, n] of Object.entries(fx.xp ?? {})) if (db.accounts[m]) db.accounts[m].xp += n;
            for (const [m, n] of Object.entries(fx.pts ?? {})) if (db.accounts[m]) db.accounts[m].pts = Math.max(0, db.accounts[m].pts + n);
            for (const m of fx.nights ?? []) if (db.accounts[m]) db.accounts[m].nights += 1;
            if (removed && db.accounts[removed]) {
              const ra = db.accounts[removed];
              ra.invites = ra.invites.filter((x) => x !== crew.id);
              if (ra.crewId === crew.id) soloCrew(removed);
              pushUser(removed);
            }
            push(crew.id);
            break;
          }
          case 'invite': {
            const v = String(msg.username || '').trim().replace(/^@/, '').toLowerCase();
            const b = db.accounts[v];
            if (!b) return fail(`nobody’s called @${v} yet`);
            if (v === u) return fail('that’s you!');
            if (crew.members.includes(v)) return fail(`@${v} is already in`);
            if (crew.members.length + crew.invited.length >= MAX_CREW) return fail('8 is the wagon limit');
            if (!crew.invited.includes(v)) crew.invited.push(v);
            if (!b.invites.includes(crew.id)) b.invites.push(crew.id);
            push(crew.id);
            send(ws, { type: 'toast', msg: `invite sent to @${v}` });
            break;
          }
          case 'join': {
            const code = String(msg.code || '').trim().toUpperCase();
            const c = Object.values(db.crews).find((x) => x.code === code);
            if (!c) return fail('no crew with that code');
            if (c.id === a.crewId) return fail('you’re already in this crew');
            if (c.members.length >= MAX_CREW) return fail('that wagon is full');
            joinCrew(u, c);
            push(c.id);
            send(ws, { type: 'toast', msg: `you hopped on “${c.name}” ♡` });
            break;
          }
          case 'accept': {
            const c = db.crews[msg.crewId];
            if (!c || !a.invites.includes(c.id)) return fail('that invite expired');
            if (c.members.length >= MAX_CREW) return fail('that wagon is full');
            joinCrew(u, c);
            push(c.id);
            break;
          }
          case 'decline': {
            const c = db.crews[msg.crewId];
            a.invites = a.invites.filter((x) => x !== msg.crewId);
            if (c) { c.invited = c.invited.filter((x) => x !== u); push(c.id); }
            pushUser(u);
            break;
          }
          case 'newCrew':
            leaveCrew(u);
            soloCrew(u, msg.crewType === 'tonight' ? 'tonight' : 'regular');
            pushUser(u);
            break;
          case 'profile':
            if (typeof msg.name === 'string' && msg.name.trim()) a.name = msg.name.trim().slice(0, 14);
            if (msg.look) a.look = cleanLook(msg.look);
            if (msg.pet === null || (typeof msg.pet === 'string' && (a.items ?? {})[msg.pet])) a.pet = msg.pet;
            push(a.crewId);
            break;
          case 'buyBox': {
            // one shared tray per crew: first phone to buy a slot gets it, everyone sees it sold
            if (!crew) return;
            if (restock(crew)) push(crew.id);
            const tray = crew.trays[msg.series];
            const slot = tray?.slots[Math.floor(Number(msg.slot))];
            if (!tray || !slot || msg.slot < 0 || msg.slot >= TRAY_SLOTS) return fail('that box doesn’t exist');
            if (slot.soldTo) return fail(`${db.accounts[slot.soldTo]?.name ?? 'someone'} just grabbed that one`);
            if (a.pts < BOX_PRICE) return fail('not enough points');
            a.pts -= BOX_PRICE;
            slot.soldTo = u;
            slot.at = Date.now();
            a.items = { ...(a.items ?? {}), [slot.item]: ((a.items ?? {})[slot.item] ?? 0) + 1 };
            if (!a.pet) a.pet = slot.item;
            send(ws, { type: 'boxResult', series: msg.series, slot: msg.slot, item: slot.item });
            push(crew.id);
            break;
          }
          case 'importItems': {
            // one-time carry-over of finds from the single-phone version
            if (a.imported) return;
            a.imported = true;
            const ids = (Array.isArray(msg.ids) ? msg.ids : []).filter((id) => ITEMS.some((i) => i.id === id)).slice(0, ITEMS.length);
            a.items = { ...(a.items ?? {}) };
            for (const id of ids) a.items[id] = Math.max(1, a.items[id] ?? 0);
            pushUser(u);
            break;
          }
          case 'spend': {
            const n = Math.floor(Number(msg.pts));
            if (!(n > 0) || a.pts < n) return fail('not enough points');
            a.pts -= n;
            pushUser(u);
            break;
          }
        }
      } finally {
        save();
      }
    });
    ws.on('close', () => { const u = sockets.get(ws); sockets.delete(ws); if (u && !online(u)) awaySince.set(u, Date.now()); });
  });

  // ── http ──
  const body = (req: IncomingMessage, limit: number) =>
    new Promise<Buffer>((res, rej) => {
      const chunks: Buffer[] = [];
      let n = 0;
      req.on('data', (c: Buffer) => { n += c.length; if (n > limit) { rej(new Error('too big')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => res(Buffer.concat(chunks)));
      req.on('error', rej);
    });
  const json = (res: ServerResponse, code: number, data: unknown) => {
    res.statusCode = code;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(data));
  };
  const bearer = (req: IncomingMessage) => userOf(/^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]);
  const newSession = (u: string) => {
    const token = randomBytes(24).toString('hex');
    db.sessions[token] = u;
    save();
    return token;
  };

  /** Find an account by username, email or phone. */
  const findBy = (raw: string): Account | undefined => {
    const v = raw.trim();
    if (!v) return undefined;
    const byName = db.accounts[v.replace(/^@/, '').toLowerCase()];
    if (byName) return byName;
    const c = contactOf(v);
    if (!c) return undefined;
    return Object.values(db.accounts).find((a) => (c.email && a.email === c.email) || (c.phone && a.phone === c.phone));
  };

  const uploading = new Set<string>();
  async function http(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = new URL(req.url || '/', 'http://x');
    if (!url.pathname.startsWith('/api/')) return next();
    // the iPhone app's pages come from capacitor://localhost, so allow other origins;
    // logins use a bearer token, never cookies, so this exposes nothing extra
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'authorization, content-type');
    res.setHeader('access-control-allow-methods', 'GET, POST, PUT, OPTIONS');
    if (req.method === 'OPTIONS') { res.statusCode = 204; res.end(); return; }
    try {
      if (req.method === 'POST' && url.pathname === '/api/signup') {
        const { username, name, password, contact } = JSON.parse(String(await body(req, 4096)));
        const u = String(username || '').trim().replace(/^@/, '').toLowerCase();
        const c = contactOf(contact);
        if (!c) return json(res, 400, { error: String(contact || '').includes('@') ? 'that email doesn’t look right' : 'enter an email or a phone number' });
        const owner = findBy(c.email ?? c.phone ?? '');
        if (owner) return json(res, 409, { error: (c.email ? 'that email' : 'that number') + ' already has an account. log in instead' });
        if (!USERNAME_RE.test(u)) return json(res, 400, { error: '3–15 letters, numbers, _ or .' });
        if (!String(name || '').trim()) return json(res, 400, { error: 'what should the crew call you?' });
        if (String(password || '').length < 6) return json(res, 400, { error: 'password needs 6+ characters' });
        if (db.accounts[u]) return json(res, 409, { error: '@' + u + ' is taken' });
        const salt = randomBytes(16).toString('hex');
        db.accounts[u] = { username: u, name: String(name).trim().slice(0, 14), salt, hash: hash(salt, String(password)), createdAt: Date.now(), xp: 0, nights: 0, pts: START_PTS, pet: null, crewId: '', invites: [], ...c };
        soloCrew(u);
        return json(res, 200, { token: newSession(u), username: u, name: db.accounts[u].name });
      }
      if (req.method === 'POST' && url.pathname === '/api/login') {
        const { login, username, password } = JSON.parse(String(await body(req, 4096)));
        const key = String(login ?? username ?? '').trim().toLowerCase();
        if (tooMany(key)) return json(res, 429, { error: 'too many tries. wait 15 minutes and try again' });
        const a = findBy(String(login ?? username ?? ''));
        const ok = a && timingSafeEqual(Buffer.from(hash(a.salt, String(password || '')), 'hex'), Buffer.from(a.hash, 'hex'));
        if (!ok) { missed(key); return json(res, 401, { error: 'that login and password don’t match' }); }
        tries.delete(key);
        if (!db.crews[a.crewId]) soloCrew(a.username);
        return json(res, 200, { token: newSession(a.username), username: a.username, name: a.name });
      }
      if (req.method === 'POST' && url.pathname === '/api/logout') {
        const t = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
        if (t) { delete db.sessions[t]; save(); }
        return json(res, 200, { ok: true });
      }
      const m = /^\/api\/photo\/([a-z0-9]+)$/.exec(url.pathname);
      if (m && PHOTO_ID.test(m[1])) {
        const u = bearer(req);
        if (!u) return json(res, 401, { error: 'log in first' });
        const owner = store.photoOwner(m[1]);
        if (req.method === 'PUT') {
          if (owner || uploading.has(m[1])) return json(res, 409, { error: 'exists' });
          uploading.add(m[1]);
          try { await store.putPhoto(m[1], u, await body(req, 8 * 1024 * 1024)); } finally { uploading.delete(m[1]); }
          return json(res, 200, { ok: true });
        }
        if (req.method === 'GET') {
          if (!owner) return json(res, 404, { error: 'not found' });
          // a proof photo stays sealed for everyone but its taker until the night ends
          const c = db.crews[db.accounts[u].crewId];
          const inCrew = c?.photos.some((p) => p.id === m[1]);
          const unsealed = inCrew && c.night.status === 'ended';
          if (owner !== u && !unsealed) return json(res, 403, { error: 'sealed until the debrief' });
          const photo = await store.getPhoto(m[1]);
          res.setHeader('content-type', 'image/jpeg');
          res.setHeader('content-length', String(photo.length));
          res.setHeader('cache-control', 'private, max-age=86400');
          res.end(photo);
          return;
        }
      }
      return json(res, 404, { error: 'not found' });
    } catch (e) {
      const m = (e as Error).message || 'bad request';
      if (m.startsWith('supabase ') || (e as Error).name === 'TimeoutError') { console.error(m); return json(res, 503, { error: 'can’t reach the photos right now. try again' }); }
      return json(res, 400, { error: m });
    }
  }

  // restock trays every couple of minutes, so open phones see the fresh tray without asking
  setInterval(() => {
    for (const c of Object.values(db.crews)) if (c.trays && restock(c)) { push(c.id); save(); }
  }, 60 * 1000).unref?.();

  const upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  return { http, upgrade, flush };
}
