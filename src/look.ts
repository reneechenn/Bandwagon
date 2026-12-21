// The character's look. Colours recolour the pixel base; wardrobe slots are
// empty for now and fill in as outfits get drawn.

export interface Look {
  skin: string;
  eyes: string;
  eyeShape: string;
  lashes: string;
  blush: string;
  hair: string | null;
  hairColor: string;
  acc: string[]; // accessories, one per group
  top: string | null;
  pants: string | null;
  dress: string | null;
  shoes: string | null;
  hat: string | null;
}
export interface Swatch { id: string; name: string; hex: string }

export const SKINS: Swatch[] = [
  { id: 'porcelain', name: 'Porcelain', hex: '#FCE1DA' },
  { id: 'peach', name: 'Peach', hex: '#F7D3BC' },
  { id: 'sand', name: 'Sand', hex: '#EDC29C' },
  { id: 'honey', name: 'Honey', hex: '#DBA676' },
  { id: 'caramel', name: 'Caramel', hex: '#C08655' },
  { id: 'cinnamon', name: 'Cinnamon', hex: '#9E6640' },
  { id: 'cocoa', name: 'Cocoa', hex: '#7A4A2E' },
  { id: 'espresso', name: 'Espresso', hex: '#573321' },
];
export const EYES: Swatch[] = [
  { id: 'black', name: 'Black', hex: '#2A2226' },
  { id: 'brown', name: 'Brown', hex: '#6B4028' },
  { id: 'hazel', name: 'Hazel', hex: '#8A7034' },
  { id: 'green', name: 'Green', hex: '#3F7A4A' },
  { id: 'blue', name: 'Blue', hex: '#3A64A8' },
  { id: 'grey', name: 'Grey', hex: '#6E7A86' },
  { id: 'violet', name: 'Violet', hex: '#7A4E9E' },
];
export const EYE_SHAPES = [
  { id: 'round', name: 'Round' },
  { id: 'doe', name: 'Doe' },
  { id: 'sleepy', name: 'Sleepy' },
  { id: 'cat', name: 'Cat' },
  { id: 'happy', name: 'Happy' },
] as const;
export const LASHES = [
  { id: 'none', name: 'None' },
  { id: 'flick', name: 'Flick' },
  { id: 'full', name: 'Full' },
] as const;

export const BLUSHES: Swatch[] = [
  { id: 'none', name: 'Bare', hex: '' },
  { id: 'pink', name: 'Pink', hex: '#FEB4C0' },
  { id: 'rose', name: 'Rose', hex: '#F2849A' },
  { id: 'peach', name: 'Peach', hex: '#FFB08E' },
  { id: 'coral', name: 'Coral', hex: '#FF8A78' },
  { id: 'berry', name: 'Berry', hex: '#C9567F' },
];

// ── hair, headwear, accessories ──
export const HAIRS = [
  { id: 'long', name: 'Long' },
  { id: 'wavy', name: 'Long waves' },
  { id: 'sidepart', name: 'Side part' },
  { id: 'bangs', name: 'Bangs' },
  { id: 'curtain', name: 'Curtain' },
  { id: 'halfup', name: 'Half up' },
  { id: 'wolf', name: 'Shag' },
  { id: 'bob', name: 'Bob' },
  { id: 'ponytail', name: 'Ponytail' },
  { id: 'pigtails', name: 'Pigtails' },
  { id: 'braids', name: 'Braids' },
  { id: 'bun', name: 'Top bun' },
  { id: 'spacebuns', name: 'Space buns' },
  { id: 'locs', name: 'Locs' },
  { id: 'puff', name: 'Curls' },
  { id: 'afro', name: 'Afro' },
  { id: 'pixie', name: 'Pixie' },
  { id: 'messy', name: 'Messy' },
  { id: 'crop', name: 'Crop' },
  { id: 'buzz', name: 'Buzz' },
] as const;
export const HAIR_COLORS: Swatch[] = [
  { id: 'black', name: 'Black', hex: '#1E191B' },
  { id: 'espresso', name: 'Espresso', hex: '#3B2A22' },
  { id: 'brown', name: 'Brown', hex: '#6B4A32' },
  { id: 'honey', name: 'Honey', hex: '#B98A52' },
  { id: 'blonde', name: 'Blonde', hex: '#E2CB98' },
  { id: 'ginger', name: 'Ginger', hex: '#B0532C' },
  { id: 'cherry', name: 'Cherry', hex: '#7E1522' },
  { id: 'pink', name: 'Pink', hex: '#E7A3B6' },
];
export const HATS = [
  { id: 'headband', name: 'Headband' },
  { id: 'pearl-band', name: 'Pearl band' },
  { id: 'bow', name: 'Big bow' },
  { id: 'clips', name: 'Star clips' },
  { id: 'beret', name: 'Beret' },
  { id: 'cream-beret', name: 'Cream beret' },
  { id: 'cap', name: 'Cap' },
  { id: 'headphones', name: 'Headphones' },
  { id: 'cowboy', name: 'Cowboy hat' },
] as const;
export type AccGroup = 'bag' | 'glasses' | 'earrings' | 'necklace' | 'belt';
export const ACC_GROUPS: { key: AccGroup; label: string }[] = [
  { key: 'bag', label: 'bags' }, { key: 'glasses', label: 'glasses' }, { key: 'earrings', label: 'earrings' }, { key: 'necklace', label: 'necklaces' }, { key: 'belt', label: 'belts' },
];
export const ACCESSORIES: { id: string; group: AccGroup; name: string }[] = [
  { id: 'black-bag', group: 'bag', name: 'Black shoulder bag' },
  { id: 'brown-bag', group: 'bag', name: 'Brown leather bag' },
  { id: 'baguette', group: 'bag', name: 'Cherry baguette' },
  { id: 'specs', group: 'glasses', name: 'Black frames' },
  { id: 'cat-eye', group: 'glasses', name: 'Red cat-eye' },
  { id: 'hoops', group: 'earrings', name: 'Gold hoops' },
  { id: 'pearls', group: 'earrings', name: 'Pearl studs' },
  { id: 'chain', group: 'necklace', name: 'Gold chain' },
  { id: 'pearl-strand', group: 'necklace', name: 'Pearls' },
  { id: 'belt', group: 'belt', name: 'Black belt' },
  { id: 'chain-belt', group: 'belt', name: 'Chain belt' },
];

// ── clothes: drawn pixel by pixel on the base in avatarPaint.ts ──
export type Slot = 'top' | 'pants' | 'dress' | 'shoes';
export interface Garment { id: string; slot: Slot; name: string }
export const CLOTHES: Garment[] = [
  { id: 'lace-cami', slot: 'top', name: 'Lace cami' },
  { id: 'silk-cami', slot: 'top', name: 'Silk cami' },
  { id: 'halter', slot: 'top', name: 'Halter' },
  { id: 'corset', slot: 'top', name: 'Corset' },
  { id: 'baby-tee', slot: 'top', name: 'Baby tee' },
  { id: 'black-tee', slot: 'top', name: 'Black tee' },
  { id: 'leather-jacket', slot: 'top', name: 'Leather jacket' },
  { id: 'cord-jacket', slot: 'top', name: 'Cord jacket' },
  { id: 'stripe-shirt', slot: 'top', name: 'Night shirt' },
  { id: 'tube', slot: 'top', name: 'Tube top' },
  { id: 'mesh', slot: 'top', name: 'Mesh top' },
  { id: 'cardigan', slot: 'top', name: 'Pink cardi' },
  { id: 'blouse', slot: 'top', name: 'Bow blouse' },
  { id: 'hoodie', slot: 'top', name: 'Hoodie' },
  { id: 'blazer', slot: 'top', name: 'Blazer' },
  { id: 'baggy-jeans', slot: 'pants', name: 'Baggy jeans' },
  { id: 'dark-jeans', slot: 'pants', name: 'Dark denim' },
  { id: 'leather-pants', slot: 'pants', name: 'Leather pants' },
  { id: 'denim-mini', slot: 'pants', name: 'Denim mini' },
  { id: 'leather-mini', slot: 'pants', name: 'Leather mini' },
  { id: 'satin-mini', slot: 'pants', name: 'Satin mini' },
  { id: 'cargo', slot: 'pants', name: 'Cargos' },
  { id: 'white-jeans', slot: 'pants', name: 'White jeans' },
  { id: 'flares', slot: 'pants', name: 'Flares' },
  { id: 'jorts', slot: 'pants', name: 'Jean shorts' },
  { id: 'pleated', slot: 'pants', name: 'Pleated mini' },
  { id: 'maxi-skirt', slot: 'pants', name: 'Satin maxi' },
  { id: 'lbd', slot: 'dress', name: 'Little black dress' },
  { id: 'silk-slip', slot: 'dress', name: 'Silk slip' },
  { id: 'lace-mini-dress', slot: 'dress', name: 'Lace mini' },
  { id: 'cherry-satin', slot: 'dress', name: 'Cherry satin' },
  { id: 'sequin', slot: 'dress', name: 'Gold sequin' },
  { id: 'corset-dress', slot: 'dress', name: 'Corset dress' },
  { id: 'polka', slot: 'dress', name: 'Polka dot' },
  { id: 'bodycon', slot: 'dress', name: 'Green bodycon' },
  { id: 'floral', slot: 'dress', name: 'Milkmaid' },
  { id: 'knee-boots', slot: 'shoes', name: 'Knee boots' },
  { id: 'heels', slot: 'shoes', name: 'Heels' },
  { id: 'red-heels', slot: 'shoes', name: 'Red heels' },
  { id: 'docs', slot: 'shoes', name: 'Lace-up boots' },
  { id: 'sneakers', slot: 'shoes', name: 'Sneakers' },
  { id: 'ballet', slot: 'shoes', name: 'Ballet flats' },
  { id: 'loafers', slot: 'shoes', name: 'Loafers' },
  { id: 'platforms', slot: 'shoes', name: 'Platforms' },
  { id: 'cowboy-boots', slot: 'shoes', name: 'Cowboy boots' },
  { id: 'white-boots', slot: 'shoes', name: 'White boots' },
];

export const WARDROBE = [
  { key: 'hair', label: 'Hair' },
  { key: 'top', label: 'Tops' },
  { key: 'pants', label: 'Bottoms' },
  { key: 'dress', label: 'Dresses' },
  { key: 'shoes', label: 'Shoes' },
  { key: 'hat', label: 'Hats' },
  { key: 'acc', label: 'Extras' },
] as const;
export type WardrobeKey = (typeof WARDROBE)[number]['key'];

export const DEFAULT_LOOK: Look = { skin: 'porcelain', eyes: 'black', eyeShape: 'round', lashes: 'none', blush: 'none', hairColor: 'black', acc: [], hair: null, top: null, pants: null, dress: null, shoes: null, hat: null };

/** Keep only values we know about, so a bad save can't break anyone's phone. */
export function cleanLook(x: unknown): Look {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof Look, unknown>>;
  const pick = (v: unknown, list: Swatch[], d: string) => (typeof v === 'string' && list.some((s) => s.id === v) ? v : d);
  const one = (v: unknown, ids: readonly { id: string }[], d: string) => (typeof v === 'string' && ids.some((s) => s.id === v) ? v : d);
  const wear = (v: unknown, slot: Slot) => (typeof v === 'string' && CLOTHES.some((c) => c.id === v && c.slot === slot) ? v : null);
  const dress = wear(o.dress, 'dress');
  return {
    ...DEFAULT_LOOK,
    skin: pick(o.skin, SKINS, DEFAULT_LOOK.skin), eyes: pick(o.eyes, EYES, DEFAULT_LOOK.eyes), blush: pick(o.blush, BLUSHES, DEFAULT_LOOK.blush),
    eyeShape: one(o.eyeShape, EYE_SHAPES, 'round'), lashes: one(o.lashes, LASHES, 'none'),
    hair: typeof o.hair === 'string' && HAIRS.some((h) => h.id === o.hair) ? o.hair : null,
    hairColor: pick(o.hairColor, HAIR_COLORS, 'black'),
    hat: typeof o.hat === 'string' && HATS.some((h) => h.id === o.hat) ? o.hat : null,
    acc: Array.isArray(o.acc) ? ACC_GROUPS.flatMap((g) => { const id = (o.acc as unknown[]).find((a) => ACCESSORIES.some((x) => x.id === a && x.group === g.key)); return id ? [id as string] : []; }) : [],
    dress, top: dress ? null : wear(o.top, 'top'), pants: dress ? null : wear(o.pants, 'pants'), shoes: wear(o.shoes, 'shoes'),
  };
}
export const lookKey = (l: Look) => [l.skin, l.eyes, l.eyeShape ?? 'round', l.lashes ?? 'none', l.blush, l.top, l.pants, l.dress, l.shoes, l.hair, l.hairColor ?? 'black', l.hat, ...(l.acc ?? [])].join('.');
