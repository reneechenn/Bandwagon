// Paints a character from the 30 × 41 pixel base: recolours skin, eyes and
// blush, adjusts the eye shape, then layers clothes on pixel by pixel.
// Every garment follows the base's own outline, row by row.
import { BLUSHES, EYES, HAIR_COLORS, SKINS, lookKey, type Look } from './look';

type RGB = number[];
const W = 30, H = 41;
// room around the base for hair volume, hats and bags
export const PAD = { x: 3, top: 8 };
export const OUT = { w: W + PAD.x * 2, h: H + PAD.top };
const BASE = { lid: '#fff4f6', skin: '#fce1da', line: '#743e4e', cheek: '#fecacf', eyeDark: '#161214', eye: '#463e42' };
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
const dark = (c: RGB) => mix(c, [22, 12, 16], 0.5);

/* ── body map of the base (from avatar_base.png) ──
   torso runs between these columns on each row; arms sit outside them */
const TL: Record<number, number> = { 23: 8, 24: 10, 25: 10, 26: 9, 27: 9, 28: 9, 29: 8, 30: 8, 31: 8, 32: 9 };
const inTorso = (x: number, y: number) => TL[y] !== undefined && x >= TL[y] && x <= 29 - TL[y];

interface P {
  body: (x: number, y: number) => boolean;
  line: (x: number, y: number) => boolean;
  put: (x: number, y: number, c: RGB) => void;
  skin: RGB;
  eye: RGB;
  /** paint only where nothing is drawn yet (hair that falls behind the body) */
  behind: (x: number, y: number, c: RGB) => void;
  /** head width on each row: [left, right] */
  head: (y: number) => [number, number];
}
/** Fill every body pixel that passes `where`, darkening the base's own outline pixels. */
function fill(p: P, where: (x: number, y: number) => boolean, c: RGB, edge = dark(c)) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p.body(x, y) && where(x, y)) p.put(x, y, p.line(x, y) ? edge : c);
}
/** A free shape by rows: { y: [x1, x2] }; the outside edge is outlined. */
function shape(p: P, rows: Record<number, [number, number]>, c: RGB, opts: { top?: boolean; bottom?: boolean } = {}) {
  const ys = Object.keys(rows).map(Number).sort((a, b) => a - b);
  for (const y of ys) {
    const [a, b] = rows[y];
    for (let x = a; x <= b; x++) {
      const edge = x === a || x === b || (opts.bottom !== false && y === ys[ys.length - 1]) || (!!opts.top && y === ys[0]);
      p.put(x, y, edge ? dark(c) : c);
    }
  }
}
const dots = (p: P, list: [number, number][], c: RGB) => list.forEach(([x, y]) => p.put(x, y, c));
const both = (list: [number, number][]): [number, number][] => list.flatMap(([x, y]) => [[x, y], [29 - x, y]] as [number, number][]);
const rows = (y1: number, y2: number, a: number, b: number) => Object.fromEntries(Array.from({ length: y2 - y1 + 1 }, (_, i) => [y1 + i, [a, b]])) as Record<number, [number, number]>;

/* ── tops ── */
function strappy(p: P, c: RGB, from = 25, to = 32) {
  fill(p, (x, y) => y >= from && y <= to && inTorso(x, y), c);
  dots(p, both([[12, 23], [12, 24]]), dark(c));
}
function sleeves(p: P, c: RGB, to: number) {
  fill(p, (x, y) => y >= 24 && y <= to && !inTorso(x, y), c);
}
function openFront(p: P, inner: RGB, collar: RGB) {
  fill(p, (x, y) => y >= 24 && y <= 32 && x >= 13 && x <= 16, inner);
  dots(p, both([[11, 23], [12, 23], [12, 24], [12, 25]]), collar);
}
const TOPS: Record<string, (p: P) => void> = {
  'lace-cami': (p) => {
    const c = hex('#1A1416'), lace = hex('#4D3D44');
    strappy(p, c);
    for (let y = 26; y <= 31; y++) for (let x = 10; x <= 19; x++) if ((x + 2 * y) % 4 === 0 && inTorso(x, y) && !p.line(x, y)) p.put(x, y, lace);
    for (let x = 11; x <= 18; x++) p.put(x, 25, lace); // sheer lace trim
  },
  'silk-cami': (p) => {
    const c = hex('#5E1A2B');
    strappy(p, c);
    dots(p, [[14, 25], [15, 25]], p.skin); // little v
    dots(p, [[12, 26], [12, 27], [13, 28], [13, 29], [12, 30]], hex('#8E3448'));
    dots(p, [[13, 27], [12, 28]], hex('#C25B72'));
  },
  halter: (p) => {
    const c = hex('#151214');
    fill(p, (x, y) => inTorso(x, y) && ((y === 23 && x >= 13 && x <= 16) || (y === 24 && x >= 12 && x <= 17) || (y === 25 && x >= 11 && x <= 18) || (y >= 26 && y <= 30)), c);
    dots(p, [[14, 23], [15, 23]], hex('#D8B45A')); // gold chain at the neck
  },
  corset: (p) => {
    const c = hex('#EDE3D3');
    fill(p, (x, y) => y >= 25 && y <= 31 && inTorso(x, y), c, hex('#8A7E6E'));
    dots(p, [[14, 25], [15, 25]], p.skin);
    for (let y = 26; y <= 30; y++) dots(p, y % 2 ? [[14, y], [15, y]] : [[14, y]], hex('#1A1416'));
    for (let y = 26; y <= 30; y++) dots(p, both([[11, y]]), hex('#D5C8B4'));
  },
  'baby-tee': (p) => {
    const c = hex('#F4F0EA');
    fill(p, (x, y) => y >= 23 && y <= 30 && inTorso(x, y), c, hex('#B8AEA2'));
    sleeves(p, c, 26);
    dots(p, [[13, 23], [14, 23], [15, 23], [16, 23]], p.skin);
  },
  'black-tee': (p) => {
    const c = hex('#1E1E22');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 27);
    dots(p, [[13, 23], [14, 23], [15, 23], [16, 23]], hex('#34343A'));
  },
  'leather-jacket': (p) => {
    const c = hex('#2B1F1B');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 30);
    openFront(p, hex('#111012'), hex('#4E3A33'));
    for (let y = 25; y <= 29; y += 2) dots(p, both([[6 - (y > 26 ? 1 : 0), y]]), hex('#5C463E')); // shine on the sleeves
    dots(p, both([[11, 28]]), hex('#8A7466')); // zip pull
  },
  'cord-jacket': (p) => {
    const c = hex('#5B5A2E');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 30);
    for (let y = 24; y <= 31; y++) for (let x = 3; x <= 26; x++) if (x % 2 === 0 && p.body(x, y) && !p.line(x, y) && !(x >= 13 && x <= 16) && (y < 31 || inTorso(x, y))) p.put(x, y, hex('#6C6A38'));
    openFront(p, hex('#141316'), hex('#7A7842'));
  },
  tube: (p) => {
    const c = hex('#B3121B');
    fill(p, (x, y) => y >= 26 && y <= 30 && inTorso(x, y), c);
    for (let x = 10; x <= 19; x++) p.put(x, 26, hex('#D7343C')); // gathered top edge
    dots(p, [[13, 28], [16, 28], [13, 29], [16, 29]], hex('#7E0C13')); // ruching
  },
  mesh: (p) => {
    // sheer long sleeves: skin shows through a black grid, solid bra underneath
    const c = hex('#151214');
    fill(p, (x, y) => y >= 23 && y <= (inTorso(x, y) ? 32 : 30) && ((x + y) % 3 === 0 || (x - y + 30) % 3 === 0 || (y >= 26 && y <= 28 && inTorso(x, y))), c);
    dots(p, [[13, 23], [14, 23], [15, 23], [16, 23]], c);
  },
  cardigan: (p) => {
    const c = hex('#F2B8C6');
    fill(p, (x, y) => y >= 23 && y <= 30 && inTorso(x, y), c, hex('#B97A8A'));
    sleeves(p, c, 30);
    dots(p, [[14, 23], [15, 23], [14, 24], [15, 24]], p.skin); // little v-neck
    for (let y = 25; y <= 29; y += 2) dots(p, [[14, y]], hex('#FFFFFF')); // pearl buttons
    for (let x = 10; x <= 19; x++) p.put(x, 30, hex('#E39AAD')); // ribbed hem
  },
  blouse: (p) => {
    const c = hex('#FBF7F0'), sh = hex('#D9D0C2');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c, hex('#B3A897'));
    sleeves(p, c, 27); // puff sleeves
    dots(p, both([[4, 26], [5, 27], [6, 27]]), sh);
    dots(p, [[13, 23], [16, 23], [14, 24], [15, 24]], sh); // tie at the neck
    dots(p, [[14, 25], [15, 25], [14, 26]], hex('#B3121B'));
  },
  hoodie: (p) => {
    const c = hex('#8E8C92'), d = hex('#6E6C72');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 31);
    dots(p, both([[10, 22], [11, 22], [11, 23]]), d); // hood round the neck
    dots(p, [[13, 24], [13, 25], [13, 26], [16, 24], [16, 25], [16, 26]], hex('#EDEAE4')); // drawstrings
    for (let x = 11; x <= 18; x++) p.put(x, 29, d); // front pocket
    dots(p, [[11, 30], [18, 30]], d);
  },
  blazer: (p) => {
    const c = hex('#1B1A1E');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 31);
    fill(p, (x, y) => y >= 24 && y <= 28 && x >= 13 && x <= 16, hex('#F4F0EA'));
    dots(p, both([[11, 23], [12, 24], [12, 25], [13, 26], [13, 27]]), hex('#38363E')); // lapels
    dots(p, both([[13, 29]]), hex('#D8B45A')); // gold buttons
    dots(p, both([[10, 30], [11, 30]]), hex('#38363E')); // pockets
  },
  'stripe-shirt': (p) => {
    const c = hex('#23273A');
    fill(p, (x, y) => y >= 23 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 30);
    for (let y = 24; y <= 31; y++) for (let x = 3; x <= 26; x++) if (x % 3 === 0 && p.body(x, y) && !p.line(x, y) && (y < 31 || inTorso(x, y))) p.put(x, y, hex('#3C4262'));
    dots(p, [[14, 23], [15, 23], [14, 24], [15, 24], [14, 25]], p.skin); // open collar
    dots(p, both([[13, 23], [12, 23]]), hex('#3C4262'));
    for (let y = 26; y <= 31; y += 2) p.put(15, y, hex('#9AA0B8'));
  },
};

/* ── bottoms ── */
function baggy(p: P, c: RGB, fade: RGB) {
  fill(p, (x, y) => (y === 32 && inTorso(x, y)) || (y >= 33 && y <= 34), c);
  shape(p, rows(35, 39, 7, 13), c);
  shape(p, rows(35, 39, 16, 22), c);
  dots(p, [[14, 34], [15, 34], [14, 35], [15, 35]], dark(c));
  dots(p, [[9, 34], [10, 35], [10, 36], [9, 37], [19, 34], [19, 35], [20, 36], [19, 37]], fade);
  belt(p);
}
function belt(p: P) {
  for (let x = 9; x <= 20; x++) p.put(x, 32, hex('#3A2A20'));
  dots(p, [[14, 32], [15, 32]], hex('#D8B45A'));
}
function mini(p: P, c: RGB, long = 35) {
  const r: Record<number, [number, number]> = { 32: [9, 20], 33: [8, 21], 34: [7, 22], 35: [7, 22] };
  if (long >= 36) r[36] = [6, 23];
  if (long >= 37) r[37] = [6, 23];
  shape(p, r, c);
}
const BOTTOMS: Record<string, (p: P) => void> = {
  'baggy-jeans': (p) => baggy(p, hex('#5C7BA3'), hex('#86A2C6')),
  'dark-jeans': (p) => baggy(p, hex('#2A3348'), hex('#3E4A66')),
  'leather-pants': (p) => {
    const c = hex('#18141A');
    fill(p, (x, y) => (y === 32 && inTorso(x, y)) || (y >= 33 && y <= 39), c);
    dots(p, [[10, 34], [10, 36], [11, 38], [18, 34], [18, 36], [18, 38]], hex('#4E4856'));
  },
  'denim-mini': (p) => {
    mini(p, hex('#6B7A8C'));
    for (let x = 8; x <= 21; x += 2) p.put(x, 35, hex('#9AA6B4')); // frayed hem
    belt(p);
    dots(p, [[10, 33], [12, 33], [17, 33], [19, 33]], hex('#D8B45A')); // chain belt
  },
  'leather-mini': (p) => {
    mini(p, hex('#18141A'));
    dots(p, [[10, 33], [11, 34], [18, 33], [19, 34]], hex('#4E4856'));
  },
  cargo: (p) => {
    const c = hex('#7A7356');
    baggy(p, c, hex('#8E8768'));
    for (const x of [7, 8, 21, 22]) { p.put(x, 36, dark(c)); p.put(x, 37, hex('#8E8768')); } // side pockets
  },
  'white-jeans': (p) => baggy(p, hex('#F1EEE8'), hex('#FFFFFF')),
  flares: (p) => {
    const c = hex('#151316');
    fill(p, (x, y) => (y === 32 && inTorso(x, y)) || (y >= 33 && y <= 37), c);
    shape(p, { 38: [7, 13], 39: [6, 13], 40: [6, 13] }, c);
    shape(p, { 38: [16, 22], 39: [16, 23], 40: [16, 23] }, c);
    dots(p, [[11, 34], [11, 36], [18, 34], [18, 36]], hex('#38343C'));
  },
  'jorts': (p) => {
    const c = hex('#7D94B4');
    fill(p, (x, y) => (y === 32 && inTorso(x, y)) || y === 33 || y === 34, c);
    dots(p, [[14, 34], [15, 34]], dark(c));
    for (let x = 7; x <= 22; x++) if (x % 2 && !(x === 14 || x === 15)) p.put(x, 35, hex('#B7C6DA')); // frayed
    belt(p);
  },
  pleated: (p) => {
    const c = hex('#4A4A52');
    mini(p, c);
    for (const x of [9, 12, 17, 20]) for (let y = 33; y <= 35; y++) p.put(x, y, dark(c)); // pleats
    for (const x of [10, 19]) p.put(x, 34, hex('#B3121B')); // a red plaid line
    for (let x = 8; x <= 21; x++) if (x % 3 === 0) p.put(x, 33, hex('#B3121B'));
  },
  'maxi-skirt': (p) => {
    const c = hex('#C9B28E');
    const r: Record<number, [number, number]> = { 32: [9, 20], 33: [8, 21], 34: [8, 21], 35: [7, 22], 36: [7, 22], 37: [7, 22], 38: [6, 23], 39: [6, 23] };
    shape(p, r, c);
    dots(p, [[11, 34], [11, 35], [12, 37], [12, 38], [18, 35], [18, 36]], hex('#E6D4B4')); // satin sheen
  },
  'satin-mini': (p) => {
    mini(p, hex('#4A2350'));
    dots(p, [[11, 33], [11, 34], [12, 34]], hex('#7A4A84'));
  },
};

/* ── dresses ── */
const DRESSES: Record<string, (p: P) => void> = {
  lbd: (p) => { const c = hex('#151214'); strappy(p, c, 25, 32); mini(p, c); },
  'silk-slip': (p) => {
    const c = hex('#D9C3A0');
    strappy(p, c, 25, 32); mini(p, c, 37);
    dots(p, [[14, 25], [15, 25]], p.skin);
    dots(p, [[12, 27], [12, 28], [13, 30], [11, 34], [12, 35], [12, 36]], hex('#F2E4CA'));
  },
  'lace-mini-dress': (p) => {
    const c = hex('#1A1416');
    TOPS.halter(p); mini(p, c);
    for (let y = 26; y <= 34; y++) for (let x = 8; x <= 21; x++) if ((x + y) % 2 === 0 && (inTorso(x, y) || y >= 33) && !p.line(x, y)) p.put(x, y, hex('#4D3D44'));
    for (let x = 7; x <= 22; x++) if (x % 2) p.put(x, 35, hex('#4D3D44'));
  },
  sequin: (p) => {
    const c = hex('#B8954A');
    strappy(p, c, 25, 32); mini(p, c, 35);
    for (let y = 25; y <= 35; y++) for (let x = 7; x <= 22; x++) if ((x * 5 + y * 3) % 7 === 0 && (inTorso(x, y) || (y >= 33 && x >= 8 && x <= 21))) p.put(x, y, hex('#F6E3A4'));
    for (let y = 26; y <= 34; y++) for (let x = 7; x <= 22; x++) if ((x * 3 + y * 5) % 11 === 0 && (inTorso(x, y) || (y >= 33 && x >= 8 && x <= 21))) p.put(x, y, hex('#FFFFFF'));
  },
  'corset-dress': (p) => {
    const c = hex('#F4EEE4');
    TOPS.corset(p); mini(p, c, 35);
    for (let x = 8; x <= 21; x++) if (x % 2) p.put(x, 35, hex('#D5C8B4')); // lace hem
  },
  polka: (p) => {
    const c = hex('#151214');
    fill(p, (x, y) => y >= 24 && y <= 32 && inTorso(x, y), c);
    sleeves(p, c, 25); // little cap sleeves
    mini(p, c, 36);
    dots(p, [[14, 24], [15, 24]], p.skin);
    for (let y = 26; y <= 36; y += 2) for (let x = 8; x <= 21; x++) if ((x + y) % 4 === 0 && (inTorso(x, y) || y >= 33) && !p.line(x, y)) p.put(x, y, hex('#F4F0EA'));
  },
  bodycon: (p) => {
    const c = hex('#1F4A3A');
    fill(p, (x, y) => (y >= 24 && y <= 32 && inTorso(x, y)) || (y >= 33 && y <= 35), c);
    dots(p, both([[11, 24]]), c); dots(p, [[14, 24], [15, 24], [14, 25], [15, 25]], p.skin); // square neck
    dots(p, [[11, 27], [11, 28], [12, 31], [10, 34]], hex('#3A6B57'));
  },
  floral: (p) => {
    const c = hex('#F6E6DC');
    fill(p, (x, y) => y >= 25 && y <= 32 && inTorso(x, y), c, hex('#BFA89A'));
    sleeves(p, c, 26);
    mini(p, c, 37);
    for (let x = 11; x <= 18; x++) p.put(x, 25, hex('#E7CDBE')); // milkmaid neckline
    const flowers: [number, number][] = [[11, 27], [17, 28], [13, 30], [10, 34], [16, 34], [19, 36], [12, 36], [20, 31]];
    for (const [x, y] of flowers) { p.put(x, y, hex('#D9545E')); p.put(x + 1, y, hex('#7E9C6A')); }
  },
  'cherry-satin': (p) => {
    const c = hex('#B3121B');
    fill(p, (x, y) => y >= 25 && y <= 32 && inTorso(x, y), c);
    mini(p, c, 36);
    dots(p, [[14, 25], [15, 25]], p.skin);
    dots(p, [[12, 27], [12, 28], [11, 33], [11, 34], [12, 35]], hex('#E0444C'));
  },
};

/* ── shoes ── */
const foot = (x: number) => x <= 13 || x >= 16;
const SHOES: Record<string, (p: P) => void> = {
  'knee-boots': (p) => {
    const c = hex('#141114');
    fill(p, (x, y) => y >= 34 && foot(x), c, hex('#000000'));
    dots(p, [[10, 35], [10, 36], [10, 37], [17, 35], [17, 36], [17, 37]], hex('#3E3842'));
    dots(p, [[13, 40], [16, 40]], c);
  },
  heels: (p) => {
    const c = hex('#141114');
    fill(p, (x, y) => y >= 39 && foot(x), c, hex('#000000'));
    for (const x of [10, 11, 12, 13, 16, 17, 18, 19]) p.put(x, 38, c);
    dots(p, [[13, 40], [16, 40]], c);
  },
  'red-heels': (p) => {
    const c = hex('#A8121A');
    fill(p, (x, y) => y >= 39 && foot(x), c, hex('#5A0A0E'));
    for (const x of [10, 11, 12, 13, 16, 17, 18, 19]) p.put(x, 38, c);
    dots(p, [[13, 40], [16, 40]], c);
  },
  docs: (p) => {
    const c = hex('#3A2418');
    fill(p, (x, y) => y >= 37 && foot(x), c);
    shape(p, { 40: [9, 13] }, hex('#1A100C'));
    shape(p, { 40: [16, 20] }, hex('#1A100C'));
    dots(p, [[11, 37], [11, 38], [18, 37], [18, 38]], hex('#E8D9B8'));
  },
  ballet: (p) => {
    const c = hex('#F2C4CE');
    fill(p, (x, y) => y >= 39 && foot(x), c, hex('#C08A96'));
    for (const [x, y] of [[11, 38], [10, 37], [12, 36], [18, 38], [19, 37], [17, 36]] as [number, number][]) p.put(x, y, hex('#F2C4CE')); // ribbons up the ankle
  },
  loafers: (p) => {
    const c = hex('#2A1A14');
    fill(p, (x, y) => y >= 39 && foot(x), c, hex('#140C09'));
    dots(p, [[11, 39], [12, 39], [17, 39], [18, 39]], hex('#D8B45A'));
    dots(p, [[10, 38], [11, 38], [12, 38], [17, 38], [18, 38], [19, 38]], hex('#FFFFFF')); // white socks
  },
  platforms: (p) => {
    const c = hex('#141114');
    fill(p, (x, y) => y >= 37 && foot(x), c, hex('#000000'));
    shape(p, { 40: [8, 13] }, hex('#2C2830'));
    shape(p, { 40: [16, 21] }, hex('#2C2830'));
    dots(p, [[11, 37], [18, 37]], hex('#D8B45A')); // buckles
  },
  'cowboy-boots': (p) => {
    const c = hex('#7A4E2D');
    fill(p, (x, y) => y >= 35 && foot(x), c, hex('#3A2416'));
    dots(p, [[10, 36], [11, 37], [10, 38], [18, 36], [17, 37], [18, 38]], hex('#B88A5E')); // stitching
    dots(p, [[13, 40], [16, 40]], hex('#3A2416'));
  },
  'white-boots': (p) => {
    const c = hex('#F4F1EC');
    fill(p, (x, y) => y >= 35 && foot(x), c, hex('#A8A29A'));
    dots(p, [[13, 40], [16, 40]], hex('#A8A29A'));
  },
  sneakers: (p) => {
    const c = hex('#F2F0EC');
    fill(p, (x, y) => y >= 38 && foot(x), c, hex('#A8A29A'));
    shape(p, { 40: [9, 13] }, hex('#CFCAC2'));
    shape(p, { 40: [16, 20] }, hex('#CFCAC2'));
    dots(p, [[11, 39], [18, 39]], hex('#A8A29A'));
  },
};

/* ── eyes: edits to the left eye, mirrored to the right ── */
function eyes(p: P, l: Look, line: RGB) {
  const L = (list: [number, number][], c: RGB) => dots(p, both(list), c);
  const lash = mix(line, [10, 6, 8], 0.55);
  switch (l.eyeShape) {
    case 'doe': L([[10, 17], [10, 18]], [255, 255, 255]); L([[9, 17]], mix(p.eye, [255, 255, 255], 0.5)); break; // big glassy sparkle
    case 'sleepy': L([[8, 15], [9, 15], [10, 15], [11, 15], [7, 15]], p.skin); L([[8, 16], [9, 16], [10, 16], [11, 16], [7, 16]], line); L([[8, 14], [9, 14], [10, 14]], p.skin); break;
    case 'cat': L([[10, 14], [11, 15]], p.skin); L([[11, 16]], line); L([[6, 15], [5, 14]], line); break;
    case 'happy':
      L([[7, 14], [8, 14], [9, 14], [10, 14], [7, 15], [8, 15], [9, 15], [10, 15], [11, 15], [7, 16], [8, 16], [9, 16], [10, 16], [11, 16], [7, 17], [8, 17], [9, 17], [10, 17], [11, 17], [7, 18], [8, 18], [9, 18], [10, 18], [11, 18], [8, 19], [9, 19], [10, 19], [11, 19]], p.skin);
      L([[7, 18], [8, 17], [9, 16], [10, 16], [11, 17]], line);
      break;
  }
  if (l.lashes === 'flick' || l.lashes === 'full') L([[6, 15], [5, 14]], lash);
  if (l.lashes === 'full') L([[6, 14], [7, 14]], lash); // a thicker wing
}


/* ── hair ──
   Each style is drawn flat into two layers (front, and behind the body),
   then shaded: a shine band on the crown, strand lines, darker hair at the back. */
type Edge = (y: number) => number; // how far in the left side's hair reaches on a row (mirrored for the right)
interface Kit { put: (x: number, y: number, c: RGB) => void; back: (x: number, y: number, c: RGB) => void; p: P; c: RGB; dk: RGB; md: RGB; lt: RGB; tie: RGB }
interface HairSpec {
  cap: number; // last row of solid hair over the skull
  front: Edge;
  sideEnd: number; // last row of the face-framing pieces
  back?: number; // last row of hair falling behind the shoulders
  wave?: boolean; shag?: boolean; locs?: boolean;
  fringe?: (x: number) => number; // bottom row of the fringe in each column
  part?: number; // column of the parting, if any
  extra?: (k: Kit) => void;
}
const curve = (pairs: [number, number][], rest: number): Edge => (y) => pairs.find(([yy]) => yy === y)?.[1] ?? rest;
const PART = curve([[6, 12], [7, 10], [8, 8], [9, 7], [10, 6], [11, 6]], 5);
const CURTAIN = curve([[6, 13], [7, 12], [8, 11], [9, 10], [10, 8], [11, 7], [12, 6]], 5);
const SIDE = curve([[6, 9], [7, 7], [8, 6]], 5);
const flat = (n: number): Edge => () => n;

const HAIR: Record<string, HairSpec> = {
  long: { cap: 5, front: PART, sideEnd: 21, back: 31, part: 14 },
  wavy: { cap: 5, front: PART, sideEnd: 21, back: 33, wave: true, part: 14 },
  sidepart: { cap: 5, front: SIDE, sideEnd: 21, back: 31, part: 10, extra: (k) => {
    // the heavy side sweeps across the forehead
    const sweep: Record<number, number> = { 5: 11, 6: 12, 7: 14, 8: 17, 9: 20, 10: 23 };
    for (const [yy, x0] of Object.entries(sweep)) {
      const y = +yy, [, r] = k.p.head(y), below = sweep[y + 1] ?? 99;
      for (let x = x0; x <= r + 1; x++) k.put(x, y, x === x0 || x === r + 1 || x < below ? k.dk : k.c);
    }
  } },
  bangs: { cap: 11, front: flat(5), sideEnd: 21, back: 31, fringe: (x) => (x % 5 === 2 ? 10 : 11) },
  curtain: { cap: 5, front: CURTAIN, sideEnd: 21, back: 27, part: 14 },
  halfup: { cap: 5, front: PART, sideEnd: 21, back: 31, part: 14, extra: (k) => { blob(k, 14.5, -2.5, 2.4); dots(k.p, [[12, 0], [17, 0]], k.tie); } },
  wolf: { cap: 5, front: CURTAIN, sideEnd: 24, back: 27, shag: true, part: 14, extra: (k) => { for (const x of [7, 10, 19, 22]) k.put(x, 7 + (x % 3), k.dk); } },
  bob: { cap: 10, front: flat(5), sideEnd: 21, fringe: (x) => (x % 4 === 1 ? 9 : 10), extra: (k) => dots(k.p, both([[-1, 21], [-1, 20]]), k.dk) },
  ponytail: { cap: 5, front: PART, sideEnd: 12, part: 14, extra: (k) => {
    // a high tail: tied at the crown, swinging out past the ear and down
    for (let y = -1; y <= 24; y++) {
      const cx = y < 5 ? 24 + Math.round(y * 1.3) : 30 + Math.round(Math.sin((y - 5) / 4)), w = y < 1 ? 1 : y < 17 ? 2 : y < 22 ? 1 : 0;
      for (let x = cx - w; x <= cx + w; x++) {
        if (k.p.body(x, y) && y > 4) continue; // tucks behind the ear and shoulder
        k.put(x, y, x === cx - w || x === cx + w || y === 24 ? k.dk : x === cx && y % 3 === 0 ? k.md : y < 4 && x === cx - 1 ? k.lt : k.c);
      }
    }
    dots(k.p, [[22, -1], [22, 0], [23, -1], [23, 0]], k.tie);
  } },
  pigtails: { cap: 5, front: PART, sideEnd: 13, part: 14, extra: (k) => {
    for (let y = 14; y <= 29; y++) {
      const w = y < 26 ? 2 : 1, cx = y < 20 ? 1 : 0;
      for (let x = cx - w; x <= cx + w; x++) { const col = x === cx - w || x === cx + w || y === 29 ? k.dk : (x + y) % 3 ? k.c : k.md; k.put(x, y, col); k.put(29 - x, y, col); }
    }
    dots(k.p, both([[0, 13], [1, 13], [2, 13], [1, 14]]), k.tie);
  } },
  braids: { cap: 5, front: PART, sideEnd: 19, part: 14, extra: (k) => {
    for (let y = 20; y <= 35; y++) {
      const o = (y >> 1) % 2; // plaits sit alternately left and right
      for (let x = 2 + o; x <= 5 + o; x++) { const col = x === 2 + o || x === 5 + o ? k.dk : (y % 2 ? k.c : k.md); k.put(x, y, col); k.put(29 - x, y, col); }
    }
    dots(k.p, both([[3, 36], [4, 36], [5, 36]]), k.tie);
    dots(k.p, both([[2, 37], [3, 37], [4, 37], [5, 37], [6, 37], [3, 38], [5, 38]]), k.c);
  } },
  bun: { cap: 5, front: PART, sideEnd: 13, part: 14, extra: (k) => blob(k, 14.5, -3.5, 3) },
  spacebuns: { cap: 5, front: PART, sideEnd: 15, part: 14, extra: (k) => { blob(k, 7, -1, 2.6); blob(k, 22, -1, 2.6); } },
  locs: { cap: 6, front: flat(5), sideEnd: 22, back: 33, locs: true, fringe: (x) => 6 + (x % 3 === 0 ? 2 : x % 2) },
  puff: { cap: 0, front: flat(0), sideEnd: 0, extra: (k) => cloud(k, 16, 12.5, 6) },
  afro: { cap: 0, front: flat(0), sideEnd: 0, extra: (k) => cloud(k, 18.5, 14.5, 5) },
  pixie: { cap: 6, front: flat(4), sideEnd: 13, fringe: (x) => (x < 13 ? 9 + (x % 2) : x < 20 ? 8 : 7) },
  messy: { cap: 9, front: flat(4), sideEnd: 13, fringe: (x) => [11, 10, 9][x % 3], extra: (k) => {
    dots(k.p, [[10, -2], [13, -2], [14, -3], [17, -2], [19, -2], [8, -1], [21, -1]], k.dk); dots(k.p, [[13, -1], [14, -2], [14, -1]], k.c);
  } },
  crop: { cap: 8, front: flat(4), sideEnd: 12, fringe: (x) => (x % 2 ? 9 : 8) },
  buzz: { cap: 0, front: flat(0), sideEnd: 0, extra: (k) => {
    for (let y = 0; y <= 6; y++) { const [l, r] = k.p.head(y); for (let x = l; x <= r; x++) k.put(x, y, x === l || x === r || y === 0 ? k.dk : (x + y) % 2 ? k.md : k.c); }
    const [l, r] = k.p.head(7); for (let x = l; x <= r; x++) if ((x + 7) % 2) k.put(x, 7, k.md);
  } },
};

function hair(p: P, style: string, c: RGB) {
  const h = HAIR[style];
  if (!h) return;
  const dk = dark(c), md = mix(c, [20, 10, 14], 0.24), lt = mix(c, [255, 246, 236], 0.32);
  const front = new Map<string, [number, number, RGB]>(), back = new Map<string, [number, number, RGB]>();
  const k: Kit = { p, c, dk, md, lt, tie: hex('#B3121B'), put: (x, y, col) => { front.set(x + ',' + y, [x, y, col]); }, back: (x, y, col) => { back.set(x + ',' + y, [x, y, col]); } };
  const fringeEnd = h.fringe ? Math.max(...Array.from({ length: 30 }, (_, x) => h.fringe!(x))) : h.cap;

  // behind the shoulders
  if (h.back) {
    for (let y = 12; y <= h.back; y++) {
      const w = h.wave ? (y >> 1) % 2 : 0, jag = h.shag && y > 20 ? (y % 3 === 0 ? 1 : 0) : 0;
      const outer = (y < 18 ? 0 : 1 - w) - (h.wave ? 1 : 0) + jag;
      for (let x = outer; x <= 9; x++) {
        if (h.locs && y > h.back - (x % 3)) continue;
        if (h.shag && y > h.back - ((x * 7) % 3)) continue;
        const edge = x === outer || y === h.back || (h.locs && y === h.back - (x % 3));
        const col = edge ? dk : h.locs ? (x % 2 ? md : c) : x === 3 + w || x === 6 ? dk : md;
        k.back(x, y, col); k.back(29 - x, y, col);
      }
    }
  }
  if (h.cap > 0) {
    // the cap over the skull, one pixel proud of the head
    const [l0, r0] = p.head(0);
    for (let x = l0; x <= r0; x++) k.put(x, -1, dk);
    for (let y = 0; y <= Math.max(h.cap, fringeEnd); y++) {
      const [l, r] = p.head(y);
      for (let x = l - 1; x <= r + 1; x++) {
        if (y > h.cap && (!h.fringe || y > h.fringe(x))) continue;
        const edge = x === l - 1 || x === r + 1 || (h.fringe ? y === h.fringe(x) : false);
        k.put(x, y, edge ? dk : c);
      }
    }
    // face-framing sides hang straight down: they never tuck back in under the jaw
    let start = 99;
    for (let y = h.cap + 1; y <= h.sideEnd; y++) {
      const [l] = p.head(Math.min(y, 21));
      start = Math.min(start, l - 1);
      const jag = h.shag && y > 16 && y % 3 === 0 ? -1 : 0;
      const reach = y >= 13 && y <= 19 ? Math.min(h.front(y), 5) : h.front(y);
      for (let x = start + jag; x <= reach; x++) {
        if (h.shag && y > h.sideEnd - 2 && x === reach) continue;
        const edge = x === start + jag || x === reach || y === h.sideEnd;
        const col = edge ? dk : h.locs ? (x % 2 ? md : c) : c;
        k.put(x, y, col); k.put(29 - x, y, col);
      }
    }
    if (h.part != null) for (const [x, y] of [[h.part, 0], [h.part, 1], [h.part + (h.part < 14 ? 0 : 1), 2], [h.part, 3]]) k.put(x, y, dk);
  }
  h.extra?.(k);

  // shading: shine on the crown, strand lines down the lengths
  const isFront = (x: number, y: number) => front.has(x + ',' + y);
  const shine = (x: number, y: number) => (y === 1 && x >= 9 && x <= 12) || (y === 2 && x >= 7 && x <= 10) || (y === 3 && x >= 6 && x <= 7) || (y === 2 && (x === 19 || x === 20)) || (y === 1 && x === 18);
  for (const [, [x, y, col]] of front) {
    if (col !== c) continue;
    if (shine(x, y) && style !== 'buzz') front.set(x + ',' + y, [x, y, lt]);
    else if (y >= 8 && !h.locs && isFront(x - 1, y) && isFront(x + 1, y) && (x === 2 || x === 27 || (y > 12 && (x === 4 || x === 25)))) front.set(x + ',' + y, [x, y, md]);
  }
  for (const [, [x, y, col]] of front) p.put(x, y, col);
  for (const [, [x, y, col]] of back) p.behind(x, y, col);
}
/** A round, outlined blob (buns). */
function blob(k: Kit, cx: number, cy: number, r: number) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (d <= r) k.put(x, y, d > r - 1 ? k.dk : (x + y) % 3 === 0 ? k.md : k.c);
  }
  k.put(Math.round(cx - r / 2), Math.round(cy - r / 2), k.lt);
  k.put(Math.round(cx - r / 2) + 1, Math.round(cy - r / 2), k.lt);
}
/** Big curly volume around the face. */
function cloud(k: Kit, rx: number, ry: number, cy: number) {
  const cx = 14.5;
  // a rounded hairline: high over the forehead, lower at the temples
  const face = (x: number, y: number) => { const [l, r] = k.p.head(y); return y <= 22 && x > l && x < r && x >= 5 && x <= 24 && y >= 7 + Math.round(Math.abs(x - 14.5) / 3.2); };
  for (let y = -8; y <= 18; y++) for (let x = -3; x <= 32; x++) {
    const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (e > 1) continue;
    if (face(x, y)) continue;
    if (e > 0.84 && (x + y) % 3 === 0) continue; // bumpy curls
    // little C-shaped curls scattered on a hashed grid, so it never looks like a pattern
    const cell = ((Math.floor(x / 3) * 92821) ^ (Math.floor(y / 3) * 68917)) >>> 0, ox = cell % 3, oy = (cell >> 3) % 3;
    const curl = (x % 3) === ox && (y % 3) === oy ? k.md : (x % 3) === (ox + 1) % 3 && (y % 3) === oy && cell % 5 === 0 ? k.lt : k.c;
    k.put(x, y, e > 0.84 || face(x, y + 1) || face(x + 1, y) || face(x - 1, y) ? k.dk : curl);
  }
}

/* ── hats & headwear ── */
const HATS: Record<string, (p: P) => void> = {
  headband: (p) => band(p, hex('#B3121B')),
  'pearl-band': (p) => { band(p, hex('#E9E2D6')); for (let x = 5; x <= 24; x += 2) p.put(x, 4, hex('#FFFFFF')); },
  bow: (p) => {
    const c = hex('#F2A7B8'), d = dark(c);
    shape(p, { [-3]: [18, 19], [-2]: [18, 21], [-1]: [18, 22], 0: [18, 21], 1: [18, 19] }, c);
    shape(p, { [-3]: [25, 26], [-2]: [23, 26], [-1]: [22, 26], 0: [23, 26], 1: [25, 26] }, c);
    dots(p, [[22, -2], [22, -1], [22, 0]], d);
    dots(p, [[20, 1], [20, 2], [24, 1], [24, 2]], c);
  },
  clips: (p) => { const g = hex('#E0B94E'); dots(p, [[7, 8], [6, 9], [7, 9], [8, 9], [7, 10], [10, 6], [9, 7], [10, 7], [11, 7], [10, 8]], g); },
  beret: (p) => beret(p, hex('#151214')),
  'cream-beret': (p) => beret(p, hex('#EFE6D4')),
  cap: (p) => {
    const c = hex('#18161A');
    const r: Record<number, [number, number]> = { [-2]: [10, 19] };
    for (let y = -1; y <= 5; y++) { const [l, rr] = p.head(Math.max(0, y)); r[y] = [l - 1, rr + 1]; }
    shape(p, r, c, { top: true });
    shape(p, { 6: [6, 23], 7: [7, 22] }, hex('#2C2A30'));
    dots(p, [[14, -3], [15, -3]], c);
    dots(p, [[13, 1], [14, 1], [15, 1], [16, 1]], hex('#E9E2D6')); // a little logo stitch
  },
  headphones: (p) => {
    const w = hex('#F1EFEA'), g = hex('#B9B4AC');
    for (let x = 10; x <= 19; x++) p.put(x, -3, g);
    for (let x = 9; x <= 20; x++) p.put(x, -2, w);
    for (let y = -1; y <= 11; y++) { const [l, r] = p.head(Math.max(0, y)); p.put(l - 2, y, w); p.put(r + 2, y, w); p.put(l - 3 < -2 ? l - 2 : l - 3, y, g); p.put(r + 3, y, g); }
    shape(p, rows(11, 18, -1, 3), w);
    shape(p, rows(11, 18, 26, 30), w);
    dots(p, [[1, 13], [1, 14], [28, 13], [28, 14]], hex('#FFFFFF'));
  },
  cowboy: (p) => {
    const c = hex('#7A4E2D'), b = hex('#3A2416');
    // sits low on the head: crown above, brim across the forehead
    shape(p, { [-4]: [10, 19], [-3]: [9, 20], [-2]: [9, 20], [-1]: [8, 21], 0: [8, 21], 1: [7, 22], 2: [7, 22], 3: [7, 22], 4: [6, 23] }, c, { top: true });
    dots(p, [[14, -4], [15, -4], [14, -3], [15, -3]], dark(c)); // the dent
    for (let x = 7; x <= 22; x++) p.put(x, 4, b);
    shape(p, { 5: [-1, 30], 6: [1, 28] }, c);
    dots(p, [[-2, 4], [-1, 4], [30, 4], [31, 4]], dark(c));
  },
};
function band(p: P, c: RGB) {
  for (const y of [3, 4]) { const [l, r] = p.head(y); for (let x = l - 1; x <= r + 1; x++) p.put(x, y, y === 3 ? c : dark(c)); }
}
function beret(p: P, c: RGB) {
  shape(p, { [-3]: [11, 19], [-2]: [7, 23], [-1]: [5, 25], 0: [4, 26], 1: [4, 26], 2: [5, 25], 3: [7, 22] }, c, { top: true });
  dots(p, [[16, -4], [16, -5]], dark(c));
  for (let x = 8; x <= 21; x++) p.put(x, 3, dark(c));
  dots(p, [[9, -1], [10, -1], [8, 0]], mix(c, [255, 255, 255], 0.25));
}

/* ── accessories ── */
const GOLD = hex('#E0B94E');
const ACC: Record<string, (p: P) => void> = {
  'black-bag': (p) => bag(p, hex('#141114'), GOLD),
  'brown-bag': (p) => bag(p, hex('#6A4128'), GOLD, true),
  baguette: (p) => {
    const c = hex('#9E1620');
    for (let i = 0; i <= 3; i++) p.put(21 + i, 23 + i, dark(c));
    shape(p, { 26: [22, 28], 27: [22, 28], 28: [22, 28], 29: [22, 28] }, c, { top: true });
    dots(p, [[25, 27], [25, 28]], GOLD);
  },
  specs: (p) => frames(p, hex('#141114')),
  'cat-eye': (p) => { frames(p, hex('#B3121B')); dots(p, both([[4, 14], [4, 13]]), hex('#B3121B')); },
  hoops: (p) => dots(p, both([[2, 20], [1, 21], [3, 21], [1, 22], [3, 22], [2, 23]]), GOLD),
  pearls: (p) => dots(p, both([[2, 20]]), hex('#FFFFFF')),
  chain: (p) => { for (let x = 11; x <= 18; x++) p.put(x, 23, GOLD); dots(p, [[14, 24], [15, 24], [14, 25]], GOLD); },
  'pearl-strand': (p) => { for (let x = 10; x <= 19; x++) p.put(x, x === 10 || x === 19 ? 23 : 24, hex('#F6F1E8')); },
  belt: (p) => { for (let x = 9; x <= 20; x++) p.put(x, 32, hex('#141114')); dots(p, [[14, 32], [15, 32]], GOLD); },
  'chain-belt': (p) => { for (let x = 8; x <= 21; x += 2) p.put(x, 33, GOLD); dots(p, [[19, 34], [19, 35]], GOLD); },
};
function bag(p: P, c: RGB, clasp: RGB, round = false) {
  // on the right shoulder: a short strap over the shoulder, the bag tucked at the hip
  const strap = mix(c, [255, 255, 255], 0.12);
  dots(p, [[18, 23], [19, 23], [20, 24], [21, 25], [21, 26], [22, 27], [22, 28]], strap);
  dots(p, [[20, 23], [21, 24], [22, 25], [22, 26], [23, 27], [23, 28]], dark(c));
  const r: Record<number, [number, number]> = round
    ? { 29: [21, 26], 30: [20, 27], 31: [20, 27], 32: [20, 27], 33: [20, 27], 34: [21, 26] }
    : { 29: [20, 27], 30: [20, 27], 31: [20, 27], 32: [20, 27], 33: [20, 27] };
  shape(p, r, c, { top: true });
  for (let x = 21; x <= 26; x++) p.put(x, 30, dark(c)); // flap
  p.put(23, 31, clasp); p.put(24, 31, clasp);
  p.put(21, 29, mix(c, [255, 255, 255], 0.2)); // a little shine
}
function frames(p: P, c: RGB) {
  const side = (x: number, y: number) => [[x, y], [29 - x, y]] as [number, number][];
  for (let x = 5; x <= 12; x++) { dots(p, side(x, 15), c); dots(p, side(x, 19), c); }
  for (let y = 15; y <= 19; y++) { dots(p, side(5, y), c); dots(p, side(12, y), c); }
  for (let x = 13; x <= 16; x++) p.put(x, 16, c);
}

/* ── putting it together ── */
let baseImg: Promise<HTMLImageElement> | null = null;
const cache = new Map<string, string>();
const waiting = new Map<string, Promise<string>>();
export const cachedLook = (l: Look) => cache.get(lookKey(l));

export function paintLook(l: Look): Promise<string> {
  const key = lookKey(l);
  if (cache.has(key)) return Promise.resolve(cache.get(key)!);
  if (waiting.has(key)) return waiting.get(key)!;
  baseImg ??= new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = '/art/avatar_base.png'; });
  const job = baseImg.then((img) => {
    const src = document.createElement('canvas');
    src.width = W; src.height = H;
    const sg = src.getContext('2d')!;
    sg.drawImage(img, 0, 0);
    const orig = sg.getImageData(0, 0, W, H).data;
    const c = document.createElement('canvas');
    c.width = OUT.w; c.height = OUT.h;
    const g = c.getContext('2d')!;
    g.drawImage(img, PAD.x, PAD.top);
    const im = g.getImageData(0, 0, OUT.w, OUT.h), d = im.data;
    const inBase = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
    const at = (x: number, y: number) => (y * W + x) * 4; // in the base
    const out = (x: number, y: number) => ((y + PAD.top) * OUT.w + x + PAD.x) * 4; // in the padded canvas
    const is = (x: number, y: number, h: string) => { if (!inBase(x, y)) return false; const i = at(x, y), v = hex(h); return orig[i] === v[0] && orig[i + 1] === v[1] && orig[i + 2] === v[2]; };

    const skin = hex(SKINS.find((x) => x.id === l.skin)?.hex ?? BASE.skin);
    const line = l.skin === 'porcelain' ? hex(BASE.line) : mix(skin, hex('#3E0F22'), 0.68);
    const shade = mix(skin, line, 0.1); // the side-of-face pixels, no colour
    const eyeHex = EYES.find((x) => x.id === l.eyes)?.hex;
    const black = l.eyes === 'black' || !eyeHex;
    const eye = black ? hex(BASE.eye) : hex(eyeHex!);
    const eyeDark = black ? hex(BASE.eyeDark) : mix(eye, [10, 8, 10], 0.55);
    const lid = l.skin === 'porcelain' ? hex(BASE.lid) : mix(skin, [255, 244, 246], 0.45);
    const put = (x: number, y: number, v: RGB) => { if (x < -PAD.x || y < -PAD.top || x >= W + PAD.x || y >= H) return; const i = out(x, y); d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255; };
    const behind = (x: number, y: number, v: RGB) => { if (x < -PAD.x || y < -PAD.top || x >= W + PAD.x || y >= H) return; if (!d[out(x, y) + 3]) put(x, y, v); };
    const headRows: [number, number][] = Array.from({ length: 22 }, (_, y) => { let l = -1, r = -1; for (let x = 0; x < W; x++) if (orig[at(x, y) + 3]) { if (l < 0) l = x; r = x; } return [l, r]; });
    const head = (y: number): [number, number] => headRows[Math.max(0, Math.min(21, y))];

    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!orig[at(x, y) + 3]) continue;
      const inEye = y >= 16 && y <= 19 && ((x >= 8 && x <= 11) || (x >= 18 && x <= 21));
      if (is(x, y, BASE.skin)) put(x, y, skin);
      else if (is(x, y, BASE.line)) put(x, y, line);
      else if (is(x, y, BASE.cheek)) { if (!inEye) put(x, y, shade); }
      else if (is(x, y, BASE.lid)) put(x, y, lid);
      else if (is(x, y, BASE.eyeDark)) put(x, y, eyeDark);
      else if (is(x, y, BASE.eye)) put(x, y, eye);
    }
    const p: P = { body: (x, y) => inBase(x, y) && orig[at(x, y) + 3] > 0, line: (x, y) => is(x, y, BASE.line), put, skin, eye, behind, head };

    // blush: just a soft two-pixel dab under each eye
    const bl = BLUSHES.find((x) => x.id === l.blush)?.hex;
    if (bl) { dots(p, both([[9, 20], [10, 20]]), mix(skin, hex(bl), 0.55)); dots(p, both([[8, 20]]), mix(skin, hex(bl), 0.3)); }
    eyes(p, l, line);

    // clothes, bottom layer first
    if (l.shoes) SHOES[l.shoes]?.(p);
    if (l.dress) DRESSES[l.dress]?.(p);
    else {
      if (l.pants) BOTTOMS[l.pants]?.(p);
      if (l.top) TOPS[l.top]?.(p);
    }
    for (const a of l.acc ?? []) if (a === 'belt' || a === 'chain-belt' || a === 'chain' || a === 'pearl-strand') ACC[a]?.(p);
    if (l.hair) hair(p, l.hair, hex(HAIR_COLORS.find((x) => x.id === l.hairColor)?.hex ?? '#1E191B'));
    if (l.hat) HATS[l.hat]?.(p);
    for (const a of l.acc ?? []) if (!(a === 'belt' || a === 'chain-belt' || a === 'chain' || a === 'pearl-strand')) ACC[a]?.(p);

    g.putImageData(im, 0, 0);
    const url = c.toDataURL();
    cache.set(key, url);
    return url;
  });
  waiting.set(key, job);
  return job;
}
