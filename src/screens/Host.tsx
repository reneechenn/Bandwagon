import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, memberName, sealedWish, useStore, type PrizeMode } from '../store';
import { Arrow, Header, TopBar, useNav } from '../ui';

const IDEAS = ['loser buys brunch', 'pick our next trip', 'crew does my laundry', 'first round’s on everyone', 'you plan the next night', 'loser posts my pick on their story'];

export const MODES: { id: PrizeMode; title: string; line: string; note: string }[] = [
  { id: 'vote', title: 'VOTE', line: 'wishes get revealed and everyone votes for one. most votes wins.', note: 'democracy' },
  { id: 'wheel', title: 'SPIN', line: 'every sealed wish goes on the wheel. it picks one, still sealed.', note: 'chaos' },
  { id: 'wish', title: 'WINNER’S WISH', line: 'the winner gets exactly what they wrote. revealed at the end.', note: 'high stakes' },
];

const SLICE = ['#B3121B', '#F7E8D3', '#0E0E0E', '#E9D3B8'];
const SLICE_INK = ['#F7E8D3', '#0E0E0E', '#F7E8D3', '#0E0E0E'];

export const Dialog = ({ children, label, onClose }: { children: React.ReactNode; label: string; onClose?: () => void }) => (
  <motion.div className="screen" style={{ background: 'rgba(14,14,14,.6)', zIndex: 60, alignItems: 'center', justifyContent: 'center', padding: 20 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
    <motion.div role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.stopPropagation()} initial={{ y: 50, rotate: -4, scale: 0.9 }} animate={{ y: 0, rotate: -1, scale: 1 }} exit={{ y: 30, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      style={{ position: 'relative', background: 'var(--paper)', padding: '22px 18px 18px', borderRadius: '18px 22px 16px 24px', width: '100%', maxHeight: '90%', overflowY: 'auto' }}>
      <span className="tape" style={{ left: '50%', marginLeft: -29, top: -9, rotate: '2deg' }} />
      {children}
    </motion.div>
  </motion.div>
);

/** Re-render every so often, for things that play out over a few seconds. */
export function useNow(ms = 500) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const Waiting = ({ names, empty = 'everyone’s in' }: { names: string[]; empty?: string }) => (
  <p className="serif-i" style={{ margin: '8px 0 0', fontSize: 15, textAlign: 'center', color: 'var(--muted)' }}>
    {names.length ? <>waiting on {names.join(', ')}<motion.span animate={{ opacity: [0, 1, 0] }} transition={{ duration: 1.2, repeat: Infinity }}>…</motion.span></> : empty}
  </p>
);

export default function Host() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const now = useNow();
  const p = s.prize;
  const members = s.crew.members.filter((m) => m.status === 'joined');
  const sealed = members.filter((m) => (p.wishes[m.id] || '').trim());
  const mine = p.wishes[s.me.username];
  const need = p.mode === 'wish' ? 1 : 2;
  // the wheel plays for ~6s on every phone before the result shows
  const spinning = !!p.spin && now - p.spin.at < 6300;
  const ready = p.locked && !spinning && (p.mode === 'wish' ? sealed.length > 0 : !!p.picked);
  const [writing, setWriting] = useState(false);
  const mode = MODES.find((m) => m.id === p.mode);
  // keep the method vote up for a moment so everyone sees the result
  const showModeVote = !p.mode || (p.modeAt != null && now - p.modeAt < 3200);

  const start = () => {
    d({ t: 'startNight' });
    buzz([20, 40, 20]);
  };

  const next = () => {
    if (sealed.length < need) { toast(need === 1 ? 'someone has to seal a wish' : 'need at least 2 sealed wishes'); return; }
    if (p.mode === 'wish') { d({ t: 'lockPrize' }); buzz([30, 60, 90]); return; }
    d({ t: p.mode === 'vote' ? 'openVoting' : 'openWheel' });
  };

  return (
    <>
      <TopBar back="crawl" />
      <Header title="THE PRIZE" side={'WHAT ARE\nWE PLAYING\nFOR?'} />
      <div className="scroll" style={{ paddingBottom: 10 }}>
        {mode && (
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
            style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 20px 0', padding: '10px 14px', border: '2px solid var(--marker)', borderRadius: '14px 18px 12px 16px', rotate: '-0.6deg' }}>
            <span style={{ flex: 1 }}>
              <span className="mono" style={{ display: 'block', color: 'var(--cherry)' }}>the crew voted</span>
              <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 26, lineHeight: 1.05 }}>{mode.title}</span>
              <span className="serif-i" style={{ display: 'block', fontSize: 14, lineHeight: 1.25 }}>{mode.line}</span>
            </span>
            {s.isHost && !p.locked && p.stage === 'wishes' && <button className="hand" onClick={() => d({ t: 'redoMode' })} style={{ border: 'none', background: 'none', fontSize: 20, color: 'var(--muted)', minHeight: 36 }}>revote</button>}
          </motion.div>
        )}

        {/* your wish: only this phone ever sees it */}
        {p.stage === 'wishes' && !p.locked && (
          <motion.button onClick={() => setWriting(true)} whileTap={{ scale: 0.97 }} initial={{ rotate: -2, y: 10, opacity: 0 }} animate={{ rotate: -1, y: 0, opacity: 1 }}
            style={{ position: 'relative', display: 'block', width: 'calc(100% - 40px)', margin: '18px 20px 0', padding: '16px', textAlign: 'left', background: 'var(--ink)', color: 'var(--paper)', border: 'none', borderRadius: '16px 20px 14px 22px' }}>
            <span className="tape" style={{ right: 22, top: -9, rotate: '5deg' }} />
            <span className="mono" style={{ display: 'block', color: '#E8433F' }}>your wish · only you can see this</span>
            <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 22, lineHeight: 1.2 }}>{mine ? `“${mine}”` : 'if you win tonight, you get…'}</span>
            <span className="hand" style={{ display: 'block', marginTop: 4, fontSize: 22, color: 'var(--soft)' }}>{mine ? 'tap to change it' : 'tap to write it ✎'}</span>
          </motion.button>
        )}

        {/* everyone's envelopes */}
        <p className="mono" style={{ margin: '20px 20px 2px' }}>wish list · {sealed.length} of {members.length} sealed</p>
        <p className="serif-i" style={{ margin: '0 20px 6px', fontSize: 14, color: 'var(--muted)' }}>
          {p.mode === 'vote' ? 'wishes stay sealed until voting opens.' : 'nobody sees anyone’s wish. only the prize gets opened, when the winner is crowned.'}
        </p>
        <ul style={{ listStyle: 'none', margin: '0 20px', padding: 0, borderTop: '1px solid var(--ink)' }}>
          {members.map((m) => {
            const w = p.wishes[m.id];
            const has = !!(w || '').trim();
            return (
              <li key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, borderBottom: '1px solid var(--ink)' }}>
                <span className="hand" style={{ width: 80, fontSize: 26, lineHeight: 1, color: 'var(--cherry)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.isMe ? 'you' : m.name}</span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {has ? (
                    sealedWish(w) || p.mode !== 'vote' || p.stage === 'wishes' ? (
                      <motion.span initial={{ scale: 0.4, rotate: -20 }} animate={{ scale: 1, rotate: -4 }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', background: 'var(--ink)', color: 'var(--paper)', borderRadius: 4, fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '.1em' }}>
                        <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><rect x="0.8" y="0.8" width="14.4" height="10.4" rx="1" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M1 1 L8 7 L15 1" fill="none" stroke="currentColor" strokeWidth="1.3" /><circle cx="8" cy="7" r="2" fill="#D11A22" /></svg>
                        SEALED
                      </motion.span>
                    ) : <span className="serif-i" style={{ fontSize: 16, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>“{w}”</span>
                  ) : <span className="serif-i" style={{ fontSize: 15, color: 'var(--muted)' }}>no wish yet</span>}
                </span>
              </li>
            );
          })}
        </ul>

        {p.mode && !p.locked && p.stage === 'wishes' && (
          s.isHost ? (
            <button className="cta" style={{ width: 'calc(100% - 40px)', margin: '16px 20px 0', opacity: sealed.length >= need ? 1 : 0.5 }} onClick={next}>
              <span>{p.mode === 'vote' ? 'OPEN THE VOTE' : p.mode === 'wheel' ? 'TO THE WHEEL' : 'LOCK IT IN'}</span><Arrow />
            </button>
          ) : <p className="hand" style={{ margin: '14px 20px 0', fontSize: 22, textAlign: 'center', color: 'var(--muted)' }}>seal your wish. {memberName(s, s.crew.hostId)} locks it in when everyone’s ready ♛</p>
        )}

        <AnimatePresence mode="wait">
          {p.stage === 'voting' && (!p.locked || !ready) && <Voting key="vote" />}
          {p.stage === 'wheel' && (!p.locked || spinning) && <Wheel key="wheel" />}
        </AnimatePresence>

        <AnimatePresence>
          {ready && (
            <motion.div initial={{ scale: 0.7, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: -1.5, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}
              style={{ position: 'relative', margin: '22px 20px 0', padding: '16px 16px 14px', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '16px 20px 14px 22px', textAlign: 'center' }}>
              <span className="tape" style={{ left: '50%', marginLeft: -29, top: -9 }} />
              <p className="mono" style={{ margin: 0, color: '#E8433F' }}>tonight we’re playing for</p>
              <p style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontSize: 28, lineHeight: 1.1 }}>
                {p.mode === 'vote' ? (p.wishes[p.picked!] || '').toUpperCase() : p.mode === 'wheel' ? 'A SEALED WISH 🔒' : 'WHATEVER THE WINNER WROTE 🔒'}
              </p>
              {p.mode !== 'vote' && <p className="serif-i" style={{ margin: '4px 0 0', fontSize: 15, color: 'var(--soft)' }}>revealed when the winner is crowned.</p>}
              {p.mode === 'vote' && s.voteTally && <p className="mono" style={{ margin: '6px 0 0', color: 'var(--soft)' }}>{s.voteTally[p.picked!] || 0} of {Object.values(s.voteTally).reduce((a, b) => a + b, 0)} votes</p>}
              {s.isHost && <button className="hand" onClick={() => d({ t: 'unlockPrize' })} style={{ marginTop: 6, border: 'none', background: 'none', color: 'var(--soft)', fontSize: 20 }}>redo it</button>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div style={{ padding: '10px 20px max(16px, env(safe-area-inset-bottom))', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        {s.isHost ? (
          <>
            <button className="cta red" style={{ width: '100%', opacity: ready ? 1 : 0.5 }} onClick={() => (ready ? start() : toast('lock in the prize first'))}><span>START NIGHT</span><Arrow /></button>
            {!ready && <button className="hand" onClick={start} style={{ border: 'none', background: 'none', fontSize: 20, color: 'var(--muted)', minHeight: 32 }}>skip the prize, just play</button>}
          </>
        ) : (
          <p className="hand" style={{ margin: 0, fontSize: 22, textAlign: 'center' }}>{memberName(s, s.crew.hostId)} starts the night. your phone follows ♡</p>
        )}
      </div>

      <AnimatePresence>
        {showModeVote && <ModeVote key="modevote" onBack={() => go('crawl')} />}
        {writing && <MyWish key="wish" onClose={() => setWriting(false)} idea={IDEAS[Math.max(0, members.findIndex((m) => m.isMe)) % IDEAS.length]} />}
      </AnimatePresence>
    </>
  );
}

/** The pop-up before the prize screen: everyone votes on their own phone. */
function ModeVote({ onBack }: { onBack: () => void }) {
  const { s, d } = useStore();
  const p = s.prize;
  const members = s.crew.members.filter((m) => m.status === 'joined');
  const mine = p.modeVotes[s.me.username];
  const left = members.filter((m) => !s.modeVoted.includes(m.id)).map((m) => (m.isMe ? 'you' : m.name));
  const tally = MODES.map((mo) => ({ ...mo, n: s.modeTally?.[mo.id] ?? 0 }));
  const total = s.modeVoted.length;
  const decided = !!p.mode;

  return (
    <Dialog label="Vote on how the prize is decided">
      <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 32, lineHeight: 1, textAlign: 'center' }}>HOW DO WE DECIDE?</h2>
      <p className="serif-i" style={{ margin: '4px 0 12px', fontSize: 15, textAlign: 'center' }}>everybody votes on their own phone. no peeking.</p>
      {!mine && !decided ? (
        <motion.div initial={{ x: 40, opacity: 0, rotate: 3 }} animate={{ x: 0, opacity: 1, rotate: 0 }}>
          <p className="hand" style={{ margin: '0 0 10px', fontSize: 30, lineHeight: 1, color: 'var(--cherry)' }}>cast your vote →</p>
          <div style={{ display: 'grid', gap: 8 }}>
            {MODES.map((mo, i) => (
              <motion.button key={mo.id} whileTap={{ scale: 0.96 }} onClick={() => { d({ t: 'modeVote', mode: mo.id }); buzz(15); }}
                style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', textAlign: 'left', borderRadius: '14px 18px 12px 16px', border: '1px solid var(--ink)', background: 'var(--paper2)' }}>
                <span style={{ fontFamily: 'var(--anton)', fontSize: 28, width: 26, color: 'var(--cherry)' }}>{i + 1}</span>
                <span style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 20, lineHeight: 1.1 }}>{mo.title}</span>
                  <span className="serif-i" style={{ display: 'block', fontSize: 14, lineHeight: 1.2 }}>{mo.line}</span>
                </span>
                <span className="hand" style={{ position: 'absolute', right: 10, top: 2, fontSize: 17, color: 'var(--cherry)', rotate: '6deg' }}>{mo.note}</span>
              </motion.button>
            ))}
          </div>
          <Waiting names={left.filter((n) => n !== 'you')} empty="everyone else has voted. just you!" />
          <button className="hand" onClick={onBack} style={{ display: 'block', margin: '6px auto 0', border: 'none', background: 'none', fontSize: 20, color: 'var(--muted)', minHeight: 34 }}>← back to the route</button>
        </motion.div>
      ) : (
        <div>
          {!decided && (
            <motion.p initial={{ scale: 0.6, rotate: -8 }} animate={{ scale: 1, rotate: -3 }} className="hand" style={{ margin: '0 0 10px', fontSize: 28, textAlign: 'center', color: 'var(--cherry)' }}>
              you voted {MODES.find((m) => m.id === mine)?.title.toLowerCase()} ✓
            </motion.p>
          )}
          {tally.map((t, i) => (
            <div key={t.id} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: 'var(--anton)', fontSize: 18 }}>{t.title}</span>
                <span className="mono">{decided ? t.n : '?'}</span>
              </div>
              <div style={{ height: 14, border: '1.5px solid var(--ink)', borderRadius: 10, overflow: 'hidden' }}>
                <motion.div style={{ height: '100%', background: p.mode === t.id ? 'var(--cherry)' : 'var(--ink)' }} initial={{ width: 0 }} animate={{ width: decided ? `${(t.n / Math.max(1, total)) * 100}%` : 0 }} transition={{ delay: 0.2 + i * 0.3, duration: 0.9 }} />
              </div>
            </div>
          ))}
          <p className="mono" style={{ margin: 0, textAlign: 'center' }}>{total} of {members.length} voted</p>
          <AnimatePresence>
            {decided && (
              <motion.p initial={{ scale: 0.4, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} transition={{ delay: 1.2, type: 'spring', stiffness: 300, damping: 12 }} className="hand" style={{ margin: '8px 0 0', fontSize: 30, textAlign: 'center', color: 'var(--cherry)' }}>
                {p.modeTie ? 'a tie! the wagon picked ' : 'the crew picked '}{MODES.find((m) => m.id === p.mode)!.title.toLowerCase()}!
              </motion.p>
            )}
          </AnimatePresence>
          {!decided && <Waiting names={left} />}
          {!decided && s.isHost && total > 0 && left.length > 0 && (
            <button className="pill" style={{ width: '100%', marginTop: 10 }} onClick={() => { d({ t: 'countModes' }); buzz([10, 40, 10]); }}>COUNT WHAT WE’VE GOT</button>
          )}
        </div>
      )}
    </Dialog>
  );
}

/** Your wish. It goes to the server and no other phone ever receives it while sealed. */
function MyWish({ onClose, idea }: { onClose: () => void; idea: string }) {
  const { s, d } = useStore();
  const had = s.prize.wishes[s.me.username] || '';
  const [text, setText] = useState(had);
  return (
    <Dialog label="Your private wish" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; d({ t: 'wish', text }); buzz([20, 40]); onClose(); }}>
        <div style={{ textAlign: 'center' }}>
          <motion.div animate={{ rotate: [-4, 4, -4] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ display: 'inline-block' }}>
            <svg width="70" height="52" viewBox="0 0 90 66" aria-hidden="true"><rect x="3" y="3" width="84" height="60" rx="4" fill="#FFFDF7" stroke="#0E0E0E" strokeWidth="2.4" /><path d="M4 5 L45 38 L86 5" fill="none" stroke="#0E0E0E" strokeWidth="2.4" /><circle cx="45" cy="38" r="9" fill="#B3121B" /><text x="45" y="42" textAnchor="middle" fontFamily="Anton" fontSize="11" fill="#F7E8D3">B</text></svg>
          </motion.div>
          <h2 style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 28 }}>FOR YOUR EYES ONLY</h2>
        </div>
        <p className="mono" style={{ margin: '10px 0 0' }}>if you win tonight, you get…</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={idea} maxLength={60} rows={2} autoFocus aria-label="Your wish"
          style={{ width: '100%', marginTop: 8, padding: '8px 2px', border: 'none', borderBottom: '1.5px solid var(--ink)', background: 'transparent', resize: 'none', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 24, lineHeight: 1.2 }} />
        <p className="serif-i" style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted)' }}>{s.prize.mode === 'vote' ? 'the crew sees it when voting opens.' : 'nobody sees it unless it’s the prize at the end.'}</p>
        <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
          {had && <button type="button" className="pill" style={{ flex: 1 }} onClick={() => { d({ t: 'wish', text: '' }); onClose(); }}>TEAR IT UP</button>}
          <button type="submit" className="pill red" style={{ flex: 2, opacity: text.trim() ? 1 : 0.5 }}>SEAL IT ✉</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Vote mode: the wishes open up and everyone taps one on their own phone. */
function Voting() {
  const { s, d } = useStore();
  const p = s.prize;
  const members = s.crew.members.filter((m) => m.status === 'joined');
  const options = members.filter((m) => (p.wishes[m.id] || '').trim());
  const mine = p.votes[s.me.username];
  const left = members.filter((m) => !s.voted.includes(m.id)).map((m) => (m.isMe ? 'you' : m.name));
  const tally = options.map((o) => ({ id: o.id, n: s.voteTally?.[o.id] ?? 0 })).sort((a, b) => b.n - a.n);
  const total = s.voted.length;
  const counted = p.locked;

  return (
    <motion.section aria-label="Voting" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}
      style={{ margin: '18px 20px 0', padding: '16px 14px', border: '2px dashed var(--ink)', borderRadius: '22px 28px 20px 30px' }}>
      {!mine && !counted ? (
        <motion.div initial={{ x: 40, opacity: 0, rotate: 4 }} animate={{ x: 0, opacity: 1, rotate: 0 }}>
          <p className="mono" style={{ margin: 0 }}>secret ballot · one vote</p>
          <p className="hand" style={{ margin: '2px 0 10px', fontSize: 32, lineHeight: 1, color: 'var(--cherry)' }}>which one wins? →</p>
          <div style={{ display: 'grid', gap: 6 }}>
            {options.map((o) => (
              <motion.button key={o.id} whileTap={{ scale: 0.96 }} onClick={() => { d({ t: 'vote', for: o.id }); buzz(15); }}
                style={{ minHeight: 48, padding: '8px 14px', textAlign: 'left', border: '1px solid var(--ink)', borderRadius: 'var(--wob)', background: 'var(--paper2)', fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 19 }}>
                {p.wishes[o.id]}
              </motion.button>
            ))}
          </div>
          <Waiting names={left.filter((n) => n !== 'you')} empty="everyone else has voted. just you!" />
          {s.isHost && total === 0 && <button className="hand" onClick={() => d({ t: 'closeVoting' })} style={{ marginTop: 8, border: 'none', background: 'none', fontSize: 20, color: 'var(--muted)', minHeight: 34 }}>← back</button>}
        </motion.div>
      ) : (
        <div>
          <p className="mono" style={{ margin: '0 0 10px' }}>{counted ? 'the votes are in' : `you voted ✓ · ${total} of ${members.length} in`}</p>
          {tally.map((t, i) => (
            <div key={t.id} style={{ marginBottom: 8 }}>
              <p className="serif-i" style={{ margin: 0, fontSize: 17 }}>{p.wishes[t.id]} {t.id === mine && <span className="mono" style={{ fontSize: 9, color: 'var(--cherry)' }}>your vote</span>}</p>
              <div style={{ height: 14, border: '1.5px solid var(--ink)', borderRadius: 10, overflow: 'hidden' }}>
                <motion.div style={{ height: '100%', background: i === 0 ? 'var(--cherry)' : 'var(--ink)' }} initial={{ width: 0 }} animate={{ width: counted ? `${(t.n / Math.max(1, total)) * 100}%` : 0 }} transition={{ delay: 0.3 + i * 0.25, duration: 0.9 }} />
              </div>
            </div>
          ))}
          {!counted && <Waiting names={left} />}
          {!counted && s.isHost && left.length > 0 && <button className="pill" style={{ width: '100%', marginTop: 8 }} onClick={() => { d({ t: 'countVotes' }); buzz([10, 40, 10, 40, 10]); }}>COUNT WHAT WE’VE GOT</button>}
        </div>
      )}
    </motion.section>
  );
}

/** Spin mode: sealed envelopes on the wheel. It picks one and it stays sealed. */
function Wheel() {
  const { s, d } = useStore();
  const now = useNow(250);
  const p = s.prize;
  // the server picks the slice; every phone spins to the same spot
  const ids = p.spin?.options ?? s.crew.members.filter((m) => m.status === 'joined' && (p.wishes[m.id] || '').trim()).map((m) => m.id);
  const options = ids.map((id) => ({ id }));
  const n = Math.max(1, options.length);
  const slice = 360 / n;
  const idx = p.spin?.idx ?? null;
  const rot = idx == null ? 0 : 360 * 6 + (360 - (idx + 0.5) * slice) + ((((p.spin!.at % 100) / 100) - 0.5) * slice * 0.6);
  const spinning = !!p.spin && now - p.spin.at < 4300;
  const landed = p.spin && !spinning ? idx : null;
  const R = 130;
  useEffect(() => { if (landed != null) buzz([30, 60, 90]); }, [landed]);

  const spin = () => {
    if (p.spin) return;
    d({ t: 'spin' });
    buzz(10);
  };

  const pt = (deg: number, r: number) => [R + r * Math.sin((deg * Math.PI) / 180), R - r * Math.cos((deg * Math.PI) / 180)];

  return (
    <motion.section aria-label="Prize wheel" initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}
      style={{ margin: '18px 20px 0', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: R * 2, height: R * 2 + 16 }}>
        <svg width="28" height="30" viewBox="0 0 28 30" aria-hidden="true" style={{ position: 'absolute', left: R - 14, top: 0, zIndex: 2 }}>
          <path d="M3 3 Q14 0 25 3 L14 28 Z" fill="#0E0E0E" stroke="#F7E8D3" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <motion.svg width={R * 2} height={R * 2} viewBox={`0 0 ${R * 2} ${R * 2}`} style={{ position: 'absolute', top: 14 }}
          animate={{ rotate: rot }} transition={{ duration: 4.2, ease: [0.15, 0.6, 0.15, 1] }} role="img" aria-label={`Wheel with ${n} sealed wishes`}>
          {options.map((o, i) => {
            const a0 = i * slice, a1 = (i + 1) * slice;
            const [x0, y0] = pt(a0, R - 2), [x1, y1] = pt(a1, R - 2);
            const mid = a0 + slice / 2;
            const [tx, ty] = pt(mid, R * 0.6);
            const ink = SLICE_INK[i % 4];
            return (
              <g key={o.id}>
                <path d={`M${R} ${R} L${x0} ${y0} A${R - 2} ${R - 2} 0 ${slice > 180 ? 1 : 0} 1 ${x1} ${y1} Z`} fill={SLICE[i % 4]} stroke="#0E0E0E" strokeWidth="1.5" />
                <g transform={`translate(${tx} ${ty}) rotate(${mid})`}>
                  <rect x={-15} y={-10} width={30} height={20} rx={2} fill="none" stroke={ink} strokeWidth={1.8} />
                  <path d="M-14 -9 L0 3 L14 -9" fill="none" stroke={ink} strokeWidth={1.8} />
                  <circle cx={0} cy={3} r={3.4} fill="#D11A22" />
                </g>
              </g>
            );
          })}
          <circle cx={R} cy={R} r={R - 2} fill="none" stroke="#0E0E0E" strokeWidth="3" />
          <circle cx={R} cy={R} r="16" fill="#F7E8D3" stroke="#0E0E0E" strokeWidth="2" />
        </motion.svg>
      </div>
      {s.isHost || p.spin ? (
        <motion.button className="cta red" whileTap={{ scale: 0.94 }} onClick={spin} disabled={!!p.spin} style={{ marginTop: 14, minWidth: 200, justifyContent: 'center' }}>
          {landed != null ? 'LOCKED IN ♡' : spinning ? 'SPINNING…' : 'SPIN THE WHEEL'}
        </motion.button>
      ) : <p className="hand" style={{ margin: '14px 0 0', fontSize: 24 }}>{memberName(s, s.crew.hostId)} spins it. watch this space…</p>}
      <AnimatePresence>
        {landed != null && (
          <motion.p initial={{ scale: 0.5, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -3 }} className="hand" style={{ margin: '10px 0 0', fontSize: 28, color: 'var(--cherry)', textAlign: 'center', lineHeight: 1.05 }}>
            the wheel has chosen a wish.<br />it stays sealed until the winner’s crowned.
          </motion.p>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
