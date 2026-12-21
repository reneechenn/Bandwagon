import { AnimatePresence, motion } from 'framer-motion';
import { useStore } from '../store';
import { Arrow, Header, TopBar, useNav } from '../ui';
import { BarSearch, LiveMap, directionsUrl, walkMins } from '../places';

export default function Crawl() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const { stops, places } = s.crawl;
  const count = stops.length;

  const move = (i: number, dir: -1 | 1) => {
    const a = stops.slice();
    const j = i + dir;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    d({ t: 'setStops', stops: a });
  };

  return (
    <div className="screen" style={{ background: '#A8111A', color: 'var(--paper)' }}>
      <TopBar back="crew" dark />
      <Header title="THE CRAWL" side={'FIND REAL\nBARS. MAP\nTHE NIGHT.'} color="var(--paper)" />
      <div className="scroll">
        <div style={{ position: 'relative', margin: '14px 14px 0', height: 220, transform: 'rotate(-.6deg)', boxShadow: '2px 3px 0 rgba(0,0,0,.18)' }}>
          <span className="tape" style={{ left: -12, top: -6, rotate: '-30deg', zIndex: 500 }} />
          <span className="tape" style={{ right: -12, top: -6, rotate: '28deg', zIndex: 500 }} />
          <div style={{ width: '100%', height: '100%', overflow: 'hidden', border: '1.5px solid rgba(247,232,211,.55)' }}>
            <LiveMap stops={stops} places={places} height={220} />
          </div>
          <p className="hand" aria-hidden="true" style={{ position: 'absolute', right: 10, bottom: -10, margin: 0, fontSize: 26, color: 'var(--paper)', rotate: '-6deg', zIndex: 500, textShadow: '0 0 4px #7E0C14' }}>our route ♡</p>
        </div>

        <div style={{ margin: '20px 20px 0' }}>
          <p className="mono" style={{ margin: '0 0 2px' }}>add stops · {count} on the route</p>
          <BarSearch taken={stops} onPick={(name, place) => { d({ t: 'addStop', name, place }); toast(name.toLowerCase() + ' is on the route'); }} />
        </div>

        <ol style={{ listStyle: 'none', margin: '16px 20px 0', padding: 0, borderTop: '1px solid rgba(247,232,211,.5)' }}>
          {!count && <li className="serif-i" style={{ padding: '14px 0', fontSize: 16, borderBottom: '1px solid rgba(247,232,211,.5)' }}>no stops yet. search for a bar or tap “bars near me”.</li>}
          <AnimatePresence initial={false}>
            {stops.map((name, i) => {
              const p = places[name];
              const prev = i > 0 ? places[stops[i - 1]] : undefined;
              return (
                <motion.li key={name} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 54, borderBottom: '1px solid rgba(247,232,211,.5)' }}>
                  <span style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--paper)', color: '#A8111A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12, flex: 'none' }}>{i + 1}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 21, lineHeight: 1.05, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
                    <span className="mono" style={{ display: 'block', fontSize: 9, letterSpacing: '.06em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {[p?.kind, p && prev ? `${walkMins(prev, p)} min walk` : null, p ? null : 'your pick, not on the map'].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <a className="iconbtn" href={directionsUrl(name, p)} target="_blank" rel="noreferrer" aria-label={'Directions to ' + name} style={{ width: 32, color: 'var(--paper)', textDecoration: 'none', fontSize: 16 }}>➚</a>
                  {s.isHost && <><button className="iconbtn" aria-label={'Move ' + name + ' up'} onClick={() => move(i, -1)} style={{ width: 30, color: 'var(--paper)' }}>↑</button>
                  <button className="iconbtn" aria-label={'Remove ' + name} onClick={() => d({ t: 'setStops', stops: stops.filter((x) => x !== name) })} style={{ width: 30, color: 'var(--paper)', fontSize: 20 }}>×</button></>}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
        <p className="serif-i" style={{ margin: '10px 20px 24px', fontSize: 14, opacity: 0.85 }}>heading somewhere new mid-night? you can add more bars from the wagon anytime.</p>
      </div>
      <div style={{ padding: '10px 20px max(16px, env(safe-area-inset-bottom))' }}>
        <button className="cta" style={{ width: '100%', background: 'var(--paper)', color: 'var(--ink)', opacity: count ? 1 : 0.6 }} onClick={() => (count ? go('host') : toast('add at least one bar'))}>
          <span>SET THE PRIZE</span><Arrow />
        </button>
      </div>
    </div>
  );
}
