import { motion } from 'framer-motion';

/*
  Chalk route map, drawn live from the crawl's stops: no city, no landmarks.
  Streets are a wobbly chalk grid; one pin per stop, joined by a dashed route
  that draws itself in whenever the stops change.
*/

const W = 340;
const H = 190;
const CHALK = 'rgba(247,232,211,.38)';
const PAPER = '#F7E8D3';

// Fixed street layout so the map looks the same every time.
const STREETS_H = [22, 48, 78, 104, 136, 166].map((y, i) => `M-10 ${y + (i % 2 ? 6 : -4)} L${W + 10} ${y + (i % 2 ? -8 : 10)}`);
const STREETS_V = [18, 58, 96, 140, 178, 222, 262, 304, 330].map((x, i) => `M${x + (i % 2 ? 10 : -6)} -10 L${x - (i % 3 ? 14 : 4)} ${H + 10}`);
const ALLEYS = ['M70 40 L118 64', 'M200 120 L246 150', 'M150 18 L170 60', 'M268 80 L320 70', 'M30 120 L64 150'];

function spots(n: number) {
  const left = 42, right = W - 42;
  return Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? W / 2 : left + ((right - left) * i) / (n - 1);
    const y = i % 2 === 0 ? 128 - (i % 4 === 0 ? 0 : 8) : 74 + (i % 3) * 6;
    return { x, y };
  });
}

function routePath(pts: { x: number; y: number }[]) {
  if (!pts.length) return '';
  let d = `M${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const mx = (a.x + b.x) / 2;
    d += ` C${mx} ${a.y + 22}, ${mx} ${b.y - 22}, ${b.x} ${b.y}`;
  }
  return d;
}

export function RouteMap({ stops }: { stops: string[] }) {
  const pts = spots(stops.length);
  const key = stops.join('|');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Chalk map of tonight's route: ${stops.map((s, i) => `${i + 1}. ${s}`).join(', ')}`}
      style={{ width: '100%', height: '100%', display: 'block', background: '#8E0D15' }} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id="chalk" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" />
        </filter>
        <filter id="dust">
          <feTurbulence type="fractalNoise" baseFrequency="0.6" numOctaves="3" seed="9" />
          <feColorMatrix values="0 0 0 0 0.97  0 0 0 0 0.91  0 0 0 0 0.83  0 0 0 0.09 0" />
        </filter>
        <filter id="pinshadow"><feDropShadow dx="1" dy="2" stdDeviation="0.6" floodColor="#3A0407" floodOpacity="0.5" /></filter>
      </defs>
      <rect width={W} height={H} filter="url(#dust)" />

      <g filter="url(#chalk)" fill="none" stroke={CHALK} strokeLinecap="round">
        {STREETS_H.map((d, i) => <path key={'h' + i} d={d} strokeWidth={i % 2 ? 2.4 : 1.6} />)}
        {STREETS_V.map((d, i) => <path key={'v' + i} d={d} strokeWidth={i % 3 ? 1.6 : 2.6} />)}
        {ALLEYS.map((d, i) => <path key={'a' + i} d={d} strokeWidth={1.2} opacity={0.8} />)}

        {/* doodles: a cocktail, a moon, a few sparkles */}
        <g stroke="rgba(247,232,211,.85)" strokeWidth={1.8} transform="translate(150 6) scale(.78)">
          <path d="M0 0 L26 0 L13 15 Z M13 15 L13 30 M6 30 L20 30" />
          <path d="M18 -6 L8 6" />
          <circle cx={9} cy={4} r={2.2} />
        </g>
        <path d="M30 26 C20 30 20 46 32 50 C26 44 26 32 30 26 Z" stroke="rgba(247,232,211,.85)" strokeWidth={1.6} />
        {[[66, 22], [250, 168], [318, 120], [16, 176]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 5} L${x} ${y + 5} M${x - 5} ${y} L${x + 5} ${y}`} stroke="rgba(247,232,211,.75)" strokeWidth={1.4} />
        ))}
      </g>

      <motion.path key={key} d={routePath(pts)} fill="none" stroke={PAPER} strokeWidth={3.2} strokeLinecap="round" strokeDasharray="9 7"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.1, ease: 'easeInOut' }} />

      {pts.map((p, i) => (
        <motion.g key={stops[i] + i} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 + i * 0.18, type: 'spring', stiffness: 380, damping: 14 }}>
          <g transform={`translate(${p.x} ${p.y})`} filter="url(#pinshadow)">
            <path d="M0 0 C-4 -9 -13 -16 -13 -26 C-13 -34 -7 -40 0 -40 C7 -40 13 -34 13 -26 C13 -16 4 -9 0 0 Z" fill={PAPER} stroke="#2A0A0C" strokeWidth={1} />
            <text x={0} y={-20} textAnchor="middle" fill="#1A0E0E" style={{ fontFamily: 'var(--anton)', fontSize: 17 }}>{i + 1}</text>
          </g>
          <text x={p.x} y={p.y + 15} textAnchor="middle" fill={PAPER} stroke="#8E0D15" strokeWidth={5} strokeLinejoin="round" style={{ fontFamily: 'var(--hand)', fontSize: 15, paintOrder: 'stroke' }}>
            {stops[i].length > 13 ? stops[i].slice(0, 12) + '…' : stops[i]}
          </text>
        </motion.g>
      ))}
    </svg>
  );
}
