import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ITEMS } from './data';
import { DEFAULT_LOOK, lookKey, type Look } from './look';
import { OUT, cachedLook, paintLook } from './avatarPaint';
import { useStore } from './store';

export type Screen = 'onboard' | 'crew' | 'crawl' | 'night' | 'dares' | 'camera' | 'stash' | 'blindbox' | 'debrief' | 'host' | 'catalog' | 'memories';

export const NavCtx = createContext<{ go: (s: Screen, loading?: string) => void; toast: (m: string) => void; screen: Screen }>({
  go: () => {}, toast: () => {}, screen: 'crew',
});
export const useNav = () => useContext(NavCtx);

export function Arrow({ color = 'currentColor', dir = 'right', w = 30 }: { color?: string; dir?: 'left' | 'right'; w?: number }) {
  return (
    <svg width={w} height={16} viewBox="0 0 30 16" aria-hidden="true" style={{ transform: dir === 'left' ? 'scaleX(-1)' : undefined }}>
      <path d="M1 8 H28 M21 1 L28 8 L21 15" fill="none" stroke={color} strokeWidth={1.6} />
    </svg>
  );
}

export function TopBar({ back, right, dark }: { back?: Screen; right?: ReactNode; dark?: boolean }) {
  const { go } = useNav();
  const c = dark ? 'var(--paper)' : 'var(--ink)';
  return (
    <div className="topbar" style={{ color: c }}>
      {back ? (
        <button className="iconbtn" aria-label="Back" onClick={() => go(back)}><Arrow dir="left" color={c} w={22} /></button>
      ) : <span style={{ width: 44 }} />}
      <span className="brand">BANDWAGON</span>
      <span style={{ minWidth: 44, display: 'flex', justifyContent: 'flex-end' }}>{right}</span>
    </div>
  );
}

export function Scribble({ w = 150, color = 'var(--marker)', style }: { w?: number; color?: string; style?: CSSProperties }) {
  return (
    <svg width={w} height={16} viewBox="0 0 150 16" preserveAspectRatio="none" aria-hidden="true" style={style}>
      <path d="M2 11 C40 4 100 3 146 6 M14 14 C50 9 90 8 120 10" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </svg>
  );
}

export function Header({ title, side, color }: { title: string; side?: string; color?: string }) {
  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-start', gap: 14, padding: '2px 20px 10px', color }}>
      <h1 className="h1" style={{ whiteSpace: 'nowrap' }}>{title}</h1>
      {side && <p className="mono" style={{ margin: '6px 0 0', lineHeight: 1.7, letterSpacing: '.14em', whiteSpace: 'pre' }}>{side}</p>}
      <Scribble style={{ position: 'absolute', left: 22, top: 56 }} color={color === 'var(--paper)' ? 'var(--paper)' : undefined} />
    </div>
  );
}

/** The base drawing recoloured for this look (the plain base until it's ready). */
export function useLookSrc(look?: Look | null) {
  const l = look ?? DEFAULT_LOOK;
  const key = lookKey(l);
  const [src, setSrc] = useState(() => cachedLook(l) ?? '/art/avatar_base.png');
  useEffect(() => {
    let live = true;
    paintLook(l).then((u) => { if (live) setSrc(u); }).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return cachedLook(l) ?? src;
}

export type Mood = 'idle' | 'happy' | 'wobble' | 'fall' | 'down';

// The player character for now: the pixel chibi base, which hops, wobbles and falls with the night.
export function Placeholder({ name, h = 150, mood = 'idle', idx = 0, pet, petSide = 'right', fall = { x: 0, y: 0 }, look, showName = true }: {
  look?: Look | null; showName?: boolean;
  name: string; h?: number; mood?: Mood; idx?: number; pet?: string | null; petSide?: 'left' | 'right'; fall?: { x: number; y: number; s?: number };
}) {
  const w = Math.round(h * 0.5);
  const [pokes, setPokes] = useState(0);
  const src = useLookSrc(look);
  const padded = src.startsWith('data:'); // painted looks carry room for hair and hats
  const dressed = !!(look?.top || look?.dress); // a name across the chest would hide the outfit
  const down = mood === 'fall' || mood === 'down';
  const body =
    mood === 'wobble' ? { rotate: [-7, 6, -7], x: [0, 3, 0] }
    : mood === 'happy' ? { y: [0, -h * 0.14, 0], scaleY: [1, 1.04, 0.96, 1] }
    : down ? { rotate: -90, x: fall.x, y: fall.y, scale: fall.s ?? 1 }
    : { rotate: [-1.2, 1.2, -1.2] };
  const trans =
    mood === 'fall' ? { duration: 1, ease: [0.4, 0.1, 0.6, 1] as const }
    : mood === 'down' ? { duration: 0 }
    : { duration: mood === 'wobble' ? 0.9 : mood === 'happy' ? 0.8 : 3.6, repeat: Infinity, ease: 'easeInOut' as const, delay: idx * 0.3 };
  const poke = () => {
    setPokes((p) => p + 1);
  };
  return (
    <motion.div
      className="ph"
      role="button"
      tabIndex={0}
      aria-label={name + ', tap to say hi'}
      style={{ width: w, height: h }}
      animate={body}
      transition={trans}
      onClick={poke}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') poke(); }}
    >
      <motion.div key={pokes} style={{ position: 'absolute', inset: 0, transformOrigin: '50% 100%' }}
        initial={pokes ? { scaleX: 1.1, scaleY: 0.88 } : false} animate={{ scaleX: 1, scaleY: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 9 }}>
        <img src={src} alt="" draggable={false}
          style={{ position: 'absolute', left: '50%', bottom: 0, width: padded ? Math.round(w * OUT.w / 30) : w, height: Math.round(w * (padded ? OUT.h : 41) / 30), transform: 'translateX(-50%)', imageRendering: 'pixelated', pointerEvents: 'none' }} />
        {showName && <span style={{ position: 'absolute', left: -8, right: -8, top: dressed ? h + 2 : h - (w * 41 / 30) * 0.36, textAlign: 'center', fontFamily: 'var(--hand)', fontSize: Math.max(12, Math.round(w * 0.2)), textShadow: '0 0 3px #FCE1DA, 0 0 3px #FCE1DA', lineHeight: 1, color: 'var(--cherry)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', pointerEvents: 'none' }}>{name}</span>}
      </motion.div>
      <AnimatePresence>
        {pokes > 0 && (
          <motion.svg key={pokes} width={54} height={44} viewBox="0 0 60 50" aria-hidden="true" style={{ position: 'absolute', left: w * 0.6, top: -10, pointerEvents: 'none' }}
            initial={{ opacity: 0, scale: 0.4, y: 10 }} animate={{ opacity: [0, 1, 1, 0], scale: 1, y: -14 }} transition={{ duration: 0.9 }}>
            <path d="M10 30 L4 18 M22 20 L20 4 M36 22 L46 8" stroke="#D11A22" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M44 40 c-4 -6 -12 -2 -8 4 l8 6 l8 -6 c4 -6 -4 -10 -8 -4z" fill="#D11A22" />
          </motion.svg>
        )}
      </AnimatePresence>
      {down && (
        <motion.svg width={40} height={40} viewBox="0 0 50 50" aria-hidden="true" style={{ position: 'absolute', left: w * 0.25, top: -h * 0.14 }} animate={{ rotate: 360 }} transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}>
          <path d="M25 4 l3 7 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1z" fill="none" stroke="#D11A22" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="10" cy="36" r="4" fill="none" stroke="#D11A22" strokeWidth="1.6" />
        </motion.svg>
      )}
      {petObj(pet) && !down && (
        // the collectible sits in the character's hand
        <motion.img src={petObj(pet)!.img} alt={petObj(pet)!.name} draggable={false}
          style={{ position: 'absolute', [petSide === 'left' ? 'right' : 'left']: Math.round(w * 0.72), bottom: Math.round((w * 41 / 30) * 0.12), height: Math.round((w * 41 / 30) * 0.42), width: 'auto', imageRendering: 'pixelated', transformOrigin: '50% 90%', pointerEvents: 'none', filter: 'drop-shadow(1px 1px 0 rgba(14,14,14,.25))', zIndex: 2 }}
          animate={{ rotate: petSide === 'left' ? [8, 2, 8] : [-8, -2, -8] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut', delay: idx * 0.4 }} />
      )}
    </motion.div>
  );
}

const petObj = (id?: string | null) => (id ? ITEMS.find((p) => p.id === id) : null);

export function PetSprite({ id, h = 60, style, delay = 0 }: { id: string; h?: number; style?: CSSProperties; delay?: number }) {
  const p = petObj(id);
  if (!p) return null;
  return (
    <motion.img
      src={p.img}
      alt={p.name}
      style={{ height: h, display: 'block', transformOrigin: '50% 100%', filter: 'drop-shadow(1.5px 0 0 #FFFDF7) drop-shadow(-1.5px 0 0 #FFFDF7) drop-shadow(0 1.5px 0 #FFFDF7) drop-shadow(0 -1.5px 0 #FFFDF7)', ...style }}
      animate={{ y: [0, 0, -h * 0.18, 0, 0], scaleX: [1, 1.08, 0.95, 1.04, 1], scaleY: [1, 0.92, 1.06, 0.96, 1] }}
      transition={{ duration: 2.2, repeat: Infinity, times: [0, 0.55, 0.72, 0.88, 1], delay }}
    />
  );
}

export function Stars({ value, onChange, size = 30, color = 'var(--cherry)', label = 'Rate' }: { value: number; onChange?: (n: number) => void; size?: number; color?: string; label?: string }) {
  return (
    <div style={{ display: 'flex' }} role="group" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button key={n} aria-label={`${label}: ${n} star${n > 1 ? 's' : ''}`} aria-pressed={n === value} onClick={() => onChange?.(n)} whileTap={{ scale: 1.4, rotate: -15 }}
          style={{ width: size + 12, height: size + 12, padding: 0, border: 'none', background: 'none' }}>
          <motion.svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" animate={n <= value ? { scale: [1, 1.3, 1] } : { scale: 1 }} transition={{ duration: 0.3, delay: n * 0.04 }}>
            <path d="M12 2.5 L14.6 9 L21.5 9.4 L16.2 13.8 L18 20.8 L12 16.9 L6 20.8 L7.8 13.8 L2.5 9.4 L9.4 9 Z" fill={n <= value ? color : 'transparent'} stroke={color} strokeWidth="1.3" strokeLinejoin="round" />
          </motion.svg>
        </motion.button>
      ))}
    </div>
  );
}

const LOAD_LINES = ['loading the wagon', 'checking everyone’s here', 'warming up the wheels'];

// Full-screen loading moment: the wagon rolls across with a tally that fills up.
export function Loader({ message }: { message?: string }) {
  const [dots, setDots] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setDots((d) => (d + 1) % 4), 320);
    return () => clearInterval(t);
  }, []);
  const msg = message || LOAD_LINES[0];
  return (
    <motion.div className="screen" style={{ background: 'var(--paper)', alignItems: 'center', justifyContent: 'center', zIndex: 70 }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} role="status" aria-live="polite">
      <p style={{ margin: 0, fontFamily: 'var(--script)', fontSize: 64, lineHeight: 1, color: 'var(--cherry)' }}>Bandwagon</p>
      <div style={{ position: 'relative', width: '100%', height: 120, overflow: 'hidden', marginTop: 10 }} aria-hidden="true">
        <motion.div style={{ position: 'absolute', top: 30, width: 200 }} initial={{ x: -220 }} animate={{ x: 460 }} transition={{ duration: 2.2, repeat: Infinity, ease: 'linear' }}>
          <motion.div animate={{ y: [0, -3, 0] }} transition={{ duration: 0.35, repeat: Infinity }}>
            <img src="/art/wagon.png" alt="" style={{ width: 200, display: 'block' }} />
          </motion.div>
          {[27, 140].map((x) => (
            <motion.img key={x} src="/art/wheel.png" alt="" style={{ position: 'absolute', left: x, top: 31, width: 17, height: 17, borderRadius: '50%' }} animate={{ rotate: 360 }} transition={{ duration: 0.6, repeat: Infinity, ease: 'linear' }} />
          ))}
        </motion.div>
        <svg width="100%" height="10" style={{ position: 'absolute', top: 82, left: 0 }} preserveAspectRatio="none" viewBox="0 0 390 10"><path d="M0 4 C80 2 160 6 240 3 S350 2 390 4" fill="none" stroke="#0E0E0E" strokeWidth="1.3" /></svg>
      </div>
      <p className="hand" style={{ margin: '4px 0 0', fontSize: 30, transform: 'rotate(-2deg)' }}>{msg}{'.'.repeat(dots)}</p>
      <div style={{ position: 'relative', width: 70, height: 34, marginTop: 10 }} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.span key={i} style={{ position: 'absolute', left: 6 + i * 12, top: 2, width: 2.5, height: 30, borderRadius: 2, background: 'var(--ink)', rotate: [-5, 3, -2, 6, -4][i], transformOrigin: 'bottom' }}
            initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.15 + i * 0.22, duration: 0.18 }} />
        ))}
        <motion.span style={{ position: 'absolute', left: -4, top: 15, width: 76, height: 2.5, borderRadius: 2, background: 'var(--marker)', rotate: -22, transformOrigin: 'left' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 1.3, duration: 0.2 }} />
      </div>
    </motion.div>
  );
}

export function Toast({ msg }: { msg: string | null }) {
  return (
    <AnimatePresence>
      {msg && (
        <motion.div key={msg} className="toast" role="status" initial={{ opacity: 0, y: -16, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: -2 }} exit={{ opacity: 0, y: -10 }}>
          {msg}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Nav({ dark }: { dark?: boolean }) {
  const { go, screen } = useNav();
  const items: [Screen, string][] = [['night', 'tonight'], ['dares', 'dares'], ['stash', 'stash'], ['debrief', 'debrief']];
  return <NavInner items={items} go={go} screen={screen} dark={dark} />;
}

function NavInner({ items, go, screen, dark }: { items: [Screen, string][]; go: (s: Screen) => void; screen: Screen; dark?: boolean }) {
  const sealed = useSealedCount();
  return (
    <nav className={'nav' + (dark ? ' dark' : '')} aria-label="Main">
      {items.map(([s, label]) => {
        const on = screen === s || (s === 'stash' && screen === 'blindbox');
        return (
          <button key={s} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} onClick={() => go(s)}>
            {on && (
              <motion.svg layoutId="navscribble" width={88} height={38} viewBox="0 0 74 38" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -44, marginTop: -19 }}>
                <path d="M8 21 C5 8 62 3 68 15 C73 28 26 35 11 28 C4 24 8 12 24 8" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" />
              </motion.svg>
            )}
            {label}
            {s === 'debrief' && sealed > 0 && <span className="badge" aria-label={sealed + ' photos waiting'}>{sealed}</span>}
          </button>
        );
      })}
    </nav>
  );
}

function useSealedCount() {
  const { s } = useStore();
  return s.photos.filter((p) => !p.revealed).length;
}
