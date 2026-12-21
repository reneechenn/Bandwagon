import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, dareById, fmtTime, memberName, prizeText, rankOf, rankScore, useStore } from '../store';
import { MAX_WOBBLE, MOODS } from '../data';
import { Arrow, Nav, Placeholder, TopBar, useNav, type Mood } from '../ui';
import { BarSearch, LiveMap, directionsUrl } from '../places';
import { Dialog } from './Host';

const STAGE_W = 390;
const WAGON = { left: 96, top: 162, w: 290, h: 71 };
const RIM = WAGON.top + 34;

function Scenery({ moving }: { moving: boolean }) {
  const strip = (
    <svg width="390" height="200" viewBox="0 0 390 200" aria-hidden="true">
      <g fill="none" stroke="#B3121B" strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
        <path d="M40 40 l3 7 l7 1 l-5 5 l1 7 l-6 -3 l-6 3 l1 -7 l-5 -5 l7 -1z" />
        <path d="M300 30 a16 16 0 1 0 14 24 a12 12 0 1 1 -14 -24z" />
        <path d="M180 60 l2 5 l5 1 l-4 3 l1 5 l-4 -2 l-4 2 l1 -5 l-4 -3 l5 -1z" />
        <path d="M120 200 V120 M120 120 q14 -6 22 4 M138 122 l6 10 M130 132 h16" />
        <path d="M250 150 h60 v-26 h-60z M258 140 q6 -10 12 0 q6 10 12 0 q6 -10 12 0" />
      </g>
      <text x="262" y="118" fontFamily="Nanum Pen Script" fontSize="18" fill="#B3121B" opacity="0.6">open late</text>
    </svg>
  );
  return (
    <>
      <motion.div style={{ position: 'absolute', left: 0, top: 0, width: 780, display: 'flex' }} animate={moving ? { x: [0, -390] } : { x: 0 }} transition={moving ? { duration: 9, repeat: Infinity, ease: 'linear' } : { duration: 0.6 }}>
        {strip}{strip}
      </motion.div>
      <svg width="390" height="40" viewBox="0 0 390 40" aria-hidden="true" style={{ position: 'absolute', left: 0, top: 222 }}>
        <path d="M0 12 C60 9 120 14 200 11 S330 9 390 12" fill="none" stroke="#0E0E0E" strokeWidth="1.4" />
        <path d="M0 15 C80 13 160 17 240 14 S350 13 390 15" fill="none" stroke="#0E0E0E" strokeWidth="0.6" opacity="0.5" />
      </svg>
      <motion.div aria-hidden="true" style={{ position: 'absolute', left: 0, top: 250, width: 780, height: 4, background: 'repeating-linear-gradient(90deg, #0E0E0E 0 22px, transparent 22px 52px)', opacity: 0.55 }}
        animate={moving ? { x: [0, -52] } : { x: 0 }} transition={moving ? { duration: 0.6, repeat: Infinity, ease: 'linear' } : {}} />
    </>
  );
}

export default function Night() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const members = s.crew.members.filter((m) => m.status === 'joined');
  const me = members.find((m) => m.isMe) ?? { id: s.me.username, name: s.me.name, isMe: true } as (typeof members)[number];
  const wob = (id: string) => s.night.wobble[id] || 0;
  const isOff = (id: string) => wob(id) >= MAX_WOBBLE;
  const myW = wob(me.id);
  const meOff = isOff(me.id);
  const live = s.night.status === 'live';
  const N = members.length;
  const slotW = 224 / N;
  const h = Math.round(Math.min(150, slotW * 2.3));
  const w = h * 0.5;
  const sealed = s.photos.filter((p) => !p.revealed).length;
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [route, setRoute] = useState(false);

  // remember who fell during this visit so only they play the tumble
  const seen = useRef<Set<string>>(new Set(members.filter((m) => isOff(m.id)).map((m) => m.id)));
  const justFell = members.filter((m) => isOff(m.id) && !seen.current.has(m.id)).map((m) => m.id);
  useEffect(() => {
    justFell.forEach((id) => seen.current.add(id));
    members.filter((m) => !isOff(m.id)).forEach((m) => seen.current.delete(m.id));
  });

  const anyFallingNow = justFell.length > 0;
  // fallen riders tumble off the back of the wagon into a pile on the road
  const fallenIds = members.filter((m) => isOff(m.id)).map((m) => m.id);
  const pileSpot = (id: string, i: number) => {
    const k = fallenIds.indexOf(id);
    const sc = 0.55;
    const cx = 110 + (i + 0.5) * slotW;
    // the body pivots on its feet, so after tipping over its centre sits h/2 to the left of them
    const feetY = RIM + 14;
    return { x: 64 + k * 26 + (h * sc) / 2 - cx, y: 242 - (w * sc) / 2 - feetY, s: sc };
  };
  const moodFor = (id: string): Mood => {
    if (isOff(id)) return justFell.includes(id) ? 'fall' : 'down';
    if (anyFallingNow || members.some((m) => isOff(m.id) && m.id !== id && justFell.includes(m.id))) return 'happy';
    return wob(id) >= 3 ? 'wobble' : 'idle';
  };

  const drink = (id: string) => {
    const before = wob(id);
    d({ t: 'drink', id });
    if (before + 1 >= MAX_WOBBLE && before < MAX_WOBBLE) {
      buzz([30, 60, 90]);
      const name = members.find((m) => m.id === id)?.name ?? '';
      toast(id === me.id ? 'you fell off the wagon!' : name + ' fell off!');
    } else buzz(15);
  };
  const water = (id: string) => {
    const wasOff = isOff(id);
    d({ t: 'water', id });
    buzz(8);
    if (wasOff) toast('back on the wagon ♡');
  };

  const title = meOff ? 'FELL OFF!' : myW >= 3 ? 'THE WOBBLE.' : 'ALL ABOARD.';
  const stopName = s.crawl.stops[s.crawl.current] ?? '';
  const lastStop = s.crawl.current >= s.crawl.stops.length - 1;

  if (s.night.status === 'planning') {
    return (
      <>
        <TopBar back="crawl" />
        <div className="scroll" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 30, textAlign: 'center', gap: 14 }}>
          <img src="/art/wagon.png" alt="" style={{ width: 240 }} />
          <h1 className="h1" style={{ fontSize: 44 }}>THE WAGON’S PARKED</h1>
          <p className="serif-i" style={{ margin: 0, fontSize: 18 }}>pick your stops and start the night.</p>
          <button className="cta red" onClick={() => go('crawl')}><span>PLAN THE CRAWL</span><Arrow /></button>
        </div>
        <Nav />
      </>
    );
  }

  return (
    <>
      <TopBar back="crawl" right={live && s.isHost ? (
        <button className="iconbtn hand" style={{ width: 'auto', padding: '0 8px', fontSize: 22 }} onClick={() => { if (!lastStop) { d({ t: 'nextStop' }); buzz(20); toast('onto ' + s.crawl.stops[s.crawl.current + 1].toLowerCase() + '!'); } else setConfirmEnd(true); }}>
          {lastStop ? 'end night' : 'next →'}
        </button>
      ) : undefined} />
      <div className="scroll">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', padding: '0 20px' }}>
          <div style={{ minWidth: 0 }}>
            <p className="mono" style={{ margin: 0 }}>stop {String(s.crawl.current + 1).padStart(2, '0')} / {String(s.crawl.stops.length).padStart(2, '0')} · {s.crew.name}</p>
            <AnimatePresence mode="wait">
              <motion.h1 key={stopName || 'x'} className="h1" style={{ fontSize: stopName.length > 14 ? 28 : stopName.length > 9 ? 36 : 44, marginTop: 2, maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>{stopName}</motion.h1>
            </AnimatePresence>
          </div>
          <p className="hand" style={{ margin: '0 0 4px', fontSize: 24, rotate: '-4deg' }}>since {fmtTime(s.night.startedAt)}</p>
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '6px 20px 0' }}>
          <button className="pill" onClick={() => setRoute(true)} style={{ minHeight: 34, padding: '0 12px', fontSize: 12 }}>🗺 ROUTE · + ADD A BAR</button>
          {stopName && <a className="pill" href={directionsUrl(stopName, s.crawl.places[stopName])} target="_blank" rel="noreferrer" style={{ minHeight: 34, padding: '0 12px', fontSize: 12, display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'var(--ink)' }}>DIRECTIONS ➚</a>}
        </div>

        {/* the stage */}
        <div style={{ position: 'relative', height: 262, marginTop: 6, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', left: '50%', top: 0, width: STAGE_W, height: 262, marginLeft: -STAGE_W / 2 }}>
            <Scenery moving={live && !meOff} />
            <motion.div style={{ position: 'absolute', inset: 0 }} animate={live && !meOff ? { y: [0, -2.5, 0] } : { y: 0 }} transition={{ duration: 0.42, repeat: Infinity }}>
              {members.map((m, i) => !isOff(m.id) && (
                <motion.div key={m.id} style={{ position: 'absolute', left: 110 + (i + 0.5) * slotW - w / 2, top: RIM + 14 - h }}
                  initial={seen.current.has(m.id) ? false : { y: 0 }} animate={{ y: 0 }}>
                  <Placeholder name={m.name} h={h} idx={i} mood={moodFor(m.id)} pet={m.pet} petSide="left" look={m.look} />
                </motion.div>
              ))}
              <img src="/art/wagon.png" alt="" style={{ position: 'absolute', left: WAGON.left, top: WAGON.top, width: WAGON.w, height: WAGON.h, pointerEvents: 'none' }} />
              {[123, 285].map((x) => (
                <motion.img key={x} src="/art/wheel.png" alt="" style={{ position: 'absolute', left: x, top: 207, width: 24, height: 24, borderRadius: '50%', pointerEvents: 'none' }}
                  animate={live && !meOff ? { rotate: 360 } : {}} transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }} />
              ))}
            </motion.div>
            {members.map((m, i) => isOff(m.id) && (
              <div key={m.id + '-off'} style={{ position: 'absolute', left: 110 + (i + 0.5) * slotW - w / 2, top: RIM + 14 - h, zIndex: 5 }}>
                <Placeholder name={m.name} h={h} idx={i} mood={moodFor(m.id)} fall={pileSpot(m.id, i)} look={m.look} />
              </div>
            ))}
            {myW === 0 && !s.done.length && (
              <>
                <p className="hand" aria-hidden="true" style={{ position: 'absolute', left: 14, top: 70, margin: 0, fontSize: 24, lineHeight: 0.9, rotate: '-8deg' }}>that’s<br />you!</p>
                <svg width="60" height="36" viewBox="0 0 60 36" aria-hidden="true" style={{ position: 'absolute', left: 50, top: 96 }}><path d="M4 6 C20 4 38 12 52 26 M44 26 L53 27 L50 18" fill="none" stroke="#B3121B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </>
            )}
            <AnimatePresence mode="wait">
              <motion.p key={title} style={{ position: 'absolute', right: 16, top: 6, margin: 0, fontFamily: 'var(--anton)', fontSize: 28, lineHeight: 1, background: 'var(--paper)', padding: '2px 6px' }}
                initial={{ opacity: 0, y: 6, rotate: -6 }} animate={{ opacity: 1, y: 0, rotate: -1.5 }} exit={{ opacity: 0 }}>{title}</motion.p>
            </AnimatePresence>
          </div>
        </div>

        {s.prize.locked && (
          <motion.button onClick={() => go('host')} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, width: 'calc(100% - 40px)', margin: '2px 20px 6px', padding: '6px 12px', border: '1.5px dashed var(--ink)', borderRadius: 999, background: 'transparent', textAlign: 'left' }}>
            <span className="mono" style={{ flex: 'none', color: 'var(--cherry)' }}>♛ playing for</span>
            <span className="serif-i" style={{ flex: 1, minWidth: 0, fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.prize.mode === 'wish' ? 'whatever the winner wrote 🔒' : s.prize.mode === 'wheel' ? 'a sealed wish 🔒' : prizeText(s, null)}</span>
          </motion.button>
        )}
        {s.active && (
          <motion.button initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={() => go('dares')}
            style={{ display: 'flex', alignItems: 'center', gap: 10, width: 'calc(100% - 40px)', margin: '4px 20px 0', padding: '10px 14px', border: '1.8px solid var(--cherry)', borderRadius: 'var(--wob)', background: 'rgba(179,18,27,.06)', textAlign: 'left' }}>
            <span className="mono" style={{ color: 'var(--cherry)' }}>your secret dare</span>
            <span style={{ flex: 1, fontSize: 14, lineHeight: 1.2 }}>{dareById(s.active.dareId).text}</span>
            <span className="hand" style={{ fontSize: 22 }}>snap it →</span>
          </motion.button>
        )}

        <div style={{ margin: '8px 20px 0', borderTop: '1px solid var(--ink)', paddingTop: 10, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <p className="mono" style={{ margin: 0 }}>your wobble · {s.scores[me.id] || 0} pts tonight</p>
            <AnimatePresence mode="wait"><motion.p key={myW} style={{ margin: 0, fontFamily: 'var(--hand)', fontSize: 24, lineHeight: 1.1 }} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }}>{MOODS[Math.min(myW, 6)]}</motion.p></AnimatePresence>
          </div>
          <Tally w={myW} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr 1fr', gap: 8, margin: '12px 20px 0' }}>
          <button className="pill" disabled={!live} onClick={() => drink(me.id)}>+ DRINK</button>
          <button className="pill red" style={{ rotate: '-1deg',}} onClick={() => go('dares')}>{s.active ? 'MY DARE' : s.myTurn ? 'YOUR TURN!' : !s.turn.current ? 'WHO’S FIRST?' : 'DARES'}</button>
          <button className="pill" disabled={!live} onClick={() => water(me.id)}>WATER</button>
        </div>
        <p style={{ margin: '6px 20px 0', fontFamily: 'var(--hand)', fontSize: 19, color: 'var(--muted)', textAlign: 'center' }}>{s.turn.current && !s.myTurn ? `${memberName(s, s.turn.current)}’s turn to dare. ` : ''}drinks never earn points. dares do.</p>

        <ul style={{ listStyle: 'none', margin: '8px 20px 0', padding: 0, borderTop: '1px solid var(--ink)' }}>
          {members.map((m) => (
            <li key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, borderBottom: '1px solid var(--ink)' }}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', border: '1.5px dashed var(--ink)', background: 'var(--paper2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--hand)', fontSize: 24, color: 'var(--cherry)', flex: 'none' }}>{m.name[0]?.toUpperCase()}</span>
              <span className="hand" style={{ fontSize: 26, lineHeight: 1, width: 70, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.isMe ? 'you' : m.name}</span>
              <span className="mono" style={{ flex: 1, fontSize: 9, letterSpacing: '.08em' }}><span style={{ display: 'block', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 14, letterSpacing: 0, textTransform: 'none' }}>{rankOf(rankScore(m)).rank.name} · {s.scores[m.id] || 0} pts{s.crew.hostId === m.id ? ' · ♛' : ''}{s.turn.current === m.id ? (m.isMe ? ' · your turn' : ' · their turn') : ''}</span>
                {isOff(m.id) ? 'fell off ' + fmtTime(s.night.fellAt[m.id]) : wob(m.id) >= 3 ? 'wobbling' : 'on the wagon'}</span>
              {!m.isMe && live && (
                <>
                  <button className="iconbtn" aria-label={'Log a drink for ' + m.name} onClick={() => drink(m.id)} style={{ width: 36, fontFamily: 'var(--anton)', fontSize: 16 }}>+🍸</button>
                  <button className="iconbtn" aria-label={'Give ' + m.name + ' water'} onClick={() => water(m.id)} style={{ width: 36, fontSize: 16 }}>💧</button>
                </>
              )}
            </li>
          ))}
        </ul>

        <div style={{ margin: '16px 20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span className="serif-i" style={{ fontSize: 15 }}>{sealed ? `${sealed} photo${sealed > 1 ? 's' : ''} sealed for the debrief 🔒` : 'no proof photos yet'}</span>
          {live && s.isHost && <button className="pill" onClick={() => setConfirmEnd(true)}>END NIGHT</button>}
        </div>
      </div>
      <Nav />

      <AnimatePresence>
        {route && (
          <Dialog key="route" label="Tonight's route" onClose={() => setRoute(false)}>
            <p className="mono" style={{ margin: '0 0 8px' }}>tonight’s route · stop {s.crawl.current + 1} of {s.crawl.stops.length}</p>
            <div style={{ height: 200, overflow: 'hidden', borderRadius: 8, border: '1.5px solid var(--ink)' }}>
              <LiveMap stops={s.crawl.stops} places={s.crawl.places} current={s.crawl.current} height={200} />
            </div>
            <p className="mono" style={{ margin: '14px 0 2px' }}>going somewhere new? add a bar</p>
            <BarSearch dark={false} taken={s.crawl.stops} onPick={(name, place) => { d({ t: 'addStop', name, place }); toast(name.toLowerCase() + ' added to the route'); }} />
            <button className="pill" style={{ width: '100%', marginTop: 14 }} onClick={() => setRoute(false)}>DONE</button>
          </Dialog>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {confirmEnd && (
          <motion.div className="screen" style={{ background: 'rgba(14,14,14,.55)', zIndex: 60, alignItems: 'center', justifyContent: 'center', padding: 24 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setConfirmEnd(false)}>
            <motion.div role="dialog" aria-modal="true" aria-label="End the night" onClick={(e) => e.stopPropagation()} initial={{ y: 40, rotate: -3 }} animate={{ y: 0, rotate: -1 }}
              style={{ background: 'var(--paper)', padding: '22px 20px', borderRadius: '18px 22px 16px 24px', width: '100%', textAlign: 'center' }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 36 }}>END THE NIGHT?</h2>
              <p className="serif-i" style={{ fontSize: 17, margin: '6px 0 16px' }}>your {sealed} sealed photo{sealed === 1 ? '' : 's'} will wait for the morning-after debrief.</p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="pill" style={{ flex: 1 }} onClick={() => setConfirmEnd(false)}>NOT YET</button>
                <button className="pill red" style={{ flex: 1 }} onClick={() => { d({ t: 'endNight' }); setConfirmEnd(false); }}>HOME SAFE</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function Tally({ w }: { w: number }) {
  return (
    <div role="img" aria-label={`Wobble ${Math.min(w, 6)} of 6`} style={{ position: 'relative', width: 66, height: 34 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.span key={i} style={{ position: 'absolute', left: 6 + i * 11, top: i % 2 ? 3 : 1, width: 2.5, height: 28 + (i % 3), borderRadius: 2, rotate: [-5, 3, -2, 6, -4][i], transformOrigin: 'bottom', background: i < Math.min(w, 5) ? (w >= 4 ? 'var(--marker)' : 'var(--ink)') : 'rgba(14,14,14,.14)' }}
          animate={{ scaleY: i < Math.min(w, 5) ? [0.3, 1.1, 1] : 1 }} transition={{ duration: 0.3 }} />
      ))}
      <AnimatePresence>
        {w >= MAX_WOBBLE && (
          <motion.span style={{ position: 'absolute', left: -4, top: 15, width: 70, height: 2.5, borderRadius: 2, background: 'var(--marker)', rotate: -22, transformOrigin: 'left' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} exit={{ scaleX: 0 }} />
        )}
      </AnimatePresence>
    </div>
  );
}
