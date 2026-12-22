// The crew's shared night. The server keeps one CrewDoc per crew, applies
// every player's actions to it, and sends each phone its own view: your
// wish stays on the server until the rules say it can be shown.
import type { Look } from '../look.ts';
import { DARES, ITEMS, MAX_WOBBLE, NIGHT_XP, RARITY, TRAY_RESET_MS, TRAY_SLOTS, type SeriesId } from '../data.ts';

export type PrizeMode = 'vote' | 'wheel' | 'wish';
export interface ActiveDare { dareId: string; assignedAt: number; who: string; swapped?: boolean }
export interface Place { lat: number; lon: number; addr?: string; kind?: string }

export interface Prize {
  mode: PrizeMode | null;
  modeVotes: Record<string, PrizeMode>; // voter -> method
  modeAt: number | null; // when the method was decided (phones play the result)
  modeTie: boolean;
  wishes: Record<string, string>; // member -> wish (never sent to other phones while sealed)
  stage: 'wishes' | 'voting' | 'wheel';
  votes: Record<string, string>; // voter -> wish owner (vote mode)
  spin: { idx: number; at: number; options: string[] } | null; // wheel result, so every phone spins the same way
  picked: string | null;
  locked: boolean;
  revealed: boolean;
}

// Whose go it is to draw a dare. The first player is picked one of three
// ways, then it goes round the crew in name order.
export interface Turn {
  current: string | null;
  how: 'random' | 'volunteer' | 'vote' | null;
  at: number | null; // when the current turn started (phones play the hand-off)
  firstVotes: Record<string, string>; // voter -> who should go first
  round: number;
}
export const emptyTurn = (): Turn => ({ current: null, how: null, at: null, firstVotes: {}, round: 0 });

// ── blind box trays: one of each per crew, shared by every phone ──
export interface Tray { startedAt: number; slots: { item: string; soldTo: string | null; at: number | null }[] }
export type Trays = Record<SeriesId, Tray>;

/** Pick what's inside one box: first the rarity by its odds, then an item of that rarity. */
export function rollItem(series: SeriesId, rand: () => number = Math.random): string {
  const pool = ITEMS.filter((i) => i.series === series);
  const tiers = [...new Set(pool.map((i) => i.rarity))];
  const total = tiers.reduce((a, r) => a + RARITY[r].odds, 0);
  let x = rand() * total;
  let tier = tiers[tiers.length - 1];
  for (const r of tiers) { if ((x -= RARITY[r].odds) < 0) { tier = r; break; } }
  const of = pool.filter((i) => i.rarity === tier);
  return of[Math.floor(rand() * of.length)].id;
}
export const rollTray = (series: SeriesId, now = Date.now(), rand: () => number = Math.random): Tray =>
  ({ startedAt: now, slots: Array.from({ length: TRAY_SLOTS }, () => ({ item: rollItem(series, rand), soldTo: null, at: null })) });
export const freshTrays = (now = Date.now()): Trays => ({ last: rollTray('last', now), smoke: rollTray('smoke', now) });
/** Restock any tray older than two hours. Returns true if something changed. */
export function restock(doc: CrewDoc, now = Date.now()): boolean {
  let changed = false;
  if (!doc.trays) { doc.trays = freshTrays(now); return true; }
  for (const k of Object.keys(doc.trays) as SeriesId[]) {
    if (now - doc.trays[k].startedAt >= TRAY_RESET_MS) { doc.trays[k] = rollTray(k, now); changed = true; }
  }
  return changed;
}

export interface SharedPhoto { id: string; dareId: string; takenAt: number; stop: string; by: string; ratings: Record<string, number> }

export interface CrewDoc {
  id: string;
  name: string;
  type: 'regular' | 'tonight';
  code: string;
  hostId: string;
  seed: number;
  drawn: string[];
  members: string[]; // usernames who joined
  invited: string[]; // usernames invited, not joined yet
  crawl: { stops: string[]; current: number; places: Record<string, Place> };
  night: { status: 'planning' | 'live' | 'ended'; startedAt: number | null; endedAt: number | null; wobble: Record<string, number>; fellAt: Record<string, number | null>; drinks: Record<string, number> };
  earned: number;
  scores: Record<string, number>;
  startXp: Record<string, number>;
  doubleNext: Record<string, boolean>;
  swaps: Record<string, boolean>;
  actives: Record<string, ActiveDare>;
  done: { dareId: string; at: number; pts: number; photoId: string; who: string }[];
  skipped: { dareId: string; who: string; pts: number; at: number }[];
  photos: SharedPhoto[];
  prize: Prize;
  turn: Turn;
  trays: Trays;
}

export type CrewAction =
  | { t: 'crewName'; name: string }
  | { t: 'crewType'; v: 'regular' | 'tonight' }
  | { t: 'newCode' }
  | { t: 'removeMember'; id: string }
  | { t: 'host'; id: string }
  | { t: 'setStops'; stops: string[] }
  | { t: 'addStop'; name: string; place?: Place }
  | { t: 'startNight' }
  | { t: 'nextStop' }
  | { t: 'drink'; id: string }
  | { t: 'water'; id: string }
  | { t: 'draw'; dareId: string; swapped?: boolean }
  | { t: 'skip' }
  | { t: 'proof'; photo: { id: string; dareId: string; takenAt: number; stop: string } }
  | { t: 'double' }
  | { t: 'modeVote'; mode: PrizeMode }
  | { t: 'countModes' }
  | { t: 'redoMode' }
  | { t: 'wish'; text: string }
  | { t: 'openVoting' }
  | { t: 'closeVoting' }
  | { t: 'vote'; for: string }
  | { t: 'countVotes' }
  | { t: 'openWheel' }
  | { t: 'spin' }
  | { t: 'lockPrize' }
  | { t: 'unlockPrize' }
  | { t: 'revealWinner' }
  | { t: 'endNight' }
  | { t: 'rate'; id: string; rating: number }
  | { t: 'newNight' }
  | { t: 'firstRandom' }
  | { t: 'volunteer' }
  | { t: 'firstVote'; for: string }
  | { t: 'countFirst' }
  | { t: 'passTurn' };

// only the host can run these
const HOST_ONLY = new Set<CrewAction['t']>(['newCode', 'removeMember', 'host', 'startNight', 'nextStop', 'endNight', 'countModes', 'redoMode', 'openVoting', 'closeVoting', 'countVotes', 'openWheel', 'spin', 'lockPrize', 'unlockPrize', 'newNight', 'setStops', 'crewType', 'firstRandom', 'countFirst', 'passTurn']);
export const hostOnly = (t: CrewAction['t']) => HOST_ONLY.has(t);

export const SEALED = '\u0000sealed'; // what other phones get instead of your wish
export const isSealed = (w: string | undefined) => w === SEALED;

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
export const makeSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const emptyPrize = (): Prize => ({ mode: null, modeVotes: {}, modeAt: null, modeTie: false, wishes: {}, stage: 'wishes', votes: {}, spin: null, picked: null, locked: false, revealed: false });
const blankNight = (): CrewDoc['night'] => ({ status: 'planning', startedAt: null, endedAt: null, wobble: {}, fellAt: {}, drinks: {} });

export function newCrewDoc(host: string, type: 'regular' | 'tonight' = 'regular', name = type === 'tonight' ? 'friday night' : 'the crew'): CrewDoc {
  return {
    id: uid(), name, type, code: makeCode(), hostId: host, seed: makeSeed(), drawn: [], members: [host], invited: [],
    crawl: { stops: [], current: 0, places: {} }, night: blankNight(),
    earned: 0, scores: {}, startXp: {}, doubleNext: {}, swaps: {}, actives: {}, done: [], skipped: [], photos: [], prize: emptyPrize(), turn: emptyTurn(), trays: freshTrays(),
  };
}

export const darePts = (id: string) => DARES.find((d) => d.id === id)?.pts ?? 0;
export const rankScore = (xp: number, nights: number) => xp + nights * NIGHT_XP;

function omit<T>(o: Record<string, T>, k: string) {
  const r = { ...o };
  delete r[k];
  return r;
}
const pick = <T,>(a: T[], rand: () => number) => a[Math.floor(rand() * a.length)];
const hasWish = (p: Prize, id: string) => !!(p.wishes[id] || '').trim();

// Who won tonight: highest score; ties go to whoever got there first.
export function winnerOf(doc: Pick<CrewDoc, 'scores' | 'done'>): string | null {
  const best = Math.max(0, ...Object.values(doc.scores));
  if (!best) return null;
  for (const x of doc.done) {
    const tally: Record<string, number> = {};
    for (const y of doc.done) { if (y.at <= x.at) tally[y.who] = (tally[y.who] || 0) + y.pts; }
    const hit = Object.entries(tally).find(([, v]) => v >= best);
    if (hit && doc.scores[hit[0]] === best) return hit[0];
  }
  return Object.entries(doc.scores).sort((a, b) => b[1] - a[1])[0][0];
}

export interface Effects { xp?: Record<string, number>; nights?: string[]; pts?: Record<string, number> }

/**
 * Apply one player's action. `by` is the username the server verified.
 * Returns the new doc plus side effects on accounts (xp, nights, wallet).
 */
export interface Ctx { xpOf: (u: string) => number; nameOf: (u: string) => string; rand?: () => number; /** is this player in the app right now? turns skip anyone who isn't */ online?: (u: string) => boolean }

/** The crew in name order: the order turns go round. */
export const turnOrder = (members: string[], nameOf: (u: string) => string) => [...members].sort((a, b) => nameOf(a).localeCompare(nameOf(b)) || a.localeCompare(b));
function nextTurn(doc: CrewDoc, nameOf: (u: string) => string, online?: (u: string) => boolean): Turn {
  const order = turnOrder(doc.members, nameOf);
  const t = doc.turn ?? emptyTurn();
  if (!order.length) return t;
  const i = t.current ? order.indexOf(t.current) : -1;
  // the next name round the circle who's actually here (if nobody is, just the next name)
  let step = 1;
  while (step <= order.length && online && !online(order[(i + step) % order.length])) step++;
  if (step > order.length) step = 1;
  const next = order[(i + step) % order.length];
  return { ...t, current: next, at: Date.now(), round: t.round + (i + step >= order.length ? 1 : 0) };
}

/** If it's someone's turn but they've left the app (and aren't mid-dare), move it on. */
export function skipAway(doc: CrewDoc, ctx: Ctx): CrewDoc | null {
  const cur = doc.turn?.current;
  if (doc.night.status !== 'live' || !cur || !ctx.online || ctx.online(cur) || doc.actives[cur]) return null;
  if (!doc.members.some((m) => ctx.online!(m))) return null;
  return { ...doc, turn: nextTurn(doc, ctx.nameOf, ctx.online) };
}
const startTurn = (doc: CrewDoc, who: string, how: Turn['how']): CrewDoc => ({ ...doc, turn: { current: who, how, at: Date.now(), firstVotes: doc.turn?.firstVotes ?? {}, round: 1 } });

export function applyCrew(doc: CrewDoc, a: CrewAction, by: string, ctx: Ctx): { doc: CrewDoc; fx: Effects } {
  const { xpOf, nameOf, online } = ctx;
  const rand = ctx.rand ?? Math.random;
  const fx: Effects = {};
  if (!doc.turn) doc = { ...doc, turn: emptyTurn() };
  const turn = doc.turn;
  const p = doc.prize;
  if (!doc.members.includes(by)) return { doc, fx };
  if (hostOnly(a.t) && by !== doc.hostId) return { doc, fx };
  const live = doc.night.status === 'live';

  switch (a.t) {
    case 'crewName':
      return { doc: { ...doc, name: a.name.slice(0, 20) }, fx };
    case 'crewType':
      return { doc: { ...doc, type: a.v }, fx };
    case 'newCode':
      return { doc: { ...doc, code: makeCode() }, fx };
    case 'removeMember': {
      if (a.id === doc.hostId) return { doc, fx };
      return {
        doc: {
          ...doc,
          members: doc.members.filter((m) => m !== a.id),
          invited: doc.invited.filter((m) => m !== a.id),
          actives: omit(doc.actives, a.id),
          turn: turn.current === a.id ? { ...turn, current: null } : turn,
          prize: { ...p, wishes: omit(p.wishes, a.id), modeVotes: omit(p.modeVotes, a.id), votes: omit(p.votes, a.id), picked: p.picked === a.id ? null : p.picked, locked: p.picked === a.id ? false : p.locked },
        },
        fx,
      };
    }
    case 'host':
      return doc.members.includes(a.id) ? { doc: { ...doc, hostId: a.id }, fx } : { doc, fx };
    case 'setStops': {
      const places = Object.fromEntries(Object.entries(doc.crawl.places).filter(([k]) => a.stops.includes(k)));
      return { doc: { ...doc, crawl: { ...doc.crawl, stops: a.stops, places, current: Math.min(doc.crawl.current, Math.max(0, a.stops.length - 1)) } }, fx };
    }
    case 'addStop':
      if (doc.crawl.stops.includes(a.name)) return { doc, fx };
      return { doc: { ...doc, crawl: { ...doc.crawl, stops: [...doc.crawl.stops, a.name], places: a.place ? { ...doc.crawl.places, [a.name]: a.place } : doc.crawl.places } }, fx };
    case 'startNight':
      // from a fresh plan, or straight after last night ended (keeps the bars and prize just set; last night lives in memories)
      if (doc.night.status === 'live') return { doc, fx };
      return {
        doc: {
          ...doc,
          ...(doc.night.status === 'ended' ? { photos: [], done: [], earned: 0, doubleNext: {}, prize: { ...doc.prize, revealed: false } } : {}),
          night: { ...blankNight(), status: 'live', startedAt: Date.now() },
          crawl: { ...doc.crawl, current: 0 },
          scores: {}, swaps: {}, skipped: [], actives: {}, turn: emptyTurn(),
          startXp: Object.fromEntries(doc.members.map((m) => [m, xpOf(m)])),
        },
        fx,
      };
    case 'nextStop':
      return { doc: { ...doc, crawl: { ...doc.crawl, current: Math.min(doc.crawl.stops.length - 1, doc.crawl.current + 1) } }, fx };
    case 'drink': {
      if (!live || !doc.members.includes(a.id)) return { doc, fx };
      const w = Math.min(MAX_WOBBLE, (doc.night.wobble[a.id] || 0) + 1);
      const fell = w >= MAX_WOBBLE && !doc.night.fellAt[a.id];
      return {
        doc: { ...doc, night: { ...doc.night, wobble: { ...doc.night.wobble, [a.id]: w }, drinks: { ...doc.night.drinks, [a.id]: (doc.night.drinks[a.id] || 0) + 1 }, fellAt: fell ? { ...doc.night.fellAt, [a.id]: Date.now() } : doc.night.fellAt } },
        fx,
      };
    }
    case 'water': {
      if (!live || !doc.members.includes(a.id)) return { doc, fx };
      const w = Math.max(0, (doc.night.wobble[a.id] || 0) - 1);
      return { doc: { ...doc, night: { ...doc.night, wobble: { ...doc.night.wobble, [a.id]: w }, fellAt: w < MAX_WOBBLE ? { ...doc.night.fellAt, [a.id]: doc.night.fellAt[a.id] ?? null } : doc.night.fellAt } }, fx };
    }
    case 'draw': {
      if (!live || !DARES.some((d) => d.id === a.dareId) || turn.current !== by) return { doc, fx };
      const cur = doc.actives[by];
      if (a.swapped ? !cur || cur.swapped || doc.swaps[by] : !!cur) return { doc, fx };
      if (doc.drawn.includes(a.dareId)) return { doc, fx }; // someone else got it first
      return {
        doc: {
          ...doc,
          actives: { ...doc.actives, [by]: { dareId: a.dareId, assignedAt: Date.now(), who: by, swapped: a.swapped } },
          swaps: a.swapped ? { ...doc.swaps, [by]: true } : doc.swaps,
          drawn: [...doc.drawn, a.dareId],
        },
        fx,
      };
    }
    case 'skip': {
      const cur = doc.actives[by];
      if (!cur || cur.swapped) return { doc, fx };
      const pts = darePts(cur.dareId);
      fx.pts = { [by]: -pts };
      return {
        doc: advance({ ...doc, actives: omit(doc.actives, by), scores: { ...doc.scores, [by]: (doc.scores[by] || 0) - pts }, earned: doc.earned - pts, skipped: [...doc.skipped, { dareId: cur.dareId, who: by, pts, at: Date.now() }] }, by, nameOf, online),
        fx,
      };
    }
    case 'proof': {
      const cur = doc.actives[by];
      if (!cur || cur.dareId !== a.photo.dareId) return { doc, fx };
      const pts = darePts(cur.dareId) * (doc.doubleNext[by] ? 2 : 1);
      fx.xp = { [by]: pts };
      fx.pts = { [by]: pts };
      return {
        doc: advance({
          ...doc,
          actives: omit(doc.actives, by),
          earned: doc.earned + pts,
          scores: { ...doc.scores, [by]: (doc.scores[by] || 0) + pts },
          doubleNext: { ...doc.doubleNext, [by]: false },
          photos: [...doc.photos, { id: a.photo.id, dareId: cur.dareId, takenAt: a.photo.takenAt, stop: a.photo.stop.slice(0, 60), by, ratings: {} }],
          done: [...doc.done, { dareId: cur.dareId, at: a.photo.takenAt, pts, photoId: a.photo.id, who: by }],
        }, by, nameOf, online),
        fx,
      };
    }
    case 'double':
      return { doc: { ...doc, doubleNext: { ...doc.doubleNext, [by]: true } }, fx };

    // ── the prize ──
    case 'modeVote':
      if (p.mode) return { doc, fx };
      return withPrize(doc, autoCountModes({ ...p, modeVotes: { ...p.modeVotes, [by]: a.mode } }, doc.members, rand), fx);
    case 'countModes':
      if (p.mode || !Object.keys(p.modeVotes).length) return { doc, fx };
      return withPrize(doc, decideMode(p, rand), fx);
    case 'redoMode':
      if (p.locked) return { doc, fx };
      return withPrize(doc, { ...p, mode: null, modeVotes: {}, modeAt: null, modeTie: false, stage: 'wishes', votes: {}, spin: null, picked: null }, fx);
    case 'wish':
      if (p.locked || p.stage !== 'wishes') return { doc, fx };
      return withPrize(doc, { ...p, wishes: a.text.trim() ? { ...p.wishes, [by]: a.text.slice(0, 60) } : omit(p.wishes, by) }, fx);
    case 'openVoting': {
      const n = doc.members.filter((m) => hasWish(p, m)).length;
      if (p.mode !== 'vote' || p.locked || n < 2) return { doc, fx };
      return withPrize(doc, { ...p, stage: 'voting', votes: {} }, fx);
    }
    case 'closeVoting':
      if (p.locked || Object.keys(p.votes).length) return { doc, fx };
      return withPrize(doc, { ...p, stage: 'wishes', votes: {} }, fx);
    case 'vote': {
      if (p.stage !== 'voting' || p.locked || !hasWish(p, a.for)) return { doc, fx };
      const next = { ...p, votes: { ...p.votes, [by]: a.for } };
      return withPrize(doc, doc.members.every((m) => next.votes[m]) ? decideVote(next, rand) : next, fx);
    }
    case 'countVotes':
      if (p.stage !== 'voting' || p.locked || !Object.keys(p.votes).length) return { doc, fx };
      return withPrize(doc, decideVote(p, rand), fx);
    case 'openWheel': {
      const n = doc.members.filter((m) => hasWish(p, m)).length;
      if (p.mode !== 'wheel' || p.locked || n < 2) return { doc, fx };
      return withPrize(doc, { ...p, stage: 'wheel', spin: null }, fx);
    }
    case 'spin': {
      if (p.stage !== 'wheel' || p.locked || p.spin) return { doc, fx };
      const options = doc.members.filter((m) => hasWish(p, m));
      const idx = Math.floor(rand() * options.length);
      return withPrize(doc, { ...p, spin: { idx, at: Date.now(), options }, picked: options[idx], locked: true }, fx);
    }
    case 'lockPrize':
      if (p.mode !== 'wish' || !doc.members.some((m) => hasWish(p, m))) return { doc, fx };
      return withPrize(doc, { ...p, locked: true }, fx);
    case 'unlockPrize':
      if (p.revealed) return { doc, fx };
      return withPrize(doc, { ...p, stage: 'wishes', votes: {}, spin: null, picked: null, locked: false }, fx);
    case 'revealWinner':
      if (doc.night.status !== 'ended') return { doc, fx };
      return withPrize(doc, { ...p, revealed: true }, fx);

    case 'endNight':
      if (!live) return { doc, fx };
      fx.nights = [...doc.members];
      return { doc: { ...doc, actives: {}, night: { ...doc.night, status: 'ended', endedAt: Date.now() } }, fx };
    case 'rate': {
      const r = Math.max(0, Math.min(5, Math.round(a.rating)));
      return { doc: { ...doc, photos: doc.photos.map((x) => (x.id === a.id ? { ...x, ratings: { ...x.ratings, [by]: r } } : x)) }, fx };
    }
    case 'newNight':
      return {
        doc: {
          ...doc, night: blankNight(), crawl: { stops: [], current: 0, places: {} },
          photos: [], done: [], skipped: [], actives: {}, earned: 0, scores: {}, startXp: {}, doubleNext: {}, swaps: {}, prize: emptyPrize(), turn: emptyTurn(),
        },
        fx,
      };

    // ── who goes first, then turns ──
    case 'firstRandom':
      if (!live || turn.current || !doc.members.length) return { doc, fx };
      return { doc: startTurn(doc, pick(doc.members, rand), 'random'), fx };
    case 'volunteer':
      if (!live || turn.current) return { doc, fx };
      return { doc: startTurn(doc, by, 'volunteer'), fx };
    case 'firstVote': {
      if (!live || turn.current || !doc.members.includes(a.for)) return { doc, fx };
      const votes = { ...turn.firstVotes, [by]: a.for };
      const d2 = { ...doc, turn: { ...turn, firstVotes: votes } };
      return { doc: doc.members.every((m) => votes[m]) ? decideFirst(d2, rand) : d2, fx };
    }
    case 'countFirst':
      if (!live || turn.current || !Object.keys(turn.firstVotes).length) return { doc, fx };
      return { doc: decideFirst(doc, rand), fx };
    case 'passTurn':
      // the host can move things along if someone wanders off
      if (!live || !turn.current || doc.actives[turn.current]) return { doc, fx };
      return { doc: { ...doc, turn: nextTurn(doc, nameOf, online) }, fx };
  }
  return { doc, fx };
}

// finishing or skipping your dare hands the turn to the next name
const advance = (doc: CrewDoc, by: string, nameOf: (u: string) => string, online?: (u: string) => boolean): CrewDoc => (doc.turn?.current === by ? { ...doc, turn: nextTurn(doc, nameOf, online) } : doc);

function decideFirst(doc: CrewDoc, rand: () => number): CrewDoc {
  const tally: Record<string, number> = {};
  for (const v of Object.values(doc.turn.firstVotes)) tally[v] = (tally[v] || 0) + 1;
  const top = Math.max(...Object.values(tally));
  const tied = Object.keys(tally).filter((k) => tally[k] === top);
  return startTurn(doc, pick(tied, rand), 'vote');
}

const withPrize = (doc: CrewDoc, prize: Prize, fx: Effects) => ({ doc: { ...doc, prize }, fx });

function decideMode(p: Prize, rand: () => number): Prize {
  const modes: PrizeMode[] = ['vote', 'wheel', 'wish'];
  const n = (m: PrizeMode) => Object.values(p.modeVotes).filter((v) => v === m).length;
  const top = Math.max(...modes.map(n));
  const tied = modes.filter((m) => n(m) === top);
  return { ...p, mode: pick(tied, rand), modeTie: tied.length > 1, modeAt: Date.now(), stage: 'wishes', votes: {}, spin: null, picked: null, locked: false };
}
// once everyone has voted, the method is decided on the spot
const autoCountModes = (p: Prize, members: string[], rand: () => number) => (members.every((m) => p.modeVotes[m]) ? decideMode(p, rand) : p);

function decideVote(p: Prize, rand: () => number): Prize {
  const tally: Record<string, number> = {};
  for (const v of Object.values(p.votes)) tally[v] = (tally[v] || 0) + 1;
  const top = Math.max(...Object.values(tally));
  const tied = Object.keys(tally).filter((k) => tally[k] === top);
  return { ...p, picked: pick(tied, rand), locked: true };
}

/** Which wish texts this player may see right now. Everyone else's stays sealed. */
export function visibleWishes(doc: CrewDoc, me: string): Record<string, string> {
  const p = doc.prize;
  const winner = winnerOf(doc);
  const prizeOwner = p.mode === 'wish' ? winner : p.picked;
  // vote mode: the options go public when voting opens
  const allOpen = p.mode === 'vote' && (p.stage === 'voting' || p.locked);
  const out: Record<string, string> = {};
  for (const [who, text] of Object.entries(p.wishes)) {
    if (!text.trim()) continue;
    const open = who === me || allOpen || (p.revealed && who === prizeOwner);
    out[who] = open ? text : SEALED;
  }
  return out;
}

// ── what one phone receives ──
export interface PublicProfile { username: string; name: string; xp: number; nights: number; pet: string | null; look: Look }
export interface MemberView { id: string; name: string; username: string; status: 'joined' | 'invited'; isMe: boolean; xp: number; nights: number; pts: number; pet: string | null; look: Look | null }
export interface PhotoView { id: string; dareId: string; takenAt: number; stop: string; by: string; byId: string; rating: number; avg: number }
export interface CrewView {
  crew: { id: string; name: string; type: 'regular' | 'tonight'; code: string; hostId: string; seed: number; drawn: string[]; members: MemberView[] };
  crawl: CrewDoc['crawl'];
  night: CrewDoc['night'];
  earned: number;
  scores: Record<string, number>;
  startXp: Record<string, number>;
  doubleNext: Record<string, boolean>;
  swaps: Record<string, boolean>;
  active: ActiveDare | null; // only your own dare: the others stay secret
  onDare: string[]; // who currently has a dare going
  done: CrewDoc['done'];
  skipped: CrewDoc['skipped'];
  photos: PhotoView[];
  prize: Prize; // wishes sanitised, votes = only your own
  modeVoted: string[];
  voted: string[];
  modeTally: Record<string, number> | null; // shown once decided
  voteTally: Record<string, number> | null;
  // what's in an unsold box never leaves the server
  trays: Record<SeriesId, { resetAt: number; slots: { sold: boolean; by: string | null }[] }>;
  turn: Omit<Turn, 'firstVotes'> & { order: string[]; myFirstVote: string | null; firstVoted: string[]; firstTally: Record<string, number> | null };
}

export function viewFor(doc: CrewDoc, me: string, profile: (u: string) => PublicProfile | null): CrewView {
  const p = doc.prize;
  const t = doc.turn ?? emptyTurn();
  const member = (u: string, status: 'joined' | 'invited'): MemberView => {
    const pr = profile(u);
    return { id: u, username: u, name: pr?.name ?? u, status, isMe: u === me, xp: pr?.xp ?? 0, nights: pr?.nights ?? 0, pts: 0, pet: pr?.pet ?? null, look: pr?.look ?? null };
  };
  const nameOf = (u: string) => profile(u)?.name ?? u;
  const count = (o: Record<string, string>) => {
    const t: Record<string, number> = {};
    for (const v of Object.values(o)) t[v] = (t[v] || 0) + 1;
    return t;
  };
  return {
    crew: {
      id: doc.id, name: doc.name, type: doc.type, code: doc.code, hostId: doc.hostId, seed: doc.seed, drawn: doc.drawn,
      members: [...doc.members.map((u) => member(u, 'joined')), ...doc.invited.map((u) => member(u, 'invited'))],
    },
    crawl: doc.crawl, night: doc.night, earned: doc.earned, scores: doc.scores, startXp: doc.startXp, doubleNext: doc.doubleNext, swaps: doc.swaps,
    active: doc.actives[me] ?? null,
    onDare: Object.keys(doc.actives),
    done: doc.done, skipped: doc.skipped,
    // sealed photos are only listed, never served, until the night ends (see the server)
    photos: doc.photos.map((x) => {
      const rs = Object.values(x.ratings).filter(Boolean);
      return { id: x.id, dareId: x.dareId, takenAt: x.takenAt, stop: x.stop, by: nameOf(x.by), byId: x.by, rating: x.ratings[me] || 0, avg: rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0 };
    }),
    prize: {
      ...p,
      wishes: visibleWishes(doc, me),
      modeVotes: p.modeVotes[me] ? { [me]: p.modeVotes[me] } : {},
      votes: p.votes[me] ? { [me]: p.votes[me] } : {},
    },
    modeVoted: Object.keys(p.modeVotes),
    voted: Object.keys(p.votes),
    modeTally: p.mode ? count(p.modeVotes) : null,
    voteTally: p.mode === 'vote' && p.locked ? count(p.votes) : null,
    trays: Object.fromEntries((Object.keys(doc.trays ?? {}) as SeriesId[]).map((k) => [k, {
      resetAt: doc.trays[k].startedAt + TRAY_RESET_MS,
      slots: doc.trays[k].slots.map((x) => ({ sold: !!x.soldTo, by: x.soldTo ? nameOf(x.soldTo) : null })),
    }])) as CrewView['trays'],
    turn: {
      current: t.current, how: t.how, at: t.at, round: t.round,
      order: turnOrder(doc.members, nameOf),
      myFirstVote: t.firstVotes[me] ?? null,
      firstVoted: Object.keys(t.firstVotes),
      firstTally: t.current && t.how === 'vote' ? count(t.firstVotes) : null,
    },
  };
}

// ── messages between a phone and the server ──
export interface MeView { username: string; name: string; pts: number; xp: number; nights: number; pet: string | null; items: Record<string, number>; look: Look; looked: boolean; contact: string; invites: { crewId: string; crewName: string; host: string }[] }
export type ClientMsg =
  | { type: 'auth'; token: string }
  | { type: 'ping' }
  | { type: 'act'; action: CrewAction }
  | { type: 'invite'; username: string }
  | { type: 'join'; code: string }
  | { type: 'accept'; crewId: string }
  | { type: 'decline'; crewId: string }
  | { type: 'newCrew'; crewType: 'regular' | 'tonight' }
  | { type: 'profile'; name?: string; pet?: string | null; look?: Look }
  | { type: 'spend'; pts: number }
  | { type: 'buyBox'; series: SeriesId; slot: number }
  | { type: 'importItems'; ids: string[] };

