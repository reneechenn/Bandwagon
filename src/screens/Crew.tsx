import { useEffect, useState } from 'react';
import { shareText } from '../native';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, memberName, useStore } from '../store';
import { USERNAME_RE, cleanUsername } from '../net';
import { Arrow, Header, Placeholder, TopBar, useNav } from '../ui';

export default function Crew() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const [adding, setAdding] = useState('');
  const [err, setErr] = useState('');
  const [handover, setHandover] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [code, setCode] = useState('');
  const [crewName, setCrewName] = useState(s.crew.name);
  useEffect(() => setCrewName(s.crew.name), [s.crew.name]);
  const joined = s.crew.members.filter((m) => m.status === 'joined');
  const n = s.crew.members.length;
  const h = n <= 3 ? 190 : n <= 5 ? 150 : 118;
  const host = s.crew.members.find((m) => m.id === s.crew.hostId) ?? s.crew.members[0] ?? { id: s.crew.hostId };
  const inviteText = `Hop on the wagon: join "${s.crew.name}" on Bandwagon with code ${s.crew.code}`;

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    const u = cleanUsername(adding);
    if (!u) return;
    if (!USERNAME_RE.test(u)) { setErr('usernames are 3–15 letters, numbers, _ or .'); return; }
    if (u === s.me.username) { setErr('that’s you!'); return; }
    if (s.crew.members.some((m) => m.username === u)) { setErr('@' + u + ' is already in'); return; }
    if (n >= 8) { setErr('8 is the wagon limit'); return; }
    d({ t: 'invite', username: u });
    setAdding('');
    buzz();
  };

  const joinCode = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c.length !== 6) { setErr('codes are 6 letters'); return; }
    d({ t: 'join', code: c });
    setCode('');
    buzz();
  };

  const share = async () => {
    buzz();
    try {
      if (!(await shareText('Hop on the wagon', inviteText))) { await navigator.clipboard.writeText(inviteText); toast('invite copied ♡'); }
    } catch { /* cancelled */ }
  };

  return (
    <>
      <TopBar right={<button className="iconbtn hand" style={{ fontSize: 22, width: 'auto', padding: '0 8px' }} onClick={() => go('onboard')}>@{s.me.username}</button>} />
      <Header title="WHO’S IN?" side={'BUILD\nYOUR CREW\nFOR TONIGHT'} />
      <div className="scroll">
        <AnimatePresence>
          {s.invites.map((inv) => (
            <motion.div key={inv.crewId} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} style={{ overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '4px 20px 8px', padding: '10px 12px', background: 'var(--cherry)', color: 'var(--paper)', borderRadius: '14px 18px 12px 16px', rotate: '-0.6deg' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="mono" style={{ display: 'block', color: 'var(--paper)', opacity: 0.8 }}>{inv.host} invited you</span>
                  <span className="hand" style={{ display: 'block', fontSize: 26, lineHeight: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.crewName}</span>
                </span>
                <button className="hand" onClick={() => d({ t: 'decline', crewId: inv.crewId })} style={{ border: 'none', background: 'none', color: 'var(--paper)', fontSize: 20, minHeight: 36 }}>nah</button>
                <button className="pill" onClick={() => { d({ t: 'accept', crewId: inv.crewId }); buzz([20, 40, 20]); }} style={{ background: 'var(--paper)', color: 'var(--ink)', borderColor: 'var(--paper)', minHeight: 36 }}>HOP ON</button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div style={{ position: 'relative', height: 250, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 4, padding: '0 30px' }}>
          <input aria-label="Crew name" value={crewName} onChange={(e) => setCrewName(e.target.value)} onBlur={() => crewName.trim() && crewName !== s.crew.name && d({ t: 'crewName', name: crewName.trim() })} maxLength={20}
            style={{ position: 'absolute', left: 18, top: 0, border: 'none', background: 'transparent', fontFamily: 'var(--hand)', fontSize: 34, color: 'var(--cherry)', rotate: '-4deg', width: 220 }} />
          <p className="hand" aria-hidden="true" style={{ position: 'absolute', right: 20, top: 6, margin: 0, fontSize: 20, rotate: '6deg' }}>tap us ♡</p>
          <AnimatePresence>
            {s.crew.members.map((m, i) => (
              <motion.div key={m.id} layout initial={{ y: 60, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: m.status === 'invited' ? 0.55 : 1, scale: 1 }} exit={{ y: 40, opacity: 0, scale: 0.6 }} transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                style={{ position: 'relative' }}>
                {m.id === host.id && (
                  <motion.span aria-label="host" initial={{ y: -10, opacity: 0 }} animate={{ y: [0, -3, 0], opacity: 1 }} transition={{ duration: 2, repeat: Infinity }}
                    style={{ position: 'absolute', left: 0, right: 0, top: h * 0.2, textAlign: 'center', fontSize: Math.round(h * 0.13), color: 'var(--cherry)', zIndex: 2 }}>♛</motion.span>
                )}
                <Placeholder name={m.name} h={h} idx={i} pet={m.pet} look={m.look} />
                {m.status === 'invited' && <span className="mono" style={{ position: 'absolute', left: -6, right: -6, bottom: -14, textAlign: 'center', fontSize: 8 }}>invited</span>}
                {!m.isMe && s.isHost && (
                  <button aria-label={'Remove ' + m.name} onClick={() => d({ t: 'removeMember', id: m.id })}
                    style={{ position: 'absolute', top: h * 0.28, right: -8, width: 24, height: 24, borderRadius: '50%', border: '1.5px solid var(--ink)', background: 'var(--paper)', fontSize: 13, lineHeight: 1, zIndex: 3 }}>×</button>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <hr className="rule" style={{ margin: '18px 20px 0' }} />

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '10px 20px 0' }}>
          <span className="mono" style={{ flex: 1 }}>♛ host: <span style={{ color: 'var(--cherry)' }}>{memberName(s, host.id)}</span></span>
          {s.isHost && <button className="hand" onClick={() => setHandover(true)} disabled={joined.length < 2} style={{ border: 'none', background: 'none', fontSize: 22, color: joined.length < 2 ? 'var(--muted)' : 'var(--cherry)', minHeight: 36, textDecorationLine: 'underline', textUnderlineOffset: 4 }}>hand it over</button>}
        </div>

        <form onSubmit={add} style={{ display: 'flex', gap: 8, margin: '6px 20px 0', alignItems: 'flex-end' }}>
          <span style={{ fontFamily: 'var(--hand)', fontSize: 28, color: 'var(--cherry)', paddingBottom: 6 }}>@</span>
          <input value={adding} onChange={(e) => { setAdding(e.target.value); setErr(''); }} placeholder="friend’s username" maxLength={16} aria-label="Friend’s username" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            style={{ flex: 1, minWidth: 0, height: 44, border: 'none', borderBottom: '1.5px dashed var(--ink)', background: 'transparent', fontFamily: 'var(--hand)', fontSize: 26 }} />
          <button className="pill" type="submit" disabled={n >= 8}>+ ADD</button>
        </form>
        {err && <p role="alert" className="hand" style={{ margin: '4px 20px 0', fontSize: 20, color: 'var(--cherry)' }}>{err}</p>}

        {/* invite by group name + code */}
        <motion.section aria-label="Invite code" initial={{ rotate: 0 }} animate={{ rotate: -1 }}
          style={{ position: 'relative', margin: '20px 20px 0', padding: '16px 16px 14px', background: 'var(--ink)', color: 'var(--paper)', borderRadius: '16px 20px 14px 22px' }}>
          <span className="tape" style={{ right: 24, top: -9, rotate: '6deg' }} />
          <p className="mono" style={{ margin: 0, color: '#E8433F' }}>or invite with a code</p>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, marginTop: 4 }}>
            <span className="hand" style={{ fontSize: 26, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.crew.name}</span>
            <motion.span key={s.crew.code} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} style={{ fontFamily: 'var(--anton)', fontSize: 34, letterSpacing: '.14em' }}>{s.crew.code}</motion.span>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <button onClick={share} style={{ flex: 1, minHeight: 42, border: 'none', borderRadius: 'var(--wob)', background: 'var(--cherry)', color: 'var(--paper)', fontFamily: 'var(--anton)', fontSize: 17, letterSpacing: '.06em' }}>SHARE INVITE</button>
            {s.isHost && <button onClick={() => { d({ t: 'newCode' }); buzz(); }} style={{ minHeight: 42, padding: '0 12px', border: '1px solid rgba(247,232,211,.5)', borderRadius: 'var(--wob)', background: 'transparent', color: 'var(--paper)', fontFamily: 'var(--hand)', fontSize: 20 }}>new code</button>}
          </div>
        </motion.section>

        <form onSubmit={joinCode} style={{ display: 'flex', gap: 8, margin: '18px 20px 0', alignItems: 'flex-end' }}>
          <span className="mono" style={{ paddingBottom: 12, flex: 'none' }}>got a code?</span>
          <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(''); }} placeholder="ABC123" maxLength={6} aria-label="Crew code" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
            style={{ flex: 1, minWidth: 0, height: 44, border: 'none', borderBottom: '1.5px dashed var(--ink)', background: 'transparent', fontFamily: 'var(--anton)', fontSize: 24, letterSpacing: '.14em' }} />
          <button className="pill" type="submit">JOIN</button>
        </form>

        <p className="mono" style={{ margin: '20px 20px 8px' }}>crawl type</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '0 20px' }}>
          {([['regular', 'Regular crew', 'your go-to group (saved)'], ['tonight', 'Tonight only', 'a one-night lineup']] as const).map(([v, label, sub]) => {
            const on = s.crew.type === v;
            return (
              <motion.button key={v} whileTap={{ scale: 0.96 }} aria-pressed={on} disabled={!s.isHost} onClick={() => d({ t: 'crewType', v })}
                style={{ minHeight: 74, padding: '10px 12px', borderRadius: '14px 18px 12px 16px', background: 'transparent', textAlign: 'left', border: on ? '1.8px solid var(--marker)' : '1px solid var(--ink)' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--serif)', fontSize: 20 }}>
                  <span style={{ width: 14, height: 14, borderRadius: '50%', flex: 'none', border: on ? '4px solid var(--marker)' : '1.5px solid var(--ink)' }} />{label}
                </span>
                <span className="mono" style={{ display: 'block', marginTop: 4, paddingLeft: 22, fontSize: 9, color: 'var(--muted)' }}>{sub}</span>
              </motion.button>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '16px 20px 24px', borderTop: '1px solid var(--ink)', paddingTop: 10 }}>
          <button className="hand" onClick={() => go('memories')} style={{ border: 'none', background: 'none', fontSize: 24, minHeight: 40 }}>our memories ({s.memories.length}) →</button>
          <button className="mono" onClick={() => setConfirmNew(true)} style={{ border: 'none', background: 'none', minHeight: 40, color: 'var(--muted)' }}>new crew</button>
        </div>
      </div>
      <div style={{ padding: '10px 20px max(20px, env(safe-area-inset-bottom))' }}>
        <button className="cta red" style={{ width: '100%' }} onClick={() => go('crawl')}><span>HOP ON</span><Arrow /></button>
      </div>

      <AnimatePresence>
        {(handover || confirmNew) && (
          <motion.div className="screen" style={{ background: 'rgba(14,14,14,.55)', zIndex: 60, alignItems: 'center', justifyContent: 'center', padding: 24 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setHandover(false); setConfirmNew(false); }}>
            <motion.div role="dialog" aria-modal="true" aria-label={handover ? 'Hand over host' : 'Start a new crew'} onClick={(e) => e.stopPropagation()} initial={{ y: 40, rotate: -3 }} animate={{ y: 0, rotate: -1 }}
              style={{ background: 'var(--paper)', padding: '22px 20px', borderRadius: '18px 22px 16px 24px', width: '100%', textAlign: 'center' }}>
              {handover ? (
                <>
                  <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 34 }}>PASS THE CROWN ♛</h2>
                  <p className="serif-i" style={{ fontSize: 16, margin: '6px 0 14px' }}>the host starts the night, moves the wagon to the next bar and ends it.</p>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {joined.filter((m) => m.id !== host.id).map((m) => (
                      <button key={m.id} className="pill" onClick={() => { d({ t: 'host', id: m.id }); setHandover(false); buzz([20, 40, 20]); toast(`${memberName(s, m.id)} ${m.isMe ? 'are' : 'is'} the host now ♛`); }}>
                        {m.isMe ? 'me' : m.name}{m.username ? ` · @${m.username}` : ''}
                      </button>
                    ))}
                  </div>
                  <button className="hand" onClick={() => setHandover(false)} style={{ marginTop: 10, border: 'none', background: 'none', fontSize: 20, minHeight: 36 }}>keep it</button>
                </>
              ) : (
                <>
                  <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 34 }}>START A NEW CREW?</h2>
                  <p className="serif-i" style={{ fontSize: 16, margin: '6px 0 14px' }}>you’ll leave this crew and get a new code and a freshly shuffled dare deck. you’ll be the host.</p>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button className="pill" style={{ flex: 1 }} onClick={() => setConfirmNew(false)}>CANCEL</button>
                    <button className="pill red" style={{ flex: 1 }} onClick={() => { d({ t: 'newCrew', crewType: s.crew.type }); setConfirmNew(false); toast('fresh crew, fresh deck'); }}>NEW CREW</button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
