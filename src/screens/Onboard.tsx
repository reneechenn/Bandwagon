import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../store';
import { USERNAME_RE, cleanUsername, logIn, logOut, signUp } from '../net';
import { Arrow, Header, Placeholder, useNav } from '../ui';
import { AvatarCreator } from '../AvatarCreator';

const field = { width: '100%', height: 50, border: 'none', borderBottom: '1.5px solid var(--ink)', background: 'transparent', fontFamily: 'var(--hand)', fontSize: 30 } as const;

/** Sign up / log in, or your profile once you're in. */
export default function Onboard() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const signedIn = !!s.me.username;
  const [mode, setMode] = useState<'join' | 'login'>('join');
  const [name, setName] = useState(s.me.name);
  useEffect(() => { if (s.me.name) setName(s.me.name); }, [s.me.name]);
  const [via, setVia] = useState<'email' | 'phone'>('email');
  const [contact, setContact] = useState('');
  const [login, setLogin] = useState('');
  const [edit, setEdit] = useState(false);
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const u = cleanUsername(user);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'join') {
        if (!contact.trim()) throw new Error(via === 'email' ? 'add your email' : 'add your phone number');
        if (!USERNAME_RE.test(u)) throw new Error('usernames are 3–15 letters, numbers, _ or .');
        if (!name.trim()) throw new Error('what should the crew call you?');
        await signUp(contact, u, name, pass);
        go('crew', 'saving your spot');
      } else {
        await logIn(login, pass);
        go('crew', 'welcome back');
      }
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (signedIn) {
    return (
      <>
        <div className="topbar"><button className="iconbtn" aria-label="Back" onClick={() => go('crew')}><Arrow dir="left" w={22} /></button><span className="brand">BANDWAGON</span><span style={{ width: 44 }} /></div>
        <Header title="YOU" side={'YOUR\nPROFILE'} />
        <div className="scroll" style={{ padding: '0 20px' }}>
          <section aria-label="Your character" style={{ position: 'relative', marginTop: 10, padding: '26px 16px 18px', border: '2px dashed var(--ink)', borderRadius: '28px 34px 26px 38px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
            <span className="tape" style={{ left: 30, top: -10, rotate: '-8deg' }} />
            <Placeholder name={s.me.name || 'you'} h={180} pet={s.pet} look={s.look} />
            <button className="pill" onClick={() => setEdit(true)} style={{ marginTop: 8 }}>EDIT CHARACTER ✎</button>
          </section>
          <p className="mono" style={{ margin: '20px 0 2px' }}>username</p>
          <p style={{ margin: 0, fontFamily: 'var(--anton)', fontSize: 30 }}>@{s.me.username}</p>
          <p className="serif-i" style={{ margin: '2px 0 0', fontSize: 14, color: 'var(--muted)' }}>friends add you with this.</p>
          {s.me.contact && <><p className="mono" style={{ margin: '16px 0 2px' }}>{s.me.contact.includes('@') ? 'email' : 'phone'}</p><p style={{ margin: 0, fontFamily: 'var(--mono)', fontSize: 16 }}>{s.me.contact}</p></>}
          <label style={{ display: 'block', marginTop: 18 }}>
            <span className="mono" style={{ display: 'block', marginBottom: 2 }}>what the crew calls you</span>
            <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => d({ t: 'onboard', name: name.trim() || s.me.name })} maxLength={14} style={field} />
          </label>
        </div>
        <div style={{ padding: '14px 20px max(20px, env(safe-area-inset-bottom))', display: 'flex', gap: 10 }}>
          <button className="pill" style={{ flex: 1 }} onClick={() => { logOut(); toast('logged out'); }}>LOG OUT</button>
          <button className="cta" style={{ flex: 2 }} onClick={() => { if (name.trim() && name.trim() !== s.me.name) d({ t: 'onboard', name: name.trim() }); go('crew'); }}><span>DONE</span><Arrow /></button>
        </div>
        <AnimatePresence>
          {edit && <AvatarCreator key="ac" name={s.me.name} initial={s.look} onClose={() => setEdit(false)} onSave={(look) => { d({ t: 'look', look }); setEdit(false); toast('looking good ♡'); }} />}
        </AnimatePresence>
      </>
    );
  }

  return (
    <>
      <div className="topbar"><span style={{ width: 44 }} /><span className="brand">BANDWAGON</span><span style={{ width: 44 }} /></div>
      <div style={{ textAlign: 'center', padding: '4px 20px 0' }}>
        <p style={{ margin: 0, fontFamily: 'var(--script)', fontSize: 64, lineHeight: 1, color: 'var(--cherry)' }}>Bandwagon</p>
        <p className="mono" style={{ margin: '4px 0 0' }}>the bar crawl game</p>
      </div>
      <form className="scroll" onSubmit={submit} style={{ padding: '0 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
          <Placeholder name={mode === 'join' ? name.trim() || 'you' : 'you'} h={120} />
        </div>
        <div role="tablist" aria-label="Sign up or log in" style={{ display: 'flex', gap: 6, justifyContent: 'center', margin: '16px 0 4px' }}>
          {([['join', 'NEW HERE'], ['login', 'LOG IN']] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => { setMode(k); setErr(''); }}
              style={{ minHeight: 38, padding: '0 16px', borderRadius: 999, fontFamily: 'var(--anton)', fontSize: 16, letterSpacing: '.06em', background: mode === k ? 'var(--ink)' : 'transparent', color: mode === k ? 'var(--paper)' : 'var(--ink)', border: '1.5px solid var(--ink)' }}>{label}</button>
          ))}
        </div>
        {mode === 'join' ? (
          <>
            <p className="mono" style={{ margin: '14px 0 0' }}>sign up with</p>
            <div role="radiogroup" aria-label="Sign up with" style={{ display: 'flex', gap: 0, marginTop: 6, border: '1.5px solid var(--ink)', borderRadius: 999, overflow: 'hidden' }}>
              {(['email', 'phone'] as const).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={via === k} onClick={() => { setVia(k); setContact(''); setErr(''); }}
                  style={{ flex: 1, minHeight: 40, border: 'none', background: via === k ? 'var(--cherry)' : 'transparent', color: via === k ? 'var(--paper)' : 'var(--ink)', fontFamily: 'var(--anton)', fontSize: 15, letterSpacing: '.08em' }}>
                  {k === 'email' ? '✉ EMAIL' : '☏ PHONE'}
                </button>
              ))}
            </div>
            <label style={{ display: 'block', marginTop: 8 }}>
              <span className="sr-only">{via === 'email' ? 'Email' : 'Phone number'}</span>
              <input key={via} value={contact} onChange={(e) => setContact(e.target.value)} type={via === 'email' ? 'email' : 'tel'} inputMode={via === 'email' ? 'email' : 'tel'}
                placeholder={via === 'email' ? 'you@email.com' : '+1 555 123 4567'} autoComplete={via === 'email' ? 'email' : 'tel'} autoCapitalize="none" spellCheck={false}
                style={{ ...field, fontFamily: 'var(--mono)', fontSize: 18 }} />
            </label>
            <label style={{ display: 'block', marginTop: 14 }}>
              <span className="mono" style={{ display: 'block' }}>pick a username</span>
              <span style={{ display: 'flex', alignItems: 'baseline' }}>
                <span style={{ fontFamily: 'var(--hand)', fontSize: 30, color: 'var(--cherry)' }}>@</span>
                <input value={user} onChange={(e) => setUser(e.target.value)} placeholder="yourname" maxLength={16} autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" style={field} />
              </span>
              {user && !USERNAME_RE.test(u) && <span className="serif-i" style={{ fontSize: 13, color: 'var(--cherry)' }}>3–15 letters, numbers, _ or .</span>}
            </label>
            <label style={{ display: 'block', marginTop: 14 }}>
              <span className="mono" style={{ display: 'block' }}>what does the crew call you?</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="your name" maxLength={14} autoComplete="nickname" style={field} />
            </label>
          </>
        ) : (
          <label style={{ display: 'block', marginTop: 14 }}>
            <span className="mono" style={{ display: 'block' }}>username, email or phone</span>
            <input value={login} onChange={(e) => setLogin(e.target.value)} placeholder="@yourname" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" style={{ ...field, fontSize: 26 }} />
          </label>
        )}
        <label style={{ display: 'block', marginTop: 14 }}>
          <span className="mono" style={{ display: 'block' }}>{mode === 'join' ? 'set a password' : 'password'}</span>
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={mode === 'join' ? '6+ characters' : ''} autoComplete={mode === 'join' ? 'new-password' : 'current-password'} style={{ ...field, fontFamily: 'var(--mono)', fontSize: 18 }} />
        </label>
        <AnimatePresence>{err && <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="hand" style={{ margin: '10px 0 0', fontSize: 22, color: 'var(--cherry)' }}>{err}</motion.p>}</AnimatePresence>
        <p className="serif-i" style={{ fontSize: 13, color: 'var(--muted)', margin: '14px 0 8px' }}>21+ only. play nice: nobody gets touched without a yes, nobody drives.</p>
        <button className="cta red" type="submit" disabled={busy} style={{ width: '100%', margin: '6px 0 24px' }}>
          <span>{busy ? '…' : mode === 'join' ? 'NEXT' : 'LOG IN'}</span><Arrow />
        </button>
      </form>
    </>
  );
}
