import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, dareById, fmtTime, memberName, prizeText, rankOf, rankScore, usePhotoUrl, useStore, winnerOf, type PhotoRec } from '../store';
import { Photobooth } from '../Photobooth';
import { MAX_WOBBLE } from '../data';
import { Arrow, Nav, Stars, TopBar, useNav } from '../ui';

const WORDS = ['', 'should’ve stayed in', 'it was fine', 'cute night', 'iconic', 'legendary'];

function Envelope({ p, i, onOpen, locked }: { p: PhotoRec; i: number; onOpen?: () => void; locked?: boolean }) {
  const dare = dareById(p.dareId);
  return (
    <motion.button onClick={onOpen} disabled={locked} aria-label={locked ? `Sealed: ${dare.text}` : `Open: ${dare.text}`}
      initial={{ y: 30, opacity: 0, rotate: 0 }} animate={{ y: 0, opacity: 1, rotate: [-3, 2, -2, 3][i % 4] }} whileTap={{ scale: 0.95 }} whileHover={{ rotate: 0, y: -4 }}
      transition={{ delay: i * 0.06 }}
      style={{ position: 'relative', padding: 0, border: 'none', background: 'none', textAlign: 'left' }}>
      <svg viewBox="0 0 160 110" width="100%" aria-hidden="true" style={{ display: 'block' }}>
        <path d="M2 4 H158 V108 H2 Z" fill="#E9D3B8" stroke="#0E0E0E" strokeWidth="1.2" />
        <path d="M2 108 L80 54 L158 108" fill="none" stroke="#0E0E0E" strokeWidth="1" />
        <path d="M2 4 L80 62 L158 4" fill="#E2C8A8" stroke="#0E0E0E" strokeWidth="1.2" />
      </svg>
      <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '50%', width: 34, height: 34, marginLeft: -17, marginTop: -12, borderRadius: '48% 52% 46% 54%', background: 'var(--cherry)', color: 'var(--paper)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--script)', fontSize: 20 }}>B</span>
      <span style={{ display: 'block', marginTop: 4, fontSize: 12, lineHeight: 1.2 }}>{dare.photo}</span>
      <span className="mono" style={{ fontSize: 8 }}>{p.stop} · {fmtTime(p.takenAt)}</span>
    </motion.button>
  );
}

function Polaroid({ p, developed, small }: { p: PhotoRec; developed: boolean; small?: boolean }) {
  const url = usePhotoUrl(p.id);
  const dare = dareById(p.dareId);
  return (
    <div style={{ background: '#FFFDF7', padding: small ? '6px 6px 22px' : '12px 12px 50px', boxShadow: '0 6px 16px rgba(60,40,20,.22)', position: 'relative' }}>
      <div style={{ aspectRatio: '4 / 5', background: '#1b1512', overflow: 'hidden' }}>
        {url && (
          <motion.img src={url} alt={'Proof: ' + dare.photo} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            initial={false} animate={developed ? { filter: 'brightness(1) blur(0px) sepia(0) contrast(1)', opacity: 1 } : { filter: 'brightness(.15) blur(14px) sepia(1) contrast(.6)', opacity: 0.9 }}
            transition={{ duration: developed ? 3.2 : 0, ease: 'easeOut' }} />
        )}
      </div>
      {!small && <p style={{ position: 'absolute', left: 14, right: 14, bottom: 10, margin: 0, fontFamily: 'var(--hand)', fontSize: 26, lineHeight: 1, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dare.photo}</p>}
    </div>
  );
}

function RevealSheet({ p, onClose, onNext, hasNext }: { p: PhotoRec; onClose: () => void; onNext: () => void; hasNext: boolean }) {
  const { d } = useStore();
  const dare = dareById(p.dareId);
  const [stage, setStage] = useState<'envelope' | 'out' | 'developing' | 'done'>(p.revealed ? 'done' : 'envelope');
  useEffect(() => {
    if (stage === 'out') { const t = setTimeout(() => { setStage('developing'); buzz(20); }, 700); return () => clearTimeout(t); }
    if (stage === 'developing') { const t = setTimeout(() => { setStage('done'); d({ t: 'reveal', id: p.id }); buzz([20, 40, 80]); }, 3300); return () => clearTimeout(t); }
  }, [stage, d, p.id]);

  return (
    <motion.div className="screen" role="dialog" aria-modal="true" aria-label="Photo reveal" style={{ background: '#16100E', zIndex: 50, color: 'var(--paper)', alignItems: 'center' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 'max(10px, env(safe-area-inset-top)) 12px 0' }}>
        <span className="mono" style={{ color: '#E8433F', paddingLeft: 8 }}>{dare.tier} · +{dare.pts} pts</span>
        <button className="iconbtn" aria-label="Close" onClick={onClose} style={{ color: 'var(--paper)', fontSize: 28 }}>×</button>
      </div>
      <p style={{ margin: '4px 24px 0', textAlign: 'center', fontFamily: 'var(--anton)', fontSize: 24, lineHeight: 1.1 }}>{dare.text}</p>
      <p className="serif-i" style={{ margin: '2px 0 0', fontSize: 15, color: 'var(--soft)' }}>{p.by} · {p.stop.toLowerCase()} · {fmtTime(p.takenAt)}</p>

      <div style={{ position: 'relative', flex: 1, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {/* the polaroid slides up out of the envelope */}
        <motion.div style={{ position: 'absolute', width: 230, zIndex: 1 }}
          initial={false} animate={stage === 'envelope' ? { y: 120, scale: 0.7, rotate: 0, opacity: 0 } : { y: -10, scale: 1, rotate: -2, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 14 }}>
          <Polaroid p={p} developed={stage === 'developing' || stage === 'done'} />
        </motion.div>
        <AnimatePresence>
          {stage === 'envelope' && (
            <motion.button key="env" aria-label="Break the seal" onClick={() => { setStage('out'); buzz([10, 20, 10]); }} exit={{ y: 300, opacity: 0, transition: { duration: 0.6, ease: 'easeIn' } }}
              animate={{ rotate: [-1, 1, -1] }} transition={{ duration: 1.2, repeat: Infinity }}
              style={{ position: 'absolute', zIndex: 2, width: 280, top: '42%', padding: 0, border: 'none', background: 'none' }}>
              <svg viewBox="0 0 160 110" width="280" aria-hidden="true"><path d="M2 4 H158 V108 H2 Z" fill="#E9D3B8" stroke="#0E0E0E" strokeWidth="1" /><path d="M2 108 L80 54 L158 108" fill="none" stroke="#0E0E0E" strokeWidth="0.8" /><path d="M2 4 L80 62 L158 4" fill="#E2C8A8" stroke="#0E0E0E" strokeWidth="1" /></svg>
              <motion.span aria-hidden="true" animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 1, repeat: Infinity }}
                style={{ position: 'absolute', left: '50%', top: '50%', width: 56, height: 56, marginLeft: -28, marginTop: -20, borderRadius: '48% 52% 46% 54%', background: 'var(--cherry)', color: 'var(--paper)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--script)', fontSize: 34 }}>B</motion.span>
            </motion.button>
          )}
        </AnimatePresence>
        {stage === 'developing' && (
          <motion.p className="hand" style={{ position: 'absolute', bottom: 6, margin: 0, fontSize: 28, color: 'var(--paper)' }} animate={{ opacity: [0.4, 1, 0.4] }} transition={{ duration: 1, repeat: Infinity }}>developing…</motion.p>
        )}
        {stage === 'envelope' && <p className="hand" style={{ position: 'absolute', bottom: 6, margin: 0, fontSize: 28, color: 'var(--paper)' }}>tap the seal</p>}
      </div>

      <AnimatePresence>
        {stage === 'done' && (
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ width: '100%', padding: '0 20px max(20px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <Stars value={p.rating} onChange={(n) => { d({ t: 'rate', id: p.id, rating: n }); buzz(10); }} size={34} color="#E8433F" label="Rate this photo" />
            {p.avg > 0 && <p className="mono" style={{ margin: 0, color: 'var(--soft)' }}>crew average ★ {p.avg.toFixed(1)}</p>}
            <div style={{ display: 'flex', gap: 10, width: '100%' }}>
              <button className="pill" onClick={onClose} style={{ flex: 1, borderColor: 'var(--paper)', color: 'var(--paper)' }}>ALL PHOTOS</button>
              {hasNext && <button className="pill red" onClick={onNext} style={{ flex: 1 }}>NEXT ONE →</button>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function Debrief() {
  const { s, d } = useStore();
  const { go } = useNav();
  const [open, setOpen] = useState<string | null>(null);
  const [developing, setDeveloping] = useState(false);
  const [booth, setBooth] = useState(false);
  const ended = s.night.status === 'ended';
  const sealed = s.photos.filter((p) => !p.revealed);
  const revealed = s.photos.filter((p) => p.revealed);
  const allOut = s.photos.length > 0 && sealed.length === 0;

  // play the 'developing' interlude once per finished night
  useEffect(() => {
    const key = 'bw_dev_' + s.night.endedAt;
    if (ended && sealed.length && !sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      setDeveloping(true);
    }
  }, [ended, sealed.length, s.night.endedAt]);
  useEffect(() => {
    if (!developing) return;
    const t = setTimeout(() => setDeveloping(false), 2200);
    return () => clearTimeout(t);
  }, [developing]);

  const awards = useMemo(() => {
    const fell = Object.entries(s.night.fellAt).filter(([, t]) => t).sort((a, b) => (a[1] as number) - (b[1] as number));
    const first = fell[0] ? s.crew.members.find((m) => m.id === fell[0][0]) : null;
    const cursed = [...s.done].sort((a, b) => b.pts - a.pts)[0];
    const best = [...revealed].sort((a, b) => (b.avg || b.rating) - (a.avg || a.rating))[0];
    const lastStanding = s.crew.members.filter((m) => m.status === 'joined' && (s.night.wobble[m.id] || 0) < MAX_WOBBLE);
    return {
      first: first ? { who: first.isMe ? 'you' : first.name, note: fmtTime(fell[0][1]) } : { who: 'nobody', note: 'iron livers' },
      cursed: cursed ? { who: memberName(s, cursed.who), note: dareById(cursed.dareId).photo } : { who: '—', note: 'no dares yet' },
      best: best && (best.avg || best.rating) ? { who: '★'.repeat(Math.round(best.avg || best.rating)), note: dareById(best.dareId).photo } : { who: '—', note: 'rate the photos' },
      standing: lastStanding.length,
    };
  }, [s, revealed]);

  const openIdx = open ? s.photos.findIndex((p) => p.id === open) : -1;
  const nextSealed = sealed.find((p) => p.id !== open);

  return (
    <>
      <TopBar back="night" />
      <div className="scroll">
        <h1 className="h1" style={{ textAlign: 'center', fontSize: 60, transformOrigin: 'center' }}>THE DEBRIEF</h1>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 40px 0' }}>
          <span style={{ flex: 1, height: 1, background: 'var(--ink)' }} />
          <span className="mono">{ended ? 'the morning after' : 'sealed till morning'}</span>
          <span style={{ flex: 1, height: 1, background: 'var(--ink)' }} />
        </div>

        {!ended && (
          <div style={{ margin: '18px 20px 0', textAlign: 'center' }}>
            <p className="serif-i" style={{ fontSize: 18, margin: 0 }}>
              {s.photos.length ? `${s.photos.length} proof photo${s.photos.length > 1 ? 's' : ''} waiting. they open when the night ends.` : 'every dare photo you take lands here, sealed, until the night ends.'}
            </p>
          </div>
        )}

        {s.photos.length === 0 && (
          <div style={{ margin: '26px 20px 0', padding: '30px 16px', border: '2px dashed var(--ink)', borderRadius: '22px 28px 20px 30px', textAlign: 'center' }}>
            <p className="hand" style={{ fontSize: 30, margin: 0 }}>no photos yet</p>
            <p className="serif-i" style={{ margin: '4px 0 14px', fontSize: 16 }}>accept a dare and snap the proof.</p>
            <button className="cta red" style={{ margin: '0 auto' }} onClick={() => go('dares')}><span>PICK A DARE</span><Arrow /></button>
          </div>
        )}

        {sealed.length > 0 && (
          <>
            <p className="mono" style={{ margin: '20px 20px 10px' }}>{ended ? `tap to open · ${sealed.length} left` : `sealed · ${sealed.length}`}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '18px 16px', margin: '0 20px' }}>
              {sealed.map((p, i) => <Envelope key={p.id} p={p} i={i} locked={!ended} onOpen={() => setOpen(p.id)} />)}
            </div>
            {!ended && s.night.status === 'live' && (
              <p className="hand" style={{ textAlign: 'center', fontSize: 24, margin: '16px 0 0' }}>no peeking until you’re home safe 🔒</p>
            )}
          </>
        )}

        {revealed.length > 0 && (
          <>
            <p className="mono" style={{ margin: '24px 20px 10px' }}>opened · tap to re-rate</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px 16px', margin: '0 20px' }}>
              {revealed.map((p, i) => (
                <motion.button key={p.id} onClick={() => setOpen(p.id)} style={{ padding: 0, border: 'none', background: 'none', rotate: [-2, 2, -1, 3][i % 4] + 'deg', position: 'relative' }} whileTap={{ scale: 0.96 }}>
                  <span className="tape" style={{ left: '50%', marginLeft: -29, top: -8, rotate: [-4, 6, -8, 3][i % 4] + 'deg' }} />
                  <Polaroid p={p} developed small />
                  <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--hand)', fontSize: 20, color: 'var(--cherry)' }}>{'★'.repeat(p.rating) || 'not rated'}</span>
                </motion.button>
              ))}
            </div>
          </>
        )}

        {ended && (
          <AnimatePresence>
            {(allOut || s.photos.length === 0) && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <WinnerReveal />
                {(s.prize.revealed || !winnerOf(s)) && <Scoreboard />}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', margin: '26px 20px 0', borderTop: '1px solid var(--ink)', borderBottom: '1px solid var(--ink)' }}>
                  {[['first to fall', awards.first], ['most cursed', awards.cursed], ['best photo', awards.best]].map(([label, a], i) => (
                    <motion.div key={label as string} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 + i * 0.15 }}
                      style={{ padding: '10px 8px 12px', borderRight: i < 2 ? '1px solid var(--ink)' : 'none' }}>
                      <p className="mono" style={{ margin: 0, fontSize: 9, color: 'var(--cherry)' }}>{label as string}</p>
                      <p className="hand" style={{ margin: '2px 0 0', fontSize: 28, lineHeight: 1.1, color: i === 2 ? 'var(--cherry)' : 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{(a as { who: string }).who}</p>
                      <p className="serif-i" style={{ margin: 0, fontSize: 13 }}>{(a as { note: string }).note}</p>
                    </motion.div>
                  ))}
                </div>
                <p className="serif-i" style={{ margin: '10px 20px 0', fontSize: 15 }}>{s.earned} pts earned tonight · {awards.standing} of {s.crew.members.filter((m) => m.status === 'joined').length} made it to the end on the wagon</p>

                <p className="mono" style={{ margin: '18px 20px 0' }}>rate the whole night</p>
                <div style={{ display: 'flex', alignItems: 'center', margin: '4px 14px 0' }}>
                  <Stars value={s.debrief.nightRating} onChange={(n) => d({ t: 'nightRating', v: n })} size={34} label="Rate the night" />
                  <span className="serif-i" style={{ marginLeft: 6, fontSize: 17 }}>{WORDS[s.debrief.nightRating]}</span>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 20px 0', borderTop: '1px solid var(--ink)', borderBottom: '1px solid var(--ink)', minHeight: 52 }}>
                  <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Caption the night</span>
                  <input value={s.debrief.caption} onChange={(e) => d({ t: 'caption', v: e.target.value })} placeholder="Caption this" maxLength={40}
                    style={{ flex: 1, minWidth: 0, border: 'none', background: 'transparent', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 22 }} />
                  <span aria-hidden="true">✎</span>
                </label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '16px 20px 26px' }}>
                  <motion.button className="cta red" onClick={() => { buzz([20, 40]); setBooth(true); }} animate={s.debrief.saved ? {} : { rotate: [-1, 1, -1] }} transition={{ duration: 1.6, repeat: Infinity }}
                    style={{ justifyContent: 'center', flexDirection: 'column', gap: 0, minHeight: 72 }}>
                    <span style={{ fontFamily: 'var(--anton)', fontSize: 24, letterSpacing: '.06em' }}>{s.debrief.saved ? 'PRINT ANOTHER STRIP' : 'STEP INTO THE PHOTOBOOTH'}</span>
                    <span className="hand" style={{ fontSize: 19, textTransform: 'none', letterSpacing: 0 }}>{s.debrief.saved ? 'saved in your memories ♡' : 'print the night for your story'}</span>
                  </motion.button>
                  {s.isHost ? <button className="pill" onClick={() => { d({ t: 'newNight' }); go('crew', 'cleaning up the wagon'); }}>START A NEW NIGHT</button> : <p className="hand" style={{ margin: 0, textAlign: 'center', fontSize: 20, color: 'var(--muted)' }}>{memberName(s, s.crew.hostId)} can start the next night</p>}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
        {ended && sealed.length > 0 && <div style={{ height: 30 }} />}
      </div>
      <Nav />

      <AnimatePresence>
        {open && openIdx >= 0 && (
          <RevealSheet key={open} p={s.photos[openIdx]} onClose={() => setOpen(null)} hasNext={!!nextSealed} onNext={() => nextSealed && setOpen(nextSealed.id)} />
        )}
      </AnimatePresence>
      <AnimatePresence>{booth && <Photobooth key="booth" onClose={() => setBooth(false)} />}</AnimatePresence>
      <AnimatePresence>
        {developing && (
          <motion.div className="screen" role="status" style={{ background: '#1b1512', color: 'var(--paper)', zIndex: 55, alignItems: 'center', justifyContent: 'center', gap: 14 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div style={{ width: 120, height: 150, background: '#FFFDF7', padding: '8px 8px 26px' }} animate={{ rotate: [-6, 6, -6] }} transition={{ duration: 0.5, repeat: Infinity }}>
              <motion.div style={{ width: '100%', height: '100%' }} animate={{ backgroundColor: ['#1b1512', '#5a3a2a', '#1b1512'] }} transition={{ duration: 1.4, repeat: Infinity }} />
            </motion.div>
            <p className="hand" style={{ fontSize: 32, margin: 0, color: 'var(--paper)' }}>developing your photos…</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const CONFETTI = ['#B3121B', '#0E0E0E', '#E9B949', '#F7E8D3', '#D11A22'];

/** The big moment: tap the ticket, drum roll, winner + prize. */
function WinnerReveal() {
  const { s, d } = useStore();
  const [rolling, setRolling] = useState(false);
  const winner = winnerOf(s);
  const prize = prizeText(s, winner);
  const shown = s.prize.revealed;
  if (!winner) return null;

  const open = () => {
    if (rolling || shown) return;
    setRolling(true);
    buzz([15, 40, 15, 40, 15, 40, 15, 40]);
    setTimeout(() => { d({ t: 'revealWinner' }); setRolling(false); buzz([40, 60, 120]); }, 1800);
  };

  return (
    <section aria-label="Tonight's winner" style={{ position: 'relative', margin: '26px 20px 0' }}>
      <p className="mono" style={{ margin: '0 0 8px' }}>tonight’s winner</p>
      <AnimatePresence mode="wait">
        {!shown ? (
          <motion.button key="ticket" onClick={open} exit={{ scale: 1.3, opacity: 0, rotate: 6, x: 0, transition: { duration: 0.25 } }}
            animate={rolling ? { rotate: [-3, 3, -4, 4, -2, 2, 0], x: [0, -4, 4, -6, 6, -3, 0] } : { rotate: [-1.5, 1, -1.5] }}
            transition={rolling ? { duration: 0.6, repeat: 3 } : { duration: 2.4, repeat: Infinity }}
            style={{ display: 'block', width: '100%', padding: '26px 16px', border: '2px dashed var(--cherry)', borderRadius: 14, background: 'var(--paper2)', textAlign: 'center' }}>
            <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 34, lineHeight: 1 }}>{rolling ? 'DRUM ROLL…' : 'WHO WON?'}</span>
            <span className="hand" style={{ display: 'block', fontSize: 24, color: 'var(--cherry)', marginTop: 4 }}>{rolling ? 'ba-dum ba-dum ba-dum' : 'tap to find out'}</span>
          </motion.button>
        ) : (
          <motion.div key="won" initial={{ scale: 0.4, rotate: -10, opacity: 0 }} animate={{ scale: 1, rotate: -1.5, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 12 }}
            style={{ position: 'relative', padding: '20px 16px 18px', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '16px 20px 14px 22px', textAlign: 'center', overflow: 'visible' }}>
            <span className="tape" style={{ left: '50%', marginLeft: -29, top: -9 }} />
            <p className="mono" style={{ margin: 0, color: '#E8433F' }}>♛ winner · {s.scores[winner] || 0} pts</p>
            <p className="hand" style={{ margin: '2px 0 0', fontSize: 54, lineHeight: 1, color: 'var(--paper)' }}>{memberName(s, winner)}!</p>
            <p className="mono" style={{ margin: '12px 0 0', color: 'var(--soft)' }}>{s.prize.mode === 'wish' ? 'and gets what they wished for' : s.prize.mode === 'vote' ? 'the crew voted for' : s.prize.mode === 'wheel' ? 'the wheel picked' : 'wins'}</p>
            <p style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontSize: 28, lineHeight: 1.1 }}>{(prize || 'bragging rights').toUpperCase()}</p>
            {CONFETTI.concat(CONFETTI, CONFETTI).map((c, i) => (
              <motion.span key={i} aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '40%', width: 8, height: i % 2 ? 8 : 14, background: c, borderRadius: i % 3 ? 2 : 8 }}
                initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }} animate={{ x: Math.cos(i * 0.42) * (90 + (i % 4) * 30), y: Math.sin(i * 0.42) * (70 + (i % 3) * 25) + 60, opacity: 0, rotate: i * 40 }}
                transition={{ duration: 1.4, ease: 'easeOut' }} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Tonight's points per person, with cocktail rank and any promotions. */
function Scoreboard() {
  const { s } = useStore();
  const rows = s.crew.members.filter((m) => m.status === 'joined').sort((a, b) => (s.scores[b.id] || 0) - (s.scores[a.id] || 0));
  return (
    <section aria-label="Scoreboard" style={{ margin: '22px 20px 0' }}>
      <p className="mono" style={{ margin: '0 0 4px' }}>scoreboard · ranks</p>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {rows.map((m, i) => {
          const now = rankOf(rankScore(m));
          const before = rankOf(s.startXp[m.id] ?? rankScore(m));
          const promoted = now.i > before.i;
          return (
            <motion.li key={m.id} initial={{ x: -16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1 * i }}
              style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 56, borderTop: '1px solid var(--ink)' }}>
              <span style={{ fontFamily: 'var(--anton)', fontSize: 24, width: 26, color: i === 0 ? 'var(--cherry)' : 'var(--ink)' }}>{i + 1}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="hand" style={{ display: 'block', fontSize: 26, lineHeight: 1 }}>{m.isMe ? 'you' : m.name}</span>
                <span className="serif-i" style={{ display: 'block', fontSize: 14 }}>
                  {promoted ? <><s style={{ color: 'var(--muted)' }}>{before.rank.name}</s> → <b style={{ color: 'var(--cherry)', fontWeight: 400 }}>{now.rank.name}</b></> : now.rank.name}
                </span>
              </span>
              {promoted && (
                <motion.span className="mono" initial={{ scale: 2, rotate: -20, opacity: 0 }} animate={{ scale: 1, rotate: -8, opacity: 1 }} transition={{ delay: 0.5 + 0.1 * i, type: 'spring', stiffness: 300, damping: 12 }}
                  style={{ border: '1.5px solid var(--cherry)', color: 'var(--cherry)', padding: '2px 6px', borderRadius: 4, fontSize: 9 }}>promoted!</motion.span>
              )}
              <span className="serif-i" style={{ fontSize: 18, width: 62, textAlign: 'right' }}>{s.scores[m.id] || 0} pts</span>
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
