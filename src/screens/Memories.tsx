import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getPhoto, usePhotoUrl, useStore, type Memory } from '../store';
import { Header, TopBar, useNav } from '../ui';
import { shareOrSave } from '../Photobooth';

const fmt = (t: number) => new Date(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

/** Every finished night, kept as its photobooth strip. */
export default function Memories() {
  const { s } = useStore();
  const { go } = useNav();
  const [open, setOpen] = useState<Memory | null>(null);

  return (
    <>
      <TopBar back="crew" />
      <Header title="MEMORIES" side={'EVERY\nNIGHT WE\nSURVIVED'} />
      <div className="scroll" style={{ padding: '10px 20px 24px' }}>
        {!s.memories.length && (
          <div style={{ marginTop: 20, padding: '30px 16px', border: '2px dashed var(--ink)', borderRadius: '22px 28px 20px 30px', textAlign: 'center' }}>
            <p className="hand" style={{ fontSize: 32, margin: 0 }}>no memories yet</p>
            <p className="serif-i" style={{ margin: '4px 0 0', fontSize: 16 }}>finish a night, open the debrief and step into the photobooth. your strip lands here.</p>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '26px 16px', marginTop: 8 }}>
          {s.memories.map((m, i) => <Card key={m.id} m={m} i={i} onOpen={() => setOpen(m)} />)}
        </div>
      </div>
      <AnimatePresence>
        {open && <Viewer key={open.id} m={open} onClose={() => setOpen(null)} />}
      </AnimatePresence>
      {!s.memories.length && (
        <div style={{ padding: '10px 20px max(20px, env(safe-area-inset-bottom))' }}>
          <button className="cta red" style={{ width: '100%', justifyContent: 'center' }} onClick={() => go('crawl')}>PLAN A NIGHT</button>
        </div>
      )}
    </>
  );
}

function Card({ m, i, onOpen }: { m: Memory; i: number; onOpen: () => void }) {
  const url = usePhotoUrl(m.stripId);
  return (
    <motion.button onClick={onOpen} initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1, rotate: [-2.5, 2, -1.5, 3][i % 4] }} transition={{ delay: i * 0.06 }} whileTap={{ scale: 0.95 }}
      style={{ position: 'relative', padding: 0, border: 'none', background: 'none', textAlign: 'left' }}>
      <span className="tape" style={{ left: '50%', marginLeft: -29, top: -8, rotate: [-4, 6, -8, 3][i % 4] + 'deg', zIndex: 2 }} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        {url ? <img src={url} alt="" style={{ width: 62, boxShadow: '2px 4px 10px rgba(0,0,0,.2)' }} /> : <div style={{ width: 62, height: 186, background: 'var(--paper2)' }} />}
        <span style={{ flex: 1, minWidth: 0, paddingTop: 14 }}>
          <span className="hand" style={{ display: 'block', fontSize: 24, lineHeight: 1, color: 'var(--cherry)' }}>{m.crew}</span>
          <span className="mono" style={{ display: 'block', fontSize: 8, marginTop: 4 }}>{fmt(m.at)}</span>
          <span className="serif-i" style={{ display: 'block', fontSize: 13, marginTop: 6, lineHeight: 1.2 }}>{m.stops.slice(0, 3).join(' → ')}{m.stops.length > 3 ? '…' : ''}</span>
          {m.winner && <span className="mono" style={{ display: 'block', fontSize: 8, marginTop: 6, color: 'var(--cherry)' }}>♛ {m.winner}</span>}
          {m.rating > 0 && <span style={{ display: 'block', color: 'var(--cherry)', fontSize: 13 }}>{'★'.repeat(m.rating)}</span>}
        </span>
      </div>
    </motion.button>
  );
}

function Viewer({ m, onClose }: { m: Memory; onClose: () => void }) {
  const url = usePhotoUrl(m.stripId);
  const { toast } = useNav();
  return (
    <motion.div className="screen" style={{ background: 'rgba(14,14,14,.88)', zIndex: 60, color: 'var(--paper)', alignItems: 'center', padding: '50px 20px 20px' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
      <motion.div onClick={(e) => e.stopPropagation()} initial={{ y: 60, rotate: -6 }} animate={{ y: 0, rotate: -2 }} style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center' }}>
        {url && <img src={url} alt={`Photobooth strip from ${m.crew}`} style={{ maxHeight: '100%', width: 'auto', boxShadow: '0 20px 40px rgba(0,0,0,.5)' }} />}
      </motion.div>
      <div onClick={(e) => e.stopPropagation()} style={{ width: '100%', marginTop: 16, textAlign: 'center' }}>
        <p className="hand" style={{ margin: 0, fontSize: 28 }}>{m.crew} · {fmt(m.at).toLowerCase()}</p>
        <p className="serif-i" style={{ margin: '2px 0 10px', fontSize: 15, color: 'var(--soft)' }}>
          {m.pts} pts{m.winner ? ` · ♛ ${m.winner}` : ''}{m.prize ? ` won “${m.prize}”` : ''}
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="cta red" style={{ flex: 2, justifyContent: 'center' }} onClick={async () => { const b = await getPhoto(m.stripId); if (b) { const r = await shareOrSave(b, 'bandwagon-strip.png'); if (r === 'saved') toast('saved ♡'); } }}>SHARE STRIP</button>
          <button className="pill" style={{ flex: 1, background: 'var(--paper)' }} onClick={onClose}>CLOSE</button>
        </div>
      </div>
    </motion.div>
  );
}
