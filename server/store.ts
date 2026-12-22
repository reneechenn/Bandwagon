// Where the crew server keeps things. Two choices with the same shape:
//   fileStore      a folder on this computer (local development, or a host with a disk)
//   supabaseStore  a free Supabase project (hosts whose disk is wiped, like Render's free plan)
// The server works from memory; a store only loads at the start and saves changes.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Rows = Record<string, unknown>;
export interface Tables { accounts: Rows; sessions: Rows; crews: Rows }
const TABLES = ['accounts', 'sessions', 'crews'] as const;

export interface Store {
  /** Everything saved so far, read once at the start. */
  initial: Tables;
  /** Save whatever changed. Rejects if it couldn't; calling again retries. */
  save(db: Tables): Promise<void>;
  /** Who took this photo, or null if there's no such photo. */
  photoOwner(id: string): string | null;
  putPhoto(id: string, owner: string, data: Buffer): Promise<void>;
  getPhoto(id: string): Promise<Buffer>;
}

export function fileStore(dir: string): Store {
  mkdirSync(join(dir, 'photos'), { recursive: true });
  const dbFile = join(dir, 'db.json');
  const photo = (id: string) => join(dir, 'photos', id + '.img');
  return {
    initial: existsSync(dbFile) ? JSON.parse(readFileSync(dbFile, 'utf8')) : { accounts: {}, sessions: {}, crews: {} },
    async save(db) {
      writeFileSync(dbFile + '.tmp', JSON.stringify(db));
      renameSync(dbFile + '.tmp', dbFile);
    },
    photoOwner: (id) => (existsSync(photo(id)) ? readFileSync(photo(id) + '.owner', 'utf8') : null),
    async putPhoto(id, owner, data) {
      writeFileSync(photo(id) + '.owner', owner);
      writeFileSync(photo(id), data);
    },
    getPhoto: async (id) => readFileSync(photo(id)),
  };
}

const TABLE = 'bandwagon_data';
const BUCKET = 'bandwagon-photos';

/** Needs supabase.sql to have been run in the project first. */
export async function supabaseStore(projectUrl: string, key: string): Promise<Store> {
  const base = projectUrl.trim().replace(/\/(rest\/v1\/?)?$/, '');
  key = key.trim();
  const auth: Record<string, string> = { apikey: key };
  if (key.startsWith('eyJ')) auth.authorization = 'Bearer ' + key; // the older "service_role" kind

  const call = async (path: string, init: RequestInit = {}) => {
    const r = await fetch(base + path, { ...init, headers: { ...auth, ...(init.headers as Record<string, string>) }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`supabase ${init.method ?? 'GET'} ${path.split('?')[0]}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return r;
  };
  const upsert = (rows: { kind: string; id: string; data: string }[]) =>
    call(`/rest/v1/${TABLE}?on_conflict=kind,id`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify(rows),
    });

  const initial: Tables = { accounts: {}, sessions: {}, crews: {} };
  const owners = new Map<string, string>();
  const saved = new Map<string, string>(); // "kind/id" -> what Supabase has now
  // it hands rows out in pages whose size the project decides, so read until one is empty
  for (let offset = 0; ; ) {
    const page = (await (await call(`/rest/v1/${TABLE}?select=kind,id,data&order=kind,id&limit=1000&offset=${offset}`)).json()) as { kind: string; id: string; data: string }[];
    if (!page.length) break;
    for (const { kind, id, data } of page) {
      if (kind === 'photos') owners.set(id, data);
      else if (kind in initial) { initial[kind as keyof Tables][id] = JSON.parse(data); saved.set(`${kind}/${id}`, data); }
    }
    offset += page.length;
  }
  await call(`/storage/v1/bucket/${BUCKET}`); // fail at the start, not on the first photo

  return {
    initial,
    async save(db) {
      const changed: { kind: string; id: string; data: string }[] = [];
      const gone = new Set(saved.keys());
      for (const kind of TABLES) for (const [id, row] of Object.entries(db[kind])) {
        const data = JSON.stringify(row);
        gone.delete(`${kind}/${id}`);
        if (saved.get(`${kind}/${id}`) !== data) changed.push({ kind, id, data });
      }
      if (changed.length) {
        await upsert(changed); // one request, so it's saved together or not at all
        for (const c of changed) saved.set(`${c.kind}/${c.id}`, c.data);
      }
      for (const k of gone) {
        const [kind, id] = k.split('/');
        await call(`/rest/v1/${TABLE}?kind=eq.${kind}&id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
        saved.delete(k);
      }
    },
    photoOwner: (id) => owners.get(id) ?? null,
    async putPhoto(id, owner, data) {
      await call(`/storage/v1/object/${BUCKET}/${id}.jpg`, { method: 'POST', headers: { 'content-type': 'image/jpeg', 'x-upsert': 'true' }, body: new Uint8Array(data) });
      await upsert([{ kind: 'photos', id, data: owner }]);
      owners.set(id, owner);
    },
    getPhoto: async (id) => Buffer.from(await (await call(`/storage/v1/object/authenticated/${BUCKET}/${id}.jpg`)).arrayBuffer()),
  };
}
