import { useEffect, useMemo, useState } from 'react';
import Globe, { type FocusRequest, type Overlays } from './components/Globe';
import TopBar from './components/TopBar';
import Sidebar, { type Filters } from './components/Sidebar';
import Inspector from './components/Inspector';
import ConjunctionPanel from './components/ConjunctionPanel';
import Scrubber from './components/Scrubber';
import Copilot from './components/Copilot';
import Navbar from './components/Navbar';
import Starfield from './components/Starfield';
import Overview from './pages/Overview';
import Weather from './pages/Weather';
import Analytics from './pages/Analytics';
import Methodology from './pages/Methodology';
import { navigate, useRoute } from './lib/router';
import { downloadCsv } from './lib/report';
import { FALLBACK_TLES } from './data/fallbackTles';
import { loadTles } from './lib/tle';
import { buildSatellites, computeState } from './lib/orbit';
import { findConjunctions } from './lib/conjunction';
import { fallbackWeather, kpAt, loadSpaceWeather } from './lib/spaceWeather';
import type { Conjunction, SatState, Satellite } from './types';

export default function App() {
  const [satellites, setSatellites] = useState<Satellite[]>(() => buildSatellites(FALLBACK_TLES));
  const [source, setSource] = useState('fallback (loading live…)');
  const [weather, setWeather] = useState(fallbackWeather);
  const [now, setNow] = useState(Date.now);
  const [offset, setOffset] = useState(0);
  const [simKp, setSimKp] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<Filters>({ text: '', orbit: 'All', risk: 'All', constellation: 'All' });
  const [overlays, setOverlays] = useState<Overlays>({ saa: true, inner: false, outer: false });
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [spin, setSpin] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [pausedByZoom, setPausedByZoom] = useState(false);
  const [showAlerts, setShowAlerts] = useState(true);
  const [showCopilot, setShowCopilot] = useState(false);
  const route = useRoute();
  const onTracker = route === '/tracker';
  // the globe is created on the first tracker visit, then kept so the camera survives navigation
  const [globeMounted, setGlobeMounted] = useState(onTracker);
  useEffect(() => { if (onTracker) setGlobeMounted(true); }, [onTracker]);
  useEffect(() => { window.scrollTo(0, 0); document.getElementById('page')?.scrollTo(0, 0); }, [route]);
  const [copilotTab, setCopilotTab] = useState<'chat' | 'method'>('chat');

  useEffect(() => {
    let alive = true;
    void loadTles().then((r) => {
      if (!alive) return;
      setSatellites(buildSatellites(r.tles));
      setSource(r.source);
    });
    const refresh = () => void loadSpaceWeather().then((w) => { if (alive) setWeather(w); });
    refresh();
    const clock = setInterval(() => setNow(Date.now()), 1000);
    const poll = setInterval(refresh, 5 * 60 * 1000);
    return () => { alive = false; clearInterval(clock); clearInterval(poll); };
  }, []);

  const time = useMemo(() => new Date(now + offset * 3600000), [now, offset]);
  const kp = simKp ?? kpAt(weather, time.getTime(), offset);
  const states = useMemo(
    () => satellites.map((s) => computeState(s, time, kp)).filter((s): s is SatState => s !== null),
    [satellites, time, kp],
  );
  const conjunctions = useMemo(() => findConjunctions(states), [states]);
  const results = useMemo(() => {
    const text = filters.text.trim().toLowerCase();
    return states
      .filter((s) =>
        (filters.orbit === 'All' || s.orbit === filters.orbit) &&
        (filters.risk === 'All' || s.risk.level === filters.risk) &&
        (filters.constellation === 'All' || s.sat.constellation === filters.constellation) &&
        (!text || s.sat.name.toLowerCase().includes(text) || s.sat.id.includes(text)))
      .sort((a, b) => b.risk.total - a.risk.total || a.sat.name.localeCompare(b.sat.name));
  }, [states, filters]);
  const visibleIds = useMemo(() => new Set(results.map((s) => s.sat.id)), [results]);
  const selected = states.find((s) => s.sat.id === selectedId) ?? null;

  // a spinning camera would drift off a zoom target, so zooming pauses rotation
  const zoom = (point: SatState['ecf'], range: number) => {
    if (spin) { setSpin(false); setPausedByZoom(true); }
    setFocus({ point, range, nonce: Date.now() });
  };
  const deselect = () => {
    setSelectedId(null);
    if (pausedByZoom) { setSpin(true); setPausedByZoom(false); }
  };
  const pick = (id: string) => {
    setSelectedId(id);
    setShowCopilot(false);
    const s = states.find((x) => x.sat.id === id);
    if (s) zoom(s.ecf, 6000000);
  };
  const zoomPair = (c: Conjunction) => {
    setSelectedId(c.a.sat.id);
    zoom({ x: (c.a.ecf.x + c.b.ecf.x) / 2, y: (c.a.ecf.y + c.b.ecf.y) / 2, z: (c.a.ecf.z + c.b.ecf.z) / 2 }, 500000);
  };

  const viewOnGlobe = (id: string) => {
    setFilters({ text: '', orbit: 'All', risk: 'All', constellation: 'All' });
    pick(id);
    navigate('/tracker');
  };
  const viewPair = (c: Conjunction) => { zoomPair(c); setShowCopilot(false); navigate('/tracker'); };

  const kpLabel = simKp !== null ? 'simulated' : offset !== 0 ? 'forecast' : weather.live.kp ? 'live' : 'fallback';
  const highRisk = states.filter((s) => s.risk.level === 'High' || s.risk.level === 'Critical').length;
  const onCopilotPage = route === '/copilot';

  return (
    <main className="relative h-full w-full">
      {!onTracker && <Starfield />}
      <Navbar route={route} kp={kp} kpLabel={kpLabel} />

      {globeMounted && (
        <div className={`absolute inset-x-0 bottom-0 top-14 ${onTracker ? '' : 'invisible pointer-events-none'}`}>
          <Globe active={onTracker} states={states} visibleIds={visibleIds} selected={selected} time={time} overlays={overlays} focus={focus} onSelect={(id) => (id ? setSelectedId(id) : deselect())} spin={spin} />
          <TopBar
            kp={kp} kpLabel={kpLabel} wind={weather.windSpeed} windLive={weather.live.wind} bz={weather.bz}
            active={states.length} highRisk={highRisk} conjunctions={conjunctions.length} source={source}
            onCopilot={() => setShowCopilot((v) => !v)} onConjunctions={() => setShowAlerts((v) => !v)}
            spin={spin} onSpin={() => { setSpin(!spin); setPausedByZoom(false); }} onExport={() => downloadCsv(results, time, kp)}
          />
          <Sidebar filters={filters} setFilters={setFilters} overlays={overlays} setOverlays={setOverlays} results={results} selectedId={selectedId} onPick={pick} />
          {showAlerts && <ConjunctionPanel items={conjunctions} onZoom={zoomPair} onClose={() => setShowAlerts(false)} />}
          {selected && !showCopilot && <Inspector state={selected} onClose={deselect} onFocus={() => zoom(selected.ecf, 3000000)} />}
          <Scrubber offset={offset} setOffset={setOffset} time={time} kp={kp} forecast={weather.forecast} now={now} live={weather.live.forecast} simKp={simKp} onClearSim={() => setSimKp(null)} />
        </div>
      )}

      {!onTracker && (
        <div id="page" className="absolute inset-x-0 bottom-0 top-14 overflow-y-auto">
          {(offset !== 0 || simKp !== null) && (
            <div className="relative flex items-center justify-center gap-2 border-b border-amber-400/20 bg-amber-400/10 py-1 text-xs text-amber-200">
              {simKp !== null ? `Simulated Kp ${simKp}` : `Time-travel ${offset > 0 ? '+' : ''}${offset} h`} is applied to satellite data.
              <button className="btn" onClick={() => { setSimKp(null); setOffset(0); }}>Return to live</button>
            </div>
          )}
          <div className="relative">
            {route === '/' && <Overview active={states.length} kp={kp} kpLabel={kpLabel} highRisk={highRisk} conjunctions={conjunctions.length} source={source} />}
            {route === '/weather' && <Weather weather={weather} now={now} />}
            {route === '/analytics' && <Analytics states={states} conjunctions={conjunctions} time={time} kp={kp} onView={viewOnGlobe} onViewPair={viewPair} />}
            {onCopilotPage && (
              <div className="mx-auto max-w-4xl px-4 pt-4">
                <div className="mb-3 flex justify-center gap-2">
                  {([['chat', 'AI Analyst'], ['method', 'Methodology']] as const).map(([k, label]) => (
                    <button key={k} className={`btn !px-4 ${copilotTab === k ? '!border-cyan-400 text-cyan-300' : ''}`} onClick={() => setCopilotTab(k)}>{label}</button>
                  ))}
                </div>
                {copilotTab === 'method' && <div className="pb-6"><Methodology /></div>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* a single instance so chat history and settings persist between the drawer and the full page */}
      <div className={onCopilotPage ? `absolute inset-x-4 z-10 ${offset !== 0 || simKp !== null ? 'top-36' : 'top-28'}` : onTracker ? 'absolute inset-x-0 bottom-0 top-14 pointer-events-none [&>aside]:pointer-events-auto' : 'hidden'}>
        <Copilot page={onCopilotPage} hidden={onCopilotPage ? copilotTab !== 'chat' : !showCopilot} snapshot={{ states, conjunctions, weather, kp, time, simKp }} onClose={() => setShowCopilot(false)} onSim={setSimKp} onSelect={setSelectedId} />
      </div>
    </main>
  );
}
