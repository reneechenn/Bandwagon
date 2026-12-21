import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { buzz, useStore } from './store';
import { conn } from './net';
import { Loader, NavCtx, Toast, type Screen } from './ui';
import Onboard from './screens/Onboard';
import Crew from './screens/Crew';
import Crawl from './screens/Crawl';
import Night from './screens/Night';
import Dares from './screens/Dares';
import Camera from './screens/Camera';
import Stash from './screens/Stash';
import Blindbox from './screens/Blindbox';
import Debrief from './screens/Debrief';
import Host from './screens/Host';
import Catalog from './screens/Catalog';
import Memories from './screens/Memories';
import { AvatarCreator } from './AvatarCreator';

const VIEWS: Record<Screen, () => React.JSX.Element> = {
  onboard: Onboard, crew: Crew, crawl: Crawl, night: Night, dares: Dares, camera: Camera, stash: Stash, blindbox: Blindbox, debrief: Debrief, host: Host, catalog: Catalog, memories: Memories,
};

export default function App() {
  const { s, d } = useStore();
  const [screen, setScreen] = useState<Screen>(s.onboarded ? 'crew' : 'onboard');
  const [loading, setLoading] = useState<string | null>('loading the wagon');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastT = useRef<number | undefined>(undefined);

  useEffect(() => {
    const t = setTimeout(() => setLoading(null), 1900);
    return () => clearTimeout(t);
  }, []);

  const go = useCallback((next: Screen, msg?: string) => {
    if (msg) {
      setLoading(msg);
      setTimeout(() => { setScreen(next); setLoading(null); }, 1500);
    } else setScreen(next);
  }, []);

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    window.clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToastMsg(null), 1900);
  }, []);

  // server messages show up as toasts
  useEffect(() => conn.on((m) => { if (m.type === 'error' || m.type === 'toast') toast(m.msg); }), [toast]);

  // logged out (or the session expired): back to the door
  useEffect(() => { if (!s.onboarded && screen !== 'onboard') setScreen('onboard'); }, [s.onboarded, screen]);

  // every phone follows the night: the host starts it, ends it, or starts a new one
  const status = s.ready ? s.night.status : null;
  const lastStatus = useRef<string | null>(null);
  useEffect(() => {
    if (!status) return;
    const prev = lastStatus.current;
    lastStatus.current = status;
    if (prev === status) return;
    if (prev === null) {
      // first load: land where the night is
      if (status === 'live') setScreen((x) => (x === 'onboard' || x === 'crew' ? 'night' : x));
      else if (status === 'ended') setScreen((x) => (x === 'onboard' || x === 'crew' ? 'debrief' : x));
      return;
    }
    if (status === 'live') { buzz([20, 40, 20]); go('night', 'everybody on the wagon'); }
    else if (status === 'ended') go('debrief', 'tucking everyone in');
    else if (status === 'planning' && prev === 'ended') go('crew', 'cleaning up the wagon');
  }, [status, go]);

  const View = VIEWS[screen];
  return (
    <NavCtx.Provider value={{ go, toast, screen }}>
      <div className="phone">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={screen} className="screen" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
            {s.onboarded && !s.ready && screen !== 'onboard' ? <div className="scroll" /> : <View />}
          </motion.div>
        </AnimatePresence>
        {/* new players make their character before anything else */}
        <AnimatePresence>
          {s.ready && s.me.username && !s.looked && !loading && (
            <AvatarCreator key="first-look" first name={s.me.name} initial={s.look} onSave={(look) => { d({ t: 'look', look }); toast('welcome aboard ♡'); }} />
          )}
        </AnimatePresence>
        <AnimatePresence>{(loading || (s.onboarded && !s.ready)) && <Loader key="l" message={loading || 'finding your crew'} />}</AnimatePresence>
        <Toast msg={toastMsg} />
        <AnimatePresence>
          {s.onboarded && !s.online && !loading && (
            <motion.div key="off" role="status" initial={{ y: -40 }} animate={{ y: 0 }} exit={{ y: -40 }}
              style={{ position: 'absolute', top: 'max(6px, env(safe-area-inset-top))', left: '50%', marginLeft: -90, width: 180, zIndex: 90, padding: '6px 10px', borderRadius: 999, background: 'var(--ink)', color: 'var(--paper)', textAlign: 'center', fontFamily: 'var(--mono)', fontSize: 10, letterSpacing: '.12em' }}>
              RECONNECTING…
            </motion.div>
          )}
        </AnimatePresence>
        <div className="grain" aria-hidden="true" />
      </div>
    </NavCtx.Provider>
  );
}
