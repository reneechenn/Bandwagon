import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { buzz, useStore, type Place } from './store';
import { RouteMap } from './RouteMap';

/*
  Real places from OpenStreetMap: search by name (Nominatim) or list bars
  near you (Overpass). Free, no key, but both ask for light use, so we only
  search when someone presses go. A launch should move to a paid places API.
*/

export interface Found { name: string; place: Place; dist?: number; bar?: boolean }

const BARISH = /^(bar|pub|nightclub|biergarten|lounge|wine_bar|cocktail_bar)$/;
let lastFix: { lat: number; lon: number } | null = null;

function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
export const walkMins = (a: Place, b: Place) => Math.max(1, Math.round((metres(a, b) * 1.3) / 80));
export const directionsUrl = (name: string, p?: Place) =>
  p ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lon}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;

const position = (o: PositionOptions) =>
  new Promise<GeolocationPosition>((res, rej) => navigator.geolocation.getCurrentPosition(res, rej, o));

async function locate(): Promise<{ lat: number; lon: number }> {
  if (!navigator.geolocation) throw new Error('no location on this device');
  let p: GeolocationPosition;
  try {
    // quick try first: wifi / cell towers
    p = await position({ enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
  } catch (e) {
    const code = (e as GeolocationPositionError).code;
    if (code === 1) throw new Error('bandwagon isn’t allowed to see your location. turn it on in settings, or search by name');
    // no quick answer (indoors, no wifi, the emulator): ask the GPS
    try {
      p = await position({ enableHighAccuracy: true, timeout: 15000, maximumAge: 300000 });
    } catch (e2) {
      // say what actually went wrong: no signal, or too slow
      throw new Error((e2 as GeolocationPositionError).code === 3
        ? 'finding you took too long. try again, or search by name'
        : 'can’t find where you are right now. search by name instead');
    }
  }
  lastFix = { lat: p.coords.latitude, lon: p.coords.longitude };
  return lastFix;
}

const shortAddr = (a: Record<string, string> | undefined, fallback: string) =>
  a ? [a.house_number && a.road ? `${a.house_number} ${a.road}` : a.road, a.suburb || a.neighbourhood || a.city || a.town].filter(Boolean).join(', ') : fallback.split(',').slice(1, 3).join(',').trim();

async function searchByName(q: string, near: { lat: number; lon: number } | null, bounded = false): Promise<Found[]> {
  const u = new URL('https://nominatim.openstreetmap.org/search');
  u.searchParams.set('format', 'jsonv2');
  u.searchParams.set('q', q);
  u.searchParams.set('limit', '10');
  u.searchParams.set('addressdetails', '1');
  if (near) {
    const k = 0.15;
    u.searchParams.set('viewbox', [near.lon - k, near.lat + k, near.lon + k, near.lat - k].join(','));
    if (bounded) u.searchParams.set('bounded', '1');
  }
  const r = await fetch(u, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('search is busy, try again in a sec');
  const rows = (await r.json()) as { name: string; display_name: string; lat: string; lon: string; type: string; category: string; address?: Record<string, string> }[];
  return rows
    .filter((x) => x.name)
    .map((x) => {
      const place: Place = { lat: +x.lat, lon: +x.lon, addr: shortAddr(x.address, x.display_name), kind: x.type.replace(/_/g, ' ') };
      return { name: x.name, place, dist: near ? metres(near, place) : undefined, bar: BARISH.test(x.type) };
    })
    .sort((a, b) => Number(b.bar) - Number(a.bar) || (a.dist ?? 0) - (b.dist ?? 0));
}

// Free public copies of the same OpenStreetMap bar finder. Any one of them can
// be overloaded or refuse requests, so try them in turn.
const OVERPASS = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

type OsmElement = { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags: Record<string, string> };

/**
 * Ask every server at once and take the first real answer. A busy server can
 * reply "ok" with an error page, or take most of a minute, so none is waited on.
 */
async function overpass(q: string): Promise<OsmElement[] | null> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 15000);
  const ask = async (url: string) => {
    const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { elements?: OsmElement[]; remark?: string }; // an error page isn't json: throws
    if (!Array.isArray(j.elements) || (j.remark && !j.elements.length)) throw new Error('no results');
    return j.elements;
  };
  try {
    return await Promise.any(OVERPASS.map(ask));
  } catch {
    return null;
  } finally {
    clearTimeout(t);
    ctl.abort(); // stop the slower ones
  }
}

async function barsNear(at: { lat: number; lon: number }): Promise<Found[]> {
  const q = `[out:json][timeout:20];nwr(around:1500,${at.lat},${at.lon})[amenity~"^(bar|pub|nightclub|biergarten)$"][name];out center 60;`;
  const elements = await overpass(q);
  if (!elements) {
    // every bar finder is down: fall back to a plain search for bars nearby
    const found = (await searchByName('bar', at, true).catch(() => [])).filter((f) => f.bar);
    if (found.length) return found.slice(0, 25);
    throw new Error('the bar finder is busy, try again in a sec');
  }
  return elements
    .map((e) => {
      const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon;
      if (lat == null || lon == null) return null;
      const t = e.tags;
      const place: Place = { lat, lon, kind: t.amenity, addr: [t['addr:housenumber'] && t['addr:street'] ? `${t['addr:housenumber']} ${t['addr:street']}` : t['addr:street'], t['addr:city']].filter(Boolean).join(', ') || undefined };
      return { name: t.name, place, dist: metres(at, place) };
    })
    .filter((x): x is Found & { dist: number } => !!x)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 25);
}

const fmtDist = (m?: number) => (m == null ? '' : m < 950 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

/** Search box + near-me list. Calls onPick with a real place (or a name-only custom stop). */
export function BarSearch({ onPick, dark = true, taken = [] }: { onPick: (name: string, place?: Place) => void; dark?: boolean; taken?: string[] }) {
  const { s } = useStore();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<'search' | 'near' | null>(null);
  const [res, setRes] = useState<Found[] | null>(null);
  const [err, setErr] = useState('');
  const ink = dark ? 'var(--paper)' : 'var(--ink)';
  const line = dark ? 'rgba(247,232,211,.5)' : 'var(--ink)';
  const lastStop = [...s.crawl.stops].reverse().map((n) => s.crawl.places[n]).find(Boolean);
  const bias = lastFix ?? (lastStop ? { lat: lastStop.lat, lon: lastStop.lon } : null);

  const run = async (kind: 'search' | 'near') => {
    setErr('');
    setBusy(kind);
    try {
      if (kind === 'search') {
        if (!q.trim()) return;
        setRes(await searchByName(q.trim(), bias));
      } else {
        const at = await locate();
        setRes(await barsNear(at));
      }
    } catch (x) {
      setErr((x as Error).message || 'couldn’t reach the map');
      setRes(null);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div style={{ color: ink }}>
      <form onSubmit={(e) => { e.preventDefault(); run('search'); }} style={{ display: 'flex', gap: 8 }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="search a bar or area" aria-label="Search for a bar" enterKeyHint="search"
          style={{ flex: 1, minWidth: 0, height: 44, border: 'none', borderBottom: `1.5px dashed ${line}`, background: 'transparent', color: ink, fontFamily: 'var(--hand)', fontSize: 26 }} />
        <button className="pill" type="submit" disabled={!!busy} style={dark ? { borderColor: 'var(--paper)', color: 'var(--paper)', background: 'transparent' } : undefined}>{busy === 'search' ? '…' : 'GO'}</button>
      </form>
      <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
        <button onClick={() => run('near')} disabled={!!busy} style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, border: `1.5px solid ${line}`, background: 'transparent', color: ink, fontFamily: 'var(--hand)', fontSize: 21 }}>
          {busy === 'near' ? 'looking around…' : '◎ bars near me'}
        </button>
        {q.trim() && (
          <button onClick={() => { onPick(q.trim().toUpperCase()); setQ(''); setRes(null); buzz(); }} style={{ minHeight: 36, padding: '0 12px', borderRadius: 999, border: `1.5px dashed ${line}`, background: 'transparent', color: ink, fontFamily: 'var(--hand)', fontSize: 21 }}>
            + add “{q.trim().length > 22 ? q.trim().slice(0, 21) + '…' : q.trim()}” anyway
          </button>
        )}
      </div>
      {err && <p role="alert" className="hand" style={{ margin: '6px 0 0', fontSize: 20, color: dark ? '#FFD3C9' : 'var(--cherry)' }}>{err}</p>}
      <AnimatePresence>
        {res && (
          <motion.ul initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, maxHeight: 260, overflowY: 'auto', borderTop: `1px solid ${line}` }}>
            {!res.length && <li className="serif-i" style={{ padding: '10px 0', fontSize: 15 }}>nothing came up. try another name or area.</li>}
            {res.map((r) => {
              const has = taken.includes(r.name.toUpperCase());
              return (
                <li key={r.name + r.place.lat} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, borderBottom: `1px solid ${line}` }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--anton)', fontSize: 18, lineHeight: 1.1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                    <span className="mono" style={{ display: 'block', fontSize: 9, opacity: 0.85, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{[r.place.kind, r.place.addr, fmtDist(r.dist)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <button className="iconbtn" aria-label={has ? r.name + ' is already on the route' : 'Add ' + r.name} disabled={has}
                    onClick={() => { onPick(r.name.toUpperCase(), r.place); buzz(); }}
                    style={{ width: 'auto', padding: '0 10px', fontFamily: 'var(--hand)', fontSize: 22, color: ink, opacity: has ? 0.45 : 1 }}>{has ? 'added' : '+ add'}</button>
                </li>
              );
            })}
            <li className="mono" style={{ fontSize: 8, padding: '6px 0', opacity: 0.7 }}>places © OpenStreetMap contributors</li>
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

const pinHtml = (n: number, name: string, here: boolean) => `
  <div class="bw-pin${here ? ' here' : ''}">
    <svg width="30" height="40" viewBox="-14 -41 28 42"><path d="M0 0 C-4 -9 -13 -16 -13 -26 C-13 -34 -7 -40 0 -40 C7 -40 13 -34 13 -26 C13 -16 4 -9 0 0 Z" fill="#F7E8D3" stroke="#2A0A0C" stroke-width="1.2"/>
    <text x="0" y="-20" text-anchor="middle" font-family="Anton, sans-serif" font-size="17" fill="#1A0E0E">${n}</text></svg>
    <span>${name.replace(/[<>&"]/g, '')}</span>
  </div>`;

/** The route on a real street map, drawn in the chalk style. Falls back to the drawn map when no stop has a location. */
export function LiveMap({ stops, places, current = -1, height = 220 }: { stops: string[]; places: Record<string, Place>; current?: number; height?: number }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const located = stops.map((n, i) => ({ n, i, p: places[n] })).filter((x) => x.p);

  useEffect(() => {
    if (!el.current || map.current || !located.length) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, className: 'bw-tiles',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.attributionControl.setPrefix(false);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [located.length > 0]);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const pts = located.map((x) => L.latLng(x.p.lat, x.p.lon));
    if (pts.length > 1) {
      L.polyline(pts, { color: '#F7E8D3', weight: 3.5, dashArray: '9 8', lineCap: 'round', className: 'bw-route' }).addTo(g);
    }
    located.forEach((x) => {
      L.marker([x.p.lat, x.p.lon], { icon: L.divIcon({ className: '', html: pinHtml(x.i + 1, x.n, x.i === current), iconSize: [30, 40], iconAnchor: [15, 40] }), keyboard: false }).addTo(g);
    });
    if (pts.length === 1) m.setView(pts[0], 16);
    else m.fitBounds(L.latLngBounds(pts), { padding: [34, 46] });
  }, [located.map((x) => x.n + x.p.lat + x.i).join('|'), current]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!located.length) return <RouteMap stops={stops.length ? stops : ['YOUR', 'STOPS', 'HERE']} />;
  return <div ref={el} className="bw-map" style={{ width: '100%', height }} role="img" aria-label={`Map of tonight's route: ${stops.join(', ')}`} />;
}
