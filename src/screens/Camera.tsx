import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, dareById, newId, savePhoto, useStore } from '../store';
import { uploadPhoto } from '../net';
import { useNav } from '../ui';

type Phase = 'starting' | 'live' | 'nocam' | 'review' | 'sealing' | 'sealed';

async function toJpeg(src: CanvasImageSource, w: number, h: number, mirror: boolean): Promise<Blob> {
  const max = 1280;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const g = c.getContext('2d')!;
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.86));
}

export default function Camera() {
  const { s, d } = useStore();
  const { go, toast } = useNav();
  const dare = s.active ? dareById(s.active.dareId) : null;
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [phase, setPhase] = useState<Phase>('starting');
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [flash, setFlash] = useState(0);
  const [won, setWon] = useState(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    if (!dare || phase === 'review' || phase === 'sealing' || phase === 'sealed') return;
    let cancelled = false;
    (async () => {
      setPhase('starting');
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera api');
        const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (cancelled) { st.getTracks().forEach((t) => t.stop()); return; }
        stop();
        streamRef.current = st;
        if (videoRef.current) { videoRef.current.srcObject = st; await videoRef.current.play().catch(() => {}); }
        setPhase('live');
      } catch {
        if (!cancelled) setPhase('nocam');
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facing, dare?.id, phase === 'review']);

  useEffect(() => () => stop(), [stop]);

  const snap = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setFlash((f) => f + 1);
    buzz(30);
    const blob = await toJpeg(v, v.videoWidth, v.videoHeight, facing === 'user');
    stop();
    setShot({ blob, url: URL.createObjectURL(blob) });
    setPhase('review');
  };

  const fromFile = async (f: File | undefined) => {
    if (!f) return;
    const img = new Image();
    img.src = URL.createObjectURL(f);
    await img.decode().catch(() => {});
    const blob = await toJpeg(img, img.naturalWidth || 1, img.naturalHeight || 1, false);
    setShot({ blob, url: URL.createObjectURL(blob) });
    setPhase('review');
  };

  const retake = () => {
    if (shot) URL.revokeObjectURL(shot.url);
    setShot(null);
    setPhase('starting');
  };

  const seal = async () => {
    if (!shot || !dare) return;
    setPhase('sealing');
    const who = s.me.username;
    const pts = dare.pts * (s.doubleNext[who] ? 2 : 1);
    setWon(pts);
    buzz([20, 40, 20]);
    const id = newId();
    await savePhoto(id, shot.blob);
    try {
      await uploadPhoto(id, shot.blob);
    } catch {
      setPhase('review');
      toast('couldn’t send the photo. try again');
      return;
    }
    setTimeout(() => {
      d({
        t: 'proof',
        photo: { id, dareId: dare.id, takenAt: Date.now(), stop: s.crawl.stops[s.crawl.current] ?? '' },
      });
      setPhase('sealed');
      buzz([10, 30, 10, 30, 60]);
    }, 1300);
  };

  if (!dare && phase !== 'sealed') {
    return (
      <div className="screen" style={{ background: 'var(--ink)', color: 'var(--paper)', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 30, textAlign: 'center' }}>
        <p style={{ fontFamily: 'var(--anton)', fontSize: 34, margin: 0 }}>NO DARE YET</p>
        <p className="serif-i" style={{ margin: 0, fontSize: 18 }}>accept a dare first, then snap the proof.</p>
        <button className="cta cream" onClick={() => go('dares')}><span>PICK A DARE</span></button>
      </div>
    );
  }

  return (
    <div className="screen" style={{ background: '#000', color: 'var(--paper)' }}>
      {/* viewfinder or captured shot */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <video ref={videoRef} playsInline muted aria-label="Camera viewfinder"
          style={{ width: '100%', height: '100%', objectFit: 'cover', transform: facing === 'user' ? 'scaleX(-1)' : undefined, display: phase === 'live' || phase === 'starting' ? 'block' : 'none' }} />
        {shot && (phase === 'review') && <img src={shot.url} alt="Your proof photo" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      </div>

      {/* top: the dare */}
      {dare && phase !== 'sealed' && phase !== 'sealing' && (
        <div style={{ position: 'relative', zIndex: 2, padding: 'max(10px, env(safe-area-inset-top)) 12px 0', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <button className="iconbtn" aria-label="Close camera" onClick={() => { stop(); go('dares'); }} style={{ color: 'var(--paper)', fontSize: 26 }}>×</button>
          <div style={{ flex: 1, background: 'rgba(14,14,14,.6)', padding: '8px 12px', borderRadius: '12px 16px 10px 14px', backdropFilter: 'blur(6px)' }}>
            <p className="mono" style={{ margin: 0, color: '#E8433F' }}>proof · +{dare.pts * (s.doubleNext[s.me.username] ? 2 : 1)} pts</p>
            <p style={{ margin: '2px 0 0', fontSize: 15, lineHeight: 1.2 }}>{dare.photo}</p>
          </div>
        </div>
      )}

      {/* corner marks */}
      {(phase === 'live' || phase === 'starting') && (
        <div aria-hidden="true" style={{ position: 'absolute', left: 24, right: 24, top: 110, bottom: 150, pointerEvents: 'none', border: '2px dashed rgba(247,232,211,.45)', borderRadius: '18px 24px 16px 22px' }} />
      )}
      {phase === 'starting' && <p className="hand" style={{ position: 'absolute', top: '45%', width: '100%', textAlign: 'center', fontSize: 30, color: 'var(--paper)' }}>opening the camera…</p>}

      {phase === 'nocam' && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 30, textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--anton)', fontSize: 30, margin: 0 }}>CAMERA’S SHY</p>
          <p className="serif-i" style={{ margin: 0, fontSize: 17, color: 'var(--soft)' }}>allow camera access in your browser settings, or snap it with your phone’s camera.</p>
          <button className="cta cream" onClick={() => fileRef.current?.click()}><span>OPEN CAMERA</span></button>
        </div>
      )}
      <input ref={fileRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => fromFile(e.target.files?.[0])} />

      {/* flash */}
      <AnimatePresence>
        {flash > 0 && <motion.div key={flash} style={{ position: 'absolute', inset: 0, background: '#fff', zIndex: 5, pointerEvents: 'none' }} initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.45 }} />}
      </AnimatePresence>

      {/* bottom controls */}
      {phase === 'live' && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3, padding: '20px 30px max(28px, env(safe-area-inset-bottom))', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button className="iconbtn" aria-label="Choose from photos" onClick={() => fileRef.current?.click()} style={{ color: 'var(--paper)', fontFamily: 'var(--hand)', fontSize: 20, width: 60 }}>roll</button>
          <motion.button aria-label="Take photo" onClick={snap} whileTap={{ scale: 0.85 }}
            style={{ width: 78, height: 78, borderRadius: '50%', border: '4px solid var(--paper)', background: 'transparent', padding: 5 }}>
            <span style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', background: 'var(--cherry)' }} />
          </motion.button>
          <button className="iconbtn" aria-label="Flip camera" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} style={{ color: 'var(--paper)', width: 60 }}>
            <svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true"><path d="M4 9 a11 10 0 0 1 20 -2 M26 17 a11 10 0 0 1 -20 2 M24 2 v5 h-5 M6 24 v-5 h5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      )}

      {phase === 'review' && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3, padding: '20px 20px max(24px, env(safe-area-inset-bottom))', display: 'flex', gap: 10, background: 'linear-gradient(transparent, rgba(0,0,0,.7))' }}>
          <button className="pill" onClick={retake} style={{ borderColor: 'var(--paper)', color: 'var(--paper)', minHeight: 56, flex: 1 }}>RETAKE</button>
          <motion.button className="cta red" whileTap={{ scale: 0.95 }} onClick={seal} style={{ flex: 2, justifyContent: 'center' }}>SEAL IT 🔒</motion.button>
        </div>
      )}

      {/* sealing: the photo slides into an envelope and gets a wax seal */}
      <AnimatePresence>
        {(phase === 'sealing' || phase === 'sealed') && (
          <motion.div className="screen" style={{ background: 'var(--paper)', color: 'var(--ink)', alignItems: 'center', justifyContent: 'center', zIndex: 6 }} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div style={{ position: 'relative', width: 250, height: 260 }}>
              {shot && (
                <motion.img src={shot.url} alt="" style={{ position: 'absolute', left: 50, width: 150, height: 160, objectFit: 'cover', border: '6px solid #FFFDF7', boxShadow: '0 4px 10px rgba(0,0,0,.2)' }}
                  initial={{ top: -50, rotate: -6 }} animate={{ top: 96, rotate: 0, filter: 'blur(3px) brightness(.6)' }} transition={{ duration: 0.8, ease: 'easeIn' }} />
              )}
              {/* envelope */}
              <svg width="250" height="170" viewBox="0 0 250 170" aria-hidden="true" style={{ position: 'absolute', left: 0, top: 90 }}>
                <path d="M4 10 H246 V166 H4 Z" fill="#E9D3B8" stroke="#0E0E0E" strokeWidth="1.5" />
                <path d="M4 166 L125 80 L246 166" fill="none" stroke="#0E0E0E" strokeWidth="1.2" />
                <motion.path d="M4 10 L125 96 L246 10" fill="#E2C8A8" stroke="#0E0E0E" strokeWidth="1.5" initial={{ scaleY: -1 }} animate={{ scaleY: 1 }} transition={{ delay: 0.75, duration: 0.35 }} style={{ transformOrigin: '125px 10px' }} />
              </svg>
              <motion.div aria-hidden="true" style={{ position: 'absolute', left: 99, top: 160, width: 52, height: 52, borderRadius: '48% 52% 46% 54%', background: 'var(--cherry)', color: 'var(--paper)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--script)', fontSize: 30, boxShadow: 'inset 0 -3px 0 rgba(0,0,0,.2)' }}
                initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.1, type: 'spring', stiffness: 300, damping: 14 }}>B</motion.div>
            </div>
            <AnimatePresence mode="wait">
              {phase === 'sealing' ? (
                <motion.p key="a" className="hand" style={{ fontSize: 30, margin: '10px 0 0' }} exit={{ opacity: 0 }}>sealing your proof…</motion.p>
              ) : (
                <motion.div key="b" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: 'center' }}>
                  <motion.p style={{ fontFamily: 'var(--anton)', fontSize: 54, margin: '6px 0 0', color: 'var(--cherry)' }} initial={{ scale: 0.4 }} animate={{ scale: [0.4, 1.25, 1] }}>+{won} PTS</motion.p>
                  <p className="serif-i" style={{ fontSize: 18, margin: '2px 24px 18px' }}>sealed until the debrief. no peeking 🔒</p>
                  <button className="cta" onClick={() => { toast('saved for the debrief'); go('night'); }}><span>BACK TO THE WAGON</span></button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
