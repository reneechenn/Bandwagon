// The full dare library. Each crew gets its own shuffled deck drawn from this,
// and dares are dealt face-down by category, so nobody sees them coming.
// House rules apply to every one: consent first, nobody drives, drinking is never the dare.

export type Category = 'smooth' | 'spotlight' | 'crew' | 'bar' | 'chaos';
export type Tier = 'sweet' | 'spicy' | 'wicked' | 'cursed';

export interface Dare {
  id: string;
  cat: Category;
  pts: number;
  tier: Tier;
  text: string;
  photo: string; // what the proof photo should show
}

export const CATEGORIES: { id: Category; name: string; line: string; suit: string }[] = [
  { id: 'smooth', name: 'Smooth Operator', line: 'strangers, small talk, big charm', suit: '♡' },
  { id: 'spotlight', name: 'Main Character', line: 'all eyes on you', suit: '★' },
  { id: 'crew', name: 'Ride or Die', line: 'you and the crew', suit: '☾' },
  { id: 'bar', name: 'Behind the Bar', line: 'menus, bartenders, house rules', suit: '◆' },
  { id: 'chaos', name: 'Chaos Agent', line: 'high risk, huge points', suit: '✦' },
];

type Row = [text: string, photo: string, pts: number];

const LIB: Record<Category, Row[]> = {
  smooth: [
    ['Get a stranger to compliment your outfit', 'you and your new fan', 40],
    ['Find someone with the same birthday month as you', 'you two, holding up fingers for the month', 50],
    ['Get a stranger to teach you a secret handshake', 'mid-handshake', 40],
    ['Ask someone for their best first-date story', 'you and the storyteller', 30],
    ['Find someone from a different country and learn one phrase', 'you two saying it', 60],
    ['Get a stranger to rate your crew’s outfits out of 10', 'the judge with their scores', 50],
    ['Swap a playlist recommendation with a stranger', 'both phones with the song up', 30],
    ['Get three strangers to do the same pose with you', 'the four of you posing', 90],
    ['Find someone wearing your exact colour and take a twin pic', 'the twins', 40],
    ['Get a stranger to guess your job, wrong answers only', 'you and the guesser', 20],
    ['Learn a stranger’s go-to karaoke song', 'you two mid-air-mic', 30],
    ['Get a group of strangers to toast to your crew', 'their glasses up', 100],
    ['Find someone who has been to the same concert as you', 'proof of the shared fandom', 70],
    ['Get a stranger to tell you their hidden talent and show it', 'the talent in action', 80],
    ['Ask a stranger for life advice and follow it for one stop', 'you and your new mentor', 50],
    ['Find the tallest person here and get a height-check pic', 'the height check', 40],
    ['Get a stranger to write a one-line review of your crew', 'the review on a napkin', 60],
    ['Trade an accessory with a stranger for one round', 'the trade', 90],
    ['Get someone to teach you a dance move they swear by', 'you doing the move', 60],
    ['Find someone celebrating something and join the cheer', 'the celebration', 80],
    ['Get a stranger to name your crew a band name', 'the name, written down', 40],
    ['Convince a stranger to join your group photo', 'the group photo plus one', 30],
    ['Get a stranger to share their most-used emoji and recreate it', 'you as the emoji', 30],
    ['Find someone who will rate your laugh out of 10', 'the rating', 20],
  ],
  spotlight: [
    ['Recreate an album cover in 60 seconds', 'your album cover', 30],
    ['Do a dramatic runway walk to the bathroom and back', 'the strut', 40],
    ['Give a 30-second acceptance speech for an award you made up', 'you holding the "award"', 50],
    ['Solo karaoke. Full song. No backing out.', 'you with the mic', 150],
    ['Start a slow clap and get at least five people in', 'the clappers', 120],
    ['Narrate the bar like a nature documentary for one minute', 'your audience', 60],
    ['Pose like a statue until someone notices', 'the statue', 40],
    ['Do your best celebrity impression for a stranger', 'the impression', 70],
    ['Strike a magazine-cover pose in the most dramatic spot', 'the cover shot', 20],
    ['Lead a toast that the whole bar joins', 'the whole bar, glasses up', 150],
    ['Model your outfit for a stranger like it’s fashion week', 'the fitting', 50],
    ['Do a dramatic reading of the menu', 'you mid-performance', 40],
    ['Get the DJ or band to give your crew a shout-out', 'the stage', 200],
    ['Start a conga line of at least four people', 'the conga line', 180],
    ['Do the worm. Or try.', 'the attempt', 100],
    ['Freeze-frame mid-dance for ten seconds', 'the freeze', 30],
    ['Hype up a stranger like you’re their manager', 'you and your client', 60],
    ['Recreate a famous movie scene with your crew', 'the scene', 70],
    ['Do a fake red-carpet interview with a stranger', 'the interview', 90],
    ['Teach a stranger a TikTok dance', 'you two dancing', 110],
    ['Sing happy birthday to someone whose birthday it isn’t', 'the confused birthday', 80],
    ['Get a round of applause for absolutely nothing', 'the applause', 120],
    ['Perform a two-line rap about the bar', 'the performance', 70],
    ['Take a mirror selfie that looks like a perfume ad', 'the ad', 20],
  ],
  crew: [
    ['Swap accessories with someone in the crew for a photo', 'the swap', 10],
    ['Recreate your crew’s oldest photo together', 'then and now', 40],
    ['Everyone does their best impression of you', 'the lineup of yous', 30],
    ['Build a human pyramid (safely, small counts)', 'the pyramid', 80],
    ['Take a photo where nobody’s face is showing', 'the faceless photo', 20],
    ['Write a fake prophecy for each person in the crew', 'the prophecies', 30],
    ['Swap phones and post one story for each other (with a yes)', 'the swap', 60],
    ['Create a secret crew hand signal and use it all night', 'the signal', 20],
    ['Do a trust fall with your whole crew catching', 'the catch', 50],
    ['Everyone switches seats and personalities for one round', 'the switch', 40],
    ['Recreate a boy-band album cover', 'the band', 30],
    ['Give each crew member a superlative', 'the superlatives', 20],
    ['Take a photo where everyone is mid-jump', 'the jump', 40],
    ['Re-enact how the crew met', 'the re-enactment', 50],
    ['Make up a crew anthem and sing it', 'the anthem', 70],
    ['Everyone tells one secret nobody else in the crew knows', 'the circle of trust', 60],
    ['Do a group pose from a famous painting', 'the masterpiece', 50],
    ['Speak only in questions until the next stop', 'the questioning faces', 40],
    ['Give someone in the crew a full makeover in two minutes', 'before and after', 60],
    ['Plan your crew’s dream trip on a napkin', 'the napkin plan', 20],
    ['Take a crew photo with a stranger as the photographer, direction included', 'the directed shot', 30],
    ['Everyone writes a two-word review of the night so far', 'the reviews', 20],
    ['Swap one item of clothing with a crew member for a stop', 'the swap', 70],
    ['Do a synchronised crew walk into the next bar', 'the entrance', 90],
  ],
  bar: [
    ['Order a drink you can’t pronounce, with confidence', 'the mystery drink', 20],
    ['Learn the bartender’s name and their worst date story', 'you and the bartender', 80],
    ['Get the bartender to make you their favourite non-menu drink', 'the off-menu drink', 90],
    ['Get the bar to name a drink after your crew', 'the menu or the drink', 200],
    ['Find out the bar’s weirdest house rule', 'you and the rule', 60],
    ['Order a round of waters for the crew like it’s champagne', 'the water toast', 30],
    ['Get the bartender to rate your crew’s vibe', 'the rating', 50],
    ['Learn the story behind the bar’s name', 'you and the storyteller', 60],
    ['Get the bartender to teach you a garnish trick', 'your garnish', 70],
    ['Find the oldest thing in the bar', 'the relic', 40],
    ['Get a staff member’s song request played', 'the speaker', 90],
    ['Get a coaster or matchbook signed by the staff', 'the autograph', 50],
    ['Find out the most-ordered drink tonight', 'the bestseller', 30],
    ['Get the bartender to describe you as a cocktail', 'your cocktail', 70],
    ['Tip in compliments plus your tip: three specific ones', 'the happy bartender', 30],
    ['Order in the most dramatic accent you can, then tip well', 'the order', 40],
    ['Get a photo behind the bar (with permission only)', 'behind the bar', 150],
    ['Learn how to say cheers in three languages from staff', 'the lesson', 60],
    ['Find the bar’s secret menu item or ask until you do', 'the secret', 80],
    ['Get the bartender to pick your next drink, no take-backs', 'the pick', 50],
    ['Find the best seat in the house and claim it', 'the throne', 20],
    ['Get a bouncer to crack a smile', 'the smile', 120],
    ['Leave a thank-you note for the staff', 'the note', 20],
    ['Get a staff member in your crew photo', 'the honorary member', 70],
  ],
  chaos: [
    ['Convince another crew to hop on your wagon for a round', 'the bigger wagon', 250],
    ['Get another crew to mirror your dance routine', 'both crews mid-move', 160],
    ['Start a dance circle and get someone in the middle', 'the circle', 220],
    ['Get a stranger to give you a piggyback (with a yes)', 'the ride', 180],
    ['Organise a rock-paper-scissors tournament with strangers', 'the bracket', 200],
    ['Get ten strangers to sign a napkin for your crew', 'the napkin', 230],
    ['Swap outfits completely with a crew member for a stop', 'the swap', 160],
    ['Get a stranger to sing a duet with you', 'the duet', 190],
    ['Start a chant that the whole room joins', 'the chanting room', 250],
    ['Get the whole bar to do the wave', 'the wave', 250],
    ['Trade your jacket for a stranger’s for one stop', 'the trade', 170],
    ['Lead a strangers-only group photo', 'the photo', 150],
    ['Get a stranger to come to the next stop with you', 'your new member', 240],
    ['Win a game against the staff or regulars', 'the victory', 180],
    ['Get a stranger to tell you their full name and middle name', 'you two', 140],
    ['Start a limbo line', 'the limbo', 210],
    ['Get a marriage proposal (fake) from a stranger', 'the ring pop moment', 200],
    ['Get the bar to play a song and everyone to sing the chorus', 'the chorus', 240],
    ['Get a stranger to let you style their hair', 'the new look', 160],
    ['Get adopted by another group for ten minutes', 'your new family', 220],
    ['Host a 60-second talent show with strangers as contestants', 'the contestants', 230],
    ['Get a stranger to give a toast about your crew', 'the toast', 190],
    ['Find someone with your exact first name', 'the name twins', 250],
    ['Get a whole table of strangers to do your crew hand signal', 'the table', 210],
  ],
};

const tierFor = (pts: number): Tier => (pts <= 40 ? 'sweet' : pts <= 90 ? 'spicy' : pts <= 160 ? 'wicked' : 'cursed');

export const DARES: Dare[] = (Object.keys(LIB) as Category[]).flatMap((cat) =>
  LIB[cat].map(([text, photo, pts], i) => ({ id: `${cat}${i + 1}`, cat, pts, tier: tierFor(pts), text, photo })),
);

// Seeded shuffle so a crew's deck stays the same on every reload.
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export const DECK_PER_CATEGORY = 14;

/** This crew's deck: a different random handful of each category per crew. */
export function deckFor(seed: number): Dare[] {
  const rand = rng(seed);
  return (Object.keys(LIB) as Category[]).flatMap((cat) => {
    const pool = DARES.filter((d) => d.cat === cat);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, DECK_PER_CATEGORY);
  });
}

/** Deal a random dare nobody in this crew has drawn yet. */
export function deal(seed: number, used: string[], cat?: Category): Dare | null {
  const seen = new Set(used);
  const fresh = (list: Dare[]) => list.filter((d) => !seen.has(d.id) && (!cat || d.cat === cat));
  let pool = fresh(deckFor(seed));
  if (!pool.length) pool = fresh(DARES); // deck ran dry: dip into the full library
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}
