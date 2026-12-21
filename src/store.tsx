import { DEFAULT_LOOK, type Look } from './look';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import { get as idbGet, set as idbSet, del as idbDel } from 'idb-keyval';
import { DARES, ITEMS, RANKS, STASH, type Dare } from './data';
import { conn, fetchPhoto, sessionUser, type MeView } from './net';
import { SEALED, winnerOf as sharedWinner, rankScore as sharedRank, uid, type CrewAction, type CrewView, type MemberView, type PhotoView, type Place, type PrizeMode } from './shared/game';
import { tap } from './native';

// Everyone plays on their own phone. The crew server holds the shared night
// (members, route, dares, turns, scores, the prize) and sends this phone only
// what this player may see. Coupons, the collection and memories stay here.
export type { Place, PrizeMode };
export type Member = MemberView;
export interface Coupon { id: string; item: string; who: string; boughtAt: number }
export interface PhotoRec extends PhotoView { revealed: boolean }
export interface Memory {
  id: string;
  at: number;
  crew: string;
  stops: string[];
  photoIds: string[];
  stripId: string;
  rating: number;
  winner: string | null;
  prize: string | null;
  caption: string;
  pts: number;
}

/** What lives only on this phone, saved per profile. */
interface Local {
  coupons: Coupon[];
  unlocked: string[];
  memories: Memory[];
  pets: string[];
  revealed: string[]; // proof photos you've opened in the debrief
  debrief: { nightRating: number; caption: string; saved: boolean; night: number | null };
}
const emptyLocal = (): Local => ({ coupons: [], unlocked: [], memories: [], pets: [], revealed: [], debrief: { nightRating: 0, caption: '', saved: false, night: null } });

export interface State extends Omit<CrewView, 'photos'> {
  me: { name: string; username: string; contact: string };
  look: Look;
  looked: boolean; // has made their character
  onboarded: boolean;
  ready: boolean; // first view arrived from the server
  online: boolean;
  isHost: boolean;
  myTurn: boolean;
  points: number;
  pet: string | null;
  invites: MeView['invites'];
  photos: PhotoRec[];
  coupons: Coupon[];
  unlocked: string[];
  memories: Memory[];
  pets: string[]; // items you own (from the server)
  items: Record<string, number>; // item -> how many
  debrief: Local['debrief'];
}

export type Action =
  | CrewAction
  | { t: 'invite'; username: string }
  | { t: 'join'; code: string }
  | { t: 'accept'; crewId: string }
  | { t: 'decline'; crewId: string }
  | { t: 'newCrew'; crewType: 'regular' | 'tonight' }
  | { t: 'onboard'; name: string }
  | { t: 'spend'; pts: number; item?: string }
  | { t: 'useCoupon'; id: string }
  | { t: 'adopt'; pet: string }
  | { t: 'setPet'; pet: string | null }
  | { t: 'look'; look: Look }
  | { t: 'reveal'; id: string }
  | { t: 'nightRating'; v: number }
  | { t: 'caption'; v: string }
  | { t: 'saveRecap' }
  | { t: 'saveMemory'; memory: Memory };

type LocalAction =
  | { t: 'load'; local: Local }
  | { t: 'coupon'; c: Coupon }
  | { t: 'dropCoupon'; id: string }
  | { t: 'pet'; id: string }
  | { t: 'unlock'; id: string }
  | { t: 'reveal'; id: string }
  | { t: 'debrief'; patch: Partial<Local['debrief']> }
  | { t: 'memory'; memory: Memory };

function localReducer(s: Local, a: LocalAction): Local {
  switch (a.t) {
    case 'load': return a.local;
    case 'coupon': return { ...s, coupons: [...s.coupons, a.c] };
    case 'dropCoupon': return { ...s, coupons: s.coupons.filter((c) => c.id !== a.id) };
    case 'pet': return s.pets.includes(a.id) ? s : { ...s, pets: [...s.pets, a.id] };
    case 'unlock': return s.unlocked.includes(a.id) ? s : { ...s, unlocked: [...s.unlocked, a.id] };
    case 'reveal': return s.revealed.includes(a.id) ? s : { ...s, revealed: [...s.revealed, a.id] };
    case 'debrief': return { ...s, debrief: { ...s.debrief, ...a.patch } };
    case 'memory': return { ...s, memories: [a.memory, ...s.memories.filter((m) => m.id !== a.memory.id)] };
  }
}

const localKey = (u: string) => 'bandwagon:local:' + u;
function loadLocal(u: string | null): Local {
  if (!u) return emptyLocal();
  try {
    const raw = localStorage.getItem(localKey(u));
    if (raw) {
      const l = { ...emptyLocal(), ...JSON.parse(raw) } as Local;
      l.pets = l.pets.filter((id) => ITEMS.some((i) => i.id === id));
      return l;
    }
    // carry over the collection and memories from the single-phone version
    const old = localStorage.getItem('bandwagon:state:' + u);
    if (old) {
      const o = JSON.parse(old);
      return { ...emptyLocal(), memories: o.memories ?? [], unlocked: o.unlocked ?? [], pets: (o.pets ?? []).filter((id: string) => ITEMS.some((i) => i.id === id)) };
    }
  } catch { /* ignore */ }
  return emptyLocal();
}

const CREW_ACTIONS = new Set<string>(['crewName', 'crewType', 'newCode', 'removeMember', 'host', 'setStops', 'addStop', 'startNight', 'nextStop', 'drink', 'water', 'draw', 'skip', 'proof', 'double', 'modeVote', 'countModes', 'redoMode', 'wish', 'openVoting', 'closeVoting', 'vote', 'countVotes', 'openWheel', 'spin', 'lockPrize', 'unlockPrize', 'revealWinner', 'endNight', 'rate', 'newNight', 'firstRandom', 'volunteer', 'firstVote', 'countFirst', 'passTurn']);

const emptyView = (u: string): CrewView => ({
  crew: { id: '', name: '', type: 'regular', code: '', hostId: u, seed: 1, drawn: [], members: [] },
  crawl: { stops: [], current: 0, places: {} },
  night: { status: 'planning', startedAt: null, endedAt: null, wobble: {}, fellAt: {}, drinks: {} },
  earned: 0, scores: {}, startXp: {}, doubleNext: {}, swaps: {}, active: null, onDare: [], done: [], skipped: [], photos: [],
  prize: { mode: null, modeVotes: {}, modeAt: null, modeTie: false, wishes: {}, stage: 'wishes', votes: {}, spin: null, picked: null, locked: false, revealed: false },
  modeVoted: [], voted: [], modeTally: null, voteTally: null,
  turn: { current: null, how: null, at: null, round: 0, order: [], myFirstVote: null, firstVoted: [], firstTally: null },
  trays: { last: { resetAt: 0, slots: [] }, smoke: { resetAt: 0, slots: [] } },
});

const Ctx = createContext<{ s: State; d: (a: Action) => void } | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<string | null>(sessionUser);
  const [me, setMe] = useState<MeView | null>(null);
  const [view, setView] = useState<CrewView | null>(null);
  const [online, setOnline] = useState(false);
  const [local, ld] = useReducer(localReducer, user, loadLocal);

  useEffect(() => {
    const off = conn.on((m) => {
      if (m.type === 'status') setOnline(m.online);
      else if (m.type === 'state') {
        setMe(m.me);
        setView(m.view);
        // carry finds from the old single-phone version over to your account, once
        const old = loadLocal(m.me.username).pets;
        if (old.length && !Object.keys(m.me.items).length) conn.send({ type: 'importItems', ids: old });
        setUser((u) => {
          if (u !== m.me.username) ld({ t: 'load', local: loadLocal(m.me.username) });
          return m.me.username;
        });
      } else if (m.type === 'unauthorized' || m.type === 'loggedOut') { setUser(null); setMe(null); setView(null); }
    });
    if (sessionUser()) conn.connect();
    return off;
  }, []);

  useEffect(() => {
    if (!user) return;
    try { localStorage.setItem(localKey(user), JSON.stringify(local)); } catch { /* storage full */ }
  }, [local, user]);

  // a new night clears the personal debrief
  const nightId = view?.night.startedAt ?? null;
  useEffect(() => {
    if (view && nightId && local.debrief.night !== nightId) ld({ t: 'debrief', patch: { nightRating: 0, caption: '', saved: false, night: nightId } });
  }, [nightId, view, local.debrief.night]);

  const s: State = useMemo(() => {
    const v = view ?? emptyView(user ?? '');
    const username = me?.username ?? user ?? '';
    return {
      ...v,
      me: { name: me?.name ?? '', username, contact: me?.contact ?? '' },
      look: me?.look ?? DEFAULT_LOOK,
      looked: me ? me.looked : true,
      onboarded: !!user,
      ready: !!view,
      online,
      isHost: v.crew.hostId === username,
      myTurn: !!username && v.turn.current === username,
      points: me?.pts ?? 0,
      pet: me?.pet ?? null,
      invites: me?.invites ?? [],
      photos: v.photos.map((p) => ({ ...p, revealed: local.revealed.includes(p.id) })),
      coupons: local.coupons,
      unlocked: local.unlocked,
      memories: local.memories,
      pets: Object.keys(me?.items ?? {}).filter((k) => (me?.items[k] ?? 0) > 0),
      items: me?.items ?? {},
      debrief: local.debrief,
    };
  }, [view, me, user, online, local]);

  const d = useCallback((a: Action) => {
    if (CREW_ACTIONS.has(a.t)) {
      conn.send({ type: 'act', action: a as CrewAction });
      if (a.t === 'proof') ld({ t: 'unlock', id: a.photo.dareId });
      return;
    }
    switch (a.t) {
      case 'invite': conn.send({ type: 'invite', username: a.username }); break;
      case 'join': conn.send({ type: 'join', code: a.code }); break;
      case 'accept': conn.send({ type: 'accept', crewId: a.crewId }); break;
      case 'decline': conn.send({ type: 'decline', crewId: a.crewId }); break;
      case 'newCrew': conn.send({ type: 'newCrew', crewType: a.crewType }); break;
      case 'onboard': conn.send({ type: 'profile', name: a.name }); break;
      case 'spend':
        conn.send({ type: 'spend', pts: a.pts });
        if (a.item) ld({ t: 'coupon', c: { id: uid(), item: a.item, who: 'me', boughtAt: Date.now() } });
        break;
      case 'useCoupon': {
        const c = local.coupons.find((x) => x.id === a.id);
        if (!c) break;
        ld({ t: 'dropCoupon', id: a.id });
        if (STASH.find((x) => x.id === c.item)?.power === 'double') conn.send({ type: 'act', action: { t: 'double' } });
        break;
      }
      case 'adopt': conn.send({ type: 'profile', pet: a.pet }); break;
      case 'setPet': conn.send({ type: 'profile', pet: a.pet }); break;
      case 'look': conn.send({ type: 'profile', look: a.look }); break;
      case 'reveal': ld({ t: 'reveal', id: a.id }); break;
      case 'nightRating': ld({ t: 'debrief', patch: { nightRating: a.v } }); break;
      case 'caption': ld({ t: 'debrief', patch: { caption: a.v } }); break;
      case 'saveRecap': ld({ t: 'debrief', patch: { saved: true } }); break;
      case 'saveMemory': ld({ t: 'memory', memory: a.memory }); break;
    }
  }, [local.coupons]);

  return <Ctx.Provider value={{ s, d }}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('StoreProvider missing');
  return c;
}

export const walletOf = (s: State) => s.points;
export const rankScore = (m: Pick<Member, 'xp' | 'nights'>) => sharedRank(m.xp, m.nights);
export function rankOf(score: number) {
  let i = 0;
  while (i + 1 < RANKS.length && score >= RANKS[i + 1].at) i++;
  return { i, rank: RANKS[i], next: RANKS[i + 1] ?? null };
}
export const memberName = (s: State, id: string | null | undefined) => {
  const m = s.crew.members.find((x) => x.id === id);
  return !m ? 'someone' : m.isMe ? 'you' : m.name;
};
export const winnerOf = (s: State) => sharedWinner(s);
export const sealedWish = (w: string | undefined) => w === SEALED;
/** The prize text if this phone is allowed to see it yet. */
export function prizeText(s: State, winner: string | null): string | null {
  const p = s.prize;
  const owner = p.mode === 'wish' ? winner : p.picked;
  const t = owner ? p.wishes[owner] : undefined;
  return t && t !== SEALED ? t : null;
}

// photos from older versions can point at dares that no longer exist
const RETIRED: Dare = { id: 'retired', cat: 'chaos', pts: 0, tier: 'sweet', text: 'a dare from the archives', photo: 'a moment from the night' };
export const dareById = (id: string): Dare => DARES.find((x) => x.id === id) ?? RETIRED;
export const newId = uid;

// Your own photos and strips live in IndexedDB; crew photos come from the server after the night.
export async function savePhoto(id: string, blob: Blob) {
  await idbSet('photo:' + id, blob);
}
export async function deletePhoto(id: string) {
  await idbDel('photo:' + id);
}
export async function getPhoto(id: string): Promise<Blob | null> {
  const b = await idbGet('photo:' + id);
  if (b instanceof Blob) return b;
  const r = await fetchPhoto(id);
  if (r) await idbSet('photo:' + id, r).catch(() => {});
  return r;
}

const urlCache = new Map<string, string>();
export function usePhotoUrl(id: string | null) {
  const [url, setUrl] = useState<string | null>(id ? urlCache.get(id) ?? null : null);
  useEffect(() => {
    let alive = true;
    if (!id) return;
    if (urlCache.has(id)) {
      setUrl(urlCache.get(id)!);
      return;
    }
    getPhoto(id).then((b) => {
      if (!alive || !b) return;
      const u = URL.createObjectURL(b);
      urlCache.set(id, u);
      setUrl(u);
    });
    return () => {
      alive = false;
    };
  }, [id]);
  return url;
}

export const buzz = (ms: number | number[] = 12) => {
  try {
    tap(ms);
  } catch {
    /* not supported */
  }
};

export const fmtTime = (t: number | null | undefined) => {
  if (!t) return '';
  const d = new Date(t);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'pm' : 'am';
  h = h % 12 || 12;
  return h + ':' + String(m).padStart(2, '0') + ap;
};
