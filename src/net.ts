// Talking to the crew server: log in over HTTP, then one live connection
// per phone that receives this player's view of the night.
import type { ClientMsg, CrewView, MeView } from './shared/game';
import { api, wsUrl } from './native';

export type { MeView, ClientMsg };
const TOKEN = 'bandwagon:token';
const USER = 'bandwagon:session';

export const USERNAME_RE = /^[a-z0-9_.]{3,15}$/;
export const cleanUsername = (u: string) => u.trim().replace(/^@/, '').toLowerCase();
export const sessionUser = () => (localStorage.getItem(TOKEN) ? localStorage.getItem(USER) : null);
const token = () => localStorage.getItem(TOKEN);

async function post(path: string, data: unknown) {
  let r: Response;
  try {
    r = await fetch(api(path), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  } catch {
    throw new Error('can’t reach the wagon. check your connection');
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'something went wrong');
  return j as { token: string; username: string; name: string };
}

function begin(j: { token: string; username: string }) {
  localStorage.setItem(TOKEN, j.token);
  localStorage.setItem(USER, j.username);
  conn.connect();
  return j;
}
export const signUp = async (contact: string, username: string, name: string, password: string) => begin(await post('/api/signup', { contact, username: cleanUsername(username), name, password }));
/** Log in with a username, email or phone number. */
export const logIn = async (login: string, password: string) => begin(await post('/api/login', { login: login.trim(), password }));
export async function logOut() {
  const t = token();
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(USER);
  conn.close();
  conn.loggedOut();
  if (t) fetch(api('/api/logout'), { method: 'POST', headers: { authorization: 'Bearer ' + t } }).catch(() => {});
}

// ── photos: uploaded when sealed, fetched once the night is over ──
export async function uploadPhoto(id: string, blob: Blob) {
  const r = await fetch(api('/api/photo/' + id), { method: 'PUT', headers: { authorization: 'Bearer ' + token() }, body: blob });
  if (!r.ok && r.status !== 409) throw new Error('upload failed');
}
export async function fetchPhoto(id: string): Promise<Blob | null> {
  const r = await fetch(api('/api/photo/' + id), { headers: { authorization: 'Bearer ' + token() } }).catch(() => null);
  return r && r.ok ? r.blob() : null;
}

// ── the live connection ──
export type ServerMsg =
  | { type: 'state'; me: MeView; view: CrewView }
  | { type: 'error'; msg: string }
  | { type: 'toast'; msg: string }
  | { type: 'unauthorized' }
  | { type: 'loggedOut' }
  | { type: 'boxResult'; series: 'last' | 'smoke'; slot: number; item: string };

type Listener = (m: ServerMsg | { type: 'status'; online: boolean }) => void;

class Conn {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private queue: ClientMsg[] = [];
  private retry = 0;
  private timer: number | undefined;
  private wanted = false;
  online = false;

  on(l: Listener) {
    this.listeners.add(l);
    return () => { this.listeners.delete(l); };
  }
  private emit(m: Parameters<Listener>[0]) { this.listeners.forEach((l) => l(m)); }

  connect() {
    this.wanted = true;
    if (!token()) return;
    this.ws?.close();
    const ws = new WebSocket(wsUrl());
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      ws.send(JSON.stringify({ type: 'auth', token: token() }));
      this.online = true;
      this.emit({ type: 'status', online: true });
      const q = this.queue;
      this.queue = [];
      q.forEach((m) => ws.send(JSON.stringify(m)));
    };
    ws.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data) as ServerMsg;
        if (m.type === 'unauthorized') { this.wanted = false; localStorage.removeItem(TOKEN); }
        this.emit(m);
      } catch { /* ignore */ }
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.online = false;
      this.emit({ type: 'status', online: false });
      if (!this.wanted) return;
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.connect(), Math.min(8000, 500 * 2 ** this.retry++));
    };
  }
  close() {
    this.wanted = false;
    window.clearTimeout(this.timer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
    this.online = false;
  }
  loggedOut() { this.emit({ type: 'loggedOut' }); }
  send(m: ClientMsg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.online) this.ws.send(JSON.stringify(m));
    else this.queue.push(m);
  }
}
export const conn = new Conn();
// free hosts put a server to sleep after 15 quiet minutes, so an open app says hi now and then
if (typeof window !== 'undefined') window.setInterval(() => { if (conn.online) conn.send({ type: 'ping' }); }, 4 * 60 * 1000);
// come back to life when the phone wakes up
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && token() && !conn.online) conn.connect(); });
}
