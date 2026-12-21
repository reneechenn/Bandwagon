import { motion } from 'framer-motion';
import { buzz, useStore } from '../store';
import { BOX_PRICE, ITEMS, RARITIES, RARITY, SERIES, itemOdds, type SeriesId } from '../data';
import { useNav } from '../ui';

const INK = '#2B1A17';

export default function Catalog() {
  const { s } = useStore();
  const { go } = useNav();
  const total = ITEMS.length;
  const got = ITEMS.filter((p) => s.pets.includes(p.id)).length;

  return (
    <div className="screen" style={{ background: '#FBF3EA', color: INK }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'max(8px, env(safe-area-inset-top)) 8px 0' }}>
        <button className="iconbtn" aria-label="Back to the blind boxes" onClick={() => go('blindbox')}>
          <svg width="20" height="14" viewBox="0 0 22 14" aria-hidden="true"><path d="M21 7 H2 M8 1 L2 7 L8 13" fill="none" stroke={INK} strokeWidth="1.6" /></svg>
        </button>
        <span className="mono">{got} / {total} collected</span>
        <span style={{ width: 44 }} />
      </div>
      <div className="scroll">
        <div style={{ textAlign: 'center', padding: '4px 20px 0' }}>
          <p className="mono" style={{ margin: 0 }}>bandwagon blind boxes</p>
          <h1 style={{ margin: '2px 0 0', fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 48, lineHeight: 1 }}>THE CATALOG</h1>
          <p className="serif-i" style={{ margin: '6px 0 0', fontSize: 16 }}>every box holds one thing your character can carry. {BOX_PRICE} pts a box.</p>
          <div aria-hidden="true" style={{ height: 8, margin: '10px 30px 0', border: `1.5px solid ${INK}`, borderRadius: 8, overflow: 'hidden' }}>
            <motion.div style={{ height: '100%', background: '#8E1B22' }} initial={{ width: 0 }} animate={{ width: `${(got / total) * 100}%` }} transition={{ duration: 0.8 }} />
          </div>
        </div>
        {(['last', 'smoke'] as SeriesId[]).map((k, n) => <Series key={k} id={k} n={n + 1} owned={s.pets} />)}
        <div style={{ margin: '18px 20px 24px', padding: '12px 14px', border: `1.5px dashed ${INK}`, borderRadius: 12 }}>
          <p className="mono" style={{ margin: '0 0 6px' }}>the odds, per box</p>
          {RARITIES.map((r) => (
            <div key={r} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 26 }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: RARITY[r].color }} />
              <span style={{ flex: 1, fontFamily: 'var(--anton)', fontSize: 15, letterSpacing: '.04em' }}>{RARITY[r].stars} {RARITY[r].label.toUpperCase()}</span>
              <span className="mono">{RARITY[r].odds}%</span>
            </div>
          ))}
          <p className="serif-i" style={{ margin: '6px 0 0', fontSize: 13 }}>each crew shares one tray of each collection. 6 boxes, restocked every 2 hours.</p>
        </div>
      </div>
      <div style={{ padding: '10px 20px max(16px, env(safe-area-inset-bottom))', background: '#FBF3EA', borderTop: `2px solid ${INK}` }}>
        <motion.button whileTap={{ scale: 0.96 }} onClick={() => go('blindbox')}
          style={{ width: '100%', height: 56, border: `2.5px solid ${INK}`, borderRadius: 14, background: '#8E1B22', color: '#FFF6EC', fontFamily: 'var(--anton)', fontSize: 22, letterSpacing: '.06em', boxShadow: `0 4px 0 ${INK}` }}>
          OPEN A BOX · {BOX_PRICE} PTS
        </motion.button>
      </div>
    </div>
  );
}

function Series({ id, n, owned }: { id: SeriesId; n: number; owned: string[] }) {
  const th = SERIES[id];
  const list = ITEMS.filter((p) => p.series === id);
  return (
    <section aria-label={th.name} style={{ marginTop: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', background: th.ink, color: '#FFF6EC' }}>
        <img src={th.box} alt="" style={{ height: 56, imageRendering: 'pixelated' }} />
        <div style={{ flex: 1 }}>
          <p className="mono" style={{ margin: 0, color: th.soft }}>collection 0{n}</p>
          <h2 style={{ margin: 0, fontFamily: 'var(--anton)', fontWeight: 400, fontSize: 30, lineHeight: 1 }}>{th.name.toUpperCase()}</h2>
        </div>
        <span style={{ fontFamily: 'var(--anton)', fontSize: 18 }}>{list.filter((p) => owned.includes(p.id)).length}/{list.length}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, padding: '12px 16px 0' }}>
        {list.map((p, i) => {
          const has = owned.includes(p.id);
          const r = RARITY[p.rarity];
          const hidden = p.rarity === 'secret' && !has;
          return (
            <motion.button key={p.id} onClick={() => buzz(8)} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.04 }} whileTap={{ scale: 0.95, rotate: -2 }}
              style={{ position: 'relative', padding: '12px 8px 10px', borderRadius: 12, background: '#FFFDF8', border: `2px solid ${th.ink}`, boxShadow: `3px 3px 0 ${th.ink}`, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', color: INK }}>
              <motion.img src={p.img} alt={p.name} animate={{ y: [0, -4, 0] }} transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.3 }}
                style={{ height: 96, maxWidth: '100%', objectFit: 'contain', imageRendering: 'pixelated', filter: hidden ? 'brightness(0) opacity(.75)' : has ? 'none' : 'grayscale(1) opacity(.4)' }} />
              <span style={{ marginTop: 6, padding: '1px 8px', borderRadius: 4, background: r.color, color: '#FFF6EC', fontFamily: 'var(--mono)', fontSize: 8, letterSpacing: '.12em', boxShadow: p.rarity === 'secret' ? `0 0 10px ${r.color}` : 'none' }}>{r.stars} {r.label.toUpperCase()} · {itemOdds(p) < 1 ? itemOdds(p).toFixed(1) : Math.round(itemOdds(p))}%</span>
              <p style={{ margin: '4px 0 0', fontFamily: 'var(--anton)', fontSize: 16, lineHeight: 1.05 }}>{hidden ? '???' : p.name.toUpperCase()}</p>
              <p className="serif-i" style={{ margin: '2px 0 0', fontSize: 13, lineHeight: 1.15 }}>{hidden ? 'a secret. good luck.' : p.trait}</p>
              {has && <span style={{ position: 'absolute', top: 6, right: 6, padding: '1px 6px', borderRadius: 999, background: th.ink, color: '#FFF6EC', fontFamily: 'var(--mono)', fontSize: 8, letterSpacing: '.1em', rotate: '8deg' }}>GOT IT</span>}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}
