import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, dareById, memberName, useStore } from '../store';
import { CATEGORIES, DARES, deal, type Category, type Dare } from '../data';
import { Nav, TopBar, useNav } from '../ui';
import { Dialog, useNow } from './Host';

function useSince(t: number | undefined) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  if (!t) return '';
  const s = Math.max(0, Math.floor((now - t) / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

const TAROT = [
  { n: 'XVII', name: 'THE STAR', glyph: 'M30 8 L34 24 L50 26 L37 35 L41 51 L30 41 L19 51 L23 35 L10 26 L26 24 Z' },
  { n: 'XVIII', name: 'THE MOON', glyph: 'M38 10 C20 12 14 34 26 46 C34 54 46 52 52 46 C36 48 26 30 38 10 Z' },
  { n: 'XIX', name: 'THE SUN', glyph: 'M30 18 a12 12 0 1 0 0.1 0 M30 4 V12 M30 48 V56 M4 30 H12 M48 30 H56 M12 12 L18 18 M42 42 L48 48 M48 12 L42 18 M12 48 L18 42' },
  { n: 'X', name: 'FORTUNE', glyph: 'M30 10 a20 20 0 1 0 0.1 0 M30 10 V50 M10 30 H50 M16 16 L44 44 M44 16 L16 44' },
  { n: 'VI', name: 'THE LOVERS', glyph: 'M30 50 C10 36 8 22 18 16 C24 12 30 18 30 22 C30 18 36 12 42 16 C52 22 50 36 30 50 Z' },
  { n: 'XXI', name: 'THE WORLD', glyph: 'M30 8 a22 22 0 1 0 0.1 0 M8 30 C18 22 42 22 52 30 M8 30 C18 38 42 38 52 30 M30 8 C22 18 22 42 30 52 M30 8 C38 18 38 42 30 52' },
];

export default function Dares() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const who = s.me.username;
  const [drawn, setDrawn] = useState<Dare | null>(null);
  const [tarot, setTarot] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [peek, setPeek] = useState<Category | null>(null);
  const live = s.night.status === 'live';
  const active = s.active ? dareById(s.active.dareId) : null;
  const since = useSince(s.active?.assignedAt);
  const activeWho = s.active?.who ?? who;
  const doubled = !!s.doubleNext[activeWho];
  const canSwap = !!s.active && !s.active.swapped && !s.swaps[s.active.who];

  const draw = (cat: Category) => {
    if (!live) { toast('start the night first'); return; }
    if (!s.myTurn) { toast(`it’s ${memberName(s, s.turn.current)}’s turn`); return; }
    const dare = deal(s.crew.seed, s.crew.drawn, cat);
    if (!dare) { toast('you’ve done every dare in this one!'); return; }
    buzz([15, 30, 15]);
    setDrawn(dare);
  };

  const accept = () => {
    if (!drawn) return;
    d({ t: 'draw', dareId: drawn.id });
    setDrawn(null);
    toast('your dare is live. snap the proof!');
  };

  return (
    <>
      <TopBar back="night" right={<motion.span key={activeWho + (s.scores[activeWho] || 0)} className="serif-i" initial={{ scale: 1.5, color: '#D11A22' }} animate={{ scale: 1, color: '#B3121B' }} style={{ fontSize: 18, paddingRight: 10 }}>{s.scores[activeWho] || 0} tonight</motion.span>} />
      <div style={{ position: 'relative', textAlign: 'center' }}>
        <h1 className="h1" style={{ fontSize: 60, transformOrigin: 'center' }}>{active ? 'THE DARE' : 'DO A DARE'}</h1>
        <p className="mono" style={{ margin: '2px 0 0' }}>{active ? 'no take-backs' : !live ? 'dares unlock when the night starts' : !s.turn.current ? 'who goes first?' : s.myTurn ? 'your turn · the dare stays secret' : `${memberName(s, s.turn.current)}’s turn`}</p>
      </div>

      <div className="scroll" style={{ paddingTop: 8 }}>
        <AnimatePresence mode="wait">
          {active ? (
            <motion.section key={active.id} aria-label="Your dare" initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1, rotate: -1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}
              style={{ position: 'relative', margin: '8px 18px 6px', padding: '16px 16px 14px', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '16px 20px 14px 22px' }}>
              <span className="tape" style={{ left: '50%', marginLeft: -29, top: -9, rotate: '3deg' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span className="mono" style={{ color: '#E8433F' }}>your dare · {CATEGORIES.find((c) => c.id === active.cat)?.name}</span>
                <span className="mono">{since}</span>
              </div>
              <p style={{ margin: '8px 0 4px', fontFamily: 'var(--anton)', fontSize: 27, lineHeight: 1.05 }}>{active.text}</p>
              <p className="serif-i" style={{ margin: 0, fontSize: 15, color: 'var(--soft)' }}>proof: {active.photo} · +{active.pts * (doubled ? 2 : 1)} pts{doubled ? ' (double down!)' : ''}</p>
              {s.active!.swapped && <p className="hand" style={{ margin: '6px 0 0', fontSize: 22, color: '#F2B8B0' }}>🔮 the cards have spoken. no skipping this one.</p>}
              <motion.button whileTap={{ scale: 0.95 }} onClick={() => go('camera')} style={{ width: '100%', marginTop: 12, minHeight: 52, border: 'none', borderRadius: 'var(--wob)', background: 'var(--cherry)', color: 'var(--paper)', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                Take the proof
                <svg width="26" height="22" viewBox="0 0 28 24" aria-hidden="true"><path d="M3 7 H8 L10 4 H18 L20 7 H25 V21 H3 Z M14 9 a5 5 0 1 0 0.1 0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
              </motion.button>
              {!s.active!.swapped && (
                <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                  <button onClick={() => (canSwap ? setTarot(true) : toast('you already used your swap tonight'))}
                    style={{ flex: 1.4, minHeight: 46, border: '1px solid rgba(247,232,211,.5)', borderRadius: 'var(--wob)', background: 'transparent', color: 'var(--paper)', fontFamily: 'var(--hand)', fontSize: 21, opacity: canSwap ? 1 : 0.45 }}>
                    🔮 tempt fate {canSwap ? '(1 swap)' : '(used)'}
                  </button>
                  <button onClick={() => setConfirmSkip(true)}
                    style={{ flex: 1, minHeight: 46, border: '1px solid rgba(247,232,211,.5)', borderRadius: 'var(--wob)', background: 'transparent', color: 'var(--paper)', fontFamily: 'var(--hand)', fontSize: 21 }}>
                    skip −{active.pts}
                  </button>
                </div>
              )}
            </motion.section>
          ) : (
            <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {live && !s.turn.current && <FirstPick />}
              {live && s.turn.current && !s.myTurn && <WaitTurn />}
              {live && s.myTurn && s.doubleNext[who] && <p className="hand" style={{ textAlign: 'center', margin: '6px 20px 0', fontSize: 22, color: 'var(--cherry)' }}>double down is on: this one scores 2×</p>}
              {!live && <p className="serif-i" style={{ textAlign: 'center', margin: '8px 20px 0', fontSize: 15, color: 'var(--muted)' }}>dares unlock once the night starts.</p>}
              {(!live || s.myTurn) && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, padding: '12px 18px 0' }}>
                {CATEGORIES.map((c, i) => (
                  <motion.button key={c.id} onClick={() => draw(c.id)} whileTap={{ scale: 0.94 }}
                    initial={{ y: 30, opacity: 0, rotate: 0 }} animate={{ y: 0, opacity: live ? 1 : 0.5, rotate: [-2, 1.5, -1, 2, -1.5][i] }} transition={{ delay: i * 0.06, type: 'spring', stiffness: 260, damping: 18 }}
                    aria-label={`Draw a ${c.name} dare`}
                    style={{ position: 'relative', gridColumn: i === 4 ? '1 / -1' : undefined, minHeight: i === 4 ? 104 : 150, padding: '12px 10px', border: '2px solid var(--ink)', borderRadius: 14, background: i === 4 ? 'var(--cherry)' : 'var(--ink)', color: 'var(--paper)', textAlign: 'left', overflow: 'hidden', boxShadow: '3px 4px 0 rgba(14,14,14,.18)' }}>
                    <span aria-hidden="true" style={{ position: 'absolute', inset: 6, border: '1px solid rgba(247,232,211,.4)', borderRadius: 9 }} />
                    <span aria-hidden="true" style={{ position: 'absolute', right: 12, top: 6, fontSize: 30, color: i === 4 ? 'var(--paper)' : '#E8433F' }}>{c.suit}</span>
                    <span aria-hidden="true" style={{ position: 'absolute', right: -10, bottom: -26, fontSize: 110, lineHeight: 1, opacity: 0.08 }}>{c.suit}</span>
                    <span style={{ position: 'absolute', left: 14, bottom: 14, right: 14 }}>
                      <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 22, lineHeight: 1 }}>{c.name.toUpperCase()}</span>
                      <span className="serif-i" style={{ display: 'block', fontSize: 14, lineHeight: 1.2, marginTop: 3, color: 'var(--soft)' }}>{c.line}</span>
                    </span>
                  </motion.button>
                ))}
              </div>}
              <p className="hand" style={{ textAlign: 'center', margin: '10px 20px 0', fontSize: 20, color: 'var(--muted)' }}>skip a dare and you lose what it’s worth. one tarot swap each per night.</p>
            </motion.div>
          )}
        </AnimatePresence>

        <Unlocked onPeek={setPeek} />
        <p style={{ padding: '6px 22px 24px', margin: 0, fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 14, color: 'var(--muted)' }}>house rules: nobody gets touched without a yes, nobody drives, drinking is never the dare.</p>
      </div>
      <Nav />

      <AnimatePresence>
        {drawn && <DrawReveal key="draw" dare={drawn} onGo={accept} />}
        <YourTurn key="yourturn" />
        {tarot && s.active && <Tarot key="tarot" onDone={() => setTarot(false)} />}
        {confirmSkip && active && (
          <Dialog key="skip" label="Skip this dare" onClose={() => setConfirmSkip(false)}>
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 34 }}>BAIL ON IT?</h2>
              <p className="serif-i" style={{ fontSize: 17, margin: '6px 0 14px' }}>skipping costs you <b>{active.pts} pts</b>, what the dare was worth.</p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="pill" style={{ flex: 1 }} onClick={() => setConfirmSkip(false)}>I’LL DO IT</button>
                <button className="pill red" style={{ flex: 1 }} onClick={() => { d({ t: 'skip' }); setConfirmSkip(false); buzz([40, 30, 40]); toast(`−${active.pts} pts. ouch.`); }}>SKIP −{active.pts}</button>
              </div>
            </div>
          </Dialog>
        )}
        {peek && (
          <Dialog key="peek" label="Unlocked dares" onClose={() => setPeek(null)}>
            <p className="mono" style={{ margin: 0, color: 'var(--cherry)' }}>{CATEGORIES.find((c) => c.id === peek)!.suit} {CATEGORIES.find((c) => c.id === peek)!.name} · unlocked</p>
            <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
              {DARES.filter((x) => x.cat === peek && s.unlocked.includes(x.id)).map((x) => (
                <li key={x.id} style={{ display: 'flex', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--ink)' }}>
                  <span style={{ flex: 1, fontSize: 15, lineHeight: 1.25 }}>{x.text}</span>
                  <span className="mono" style={{ flex: 'none', color: 'var(--cherry)' }}>{x.pts}</span>
                </li>
              ))}
            </ul>
            <button className="pill" style={{ width: '100%', marginTop: 12 }} onClick={() => setPeek(null)}>CLOSE</button>
          </Dialog>
        )}
      </AnimatePresence>
    </>
  );
}

/** The face-down card flips over to show the dare. */
function DrawReveal({ dare, onGo }: { dare: Dare; onGo: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const cat = CATEGORIES.find((c) => c.id === dare.cat)!;
  useEffect(() => {
    const t = setTimeout(() => { setFlipped(true); buzz(25); }, 900);
    return () => clearTimeout(t);
  }, []);
  return (
    <motion.div className="screen" style={{ background: 'rgba(14,14,14,.82)', zIndex: 60, alignItems: 'center', justifyContent: 'center', padding: 24, perspective: 900 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div initial={{ y: 200, scale: 0.6, rotate: -12 }} animate={{ y: 0, scale: 1, rotate: flipped ? -1.5 : [-6, 6, -4, 3, 0], rotateY: flipped ? 180 : 0 }}
        transition={{ y: { type: 'spring', stiffness: 160, damping: 16 }, rotateY: { duration: 0.6 }, rotate: { duration: 0.8 } }}
        style={{ position: 'relative', width: 270, height: 380, transformStyle: 'preserve-3d' }}>
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: 18, background: 'var(--cherry)', border: '3px solid var(--paper)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 20px 40px rgba(0,0,0,.4)' }}>
          <div style={{ position: 'absolute', inset: 12, border: '1.5px solid rgba(247,232,211,.6)', borderRadius: 12, background: 'repeating-linear-gradient(45deg, rgba(247,232,211,.08) 0 8px, transparent 8px 16px)' }} />
          <span style={{ fontSize: 90, color: 'var(--paper)' }}>{cat.suit}</span>
        </div>
        <div style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 18, background: 'var(--paper)', border: '3px solid var(--ink)', padding: '20px 18px', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 40px rgba(0,0,0,.4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span className="mono" style={{ color: 'var(--cherry)' }}>{cat.suit} {cat.name}</span>
            <span style={{ fontFamily: 'var(--anton)', fontSize: 22, color: 'var(--cherry)' }}>{dare.pts}</span>
          </div>
          <p className="hand" style={{ margin: '14px 0 0', fontSize: 24, lineHeight: 1, color: 'var(--muted)' }}>your dare:</p>
          <p style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontSize: 30, lineHeight: 1.05, flex: 1 }}>{dare.text}</p>
          <p className="serif-i" style={{ margin: '0 0 12px', fontSize: 15 }}>proof: {dare.photo}</p>
          <button className="cta red" style={{ width: '100%', justifyContent: 'center' }} onClick={onGo} disabled={!flipped}>LET’S GO</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** One swap per person per night: pick a tarot card out of six. Whatever it says, you do. */
function Tarot({ onDone }: { onDone: () => void }) {
  const { s, d } = useStore();
  const [pick, setPick] = useState<number | null>(null);
  const [fate, setFate] = useState<Dare | null>(null);

  const choose = (i: number) => {
    if (pick != null) return;
    const next = deal(s.crew.seed, [...s.crew.drawn, s.active!.dareId]);
    if (!next) { onDone(); return; }
    setPick(i);
    setFate(next);
    buzz([20, 60, 20, 60, 40]);
  };

  return (
    <motion.div className="screen" style={{ background: 'radial-gradient(circle at 50% 30%, #2A0B12 0%, #0E0708 70%)', zIndex: 60, color: 'var(--paper)', alignItems: 'center', padding: '40px 16px 24px', perspective: 1000 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <p className="mono" style={{ margin: 0, color: '#E8433F' }}>your one swap</p>
      <h2 style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 40, lineHeight: 1 }}>DECIDE YOUR FATE</h2>
      <p className="serif-i" style={{ margin: '6px 0 0', fontSize: 16, color: 'var(--soft)', textAlign: 'center' }}>pick a card. whatever it says, you have to do. no skipping.</p>
      <div style={{ position: 'relative', flex: 1, width: '100%', maxWidth: 360 }}>
        {TAROT.map((t, i) => {
          const chosen = pick === i;
          const gone = pick != null && !chosen;
          const col = i % 3, row = Math.floor(i / 3);
          const home = { left: `${5 + col * 33}%`, top: `${6 + row * 47}%` };
          return (
            <motion.button key={t.n} onClick={() => choose(i)} disabled={pick != null} aria-label={`Tarot card ${i + 1}`}
              initial={{ ...home, y: 300, opacity: 0 }}
              animate={chosen ? { left: '35%', top: '24%', y: 0, scale: 1.75, rotate: 0, rotateY: 180, opacity: 1, zIndex: 5 }
                : gone ? { ...home, opacity: 0, scale: 0.7, y: 60 }
                : { ...home, y: 0, opacity: 1, rotate: [-6, 0, 6][col] + (row ? 3 : -3), rotateY: 0 }}
              transition={chosen ? { duration: 0.9, ease: 'easeInOut' } : { delay: pick == null ? i * 0.08 : 0, type: 'spring', stiffness: 160, damping: 16 }}
              whileHover={pick == null ? { scale: 1.06, y: -6 } : undefined}
              style={{ position: 'absolute', width: '30%', aspectRatio: '0.6', padding: 0, border: 'none', background: 'none', transformStyle: 'preserve-3d', transformOrigin: 'center' }}>
              <span style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', borderRadius: 10, border: '2px solid #D8B46A', background: '#1A0E10', boxShadow: '0 10px 24px rgba(0,0,0,.5)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', padding: '8px 4px' }}>
                <span style={{ position: 'absolute', inset: 4, border: '1px solid rgba(216,180,106,.5)', borderRadius: 7 }} />
                <span style={{ fontFamily: 'var(--serif)', fontSize: 13, color: '#D8B46A' }}>{t.n}</span>
                <svg width="56%" viewBox="0 0 60 60" aria-hidden="true"><path d={t.glyph} fill="none" stroke="#D8B46A" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" /></svg>
                <span style={{ fontFamily: 'var(--mono)', fontSize: 7, letterSpacing: '.14em', color: '#D8B46A' }}>{t.name}</span>
              </span>
              <span style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', borderRadius: 10, border: '2px solid #D8B46A', background: 'var(--paper)', color: 'var(--ink)', padding: '8px 7px', display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                {chosen && fate && (
                  <>
                    <span style={{ fontFamily: 'var(--mono)', fontSize: 5.5, letterSpacing: '.1em', color: 'var(--cherry)' }}>{t.name} · {fate.pts} PTS</span>
                    <span style={{ marginTop: 4, fontFamily: 'var(--anton)', fontSize: 10.5, lineHeight: 1.05, flex: 1 }}>{fate.text}</span>
                    <span style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 6.5, lineHeight: 1.1 }}>proof: {fate.photo}</span>
                  </>
                )}
              </span>
            </motion.button>
          );
        })}
      </div>
      <AnimatePresence>
        {fate && (
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1.1 }} style={{ width: '100%', maxWidth: 360 }}>
            <button className="cta red" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { d({ t: 'draw', dareId: fate.id, swapped: true }); buzz([30, 60, 90]); onDone(); }}>MY FATE IS SEALED</button>
          </motion.div>
        )}
      </AnimatePresence>
      {pick == null && <button className="hand" onClick={onDone} style={{ border: 'none', background: 'none', color: 'var(--soft)', fontSize: 22, minHeight: 40 }}>never mind, keep my dare</button>}
    </motion.div>
  );
}

/** Dares you've completed, unlocked by category. */
function Unlocked({ onPeek }: { onPeek: (c: Category) => void }) {
  const { s } = useStore();
  const total = DARES.length;
  return (
    <section aria-label="Unlocked dares" style={{ margin: '22px 18px 0', borderTop: '1px solid var(--ink)', paddingTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 26 }}>UNLOCKED</h2>
        <span className="mono">{s.unlocked.length} / {total}</span>
      </div>
      <div style={{ height: 8, marginTop: 6, border: '1.5px solid var(--ink)', borderRadius: 8, overflow: 'hidden' }}>
        <motion.div style={{ height: '100%', background: 'var(--cherry)' }} initial={{ width: 0 }} animate={{ width: `${(s.unlocked.length / total) * 100}%` }} transition={{ duration: 0.8 }} />
      </div>
      <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0 }}>
        {CATEGORIES.map((c) => {
          const all = DARES.filter((x) => x.cat === c.id);
          const got = all.filter((x) => s.unlocked.includes(x.id));
          return (
            <li key={c.id}>
              <button onClick={() => (got.length ? onPeek(c.id) : undefined)} disabled={!got.length}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 10, minHeight: 48, padding: 0, border: 'none', borderBottom: '1px solid var(--ink)', background: 'none', textAlign: 'left', opacity: got.length ? 1 : 0.6 }}>
                <span style={{ width: 24, fontSize: 20, color: 'var(--cherry)' }}>{c.suit}</span>
                <span style={{ flex: 1, fontFamily: 'var(--serif)', fontSize: 19 }}>{c.name}</span>
                <span className="mono" style={{ width: 44, textAlign: 'right' }}>{got.length}/{all.length}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** No one's gone yet: roll for it, volunteer, or vote. */
function FirstPick() {
  const { s, d } = useStore();
  const [how, setHow] = useState<'pick' | 'vote'>('pick');
  const members = s.crew.members.filter((m) => m.status === 'joined');
  const mine = s.turn.myFirstVote;
  const left = members.filter((m) => !s.turn.firstVoted.includes(m.id)).map((m) => (m.isMe ? 'you' : m.name));
  return (
    <motion.section aria-label="Who goes first" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
      style={{ position: 'relative', margin: '12px 18px 0', padding: '18px 14px 16px', border: '2px dashed var(--ink)', borderRadius: '22px 28px 20px 30px', textAlign: 'center' }}>
      <span className="tape" style={{ left: 26, top: -9, rotate: '-6deg' }} />
      <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 30 }}>WHO GOES FIRST?</h2>
      <p className="serif-i" style={{ margin: '2px 0 12px', fontSize: 15 }}>after that it goes round in name order.</p>
      {how === 'pick' ? (
        <div style={{ display: 'grid', gap: 8 }}>
          <motion.button className="cta red" whileTap={{ scale: 0.95 }} onClick={() => { d({ t: 'volunteer' }); buzz([20, 40, 20]); }} style={{ justifyContent: 'center', width: '100%', whiteSpace: 'nowrap', fontSize: 19, padding: '0 12px' }}>
            🙋 I VOLUNTEER AS TRIBUTE
          </motion.button>
          <div style={{ display: 'flex', gap: 8 }}>
            {s.isHost && <button className="pill" style={{ flex: 1 }} onClick={() => { d({ t: 'firstRandom' }); buzz([10, 30, 10, 30, 10]); }}>🎲 RANDOM PICK</button>}
            <button className="pill" style={{ flex: 1 }} onClick={() => setHow('vote')}>🗳 VOTE ON IT</button>
          </div>
          {!s.isHost && <p className="hand" style={{ margin: '2px 0 0', fontSize: 19, color: 'var(--muted)' }}>{memberName(s, s.crew.hostId)} can roll the dice instead</p>}
          {s.turn.firstVoted.length > 0 && <p className="mono" style={{ margin: 0 }}>{s.turn.firstVoted.length} vote{s.turn.firstVoted.length > 1 ? 's' : ''} in already</p>}
        </div>
      ) : (
        <div>
          {!mine ? (
            <>
              <p className="hand" style={{ margin: '0 0 8px', fontSize: 26, color: 'var(--cherry)' }}>who should go first? →</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                {members.map((m) => (
                  <motion.button key={m.id} whileTap={{ scale: 0.9 }} onClick={() => { d({ t: 'firstVote', for: m.id }); buzz(15); }}
                    style={{ minHeight: 40, padding: '0 14px', borderRadius: 999, border: '1.5px solid var(--ink)', background: 'var(--paper2)', fontFamily: 'var(--hand)', fontSize: 24 }}>
                    {m.isMe ? 'me' : m.name}
                  </motion.button>
                ))}
              </div>
            </>
          ) : <p className="hand" style={{ margin: 0, fontSize: 26, color: 'var(--cherry)' }}>you voted {memberName(s, mine)} ✓</p>}
          <p className="serif-i" style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--muted)' }}>{left.length ? `waiting on ${left.join(', ')}` : 'counting…'} · a tie gets settled at random</p>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, justifyContent: 'center' }}>
            {!mine && <button className="hand" onClick={() => setHow('pick')} style={{ border: 'none', background: 'none', fontSize: 20, color: 'var(--muted)', minHeight: 34 }}>← back</button>}
            {s.isHost && s.turn.firstVoted.length > 0 && left.length > 0 && <button className="pill" onClick={() => d({ t: 'countFirst' })}>COUNT WHAT WE’VE GOT</button>}
          </div>
        </div>
      )}
    </motion.section>
  );
}

/** Someone else is up: show whose go it is and who's next. */
function WaitTurn() {
  const { s, d } = useStore();
  const cur = s.turn.current!;
  const onIt = s.onDare.includes(cur);
  const order = s.turn.order;
  const i = order.indexOf(cur);
  const next = order.length > 1 ? order[(i + 1) % order.length] : null;
  return (
    <motion.section aria-label="Whose turn" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} key={cur}
      style={{ position: 'relative', margin: '12px 18px 0', padding: '20px 14px 16px', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '16px 20px 14px 22px', textAlign: 'center' }}>
      <span className="tape" style={{ left: '50%', marginLeft: -29, top: -9, rotate: '2deg' }} />
      <p className="mono" style={{ margin: 0, color: '#E8433F' }}>{s.turn.round === 1 && s.turn.how === 'volunteer' ? 'they volunteered' : 'their turn'}</p>
      <motion.p className="hand" style={{ margin: '4px 0 0', fontSize: 52, lineHeight: 1 }} animate={{ rotate: [-2, 2, -2] }} transition={{ duration: 2, repeat: Infinity }}>{memberName(s, cur)}</motion.p>
      <p className="serif-i" style={{ margin: '6px 0 0', fontSize: 17, color: 'var(--soft)' }}>
        {onIt ? 'is on a secret dare right now 🤫' : 'is picking a category…'}
      </p>
      {next && <p className="mono" style={{ margin: '12px 0 0', color: 'var(--soft)' }}>up next: {memberName(s, next)}</p>}
      <div style={{ display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap', marginTop: 10 }}>
        {order.map((u) => (
          <span key={u} className="mono" style={{ padding: '3px 8px', borderRadius: 999, fontSize: 9, border: '1px solid rgba(247,232,211,.4)', background: u === cur ? 'var(--cherry)' : 'transparent' }}>{memberName(s, u)}</span>
        ))}
      </div>
      {s.isHost && !onIt && <button className="hand" onClick={() => d({ t: 'passTurn' })} style={{ marginTop: 10, border: 'none', background: 'none', color: 'var(--soft)', fontSize: 20, minHeight: 34 }}>they wandered off? skip their turn →</button>}
    </motion.section>
  );
}

/** When the turn lands on this phone: a big hand-off moment. */
function YourTurn() {
  const { s } = useStore();
  const now = useNow(400);
  const show = s.myTurn && !s.active && s.turn.at != null && now - s.turn.at < 2600;
  useEffect(() => { if (s.myTurn && s.turn.at) buzz([40, 60, 40, 60, 120]); }, [s.myTurn, s.turn.at]);
  const how = s.turn.round === 1 && s.turn.how ? { random: 'the dice picked you', volunteer: 'you volunteered. brave.', vote: 'the crew voted for you' }[s.turn.how] : 'it’s come round to you';
  return (
    <AnimatePresence>
      {show && (
        <motion.div className="screen" style={{ background: 'var(--cherry)', color: 'var(--paper)', zIndex: 65, alignItems: 'center', justifyContent: 'center', textAlign: 'center', pointerEvents: 'none' }}
          initial={{ clipPath: 'circle(0% at 50% 50%)' }} animate={{ clipPath: 'circle(150% at 50% 50%)' }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>
          <motion.p initial={{ scale: 3, rotate: -20 }} animate={{ scale: 1, rotate: -4 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.2 }}
            style={{ margin: 0, fontFamily: 'var(--anton)', fontSize: 76, lineHeight: 0.9 }}>YOUR<br />TURN</motion.p>
          <p className="hand" style={{ margin: '12px 0 0', fontSize: 30 }}>{how}</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
