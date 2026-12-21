import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ACCESSORIES, ACC_GROUPS, BLUSHES, CLOTHES, EYES, EYE_SHAPES, HAIRS, HAIR_COLORS, HATS, LASHES, SKINS, WARDROBE, type AccGroup, type Look, type Slot, type Swatch, type WardrobeKey } from './look';
import { buzz } from './store';
import { Arrow, Placeholder, useLookSrc } from './ui';

/*
  The character creator. Skin, eyes and blush recolour the pixel base right
  now; hair and clothes each have their own tab with empty rails, ready for
  outfits as they get drawn.
*/

type Tab = 'skin' | 'eyes' | 'blush' | WardrobeKey;
const TABS: { key: Tab; label: string }[] = [
  { key: 'skin', label: 'Skin' },
  { key: 'eyes', label: 'Eyes' },
  { key: 'blush', label: 'Blush' },
  ...WARDROBE,
];
const COLOR_TABS: Partial<Record<Tab, { list: Swatch[]; field: 'skin' | 'eyes' | 'blush'; hint: string }>> = {
  skin: { list: SKINS, field: 'skin', hint: 'pick your shade' },
  eyes: { list: EYES, field: 'eyes', hint: 'shape, lashes, colour' },
  blush: { list: BLUSHES, field: 'blush', hint: 'bare, or a tiny flush under the eyes' },
};
const RAIL_NOTE: Partial<Record<WardrobeKey, string>> = {
  hair: 'cuts & colours are being drawn',
  top: 'baby tees, corsets, going-out tops…',
  pants: 'low rise, cargos, the good jeans…',
  dress: 'slip dresses & little black ones…',
  shoes: 'heels, boots, the comfy pair…',
  hat: 'caps, berets, a cowboy hat…',
};

export function AvatarCreator({ name, initial, first, onSave, onClose }: {
  name: string; initial: Look; first?: boolean; onSave: (l: Look) => void; onClose?: () => void;
}) {
  const [look, setLook] = useState<Look>(initial);
  const [tab, setTab] = useState<Tab>('skin');
  const [bounce, setBounce] = useState(0);
  const set = (patch: Partial<Look>) => { setLook((l) => ({ ...l, ...patch })); setBounce((b) => b + 1); buzz(8); };
  const color = COLOR_TABS[tab];

  return (
    <motion.div className="screen" role="dialog" aria-modal="true" aria-label="Make your character" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      style={{ zIndex: 80, background: 'var(--paper)' }}>
      <div className="topbar">
        {onClose ? <button className="iconbtn" aria-label="Close" onClick={onClose}><Arrow dir="left" w={22} /></button> : <span style={{ width: 44 }} />}
        <span className="brand">BANDWAGON</span>
        <span className="mono" style={{ width: 44, textAlign: 'right' }}>{first ? '2/2' : ''}</span>
      </div>

      <div style={{ textAlign: 'center', padding: '0 20px' }}>
        <p className="mono" style={{ margin: 0 }}>{first ? 'last step' : 'your character'}</p>
        <h1 className="h1" style={{ margin: '2px 0 0', fontSize: 44 }}>MAKE YOUR <span style={{ fontFamily: 'var(--script)', fontWeight: 400, color: 'var(--cherry)', fontSize: 50, textTransform: 'none' }}>Character</span></h1>
      </div>

      {/* the stage */}
      <div style={{ position: 'relative', flex: 'none', height: 230, margin: '6px 20px 0', borderRadius: '26px 32px 24px 36px', border: '1.5px solid var(--ink)', overflow: 'hidden', background: 'repeating-linear-gradient(90deg, #F3D9CC 0 18px, #F7E3D8 18px 36px)' }}>
        <div aria-hidden="true" style={{ position: 'absolute', left: '50%', bottom: 18, width: 170, height: 26, marginLeft: -85, borderRadius: '50%', background: 'rgba(116,62,78,.18)' }} />
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 10%, rgba(255,255,255,.75), transparent 60%)' }} />
        <motion.div key={bounce} initial={bounce ? { y: -16, scaleY: 0.94 } : false} animate={{ y: 0, scaleY: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 12 }}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 26, display: 'flex', justifyContent: 'center', transformOrigin: '50% 100%' }}>
          <Placeholder name={name || 'you'} h={190} look={look} mood="idle" />
        </motion.div>
        <span className="hand" style={{ position: 'absolute', right: 14, top: 10, fontSize: 20, color: 'var(--cherry)', rotate: '6deg' }}>cute.</span>
      </div>

      {/* category tabs */}
      <div role="tablist" aria-label="Customise" style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '14px 20px 4px', flex: 'none', scrollbarWidth: 'none' }}>
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <button key={t.key} role="tab" aria-selected={on} onClick={() => setTab(t.key)}
              style={{ flex: 'none', minHeight: 38, padding: '0 14px', borderRadius: 999, border: '1.5px solid var(--ink)', background: on ? 'var(--ink)' : 'transparent', color: on ? 'var(--paper)' : 'var(--ink)', fontFamily: 'var(--anton)', fontSize: 15, letterSpacing: '.06em' }}>
              {t.label.toUpperCase()}
            </button>
          );
        })}
      </div>

      <div className="scroll" style={{ padding: '8px 20px 10px' }}>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.16 }}>
            {color ? (
              <>
                <p className="serif-i" style={{ margin: '4px 0 10px', fontSize: 15 }}>{color.hint}</p>
                {tab === 'eyes' && (
                  <>
                    <Pills label="shape" options={EYE_SHAPES} value={look.eyeShape} onPick={(v) => set({ eyeShape: v })} preview={(v) => ({ ...look, eyeShape: v })} />
                    <Pills label="lashes" options={LASHES} value={look.lashes} onPick={(v) => set({ lashes: v })} preview={(v) => ({ ...look, lashes: v })} />
                    <p className="mono" style={{ margin: '14px 0 8px' }}>colour</p>
                  </>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px 8px' }}>
                  {color.list.map((sw) => {
                    const on = look[color.field] === sw.id;
                    return (
                      <motion.button key={sw.id} whileTap={{ scale: 0.9 }} onClick={() => set({ [color.field]: sw.id } as Partial<Look>)} aria-pressed={on} aria-label={sw.name}
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 0, border: 'none', background: 'none', minHeight: 72 }}>
                        <span style={{ position: 'relative', width: 50, height: 50 }}>
                          <span style={{ position: 'absolute', inset: 4, borderRadius: '50%', background: sw.hex || 'repeating-linear-gradient(45deg, #F7E3D8 0 5px, #fff 5px 10px)', border: '1.5px solid var(--ink)', boxShadow: 'inset -4px -5px 0 rgba(0,0,0,.08)' }} />
                          {on && (
                            <motion.svg viewBox="0 0 60 60" width={60} height={60} initial={{ pathLength: 0 }} style={{ position: 'absolute', left: -5, top: -5, overflow: 'visible' }} aria-hidden="true">
                              <motion.path d="M30 4 C48 3 57 16 56 31 C55 47 42 57 28 56 C12 55 3 43 4 28 C5 14 16 6 34 6" fill="none" stroke="var(--cherry)" strokeWidth={2.4} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35 }} />
                            </motion.svg>
                          )}
                        </span>
                        <span className="mono" style={{ fontSize: 9, letterSpacing: '.1em', color: on ? 'var(--cherry)' : 'var(--ink)' }}>{sw.name.toUpperCase()}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </>
            ) : tab === 'hair' ? (
              <>
                <p className="serif-i" style={{ margin: '4px 0 10px', fontSize: 15 }}>cut & colour</p>
                <Tiles crop="head" items={[{ id: null, name: 'None' }, ...HAIRS]} on={(id) => look.hair === id} preview={(id) => ({ ...look, hair: id })} onPick={(id) => set({ hair: id })} />
                <p className="mono" style={{ margin: '16px 0 8px' }}>colour</p>
                <Swatches list={HAIR_COLORS} value={look.hairColor} onPick={(v) => set({ hairColor: v })} />
              </>
            ) : tab === 'hat' ? (
              <>
                <p className="serif-i" style={{ margin: '4px 0 10px', fontSize: 15 }}>hats, headbands, bows & clips</p>
                <Tiles crop="head" items={[{ id: null, name: 'None' }, ...HATS]} on={(id) => look.hat === id} preview={(id) => ({ ...look, hat: id })} onPick={(id) => set({ hat: id })} />
              </>
            ) : tab === 'acc' ? (
              <>
                <p className="serif-i" style={{ margin: '4px 0 4px', fontSize: 15 }}>one of each. bag, specs, a little gold</p>
                {ACC_GROUPS.map((g) => {
                  const mine = (look.acc ?? []).find((a) => ACCESSORIES.some((x) => x.id === a && x.group === g.key)) ?? null;
                  const pick = (id: string | null) => set({ acc: [...(look.acc ?? []).filter((a) => a !== mine), ...(id ? [id] : [])] });
                  return (
                    <div key={g.key}>
                      <p className="mono" style={{ margin: '14px 0 8px' }}>{g.label}</p>
                      <Tiles crop={ACC_CROP[g.key]} items={[{ id: null, name: 'None' }, ...ACCESSORIES.filter((a) => a.group === g.key)]} on={(id) => mine === id}
                        preview={(id) => ({ ...look, acc: [...(look.acc ?? []).filter((a) => a !== mine), ...(id ? [id] : [])] })} onPick={pick} />
                    </div>
                  );
                })}
              </>
            ) : SLOTS.includes(tab as Slot) ? (
              <Closet slot={tab as Slot} look={look} onPick={(id) => set(wearPatch(look, tab as Slot, id))} />
            ) : (
              <Rail k={tab as WardrobeKey} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div style={{ padding: '10px 20px max(20px, env(safe-area-inset-bottom))', flex: 'none' }}>
        <button className="cta red" style={{ width: '100%' }} onClick={() => { buzz([20, 40]); onSave(look); }}>
          <span>{first ? 'THAT’S ME' : 'SAVE LOOK'}</span><Arrow />
        </button>
      </div>
    </motion.div>
  );
}

const ACC_CROP: Record<AccGroup, Crop> = { bag: 'body', glasses: 'face', earrings: 'face', necklace: 'chest', belt: 'body' };

/** A grid of options, each shown on your character. */
function Tiles({ items, on, preview, onPick, crop }: { items: { id: string | null; name: string }[]; on: (id: string | null) => boolean; preview: (id: string | null) => Look; onPick: (id: string | null) => void; crop: Crop }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
      {items.map((it) => {
        const sel = on(it.id);
        return (
          <motion.button key={it.id ?? 'none'} whileTap={{ scale: 0.94 }} onClick={() => onPick(it.id)} aria-pressed={sel} aria-label={it.name}
            style={{ padding: 0, border: `${sel ? 2 : 1.5}px solid ${sel ? 'var(--cherry)' : 'rgba(14,14,14,.25)'}`, borderRadius: 14, background: sel ? 'rgba(179,18,27,.06)' : '#FBF1EA', display: 'flex', flexDirection: 'column', alignItems: 'stretch', overflow: 'hidden' }}>
            <span style={{ height: 92 }}><Mini look={preview(it.id)} crop={crop} /></span>
            <span className="mono" style={{ fontSize: 9, padding: '4px 2px 6px', textAlign: 'center', color: sel ? 'var(--cherry)' : 'var(--ink)', borderTop: '1px solid rgba(14,14,14,.1)' }}>{it.name.toUpperCase()}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/** Round colour chips. */
function Swatches({ list, value, onPick }: { list: Swatch[]; value: string; onPick: (id: string) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px 8px' }}>
      {list.map((sw) => {
        const on = value === sw.id;
        return (
          <motion.button key={sw.id} whileTap={{ scale: 0.9 }} onClick={() => onPick(sw.id)} aria-pressed={on} aria-label={sw.name}
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: 0, border: 'none', background: 'none', minHeight: 64 }}>
            <span style={{ width: 42, height: 42, borderRadius: '50%', background: sw.hex, border: `1.5px solid var(--ink)`, boxShadow: on ? '0 0 0 3px var(--paper), 0 0 0 5px var(--cherry)' : 'inset -4px -5px 0 rgba(0,0,0,.1)' }} />
            <span className="mono" style={{ fontSize: 9, letterSpacing: '.1em', color: on ? 'var(--cherry)' : 'var(--ink)' }}>{sw.name.toUpperCase()}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

const SLOTS: Slot[] = ['top', 'pants', 'dress', 'shoes'];
/** Wearing a dress takes off the top and bottoms, and the other way round. */
function wearPatch(_l: Look, slot: Slot, id: string | null): Partial<Look> {
  if (slot === 'dress') return id ? { dress: id, top: null, pants: null } : { dress: null };
  if (slot === 'top' || slot === 'pants') return { [slot]: id, ...(id ? { dress: null } : {}) };
  return { [slot]: id };
}

/** A small rendered character for a tile. */
type Crop = 'face' | 'head' | 'chest' | 'body' | 'feet';
const CROPS: Record<Crop, { size: string; pos: string }> = {
  face: { size: 'auto 250%', pos: '50% 52%' },
  head: { size: 'auto 165%', pos: '50% 0%' },
  chest: { size: 'auto 200%', pos: '50% 78%' },
  feet: { size: 'auto 210%', pos: '50% 100%' },
  body: { size: 'auto 92%', pos: '50% 50%' },
};
function Mini({ look, crop = 'body' }: { look: Look; crop?: Crop }) {
  const src = useLookSrc(look);
  const bg = CROPS[crop];
  return <span aria-hidden="true" style={{ display: 'block', width: '100%', height: '100%', backgroundImage: `url(${src})`, backgroundRepeat: 'no-repeat', backgroundSize: bg.size, backgroundPosition: bg.pos, imageRendering: 'pixelated' }} />;
}

function Pills<T extends string>({ label, options, value, onPick, preview }: { label: string; options: readonly { id: T; name: string }[]; value: string; onPick: (v: T) => void; preview: (v: T) => Look }) {
  return (
    <>
      <p className="mono" style={{ margin: '10px 0 8px' }}>{label}</p>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4, scrollbarWidth: 'none' }}>
        {options.map((o) => {
          const on = value === o.id;
          return (
            <motion.button key={o.id} whileTap={{ scale: 0.92 }} onClick={() => onPick(o.id)} aria-pressed={on} aria-label={`${label} ${o.name}`}
              style={{ flex: 'none', width: 66, padding: 0, border: `${on ? 2 : 1.5}px solid ${on ? 'var(--cherry)' : 'rgba(14,14,14,.3)'}`, borderRadius: 12, background: on ? 'rgba(179,18,27,.06)' : '#FBF1EA', display: 'flex', flexDirection: 'column', alignItems: 'center', overflow: 'hidden' }}>
              <span style={{ width: '100%', height: 54 }}><Mini look={preview(o.id)} crop="face" /></span>
              <span className="mono" style={{ fontSize: 8.5, padding: '3px 0 5px', color: on ? 'var(--cherry)' : 'var(--ink)' }}>{o.name.toUpperCase()}</span>
            </motion.button>
          );
        })}
      </div>
    </>
  );
}

const CLOSET_NOTE: Record<Slot, string> = {
  top: 'lace, silk, leather. what’s the vibe?',
  pants: 'baggy denim, leather, a little mini',
  dress: 'one piece and you’re out the door',
  shoes: 'boots, heels or the comfy pair',
};
/** Clothes for one slot, each shown on your character. */
function Closet({ slot, look, onPick }: { slot: Slot; look: Look; onPick: (id: string | null) => void }) {
  const items = CLOTHES.filter((c) => c.slot === slot);
  const crop = slot === 'shoes' ? 'feet' : 'body';
  return (
    <>
      <p className="serif-i" style={{ margin: '4px 0 10px', fontSize: 15 }}>{CLOSET_NOTE[slot]}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {[{ id: null as string | null, name: 'None' }, ...items].map((it) => {
          const on = look[slot] === it.id;
          return (
            <motion.button key={it.id ?? 'none'} whileTap={{ scale: 0.94 }} onClick={() => onPick(it.id)} aria-pressed={on} aria-label={it.name}
              style={{ padding: 0, border: `${on ? 2 : 1.5}px solid ${on ? 'var(--cherry)' : 'rgba(14,14,14,.25)'}`, borderRadius: 14, background: on ? 'rgba(179,18,27,.06)' : '#FBF1EA', display: 'flex', flexDirection: 'column', alignItems: 'stretch', overflow: 'hidden' }}>
              <span style={{ height: 104 }}>{it.id ? <Mini look={{ ...look, ...wearPatch(look, slot, it.id) }} crop={crop} /> : <span style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center' }}><Hanger /></span>}</span>
              <span className="mono" style={{ fontSize: 9, padding: '4px 2px 6px', textAlign: 'center', color: on ? 'var(--cherry)' : 'var(--ink)', borderTop: '1px solid rgba(14,14,14,.1)' }}>{it.name.toUpperCase()}</span>
            </motion.button>
          );
        })}
      </div>
    </>
  );
}

/** An empty clothing rail: "none" is chosen, the hangers wait for outfits. */
function Rail({ k }: { k: WardrobeKey }) {
  return (
    <>
      <p className="serif-i" style={{ margin: '4px 0 10px', fontSize: 15 }}>{RAIL_NOTE[k]}</p>
      <div style={{ position: 'relative', paddingTop: 14 }}>
        <div aria-hidden="true" style={{ position: 'absolute', left: -4, right: -4, top: 6, height: 4, borderRadius: 2, background: 'var(--ink)' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          <div aria-label="None, selected" style={{ position: 'relative', height: 92, borderRadius: 12, border: '2px solid var(--cherry)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: 'rgba(179,18,27,.06)' }}>
            <Hanger />
            <span className="mono" style={{ fontSize: 9, color: 'var(--cherry)' }}>NONE</span>
          </div>
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} aria-hidden="true" style={{ position: 'relative', height: 92, borderRadius: 12, border: '1.5px dashed rgba(14,14,14,.35)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, opacity: 0.6 }}>
              <Hanger />
              <span className="hand" style={{ fontSize: 15, opacity: 0.7 }}>soon</span>
            </div>
          ))}
        </div>
      </div>
      <p className="mono" style={{ margin: '14px 0 0', textAlign: 'center', opacity: 0.6 }}>coming soon · new drops will land here</p>
    </>
  );
}

const Hanger = () => (
  <svg width={38} height={26} viewBox="0 0 38 26" aria-hidden="true">
    <path d="M19 9 C19 6 22 5 22 3 C22 1 20 0 19 0 C17 0 16 1 16 3 M19 9 L3 21 C1 22 2 24 4 24 H34 C36 24 37 22 35 21 Z" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
