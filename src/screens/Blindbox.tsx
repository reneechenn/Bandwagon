import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useAnimation } from 'framer-motion';
import { buzz, useStore } from '../store';
import { BOX_PRICE, ITEMS, RARITY, SERIES, type SeriesId } from '../data';
import { conn } from '../net';
import { useNow } from './Host';
import { Placeholder, useNav } from '../ui';

type Step = 'tray' | 'shake' | 'open' | 'reveal' | 'held';

// where the six boxes sit inside the display-tray art (percent of the image)
const SLOTS = [
  { l: 13, t: 21, w: 24, h: 30 }, { l: 38, t: 21, w: 24, h: 30 }, { l: 63, t: 21, w: 24, h: 30 },
  { l: 9, t: 48, w: 27, h: 34 }, { l: 37, t: 48, w: 27, h: 34 }, { l: 65, t: 48, w: 27, h: 34 },
];

export default function Blindbox() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const [series, setSeries] = useState<SeriesId>('last');
  const [step, setStep] = useState<Step>('tray');
  const [sel, setSel] = useState<number | null>(null);
  const [shakes, setShakes] = useState(0);
  const [got, setGot] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const now = useNow(1000);
  const tray = s.trays[series];
  const soldBy = (i: number) => tray.slots[i]?.sold ? tray.slots[i].by ?? 'someone' : null;
  const left = tray.slots.filter((x) => !x.sold).length;
  const mins = Math.max(0, Math.ceil((tray.resetAt - now) / 60000));
  const restockIn = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  const boxCtl = useAnimation();
  const th = SERIES[series];
  const pool = ITEMS.filter((p) => p.series === series);
  const item = got ? ITEMS.find((p) => p.id === got)! : null;
  const count = item ? s.items[item.id] ?? 0 : 0;
  const dupe = !!item && count > 1;
  const rar = item ? RARITY[item.rarity] : null;
  const fancy = item?.rarity === 'rare' || item?.rarity === 'secret';
  const short = s.points < BOX_PRICE;
  const dark = series === 'smoke';
  const bg = dark ? '#E7EBED' : '#FBF3EA';

  const buy = () => {
    if (sel === null) { toast('pick a box from the tray'); return; }
    if (short) { toast(`${BOX_PRICE - s.points} more pts needed`); return; }
    if (soldBy(sel)) { toast('that one’s sold'); setSel(null); return; }
    // the server decides what's inside, so no phone can peek or pick
    setBuying(true);
    conn.send({ type: 'buyBox', series, slot: sel });
  };

  useEffect(() => conn.on((m) => {
    if (m.type === 'boxResult') {
      setBuying(false);
      setGot(m.item);
      setShakes(0);
      buzz([20, 30, 20]);
      setStep('shake');
    } else if (m.type === 'error') setBuying(false);
  }), []);

  // someone else grabbed the box you were eyeing
  const selSold = sel !== null && !!soldBy(sel) && step === 'tray' && !buying;
  useEffect(() => { if (selSold) { setSel(null); toast('someone grabbed that box!'); } }, [selSold, toast]);

  const shake = async () => {
    if (step !== 'shake') return;
    const n = shakes + 1;
    setShakes(n);
    buzz([12, 20, 12, 20, 12]);
    await boxCtl.start({ rotate: [0, -12, 10, -8, 6, 0], x: [0, -10, 10, -6, 4, 0], y: [0, -6, 0, -4, 0, 0], transition: { duration: 0.5 } });
    if (n >= 3) setTimeout(() => setStep('open'), 200);
  };

  // shaking the actual phone counts too
  useEffect(() => {
    if (step !== 'shake') return;
    let last = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      if (mag > 32 && Date.now() - last > 650) { last = Date.now(); shake(); }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  });

  const open = () => {
    if (step !== 'open') return;
    buzz([10, 10, 10, 10, 40]);
    setStep('reveal');
  };

  const keep = () => {
    if (!item) return;
    d({ t: 'adopt', pet: item.id });
    setStep('held');
  };
  const shelve = () => { toast(`${item?.name.toLowerCase()} is on your shelf`); again(); };

  const again = () => { setStep('tray'); setSel(null); setGot(null); };
  const prompt = { tray: 'Pick a box', shake: `Shake it! ${'●'.repeat(shakes)}${'○'.repeat(3 - shakes)}`, open: 'Pull the tab!', reveal: item?.rarity === 'secret' ? 'SECRET!!' : item?.rarity === 'rare' ? 'Rare find!' : dupe ? 'Another one!' : 'You got…', held: 'In your hand ♡' }[step];

  return (
    <div className="screen" style={{ background: bg, color: th.ink, transition: 'background .4s' }}>
      <div aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 18, background: `repeating-linear-gradient(90deg, ${th.ink} 0 14px, transparent 14px 28px)`, opacity: 0.9 }} />
      <div aria-hidden="true" style={{ position: 'absolute', left: 14, right: 14, top: 18, height: 14, background: `repeating-linear-gradient(90deg, transparent 0 14px, ${th.ink} 14px 28px)`, opacity: 0.9 }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', padding: 'max(40px, env(safe-area-inset-top)) 8px 0' }}>
        <button className="iconbtn" aria-label="Back to the stash" onClick={() => go('stash')} style={{ background: '#FFFDF8', borderRadius: '50%' }}>
          <svg width="20" height="14" viewBox="0 0 22 14" aria-hidden="true"><path d="M21 7 H2 M8 1 L2 7 L8 13" fill="none" stroke={th.ink} strokeWidth="1.6" /></svg>
        </button>
        <button onClick={() => go('catalog')} style={{ marginLeft: 'auto', marginRight: 6, minHeight: 34, padding: '0 12px', borderRadius: 999, border: `1.5px dashed ${th.ink}`, background: '#FFFDF8', fontFamily: 'var(--anton)', fontSize: 13, letterSpacing: '.08em', color: th.ink }}>CATALOG</button>
        <motion.span key={s.points} initial={{ scale: 1.3 }} animate={{ scale: 1 }} style={{ background: th.ink, color: '#FFF6EC', padding: '4px 12px', borderRadius: 999, fontFamily: 'var(--anton)', fontSize: 15, letterSpacing: '.04em' }}>✦ {s.points} PTS</motion.span>
      </div>

      <div style={{ textAlign: 'center', marginTop: 6 }}>
        <div role="tablist" aria-label="Collection" style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
          {(['last', 'smoke'] as SeriesId[]).map((k) => (
            <button key={k} role="tab" aria-selected={series === k} onClick={() => { if (step === 'tray') { setSeries(k); setSel(null); } }}
              style={{ minHeight: 34, padding: '0 14px', borderRadius: 999, fontFamily: 'var(--anton)', fontSize: 14, letterSpacing: '.08em', background: series === k ? SERIES[k].ink : 'transparent', color: series === k ? '#FFF6EC' : SERIES[k].ink, border: `1.5px solid ${SERIES[k].ink}`, opacity: step === 'tray' || series === k ? 1 : 0.4 }}>
              {SERIES[k].name.toUpperCase()}
            </button>
          ))}
        </div>
        <p className="mono" style={{ margin: '6px 0 0', color: th.ink }}>{th.line}</p>
        <AnimatePresence mode="wait">
          <motion.p key={prompt} initial={{ y: 8, opacity: 0, rotate: -4 }} animate={{ y: 0, opacity: 1, rotate: -2 }} exit={{ opacity: 0 }}
            style={{ margin: '6px 0 0', fontFamily: 'var(--anton)', fontSize: 34, lineHeight: 1, letterSpacing: '.02em' }}>{prompt.toUpperCase()}</motion.p>
        </AnimatePresence>
      </div>

      <div className="scroll" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: '100%', flex: 1, minHeight: 330, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <AnimatePresence mode="wait">
            {step === 'tray' && (
              <motion.div key={'tray' + series} initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} style={{ position: 'relative', width: 'min(94%, 380px)' }}>
                <img src={th.tray} alt={`${th.name} display box with six blind boxes`} style={{ width: '100%', display: 'block', imageRendering: 'pixelated', filter: 'drop-shadow(0 10px 8px rgba(0,0,0,.18))' }} />
                {SLOTS.map((sl, i) => {
                  const by = soldBy(i);
                  const gone = !!by;
                  const on = sel === i;
                  // the back row is half hidden by the front row, so only its visible part is a cubby
                  const vh = i < 3 ? 27 : sl.h;
                  return (
                    <motion.button key={i} aria-label={gone ? 'Empty slot' : `Box ${i + 1}`} aria-pressed={on} disabled={gone} onClick={() => { setSel(on ? null : i); buzz(10); }}
                      style={{ position: 'absolute', left: sl.l + '%', top: sl.t + '%', width: sl.w + '%', height: vh + '%', padding: 0, border: 'none', borderRadius: '6px 6px 2px 2px', zIndex: 1,
                        background: gone || on ? 'linear-gradient(180deg, #120c0c 0%, #2a1f1f 70%, #3a2c2a 100%)' : 'transparent',
                        boxShadow: gone || on ? 'inset 0 6px 10px rgba(0,0,0,.7)' : 'none' }}>
                      {gone && <span className="mono" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', color: '#fff', fontSize: 9, lineHeight: 1.3 }}><b style={{ fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 13, letterSpacing: '.08em', color: '#F2C14E', rotate: '-8deg' }}>SOLD</b><span style={{ opacity: 0.75, textTransform: 'none', letterSpacing: 0 }}>{by}</span></span>}
                    </motion.button>
                  );
                })}
                {/* the picked box: the whole box comes up out of its slot */}
                <AnimatePresence>
                  {sel !== null && (() => {
                    const sl = SLOTS[sel];
                    const w = sl.w * 1.05;
                    const vh = sel < 3 ? 27 : sl.h;
                    return (
                      <motion.img key={series + sel} src={th.box} alt="" aria-hidden="true"
                        initial={{ y: 0, scale: 0.92, rotate: 0, opacity: 0.6 }}
                        animate={{ y: [-34, -44, -34], scale: 1.08, rotate: [-3, 2, -3], opacity: 1 }}
                        exit={{ y: 0, scale: 0.92, opacity: 0, transition: { duration: 0.2 } }}
                        transition={{ y: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }, rotate: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' }, scale: { type: 'spring', stiffness: 260, damping: 14 }, opacity: { duration: 0.15 } }}
                        style={{ position: 'absolute', left: sl.l + sl.w / 2 - w / 2 + '%', bottom: 100 - (sl.t + vh) + '%', width: w + '%', zIndex: 4, pointerEvents: 'none', imageRendering: 'pixelated', transformOrigin: '50% 100%', filter: 'drop-shadow(0 18px 10px rgba(0,0,0,.4))' }} />
                    );
                  })()}
                </AnimatePresence>
                <p className="mono" style={{ position: 'absolute', left: 0, right: 0, bottom: -26, margin: 0, textAlign: 'center', color: th.ink }}>
                  {left ? `${left} of ${tray.slots.length} left · shared with your crew` : 'sold out!'} · restocks in {restockIn}
                </p>
              </motion.div>
            )}

            {(step === 'shake' || step === 'open') && (
              <motion.div key="box" initial={{ y: 120, scale: 0.4, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 160, opacity: 0, transition: { duration: 0.5 } }}
                transition={{ type: 'spring', stiffness: 180, damping: 15 }} style={{ position: 'relative' }}>
                <motion.button animate={boxCtl} onClick={shake} aria-label="Shake the box" disabled={step !== 'shake'} style={{ padding: 0, border: 'none', background: 'none', display: 'block' }}>
                  <img src={th.box} alt="Your blind box" style={{ width: 190, display: 'block', imageRendering: 'pixelated', filter: 'drop-shadow(0 14px 8px rgba(0,0,0,.2))' }} />
                </motion.button>
                {step === 'open' && (
                  <motion.button aria-label="Pull the tab to open" onClick={open} drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.5} onDragEnd={(_, info) => { if (info.offset.y < -30) open(); }}
                    initial={{ scale: 0 }} animate={{ scale: [1, 1.25, 1], y: [0, -6, 0] }} transition={{ duration: 0.9, repeat: Infinity }}
                    style={{ position: 'absolute', left: '50%', top: -8, marginLeft: -26, width: 52, height: 40, border: '2.5px solid #2B2113', borderRadius: 8, background: '#F2C14E', fontFamily: 'var(--anton)', fontSize: 11, color: '#2B2113' }}>
                    PULL ↑
                  </motion.button>
                )}
              </motion.div>
            )}

            {(step === 'reveal' || step === 'held') && item && (
              <motion.div key="reveal" style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {/* the box bursts: lid flies, halves fall */}
                {step === 'reveal' && (
                  <>
                    <motion.img src={th.box} alt="" style={{ position: 'absolute', width: 190, top: 40, imageRendering: 'pixelated', clipPath: 'inset(0 0 72% 0)', pointerEvents: 'none' }} initial={{ y: 0, rotate: 0, opacity: 1 }} animate={{ y: -260, rotate: -40, x: -80, opacity: 0 }} transition={{ duration: 0.9 }} />
                    <motion.img src={th.box} alt="" style={{ position: 'absolute', width: 190, top: 40, imageRendering: 'pixelated', clipPath: 'inset(28% 0 0 0)', pointerEvents: 'none' }} initial={{ y: 0, opacity: 1 }} animate={{ y: 300, opacity: 0 }} transition={{ duration: 0.8, delay: 0.1 }} />
                  </>
                )}
                {fancy && step === 'reveal' && rar && (
                  <motion.div aria-hidden="true" style={{ position: 'absolute', top: -20, width: 360, height: 360, borderRadius: '50%', background: `radial-gradient(circle, ${rar.color}55 0%, transparent 65%)`, pointerEvents: 'none' }}
                    initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1], opacity: [0, 1, 0.8] }} transition={{ delay: 0.4, duration: 1.2 }} />
                )}
                {fancy && step === 'reveal' && Array.from({ length: 14 }, (_, i) => (
                  <motion.span key={i} aria-hidden="true" style={{ position: 'absolute', top: 140, fontSize: 18, color: i % 2 ? '#F2C14E' : rar!.color, pointerEvents: 'none' }}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0 }} animate={{ x: Math.cos(i * 0.45) * 150, y: Math.sin(i * 0.45) * 130, opacity: [0, 1, 0], scale: [0, 1.4, 0.6] }} transition={{ delay: 0.5 + (i % 4) * 0.05, duration: 1.4 }}>✦</motion.span>
                ))}
                <motion.div aria-hidden="true" style={{ position: 'absolute', top: 10, width: 300, height: 300, borderRadius: '50%', background: `repeating-conic-gradient(${fancy && rar ? rar.color + '33' : th.ink + '22'} 0 10deg, transparent 10deg 20deg)`, pointerEvents: 'none' }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1, rotate: 360 }} transition={{ scale: { delay: 0.3 }, rotate: { duration: 14, repeat: Infinity, ease: 'linear' } }} />
                {step === 'reveal' ? (
                  <motion.img src={item.img} alt={item.name} style={{ position: 'relative', height: 200, marginTop: 50, imageRendering: 'pixelated', filter: 'drop-shadow(0 12px 10px rgba(0,0,0,.25))' }}
                    initial={{ y: 90, scale: 0.2, opacity: 0, rotate: -20 }} animate={{ y: [90, -24, 4, 0], scale: [0.2, 1.15, 0.96, 1], opacity: 1, rotate: [-20, 6, -3, 0] }} transition={{ duration: 0.9, delay: 0.35 }} />
                ) : (
                  <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ position: 'relative', marginTop: 40 }}>
                    <Placeholder name={s.me.name || 'you'} h={240} mood="happy" pet={item.id} look={s.look} />
                  </motion.div>
                )}
                <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.9 }} style={{ position: 'relative', textAlign: 'center', marginTop: 10 }}>
                  {rar && (
                    <motion.span initial={{ scale: 2.4, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: -6, opacity: 1 }} transition={{ delay: 1, type: 'spring', stiffness: 320, damping: 12 }}
                      style={{ display: 'inline-block', marginBottom: 6, padding: '3px 12px', borderRadius: 4, background: rar.color, color: '#FFF6EC', fontFamily: 'var(--anton)', fontSize: 15, letterSpacing: '.12em', boxShadow: fancy ? `0 0 18px ${rar.color}` : 'none' }}>
                      {rar.stars} {rar.label.toUpperCase()}
                    </motion.span>
                  )}
                  <p style={{ margin: 0, fontFamily: 'var(--anton)', fontSize: 30, lineHeight: 1 }}>{item.name.toUpperCase()}</p>
                  <p className="serif-i" style={{ margin: '2px 0 0', fontSize: 17 }}>{item.trait}</p>
                  {dupe && <p className="mono" style={{ margin: '4px 0 0' }}>you’ve got {count} of these now</p>}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div style={{ width: '100%', padding: '0 24px 12px' }}>
          {step === 'tray' && (
            <motion.button whileTap={{ scale: 0.96 }} onClick={buy}
              style={{ width: '100%', height: 58, border: `2.5px solid ${th.ink}`, borderRadius: 14, background: th.ink, color: '#FFF6EC', fontFamily: 'var(--anton)', fontSize: 22, letterSpacing: '.06em', boxShadow: `0 4px 0 rgba(0,0,0,.25)`, opacity: sel === null || short ? 0.6 : 1 }}>
              {buying ? 'UNSEALING…' : !left ? `RESTOCKS IN ${restockIn.toUpperCase()}` : short ? `NEED ${BOX_PRICE - s.points} MORE PTS` : sel === null ? 'PICK A BOX' : `BUY IT · ${BOX_PRICE} PTS`}
            </motion.button>
          )}
          {step === 'shake' && <p className="hand" style={{ textAlign: 'center', fontSize: 24, margin: 0 }}>tap the box (or shake your phone)</p>}
          {step === 'open' && <p className="hand" style={{ textAlign: 'center', fontSize: 24, margin: 0 }}>pull the gold tab up</p>}
          {step === 'reveal' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} style={{ display: 'flex', gap: 10 }}>
              <motion.button whileTap={{ scale: 0.96 }} onClick={shelve}
                style={{ flex: 1, height: 58, border: `2.5px solid ${th.ink}`, borderRadius: 14, background: 'transparent', color: th.ink, fontFamily: 'var(--anton)', fontSize: 17, letterSpacing: '.06em' }}>
                TO THE SHELF
              </motion.button>
              <motion.button whileTap={{ scale: 0.96 }} onClick={keep}
                style={{ flex: 1.3, height: 58, border: `2.5px solid ${th.ink}`, borderRadius: 14, background: th.ink, color: '#FFF6EC', fontFamily: 'var(--anton)', fontSize: 20, letterSpacing: '.06em' }}>
                HOLD IT
              </motion.button>
            </motion.div>
          )}
          {step === 'held' && (
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={again} style={{ flex: 1, height: 54, border: `2.5px solid ${th.ink}`, borderRadius: 14, background: 'transparent', color: th.ink, fontFamily: 'var(--anton)', fontSize: 18, letterSpacing: '.06em' }}>ANOTHER BOX</button>
              <button onClick={() => go('stash')} style={{ flex: 1, height: 54, border: `2.5px solid ${th.ink}`, borderRadius: 14, background: th.ink, color: '#FFF6EC', fontFamily: 'var(--anton)', fontSize: 18, letterSpacing: '.06em' }}>DONE</button>
            </div>
          )}
        </div>
      </div>

      {/* collection shelf */}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, padding: '10px 12px max(14px, env(safe-area-inset-bottom))', background: '#FFFDF8', borderTop: `3px solid ${th.ink}` }}>
        <p style={{ margin: 0, width: 54, flex: 'none', fontFamily: 'var(--anton)', fontSize: 12, lineHeight: 1.1, letterSpacing: '.04em' }}>THE<br />SHELF<br /><span className="mono" style={{ fontSize: 10 }}>{pool.filter((p) => s.pets.includes(p.id)).length}/{pool.length}</span></p>
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${pool.length}, 1fr)`, gap: 4, alignItems: 'end' }}>
          {pool.map((p) => {
            const has = s.pets.includes(p.id);
            const n = s.items[p.id] ?? 0;
            return (
              <span key={p.id} style={{ position: 'relative', display: 'block' }}>
              <motion.img src={p.img} alt={has ? p.name : 'Not found yet'} title={has ? p.name : '?'}
                animate={has && got === p.id && step === 'held' ? { scale: [1, 1.5, 1], rotate: [0, -12, 0] } : {}}
                style={{ width: '100%', maxHeight: 44, objectFit: 'contain', imageRendering: 'pixelated', filter: has ? 'none' : 'brightness(0) opacity(.14)' }} />
              {n > 1 && <span className="mono" style={{ position: 'absolute', right: -2, top: -4, fontSize: 8, background: th.ink, color: '#FFF6EC', borderRadius: 999, padding: '0 4px' }}>×{n}</span>}
              {!has && p.rarity === 'secret' && <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--anton)', fontSize: 14, color: th.ink, opacity: 0.5 }}>?</span>}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
