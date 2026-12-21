export { DARES, CATEGORIES, deal, deckFor, type Dare, type Tier, type Category } from './dares.ts';
export const TIERS = ['sweet', 'spicy', 'wicked', 'cursed'] as const;

export interface StashItem {
  id: string;
  name: string;
  price: number;
  line: string; // what it gets you
  power?: 'double'; // coupons the app enforces itself
}

// Coupons anyone would want on a night out. Most are honour-system:
// you show the coupon to the crew and they have to go along with it.
export const STASH: StashItem[] = [
  { id: 'aux', name: 'Aux cord', price: 60, line: 'one song, zero complaints' },
  { id: 'dodge', name: 'Pass it on', price: 70, line: 'hand your dare to someone else' },
  { id: 'bar', name: 'Next bar pick', price: 80, line: 'your call, no debate' },
  { id: 'shotgun', name: 'Shotgun', price: 100, line: 'front seat on the ride home' },
  { id: 'veto', name: 'Veto', price: 120, line: 'kill one crew decision' },
  { id: 'double', name: 'Double down', price: 150, line: 'your next dare scores 2×', power: 'double' },
  { id: 'snack', name: 'Snack captain', price: 200, line: 'you pick the 2am food' },
  { id: 'round', name: 'On the crew', price: 400, line: 'the crew covers your next drink' },
];

// Ranks climb with points earned plus nights out. Simple drinks first,
// fussier cocktails the higher you go.
export interface Rank { name: string; at: number; line: string }
export const RANKS: Rank[] = [
  { name: 'Shirley Temple', at: 0, line: 'just here for the cherry' },
  { name: 'Vodka Soda', at: 100, line: 'low maintenance, high fun' },
  { name: 'Mimosa', at: 250, line: 'brunch-certified' },
  { name: 'Aperol Spritz', at: 500, line: 'golden hour personality' },
  { name: 'Paloma', at: 800, line: 'a little salty, very sweet' },
  { name: 'Margarita', at: 1200, line: 'salt rim, no regrets' },
  { name: 'Cosmopolitan', at: 1700, line: 'main character energy' },
  { name: 'Espresso Martini', at: 2400, line: 'awake and dangerous' },
  { name: 'Negroni', at: 3200, line: 'an acquired taste' },
  { name: 'Clover Club', at: 4200, line: 'egg white, shaken twice' },
  { name: 'Ramos Gin Fizz', at: 5500, line: 'takes twelve minutes to make you' },
  { name: 'The Last Word', at: 7500, line: 'legend of the back bar' },
];
export const NIGHT_XP = 50; // each night out counts like 50 points toward rank

// Blind box collectibles: little objects your character holds.
export type SeriesId = 'last' | 'smoke';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'secret';
// how likely each tier is to be in any one box (adds up to 100)
export const RARITY: Record<Rarity, { label: string; odds: number; color: string; stars: string }> = {
  common: { label: 'Common', odds: 62, color: '#7A6F66', stars: '★' },
  uncommon: { label: 'Uncommon', odds: 28, color: '#2F7A5B', stars: '★★' },
  rare: { label: 'Rare', odds: 8.5, color: '#2F5FA8', stars: '★★★' },
  secret: { label: 'Secret', odds: 1.5, color: '#B3121B', stars: '✦' },
};
export const RARITIES = Object.keys(RARITY) as Rarity[];

export interface Item {
  id: string;
  name: string;
  trait: string;
  series: SeriesId;
  rarity: Rarity;
  img: string;
}

const it = (id: string, name: string, trait: string, series: SeriesId, rarity: Rarity): Item => ({ id, name, trait, series, rarity, img: `/art/items/${id}.png` });

// each collection: 3 common, 2 uncommon, 1 rare, 1 secret
export const ITEMS: Item[] = [
  it('beer', 'Frothy Pint', 'foam moustache guaranteed', 'last', 'common'),
  it('seltzer', 'Hard Seltzer', 'ruby grapefruit, 5%, zero regrets', 'last', 'common'),
  it('wine', 'Red Wine', 'swirls before every sip', 'last', 'common'),
  it('spritz', 'Spritz', 'golden hour in a glass', 'last', 'uncommon'),
  it('cosmo', 'Lychee Martini', 'pink, pretty, dangerous', 'last', 'uncommon'),
  it('espresso', 'Espresso Martini', 'three beans for luck', 'last', 'rare'),
  it('coupe', 'Champagne Coupe', 'for toasts only', 'last', 'secret'),
  it('cigs', 'Smokes', 'for the smoking section gossip', 'smoke', 'common'),
  it('lighter', 'Silver Lighter', 'always lends it out', 'smoke', 'common'),
  it('shades', 'Night Shades', 'sunglasses at 2am, obviously', 'smoke', 'common'),
  it('vape', 'Glow Bar', 'somehow always at 100%', 'smoke', 'uncommon'),
  it('phone', 'Phone', '3% battery, still filming', 'smoke', 'uncommon'),
  it('cigar', 'Cigar', 'celebrating something, apparently', 'smoke', 'rare'),
  it('cash', 'Stack of Cash', 'tonight’s on you', 'smoke', 'secret'),
];
/** Chance (0–100) that one box holds this exact item. */
export const itemOdds = (i: Item) => RARITY[i.rarity].odds / ITEMS.filter((x) => x.series === i.series && x.rarity === i.rarity).length;

export const SERIES: Record<SeriesId, { name: string; line: string; ink: string; soft: string; box: string; tray: string }> = {
  last: { name: 'Last Call', line: 'collection 01 · the drinks', ink: '#8E1B22', soft: '#F3DCD2', box: '/art/items/box_last.png', tray: '/art/items/tray_last.png' },
  smoke: { name: 'Smoke Break', line: 'collection 02 · going-out must-haves', ink: '#2E3438', soft: '#DDE3E6', box: '/art/items/box_smoke.png', tray: '/art/items/tray_smoke.png' },
};

export const BOX_PRICE = 300;
export const TRAY_SLOTS = 6;
export const TRAY_RESET_MS = 2 * 60 * 60 * 1000; // the crew's trays restock every 2 hours
export const MAX_WOBBLE = 6;
export const MOODS = ['fresh as a daisy', 'feeling cute', 'having a moment', 'a little wobbly', 'hold onto something', 'one more and you’re gone', 'fell off the wagon!'];
