import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, memberName, rankOf, rankScore, useStore, walletOf } from '../store';
import { BOX_PRICE, ITEMS, RANKS, RARITY, SERIES, STASH } from '../data';
import { Placeholder } from '../ui';
import { Nav, TopBar, useNav } from '../ui';

const LINE = 'rgba(247,232,211,.35)';
const RED = '#E8433F';

export default function Stash() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const who = s.me.username;
  const [menuOpen, setMenuOpen] = useState(false);
  const [using, setUsing] = useState<string | null>(null);
  const member = s.crew.members.find((m) => m.id === who) ?? { xp: 0, nights: 0 };
  const wallet = walletOf(s);
  const { i: ri, rank, next } = rankOf(rankScore(member));
  const score = rankScore(member);
  const progress = next ? (score - rank.at) / (next.at - rank.at) : 1;
  const mine = s.coupons;
  const useC = using ? s.coupons.find((c) => c.id === using) : null;
  const useItem = useC ? STASH.find((x) => x.id === useC.item) : null;

  const buy = (id: string) => {
    const it = STASH.find((x) => x.id === id)!;
    if (wallet < it.price) { toast(`${it.price - wallet} more pts needed`); return; }
    d({ t: 'spend', pts: it.price, item: id });
    buzz([20, 40, 60]);
    toast(`${it.name.toLowerCase()} coupon added ♡`);
  };

  return (
    <div className="screen" style={{ background: 'var(--ink)', color: 'var(--paper)' }}>
      <TopBar back="dares" dark />
      <div className="scroll">
        <h1 className="h1" style={{ textAlign: 'center', fontSize: 66, transformOrigin: 'center' }}>THE STASH</h1>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 6 }}>
          <svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true"><path d="M2 4 L30 9 M4 18 L30 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          <motion.p key={who + wallet} className="serif-i" style={{ margin: 0, fontSize: 58, lineHeight: 1 }} initial={{ scale: 1.2 }} animate={{ scale: 1 }}>{wallet}<span style={{ fontSize: 20, marginLeft: 4 }}>PTS</span></motion.p>
          <svg width="34" height="22" viewBox="0 0 34 22" aria-hidden="true"><path d="M32 4 L4 9 M30 18 L4 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </div>

        {/* rank card */}
        <motion.button key={who} onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} initial={{ rotate: -3, y: 8, opacity: 0 }} animate={{ rotate: -1, y: 0, opacity: 1 }}
          style={{ position: 'relative', display: 'block', width: 'calc(100% - 40px)', margin: '16px 20px 0', padding: '14px 16px 12px', textAlign: 'left', background: 'var(--paper)', color: 'var(--ink)', border: 'none', borderRadius: '14px 18px 12px 20px' }}>
          <span className="tape" style={{ right: 18, top: -9, rotate: '6deg' }} />
          <span className="mono" style={{ display: 'block', color: 'var(--cherry)' }}>you · level {ri + 1} of 12</span>
          <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 34, lineHeight: 1.05, marginTop: 2 }}>{rank.name.toUpperCase()}</span>
          <span className="serif-i" style={{ display: 'block', fontSize: 17 }}>{rank.line}</span>
          <span aria-hidden="true" style={{ display: 'block', position: 'relative', height: 8, marginTop: 10, borderRadius: 8, border: '1.5px solid var(--ink)' }}>
            <motion.span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 8, background: 'var(--cherry)' }} initial={{ width: 0 }} animate={{ width: `${Math.max(4, progress * 100)}%` }} transition={{ duration: 0.8 }} />
          </span>
          <span style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
            <span className="mono" style={{ fontSize: 9 }}>{next ? `${next.at - score} to ${next.name}` : 'top of the menu'}</span>
            <span className="hand" style={{ fontSize: 20, color: 'var(--cherry)' }}>{menuOpen ? 'close the menu' : 'see the menu →'}</span>
          </span>
        </motion.button>
        <AnimatePresence>
          {menuOpen && (
            <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              style={{ listStyle: 'none', margin: '10px 20px 0', padding: 0, overflow: 'hidden' }}>
              <li className="mono" style={{ padding: '4px 0 8px', color: 'var(--soft)', fontSize: 9 }}>points + nights out (50 each) climb the menu</li>
              {RANKS.map((r, i) => (
                <li key={r.name} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '7px 0', borderTop: `1px solid ${LINE}`, opacity: i > ri ? 0.5 : 1 }}>
                  <span className="mono" style={{ width: 22, fontSize: 10 }}>{String(i + 1).padStart(2, '0')}</span>
                  <span style={{ flex: 1, fontFamily: 'var(--anton)', fontSize: 18, color: i === ri ? RED : 'var(--paper)' }}>{r.name.toUpperCase()}</span>
                  <span className="serif-i" style={{ fontSize: 13, color: 'var(--soft)', textAlign: 'right' }}>{i === ri ? 'you are here' : r.at + ' pts'}</span>
                </li>
              ))}
            </motion.ol>
          )}
        </AnimatePresence>

        {/* coupons they own */}
        {mine.length > 0 && (
          <>
            <p className="mono" style={{ margin: '22px 20px 8px', color: 'var(--soft)' }}>your coupons · tap to use</p>
            <div style={{ display: 'flex', gap: 10, overflowX: 'auto', padding: '4px 20px 8px' }}>
              {mine.map((c, k) => {
                const it = STASH.find((x) => x.id === c.item)!;
                return (
                  <motion.button key={c.id} layout initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: k % 2 ? 2 : -2 }} whileTap={{ scale: 0.94 }} onClick={() => setUsing(c.id)}
                    style={{ flex: 'none', width: 132, padding: '10px 10px 8px', border: `1.5px dashed ${RED}`, borderRadius: 10, background: 'rgba(232,67,63,.08)', color: 'var(--paper)', textAlign: 'left' }}>
                    <span className="mono" style={{ display: 'block', fontSize: 8, color: RED }}>good for one</span>
                    <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 18, lineHeight: 1.05, marginTop: 2 }}>{it.name.toUpperCase()}</span>
                    <span className="serif-i" style={{ display: 'block', fontSize: 12, lineHeight: 1.2, marginTop: 2 }}>{it.line}</span>
                  </motion.button>
                );
              })}
            </div>
          </>
        )}
        {s.doubleNext[who] && <p className="hand" style={{ margin: '4px 20px 0', fontSize: 22, color: RED }}>double down is on: next dare scores 2×</p>}

        {/* the shop */}
        <p className="mono" style={{ margin: '22px 20px 4px', color: 'var(--soft)' }}>coupons · show it, the crew has to honour it</p>
        <ul style={{ listStyle: 'none', margin: '0 20px', padding: 0 }}>
          {STASH.map((it) => {
            const short = wallet < it.price;
            return (
              <li key={it.id} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, borderTop: `1px solid ${LINE}` }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 21, lineHeight: 1.1 }}>{it.name.toUpperCase()}{it.power && <span className="mono" style={{ fontSize: 8, color: RED, marginLeft: 6, verticalAlign: 'middle' }}>auto</span>}</span>
                  <span className="serif-i" style={{ display: 'block', fontSize: 15, color: 'var(--soft)' }}>{it.line}</span>
                </span>
                <motion.button whileTap={{ scale: 0.92 }} onClick={() => buy(it.id)} aria-label={`Buy ${it.name} for ${it.price} points`}
                  style={{ flex: 'none', minWidth: 78, minHeight: 40, padding: '0 10px', borderRadius: 'var(--wob)', border: `1.5px solid ${short ? LINE : 'var(--paper)'}`, background: short ? 'transparent' : 'var(--paper)', color: short ? 'var(--soft)' : 'var(--ink)', fontFamily: 'var(--mono)', fontWeight: 700, fontSize: 12 }}>
                  {it.price} PTS
                </motion.button>
              </li>
            );
          })}
        </ul>

        {(
          <motion.button whileTap={{ scale: 0.97, rotate: -2 }} onClick={() => go('blindbox', 'unpacking the crate')}
            style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, width: 'calc(100% - 40px)', margin: '22px 20px 0', padding: '10px 14px', minHeight: 84, border: 'none', borderRadius: '14px 18px 12px 20px', rotate: '-1.2deg', color: '#5B3A33', textAlign: 'left', background: '#FBF3EA', backgroundImage: 'repeating-linear-gradient(0deg, rgba(196,54,54,.12) 0 8px, transparent 8px 16px), repeating-linear-gradient(90deg, rgba(196,54,54,.12) 0 8px, transparent 8px 16px)' }}>
            <span className="tape" style={{ left: -10, top: -6, rotate: '-24deg' }} />
            <motion.img src="/art/items/box_last.png" alt="" style={{ height: 70, imageRendering: 'pixelated' }} animate={{ rotate: [-4, 4, -4] }} transition={{ duration: 1.4, repeat: Infinity }} />
            <img src="/art/items/box_smoke.png" alt="" style={{ height: 62, marginLeft: -26, rotate: '6deg', imageRendering: 'pixelated' }} />
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontFamily: 'var(--hand)', fontSize: 30, lineHeight: 1, color: 'var(--cherry)' }}>blind boxes!</span>
              <span className="mono" style={{ display: 'block', fontSize: 9, letterSpacing: '.06em' }}>{BOX_PRICE} PTS · LAST CALL + SMOKE BREAK</span>
            </span>
            <span style={{ fontFamily: 'var(--hand)', fontSize: 32, color: 'var(--cherry)' }}>→</span>
          </motion.button>
        )}
        {(
          <button onClick={() => go('catalog')} style={{ display: 'block', margin: '10px auto 0', minHeight: 40, padding: '0 14px', border: 'none', background: 'none', color: 'var(--paper)', fontFamily: 'var(--hand)', fontSize: 22, textDecorationLine: 'underline', textUnderlineOffset: 4 }}>
            see what's in the boxes ({s.pets.length}/{ITEMS.length})
          </button>
        )}

        {s.pets.length > 0 && <Inventory />}
        <div style={{ height: 24 }} />
      </div>
      <Nav dark />

      {/* use a coupon */}
      <AnimatePresence>
        {useC && useItem && (
          <motion.div className="screen" style={{ background: 'rgba(14,14,14,.8)', zIndex: 60, alignItems: 'center', justifyContent: 'center', padding: 24 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setUsing(null)}>
            <motion.div role="dialog" aria-modal="true" aria-label={'Use ' + useItem.name} onClick={(e) => e.stopPropagation()} initial={{ scale: 0.7, rotate: -8 }} animate={{ scale: 1, rotate: -2 }}
              style={{ position: 'relative', width: '100%', background: 'var(--paper)', color: 'var(--ink)', padding: '24px 20px 18px', borderRadius: 12, border: '2px dashed var(--cherry)', textAlign: 'center' }}>
              <p className="mono" style={{ margin: 0, color: 'var(--cherry)' }}>coupon · {memberName(s, useC.who)}</p>
              <p style={{ margin: '6px 0 2px', fontFamily: 'var(--anton)', fontSize: 40, lineHeight: 1 }}>{useItem.name.toUpperCase()}</p>
              <p className="serif-i" style={{ margin: '0 0 18px', fontSize: 19 }}>{useItem.line}</p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="pill" style={{ flex: 1 }} onClick={() => setUsing(null)}>SAVE IT</button>
                <button className="pill red" style={{ flex: 1 }} onClick={() => {
                  d({ t: 'useCoupon', id: useC.id });
                  buzz([30, 30, 80]);
                  toast(useItem.power === 'double' ? 'next dare scores 2×!' : 'redeemed! the crew must obey');
                  setUsing(null);
                }}>USE IT NOW</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** One item in your hand, everything else on the shelf. Tap the shelf to swap. */
function Inventory() {
  const { s, d } = useStore();
  const { toast } = useNav();
  const held = s.pet ? ITEMS.find((x) => x.id === s.pet) ?? null : null;
  // every copy you own that isn't in your hand sits on the shelf
  const shelf = ITEMS.flatMap((it) => {
    const n = (s.items[it.id] ?? 0) - (it.id === s.pet ? 1 : 0);
    return n > 0 ? [{ it, n }] : [];
  });
  const equip = (id: string | null) => {
    d({ t: 'setPet', pet: id });
    buzz(12);
    toast(id ? 'holding the ' + ITEMS.find((x) => x.id === id)!.name.toLowerCase() : 'hands free');
  };
  return (
    <section aria-label="Your inventory" style={{ margin: '22px 20px 0' }}>
      <p className="mono" style={{ margin: '0 0 8px', color: 'var(--soft)' }}>in your hand</p>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 14, padding: '10px 14px', border: `1.5px solid ${RED}`, borderRadius: '16px 20px 14px 22px', background: 'rgba(232,67,63,.08)' }}>
        <Placeholder name={s.me.name || 'you'} h={130} pet={s.pet} look={s.look} />
        <div style={{ flex: 1, minWidth: 0 }}>
          {held ? (
            <>
              <span style={{ display: 'inline-block', padding: '1px 8px', borderRadius: 4, background: RARITY[held.rarity].color, color: '#FFF6EC', fontFamily: 'var(--mono)', fontSize: 9, letterSpacing: '.12em' }}>{RARITY[held.rarity].stars} {RARITY[held.rarity].label.toUpperCase()}</span>
              <p style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontSize: 24, lineHeight: 1 }}>{held.name.toUpperCase()}</p>
              <p className="serif-i" style={{ margin: '2px 0 0', fontSize: 14, color: 'var(--soft)' }}>{held.trait}</p>
              <button className="hand" onClick={() => equip(null)} style={{ marginTop: 4, padding: 0, border: 'none', background: 'none', color: 'var(--soft)', fontSize: 19, minHeight: 30, textDecorationLine: 'underline', textUnderlineOffset: 3 }}>put it on the shelf</button>
            </>
          ) : <p className="serif-i" style={{ margin: 0, fontSize: 16 }}>empty-handed. tap something on your shelf to hold it.</p>}
        </div>
      </div>

      <p className="mono" style={{ margin: '18px 0 0', color: 'var(--soft)' }}>your shelf · {shelf.reduce((a, x) => a + x.n, 0)} item{shelf.reduce((a, x) => a + x.n, 0) === 1 ? '' : 's'} · tap to swap</p>
      {shelf.length === 0 ? (
        <p className="serif-i" style={{ margin: '6px 0 0', fontSize: 15, opacity: 0.7 }}>nothing on the shelf yet. dupes and swaps land here.</p>
      ) : (
        <div style={{ position: 'relative', marginTop: 8 }}>
          {/* wooden shelf rows */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0 6px' }}>
            {shelf.map(({ it, n }, i) => (
              <motion.button key={it.id} onClick={() => equip(it.id)} aria-label={`Hold the ${it.name}${n > 1 ? `, you have ${n}` : ''}`}
                initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.04 }} whileTap={{ scale: 0.9, rotate: -6 }}
                style={{ position: 'relative', height: 96, padding: '6px 2px 14px', border: 'none', background: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', color: 'var(--paper)', borderBottom: `6px solid ${SERIES[it.series].ink === '#2E3438' ? '#6B5444' : '#7A4B32'}`, boxShadow: '0 6px 0 -2px rgba(0,0,0,.35)' }}>
                <motion.img src={it.img} alt="" animate={{ y: [0, -3, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.2 }} style={{ maxHeight: 58, maxWidth: '90%', objectFit: 'contain', imageRendering: 'pixelated' }} />
                <span style={{ position: 'absolute', left: 4, top: 2, width: 7, height: 7, borderRadius: '50%', background: RARITY[it.rarity].color, boxShadow: it.rarity === 'secret' || it.rarity === 'rare' ? `0 0 6px ${RARITY[it.rarity].color}` : 'none' }} aria-hidden="true" />
                {n > 1 && <span className="mono" style={{ position: 'absolute', right: 2, top: 0, fontSize: 9, background: RED, color: '#fff', borderRadius: 999, padding: '1px 5px' }}>×{n}</span>}
                <span style={{ position: 'absolute', bottom: -2, fontFamily: 'var(--gaegu)', fontSize: 11, whiteSpace: 'nowrap' }}>{it.name.split(' ')[0]}</span>
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
